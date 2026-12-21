import { describe, it, expect } from 'vitest';
import {
  organizationStepSchema,
  classItemSchema,
  classesStepSchema,
  defaultAcademicYear,
} from '@shared/onboarding';

describe('@shared/onboarding — organizationStepSchema', () => {
  it('geçerli girdi geçer (opsiyonel alanlar olmadan)', () => {
    const r = organizationStepSchema.safeParse({ name: 'Gökkuşağı Anaokulu', city: 'İzmir' });
    expect(r.success).toBe(true);
  });

  it('geçerli girdi opsiyonel alanlarla geçer', () => {
    const r = organizationStepSchema.safeParse({
      name: 'Gökkuşağı Anaokulu',
      city: 'İzmir',
      phone: '05551234567',
      address: 'Merkez Mah. No:1',
    });
    expect(r.success).toBe(true);
  });

  it('name 3 karakterden kısaysa Türkçe mesajla düşer', () => {
    const r = organizationStepSchema.safeParse({ name: 'Ab', city: 'İzmir' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Okul adı en az 3 karakter olmalı');
  });

  it('city 2 karakterden kısaysa Türkçe mesajla düşer', () => {
    const r = organizationStepSchema.safeParse({ name: 'Gökkuşağı', city: 'A' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Şehir gerekli');
  });

  it('name/city trimlenir', () => {
    const r = organizationStepSchema.safeParse({ name: '  Gökkuşağı Anaokulu  ', city: '  İzmir  ' });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.name).toBe('Gökkuşağı Anaokulu');
      expect(r.data.city).toBe('İzmir');
    }
  });
});

describe('@shared/onboarding — classItemSchema', () => {
  it('geçerli girdi geçer (capacity olmadan)', () => {
    const r = classItemSchema.safeParse({ name: 'Kelebekler' });
    expect(r.success).toBe(true);
  });

  it('capacity string olarak gelirse sayıya coerce edilir', () => {
    const r = classItemSchema.safeParse({ name: 'Kelebekler', capacity: '20' });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.capacity).toBe(20);
      expect(typeof r.data.capacity).toBe('number');
    }
  });

  it('name boşsa Türkçe mesajla düşer', () => {
    const r = classItemSchema.safeParse({ name: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Sınıf adı gerekli');
  });

  it('capacity negatif/sıfırsa Türkçe mesajla düşer', () => {
    const r = classItemSchema.safeParse({ name: 'Kelebekler', capacity: '0' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Kapasite pozitif olmalı');
  });

  it('capacity ondalıksa (int değilse) düşer', () => {
    const r = classItemSchema.safeParse({ name: 'Kelebekler', capacity: '3.5' });
    expect(r.success).toBe(false);
  });
});

describe('@shared/onboarding — classesStepSchema (academicYear koşullu zorunluluk)', () => {
  it('(a) classes doluyken academicYear doğru biçimde geçer', () => {
    const r = classesStepSchema.safeParse({
      academicYear: '2026-2027',
      classes: [{ name: 'Kelebekler' }],
    });
    expect(r.success).toBe(true);
  });

  it('(a) classes doluyken academicYear boşsa Türkçe mesajla düşer', () => {
    const r = classesStepSchema.safeParse({ academicYear: '', classes: [{ name: 'Kelebekler' }] });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.path).toEqual(['academicYear']);
      expect(r.error.issues[0]?.message).toBe('Eğitim yılı 2026-2027 biçiminde olmalı');
    }
  });

  it('(a) classes doluyken academicYear yanlış biçimliyse Türkçe mesajla düşer', () => {
    const r = classesStepSchema.safeParse({ academicYear: '2026/2027', classes: [{ name: 'Kelebekler' }] });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Eğitim yılı 2026-2027 biçiminde olmalı');
  });

  it('(b) classes boşken academicYear boş da geçerli', () => {
    const r = classesStepSchema.safeParse({ academicYear: '', classes: [] });
    expect(r.success).toBe(true);
  });

  it('(b) classes boşken academicYear dolu da geçerli', () => {
    const r = classesStepSchema.safeParse({ academicYear: '2026-2027', classes: [] });
    expect(r.success).toBe(true);
  });
});

describe('@shared/onboarding — defaultAcademicYear', () => {
  it('Ağustos ve sonrasında (ay index ≥ 7) cari-gelecek yıl döner', () => {
    expect(defaultAcademicYear(new Date('2026-09-15'))).toBe('2026-2027');
  });

  it('Ağustos öncesinde (ay index < 7) geçen-cari yıl döner', () => {
    expect(defaultAcademicYear(new Date('2026-03-15'))).toBe('2025-2026');
  });
});
