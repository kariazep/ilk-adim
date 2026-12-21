import { z } from 'zod';
import { isValidCalendarDate } from './date-utils';
import { UUID_BICIM_REGEX } from './uuid';

// save_daily_reports SQL sözleşmesi (supabase/migrations/20260731100000_daily_reports.sql) —
// daily_reports.mood CHECK kısıtı + meals/toilet doğrulaması ile bire bir aynı tutulmalı.
export const MOODS = ['happy', 'normal', 'sad', 'sick'] as const;

export type Mood = (typeof MOODS)[number];

export const MEAL_KEYS = ['breakfast', 'lunch', 'snack'] as const;

export const MEAL_LEVELS = ['all', 'some', 'none'] as const;

export type MealKey = (typeof MEAL_KEYS)[number];

export type MealLevel = (typeof MEAL_LEVELS)[number];

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

// Not: z.partialRecord + z.enum(MEAL_KEYS) bilinmeyen anahtarda zod'un yerleşik
// İngilizce "Invalid key in record" mesajını sızdırıyordu (Global Kısıtlar: TÜM
// şema mesajları Türkçe). z.strictObject sabit alan adlarıyla kurulur; bilinmeyen
// anahtar `unrecognized_keys` issue'sunu ikinci parametredeki Türkçe mesajla
// üretir, tanımlı alanların kendi enum mesajları (path ile) etkilenmez.
const mealsSchema = z
  .strictObject(
    {
      breakfast: z.enum(MEAL_LEVELS, 'Geçerli bir öğün durumu seçin').optional(),
      lunch: z.enum(MEAL_LEVELS, 'Geçerli bir öğün durumu seçin').optional(),
      snack: z.enum(MEAL_LEVELS, 'Geçerli bir öğün durumu seçin').optional(),
    },
    'Geçersiz öğün anahtarı',
  )
  .default({});

export const reportEntrySchema = z
  .object({
    childId: z.string().uuid(),
    mood: z.enum(MOODS, 'Geçerli bir ruh hali seçin').nullable().default(null),
    meals: mealsSchema,
    napStart: z
      .string()
      .regex(TIME_PATTERN, 'Geçerli bir saat girin')
      .nullable()
      .default(null),
    napEnd: z
      .string()
      .regex(TIME_PATTERN, 'Geçerli bir saat girin')
      .nullable()
      .default(null),
    toiletCount: z
      .number()
      .int()
      .min(0, 'Geçerli bir sayı girin')
      .max(20, 'Geçerli bir sayı girin')
      .nullable()
      .default(null),
    toiletNotes: z
      .string()
      .trim()
      .max(200, 'Not en fazla 200 karakter olabilir')
      .nullable()
      .default(null),
    activities: z
      .string()
      .trim()
      .max(2000, 'En fazla 2000 karakter olabilir')
      .nullable()
      .default(null),
    teacherNote: z
      .string()
      .trim()
      .max(2000, 'En fazla 2000 karakter olabilir')
      .nullable()
      .default(null),
    photoUrls: z.array(z.string()).max(3, 'En fazla 3 fotoğraf').default([]),
    publish: z.boolean().default(false),
  })
  .superRefine((values, ctx) => {
    if (
      values.napStart !== null &&
      values.napEnd !== null &&
      values.napEnd < values.napStart
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['napEnd'],
        message: 'Uyku bitişi başlangıçtan önce olamaz',
      });
    }
  });

// save_daily_reports SQL'iyle aynı sınır: `v_date > current_date + 1` — yarın (+1)
// kabul, +2 gün ve sonrası red (İstanbul UTC+3 gece 00-03 arası current_date(UTC)
// geride kalır).
function isBeyondTomorrow(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number);
  const inputDate = new Date(year, month - 1, day);
  const tomorrow = new Date();
  tomorrow.setHours(0, 0, 0, 0);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return inputDate.getTime() > tomorrow.getTime();
}

const dateSchema = z
  .string()
  .refine(isValidCalendarDate, 'Geçerli bir tarih girin')
  // Biçim zaten geçersizse ikinci kez hata eklememek için o durumda true (geç) döner —
  // asıl hata yukarıdaki refine'dan gelir.
  .refine(
    (value) => !isValidCalendarDate(value) || !isBeyondTomorrow(value),
    'Rapor tarihi yarından ileri olamaz',
  );

export const saveDailyReportsSchema = z
  .object({
    // BULGU (Dalga 4 Görev 15 E2E, Fix Turu 1 — HER ZAMAN KIRIKTI):
    // `@shared/attendance:saveAttendanceSchema` İLE AYNI bulgu/gerekçe —
    // zod `.uuid()` RFC4122-katı, seed.sql'in elle kurulmuş organizations/
    // classes id'leri bu kalıba uymadığından demo-seed org'da günlük rapor
    // kaydı HER ZAMAN reddedilirdi. Gerekçe: `@shared/uuid:UUID_BICIM_REGEX`
    // başlık yorumu; davranış değişikliği yalnız doğrulama-gevşetme.
    organizationId: z.string().regex(UUID_BICIM_REGEX),
    classId: z.string().regex(UUID_BICIM_REGEX),
    date: dateSchema,
    entries: z.array(reportEntrySchema).min(1, 'En az bir rapor kaydı gerekli'),
  })
  .superRefine((values, ctx) => {
    const seenChildIds = new Set<string>();
    for (const entry of values.entries) {
      if (seenChildIds.has(entry.childId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['entries'],
          message: 'Aynı öğrenci için birden fazla rapor olamaz',
        });
        break;
      }
      seenChildIds.add(entry.childId);
    }
  });

export type SaveDailyReportsInput = z.infer<typeof saveDailyReportsSchema>;
