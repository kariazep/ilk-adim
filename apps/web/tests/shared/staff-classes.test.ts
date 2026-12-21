import { describe, it, expect } from 'vitest';
import { classFormSchema } from '@shared/classes';

describe('@shared/classes — classFormSchema', () => {
  it('geçerli girdi (tüm alanlar) geçer', () => {
    const r = classFormSchema.safeParse({
      name: 'Kelebekler',
      ageGroup: '4-5 yaş',
      capacity: '20',
      academicYear: '2026-2027',
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.capacity).toBe(20);
      expect(typeof r.data.capacity).toBe('number');
    }
  });

  it('geçerli girdi (opsiyonel alanlar olmadan) geçer', () => {
    const r = classFormSchema.safeParse({ name: 'Kelebekler', academicYear: '2026-2027' });
    expect(r.success).toBe(true);
  });

  it('name boşsa Türkçe mesajla düşer', () => {
    const r = classFormSchema.safeParse({ name: '', academicYear: '2026-2027' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Sınıf adı gerekli');
  });

  it('name trimlenir', () => {
    const r = classFormSchema.safeParse({ name: '  Kelebekler  ', academicYear: '2026-2027' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.name).toBe('Kelebekler');
  });

  it('capacity string olarak gelirse sayıya coerce edilir', () => {
    const r = classFormSchema.safeParse({ name: 'Kelebekler', academicYear: '2026-2027', capacity: '15' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.capacity).toBe(15);
  });

  it('capacity negatif/sıfırsa Türkçe mesajla düşer', () => {
    const r = classFormSchema.safeParse({ name: 'Kelebekler', academicYear: '2026-2027', capacity: '0' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Kapasite pozitif olmalı');
  });

  it('capacity ondalıksa (int değilse) düşer', () => {
    const r = classFormSchema.safeParse({ name: 'Kelebekler', academicYear: '2026-2027', capacity: '3.5' });
    expect(r.success).toBe(false);
  });

  it('academicYear boşsa Türkçe mesajla düşer', () => {
    const r = classFormSchema.safeParse({ name: 'Kelebekler', academicYear: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Eğitim yılı 2026-2027 biçiminde olmalı');
  });

  it('academicYear yanlış biçimliyse Türkçe mesajla düşer', () => {
    const r = classFormSchema.safeParse({ name: 'Kelebekler', academicYear: '2026/2027' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Eğitim yılı 2026-2027 biçiminde olmalı');
  });

  // Dalga 0.5 Görev 4 — Sabah/Öğle grubu (classes.shift). shift GÖNDERİLMEZSE
  // .default(null) devreye girer — mevcut çağıranlar (bu dosyanın üstündeki
  // "opsiyonel alanlar olmadan" testi dahil) alanı hiç göndermeden geçerli
  // kalır.
  it('shift belirtilmezse null olarak varsayılanlanır', () => {
    const r = classFormSchema.safeParse({ name: 'Kelebekler', academicYear: '2026-2027' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.shift).toBeNull();
  });

  it('shift "sabah"/"ogle" kabul eder', () => {
    const sabah = classFormSchema.safeParse({ name: 'Kelebekler', academicYear: '2026-2027', shift: 'sabah' });
    expect(sabah.success).toBe(true);
    if (sabah.success) expect(sabah.data.shift).toBe('sabah');

    const ogle = classFormSchema.safeParse({ name: 'Kelebekler', academicYear: '2026-2027', shift: 'ogle' });
    expect(ogle.success).toBe(true);
    if (ogle.success) expect(ogle.data.shift).toBe('ogle');
  });

  it('shift açıkça null verilirse kabul eder', () => {
    const r = classFormSchema.safeParse({ name: 'Kelebekler', academicYear: '2026-2027', shift: null });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.shift).toBeNull();
  });

  it('shift geçersiz bir değerde düşer', () => {
    const r = classFormSchema.safeParse({ name: 'Kelebekler', academicYear: '2026-2027', shift: 'aksam' });
    expect(r.success).toBe(false);
  });
});
