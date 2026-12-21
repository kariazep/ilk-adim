import { z } from 'zod';
import { TUTAR_HATA, trSayi } from './sayi';

// G30 Faz 5/B Adım 2 — dekont (payment_receipts) sabitleri + zod şeması.
// supabase/migrations/20260825130000_g30_dekont_sema.sql ile bire bir
// tutulmalı: status CHECK'i, submit_payment_receipt RPC'sinin veli dalı p_data
// sözleşmesi + sınırları. Y4-4: onay / ret kuyruğu ve onun veritabanı işlevi
// kalktı; türler ve boyut sınırı yöneticinin Ödeme Belgeleri penceresinde de
// kullanılır.

export const RECEIPT_STATUS_SLUGS = ['bekliyor', 'onaylandi', 'reddedildi'] as const;

export type ReceiptStatus = (typeof RECEIPT_STATUS_SLUGS)[number];

const RECEIPT_STATUS_ETIKETLERI: Record<ReceiptStatus, string> = {
  bekliyor: 'Bekliyor',
  onaylandi: 'Onaylandı',
  reddedildi: 'Reddedildi',
};

export const RECEIPT_STATUSES: { slug: ReceiptStatus; etiket: string }[] = RECEIPT_STATUS_SLUGS.map((slug) => ({
  slug,
  etiket: RECEIPT_STATUS_ETIKETLERI[slug],
}));

export function receiptStatusLabel(status: ReceiptStatus): string {
  return RECEIPT_STATUS_ETIKETLERI[status];
}

// K-B3 — payment-receipts kovasının allowed_mime_types'ıyla (20260825130000_
// g30_dekont_sema.sql) BİREBİR. documents.ts'teki DOCUMENT_TYPE_SLUGS'tan
// BİLEREK AYRI/KOPYA tutulur (features NÖTR ilkesi — dosya başı emsali,
// documents/api.ts:CONTENT_TYPE_WHITELIST'in kendi ayrı kopyasıyla AYNI).
export const RECEIPT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;

export type ReceiptMimeType = (typeof RECEIPT_MIME_TYPES)[number];

// EF MAX_UPLOAD_BYTES aynası (manage-payment-receipts/index.ts).
export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

// submit_payment_receipt SQL'iyle aynı sınır (20260825130000_g30_dekont_
// sema.sql submit_payment_receipt gövdesi) — declaredAmount OPSİYONEL
// (K-B5: veli beyanı, hiçbir toplamaya GİRMEZ); VARSA >0 ve ≤999999.99.
export const dekontYukleSchema = z.object({
  declaredAmount: trSayi(
    z
      .number({ error: TUTAR_HATA })
      .positive('Tutar sıfırdan büyük olmalı')
      .max(999_999.99, 'Tutar en fazla 999.999,99 olabilir'),
  )
    .nullable()
    .default(null),
});

export type DekontYukleInput = z.infer<typeof dekontYukleSchema>;
