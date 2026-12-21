// apps/web/tests/features/summaries-api.test.ts
// features/summaries/api.ts birim testleri — G58 B1 kampüs filtresi
// (opsiyonel locationId). Kalıp: classes-api.test.ts'teki `fetchClasses` testlerinin zincir-mock kalıbı
// (mockedFrom.mockImplementation((table) => …), her .eq() bir sonraki halkayı
// döndüren vi.fn(), son halka thenable/mockResolvedValue).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import {
  fetchOgretmenOzetiKadro,
  fetchBugunkuYoklama,
  fetchBugunkuRaporlar,
  fetchBekleyenMazeretSayisi,
  fetchVeliOzetiFinansalVeRiza,
  fetchVeliOzetiKayit,
} from '../../src/features/summaries/api';

const mockedFrom = vi.mocked(supabase.from);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('fetchBugunkuYoklama', () => {
  it('locationId verilince attendance sorgusuna location_id yüklemi eklenir', async () => {
    const eqLocation = vi.fn().mockResolvedValue({ data: [], error: null });
    const eqDate = vi.fn(() => ({ eq: eqLocation }));
    const eqOrg = vi.fn(() => ({ eq: eqDate }));
    const select = vi.fn(() => ({ eq: eqOrg }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await fetchBugunkuYoklama('org-1', 'loc-1');

    expect(select).toHaveBeenCalledWith('class_id,status');
    expect(eqOrg).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(eqLocation).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('locationId yokken location_id yüklemi HİÇ çağrılmadı (mevcut davranış)', async () => {
    const eqDate = vi.fn().mockResolvedValue({ data: [], error: null });
    const eqOrg = vi.fn(() => ({ eq: eqDate }));
    const select = vi.fn(() => ({ eq: eqOrg }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchBugunkuYoklama('org-1');

    expect(eqDate).toHaveBeenCalled();
    expect(result).toEqual([]);
    // eqDate'in dönüşünde 'eq' yok — location_id çağrısı yapılmamış olmalı,
    // burada ayrıca eqDate mockResolvedValue olduğundan zincir zaten burada
    // duruyor (bir sonraki .eq çağrılsaydı TypeError fırlatırdı).
  });
});

describe('fetchBugunkuRaporlar', () => {
  it('locationId verilince daily_reports sorgusuna location_id yüklemi eklenir', async () => {
    const eqLocation = vi.fn().mockResolvedValue({ data: [], error: null });
    const eqDate = vi.fn(() => ({ eq: eqLocation }));
    const eqOrg = vi.fn(() => ({ eq: eqDate }));
    const select = vi.fn(() => ({ eq: eqOrg }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await fetchBugunkuRaporlar('org-1', 'loc-1');

    expect(select).toHaveBeenCalledWith('children(class_id)');
    expect(eqLocation).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('locationId yokken location_id yüklemi HİÇ çağrılmadı (mevcut davranış)', async () => {
    const eqDate = vi.fn().mockResolvedValue({ data: [], error: null });
    const eqOrg = vi.fn(() => ({ eq: eqDate }));
    const select = vi.fn(() => ({ eq: eqOrg }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchBugunkuRaporlar('org-1');

    expect(result).toEqual([]);
  });
});

describe('fetchBekleyenMazeretSayisi', () => {
  it('locationId verilince absence_notices sorgusuna location_id yüklemi eklenir', async () => {
    const eqLocation = vi.fn().mockResolvedValue({ count: 3, data: [], error: null });
    const eqStatus = vi.fn(() => ({ eq: eqLocation }));
    const eqOrg = vi.fn(() => ({ eq: eqStatus }));
    const select = vi.fn(() => ({ eq: eqOrg }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchBekleyenMazeretSayisi('org-1', 'loc-1');

    expect(eqLocation).toHaveBeenCalledWith('location_id', 'loc-1');
    expect(result).toBe(3);
  });

  it('locationId yokken location_id yüklemi HİÇ çağrılmadı (mevcut davranış)', async () => {
    const eqStatus = vi.fn().mockResolvedValue({ count: 5, data: [], error: null });
    const eqOrg = vi.fn(() => ({ eq: eqStatus }));
    const select = vi.fn(() => ({ eq: eqOrg }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchBekleyenMazeretSayisi('org-1');

    expect(result).toBe(5);
  });
});

describe('fetchOgretmenOzetiKadro', () => {
  it('kadro sayısı sorgusunda location_id yüklemi eklenir VE izinli öğretmenler staff_members(location_id) gömmesiyle istemcide kampüse süzülür', async () => {
    // gorevde sayı zinciri: select().eq(org).eq(role).eq(active).eq(location_id)
    const gorevdeEqLocation = vi.fn().mockResolvedValue({ count: 2, error: null });
    const gorevdeEqActive = vi.fn(() => ({ eq: gorevdeEqLocation }));
    const gorevdeEqRole = vi.fn(() => ({ eq: gorevdeEqActive }));
    const gorevdeEqOrg = vi.fn(() => ({ eq: gorevdeEqRole }));
    const gorevdeSelect = vi.fn(() => ({ eq: gorevdeEqOrg }));

    // izinli zinciri: select().eq(org).eq(status).lte(start).gte(end)
    const izinliData = [
      { staff_id: 's1', staff_members: { role: 'ogretmen', location_id: 'loc-1' } },
      { staff_id: 's2', staff_members: { role: 'ogretmen', location_id: 'loc-2' } },
    ];
    const izinliGte = vi.fn().mockResolvedValue({ data: izinliData, error: null });
    const izinliLte = vi.fn(() => ({ gte: izinliGte }));
    const izinliEqStatus = vi.fn(() => ({ lte: izinliLte }));
    const izinliEqOrg = vi.fn(() => ({ eq: izinliEqStatus }));
    const izinliSelect = vi.fn(() => ({ eq: izinliEqOrg }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'staff_members') return { select: gorevdeSelect } as unknown as ReturnType<typeof supabase.from>;
      if (table === 'staff_leaves') return { select: izinliSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchOgretmenOzetiKadro('org-1', 'loc-1');

    expect(izinliSelect).toHaveBeenCalledWith('staff_id,staff_members(role,location_id)');
    expect(gorevdeEqLocation).toHaveBeenCalledWith('location_id', 'loc-1');
    expect(result.gorevdeSayisi).toBe(2);
    expect(result.izinliStaffIds).toEqual(['s1']);
  });

  it('locationId yokken kadro sayısı sorgusuna location_id yüklemi girmez ve tüm izinli öğretmenler döner', async () => {
    const gorevdeEqActive = vi.fn().mockResolvedValue({ count: 4, error: null });
    const gorevdeEqRole = vi.fn(() => ({ eq: gorevdeEqActive }));
    const gorevdeEqOrg = vi.fn(() => ({ eq: gorevdeEqRole }));
    const gorevdeSelect = vi.fn(() => ({ eq: gorevdeEqOrg }));

    const izinliData = [
      { staff_id: 's1', staff_members: { role: 'ogretmen', location_id: 'loc-1' } },
      { staff_id: 's2', staff_members: { role: 'ogretmen', location_id: 'loc-2' } },
    ];
    const izinliGte = vi.fn().mockResolvedValue({ data: izinliData, error: null });
    const izinliLte = vi.fn(() => ({ gte: izinliGte }));
    const izinliEqStatus = vi.fn(() => ({ lte: izinliLte }));
    const izinliEqOrg = vi.fn(() => ({ eq: izinliEqStatus }));
    const izinliSelect = vi.fn(() => ({ eq: izinliEqOrg }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'staff_members') return { select: gorevdeSelect } as unknown as ReturnType<typeof supabase.from>;
      if (table === 'staff_leaves') return { select: izinliSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchOgretmenOzetiKadro('org-1');

    expect(result.gorevdeSayisi).toBe(4);
    expect(result.izinliStaffIds).toEqual(['s1', 's2']);
  });

  it('hesabı olmayan (user_id boş) izinli öğretmen personel kimliğiyle izinliStaffIds listesine girer; öğretmen olmayan izinli girmez', async () => {
    const gorevdeEqActive = vi.fn().mockResolvedValue({ count: 1, error: null });
    const gorevdeEqRole = vi.fn(() => ({ eq: gorevdeEqActive }));
    const gorevdeEqOrg = vi.fn(() => ({ eq: gorevdeEqRole }));
    const gorevdeSelect = vi.fn(() => ({ eq: gorevdeEqOrg }));

    const izinliData = [
      { staff_id: 's-hesapsiz', staff_members: { user_id: null, role: 'ogretmen', location_id: 'loc-1' } },
      { staff_id: 's-yardimci', staff_members: { user_id: null, role: 'yardimci', location_id: 'loc-1' } },
      { staff_id: 's-gizli', staff_members: null },
    ];
    const izinliGte = vi.fn().mockResolvedValue({ data: izinliData, error: null });
    const izinliLte = vi.fn(() => ({ gte: izinliGte }));
    const izinliEqStatus = vi.fn(() => ({ lte: izinliLte }));
    const izinliEqOrg = vi.fn(() => ({ eq: izinliEqStatus }));
    const izinliSelect = vi.fn(() => ({ eq: izinliEqOrg }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'staff_members') return { select: gorevdeSelect } as unknown as ReturnType<typeof supabase.from>;
      if (table === 'staff_leaves') return { select: izinliSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchOgretmenOzetiKadro('org-1');

    expect(result.izinliStaffIds).toEqual(['s-hesapsiz']);
  });
});

describe('fetchVeliOzetiFinansalVeRiza', () => {
  it('children (loc-1) süzülür VE child_guardians yalnız süzülmüş çocuklara daraltılır', async () => {
    const baglantiEqOrg = vi.fn().mockResolvedValue({
      data: [
        { child_id: 'c1', guardian_id: 'g1' },
        { child_id: 'c2', guardian_id: 'g2' },
      ],
      error: null,
    });
    const baglantiSelect = vi.fn(() => ({ eq: baglantiEqOrg }));

    const cocukEqLocation = vi.fn().mockResolvedValue({
      data: [{ id: 'c1', class_id: null, photo_consent: true }],
      error: null,
    });
    const cocukIs = vi.fn(() => ({ eq: cocukEqLocation }));
    const cocukEqStatus = vi.fn(() => ({ is: cocukIs }));
    const cocukEqOrg = vi.fn(() => ({ eq: cocukEqStatus }));
    const cocukSelect = vi.fn(() => ({ eq: cocukEqOrg }));

    const faturaEqLocation = vi.fn().mockResolvedValue({ data: [], error: null });
    const faturaIs = vi.fn(() => ({ eq: faturaEqLocation }));
    const faturaEqOrg = vi.fn(() => ({ is: faturaIs }));
    const faturaSelect = vi.fn(() => ({ eq: faturaEqOrg }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'child_guardians') return { select: baglantiSelect } as unknown as ReturnType<typeof supabase.from>;
      if (table === 'children') return { select: cocukSelect } as unknown as ReturnType<typeof supabase.from>;
      if (table === 'invoices') return { select: faturaSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchVeliOzetiFinansalVeRiza('org-1', 'loc-1');

    expect(cocukEqLocation).toHaveBeenCalledWith('location_id', 'loc-1');
    expect(faturaEqLocation).toHaveBeenCalledWith('location_id', 'loc-1');
    expect(result.cocuklar).toEqual([{ id: 'c1', classId: null, photoConsent: true }]);
    expect(result.cocukVeliBaglantilari).toEqual([{ childId: 'c1', guardianId: 'g1' }]);
  });

  it('locationId yokken children/invoices sorgusuna location_id yüklemi girmez', async () => {
    const baglantiEqOrg = vi.fn().mockResolvedValue({ data: [], error: null });
    const baglantiSelect = vi.fn(() => ({ eq: baglantiEqOrg }));

    const cocukIs = vi.fn().mockResolvedValue({ data: [], error: null });
    const cocukEqStatus = vi.fn(() => ({ is: cocukIs }));
    const cocukEqOrg = vi.fn(() => ({ eq: cocukEqStatus }));
    const cocukSelect = vi.fn(() => ({ eq: cocukEqOrg }));

    const faturaIs = vi.fn().mockResolvedValue({ data: [], error: null });
    const faturaEqOrg = vi.fn(() => ({ is: faturaIs }));
    const faturaSelect = vi.fn(() => ({ eq: faturaEqOrg }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'child_guardians') return { select: baglantiSelect } as unknown as ReturnType<typeof supabase.from>;
      if (table === 'children') return { select: cocukSelect } as unknown as ReturnType<typeof supabase.from>;
      if (table === 'invoices') return { select: faturaSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchVeliOzetiFinansalVeRiza('org-1');

    expect(result.cocuklar).toEqual([]);
    expect(result.cocukVeliBaglantilari).toEqual([]);
  });
});

// Y4-8 F11 — Veli ve Aidat Takibi raporu davet sayısı taşımaz: kayıt sorgusu yalnız
// `guardians` tablosunu okur, `invitations` tablosuna HİÇ gitmez.
describe('fetchVeliOzetiKayit', () => {
  it('yalnız guardians okunur; invitations sorgulanmaz ve sonuçta davet alanı yoktur', async () => {
    const guardianIs = vi.fn().mockResolvedValue({
      data: [{ id: 'g1', full_name: 'Veli Bir' }],
      error: null,
    });
    const guardianEqOrg = vi.fn(() => ({ is: guardianIs }));
    const guardianSelect = vi.fn(() => ({ eq: guardianEqOrg }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'guardians') return { select: guardianSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchVeliOzetiKayit('org-1');

    expect(mockedFrom).toHaveBeenCalledTimes(1);
    expect(mockedFrom).not.toHaveBeenCalledWith('invitations');
    expect(guardianEqOrg).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(guardianSelect).toHaveBeenCalledWith('id,full_name');
    expect(result).toEqual({ guardians: [{ id: 'g1', fullName: 'Veli Bir' }] });
  });
});
