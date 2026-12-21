import { z } from 'zod';
import { isValidCalendarDate } from './date-utils';

// Dalga 3 (sağlık & kayıt) Görev 15 — create_absence_notice RPC'sinin
// (supabase/migrations/<ts>_mazeret_sema.sql) girdi sözleşmesiyle BİREBİR:
// reason_type CHECK'i (tasarım spec'i §4, docs/superpowers/specs/2026-08-05-
// dalga-3-saglik-kayit-design.md — "Mazeret bildirimleri (YENİ — İlkadım'da
// yok)") BURADAKİ 4-slug listesiyle AYNI kalmalı. Mazeret bildirimi İlkadım
// kaynağında (4ff0a4c) HİÇ YOKTU — bu yüzden (D2 MEB "kaynak sayımı spec'i
// yener" dersinin tersi durumu) burada çevrilecek bir kaynak sabiti YOK,
// slug+etiket çifti bu görevde YENİ tanımlanır.

export const ABSENCE_REASON_TYPE_SLUGS = ['hastalik', 'aile', 'seyahat', 'diger'] as const;

export type AbsenceReasonType = (typeof ABSENCE_REASON_TYPE_SLUGS)[number];

const ABSENCE_REASON_TYPE_ETIKETLERI: Record<AbsenceReasonType, string> = {
  hastalik: 'Hastalık',
  aile: 'Aile Nedeni',
  seyahat: 'Seyahat',
  diger: 'Diğer',
};

export const ABSENCE_REASON_TYPES: { slug: AbsenceReasonType; etiket: string }[] = ABSENCE_REASON_TYPE_SLUGS.map(
  (slug) => ({ slug, etiket: ABSENCE_REASON_TYPE_ETIKETLERI[slug] }),
);

// RPC'deki `(p_to - p_from) > 29` / `p_from < current_date - 30` kapılarının
// istemci aynası (gerçek kapı SQL'dedir — Global Kısıtlar: ÜÇ KAPI).
export const ABSENCE_DESCRIPTION_MAX = 1000;
export const ABSENCE_MAX_RANGE_DAYS = 30;
export const ABSENCE_MAX_PAST_DAYS = 30;

const mazeretTarihSchema = z.string().refine(isValidCalendarDate, 'Geçerli bir tarih girin');

function toLocalDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function todayLocalDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffDays(from: string, to: string): number {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  return Math.round((toLocalDate(to).getTime() - toLocalDate(from).getTime()) / MS_PER_DAY);
}

export const mazeretBildirSchema = z
  .object({
    dateFrom: mazeretTarihSchema,
    dateTo: mazeretTarihSchema,
    reasonType: z.enum(ABSENCE_REASON_TYPE_SLUGS, 'Geçerli bir mazeret türü seçin'),
    description: z
      .string()
      .trim()
      .max(ABSENCE_DESCRIPTION_MAX, `Açıklama en fazla ${ABSENCE_DESCRIPTION_MAX} karakter olabilir`),
  })
  .superRefine((values, ctx) => {
    // Biçim zaten geçersizse ikinci kez hata eklenmez (attendance/reports/
    // fees/gelisim şemalarındaki AYNI kalıp — asıl hata alan bazlı refine'dan
    // gelir).
    if (!isValidCalendarDate(values.dateFrom) || !isValidCalendarDate(values.dateTo)) {
      return;
    }

    if (values.dateTo < values.dateFrom) {
      ctx.addIssue({
        code: 'custom',
        path: ['dateTo'],
        message: 'Bitiş tarihi başlangıçtan önce olamaz',
      });
      return;
    }

    // Aralık ≤30 gün (RPC'nin `(p_to - p_from) > 29` kapısıyla BİREBİR — 30
    // günlük aralık dahil (diff=29), 31. gün reddedilir (diff=30)).
    if (diffDays(values.dateFrom, values.dateTo) > ABSENCE_MAX_RANGE_DAYS - 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['dateTo'],
        message: `Tarih aralığı en fazla ${ABSENCE_MAX_RANGE_DAYS} gün olabilir`,
      });
    }

    // Geçmişe ≤30 gün (RPC'nin `p_from < current_date - 30` kapısıyla
    // BİREBİR) — gelecek tarihli dateFrom bu kontrolden HİÇ etkilenmez
    // (diffDays negatif çıkar).
    if (diffDays(values.dateFrom, todayLocalDateString()) > ABSENCE_MAX_PAST_DAYS) {
      ctx.addIssue({
        code: 'custom',
        path: ['dateFrom'],
        message: `Başlangıç tarihi en fazla ${ABSENCE_MAX_PAST_DAYS} gün geçmişte olabilir`,
      });
    }
  });

export type MazeretBildirInput = z.infer<typeof mazeretBildirSchema>;
