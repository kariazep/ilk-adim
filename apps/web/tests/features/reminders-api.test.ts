// apps/web/tests/features/reminders-api.test.ts
// features/reminders/api.ts birim testleri (Aşama 16 Dalga 4 operasyon Görev
// 13). Kalıp: fees-api.test.ts (kendini döndüren + THENABLE query builder).
// Gecikmiş-liste toplu/gruplu sorgusu
// (fetchOverdueReminders) BURADA kanıtlanır — routes/reminders-manual.test.tsx
// bu fonksiyonu MOCK'lar, gerçek toplama/gün-hesabı mantığını test ETMEZ.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

import { supabase } from '../../src/lib/supabase';
import { reminderKeys, fetchOverdueReminders } from '../../src/features/reminders/api';
import { REMINDERS_METIN } from '../../src/features/reminders/messages';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);

// fees-api.test.ts İLE AYNI kendini-döndüren THENABLE builder — select/eq/is/or
// zincirinin nerede bittiği önemli değil (gerçek supabase-js PostgrestFilter
// Builder davranışı).
interface RemindersQueryBuilder {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  is: ReturnType<typeof vi.fn>;
  or: ReturnType<typeof vi.fn>;
  then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) => unknown;
}

const CHAIN_METHODS = ['select', 'eq', 'is', 'or'] as const;

function makeBuilder(result: { data: unknown; error: unknown }): RemindersQueryBuilder {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    or: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  } satisfies RemindersQueryBuilder;
  for (const key of CHAIN_METHODS) {
    builder[key].mockReturnValue(builder);
  }
  return builder;
}

beforeEach(() => {
  vi.resetAllMocks();
  // İstanbul-bugün 2026-08-06 (route testlerindeki fixture'larla AYNI takvim
  // günü — daysOverdue/`.or()` filtre string'i deterministik olsun diye).
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-08-06T10:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('reminderKeys', () => {
  it('org bazlı gecikmiş-liste anahtarı üretir', () => {
    expect(reminderKeys.overdue('org-1')).toEqual(['org', 'org-1', 'reminders', 'overdue']);
  });
});

describe('fetchOverdueReminders', () => {
  it('org+deleted_at filtreler; or() overdue + partial-gecikmiş (bugün İstanbul) İLE kurulur', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchOverdueReminders('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('invoices');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(builder.or).toHaveBeenCalledWith('status.eq.overdue,and(status.eq.partial,due_date.lt.2026-08-06)');
  });

  it('AYNI çocuğun birden fazla gecikmiş faturasını toplar (tutar+fatura sayısı+en eski vade)', async () => {
    const builder = makeBuilder({
      data: [
        {
          child_id: 'child-1',
          due_date: '2026-07-01',
          amount: '1000.00',
          payments: [{ amount: '200.00' }],
          children: {
            first_name: 'Ada',
            last_name: 'Yılmaz',
            child_guardians: [{ is_primary: true, guardians: { full_name: 'Ayşe Yılmaz' } }],
          },
        },
        {
          child_id: 'child-1',
          due_date: '2026-07-15',
          amount: '500.00',
          payments: [],
          children: {
            first_name: 'Ada',
            last_name: 'Yılmaz',
            child_guardians: [{ is_primary: true, guardians: { full_name: 'Ayşe Yılmaz' } }],
          },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchOverdueReminders('org-1');

    expect(rows).toEqual([
      {
        childId: 'child-1',
        childFirstName: 'Ada',
        childLastName: 'Yılmaz',
        guardianName: 'Ayşe Yılmaz',
        totalOverdue: 1300, // (1000-200) + (500-0)
        oldestDueDate: '2026-07-01',
        daysOverdue: 36, // 2026-07-01 → 2026-08-06
        invoiceCount: 2,
      },
    ]);
  });

  it('birden çok öğrenciyi en eski vade önce (en uzun gecikmiş üstte) sıralar', async () => {
    const builder = makeBuilder({
      data: [
        {
          child_id: 'child-yeni',
          due_date: '2026-08-01',
          amount: '300.00',
          payments: [],
          children: { first_name: 'Yeni', last_name: 'Gecikme', child_guardians: [] },
        },
        {
          child_id: 'child-eski',
          due_date: '2026-06-01',
          amount: '300.00',
          payments: [],
          children: { first_name: 'Eski', last_name: 'Gecikme', child_guardians: [] },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchOverdueReminders('org-1');

    expect(rows.map((r) => r.childId)).toEqual(['child-eski', 'child-yeni']);
  });

  it('birincil veli işaretlenmemişse guardianName null döner (documents/api.ts:fetchChildDocuments İLE AYNI ilke)', async () => {
    const builder = makeBuilder({
      data: [
        {
          child_id: 'child-1',
          due_date: '2026-07-01',
          amount: '300.00',
          payments: [],
          children: {
            first_name: 'Ada',
            last_name: 'Yılmaz',
            child_guardians: [{ is_primary: false, guardians: { full_name: 'İkincil Veli' } }],
          },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchOverdueReminders('org-1');
    expect(rows[0].guardianName).toBeNull();
  });

  it('sorgu hata dönerse fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'db patladı' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchOverdueReminders('org-1')).rejects.toThrow('db patladı');
  });

  // Embed `children!inner` DEĞİL `children` (Görev 13 düzeltme turu) — embed
  // null gelen satır DÜŞMEZ. Y5-3 (2026-12-07): muhasebe çocuk listesi yedeği
  // kalktı; gömmesi boş satır (ör. arşivlenmiş öğrencinin gecikmiş faturası)
  // RPC çağrılmadan i18n yer tutucusuna (REMINDERS_METIN.liste.cocukArsivli)
  // düşer, soyad boş, veli adı null.
  it('embed null gelen satırlar DÜŞMEZ; RPC çağrılmadan i18n yer tutucusuna düşer', async () => {
    const builder = makeBuilder({
      data: [
        { child_id: 'child-9', due_date: '2026-07-01', amount: '1000.00', payments: [{ amount: '200.00' }], children: null },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchOverdueReminders('org-1');

    expect(mockedRpc).not.toHaveBeenCalled();
    expect(rows).toEqual([
      {
        childId: 'child-9',
        childFirstName: REMINDERS_METIN.liste.cocukArsivli,
        childLastName: '',
        guardianName: null,
        totalOverdue: 800,
        oldestDueDate: '2026-07-01',
        daysOverdue: 36,
        invoiceCount: 1,
      },
    ]);
  });

  // owner/admin'in embed'i HER ZAMAN dolu geldiğinden (RLS onları zaten
  // kapsıyor) RPC hiç ÇAĞRILMAZ — davranışları/ağ trafiği DEĞİŞMEZ.
  it('embed doluysa RPC HİÇ çağrılmaz (owner/admin davranışı DEĞİŞMEZ)', async () => {
    const builder = makeBuilder({
      data: [
        {
          child_id: 'child-1',
          due_date: '2026-07-01',
          amount: '1000.00',
          payments: [{ amount: '200.00' }],
          children: {
            first_name: 'Ada',
            last_name: 'Yılmaz',
            child_guardians: [{ is_primary: true, guardians: { full_name: 'Ayşe Yılmaz' } }],
          },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchOverdueReminders('org-1');

    expect(mockedRpc).not.toHaveBeenCalled();
  });
});
