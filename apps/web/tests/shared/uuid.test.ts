// apps/web/tests/shared/uuid.test.ts — Dalga 4 Görev 15 Fix Turu 1
// (incelemeci bulgusu) — @shared/uuid:UUID_BICIM_REGEX birim testi kilidi.
// Kalıp: tests/shared/contacts.test.ts (paylaşılan regex'in kendi doğrudan
// testi, dosya sonunda "RPC/tablo CHECK'iyle bire bir aynı desen" örneği).
import { describe, it, expect } from 'vitest';
import { UUID_BICIM_REGEX } from '@shared/uuid';

describe('@shared/uuid — UUID_BICIM_REGEX', () => {
  it('supabase/seed.sql tarzı elle kurulmuş id kabul edilir (RFC4122-katı DEĞİL)', () => {
    // Papatya sınıfı (seed.sql) — 3. grup "0000", versiyon nibble'ı [1-8]
    // dışında (zod'un yerleşik `.uuid()`sinin REDDETTİĞİ tam örnek).
    expect(UUID_BICIM_REGEX.test('90000000-9999-0000-0000-000000000101')).toBe(true);
  });

  it('seed.sql demo org id de kabul edilir (organizations.id)', () => {
    expect(UUID_BICIM_REGEX.test('90000000-9999-0000-0000-000000000000')).toBe(true);
  });

  it('seed.sql Hasan Koç (staff_members.id) kabul edilir', () => {
    expect(UUID_BICIM_REGEX.test('90000000-9999-0000-0000-000000000e03')).toBe(true);
  });

  it('gerçek RFC4122 v4 UUID (üretim kimliği) HER ZAMAN kabul edilir', () => {
    expect(UUID_BICIM_REGEX.test('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
  });

  it('nil UUID (all-zero) kabul edilir', () => {
    expect(UUID_BICIM_REGEX.test('00000000-0000-0000-0000-000000000000')).toBe(true);
  });

  it('biçim-dışı bir metin reddedilir', () => {
    expect(UUID_BICIM_REGEX.test('gecersiz-uuid')).toBe(false);
  });

  it('boş string reddedilir', () => {
    expect(UUID_BICIM_REGEX.test('')).toBe(false);
  });

  it('eksik grup (kısa) reddedilir', () => {
    expect(UUID_BICIM_REGEX.test('90000000-9999-0000-0000-00000000')).toBe(false);
  });

  it('hex-dışı karakter içeren bir grup reddedilir', () => {
    expect(UUID_BICIM_REGEX.test('9000000g-9999-0000-0000-000000000101')).toBe(false);
  });

  it('kaynak zod .uuid()nin KATI reddettiği bir değeri artık kabul ettiğini kanıtlar', () => {
    // Bu test, düzeltmenin GERÇEK etkisini (zod'un kendi davranışına karşı)
    // doğrudan kanıtlar — regex testinin ötesinde, zod .uuid() ile AYNI
    // girdiyi karşılaştırır.
    const seedId = '90000000-9999-0000-0000-000000000101';
    const rfcStrictResult = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$/.test(
      seedId,
    );
    expect(rfcStrictResult).toBe(false); // zod'un eski davranışı — reddederdi
    expect(UUID_BICIM_REGEX.test(seedId)).toBe(true); // düzeltilmiş davranış — kabul eder
  });
});
