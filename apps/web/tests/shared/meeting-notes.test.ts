// apps/web/tests/shared/meeting-notes.test.ts
// Y4-2 — @shared/meeting-notes şeması: dört kanal kabul, beşinci ret; özet 1–2 000
// karakter; takip günü isteğe bağlı.
import { describe, it, expect } from 'vitest';
import { GORUSME_KANALLARI, gorusmeNotuSchema } from '@shared/meeting-notes';

const CHILD_ID = 'cccccccc-0000-4000-8000-000000000001';

function gecerli(overrides: Record<string, unknown> = {}) {
  return {
    childId: CHILD_ID,
    meetingDate: '2026-11-18',
    channel: 'telefon',
    summary: 'Veliyle beslenme düzeni konuşuldu.',
    followUpDate: '',
    ...overrides,
  };
}

describe('@shared/meeting-notes — gorusmeNotuSchema', () => {
  it('kanal listesi veritabanı değerleriyle birebir', () => {
    expect(GORUSME_KANALLARI).toEqual(['telefon', 'yuz_yuze', 'whatsapp', 'diger']);
  });

  it.each(GORUSME_KANALLARI)('dört kanalın her biri kabul edilir: %s', (kanal) => {
    expect(gorusmeNotuSchema.safeParse(gecerli({ channel: kanal })).success).toBe(true);
  });

  it('beşinci (listede olmayan) kanal reddedilir', () => {
    expect(gorusmeNotuSchema.safeParse(gecerli({ channel: 'eposta' })).success).toBe(false);
  });

  it('boş özet reddedilir', () => {
    const r = gorusmeNotuSchema.safeParse(gecerli({ summary: '   ' }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Görüşmenin özetini yazın');
  });

  it('2 000 karakterlik özet kabul, 2 001 karakter reddedilir', () => {
    expect(gorusmeNotuSchema.safeParse(gecerli({ summary: 'a'.repeat(2000) })).success).toBe(true);
    expect(gorusmeNotuSchema.safeParse(gecerli({ summary: 'a'.repeat(2001) })).success).toBe(false);
  });

  it('görüşme tarihi zorunlu ve gerçek takvim günü olmalı', () => {
    expect(gorusmeNotuSchema.safeParse(gecerli({ meetingDate: '' })).success).toBe(false);
    expect(gorusmeNotuSchema.safeParse(gecerli({ meetingDate: '2026-02-30' })).success).toBe(false);
  });

  it('takip günü isteğe bağlı: boş kabul, geçerli gün kabul, geçersiz gün ret', () => {
    expect(gorusmeNotuSchema.safeParse(gecerli({ followUpDate: '' })).success).toBe(true);
    expect(gorusmeNotuSchema.safeParse(gecerli({ followUpDate: '2026-11-25' })).success).toBe(true);
    expect(gorusmeNotuSchema.safeParse(gecerli({ followUpDate: '2026-13-01' })).success).toBe(false);
  });

  it('çocuk seçimi zorunlu', () => {
    expect(gorusmeNotuSchema.safeParse(gecerli({ childId: '' })).success).toBe(false);
  });
});
