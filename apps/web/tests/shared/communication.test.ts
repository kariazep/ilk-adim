// apps/web/tests/shared/communication.test.ts
// Dalga 4 (operasyon) Görev 11 — @shared/communication (COMMUNICATION_LOG_TYPES/
// COMMUNICATION_ACTIONS sabit listeleri + iletisimLogSchema) için birim testi
// (AYNI GÖREVDE, brief devir kuralı — kalıcı). Kalıp: tests/shared/finance.test.ts
// (sabit-liste sayım/etiket testleri + zod sınır değeri testleri).
import { describe, it, expect } from 'vitest';
import {
  COMMUNICATION_LOG_TYPES,
  COMMUNICATION_LOG_TYPE_OPTIONS,
  COMMUNICATION_ACTIONS,
  COMMUNICATION_ACTION_OPTIONS,
  COMMUNICATION_TITLE_MAX,
  COMMUNICATION_TARGET_MAX,
  iletisimLogSchema,
} from '@shared/communication';

describe('@shared/communication — COMMUNICATION_LOG_TYPES/COMMUNICATION_LOG_TYPE_OPTIONS', () => {
  it('TAM 4 tür (G46 kayit_belgesi)', () => {
    expect(COMMUNICATION_LOG_TYPES.length).toBe(4);
    expect(COMMUNICATION_LOG_TYPE_OPTIONS.length).toBe(4);
  });

  it('tür sırası + etiketler BİREBİR', () => {
    expect(COMMUNICATION_LOG_TYPE_OPTIONS).toEqual([
      { slug: 'tebligat', etiket: 'Tebligat' },
      { slug: 'hatirlatma', etiket: 'Hatırlatma' },
      { slug: 'resmi_yazi', etiket: 'Resmi Yazı' },
      { slug: 'kayit_belgesi', etiket: 'Kayıt Belgesi' },
    ]);
  });

  it('slug listesi tekrarsız', () => {
    expect(new Set(COMMUNICATION_LOG_TYPES).size).toBe(COMMUNICATION_LOG_TYPES.length);
  });
});

describe('@shared/communication — COMMUNICATION_ACTIONS/COMMUNICATION_ACTION_OPTIONS', () => {
  it('TAM 3 eylem (brief AYNEN)', () => {
    expect(COMMUNICATION_ACTIONS.length).toBe(3);
    expect(COMMUNICATION_ACTION_OPTIONS.length).toBe(3);
  });

  it('eylem sırası + etiketler BİREBİR', () => {
    expect(COMMUNICATION_ACTION_OPTIONS).toEqual([
      { slug: 'uretildi', etiket: 'Üretildi' },
      { slug: 'kopyalandi', etiket: 'Kopyalandı' },
      { slug: 'yazdirildi', etiket: 'Yazdırıldı' },
    ]);
  });

  it('slug listesi tekrarsız', () => {
    expect(new Set(COMMUNICATION_ACTIONS).size).toBe(COMMUNICATION_ACTIONS.length);
  });
});

describe('@shared/communication — iletisimLogSchema', () => {
  const valid = {
    logType: 'tebligat' as const,
    action: 'kopyalandi' as const,
    title: 'Eksik Evrak Veli Tebligatı',
    targetSummary: '1 veli — Eksik Evrak Veli Tebligatı',
    recipientCount: 1,
  };

  it('geçerli girdi geçer', () => {
    const r = iletisimLogSchema.safeParse(valid);
    expect(r.success).toBe(true);
  });

  it('geçersiz logType reddedilir', () => {
    const r = iletisimLogSchema.safeParse({ ...valid, logType: 'sms' });
    expect(r.success).toBe(false);
  });

  it('geçersiz action reddedilir', () => {
    const r = iletisimLogSchema.safeParse({ ...valid, action: 'gonderildi' });
    expect(r.success).toBe(false);
  });

  it('her 3 tür slug\'u tek tek geçerli kabul edilir', () => {
    for (const { slug } of COMMUNICATION_LOG_TYPE_OPTIONS) {
      const r = iletisimLogSchema.safeParse({ ...valid, logType: slug });
      expect(r.success).toBe(true);
    }
  });

  it('her 3 eylem slug\'u tek tek geçerli kabul edilir', () => {
    for (const { slug } of COMMUNICATION_ACTION_OPTIONS) {
      const r = iletisimLogSchema.safeParse({ ...valid, action: slug });
      expect(r.success).toBe(true);
    }
  });

  it('boş title reddedilir ("Başlık gerekli")', () => {
    const r = iletisimLogSchema.safeParse({ ...valid, title: '   ' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Başlık gerekli')).toBe(true);
  });

  it(`title ${COMMUNICATION_TITLE_MAX + 1} karakter reddedilir`, () => {
    const r = iletisimLogSchema.safeParse({ ...valid, title: 'a'.repeat(COMMUNICATION_TITLE_MAX + 1) });
    expect(r.success).toBe(false);
  });

  it(`title tam ${COMMUNICATION_TITLE_MAX} karakter geçer — sınır değeri`, () => {
    const r = iletisimLogSchema.safeParse({ ...valid, title: 'a'.repeat(COMMUNICATION_TITLE_MAX) });
    expect(r.success).toBe(true);
  });

  it('boş targetSummary reddedilir ("Hedef özeti gerekli")', () => {
    const r = iletisimLogSchema.safeParse({ ...valid, targetSummary: '   ' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Hedef özeti gerekli')).toBe(true);
  });

  it(`targetSummary ${COMMUNICATION_TARGET_MAX + 1} karakter reddedilir`, () => {
    const r = iletisimLogSchema.safeParse({ ...valid, targetSummary: 'a'.repeat(COMMUNICATION_TARGET_MAX + 1) });
    expect(r.success).toBe(false);
  });

  it(`targetSummary tam ${COMMUNICATION_TARGET_MAX} karakter geçer — sınır değeri`, () => {
    const r = iletisimLogSchema.safeParse({ ...valid, targetSummary: 'a'.repeat(COMMUNICATION_TARGET_MAX) });
    expect(r.success).toBe(true);
  });

  it('recipientCount negatif reddedilir ("Alıcı sayısı negatif olamaz")', () => {
    const r = iletisimLogSchema.safeParse({ ...valid, recipientCount: -1 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Alıcı sayısı negatif olamaz')).toBe(true);
  });

  it('recipientCount=0 geçer (sınır değeri)', () => {
    const r = iletisimLogSchema.safeParse({ ...valid, recipientCount: 0 });
    expect(r.success).toBe(true);
  });

  it('recipientCount ondalık reddedilir ("Alıcı sayısı tam sayı olmalı")', () => {
    const r = iletisimLogSchema.safeParse({ ...valid, recipientCount: 1.5 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Alıcı sayısı tam sayı olmalı')).toBe(true);
  });

  it('string recipientCount coerce edilir (form input değeri)', () => {
    const r = iletisimLogSchema.safeParse({ ...valid, recipientCount: '3' });
    expect(r.success).toBe(true);
  });

  it('eksik alan (title yok) reddedilir', () => {
    const r = iletisimLogSchema.safeParse({
      logType: valid.logType,
      action: valid.action,
      targetSummary: valid.targetSummary,
      recipientCount: valid.recipientCount,
    });
    expect(r.success).toBe(false);
  });
});
