import { supabase } from '../../lib/supabase';
import type { GorusmeKanali } from '@shared/meeting-notes';

// features/meeting-notes/api.ts — Y4-2 Görüşme Notları veri katmanı.
// Okuma doğrudan `guardian_meeting_notes` tablosundan (RLS: yalnız org.admin + kampüs
// süzgeci); yazma yalnız iki SECURITY DEFINER RPC ile (`save_guardian_meeting_note`,
// `delete_guardian_meeting_note`) — tabloda istemciye INSERT / UPDATE / DELETE hakkı yok.

export const meetingNoteKeys = {
  all: (orgId: string) => ['org', orgId, 'meeting-notes'] as const,
  list: (orgId: string) => ['org', orgId, 'meeting-notes', 'list'] as const,
};

export interface GorusmeNotuRow {
  id: string;
  childId: string;
  childName: string;
  meetingDate: string;
  channel: GorusmeKanali;
  summary: string;
  followUpDate: string | null;
  followUpDoneAt: string | null;
  createdAt: string;
}

interface GorusmeNotuQueryRow {
  id: string;
  child_id: string;
  meeting_date: string;
  channel: GorusmeKanali;
  summary: string;
  follow_up_date: string | null;
  follow_up_done_at: string | null;
  created_at: string;
  children: { first_name: string; last_name: string } | null;
}

const GORUSME_NOTU_SELECT =
  'id,child_id,meeting_date,channel,summary,follow_up_date,follow_up_done_at,created_at,children(first_name,last_name)';

function toRow(row: GorusmeNotuQueryRow): GorusmeNotuRow {
  return {
    id: row.id,
    childId: row.child_id,
    childName: row.children ? `${row.children.first_name} ${row.children.last_name}` : '',
    meetingDate: row.meeting_date,
    channel: row.channel,
    summary: row.summary,
    followUpDate: row.follow_up_date,
    followUpDoneAt: row.follow_up_done_at,
    createdAt: row.created_at,
  };
}

// En yeni görüşme üstte; aynı gündeki notlar kayıt sırasına göre.
export async function fetchGorusmeNotlari(orgId: string): Promise<GorusmeNotuRow[]> {
  const { data, error } = await supabase
    .from('guardian_meeting_notes')
    .select(GORUSME_NOTU_SELECT)
    .eq('organization_id', orgId)
    .order('meeting_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as unknown as GorusmeNotuQueryRow[]).map(toRow);
}

export interface SaveGorusmeNotuInput {
  organizationId: string;
  /** Verilirse mevcut not güncellenir. */
  id?: string;
  childId: string;
  meetingDate: string;
  channel: GorusmeKanali;
  summary: string;
  followUpDate: string | null;
  followUpDone: boolean;
}

export async function saveGorusmeNotu(input: SaveGorusmeNotuInput): Promise<string> {
  const p: Record<string, unknown> = {
    child_id: input.childId,
    meeting_date: input.meetingDate,
    channel: input.channel,
    summary: input.summary,
    follow_up_date: input.followUpDate,
    follow_up_done: input.followUpDone,
  };
  if (input.id) p.id = input.id;
  const { data, error } = await supabase.rpc('save_guardian_meeting_note', { p_org: input.organizationId, p });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function deleteGorusmeNotu(organizationId: string, id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_guardian_meeting_note', { p_org: organizationId, p_id: id });
  if (error) throw new Error(error.message);
}

// Takip durumu: günü gelen / geçen ve tamamlanmamış not "bekleyen"dir (pano sayacı
// `gorusme_takip` ile aynı kural). `bugunIso` İstanbul takvim günüdür.
export type TakipDurumu = 'yok' | 'tamamlandi' | 'bekliyor' | 'planli';

export function takipDurumu(row: GorusmeNotuRow, bugunIso: string): TakipDurumu {
  if (!row.followUpDate) return 'yok';
  if (row.followUpDoneAt) return 'tamamlandi';
  return row.followUpDate <= bugunIso ? 'bekliyor' : 'planli';
}
