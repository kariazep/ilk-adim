import {
  analyticsAttendanceSchema,
  analyticsChildrenSchema,
  analyticsCardsSchema,
  type AnalyticsAttendance,
  type AnalyticsChildren,
  type AnalyticsCards,
  type TarihAraligi,
} from '@shared/analytics';
import { supabase } from '../../lib/supabase';

// features/analytics/api.ts — G87 Dalga B Sonnet-A (plan "Arayüzler" +
// "Dalga B — Sonnet-A"). `/reports/analytics`in üç veri fonksiyonu — üç
// `analytics_*` DEFINER RPC'sini (Dalga A, `20260924110000`/`20260924120000`
// migration'ları) çağırır, dönüşü `@shared/analytics` şemasıyla `.parse()`
// eder (RPC şekli ile istemci tipi arasındaki TEK doğrulama noktası).
// Y4-5a — İletişim bloğu ve sorgusu kalktı.
export type AnalitikBlok = 'attendance' | 'children' | 'cards';

export const analyticsKeys = {
  blok: (orgId: string, blok: AnalitikBlok, from: string, to: string, kampus: string) =>
    ['org', orgId, 'analytics', blok, from, to, kampus] as const,
};

function rpcParams(orgId: string, aralik: TarihAraligi, locationId?: string) {
  return { p_org: orgId, p_from: aralik.from, p_to: aralik.to, p_location_id: locationId ?? null };
}

export async function fetchAnalyticsAttendance(
  orgId: string,
  aralik: TarihAraligi,
  locationId?: string,
): Promise<AnalyticsAttendance> {
  const { data, error } = await supabase.rpc('analytics_attendance', rpcParams(orgId, aralik, locationId));
  if (error) throw new Error(error.message);
  return analyticsAttendanceSchema.parse(data);
}

export async function fetchAnalyticsChildren(
  orgId: string,
  aralik: TarihAraligi,
  locationId?: string,
): Promise<AnalyticsChildren> {
  const { data, error } = await supabase.rpc('analytics_children', rpcParams(orgId, aralik, locationId));
  if (error) throw new Error(error.message);
  return analyticsChildrenSchema.parse(data);
}

export async function fetchAnalyticsCards(
  orgId: string,
  aralik: TarihAraligi,
  locationId?: string,
): Promise<AnalyticsCards> {
  const { data, error } = await supabase.rpc('analytics_cards', rpcParams(orgId, aralik, locationId));
  if (error) throw new Error(error.message);
  return analyticsCardsSchema.parse(data);
}
