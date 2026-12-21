import { describe, it, expect } from 'vitest';
import { organizationSettingsSchema, profileSchema } from '@shared/settings';
import { organizationStepSchema } from '@shared/onboarding';

describe('@shared/settings — organizationSettingsSchema', () => {
  it('organizationStepSchema ile aynı alanları kabul eder', () => {
    const r = organizationSettingsSchema.safeParse({ name: 'Gökkuşağı Anaokulu', city: 'İzmir' });
    expect(r.success).toBe(true);
  });

  it('name 3 karakterden kısaysa Türkçe mesajla düşer', () => {
    const r = organizationSettingsSchema.safeParse({ name: 'Ab', city: 'İzmir' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Okul adı en az 3 karakter olmalı');
  });

  // Y5-6 (K-Y5-18 (a)) — "Okul müdürü" serbest metin alanı; onboarding
  // şeması DEĞİŞMEZ, yalnız ayarlar şeması genişler.
  it('principalName 120 karakter geçer, 121 karakter K-Y5-18 (a) iletisiyle düşer', () => {
    const tamam = organizationSettingsSchema.safeParse({ name: 'Gökkuşağı', city: 'İzmir', principalName: 'a'.repeat(120) });
    expect(tamam.success).toBe(true);
    const uzun = organizationSettingsSchema.safeParse({ name: 'Gökkuşağı', city: 'İzmir', principalName: 'a'.repeat(121) });
    expect(uzun.success).toBe(false);
    if (!uzun.success) expect(uzun.error.issues[0]?.message).toBe('Ad en fazla 120 karakter olabilir');
  });

  it('principalName boş / yalnız boşluk kabul edilir ve kırpılır', () => {
    expect(organizationSettingsSchema.safeParse({ name: 'Gökkuşağı', city: 'İzmir', principalName: '' }).success).toBe(true);
    const r = organizationSettingsSchema.safeParse({ name: 'Gökkuşağı', city: 'İzmir', principalName: '   ' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.principalName).toBe('');
  });

  it('onboarding adımı şeması principalName taşımaz (ayarlar şemasından ayrı)', () => {
    const r = organizationStepSchema.safeParse({ name: 'Gökkuşağı', city: 'İzmir', principalName: 'Hatice Müdür' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).not.toHaveProperty('principalName');
  });
});

// G16 (07 raporu S2) — `phone` şemadan kaldırıldı; şema artık yalnız
// fullName taşır (kolon + mevcut veri DB'de durur).
describe('@shared/settings — profileSchema', () => {
  it('geçerli girdi geçer', () => {
    const r = profileSchema.safeParse({ fullName: 'Ayşe Öğretmen' });
    expect(r.success).toBe(true);
  });

  it('fullName trimlenir, 3 karakterden kısa düşer', () => {
    const short = profileSchema.safeParse({ fullName: '  Al ' });
    expect(short.success).toBe(false);
    if (!short.success) expect(short.error.issues[0]?.message).toBe('Ad Soyad en az 3 karakter olmalı');

    const ok = profileSchema.safeParse({ fullName: '  Ayşe Veli ' });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.fullName).toBe('Ayşe Veli');
  });

  it('phone alanı artık şemada YOK (gönderilse de çıktıda taşınmaz)', () => {
    const r = profileSchema.safeParse({ fullName: 'Ayşe Öğretmen', phone: '05551234567' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).not.toHaveProperty('phone');
  });
});
