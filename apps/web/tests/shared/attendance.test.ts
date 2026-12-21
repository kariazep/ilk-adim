import { describe, it, expect } from 'vitest';
import {
  ATTENDANCE_STATUSES,
  attendanceEntrySchema,
  saveAttendanceSchema,
  summarizeAttendance,
} from '@shared/attendance';

// Yerel takvim gününe göre biçimlendirir (toISOString() UTC kullanır — saat dilimine
// göre yanlış günü döndürebilir; şema da doğrulamayı yerel bileşenlerle yapıyor).
function toDateInputValue(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

const validChildId = '123e4567-e89b-12d3-a456-426614174000';
const validPickedUpBy = '223e4567-e89b-12d3-a456-426614174001';

const validEntry = {
  childId: validChildId,
  status: 'present' as const,
};

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    organizationId: '323e4567-e89b-12d3-a456-426614174002',
    classId: '423e4567-e89b-12d3-a456-426614174003',
    date: toDateInputValue(new Date()),
    entries: [validEntry],
    ...overrides,
  };
}

describe('@shared/attendance — ATTENDANCE_STATUSES', () => {
  it('save_attendance SQL sözleşmesindeki tam kümeyi içerir', () => {
    expect(ATTENDANCE_STATUSES).toEqual(['present', 'absent', 'late', 'excused']);
  });
});

describe('@shared/attendance — attendanceEntrySchema', () => {
  it('geçerli minimal entry (yalnız childId + status) geçer', () => {
    const r = attendanceEntrySchema.safeParse(validEntry);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.checkInAt).toBeNull();
      expect(r.data.checkOutAt).toBeNull();
      expect(r.data.pickedUpBy).toBeNull();
      expect(r.data.note).toBeNull();
    }
  });

  it('geçersiz çocuk kimliği (uuid değil) düşer', () => {
    const r = attendanceEntrySchema.safeParse({ ...validEntry, childId: 'gecersiz-id' });
    expect(r.success).toBe(false);
  });

  it("status 'geldi' gibi geçersiz bir değer Türkçe mesajla düşer", () => {
    const r = attendanceEntrySchema.safeParse({ ...validEntry, status: 'geldi' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir durum seçin');
  });

  it('checkInAt/checkOutAt geçerli ISO string olduğunda geçer', () => {
    const r = attendanceEntrySchema.safeParse({
      ...validEntry,
      checkInAt: new Date().toISOString(),
      checkOutAt: new Date().toISOString(),
    });
    expect(r.success).toBe(true);
  });

  it('checkInAt geçersiz bir tarih string olduğunda Türkçe mesajla düşer', () => {
    const r = attendanceEntrySchema.safeParse({ ...validEntry, checkInAt: 'yarın saat 3' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir tarih-saat girin');
  });

  it('checkOutAt geçersiz bir tarih string olduğunda Türkçe mesajla düşer', () => {
    const r = attendanceEntrySchema.safeParse({ ...validEntry, checkOutAt: 'yarın saat 3' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir tarih-saat girin');
  });

  it('pickedUpBy geçerli uuid olduğunda geçer', () => {
    const r = attendanceEntrySchema.safeParse({ ...validEntry, pickedUpBy: validPickedUpBy });
    expect(r.success).toBe(true);
  });

  it('note 500 karakter olduğunda geçer', () => {
    const r = attendanceEntrySchema.safeParse({ ...validEntry, note: 'a'.repeat(500) });
    expect(r.success).toBe(true);
  });

  it('note 501 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = attendanceEntrySchema.safeParse({ ...validEntry, note: 'a'.repeat(501) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Not en fazla 500 karakter olabilir');
  });

  it('note null olduğunda geçer', () => {
    const r = attendanceEntrySchema.safeParse({ ...validEntry, note: null });
    expect(r.success).toBe(true);
  });
});

describe('@shared/attendance — saveAttendanceSchema', () => {
  it('geçerli tek-entry payload kabul edilir', () => {
    const r = saveAttendanceSchema.safeParse(validPayload());
    expect(r.success).toBe(true);
  });

  it('boş entries listesi Türkçe mesajla düşer', () => {
    const r = saveAttendanceSchema.safeParse(validPayload({ entries: [] }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En az bir yoklama kaydı gerekli');
  });

  it('geçersiz organizationId (uuid değil) düşer', () => {
    const r = saveAttendanceSchema.safeParse(validPayload({ organizationId: 'gecersiz-id' }));
    expect(r.success).toBe(false);
  });

  // Dalga 4 Görev 15 Fix Turu 1 (incelemeci bulgusu) — supabase/seed.sql
  // tarzı elle kurulmuş organizationId/classId (demo Anaokulu/Papatya) artık
  // KABUL edilir; zod'un eski katı `.uuid()`si demo-seed org'da yoklama
  // kaydını HER ZAMAN reddederdi (@shared/uuid:UUID_BICIM_REGEX gerekçesi).
  it('seed.sql tarzı elle kurulmuş organizationId/classId artık kabul edilir', () => {
    const r = saveAttendanceSchema.safeParse(
      validPayload({
        organizationId: '90000000-9999-0000-0000-000000000000',
        classId: '90000000-9999-0000-0000-000000000101',
      }),
    );
    expect(r.success).toBe(true);
  });

  it('yarın (+1 gün) tarihi kabul edilir (DB toleransıyla aynı sınır)', () => {
    const r = saveAttendanceSchema.safeParse(validPayload({ date: addDays(1) }));
    expect(r.success).toBe(true);
  });

  it('+2 gün tarih Türkçe mesajla düşer (DB toleransının dışında)', () => {
    const r = saveAttendanceSchema.safeParse(validPayload({ date: addDays(2) }));
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Yoklama tarihi yarından ileri olamaz');
    }
  });

  it('bugünün tarihi kabul edilir', () => {
    const r = saveAttendanceSchema.safeParse(validPayload({ date: addDays(0) }));
    expect(r.success).toBe(true);
  });

  it('geçersiz takvim tarihi (ör. 30 Şubat) Türkçe mesajla düşer', () => {
    const r = saveAttendanceSchema.safeParse(validPayload({ date: '2026-02-30' }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir tarih girin');
  });

  it('date biçimi yanlışsa (ör. gg-aa-yyyy) Türkçe mesajla düşer', () => {
    const r = saveAttendanceSchema.safeParse(validPayload({ date: '30-07-2026' }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir tarih girin');
  });

  it('aynı çağrıda mükerrer childId — DB (save_attendance) ile aynı kuralı istemcide de uygular', () => {
    const r = saveAttendanceSchema.safeParse(
      validPayload({
        entries: [validEntry, { childId: validChildId, status: 'absent' as const }],
      }),
    );
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.path).toEqual(['entries']);
      expect(r.error.issues[0]?.message).toBe('Aynı öğrenci için birden fazla kayıt olamaz');
    }
  });

  it('farklı childId taşıyan iki entry kabul edilir', () => {
    const r = saveAttendanceSchema.safeParse(
      validPayload({
        entries: [
          validEntry,
          { childId: '523e4567-e89b-12d3-a456-426614174004', status: 'late' as const },
        ],
      }),
    );
    expect(r.success).toBe(true);
  });
});

describe('@shared/attendance — summarizeAttendance', () => {
  it('durum listesini doğru özetler', () => {
    const summary = summarizeAttendance(['present', 'present', 'late', null]);
    expect(summary).toEqual({ present: 2, absent: 0, late: 1, excused: 0, unmarked: 1 });
  });

  it('boş liste tüm alanları 0 döner', () => {
    const summary = summarizeAttendance([]);
    expect(summary).toEqual({ present: 0, absent: 0, late: 0, excused: 0, unmarked: 0 });
  });

  it('yalnızca null içeren liste hepsini unmarked sayar', () => {
    const summary = summarizeAttendance([null, null]);
    expect(summary).toEqual({ present: 0, absent: 0, late: 0, excused: 0, unmarked: 2 });
  });
});
