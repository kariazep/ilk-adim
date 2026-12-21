// apps/web/tests/shared/absence.test.ts
// Dalga 3 (sağlık & kayıt) Görev 15 — @shared/absence zod şeması + sabit
// reason_type slug listesi için birim testi (AYNI GÖREVDE, brief devir kuralı
// — kalıcı). Kalıp: tests/shared/documents.test.ts (sabit slug listesi tam
// kapsama + schema safeParse doğrulamaları) + tests/shared/leave.test.ts
// (tarih aralığı superRefine doğrulamaları).
import { describe, it, expect } from 'vitest';
import {
  ABSENCE_REASON_TYPE_SLUGS,
  ABSENCE_REASON_TYPES,
  ABSENCE_DESCRIPTION_MAX,
  mazeretBildirSchema,
} from '@shared/absence';

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isoDaysFromNow(days: number): string {
  return isoDaysAgo(-days);
}

describe('@shared/absence — sabit reason_type slug listesi', () => {
  it('ABSENCE_REASON_TYPE_SLUGS tam 4 mazeret türü', () => {
    expect(ABSENCE_REASON_TYPE_SLUGS).toEqual(['hastalik', 'aile', 'seyahat', 'diger']);
  });

  it('ABSENCE_REASON_TYPES her slug için {slug,etiket} üretir (tam kapsama)', () => {
    expect(ABSENCE_REASON_TYPES.map((r) => r.slug)).toEqual([...ABSENCE_REASON_TYPE_SLUGS]);
    expect(ABSENCE_REASON_TYPES.every((r) => typeof r.etiket === 'string' && r.etiket.length > 0)).toBe(true);
  });
});

describe('@shared/absence — mazeretBildirSchema', () => {
  it('geçerli girdi (bugün, 3 günlük aralık, hastalik) geçer', () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(3),
      reasonType: 'hastalik',
      description: 'Doktor raporu ekte.',
    });
    expect(r.success).toBe(true);
  });

  it('boş description geçer (zorunlu değil)', () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(1),
      reasonType: 'seyahat',
      description: '',
    });
    expect(r.success).toBe(true);
  });

  it('sabit-dışı reasonType reddedilir', () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(1),
      reasonType: 'gecersiz-tur',
      description: '',
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir mazeret türü seçin');
  });

  it('dateTo < dateFrom reddedilir ("Bitiş tarihi başlangıçtan önce olamaz")', () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: isoDaysFromNow(5),
      dateTo: isoDaysFromNow(1),
      reasonType: 'aile',
      description: '',
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Bitiş tarihi başlangıçtan önce olamaz')).toBe(true);
    }
  });

  it('30 günlük aralık (dahil) geçer — sınır değeri', () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: isoDaysFromNow(10),
      dateTo: isoDaysFromNow(39), // 30 gün aralık (10..39 dahil = 30 gün)
      reasonType: 'diger',
      description: '',
    });
    expect(r.success).toBe(true);
  });

  it('31 günlük aralık reddedilir ("Tarih aralığı en fazla 30 gün olabilir")', () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: isoDaysFromNow(10),
      dateTo: isoDaysFromNow(40), // 31 gün aralık
      reasonType: 'diger',
      description: '',
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Tarih aralığı en fazla 30 gün olabilir')).toBe(true);
    }
  });

  it('30 gün geçmiş dateFrom geçer — sınır değeri', () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: isoDaysAgo(30),
      dateTo: isoDaysAgo(29),
      reasonType: 'hastalik',
      description: '',
    });
    expect(r.success).toBe(true);
  });

  it('31 gün geçmiş dateFrom reddedilir ("Başlangıç tarihi en fazla 30 gün geçmişte olabilir")', () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: isoDaysAgo(31),
      dateTo: isoDaysAgo(30),
      reasonType: 'hastalik',
      description: '',
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(
        r.error.issues.some((i) => i.message === 'Başlangıç tarihi en fazla 30 gün geçmişte olabilir'),
      ).toBe(true);
    }
  });

  it('gelecekteki dateFrom geçmiş-kontrolünden HİÇ etkilenmez', () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: isoDaysFromNow(60),
      dateTo: isoDaysFromNow(61),
      reasonType: 'seyahat',
      description: '',
    });
    expect(r.success).toBe(true);
  });

  it(`description ${ABSENCE_DESCRIPTION_MAX + 1} karakter reddedilir`, () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(1),
      reasonType: 'diger',
      description: 'a'.repeat(ABSENCE_DESCRIPTION_MAX + 1),
    });
    expect(r.success).toBe(false);
  });

  it('geçersiz takvim günü ("2026-02-30") reddedilir', () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: '2026-02-30',
      dateTo: '2026-03-01',
      reasonType: 'hastalik',
      description: '',
    });
    expect(r.success).toBe(false);
  });

  it('zorunlu alan eksikse reddedilir (reasonType yok)', () => {
    const r = mazeretBildirSchema.safeParse({
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(1),
      description: '',
    });
    expect(r.success).toBe(false);
  });
});
