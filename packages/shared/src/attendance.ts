import { z } from 'zod';
import { isValidCalendarDate } from './date-utils';
import { UUID_BICIM_REGEX } from './uuid';

// save_attendance SQL sözleşmesi (supabase/migrations/20260730200000_attendance.sql) —
// attendance.status CHECK kısıtıyla bire bir aynı tutulmalı.
export const ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'excused'] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const attendanceEntrySchema = z.object({
  childId: z.string().uuid(),
  status: z.enum(ATTENDANCE_STATUSES, 'Geçerli bir durum seçin'),
  checkInAt: z.iso.datetime('Geçerli bir tarih-saat girin').nullable().default(null),
  checkOutAt: z.iso.datetime('Geçerli bir tarih-saat girin').nullable().default(null),
  pickedUpBy: z.string().uuid().nullable().default(null),
  note: z.string().trim().max(500, 'Not en fazla 500 karakter olabilir').nullable().default(null),
});

// save_attendance SQL'iyle aynı sınır: `v_date > current_date + 1` — yarın (+1) kabul,
// +2 gün ve sonrası red (İstanbul UTC+3 gece 00-03 arası current_date(UTC) geride kalır).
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
    'Yoklama tarihi yarından ileri olamaz',
  );

export const saveAttendanceSchema = z
  .object({
    // BULGU (Dalga 4 Görev 15 E2E, Fix Turu 1 — HER ZAMAN KIRIKTI): zod
    // `.uuid()` RFC4122-katı, seed.sql'in elle kurulmuş organizations/
    // classes id'leri (ör. Demo Anaokulu, Papatya) bu kalıba UYMAZ — demo-seed
    // org'da yoklama kaydı HER ZAMAN reddedilirdi. Gerekçe: `@shared/uuid:
    // UUID_BICIM_REGEX` başlık yorumu; save_attendance RPC'nin kendi kapısı
    // zaten aynı gevşek biçimi kullanıyor, davranış değişikliği yalnız
    // doğrulama-gevşetme (RPC/EF kapıları AYNI kaldı).
    organizationId: z.string().regex(UUID_BICIM_REGEX),
    classId: z.string().regex(UUID_BICIM_REGEX),
    date: dateSchema,
    entries: z.array(attendanceEntrySchema).min(1, 'En az bir yoklama kaydı gerekli'),
  })
  .superRefine((values, ctx) => {
    const seenChildIds = new Set<string>();
    for (const entry of values.entries) {
      if (seenChildIds.has(entry.childId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['entries'],
          message: 'Aynı öğrenci için birden fazla kayıt olamaz',
        });
        break;
      }
      seenChildIds.add(entry.childId);
    }
  });

export type SaveAttendanceInput = z.infer<typeof saveAttendanceSchema>;

export interface AttendanceSummary {
  present: number;
  absent: number;
  late: number;
  excused: number;
  unmarked: number;
}

export function summarizeAttendance(statuses: (AttendanceStatus | null)[]): AttendanceSummary {
  const summary: AttendanceSummary = { present: 0, absent: 0, late: 0, excused: 0, unmarked: 0 };
  for (const status of statuses) {
    if (status === null) {
      summary.unmarked += 1;
    } else {
      summary[status] += 1;
    }
  }
  return summary;
}
