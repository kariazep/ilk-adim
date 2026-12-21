// G23 Faz 4 — günlük bülten fotoğrafları için imzalı yükleme/görüntüleme/
// silme Edge Function'ı. `manage-media/index.ts`'in (598 satır) KLONU —
// CORS/json/hata-eşleme/HMAC upload_sig/kapı sırası/kapı-tekrarı doktrini/
// magic-byte doğrulaması/"atomik RPC ÖNCE, storage silme SONRA best-effort"
// sırası BİREBİR aynı kalıp — istemciden `bulletin-photos` bucket'ına
// HİÇBİR storage policy AÇILMAZ, tüm erişim BU EF'in service_role
// client'ından geçer. Yol ayrıştırma disiplini (`parsePath`/
// `parseFileSegment`/"hedef satır yoksa nesneyi sil") en yeni klon
// `manage-guardian-documents/index.ts`'ten alındı. Kaynak brief:
// .superpowers/sdd/23-gunluk-bulten/task-4-brief.md (plan: docs/plans/
// 23-gunluk-bulten.md §4 Faz 4 + §2 kararlar f/g).
//
// KLON SAPMALARI (emsalden BİLEREK farklı olan HER şey — self-review bu
// listeyle karşılaştırılır, task-4-report.md'de tekrarlanır):
//   1) RIZA KAPISI ROSTER-GENELİ — `assertClassRosterConsent`; eksik çocuk
//      id listesi PAYLOAD'DA döner (`riza_yok` 403 + { missing_child_ids }).
//      Beyan (declaration) yolu YOK (karar g) — emsalin
//      `assertConsentOrDeclaration`'ı TEK çocuğa bakar ve sınıf-geneli
//      çekimde BEYAN ile yetinir; burada eşik GERÇEK rızadır ve TÜM roster
//      için aranır. Fark BİLİNÇLİDİR (plan §6), manage-media DEĞİŞMEZ.
//   2) `sign-view`'A OPSİYONEL `download` PARAMETRESİ —
//      `createSignedUrl(path, 3600, { download })`. Repo'da İLK (dört EF'in
//      hiçbiri {download} geçirmiyor); yalnız STRING dosya adı kabul edilir
//      (biçim kapısı §6.6/kod: uzunluk, `/`\`\`, kontrol karakteri, çift
//      tırnak, salt `.`/`..` reddedilir — `Content-Disposition`e gider).
//   3) HEDEF BÜLTEN SATIRI YOKSA — `request-upload` erken ret
//      (`nesne_bulunamadi`, token ÜRETİLMEZ); `finalize`'da nesne SİLİNİR +
//      `nesne_bulunamadi` (audit YAZILMAZ) — manage-guardian-documents:
//      384-392 kalıbı.
//   4) DELETE'TE BÜLTEN DURUMU SERBEST ama rol-özel daraltma ŞART —
//      yayımlanmış bültenin fotoğrafı da silinebilir (Faz 3'ün
//      `delete_bulletin`'i taslak-only'dir; foto silme ONDAN AYRIDIR ve
//      `foto_var` reddinin çözüm yoludur).
//   5) ATOMİK RPC ÇİFTİ `updated_at` SIÇRATIR — `finalize_bulletin_photo_row`
//      / `delete_bulletin_photo_row` `daily_bulletins.updated_at`'i
//      günceller (karar b: foto eklemek/silmek de "güncellendi"dir). EF
//      bunu KENDİ yazmaz, RPC yapar. EF `bulletin_photos`'a DOĞRUDAN
//      INSERT/DELETE, `audit_log`'a DOĞRUDAN INSERT YAPMAZ.
//   6) YOL ŞEMASI (KONTROLÖR DÜZELTMESİ — dispatch task-4, karta ÜSTÜN):
//      kart `org/{organization_id}/bulletin/{bulletin_id}/{uuid}.{ext}`
//      yazıyordu; `org/` öneki EMSALLERLE TUTARSIZDI (manage-media/
//      manage-guardian-documents organization_id'yi İLK segmentte tutar) —
//      AT edildi. GERÇEK şema: `{organization_id}/bulletin/{bulletin_id}/
//      {uuid}.{ext}` (4 segment). `finalize` organizationId/bulletinId'yi
//      path'ten TÜRETİR (istemci beyanı KABUL EDİLMEZ; manage-guardian-
//      documents:186-198 disiplini). `sign-view`/`delete` id-tabanlıdır,
//      path ALMAZ — gerekçe: 20260815120000_g23_bulten_sema.sql'deki
//      "`bulletin-photos` bucket" başlıklı yorum görüntüleme kararının HER ZAMAN `bulletin_photos` meta-RLS'inden geçmiş bir id
//      listesine karşı üretilmesini ŞART koşar (storage seviyesinde ASLA).
//   7) İÇERİK TİPİ YALNIZ GÖRSEL — image/jpeg|png|webp. Emsalin video dalı
//      (video/mp4|webm) KOPYALANMAZ (bu bir bülten FOTOĞRAFI zinciridir) ve
//      `bulletin_photos` tablosunda `content_type` kolonu YOKTUR → finalize
//      girdisinde `content_type` alanı da YOKTUR (emsalin `EXT_TO_KIND`
//      uyuşmazlık kapısı gereksizdir; uzantı→ham mime dönüşümü yalnız
//      magic-byte için kullanılır).
//   8) GERÇEK BOYUT DOĞRULAMASI — finalize'da yüklenen nesnenin boyutu
//      storage metadata'sından doğrulanır (manage-guardian-documents:
//      354-361); emsalin yalnız request-upload'taki istemci beyanına
//      güvenen kalıbının ÜST KÜMESİ.
//   9) REDDEDİLEN FİNALİZE'DE NESNE SİLİNİR — `riza_yok` DAHİL, finalize'ın
//      satır YAZMADAN döndüğü HER dalda nesne best-effort silinir (yetim
//      nesne kalmaz). En yeni klonun disiplini (manage-guardian-documents
//      boyut/magic-byte/satır-yok üçlüsü); emsalde rıza reddi nesneyi
//      BIRAKIRDI.
//   10) `class_id` GİRDİ DEĞİL, TÜRETİLİR — dört aksiyonun hiçbiri
//      `class_id` ALMAZ; sınıf her zaman bülten satırından okunur (emsalde
//      `class_id` istemci girdisidir).
//   11) "YÜKLEYEN-VEYA-YÖNETİCİ" KURALI KOPYALANMADI (manage-media:526-528
//      emsali BİLİNÇLİ ATLANDI) — `bulletin_photos.uploaded_by` bir ATIF
//      kolonudur, yetki kolonu DEĞİLDİR; bülten üzerindeki fiiller
//      (kaydet/yayımla/sil) Faz 3'te sınıf-sahipliği/lokasyon ile
//      yönetilirdi — o tarihte aynı sınıfın ikinci öğretmeni bülteni
//      düzenleyebiliyorken fotoğrafını silememesi tutarsız olurdu (öğretmen
//      dalı Y5-3'te kalktı).
//   12) G57 Görev B2 — mükerrer finalize idempotent: kontrol rol/sahiplik
//      kapılarından SONRA, nesneyi ölçen/silen list/boyut/magic-byte/rıza
//      kapılarından ÖNCE çalışır; kayıtlı storage_path'te nesne SİLİNMEZ,
//      önceki id döner. Sapma 9 (reddedilen finalize'da nesne silinir) YALNIZ
//      satır YOKKEN geçerlidir — satır varsa idempotent kontrol o kapılara
//      HİÇ ULAŞMADAN döner.
//
// YETKİ MATRİSİ:
//   - `request-upload` / `finalize` / `delete` → `ROL_KUMELERI.personel`
//     (owner/admin); owner ve admin okulun bütün kampüslerine erişir
//     (Y5-4, 2026-12-07: kampüs–hesap eşlemesi kalktı). Y5-3 (2026-12-07): öğretmen
//     (sınıf-sahipliği) dalı kalktı; öğretmen, muhasebe ve veli bu üç yola
//     ERİŞEMEZ.
//   - `sign-view` → rol kapısı YOK; görünürlük TAMAMEN `bulletin_photos`
//     SELECT RLS'ine devredilir (o tarihte veli galerisi için kuruldu; veli
//     dalı ve veli galerisi Y4-9a / Y5-2'de kalktı).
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

// Kart §3 (bağlayıcı) — `beyan_gerekli` YOK (beyan yolu yok, karar g),
// `foto_var` YOK (o literal Faz 3'ün `delete_bulletin` RPC'sine ait, bu
// EF'te HİÇ kullanılmaz), `sinif_bulunamadi` YOK (bu EF `class_id` girdisi
// ALMAZ — sınıf bülten satırından türetilir; hedef bülten satırı yoksa
// `nesne_bulunamadi` döner). `bulunamadi` YALNIZ delete'te, hedef
// `bulletin_photos` satırı yoksa (manage-media:523 emsali).
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  riza_yok: 403,
  nesne_bulunamadi: 404,
  bulunamadi: 404,
};

function err(code: string): Response {
  return json(ERROR_STATUS[code] ?? 500, { error: code });
}

// _shared/idempotency.ts'teki UUID_PATTERN İLE AYNI desen — küçük sabitler
// EF'ler arasında KOPYALANIR (manage-media emsali, Deno/npm paket sınırı
// nedeniyle ortak bir modülden import YERİNE).
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const BUCKET = 'bulletin-photos';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // bucket file_size_limit ile AYNI (20260815120000_g23_bulten_sema.sql)
const MAX_SIGN_VIEW_IDS = 100; // manage-media:87 AYNEN
const SIGN_VIEW_TTL_SECONDS = 3600; // plan §4: createSignedUrl(path, 3600, …)
const MAX_DOWNLOAD_NAME = 100;

// Ham mime → uzantı (sapma 7: yalnız görsel — video dalı YOK, `kind` alanı
// GEREKSİZ çünkü `bulletin_photos`'ta `content_type` kolonu yok).
const CONTENT_TYPE_MAP: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

// CONTENT_TYPE_MAP'in TERSİ (uzantı → HAM mime) — magic-byte kontrolü
// (`magicByteGecerli`) MAGIC_IMZALAR'ı ham mime ile indeksler; finalize
// path'ten yalnız UZANTIYI bilir, bu yüzden ters eşleme gerekir.
const EXT_TO_CONTENT_TYPE: Record<string, string> = Object.fromEntries(
  Object.entries(CONTENT_TYPE_MAP).map(([mime, ext]) => [ext, mime]),
);
const EXT_WHITELIST = new Set(Object.values(CONTENT_TYPE_MAP));

// ════════════════════════════════════════════════════════════════════
// upload_sig — manage-media:113-170 BİREBİR (HMAC anahtarı
// SUPABASE_SERVICE_ROLE_KEY'den türetilir, yeni bir secret EKLENMEZ).
// TEK FARK domain öneki — bu EF'e ÖZGÜ, başka EF'in imzası burada
// ÇALIŞMAZ.
// ════════════════════════════════════════════════════════════════════
let cachedHmacKeyPromise: Promise<CryptoKey> | null = null;

function getHmacKey(): Promise<CryptoKey> {
  if (!cachedHmacKeyPromise) {
    cachedHmacKeyPromise = (async () => {
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
      const material = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(`manage-bulletin-photos:upload-sig:v1:${serviceKey}`),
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

async function signUploadPath(path: string, userId: string): Promise<string> {
  const key = await getHmacKey();
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${path}:${userId}`));
  return bytesToHex(mac);
}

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

// ════════════════════════════════════════════════════════════════════
// Yol ayrıştırma (manage-guardian-documents:169-198 disiplini) —
// `finalize`'in TEK girdisi `path`tir; organization_id/bulletin_id
// BURADAN türetilir (istemci beyanı KABUL EDİLMEZ). `sign-view`/`delete`
// bu fonksiyonu KULLANMAZ — onlar id-tabanlıdır (sapma 6). Şema KONTROLÖR
// DÜZELTMESİYLE (sapma 6) `org/` ÖNEKİ OLMADAN: ilk segment doğrudan
// organization_id (emsallerle tutarlı).
// ════════════════════════════════════════════════════════════════════
type ParsedPath = { organizationId: string; bulletinId: string };

function parseFileSegment(filename: string): { uuidPart: string; ext: string } | null {
  const dot = filename.lastIndexOf('.');
  if (dot < 1) return null;
  const uuidPart = filename.slice(0, dot);
  const ext = filename.slice(dot + 1).toLowerCase();
  if (!isUuid(uuidPart) || !EXT_WHITELIST.has(ext)) return null;
  return { uuidPart, ext };
}

function parsePath(path: unknown): ParsedPath | null {
  if (typeof path !== 'string' || path.length === 0 || path.length > 512) return null;
  const parts = path.split('/');
  if (parts.length !== 4) return null;

  const [organizationId, bulletinSegment, bulletinId, filename] = parts;
  if (!isUuid(organizationId) || bulletinSegment !== 'bulletin' || !isUuid(bulletinId)) return null;
  if (!parseFileSegment(filename)) return null;

  return { organizationId, bulletinId };
}

async function requireUser(userClient: SupabaseClient): Promise<{ id: string } | null> {
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

type BulletinRow = { id: string; class_id: string; location_id: string; status: string };

// `classExistsInOrg`'un (manage-media:214-222) karşılığı — userClient
// ZORUNLU (manage-guardian-documents:228-233 doktrini: service_role RLS'i
// ATLAR, erişim kontrolü ASLA onunla yapılmaz). `daily_bulletins`'in SELECT
// RLS'i (staff dalı; teacher ve guardian dalları Y5-2 / Y5-3'te kalktı) BU
// sorguda zaten örtük uygulanır — org'da GERÇEKTEN var olan ama
// erişilemeyen bir bülten burada da `null` döner (lottery-report'un
// "RLS'in 'bulunamadı' ile 'yetkisiz'i AYIRT ETMEME davranışı bilgi
// sızdırmaz" ilkesiyle AYNI).
async function loadBulletin(userClient: SupabaseClient, organizationId: string, bulletinId: string): Promise<BulletinRow | null> {
  const { data, error } = await userClient
    .from('daily_bulletins')
    .select('id,class_id,location_id,status')
    .eq('id', bulletinId)
    .eq('organization_id', organizationId)
    .maybeSingle();
  if (error) return null;
  return data as BulletinRow | null;
}

// RPC'lerin rol-özel daraltmasının EF karşılığı (20260815130000_g23_bulten_rpc.sql
// aynası — save_daily_bulletin'in rol-özel daraltma bloğu). Bu daraltma,
// `daily_bulletins` RLS'inin userClient sorgusunda (`loadBulletin`) ZATEN
// uyguladığı kapının AÇIK TEKRARIDIR — manage-media:396-402'nin "önceki
// taslak yalnız örtük güveniyordu" dersi gereği niyeti kod okuyucusuna
// açıkça anlatır (derinlemesine savunma).
//
// Y5-4 (2026-12-07): kampüs–hesap eşlemesi kalktı; `current_location_ids`
// owner ve admin için okulun TÜM kampüslerini döndürür. Bu yüzden owner ve
// admin AYNI dalda geçer, öbür rol geçmez.
function assertBulletinAccess(role: string): boolean {
  return role === 'owner' || role === 'admin';
}

// Rıza kapısı (sapma 1) — request-upload VE finalize'in İKİSİ tarafından da
// çağrılır (kapı-tekrarı doktrini, karar g). `consents` SELECT RLS'i
// owner/admin-only olduğundan (`consents_select` policy'si) sorgu ZORUNLU olarak
// `serviceClient` iledir (manage-media:259-261 gerekçesi AYNEN; o tarihte
// teacher bu satırları client JWT'siyle göremezdi, rol Y5-3'te kalktı).
//
// BİREBİR ayna (20260815130000_g23_bulten_rpc.sql:694-707 — ifade
// DEĞİŞİRSE İKİSİ birden değişmeli):
//   from children ch
//   where ch.class_id = p_class_id and ch.organization_id = p_organization_id
//     and ch.status in ('active', 'on_leave') and ch.deleted_at is null
//     and not exists (select 1 from consents c
//       where c.organization_id = p_organization_id and c.subject_type = 'child'
//         and c.subject_id = ch.id and c.consent_type = 'photo'
//         and c.granted and c.revoked_at is null);
//
// `get_missing_photo_consents` RPC'sine DELEGE EDİLMEZ: o `authenticated`'a
// açık bir DEFINER RPC'dir ve KENDİ kapılarını (bulletin.write + sınıf-
// sahipliği + lokasyon) uygulayıp `yetkisiz`/`gecersiz_girdi` EXCEPTION'ları
// fırlatır — EF'in kapı sorumluluğunu RPC'ye taşımak `media_db_cifti`'nin
// "kapı sorumluluğu EF'te kalır" doktrinini (20260807140000_media_db_cifti.sql ve
// 20260815130000_g23_bulten_rpc.sql, "KAPI SORUMLULUĞU DEĞİŞMEZ" yorumları) bozar ve PostgREST hata metni ayrıştırmayı
// gerektirirdi. İki yol AYNI ifadeyi kullandığı için sonuçları AYNIDIR.
//
// `children.class_id` kullanılır, `class_memberships` DEĞİL — RPC de öyle
// yapar (rıza kapısı "bugün bu sınıfta olan çocuklar" sorusudur, tarihçe
// sorusu değil). Sorgu hatasında `throw` (dış catch → hata günlüğü + 500) —
// sessiz "rıza var" KABUL EDİLMEZ (fail-closed).
//
// null → rıza TAM (geçer); string[] (boş DEĞİL) → eksik rızalı çocuk id'leri.
async function assertClassRosterConsent(
  serviceClient: SupabaseClient,
  organizationId: string,
  classId: string,
): Promise<string[] | null> {
  const { data: roster, error: rosterError } = await serviceClient
    .from('children')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('class_id', classId)
    .in('status', ['active', 'on_leave'])
    .is('deleted_at', null);
  if (rosterError) throw rosterError;

  const childIds = (roster ?? []).map((row) => (row as { id: string }).id);
  if (childIds.length === 0) return null; // RPC'nin "rıza tamsa boş küme" davranışıyla AYNI.

  const { data: consentRows, error: consentError } = await serviceClient
    .from('consents')
    .select('subject_id')
    .eq('organization_id', organizationId)
    .eq('subject_type', 'child')
    .in('subject_id', childIds)
    .eq('consent_type', 'photo')
    .eq('granted', true)
    .is('revoked_at', null);
  if (consentError) throw consentError;

  const consentedIds = new Set((consentRows ?? []).map((row) => (row as { subject_id: string }).subject_id));
  const missing = childIds.filter((id) => !consentedIds.has(id));
  return missing.length === 0 ? null : missing;
}

// download parametresinin biçim kapısı (sapma 2) — değer `Content-
// Disposition` başlığına gider, bu yüzden başlık-enjeksiyonuna KAPALI
// olmalı: trim sonrası uzunluk 1..MAX_DOWNLOAD_NAME; `/` ve `\` İÇERMEZ;
// ASCII kontrol karakteri (kod noktası 0x20'den küçük veya 0x7f) İÇERMEZ;
// çift tırnak İÇERMEZ; salt `.` veya `..` OLAMAZ.
function isValidDownloadName(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > MAX_DOWNLOAD_NAME) return false;
  if (trimmed.includes('/') || trimmed.includes('\\')) return false;
  if (trimmed.includes('"')) return false;
  if (trimmed === '.' || trimmed === '..') return false;
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return false;
  }
  return true;
}

async function handleRequestUpload(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationId = body.organization_id;
  const bulletinId = body.bulletin_id;
  if (!isUuid(organizationId) || !isUuid(bulletinId)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // ── Kapı 1: rol → bülten erişimi (manage-media:315-341 sırası AYNEN) ──
  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) return err('yetkisiz');

  const bulletin = await loadBulletin(userClient, organizationId, bulletinId);
  if (!bulletin) return err('nesne_bulunamadi'); // sapma 3: satırsız yükleme anlamsız, token ÜRETİLMEZ.

  if (!assertBulletinAccess(baglam.role)) {
    return err('yetkisiz');
  }

  // ── Kapı 3: girdi (content-type beyaz listesi + boyut) ─────────────────
  const contentTypeRaw = body.content_type;
  const sizeBytes = body.size_bytes;
  if (typeof contentTypeRaw !== 'string') return err('gecersiz_girdi');
  const ext = CONTENT_TYPE_MAP[contentTypeRaw];
  if (!ext) return err('gecersiz_girdi');
  if (typeof sizeBytes !== 'number' || !Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_BYTES) {
    return err('gecersiz_girdi');
  }

  // ── Kapı 4: rıza (sapma 1, roster-geneli) ──────────────────────────────
  const missing = await assertClassRosterConsent(serviceClient, organizationId, bulletin.class_id);
  if (missing) return json(403, { error: 'riza_yok', missing_child_ids: missing });

  // Yol şeması (sapma 6, kontrolör düzeltmesi) — `org/` öneki YOK.
  const path = `${organizationId}/bulletin/${bulletinId}/${crypto.randomUUID()}.${ext}`;
  const { data: signed, error: signedError } = await serviceClient.storage.from(BUCKET).createSignedUploadUrl(path);
  if (signedError || !signed) throw signedError ?? new Error('createSignedUploadUrl bos sonuc dondu');

  const uploadSig = await signUploadPath(signed.path, user.id);
  return json(200, { path: signed.path, token: signed.token, upload_sig: uploadSig });
}

async function handleFinalize(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const parsed = parsePath(body.path);
  if (!parsed) return err('gecersiz_girdi'); // org/bulletin id BURADAN gelir; istemci ayrıca göndermez (sapma 6).
  const path = body.path as string;

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // Bu path'i GERÇEKTEN İSTEYEN kullanıcı ile finalize'i ÇAĞIRAN AYNI mı?
  if (!(await verifyUploadPath(path, user.id, body.upload_sig))) return err('gecersiz_girdi');

  // ── Kapılar TEKRAR (kapı-tekrarı doktrini, manage-media:15-25+396-408) ──
  const baglam = await resolveRole(userClient, parsed.organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) return err('yetkisiz');

  const bulletin = await loadBulletin(userClient, parsed.organizationId, parsed.bulletinId);
  if (!bulletin) {
    // Sapma 3: hedef bülten satırı GERÇEKTEN yok — nesne best-effort
    // silinir, `nesne_bulunamadi` döner, audit YAZILMAZ.
    await serviceClient.storage.from(BUCKET).remove([path]);
    return err('nesne_bulunamadi');
  }
  if (!assertBulletinAccess(baglam.role)) {
    return err('yetkisiz');
  }

  // G57 Görev B2 (G23 §7 #21, G57 DalgaB düzeltmesi) — İDEMPOTENT finalize:
  // kimlik/imza/rol/sahiplik kapılarından SONRA, nesneye DOKUNAN ya
  // da nesnenin GÜNCEL durumunu ölçen kapılardan (nesne-var-mı list, boyut,
  // magic-byte, rıza) ÖNCE çalışır (dosya başı sapma 12 — Dalga B'de bu kontrol
  // RPC'den hemen önceydi, aşağıdaki kapıların ARDINDAN). Bu storage_path için
  // satır ZATEN varsa nesne ilk finalize anında zaten doğrulanmıştı; sonradan
  // değişen koşullar (rıza geri çekilmiş, path'e yeni nesne yüklenmiş)
  // finalize'ın değil ayrı süreçlerin (rıza geri çekme akışı / delete
  // aksiyonu) işidir. Aşağıdaki boyut/magic-byte/rıza kapıları REDDEDİNCE
  // nesneyi SİLER (sapma 9 — bu sapma YALNIZ satır YOKKEN geçerlidir); satır
  // varken silmek CANLI nesneyi öldürüp `bulletin_photos` satırını yetim
  // bırakırdı — idempotent dönüş nesneye de satıra da DOKUNMAZ. manage-
  // support:276-286 kalıbı: nesneye DOKUNMA, önceki başarıyı döndür. Sorgu
  // serviceClient ile (RLS'e tabi değil) ve org+path'e daraltılmış — yalnız
  // id sızar, o da çağıranın kendi finalize'ı.
  const { data: mevcut, error: mevcutError } = await serviceClient
    .from('bulletin_photos')
    .select('id')
    .eq('organization_id', parsed.organizationId)
    .eq('storage_path', path)
    .maybeSingle();
  if (mevcutError) throw mevcutError;
  if (mevcut) return json(200, { id: mevcut.id as string });

  // Nesne gerçekten yüklendi mi? (manage-media:410-417 list+search kalıbı).
  const lastSlash = path.lastIndexOf('/');
  const folder = path.slice(0, lastSlash);
  const filename = path.slice(lastSlash + 1);
  const { data: files, error: listError } = await serviceClient.storage.from(BUCKET).list(folder, { search: filename });
  if (listError) throw listError;
  const found = (files ?? []).find((f) => f.name === filename);
  if (!found) return err('nesne_bulunamadi');

  // Sapma 8 — GERÇEK boyut storage metadata'sından (istemci beyanı DEĞİL).
  const uploadedSize = (found.metadata as { size?: number } | null)?.size;
  if (typeof uploadedSize === 'number' && uploadedSize > MAX_UPLOAD_BYTES) {
    await serviceClient.storage.from(BUCKET).remove([path]);
    return err('gecersiz_girdi');
  }

  // magic-byte imza kapısı — nesnenin GERÇEK ilk baytları uzantıdan
  // türetilen ham mime imzasıyla karşılaştırılır; uyuşmazlıkta nesne SİLİNİR.
  const ext = filename.slice(filename.lastIndexOf('.') + 1).toLowerCase();
  const rawContentType = EXT_TO_CONTENT_TYPE[ext];
  if (!rawContentType || !(await magicByteGecerli(serviceClient, BUCKET, path, rawContentType))) {
    await serviceClient.storage.from(BUCKET).remove([path]);
    return err('gecersiz_girdi');
  }

  // Rıza TEKRAR (kapı-tekrarı; karar g "hem request-upload hem finalize").
  const missing = await assertClassRosterConsent(serviceClient, parsed.organizationId, bulletin.class_id);
  if (missing) {
    await serviceClient.storage.from(BUCKET).remove([path]); // sapma 9 — reddedilen finalize'da nesne silinir.
    return json(403, { error: 'riza_yok', missing_child_ids: missing });
  }

  // Atomik yazma — EF `bulletin_photos`'a DOĞRUDAN INSERT ETMEZ, `audit_log`'a
  // DOĞRUDAN YAZMAZ (sapma 5); ikisi de RPC'nin işi.
  const { data: photoId, error: rpcError } = await serviceClient.rpc('finalize_bulletin_photo_row', {
    p_organization_id: parsed.organizationId,
    p_bulletin_id: parsed.bulletinId,
    p_uploaded_by: user.id,
    p_storage_path: path,
  });
  if (rpcError || !photoId) {
    await serviceClient.storage.from(BUCKET).remove([path]);
    throw rpcError ?? new Error('finalize_bulletin_photo_row bos sonuc dondu');
  }

  return json(200, { id: photoId as string });
}

// Görünürlük TAMAMEN `bulletin_photos`'un SELECT RLS'ine devredilir —
// kullanıcı-JWT'li client'la sorgu, çağıranın GÖREMEDİĞİ id'leri sessizce
// eler (satır dönmez, hata FIRLAMAZ). Yalnız RLS'ten geçen id'ler için
// service_role client'la imzalı görüntüleme URL'i üretilir. Rol kapısı
// YOK (YETKİ MATRİSİ, dosya başı).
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

  // download (sapma 2, repo'da İLK) — verilmemişse (undefined/null) üçüncü
  // argüman HİÇ geçirilmez (mevcut davranış korunur); AYNI download adı
  // istekteki TÜM id'lere uygulanır → istemci indirme akışında TEK id
  // gönderir (Faz 5 sözleşmesi).
  let download: string | undefined;
  if (body.download !== undefined && body.download !== null) {
    if (!isValidDownloadName(body.download)) return err('gecersiz_girdi');
    download = (body.download as string).trim();
  }

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  const { data: rows, error } = await userClient
    .from('bulletin_photos')
    .select('id,storage_path')
    .eq('organization_id', organizationId)
    .in('id', ids);
  if (error) throw error;

  const urls: Record<string, string> = {};
  for (const row of (rows ?? []) as { id: string; storage_path: string }[]) {
    const { data: signed, error: signError } =
      download === undefined
        ? await serviceClient.storage.from(BUCKET).createSignedUrl(row.storage_path, SIGN_VIEW_TTL_SECONDS)
        : await serviceClient.storage.from(BUCKET).createSignedUrl(row.storage_path, SIGN_VIEW_TTL_SECONDS, { download });
    // Tek bir imza hatası TÜM isteği düşürmez, yalnız o id sessizce dışarıda
    // kalır (manage-media:489-493 AYNEN).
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

  // Foto satırı serviceClient ile okunur (manage-media:516-523 kalıbı) —
  // satırın VARLIĞI ayrı bir koda sızdırılmaz.
  const { data: row, error: rowError } = await serviceClient
    .from('bulletin_photos')
    .select('id,bulletin_id')
    .eq('id', id)
    .eq('organization_id', organizationId)
    .maybeSingle();
  if (rowError) throw rowError;
  if (!row) return err('bulunamadi');

  const typedRow = row as { id: string; bulletin_id: string };

  const bulletin = await loadBulletin(userClient, organizationId, typedRow.bulletin_id);
  if (!bulletin) return err('nesne_bulunamadi');
  // Sapma 4: bülten `status`'üne BAKILMAZ — yayımlanmış bültenin fotoğrafı
  // da silinebilir (delete_bulletin taslak-only'dir, foto silme AYRIDIR).
  if (!assertBulletinAccess(baglam.role)) {
    return err('yetkisiz');
  }

  // Sapma 11 — "yükleyen-veya-yönetici" kuralı (manage-media:526-528)
  // BİLİNÇLİ ATLANDI: uploaded_by bir ATIF kolonudur, yetki kolonu DEĞİLDİR.

  // RPC ÖNCE (atomik) → storage.remove SONRA best-effort (manage-media:
  // 530-553 AYNEN).
  const { data: storagePath, error: rpcError } = await serviceClient.rpc('delete_bulletin_photo_row', {
    p_organization_id: organizationId,
    p_id: id,
    p_actor_id: user.id,
  });
  if (rpcError || !storagePath) throw rpcError ?? new Error('delete_bulletin_photo_row bos sonuc dondu');

  const { error: removeError } = await serviceClient.storage.from(BUCKET).remove([storagePath as string]);
  if (removeError) {
    console.error('manage-bulletin-photos delete: storage.remove basarisiz (yetim nesne, DB satiri zaten silindi)', removeError);
  }

  return json(200, { ok: true });
}

async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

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
    hataGunlugeYaz({ function: 'manage-bulletin-photos' }, e);
    return json(500, { error: 'bilinmeyen' });
  }
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer;
// handleRequest'in İÇİ HİÇ DEĞİŞMEDİ.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
