import type { OrganizationSettingsInput, ProfileInput } from '@shared/settings';
import { supabase } from '../../lib/supabase';

// features/settings/api.ts — /settings/okul/bilgiler (Görev 8) ve
// /settings/hesabim (Görev 9) ekranlarının supabase çağrıları. RLS
// organizations_update yalnız owner/admin (§7 grant bloğu migration'da);
// burada yalnız gövde eşlemesi (camelCase↔snake_case) ve hata normalizasyonu
// var — updateProfile'ı Görev 9'un ekranı tüketir (bugün routes/settings/hesabim/profil.tsx; ilk
// yazıldığı görevde yalnız arayüzdü — G9 brief'i uyarınca burada tanımlandı).

export const organizationKeys = {
  detail: (orgId: string) => ['org', orgId, 'organization'] as const, // §10.2
};

// G16 (07 raporu S1 kararı) — `slug` SELECT'ten ve tipten çıkarıldı:
// ekranda hiç render edilmiyordu (kolon DB'de durur).
export interface OrganizationDetails {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  logoUrl: string | null;
  // Y5-6 — "Okul müdürü" (elle yazılan ad; resmî yazıların imza alanı).
  principalName: string | null;
}

interface OrganizationRow {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  logo_url: string | null;
  principal_name: string | null;
}

export async function fetchOrganization(orgId: string): Promise<OrganizationDetails> {
  const { data, error } = await supabase
    .from('organizations')
    .select('id,name,phone,address,city,logo_url,principal_name')
    .eq('id', orgId)
    .single();
  if (error) throw new Error(error.message);
  const row = data as OrganizationRow;
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    address: row.address,
    city: row.city,
    logoUrl: row.logo_url,
    principalName: row.principal_name,
  };
}

export async function updateOrganization(
  orgId: string,
  input: OrganizationSettingsInput,
): Promise<void> {
  const { error } = await supabase
    .from('organizations')
    .update({
      name: input.name,
      city: input.city,
      phone: input.phone || null,
      address: input.address || null,
      principal_name: input.principalName || null,
    })
    .eq('id', orgId);
  if (error) throw new Error(error.message);
}

// /settings/hesabim kullanır. G16 (07 raporu S2 kararı) — `phone` gövdeden
// çıkarıldı: form alanı kaldırıldı, hiçbir ekran/RPC okumuyordu
// (`profiles.phone` kolonu ve mevcut veriler durur).
export async function updateProfile(userId: string, input: ProfileInput): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ full_name: input.fullName })
    .eq('id', userId);
  if (error) throw new Error(error.message);
}

// Görev 10 — okul logosu yükleme (§8.5: org-logos PUBLIC bucket, yol
// `{organization_id}/...`, yazma yalnız o org'un owner/admin'i — RLS storage
// policy'leri G1 migration'da). Doğrulama (tip/boyut) storage/DB'ye HİÇ
// dokunmadan reddeder.
// G19 Karar 2 (2026-08-11, kullanıcı kararı) — `image/webp` İZİNLİ TİPLERDEN
// ÇIKARILDI: kura tutanağı PDF'i (pdf-lib) webp gömemiyor, webp logolu okul
// tutanakta sessizce logosuz kalıyordu (06/G19 C4 bulgusu). Mevcut YÜKLENMİŞ
// webp logolar storage/DB'de kalır ve ekranda çalışmaya devam eder — yalnız
// YENİ yüklemeler PNG/JPG'ye daraltıldı.
export const LOGO_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const LOGO_TYPES = ['image/png', 'image/jpeg'] as const;

function isLogoType(type: string): type is (typeof LOGO_TYPES)[number] {
  return (LOGO_TYPES as readonly string[]).includes(type);
}

// Yol uzantısız tek ada (`logo`) yazılır (Y8-1, kart G3) — `upsert: true` ile
// yeni logo, türü PNG'den JPG'ye (ya da tersine) değişse de eskisinin ÜSTÜNE
// yazılır; uzantılı adda tür değişince eski dosya diskte kalıyordu ve ekran
// onu silemez (kovadan silme yalnız sunucu yetkisiyle). Dosyanın türü kayıttaki
// içerik türünde durur; logoyu okuyanlar türü oradan anlar. Önbellek eski
// görseli tutmasın diye publicUrl'e `?v=<timestamp>` eklenir
// (organizations.logo_url her yüklemede farklı bir URL taşır).
export async function uploadOrganizationLogo(orgId: string, file: File): Promise<string> {
  if (!isLogoType(file.type)) throw new Error('gecersiz_tip');
  if (file.size > LOGO_MAX_BYTES) throw new Error('boyut_asimi');

  const path = `${orgId}/logo`;

  const { error: uploadError } = await supabase.storage.from('org-logos').upload(path, file, { upsert: true });
  if (uploadError) throw new Error(uploadError.message);

  const { data } = supabase.storage.from('org-logos').getPublicUrl(path);
  const url = `${data.publicUrl}?v=${Date.now()}`;

  const { error: updateError } = await supabase.from('organizations').update({ logo_url: url }).eq('id', orgId);
  if (updateError) throw new Error(updateError.message);

  return url;
}
