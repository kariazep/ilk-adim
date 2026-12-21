import { z } from 'zod';
import { emailSchema } from './auth';
import { CHILD_CONTACT_PHONE_REGEX } from './contacts';
import { UUID_BICIM_REGEX } from './uuid';

// Dalga 4 (operasyon) Görev 1 — staff_members (personel + vardiya) tablosunun
// (supabase/migrations/20260806130000_personel_sema.sql) girdi sözleşmesi.
// Kaynak: git show 4ff0a4c:src/types.ts:315-333 (eski uygulama, silindi — StaffRole/ShiftValue/
// WeeklyShifts/StaffMember — İlkadım klonu). Sayım DOĞRULANDI: 6 rol / 4
// vardiya, brief'teki (.superpowers/sdd/2026-08-06-dalga-4-operasyon/
// gorev-1-brief.md) sayılarla UYUMLU — fark YOK.
//
// MODÜL ADI: `staff-members` adı, davet rollerini taşıyan ayrı ortak modülle
// çakışmamak için seçildi; o modül Y4-10'da silindi. Bu modül personel
// kaydıdır (6 rol, hesapsız personel dahil): STAFF_MEMBER_ROLES/
// StaffMemberRole/personelSchema → G2 RPC'leri ve G3 ekranı BU ADLARA bağlanır.
export const STAFF_MEMBER_ROLE_SLUGS = ['ogretmen', 'yardimci', 'asci', 'temizlik', 'servis', 'idari'] as const;

export type StaffMemberRole = (typeof STAFF_MEMBER_ROLE_SLUGS)[number];

const STAFF_MEMBER_ROLE_ETIKETLERI: Record<StaffMemberRole, string> = {
  ogretmen: 'Öğretmen',
  yardimci: 'Yardımcı Personel',
  asci: 'Aşçı',
  temizlik: 'Temizlik',
  servis: 'Servis',
  idari: 'İdari',
};

export const STAFF_MEMBER_ROLES: { slug: StaffMemberRole; etiket: string }[] = STAFF_MEMBER_ROLE_SLUGS.map(
  (slug) => ({ slug, etiket: STAFF_MEMBER_ROLE_ETIKETLERI[slug] }),
);

export const SHIFT_VALUE_SLUGS = ['sabah', 'ogle', 'tam-gun', 'kapali'] as const;

export type ShiftValue = (typeof SHIFT_VALUE_SLUGS)[number];

const SHIFT_VALUE_ETIKETLERI: Record<ShiftValue, string> = {
  sabah: 'Sabah',
  ogle: 'Öğle',
  'tam-gun': 'Tam Gün',
  kapali: 'Kapalı',
};

export const SHIFT_VALUES: { slug: ShiftValue; etiket: string }[] = SHIFT_VALUE_SLUGS.map((slug) => ({
  slug,
  etiket: SHIFT_VALUE_ETIKETLERI[slug],
}));

// Haftalık vardiya planı: 1=Pazartesi ... 5=Cuma (İlkadım kaynağı AYNEN —
// hafta sonu okul kapalı, WeeklyShifts tipi buna göre kurulur).
export const WEEKDAY_KEYS = ['1', '2', '3', '4', '5'] as const;

export type WeekdayKey = (typeof WEEKDAY_KEYS)[number];

export type WeeklyShifts = Partial<Record<WeekdayKey, ShiftValue>>;

// Ders (reports.ts mealsSchema İLE AYNI): z.partialRecord + z.enum(...)
// bilinmeyen anahtarda zod'un yerleşik İngilizce "Invalid key in record"
// mesajını sızdırıyor (Global Kısıtlar: TÜM şema mesajları Türkçe).
// z.strictObject sabit alan adlarıyla kurulur — bilinmeyen anahtar
// `unrecognized_keys` issue'sunu Türkçe mesajla üretir; yalnız varsayılandan
// FARKLI günler gönderilir (İlkadım optimizasyonu — handleSaveShift AYNEN).
const weeklyShiftsSchema = z
  .strictObject(
    {
      '1': z.enum(SHIFT_VALUE_SLUGS, 'Geçerli bir vardiya seçin').optional(),
      '2': z.enum(SHIFT_VALUE_SLUGS, 'Geçerli bir vardiya seçin').optional(),
      '3': z.enum(SHIFT_VALUE_SLUGS, 'Geçerli bir vardiya seçin').optional(),
      '4': z.enum(SHIFT_VALUE_SLUGS, 'Geçerli bir vardiya seçin').optional(),
      '5': z.enum(SHIFT_VALUE_SLUGS, 'Geçerli bir vardiya seçin').optional(),
    },
    'Geçersiz vardiya anahtarı',
  )
  .default({});

// save_staff_member RPC'sinin (G2) girdi sözleşmesiyle BİREBİR olacak —
// telefon regex'i @shared/contacts (CHILD_CONTACT_PHONE_REGEX) İLE AYNI
// (brief emsali; tek kaynak, iki tabloda ayrı ayrı tanımlanmaz).
export const personelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Ad Soyad gerekli')
    .max(120, 'Ad Soyad en fazla 120 karakter olabilir'),
  role: z.enum(STAFF_MEMBER_ROLE_SLUGS, 'Geçerli bir rol seçin'),
  phone: z
    .string()
    .trim()
    .regex(CHILD_CONTACT_PHONE_REGEX, 'Geçerli bir telefon girin')
    .optional()
    .or(z.literal('')),
  email: emailSchema.optional().or(z.literal('')),
  defaultShift: z.enum(SHIFT_VALUE_SLUGS, 'Geçerli bir vardiya seçin'),
  weeklyShifts: weeklyShiftsSchema,
  active: z.boolean(),
  // G114 Koşu D (C15 / KK17) — kampüs: çok kampüslü okulda form doldurulmasını ister
  // (şema kampüs sayısını BİLEMEZ — zorunluluk form düzeyinde, features/locations/filter.ts
  // kampusSecimiZorunlu); tek kampüslü okulda boş dize gider, sunucu null sayar ve
  // `set_location_id_default` tetikleyicisi tek kampüsü damgalar. Biçim kalıbının gerekçesi:
  // `@shared/uuid:UUID_BICIM_REGEX` başlık yorumu (zod `.uuid()` tohumdaki elle kurulmuş id'leri reddeder).
  locationId: z.string().regex(UUID_BICIM_REGEX).optional().or(z.literal('')),
});

export type PersonelInput = z.infer<typeof personelSchema>;
