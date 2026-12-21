import { describe, it, expect } from 'vitest';
import {
  RECEIPT_STATUS_SLUGS,
  RECEIPT_STATUSES,
  receiptStatusLabel,
  RECEIPT_MIME_TYPES,
  MAX_RECEIPT_BYTES,
  dekontYukleSchema,
} from '@shared/receipts';
import { TUTAR_HATA } from '@shared/sayi';

// tests/shared/fees.test.ts İLE AYNI kalıp — G30 Faz 5/B Adım 2 (§5).
// Sınırlar supabase/migrations/20260825130000_g30_dekont_sema.sql'in
// CHECK kısıtlarıyla BİREBİR (dosya başı yorumu AYNEN). Y4-4: onay / ret /
// karar şemaları dekont kuyruğuyla birlikte kalktı; testleri de kaldırıldı.

describe('@shared/receipts — sabit kümeler', () => {
  it('RECEIPT_STATUS_SLUGS payment_receipts.status CHECK kısıtındaki tam kümeyi içerir', () => {
    expect(RECEIPT_STATUS_SLUGS).toEqual(['bekliyor', 'onaylandi', 'reddedildi']);
  });

  it('RECEIPT_STATUSES her slug için bir etiket üretir', () => {
    expect(RECEIPT_STATUSES).toEqual([
      { slug: 'bekliyor', etiket: 'Bekliyor' },
      { slug: 'onaylandi', etiket: 'Onaylandı' },
      { slug: 'reddedildi', etiket: 'Reddedildi' },
    ]);
  });

  it('receiptStatusLabel her slug için Türkçe etiket döner', () => {
    expect(receiptStatusLabel('bekliyor')).toBe('Bekliyor');
    expect(receiptStatusLabel('onaylandi')).toBe('Onaylandı');
    expect(receiptStatusLabel('reddedildi')).toBe('Reddedildi');
  });

  it('RECEIPT_MIME_TYPES payment-receipts kovasının allowed_mime_types kümesini içerir (K-B3)', () => {
    expect(RECEIPT_MIME_TYPES).toEqual(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
  });

  it('MAX_RECEIPT_BYTES 10 MB (EF MAX_UPLOAD_BYTES aynası, K-B3)', () => {
    expect(MAX_RECEIPT_BYTES).toBe(10 * 1024 * 1024);
  });
});

describe('@shared/receipts — dekontYukleSchema (K-B5, declaredAmount opsiyonel)', () => {
  it('declaredAmount verilmediğinde varsayılan null ile geçer', () => {
    const r = dekontYukleSchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.declaredAmount).toBeNull();
  });

  it('declaredAmount null olduğunda geçer', () => {
    const r = dekontYukleSchema.safeParse({ declaredAmount: null });
    expect(r.success).toBe(true);
  });

  it('declaredAmount 0 olduğunda Türkçe mesajla düşer', () => {
    const r = dekontYukleSchema.safeParse({ declaredAmount: 0 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Tutar sıfırdan büyük olmalı');
  });

  it('declaredAmount negatif olduğunda Türkçe mesajla düşer', () => {
    const r = dekontYukleSchema.safeParse({ declaredAmount: -5 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Tutar sıfırdan büyük olmalı');
  });

  it('declaredAmount tam 999999.99 olduğunda geçer', () => {
    const r = dekontYukleSchema.safeParse({ declaredAmount: 999_999.99 });
    expect(r.success).toBe(true);
  });

  it('declaredAmount 999999.99 üzeri olduğunda Türkçe mesajla düşer', () => {
    const r = dekontYukleSchema.safeParse({ declaredAmount: 1_000_000 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Tutar en fazla 999.999,99 olabilir');
  });

  // G114 T1 — Türkçe tutar yazımı şemada ayrıştırılır; .nullable().default(null) korunur.
  it("declaredAmount '1.250,50' (Türkçe binlik + ondalık) 1250.5 okunur", () => {
    const r = dekontYukleSchema.safeParse({ declaredAmount: '1.250,50' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.declaredAmount).toBe(1250.5);
  });

  it("declaredAmount 'abc' Türkçe TUTAR_HATA mesajıyla düşer", () => {
    const r = dekontYukleSchema.safeParse({ declaredAmount: 'abc' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe(TUTAR_HATA);
  });
});
