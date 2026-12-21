// apps/web/tests/shared/health.test.ts
// Dalga 3 (sağlık & kayıt) Görev 2 — G1 devir notu (incelemeci): @shared/health
// zod şeması için minimal unit test bu görevde eklenmeli. Kalıp: children.test.ts
// (RELATIONS/CHILD_STATUSES tam küme + schema safeParse doğrulamaları).
import { describe, it, expect } from 'vitest';
import {
  HEALTH_ALLERGY_SLUGS,
  HEALTH_ILLNESS_SLUGS,
  HEALTH_ALLERGIES,
  HEALTH_ILLNESSES,
  saglikProfiliSchema,
} from '@shared/health';

describe('@shared/health — sabit slug listeleri', () => {
  it('HEALTH_ALLERGY_SLUGS tam 8 alerji (kaynak: 4ff0a4c health.ts COMMON_ALLERGIES)', () => {
    expect(HEALTH_ALLERGY_SLUGS).toEqual([
      'fistik', 'gluten', 'sut', 'yumurta', 'kakao', 'cilek', 'bal', 'deniz_urunleri',
    ]);
  });

  it('HEALTH_ILLNESS_SLUGS tam 6 kronik hastalık (kaynak: COMMON_ILLNESSES)', () => {
    expect(HEALTH_ILLNESS_SLUGS).toEqual(['astim', 'diyabet', 'epilepsi', 'kalp', 'g6pd', 'gelisim']);
  });

  it('HEALTH_ALLERGIES/HEALTH_ILLNESSES her slug için {slug,etiket} üretir (tam kapsama)', () => {
    expect(HEALTH_ALLERGIES.map((a) => a.slug)).toEqual([...HEALTH_ALLERGY_SLUGS]);
    expect(HEALTH_ALLERGIES.every((a) => typeof a.etiket === 'string' && a.etiket.length > 0)).toBe(true);
    expect(HEALTH_ILLNESSES.map((i) => i.slug)).toEqual([...HEALTH_ILLNESS_SLUGS]);
    expect(HEALTH_ILLNESSES.every((i) => typeof i.etiket === 'string' && i.etiket.length > 0)).toBe(true);
  });
});

describe('@shared/health — saglikProfiliSchema', () => {
  it('tüm alanlar opsiyonel — boş nesne geçer (RPC tarafında rıza kapısı ayrı bir konu)', () => {
    const r = saglikProfiliSchema.safeParse({});
    expect(r.success).toBe(true);
  });

  it('geçerli tam profil geçer', () => {
    const r = saglikProfiliSchema.safeParse({
      bloodType: 'A Rh+',
      allergies: ['fistik', 'sut'],
      allergyNotes: 'Fıstık temasında döküntü.',
      illnesses: ['astim'],
      dietNotes: 'Şekersiz beslenme.',
      medicationNotes: 'Ventolin gerektiğinde.',
      emergencyNotes: 'Anne 0532...',
      specialCondition: 'Nöbetçi öğretmen bilgilendirildi.',
    });
    expect(r.success).toBe(true);
  });

  it('null değerler tüm opsiyonel alanlarda kabul edilir', () => {
    const r = saglikProfiliSchema.safeParse({
      bloodType: null,
      allergies: null,
      allergyNotes: null,
      illnesses: null,
      dietNotes: null,
      medicationNotes: null,
      emergencyNotes: null,
      specialCondition: null,
    });
    expect(r.success).toBe(true);
  });

  it('allergies listesindeki sabit-dışı slug reddedilir', () => {
    const r = saglikProfiliSchema.safeParse({ allergies: ['findik-gecersiz'] });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir alerji seçin');
  });

  it('illnesses listesindeki sabit-dışı slug reddedilir', () => {
    const r = saglikProfiliSchema.safeParse({ illnesses: ['gecersiz-hastalik'] });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir kronik hastalık seçin');
  });

  it('metin alanı 2000 karakteri aşarsa Türkçe mesajla düşer (SQL CHECK ile hizalı sınır)', () => {
    const r = saglikProfiliSchema.safeParse({ specialCondition: 'a'.repeat(2001) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En fazla 2000 karakter olabilir');
  });

  it('metin alanı tam 2000 karakterse geçer (sınır dahil)', () => {
    const r = saglikProfiliSchema.safeParse({ specialCondition: 'a'.repeat(2000) });
    expect(r.success).toBe(true);
  });
});
