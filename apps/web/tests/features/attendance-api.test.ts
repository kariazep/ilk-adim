// apps/web/tests/features/attendance-api.test.ts
// features/attendance/api.ts + messages.ts birim testleri (Aşama 9 Görev 4).
// Kalıp: children-api.test.ts (supabase mock kalıbı, resetAllMocks) +
// classes-api.test.ts/staff-api.test.ts (SABİT-DERİNLİKLİ from-zinciri: her
// adım yeni bir plain-object döner, mockedFrom.mockImplementation(table=>...)
// ile birden fazla tablo ayırt edilir). fetchDailySheet/fetchPickupGuardians/
// fetchChildHistory/fetchGuardianNames'in HİÇBİRİNDE opsiyonel filtre YOK
// (fetchChildrenPage'deki değişken derinlik burada gerekmiyor) — bu yüzden
// children-api.test.ts'teki KENDİNİ DÖNDÜREN builder değil, classes/staff'taki
// sabit-zincir kalıbı kullanılır.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn(), rpc: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import {
  attendanceKeys,
  fetchDailySheet,
  saveAttendance,
  fetchPickupGuardians,
  fetchPickupContacts,
  fetchChildHistory,
  fetchGuardianNames,
} from '../../src/features/attendance/api';
import { ATTENDANCE_METIN, mapAttendanceError } from '../../src/features/attendance/messages';
import type { SaveAttendanceInput } from '@shared/attendance';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  // vi.setSystemTime'ın sonraki testlere SIZMAMASI için (children-detail.test.tsx
  // İLE AYNI temizlik).
  vi.useRealTimers();
});

describe('attendanceKeys', () => {
  it('daily/childHistory query key şekilleri', () => {
    expect(attendanceKeys.daily('org-1', 'class-1', '2026-07-29')).toEqual([
      'org',
      'org-1',
      'attendance',
      'daily',
      'class-1',
      '2026-07-29',
    ]);
    expect(attendanceKeys.childHistory('org-1', 'child-1')).toEqual([
      'org',
      'org-1',
      'attendance',
      'child',
      'child-1',
    ]);
  });
});

describe('fetchDailySheet', () => {
  it('İKİ sorgu: children (org+class+deleted_at+status in) + attendance (org+class+date), istemci birleşimi — işaretsiz çocuk status:null', async () => {
    const childrenOrder = vi.fn().mockResolvedValue({
      data: [
        { id: 'child-1', first_name: 'Elif', last_name: 'Demir' },
        { id: 'child-2', first_name: 'Can', last_name: 'Yılmaz' },
      ],
      error: null,
    });
    const childrenIn = vi.fn(() => ({ order: childrenOrder }));
    const childrenIs = vi.fn(() => ({ in: childrenIn }));
    const childrenEq2 = vi.fn(() => ({ is: childrenIs }));
    const childrenEq1 = vi.fn(() => ({ eq: childrenEq2 }));
    const childrenSelect = vi.fn(() => ({ eq: childrenEq1 }));

    const attendanceEq3 = vi.fn().mockResolvedValue({
      data: [
        {
          child_id: 'child-1',
          status: 'present',
          check_in_at: '2026-07-29T07:30:00.000Z',
          check_out_at: null,
          picked_up_by: null,
          // G22 Faz 5 fix turu 1 (Opus incelemesi CRITICAL 1) — child-1
          // BİLEREK bir ONAYLI KİŞİ'ye teslim edilmiş kaydedilir; aşağıdaki
          // result assertion'ı bunun DailySheetRow.pickedUpByContact'a doğru
          // eşlendiğini kanıtlar (ÖNCEDEN select'te hiç YOKTU).
          picked_up_by_contact: 'c-1',
          note: 'Erken geldi',
        },
      ],
      error: null,
    });
    const attendanceEq2 = vi.fn(() => ({ eq: attendanceEq3 }));
    const attendanceEq1 = vi.fn(() => ({ eq: attendanceEq2 }));
    const attendanceSelect = vi.fn(() => ({ eq: attendanceEq1 }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'children') return { select: childrenSelect } as unknown as ReturnType<typeof supabase.from>;
      if (table === 'attendance')
        return { select: attendanceSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchDailySheet('org-1', 'class-1', '2026-07-29');

    expect(mockedFrom).toHaveBeenCalledWith('children');
    expect(childrenSelect).toHaveBeenCalledWith('id,first_name,last_name');
    expect(childrenEq1).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(childrenEq2).toHaveBeenCalledWith('class_id', 'class-1');
    expect(childrenIs).toHaveBeenCalledWith('deleted_at', null);
    expect(childrenIn).toHaveBeenCalledWith('status', ['active', 'on_leave']);
    expect(childrenOrder).toHaveBeenCalledWith('first_name');

    expect(mockedFrom).toHaveBeenCalledWith('attendance');
    // G22 Faz 5 fix turu 1 (Opus incelemesi CRITICAL 1) — picked_up_by_contact
    // artık select'te; ÖNCEDEN eksikti (bir contact seçimi hem okunamıyor
    // HEM her yeniden-kayıtta sessizce siliniyordu).
    expect(attendanceSelect).toHaveBeenCalledWith(
      'child_id,status,check_in_at,check_out_at,picked_up_by,picked_up_by_contact,note',
    );
    expect(attendanceEq1).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(attendanceEq2).toHaveBeenCalledWith('class_id', 'class-1');
    expect(attendanceEq3).toHaveBeenCalledWith('date', '2026-07-29');

    expect(result).toEqual([
      {
        childId: 'child-1',
        firstName: 'Elif',
        lastName: 'Demir',
        status: 'present',
        checkInAt: '2026-07-29T07:30:00.000Z',
        checkOutAt: null,
        pickedUpBy: null,
        pickedUpByContact: 'c-1',
        note: 'Erken geldi',
      },
      {
        childId: 'child-2',
        firstName: 'Can',
        lastName: 'Yılmaz',
        status: null,
        checkInAt: null,
        checkOutAt: null,
        pickedUpBy: null,
        pickedUpByContact: null,
        note: null,
      },
    ]);
  });

  it('children sorgusu hata verirse Error(error.message) fırlatır, attendance sorgusu ATILMAZ', async () => {
    const childrenOrder = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom-children' } });
    const childrenIn = vi.fn(() => ({ order: childrenOrder }));
    const childrenIs = vi.fn(() => ({ in: childrenIn }));
    const childrenEq2 = vi.fn(() => ({ is: childrenIs }));
    const childrenEq1 = vi.fn(() => ({ eq: childrenEq2 }));
    const childrenSelect = vi.fn(() => ({ eq: childrenEq1 }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'children') return { select: childrenSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    await expect(fetchDailySheet('org-1', 'class-1', '2026-07-29')).rejects.toThrow('boom-children');
    expect(mockedFrom).not.toHaveBeenCalledWith('attendance');
  });

  it('attendance sorgusu hata verirse Error(error.message) fırlatır', async () => {
    const childrenOrder = vi.fn().mockResolvedValue({ data: [], error: null });
    const childrenIn = vi.fn(() => ({ order: childrenOrder }));
    const childrenIs = vi.fn(() => ({ in: childrenIn }));
    const childrenEq2 = vi.fn(() => ({ is: childrenIs }));
    const childrenEq1 = vi.fn(() => ({ eq: childrenEq2 }));
    const childrenSelect = vi.fn(() => ({ eq: childrenEq1 }));

    const attendanceEq3 = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom-attendance' } });
    const attendanceEq2 = vi.fn(() => ({ eq: attendanceEq3 }));
    const attendanceEq1 = vi.fn(() => ({ eq: attendanceEq2 }));
    const attendanceSelect = vi.fn(() => ({ eq: attendanceEq1 }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'children') return { select: childrenSelect } as unknown as ReturnType<typeof supabase.from>;
      if (table === 'attendance')
        return { select: attendanceSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    await expect(fetchDailySheet('org-1', 'class-1', '2026-07-29')).rejects.toThrow('boom-attendance');
  });
});

const FULL_SAVE_INPUT: SaveAttendanceInput = {
  organizationId: 'org-1',
  classId: 'class-1',
  date: '2026-07-29',
  entries: [
    {
      childId: 'child-1',
      status: 'present',
      checkInAt: '2026-07-29T07:30:00.000Z',
      checkOutAt: null,
      pickedUpBy: null,
      note: 'Erken geldi',
    },
    {
      childId: 'child-2',
      status: 'absent',
      checkInAt: null,
      checkOutAt: null,
      pickedUpBy: 'guardian-9',
      note: null,
    },
  ],
};

describe('saveAttendance', () => {
  it('rpc payload TÜM anahtarları snake_case (organization_id/class_id/date/entries[child_id,status,check_in_at,check_out_at,picked_up_by,note]); dönüş data as number', async () => {
    mockedRpc.mockResolvedValue({ data: 2, error: null } as never);

    const result = await saveAttendance(FULL_SAVE_INPUT);

    expect(mockedRpc).toHaveBeenCalledWith('save_attendance', {
      p: {
        organization_id: 'org-1',
        class_id: 'class-1',
        date: '2026-07-29',
        entries: [
          {
            child_id: 'child-1',
            status: 'present',
            check_in_at: '2026-07-29T07:30:00.000Z',
            check_out_at: null,
            picked_up_by: null,
            note: 'Erken geldi',
          },
          {
            child_id: 'child-2',
            status: 'absent',
            check_in_at: null,
            check_out_at: null,
            picked_up_by: 'guardian-9',
            note: null,
          },
        ],
      },
    });
    expect(result).toBe(2);
  });

  it('rpc hata dönerse Error(error.message) fırlatır (literal yetkisiz/gecersiz_girdi burada TAŞINIR)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(saveAttendance(FULL_SAVE_INPUT)).rejects.toThrow('yetkisiz');
  });

  // G22 Faz 4 — picked_up_by_contact: contact'sız çağrılar (yukarıdaki testin
  // FULL_SAVE_INPUT'u) BİREBİR eski payload'ı üretir (anahtar hiç eklenmedi,
  // yukarıdaki toHaveBeenCalledWith zaten bunu kanıtlıyor — burada AYRICA
  // Object.keys ile regresyon kilidi) + contact'lı çağrı yeni anahtarı taşır.
  it('picked_up_by_contact verilmeyen entry → payload nesnesinde bu anahtar HİÇ YOK', async () => {
    mockedRpc.mockResolvedValue({ data: 2, error: null } as never);

    await saveAttendance(FULL_SAVE_INPUT);

    const call = mockedRpc.mock.calls[0][1] as { p: { entries: Record<string, unknown>[] } };
    expect(Object.keys(call.p.entries[0])).not.toContain('picked_up_by_contact');
    expect(Object.keys(call.p.entries[1])).not.toContain('picked_up_by_contact');
  });

  it('picked_up_by_contact verilen entry → snake_case anahtarla payload\'a eklenir', async () => {
    mockedRpc.mockResolvedValue({ data: 1, error: null } as never);

    await saveAttendance({
      organizationId: 'org-1',
      classId: 'class-1',
      date: '2026-07-29',
      entries: [
        {
          childId: 'child-3',
          status: 'present',
          checkInAt: null,
          checkOutAt: null,
          pickedUpBy: null,
          pickedUpByContact: 'contact-1',
          note: null,
        },
      ],
    });

    expect(mockedRpc).toHaveBeenCalledWith('save_attendance', {
      p: {
        organization_id: 'org-1',
        class_id: 'class-1',
        date: '2026-07-29',
        entries: [
          {
            child_id: 'child-3',
            status: 'present',
            check_in_at: null,
            check_out_at: null,
            picked_up_by: null,
            picked_up_by_contact: 'contact-1',
            note: null,
          },
        ],
      },
    });
  });
});

describe('fetchPickupContacts', () => {
  it('child_contacts sorgusu: organization_id/child_id/status=approved/can_pickup=true filtreleri', async () => {
    const eq4 = vi.fn().mockResolvedValue({
      data: [
        { id: 'contact-1', name: 'Fatma Teyze', relationship: 'Komşu', phone: '05551112233' },
        { id: 'contact-2', name: 'Ali Amca', relationship: 'Akraba', phone: '05554445566' },
      ],
      error: null,
    });
    const eq3 = vi.fn(() => ({ eq: eq4 }));
    const eq2 = vi.fn(() => ({ eq: eq3 }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchPickupContacts('org-1', 'child-1');

    expect(mockedFrom).toHaveBeenCalledWith('child_contacts');
    expect(select).toHaveBeenCalledWith('id,name,relationship,phone');
    expect(eq1).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(eq2).toHaveBeenCalledWith('child_id', 'child-1');
    expect(eq3).toHaveBeenCalledWith('status', 'approved');
    expect(eq4).toHaveBeenCalledWith('can_pickup', true);

    expect(result).toEqual([
      { contactId: 'contact-1', name: 'Fatma Teyze', relationship: 'Komşu', phone: '05551112233' },
      { contactId: 'contact-2', name: 'Ali Amca', relationship: 'Akraba', phone: '05554445566' },
    ]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const eq4 = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const eq3 = vi.fn(() => ({ eq: eq4 }));
    const eq2 = vi.fn(() => ({ eq: eq3 }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchPickupContacts('org-1', 'child-1')).rejects.toThrow('boom');
  });
});

describe('fetchPickupGuardians', () => {
  it('child_guardians→guardians(full_name) embed, can_pickup=true filtresi', async () => {
    const eq3 = vi.fn().mockResolvedValue({
      data: [
        { guardian_id: 'guardian-1', guardians: { full_name: 'Ayşe Demir' } },
        { guardian_id: 'guardian-2', guardians: { full_name: 'Mehmet Demir' } },
      ],
      error: null,
    });
    const eq2 = vi.fn(() => ({ eq: eq3 }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchPickupGuardians('org-1', 'child-1');

    expect(mockedFrom).toHaveBeenCalledWith('child_guardians');
    expect(select).toHaveBeenCalledWith('guardian_id,guardians(full_name)');
    expect(eq1).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(eq2).toHaveBeenCalledWith('child_id', 'child-1');
    expect(eq3).toHaveBeenCalledWith('can_pickup', true);

    expect(result).toEqual([
      { guardianId: 'guardian-1', fullName: 'Ayşe Demir' },
      { guardianId: 'guardian-2', fullName: 'Mehmet Demir' },
    ]);
  });

  // guardians FK NOT NULL olduğundan normalde olmamalı — yine de savunmacı:
  // guardians null gelen satır sonuçtan süzülür (children/api.ts'teki
  // toGuardianDetail savunmacı-süzgeç kalıbının AYNISI).
  it('guardians null gelen satır (savunmacı) sonuçtan süzülür', async () => {
    const eq3 = vi.fn().mockResolvedValue({
      data: [{ guardian_id: 'guardian-1', guardians: null }],
      error: null,
    });
    const eq2 = vi.fn(() => ({ eq: eq3 }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchPickupGuardians('org-1', 'child-1');

    expect(result).toEqual([]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const eq3 = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const eq2 = vi.fn(() => ({ eq: eq3 }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchPickupGuardians('org-1', 'child-1')).rejects.toThrow('boom');
  });
});

describe('fetchChildHistory', () => {
  it('varsayılan 30 gün: tarih alt sınırı (bugünden 30 gün geri) + order date desc', async () => {
    vi.setSystemTime(new Date(2026, 6, 29)); // 29 Temmuz 2026, yerel

    const order = vi.fn().mockResolvedValue({
      data: [
        { date: '2026-07-29', status: 'present', check_in_at: '2026-07-29T07:30:00.000Z', note: null },
        { date: '2026-07-28', status: 'absent', check_in_at: null, note: 'Hastaydı' },
      ],
      error: null,
    });
    const gte = vi.fn(() => ({ order }));
    const eq2 = vi.fn(() => ({ gte }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildHistory('org-1', 'child-1');

    expect(mockedFrom).toHaveBeenCalledWith('attendance');
    expect(select).toHaveBeenCalledWith('date,status,check_in_at,note');
    expect(eq1).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(eq2).toHaveBeenCalledWith('child_id', 'child-1');
    expect(gte).toHaveBeenCalledWith('date', '2026-06-29');
    expect(order).toHaveBeenCalledWith('date', { ascending: false });

    expect(result).toEqual([
      { date: '2026-07-29', status: 'present', checkInAt: '2026-07-29T07:30:00.000Z', note: null },
      { date: '2026-07-28', status: 'absent', checkInAt: null, note: 'Hastaydı' },
    ]);
  });

  it('özel days parametresi tarih alt sınırını değiştirir', async () => {
    vi.setSystemTime(new Date(2026, 6, 29));

    const order = vi.fn().mockResolvedValue({ data: [], error: null });
    const gte = vi.fn(() => ({ order }));
    const eq2 = vi.fn(() => ({ gte }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await fetchChildHistory('org-1', 'child-1', 7);

    expect(gte).toHaveBeenCalledWith('date', '2026-07-22');
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const order = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const gte = vi.fn(() => ({ order }));
    const eq2 = vi.fn(() => ({ gte }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchChildHistory('org-1', 'child-1')).rejects.toThrow('boom');
  });
});

describe('fetchGuardianNames', () => {
  it('boş ids → {} döner, SORGU ATILMAZ', async () => {
    const result = await fetchGuardianNames('org-1', []);

    expect(result).toEqual({});
    expect(mockedFrom).not.toHaveBeenCalled();
  });

  it('dolu ids → guardians tablosundan id/full_name eşlemesi', async () => {
    const inFn = vi.fn().mockResolvedValue({
      data: [
        { id: 'guardian-1', full_name: 'Ayşe Demir' },
        { id: 'guardian-2', full_name: 'Mehmet Demir' },
      ],
      error: null,
    });
    const eq = vi.fn(() => ({ in: inFn }));
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchGuardianNames('org-1', ['guardian-1', 'guardian-2']);

    expect(mockedFrom).toHaveBeenCalledWith('guardians');
    expect(select).toHaveBeenCalledWith('id,full_name');
    expect(eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(inFn).toHaveBeenCalledWith('id', ['guardian-1', 'guardian-2']);
    expect(result).toEqual({ 'guardian-1': 'Ayşe Demir', 'guardian-2': 'Mehmet Demir' });
  });

  it('mükerrer id tekilleştirilir (in() çağrısına tek kez gider)', async () => {
    const inFn = vi.fn().mockResolvedValue({ data: [{ id: 'guardian-1', full_name: 'Ayşe Demir' }], error: null });
    const eq = vi.fn(() => ({ in: inFn }));
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await fetchGuardianNames('org-1', ['guardian-1', 'guardian-1']);

    expect(inFn).toHaveBeenCalledWith('id', ['guardian-1']);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const inFn = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const eq = vi.fn(() => ({ in: inFn }));
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchGuardianNames('org-1', ['guardian-1'])).rejects.toThrow('boom');
  });
});

describe('mapAttendanceError', () => {
  it('yetkisiz literal → Türkçe metin', () => {
    expect(mapAttendanceError(new Error('yetkisiz'))).toBe(ATTENDANCE_METIN.hatalar.yetkisiz);
  });

  it('gecersiz_girdi literal → Türkçe metin', () => {
    expect(mapAttendanceError(new Error('gecersiz_girdi'))).toBe(ATTENDANCE_METIN.hatalar.gecersiz_girdi);
  });

  it('"Failed to fetch" (TypeError) → baglanti (çevrimdışı MVP metni)', () => {
    expect(mapAttendanceError(new TypeError('Failed to fetch'))).toBe(ATTENDANCE_METIN.hatalar.baglanti);
    expect(ATTENDANCE_METIN.hatalar.baglanti).toBe(
      'İşlem şu anda yapılamıyor. Yoklama kaydedilmedi — tekrar deneyin; sorun sürerse uygulamayı kapatıp yeniden açın.',
    );
  });

  it('bilinmeyen kod / Error olmayan değer → bilinmeyen genel mesaj', () => {
    expect(mapAttendanceError(new Error('baska_bir_kod'))).toBe(ATTENDANCE_METIN.hatalar.bilinmeyen);
    expect(mapAttendanceError('string hata')).toBe(ATTENDANCE_METIN.hatalar.bilinmeyen);
    expect(mapAttendanceError(undefined)).toBe(ATTENDANCE_METIN.hatalar.bilinmeyen);
  });
});
