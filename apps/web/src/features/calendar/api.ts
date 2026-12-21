import { useQuery } from '@tanstack/react-query';
import type { EventType, MebCalendarEntry, EventFormInput } from '@shared/meb-calendar';
import { supabase } from '../../lib/supabase';

// features/calendar/api.ts — Dalga 2 (iletişim) Görev 11: /calendar (Eğitim
// Takvimi) ekranının supabase katmanı.
//
// events tablosu (20260805130000_takvim_sema.sql): SELECT tüm org üyeleri
// (veli dahil — okul-geneli, announcements'ın taslak/yayın ayrımı YOK),
// INSERT/UPDATE/DELETE yalnız owner/admin DOĞRUDAN RLS (announcements/api.ts
// createAnnouncement/deleteAnnouncement İLE AYNI "RPC'siz doğrudan yazma"
// kalıbı — Edge Function/RPC YOK, iş kuralı tamamen RLS'te). Tek istisna:
// MEB aktarımı `import_meb_event` DEFINER RPC'si (Görev 10) — ÜÇ KAPI +
// audit + idempotency orada.

// kampus — G20 Faz 5A S6: opsiyonel SON parça (koşullu atlama), `/calendar`
// rotasından geçirilir.
export const eventKeys = {
  list: (orgId: string, kampus?: string) =>
    kampus === undefined ? (['org', orgId, 'events'] as const) : (['org', orgId, 'events', kampus] as const),
};

export interface EventRow {
  id: string;
  title: string;
  eventDate: string; // 'YYYY-AA-GG' (date kolonu, PostgREST metin döner)
  type: EventType;
  description: string | null;
  location: string | null;
  source: 'school' | 'meb';
  mebKey: string | null;
  createdAt: string;
}

interface EventQueryRow {
  id: string;
  title: string;
  event_date: string;
  type: EventType;
  description: string | null;
  location: string | null;
  source: 'school' | 'meb';
  meb_key: string | null;
  created_at: string;
}

const EVENT_SELECT = 'id,title,event_date,type,description,location,source,meb_key,created_at';

function toEventRow(row: EventQueryRow): EventRow {
  return {
    id: row.id,
    title: row.title,
    eventDate: row.event_date,
    type: row.type,
    description: row.description,
    location: row.location,
    source: row.source,
    mebKey: row.meb_key,
    createdAt: row.created_at,
  };
}

// event_date artan sıra — CalendarPanel klonunun (4ff0a4c) filteredEvents
// sıralamasıyla AYNI ("en yakın etkinlik önce").
export async function fetchEvents(orgId: string, locationId?: string): Promise<EventRow[]> {
  let query = supabase.from('events').select(EVENT_SELECT).eq('organization_id', orgId);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { data, error } = await query.order('event_date', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as EventQueryRow[]).map(toEventRow);
}

export interface EtkinliklerResult {
  events: EventRow[];
  status: 'loading' | 'ready' | 'error';
  refetch: () => void;
}

// useMedyaListesi(orgId, classId) İLE AYNI imza kalıbı (düz string, boş
// string ÇAĞIRANIN `orgId ?? ''` yedeğiyle gelir); çağıranı /calendar'dır.
// locationId — G20 Faz 5A S6: OPSİYONEL.
export function useEtkinlikler(orgId: string, locationId?: string): EtkinliklerResult {
  const query = useQuery({
    queryKey: eventKeys.list(orgId || 'yok', locationId),
    queryFn: () => fetchEvents(orgId, locationId),
    enabled: Boolean(orgId),
  });

  const status: EtkinliklerResult['status'] = query.isPending ? 'loading' : query.isError ? 'error' : 'ready';
  return { events: query.data ?? [], status, refetch: () => void query.refetch() };
}

// ── Okul-kaynaklı CRUD (owner/admin, doğrudan RLS) ─────────────────────────

// announcements/api.ts:createAnnouncement İLE AYNI "auth.getUser() önce,
// RLS'e güvenme" kalıbı (o dosyanın başlık yorumu AYNEN geçerli burada da).
export async function olustur(orgId: string, input: EventFormInput): Promise<string> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw new Error(userError.message);
  const userId = userData.user?.id;
  if (!userId) throw new Error('yetkisiz');

  const { data, error } = await supabase
    .from('events')
    .insert({
      organization_id: orgId,
      title: input.title,
      event_date: input.eventDate,
      type: input.type,
      description: input.description?.trim() || null,
      location: input.location?.trim() || null,
      created_by: userId,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function guncelle(orgId: string, id: string, input: EventFormInput): Promise<void> {
  const { error } = await supabase
    .from('events')
    .update({
      title: input.title,
      event_date: input.eventDate,
      type: input.type,
      description: input.description?.trim() || null,
      location: input.location?.trim() || null,
    })
    .eq('id', id)
    .eq('organization_id', orgId);
  if (error) throw new Error(error.message);
}

// events tablosunda deleted_at YOK (migration şeması) — announcements/classes'ın
// AKSİNE bu GERÇEK bir DELETE (RLS events_delete politikası zaten var).
export async function sil(orgId: string, id: string): Promise<void> {
  const { error } = await supabase.from('events').delete().eq('id', id).eq('organization_id', orgId);
  if (error) throw new Error(error.message);
}

// ── MEB aktarımı (Görev 10 RPC'si TÜKETİLİR) ───────────────────────────────

export async function aktarMeb(orgId: string, kayit: MebCalendarEntry): Promise<string> {
  const { data, error } = await supabase.rpc('import_meb_event', {
    p_org: orgId,
    p_key: kayit.key,
    p_title: kayit.title,
    p_date: kayit.date,
    p_type: kayit.type,
  });
  if (error) throw new Error(error.message);
  return data as string;
}
