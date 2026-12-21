// apps/web/tests/features/medication-api.test.ts
// features/medication/api.ts — G20 Faz 5A kampüs filtresi birim testleri.
// transport-api.test.ts'teki AYNI kalıp: `supabase.from` self-döndüren
// builder ile mock'lanır. Y5-6: `fetchProfileNames` silindi; "İlacı veren"
// adı `given_by_name` kolonundan okunur, `log_medication` adı alır.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn(), rpc: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import { fetchMedicationLogs, logMedication, medicationKeys } from '../../src/features/medication/api';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('medicationKeys.today — G20 Faz 5A koşullu atlama', () => {
  it('kampus verilmeyince kısa (önek) anahtar döner', () => {
    expect(medicationKeys.today('org-1')).toEqual(['org', 'org-1', 'medication', 'today']);
  });

  it('kampus verilince anahtarın SON parçası olur', () => {
    expect(medicationKeys.today('org-1', 'loc-2')).toEqual(['org', 'org-1', 'medication', 'today', 'loc-2']);
  });
});

describe('fetchMedicationLogs — G20 Faz 5A kampüs filtresi', () => {
  // Kendini döndüren + THENABLE query builder — lottery-api.test.tsx'teki
  // AYNI kalıp (`.limit()` sonrası da `.eq()` çağrılabiliyor, api.ts'in
  // childId/locationId koşullu filtrelerinin GERÇEK sırasını yansıtır).
  function makeSelfReturningBuilder(result: { data: unknown; error: unknown }) {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      limit: vi.fn(),
      then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    builder.limit.mockReturnValue(builder);
    return builder;
  }

  it('locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchMedicationLogs('org-1', undefined, 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchMedicationLogs('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });

  it('childId VE locationId birlikte verilince ikisi de eq() ile uygulanır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchMedicationLogs('org-1', 'child-1', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('child_id', 'child-1');
    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });
});

// Y5-6 — "İlacı veren" adı hesabın profilinden DEĞİL, `given_by_name`
// kolonundan okunur; `profiles` sorgusu atılmaz.
describe('fetchMedicationLogs — Y5-6 given_by_name kolonu', () => {
  function makeBuilder(result: { data: unknown; error: unknown }) {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      limit: vi.fn(),
      then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    builder.limit.mockReturnValue(builder);
    return builder;
  }

  it('seçim metni given_by_name içerir; ad kolondan gelir, boş kolon null kalır; profiles sorgulanmaz', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'log-1',
          child_id: 'child-1',
          medication: 'Ventolin',
          note: null,
          given_by_name: 'Ayşe Öğretmen',
          given_at: '2026-12-08T09:00:00Z',
        },
        {
          id: 'log-2',
          child_id: 'child-1',
          medication: 'Parasetamol',
          note: 'Öğlen',
          given_by_name: null,
          given_at: '2026-12-07T09:00:00Z',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchMedicationLogs('org-1');

    expect(builder.select).toHaveBeenCalledWith('id,child_id,medication,note,given_by_name,given_at');
    expect(mockedFrom).toHaveBeenCalledTimes(1);
    expect(mockedFrom).not.toHaveBeenCalledWith('profiles');
    expect(rows).toEqual([
      {
        id: 'log-1',
        childId: 'child-1',
        medication: 'Ventolin',
        note: null,
        givenByName: 'Ayşe Öğretmen',
        givenAt: '2026-12-08T09:00:00Z',
      },
      {
        id: 'log-2',
        childId: 'child-1',
        medication: 'Parasetamol',
        note: 'Öğlen',
        givenByName: null,
        givenAt: '2026-12-07T09:00:00Z',
      },
    ]);
  });
});

describe('logMedication — Y5-6 p_given_by_name', () => {
  it('RPC beş adlı parametreyle çağrılır; ad p_given_by_name ile gider', async () => {
    mockedRpc.mockResolvedValue({ data: 'log-yeni', error: null } as unknown as Awaited<ReturnType<typeof supabase.rpc>>);

    const id = await logMedication('org-1', 'child-1', 'Ventolin', null, 'Ayşe Öğretmen');

    expect(mockedRpc).toHaveBeenCalledWith('log_medication', {
      p_org: 'org-1',
      p_child: 'child-1',
      p_medication: 'Ventolin',
      p_note: null,
      p_given_by_name: 'Ayşe Öğretmen',
    });
    expect(id).toBe('log-yeni');
  });

  it('ad yoksa p_given_by_name null gider', async () => {
    mockedRpc.mockResolvedValue({ data: 'log-yeni', error: null } as unknown as Awaited<ReturnType<typeof supabase.rpc>>);

    await logMedication('org-1', 'child-1', 'Ventolin', 'Not', null);

    expect(mockedRpc).toHaveBeenCalledWith('log_medication', expect.objectContaining({ p_given_by_name: null }));
  });
});
