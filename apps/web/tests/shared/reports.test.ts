import { describe, it, expect } from 'vitest';
import {
  MOODS,
  MEAL_KEYS,
  MEAL_LEVELS,
  reportEntrySchema,
  saveDailyReportsSchema,
} from '@shared/reports';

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

const validEntry = {
  childId: validChildId,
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

describe('@shared/reports — MOODS/MEAL_KEYS/MEAL_LEVELS', () => {
  it('save_daily_reports SQL sözleşmesindeki tam kümeyi içerir', () => {
    expect(MOODS).toEqual(['happy', 'normal', 'sad', 'sick']);
    expect(MEAL_KEYS).toEqual(['breakfast', 'lunch', 'snack']);
    expect(MEAL_LEVELS).toEqual(['all', 'some', 'none']);
  });
});

describe('@shared/reports — reportEntrySchema', () => {
  it('geçerli minimal entry (yalnız childId) geçer ve varsayılanları uygular', () => {
    const r = reportEntrySchema.safeParse(validEntry);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.mood).toBeNull();
      expect(r.data.meals).toEqual({});
      expect(r.data.napStart).toBeNull();
      expect(r.data.napEnd).toBeNull();
      expect(r.data.toiletCount).toBeNull();
      expect(r.data.toiletNotes).toBeNull();
      expect(r.data.activities).toBeNull();
      expect(r.data.teacherNote).toBeNull();
      expect(r.data.photoUrls).toEqual([]);
      expect(r.data.publish).toBe(false);
    }
  });

  it('geçersiz çocuk kimliği (uuid değil) düşer', () => {
    const r = reportEntrySchema.safeParse({ childId: 'gecersiz-id' });
    expect(r.success).toBe(false);
  });

  it("mood 'mutlu' gibi geçersiz bir değer Türkçe mesajla düşer", () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, mood: 'mutlu' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir ruh hali seçin');
  });

  it('mood geçerli bir değer olduğunda geçer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, mood: 'happy' });
    expect(r.success).toBe(true);
  });

  it("meals { breakfast: 'cok' } gibi geçersiz bir değer düşer", () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, meals: { breakfast: 'cok' } });
    expect(r.success).toBe(false);
  });

  it('meals geçerli anahtar/değerlerle geçer', () => {
    const r = reportEntrySchema.safeParse({
      ...validEntry,
      meals: { breakfast: 'all', lunch: 'some', snack: 'none' },
    });
    expect(r.success).toBe(true);
  });

  it('meals bilinmeyen bir anahtar taşıdığında Türkçe mesajla düşer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, meals: { dinner: 'all' } });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Geçersiz öğün anahtarı');
    }
  });

  it('napStart/napEnd geçerli HH:MM olduğunda geçer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, napStart: '13:00', napEnd: '14:30' });
    expect(r.success).toBe(true);
  });

  it('napStart geçersiz biçimde olduğunda Türkçe mesajla düşer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, napStart: '13:00:00' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir saat girin');
  });

  it('napEnd napStart’tan önce olduğunda Türkçe mesajla düşer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, napStart: '14:30', napEnd: '13:00' });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Uyku bitişi başlangıçtan önce olamaz');
    }
  });

  it('napEnd napStart’a eşit olduğunda geçer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, napStart: '13:00', napEnd: '13:00' });
    expect(r.success).toBe(true);
  });

  it('toiletCount 0..20 aralığında geçer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, toiletCount: 20 });
    expect(r.success).toBe(true);
  });

  it('toiletCount 21 olduğunda düşer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, toiletCount: 21 });
    expect(r.success).toBe(false);
  });

  it('toiletCount negatif olduğunda düşer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, toiletCount: -1 });
    expect(r.success).toBe(false);
  });

  it('toiletNotes 200 karakter olduğunda geçer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, toiletNotes: 'a'.repeat(200) });
    expect(r.success).toBe(true);
  });

  it('toiletNotes 201 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, toiletNotes: 'a'.repeat(201) });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Not en fazla 200 karakter olabilir');
    }
  });

  it('activities 2000 karakter olduğunda geçer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, activities: 'a'.repeat(2000) });
    expect(r.success).toBe(true);
  });

  it('activities 2001 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, activities: 'a'.repeat(2001) });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('En fazla 2000 karakter olabilir');
    }
  });

  it('teacherNote 2001 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, teacherNote: 'a'.repeat(2001) });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('En fazla 2000 karakter olabilir');
    }
  });

  it('photoUrls 3 öğe olduğunda geçer', () => {
    const r = reportEntrySchema.safeParse({
      ...validEntry,
      photoUrls: ['a.jpg', 'b.jpg', 'c.jpg'],
    });
    expect(r.success).toBe(true);
  });

  it('photoUrls 4 öğe olduğunda Türkçe mesajla düşer', () => {
    const r = reportEntrySchema.safeParse({
      ...validEntry,
      photoUrls: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'],
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En fazla 3 fotoğraf');
  });

  it('publish true olduğunda geçer', () => {
    const r = reportEntrySchema.safeParse({ ...validEntry, publish: true });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.publish).toBe(true);
  });
});

describe('@shared/reports — saveDailyReportsSchema', () => {
  it('geçerli tek-entry payload kabul edilir', () => {
    const r = saveDailyReportsSchema.safeParse(validPayload());
    expect(r.success).toBe(true);
  });

  it('boş entries listesi Türkçe mesajla düşer', () => {
    const r = saveDailyReportsSchema.safeParse(validPayload({ entries: [] }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En az bir rapor kaydı gerekli');
  });

  it('geçersiz organizationId (uuid değil) düşer', () => {
    const r = saveDailyReportsSchema.safeParse(validPayload({ organizationId: 'gecersiz-id' }));
    expect(r.success).toBe(false);
  });

  it('yarın (+1 gün) tarihi kabul edilir (DB toleransıyla aynı sınır)', () => {
    const r = saveDailyReportsSchema.safeParse(validPayload({ date: addDays(1) }));
    expect(r.success).toBe(true);
  });

  it('+2 gün tarih Türkçe mesajla düşer (DB toleransının dışında)', () => {
    const r = saveDailyReportsSchema.safeParse(validPayload({ date: addDays(2) }));
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Rapor tarihi yarından ileri olamaz');
    }
  });

  it('geçersiz takvim tarihi (ör. 30 Şubat) Türkçe mesajla düşer', () => {
    const r = saveDailyReportsSchema.safeParse(validPayload({ date: '2026-02-30' }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir tarih girin');
  });

  it('date biçimi yanlışsa (ör. gg-aa-yyyy) Türkçe mesajla düşer', () => {
    const r = saveDailyReportsSchema.safeParse(validPayload({ date: '30-07-2026' }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir tarih girin');
  });

  it('aynı çağrıda mükerrer childId Türkçe mesajla düşer', () => {
    const r = saveDailyReportsSchema.safeParse(
      validPayload({
        entries: [validEntry, { childId: validChildId }],
      }),
    );
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.path).toEqual(['entries']);
      expect(r.error.issues[0]?.message).toBe('Aynı öğrenci için birden fazla rapor olamaz');
    }
  });

  it('farklı childId taşıyan iki entry kabul edilir', () => {
    const r = saveDailyReportsSchema.safeParse(
      validPayload({
        entries: [validEntry, { childId: '523e4567-e89b-12d3-a456-426614174004' }],
      }),
    );
    expect(r.success).toBe(true);
  });
});
