// apps/web/tests/shared/staff.test.ts
// Dalga 4 (operasyon) Görev 1 — @shared/staff-members (personelSchema +
// STAFF_MEMBER_ROLES/SHIFT_VALUES sabit listeleri) için birim testi. Kalıp:
// tests/shared/contacts.test.ts (sabit-liste + sınır değeri testleri) +
// tests/shared/children.test.ts (telefon/email opsiyonel alan doğrulaması).
//
// NOT: dosya adı "staff.test.ts" olsa da @shared/staff-members modülünü test
// eder (packages/shared/src/staff-members.ts'teki MODÜL ADI yorumuna bkz.).
import { describe, it, expect } from 'vitest';
import {
  STAFF_MEMBER_ROLE_SLUGS,
  STAFF_MEMBER_ROLES,
  SHIFT_VALUE_SLUGS,
  SHIFT_VALUES,
  personelSchema,
} from '@shared/staff-members';

describe('@shared/staff-members — sabit listeler', () => {
  it('STAFF_MEMBER_ROLE_SLUGS tam 6 rol (kaynak: 4ff0a4c:src/types.ts:315 StaffRole — eski uygulama, silindi)', () => {
    expect(STAFF_MEMBER_ROLE_SLUGS).toEqual(['ogretmen', 'yardimci', 'asci', 'temizlik', 'servis', 'idari']);
  });

  it('STAFF_MEMBER_ROLES etiketleri kaynakla (İlkadım StaffRole union) BİREBİR', () => {
    expect(STAFF_MEMBER_ROLES).toEqual([
      { slug: 'ogretmen', etiket: 'Öğretmen' },
      { slug: 'yardimci', etiket: 'Yardımcı Personel' },
      { slug: 'asci', etiket: 'Aşçı' },
      { slug: 'temizlik', etiket: 'Temizlik' },
      { slug: 'servis', etiket: 'Servis' },
      { slug: 'idari', etiket: 'İdari' },
    ]);
  });

  it('SHIFT_VALUE_SLUGS tam 4 vardiya (kaynak: 4ff0a4c:src/types.ts:318 ShiftValue — eski uygulama, silindi)', () => {
    expect(SHIFT_VALUE_SLUGS).toEqual(['sabah', 'ogle', 'tam-gun', 'kapali']);
  });

  it('SHIFT_VALUES etiketleri kaynakla BİREBİR', () => {
    expect(SHIFT_VALUES).toEqual([
      { slug: 'sabah', etiket: 'Sabah' },
      { slug: 'ogle', etiket: 'Öğle' },
      { slug: 'tam-gun', etiket: 'Tam Gün' },
      { slug: 'kapali', etiket: 'Kapalı' },
    ]);
  });
});

describe('@shared/staff-members — personelSchema', () => {
  it('tüm alanlar dolu geçerli girdi geçer', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'ogretmen',
      phone: '05551234567',
      email: 'ayse@ornek.local',
      defaultShift: 'sabah',
      weeklyShifts: { '1': 'ogle', '3': 'kapali' },
      active: true,
    });
    expect(r.success).toBe(true);
  });

  it('yalnız zorunlu alanlarla (opsiyoneller boş) geçerli girdi geçer', () => {
    const r = personelSchema.safeParse({
      name: 'Mehmet Demir',
      role: 'asci',
      phone: '',
      email: '',
      defaultShift: 'tam-gun',
      weeklyShifts: {},
      active: false,
    });
    expect(r.success).toBe(true);
  });

  it('boş name reddedilir ("Ad Soyad gerekli")', () => {
    const r = personelSchema.safeParse({
      name: '   ',
      role: 'ogretmen',
      defaultShift: 'sabah',
      weeklyShifts: {},
      active: true,
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Ad Soyad gerekli')).toBe(true);
  });

  it('name 121 karakter reddedilir (sınır)', () => {
    const r = personelSchema.safeParse({
      name: 'a'.repeat(121),
      role: 'ogretmen',
      defaultShift: 'sabah',
      weeklyShifts: {},
      active: true,
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Ad Soyad en fazla 120 karakter olabilir')).toBe(true);
    }
  });

  it('name tam 120 karakter geçer — sınır değeri', () => {
    const r = personelSchema.safeParse({
      name: 'a'.repeat(120),
      role: 'ogretmen',
      defaultShift: 'sabah',
      weeklyShifts: {},
      active: true,
    });
    expect(r.success).toBe(true);
  });

  it('yanlış rol slug\'ı reddedilir (enum dışı)', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'muduryardimcisi',
      defaultShift: 'sabah',
      weeklyShifts: {},
      active: true,
    });
    expect(r.success).toBe(false);
  });

  it('9 haneli telefon reddedilir (min 10, CHILD_CONTACT_PHONE_REGEX ile aynı sınır)', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'ogretmen',
      phone: '555123456',
      defaultShift: 'sabah',
      weeklyShifts: {},
      active: true,
    });
    expect(r.success).toBe(false);
  });

  it('18 haneli telefon reddedilir (max 17)', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'ogretmen',
      phone: '1'.repeat(18),
      defaultShift: 'sabah',
      weeklyShifts: {},
      active: true,
    });
    expect(r.success).toBe(false);
  });

  it('geçerli telefon (10 haneli) geçer', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'ogretmen',
      phone: '0555 123 45 67',
      defaultShift: 'sabah',
      weeklyShifts: {},
      active: true,
    });
    expect(r.success).toBe(true);
  });

  it('geçersiz e-posta reddedilir', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'ogretmen',
      email: 'bozuk-eposta',
      defaultShift: 'sabah',
      weeklyShifts: {},
      active: true,
    });
    expect(r.success).toBe(false);
  });

  it('geçersiz vardiya değeri (default_shift enum dışı) reddedilir', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'ogretmen',
      defaultShift: 'gece',
      weeklyShifts: {},
      active: true,
    });
    expect(r.success).toBe(false);
  });

  it('weeklyShifts geçerli kısmi obje (yalnız farklı günler) geçer', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'ogretmen',
      defaultShift: 'sabah',
      weeklyShifts: { '2': 'kapali', '5': 'ogle' },
      active: true,
    });
    expect(r.success).toBe(true);
  });

  it('weeklyShifts bilinmeyen anahtar ("6") Türkçe mesajla reddedilir', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'ogretmen',
      defaultShift: 'sabah',
      weeklyShifts: { '6': 'sabah' },
      active: true,
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Geçersiz vardiya anahtarı')).toBe(true);
    }
  });

  it('weeklyShifts geçersiz vardiya değeri reddedilir', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'ogretmen',
      defaultShift: 'sabah',
      weeklyShifts: { '1': 'gece' },
      active: true,
    });
    expect(r.success).toBe(false);
  });

  it('userId anahtarı şemada yok — gönderilirse yok sayılır, girdi geçer (Y5-3b)', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'ogretmen',
      defaultShift: 'sabah',
      weeklyShifts: {},
      userId: 'gecersiz-uuid',
      active: true,
    });
    expect(r.success).toBe(true);
    expect(r.data).not.toHaveProperty('userId');
  });

  it('active eksikse reddedilir (zorunlu boolean)', () => {
    const r = personelSchema.safeParse({
      name: 'Ayşe Yılmaz',
      role: 'ogretmen',
      defaultShift: 'sabah',
      weeklyShifts: {},
    });
    expect(r.success).toBe(false);
  });
});
