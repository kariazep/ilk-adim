import { z } from 'zod';
import { UUID_BICIM_REGEX } from './uuid';
import { isValidCalendarDate } from './date-utils';

// packages/shared/src/bulletins.ts — G23 Faz 5: `save_daily_bulletin` /
// `save_bulletin_settings` (supabase/migrations/20260815130000_g23_bulten_
// rpc.sql) RPC'lerinin girdi kapılarının İSTEMCİ AYNASI. Sınırlar (title
// ≤120, metin bölümleri ≤2000, sure_dakika 0..600, vb.) RPC gövdesiyle ELLE
// SENKRON tutulur (drivers.ts başlık kalıbı AYNEN) — RPC değişirse bu dosya
// da AYNI commit'te değişmeli, aksi halde istemcinin "geçerli" sandığı bir
// girdi sunucuda `gecersiz_girdi`ye çarpar (ya da tersi: sunucunun kabul
// ettiği bir girdiyi istemci sebepsiz reddeder).
//
// `fotograflar` bir İÇERİK anahtarı DEĞİLDİR — `bulletin_photos` AYRI bir
// tabloda yaşar (`bulletinContentSchema`'da HİÇ geçmez, RPC'nin `content`
// girdi kapısı da yalnız beş anahtar kabul eder — 20260815130000_g23_bulten_rpc.sql:245-249). Yine de
// bir BÖLÜM anahtarıdır: `bulletin_settings.bolum_fotograflar` + Faz 5
// messages.ts'in bölüm label map'i onu taşır.

export const BULLETIN_STATUS_SLUGS = ['draft', 'published'] as const;

export type BulletinStatus = (typeof BULLETIN_STATUS_SLUGS)[number];

// karar l — ALTI bölüm (plan §2). Sıra plan metnindeki sırayla AYNI.
export const BULLETIN_SECTION_KEYS = [
  'etkinlikler',
  'beslenme',
  'uyku',
  'ruh_hali',
  'yarin_notlari',
  'fotograflar',
] as const;

export type BulletinSectionKey = (typeof BULLETIN_SECTION_KEYS)[number];

export const MEAL_PORTION_SLUGS = ['all', 'some', 'none'] as const;

export type MealPortion = (typeof MEAL_PORTION_SLUGS)[number];

// ════════════════════════════════════════════════════════════════════
// bulletinContentSchema — save_daily_bulletin'in `content` girdi kapısının
// (20260815130000_g23_bulten_rpc.sql:241-312) aynası. `z.strictObject`
// KULLANILIR (reports.ts'teki `mealsSchema` dersi AYNEN) — zod'un düz `.strict()`'i
// bilinmeyen anahtarda yerleşik İngilizce mesaj sızdırır (Global Kısıtlar:
// TÜM şema mesajları Türkçe); `z.strictObject(shape, mesaj)` tanımsız anahtar
// hatasını KENDİ Türkçe mesajıyla üretir, tanımlı alanların kendi mesajları
// etkilenmez. RPC bilinmeyen `content` anahtarını reddediyor (20260815130000_g23_bulten_rpc.sql:245-249),
// zod da AYNI şekilde reddetmeli.
// ════════════════════════════════════════════════════════════════════
export const bulletinContentSchema = z.strictObject(
  {
    etkinlikler: z.string().trim().max(2000, 'Etkinlikler en fazla 2000 karakter olabilir').optional(),
    beslenme: z
      .strictObject(
        {
          kahvalti: z.enum(MEAL_PORTION_SLUGS, 'Geçerli bir porsiyon seçin').optional(),
          ogle: z.enum(MEAL_PORTION_SLUGS, 'Geçerli bir porsiyon seçin').optional(),
          ikindi: z.enum(MEAL_PORTION_SLUGS, 'Geçerli bir porsiyon seçin').optional(),
        },
        'Geçersiz öğün anahtarı',
      )
      .optional(),
    uyku: z
      .strictObject(
        {
          uyudu: z.boolean(),
          sure_dakika: z
            .number()
            .int('Süre tam sayı olmalı')
            .min(0, 'Süre 0-600 dakika arasında olmalı')
            .max(600, 'Süre 0-600 dakika arasında olmalı')
            .optional(),
        },
        'Geçersiz uyku alanı',
      )
      // RPC'nin `gecersiz_girdi` dalının aynası (20260815130000_g23_bulten_rpc.sql:295-298): uyudu=false
      // iken sure_dakika GÖNDERİLİRSE reddedilir.
      .refine((v) => v.uyudu || v.sure_dakika === undefined, {
        message: 'Uyumadıysa süre girilemez',
        path: ['sure_dakika'],
      })
      .optional(),
    ruh_hali: z.string().trim().max(2000, 'Ruh hâli en fazla 2000 karakter olabilir').optional(),
    yarin_notlari: z.string().trim().max(2000, 'Yarın için notlar en fazla 2000 karakter olabilir').optional(),
  },
  'Geçersiz bölüm anahtarı',
);

export type BulletinContent = z.infer<typeof bulletinContentSchema>;

export const bulletinChildNoteSchema = z.object({
  childId: z.string().regex(UUID_BICIM_REGEX, 'Geçerli bir öğrenci seçin'),
  note: z.string().trim().max(500, 'Not en fazla 500 karakter olabilir'),
});

export type BulletinChildNoteInput = z.infer<typeof bulletinChildNoteSchema>;

// ════════════════════════════════════════════════════════════════════
// bultenSchema — save_daily_bulletin payload'ının aynası. `organizationId`
// BU ŞEMADA YOKTUR — o bir form alanı değil, bağlamdır (rotanın org
// context'i); `api.ts` payload'a kendisi ekler.
// ════════════════════════════════════════════════════════════════════
export const bultenSchema = z
  .object({
    id: z.string().regex(UUID_BICIM_REGEX, 'Geçersiz bülten kimliği').optional(),
    classId: z.string().regex(UUID_BICIM_REGEX, 'Geçerli bir sınıf seçin'),
    bulletinDate: z.string().refine(isValidCalendarDate, 'Geçerli bir tarih girin'),
    title: z.string().trim().min(1, 'Başlık gerekli').max(120, 'Başlık en fazla 120 karakter olabilir'),
    content: bulletinContentSchema,
    // ⛔ ZORUNLU — `.optional()`/`.default()` YAZILMAZ (kart §3.1, Task 3
    // M-2). `save_daily_bulletin` bu anahtar GÖNDERİLMEZSE
    // `coalesce(p->'childNotes', '[]'::jsonb)` ile boş diziye düşer ve
    // TAM-LİSTE semantiği gereği bültenin TÜM `bulletin_child_notes`
    // satırlarını SİLER (RPC bu şekilde KALACAK — Faz 3 değişmiyor, kapı
    // istemcide kurulur). drivers.ts'teki `status` ZORUNLU dersi BİREBİR: bir
    // alan `.default()` alırsa girdi TİPİNDE opsiyonel görünür ve form onu
    // "unutabilir" — bu yüzden en az boş dizi (`[]`) HER ZAMAN AÇIKÇA
    // verilir (api.ts:saveBulletin bunu zorunlu kılar, koşullu spread YOK).
    childNotes: z.array(bulletinChildNoteSchema),
  })
  // RPC'nin `gecersiz_girdi` dalının aynası (20260815130000_g23_bulten_rpc.sql:325-327): aynı childId
  // iki kez (not boş olsa da) → red.
  .refine((v) => new Set(v.childNotes.map((n) => n.childId)).size === v.childNotes.length, {
    message: 'Aynı öğrenci için birden fazla not eklenemez',
    path: ['childNotes'],
  });

export type BultenInput = z.infer<typeof bultenSchema>;

// bulletinSettingsSchema — save_bulletin_settings'in PUT sözleşmesi
// (20260815130000_g23_bulten_rpc.sql:767-777): ALTISI DA ZORUNLU
// (`.optional()`/`.default()` YAZILMAZ — drivers.ts `status` dersiyle AYNI
// gerekçe: gönderilmeyen bir bayrak sessizce varsayılana DÜŞEMEZ, RPC de
// altısını fail-closed okur — anahtar-yok ≠ null).
export const bulletinSettingsSchema = z.object({
  bolumEtkinlikler: z.boolean(),
  bolumBeslenme: z.boolean(),
  bolumUyku: z.boolean(),
  bolumRuhHali: z.boolean(),
  bolumYarinNotlari: z.boolean(),
  bolumFotograflar: z.boolean(),
});

export type BulletinSettingsInput = z.infer<typeof bulletinSettingsSchema>;
