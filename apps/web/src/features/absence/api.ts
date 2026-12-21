import { supabase } from '../../lib/supabase';
import type { AbsenceReasonType } from '@shared/absence';

// features/absence/api.ts — Dalga 3 (sağlık & kayıt) Görev 16: /attendance
// "Bekleyen Mazeretler" paneli + Y4-3 yönetici mazeret kaydı. G15'in
// `absence_notices` tablosu/RLS'i + `create_absence_notice`/
// `resolve_absence_notice` DEFINER RPC'leri (supabase/migrations/
// 20260806110000_mazeret_sema.sql) TÜKETİLİR — bu dosya YENİ bir yazma yolu AÇMAZ.
// Veli tarafı (Mazeret Bildir kartı) Y4-9a'da kalktı; mazeret belgesi yolu
// (kolon, işlev parametresi, görüntüleme) Y7-5'te kalktı
// (20261214100000_y7_mazeret_belge_yolu.sql).

export const absenceKeys = {
  // Org-geneli bekleyen talepler — RLS (absence_notices_staff_select)
  // kurucu ve yöneticiye bütün okulu açar. kampus — G20 Faz 5A
  // opsiyonel SON parça, koşullu atlama (bekleyen-mazeretler.tsx
  // invalidateQueries çağrısı bare orgId ile çağırıyor).
  pending: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'absence', 'pending'] as const)
      : (['org', orgId, 'absence', 'pending', kampus] as const),
  // Y4-3 — /attendance/excuses "Mazeret Kayıtları": bütün durumlar (bekleyen, onaylanan, reddedilen).
  list: (orgId: string) => ['org', orgId, 'absence', 'list'] as const,
};

export type AbsenceStatus = 'pending' | 'approved' | 'rejected';

export interface AbsenceNotice {
  id: string;
  childId: string;
  dateFrom: string;
  dateTo: string;
  reasonType: AbsenceReasonType;
  description: string;
  status: AbsenceStatus;
  resolutionNote: string | null;
  createdAt: string;
}

interface AbsenceNoticeQueryRow {
  id: string;
  child_id: string;
  date_from: string;
  date_to: string;
  reason_type: AbsenceReasonType;
  description: string;
  status: AbsenceStatus;
  resolution_note: string | null;
  created_at: string;
}

const ABSENCE_NOTICE_SELECT =
  'id,child_id,date_from,date_to,reason_type,description,status,resolution_note,created_at';

function toAbsenceNotice(row: AbsenceNoticeQueryRow): AbsenceNotice {
  return {
    id: row.id,
    childId: row.child_id,
    dateFrom: row.date_from,
    dateTo: row.date_to,
    reasonType: row.reason_type,
    description: row.description,
    status: row.status,
    resolutionNote: row.resolution_note,
    createdAt: row.created_at,
  };
}

export interface PendingAbsenceNotice extends AbsenceNotice {
  childFirstName: string;
  childLastName: string;
}

interface PendingAbsenceNoticeQueryRow extends AbsenceNoticeQueryRow {
  // privacy/api.ts:KVKK_REQUEST_SELECT İLE AYNI gömme yönü (absence_notices.
  // child_id → children(id) İLERİ FK, many→one) — güvenilir tekil embed.
  children: { first_name: string; last_name: string } | null;
}

const PENDING_ABSENCE_SELECT = `${ABSENCE_NOTICE_SELECT},children(first_name,last_name)`;

// /attendance "Bekleyen Mazeretler" paneli — yalnız status='pending', en
// eski talep üstte (FIFO — privacy/api.ts:fetchKvkkTalepleri'nin "en yeni
// üstte" sıralamasından BİLİNÇLİ FARKLI: bekleyen bir onay kuyruğu için en
// eski talebin önce işlenmesi ürün açısından daha doğru).
export async function fetchPendingAbsenceNotices(
  orgId: string,
  locationId?: string,
): Promise<PendingAbsenceNotice[]> {
  let query = supabase
    .from('absence_notices')
    .select(PENDING_ABSENCE_SELECT)
    .eq('organization_id', orgId)
    .eq('status', 'pending');
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { data, error } = await query.order('created_at', { ascending: true });
  if (error) throw new Error(error.message);

  // `unknown` köprüsü — privacy/api.ts:fetchKvkkTalepleri İLE AYNI gerekçe.
  const rows = data as unknown as PendingAbsenceNoticeQueryRow[];
  return rows.map((row) => ({
    ...toAbsenceNotice(row),
    childFirstName: row.children?.first_name ?? '',
    childLastName: row.children?.last_name ?? '',
  }));
}

// Y4-3 — /attendance/excuses "Mazeret Kayıtları" listesi: bütün durumlar, en yeni başlangıç günü üstte
// (aynı gün içinde en yeni kayıt üstte). RLS owner / admin'i okul geneline daraltır.
export async function fetchAbsenceNoticeList(orgId: string): Promise<PendingAbsenceNotice[]> {
  const { data, error } = await supabase
    .from('absence_notices')
    .select(PENDING_ABSENCE_SELECT)
    .eq('organization_id', orgId)
    .order('date_from', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  const rows = data as unknown as PendingAbsenceNoticeQueryRow[];
  return rows.map((row) => ({
    ...toAbsenceNotice(row),
    childFirstName: row.children?.first_name ?? '',
    childLastName: row.children?.last_name ?? '',
  }));
}

export interface CreateAbsenceNoticeInput {
  organizationId: string;
  childId: string;
  dateFrom: string;
  dateTo: string;
  reasonType: AbsenceReasonType;
  description: string;
}

// create_absence_notice RPC — p_ önekli 6 parametre (Y7-5: belge yolu
// parametresi 20261214100000_y7_mazeret_belge_yolu.sql ile kalktı).
export async function createAbsenceNotice(input: CreateAbsenceNoticeInput): Promise<string> {
  const { data, error } = await supabase.rpc('create_absence_notice', {
    p_org: input.organizationId,
    p_child: input.childId,
    p_from: input.dateFrom,
    p_to: input.dateTo,
    p_reason: input.reasonType,
    p_description: input.description,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export interface ResolveAbsenceNoticeInput {
  organizationId: string;
  noticeId: string;
  approve: boolean;
  note: string | null;
}

// resolve_absence_notice RPC — G15 imzası AYNEN (p_org/p_notice/p_approve/
// p_note). Sonuç notu yalnız reddedince RPC İÇİNDE zorunlu kılınır —
// bekleyen-mazeretler.tsx AYRICA reddet butonunu notu boşken disabled bırakır
// (privacy/api.ts:resolveKvkkRequest'teki AYNI "istemci UX kolaylığı, gerçek
// kapı sunucuda" iş bölümü).
export async function resolveAbsenceNotice(input: ResolveAbsenceNoticeInput): Promise<void> {
  const { error } = await supabase.rpc('resolve_absence_notice', {
    p_org: input.organizationId,
    p_notice: input.noticeId,
    p_approve: input.approve,
    p_note: input.note,
  });
  if (error) throw new Error(error.message);
}
