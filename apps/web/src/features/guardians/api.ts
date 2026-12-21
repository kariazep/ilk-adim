import { turkishSearchVariants } from '@shared/turkish-search';
import type { ChildContactStatus } from '@shared/contacts';
import type { Relation } from '@shared/children';
import { supabase } from '../../lib/supabase';

// features/guardians/api.ts — G68 Dalga B Görev 1 (Sonnet-A; spec
// docs/superpowers/specs/2026-09-18-g68-veliler-ekrani-design.md §3,
// PLAN Dalga B GÖREV 1), G68-F2 Görev 1 (Sonnet-A; sınıf süzgeci takma adlı
// gömme). Bağımsız `/guardians` ekranının (Veliler + Diğer kişiler
// sekmeleri) supabase katmanı — Dalga A'nın üç DEFINER
// RPC'sine (`update_guardian`/`link_guardian_child`/`unlink_guardian_child`,
// 20260918100000_g68_veliler_rpc.sql; jsonb tek parametre `p`) ince
// sarmalayıcı + `guardians`/`child_contacts` okuma sorguları.
//
// PostgREST gömme kararları (spec §0/§3 AYNEN):
// - `guardians` satırından `child_guardians(...)` (bire-çok) → içindeki
//   `children(...)` (FK: child_guardians.child_id → children.id, TEKİL
//   nesne — children/api.ts dosya başı yorumundaki CANLI DOĞRULAMA AYNEN
//   geçerli, o dosyadaki curl kanıtı BU projedeki TÜM children FK gömmeleri
//   için ortak emsaldir) → içindeki `classes(name)` (children.class_id →
//   classes.id, yine TEKİL).
// - `national_id`/`occupation` HİÇBİR select'te YOK (spec §0 — G46 kararı
//   "TCKN yalnız sözleşmede", sütun izni istemciye zaten verilmemiş).
// - Sınıf süzgeci (classId) seçiliyken (G68-F2 — önceki tek-gömme `!inner`
//   sürümünün YAN ETKİSİNİ düzeltir) TAKMA ADLI, AYRI bir gömme eklenir:
//   `sinif_suzgeci:child_guardians!inner(children!inner(class_id))`.
//   PostgREST `alias:table!inner(...)` sözdizimi AYNI ilişkiyi FARKLI bir
//   takma adla İKİNCİ KEZ gömmeyi sağlar. Bir gömülü kaynağın üzerindeki
//   `.eq(…)` filtresinin fiilen satır ELEMESİ için `!inner` GEREKİR
//   (varsayılan sol-join'de filtre yalnız gömülü diziyi daraltır, üst
//   `guardians` satırını elemez) — ama `!inner` AYNI ZAMANDA o gömülü dalı
//   İÇERİDEN de sınıfa göre daraltır. Bu YAN ETKİYİ dönen `cocuklar`
//   listesine BULAŞTIRMAMAK için süzgeç TAMAMEN AYRI bir takma adlı dala
//   (`sinif_suzgeci`) konur; VERİ dalı (`child_guardians`, takma adsız) her
//   zaman TAM (`GUARDIAN_SELECT` İLE AYNI) kalır ve `.eq()` filtresi YALNIZ
//   takma adlı dala uygulanır (`sinif_suzgeci.children.class_id`) — üst
//   `guardians` satırını yine eler (o satırın `sinif_suzgeci` dizisi boşsa
//   PostgREST satırı hiç döndürmez), ama `child_guardians`/`cocuklar` HİÇ
//   ETKİLENMEZ: `toGuardianRow(...).cocuklar` sınıf süzgeci açıkken de
//   velinin TÜM çocuklarını taşır, `filters.cokCocuk` sayfa-içi süzgeci de
//   TÜMÜNÜ sayar. `GuardianQueryRow.sinif_suzgeci` bu yüzden ham şekilde
//   TANIMLIDIR ama `toGuardianRow` tarafından HİÇ OKUNMAZ — yalnız
//   PostgREST'in filtre uygulayabilmesi için var, dönüş değerine katkısı YOK.
//
// `fetchGuardianDetail` KASITLI OLARAK inner-join'siz (GUARDIAN_SELECT)
// sürümü kullanır — detay ekranı sınıf süzgecine tabi DEĞİL, velinin TÜM
// çocuklarını göstermeli.

const PAGE_SIZE = 25;

export const guardianKeys = {
  all: (orgId: string) => ['org', orgId, 'guardians'] as const,
  list: (orgId: string, filters: GuardianFilters) => ['org', orgId, 'guardians', 'list', filters] as const,
  detail: (orgId: string, guardianId: string) => ['org', orgId, 'guardians', 'detail', guardianId] as const,
  contacts: (orgId: string, filters: ContactFilters) => ['org', orgId, 'guardians', 'contacts', filters] as const,
  // G68-F2 — sekme sayaçları (`useVeliler`). `all(orgId)` ÖNEKİ ŞART: mevcut
  // mutasyon başarılarındaki `guardianKeys.all` invalidasyonu (TanStack Query
  // varsayılan KISMİ eşleşme, academic-year/api.ts:academicYearKeys İLE AYNI
  // kalıp) bu iki sorguyu da ayrıca invalidate ETMEDEN otomatik tazeler.
  count: (orgId: string) => [...guardianKeys.all(orgId), 'count'] as const,
  contactsCount: (orgId: string) => [...guardianKeys.all(orgId), 'contacts-count'] as const,
};

// ════════════════════════════════════════════════════════════════════
// Tipler — TİP SÖZLEŞMESİ (Sonnet-B bu adlara/imzalara derleme-zamanı
// bağlıdır; görev kartı "arayüzler" bölümü AYNEN).
// ════════════════════════════════════════════════════════════════════

export interface GuardianChildLink {
  childId: string;
  ad: string;
  sinifAd: string | null;
  status: string;
  relation: string;
  isPrimary: boolean;
  isLegal: boolean;
  canPickup: boolean;
  isEmergency: boolean;
  receivesNotifications: boolean;
}

export interface GuardianRow {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  address: string | null;
  cocuklar: GuardianChildLink[];
  createdAt: string;
}

export interface GuardianFilters {
  search: string;
  classId: string | null;
  cokCocuk: boolean;
}

export interface GuardianCursor {
  createdAt: string;
  id: string;
}

export interface GuardianPage {
  rows: GuardianRow[];
  nextCursor: GuardianCursor | null;
}

export interface ContactRow {
  id: string;
  childId: string;
  cocukAd: string;
  sinifAd: string | null;
  name: string;
  relationship: string;
  phone: string;
  canPickup: boolean;
  status: ChildContactStatus;
  resolutionNote: string | null;
  createdAt: string;
  // requested_by null → personel doğrudan ekledi (add_child_contact),
  // dolu → veli önerdi (yalnız eski kayıtlar: bu satırları yazan
  // request_child_contact Y4-10'da silindi) —
  // 20260806120000_kisiler_sema.sql:68 "NULL = personel doğrudan ekledi" yorumu AYNEN.
  talepEden: 'veli' | 'personel';
}

export interface ContactFilters {
  status: ChildContactStatus | null;
  search: string;
}

export interface ContactPage {
  rows: ContactRow[];
  nextCursor: GuardianCursor | null;
}

export interface UpdateGuardianInput {
  organizationId: string;
  guardianId: string;
  fullName: string;
  phone: string;
  email: string | null;
  address: string | null;
}

export interface LinkGuardianChildInput {
  organizationId: string;
  guardianId: string;
  childId: string;
  relation: string;
  isPrimary: boolean;
  canPickup: boolean;
  isEmergency: boolean;
  isLegal: boolean;
  receivesNotifications: boolean;
}

export interface UnlinkGuardianChildInput {
  organizationId: string;
  guardianId: string;
  childId: string;
}

// ════════════════════════════════════════════════════════════════════
// PostgREST select dizeleri + ham satır tipleri (İÇSEL — dışa aktarılmaz)
// ════════════════════════════════════════════════════════════════════

const GUARDIAN_SELECT =
  'id,full_name,phone,email,address,created_at,' +
  'child_guardians(relation,is_primary,can_pickup,is_emergency_contact,is_legal_representative,receives_notifications,' +
  'children(id,first_name,last_name,status,classes(name)))';

// classId süzgeci seçiliyken kullanılan sürüm — GUARDIAN_SELECT İLE AYNI TAM
// veri gömmesi (`child_guardians(...)`, takma adsız, `!inner` YOK) + AYRICA
// takma adlı süzgeç gömmesi `sinif_suzgeci:child_guardians!inner(...)` —
// yorum: dosya başı "PostgREST gömme kararları".
const GUARDIAN_SELECT_SINIF_SUZGECLI =
  'id,full_name,phone,email,address,created_at,' +
  'child_guardians(relation,is_primary,can_pickup,is_emergency_contact,is_legal_representative,receives_notifications,' +
  'children(id,first_name,last_name,status,classes(name))),' +
  'sinif_suzgeci:child_guardians!inner(children!inner(class_id))';

interface GuardianQueryChildRow {
  id: string;
  first_name: string;
  last_name: string;
  status: string;
  // children/api.ts:toChildRow İLE AYNI savunma — şema bilgisi olmadan
  // supabase-js kardinaliteyi bilemez, gerçek çalışma-zamanı yanıtı (curl'le
  // doğrulanmış emsal) TEKİL nesne olsa da bir dizi gelirse [0] okunur
  // (adım 7-d).
  classes: { name: string } | { name: string }[] | null;
}

interface GuardianQueryChildGuardianRow {
  // Relation tipi burada İÇSEL ham satırı doğrular (DB kolonu `text` ama
  // değer kümesi RELATIONS'la sınırlı) — dışa açılan GuardianChildLink.relation
  // sözleşmedeki gibi `string` kalır (children/api.ts:ChildGuardianDetail.relation
  // İLE AYNI import gerekçesi, farklı genişlik).
  relation: Relation;
  is_primary: boolean;
  can_pickup: boolean;
  is_emergency_contact: boolean;
  is_legal_representative: boolean;
  receives_notifications: boolean;
  // Non-null assertion YOK (adım 7-d) — `children` silinmiş/erişilemez bir
  // satırsa PostgREST bu alanı null döndürebilir, öğe sayfa-içi ELENİR.
  children: GuardianQueryChildRow | null;
}

interface GuardianQueryRow {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  address: string | null;
  created_at: string;
  child_guardians: GuardianQueryChildGuardianRow[];
  // Yalnız GUARDIAN_SELECT_SINIF_SUZGECLI kullanıldığında (classId dolu)
  // gelir — ham şekli DÜRÜST tarif eder (PostgREST'in filtre uygulayabilmesi
  // için gerekli takma adlı dal), `toGuardianRow` BUNU OKUMAZ (dosya başı
  // yorumu).
  sinif_suzgeci?: unknown;
}

// PostgREST or()/and() ifadeleri değerleri virgülle ayrılmış bir mantık
// ağacı olarak parse eder — children/api.ts:escapeOrFilterValue İLE AYNI
// gerekçe (PGRST100 riski). O dosya bu yardımcıyı export ETMEDİĞİNDEN
// (lottery/api.ts / distribution/api.ts emsalindeki gibi) burada YEREL bir
// kopya tutulur — tek tüketicili küçük yardımcılar paylaşılan bir modüle
// taşınmaz (aynı emsal, tekrar).
function escapeOrFilterValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function toGuardianChildLinks(rows: GuardianQueryChildGuardianRow[]): GuardianChildLink[] {
  const links: GuardianChildLink[] = [];
  for (const row of rows) {
    const child = row.children;
    // children null ise (adım 7-d) öğe sayfa-içi süzülür — non-null
    // assertion YOK.
    if (!child) continue;
    const siniflar = Array.isArray(child.classes) ? child.classes[0] : child.classes;
    links.push({
      childId: child.id,
      ad: `${child.first_name} ${child.last_name}`,
      sinifAd: siniflar?.name ?? null,
      status: child.status,
      relation: row.relation,
      isPrimary: row.is_primary,
      isLegal: row.is_legal_representative,
      canPickup: row.can_pickup,
      isEmergency: row.is_emergency_contact,
      receivesNotifications: row.receives_notifications,
    });
  }
  return links;
}

function toGuardianRow(row: GuardianQueryRow): GuardianRow {
  return {
    id: row.id,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    address: row.address,
    cocuklar: toGuardianChildLinks(row.child_guardians),
    createdAt: row.created_at,
  };
}

// Keyset (cursor) sayfalama — children/api.ts:fetchChildrenPage İLE AYNI
// kalıp (`order by created_at desc, id desc`, limit 25, tam PAGE_SIZE dönerse
// bir sonraki sayfa VAR sayılır). filters.search TRIM edilir; boşsa or() HİÇ
// ÇAĞRILMAZ.
//
// KRİTİK SIRA (adım 7): nextCursor HAM (ham satırlardan, sayfa-içi
// süzgeçten ÖNCE) kurulur; cokCocuk süzgeci SAYFA-İÇİ uygulanır (çocuk
// sayısı sunucu tarafında sütun DEĞİL). Bu yüzden bir
// sayfada PAGE_SIZE'dan AZ gösterilen satır kalabilir; nextCursor bundan
// ETKİLENMEZ (children/api.ts'in "boş .in() atlanır" ihtiyatının, sayfalama
// için ikincil filtre çeşitlemesi — academic-year/api.ts:fetchApplicationsPage
// AYNI kalıp).
export async function fetchGuardiansPage(
  orgId: string,
  filters: GuardianFilters,
  cursor: GuardianCursor | null,
): Promise<GuardianPage> {
  const select = filters.classId ? GUARDIAN_SELECT_SINIF_SUZGECLI : GUARDIAN_SELECT;
  let query = supabase.from('guardians').select(select).eq('organization_id', orgId).is('deleted_at', null);

  const search = filters.search.trim();
  if (search) {
    const clauses = turkishSearchVariants(search).flatMap((variant) => {
      const q = escapeOrFilterValue(variant);
      return [`full_name.ilike."%${q}%"`, `phone.ilike."%${q}%"`, `email.ilike."%${q}%"`];
    });
    query = query.or(clauses.join(','));
  }
  if (filters.classId) {
    query = query.eq('sinif_suzgeci.children.class_id', filters.classId);
  }
  if (cursor) {
    query = query.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`);
  }

  const { data, error } = await query.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE_SIZE);
  if (error) throw new Error(error.message);

  // `unknown` köprüsü GEREKLİ — children/api.ts:fetchChildrenPage İLE AYNI
  // gerekçe (bu proje supabase client'ı Database generic'i OLMADAN kuruluyor,
  // lib/supabase.ts; select-string tabanlı tip çıkarımı şema bilgisi olmadan
  // gömülü kaynakların kardinalitesini bilemez).
  const hamSatirlar = data as unknown as GuardianQueryRow[];

  // nextCursor HAM satırlardan — istemci/sayfa-içi süzgeçten ÖNCE (bkz.
  // fonksiyon başı yorumu).
  const sonHam = hamSatirlar[hamSatirlar.length - 1];
  const nextCursor: GuardianCursor | null =
    hamSatirlar.length === PAGE_SIZE && sonHam ? { createdAt: sonHam.created_at, id: sonHam.id } : null;

  let rows = hamSatirlar.map(toGuardianRow);

  if (filters.cokCocuk) {
    rows = rows.filter((r) => r.cocuklar.length > 1);
  }

  return { rows, nextCursor };
}

export async function fetchGuardianDetail(orgId: string, guardianId: string): Promise<GuardianRow | null> {
  const { data, error } = await supabase
    .from('guardians')
    .select(GUARDIAN_SELECT)
    .eq('organization_id', orgId)
    .eq('id', guardianId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return toGuardianRow(data as unknown as GuardianQueryRow);
}

// ════════════════════════════════════════════════════════════════════
// RPC sarmalayıcıları — Dalga A (commit 413f963a) `update_guardian`/
// `link_guardian_child`/`unlink_guardian_child`; jsonb TEK parametre `p`
// (spec §2). Hata kodu AYNEN taşınır (`throw new Error(error.message)`) —
// Türkçeleştirme messages.ts:mapGuardianError'da (distribution/academic-year
// AYNI kalıp).
// ════════════════════════════════════════════════════════════════════

export async function updateGuardian(input: UpdateGuardianInput): Promise<void> {
  const { error } = await supabase.rpc('update_guardian', {
    p: {
      organization_id: input.organizationId,
      guardian_id: input.guardianId,
      full_name: input.fullName,
      phone: input.phone,
      email: input.email,
      address: input.address,
    },
  });
  if (error) throw new Error(error.message);
}

export async function linkGuardianChild(input: LinkGuardianChildInput): Promise<string> {
  const { data, error } = await supabase.rpc('link_guardian_child', {
    p: {
      organization_id: input.organizationId,
      guardian_id: input.guardianId,
      child_id: input.childId,
      relation: input.relation,
      is_primary: input.isPrimary,
      can_pickup: input.canPickup,
      is_emergency_contact: input.isEmergency,
      is_legal_representative: input.isLegal,
      receives_notifications: input.receivesNotifications,
    },
  });
  if (error) throw new Error(error.message);
  return (data as { child_guardian_id: string }).child_guardian_id;
}

export async function unlinkGuardianChild(input: UnlinkGuardianChildInput): Promise<void> {
  const { error } = await supabase.rpc('unlink_guardian_child', {
    p: {
      organization_id: input.organizationId,
      guardian_id: input.guardianId,
      child_id: input.childId,
    },
  });
  if (error) throw new Error(error.message);
}

// ════════════════════════════════════════════════════════════════════
// Diğer kişiler sekmesi (K4-a) — `child_contacts` okul-geneli kuyruk.
// ════════════════════════════════════════════════════════════════════

// `requested_by` — child_contacts'te sütun kısıtı YOK (`grant select on
// child_contacts to authenticated` TÜM sütunları kapsar,
// 20260806120000_kisiler_sema.sql:112 "SÜTUN KISITI YOK, requested_by seçilebilir").
const CONTACT_SELECT =
  'id,child_id,name,relationship,phone,can_pickup,status,resolution_note,requested_by,created_at,children(first_name,last_name,classes(name))';

interface ContactQueryRow {
  id: string;
  child_id: string;
  name: string;
  relationship: string;
  phone: string;
  can_pickup: boolean;
  status: ChildContactStatus;
  resolution_note: string | null;
  requested_by: string | null;
  created_at: string;
  children: { first_name: string; last_name: string; classes: { name: string } | { name: string }[] | null } | null;
}

function toContactRow(row: ContactQueryRow): ContactRow {
  const child = row.children;
  const siniflar = child ? (Array.isArray(child.classes) ? child.classes[0] : child.classes) : null;
  return {
    id: row.id,
    childId: row.child_id,
    cocukAd: child ? `${child.first_name} ${child.last_name}` : '',
    sinifAd: siniflar?.name ?? null,
    name: row.name,
    relationship: row.relationship,
    phone: row.phone,
    canPickup: row.can_pickup,
    status: row.status,
    resolutionNote: row.resolution_note,
    // Şema yorumu (20260806120000_kisiler_sema.sql:68) AYNEN: "NULL = personel doğrudan
    // ekledi".
    talepEden: row.requested_by === null ? 'personel' : 'veli',
    createdAt: row.created_at,
  };
}

export async function fetchChildContactsPage(
  orgId: string,
  filters: ContactFilters,
  cursor: GuardianCursor | null,
): Promise<ContactPage> {
  let query = supabase.from('child_contacts').select(CONTACT_SELECT).eq('organization_id', orgId);

  if (filters.status) {
    query = query.eq('status', filters.status);
  }
  const search = filters.search.trim();
  if (search) {
    const clauses = turkishSearchVariants(search).flatMap((variant) => {
      const q = escapeOrFilterValue(variant);
      return [`name.ilike."%${q}%"`, `phone.ilike."%${q}%"`];
    });
    query = query.or(clauses.join(','));
  }
  if (cursor) {
    query = query.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`);
  }

  const { data, error } = await query.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE_SIZE);
  if (error) throw new Error(error.message);

  const hamSatirlar = data as unknown as ContactQueryRow[];
  const sonHam = hamSatirlar[hamSatirlar.length - 1];
  const nextCursor: GuardianCursor | null =
    hamSatirlar.length === PAGE_SIZE && sonHam ? { createdAt: sonHam.created_at, id: sonHam.id } : null;

  return { rows: hamSatirlar.map(toContactRow), nextCursor };
}

// ════════════════════════════════════════════════════════════════════
// Sekme sayaçları (G68-F2) — `count: 'exact', head: true` kalıbı: hata durumunda throw,
// `count ?? 0`.
// ════════════════════════════════════════════════════════════════════

export async function fetchGuardiansCount(orgId: string): Promise<number> {
  const { count, error } = await supabase
    .from('guardians')
    .select('id', { count: 'exact', head: true })
    .eq('organization_id', orgId)
    .is('deleted_at', null);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function fetchPendingContactsCount(orgId: string): Promise<number> {
  const { count, error } = await supabase
    .from('child_contacts')
    .select('id', { count: 'exact', head: true })
    .eq('organization_id', orgId)
    .eq('status', 'pending');
  if (error) throw new Error(error.message);
  return count ?? 0;
}

// `mapGuardianError` gerçek tanımı messages.ts'te (ortak-hata-eslemesi
// bekçisi `features/*/messages.ts`'i tarar — distribution/api.ts satır sonu
// İLE AYNI kalıp); burada yalnız yeniden dışa aktarılır.
export { mapGuardianError } from './messages';
