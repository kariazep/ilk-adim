// apps/web/tests/features/finance-api.test.ts
// features/finance/api.ts birim testleri (Dalga 4 operasyon Görev 10 — G9
// devir notu AYNEN: "amount alanı save_expense payload'ında sayı olarak
// gönder; json-null GÖNDERME — opsiyonel olmayan alan, her zaman dolu sayı;
// yine de payload testi ekle, transport-api.test.ts kalıbı — gerçek
// fonksiyon + wire-body"). transport-api.test.ts'teki AYNI kalıp: `supabase.
// rpc` module-seviyesinde mock'lanır, GERÇEK saveExpense/deleteExpense
// çağrılır — routes/finance/analytics.test.tsx `features/finance/api`'yi
// module-seviyesinde mock'ladığından o testte bu payload gövdesi HİÇ
// ÇALIŞTIRILMIYOR (izole edilmiş mutation akışı).
//
// CAPACITY LANDMINE (transport) BURADA YOK — amount save_expense'te
// ZORUNLU bir alan (giderSchema'da .optional() yok), save_service_route'un
// OPSİYONEL `capacity`sindeki "undefined→omit" asimetrisiyle
// KARIŞTIRILMAZ; asıl regresyon riski `amount ?? null` gibi bir dönüşümün
// GİZLİCE eklenmesi (SQL'in fail-closed `is null OR jsonb_typeof<>'number'`
// kapısı bunu zaten reddeder, ama yanlış hata mesajıyla) — bu yüzden burada
// amount'un HER ZAMAN `number` tipinde, tel-üstü gövdede de sayı olarak
// kaldığı doğrulanır.
//
// G99 Koşu B — dosya genişledi: kalem/ödeme yöntemi/karşı taraf p_data'sı,
// düzenleme (id), dönem aralıklı anahtar ve sorgular, kalem kataloğu
// (fetchFinanceItems/saveFinanceItem) ve manage-finance-documents dosya akışı.
// `supabase` mock'una functions.invoke ve storage.from eklendi; EF hata
// kodlarını GERÇEK edgeErrorCode okur (context.json gövdesi { error: '<kod>' }).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  SIK_KULLANILAN_KALEM_SAYISI,
  type FinanceItem,
  type FinanceItemInput,
  type GelirInput,
  type GiderInput,
} from '@shared/finance';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn(),
    from: vi.fn(),
    functions: { invoke: vi.fn() },
    storage: { from: vi.fn() },
  },
}));

import { supabase } from '../../src/lib/supabase';
import {
  financeKeys,
  fetchFinanceSummary,
  saveExpense,
  deleteExpense,
  fetchExpenses,
  saveIncome,
  deleteIncome,
  fetchIncomes,
  sonOnIkiAyAraligi,
  ayEtiketi,
  fetchFinanceItems,
  saveFinanceItem,
  sikKullanilanKalemler,
  kalemEtiketi,
  FINANCE_DOCUMENTS_FUNCTION,
  FINANCE_BUCKET,
  FINANCE_DOC_ACCEPT_TYPES,
  FINANCE_DOC_MAX_BYTES,
  requestFinanceUpload,
  finalizeFinanceFile,
  signFinanceFileView,
  deleteFinanceFile,
  uploadFinanceDocument,
} from '../../src/features/finance/api';
import { FINANCE_METIN, mapFinanceError } from '../../src/features/finance/messages';

const mockedRpc = vi.mocked(supabase.rpc);
const mockedFrom = vi.mocked(supabase.from);
const mockedInvoke = vi.mocked(supabase.functions.invoke);
const mockedStorageFrom = vi.mocked(supabase.storage.from);

beforeEach(() => {
  vi.resetAllMocks();
});

const TAM_GIRDI: GiderInput = {
  description: 'Haftalık gıda alışverişi',
  amount: 8500,
  kalem: 'gida-alimi',
  expenseDate: '2026-08-01',
  // G30 Faz 5/A Adım 2 (K-A2) — belge alanları artık ZORUNLU.
  documentType: 'fatura',
  documentNo: 'F-2026-08-001',
};

const TAM_GELIR_GIRDI: GelirInput = {
  description: 'Bahar şenliği bağışları',
  amount: 4500,
  kalem: 'nakdi-bagis',
  incomeDate: '2026-04-10',
  documentType: 'makbuz',
  documentNo: 'G-2026-00007',
};

interface SaveExpenseParams {
  p_org: string;
  p_expense: string | null;
  p_data: Record<string, unknown>;
}

interface SaveIncomeParams {
  p_org: string;
  p_income: string | null;
  p_data: Record<string, unknown>;
}

function lastCallParams(): SaveExpenseParams {
  const call = mockedRpc.mock.calls.at(-1);
  if (!call) throw new Error('supabase.rpc hiç çağrılmadı');
  return call[1] as SaveExpenseParams;
}

function lastIncomeParams(): SaveIncomeParams {
  const call = mockedRpc.mock.calls.at(-1);
  if (!call) throw new Error('supabase.rpc hiç çağrılmadı');
  return call[1] as SaveIncomeParams;
}

// `toEqual` değeri undefined olan anahtarı "yok" sayar; "anahtar GÖNDERİLMEZ"
// iddiaları bu yardımcıyla (hasOwnProperty) ayrıca doğrulanır.
function anahtarVar(nesne: Record<string, unknown>, anahtar: string): boolean {
  return Object.prototype.hasOwnProperty.call(nesne, anahtar);
}

const ARALIK = { start: '2026-10-01', end: '2026-10-15' };

describe('saveExpense — payload/wire-body', () => {
  // G99: gider düzenleme artık UI'dan çağrılır (id verilirse update — aşağıdaki G99 bloğu); create'te id verilmez, p_expense null kalır.
  it('id verilmezse p_expense null gönderilir (create)', async () => {
    mockedRpc.mockResolvedValue({ data: 'exp-1', error: null } as never);

    await saveExpense('org-1', TAM_GIRDI);

    expect(mockedRpc).toHaveBeenCalledWith(
      'save_expense',
      expect.objectContaining({ p_org: 'org-1', p_expense: null }),
    );
  });

  // G99: RPC artık kalem ister ve grubu kalemden türetir — p_data'da kalem VAR, category YOK (girdide category olsa da).
  it('p_data description/amount/kalem/expenseDate/documentType/documentNo BİREBİR taşınır (giderSchema anahtarlarıyla AYNI camelCase; category GÖNDERİLMEZ)', async () => {
    mockedRpc.mockResolvedValue({ data: 'exp-1', error: null } as never);

    await saveExpense('org-1', TAM_GIRDI);

    const { p_data } = lastCallParams();
    expect(p_data).toEqual({
      description: 'Haftalık gıda alışverişi',
      amount: 8500,
      kalem: 'gida-alimi',
      expenseDate: '2026-08-01',
      documentType: 'fatura',
      documentNo: 'F-2026-08-001',
    });
  });

  it('amount DEĞERİ number tipindedir (asla string/null DEĞİL — ondalıklı tutar da BOZULMADAN taşınır)', async () => {
    mockedRpc.mockResolvedValue({ data: 'exp-1', error: null } as never);

    await saveExpense('org-1', { ...TAM_GIRDI, amount: 1234.56 });

    const { p_data } = lastCallParams();
    expect(typeof p_data.amount).toBe('number');
    expect(p_data.amount).toBe(1234.56);
    expect(p_data.amount).not.toBeNull();
  });

  it('tel-üstü gövdede (JSON.parse(JSON.stringify(...)) — supabase-js\'in rpc() gövdesinin GERÇEKTE yaptığı serileştirme) amount json-null DEĞİL, sayı olarak kalır', async () => {
    mockedRpc.mockResolvedValue({ data: 'exp-1', error: null } as never);

    await saveExpense('org-1', TAM_GIRDI);

    const { p_data } = lastCallParams();
    const telUstuGovde = JSON.parse(JSON.stringify(p_data)) as Record<string, unknown>;
    expect(telUstuGovde.amount).toBe(8500);
    expect(Object.prototype.hasOwnProperty.call(telUstuGovde, 'amount')).toBe(true);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_girdi' } } as never);

    await expect(saveExpense('org-1', TAM_GIRDI)).rejects.toThrow('gecersiz_girdi');
  });
});

// G99 Koşu B — saveExpense kalem, ödeme yöntemi ve karşı taraf taşır; id verilince
// düzenleme (update) çağrılır; `category` p_data'ya HİÇ girmez (RPC grubu
// kalemin katalog satırından türetir).
describe('saveExpense — G99 kalem, ödeme yöntemi, karşı taraf, düzenleme', () => {
  it("p_data 'category' anahtarını HİÇ taşımaz (girdide category olsa da — grup kalemden türetilir)", async () => {
    mockedRpc.mockResolvedValue({ data: 'exp-1', error: null } as never);

    // category artık GiderInput'ta yok (G99 C1); eski bir çağıran yine de gönderse p_data'ya girmez.
    await saveExpense('org-1', { ...TAM_GIRDI, category: 'mutfak-gida' } as unknown as GiderInput);

    expect(anahtarVar(lastCallParams().p_data, 'category')).toBe(false);
  });

  it('paymentMethod verilmeyince p_data anahtarı YOK; transfer verilince taşınır', async () => {
    mockedRpc.mockResolvedValue({ data: 'exp-1', error: null } as never);

    await saveExpense('org-1', TAM_GIRDI);
    expect(anahtarVar(lastCallParams().p_data, 'paymentMethod')).toBe(false);

    await saveExpense('org-1', { ...TAM_GIRDI, paymentMethod: 'transfer' });
    expect(anahtarVar(lastCallParams().p_data, 'paymentMethod')).toBe(true);
    expect(lastCallParams().p_data.paymentMethod).toBe('transfer');
  });

  it("counterparty '' ve '   ' (yalnız boşluk) için anahtar YOK; '  CK Enerji  ' kırpılarak taşınır", async () => {
    mockedRpc.mockResolvedValue({ data: 'exp-1', error: null } as never);

    await saveExpense('org-1', { ...TAM_GIRDI, counterparty: '' });
    expect(anahtarVar(lastCallParams().p_data, 'counterparty')).toBe(false);

    await saveExpense('org-1', { ...TAM_GIRDI, counterparty: '   ' });
    expect(anahtarVar(lastCallParams().p_data, 'counterparty')).toBe(false);

    await saveExpense('org-1', { ...TAM_GIRDI, counterparty: '  CK Enerji  ' });
    expect(lastCallParams().p_data.counterparty).toBe('CK Enerji');
  });

  // G99 Koşu C-D1 — api.ts kalem için geri dönüş ÜRETMEZ (GiderInput.kalem zorunlu,
  // giderSchema FINANCE_ITEM_SLUG_PATTERN): tip dışı eksik kalem '' ile doldurulmaz,
  // p_data.kalem undefined kalır ve tel üstünde anahtar hiç gitmez; RPC eksik ve
  // boş kalemi aynı gecersiz_girdi ile reddeder (nullif(btrim(coalesce(...)))).
  it("kalem girdiden AYNEN geçer — tip dışı eksik kalem '' ile doldurulmaz (tel üstünde anahtar yok; RPC eksik ve boş kalemi aynı reddeder)", async () => {
    mockedRpc.mockResolvedValue({ data: 'exp-1', error: null } as never);

    await saveExpense('org-1', { ...TAM_GIRDI, kalem: undefined } as unknown as GiderInput);

    expect(lastCallParams().p_data.kalem).toBeUndefined();
    expect(anahtarVar(JSON.parse(JSON.stringify(lastCallParams().p_data)) as Record<string, unknown>, 'kalem')).toBe(false);
  });

  it("expenseId verilince p_expense o id'dir (düzenleme) ve dönüş RPC'nin id'sidir", async () => {
    mockedRpc.mockResolvedValue({ data: 'id-1', error: null } as never);

    const id = await saveExpense('org-1', TAM_GIRDI, 'id-1');

    expect(mockedRpc).toHaveBeenCalledWith('save_expense', expect.objectContaining({ p_org: 'org-1', p_expense: 'id-1' }));
    expect(id).toBe('id-1');
  });
});

describe('deleteExpense', () => {
  it('p_org/p_expense ile delete_expense çağırır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await deleteExpense('org-1', 'exp-1');

    expect(mockedRpc).toHaveBeenCalledWith('delete_expense', { p_org: 'org-1', p_expense: 'exp-1' });
  });

  it('hata durumunda Error(error.message) fırlatır (gecersiz_durum — çift-silme)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_durum' } } as never);

    await expect(deleteExpense('org-1', 'exp-1')).rejects.toThrow('gecersiz_durum');
  });
});

describe('financeKeys.summary — G20 Faz 5B koşullu atlama', () => {
  it('kampus verilmeyince kısa (önek) anahtar döner', () => {
    expect(financeKeys.summary('org-1', '2026-01-01', '2026-12-31')).toEqual([
      'org',
      'org-1',
      'finance',
      'summary',
      '2026-01-01',
      '2026-12-31',
    ]);
  });

  it('kampus verilince anahtarın SON parçası olur', () => {
    expect(financeKeys.summary('org-1', '2026-01-01', '2026-12-31', 'loc-2')).toEqual([
      'org',
      'org-1',
      'finance',
      'summary',
      '2026-01-01',
      '2026-12-31',
      'loc-2',
    ]);
  });
});

describe('fetchFinanceSummary — G20 Faz 5B kampüs filtresi (p_location)', () => {
  it('locationId verilmeyince p_location null gönderilir (RPC gövdesinin kendi kuralı — mevcut/konsolide davranış)', async () => {
    mockedRpc.mockResolvedValue({ data: { toplam_gelir: 0 }, error: null } as never);

    await fetchFinanceSummary('org-1', '2026-01-01', '2026-12-31');

    expect(mockedRpc).toHaveBeenCalledWith('get_finance_summary', {
      p_org: 'org-1',
      p_start: '2026-01-01',
      p_end: '2026-12-31',
      p_location: null,
    });
  });

  it('locationId verilince p_location o değeri taşır', async () => {
    mockedRpc.mockResolvedValue({ data: { toplam_gelir: 0 }, error: null } as never);

    await fetchFinanceSummary('org-1', '2026-01-01', '2026-12-31', 'loc-1');

    expect(mockedRpc).toHaveBeenCalledWith('get_finance_summary', {
      p_org: 'org-1',
      p_start: '2026-01-01',
      p_end: '2026-12-31',
      p_location: 'loc-1',
    });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(fetchFinanceSummary('org-1', '2026-01-01', '2026-12-31')).rejects.toThrow('yetkisiz');
  });
});

describe('financeKeys.expenses — G20 Faz 5A koşullu atlama', () => {
  it('kampus verilmeyince kısa (önek) anahtar döner', () => {
    expect(financeKeys.expenses('org-1')).toEqual(['org', 'org-1', 'finance', 'expenses']);
  });

  it('kampus verilince anahtarın SON parçası olur', () => {
    expect(financeKeys.expenses('org-1', 'loc-2')).toEqual(['org', 'org-1', 'finance', 'expenses', 'loc-2']);
  });

  // G99: dönem aralığı anahtara girer — farklı aralık ayrı önbellek girdisidir.
  it('aralık verilince kampus (yoksa tum) + start + end eklenir (7 eleman)', () => {
    expect(financeKeys.expenses('org-1', 'loc-2', ARALIK)).toEqual([
      'org',
      'org-1',
      'finance',
      'expenses',
      'loc-2',
      '2026-10-01',
      '2026-10-15',
    ]);
  });

  it("aralık verilip kampus verilmezse 5. eleman 'tum' olur", () => {
    expect(financeKeys.expenses('org-1', undefined, ARALIK)).toEqual([
      'org',
      'org-1',
      'finance',
      'expenses',
      'tum',
      '2026-10-01',
      '2026-10-15',
    ]);
  });

  it('çıplak anahtar aralıklı anahtarın önekidir (invalidateQueries önek eşleşmesi korunur)', () => {
    expect(financeKeys.expenses('org-1', undefined, ARALIK).slice(0, 4)).toEqual(financeKeys.expenses('org-1'));
    expect(financeKeys.expenses('org-1', 'loc-2', ARALIK).slice(0, 5)).toEqual(financeKeys.expenses('org-1', 'loc-2'));
  });
});

describe('financeKeys.items — G99 kalem kataloğu anahtarı', () => {
  it("['org', orgId, 'finance', 'items'] döner", () => {
    expect(financeKeys.items('org-1')).toEqual(['org', 'org-1', 'finance', 'items']);
  });
});

describe('fetchExpenses — G20 Faz 5A kampüs filtresi', () => {
  // G99: builder'a gte/lte eklendi (dönem aralığı); order sonlandırıcı kalır (zincirin SONUNDA çözülür).
  function makeSelfReturningBuilder(result: { data: unknown; error: unknown }) {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      is: vi.fn(),
      gte: vi.fn(),
      lte: vi.fn(),
      order: vi.fn().mockResolvedValue(result),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.is.mockReturnValue(builder);
    builder.gte.mockReturnValue(builder);
    builder.lte.mockReturnValue(builder);
    return builder;
  }

  // G99 — Koşu A kolonları (kalem, ödeme yöntemi, karşı taraf, tek dosya).
  const GIDER_SATIRI = {
    id: 'exp-1',
    description: 'Doğalgaz faturası',
    amount: '1250.50',
    category: 'fatura-kira',
    expense_date: '2026-10-05',
    location_id: 'loc-1',
    document_type: 'fatura',
    document_no: 'F-1',
    kalem: 'dogalgaz',
    payment_method: 'transfer',
    counterparty: 'Enerjisa',
    file_path: 'org-1/expense/exp-1/dosya.pdf',
    file_mime: 'application/pdf',
    file_name: 'fatura.pdf',
  };

  it('locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchExpenses('org-1', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchExpenses('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });

  // G99 — dönem aralığı SUNUCUDA süzülür (gte/lte); sıralama zincirin sonunda kalır.
  it('aralık verilince .gte("expense_date", start) ve .lte("expense_date", end) çağrılır, sıralama aynen', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchExpenses('org-1', undefined, ARALIK);

    expect(builder.gte).toHaveBeenCalledWith('expense_date', '2026-10-01');
    expect(builder.lte).toHaveBeenCalledWith('expense_date', '2026-10-15');
    expect(builder.order).toHaveBeenCalledWith('expense_date', { ascending: false });
  });

  it('aralık verilmeyince gte/lte ÇAĞRILMAZ', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchExpenses('org-1');

    expect(builder.gte).not.toHaveBeenCalled();
    expect(builder.lte).not.toHaveBeenCalled();
  });

  it('aralık ve locationId birlikte verilince ikisi de uygulanır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchExpenses('org-1', 'loc-1', ARALIK);

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
    expect(builder.gte).toHaveBeenCalledWith('expense_date', '2026-10-01');
    expect(builder.lte).toHaveBeenCalledWith('expense_date', '2026-10-15');
  });

  it('select dizgisi G99 kolonlarını (kalem, payment_method, counterparty, file_*) taşır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchExpenses('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('expenses');
    expect(builder.select).toHaveBeenCalledWith(
      'id,description,amount,category,expense_date,location_id,document_type,document_no,kalem,payment_method,counterparty,file_path,file_mime,file_name',
    );
  });

  it('G99 kolonları camelCase alanlara eşlenir', async () => {
    const builder = makeSelfReturningBuilder({ data: [GIDER_SATIRI], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchExpenses('org-1');

    expect(rows[0]).toEqual({
      id: 'exp-1',
      description: 'Doğalgaz faturası',
      amount: 1250.5,
      category: 'fatura-kira',
      expenseDate: '2026-10-05',
      locationId: 'loc-1',
      documentType: 'fatura',
      documentNo: 'F-1',
      kalem: 'dogalgaz',
      paymentMethod: 'transfer',
      counterparty: 'Enerjisa',
      filePath: 'org-1/expense/exp-1/dosya.pdf',
      fileMime: 'application/pdf',
      fileName: 'fatura.pdf',
    });
  });

  it('G99 kolonları null ise alanlar undefined olur (eski satırlar)', async () => {
    const builder = makeSelfReturningBuilder({
      data: [
        {
          ...GIDER_SATIRI,
          kalem: null,
          payment_method: null,
          counterparty: null,
          file_path: null,
          file_mime: null,
          file_name: null,
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const [row] = await fetchExpenses('org-1');

    expect(row.kalem).toBeUndefined();
    expect(row.paymentMethod).toBeUndefined();
    expect(row.counterparty).toBeUndefined();
    expect(row.filePath).toBeUndefined();
    expect(row.fileMime).toBeUndefined();
    expect(row.fileName).toBeUndefined();
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeSelfReturningBuilder({ data: null, error: { message: 'yetkisiz' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchExpenses('org-1')).rejects.toThrow('yetkisiz');
  });
});

// G30 Faz 5/A Adım 2 — saveIncome/deleteIncome/fetchIncomes/financeKeys.
// incomes. saveExpense/deleteExpense/fetchExpenses testleriyle AYNI kalıp.
describe('saveIncome — payload/wire-body', () => {
  // G99: gelir düzenleme artık UI'dan çağrılır (id verilirse update — aşağıdaki G99 bloğu); create'te id verilmez, p_income null kalır.
  it('id verilmezse p_income null gönderilir (create)', async () => {
    mockedRpc.mockResolvedValue({ data: 'inc-1', error: null } as never);

    await saveIncome('org-1', TAM_GELIR_GIRDI);

    expect(mockedRpc).toHaveBeenCalledWith(
      'save_income',
      expect.objectContaining({ p_org: 'org-1', p_income: null }),
    );
  });

  // G99: RPC artık kalem ister ve grubu kalemden türetir — p_data'da kalem VAR, category YOK (girdide category olsa da).
  it('p_data description/amount/kalem/incomeDate/documentType/documentNo BİREBİR taşınır (gelirSchema anahtarlarıyla AYNI camelCase; category GÖNDERİLMEZ)', async () => {
    mockedRpc.mockResolvedValue({ data: 'inc-1', error: null } as never);

    await saveIncome('org-1', TAM_GELIR_GIRDI);

    const { p_data } = mockedRpc.mock.calls.at(-1)?.[1] as SaveIncomeParams;
    expect(p_data).toEqual({
      description: 'Bahar şenliği bağışları',
      amount: 4500,
      kalem: 'nakdi-bagis',
      incomeDate: '2026-04-10',
      documentType: 'makbuz',
      documentNo: 'G-2026-00007',
    });
  });

  it('amount DEĞERİ number tipindedir (saveExpense İLE AYNI fail-closed gerekçe)', async () => {
    mockedRpc.mockResolvedValue({ data: 'inc-1', error: null } as never);

    await saveIncome('org-1', { ...TAM_GELIR_GIRDI, amount: 999.5 });

    const { p_data } = mockedRpc.mock.calls.at(-1)?.[1] as SaveIncomeParams;
    expect(typeof p_data.amount).toBe('number');
    expect(p_data.amount).toBe(999.5);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_girdi' } } as never);

    await expect(saveIncome('org-1', TAM_GELIR_GIRDI)).rejects.toThrow('gecersiz_girdi');
  });
});

// G99 Koşu B — saveIncome, saveExpense İLE AYNI: kalem, ödeme yöntemi, karşı
// taraf, id verilince düzenleme; `category` p_data'ya HİÇ girmez.
describe('saveIncome — G99 kalem, ödeme yöntemi, karşı taraf, düzenleme', () => {
  it("p_data 'category' anahtarını HİÇ taşımaz (girdide category olsa da — grup kalemden türetilir)", async () => {
    mockedRpc.mockResolvedValue({ data: 'inc-1', error: null } as never);

    // category artık GelirInput'ta yok (G99 C1); eski bir çağıran yine de gönderse p_data'ya girmez.
    await saveIncome('org-1', { ...TAM_GELIR_GIRDI, category: 'bagis' } as unknown as GelirInput);

    expect(anahtarVar(lastIncomeParams().p_data, 'category')).toBe(false);
  });

  it('paymentMethod verilmeyince p_data anahtarı YOK; transfer verilince taşınır', async () => {
    mockedRpc.mockResolvedValue({ data: 'inc-1', error: null } as never);

    await saveIncome('org-1', TAM_GELIR_GIRDI);
    expect(anahtarVar(lastIncomeParams().p_data, 'paymentMethod')).toBe(false);

    await saveIncome('org-1', { ...TAM_GELIR_GIRDI, paymentMethod: 'transfer' });
    expect(anahtarVar(lastIncomeParams().p_data, 'paymentMethod')).toBe(true);
    expect(lastIncomeParams().p_data.paymentMethod).toBe('transfer');
  });

  it("counterparty '' ve '   ' (yalnız boşluk) için anahtar YOK; '  Veli Derneği  ' kırpılarak taşınır", async () => {
    mockedRpc.mockResolvedValue({ data: 'inc-1', error: null } as never);

    await saveIncome('org-1', { ...TAM_GELIR_GIRDI, counterparty: '' });
    expect(anahtarVar(lastIncomeParams().p_data, 'counterparty')).toBe(false);

    await saveIncome('org-1', { ...TAM_GELIR_GIRDI, counterparty: '   ' });
    expect(anahtarVar(lastIncomeParams().p_data, 'counterparty')).toBe(false);

    await saveIncome('org-1', { ...TAM_GELIR_GIRDI, counterparty: '  Veli Derneği  ' });
    expect(lastIncomeParams().p_data.counterparty).toBe('Veli Derneği');
  });

  // G99 Koşu C-D1 — saveExpense İKİZİ: gelirde de kalem için geri dönüş YOK (GelirInput.kalem
  // zorunlu, gelirSchema FINANCE_ITEM_SLUG_PATTERN); eksik kalem tel üstünde anahtar olarak gitmez.
  it("kalem girdiden AYNEN geçer — tip dışı eksik kalem '' ile doldurulmaz (tel üstünde anahtar yok; RPC eksik ve boş kalemi aynı reddeder)", async () => {
    mockedRpc.mockResolvedValue({ data: 'inc-1', error: null } as never);

    await saveIncome('org-1', { ...TAM_GELIR_GIRDI, kalem: undefined } as unknown as GelirInput);

    expect(lastIncomeParams().p_data.kalem).toBeUndefined();
    expect(anahtarVar(JSON.parse(JSON.stringify(lastIncomeParams().p_data)) as Record<string, unknown>, 'kalem')).toBe(false);
  });

  it("incomeId verilince p_income o id'dir (düzenleme) ve dönüş RPC'nin id'sidir", async () => {
    mockedRpc.mockResolvedValue({ data: 'inc-9', error: null } as never);

    const id = await saveIncome('org-1', TAM_GELIR_GIRDI, 'inc-9');

    expect(mockedRpc).toHaveBeenCalledWith('save_income', expect.objectContaining({ p_org: 'org-1', p_income: 'inc-9' }));
    expect(id).toBe('inc-9');
  });
});

describe('deleteIncome', () => {
  it('p_org/p_income ile delete_income çağırır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await deleteIncome('org-1', 'inc-1');

    expect(mockedRpc).toHaveBeenCalledWith('delete_income', { p_org: 'org-1', p_income: 'inc-1' });
  });

  it('hata durumunda Error(error.message) fırlatır (gecersiz_durum — çift-silme)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_durum' } } as never);

    await expect(deleteIncome('org-1', 'inc-1')).rejects.toThrow('gecersiz_durum');
  });
});

describe('financeKeys.incomes — expenses İLE AYNI koşullu atlama kalıbı', () => {
  it('kampus verilmeyince kısa (önek) anahtar döner', () => {
    expect(financeKeys.incomes('org-1')).toEqual(['org', 'org-1', 'finance', 'incomes']);
  });

  it('kampus verilince anahtarın SON parçası olur', () => {
    expect(financeKeys.incomes('org-1', 'loc-2')).toEqual(['org', 'org-1', 'finance', 'incomes', 'loc-2']);
  });

  // G99: dönem aralığı anahtara girer (expenses İLE AYNI şekil).
  it('aralık verilince kampus (yoksa tum) + start + end eklenir (7 eleman)', () => {
    expect(financeKeys.incomes('org-1', 'loc-2', ARALIK)).toEqual([
      'org',
      'org-1',
      'finance',
      'incomes',
      'loc-2',
      '2026-10-01',
      '2026-10-15',
    ]);
  });

  it("aralık verilip kampus verilmezse 5. eleman 'tum' olur", () => {
    expect(financeKeys.incomes('org-1', undefined, ARALIK)).toEqual([
      'org',
      'org-1',
      'finance',
      'incomes',
      'tum',
      '2026-10-01',
      '2026-10-15',
    ]);
  });

  it('çıplak anahtar aralıklı anahtarın önekidir (invalidateQueries önek eşleşmesi korunur)', () => {
    expect(financeKeys.incomes('org-1', undefined, ARALIK).slice(0, 4)).toEqual(financeKeys.incomes('org-1'));
    expect(financeKeys.incomes('org-1', 'loc-2', ARALIK).slice(0, 5)).toEqual(financeKeys.incomes('org-1', 'loc-2'));
  });
});

describe('fetchIncomes — fetchExpenses İLE AYNI kampüs filtresi kalıbı', () => {
  // G99: builder'a gte/lte eklendi (dönem aralığı); order sonlandırıcı kalır (zincirin SONUNDA çözülür).
  function makeSelfReturningBuilder(result: { data: unknown; error: unknown }) {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      is: vi.fn(),
      gte: vi.fn(),
      lte: vi.fn(),
      order: vi.fn().mockResolvedValue(result),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.is.mockReturnValue(builder);
    builder.gte.mockReturnValue(builder);
    builder.lte.mockReturnValue(builder);
    return builder;
  }

  // G99 — Koşu A kolonları (kalem, ödeme yöntemi, karşı taraf, tek dosya).
  const GELIR_SATIRI = {
    id: 'inc-1',
    description: 'Kermes geliri',
    amount: '3200.00',
    category: 'kermes-oab',
    income_date: '2026-10-07',
    location_id: 'loc-1',
    document_type: 'makbuz',
    document_no: 'G-1',
    kalem: 'kermes-geliri',
    payment_method: 'cash',
    counterparty: 'Okul Aile Birliği',
    file_path: 'org-1/income/inc-1/dosya.png',
    file_mime: 'image/png',
    file_name: 'makbuz.png',
  };

  it('locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchIncomes('org-1', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchIncomes('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });

  it('amount string dönerse number\'a sabitlenir (numeric(12,2) PostgREST köprüsü)', async () => {
    const builder = makeSelfReturningBuilder({
      data: [
        {
          id: 'inc-1',
          description: 'Bağış',
          amount: '4500.00',
          category: 'bagis',
          income_date: '2026-04-10',
          location_id: 'loc-1',
          document_type: 'makbuz',
          document_no: 'G-2026-00007',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchIncomes('org-1');

    expect(rows[0].amount).toBe(4500);
    expect(typeof rows[0].amount).toBe('number');
  });

  // G99 — dönem aralığı SUNUCUDA süzülür (gte/lte, income_date); sıralama zincirin sonunda kalır.
  it('aralık verilince .gte("income_date", start) ve .lte("income_date", end) çağrılır, sıralama aynen', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchIncomes('org-1', undefined, ARALIK);

    expect(builder.gte).toHaveBeenCalledWith('income_date', '2026-10-01');
    expect(builder.lte).toHaveBeenCalledWith('income_date', '2026-10-15');
    expect(builder.order).toHaveBeenCalledWith('income_date', { ascending: false });
  });

  it('aralık verilmeyince gte/lte ÇAĞRILMAZ', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchIncomes('org-1');

    expect(builder.gte).not.toHaveBeenCalled();
    expect(builder.lte).not.toHaveBeenCalled();
  });

  it('aralık ve locationId birlikte verilince ikisi de uygulanır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchIncomes('org-1', 'loc-1', ARALIK);

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
    expect(builder.gte).toHaveBeenCalledWith('income_date', '2026-10-01');
    expect(builder.lte).toHaveBeenCalledWith('income_date', '2026-10-15');
  });

  it('select dizgisi G99 kolonlarını (kalem, payment_method, counterparty, file_*) taşır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchIncomes('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('incomes');
    expect(builder.select).toHaveBeenCalledWith(
      'id,description,amount,category,income_date,location_id,document_type,document_no,kalem,payment_method,counterparty,file_path,file_mime,file_name',
    );
  });

  it('G99 kolonları camelCase alanlara eşlenir', async () => {
    const builder = makeSelfReturningBuilder({ data: [GELIR_SATIRI], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchIncomes('org-1');

    expect(rows[0]).toEqual({
      id: 'inc-1',
      description: 'Kermes geliri',
      amount: 3200,
      category: 'kermes-oab',
      incomeDate: '2026-10-07',
      locationId: 'loc-1',
      documentType: 'makbuz',
      documentNo: 'G-1',
      kalem: 'kermes-geliri',
      paymentMethod: 'cash',
      counterparty: 'Okul Aile Birliği',
      filePath: 'org-1/income/inc-1/dosya.png',
      fileMime: 'image/png',
      fileName: 'makbuz.png',
    });
  });

  it('G99 kolonları null ise alanlar undefined olur (eski satırlar)', async () => {
    const builder = makeSelfReturningBuilder({
      data: [
        {
          ...GELIR_SATIRI,
          kalem: null,
          payment_method: null,
          counterparty: null,
          file_path: null,
          file_mime: null,
          file_name: null,
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const [row] = await fetchIncomes('org-1');

    expect(row.kalem).toBeUndefined();
    expect(row.paymentMethod).toBeUndefined();
    expect(row.counterparty).toBeUndefined();
    expect(row.filePath).toBeUndefined();
    expect(row.fileMime).toBeUndefined();
    expect(row.fileName).toBeUndefined();
  });
});

describe('sonOnIkiAyAraligi — pure (varsayılan dönem, brief Adım 2 "kaynakta seçici yok → son 12 ay")', () => {
  it('end bugünün tarihi, start 11 ay önceki ayın 1\'i (12 aylık pencere)', () => {
    const { start, end } = sonOnIkiAyAraligi(new Date(2026, 7, 6)); // 6 Ağustos 2026
    expect(end).toBe('2026-08-06');
    expect(start).toBe('2025-09-01');
  });

  it('yıl başında (Ocak) 11 ay geri önceki yılın Şubat ayına düşer (yıl sınırını doğru aşar)', () => {
    const { start, end } = sonOnIkiAyAraligi(new Date(2026, 0, 15)); // 15 Ocak 2026
    expect(end).toBe('2026-01-15');
    expect(start).toBe('2025-02-01');
  });
});

describe('ayEtiketi — pure (AreaChart X ekseni etiketi)', () => {
  it("'YYYY-MM' → 'Kısa-Ay Yıl' (Türkçe kısa ay adı + yıl, ay tekrarı belirsizliğini önler)", () => {
    expect(ayEtiketi('2025-09')).toBe('Eyl 2025');
    expect(ayEtiketi('2026-01')).toBe('Oca 2026');
    expect(ayEtiketi('2026-08')).toBe('Ağu 2026');
  });
});

// ── G99 Koşu B — kalem kataloğu (finance_items) ──

function katalogKalemi(slug: string, etiket: string, ek: Partial<FinanceItem> = {}): FinanceItem {
  return {
    slug,
    tur: 'gider',
    grup: 'mutfak-gida',
    etiket,
    aciklama: null,
    varsayilanBelgeTuru: 'fatura',
    thpKodu: null,
    sistemTuru: true,
    aktif: true,
    sira: 10,
    ...ek,
  };
}

describe('fetchFinanceItems — kalem kataloğu okuma', () => {
  const KATALOG_SATIRLARI = [
    {
      slug: 'gida-alimi',
      tur: 'gider',
      grup: 'mutfak-gida',
      etiket: 'Gıda alımı',
      aciklama: null,
      varsayilan_belge_turu: 'fatura',
      thp_kodu: null,
      sistem_turu: true,
      aktif: true,
      sira: 10,
    },
    {
      slug: 'ozel-1',
      tur: 'gelir',
      grup: 'bagis',
      etiket: 'Mezun bağışı',
      aciklama: 'Mezunlardan gelen bağışlar',
      varsayilan_belge_turu: 'makbuz',
      thp_kodu: '771.01',
      sistem_turu: false,
      aktif: false,
      sira: 0,
    },
  ];

  // select/eq zincirin ortasında builder döner; üç order'ın ilk ikisi builder
  // döner, ÜÇÜNCÜSÜ sonucu çözer (tur → sira → etiket).
  function makeKatalogBuilder(result: { data: unknown; error: unknown }) {
    const builder = { select: vi.fn(), eq: vi.fn(), order: vi.fn() };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.order.mockReturnValueOnce(builder).mockReturnValueOnce(builder).mockResolvedValueOnce(result);
    return builder;
  }

  it('finance_items tablosunu BİREBİR select dizgisiyle ve organization_id süzgeciyle okur (aktif süzgeci YOK — pasifler dahil)', async () => {
    const builder = makeKatalogBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchFinanceItems('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('finance_items');
    expect(builder.select).toHaveBeenCalledWith(
      'slug,tur,grup,etiket,aciklama,varsayilan_belge_turu,thp_kodu,sistem_turu,aktif,sira',
    );
    expect(builder.eq).toHaveBeenCalledTimes(1);
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
  });

  it('sıralama sırayla tur, sira, etiket (üç order, seçenek YOK)', async () => {
    const builder = makeKatalogBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchFinanceItems('org-1');

    expect(builder.order.mock.calls).toEqual([['tur'], ['sira'], ['etiket']]);
  });

  it('satırlar camelCase FinanceItem olur; aciklama ve thp_kodu null kalır (undefined DEĞİL)', async () => {
    const builder = makeKatalogBuilder({ data: KATALOG_SATIRLARI, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const items = await fetchFinanceItems('org-1');

    expect(items).toEqual([
      {
        slug: 'gida-alimi',
        tur: 'gider',
        grup: 'mutfak-gida',
        etiket: 'Gıda alımı',
        aciklama: null,
        varsayilanBelgeTuru: 'fatura',
        thpKodu: null,
        sistemTuru: true,
        aktif: true,
        sira: 10,
      },
      {
        slug: 'ozel-1',
        tur: 'gelir',
        grup: 'bagis',
        etiket: 'Mezun bağışı',
        aciklama: 'Mezunlardan gelen bağışlar',
        varsayilanBelgeTuru: 'makbuz',
        thpKodu: '771.01',
        sistemTuru: false,
        aktif: false,
        sira: 0,
      },
    ]);
    expect(items[0].aciklama).toBeNull();
    expect(items[0].thpKodu).toBeNull();
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeKatalogBuilder({ data: null, error: { message: 'yetkisiz' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchFinanceItems('org-1')).rejects.toThrow('yetkisiz');
  });
});

describe('saveFinanceItem — kalem kataloğu yazma (save_finance_item RPC)', () => {
  const KALEM_GIRDI: FinanceItemInput = {
    tur: 'gider',
    grup: 'mutfak-gida',
    etiket: 'Gıda alımı',
    varsayilanBelgeTuru: 'fatura',
  };

  function sonP(): Record<string, unknown> {
    const call = mockedRpc.mock.calls.at(-1);
    if (!call) throw new Error('supabase.rpc hiç çağrılmadı');
    return (call[1] as { p_org: string; p: Record<string, unknown> }).p;
  }

  it("rpc('save_finance_item', { p_org, p }) çağırır; isteğe bağlı hiçbir alan verilmezse p'de YOK; dönüş data.slug", async () => {
    mockedRpc.mockResolvedValue({ data: { slug: 'ozel-3' }, error: null } as never);

    const slug = await saveFinanceItem('org-1', KALEM_GIRDI);

    expect(mockedRpc).toHaveBeenCalledWith('save_finance_item', {
      p_org: 'org-1',
      p: { tur: 'gider', grup: 'mutfak-gida', etiket: 'Gıda alımı', varsayilanBelgeTuru: 'fatura' },
    });
    for (const anahtar of ['slug', 'aciklama', 'thpKodu', 'aktif', 'sira']) {
      expect(anahtarVar(sonP(), anahtar)).toBe(false);
    }
    expect(slug).toBe('ozel-3');
  });

  it('slug verilince (güncelleme) p.slug taşınır', async () => {
    mockedRpc.mockResolvedValue({ data: { slug: 'ozel-1' }, error: null } as never);

    await saveFinanceItem('org-1', { ...KALEM_GIRDI, slug: 'ozel-1' });

    expect(sonP().slug).toBe('ozel-1');
  });

  it("thpKodu '' (boş) için anahtar YOK; '793' verilince taşınır", async () => {
    mockedRpc.mockResolvedValue({ data: { slug: 'ozel-1' }, error: null } as never);

    await saveFinanceItem('org-1', { ...KALEM_GIRDI, thpKodu: '' });
    expect(anahtarVar(sonP(), 'thpKodu')).toBe(false);

    await saveFinanceItem('org-1', { ...KALEM_GIRDI, thpKodu: '793' });
    expect(anahtarVar(sonP(), 'thpKodu')).toBe(true);
    expect(sonP().thpKodu).toBe('793');
  });

  it('aciklama yalnız undefined değilse taşınır (boş dize dahil — açıklamayı temizlemek için)', async () => {
    mockedRpc.mockResolvedValue({ data: { slug: 'ozel-1' }, error: null } as never);

    await saveFinanceItem('org-1', { ...KALEM_GIRDI, aciklama: '' });
    expect(anahtarVar(sonP(), 'aciklama')).toBe(true);
    expect(sonP().aciklama).toBe('');

    await saveFinanceItem('org-1', { ...KALEM_GIRDI, aciklama: 'Aylık alımlar' });
    expect(sonP().aciklama).toBe('Aylık alımlar');
  });

  it('aktif: false ve sira: 0 (yanlış-benzeri ama tanımlı değerler) GÖNDERİLİR', async () => {
    mockedRpc.mockResolvedValue({ data: { slug: 'ozel-1' }, error: null } as never);

    await saveFinanceItem('org-1', { ...KALEM_GIRDI, aktif: false, sira: 0 });

    expect(anahtarVar(sonP(), 'aktif')).toBe(true);
    expect(sonP().aktif).toBe(false);
    expect(anahtarVar(sonP(), 'sira')).toBe(true);
    expect(sonP().sira).toBe(0);
  });

  it('hata durumunda Error(error.message) fırlatır (gecersiz_durum — 100 özel kalem tavanı)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_durum' } } as never);

    await expect(saveFinanceItem('org-1', KALEM_GIRDI)).rejects.toThrow('gecersiz_durum');
  });
});

describe('sikKullanilanKalemler — kalem seçicinin "Sık kullanılanlar" bölümü', () => {
  it('sıklığa göre azalan sıralar', () => {
    const satirlar = [{ kalem: 'a' }, { kalem: 'b' }, { kalem: 'b' }, { kalem: 'c' }, { kalem: 'c' }, { kalem: 'c' }];

    expect(sikKullanilanKalemler(satirlar)).toEqual(['c', 'b', 'a']);
  });

  it('eşitlikte dizide İLK görülen önce gelir', () => {
    expect(
      sikKullanilanKalemler([{ kalem: 'x' }, { kalem: 'y' }, { kalem: 'y' }, { kalem: 'x' }, { kalem: 'z' }]),
    ).toEqual(['x', 'y', 'z']);
    expect(sikKullanilanKalemler([{ kalem: 'y' }, { kalem: 'x' }, { kalem: 'x' }, { kalem: 'y' }])).toEqual(['y', 'x']);
  });

  it('kalemsiz (undefined) ve boş dizeli satırlar atlanır', () => {
    expect(sikKullanilanKalemler([{}, { kalem: '' }, { kalem: undefined }, { kalem: 'a' }, {}])).toEqual(['a']);
    expect(sikKullanilanKalemler([])).toEqual([]);
  });

  it('varsayılan sınır SIK_KULLANILAN_KALEM_SAYISI; n verilirse o kadar (0 dahil)', () => {
    const satirlar = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((kalem) => ({ kalem }));

    expect(SIK_KULLANILAN_KALEM_SAYISI).toBe(5);
    expect(sikKullanilanKalemler(satirlar)).toHaveLength(SIK_KULLANILAN_KALEM_SAYISI);
    expect(sikKullanilanKalemler(satirlar, 2)).toEqual(['a', 'b']);
    expect(sikKullanilanKalemler(satirlar, 0)).toEqual([]);
  });
});

describe('kalemEtiketi — slug → katalog etiketi', () => {
  const KALEMLER = [
    katalogKalemi('gida-alimi', 'Gıda alımı'),
    katalogKalemi('eski-kalem', 'Eski kalem', { aktif: false }),
  ];

  it('bulunan slug için katalog etiketini verir (pasif kalem dahil)', () => {
    expect(kalemEtiketi(KALEMLER, 'gida-alimi')).toBe('Gıda alımı');
    expect(kalemEtiketi(KALEMLER, 'eski-kalem')).toBe('Eski kalem');
  });

  it('bilinmeyen slug için undefined verir', () => {
    expect(kalemEtiketi(KALEMLER, 'yok-boyle-kalem')).toBeUndefined();
  });

  it('slug undefined ise (kalemsiz eski satır) undefined verir', () => {
    expect(kalemEtiketi(KALEMLER, undefined)).toBeUndefined();
  });
});

// ── G99 Koşu B — belge dosyası akışı (manage-finance-documents EF + finance-documents kovası) ──

const BELGE_YOLU =
  '11111111-1111-4111-8111-111111111111/expense/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.pdf';

// supabase-js'in FunctionsHttpError biçimi: edgeErrorCode context.json()
// gövdesinden { error: '<kod>' } okur (GERÇEK yardımcı, mock'lanmaz).
function edgeHatasi(kod: string): unknown {
  return {
    name: 'FunctionsHttpError',
    message: 'Edge Function returned a non-2xx status code',
    context: { json: vi.fn().mockResolvedValue({ error: kod }) },
  };
}

function belgeDosyasi(ad = 'fatura.pdf', tur = 'application/pdf', bayt = 4): File {
  return new File([new Uint8Array(bayt)], ad, { type: tur });
}

// storage.from(...) YALNIZ uploadToSignedUrl taşır: istemci başka bir storage
// metodu çağırırsa TypeError ile test düşer (kovaya yalnız imzalı yükleme).
function kuruKovaYuklemesi(sonuc: { error: { message: string } | null } = { error: null }) {
  const uploadToSignedUrl = vi.fn().mockResolvedValue({ data: null, ...sonuc });
  mockedStorageFrom.mockReturnValue({ uploadToSignedUrl } as unknown as ReturnType<typeof supabase.storage.from>);
  return uploadToSignedUrl;
}

describe('dosya akışı sabitleri — EF ve kova sözleşmesi', () => {
  it('EF adı, kova adı, kabul edilen türler ve boyut tavanı sözleşmeyle AYNI', () => {
    expect(FINANCE_DOCUMENTS_FUNCTION).toBe('manage-finance-documents');
    expect(FINANCE_BUCKET).toBe('finance-documents');
    expect(FINANCE_DOC_ACCEPT_TYPES).toEqual(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
    expect(FINANCE_DOC_MAX_BYTES).toBe(10 * 1024 * 1024);
  });
});

describe('requestFinanceUpload', () => {
  it.each(['income', 'expense'] as const)(
    "request-upload gövdesi BİREBİR (scope '%s'); dönüş { path, token, upload_sig }",
    async (scope) => {
      mockedInvoke.mockResolvedValue({
        data: { path: BELGE_YOLU, token: 'tok-1', upload_sig: 'imza-1' },
        error: null,
      } as never);

      const sonuc = await requestFinanceUpload('org-1', scope, 'kayit-1', belgeDosyasi());

      expect(mockedInvoke).toHaveBeenCalledTimes(1);
      expect(mockedInvoke).toHaveBeenCalledWith('manage-finance-documents', {
        body: {
          action: 'request-upload',
          organization_id: 'org-1',
          scope,
          entry_id: 'kayit-1',
          file_name: 'fatura.pdf',
          content_type: 'application/pdf',
        },
      });
      expect(sonuc).toEqual({ path: BELGE_YOLU, token: 'tok-1', upload_sig: 'imza-1' });
    },
  );

  it('EF hata kodu Error(kod) olarak fırlar', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: edgeHatasi('yetkisiz') } as never);

    await expect(requestFinanceUpload('org-1', 'income', 'inc-1', belgeDosyasi())).rejects.toThrow('yetkisiz');
  });
});

describe('finalizeFinanceFile', () => {
  it("finalize gövdesi { action, path, upload_sig, file_name }; dönüş EF'in path ve file_name değerleridir ({ path, fileName })", async () => {
    mockedInvoke.mockResolvedValue({ data: { path: BELGE_YOLU, file_name: 'ham-ad-temiz.pdf' }, error: null } as never);

    const sonuc = await finalizeFinanceFile(BELGE_YOLU, 'imza-1', 'ham/ad temiz.pdf');

    expect(mockedInvoke).toHaveBeenCalledTimes(1);
    expect(mockedInvoke).toHaveBeenCalledWith('manage-finance-documents', {
      body: { action: 'finalize', path: BELGE_YOLU, upload_sig: 'imza-1', file_name: 'ham/ad temiz.pdf' },
    });
    expect(sonuc).toEqual({ path: BELGE_YOLU, fileName: 'ham-ad-temiz.pdf' });
  });

  it('EF hata kodu Error(kod) olarak fırlar', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: edgeHatasi('nesne_bulunamadi') } as never);

    await expect(finalizeFinanceFile(BELGE_YOLU, 'imza-1', 'fatura.pdf')).rejects.toThrow('nesne_bulunamadi');
  });
});

describe('signFinanceFileView / deleteFinanceFile', () => {
  it('sign-view gövdesi { action, path }; dönüş imzalı url; kovaya istemciden dokunulmaz', async () => {
    mockedInvoke.mockResolvedValue({ data: { url: 'https://depo.example/imzali?token=abc' }, error: null } as never);

    const url = await signFinanceFileView(BELGE_YOLU);

    expect(mockedInvoke).toHaveBeenCalledWith('manage-finance-documents', {
      body: { action: 'sign-view', path: BELGE_YOLU },
    });
    expect(url).toBe('https://depo.example/imzali?token=abc');
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });

  it('sign-view EF hata kodu Error(kod) olarak fırlar', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: edgeHatasi('nesne_bulunamadi') } as never);

    await expect(signFinanceFileView(BELGE_YOLU)).rejects.toThrow('nesne_bulunamadi');
  });

  it('delete gövdesi { action, path }; dönüş yok; kovaya istemciden dokunulmaz', async () => {
    mockedInvoke.mockResolvedValue({ data: { ok: true }, error: null } as never);

    await expect(deleteFinanceFile(BELGE_YOLU)).resolves.toBeUndefined();

    expect(mockedInvoke).toHaveBeenCalledWith('manage-finance-documents', {
      body: { action: 'delete', path: BELGE_YOLU },
    });
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });

  it('delete EF hata kodu Error(kod) olarak fırlar', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: edgeHatasi('yetkisiz') } as never);

    await expect(deleteFinanceFile(BELGE_YOLU)).rejects.toThrow('yetkisiz');
  });
});

describe('uploadFinanceDocument — tür/boyut ön kontrolü + üç adımlı akış', () => {
  // Başarılı akışın iki EF yanıtı sırayla kurulur: request-upload, finalize.
  function kuruBasariliAkis(finalizeAdi = 'fatura.pdf') {
    mockedInvoke
      .mockResolvedValueOnce({ data: { path: BELGE_YOLU, token: 'tok-1', upload_sig: 'imza-1' }, error: null } as never)
      .mockResolvedValueOnce({ data: { path: BELGE_YOLU, file_name: finalizeAdi }, error: null } as never);
    return kuruKovaYuklemesi();
  }

  it("izinli olmayan tür (x-msdownload) 'gecersiz_girdi' ile reddedilir; EF ve kova ÇAĞRILMAZ", async () => {
    const dosya = belgeDosyasi('virus.exe', 'application/x-msdownload');

    await expect(uploadFinanceDocument('org-1', 'expense', 'exp-1', dosya)).rejects.toThrow('gecersiz_girdi');

    expect(mockedInvoke).not.toHaveBeenCalled();
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });

  it("11 MB pdf 'gecersiz_girdi' ile reddedilir; EF ve kova ÇAĞRILMAZ", async () => {
    const dosya = belgeDosyasi('buyuk.pdf', 'application/pdf', 11 * 1024 * 1024);

    await expect(uploadFinanceDocument('org-1', 'expense', 'exp-1', dosya)).rejects.toThrow('gecersiz_girdi');

    expect(mockedInvoke).not.toHaveBeenCalled();
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });

  it('tam 10 MB (sınır dahil) kabul edilir', async () => {
    const uploadToSignedUrl = kuruBasariliAkis();
    const dosya = belgeDosyasi('sinir.pdf', 'application/pdf', FINANCE_DOC_MAX_BYTES);

    await expect(uploadFinanceDocument('org-1', 'expense', 'exp-1', dosya)).resolves.toEqual({
      path: BELGE_YOLU,
      fileName: 'fatura.pdf',
    });
    expect(uploadToSignedUrl).toHaveBeenCalledTimes(1);
  });

  // Tür listesi sözleşmeden LITERAL yazılır (sabitler testi FINANCE_DOC_ACCEPT_TYPES'ın aynı olduğunu ayrıca kanıtlar).
  it.each(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])('%s türü ön kontrolden geçer ve akış tamamlanır', async (tur) => {
    kuruBasariliAkis();

    await expect(
      uploadFinanceDocument('org-1', 'income', 'inc-1', belgeDosyasi('belge', tur)),
    ).resolves.toMatchObject({ path: BELGE_YOLU });
    expect(mockedInvoke).toHaveBeenCalledTimes(2);
  });

  it("başarılı akış: invoke iki kez (request-upload, finalize), storage.from bir kez, uploadToSignedUrl bir kez; dönüş EF'in file_name'inden", async () => {
    const uploadToSignedUrl = kuruBasariliAkis('fatura-temiz.pdf');
    const dosya = belgeDosyasi();

    const sonuc = await uploadFinanceDocument('org-1', 'expense', 'exp-1', dosya);

    expect(mockedInvoke).toHaveBeenCalledTimes(2);
    expect(mockedInvoke).toHaveBeenNthCalledWith(1, 'manage-finance-documents', {
      body: {
        action: 'request-upload',
        organization_id: 'org-1',
        scope: 'expense',
        entry_id: 'exp-1',
        file_name: 'fatura.pdf',
        content_type: 'application/pdf',
      },
    });
    expect(mockedInvoke).toHaveBeenNthCalledWith(2, 'manage-finance-documents', {
      body: { action: 'finalize', path: BELGE_YOLU, upload_sig: 'imza-1', file_name: 'fatura.pdf' },
    });
    expect(mockedStorageFrom).toHaveBeenCalledTimes(1);
    expect(mockedStorageFrom).toHaveBeenCalledWith('finance-documents');
    expect(uploadToSignedUrl).toHaveBeenCalledTimes(1);
    expect(uploadToSignedUrl).toHaveBeenCalledWith(BELGE_YOLU, 'tok-1', dosya);
    expect(sonuc).toEqual({ path: BELGE_YOLU, fileName: 'fatura-temiz.pdf' });
  });

  it('yükleme hatası Error(mesaj) olarak fırlar ve finalize ÇAĞRILMAZ', async () => {
    mockedInvoke.mockResolvedValueOnce({
      data: { path: BELGE_YOLU, token: 'tok-1', upload_sig: 'imza-1' },
      error: null,
    } as never);
    kuruKovaYuklemesi({ error: { message: 'The object exceeded the maximum allowed size' } });

    await expect(uploadFinanceDocument('org-1', 'expense', 'exp-1', belgeDosyasi())).rejects.toThrow(
      'The object exceeded the maximum allowed size',
    );
    expect(mockedInvoke).toHaveBeenCalledTimes(1);
  });

  it("yükleme hatasının mesajı boşsa 'bilinmeyen' fırlar", async () => {
    mockedInvoke.mockResolvedValueOnce({
      data: { path: BELGE_YOLU, token: 'tok-1', upload_sig: 'imza-1' },
      error: null,
    } as never);
    kuruKovaYuklemesi({ error: { message: '' } });

    await expect(uploadFinanceDocument('org-1', 'expense', 'exp-1', belgeDosyasi())).rejects.toThrow('bilinmeyen');
  });

  it('request-upload hatası Error(kod) olarak fırlar; kovaya ve finalize adımına GEÇİLMEZ', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: null, error: edgeHatasi('nesne_bulunamadi') } as never);

    await expect(uploadFinanceDocument('org-1', 'expense', 'exp-1', belgeDosyasi())).rejects.toThrow(
      'nesne_bulunamadi',
    );
    expect(mockedInvoke).toHaveBeenCalledTimes(1);
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });

  it('finalize hatası Error(kod) olarak fırlar', async () => {
    mockedInvoke
      .mockResolvedValueOnce({ data: { path: BELGE_YOLU, token: 'tok-1', upload_sig: 'imza-1' }, error: null } as never)
      .mockResolvedValueOnce({ data: null, error: edgeHatasi('gecersiz_girdi') } as never);
    kuruKovaYuklemesi();

    await expect(uploadFinanceDocument('org-1', 'expense', 'exp-1', belgeDosyasi())).rejects.toThrow(
      'gecersiz_girdi',
    );
    expect(mockedInvoke).toHaveBeenCalledTimes(2);
  });
});

// G99 — mapFinanceError: EF'in yeni 404 kodu (nesne_bulunamadi) metne çevrilir;
// üç eski eşleme DEĞİŞMEDİ.
describe('mapFinanceError — G99 nesne_bulunamadi eşlemesi', () => {
  it("EF 'nesne_bulunamadi' kodu (api → Error(kod) → metin) 'Belge bulunamadı.' olur", async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: edgeHatasi('nesne_bulunamadi') } as never);

    const hata = await signFinanceFileView(BELGE_YOLU).catch((e: unknown) => e);

    expect(mapFinanceError(hata)).toBe('Belge bulunamadı.');
    expect(FINANCE_METIN.hatalar.nesne_bulunamadi).toBe('Belge bulunamadı.');
  });

  it('üç eski kod kendi metnine eşlenir; bilinmeyen kod genel metne düşer', () => {
    expect(mapFinanceError(new Error('yetkisiz'))).toBe(FINANCE_METIN.hatalar.yetkisiz);
    expect(mapFinanceError(new Error('gecersiz_girdi'))).toBe(FINANCE_METIN.hatalar.gecersiz_girdi);
    expect(mapFinanceError(new Error('gecersiz_durum'))).toBe(FINANCE_METIN.hatalar.gecersiz_durum);
    expect(mapFinanceError(new Error('bilinmeyen'))).toBe(FINANCE_METIN.hatalar.bilinmeyen);
  });
});
