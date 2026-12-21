import { z } from 'zod';
import { CHILD_CONTACT_PHONE_REGEX } from './contacts';
import { UUID_BICIM_REGEX } from './uuid';
import { isValidCalendarDate } from './date-utils';

// G21 (şoför yönetimi) — `drivers` tablosunun (supabase/migrations/
// 20260813100000_g21_sofor_sema.sql) ve `save_driver` RPC'sinin (supabase/
// migrations/20260813120000_g21_sofor_rpc.sql) girdi sözleşmesi. Slug
// listeleri (durum + belge türü) tablo CHECK'leriyle VE
// supabase/functions/manage-driver-documents/index.ts'teki `DOC_TYPE_SLUGS` EF
// kopyasıyla BİREBİR — üçü de ELLE senkron tutulmalı (Deno/npm paket sınırı
// yüzünden EF kendi kopyasını taşıyor, tek modülden import EDEMEZ).

// ════════════════════════════════════════════════════════════════════
// Durum sabitleri (staff-members.ts'teki `STAFF_MEMBER_ROLE_SLUGS` üçlüsü AYNEN — slug listesi →
// private etiket haritası → public {slug,etiket} dizisi). DB değerleri
// İngilizce (`active`/`inactive`/`on_leave`), kullanıcıya gösterilecek
// etiket AYRI bir haritada (CLAUDE.md kuralı: enum değeri değiştirilmez,
// etiket eşleme üzerinden üretilir).
// ════════════════════════════════════════════════════════════════════

export const DRIVER_STATUS_SLUGS = ['active', 'inactive', 'on_leave'] as const;

export type DriverStatus = (typeof DRIVER_STATUS_SLUGS)[number];

const DRIVER_STATUS_ETIKETLERI: Record<DriverStatus, string> = {
  active: 'Aktif',
  inactive: 'Pasif',
  on_leave: 'İzinde',
};

export const DRIVER_STATUS_VALUES: { slug: DriverStatus; etiket: string }[] = DRIVER_STATUS_SLUGS.map((slug) => ({
  slug,
  etiket: DRIVER_STATUS_ETIKETLERI[slug],
}));

// ════════════════════════════════════════════════════════════════════
// Belge türleri — altı slug, `driver_documents.doc_type` CHECK'iyle
// (20260813100000_g21_sofor_sema.sql) BİREBİR.
// ════════════════════════════════════════════════════════════════════

export const DRIVER_DOC_TYPE_SLUGS = [
  'ehliyet',
  'src-belgesi',
  'psikoteknik',
  'saglik-raporu',
  'adli-sicil',
  'sozlesme',
] as const;

export type DriverDocTypeSlug = (typeof DRIVER_DOC_TYPE_SLUGS)[number];

const DRIVER_DOC_TYPE_ETIKETLERI: Record<DriverDocTypeSlug, string> = {
  ehliyet: 'Ehliyet',
  'src-belgesi': 'SRC Belgesi',
  psikoteknik: 'Psikoteknik Raporu',
  'saglik-raporu': 'Sağlık Raporu',
  'adli-sicil': 'Adli Sicil Kaydı',
  sozlesme: 'Sözleşme',
};

export const DRIVER_DOC_TYPES: { slug: DriverDocTypeSlug; etiket: string }[] = DRIVER_DOC_TYPE_SLUGS.map((slug) => ({
  slug,
  etiket: DRIVER_DOC_TYPE_ETIKETLERI[slug],
}));

// ════════════════════════════════════════════════════════════════════
// soforSchema — `save_driver` RPC'sinin `p_data` sözleşmesiyle BİREBİR
// (camelCase anahtarlar), sınırlar RPC'nin girdi kapısının (Faz 2-A) aynası.
// Telefon regex'i @shared/contacts (CHILD_CONTACT_PHONE_REGEX), uuid regex'i
// @shared/uuid (UUID_BICIM_REGEX) İLE AYNI tek kaynak — zod `.uuid()`
// KULLANILMAZ (uuid.ts başlık gerekçesi: seed'in elle kurulmuş id'leri
// RFC4122-katı kalıba uymaz).
// ════════════════════════════════════════════════════════════════════

export const soforSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Ad Soyad gerekli')
      .max(120, 'Ad Soyad en fazla 120 karakter olabilir'),
    nationalId: z
      .string()
      .trim()
      .regex(/^[0-9]{11}$/, 'TC kimlik no 11 rakam olmalı')
      .optional()
      .or(z.literal('')),
    phone: z
      .string()
      .trim()
      .regex(CHILD_CONTACT_PHONE_REGEX, 'Geçerli bir telefon girin')
      .optional()
      .or(z.literal('')),
    address: z
      .string()
      .trim()
      .max(300, 'Adres en fazla 300 karakter olabilir')
      .optional()
      .or(z.literal('')),
    licenseClass: z
      .string()
      .trim()
      .max(100, 'Ehliyet sınıfı en fazla 100 karakter olabilir')
      .optional()
      .or(z.literal('')),
    licenseNo: z
      .string()
      .trim()
      .max(100, 'Ehliyet no en fazla 100 karakter olabilir')
      .optional()
      .or(z.literal('')),
    srcNo: z
      .string()
      .trim()
      .max(100, 'SRC belge no en fazla 100 karakter olabilir')
      .optional()
      .or(z.literal('')),
    company: z
      .string()
      .trim()
      .max(100, 'Firma adı en fazla 100 karakter olabilir')
      .optional()
      .or(z.literal('')),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notlar en fazla 1000 karakter olabilir')
      .optional()
      .or(z.literal('')),
    // Sekiz tarih alanı — HEPSİ AYNI kalıp (isValidCalendarDate: 'YYYY-AA-GG'
    // metninin GERÇEK bir yerel takvim günü olduğunu doğrular, ör.
    // '2026-02-30' reddedilir — date-utils.ts başlık uyarısı: new Date(isoString)
    // KULLANILMAZ, saat dilimine göre bir gün kayabilir).
    birthDate: z.string().refine(isValidCalendarDate, 'Geçerli bir tarih girin').optional().or(z.literal('')),
    licenseExpiresAt: z
      .string()
      .refine(isValidCalendarDate, 'Geçerli bir tarih girin')
      .optional()
      .or(z.literal('')),
    srcExpiresAt: z.string().refine(isValidCalendarDate, 'Geçerli bir tarih girin').optional().or(z.literal('')),
    psychoExpiresAt: z
      .string()
      .refine(isValidCalendarDate, 'Geçerli bir tarih girin')
      .optional()
      .or(z.literal('')),
    healthReportDate: z
      .string()
      .refine(isValidCalendarDate, 'Geçerli bir tarih girin')
      .optional()
      .or(z.literal('')),
    criminalRecordDate: z
      .string()
      .refine(isValidCalendarDate, 'Geçerli bir tarih girin')
      .optional()
      .or(z.literal('')),
    contractStart: z
      .string()
      .refine(isValidCalendarDate, 'Geçerli bir tarih girin')
      .optional()
      .or(z.literal('')),
    contractEnd: z.string().refine(isValidCalendarDate, 'Geçerli bir tarih girin').optional().or(z.literal('')),
    // status ZORUNLU — `.optional()`/`.default()` YAZILMAZ. Gerekçe: save_driver
    // (Faz 2-A) status'u zorunlu tutar; gönderilmezse gecersiz_girdi döner ve
    // tam-değiştirme (PUT) sözleşmesinde varsayılana düşmek set_driver_status'ın
    // yazdığı durumu (örn. 'inactive') EZERDİ (Opus incelemesi D1 dersi AYNEN).
    status: z.enum(DRIVER_STATUS_SLUGS, 'Geçerli bir durum seçin'),
    staffId: z.string().regex(UUID_BICIM_REGEX, 'Geçerli bir personel seçin').optional().or(z.literal('')),
    locationId: z.string().regex(UUID_BICIM_REGEX, 'Geçerli bir kampüs seçin').optional().or(z.literal('')),
  })
  .refine((v) => !v.contractStart || !v.contractEnd || v.contractEnd >= v.contractStart, {
    // ISO 'YYYY-AA-GG' metinleri sözlüksel sıralamada takvim sırasıyla
    // AYNIDIR — new Date() KULLANILMAZ.
    message: 'Sözleşme bitişi başlangıçtan önce olamaz',
    path: ['contractEnd'],
  });

export type SoforInput = z.infer<typeof soforSchema>;
