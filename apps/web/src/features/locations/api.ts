import type { LocationFormInput } from '@shared/locations';
import { supabase } from '../../lib/supabase';

// features/locations/api.ts — G20 Faz 4A (okuma) + Faz 4B (yazma: ekle/
// düzenle/pasife-al). RPC YOK — `locations` tablosunun
// SELECT/INSERT/UPDATE RLS policy'leri hazır
// (20260811100000_g20_lokasyon_temel.sql:88-108). Kalıp: features/settings/api.ts (camelCase↔
// snake_case eşlemesi + `if (error) throw new Error(error.message)`).
export const locationKeys = {
  list: (orgId: string) => ['org', orgId, 'locations'] as const,
};

export interface LocationRow {
  id: string;
  organizationId: string;
  name: string;
  code: string | null;
  city: string | null;
  district: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  capacity: number | null;
  isActive: boolean;
}

interface LocationDbRow {
  id: string;
  organization_id: string;
  name: string;
  code: string | null;
  city: string | null;
  district: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  capacity: number | null;
  is_active: boolean;
}

function toLocationRow(row: LocationDbRow): LocationRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    code: row.code,
    city: row.city,
    district: row.district,
    address: row.address,
    phone: row.phone,
    email: row.email,
    capacity: row.capacity,
    isActive: row.is_active,
  };
}

// `is_active` filtresi BİLEREK YOK — çağıran (use-locations.tsx) pasif
// kampüsleri de listeye alır (geçmiş verisi erişilebilir kalmalı, Faz 1
// kararı); UI yalnız YENİ kayıt/atama akışlarında aktifliğe bakar.
export async function fetchLocations(orgId: string): Promise<LocationRow[]> {
  const { data, error } = await supabase
    .from('locations')
    .select('id,organization_id,name,code,city,district,address,phone,email,capacity,is_active')
    .eq('organization_id', orgId);
  if (error) throw new Error(error.message);
  return (data as LocationDbRow[]).map(toLocationRow);
}

// LocationFormInput → locations tablosu payload'ı. `email`'in boş string
// hali ('' — locationFormSchema'nın `.or(z.literal(''))` dalı) null'a
// çevrilir (DB'de boş string yerine gerçek NULL tercih edilir, organizations
// tablosunun phone/address kalıbıyla AYNI — features/settings/api.ts:
// updateOrganization).
function toLocationPayload(input: LocationFormInput) {
  return {
    name: input.name,
    code: input.code || null,
    city: input.city || null,
    district: input.district || null,
    address: input.address || null,
    phone: input.phone || null,
    email: input.email || null,
    capacity: input.capacity ?? null,
  };
}

// unique(organization_id, name) ihlali (23505) → 'kampus_adi_kullanimda'
// (announcements/api.ts'teki `createAnnouncementTemplate` kalıbı — api katmanında koda çevir, messages'ta
// Türkçeleştir). DELETE policy yok — silme yerine setLocationActive(false).
export async function createLocation(orgId: string, input: LocationFormInput): Promise<string> {
  const { data, error } = await supabase
    .from('locations')
    .insert({ organization_id: orgId, ...toLocationPayload(input) })
    .select('id')
    .single();
  if (error) {
    if (error.code === '23505') throw new Error('kampus_adi_kullanimda');
    throw new Error(error.message);
  }
  return (data as { id: string }).id;
}

export async function updateLocation(orgId: string, locationId: string, input: LocationFormInput): Promise<void> {
  const { error } = await supabase
    .from('locations')
    .update(toLocationPayload(input))
    .eq('id', locationId)
    .eq('organization_id', orgId);
  if (error) {
    if (error.code === '23505') throw new Error('kampus_adi_kullanimda');
    throw new Error(error.message);
  }
}

// Pasife alma/aktifleştirme — DELETE yok, yalnız is_active değişir.
// `false→true` yönü B4'ün trigger'ına HİÇ GİRMEZ (yalnız aktif→pasif geçişi
// kontrol edilir); `true→false` yönünde son aktif kampüsse trigger
// `son_aktif_kampus` fırlatır (mapLocationError bunu Türkçeleştirir).
export async function setLocationActive(orgId: string, locationId: string, isActive: boolean): Promise<void> {
  const { error } = await supabase
    .from('locations')
    .update({ is_active: isActive })
    .eq('id', locationId)
    .eq('organization_id', orgId);
  if (error) throw new Error(error.message);
}

// ════════════════════════════════════════════════════════════════════
// Nakil (transfer_child) — Faz 4C. features/children/api.ts DEĞİŞMEDİ
// (kapsam dışı) — fetchChildDetail location_id taşımadığından nakil
// diyaloğunun "hedef listesi çocuğun MEVCUT kampüsünü hariç tutar"
// gereksinimi için dar, tek-kolonluk bir sorgu burada tanımlanır.
// ════════════════════════════════════════════════════════════════════

export async function fetchChildLocationId(orgId: string, childId: string): Promise<string> {
  const { data, error } = await supabase
    .from('children')
    .select('location_id')
    .eq('id', childId)
    .eq('organization_id', orgId)
    .single();
  if (error) throw new Error(error.message);
  return (data as { location_id: string }).location_id;
}

// transfer_child(p_child, p_target_location) RPC'si — sözleşme:
// 20260812150000_g20_lokasyon_nakil.sql:56. Fırlattığı kodlar yetkisiz/
// gecersiz_girdi (mapLocationError Türkçeleştirir); idempotent
// (aynı hedefe ikinci çağrı no-op, audit yazmaz — RPC'nin kendi garantisi).
// Kalıp: features/transport/api.ts (assignChildRoute).
export async function transferChild(childId: string, targetLocationId: string): Promise<void> {
  const { error } = await supabase.rpc('transfer_child', {
    p_child: childId,
    p_target_location: targetLocationId,
  });
  if (error) throw new Error(error.message);
}
