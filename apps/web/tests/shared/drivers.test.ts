// apps/web/tests/shared/drivers.test.ts
// G21 Faz 4 — @shared/drivers (soforSchema + sabitler) için birim testi.
// Kalıp: tests/shared/transport.test.ts (sınır değeri testleri + telefon/uuid
// regex paylaşımı).
import { describe, it, expect } from 'vitest';
import { soforSchema, DRIVER_STATUS_VALUES, DRIVER_DOC_TYPES } from '@shared/drivers';

const TAM_GECERLI_GIRDI = {
  name: 'Ahmet Yılmaz',
  nationalId: '12345678901',
  phone: '0555 123 45 67',
  address: 'Örnek Mahallesi No:1',
  licenseClass: 'D1',
  licenseNo: 'ABC123',
  licenseExpiresAt: '2027-06-15',
  srcNo: 'SRC-9988',
  srcExpiresAt: '2027-01-10',
  psychoExpiresAt: '2027-03-20',
  healthReportDate: '2026-05-01',
  criminalRecordDate: '2026-01-15',
  company: 'Örnek Servis A.Ş.',
  contractStart: '2026-01-01',
  contractEnd: '2027-01-01',
  status: 'active',
  notes: 'Ek not',
  staffId: '123e4567-e89b-12d3-a456-426614174000',
  locationId: '123e4567-e89b-12d3-a456-426614174001',
};

describe('@shared/drivers — soforSchema', () => {
  it('geçerli tam girdi geçer', () => {
    const r = soforSchema.safeParse(TAM_GECERLI_GIRDI);
    expect(r.success).toBe(true);
  });

  it('yalnız zorunlularla (name + status) geçer — opsiyoneller yok', () => {
    const r = soforSchema.safeParse({ name: 'Mehmet Demir', status: 'inactive' });
    expect(r.success).toBe(true);
  });

  it('boş ad reddedilir ("Ad Soyad gerekli")', () => {
    const r = soforSchema.safeParse({ name: '   ', status: 'active' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Ad Soyad gerekli')).toBe(true);
  });

  it('name 121 karakter reddedilir ("Ad Soyad en fazla 120 karakter olabilir")', () => {
    const r = soforSchema.safeParse({ name: 'a'.repeat(121), status: 'active' });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Ad Soyad en fazla 120 karakter olabilir')).toBe(true);
    }
  });

  it('10 haneli nationalId reddedilir', () => {
    const r = soforSchema.safeParse({ name: 'Ad', status: 'active', nationalId: '1234567890' });
    expect(r.success).toBe(false);
  });

  it('harfli nationalId reddedilir', () => {
    const r = soforSchema.safeParse({ name: 'Ad', status: 'active', nationalId: '1234567890a' });
    expect(r.success).toBe(false);
  });

  it('11 rakam nationalId geçer', () => {
    const r = soforSchema.safeParse({ name: 'Ad', status: 'active', nationalId: '12345678901' });
    expect(r.success).toBe(true);
  });

  it('boş string nationalId geçer (girilmemiş)', () => {
    const r = soforSchema.safeParse({ name: 'Ad', status: 'active', nationalId: '' });
    expect(r.success).toBe(true);
  });

  it('bozuk telefon (harf içeren) reddedilir', () => {
    const r = soforSchema.safeParse({ name: 'Ad', status: 'active', phone: '0555abc4567' });
    expect(r.success).toBe(false);
  });

  it("'2026-02-30' (geçersiz takvim günü) reddedilir", () => {
    const r = soforSchema.safeParse({ name: 'Ad', status: 'active', birthDate: '2026-02-30' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Geçerli bir tarih girin')).toBe(true);
  });

  it("contractEnd < contractStart reddedilir, issue path ['contractEnd']", () => {
    const r = soforSchema.safeParse({
      name: 'Ad',
      status: 'active',
      contractStart: '2026-06-01',
      contractEnd: '2026-01-01',
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const issue = r.error.issues.find((i) => i.message === 'Sözleşme bitişi başlangıçtan önce olamaz');
      expect(issue).toBeDefined();
      expect(issue?.path).toEqual(['contractEnd']);
    }
  });

  it('status gönderilmezse reddedilir (zorunlu alan)', () => {
    const r = soforSchema.safeParse({ name: 'Ad' });
    expect(r.success).toBe(false);
  });

  it('geçersiz status reddedilir', () => {
    const r = soforSchema.safeParse({ name: 'Ad', status: 'gecersiz-durum' });
    expect(r.success).toBe(false);
  });
});

describe('@shared/drivers — sabitler', () => {
  it('DRIVER_STATUS_VALUES uzunluğu 3', () => {
    expect(DRIVER_STATUS_VALUES).toHaveLength(3);
  });

  it('DRIVER_DOC_TYPES uzunluğu 6', () => {
    expect(DRIVER_DOC_TYPES).toHaveLength(6);
  });
});
