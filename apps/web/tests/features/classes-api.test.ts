// apps/web/tests/features/classes-api.test.ts
// features/classes/api.ts birim testleri. Kalıp: settings-api.test.ts'teki
// from-zinciri mock'ları (mockedFrom.mockReturnValue({...})).
//
// Y4-7 — sınıfın öğretmeni bir personel kaydıdır: öğretmen adı
// `class_teachers(staff_member_id,staff_members(name))` gömmesiyle TEK sorguda gelir
// (class_teachers'ta staff_members'a tek yabancı anahtar var). Gömülü staff_members
// RLS nedeniyle null gelebilir; o satır ve personel kimliği boş (yalnız hesaplı) satır
// `teachers`a girmez. Seçenekler staff_members'tan (görevi öğretmen, etkin) okunur.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import {
  classKeys,
  fetchClasses,
  fetchClassDetail,
  createClass,
  updateClass,
  deleteClass,
  assignTeacher,
  removeTeacher,
  fetchTeacherOptions,
  fetchSinifTelefonListesi,
} from '../../src/features/classes/api';

const mockedFrom = vi.mocked(supabase.from);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('classKeys', () => {
  it('list/detail query key şekilleri', () => {
    // G20 Faz 5A — kampüs parçası opsiyonel; VERİLMEZSE anahtara HİÇ girmez
    // (invalidateQueries çağrılarının ÖNEK/prefix davranışı bozulmasın diye).
    expect(classKeys.list('org-1')).toEqual(['org', 'org-1', 'classes']);
    expect(classKeys.detail('org-1', 'class-1')).toEqual(['org', 'org-1', 'classes', 'detail', 'class-1']);
  });

  // G88 Dalga D — DÖRDÜNCÜ (opsiyonel üçüncü parametre) parça `yil`: kampus
  // VERİLMEDEN çağrılan (14 tüketici — invalidateQueries önek gerekçesi)
  // anahtar hâlâ 3 parçalı; kampus VERİLDİĞİNDE `yil` DAİMA eklenir
  // (varsayılan 'all').
  it('kampus verilince yil parçası eklenir (varsayılan "all")', () => {
    expect(classKeys.list('org-1', 'loc-1')).toEqual(['org', 'org-1', 'classes', 'loc-1', 'all']);
    expect(classKeys.list('org-1', 'loc-1', '2026-2027')).toEqual([
      'org',
      'org-1',
      'classes',
      'loc-1',
      '2026-2027',
    ]);
  });

  it('yillar query key şekli — list ile ÇAKIŞMAZ', () => {
    expect(classKeys.yillar('org-1', 'loc-1')).toEqual(['org', 'org-1', 'classes', 'loc-1', 'yillar']);
  });
});

describe('fetchClasses', () => {
  it('classes seçer, children(count) + class_teachers personel adı gömmesiyle okunur, color→colorIndex eşlenir', async () => {
    const classesOrder = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'class-1',
          name: 'Papatya',
          age_group: '3-4 yaş',
          capacity: 15,
          academic_year: '2026-2027',
          shift: 'sabah',
          color: 'class-3',
          location_id: 'loc-1',
          children: [{ count: 2 }],
          class_teachers: [
            { staff_member_id: 'staff-1', staff_members: { name: 'Ayşe Yılmaz' } },
            { staff_member_id: 'staff-2', staff_members: { name: 'Mehmet Demir' } },
          ],
        },
        {
          id: 'class-2',
          name: 'Lale',
          age_group: null,
          capacity: null,
          academic_year: '2026-2027',
          shift: null,
          color: null,
          location_id: 'loc-2',
          children: [{ count: 0 }],
          class_teachers: [],
        },
      ],
      error: null,
    });
    const classesIs = vi.fn(() => ({ order: classesOrder }));
    const classesEq = vi.fn(() => ({ is: classesIs }));
    const classesSelect = vi.fn(() => ({ eq: classesEq }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'classes') return { select: classesSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchClasses('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('classes');
    expect(mockedFrom).toHaveBeenCalledTimes(1);
    expect(classesSelect).toHaveBeenCalledWith(
      'id,name,age_group,capacity,academic_year,shift,color,location_id,children(count),class_teachers(staff_member_id,staff_members(name))',
    );
    expect(classesEq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(classesIs).toHaveBeenCalledWith('deleted_at', null);
    expect(classesOrder).toHaveBeenCalledWith('name');

    expect(result).toEqual([
      {
        id: 'class-1',
        name: 'Papatya',
        ageGroup: '3-4 yaş',
        capacity: 15,
        academicYear: '2026-2027',
        shift: 'sabah',
        colorIndex: 3,
        childCount: 2,
        teachers: [
          { staffId: 'staff-1', fullName: 'Ayşe Yılmaz' },
          { staffId: 'staff-2', fullName: 'Mehmet Demir' },
        ],
        locationId: 'loc-1',
      },
      {
        id: 'class-2',
        name: 'Lale',
        ageGroup: null,
        capacity: null,
        academicYear: '2026-2027',
        shift: null,
        colorIndex: 1,
        childCount: 0,
        teachers: [],
        locationId: 'loc-2',
      },
    ]);
  });

  it('gömülü staff_members null olan (RLS) ve personel kimliği boş (yalnız hesaplı) satır teachers listesine girmez', async () => {
    const classesOrder = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'class-1',
          name: 'Papatya',
          age_group: null,
          capacity: null,
          academic_year: '2026-2027',
          color: null,
          children: [{ count: 0 }],
          class_teachers: [
            { staff_member_id: 'staff-1', staff_members: null },
            { staff_member_id: null, staff_members: null },
            { staff_member_id: 'staff-3', staff_members: { name: 'Zehra Ak' } },
          ],
        },
      ],
      error: null,
    });
    const classesIs = vi.fn(() => ({ order: classesOrder }));
    const classesEq = vi.fn(() => ({ is: classesIs }));
    const classesSelect = vi.fn(() => ({ eq: classesEq }));
    mockedFrom.mockReturnValue({ select: classesSelect } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchClasses('org-1');

    expect(result[0].teachers).toEqual([{ staffId: 'staff-3', fullName: 'Zehra Ak' }]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const classesOrder = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const classesIs = vi.fn(() => ({ order: classesOrder }));
    const classesEq = vi.fn(() => ({ is: classesIs }));
    const classesSelect = vi.fn(() => ({ eq: classesEq }));
    mockedFrom.mockReturnValue({ select: classesSelect } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchClasses('org-1')).rejects.toThrow('boom');
  });

  it('geçersiz color değeri (class-9 vb.) colorIndex 1e düşer', async () => {
    const classesOrder = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'class-1',
          name: 'Papatya',
          age_group: null,
          capacity: null,
          academic_year: '2026-2027',
          color: 'class-9',
          children: [{ count: 0 }],
          class_teachers: [],
        },
      ],
      error: null,
    });
    const classesIs = vi.fn(() => ({ order: classesOrder }));
    const classesEq = vi.fn(() => ({ is: classesIs }));
    const classesSelect = vi.fn(() => ({ eq: classesEq }));
    mockedFrom.mockReturnValue({ select: classesSelect } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchClasses('org-1');
    expect(result[0].colorIndex).toBe(1);
  });

  // G20 Faz 5A — kampüs filtresi. Self-döndüren builder (children-api.test.ts
  // kalıbı) — locationId VARSA/YOKSA farklı derinlikte zincir kurulur.
  function makeSelfReturningBuilder(result: { data: unknown; error: unknown }) {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      is: vi.fn(),
      order: vi.fn().mockResolvedValue(result),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.is.mockReturnValue(builder);
    return builder;
  }

  it('locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchClasses('org-1', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchClasses('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });

  // G88 Dalga D — yıl süzgeci (routes/classes/index.tsx yıl Select'i).
  it('academicYear verilince .eq("academic_year", …) çağrılır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchClasses('org-1', undefined, '2026-2027');

    expect(builder.eq).toHaveBeenCalledWith('academic_year', '2026-2027');
  });

  // NEGATİF — üçüncü argüman verilmezse mevcut iki-argümanlı çağıranların
  // (14 tüketici) davranışı BİREBİR aynı kalır.
  it('academicYear verilmeyince .eq("academic_year", …) ÇAĞRILMAZ', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchClasses('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('academic_year', expect.anything());
  });

  it('locationId VE academicYear birlikte verilince ikisi de .eq() ile geçer', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchClasses('org-1', 'loc-1', '2025-2026');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
    expect(builder.eq).toHaveBeenCalledWith('academic_year', '2025-2026');
  });
});

describe('fetchClassDetail', () => {
  it('id+organization_id+deleted_at filtreli single() sorgusu, öğretmen adları birleşir', async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        id: 'class-1',
        name: 'Papatya',
        age_group: '3-4 yaş',
        capacity: 15,
        academic_year: '2026-2027',
        shift: 'ogle',
        color: 'class-2',
        location_id: 'loc-1',
        children: [{ count: 1 }],
        class_teachers: [{ staff_member_id: 'staff-1', staff_members: { name: 'Ayşe Yılmaz' } }],
      },
      error: null,
    });
    const classesIs = vi.fn(() => ({ single }));
    const classesEq2 = vi.fn(() => ({ is: classesIs }));
    const classesEq1 = vi.fn(() => ({ eq: classesEq2 }));
    const classesSelect = vi.fn(() => ({ eq: classesEq1 }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'classes') return { select: classesSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchClassDetail('org-1', 'class-1');

    expect(classesSelect).toHaveBeenCalledWith(expect.stringContaining('class_teachers(staff_member_id,staff_members(name))'));
    expect(classesEq1).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(classesEq2).toHaveBeenCalledWith('id', 'class-1');
    expect(classesIs).toHaveBeenCalledWith('deleted_at', null);
    expect(result).toEqual({
      id: 'class-1',
      name: 'Papatya',
      ageGroup: '3-4 yaş',
      capacity: 15,
      academicYear: '2026-2027',
      shift: 'ogle',
      colorIndex: 2,
      childCount: 1,
      teachers: [{ staffId: 'staff-1', fullName: 'Ayşe Yılmaz' }],
      locationId: 'loc-1',
    });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const single = vi.fn().mockResolvedValue({ data: null, error: { message: 'bulunamadi' } });
    const classesIs = vi.fn(() => ({ single }));
    const classesEq2 = vi.fn(() => ({ is: classesIs }));
    const classesEq1 = vi.fn(() => ({ eq: classesEq2 }));
    const classesSelect = vi.fn(() => ({ eq: classesEq1 }));
    mockedFrom.mockReturnValue({ select: classesSelect } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchClassDetail('org-1', 'class-1')).rejects.toThrow('bulunamadi');
  });
});

describe('createClass', () => {
  it('name/age_group/capacity/academic_year/color/location_id yazar; colorIndex → class-N; oluşan id döner', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: 'class-9' }, error: null });
    const select = vi.fn(() => ({ single }));
    const insert = vi.fn(() => ({ select }));
    mockedFrom.mockReturnValue({ insert } as unknown as ReturnType<typeof supabase.from>);

    const result = await createClass(
      'org-1',
      {
        name: 'Papatya',
        ageGroup: '3-4 yaş',
        capacity: 15,
        academicYear: '2026-2027',
        shift: 'sabah',
        locationId: 'loc-1',
      },
      3,
    );

    expect(mockedFrom).toHaveBeenCalledWith('classes');
    expect(insert).toHaveBeenCalledWith({
      organization_id: 'org-1',
      name: 'Papatya',
      age_group: '3-4 yaş',
      capacity: 15,
      academic_year: '2026-2027',
      shift: 'sabah',
      color: 'class-3',
      location_id: 'loc-1',
    });
    expect(result).toBe('class-9');
  });

  it('boş ageGroup null olarak, boş capacity null olarak, shift null olarak gönderilir', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: 'class-9' }, error: null });
    const select = vi.fn(() => ({ single }));
    const insert = vi.fn(() => ({ select }));
    mockedFrom.mockReturnValue({ insert } as unknown as ReturnType<typeof supabase.from>);

    await createClass(
      'org-1',
      { name: 'Papatya', ageGroup: '', academicYear: '2026-2027', shift: null, locationId: null },
      1,
    );

    expect(insert).toHaveBeenCalledWith({
      organization_id: 'org-1',
      name: 'Papatya',
      age_group: null,
      capacity: null,
      academic_year: '2026-2027',
      shift: null,
      color: 'class-1',
      location_id: null,
    });
  });

  // G20 Faz 4C — tek kampüslü okulda (alan formda GİZLİ) locationId null
  // gelir; BEFORE INSERT trigger'ı (set_location_id_default) yalnız
  // NEW.location_id IS NULL iken devreye girip org'un tek aktif kampüsünü
  // türetir — null GÖNDERMEK (EKSİK göndermekle AYNI etki) BİLEREK doğru.
  it('locationId null iken location_id null gönderilir (INSERT trigger türetsin diye)', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: 'class-9' }, error: null });
    const select = vi.fn(() => ({ single }));
    const insert = vi.fn(() => ({ select }));
    mockedFrom.mockReturnValue({ insert } as unknown as ReturnType<typeof supabase.from>);

    await createClass(
      'org-1',
      { name: 'Papatya', academicYear: '2026-2027', shift: null, locationId: null },
      1,
    );

    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ location_id: null }));
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const single = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const select = vi.fn(() => ({ single }));
    const insert = vi.fn(() => ({ select }));
    mockedFrom.mockReturnValue({ insert } as unknown as ReturnType<typeof supabase.from>);

    await expect(
      createClass('org-1', { name: 'Papatya', academicYear: '2026-2027', shift: null, locationId: null }, 1),
    ).rejects.toThrow('boom');
  });
});

describe('updateClass', () => {
  it('name/age_group/capacity/academic_year/shift/location_id günceller (color YOK)', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: null });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const update = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ update } as unknown as ReturnType<typeof supabase.from>);

    await updateClass('org-1', 'class-1', {
      name: 'Papatya',
      ageGroup: '3-4 yaş',
      capacity: 15,
      academicYear: '2026-2027',
      shift: 'ogle',
      locationId: 'loc-2',
    });

    expect(mockedFrom).toHaveBeenCalledWith('classes');
    expect(update).toHaveBeenCalledWith({
      name: 'Papatya',
      age_group: '3-4 yaş',
      capacity: 15,
      academic_year: '2026-2027',
      shift: 'ogle',
      location_id: 'loc-2',
    });
    expect(eq1).toHaveBeenCalledWith('id', 'class-1');
    expect(eq2).toHaveBeenCalledWith('organization_id', 'org-1');
  });

  // G20 Faz 4C — DÜZELTME (bulundu, düzeltildi bu görevde): classes.
  // location_id NOT NULL VE `set_location_id_default` YALNIZ INSERT'te
  // çalışır (UPDATE'te YOK) — `location_id: null` göndermek (tek kampüslü
  // okulda alan gizliyken) NOT NULL ihlaliyle PATLARDI. locationId null
  // iken anahtar TAMAMEN ATLANMALI (mevcut değer korunur).
  it('locationId null iken location_id ANAHTARI HİÇ GÖNDERİLMEZ (NOT NULL kolonunu boşa düşürmez)', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: null });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const update = vi.fn<(body: Record<string, unknown>) => { eq: typeof eq1 }>(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ update } as unknown as ReturnType<typeof supabase.from>);

    await updateClass('org-1', 'class-1', {
      name: 'Papatya',
      academicYear: '2026-2027',
      shift: null,
      locationId: null,
    });

    const gonderilenGovde = update.mock.calls[0]![0];
    expect('location_id' in gonderilenGovde).toBe(false);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: { message: 'yetkisiz' } });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const update = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ update } as unknown as ReturnType<typeof supabase.from>);

    await expect(
      updateClass('org-1', 'class-1', {
        name: 'Papatya',
        academicYear: '2026-2027',
        shift: null,
        locationId: null,
      }),
    ).rejects.toThrow('yetkisiz');
  });
});

describe('deleteClass', () => {
  it('soft delete: deleted_at günceller (§7 kuralı — hard delete YOK)', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: null });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const update = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ update } as unknown as ReturnType<typeof supabase.from>);

    await deleteClass('org-1', 'class-1');

    expect(mockedFrom).toHaveBeenCalledWith('classes');
    expect(update).toHaveBeenCalledWith({ deleted_at: expect.any(String) });
    expect(eq1).toHaveBeenCalledWith('id', 'class-1');
    expect(eq2).toHaveBeenCalledWith('organization_id', 'org-1');
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: { message: 'yetkisiz' } });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const update = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ update } as unknown as ReturnType<typeof supabase.from>);

    await expect(deleteClass('org-1', 'class-1')).rejects.toThrow('yetkisiz');
  });
});

describe('assignTeacher', () => {
  it('class_teachers insert (organization_id+class_id+staff_member_id), yükte user_id anahtarı YOK', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockedFrom.mockReturnValue({ insert } as unknown as ReturnType<typeof supabase.from>);

    await assignTeacher('org-1', 'class-1', 'staff-1');

    expect(mockedFrom).toHaveBeenCalledWith('class_teachers');
    expect(insert).toHaveBeenCalledWith({
      organization_id: 'org-1',
      class_id: 'class-1',
      staff_member_id: 'staff-1',
    });
    const yuk = insert.mock.calls[0]![0] as Record<string, unknown>;
    expect('user_id' in yuk).toBe(false);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const insert = vi.fn().mockResolvedValue({ error: { message: 'boom' } });
    mockedFrom.mockReturnValue({ insert } as unknown as ReturnType<typeof supabase.from>);

    await expect(assignTeacher('org-1', 'class-1', 'staff-1')).rejects.toThrow('boom');
  });

  // Y4-7 F6 — kampüs eşlemesi artık yalnız arayüz süzgecidir; 42501 özel bir koda çevrilmez,
  // ham mesajla fırlar (mapClassError onu genel hata metnine düşürür).
  it('42501 (RLS reddi) özel koda çevrilmez, Error(error.message) fırlatır', async () => {
    const mesaj = 'new row violates row-level security policy for table "class_teachers"';
    const insert = vi.fn().mockResolvedValue({ error: { code: '42501', message: mesaj } });
    mockedFrom.mockReturnValue({ insert } as unknown as ReturnType<typeof supabase.from>);

    await expect(assignTeacher('org-1', 'class-1', 'staff-1')).rejects.toThrow(mesaj);
  });
});

describe('removeTeacher', () => {
  it('class_teachers delete eq class_id+staff_member_id+organization_id', async () => {
    const eq3 = vi.fn().mockResolvedValue({ error: null });
    const eq2 = vi.fn(() => ({ eq: eq3 }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const del = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ delete: del } as unknown as ReturnType<typeof supabase.from>);

    await removeTeacher('org-1', 'class-1', 'staff-1');

    expect(mockedFrom).toHaveBeenCalledWith('class_teachers');
    expect(eq1).toHaveBeenCalledWith('class_id', 'class-1');
    expect(eq2).toHaveBeenCalledWith('staff_member_id', 'staff-1');
    expect(eq3).toHaveBeenCalledWith('organization_id', 'org-1');
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const eq3 = vi.fn().mockResolvedValue({ error: { message: 'boom' } });
    const eq2 = vi.fn(() => ({ eq: eq3 }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const del = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ delete: del } as unknown as ReturnType<typeof supabase.from>);

    await expect(removeTeacher('org-1', 'class-1', 'staff-1')).rejects.toThrow('boom');
  });
});

describe('fetchTeacherOptions', () => {
  function personelZinciriKur(sonuc: { data: unknown; error: { message: string } | null }) {
    const zincir = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn().mockResolvedValue(sonuc),
    };
    zincir.select.mockReturnValue(zincir);
    zincir.eq.mockReturnValue(zincir);
    mockedFrom.mockReturnValue(zincir as unknown as ReturnType<typeof supabase.from>);
    return zincir;
  }

  it('staff_members: okul + görevi ogretmen + etkin süzgeciyle, ada göre sıralı okur', async () => {
    const zincir = personelZinciriKur({
      data: [
        { id: 'staff-1', name: 'Ayşe Yılmaz', location_id: 'loc-1' },
        { id: 'staff-2', name: 'Mehmet Demir', location_id: 'loc-2' },
      ],
      error: null,
    });

    const result = await fetchTeacherOptions('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('staff_members');
    expect(mockedFrom).toHaveBeenCalledTimes(1);
    expect(zincir.select).toHaveBeenCalledWith('id,name,location_id');
    expect(zincir.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(zincir.eq).toHaveBeenCalledWith('role', 'ogretmen');
    expect(zincir.eq).toHaveBeenCalledWith('active', true);
    expect(zincir.order).toHaveBeenCalledWith('name');
    expect(result).toEqual([
      { staffId: 'staff-1', fullName: 'Ayşe Yılmaz', locationId: 'loc-1' },
      { staffId: 'staff-2', fullName: 'Mehmet Demir', locationId: 'loc-2' },
    ]);
  });

  it('kimse yoksa boş dizi döner', async () => {
    personelZinciriKur({ data: [], error: null });

    await expect(fetchTeacherOptions('org-1')).resolves.toEqual([]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    personelZinciriKur({ data: null, error: { message: 'boom' } });

    await expect(fetchTeacherOptions('org-1')).rejects.toThrow('boom');
  });
});

// Y4-5b F5 — sınıf telefon listesi: sınıfın etkin öğrencileri → velileri → telefon. Zincirin her
// adımı kendini döner, `await` thenable'ı sonuçla çözer (yöntem sırası ölçülmez, filtreler ölçülür).
describe('fetchSinifTelefonListesi', () => {
  function zincirKur(sonuc: { data: unknown; error: { message: string } | null }) {
    const zincir: Record<string, unknown> = {};
    for (const ad of ['select', 'eq', 'is', 'order']) zincir[ad] = vi.fn(() => zincir);
    zincir.then = (coz: (deger: unknown) => unknown, reddet: (e: unknown) => unknown) =>
      Promise.resolve(sonuc).then(coz, reddet);
    mockedFrom.mockReturnValue(zincir as unknown as ReturnType<typeof supabase.from>);
    return zincir as Record<'select' | 'eq' | 'is' | 'order', ReturnType<typeof vi.fn>>;
  }

  it('children tablosunu okul + sınıf + etkin durum + silinmemiş süzgeciyle okur', async () => {
    const zincir = zincirKur({ data: [], error: null });

    await fetchSinifTelefonListesi('org-1', 'class-1');

    expect(mockedFrom).toHaveBeenCalledWith('children');
    expect(zincir.select).toHaveBeenCalledWith(expect.stringContaining('child_guardians'));
    expect(zincir.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(zincir.eq).toHaveBeenCalledWith('class_id', 'class-1');
    expect(zincir.eq).toHaveBeenCalledWith('status', 'active');
    expect(zincir.is).toHaveBeenCalledWith('deleted_at', null);
  });

  it('iki velili çocuk iki satır; satırlar öğrenci adına göre sıralı; silinmiş ya da boş veli atlanır', async () => {
    zincirKur({
      data: [
        {
          first_name: 'Zeynep',
          last_name: 'Kaya',
          child_guardians: [{ guardians: { full_name: 'Ali Kaya', phone: '5550000001', deleted_at: null } }],
        },
        {
          first_name: 'Çağla',
          last_name: 'Demir',
          child_guardians: [
            { guardians: { full_name: 'Ayşe Demir', phone: '5550000002', deleted_at: null } },
            { guardians: { full_name: 'Mehmet Demir', phone: '5550000003', deleted_at: null } },
            { guardians: { full_name: 'Eski Veli', phone: '5550000009', deleted_at: '2026-01-01T00:00:00Z' } },
            { guardians: null },
          ],
        },
      ],
      error: null,
    });

    const satirlar = await fetchSinifTelefonListesi('org-1', 'class-1');

    expect(satirlar).toEqual([
      { ogrenci: 'Çağla Demir', veliAdi: 'Ayşe Demir', telefon: '5550000002' },
      { ogrenci: 'Çağla Demir', veliAdi: 'Mehmet Demir', telefon: '5550000003' },
      { ogrenci: 'Zeynep Kaya', veliAdi: 'Ali Kaya', telefon: '5550000001' },
    ]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    zincirKur({ data: null, error: { message: 'boom' } });

    await expect(fetchSinifTelefonListesi('org-1', 'class-1')).rejects.toThrow('boom');
  });
});
