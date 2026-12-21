import { z } from 'zod';
import { isValidCalendarDate } from './date-utils';

// Y4-2 — Görüşme Notları: veliyle yapılan görüşmenin istemci şeması. Sınırlar
// save_guardian_meeting_note RPC'sinin ve guardian_meeting_notes tablosunun
// kısıtlarının aynasıdır (kanal dört değerden biri, özet 1–2 000 karakter); gerçek
// kapı SQL'dedir, buradaki doğrulama yalnız formun erken uyarısıdır.
// Tüketici: apps/web/src/features/meeting-notes/components/gorusme-notu-dialog.tsx.

export const GORUSME_KANALLARI = ['telefon', 'yuz_yuze', 'whatsapp', 'diger'] as const;
export type GorusmeKanali = (typeof GORUSME_KANALLARI)[number];

export const GORUSME_OZET_EN_FAZLA = 2000;

const tarihSchema = z.string().refine(isValidCalendarDate, 'Geçerli bir tarih girin');

export const gorusmeNotuSchema = z.object({
  childId: z.string().uuid('Bir çocuk seçin'),
  meetingDate: tarihSchema,
  channel: z.enum(GORUSME_KANALLARI, 'Görüşme şeklini seçin'),
  summary: z
    .string()
    .trim()
    .min(1, 'Görüşmenin özetini yazın')
    .max(GORUSME_OZET_EN_FAZLA, `Özet en fazla ${GORUSME_OZET_EN_FAZLA} karakter olabilir`),
  // Boş dize = takip günü yok.
  followUpDate: z.string().refine((v) => v === '' || isValidCalendarDate(v), 'Geçerli bir tarih girin'),
});

export type GorusmeNotuInput = z.infer<typeof gorusmeNotuSchema>;
