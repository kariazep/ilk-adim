import { supabase } from '../../lib/supabase';
import { edgeErrorCode } from '../shared/edge-error';
import type { DriverStatus, DriverDocTypeSlug, SoforInput } from '@shared/drivers';

// features/drivers/api.ts — G21 Faz 4: şoför yönetiminin sunucusuz katmanı.
// `drivers`/`driver_route_assignments`/`driver_documents` tabloları (Faz 1),
// `get_drivers`/`reveal_driver_national_id`/`save_driver`/`set_driver_status`/
// `set_driver_document` RPC'leri (Faz 2-A), `assign_route_driver`/
// `unassign_route_driver`/`save_service_route` RPC'leri (Faz 2-B; aynı
// fazın veliye özgü `get_child_route_info`'su Y5-2'de kalktı) ve `manage-driver-documents` Edge Function'ı (Faz 3)
// TÜKETİLİR — bu dosya YENİ bir yazma yolu AÇMAZ. UI (Faz 5) BU dosyayı
// tüketir, bu dosya UI'a hiçbir metin/JSX taşımaz (§Kod: hardcoded string
// yasak — Türkçe metinler messages.ts'te).

export const driverKeys = {
  list: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'drivers', 'list'] as const)
      : (['org', orgId, 'drivers', 'list', kampus] as const),
  // Depolama imzası — org-kapsamlı §10.2 sözleşmesinin DIŞINDA (photo-section.tsx
  // 'child-photo-signed-url' emsali: alan varlığı değil, bir imza).
  imzaliUrl: (path: string) => ['driver-file-signed-url', path] as const,
  // G21 Faz 5-B düzeltme turu (Opus KARAR 2) — sofor-detay-dialog.tsx/atama-
  // dialog.tsx'in dialog-yerel sorguları için (§10.2 org-kapsamlı anahtar
  // + seçili şoför id'si, use-locations.tsx'in child-photo-signed-url
  // İSTİSNASININ AKSİNE bu ikisi normal org-kapsamlı liste anahtarları).
  belgeler: (orgId: string, driverId: string) => ['org', orgId, 'drivers', 'belgeler', driverId] as const,
  atamalar: (orgId: string, driverId: string) => ['org', orgId, 'drivers', 'atamalar', driverId] as const,
};

// ════════════════════════════════════════════════════════════════════
// Okuma — get_drivers RPC'si (Faz 2-A). Ham `national_id` dönüş kümesinde
// YOKTUR — yalnız `national_id_masked`; maskeleme SQL'de (DEFINER RPC
// sahibinin kolon-grant'ı aşan yetkisiyle) yapılır, istemcide ASLA
// türetilmez/okunmaz.
// ════════════════════════════════════════════════════════════════════

export interface DriverRow {
  id: string;
  locationId: string;
  staffId: string | null;
  name: string;
  nationalIdMasked: string | null;
  birthDate: string | null;
  phone: string | null;
  address: string | null;
  photoPath: string | null;
  licenseClass: string | null;
  licenseNo: string | null;
  licenseExpiresAt: string | null;
  srcNo: string | null;
  srcExpiresAt: string | null;
  psychoExpiresAt: string | null;
  healthReportDate: string | null;
  criminalRecordDate: string | null;
  company: string | null;
  contractStart: string | null;
  contractEnd: string | null;
  status: DriverStatus;
  notes: string | null;
  routeNames: string[];
  submittedDocTypes: string[];
}

interface GetDriversRow {
  id: string;
  location_id: string;
  staff_id: string | null;
  name: string;
  national_id_masked: string | null;
  birth_date: string | null;
  phone: string | null;
  address: string | null;
  photo_path: string | null;
  license_class: string | null;
  license_no: string | null;
  license_expires_at: string | null;
  src_no: string | null;
  src_expires_at: string | null;
  psycho_expires_at: string | null;
  health_report_date: string | null;
  criminal_record_date: string | null;
  company: string | null;
  contract_start: string | null;
  contract_end: string | null;
  status: DriverStatus;
  notes: string | null;
  route_names: string[];
  submitted_doc_types: string[];
}

function toDriverRow(row: GetDriversRow): DriverRow {
  return {
    id: row.id,
    locationId: row.location_id,
    staffId: row.staff_id,
    name: row.name,
    nationalIdMasked: row.national_id_masked,
    birthDate: row.birth_date,
    phone: row.phone,
    address: row.address,
    photoPath: row.photo_path,
    licenseClass: row.license_class,
    licenseNo: row.license_no,
    licenseExpiresAt: row.license_expires_at,
    srcNo: row.src_no,
    srcExpiresAt: row.src_expires_at,
    psychoExpiresAt: row.psycho_expires_at,
    healthReportDate: row.health_report_date,
    criminalRecordDate: row.criminal_record_date,
    company: row.company,
    contractStart: row.contract_start,
    contractEnd: row.contract_end,
    status: row.status,
    notes: row.notes,
    routeNames: row.route_names,
    submittedDocTypes: row.submitted_doc_types,
  };
}

export async function fetchDrivers(orgId: string, locationId?: string): Promise<DriverRow[]> {
  const { data, error } = await supabase.rpc('get_drivers', {
    p_org: orgId,
    // `?? null` burada GÜVENLİDİR (transport/api.ts CAPACITY LANDMINE'ın
    // AKSİNE): p_location, get_drivers RPC'sinde `p_location uuid default
    // null` bir SKALER parametredir (jsonb `->'x'`+`jsonb_typeof` ile OKUNAN
    // bir p_data ALANI DEĞİL) — RPC gövdesi `p_location is not null` ile
    // DOĞRUDAN karşılaştırır, jsonb null/SQL null farkı burada YOK.
    p_location: locationId ?? null,
  });
  if (error) throw new Error(error.message);
  return (data as GetDriversRow[]).map(toDriverRow);
}

// ════════════════════════════════════════════════════════════════════
// G21 Faz 5-B düzeltme turu (Opus KARAR 2) — sofor-detay-dialog.tsx/atama-
// dialog.tsx başlangıçta bu iki sorguyu KENDİ dosyalarında doğrudan
// `supabase` ile kuruyordu (features/drivers/api.ts o fazda dar bir
// değişiklik listesine kilitliydi); şimdi TEK KAYNAK olarak BURAYA taşındı.
// `driver_documents`/`driver_route_assignments` tablolarının KENDİ SELECT
// RLS'i (20260813100000_g21_sofor_sema.sql:195-215 — `driver_route_
// assignments_admin_select`/`driver_documents_admin_select`) owner/admin'e
// zaten doğrudan izin verir — bu iki fonksiyon YENİ bir RPC/yetki YOLU
// AÇMAZ, yalnız var olan RLS'in İSTEMCİ tarafındaki tek-kaynak okuyucusudur
// (fetchServiceRoutes/fetchTransportChildren İLE AYNI "org açıkça filtrelenir,
// RLS ikinci kapı" ilkesi).
// ════════════════════════════════════════════════════════════════════

export interface DriverDocumentRow {
  docType: DriverDocTypeSlug;
  isSubmitted: boolean;
  filePath: string | null;
}

interface DriverDocumentQueryRow {
  doc_type: DriverDocTypeSlug;
  is_submitted: boolean;
  file_path: string | null;
}

export async function fetchDriverDocuments(orgId: string, driverId: string): Promise<DriverDocumentRow[]> {
  const { data, error } = await supabase
    .from('driver_documents')
    .select('doc_type,is_submitted,file_path')
    .eq('organization_id', orgId)
    .eq('driver_id', driverId);
  if (error) throw new Error(error.message);
  return (data as DriverDocumentQueryRow[]).map((row) => ({
    docType: row.doc_type,
    isSubmitted: row.is_submitted,
    filePath: row.file_path,
  }));
}

export interface DriverAssignmentRow {
  id: string;
  routeId: string;
  routeName: string;
  role: 'asil' | 'yedek';
  assignedAt: string;
  unassignedAt: string | null;
}

interface DriverAssignmentQueryRow {
  id: string;
  route_id: string;
  role: 'asil' | 'yedek';
  assigned_at: string;
  unassigned_at: string | null;
  service_routes: { name: string } | null;
}

// G21 Devir kapanışı A — `.is('unassigned_at', null)` süzgeci KALDIRILDI:
// bu fonksiyon artık TÜM atama geçmişini (açık + kapanmış) döner, en
// yeniden eskiye sıralı. `driver_route_assignments`ın KENDİ SELECT RLS'i
// (`driver_route_assignments_admin_select`, 20260813100000_g21_sofor_sema.
// sql:195-204) owner/admin'e ZATEN lokasyon süzgeciyle açık/kapalı TÜM
// satırları veriyor — YENİ bir RPC GEREKMEZ, açık/kapalı ayrımı (hangi
// satırın "hâlâ geçerli" olduğu) İSTEMCİDE yapılır (`unassignedAt === null`
// kontrolü, atama-dialog.tsx'in "kaldırılabilir atamalar" süzgeci +
// sofor-detay-dialog.tsx'in soluk-satır gösterimi).
export async function fetchDriverAssignments(orgId: string, driverId: string): Promise<DriverAssignmentRow[]> {
  const { data, error } = await supabase
    .from('driver_route_assignments')
    .select('id,route_id,role,assigned_at,unassigned_at,service_routes(name)')
    .eq('organization_id', orgId)
    .eq('driver_id', driverId)
    .order('assigned_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as unknown as DriverAssignmentQueryRow[]).map((row) => ({
    id: row.id,
    routeId: row.route_id,
    routeName: row.service_routes?.name ?? '',
    role: row.role,
    assignedAt: row.assigned_at,
    unassignedAt: row.unassigned_at,
  }));
}

// ════════════════════════════════════════════════════════════════════
// Yazma sarmalayıcıları — hepsi düz `Error(error.message)` fırlatır (RPC'nin
// düz kodu `error.message`'a düşer, `mapDriversError` messages.ts'te eşler).
// ════════════════════════════════════════════════════════════════════

// save_driver'ın p_data'sı — ON DOKUZ alan TAM-DEĞİŞTİRME (PUT): her çağrıda
// gönderilir, boş metinler `|| null` ile SQL NULL'a çevrilir, `status` her
// zaman gerçek bir değer taşır (soforSchema'nın status'u zorunlu tutması İLE
// AYNI gerekçe — gönderilmeyen bir alan set_driver_status'ın yazdığı durumu
// EZERDİ).
//
// `nationalId` İSTİSNA — G21 Faz 5-B EK (Opus TC KORUMA KARARI): ANAHTAR-
// YOKLUĞU semantiği (20260813140000_g21_sofor_tc_koruma.sql:v_has_national_id,
// save_service_route'un `driverId`si İÇİN kurulan v_has_driver_key kalıbının
// AYNISI). Gerekçe: istemci TC kimlik no'nun HAM hâlini HİÇ görmez
// (nationalIdMasked/reveal_driver_national_id — hiçbiri kalıcı state'e
// yazılmaz), bu yüzden "değiştirmek istemiyorum" ile "silmek istiyorum"
// arasında PUT'un "boş = temizle" sözleşmesiyle AYRIM YAPILAMAZ. `input.
// nationalId === undefined` İKEN (sofor-form-dialog.tsx'te kullanıcı "TC'yi
// değiştir"e hiç basmadıysa) anahtar p_data'dan TAMAMEN OMIT edilir — RPC
// mevcut national_id'yi KORUR. `input.nationalId` boş metin (`''`) veya dolu
// bir değer İSE (kullanıcı "TC'yi değiştir"e bastı) anahtar HER ZAMAN
// gönderilir (`'' || null` → null = açık temizleme yolu).
//
// transport/api.ts'teki CAPACITY LANDMINE (saveServiceRoute yorumu) burada GEÇERLİ DEĞİL — o
// tuzak yalnız `p_data->'x'` + `jsonb_typeof` ile TEK OK okunan alanlar
// içindir (jsonb'de JSON null SQL NULL DEĞİLDİR); `save_driver` diğer HER
// alanı ÇİFT OK (`->>`) ile okur, çift ok JSON null'ı SQL NULL'a çevirir. Bu
// yüzden `|| null` güvenlidir ve on dokuz anahtarın hiçbiri atlanmaz — RPC
// bu alanlar için tam-değiştirme sözleşmesidir, gönderilmeyen alan NULL'a
// düşer, o yüzden form bu on dokuz alanı HER ZAMAN göndermek ZORUNDADIR.
export async function saveDriver(orgId: string, driverId: string | null, input: SoforInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_driver', {
    p_org: orgId,
    p_driver: driverId,
    p_data: {
      name: input.name,
      ...(input.nationalId === undefined ? {} : { nationalId: input.nationalId || null }),
      birthDate: input.birthDate || null,
      phone: input.phone || null,
      address: input.address || null,
      licenseClass: input.licenseClass || null,
      licenseNo: input.licenseNo || null,
      licenseExpiresAt: input.licenseExpiresAt || null,
      srcNo: input.srcNo || null,
      srcExpiresAt: input.srcExpiresAt || null,
      psychoExpiresAt: input.psychoExpiresAt || null,
      healthReportDate: input.healthReportDate || null,
      criminalRecordDate: input.criminalRecordDate || null,
      company: input.company || null,
      contractStart: input.contractStart || null,
      contractEnd: input.contractEnd || null,
      status: input.status,
      notes: input.notes || null,
      staffId: input.staffId || null,
      locationId: input.locationId || null,
    },
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function setDriverStatus(orgId: string, driverId: string, status: DriverStatus): Promise<void> {
  const { error } = await supabase.rpc('set_driver_status', {
    p_org: orgId,
    p_driver: driverId,
    p_status: status,
  });
  if (error) throw new Error(error.message);
}

// ⚠ Dönüş DEĞERİ hiçbir yere (console/log/localStorage) YAZILMAZ —
// bu sarmalayıcı yalnız değeri ÇAĞIRANA döndürür, kendisi saklamaz. Her
// çağrı SQL tarafında audit'lenir (driver.national_id_viewed) — bu dosya
// AYRICA bir iz bırakmaz.
export async function revealDriverNationalId(orgId: string, driverId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('reveal_driver_national_id', {
    p_org: orgId,
    p_driver: driverId,
  });
  if (error) throw new Error(error.message);
  return data as string | null;
}

export async function assignRouteDriver(
  orgId: string,
  routeId: string,
  driverId: string,
  role: 'asil' | 'yedek',
): Promise<string> {
  const { data, error } = await supabase.rpc('assign_route_driver', {
    p_org: orgId,
    p_route: routeId,
    p_driver: driverId,
    p_role: role,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function unassignRouteDriver(orgId: string, assignmentId: string): Promise<void> {
  const { error } = await supabase.rpc('unassign_route_driver', {
    p_org: orgId,
    p_assignment: assignmentId,
  });
  if (error) throw new Error(error.message);
}

export async function setDriverDocument(
  orgId: string,
  driverId: string,
  docType: DriverDocTypeSlug,
  submitted: boolean,
): Promise<void> {
  const { error } = await supabase.rpc('set_driver_document', {
    p_org: orgId,
    p_driver: driverId,
    p_doc_type: docType,
    p_submitted: submitted,
  });
  if (error) throw new Error(error.message);
}

// ════════════════════════════════════════════════════════════════════
// Dosya yükleme akışı — manage-driver-documents EF (Faz 3). documents/
// api.ts requestDocumentUpload / finalizeDocument / uploadChildDocumentFile kalıbı AYNEN (request-upload → uploadToSignedUrl →
// finalize), path-tabanlı sözleşme: finalize/sign-view/delete yalnız
// `{path}` alır, organization_id/driver_id path'in KENDİSİNDEN türetilir.
// ════════════════════════════════════════════════════════════════════

const DRIVER_DOCUMENTS_FUNCTION = 'manage-driver-documents';
const DRIVER_BUCKET = 'documents';

// manage-driver-documents/index.ts DOC_CONTENT_TYPE_TO_EXT / PHOTO_CONTENT_
// TYPE_TO_EXT İLE AYNI beyaz listeler (istemci ön-kontrolü — EF zaten AYNI
// haritalarla reddeder, ama gereksiz bir ağ turu burada ATLANIR).
export const DRIVER_DOC_ACCEPT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
// Foto PDF KABUL ETMEZ — EF'in PHOTO_CONTENT_TYPE_TO_EXT aynası.
export const DRIVER_PHOTO_ACCEPT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const DRIVER_DOC_MAX_BYTES = 10 * 1024 * 1024;
export const DRIVER_PHOTO_MAX_BYTES = 2 * 1024 * 1024;

export type DriverFileScope = 'driver-document' | 'driver-photo';

interface RequestDriverUploadResponse {
  path: string;
  token: string;
  upload_sig: string;
}

export async function requestDriverUpload(
  orgId: string,
  driverId: string,
  scope: DriverFileScope,
  docType: DriverDocTypeSlug | undefined,
  file: File,
): Promise<RequestDriverUploadResponse> {
  const { data, error } = await supabase.functions.invoke(DRIVER_DOCUMENTS_FUNCTION, {
    body: {
      action: 'request-upload',
      scope,
      organization_id: orgId,
      driver_id: driverId,
      // doc_type yalnız belge scope'unda anlamlıdır — foto scope'unda
      // `undefined` gönderilir, JSON.stringify anahtarı OMIT eder (EF'in
      // body ayrıştırması bunu "gönderilmedi" olarak görür).
      doc_type: docType,
      file_name: file.name,
      content_type: file.type,
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return data as RequestDriverUploadResponse;
}

export async function finalizeDriverFile(path: string, uploadSig: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke(DRIVER_DOCUMENTS_FUNCTION, {
    body: { action: 'finalize', path, upload_sig: uploadSig },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { path: string }).path;
}

export async function signDriverFileView(path: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke(DRIVER_DOCUMENTS_FUNCTION, {
    body: { action: 'sign-view', path },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { url: string }).url;
}

export async function deleteDriverFile(path: string): Promise<void> {
  const { error } = await supabase.functions.invoke(DRIVER_DOCUMENTS_FUNCTION, {
    body: { action: 'delete', path },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

// Bilinçli ek — üç ilkel sarmalayıcıyı documents/api.ts:uploadChildDocumentFile
// kalıbıyla besteler (üç ayrı çağrıyı bileşende TEKRARLAMAMAK için).
export async function uploadDriverDocumentFile(
  orgId: string,
  driverId: string,
  docType: DriverDocTypeSlug,
  file: File,
): Promise<string> {
  if (!DRIVER_DOC_ACCEPT_TYPES.includes(file.type)) throw new Error('gecersiz_girdi');
  if (file.size > DRIVER_DOC_MAX_BYTES) throw new Error('gecersiz_girdi');
  const { path, token, upload_sig: uploadSig } = await requestDriverUpload(
    orgId,
    driverId,
    'driver-document',
    docType,
    file,
  );
  const { error: uploadError } = await supabase.storage.from(DRIVER_BUCKET).uploadToSignedUrl(path, token, file);
  if (uploadError) throw new Error(uploadError.message || 'bilinmeyen');
  return finalizeDriverFile(path, uploadSig);
}

export async function uploadDriverPhoto(orgId: string, driverId: string, file: File): Promise<string> {
  if (!DRIVER_PHOTO_ACCEPT_TYPES.includes(file.type)) throw new Error('gecersiz_girdi');
  if (file.size > DRIVER_PHOTO_MAX_BYTES) throw new Error('gecersiz_girdi');
  const { path, token, upload_sig: uploadSig } = await requestDriverUpload(
    orgId,
    driverId,
    'driver-photo',
    undefined,
    file,
  );
  const { error: uploadError } = await supabase.storage.from(DRIVER_BUCKET).uploadToSignedUrl(path, token, file);
  if (uploadError) throw new Error(uploadError.message || 'bilinmeyen');
  return finalizeDriverFile(path, uploadSig);
}

// ════════════════════════════════════════════════════════════════════
// Saf fonksiyonlar — features-nötr kuralı gereği YEREL kopyalar (cross-
// feature import YOK, reminders/api.ts bugunTarihIstanbul yorumunun gerekçesi AYNEN: her
// feature kendi bugunTarihIstanbul'unu taşır).
// ════════════════════════════════════════════════════════════════════

// reminders/api.ts bugunTarihIstanbul AYNEN — Europe/Istanbul takvim günü (TR DST
// uygulamadığından sabit UTC+3).
function bugunTarihIstanbul(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

// ⚠ reminders/api.ts daysBetween'den FARK: Math.max(0, …) KELEPÇESİ YOK — süresi
// dolmuş belgeyi ayırt etmek için İŞARETLİ fark gerekir (negatif = geçmiş).
export function daysBetween(fromDate: string, toDate: string): number {
  const ms = Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export type BelgeDurum = 'gecerli' | 'yaklasiyor' | 'suresi_dolmus';

// Veriliş tarihinden türetilmiş son geçerlilik günü (+1 yıl). SAF STRING
// aritmetiği: `new Date(isoString)` KULLANILMAZ (date-utils.ts başlık uyarısı —
// ISO metni UTC yorumlanır, saat dilimine göre bir gün kayar). Yerel bileşen
// kurucusu yalnız "ayın son günü" hesabı için kullanılır.
// 29 Şubat KENARI: 2024-02-29 + 1 yıl → 2025-02-28'e KELEPÇELENİR (aksi halde
// new Date(2025, 1, 29) 1 Mart'a TAŞARDI).
export function biryilSonrasi(tarih: string): string {
  const [yil, ay, gun] = tarih.split('-').map(Number);
  const hedefYil = yil + 1;
  const ayinSonGunu = new Date(hedefYil, ay, 0).getDate(); // ay 1-tabanlı
  const hedefGun = Math.min(gun, ayinSonGunu);
  return `${hedefYil}-${String(ay).padStart(2, '0')}-${String(hedefGun).padStart(2, '0')}`;
}

// Eşik: kalan < 0 → süresi dolmuş · 0..30 → yaklaşıyor · >30 → geçerli.
// Tarih yoksa null (bilinmiyor — 'gecerli' DEĞİL). `bugun` enjekte
// edilebilir: eşik testleri sahte zamanlayıcı gerektirmesin.
export function belgeDurumu(tarih: string | null, bugun: string = bugunTarihIstanbul()): BelgeDurum | null {
  if (!tarih) return null;
  const kalan = daysBetween(bugun, tarih);
  if (kalan < 0) return 'suresi_dolmus';
  if (kalan <= 30) return 'yaklasiyor';
  return 'gecerli';
}

// G21 Devir kapanışı C — Mevzuat kapsamı genişledi: BEŞ alan üzerinden
// en-kötü öncelik: suresi_dolmus > yaklasiyor > gecerli (aidat-karti.tsx'in
// ayDurumu zinciri emsali — ardışık .some() kontrolleri). NULL tarihler YOK
// SAYILIR; beşi de null ise 'gecerli'.
// - licenseExpiresAt/srcExpiresAt/psychoExpiresAt — DOĞRUDAN geçerlilik
//   tarihleri (RPC/form zaten "son geçerlilik günü" olarak tutuyor).
// - healthReportDate/criminalRecordDate — VERİLİŞ tarihleridir, `belgeDurumu`ya
//   VERİLMEDEN ÖNCE `biryilSonrasi()`den geçirilir (ham veriliş tarihi
//   verilirse HER geçmiş rapor "dolmuş" görünür — bu YANLIŞ olurdu).
//   * healthReportDate (sağlık raporu, yıllık aile hekimi raporu) → MEVZUAT
//     DAYANAKLIDIR (Okul Servis Araçları Yönetmeliği: şoför her yıl aile
//     hekiminden rapor alır).
//   * criminalRecordDate (adli sicil) → POLİTİKA VARSAYIMIDIR — yönetmelik
//     "güncel onaylı" der, PERİYOT VERMEZ; yıllık yenileme burada yaygın bir
//     okul politikası varsayımı olarak uygulanır, mevzuat zorunluluğu DEĞİL
//     (docs/audit/21-sofor-yonetimi.md §2 + teknik-mimari.md §19 2026-08-13).
export function soforBelgeOzeti(
  driver: Pick<
    DriverRow,
    'licenseExpiresAt' | 'srcExpiresAt' | 'psychoExpiresAt' | 'healthReportDate' | 'criminalRecordDate'
  >,
  bugun: string = bugunTarihIstanbul(),
): BelgeDurum {
  const durumlar = [
    belgeDurumu(driver.licenseExpiresAt, bugun),
    belgeDurumu(driver.srcExpiresAt, bugun),
    belgeDurumu(driver.psychoExpiresAt, bugun),
    // Veriliş tarihi + 1 yıl (mevzuat: yıllık aile hekimi raporu).
    belgeDurumu(driver.healthReportDate ? biryilSonrasi(driver.healthReportDate) : null, bugun),
    // Veriliş tarihi + 1 yıl — POLİTİKA VARSAYIMI, mevzuat periyot vermiyor
    // ("güncel onaylı" der); yaygın okul politikası yıllık yenilemedir.
    belgeDurumu(driver.criminalRecordDate ? biryilSonrasi(driver.criminalRecordDate) : null, bugun),
  ];
  if (durumlar.some((d) => d === 'suresi_dolmus')) return 'suresi_dolmus';
  if (durumlar.some((d) => d === 'yaklasiyor')) return 'yaklasiyor';
  return 'gecerli';
}

export type YasUyarisi = 'genc' | 'yasli';

// Mevzuat: 26 yaşından gün almış + 66'yı doldurmamış olmalı; 2026 düzenlemesi
// mevcut sürücülere güncel sağlık + psikoteknik raporuyla 69'a kadar esneme
// tanır — bu yüzden UI'da ENGEL DEĞİL, UYARIDIR (kapasite/belge emsali AYNEN).
// Saf string karşılaştırması; new Date(isoString) YOK.
export function yasUyarisi(birthDate: string | null, bugun: string = bugunTarihIstanbul()): YasUyarisi | null {
  if (!birthDate) return null;
  const [dy, dm, dd] = birthDate.split('-').map(Number);
  const [by, bm, bd] = bugun.split('-').map(Number);
  let yas = by - dy;
  if (bm < dm || (bm === dm && bd < dd)) yas -= 1;
  if (yas < 26) return 'genc';
  if (yas >= 66) return 'yasli';
  return null;
}

// G21 Devir kapanışı C — DOKUNULMADI: `soforBelgeOzeti`yi çağırdığı için
// (yukarıdaki BEŞ alanlı hesap) kendiliğinden yeni sağlık raporu/adli sicil
// eşiklerini de kapsar, elle genişletme GEREKMEZ.
export function ozetSayilari(rows: DriverRow[], bugun: string = bugunTarihIstanbul()): { suresiDolmus: number; yaklasan: number } {
  let suresiDolmus = 0;
  let yaklasan = 0;
  for (const row of rows) {
    const durum = soforBelgeOzeti(row, bugun);
    if (durum === 'suresi_dolmus') suresiDolmus++;
    else if (durum === 'yaklasiyor') yaklasan++;
  }
  return { suresiDolmus, yaklasan };
}
