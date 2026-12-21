import { z } from 'zod';
import { isValidCalendarDate } from './date-utils';
import { UUID_BICIM_REGEX } from './uuid';

// Dalga 4 (operasyon) Görev 4 — staff_leaves (izin durum-makinesi) tablosunun
// (supabase/migrations/<ts>_izin_sema.sql) girdi sözleşmesi. Kaynak: git show
// 4ff0a4c:src/types.ts:466-489 (eski uygulama, silindi — LeaveType/LeaveStatus/StaffLeave, İlkadım
// klonu). LeaveType 4 Türkçe değer ('Yıllık İzin'/'Hastalık'/'Mazeret'/
// 'Ücretsiz') — burada @shared/absence (ABSENCE_REASON_TYPE_SLUGS) İLE AYNI
// ilkeyle ASCII slug'lara çevrildi: yillik/hastalik/mazeret/ucretsiz. Sayım
// DOĞRULANDI: 4 tür, kaynakla UYUMLU — fark YOK.
export const LEAVE_TYPE_SLUGS = ['yillik', 'hastalik', 'mazeret', 'ucretsiz'] as const;

export type LeaveTypeSlug = (typeof LEAVE_TYPE_SLUGS)[number];

const LEAVE_TYPE_ETIKETLERI: Record<LeaveTypeSlug, string> = {
  yillik: 'Yıllık İzin',
  hastalik: 'Hastalık',
  mazeret: 'Mazeret',
  ucretsiz: 'Ücretsiz',
};

export const LEAVE_TYPES: { slug: LeaveTypeSlug; etiket: string }[] = LEAVE_TYPE_SLUGS.map((slug) => ({
  slug,
  etiket: LEAVE_TYPE_ETIKETLERI[slug],
}));

// resolve_staff_leave RPC'sinin status sütunuyla BİREBİR (G5 ekranının
// durum rozeti/filtre listesi için) — resolve_child_contact/resolve_absence_
// notice'ın 3-değerli status'üyle AYNI ilke.
export const STAFF_LEAVE_STATUSES = ['pending', 'approved', 'rejected'] as const;

export type StaffLeaveStatus = (typeof STAFF_LEAVE_STATUSES)[number];

export const STAFF_LEAVE_NOTE_MAX = 500;

const izinTarihSchema = z.string().refine(isValidCalendarDate, 'Geçerli bir tarih girin');

// create_staff_leave RPC'sinin girdi sözleşmesiyle BİREBİR: tür 4-slug'dan
// biri, tarih sırası (dateTo >= dateFrom — RPC'nin `end_date >= start_date`
// tablo CHECK'iyle aynı kural, İlkadım kaynağının isValidLeaveRange'i AYNEN),
// note ≤500. staffId BİLEREK opsiyonel — kisiOnerSchema/mazeretBildirSchema'da
// 'hangi kişi' alanı ŞEMADA HİÇ YOKTUR (form-context'i taşır); buradaki fark:
// /leave'de admin BAŞKASI ADINA seçim yapabildiğinden alan şemada
// `.optional()` olarak DURUR — o iki şemanın kalıbı değil, bilinçli bir
// genişletmedir. G5 ekranı yöneticiye bir personel seçici sunar; RPC
// çağrısına p_staff açıkça geçirilir (öğretmenin kendi köprülü kaydını
// örtük çözen dal ve staff_members.user_id Y5-3 / Y5-3b'de kalktı).
//
// Çakışma ENGELLENMEZ (İlkadım bilinçli kararı — LeaveSection.tsx:17-19,262-270, eski uygulama, silindi —
// "hasOverlappingLeave true olsa da talep ENGELLENMEZ, yalnızca uyarı
// gösterilir"; SQL kapısı da bu kararı miras alır, burada bir çakışma
// kontrolü YOK — G5 UI kendi tarafında sarı bir uyarı gösterebilir).
//
// BULGU (Dalga 4 Görev 15 E2E) — Fix Turu 1 (incelemeci bulgusu): regex artık
// `@shared/uuid:UUID_BICIM_REGEX`den TEK KAYNAKTAN alınır (bu dosyada kopya
// TUTULMAZ) — o dosyanın başlık yorumuna bkz. tam gerekçe için (zod
// `.uuid()` RFC4122-katılığı × seed.sql'in elle kurulmuş staff_members.id'leri,
// ör. e01/e02/e03). create_staff_leave RPC'si p_staff'ı düz bir Postgres
// `uuid` sütununa cast eder (Postgres versiyon/varyant DENETLEMEZ, yalnız
// 8-4-4-4-12 hex biçimini) — istemci doğrulaması SQL kapısıyla BİREBİR hizalı,
// güvenlik sınırı DEĞİŞMEZ (gerçek kapı hep RPC'de).

export const izinTalepSchema = z
  .object({
    staffId: z.string().regex(UUID_BICIM_REGEX, 'Geçerli bir personel seçin').optional(),
    type: z.enum(LEAVE_TYPE_SLUGS, 'Geçerli bir izin türü seçin'),
    dateFrom: izinTarihSchema,
    dateTo: izinTarihSchema,
    note: z
      .string()
      .trim()
      .max(STAFF_LEAVE_NOTE_MAX, `Not en fazla ${STAFF_LEAVE_NOTE_MAX} karakter olabilir`)
      .optional()
      .or(z.literal('')),
  })
  .superRefine((values, ctx) => {
    // Biçim zaten geçersizse ikinci kez hata eklenmez (mazeretBildirSchema/
    // gelisim şemalarındaki AYNI kalıp — asıl hata alan bazlı refine'dan gelir).
    if (!isValidCalendarDate(values.dateFrom) || !isValidCalendarDate(values.dateTo)) {
      return;
    }

    if (values.dateTo < values.dateFrom) {
      ctx.addIssue({
        code: 'custom',
        path: ['dateTo'],
        message: 'Bitiş tarihi başlangıçtan önce olamaz',
      });
    }
  });

export type IzinTalepInput = z.infer<typeof izinTalepSchema>;
