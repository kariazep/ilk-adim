// apps/web/tests/shared/contacts.test.ts
// Dalga 3 (sağlık & kayıt) Görev 17 — @shared/contacts kisiOnerSchema zod
// şeması için birim testi (AYNI GÖREVDE, brief devir kuralı — kalıcı). Kalıp:
// tests/shared/absence.test.ts (sınır değeri testleri) + tests/shared/
// children.test.ts (telefon doğrulaması).
import { describe, it, expect } from 'vitest';
import { CHILD_CONTACT_PHONE_REGEX, CHILD_CONTACT_STATUSES, kisiOnerSchema } from '@shared/contacts';

describe('@shared/contacts — sabit status listesi', () => {
  it('CHILD_CONTACT_STATUSES tam 3 durum (pending/approved/rejected)', () => {
    expect(CHILD_CONTACT_STATUSES).toEqual(['pending', 'approved', 'rejected']);
  });
});

describe('@shared/contacts — kisiOnerSchema', () => {
  it('geçerli girdi geçer (name/relationship/phone/canPickup)', () => {
    const r = kisiOnerSchema.safeParse({
      name: 'Ayşe Yılmaz',
      relationship: 'Teyze',
      phone: '0555 123 45 67',
      canPickup: true,
    });
    expect(r.success).toBe(true);
  });

  it('+90 önekli telefon geçer', () => {
    const r = kisiOnerSchema.safeParse({
      name: 'Ayşe Yılmaz',
      relationship: 'Teyze',
      phone: '+905551234567',
      canPickup: false,
    });
    expect(r.success).toBe(true);
  });

  it('boş name reddedilir ("Ad Soyad gerekli")', () => {
    const r = kisiOnerSchema.safeParse({
      name: '   ',
      relationship: 'Teyze',
      phone: '05551234567',
      canPickup: false,
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Ad Soyad gerekli')).toBe(true);
  });

  it(`name 121 karakter reddedilir ("Ad Soyad en fazla 120 karakter olabilir")`, () => {
    const r = kisiOnerSchema.safeParse({
      name: 'a'.repeat(121),
      relationship: 'Teyze',
      phone: '05551234567',
      canPickup: false,
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Ad Soyad en fazla 120 karakter olabilir')).toBe(true);
    }
  });

  it('name tam 120 karakter geçer — sınır değeri', () => {
    const r = kisiOnerSchema.safeParse({
      name: 'a'.repeat(120),
      relationship: 'Teyze',
      phone: '05551234567',
      canPickup: false,
    });
    expect(r.success).toBe(true);
  });

  it('boş relationship reddedilir ("Yakınlık gerekli")', () => {
    const r = kisiOnerSchema.safeParse({
      name: 'Ayşe Yılmaz',
      relationship: '',
      phone: '05551234567',
      canPickup: false,
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Yakınlık gerekli')).toBe(true);
  });

  it(`relationship 61 karakter reddedilir ("Yakınlık en fazla 60 karakter olabilir")`, () => {
    const r = kisiOnerSchema.safeParse({
      name: 'Ayşe Yılmaz',
      relationship: 'a'.repeat(61),
      phone: '05551234567',
      canPickup: false,
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Yakınlık en fazla 60 karakter olabilir')).toBe(true);
    }
  });

  it('relationship tam 60 karakter geçer — sınır değeri', () => {
    const r = kisiOnerSchema.safeParse({
      name: 'Ayşe Yılmaz',
      relationship: 'a'.repeat(60),
      phone: '05551234567',
      canPickup: false,
    });
    expect(r.success).toBe(true);
  });

  it('9 haneli telefon reddedilir (min 10)', () => {
    const r = kisiOnerSchema.safeParse({
      name: 'Ayşe Yılmaz',
      relationship: 'Teyze',
      phone: '555123456',
      canPickup: false,
    });
    expect(r.success).toBe(false);
  });

  it('18 haneli telefon reddedilir (max 17)', () => {
    const r = kisiOnerSchema.safeParse({
      name: 'Ayşe Yılmaz',
      relationship: 'Teyze',
      phone: '1'.repeat(18),
      canPickup: false,
    });
    expect(r.success).toBe(false);
  });

  it('harf içeren telefon reddedilir', () => {
    const r = kisiOnerSchema.safeParse({
      name: 'Ayşe Yılmaz',
      relationship: 'Teyze',
      phone: '0555abc4567',
      canPickup: false,
    });
    expect(r.success).toBe(false);
  });

  it('canPickup eksikse reddedilir (zorunlu boolean)', () => {
    const r = kisiOnerSchema.safeParse({
      name: 'Ayşe Yılmaz',
      relationship: 'Teyze',
      phone: '05551234567',
    });
    expect(r.success).toBe(false);
  });

  it("CHILD_CONTACT_PHONE_REGEX RPC/tablo CHECK'iyle bire bir aynı desen", () => {
    expect(CHILD_CONTACT_PHONE_REGEX.test('05551234567')).toBe(true);
    expect(CHILD_CONTACT_PHONE_REGEX.test('+90 555 123 45 67')).toBe(true);
    expect(CHILD_CONTACT_PHONE_REGEX.test('abc')).toBe(false);
  });
});
