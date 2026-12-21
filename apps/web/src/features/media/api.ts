import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { edgeErrorCode } from '../shared/edge-error';

// features/media/api.ts — Dalga 2 (iletişim) Görev 8: /gallery (Galeri)
// sayfasının (yükleme kartı + sınıf galerisi) supabase/EF katmanı; tüketicisi
// components/{galeri-sekmesi,medya-yukleme-karti}.tsx. Sözleşme kaynağı `supabase/functions/manage-media/index.ts` (Görev 7'de
// sertleştirildi — HMAC upload_sig, finalize'de content_type'ın uzantıdan
// türetilmesi, rıza/beyan kapısının İKİ AKSİYONDA da tekrarı) — burada
// YALNIZ TÜKETİLİR:
//   - okuma: media_items doğrudan PostgREST (RLS owner/admin'e org-tümünü
//     açar — 20260805120000_medya_sema.sql; öğretmen ve veli dalları
//     Y5-2 / Y5-3'te kalktı) + `sign-view`
//     EF aksiyonu (1 saatlik imzalı görüntüleme URL'i — storage.objects'e
//     HİÇBİR istemci policy'si yok, migration başlığı AYNEN: "SELECT policy'si
//     bile eklenmez").
//   - yazma: `request-upload` → `uploadToSignedUrl` (supabase-js) → `finalize`
//     üç adımlı akış (`yukle`) + `delete` aksiyonu (`sil`) — TÜMÜ manage-media
//     EF'inden; media_items'a HİÇBİR doğrudan insert/update/delete YOK (grant
//     hiç verilmedi, migration başlığı).

export const mediaKeys = {
  list: (orgId: string, classId: string) => ['org', orgId, 'media', classId] as const,
  // "Sırala" kalıbı — ids
  // dizisi listQuery'nin her yeniden-render'ında YENİ bir referans olsa da
  // (useMemo içeriği aynıysa) sıralanmış değerler AYNI kalır, gereksiz bir
  // yeniden-imzalama turu TETİKLENMEZ (sign-view URL'leri zaten 1 saat geçerli).
  signView: (orgId: string, ids: string[]) => ['org', orgId, 'media-sign-view', [...ids].sort()] as const,
  // Aşağıdaki iki anahtar galeri bileşenlerinin sınıf/öğrenci Select
  // seçenekleridir — teknik-mimari §9.5 "feature'lar birbirine İTHAL ETMEZ"
  // ilkesi classes/children api'lerinden ödünç almayı ENGELLEDİĞİNDEN
  // burada, kendi hafif kopyalarıyla yaşarlar.
  // kampus — G20 Faz 5A: opsiyonel SON parça, koşullu atlama.
  classOptions: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'media-class-options'] as const)
      : (['org', orgId, 'media-class-options', kampus] as const),
  classChildren: (orgId: string, classId: string) => ['org', orgId, 'media-class-children', classId] as const,
};

export type MediaContentType = 'image' | 'video';

export interface MediaItemRow {
  id: string;
  classId: string;
  uploadedBy: string;
  title: string;
  description: string | null;
  targetChildId: string | null;
  storagePath: string;
  contentType: MediaContentType;
  kvkkMasked: boolean;
  createdAt: string;
}

interface MediaItemQueryRow {
  id: string;
  class_id: string;
  uploaded_by: string;
  title: string;
  description: string | null;
  target_child_id: string | null;
  storage_path: string;
  content_type: MediaContentType;
  kvkk_masked: boolean;
  created_at: string;
}

const MEDIA_ITEM_SELECT =
  'id,class_id,uploaded_by,title,description,target_child_id,storage_path,content_type,kvkk_masked,created_at';

function toMediaItemRow(row: MediaItemQueryRow): MediaItemRow {
  return {
    id: row.id,
    classId: row.class_id,
    uploadedBy: row.uploaded_by,
    title: row.title,
    description: row.description,
    targetChildId: row.target_child_id,
    storagePath: row.storage_path,
    contentType: row.content_type,
    kvkkMasked: row.kvkk_masked,
    createdAt: row.created_at,
  };
}

// En yeni önce — messages/reports'un "son paylaşım üstte" emsaliyle AYNI
// makul varsayılan (kaynak TeacherMediaGallery sıralama BELİRTMİYORDU).
export async function fetchMediaItems(orgId: string, classId: string): Promise<MediaItemRow[]> {
  const { data, error } = await supabase
    .from('media_items')
    .select(MEDIA_ITEM_SELECT)
    .eq('organization_id', orgId)
    .eq('class_id', classId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as MediaItemQueryRow[]).map(toMediaItemRow);
}

// sign-view EF aksiyonu — RLS'ten geçmiş id'ler için 1 saatlik imzalı
// görüntüleme URL'i döner. Boş dizi EF'e HİÇ GİTMEZ (EF zaten gecersiz_girdi
// döndürürdü, ama burada gereksiz bir ağ turu da atlanır).
export async function signView(orgId: string, ids: string[]): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const { data, error } = await supabase.functions.invoke('manage-media', {
    body: { action: 'sign-view', organization_id: orgId, ids },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { urls: Record<string, string> }).urls;
}

export interface MediaItemWithUrl extends MediaItemRow {
  // sign-view HENÜZ dönmediyse ya da o id için imza başarısız olduysa (EF'in
  // "tek imza hatası tüm isteği düşürmez" davranışı, index.ts handleSignView
  // yorumu) null.
  url: string | null;
}

export interface MedyaListesiResult {
  items: MediaItemWithUrl[];
  isPending: boolean;
  isError: boolean;
  refetch: () => void;
}

// Liste sorgusu meta'yı çeker, ikinci adımda tek sign-view çağrısıyla URL
// map kurulur. §10.2'nin "hook" istisnası: normalde kullanılan
// düz fonksiyon + rotanın kendi useQuery'si kalıbı burada YETERSİZ kalır
// çünkü sonuç İKİ bağımlı sorgunun (liste → id'ler → sign-view) istemci
// tarafı BİRLEŞİMİDİR.
export function useMedyaListesi(orgId: string, classId: string): MedyaListesiResult {
  const listQuery = useQuery({
    queryKey: mediaKeys.list(orgId, classId),
    queryFn: () => fetchMediaItems(orgId, classId),
    enabled: Boolean(orgId) && Boolean(classId),
  });

  const ids = useMemo(() => (listQuery.data ?? []).map((item) => item.id), [listQuery.data]);

  const signQuery = useQuery({
    queryKey: mediaKeys.signView(orgId, ids),
    queryFn: () => signView(orgId, ids),
    enabled: listQuery.isSuccess && ids.length > 0,
  });

  const items = useMemo<MediaItemWithUrl[]>(() => {
    const urls = signQuery.data ?? {};
    return (listQuery.data ?? []).map((item) => ({ ...item, url: urls[item.id] ?? null }));
  }, [listQuery.data, signQuery.data]);

  // Liste boşsa signQuery hiç `enabled` olmaz (ids.length===0) — bu durumda
  // "yükleniyor" tamamen listQuery'nin kendi isPending'iyle belirlenir; liste
  // doluysa URL haritası gelene kadar da beklenir (kırık img/video src flaşı
  // önlenir, çağıranlar tek bir birleşik durum okur).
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

// ── Yükleme akışı (request-upload → uploadToSignedUrl → finalize) ─────────

// manage-media EF'inin CONTENT_TYPE_MAP'inin İSTEMCİ AYNASI (index.ts'teki
// aynı adlı sabit) — yalnız finalize'in beklediği normalize 'image'/'video' türünü
// üretmek için (finalize'e ham mime GÖNDERİLMEZ, EF onu 'gecersiz_girdi'
// sayar — handleFinalize'ın içerik türü kontrolü). FileTrigger'ın `accept` listesi de
// BURADAN türetilir (MEDIA_ACCEPT_TYPES) — iki taraf birbirinden KOPMAZ.
const CONTENT_TYPE_MAP: Record<string, MediaContentType> = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'video/mp4': 'video',
  'video/webm': 'video',
};

export const MEDIA_ACCEPT_TYPES = Object.keys(CONTENT_TYPE_MAP);

interface RequestUploadResponse {
  path: string;
  token: string;
  upload_sig: string;
}

// dosya/hedef/beyan/kvkkMasked/baslik/aciklama sırası brief'in "Interfaces"
// listesiyle AYNEN — orgId/classId çağıranın her zaman elinde olan bağlam
// olduğundan başa eklendi. `hedef`: null → sınıf-geneli, dolu uuid → tek-öğrenci-özel
// (EF'in target_child_id semantiği AYNEN — ayrı bir 'tumSinif'/'tekOgrenci'
// birlik tipi BURADA İSTENMEZ, çağıran UI'ın kendi state'i).
export async function yukle(
  orgId: string,
  classId: string,
  dosya: File,
  hedef: string | null,
  beyan: boolean,
  kvkkMasked: boolean,
  baslik: string,
  aciklama: string | null,
): Promise<string> {
  const kind = CONTENT_TYPE_MAP[dosya.type];
  // İstemci ön-kontrolü — EF zaten AYNI haritayla reddeder (handleRequestUpload'ın
  // content-type beyaz listesi), ama burada bilinmeyen bir tür için hiç ağ turu ATILMAZ.
  if (!kind) throw new Error('gecersiz_girdi');

  const { data: reqData, error: reqError } = await supabase.functions.invoke('manage-media', {
    body: {
      action: 'request-upload',
      organization_id: orgId,
      class_id: classId,
      content_type: dosya.type,
      size_bytes: dosya.size,
      target_child_id: hedef,
      declaration: beyan,
    },
  });
  if (reqError) throw new Error(await edgeErrorCode(reqError));
  const { path, token, upload_sig: uploadSig } = reqData as RequestUploadResponse;

  // Brief AYNEN — imzalı yükleme PUT'u supabase-js'in kendi yardımcısıyla.
  const { error: uploadError } = await supabase.storage.from('class-media').uploadToSignedUrl(path, token, dosya);
  if (uploadError) throw new Error(uploadError.message || 'bilinmeyen');

  const { data: finData, error: finError } = await supabase.functions.invoke('manage-media', {
    body: {
      action: 'finalize',
      organization_id: orgId,
      class_id: classId,
      storage_path: path,
      upload_sig: uploadSig,
      content_type: kind,
      title: baslik,
      description: aciklama,
      target_child_id: hedef,
      declaration: beyan,
      kvkk_masked: kvkkMasked,
    },
  });
  if (finError) throw new Error(await edgeErrorCode(finError));
  return (finData as { id: string }).id;
}

export async function sil(orgId: string, id: string): Promise<void> {
  const { error } = await supabase.functions.invoke('manage-media', {
    body: { action: 'delete', organization_id: orgId, id },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

// ── Yükleme kartının "hedef" seçenekleri (sınıf/öğrenci) ───────────────────

export interface ClassOption {
  id: string;
  name: string;
}

// Öğretmenin galeri sekmesindeki sınıf Select'i — classes_select RLS'i
// (attendance/api.ts:fetchDailySheet başlığındaki AYNI gerekçe) teacher'ı
// KENDİ sınıflarına daraltır, owner/admin org-tümünü görür; ekstra rol
// dallanması İSTEMCİDE GEREKMEZ. classes/api.ts:fetchClasses'ın TAM
// ClassSummary'sini (öğretmen/çocuk sayısı embed'i) İSTEMEZ — bu yüzden o
// dosyadan İTHAL ETMEK YERİNE (§9.5) kendi hafif {id,name} kopyası.
export async function fetchClassOptions(orgId: string, locationId?: string): Promise<ClassOption[]> {
  let query = supabase.from('classes').select('id,name').eq('organization_id', orgId).is('deleted_at', null);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { data, error } = await query.order('name');
  if (error) throw new Error(error.message);
  return data as ClassOption[];
}

export interface ClassChildOption {
  id: string;
  firstName: string;
  lastName: string;
}

// "tek öğrenci" hedef Select'i — attendance/api.ts:fetchDailySheet'in
// children sorgusuyla AYNI filtre seti (silinmiş/mezun/ayrılmış hariç, ad asc).
export async function fetchClassChildren(orgId: string, classId: string): Promise<ClassChildOption[]> {
  const { data, error } = await supabase
    .from('children')
    .select('id,first_name,last_name')
    .eq('organization_id', orgId)
    .eq('class_id', classId)
    .is('deleted_at', null)
    .in('status', ['active', 'on_leave'])
    .order('first_name');
  if (error) throw new Error(error.message);
  return (data as { id: string; first_name: string; last_name: string }[]).map((row) => ({
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
  }));
}
