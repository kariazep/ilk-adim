import type { Audience, AnnouncementInput } from '@shared/announcements';
import type { AnnouncementTemplateInput } from '@shared/announcement-templates';
import { supabase } from '../../lib/supabase';

// features/announcements/api.ts — /duyurular ekranlarının (Görev 7+) supabase
// katmanı. announcements tablosuna DOĞRUDAN PostgREST — attendance/reports'un
// save_* RPC'lerinin AKSİNE burada bir SQL fonksiyonu YOK (task-6-brief AYNEN:
// "doğrudan insert"); erişim kontrolü RLS'tedir
// (supabase/migrations/20260727223254_operations.sql; öğretmen ve veli dalları
// Y5'te kalktı). İstemcide rol süzgeci YOKTUR.

// kampus — G20 Faz 5A S6: bu anahtar/fonksiyonu /announcements ve
// dashboard.tsx PAYLAŞIR — kampus parametresi opsiyonel SON parçadır
// (koşullu atlama).
export const announcementKeys = {
  list: (orgId: string, kampus?: string) =>
    kampus === undefined ? (['org', orgId, 'announcements'] as const) : (['org', orgId, 'announcements', kampus] as const),
};

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  audience: Audience;
  classIds: string[];
  publishedAt: string;
}

interface AnnouncementQueryRow {
  id: string;
  title: string;
  body: string;
  audience: Audience;
  class_ids: string[];
  published_at: string;
}

const ANNOUNCEMENT_SELECT = 'id,title,body,audience,class_ids,published_at';
const DEFAULT_LIST_LIMIT = 20;

function toAnnouncementRow(row: AnnouncementQueryRow): AnnouncementRow {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    audience: row.audience,
    classIds: row.class_ids,
    publishedAt: row.published_at,
  };
}

// Yalnız yayınlanmış (published_at not null) + silinmemiş (deleted_at null)
// duyurular, published_at desc, varsayılan 20 (task-6-brief AYNEN). RLS zaten
// taslağı (published_at null) owner/admin DIŞINDA gizliyor — burada AYRICA
// süzülür çünkü owner/admin taslağı da görebilir (RLS "published_at is not
// null" filtresini owner/admin için ATLAR), oysa bu görev kapsamındaki liste
// yalnız yayınlanmışları döner (taslak-yönetim görünümü MVP'de YOK).
//
// G114 T4 — `before` (opsiyonel, SON parametre): bir önceki sayfanın SON satırının
// `publishedAt`i. Verilirse yalnız ondan ESKİ duyurular gelir (`lt`, sıkı küçüktür) —
// o tarihte veli portalının "Daha fazla duyuru" imleçli sayfalaması içindi (veli
// portalı ve useVeliDuyurular Y4-9a'da kalktı). `lt` order/limit'ten ÖNCE zincire
// girer; verilmezse sorgu eskisiyle BİREBİR aynıdır (bugünkü iki çağıran —
// /announcements ve pano — `before` geçirmez).
export async function fetchAnnouncements(
  orgId: string,
  limit: number = DEFAULT_LIST_LIMIT,
  locationId?: string,
  before?: string,
): Promise<AnnouncementRow[]> {
  let query = supabase
    .from('announcements')
    .select(ANNOUNCEMENT_SELECT)
    .eq('organization_id', orgId)
    .not('published_at', 'is', null)
    .is('deleted_at', null);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  if (before) {
    query = query.lt('published_at', before);
  }
  const { data, error } = await query.order('published_at', { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);

  return (data as AnnouncementQueryRow[]).map(toAnnouncementRow);
}

// created_by oturum kullanıcısından alınır (supabase.auth.getUser —
// task-6-brief AYNEN). RLS insert policy zaten `created_by = auth.uid()`
// şartını koşuyor olsa da yanlış bir created_by RLS tarafından reddedilir;
// burada doğru değeri baştan sağlamak hem gereksiz bir RLS reddini önler hem
// de oturum yoksa (user:null — normalde imkansız, korumalı rotalar zaten
// oturum garantiler, yine de savunmacı) net bir 'yetkisiz' ile erken düşer —
// insert HİÇ ATILMAZ.
export async function createAnnouncement(orgId: string, input: AnnouncementInput): Promise<string> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw new Error(userError.message);
  const userId = userData.user?.id;
  if (!userId) throw new Error('yetkisiz');

  const { data, error } = await supabase
    .from('announcements')
    .insert({
      organization_id: orgId,
      title: input.title,
      body: input.body,
      audience: input.audience,
      class_ids: input.classIds,
      published_at: new Date().toISOString(),
      created_by: userId,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

// Soft delete (§7 kuralı AYNEN — classes/api.ts'teki deleteClass'ın BİREBİR
// kalıbı): deleted_at doldurulur, hard DELETE kullanılmaz.
export async function deleteAnnouncement(orgId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('announcements')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('organization_id', orgId);
  if (error) throw new Error(error.message);
}

// ═══════════════════════════════════════════════════════════════════════
// Görev 13 — `announcement_templates` (Görev 12'nin DB omurgası, o görev
// yalnız tabloyu+RLS'i teslim etti, uçlar BURADA eklenir). İKİ AYRI KAYNAK
// UYARISI (brief AYNEN): bu tablo personelin KENDİ kaydettiği şablonlardır —
// @shared/announcement-templates'teki HAZIR_SABLONLAR (statik, salt-okunur,
// hiç DB'ye YAZILMAZ) İLE KARIŞTIRILMAZ.
// ═══════════════════════════════════════════════════════════════════════

export const templateKeys = {
  list: (orgId: string) => ['org', orgId, 'announcement-templates'] as const,
};

export interface AnnouncementTemplateRow {
  id: string;
  name: string;
  category: string;
  title: string;
  body: string;
}

interface AnnouncementTemplateQueryRow {
  id: string;
  name: string;
  category: string;
  title: string;
  body: string;
}

const TEMPLATE_SELECT = 'id,name,category,title,body';

function toTemplateRow(row: AnnouncementTemplateQueryRow): AnnouncementTemplateRow {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    title: row.title,
    body: row.body,
  };
}

// Erişim kontrolü RLS SELECT policy'sindedir — burada client-taraflı rol
// filtresi YOK.
export async function fetchAnnouncementTemplates(orgId: string): Promise<AnnouncementTemplateRow[]> {
  const { data, error } = await supabase
    .from('announcement_templates')
    .select(TEMPLATE_SELECT)
    .eq('organization_id', orgId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  return (data as AnnouncementTemplateQueryRow[]).map(toTemplateRow);
}

// createAnnouncement İLE AYNI oturum-kontrolü kalıbı (dosya başı yorumu).
// Ek olarak: (organization_id, name) unique kısıtı ihlal edilirse (23505,
// PostgrestError.code) düz `Error('sablon_adi_kullanimda')` fırlatılır —
// messages.ts'teki mapTemplateError bunu sözlük mesajına çevirir (brief AYNEN
// "unique ihlalinde sözlük mesajı").
export async function createAnnouncementTemplate(
  orgId: string,
  input: AnnouncementTemplateInput,
): Promise<string> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw new Error(userError.message);
  const userId = userData.user?.id;
  if (!userId) throw new Error('yetkisiz');

  const { data, error } = await supabase
    .from('announcement_templates')
    .insert({
      organization_id: orgId,
      name: input.name,
      category: input.category,
      title: input.title,
      body: input.body,
      created_by: userId,
    })
    .select('id')
    .single();
  if (error) {
    if (error.code === '23505') throw new Error('sablon_adi_kullanimda');
    throw new Error(error.message);
  }
  return (data as { id: string }).id;
}

// Migration'da UPDATE policy YOK (şablon düzenlenmez) — DELETE tek yazma
// yolu; hard delete (announcements'ın soft-delete'inin AKSİNE, bu tabloda
// deleted_at kolonu YOK — migration açıkça "silinip yeniden oluşturulur" der).
export async function deleteAnnouncementTemplate(orgId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('announcement_templates')
    .delete()
    .eq('id', id)
    .eq('organization_id', orgId);
  if (error) throw new Error(error.message);
}
