import { supabase } from '../../lib/supabase';
import type { ChildContactStatus } from '@shared/contacts';

// features/contacts/api.ts — Dalga 3 (sağlık & kayıt) Görev 18: çocuk detayı
// "Kişiler" bölümü. G17'nin `child_contacts` tablosu/RLS'i + `add_child_contact`/
// `resolve_child_contact`/`update_child_contact`/`delete_child_contact`
// DEFINER RPC'leri (supabase/migrations/20260806120000_kisiler_sema.sql)
// TÜKETİLİR — bu dosya YENİ bir yazma yolu AÇMAZ. Veli tarafı (Acil Kişiler
// kartı ve `request_child_contact` çağrısı) Y4-9a'da kalktı.
//
// RLS zaten hem guardian'ı (child-bazlı TEK policy, status filtresiz) hem
// personeli (staff org-geneli, teacher kendi sınıfı — status filtresiz) doğru
// satırlara daraltıyor (kisiler_sema.sql TASARIM KARARI 4) — bu yüzden
// `fetchChildContacts` YALNIZ organization_id+child_id filtreler, status
// filtresi İSTEMCİ TARAFINDA yapılır (mazeret-karti.tsx'in Taleplerim
// filtrelemesiyle AYNI iş bölümü): hem "Taleplerim"/"Bekleyen Talepler" hem
// "onaylı liste" AYNI tek sorgudan türetilir.

export const contactKeys = {
  // Çocuğa özel — healthKeys.profile(orgId,childId) İLE AYNI kalıp: hem
  // veli kartı (seçili çocuk id'siyle) HEM çocuk detayı (route childId'siyle)
  // BU anahtarı kullanır.
  list: (orgId: string, childId: string) => ['org', orgId, 'contacts', 'list', childId] as const,
  // FİX TURU 1 (inceleme — minor): burada eskiden bir `pending(orgId)`
  // anahtarı da vardı ("ileride org-geneli bir panel eklenirse hazır bekler"
  // gerekçesiyle) — ölü kod olduğu için KALDIRILDI (G18'in Adım listesi
  // org-geneli bir panel İÇERMİYOR, hiçbir sorgu onu KULLANMIYORDU). İhtiyaç
  // doğarsa o görev kendi anahtarını üretir (YAGNI).
};

export interface ChildContact {
  id: string;
  childId: string;
  name: string;
  relationship: string;
  phone: string;
  canPickup: boolean;
  status: ChildContactStatus;
  resolutionNote: string | null;
  createdAt: string;
}

interface ChildContactRow {
  id: string;
  child_id: string;
  name: string;
  relationship: string;
  phone: string;
  can_pickup: boolean;
  status: ChildContactStatus;
  resolution_note: string | null;
  created_at: string;
}

const CHILD_CONTACT_SELECT = 'id,child_id,name,relationship,phone,can_pickup,status,resolution_note,created_at';

function toChildContact(row: ChildContactRow): ChildContact {
  return {
    id: row.id,
    childId: row.child_id,
    name: row.name,
    relationship: row.relationship,
    phone: row.phone,
    canPickup: row.can_pickup,
    status: row.status,
    resolutionNote: row.resolution_note,
    createdAt: row.created_at,
  };
}

// Çocuğun TÜM (status-unfiltered) child_contacts kayıtları — organization_id
// İKİNCİ kapı (RLS BİRİNCİ), child_id İLK filtre. En yeni üstte (mazeret-
// karti.tsx:fetchMyAbsenceNotices İLE AYNI sıralama).
export async function fetchChildContacts(orgId: string, childId: string): Promise<ChildContact[]> {
  const { data, error } = await supabase
    .from('child_contacts')
    .select(CHILD_CONTACT_SELECT)
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as ChildContactRow[]).map(toChildContact);
}

export interface ChildContactInput {
  organizationId: string;
  childId: string;
  name: string;
  relationship: string;
  phone: string;
  canPickup: boolean;
}

// add_child_contact RPC — owner/admin, DOĞRUDAN approved (G17 imzası AYNEN).
export async function addChildContact(input: ChildContactInput): Promise<string> {
  const { data, error } = await supabase.rpc('add_child_contact', {
    p_org: input.organizationId,
    p_child: input.childId,
    p_name: input.name,
    p_relationship: input.relationship,
    p_phone: input.phone,
    p_can_pickup: input.canPickup,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export interface ResolveChildContactInput {
  organizationId: string;
  contactId: string;
  approve: boolean;
  note: string | null;
}

// resolve_child_contact RPC — owner/admin; redde not RPC İÇİNDE zorunlu
// kılınır (resolveAbsenceNotice İLE AYNI iş bölümü: istemci UX kolaylığı,
// gerçek kapı sunucuda).
export async function resolveChildContact(input: ResolveChildContactInput): Promise<void> {
  const { error } = await supabase.rpc('resolve_child_contact', {
    p_org: input.organizationId,
    p_contact: input.contactId,
    p_approve: input.approve,
    p_note: input.note,
  });
  if (error) throw new Error(error.message);
}

export interface UpdateChildContactInput extends ChildContactInput {
  contactId: string;
}

// update_child_contact RPC — owner/admin, YALNIZ approved kayıtta (G17 durum-
// makinesi kapısı: pending/rejected için önce resolve edilmeli).
export async function updateChildContact(input: UpdateChildContactInput): Promise<void> {
  const { error } = await supabase.rpc('update_child_contact', {
    p_org: input.organizationId,
    p_contact: input.contactId,
    p_name: input.name,
    p_relationship: input.relationship,
    p_phone: input.phone,
    p_can_pickup: input.canPickup,
  });
  if (error) throw new Error(error.message);
}

// delete_child_contact RPC — owner/admin, YALNIZ approved kayıtta.
export async function deleteChildContact(orgId: string, contactId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_child_contact', { p_org: orgId, p_contact: contactId });
  if (error) throw new Error(error.message);
}
