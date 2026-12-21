import { supabase } from '../../lib/supabase';
import { REMINDERS_METIN } from './messages';

// features/reminders/api.ts — Dalga 4 (operasyon) Görev 13: /reminders/manual
// (Manuel Hatırlatma, AidatReminderAssistant klonu 4ff0a4c). NÖTR modül
// (fees/api.ts'e bağımlılık YOK — INVOICE_LIST_SELECT'i İTHAL ETMEZ, features
// NÖTR ilkesi: bu ekran kaynağın "gecikmiş öğrenci listesi"ni fees'in sayfalı
// fatura listesinden BAĞIMSIZ, KENDİ toplu/gruplu sorgusuyla kurar). Tek
// görevi gecikmiş-öğrenci listesini çekmektir; hatırlatma metni ekranda elle
// yazılır.
//
// Gecikmiş-öğrenci listesi (G13 brief Adım 1 devri): invoices'ta status=
// 'overdue' OLAN + status='partial' olup due_date'i geçmiş (mark_overdue_
// invoices cron'unun [20260801110000_payments_overdue.sql, günlük İstanbul
// 03:30] henüz İŞARETLEMEDİĞİ dar pencere — invoice_status_recompute zaten
// 'overdue' kontrolünü 'partial'dan ÖNCE yaptığından bu satırlar normalde
// hızla 'overdue'ya döner, ama cron'un çalışmadığı ~24 saatlik pencerede
// due_date geçmiş bir 'partial' satırı GEÇİCİ olarak bu durumda kalabilir —
// brief AYNEN "overdue + partial-gecikmiş dahil et") satırlar TEK bir sorguda
// çekilip child_id'ye göre İSTEMCİDE gruplanır (kalan tutar ve gecikme günü
// faturalardan türetilir — LİSTE, tek çocuk değil).
export const reminderKeys = {
  overdue: (orgId: string) => ['org', orgId, 'reminders', 'overdue'] as const,
};

export interface OverdueReminderRow {
  childId: string;
  childFirstName: string;
  childLastName: string;
  guardianName: string | null;
  totalOverdue: number;
  oldestDueDate: string;
  daysOverdue: number;
  invoiceCount: number;
}

interface OverdueInvoiceQueryRow {
  child_id: string;
  due_date: string;
  amount: string;
  payments: { amount: string }[];
  children: {
    first_name: string;
    last_name: string;
    child_guardians: { is_primary: boolean; guardians: { full_name: string } | null }[];
  } | null;
}

// Görev 13 (G03 muhasebe rolü, E2E duman bulgusu; tarihçe — muhasebe rolü
// Y5-3'te kalktı, embed bugün de plain kalır) — embed ARTIK `children!inner`
// DEĞİL: o tarihte children_select RLS'i
// (20260808110000_merkez_policyler_a.sql:62-69) accounting'i kapsamıyor — reminders.use'a
// SAHİP olmasına RAĞMEN `!inner` İÇ JOIN'i accounting için TÜM gecikmiş-
// fatura satırlarını SESSİZCE düşürüyordu (curl ile doğrulandı: embed'siz
// sorgu 1 satır dönerken embed'li sorgu 0 dönüyordu). owner/admin ETKİLENMEZ
// (embed'leri her zaman çözülür) — fees/api.ts'in AKSİNE bu ekranda sınıf
// filtresi YOK, bu yüzden Görev 13 düzeltme turu 1'in "classId varsa embed
// !inner'a döner" koşullu mantığı BURADA GEREKMEZ (embed HER ZAMAN plain).
const OVERDUE_INVOICE_SELECT =
  'child_id,due_date,amount,payments(amount),children(first_name,last_name,child_guardians(is_primary,guardians(full_name)))';

// İstanbul-bugün (YYYY-AA-GG) — Europe/Istanbul takvim günü, TR DST
// uygulamadığından sabit UTC+3. development/messages.ts:bugunTarihIstanbul
// İLE AYNI yöntem — features NÖTR ilkesi gereği (cross-feature import YOK)
// burada TEKRAR tanımlanır.
function bugunTarihIstanbul(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

// İki takvim-günü (YYYY-AA-GG) arasındaki tam gün farkı — negatif olamaz
// (Math.max 0'a kelepçeler).
function daysBetween(fromDate: string, toDate: string): number {
  const ms = Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`);
  return Math.max(0, Math.round(ms / 86_400_000));
}

// En eski vade önce (en uzun gecikmiş üstte) — kaynağın örtük "en acil
// üstte" sıralamasının BURADAKİ açık karşılığı. Y5-3 (2026-12-07): muhasebe
// çocuk listesi yedeği kalktı — `children` gömmesi boş gelen satır (ör.
// arşivlenmiş öğrencinin gecikmiş faturası) doğrudan i18n yer tutucusuna düşer.
export async function fetchOverdueReminders(orgId: string): Promise<OverdueReminderRow[]> {
  const today = bugunTarihIstanbul();
  const { data, error } = await supabase
    .from('invoices')
    .select(OVERDUE_INVOICE_SELECT)
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .or(`status.eq.overdue,and(status.eq.partial,due_date.lt.${today})`);
  if (error) throw new Error(error.message);

  const rows = data as unknown as OverdueInvoiceQueryRow[];
  const byChild = new Map<string, OverdueReminderRow>();

  for (const row of rows) {
    const paid = row.payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const kalan = Math.round((Number(row.amount) - paid) * 100) / 100;
    const primary = row.children?.child_guardians.find((g) => g.is_primary && g.guardians !== null);
    const existing = byChild.get(row.child_id);

    if (existing) {
      existing.totalOverdue = Math.round((existing.totalOverdue + kalan) * 100) / 100;
      existing.invoiceCount += 1;
      if (row.due_date < existing.oldestDueDate) existing.oldestDueDate = row.due_date;
    } else {
      byChild.set(row.child_id, {
        childId: row.child_id,
        childFirstName: row.children?.first_name ?? REMINDERS_METIN.liste.cocukArsivli,
        childLastName: row.children?.last_name ?? '',
        guardianName: primary?.guardians?.full_name ?? null,
        totalOverdue: kalan,
        oldestDueDate: row.due_date,
        daysOverdue: 0,
        invoiceCount: 1,
      });
    }
  }

  return Array.from(byChild.values())
    .map((row) => ({ ...row, daysOverdue: daysBetween(row.oldestDueDate, today) }))
    .sort((a, b) => (a.oldestDueDate < b.oldestDueDate ? -1 : a.oldestDueDate > b.oldestDueDate ? 1 : 0));
}
