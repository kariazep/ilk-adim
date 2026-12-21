// apps/web/tests/features/dashboard-api.test.ts
// features/dashboard/api.ts birim testi (Aşama 10 Görev 6, v2: Aşama 11 Görev
// 5). v_dashboard_stats view'inden (supabase/migrations/
// 20260731110000_dashboard_view.sql + 20260801120000_dashboard_view_v2.sql)
// organization_id eşleşen TEK satırı okur (`.eq().single()` — classes-api.
// test.ts'teki fetchClassDetail kalıbının AYNISI); snake_case→camelCase
// dönüşümü DashboardStats'ın tüm 11 alanını kapsar (9 eski + overdueInvoices +
// monthCollected).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import { dashboardKeys, fetchDashboardStats, fetchDashboardStatsByLocation } from '../../src/features/dashboard/api';

const mockedFrom = vi.mocked(supabase.from);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('dashboardKeys', () => {
  it('stats query key şekli', () => {
    expect(dashboardKeys.stats('org-1')).toEqual(['org', 'org-1', 'dashboard', 'stats']);
  });

  it('G20 Faz 5B — statsByLocation query key şekli', () => {
    expect(dashboardKeys.statsByLocation('org-1')).toEqual(['org', 'org-1', 'dashboard', 'stats-by-location']);
  });
});

describe('fetchDashboardStats', () => {
  it('v_dashboard_stats\'tan organization_id eşleşen tek satırı okur, snake_case→camelCase eşler (11 alan)', async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        active_children: 42,
        class_count: 5,
        staff_count: 8,
        today_present: 30,
        today_absent: 4,
        today_late: 2,
        today_excused: 1,
        today_reports: 20,
        classes_without_report_today: 3,
        overdue_invoices: 6,
        month_collected: 12345.67,
      },
      error: null,
    });
    const eq = vi.fn(() => ({ single }));
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDashboardStats('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('v_dashboard_stats');
    expect(select).toHaveBeenCalledWith(
      'active_children,class_count,staff_count,today_present,today_absent,today_late,today_excused,today_reports,classes_without_report_today,overdue_invoices,month_collected',
    );
    expect(eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(result).toEqual({
      activeChildren: 42,
      classCount: 5,
      staffCount: 8,
      todayPresent: 30,
      todayAbsent: 4,
      todayLate: 2,
      todayExcused: 1,
      todayReports: 20,
      classesWithoutReportToday: 3,
      overdueInvoices: 6,
      monthCollected: 12345.67,
    });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const single = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const eq = vi.fn(() => ({ single }));
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchDashboardStats('org-1')).rejects.toThrow('boom');
  });
});

// G20 Faz 5B (Blok B, B3) — v_dashboard_stats_by_location'dan ORG'un TÜM
// kampüs satırları (katmalı, YENİ view). fetchDashboardStats İLE AYNI
// snake_case→camelCase eşleme kalıbı + `location_id`→`locationId`.
describe('fetchDashboardStatsByLocation', () => {
  it('v_dashboard_stats_by_location\'dan organization_id eşleşen TÜM satırları okur, snake_case→camelCase eşler (locationId dahil)', async () => {
    const rows = [
      {
        location_id: 'loc-1',
        active_children: 10,
        class_count: 2,
        staff_count: 3,
        today_present: 8,
        today_absent: 1,
        today_late: 0,
        today_excused: 1,
        today_reports: 5,
        classes_without_report_today: 0,
        overdue_invoices: 1,
        month_collected: 1000.5,
      },
      {
        location_id: 'loc-2',
        active_children: 6,
        class_count: 1,
        staff_count: 2,
        today_present: 4,
        today_absent: 2,
        today_late: 0,
        today_excused: 0,
        today_reports: 3,
        classes_without_report_today: 1,
        overdue_invoices: 0,
        month_collected: 500,
      },
    ];
    const eq = vi.fn().mockResolvedValue({ data: rows, error: null });
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDashboardStatsByLocation('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('v_dashboard_stats_by_location');
    expect(select).toHaveBeenCalledWith(
      'location_id,active_children,class_count,staff_count,today_present,today_absent,today_late,today_excused,today_reports,classes_without_report_today,overdue_invoices,month_collected',
    );
    expect(eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(result).toEqual([
      {
        locationId: 'loc-1',
        activeChildren: 10,
        classCount: 2,
        staffCount: 3,
        todayPresent: 8,
        todayAbsent: 1,
        todayLate: 0,
        todayExcused: 1,
        todayReports: 5,
        classesWithoutReportToday: 0,
        overdueInvoices: 1,
        monthCollected: 1000.5,
      },
      {
        locationId: 'loc-2',
        activeChildren: 6,
        classCount: 1,
        staffCount: 2,
        todayPresent: 4,
        todayAbsent: 2,
        todayLate: 0,
        todayExcused: 0,
        todayReports: 3,
        classesWithoutReportToday: 1,
        overdueInvoices: 0,
        monthCollected: 500,
      },
    ]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const eq = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchDashboardStatsByLocation('org-1')).rejects.toThrow('boom');
  });
});
