import { z } from 'zod';

// Dalga 3 (sağlık & kayıt) Görev 17 — child_contacts RPC'lerinin (add_child_
// contact/update_child_contact, supabase/migrations/
// 20260806120000_kisiler_sema.sql) girdi sözleşmesiyle BİREBİR: name ≤120
// zorunlu, relationship ≤60 zorunlu, phone E.164-benzeri regex (tablo
// CHECK'iyle bire bir), can_pickup boolean. İstemci tarafı UX kolaylığı —
// gerçek kapı SQL'de (Global Kısıtlar: ÜÇ KAPI; bu domain'de rıza kapısı YOK
// — acil kişi/teslim yetkisi kaydı sağlık verisi değil).

export const CHILD_CONTACT_PHONE_REGEX = /^\+?[0-9 ]{10,17}$/;

export const kisiOnerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Ad Soyad gerekli')
    .max(120, 'Ad Soyad en fazla 120 karakter olabilir'),
  relationship: z
    .string()
    .trim()
    .min(1, 'Yakınlık gerekli')
    .max(60, 'Yakınlık en fazla 60 karakter olabilir'),
  phone: z
    .string()
    .trim()
    .regex(CHILD_CONTACT_PHONE_REGEX, 'Geçerli bir telefon girin'),
  canPickup: z.boolean(),
});

export type KisiOnerInput = z.infer<typeof kisiOnerSchema>;

// resolve_child_contact RPC'sinin status sütunuyla BİREBİR (G18 ekranlarının
// durum rozeti/filtre listesi için).
export const CHILD_CONTACT_STATUSES = ['pending', 'approved', 'rejected'] as const;

export type ChildContactStatus = (typeof CHILD_CONTACT_STATUSES)[number];
