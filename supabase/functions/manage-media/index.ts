// Medya galerisi Edge Function'ı (teknik-mimari.md/spec docs/superpowers/
// specs/2026-08-05-dalga-2-iletisim-design.md §3, Dalga 2 Görev 7 brief'i).
// media_items YAZMA policy'si HİÇ YOK (20260805120000_medya_sema.sql) —
// tüm iş kuralı (rol + rıza/beyan girdisi = İKİ KAPI, her yazma
// aksiyonunda) BURADA yürütülür; class-media bucket'ına da istemciden HİÇBİR
// storage policy açılmadığından yükleme/görüntüleme TAMAMEN bu EF'in
// service_role client'ından geçer (signed-upload token / signed-view URL).
//
// Kalıp: manage-fees/manage-lottery iskeleti (CORS/json/dış catch + hata
// günlüğü, Aşama 13 Görev 5 §8.8) + silinen yazı taslağı programının DOĞRUDAN
// (RPC'ye delege ETMEYEN) kapı sırası (rol → girdi, userClient ile
// organization_members sorgusu — org-wide SELECT açık).
//
// GÜVENLİK NOTU (brief'in Adım 2 metninin ÖTESİNDE, bilinçli sertleştirme):
// `request-upload`'ın rıza/beyan kapısı yalnız İMZALI-YÜKLEME TOKEN'INI
// üretmeden önce çalışır — bu karar token'a KRİPTOGRAFİK OLARAK BAĞLI
// DEĞİLDİR (yalnız `storage_path`'in org/class ÖNEKİ bağlıdır, aşağıdaki
// `finalize`'deki önek kontrolüne bkz.). Bu yüzden `target_child_id`/
// `declaration` kapısı `finalize`'de de (kalıcı satır yazılmadan hemen önce)
// TEKRAR uygulanır — aksi halde bir owner/admin sınıf-geneli beyanla
// (rıza GEREKTİRMEYEN) bir dosya yükleyip finalize çağrısında yalnız
// `target_child_id`'yi rızası OLMAYAN bir çocuğa değiştirerek KVKK kapısını
// bypass edebilirdi. Mantık `assertConsentOrDeclaration`'da TEK yerde yaşar,
// iki aksiyon da onu çağırır.
//
// DÜZELTME TURU 1 (görev incelemesi) — üç ek sertleştirme:
//  1) `finalize` artık `request-upload`'daki AYNI sınıf-sahiplik kapısını
//     (classExistsInOrg; Y5-3'e dek teacher ise sınıf-sahipliği de) AÇIKÇA tekrarlar —
//     önceki taslak yalnız storage_path'in org/class önekine ÖRTÜK güveniyordu.
//  2) `upload_sig` — request-upload, döndürdüğü path'i ÇAĞIRAN kullanıcının
//     id'siyle HMAC'ler (bkz. `signUploadPath`); finalize bu imzayı KENDİ
//     çağıranının id'siyle yeniden hesaplayıp karşılaştırır. Bu OLMADAN aynı
//     sınıftaki başka bir öğretmen, bir meslektaşının aldığı path'i kendi
//     adına finalize edip `uploaded_by`/audit atfını saptırabilirdi (path'in
//     kendisi tahmin edilemez bir UUID taşısa da, path'i BİLEN herkes onu
//     finalize edebiliyordu — path bilgisi ile "bu path'i BEN istedim" iddiası
//     ARASINDA hiçbir bağ yoktu). HMAC anahtarı `SUPABASE_SERVICE_ROLE_KEY`'den
//     türetilir (yeni bir ortam değişkeni EKLENMEDİ — o bir 🔒 kullanıcı adımı
//     olurdu).
//  3) `finalize`'deki `content_type` artık istemci BEYANI değil, `storage_path`
//     uzantısından (`EXT_TO_KIND`, `CONTENT_TYPE_MAP`'in tersi) TÜRETİLİR.
//  4) G57 Görev B2 (G23 §7 #21) — mükerrer finalize idempotent: kontrol
//     rol/sınıf-sahiplik kapılarından HEMEN SONRA, rıza/beyan
//     (assertConsentOrDeclaration) + nesne-var-mı (list) + magic-byte
//     kapılarından ÖNCE çalışır — bu üç kapı reddedince nesneyi SİLER; satır
//     ZATEN varken silmek CANLI nesneyi öldürüp yetim satır bırakırdı. Rıza/
//     beyan kapısının finalize'da TEKRAR uygulanma doktrini (yukarıdaki
//     GÜVENLİK NOTU) bozulmaz: idempotent dönüş YENİ satır yazmadığı için
//     kapıyı "atlamış" olmaz, yalnız önceki başarıyı tekrar döndürür.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { hataGunlugeYaz } from '../_shared/hata-gunlugu.ts';
import { magicByteGecerli } from '../_shared/magic-bytes.ts';
import { ROL_KUMELERI, rolGecerli } from '../_shared/roller.ts';
import { resolveRole } from '../_shared/rol.ts';
import { corsUygula } from '../_shared/cors.ts';

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — Access-Control-Allow-Origin BURADAN
// ÇIKARILDI (corsUygula ile eklenir); Access-Control-Allow-Headers BİREBİR.
const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// Hata eşleme — mevcut EF'lerin kodlarıyla ÇELİŞMEYEN aynı statüler
// (manage-lottery'nin `sinif_bulunamadi`si AYNEN yeniden kullanılır).
// `riza_yok` bu projede YENİ bir kod (403 — kimlik doğrulanmış VE yetkili
// ama KVKK rızası eksik; `yetkisiz`ten (401) bilinçli olarak AYRILIR ki
// frontend hata sözlüğü iki durumu farklı metinle gösterebilsin, bkz.
// Görev 8 brief'i "Hata sözlüğü").
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  riza_yok: 403,
  beyan_gerekli: 400,
  sinif_bulunamadi: 404,
  nesne_bulunamadi: 404,
  bulunamadi: 404,
};

function err(code: string): Response {
  return json(ERROR_STATUS[code] ?? 500, { error: code });
}

// _shared/idempotency.ts'teki UUID_PATTERN İLE AYNI desen — küçük sabitler
// EF'ler arasında KOPYALANIR (manage-child-documents emsali, Deno/npm
// paket sınırı nedeniyle ortak bir modülden import YERİNE).
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB (brief AYNEN)
const MAX_SIGN_VIEW_IDS = 100; // savunmacı üst sınır — brief'te belirtilmez

// image/jpeg·png·webp → 'image' · video/mp4·webm → 'video' (brief AYNEN) —
// `media_items.content_type` CHECK'inin İZİN VERDİĞİ İKİ değer bu haritanın
// DEĞERLERİYLE birebir (ham mime DEĞİL, normalize edilmiş tür DB'ye yazılır).
const CONTENT_TYPE_MAP: Record<string, { kind: 'image' | 'video'; ext: string }> = {
  'image/jpeg': { kind: 'image', ext: 'jpg' },
  'image/png': { kind: 'image', ext: 'png' },
  'image/webp': { kind: 'image', ext: 'webp' },
  'video/mp4': { kind: 'video', ext: 'mp4' },
  'video/webm': { kind: 'video', ext: 'webm' },
};

// CONTENT_TYPE_MAP'in TERSİ (uzantı → tür) — düzeltme turu 1, Minor #3:
// finalize'de `content_type`'ı istemci beyanı yerine BUNDAN türetmek için.
const EXT_TO_KIND: Record<string, 'image' | 'video'> = Object.fromEntries(
  Object.values(CONTENT_TYPE_MAP).map(({ ext, kind }) => [ext, kind]),
);

// CONTENT_TYPE_MAP'in TERSİ (uzantı → HAM mime) — v1.1 G5: magic-byte
// kontrolü (`magicByteGecerli`) MAGIC_IMZALAR'ı ham mime ile indeksler
// (EXT_TO_KIND'in döndürdüğü normalize 'image'/'video' DEĞİL).
const EXT_TO_CONTENT_TYPE: Record<string, string> = Object.fromEntries(
  Object.entries(CONTENT_TYPE_MAP).map(([mime, { ext }]) => [ext, mime]),
);

// ════════════════════════════════════════════════════════════════════
// upload_sig — path'i request-upload'ı İSTEYEN kullanıcıya bağlayan HMAC
// (düzeltme turu 1, Important #2 — dosya başındaki GÜVENLİK NOTU'na bkz.).
// Anahtar SUPABASE_SERVICE_ROLE_KEY'den TÜRETİLİR (SHA-256 ile bir alt-
// anahtara indirgenir — ham servis anahtarı hiçbir HMAC girdisinde/İMZADA
// AÇIKÇA yer almaz); modül-seviyesinde ÖNBELLEKLENİR (istek başına yeniden
// türetim gereksiz). Yeni bir ortam değişkeni/secret EKLENMEZ.
// ════════════════════════════════════════════════════════════════════
let cachedHmacKeyPromise: Promise<CryptoKey> | null = null;

function getHmacKey(): Promise<CryptoKey> {
  if (!cachedHmacKeyPromise) {
    cachedHmacKeyPromise = (async () => {
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
      const material = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(`manage-media:upload-sig:v1:${serviceKey}`),
      );
      return crypto.subtle.importKey('raw', material, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    })();
  }
  return cachedHmacKeyPromise;
}

function bytesToHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// path'i (org/class öneki DAHİL — yalnız rastgele uuid parçası DEĞİL, brief
// önerisinin ÜST KÜMESİ) issuer'ın user.id'siyle bağlar. Doğrulama tarafı
// (`verifyUploadPath`) İMZANIN İÇİNE ayrıca bir kullanıcı-id alanı GÖMMEZ —
// çağıranın KENDİ id'siyle aynı hesabı yeniden yapıp karşılaştırır; issuer ≠
// çağıran ise HMAC girdisi farklı olduğundan sonuç (ihmal edilebilir çakışma
// olasılığı dışında) ASLA eşleşmez.
async function signUploadPath(path: string, userId: string): Promise<string> {
  const key = await getHmacKey();
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${path}:${userId}`));
  return bytesToHex(mac);
}

// Sabit-zamanlı karşılaştırma (girdi HER ZAMAN 64 hex karakter — SHA-256
// HMAC çıktısı — ama `providedSig` istemciden geldiğinden uzunluğu ÖNCE
// doğrulanır; erken-dönüş yalnız uzunluk farkında olur, İÇERİK karşılaştırması
// hep sabit-zamanlıdır).
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyUploadPath(path: string, userId: string, providedSig: unknown): Promise<boolean> {
  if (typeof providedSig !== 'string' || providedSig.length === 0) return false;
  const expected = await signUploadPath(path, userId);
  return timingSafeEqual(expected, providedSig);
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

// null/undefined/'' → null (sınıf-geneli); geçerli uuid → o uuid; başka her
// şey → undefined (biçim hatası işareti — çağıran bunu gecersiz_girdi'ye çevirir).
function normalizeTargetChildId(value: unknown): string | null | undefined {
  if (value === null || value === undefined || value === '') return null;
  return isUuid(value) ? value : undefined;
}

async function requireUser(userClient: SupabaseClient): Promise<{ id: string } | null> {
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

// `classes_select` policy'si owner/admin için org-geneli olduğundan (kampüs
// süzgeci dahil) bu fonksiyon "sınıf gerçekten org'da var mı" sorusunu DOĞRU
// yanıtlar. Y5-3 (2026-12-07): öğretmenin sınıf-sahiplik dalı öğretmen
// erişimiyle birlikte kalktı.
async function classExistsInOrg(userClient: SupabaseClient, organizationId: string, classId: string): Promise<boolean> {
  const { data, error } = await userClient
    .from('classes')
    .select('id')
    .eq('id', classId)
    .eq('organization_id', organizationId)
    .maybeSingle();
  return !error && Boolean(data);
}

// Rıza/beyan kapısı — request-upload VE finalize'in İKİSİ tarafından da
// çağrılır (dosya başındaki GÜVENLİK NOTU). target_child_id NULL ise yalnız
// beyan aranır; DOLUYSA çocuğun GERÇEKTEN bu class_id'de olduğu doğrulanır
// (aksi halde `class_id` teacher'ın kendi sınıfı olsa bile target_child_id
// BAŞKA bir sınıfın çocuğuna işaret edebilir — o çocuğun asıl sınıfının
// velisi bu satırı hiç GÖREMEZ ama YANLIŞ sınıfın öğretmeni/velisi görünürlük
// kapsamına GİREBİLİRDİ; bu yüzden org+class eşleşmesi ayrıca doğrulanır) —
// bulunamazsa bilgi sızdırmamak için `yetkisiz` döner, çocuğun VARLIĞI ayrı bir
// koda SIZDIRILMAZ. `consents` tablosunun SELECT RLS'i owner/admin İLE
// SINIRLI (22_consents.sql) — teacher bu satırları client JWT'siyle HİÇ
// GÖREMEZ, bu yüzden rıza sorgusu ZORUNLU olarak `serviceClient` iledir.
async function assertConsentOrDeclaration(
  serviceClient: SupabaseClient,
  organizationId: string,
  classId: string,
  targetChildId: string | null,
  declaration: boolean,
): Promise<string | null> {
  if (targetChildId === null) {
    return declaration === true ? null : 'beyan_gerekli';
  }

  const { data: child, error: childError } = await serviceClient
    .from('children')
    .select('id')
    .eq('id', targetChildId)
    .eq('organization_id', organizationId)
    .eq('class_id', classId)
    .is('deleted_at', null)
    .maybeSingle();
  if (childError) throw childError;
  if (!child) return 'yetkisiz';

  // Kanonik kaynak `consents` tablosu (children.photo_consent yalnız hızlı-
  // erişim KOPYASI, §7.2c) — durum `revoked_at`ten hesaplanır (D1 dersi):
  // consents_tek_acik_uq değişmezi (20260804110000_consents.sql) sayesinde
  // aynı (org,child,photo) dörtlüsü için AÇIK (granted=true, revoked_at is
  // null) EN FAZLA BİR satır olabilir — o satır GEÇERLİ rızanın ta kendisidir.
  const { data: consent, error: consentError } = await serviceClient
    .from('consents')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('subject_type', 'child')
    .eq('subject_id', targetChildId)
    .eq('consent_type', 'photo')
    .eq('granted', true)
    .is('revoked_at', null)
    .maybeSingle();
  if (consentError) throw consentError;
  return consent ? null : 'riza_yok';
}

async function handleRequestUpload(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationId = body.organization_id;
  const classId = body.class_id;
  if (!isUuid(organizationId) || !isUuid(classId)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // ── Kapı 1: rol (owner | admin; Y5-3: öğretmen dalı kalktı) ───────────
  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) return err('yetkisiz');

  if (!(await classExistsInOrg(userClient, organizationId, classId))) return err('sinif_bulunamadi');

  // ── Kapı 3: girdi (boyut + content-type beyaz listesi) ────────────────
  const contentTypeRaw = body.content_type;
  const sizeBytes = body.size_bytes;
  if (typeof contentTypeRaw !== 'string') return err('gecersiz_girdi');
  const mapped = CONTENT_TYPE_MAP[contentTypeRaw];
  if (!mapped) return err('gecersiz_girdi');
  if (typeof sizeBytes !== 'number' || !Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_BYTES) {
    return err('gecersiz_girdi');
  }

  const targetChildId = normalizeTargetChildId(body.target_child_id);
  if (targetChildId === undefined) return err('gecersiz_girdi');
  const declaration = body.declaration === true;

  const gateError = await assertConsentOrDeclaration(serviceClient, organizationId, classId, targetChildId, declaration);
  if (gateError) return err(gateError);

  const path = `${organizationId}/${classId}/${crypto.randomUUID()}.${mapped.ext}`;
  const { data: signed, error: signedError } = await serviceClient.storage.from('class-media').createSignedUploadUrl(path);
  if (signedError || !signed) throw signedError ?? new Error('createSignedUploadUrl bos sonuc dondu');

  // Düzeltme turu 1, Important #2 — `finalize`'in çağıranı = bu isteği yapan
  // kullanıcı garantisi (bkz. signUploadPath başlığı).
  const uploadSig = await signUploadPath(signed.path, user.id);
  return json(200, { path: signed.path, token: signed.token, upload_sig: uploadSig });
}

async function handleFinalize(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationId = body.organization_id;
  const classId = body.class_id;
  const storagePath = body.storage_path;
  const contentType = body.content_type;
  if (!isUuid(organizationId) || !isUuid(classId)) return err('gecersiz_girdi');
  // storage_path'in org/class öneki, request-upload'ın gerçekten ÜRETTİĞİ
  // yolla eşleşmeli — bu, class_id'nin BU çağrıda YALANDAN başka bir sınıfa
  // değiştirilmesini engeller (aşağıdaki "nesne var mı" kontrolüyle BİRLİKTE:
  // yalnız request-upload'ın imzaladığı GERÇEK path'te bir nesne olabilir).
  if (typeof storagePath !== 'string' || !storagePath.startsWith(`${organizationId}/${classId}/`)) {
    return err('gecersiz_girdi');
  }
  if (contentType !== 'image' && contentType !== 'video') return err('gecersiz_girdi');
  // Düzeltme turu 1, Minor #3 — content_type istemci BEYANI yerine dosya
  // uzantısından TÜRETİLİR (dosya başı notu); uyuşmazlıkta gecersiz_girdi.
  const ext = storagePath.slice(storagePath.lastIndexOf('.') + 1).toLowerCase();
  if (EXT_TO_KIND[ext] !== contentType) return err('gecersiz_girdi');

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (title.length < 1 || title.length > 120) return err('gecersiz_girdi');
  const description =
    typeof body.description === 'string' && body.description.trim() !== '' ? body.description : null;

  const targetChildId = normalizeTargetChildId(body.target_child_id);
  if (targetChildId === undefined) return err('gecersiz_girdi');
  const declaration = body.declaration === true;
  const kvkkMasked = body.kvkk_masked === true;

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // Düzeltme turu 1, Important #2 — bu path'i GERÇEKTEN İSTEYEN kullanıcı
  // ile finalize'i ÇAĞIRAN kullanıcı AYNI mı? (dosya başı GÜVENLİK NOTU).
  if (!(await verifyUploadPath(storagePath, user.id, body.upload_sig))) return err('gecersiz_girdi');

  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) return err('yetkisiz');

  // Düzeltme turu 1, Important #1 — request-upload'daki AYNI sınıf-sahiplik
  // kapısı burada AÇIKÇA tekrarlanır (önceki taslak yalnız storage_path'in
  // org/class önekine ÖRTÜK güveniyordu).
  if (!(await classExistsInOrg(userClient, organizationId, classId))) return err('sinif_bulunamadi');

  // G57 Görev B2 (G23 §7 #21) — İDEMPOTENT finalize, kimlik/imza/rol/sahiplik
  // kapılarından SONRA ama nesneye DOKUNAN ya da nesnenin GÜNCEL
  // durumunu ölçen kapılardan (rıza/beyan, nesne-var-mı list, magic-byte)
  // ÖNCE çalışır: bu storage_path için satır ZATEN varsa nesne ilk finalize
  // anında zaten doğrulanmıştı — sonradan değişen koşullar (rıza geri
  // çekilmiş, path'e farklı bir nesne yüklenmiş) finalize'ın değil ayrı
  // süreçlerin (rıza geri çekme akışı / delete aksiyonu) işidir. Bu üç kapı
  // reddedince nesneyi SİLER (magic-byte kapısındaki remove+err kalıbı) —
  // satır ZATEN varken silmek CANLI nesneyi öldürüp yetim satır bırakırdı;
  // idempotent dönüş nesneye de satıra da DOKUNMAZ, önceki başarıyı döndürür
  // (idempotent finalize kalıbı). Sorgu serviceClient ile (RLS'e tabi
  // değil) ve org+path'e daraltılmış — yalnız id sızar, o da çağıranın kendi
  // finalize'ı.
  const { data: mevcut, error: mevcutError } = await serviceClient
    .from('media_items')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('storage_path', storagePath)
    .maybeSingle();
  if (mevcutError) throw mevcutError;
  if (mevcut) return json(200, { id: mevcut.id as string });

  // Dosya başındaki GÜVENLİK NOTU — rıza/beyan kapısı BURADA TEKRAR uygulanır.
  // İdempotent dönüş (yukarıda) YENİ satır yazmadığı için bu kapıyı atlamış
  // sayılmaz: hiçbir yeni yazma/bypass riski yoktur, yalnız önceki başarı
  // tekrar döner — doktrin geçerliliğini korur.
  const gateError = await assertConsentOrDeclaration(serviceClient, organizationId, classId, targetChildId, declaration);
  if (gateError) return err(gateError);

  // Nesne var mı? (`list` + `search` — brief'in önerdiği iki seçenekten biri).
  const lastSlash = storagePath.lastIndexOf('/');
  const folder = storagePath.slice(0, lastSlash);
  const filename = storagePath.slice(lastSlash + 1);
  const { data: files, error: listError } = await serviceClient.storage.from('class-media').list(folder, { search: filename });
  if (listError) throw listError;
  const exists = (files ?? []).some((f) => f.name === filename);
  if (!exists) return err('nesne_bulunamadi');

  // v1.1 G5 — magic-byte imza kapısı: content_type/uzantı beyanı (yukarıda
  // zaten EXT_TO_KIND ile doğrulandı) yeterli DEĞİLDİR; nesnenin GERÇEK ilk
  // baytları ham mime imzasıyla karşılaştırılır. Uyuşmazlıkta nesne SİLİNİR
  // (yarım/sahte dosya kalıcı KALMAZ — handleDelete'in remove kalıbı AYNEN).
  const rawContentType = EXT_TO_CONTENT_TYPE[ext];
  if (!rawContentType || !(await magicByteGecerli(serviceClient, 'class-media', storagePath, rawContentType))) {
    await serviceClient.storage.from('class-media').remove([storagePath]);
    return err('gecersiz_girdi');
  }

  // v1.1 Görev 6 — media_items insert + audit_log insert artık TEK atomik
  // DEFINER RPC'de (finalize_media_row, 20260807140000_media_db_cifti.sql):
  // önceki iki-ayrı-round-trip biçimi EF ikinci adımdan ÖNCE çökerse/ağ
  // koparsa satırı VAR ama audit izini YOK bırakabiliyordu — RPC ikisini TEK
  // transaction'a taşıdığından bu artık YAPISAL OLARAK imkansız. RPC
  // hatasında storage nesnesi TELAFİ SİLİNİR (magic-byte kapısındaki
  // remove+err kalıbı İLE AYNI ilke — yarım/yetim yükleme kalıcı KALMAZ),
  // ardından mevcut hata dönüş kalıbıyla (throw → dış catch → hata günlüğü +
  // 500) devam edilir.
  const { data: mediaId, error: rpcError } = await serviceClient.rpc('finalize_media_row', {
    p_organization_id: organizationId,
    p_class_id: classId,
    p_uploaded_by: user.id,
    p_title: title,
    p_description: description,
    p_target_child_id: targetChildId,
    p_storage_path: storagePath,
    p_content_type: contentType,
    p_kvkk_masked: kvkkMasked,
    p_declaration: declaration,
  });
  if (rpcError || !mediaId) {
    await serviceClient.storage.from('class-media').remove([storagePath]);
    throw rpcError ?? new Error('finalize_media_row bos sonuc dondu');
  }

  return json(200, { id: mediaId as string });
}

// Görünürlük tamamen `media_items`'in SELECT RLS'ine devredilir — kullanıcı-
// JWT'li client'la sorgu, çağıranın GÖREMEDİĞİ id'leri sessizce eler (satır
// dönmez, hata FIRLAMAZ). Yalnız RLS'ten geçen id'ler için service_role
// client'la 1 saatlik imzalı görüntüleme URL'i üretilir.
// Bu handler rol kapısı TAŞIMAZ (yetki media_items RLS'indedir).
async function handleSignView(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationId = body.organization_id;
  const idsRaw = body.ids;
  if (!isUuid(organizationId)) return err('gecersiz_girdi');
  if (!Array.isArray(idsRaw) || idsRaw.length === 0 || idsRaw.length > MAX_SIGN_VIEW_IDS) return err('gecersiz_girdi');
  const ids = idsRaw.filter(isUuid);
  if (ids.length === 0) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  const { data: rows, error } = await userClient
    .from('media_items')
    .select('id,storage_path')
    .eq('organization_id', organizationId)
    .in('id', ids);
  if (error) throw error;

  const urls: Record<string, string> = {};
  for (const row of (rows ?? []) as { id: string; storage_path: string }[]) {
    const { data: signed, error: signError } = await serviceClient.storage
      .from('class-media')
      .createSignedUrl(row.storage_path, 3600);
    // Tek bir imza hatası (nadir — ör. nesne bir şekilde eksik) TÜM isteği
    // düşürmez, yalnız o id sessizce dışarıda kalır (RLS'in "görünmeyen id
    // sessiz düşer" davranışıyla TUTARLI).
    if (signError || !signed) continue;
    urls[row.id] = signed.signedUrl;
  }

  return json(200, { urls });
}

async function handleDelete(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationId = body.organization_id;
  const id = body.id;
  if (!isUuid(organizationId) || !isUuid(id)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) return err('yetkisiz');

  const { data: row, error: rowError } = await serviceClient
    .from('media_items')
    .select('id,uploaded_by,storage_path')
    .eq('id', id)
    .eq('organization_id', organizationId)
    .maybeSingle();
  if (rowError) throw rowError;
  if (!row) return err('bulunamadi');

  const typedRow = row as { id: string; uploaded_by: string; storage_path: string };
  const isOwnerOrAdmin = rolGecerli(baglam.role, ROL_KUMELERI.adminler);
  const isUploader = typedRow.uploaded_by === user.id;
  if (!isOwnerOrAdmin && !isUploader) return err('yetkisiz');

  // v1.1 Görev 6 — media_items delete + audit_log insert artık TEK atomik
  // DEFINER RPC'de (delete_media_row): satırı `for update` kilitler, siler,
  // izini bırakır TEK transaction'da (önceki üç-adımlı sıra — storage.remove
  // → DB delete → audit insert — ikinci/üçüncü adım arasında çökerse satır
  // silinmiş ama izsiz kalabiliyordu). YENİ SIRA (brief kararı, BİLİNÇLİ):
  // storage.remove artık RPC'den SONRA, BEST-EFFORT — DB satırı/audit zaten
  // atomik yazıldığından storage silme başarısız olsa bile UI'da "silinmiş
  // görünüp aslında hâlâ var" gibi KIRIK bir durum YAPISAL OLARAK oluşamaz;
  // olası tek sonuç yetim bir storage nesnesi (kabul edilebilir artık —
  // kırık kullanıcı deneyiminden çok daha zararsız, ileride ayrı bir
  // temizlik konusu).
  const { data: storagePath, error: rpcError } = await serviceClient.rpc('delete_media_row', {
    p_organization_id: organizationId,
    p_id: id,
    p_actor_id: user.id,
  });
  if (rpcError || !storagePath) throw rpcError ?? new Error('delete_media_row bos sonuc dondu');

  const { error: removeError } = await serviceClient.storage.from('class-media').remove([storagePath as string]);
  if (removeError) {
    console.error('manage-media delete: storage.remove basarisiz (yetim nesne, DB satiri zaten silindi)', removeError);
  }

  return json(200, { ok: true });
}

async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  // Genel (dar kapsamlı) güvenlik ağı — manage-lottery İLE AYNI kalıp
  // (Aşama 13 Görev 5 §8.8): aşağıdaki spesifik dalların YAKALAMADIĞI
  // beklenmeyen istisnalar yerel hata günlüğüne yazılıp standart
  // `{error:'bilinmeyen'}` (500) döner.
  try {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: 'gecersiz_girdi' });
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json(401, { error: 'yetkisiz' });

    const { action } = body;
    if (action !== 'request-upload' && action !== 'finalize' && action !== 'sign-view' && action !== 'delete') {
      return json(400, { error: 'gecersiz_girdi' });
    }

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    );
    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    if (action === 'request-upload') return await handleRequestUpload(body, userClient, serviceClient);
    if (action === 'finalize') return await handleFinalize(body, userClient, serviceClient);
    if (action === 'sign-view') return await handleSignView(body, userClient, serviceClient);
    return await handleDelete(body, userClient, serviceClient);
  } catch (e) {
    hataGunlugeYaz({ function: 'manage-media' }, e);
    return json(500, { error: 'bilinmeyen' });
  }
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer;
// handleRequest'in İÇİ (handleXxx çağrıları dahil) HİÇ DEĞİŞMEDİ.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
