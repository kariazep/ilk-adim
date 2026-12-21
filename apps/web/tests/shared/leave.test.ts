// apps/web/tests/shared/leave.test.ts
// Dalga 4 (operasyon) Görev 4 — @shared/leave (izinTalepSchema + LEAVE_TYPES
// sabit listesi) için birim testi (AYNI GÖREVDE, brief devir kuralı —
// kalıcı). Kalıp: tests/shared/absence.test.ts (sabit slug listesi tam
// kapsama + tarih sırası superRefine doğrulamaları).
import { describe, it, expect } from 'vitest';
import { LEAVE_TYPE_SLUGS, LEAVE_TYPES, STAFF_LEAVE_NOTE_MAX, izinTalepSchema } from '@shared/leave';

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

describe('@shared/leave — sabit LeaveType slug listesi', () => {
  it('LEAVE_TYPE_SLUGS tam 4 izin türü (kaynak: 4ff0a4c:src/types.ts:466 LeaveType — eski uygulama, silindi)', () => {
    expect(LEAVE_TYPE_SLUGS).toEqual(['yillik', 'hastalik', 'mazeret', 'ucretsiz']);
  });

  it('LEAVE_TYPES etiketleri kaynakla (İlkadım LeaveType union) BİREBİR (tam kapsama)', () => {
    expect(LEAVE_TYPES).toEqual([
      { slug: 'yillik', etiket: 'Yıllık İzin' },
      { slug: 'hastalik', etiket: 'Hastalık' },
      { slug: 'mazeret', etiket: 'Mazeret' },
      { slug: 'ucretsiz', etiket: 'Ücretsiz' },
    ]);
  });
});

describe('@shared/leave — izinTalepSchema', () => {
  it('geçerli girdi (tüm alanlar) geçer', () => {
    const r = izinTalepSchema.safeParse({
      staffId: '123e4567-e89b-12d3-a456-426614174000',
      type: 'yillik',
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(3),
      note: 'Aile ziyareti.',
    });
    expect(r.success).toBe(true);
  });

  it('staffId opsiyonel — teacher kendi köprülü kaydını örtük kullanır (G5 kararı)', () => {
    const r = izinTalepSchema.safeParse({
      type: 'hastalik',
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(1),
      note: '',
    });
    expect(r.success).toBe(true);
  });

  it('note boş geçer (zorunlu değil)', () => {
    const r = izinTalepSchema.safeParse({
      type: 'mazeret',
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(1),
    });
    expect(r.success).toBe(true);
  });

  it('geçersiz staffId (uuid değil) reddedilir', () => {
    const r = izinTalepSchema.safeParse({
      staffId: 'gecersiz-uuid',
      type: 'yillik',
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(1),
    });
    expect(r.success).toBe(false);
  });

  it('sabit-dışı type reddedilir ("Geçerli bir izin türü seçin")', () => {
    const r = izinTalepSchema.safeParse({
      type: 'babil-izni',
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(1),
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir izin türü seçin');
  });

  it('dateTo < dateFrom reddedilir ("Bitiş tarihi başlangıçtan önce olamaz")', () => {
    const r = izinTalepSchema.safeParse({
      type: 'ucretsiz',
      dateFrom: isoDaysFromNow(5),
      dateTo: isoDaysFromNow(1),
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Bitiş tarihi başlangıçtan önce olamaz')).toBe(true);
    }
  });

  it('dateFrom === dateTo (tek günlük izin) geçer — sınır değeri', () => {
    const r = izinTalepSchema.safeParse({
      type: 'mazeret',
      dateFrom: isoDaysFromNow(2),
      dateTo: isoDaysFromNow(2),
    });
    expect(r.success).toBe(true);
  });

  it('geçersiz takvim günü ("2026-02-30") reddedilir', () => {
    const r = izinTalepSchema.safeParse({
      type: 'yillik',
      dateFrom: '2026-02-30',
      dateTo: '2026-03-01',
    });
    expect(r.success).toBe(false);
  });

  it(`note tam ${STAFF_LEAVE_NOTE_MAX} karakter geçer — sınır değeri`, () => {
    const r = izinTalepSchema.safeParse({
      type: 'hastalik',
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(1),
      note: 'a'.repeat(STAFF_LEAVE_NOTE_MAX),
    });
    expect(r.success).toBe(true);
  });

  it(`note ${STAFF_LEAVE_NOTE_MAX + 1} karakter reddedilir`, () => {
    const r = izinTalepSchema.safeParse({
      type: 'hastalik',
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(1),
      note: 'a'.repeat(STAFF_LEAVE_NOTE_MAX + 1),
    });
    expect(r.success).toBe(false);
  });

  it('zorunlu alan eksikse reddedilir (type yok)', () => {
    const r = izinTalepSchema.safeParse({
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(1),
    });
    expect(r.success).toBe(false);
  });

  it('çakışma kontrolü YOK — şema iki bağımsız (örtüşen aralıklı) talebi de ayrı ayrı geçirir', () => {
    const r1 = izinTalepSchema.safeParse({
      type: 'yillik',
      dateFrom: isoDaysFromNow(1),
      dateTo: isoDaysFromNow(10),
    });
    const r2 = izinTalepSchema.safeParse({
      type: 'mazeret',
      dateFrom: isoDaysFromNow(5),
      dateTo: isoDaysFromNow(6),
    });
    expect(r1.success).toBe(true);
    expect(r2.success).toBe(true);
  });
});
