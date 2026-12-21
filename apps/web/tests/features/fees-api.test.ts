// apps/web/tests/features/fees-api.test.ts
// features/fees/api.ts + messages.ts birim testleri (Aşama 11 Görev 7).
// Kalıp: children-api.test.ts (kendini döndüren query builder + or()-kaçış
// yok, burada gerekmiyor) + staff-api.test.ts (functions.invoke + edgeErrorCode
// + birden çok tablo için mockedFrom.mockImplementation). Builder THENABLE
// yapılır (`then` metodu) çünkü fetchFeePlans/fetchChildFees zincirleri
// `.limit()` İLE BİTMEZ (`.order()`/`.maybeSingle()` son adım olabilir) —
// children-api.test.ts'teki "yalnız limit resolve eder" kalıbı BURADA
// yetersiz kalır (gerçek supabase-js PostgrestFilterBuilder'ın kendisi
// thenable'dır, bu mock o davranışı taklit eder).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    functions: { invoke: vi.fn() },
    rpc: vi.fn(),
    storage: { from: vi.fn() },
  },
}));

import { supabase } from '../../src/lib/supabase';
import {
  feeKeys,
  fetchFeePlans,
  fetchInvoicesPage,
  fetchChildFees,
  saveFeePlan,
  generateInvoices,
  recordPayment,
  cancelInvoice,
  invoiceKalan,
  fetchInvoiceDocuments,
  uploadInvoiceDocument,
  deleteInvoiceDocument,
  type InvoiceFilters,
} from '../../src/features/fees/api';
import { FEES_METIN, mapFeeError } from '../../src/features/fees/messages';

const mockedFrom = vi.mocked(supabase.from);
const mockedInvoke = vi.mocked(supabase.functions.invoke);
const mockedRpc = vi.mocked(supabase.rpc);

function functionsHttpError(body: Record<string, unknown>): unknown {
  return {
    name: 'FunctionsHttpError',
    message: 'Edge Function returned a non-2xx status code',
    context: { json: vi.fn().mockResolvedValue(body) } as unknown as Response,
  };
}

// Kendini döndüren + THENABLE query builder — select/eq/is/in/gte/lt/or/order
// HER ZAMAN aynı nesneyi döner; nesnenin kendisi `then` taşıdığından zincirin
// nerede bittiği ÖNEMLİ DEĞİL (`.limit(25)` ile de `.order(...).order(...)`
// ile de `await` aynı sonucu verir — gerçek supabase-js PostgrestFilterBuilder
// davranışı).
interface FeesQueryBuilder {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  is: ReturnType<typeof vi.fn>;
  in: ReturnType<typeof vi.fn>;
  gte: ReturnType<typeof vi.fn>;
  lt: ReturnType<typeof vi.fn>;
  or: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  maybeSingle: ReturnType<typeof vi.fn>;
  then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) => unknown;
}

const CHAIN_METHODS = ['select', 'eq', 'is', 'in', 'gte', 'lt', 'or', 'order', 'limit', 'maybeSingle'] as const;

function makeBuilder(result: { data: unknown; error: unknown }): FeesQueryBuilder {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    in: vi.fn(),
    gte: vi.fn(),
    lt: vi.fn(),
    or: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    maybeSingle: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  } satisfies FeesQueryBuilder;
  for (const key of CHAIN_METHODS) {
    builder[key].mockReturnValue(builder);
  }
  return builder;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('feeKeys', () => {
  it('plans/invoices/childFees query key şekilleri', () => {
    const filters: InvoiceFilters = { status: null, classId: null, month: null };
    // G20 Faz 5A — kampüs parçası opsiyonel; VERİLMEZSE anahtara HİÇ girmez.
    expect(feeKeys.plans('org-1')).toEqual(['org', 'org-1', 'fees', 'plans']);
    expect(feeKeys.plans('org-1', 'loc-1')).toEqual(['org', 'org-1', 'fees', 'plans', 'loc-1']);
    expect(feeKeys.invoices('org-1', filters, null)).toEqual(['org', 'org-1', 'fees', 'invoices', filters, null]);
    expect(feeKeys.invoices('org-1', filters, null, 'loc-1')).toEqual([
      'org',
      'org-1',
      'fees',
      'invoices',
      filters,
      null,
      'loc-1',
    ]);
    expect(feeKeys.invoices('org-1', filters, { dueDate: '2026-08-01', id: 'inv-1' })).toEqual([
      'org',
      'org-1',
      'fees',
      'invoices',
      filters,
      { dueDate: '2026-08-01', id: 'inv-1' },
    ]);
    expect(feeKeys.childFees('org-1', 'child-1')).toEqual(['org', 'org-1', 'fees', 'child', 'child-1']);
    expect(feeKeys.invoiceDocuments('org-1', 'inv-1')).toEqual([
      'org',
      'org-1',
      'fees',
      'invoice-documents',
      'inv-1',
    ]);
  });
});

// Y4-4 — aidata ödeme belgesi (Ödeme Belgeleri penceresi).
describe('fetchInvoiceDocuments', () => {
  it('payment_receipts: org + fatura süzgeci, silinmemişler, yeniden eskiye; snake_case → camelCase', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'r-1',
          file_path: 'org-1/inv-1/r-1.pdf',
          file_mime: 'application/pdf',
          created_at: '2026-11-20T10:00:00Z',
          status: 'onaylandi',
          payment_id: null,
          submitted_by: 'u-1',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as never);

    const sonuc = await fetchInvoiceDocuments('org-1', 'inv-1');

    expect(mockedFrom).toHaveBeenCalledWith('payment_receipts');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('invoice_id', 'inv-1');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(sonuc).toEqual([
      {
        id: 'r-1',
        filePath: 'org-1/inv-1/r-1.pdf',
        fileMime: 'application/pdf',
        createdAt: '2026-11-20T10:00:00Z',
        status: 'onaylandi',
        paymentId: null,
        submittedBy: 'u-1',
      },
    ]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedFrom.mockReturnValue(makeBuilder({ data: null, error: { message: 'boom' } }) as never);
    await expect(fetchInvoiceDocuments('org-1', 'inv-1')).rejects.toThrow('boom');
  });
});

describe('uploadInvoiceDocument', () => {
  const mockedStorageFrom = vi.mocked(supabase.storage.from);

  function pdf(boyut = 100): File {
    const file = new File(['%PDF-1.4'], 'dekont.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'size', { value: boyut });
    return file;
  }

  it('request-upload → uploadToSignedUrl → finalize zinciri; declared_amount GÖNDERİLMEZ', async () => {
    const uploadToSignedUrl = vi.fn().mockResolvedValue({ data: {}, error: null });
    mockedStorageFrom.mockReturnValue({ uploadToSignedUrl } as never);
    mockedInvoke
      .mockResolvedValueOnce({ data: { path: 'org-1/inv-1/r-1.pdf', token: 'tok', upload_sig: 'sig' }, error: null })
      .mockResolvedValueOnce({ data: { path: 'org-1/inv-1/r-1.pdf', receipt_id: 'r-1' }, error: null });
    const file = pdf();

    const id = await uploadInvoiceDocument('org-1', 'inv-1', file);

    expect(id).toBe('r-1');
    expect(mockedInvoke).toHaveBeenNthCalledWith(1, 'manage-payment-receipts', {
      body: {
        action: 'request-upload',
        organization_id: 'org-1',
        invoice_id: 'inv-1',
        file_name: 'dekont.pdf',
        content_type: 'application/pdf',
      },
    });
    expect(mockedStorageFrom).toHaveBeenCalledWith('payment-receipts');
    expect(uploadToSignedUrl).toHaveBeenCalledWith('org-1/inv-1/r-1.pdf', 'tok', file);
    expect(mockedInvoke).toHaveBeenNthCalledWith(2, 'manage-payment-receipts', {
      body: { action: 'finalize', path: 'org-1/inv-1/r-1.pdf', upload_sig: 'sig' },
    });
    const finalizeGovdesi = (mockedInvoke.mock.calls[1]?.[1] as { body: Record<string, unknown> }).body;
    expect(finalizeGovdesi).not.toHaveProperty('declared_amount');
  });

  it('yanlış tür ve 10 MB üstü dosya ağa çıkmadan gecersiz_girdi ile reddedilir', async () => {
    const metin = new File(['x'], 'not.txt', { type: 'text/plain' });
    await expect(uploadInvoiceDocument('org-1', 'inv-1', metin)).rejects.toThrow('gecersiz_girdi');
    await expect(uploadInvoiceDocument('org-1', 'inv-1', pdf(10 * 1024 * 1024 + 1))).rejects.toThrow(
      'gecersiz_girdi',
    );
    expect(mockedInvoke).not.toHaveBeenCalled();
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });

  it('finalize hatasında EF kodu (gecersiz_durum) Error olarak fırlatılır', async () => {
    mockedStorageFrom.mockReturnValue({ uploadToSignedUrl: vi.fn().mockResolvedValue({ data: {}, error: null }) } as never);
    mockedInvoke
      .mockResolvedValueOnce({ data: { path: 'p', token: 't', upload_sig: 's' }, error: null })
      .mockResolvedValueOnce({ data: null, error: functionsHttpError({ error: 'gecersiz_durum' }) as never });

    await expect(uploadInvoiceDocument('org-1', 'inv-1', pdf())).rejects.toThrow('gecersiz_durum');
  });
});

describe('deleteInvoiceDocument', () => {
  it('manage-payment-receipts delete eylemini yol ile çağırır', async () => {
    mockedInvoke.mockResolvedValue({ data: { ok: true }, error: null });

    await deleteInvoiceDocument('org-1/inv-1/r-1.pdf');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-payment-receipts', {
      body: { action: 'delete', path: 'org-1/inv-1/r-1.pdf' },
    });
  });
});

describe('fetchFeePlans', () => {
  it('org filtreli seçer, is_active desc + name asc sıralanır, amount Number()e çevrilir', async () => {
    const builder = makeBuilder({
      data: [
        { id: 'plan-1', name: 'Tam Gün', amount: '5000.00', currency: 'TRY', period: 'monthly', academic_year: '2026-2027', is_active: true },
        { id: 'plan-2', name: 'Yarım Gün', amount: '3000.00', currency: 'TRY', period: 'monthly', academic_year: null, is_active: false },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchFeePlans('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('fee_plans');
    expect(builder.select).toHaveBeenCalledWith('id,name,amount,currency,period,academic_year,is_active');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.order).toHaveBeenNthCalledWith(1, 'is_active', { ascending: false });
    expect(builder.order).toHaveBeenNthCalledWith(2, 'name', { ascending: true });

    expect(result).toEqual([
      { id: 'plan-1', name: 'Tam Gün', amount: 5000, currency: 'TRY', period: 'monthly', academicYear: '2026-2027', isActive: true },
      { id: 'plan-2', name: 'Yarım Gün', amount: 3000, currency: 'TRY', period: 'monthly', academicYear: null, isActive: false },
    ]);
  });

  // G20 Faz 5A — kampüs filtresi.
  it('locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchFeePlans('org-1', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchFeePlans('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchFeePlans('org-1')).rejects.toThrow('boom');
  });
});

const INVOICE_ROW_1 = {
  id: 'inv-1',
  child_id: 'child-1',
  due_date: '2026-08-01',
  amount: '5000.00',
  status: 'partial',
  note: null,
  fee_plans: { name: 'Tam Gün' },
  children: { first_name: 'Elif', last_name: 'Demir', class_id: 'class-1' },
  payments: [{ amount: '1000.00' }, { amount: '500.50' }],
  // G89-A — kalemsiz (eski) fatura: BOŞ dizi → toInvoiceRow'da kalemler=undefined.
  invoice_items: [],
};

const INVOICE_ROW_2 = {
  id: 'inv-2',
  child_id: 'child-2',
  due_date: '2026-07-15',
  amount: '3000.00',
  status: 'pending',
  note: 'Not',
  fee_plans: null,
  children: { first_name: 'Can', last_name: 'Yılmaz', class_id: null },
  payments: [],
  invoice_items: [],
};

describe('fetchInvoicesPage', () => {
  it('temel sorgu: select/eq(organization_id)/is(deleted_at) HER ZAMAN; filtre/cursor YOKSA eq(status)/or() ÇAĞRILMAZ; paidTotal payments toplamı', async () => {
    const builder = makeBuilder({ data: [INVOICE_ROW_1, INVOICE_ROW_2], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, null);

    expect(mockedFrom).toHaveBeenCalledWith('invoices');
    expect(builder.select).toHaveBeenCalledWith(
      'id,child_id,due_date,amount,status,note,location_id,fee_plans(name),children(first_name,last_name,class_id),payments(amount),invoice_items(id,sira,tur,ad,tutar,fee_adjustment_id)',
    );
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(builder.or).not.toHaveBeenCalled();
    expect(builder.gte).not.toHaveBeenCalled();
    expect(builder.lt).not.toHaveBeenCalled();
    expect(builder.order).toHaveBeenNthCalledWith(1, 'due_date', { ascending: false });
    expect(builder.order).toHaveBeenNthCalledWith(2, 'id', { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(25);

    expect(result).toEqual({
      rows: [
        {
          id: 'inv-1',
          childId: 'child-1',
          childFirstName: 'Elif',
          childLastName: 'Demir',
          classId: 'class-1',
          feePlanName: 'Tam Gün',
          dueDate: '2026-08-01',
          amount: 5000,
          paidTotal: 1500.5,
          status: 'partial',
          note: null,
        },
        {
          id: 'inv-2',
          childId: 'child-2',
          childFirstName: 'Can',
          childLastName: 'Yılmaz',
          classId: null,
          feePlanName: null,
          dueDate: '2026-07-15',
          amount: 3000,
          paidTotal: 0,
          status: 'pending',
          note: 'Not',
        },
      ],
      nextCursor: null,
    });
  });

  it('tam 25 satır dönerse nextCursor son satırdan kurulur; 24 ise null', async () => {
    const rows25 = Array.from({ length: 25 }, (_, i) => ({
      ...INVOICE_ROW_2,
      id: `inv-${i}`,
      due_date: `2026-07-${String(i + 1).padStart(2, '0')}`,
    }));
    const builder = makeBuilder({ data: rows25, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, null);

    expect(result.rows).toHaveLength(25);
    const last = rows25[24];
    expect(result.nextCursor).toEqual({ dueDate: last.due_date, id: last.id });

    const rows24 = rows25.slice(0, 24);
    const builder2 = makeBuilder({ data: rows24, error: null });
    mockedFrom.mockReturnValue(builder2 as unknown as ReturnType<typeof supabase.from>);
    const result2 = await fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, null);
    expect(result2.nextCursor).toBeNull();
  });

  // G20 Faz 5A — kampüs filtresi.
  it('locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, null, 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, null);

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });

  it('status filtresi: eq(status, ...)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchInvoicesPage('org-1', { status: 'overdue', classId: null, month: null }, null);

    expect(builder.eq).toHaveBeenCalledWith('status', 'overdue');
  });

  // Görev 13 düzeltme turu 1 (kontrolör Important-1) — classId VARSA embed
  // `!inner`e döner (Görev 9'daki ORİJİNAL davranış) — `!inner` OLMADAN bu
  // filtrenin hiçbir satırı dışlamadığı canlı ortamda kanıtlandı (task-13-report.md).
  it('classId filtresi: embed !inner + eq(children.class_id, ...)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchInvoicesPage('org-1', { status: null, classId: 'class-9', month: null }, null);

    expect(builder.select).toHaveBeenCalledWith(
      'id,child_id,due_date,amount,status,note,location_id,fee_plans(name),children!inner(first_name,last_name,class_id),payments(amount),invoice_items(id,sira,tur,ad,tutar,fee_adjustment_id)',
    );
    expect(builder.eq).toHaveBeenCalledWith('children.class_id', 'class-9');
    expect(mockedRpc).not.toHaveBeenCalled();
  });

  // classId YOKSA embed her zaman `children` (inner DEĞİL) — orijinal
  // düzeltmenin (bu dosyanın ilk turu) korunduğunu kilitler.
  it('classId YOKSA embed INNER DEĞİL (kurucu ve yönetici dahil)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, null);

    expect(builder.select).toHaveBeenCalledWith(
      'id,child_id,due_date,amount,status,note,location_id,fee_plans(name),children(first_name,last_name,class_id),payments(amount),invoice_items(id,sira,tur,ad,tutar,fee_adjustment_id)',
    );
  });

  it('month filtresi: [ay-başı, sonraki-ay-başı) — normal ay', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchInvoicesPage('org-1', { status: null, classId: null, month: '2026-08' }, null);

    expect(builder.gte).toHaveBeenCalledWith('due_date', '2026-08-01');
    expect(builder.lt).toHaveBeenCalledWith('due_date', '2026-09-01');
  });

  // Global Kısıtlar AYNEN kilit testi: '2026-12' → lt '2027-01-01' (yıl taşması).
  it('month filtresi: Aralık → Ocak yıl taşması (2026-12 → lt 2027-01-01)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchInvoicesPage('org-1', { status: null, classId: null, month: '2026-12' }, null);

    expect(builder.gte).toHaveBeenCalledWith('due_date', '2026-12-01');
    expect(builder.lt).toHaveBeenCalledWith('due_date', '2027-01-01');
  });

  it('cursor verilirse keyset or() ifadesi birebir kurulur', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, { dueDate: '2026-08-01', id: 'inv-9' });

    expect(builder.or).toHaveBeenCalledWith('due_date.lt.2026-08-01,and(due_date.eq.2026-08-01,id.lt.inv-9)');
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, null)).rejects.toThrow(
      'boom',
    );
  });

  // G89-A — toInvoiceRow'un invoice_items eşlemesi: sira ARTAN sıralı (DB'den
  // karışık sırayla gelse bile), tutar Number()'a çevrilir; BOŞ dizi ise
  // kalemler alanı hiç GÖRÜNMEZ (undefined — toEqual undefined'lı alanları
  // yok sayar, dosya başı Jest/Vitest kalıbı).
  it('invoice_items DOLUYSA kalemler sira ARTAN sıralı eşlenir (DB sırası karışık olsa bile)', async () => {
    const builder = makeBuilder({
      data: [
        {
          ...INVOICE_ROW_1,
          invoice_items: [
            { id: 'item-2', sira: 2, tur: 'ek_kalem', ad: 'Yemek', tutar: '500.00', fee_adjustment_id: 'fa-1' },
            { id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: '5000.00', fee_adjustment_id: null },
          ],
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, null);

    expect(result.rows[0].kalemler).toEqual([
      { id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000, feeAdjustmentId: null },
      { id: 'item-2', sira: 2, tur: 'ek_kalem', ad: 'Yemek', tutar: 500, feeAdjustmentId: 'fa-1' },
    ]);
  });

  it('invoice_items BOŞSA kalemler alanı undefined (eski/kalemsiz fatura)', async () => {
    const builder = makeBuilder({ data: [INVOICE_ROW_1], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, null);

    expect(result.rows[0].kalemler).toBeUndefined();
  });

  // Uygulamaya giren iki rolün (kurucu, yönetici) embed'i dolu gelir (RLS
  // onları kapsıyor); ad tamamlamak için ek bir RPC çağrısı YAPILMAZ.
  it('tüm satırların embed’i doluysa RPC HİÇ çağrılmaz (kurucu ve yönetici)', async () => {
    const builder = makeBuilder({ data: [INVOICE_ROW_1, INVOICE_ROW_2], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, null);

    expect(mockedRpc).not.toHaveBeenCalled();
  });

  // Görev 13 düzeltme turu 1 (kontrolör Minor-3) — embed null (çocuk kaydı
  // görünmüyor: arşivlenmiş/silinmiş): boş string YERİNE i18n yer tutucusu
  // (FEES_METIN.faturalar.cocukArsivli) gösterilir. Y4-9b — muhasebe dar
  // listesi (accounting_children_list) kalktı: ad tamamlamak için RPC ÇAĞRILMAZ.
  it('embed null (arşivli öğrenci): boş string YERİNE i18n yer tutucusu, RPC çağrılmaz', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'inv-10',
          child_id: 'child-arsivli',
          due_date: '2026-08-01',
          amount: '5000.00',
          status: 'overdue',
          note: null,
          fee_plans: null,
          children: null,
          payments: [],
          invoice_items: [],
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchInvoicesPage('org-1', { status: null, classId: null, month: null }, null);

    expect(result.rows[0].childFirstName).toBe(FEES_METIN.faturalar.cocukArsivli);
    expect(result.rows[0].childLastName).toBe('');
    expect(mockedRpc).not.toHaveBeenCalled();
  });
});

// Görev 9 incelemesi (Bulgu 2) — routes/fees/index.tsx (satır "kalan" kolonu)
// VE payment-sheet.tsx (fatura özeti) bu hesabı BAĞIMSIZ tekrarlıyordu (biri
// 2 hane yuvarlıyor biri yuvarlamıyordu). Tek kaynağa çıkarıldı — burada
// yuvarlama davranışı doğrudan kilitlenir.
describe('invoiceKalan', () => {
  it('amount - paidTotal döner', () => {
    expect(invoiceKalan({ amount: 5000, paidTotal: 1500.5 })).toBe(3499.5);
  });

  it('tam ödenmişse 0 döner', () => {
    expect(invoiceKalan({ amount: 3000, paidTotal: 3000 })).toBe(0);
  });

  it('kayan nokta artıklarını 2 haneye yuvarlar', () => {
    // 0.1 + 0.2 kalıbının AYNISI — ham IEEE-754 çıkarımı 1099.9999999999998
    // verir, invoiceKalan bunu 1100'e yuvarlamalı.
    expect(invoiceKalan({ amount: 1100, paidTotal: 0.001 })).toBe(1100);
    expect(invoiceKalan({ amount: 1000.3, paidTotal: 200.1 })).toBe(800.2);
  });
});

describe('fetchChildFees', () => {
  it('açık faturalar (pending/partial/overdue, deleted_at null, due_date asc) + son 5 tahsilat (invoices!inner, paid_at desc)', async () => {
    const invoicesBuilder = makeBuilder({ data: [INVOICE_ROW_1], error: null });
    const paymentsBuilder = makeBuilder({
      data: [
        {
          id: 'pay-1',
          amount: '1000.00',
          paid_at: '2026-07-20',
          method: 'cash',
          received_by_name: 'Ayşe Yılmaz',
          invoices: { due_date: '2026-08-01' },
        },
        {
          id: 'pay-2',
          amount: '500.50',
          paid_at: '2026-07-10',
          method: 'transfer',
          received_by_name: null,
          invoices: { due_date: '2026-08-01' },
        },
      ],
      error: null,
    });
    mockedFrom.mockImplementation((table: string) => {
      if (table === 'invoices') return invoicesBuilder as unknown as ReturnType<typeof supabase.from>;
      if (table === 'payments') return paymentsBuilder as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchChildFees('org-1', 'child-1');

    expect(mockedFrom).toHaveBeenCalledWith('invoices');
    expect(invoicesBuilder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(invoicesBuilder.eq).toHaveBeenCalledWith('child_id', 'child-1');
    expect(invoicesBuilder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(invoicesBuilder.in).toHaveBeenCalledWith('status', ['pending', 'partial', 'overdue']);
    expect(invoicesBuilder.order).toHaveBeenCalledWith('due_date', { ascending: true });

    expect(mockedFrom).toHaveBeenCalledWith('payments');
    expect(paymentsBuilder.select).toHaveBeenCalledWith(
      'id,amount,paid_at,method,received_by_name,invoices!inner(due_date)',
    );
    expect(paymentsBuilder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(paymentsBuilder.eq).toHaveBeenCalledWith('invoices.child_id', 'child-1');
    expect(paymentsBuilder.order).toHaveBeenCalledWith('paid_at', { ascending: false });
    expect(paymentsBuilder.limit).toHaveBeenCalledWith(5);

    expect(result).toEqual({
      openInvoices: [
        {
          id: 'inv-1',
          childId: 'child-1',
          childFirstName: 'Elif',
          childLastName: 'Demir',
          classId: 'class-1',
          feePlanName: 'Tam Gün',
          dueDate: '2026-08-01',
          amount: 5000,
          paidTotal: 1500.5,
          status: 'partial',
          note: null,
        },
      ],
      recentPayments: [
        {
          id: 'pay-1',
          amount: 1000,
          paidAt: '2026-07-20',
          method: 'cash',
          invoiceDueDate: '2026-08-01',
          receivedByName: 'Ayşe Yılmaz',
        },
        {
          id: 'pay-2',
          amount: 500.5,
          paidAt: '2026-07-10',
          method: 'transfer',
          invoiceDueDate: '2026-08-01',
          receivedByName: null,
        },
      ],
    });
  });

  it('invoices sorgusu hata verirse Error fırlatır, payments sorgusu ÇAĞRILMAZ', async () => {
    const invoicesBuilder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockImplementation((table: string) => {
      if (table === 'invoices') return invoicesBuilder as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    await expect(fetchChildFees('org-1', 'child-1')).rejects.toThrow('boom');
  });

  it('payments sorgusu hata verirse Error fırlatır', async () => {
    const invoicesBuilder = makeBuilder({ data: [], error: null });
    const paymentsBuilder = makeBuilder({ data: null, error: { message: 'odeme hatasi' } });
    mockedFrom.mockImplementation((table: string) => {
      if (table === 'invoices') return invoicesBuilder as unknown as ReturnType<typeof supabase.from>;
      if (table === 'payments') return paymentsBuilder as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    await expect(fetchChildFees('org-1', 'child-1')).rejects.toThrow('odeme hatasi');
  });
});

describe('saveFeePlan', () => {
  it('oluşturma modu (feePlanId YOK) → fee_plan_id null; camelCase→snake_case eşlemesi TAM-OBJE', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'plan-9' }, error: null });

    const result = await saveFeePlan('org-1', {
      name: 'Tam Gün',
      amount: 5000,
      period: 'monthly',
      academicYear: '2026-2027',
      isActive: true,
    });

    expect(mockedInvoke).toHaveBeenCalledWith('manage-fees', {
      body: {
        action: 'save-plan',
        payload: {
          organization_id: 'org-1',
          fee_plan_id: null,
          name: 'Tam Gün',
          amount: 5000,
          period: 'monthly',
          academic_year: '2026-2027',
          is_active: true,
        },
      },
    });
    expect(result).toBe('plan-9');
  });

  it('güncelleme modu (feePlanId VAR) → fee_plan_id dolu gider', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'plan-1' }, error: null });

    await saveFeePlan('org-1', {
      feePlanId: 'plan-1',
      name: 'Tam Gün',
      amount: 5000,
      period: 'monthly',
      academicYear: null,
      isActive: false,
    });

    const call = mockedInvoke.mock.calls[0][1] as { body: { payload: { fee_plan_id: string | null } } };
    expect(call.body.payload.fee_plan_id).toBe('plan-1');
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'plan_bulunamadi' }) });

    await expect(
      saveFeePlan('org-1', { name: 'x', amount: 1, period: 'monthly', academicYear: null, isActive: true }),
    ).rejects.toThrow('plan_bulunamadi');
  });
});

describe('generateInvoices', () => {
  it('payload TAM-OBJE camelCase→snake_case; created/skipped döner', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: { created: 3, skipped: 1 } }, error: null });

    const result = await generateInvoices('org-1', {
      feePlanId: 'plan-1',
      dueDate: '2026-09-01',
      childIds: ['child-1', 'child-2'],
    });

    expect(mockedInvoke).toHaveBeenCalledWith('manage-fees', {
      body: {
        action: 'generate-invoices',
        payload: {
          organization_id: 'org-1',
          fee_plan_id: 'plan-1',
          due_date: '2026-09-01',
          child_ids: ['child-1', 'child-2'],
        },
      },
    });
    expect(result).toEqual({ created: 3, skipped: 1 });
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'yetkisiz' }) });

    await expect(
      generateInvoices('org-1', { feePlanId: 'plan-1', dueDate: '2026-09-01', childIds: ['child-1'] }),
    ).rejects.toThrow('yetkisiz');
  });
});

describe('recordPayment', () => {
  it('payload TAM-OBJE camelCase→snake_case; yeni status döner', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'paid' }, error: null });

    const result = await recordPayment('org-1', {
      invoiceId: 'inv-1',
      amount: 5000,
      paidAt: '2026-08-01',
      method: 'cash',
      note: 'Elden alındı',
      receivedByName: 'Ayşe Yılmaz',
    });

    // Y5-6 — yükte `received_by_name` anahtarı (paketler arası sabit ad).
    expect(mockedInvoke).toHaveBeenCalledWith('manage-fees', {
      body: {
        action: 'record-payment',
        payload: {
          organization_id: 'org-1',
          invoice_id: 'inv-1',
          amount: 5000,
          paid_at: '2026-08-01',
          method: 'cash',
          note: 'Elden alındı',
          received_by_name: 'Ayşe Yılmaz',
        },
      },
    });
    expect(result).toBe('paid');
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'tutar_asimi' }) });

    await expect(
      recordPayment('org-1', {
        invoiceId: 'inv-1',
        amount: 5000,
        paidAt: '2026-08-01',
        method: 'cash',
        note: null,
        receivedByName: null,
      }),
    ).rejects.toThrow('tutar_asimi');
  });
});

describe('cancelInvoice', () => {
  it('payload TAM-OBJE: organization_id + invoice_id', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: null }, error: null });

    await cancelInvoice('org-1', 'inv-1');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-fees', {
      body: { action: 'cancel-invoice', payload: { organization_id: 'org-1', invoice_id: 'inv-1' } },
    });
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'iptal_edilemez' }) });

    await expect(cancelInvoice('org-1', 'inv-1')).rejects.toThrow('iptal_edilemez');
  });
});

describe('mapFeeError', () => {
  it('6 literal kodun her biri kendi Türkçe mesajını döner', () => {
    expect(mapFeeError(new Error('yetkisiz'))).toBe(FEES_METIN.hatalar.yetkisiz);
    expect(mapFeeError(new Error('gecersiz_girdi'))).toBe(FEES_METIN.hatalar.gecersiz_girdi);
    expect(mapFeeError(new Error('plan_bulunamadi'))).toBe(FEES_METIN.hatalar.plan_bulunamadi);
    expect(mapFeeError(new Error('fatura_bulunamadi'))).toBe(FEES_METIN.hatalar.fatura_bulunamadi);
    expect(mapFeeError(new Error('tutar_asimi'))).toBe(FEES_METIN.hatalar.tutar_asimi);
    expect(mapFeeError(new Error('iptal_edilemez'))).toBe(FEES_METIN.hatalar.iptal_edilemez);
  });

  it('ağ hatası ("Failed to fetch") → baglanti mesajı', () => {
    expect(mapFeeError(new Error('Failed to fetch'))).toBe(FEES_METIN.hatalar.baglanti);
  });

  it('bilinmeyen kod / Error olmayan değer → bilinmeyen mesajı', () => {
    expect(mapFeeError(new Error('baska_bir_kod'))).toBe(FEES_METIN.hatalar.bilinmeyen);
    expect(mapFeeError('string hata')).toBe(FEES_METIN.hatalar.bilinmeyen);
    expect(mapFeeError(undefined)).toBe(FEES_METIN.hatalar.bilinmeyen);
  });
});
