import { z } from 'zod';
import { organizationStepSchema } from './onboarding';

// Ayarlar ekranındaki kurum bilgisi formu — onboarding adımıyla aynı alanlar.
// Y5-6 (K-Y5-18 (a)) — onboarding şeması DEĞİŞMEDEN "Okul müdürü" eklenir:
// isteğe bağlı serbest metin, en çok 120 karakter.
export const organizationSettingsSchema = organizationStepSchema.extend({
  principalName: z.string().trim().max(120, 'Ad en fazla 120 karakter olabilir').optional(),
});

// G16 (07 raporu S2 kararı) — `phone` şemadan çıkarıldı: form alanı
// kaldırıldı (`profiles.phone` kolonu ve mevcut veriler durur).
export const profileSchema = z.object({
  fullName: z.string().trim().min(3, 'Ad Soyad en az 3 karakter olmalı'),
});

export type OrganizationSettingsInput = z.infer<typeof organizationSettingsSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
