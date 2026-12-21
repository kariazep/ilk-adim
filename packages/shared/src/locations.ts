import { z } from 'zod';
import { emailSchema } from './auth';
import { TAM_SAYI_HATA, trSayi } from './sayi';

// packages/shared/src/locations.ts — G20 Faz 4B: Ayarlar > Kampüsler ekle/
// düzenle formunun şeması. DB CHECK kısıtlarıyla UYUMLU (supabase/migrations/
// 20260811100000_g20_lokasyon_temel.sql:52-53): `name` trim sonrası 1-100
// karakter, `capacity` null veya pozitif tam sayı. Kalıp: settings.ts
// (organizationSettingsSchema) + onboarding.ts (classItemSchema'nın capacity
// trSayi kalıbı) + children.ts'in email.optional().or(z.literal('')) kalıbı.
export const locationFormSchema = z.object({
  name: z.string().trim().min(1, 'Kampüs adı gerekli').max(100, 'Kampüs adı en fazla 100 karakter olabilir'),
  code: z.string().trim().optional(),
  city: z.string().trim().optional(),
  district: z.string().trim().optional(),
  address: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: emailSchema.optional().or(z.literal('')),
  capacity: trSayi(z.number({ error: TAM_SAYI_HATA }).int().positive('Kapasite pozitif olmalı')).optional(),
});

export type LocationFormInput = z.infer<typeof locationFormSchema>;
