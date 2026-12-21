import { supabase } from '../../lib/supabase';
import type { LeaveTypeSlug, StaffLeaveStatus } from '@shared/leave';

// features/leave/api.ts — Dalga 4 (operasyon) Görev 5: /leave (İzin Yönetimi,
// LeaveSection klonu). G4'ün `staff_leaves` tablosu/RLS'i (SELECT: owner/admin
// org-tüm, teacher YALNIZ kendi user_id-köprülü staff kaydının talepleri) +
// `create_staff_leave`/`resolve_staff_leave` SECURITY DEFINER RPC'leri
// (supabase/migrations/20260806150000_izin_sema.sql) TÜKETİLİR — bu dosya
// YENİ bir yazma yolu AÇMAZ.
//
// Personel Select'i G3'ün `features/staff-members/api.ts:fetchStaffMembers`
// ından (route seviyesinde) tüketilir — BURADA TEKRAR TANIMLANMAZ.

export const leaveKeys = {
  list: (orgId: string) => ['org', orgId, 'leave', 'list'] as const,
};

export interface StaffLeaveRow {
  id: string;
  staffId: string;
  staffName: string;
  type: LeaveTypeSlug;
  startDate: string;
  endDate: string;
  note: string | null;
  status: StaffLeaveStatus;
  resolutionNote: string | null;
  createdAt: string;
}

interface StaffLeaveQueryRow {
  id: string;
  staff_id: string;
  type: LeaveTypeSlug;
  start_date: string;
  end_date: string;
  note: string | null;
  status: StaffLeaveStatus;
  resolution_note: string | null;
  created_at: string;
  // staff_leaves.staff_id → staff_members(id) DOĞRUDAN bir FK (classes/api.ts'
  // in organization_members→profiles PGRST200 sorununun AKSİNE burada TEK-hop
  // gömme çalışır — absence/api.ts:PENDING_ABSENCE_SELECT'in children(...)
  // gömmesiyle AYNI şekil).
  staff_members: { name: string } | null;
}

const STAFF_LEAVE_SELECT =
  'id,staff_id,type,start_date,end_date,note,status,resolution_note,created_at,staff_members(name)';

function toStaffLeaveRow(row: StaffLeaveQueryRow): StaffLeaveRow {
  return {
    id: row.id,
    staffId: row.staff_id,
    staffName: row.staff_members?.name ?? '',
    type: row.type,
    startDate: row.start_date,
    endDate: row.end_date,
    note: row.note,
    status: row.status,
    resolutionNote: row.resolution_note,
    createdAt: row.created_at,
  };
}

// RLS zaten owner/admin'i org-tümüne, teacher'ı yalnız kendi köprülü staff
// kaydının taleplerine daraltıyor (G4 §2) — sorgu bunun ÜZERİNE bir daraltma
// EKLEMEZ (children/api.ts "RLS ikinci kapı, sorgu birinci kapı" ilkesi). En
// yeni talep üstte — bu ekran bir onay KUYRUĞU değil bir DÖKÜM (bekleyen-
// mazeretler.tsx'in FIFO'sundan BİLİNÇLİ FARKLI).
export async function fetchStaffLeaves(orgId: string): Promise<StaffLeaveRow[]> {
  const { data, error } = await supabase
    .from('staff_leaves')
    .select(STAFF_LEAVE_SELECT)
    .eq('organization_id', orgId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  const rows = data as unknown as StaffLeaveQueryRow[];
  return rows.map(toStaffLeaveRow);
}

export interface CreateStaffLeaveInput {
  organizationId: string;
  staffId: string;
  type: LeaveTypeSlug;
  dateFrom: string;
  dateTo: string;
  note: string | null;
}

// create_staff_leave RPC — G4 imzası AYNEN (p_org/p_staff/p_type/p_from/
// p_to/p_note). Dönüş: yeni talebin id'si.
export async function createStaffLeave(input: CreateStaffLeaveInput): Promise<string> {
  const { data, error } = await supabase.rpc('create_staff_leave', {
    p_org: input.organizationId,
    p_staff: input.staffId,
    p_type: input.type,
    p_from: input.dateFrom,
    p_to: input.dateTo,
    p_note: input.note,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export interface ResolveStaffLeaveInput {
  organizationId: string;
  leaveId: string;
  approve: boolean;
  note: string | null;
}

// resolve_staff_leave RPC — G4 imzası AYNEN (p_org/p_leave/p_approve/p_note).
// Sonuç notu yalnız reddedince RPC İÇİNDE zorunlu kılınır — izin-listesi.tsx
// AYRICA reddet butonunu notu boşken disabled bırakır (bekleyen-mazeretler.tsx
// İLE AYNI "istemci UX kolaylığı, gerçek kapı sunucuda" iş bölümü).
export async function resolveStaffLeave(input: ResolveStaffLeaveInput): Promise<void> {
  const { error } = await supabase.rpc('resolve_staff_leave', {
    p_org: input.organizationId,
    p_leave: input.leaveId,
    p_approve: input.approve,
    p_note: input.note,
  });
  if (error) throw new Error(error.message);
}

// ── Türetilmiş SAF yardımcılar (LeaveSection.tsx / utils/staff.ts klonu) ──

// leaveDurationDays (kaynak utils/staff.ts) — uçlar dahil gün sayısı. Tarih
// biçimi HER ZAMAN "YYYY-MM-DD" (DB kolonu) olduğundan ayrıca bir geçerlilik
// kontrolü YAPILMAZ (children/messages.ts:formatTarih İLE AYNI varsayım).
export function leaveSureGunSayisi(startDate: string, endDate: string): number {
  const [ys, ms, ds] = startDate.split('-').map(Number);
  const [ye, me, de] = endDate.split('-').map(Number);
  const start = new Date(ys, ms - 1, ds);
  const end = new Date(ye, me - 1, de);
  return Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
}

// hasOverlappingLeave (kaynak utils/staff.ts) — Reddedildi HARİÇ (Beklemede +
// Onaylandı çakışma sayılır), aynı personel, iki uçta dahil aralık kesişimi.
// SQL kapısı bu kontrolü TAŞIMAZ (izin_sema.sql TASARIM KARARI 2 — çakışma
// ENGELLENMEZ) — yalnız UI'da isteğe bağlı bir sarı uyarı için.
export function personelinCakisanIzniVarMi(
  leaves: StaffLeaveRow[],
  staffId: string,
  startDate: string,
  endDate: string,
): boolean {
  return leaves.some(
    (leave) =>
      leave.staffId === staffId &&
      leave.status !== 'rejected' &&
      leave.startDate <= endDate &&
      startDate <= leave.endDate,
  );
}

// "Bugün İzinli" (G3 rozet kablosu, brief Adım 2) — approved ∧ start≤bugün≤end.
export function bugunIzinliOlanlar(leaves: StaffLeaveRow[], bugunIso: string): StaffLeaveRow[] {
  return leaves.filter(
    (leave) => leave.status === 'approved' && leave.startDate <= bugunIso && bugunIso <= leave.endDate,
  );
}
