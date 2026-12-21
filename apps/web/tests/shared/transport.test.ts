// apps/web/tests/shared/transport.test.ts
// Dalga 4 (operasyon) Görev 6 — @shared/transport (guzergahSchema) için birim
// testi (AYNI GÖREVDE, brief devir kuralı — kalıcı). Kalıp: tests/shared/
// contacts.test.ts (sınır değeri testleri + telefon regex paylaşımı).
import { describe, it, expect } from 'vitest';
import { guzergahSchema } from '@shared/transport';

describe('@shared/transport — guzergahSchema', () => {
  it('geçerli girdi (tüm alanlar) geçer', () => {
    const r = guzergahSchema.safeParse({
      name: 'Sabah Hattı',
      plate: '34 ABC 123',
      phone: '0555 123 45 67',
      capacity: 12,
      active: true,
    });
    expect(r.success).toBe(true);
  });

  it('yalnız zorunlu alanlarla (name + active) geçer — opsiyoneller yok', () => {
    const r = guzergahSchema.safeParse({
      name: 'Öğle Hattı',
      active: true,
    });
    expect(r.success).toBe(true);
  });

  it('boş name reddedilir ("Güzergah adı gerekli")', () => {
    const r = guzergahSchema.safeParse({ name: '   ', active: true });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Güzergah adı gerekli')).toBe(true);
  });

  it('name 121 karakter reddedilir ("Güzergah adı en fazla 120 karakter olabilir")', () => {
    const r = guzergahSchema.safeParse({ name: 'a'.repeat(121), active: true });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Güzergah adı en fazla 120 karakter olabilir')).toBe(true);
    }
  });

  it('name tam 120 karakter geçer — sınır değeri', () => {
    const r = guzergahSchema.safeParse({ name: 'a'.repeat(120), active: true });
    expect(r.success).toBe(true);
  });

  it('plate 21 karakter reddedilir ("Plaka en fazla 20 karakter olabilir")', () => {
    const r = guzergahSchema.safeParse({ name: 'Hat', plate: 'a'.repeat(21), active: true });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Plaka en fazla 20 karakter olabilir')).toBe(true);
    }
  });

  it('plate tam 20 karakter geçer — sınır değeri', () => {
    const r = guzergahSchema.safeParse({ name: 'Hat', plate: 'a'.repeat(20), active: true });
    expect(r.success).toBe(true);
  });

  // G21 Devir kapanışı B ADIM 1 — locationId İLE AYNI kalıp (opsiyonel uuid,
  // sentinel YOK — boş '' "seçilmedi" anlamına gelir). G34 Görev D3 (F16) ile
  // eski `driverStaffId` alanı guzergahSchema'dan SÖKÜLDÜ; o alana özgü
  // geçersiz-uuid/boş-string testleri de bu değişiklikle kaldırıldı.
  it('geçerli uuid locationId geçer', () => {
    const r = guzergahSchema.safeParse({
      name: 'Hat',
      locationId: '123e4567-e89b-12d3-a456-426614174000',
      active: true,
    });
    expect(r.success).toBe(true);
  });

  it('boş string locationId geçer (kampüs seçilmemiş)', () => {
    const r = guzergahSchema.safeParse({ name: 'Hat', locationId: '', active: true });
    expect(r.success).toBe(true);
  });

  it('geçersiz telefon (harf içeren) reddedilir', () => {
    const r = guzergahSchema.safeParse({ name: 'Hat', phone: '0555abc4567', active: true });
    expect(r.success).toBe(false);
  });

  it('9 haneli telefon reddedilir (min 10)', () => {
    const r = guzergahSchema.safeParse({ name: 'Hat', phone: '555123456', active: true });
    expect(r.success).toBe(false);
  });

  it('+90 önekli telefon geçer', () => {
    const r = guzergahSchema.safeParse({ name: 'Hat', phone: '+905551234567', active: true });
    expect(r.success).toBe(true);
  });

  it('capacity 0 reddedilir (pozitif olmalı)', () => {
    const r = guzergahSchema.safeParse({ name: 'Hat', capacity: 0, active: true });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Kapasite pozitif olmalı')).toBe(true);
  });

  it('negatif capacity reddedilir', () => {
    const r = guzergahSchema.safeParse({ name: 'Hat', capacity: -3, active: true });
    expect(r.success).toBe(false);
  });

  it('ondalıklı capacity reddedilir ("Kapasite tam sayı olmalı")', () => {
    const r = guzergahSchema.safeParse({ name: 'Hat', capacity: 5.5, active: true });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Kapasite tam sayı olmalı')).toBe(true);
  });

  it('capacity 1 geçer — sınır değeri', () => {
    const r = guzergahSchema.safeParse({ name: 'Hat', capacity: 1, active: true });
    expect(r.success).toBe(true);
  });

  it('active eksikse reddedilir (zorunlu boolean)', () => {
    const r = guzergahSchema.safeParse({ name: 'Hat' });
    expect(r.success).toBe(false);
  });
});
