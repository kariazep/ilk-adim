import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import type { BultenInput, BulletinContent, BulletinSettingsInput, BulletinStatus } from '@shared/bulletins';

// features/bulletins/api.ts — G23 Faz 5: günlük eğitim akışı bülteninin
// yazıldığı ve okunduğu modülün supabase/EF katmanı.
// media/api.ts'in dosya başı yorumundaki ("Dalga 2 (iletişim) Görev 8") kalıp BİREBİR uyarlanır:
//   - okuma yolu: `daily_bulletins`/`bulletin_child_notes`/
//     `bulletin_photos`/`bulletin_settings` doğrudan PostgREST — RLS zaten
//     okul düzeyinde daraltır (20260815120000_g23_bulten_sema.sql; öğretmen
//     ve veli dalları Y5'te kalktı).
//     Okundu tablosu ve işaretleyicisi Y4-10'da kalktı.
//     Bu tablolarda yalnız SELECT policy'si vardır — istemci HİÇBİR
//     tabloya doğrudan INSERT/UPDATE/DELETE YAZAMAZ.
//   - yazma yolu: `save_daily_bulletin`/`publish_bulletin`/`delete_bulletin`/
//     `save_bulletin_settings` RPC'leri
//     (20260815130000_g23_bulten_rpc.sql).
//   - foto yolu: `manage-bulletin-photos` Edge Function'ı (task-4-report.md
//     §3 sözleşmesi) — `finalize_bulletin_photo_row`/`delete_bulletin_
//     photo_row` YALNIZ service_role'e açık, istemci ASLA çağırmaz.

// ════════════════════════════════════════════════════════════════════
// (a) Query key fabrikası — mediaKeys kalıbı.
// ════════════════════════════════════════════════════════════════════
export const bulletinKeys = {
  list: (orgId: string, classId: string) => ['org', orgId, 'bulletins', classId] as const,
  byDate: (orgId: string, classId: string, date: string) =>
    ['org', orgId, 'bulletin-by-date', classId, date] as const,
  detail: (orgId: string, id: string) => ['org', orgId, 'bulletin', id] as const,
  childNotes: (orgId: string, bulletinId: string) => ['org', orgId, 'bulletin-child-notes', bulletinId] as const,
  photos: (orgId: string, bulletinId: string) => ['org', orgId, 'bulletin-photos', bulletinId] as const,
  // mediaKeys.signView İLE AYNI "sırala" disiplini — sign-view URL'leri 1
  // saat geçerli olduğundan sıra farkı gereksiz yeniden-imzalama tetiklemez.
  signView: (orgId: string, ids: string[]) => ['org', orgId, 'bulletin-photo-sign-view', [...ids].sort()] as const,
  consentGaps: (orgId: string, classId: string) => ['org', orgId, 'bulletin-consent-gaps', classId] as const,
  settings: (orgId: string) => ['org', orgId, 'bulletin-settings'] as const,
  // Faz 6 (§3.1/Ö1) — sınıf seçici: liste RLS'ten gelir, anahtar rol-nötr.
  classes: (orgId: string) => ['org', orgId, 'bulletin-classes'] as const,
  // Faz 6 (§7.4) — öğrenciye özel not alanının roster kaynağı.
  classChildren: (orgId: string, classId: string) => ['org', orgId, 'bulletin-class-children', classId] as const,
};

// ════════════════════════════════════════════════════════════════════
// (b) Satır tipleri + mapper'lar — media/api.ts'teki `MediaItemRow` / `toMediaItemRow` kalıbı (snake_case
// sorgu tipi + camelCase dış tip + `to…Row` fonksiyonu + `…_SELECT` sabiti).
// ════════════════════════════════════════════════════════════════════

export interface BulletinRow {
  id: string;
  classId: string;
  locationId: string;
  bulletinDate: string;
  status: BulletinStatus;
  title: string;
  content: BulletinContent;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface BulletinQueryRow {
  id: string;
  class_id: string;
  location_id: string;
  bulletin_date: string;
  status: BulletinStatus;
  title: string;
  content: BulletinContent;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

const BULLETIN_SELECT =
  'id,class_id,location_id,bulletin_date,status,title,content,published_at,created_at,updated_at';

function toBulletinRow(row: BulletinQueryRow): BulletinRow {
  return {
    id: row.id,
    classId: row.class_id,
    locationId: row.location_id,
    bulletinDate: row.bulletin_date,
    status: row.status,
    title: row.title,
    content: row.content,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface BulletinChildNoteRow {
  id: string;
  childId: string;
  note: string;
  createdAt: string;
}

interface BulletinChildNoteQueryRow {
  id: string;
  child_id: string;
  note: string;
  created_at: string;
}

const BULLETIN_CHILD_NOTE_SELECT = 'id,child_id,note,created_at';

function toBulletinChildNoteRow(row: BulletinChildNoteQueryRow): BulletinChildNoteRow {
  return { id: row.id, childId: row.child_id, note: row.note, createdAt: row.created_at };
}

export interface BulletinPhotoRow {
  id: string;
  storagePath: string;
  uploadedBy: string;
  createdAt: string;
}

interface BulletinPhotoQueryRow {
  id: string;
  storage_path: string;
  uploaded_by: string;
  created_at: string;
}

const BULLETIN_PHOTO_SELECT = 'id,storage_path,uploaded_by,created_at';

function toBulletinPhotoRow(row: BulletinPhotoQueryRow): BulletinPhotoRow {
  return { id: row.id, storagePath: row.storage_path, uploadedBy: row.uploaded_by, createdAt: row.created_at };
}

export interface BulletinSettingsRow {
  bolumEtkinlikler: boolean;
  bolumBeslenme: boolean;
  bolumUyku: boolean;
  bolumRuhHali: boolean;
  bolumYarinNotlari: boolean;
  bolumFotograflar: boolean;
}

interface BulletinSettingsQueryRow {
  bolum_etkinlikler: boolean;
  bolum_beslenme: boolean;
  bolum_uyku: boolean;
  bolum_ruh_hali: boolean;
  bolum_yarin_notlari: boolean;
  bolum_fotograflar: boolean;
}

const BULLETIN_SETTINGS_SELECT =
  'bolum_etkinlikler,bolum_beslenme,bolum_uyku,bolum_ruh_hali,bolum_yarin_notlari,bolum_fotograflar';

function toBulletinSettingsRow(row: BulletinSettingsQueryRow): BulletinSettingsRow {
  return {
    bolumEtkinlikler: row.bolum_etkinlikler,
    bolumBeslenme: row.bolum_beslenme,
    bolumUyku: row.bolum_uyku,
    bolumRuhHali: row.bolum_ruh_hali,
    bolumYarinNotlari: row.bolum_yarin_notlari,
    bolumFotograflar: row.bolum_fotograflar,
  };
}

// ════════════════════════════════════════════════════════════════════
// (c) Yönetici okuma.
// ════════════════════════════════════════════════════════════════════

// Hem "bugün bülten var mı" kontrolü, hem "Dünü kopyala" (karar d) ön-
// doldurması için — ikisi de AYNI sorguyu farklı bir `date` ile kullanır.
export async function fetchBulletinByDate(orgId: string, classId: string, date: string): Promise<BulletinRow | null> {
  const { data, error } = await supabase
    .from('daily_bulletins')
    .select(BULLETIN_SELECT)
    .eq('organization_id', orgId)
    .eq('class_id', classId)
    .eq('bulletin_date', date)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toBulletinRow(data as BulletinQueryRow) : null;
}

// Guardian RLS'i (bulletin_child_notes_guardian_select, 20260815120000_g23_bulten_sema.sql:240-249)
// zaten YALNIZ kendi çocuğunun notunu döndürür — bu fonksiyon personel VE
// veli tarafından AYNEN yeniden kullanılır, istemcide `child_id` filtresi
// EKLENMEZ (RLS zaten daraltıyor).
export async function fetchBulletinChildNotes(orgId: string, bulletinId: string): Promise<BulletinChildNoteRow[]> {
  const { data, error } = await supabase
    .from('bulletin_child_notes')
    .select(BULLETIN_CHILD_NOTE_SELECT)
    .eq('organization_id', orgId)
    .eq('bulletin_id', bulletinId)
    // Task 5 minor kapanışı (§3.11/2) — deterministik sıra (`created_at`
    // kolonu Task 2 Important-1 hükmüyle mevcut); sıralamasız sorgu satır
    // sırasını sunucunun keyfine bırakırdı.
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as BulletinChildNoteQueryRow[]).map(toBulletinChildNoteRow);
}

export interface BultenSinifRow {
  id: string;
  name: string;
}

interface BultenSinifQueryRow {
  id: string;
  name: string;
}

// Faz 6 (§3.1, Opus Ö1) — sınıf listesi RLS'ten gelir. Düz bir `classes`
// sorgusu — `classes_select` policy'si okulun TÜM sınıflarını döndürür;
// istemcide rol dallanması YOKTUR. Aktif-kampüs (lokasyon) filtresi de
// EKLENMEZ — plan "TÜM sınıflar" diyor, bu zaten RLS'in verdiği kümedir.
export async function fetchBultenSiniflari(orgId: string): Promise<BultenSinifRow[]> {
  const { data, error } = await supabase
    .from('classes')
    .select('id,name')
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .order('name');
  if (error) throw new Error(error.message);
  return (data as BultenSinifQueryRow[]).map((row) => ({ id: row.id, name: row.name }));
}

export interface BultenSinifCocukRow {
  id: string;
  firstName: string;
  lastName: string;
}

interface BultenSinifCocukQueryRow {
  id: string;
  first_name: string;
  last_name: string;
}

// Faz 6 (§7.4) — bölümlü formun "Öğrenciye özel not" alanı için sınıf
// roster'ı. `class_memberships` açık üyelikleri yerine `children` tablosu
// doğrudan sorgulanır — attendance/api.ts:fetchDailySheet emsali
// BİREBİR (cross-feature import YOK, sorgu yerelde kopyalanır).
export async function fetchBultenSinifCocuklari(orgId: string, classId: string): Promise<BultenSinifCocukRow[]> {
  const { data, error } = await supabase
    .from('children')
    .select('id,first_name,last_name')
    .eq('organization_id', orgId)
    .eq('class_id', classId)
    .is('deleted_at', null)
    .in('status', ['active', 'on_leave'])
    .order('first_name');
  if (error) throw new Error(error.message);
  return (data as BultenSinifCocukQueryRow[]).map((row) => ({
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
  }));
}

// ════════════════════════════════════════════════════════════════════
// (d) Personel yazma.
// ════════════════════════════════════════════════════════════════════

export async function saveBulletin(orgId: string, input: BultenInput): Promise<string> {
  // Task 3 M-4 (kart §3.2) — RPC, `note` trim sonrası boş olan bir
  // `childNotes` öğesinin çocuğunun sınıf üyeliğini DOĞRULAMAZ (yalnız
  // yazılacak, yani boş-olmayan notlu çocuklar için üyelik kapısı işler,
  // 20260815130000_g23_bulten_rpc.sql:360-368). Zod bu varsayıma DAYANAMAZ — bu yüzden RPC'ye
  // göndermeden ÖNCE boş/whitespace notlar SÜZÜLÜR. Bu, silme semantiğini
  // DEĞİŞTİRMEZ: tam-liste semantiğinde "gönderilmeyen not" = "silinen
  // not", RPC'de boş-notlu öğe de zaten silmeye düşer (20260815130000_g23_bulten_rpc.sql:335-338) — iki
  // yol AYNI sonucu verir.
  const childNotes = input.childNotes
    .map((n) => ({ childId: n.childId, note: n.note.trim() }))
    .filter((n) => n.note !== '');

  const payload = {
    organizationId: orgId,
    ...(input.id ? { id: input.id } : {}),
    classId: input.classId,
    bulletinDate: input.bulletinDate,
    title: input.title.trim(),
    content: input.content,
    // ⛔ HER ZAMAN gönderilir — kart §3.1 (Task 3 M-2), koşullu spread
    // (`...(x ? {childNotes:x} : {})`) YASAK. Bu anahtar gönderilmezse RPC
    // `coalesce(p->'childNotes', '[]'::jsonb)` ile boş diziye düşer ve
    // TAM-LİSTE semantiği gereği bültenin TÜM `bulletin_child_notes`
    // satırlarını SİLER — boş diziyse bile `childNotes: []` AÇIKÇA gider.
    childNotes,
  };

  const { data, error } = await supabase.rpc('save_daily_bulletin', { p: payload });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function publishBulletin(orgId: string, id: string): Promise<void> {
  const { error } = await supabase.rpc('publish_bulletin', { p_organization_id: orgId, p_id: id });
  if (error) throw new Error(error.message);
}

export async function deleteBulletin(orgId: string, id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_bulletin', { p_organization_id: orgId, p_id: id });
  if (error) throw new Error(error.message);
}

// ════════════════════════════════════════════════════════════════════
// (f) "Güncellendi" türetimi (karar b) — SAF yardımcı.
// ════════════════════════════════════════════════════════════════════

// `updated_at > published_at` → veli kartında nötr "Güncellendi" rozeti.
// ISO timestamptz metinleri sözlüksel sıralamada KRONOLOJİKTİR (drivers.ts
// contractEnd refine yorumundaki AYNI ilke, leave/api.ts'teki "Türetilmiş SAF yardımcılar" bölümünün "new
// Date() KULLANILMAZ" disiplini) — string karşılaştırma yeterli, ekstra bir
// Date ayrıştırması gerekmez. Yayım anında rozet çıkmaz (`updated_at =
// published_at`, aynı transaction).
export function guncellendiMi(bulletin: Pick<BulletinRow, 'status' | 'publishedAt' | 'updatedAt'>): boolean {
  return bulletin.status === 'published' && bulletin.publishedAt !== null && bulletin.updatedAt > bulletin.publishedAt;
}

// ════════════════════════════════════════════════════════════════════
// (g) Tarih yardımcıları — YEREL KOPYA (cross-feature import YOK,
// drivers/api.ts'teki "Saf fonksiyonlar — features-nötr kuralı" başlığının gerekçesi AYNEN: her feature kendi
// bugunTarihIstanbul'unu taşır, features-nötr kuralı).
// ════════════════════════════════════════════════════════════════════

// drivers/api.ts'teki `bugunTarihIstanbul` BİREBİR — Europe/Istanbul takvim günü (TR DST
// uygulamadığından sabit UTC+3).
export function bugunTarihIstanbul(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

// "Dünü kopyala" (karar d) için — bir önceki takvim gününü ISO 'YYYY-AA-GG'
// olarak döner. `new Date(isoString)` YASAK (date-utils.ts başlık uyarısı:
// ISO girdisini UTC'ye yorumlar, yerel saat dilimine göre bir gün kayabilir)
// — bunun yerine parçalardan `Date.UTC` ile hesaplanır ve UTC parçalarından
// yeniden biçimlenir (yerel saat dilimi HİÇ devreye girmez, leave/api.ts'in
// "ISO parçalarından kur/karşılaştır" disiplini AYNEN).
export function oncekiGun(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const ms = Date.UTC(year, month - 1, day) - 86_400_000;
  const d = new Date(ms);
  const yyyy = String(d.getUTCFullYear()).padStart(4, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// ════════════════════════════════════════════════════════════════════
// (h) Fotoğraf zinciri — EF sözleşmesi (manage-bulletin-photos/index.ts +
// task-4-report.md §3).
// ════════════════════════════════════════════════════════════════════

// EF'in (manage-bulletin-photos/index.ts) CONTENT_TYPE_MAP aynası — yalnız GÖRSEL, video
// dalı YOK (bu bir bülten FOTOĞRAFI zinciridir, karar g/l).
export const BULLETIN_PHOTO_ACCEPT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
// Bucket file_size_limit aynası (20260815120000_g23_bulten_sema.sql:410).
export const BULLETIN_PHOTO_MAX_BYTES = 10 * 1024 * 1024;
const BULLETIN_PHOTO_BUCKET = 'bulletin-photos';
// İndirme adı uzantı beyaz listesi (Task 4 M-3 güvenli-inşa hükmü, kart §3.3).
const BULLETIN_PHOTO_EXT = ['jpg', 'png', 'webp'] as const;

// riza_yok EF gövdesindeki `missing_child_ids`'i taşıyan özel hata sınıfı.
export class BultenRizaHatasi extends Error {
  readonly missingChildIds: string[];

  constructor(missingChildIds: string[]) {
    super('riza_yok'); // message TAM literal — mapBulletinError'ı BOZMAZ.
    this.name = 'BultenRizaHatasi';
    this.missingChildIds = missingChildIds;
  }
}

// features/shared/edge-error.ts'in YEREL varyantı — `edgeErrorCode` YENİDEN
// KULLANILAMAZ çünkü `Response` gövdesi YALNIZ BİR KEZ okunabilir ve burada
// koda EK OLARAK `missing_child_ids` de gerekiyor; `edge-error.ts`
// DEĞİŞTİRİLMEZ (diğer feature'lar onu paylaşıyor). Bu okuyucu,
// `manage-bulletin-photos`'a yapılan TÜM invoke'larda kullanılır.
async function bultenEdgeHatasi(error: unknown): Promise<Error> {
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = (await ctx.json()) as { error?: string; missing_child_ids?: string[] };
      if (body.error === 'riza_yok') return new BultenRizaHatasi(body.missing_child_ids ?? []);
      if (body.error) return new Error(body.error);
    } catch {
      /* gövde json değilse aşağıya düş */
    }
  }
  return new Error('bilinmeyen');
}

export async function fetchBulletinPhotos(orgId: string, bulletinId: string): Promise<BulletinPhotoRow[]> {
  const { data, error } = await supabase
    .from('bulletin_photos')
    .select(BULLETIN_PHOTO_SELECT)
    .eq('organization_id', orgId)
    .eq('bulletin_id', bulletinId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as BulletinPhotoQueryRow[]).map(toBulletinPhotoRow);
}

// sign-view EF aksiyonu — media/api.ts:signView'ın `download` parametreli
// hâli. Boş dizi EF'e HİÇ GİTMEZ (media emsali — gereksiz ağ turu atlanmaz).
export async function signBulletinPhotos(
  orgId: string,
  ids: string[],
  download?: string,
): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const { data, error } = await supabase.functions.invoke('manage-bulletin-photos', {
    body: { action: 'sign-view', organization_id: orgId, ids, ...(download !== undefined ? { download } : {}) },
  });
  if (error) throw await bultenEdgeHatasi(error);
  return (data as { urls: Record<string, string> }).urls;
}

export interface BulletinPhotoWithUrl extends BulletinPhotoRow {
  // sign-view HENÜZ dönmediyse ya da o id için imza başarısız olduysa null.
  url: string | null;
}

export interface BultenFotograflariResult {
  items: BulletinPhotoWithUrl[];
  isPending: boolean;
  isError: boolean;
  refetch: () => void;
}

// media/api.ts:useMedyaListesi BİREBİR uyarlaması — liste sorgusu
// + ikinci adımda tek sign-view çağrısıyla URL map birleşimi + birleşik
// isPending/isError.
export function useBultenFotograflari(orgId: string, bulletinId: string): BultenFotograflariResult {
  const listQuery = useQuery({
    queryKey: bulletinKeys.photos(orgId, bulletinId),
    queryFn: () => fetchBulletinPhotos(orgId, bulletinId),
    enabled: Boolean(orgId) && Boolean(bulletinId),
  });

  const ids = useMemo(() => (listQuery.data ?? []).map((item) => item.id), [listQuery.data]);

  const signQuery = useQuery({
    queryKey: bulletinKeys.signView(orgId, ids),
    queryFn: () => signBulletinPhotos(orgId, ids),
    enabled: listQuery.isSuccess && ids.length > 0,
  });

  const items = useMemo<BulletinPhotoWithUrl[]>(() => {
    const urls = signQuery.data ?? {};
    return (listQuery.data ?? []).map((item) => ({ ...item, url: urls[item.id] ?? null }));
  }, [listQuery.data, signQuery.data]);

  // Liste boşsa signQuery hiç `enabled` olmaz — bu durumda "yükleniyor"
  // tamamen listQuery'nin kendi isPending'iyle belirlenir.
  const isPending = listQuery.isPending || (listQuery.isSuccess && ids.length > 0 && signQuery.isPending);
  const isError = listQuery.isError || signQuery.isError;

  return {
    items,
    isPending,
    isError,
    refetch: () => {
      void listQuery.refetch();
    },
  };
}

interface BulletinRequestUploadResponse {
  path: string;
  token: string;
  upload_sig: string;
}

// 3 adımlı yükleme (media/api.ts'teki `yukle` kalıbı): request-upload →
// uploadToSignedUrl → finalize.
export async function yukleBultenFotografi(orgId: string, bulletinId: string, dosya: File): Promise<string> {
  // İstemci ön-kontrolü — EF zaten AYNI beyaz listeyle reddeder
  // (manage-bulletin-photos/index.ts'teki "Kapı 3: girdi" bloğu), ama burada bilinmeyen bir tür/aşırı boyut için hiç
  // ağ turu ATILMAZ.
  if (!BULLETIN_PHOTO_ACCEPT_TYPES.includes(dosya.type)) throw new Error('gecersiz_girdi');
  if (dosya.size > BULLETIN_PHOTO_MAX_BYTES) throw new Error('gecersiz_girdi');

  const { data: reqData, error: reqError } = await supabase.functions.invoke('manage-bulletin-photos', {
    body: {
      action: 'request-upload',
      organization_id: orgId,
      bulletin_id: bulletinId,
      content_type: dosya.type,
      size_bytes: dosya.size,
    },
  });
  if (reqError) throw await bultenEdgeHatasi(reqError);
  const { path, token, upload_sig: uploadSig } = reqData as BulletinRequestUploadResponse;

  const { error: uploadError } = await supabase.storage
    .from(BULLETIN_PHOTO_BUCKET)
    .uploadToSignedUrl(path, token, dosya);
  if (uploadError) throw new Error(uploadError.message || 'bilinmeyen');

  // finalize girdisi YALNIZ {action, path, upload_sig} — organization_id/
  // bulletin_id EF tarafından path'ten TÜRETİLİR (istemci beyanı KABUL
  // EDİLMEZ, task-4-report §3); `content_type` de GÖNDERİLMEZ
  // (`bulletin_photos`'ta bu kolon yok).
  const { data: finData, error: finError } = await supabase.functions.invoke('manage-bulletin-photos', {
    body: { action: 'finalize', path, upload_sig: uploadSig },
  });
  if (finError) throw await bultenEdgeHatasi(finError);
  return (finData as { id: string }).id;
}

export async function silBultenFotografi(orgId: string, id: string): Promise<void> {
  const { error } = await supabase.functions.invoke('manage-bulletin-photos', {
    body: { action: 'delete', organization_id: orgId, id },
  });
  if (error) throw await bultenEdgeHatasi(error);
}

// Kart §3.3 (Task 4 M-3) hükmü.
export async function indirBultenFotografi(
  orgId: string,
  foto: { id: string; storagePath: string },
  bulletinDate: string,
  sira: number,
): Promise<string | null> {
  // GÜVENLİ-İNŞA: ad TAMAMEN yapısaldır — kullanıcı girdisi (başlık/çocuk
  // adı/dosya adı) HİÇ KARIŞMAZ. bulletinDate DB'nin `date` kolonundan
  // gelir ('YYYY-AA-GG'), sira bir sayıdır, uzantı beyaz listeden seçilir
  // (storage path'in son ekiyle eşleşen; eşleşme yoksa 'jpg') → üretilen ad
  // /^[a-z0-9-]+\.(jpg|png|webp)$/ kalıbındadır ve `& # ? +` karakterleri
  // YAPISAL OLARAK İMKÂNSIZDIR (Content-Disposition başlık enjeksiyonu
  // kapalı — EF biçim kapısı bu dört karakteri KAÇIRMIYORDU).
  const uzanti = BULLETIN_PHOTO_EXT.find((u) => foto.storagePath.toLowerCase().endsWith(`.${u}`)) ?? 'jpg';
  const ad = `gunluk-akis-${bulletinDate}-${sira}.${uzanti}`;
  const urls = await signBulletinPhotos(orgId, [foto.id], ad); // TEK id — EF sözleşmesi (download TÜM id'lere uygulanır).
  return urls[foto.id] ?? null;
}

// ════════════════════════════════════════════════════════════════════
// (i) Rıza boşlukları.
// ════════════════════════════════════════════════════════════════════

export async function fetchMissingPhotoConsents(orgId: string, classId: string): Promise<string[]> {
  // Rıza kaynağı `consents` tablosudur, `children.photo_consent` DEĞİL
  // (karar g). Bu sorgu yalnız UI ön-uyarısıdır — gerçek kapı EF'te
  // (request-upload/finalize'in İKİSİ de aynı roster-geneli kontrolü
  // uygular, kapı-tekrarı doktrini).
  const { data, error } = await supabase.rpc('get_missing_photo_consents', {
    p_organization_id: orgId,
    p_class_id: classId,
  });
  if (error) throw new Error(error.message);
  return (data as string[] | null) ?? [];
}

// ════════════════════════════════════════════════════════════════════
// (j) Ayarlar.
// ════════════════════════════════════════════════════════════════════

// Bu sorgu Günlük Akış ekranında ve ayar sayfasında çağrılır; okuma kapısı
// SELECT RLS'idir.
export async function fetchBulletinSettings(orgId: string): Promise<BulletinSettingsRow> {
  const { data, error } = await supabase
    .from('bulletin_settings')
    .select(BULLETIN_SETTINGS_SELECT)
    .eq('organization_id', orgId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) {
    // Satır YOKSA altı bayrak da `true` olan varsayılan nesne döner —
    // tablo DB varsayılanı `default true`'dur
    // (20260815120000_g23_bulten_sema.sql:318-323); satır yalnız İLK `save_bulletin_settings`
    // çağrısında oluşur.
    return {
      bolumEtkinlikler: true,
      bolumBeslenme: true,
      bolumUyku: true,
      bolumRuhHali: true,
      bolumYarinNotlari: true,
      bolumFotograflar: true,
    };
  }
  return toBulletinSettingsRow(data as BulletinSettingsQueryRow);
}

export async function saveBulletinSettings(orgId: string, input: BulletinSettingsInput): Promise<void> {
  // Altı bayrak da AÇIKÇA gider (PUT sözleşmesi) — input `bulletinSettingsSchema`'dan
  // geçmiş olduğundan hepsi zaten zorunlu.
  const { error } = await supabase.rpc('save_bulletin_settings', {
    p: { organizationId: orgId, ...input },
  });
  if (error) throw new Error(error.message);
}
