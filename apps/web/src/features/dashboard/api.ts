import { supabase } from '../../lib/supabase';

// features/dashboard/api.ts — /dashboard ekranının (Görev 7+) supabase
// katmanı. v_dashboard_stats view'inden (supabase/migrations/
// 20260731110000_dashboard_view.sql, Aşama 10 Görev 3 + 20260801120000_
// dashboard_view_v2.sql, Aşama 11 Görev 5) organization_id eşleşen TEK satırı
// okur — view SECURITY INVOKER (RLS erişim kontrolü olarak devrede, Görev 3
// SQL yorumu AYNEN): teacher JWT'siyle sorgulandığında alt sorgular kendi RLS
// politikalarından geçer, sayılar teacher'ın görebildiği sınıf(lar)a otomatik
// daralır — burada yalnız snake_case→camelCase gövde eşlemesi var, iş kuralı
// YOK. overdueInvoices/monthCollected (v2): fee tabloları SELECT-RLS'i
// owner/admin-only (20260727224120_fees.sql §3) — teacher/parent bu iki alanı
// AYNI RLS daralmasıyla 0 görür (view yorumu AYNEN).

// G20 Faz 5B — statsByLocation: v_dashboard_stats (manşet) HİÇ DEĞİŞMEDİ (K1
// kararı); bu YENİ, AYRI anahtar yalnız çok kampüslü org'larda (locations.
// length>1) ateşlenir — tek kampüslü okulda mevcut yol AYNEN kalır, EK sorgu
// hiç atılmaz.
export const dashboardKeys = {
  stats: (orgId: string) => ['org', orgId, 'dashboard', 'stats'] as const,
  statsByLocation: (orgId: string) => ['org', orgId, 'dashboard', 'stats-by-location'] as const,
};

export interface DashboardStats {
  activeChildren: number;
  classCount: number;
  staffCount: number;
  todayPresent: number;
  todayAbsent: number;
  todayLate: number;
  todayExcused: number;
  todayReports: number;
  classesWithoutReportToday: number;
  overdueInvoices: number;
  monthCollected: number;
}

interface DashboardStatsQueryRow {
  active_children: number;
  class_count: number;
  staff_count: number;
  today_present: number;
  today_absent: number;
  today_late: number;
  today_excused: number;
  today_reports: number;
  classes_without_report_today: number;
  overdue_invoices: number;
  month_collected: number;
}

const DASHBOARD_STATS_SELECT =
  'active_children,class_count,staff_count,today_present,today_absent,today_late,today_excused,today_reports,classes_without_report_today,overdue_invoices,month_collected';

export async function fetchDashboardStats(orgId: string): Promise<DashboardStats> {
  const { data, error } = await supabase
    .from('v_dashboard_stats')
    .select(DASHBOARD_STATS_SELECT)
    .eq('organization_id', orgId)
    .single();
  if (error) throw new Error(error.message);

  const row = data as DashboardStatsQueryRow;
  return {
    activeChildren: row.active_children,
    classCount: row.class_count,
    staffCount: row.staff_count,
    todayPresent: row.today_present,
    todayAbsent: row.today_absent,
    todayLate: row.today_late,
    todayExcused: row.today_excused,
    todayReports: row.today_reports,
    classesWithoutReportToday: row.classes_without_report_today,
    overdueInvoices: row.overdue_invoices,
    monthCollected: row.month_collected,
  };
}

// G20 Faz 5B (B3) — v_dashboard_stats_by_location'dan ORG'un TÜM
// kampüslerinin satırları (katmalı, YENİ view — v_dashboard_stats'a hiç
// dokunulmadı). YALNIZ çok kampüslü org'larda (routes/dashboard.tsx'in
// `enabled` koşulu) çağrılır: belirli bir kampüs seçiliyken bu dizideki
// eşleşen satır manşeti besler, "Tüm kampüsler"de aynı dizi kırılım
// tablosunu besler.
export interface DashboardStatsByLocationRow extends DashboardStats {
  locationId: string;
}

interface DashboardStatsByLocationQueryRow extends DashboardStatsQueryRow {
  location_id: string;
}

const DASHBOARD_STATS_BY_LOCATION_SELECT = `location_id,${DASHBOARD_STATS_SELECT}`;

export async function fetchDashboardStatsByLocation(orgId: string): Promise<DashboardStatsByLocationRow[]> {
  const { data, error } = await supabase
    .from('v_dashboard_stats_by_location')
    .select(DASHBOARD_STATS_BY_LOCATION_SELECT)
    .eq('organization_id', orgId);
  if (error) throw new Error(error.message);

  return (data as DashboardStatsByLocationQueryRow[]).map((row) => ({
    locationId: row.location_id,
    activeChildren: row.active_children,
    classCount: row.class_count,
    staffCount: row.staff_count,
    todayPresent: row.today_present,
    todayAbsent: row.today_absent,
    todayLate: row.today_late,
    todayExcused: row.today_excused,
    todayReports: row.today_reports,
    classesWithoutReportToday: row.classes_without_report_today,
    overdueInvoices: row.overdue_invoices,
    monthCollected: row.month_collected,
  }));
}
