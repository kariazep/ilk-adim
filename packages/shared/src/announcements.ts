import { z } from 'zod';
import { UUID_BICIM_REGEX } from './uuid';

export const AUDIENCES = ['all', 'classes', 'staff'] as const;

export type Audience = (typeof AUDIENCES)[number];

export const announcementSchema = z
  .object({
    title: z.string().trim().min(1, 'Başlık gerekli').max(120, 'Başlık en fazla 120 karakter olabilir'),
    body: z.string().trim().min(1, 'İçerik gerekli').max(5000, 'İçerik en fazla 5000 karakter olabilir'),
    audience: z.enum(AUDIENCES, 'Geçerli bir hedef kitle seçin'),
    // BULGU (Dalga 4 Görev 15 E2E, Fix Turu 1 — ŞU AN REACHABLE): zod
    // `.uuid()` RFC4122-katı, seed.sql'in elle kurulmuş sınıf id'leri
    // (ör. Papatya `...-0000-0000-000000000101`) bu kalıba uymaz — sınıf-
    // hedefli bir duyuru demo org'da SESSİZCE kırık olurdu. Gerekçe:
    // `@shared/uuid:UUID_BICIM_REGEX` başlık yorumu.
    classIds: z.array(z.string().regex(UUID_BICIM_REGEX)).default([]),
  })
  .superRefine((values, ctx) => {
    if (values.audience === 'classes' && values.classIds.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['classIds'],
        message: 'En az bir sınıf seç',
      });
    }
  });

export type AnnouncementInput = z.infer<typeof announcementSchema>;
