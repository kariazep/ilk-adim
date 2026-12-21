// G21 Faz 3 — şoför belgeleri + şoför fotoğrafı için imzalı yükleme/
// görüntüleme/silme Edge Function'ı. `manage-child-documents/index.ts`'in
// KLONU (CORS/json/hata-eşleme/HMAC upload_sig/aksiyon iskeleti, `documents`
// bucket'ı, magic-byte doğrulaması BİREBİR aynı kalıp) — istemciden HİÇBİR
// YENİ storage bucket/policy AÇILMAZ, tüm erişim BU EF'in service_role
// client'ından geçer.
//
// İKİ SCOPE (aksiyonun kendisi organization_id/driver_id PARAMETRE olarak
// yalnız request-upload'da alır; finalize/sign-view/delete TAMAMEN `path`ten
// TÜRETİLİR — `parsePath`):
//   {organization_id}/drivers/{driver_id}/{doc_type}/{uuid}.{ext}   (driver-document)
//   {organization_id}/drivers/{driver_id}/foto/{uuid}.{ext}         (driver-photo)
//
// YETKİ MATRİSİ — TEK küme, HER İKİ scope, HER dört aksiyon:
// `ROL_KUMELERI.adminler` (owner/admin). Teacher ve parent HİÇBİR yola
// erişemez (ürün kararı: şoför görünürlüğü yalnız yönetici — Faz 1'in
// `drivers_admin_select` RLS policy'sinin tek-dal kararıyla AYNI, TC kimlik
// no gibi İK-ağırlıklı kişisel veri taşıyan bir kayıt).
//
// 'foto' NEDEN AYRI bir ACTION değil AYRI bir SCOPE (dört gerekçe):
//   (a) dört action (request-upload/finalize/sign-view/delete) ORTOGONAL
//       fiillerdir — fotoğraf da tam olarak bu dördüne muhtaç, yeni bir
//       fiil GEREKMEZ, yalnız hedef DEĞİŞİR (driver_documents satırı yerine
//       drivers.photo_path kolonu).
//   (b) child EF'in child-document/absence-notice ayrımı ZATEN path
//       segmentiyle (scope) yapılıyor — EF'in TEMEL güvenlik özelliği
//       "finalize/sign-view/delete parametre ALMAZ, path'ten TÜRETİR"; foto
//       bunun DIŞINA çıkmaz, AYNI mekanizmayı kullanır.
//   (c) `driver_documents.doc_type` CHECK'ine 'foto' EKLENMEZ (YAPMA
//       listesi) → bu EF migration'sız kalır, foto scope'u path ayrımında
//       ('foto' segmenti DOC_TYPE_SLUGS'ta YOK, asla çakışmaz) çözülür.
//   (d) fotoğrafın kalıcı yeri zaten `drivers.photo_path` (Faz 1 şeması) —
//       ayrı bir ACTION icat etmek bu kolonu YOK SAYIP yeni bir veri yolu
//       açardı; SCOPE ayrımı mevcut kolonu KULLANIR.
//
// `updated_by` NEDEN `drivers` UPDATE'inde YAZILMAZ: Faz 1'in grant'i
// KOLON-SEVİYELİDİR (20260813100000_g21_sofor_sema.sql:249 — yalnız
// `grant update (photo_path) on table public.drivers to service_role`).
// Payload'a `updated_by` (veya başka bir kolon) EKLENİRSE service_role ham
// `permission denied for table drivers` (42501) alır — evrak_grant_
// duzeltme.sql'in aynı dersinin BİREBİR tekrarı olurdu. `updated_at`'i
// `drivers`'ın `set_updated_at` trigger'ı zaten günceller; aktör bilgisi
// audit satırında (`actor_id`) taşınır.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { hataGunlugeYaz } from '../_shared/hata-gunlugu.ts';
import { magicByteGecerli } from '../_shared/magic-bytes.ts';
import { ROL_KUMELERI } from '../_shared/roller.ts';
import { resolveRole } from '../_shared/rol.ts';
import type { RolBaglami } from '../_shared/rol-mantik.ts';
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

// manage-child-documents/index.ts ERROR_STATUS İLE AYNI kanonik eşleme.
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  nesne_bulunamadi: 404,
};

function err(code: string): Response {
  return json(ERROR_STATUS[code] ?? 500, { error: code });
}

// _shared/idempotency.ts'teki UUID_PATTERN İLE AYNI desen — manage-media/
// manage-child-documents emsalindeki gerekçeyle (Deno/npm paket sınırı)
// küçük sabitler EF'ler arasında KOPYALANIR, ortak modülden import EDİLMEZ.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

const BUCKET = 'documents';
const MAX_DOC_BYTES = 10 * 1024 * 1024; // belge — manage-child-documents ile AYNI
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // foto — packages/shared/src/children-sabitler.ts `CHILD_PHOTO_MAX_BYTES` emsali
const SIGN_VIEW_TTL_SECONDS = 3600; // manage-child-documents AYNEN — 1 saat

// 20260813100000_g21_sofor_sema.sql'deki driver_documents.doc_type CHECK'i
// ve packages/shared DRIVER_DOC_TYPE_SLUGS (Faz 4) ile BİREBİR — Deno EF npm
// paket sınırı yüzünden KOPYALANDI (manage-child-documents DOC_TYPE_SLUGS
// gerekçesiyle AYNI); iki liste ELLE senkron tutulmalı.
const DOC_TYPE_SLUGS = [
  'ehliyet',
  'src-belgesi',
  'psikoteknik',
  'saglik-raporu',
  'adli-sicil',
  'sozlesme',
] as const;
type DocTypeSlug = (typeof DOC_TYPE_SLUGS)[number];
function isDocTypeSlug(value: unknown): value is DocTypeSlug {
  return typeof value === 'string' && (DOC_TYPE_SLUGS as readonly string[]).includes(value);
}

// Yol ayrımının REZERVE segmenti — DOC_TYPE_SLUGS'ta BULUNMAZ (yukarıdaki
// altı slug kontrol edildi), bu yüzden bir doc_type ile ASLA çakışmaz.
const PHOTO_SEGMENT = 'foto';

// content_type beyaz listesi → dosya uzantısı. manage-child-documents'ın
// CONTENT_TYPE_TO_EXT kalıbı AYNEN — istemci content_type'ı yalnız request-
// upload'da (uzantı SEÇMEK için) kullanılır; finalize/sign-view/delete
// uzantıyı path'in KENDİSİNDEN türetir (istemci beyanına HİÇ güvenilmez).
const DOC_CONTENT_TYPE_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
// Foto PDF KABUL ETMEZ (children/api.ts CHILD_PHOTO_TYPES emsali AYNEN).
const PHOTO_CONTENT_TYPE_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXT_WHITELIST = new Set([
  ...Object.values(DOC_CONTENT_TYPE_TO_EXT),
  ...Object.values(PHOTO_CONTENT_TYPE_TO_EXT),
]);

// İki haritanın TERSİ (uzantı → HAM mime) — manage-child-documents:125-127
// kalıbı AYNEN. jpg/png/webp her iki haritada da AYNI mime'a eşlendiğinden
// birleştirmede çakışma YOK; pdf yalnız DOC haritasından gelir.
const EXT_TO_CONTENT_TYPE: Record<string, string> = Object.fromEntries([
  ...Object.entries(DOC_CONTENT_TYPE_TO_EXT).map(([mime, ext]) => [ext, mime]),
  ...Object.entries(PHOTO_CONTENT_TYPE_TO_EXT).map(([mime, ext]) => [ext, mime]),
]);

// ════════════════════════════════════════════════════════════════════
// upload_sig — manage-child-documents/index.ts'teki signUploadPath/
// verifyUploadPath AYNEN (HMAC anahtarı SUPABASE_SERVICE_ROLE_KEY'den
// türetilir, yeni bir secret EKLENMEZ). Domain-ayırıcı önek BU EF'e ÖZGÜ —
// iki EF'in imzaları birbirinin yerine KULLANILAMASIN diye.
// ════════════════════════════════════════════════════════════════════
let cachedHmacKeyPromise: Promise<CryptoKey> | null = null;

function getHmacKey(): Promise<CryptoKey> {
  if (!cachedHmacKeyPromise) {
    cachedHmacKeyPromise = (async () => {
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
      const material = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(`manage-driver-documents:upload-sig:v1:${serviceKey}`),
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

// ════════════════════════════════════════════════════════════════════
// path ayrıştırma — finalize/sign-view/delete'in TEK girdisi `path`tir;
// organization_id/driver_id/doc_type BURADAN türetilir (biçim + whitelist
// dışına çıkan hiçbir path ayrıştırılamaz → gecersiz_girdi).
// ════════════════════════════════════════════════════════════════════
type ParsedPath =
  | { scope: 'driver-document'; organizationId: string; driverId: string; docType: DocTypeSlug }
  | { scope: 'driver-photo'; organizationId: string; driverId: string };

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

  if (parts.length === 5 && parts[1] === 'drivers') {
    const [organizationId, , driverId, segment, filename] = parts;
    if (!isUuid(organizationId) || !isUuid(driverId)) return null;
    if (!parseFileSegment(filename)) return null;
    if (segment === PHOTO_SEGMENT) {
      return { scope: 'driver-photo', organizationId, driverId };
    }
    if (isDocTypeSlug(segment)) {
      return { scope: 'driver-document', organizationId, driverId, docType: segment };
    }
    return null;
  }

  return null;
}

async function requireUser(userClient: SupabaseClient): Promise<{ id: string } | null> {
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

// Kullanıcı client'ı ZORUNLU: `drivers_admin_select` policy'si
// (20260813100000_g21_sofor_sema.sql:187-191) `role_can(…,'transport.
// manage')` + `location_id in current_location_ids(…)` koşullarını ZATEN
// içerdiği için rol + org-korelasyon + LOKASYON erişimi bu TEK sorguda
// çözülür. service_role client'ı RLS'i ATLAR — bu kontrol ASLA onunla
// yapılmaz. Yalnız `id` seçilir: `drivers`'ta KOLON-SEVİYESİ grant var,
// `select('*')` `national_id`'ye dokunup 42501 alırdı. `drivers`'ta
// `deleted_at` kolonu YOKTUR — `.is('deleted_at', null)` EKLENMEZ.
async function canAccessDriver(userClient: SupabaseClient, organizationId: string, driverId: string): Promise<boolean> {
  const { data, error } = await userClient
    .from('drivers')
    .select('id')
    .eq('id', driverId)
    .eq('organization_id', organizationId)
    .maybeSingle();
  return !error && Boolean(data);
}

// rol(allowedRoles içinde) + canAccessDriver — dosya başındaki YETKİ
// MATRİSİ'nin HER hücresi bu tek fonksiyonun (HER ZAMAN ROL_KUMELERI.
// adminler ile) çağrılmasıyla üretilir.
// G38 — dönüş `RolBaglami | null` (null = yetkisiz); `userId` DÜŞTÜ.
async function authorize(
  userClient: SupabaseClient,
  organizationId: string,
  driverId: string,
  allowedRoles: readonly string[],
): Promise<RolBaglami | null> {
  const baglam = await resolveRole(userClient, organizationId);
  if (!baglam.role || !allowedRoles.includes(baglam.role)) return null;
  if (!(await canAccessDriver(userClient, organizationId, driverId))) return null;
  return baglam;
}

async function handleRequestUpload(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationId = body.organization_id;
  const driverId = body.driver_id;
  const scope = body.scope;
  if (!isUuid(organizationId) || !isUuid(driverId)) return err('gecersiz_girdi');
  if (scope !== 'driver-document' && scope !== 'driver-photo') return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // ── Kapı 1a: rol — TEK küme (adminler), her iki scope AYNI (dosya başı
  //    YETKİ MATRİSİ notu). `readonly string[]`e genişletilir — aksi halde
  //    `as const` demedinin dar tipi (`readonly ["owner","admin"]`) üzerinde
  //    `.includes(role)` (role: string) TS2345 verir (manage-child-documents
  //    `allowedRoles` kalıbı AYNEN — Opus incelemesi D1).
  const allowedRoles: readonly string[] = ROL_KUMELERI.adminler;
  const baglam = await resolveRole(userClient, organizationId);
  if (!baglam.role || !allowedRoles.includes(baglam.role)) return err('yetkisiz');

  // ── Kapı 3: girdi ───────────────────────────────────────────────────
  const contentTypeRaw = body.content_type;
  if (typeof contentTypeRaw !== 'string') return err('gecersiz_girdi');
  const extMap = scope === 'driver-document' ? DOC_CONTENT_TYPE_TO_EXT : PHOTO_CONTENT_TYPE_TO_EXT;
  const ext = extMap[contentTypeRaw];
  if (!ext) return err('gecersiz_girdi');
  const fileName = body.file_name;
  if (typeof fileName !== 'string' || fileName.trim().length < 1 || fileName.length > 255) {
    return err('gecersiz_girdi');
  }

  let docType: DocTypeSlug | null = null;
  if (scope === 'driver-document') {
    if (!isDocTypeSlug(body.doc_type)) return err('gecersiz_girdi');
    docType = body.doc_type;
  }

  // ── Org-korelasyon + lokasyon erişimi (Kapı 1b) ────────────────────────
  if (!(await canAccessDriver(userClient, organizationId, driverId))) return err('yetkisiz');

  const path =
    scope === 'driver-document'
      ? `${organizationId}/drivers/${driverId}/${docType}/${crypto.randomUUID()}.${ext}`
      : `${organizationId}/drivers/${driverId}/${PHOTO_SEGMENT}/${crypto.randomUUID()}.${ext}`;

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
  if (!parsed) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // request-upload'ı GERÇEKTEN İSTEYEN kullanıcı ile finalize'i ÇAĞIRAN
  // AYNI mı? (manage-child-documents İLE AYNI gerekçe).
  if (!(await verifyUploadPath(body.path as string, user.id, body.upload_sig))) return err('gecersiz_girdi');

  // ── Kapı 1a + org-korelasyon/lokasyon erişimi — request-
  //    upload'daki AYNI kapılar BURADA TEKRAR uygulanır (manage-child-
  //    documents düzeltme turu 1, Important #1 İLE AYNI sertleştirme: bu
  //    karar path öneki gibi ÖRTÜK bir şeye DEĞİL, AÇIK bir yeniden-kontrole
  //    dayanır — finalize'da kapılar "zaten bakıldı" diye ATLANMAZ). ─────
  const baglam = await authorize(userClient, parsed.organizationId, parsed.driverId, ROL_KUMELERI.adminler);
  if (!baglam) {
    return err('yetkisiz');
  }

  // Nesne gerçekten yüklendi mi? (manage-child-documents'ın list+search kalıbı AYNEN).
  const lastSlash = (body.path as string).lastIndexOf('/');
  const folder = (body.path as string).slice(0, lastSlash);
  const filename = (body.path as string).slice(lastSlash + 1);
  const { data: files, error: listError } = await serviceClient.storage.from(BUCKET).list(folder, { search: filename });
  if (listError) throw listError;
  const found = (files ?? []).find((f) => f.name === filename);
  if (!found) return err('nesne_bulunamadi');

  // Boyut sınırı — scope'a göre (belge 10 MB / foto 2 MB). Sınır istemci
  // BEYANI yerine GERÇEKTEN yüklenen nesnenin storage metadata'sındaki
  // boyuttan (spoof EDİLEMEZ) doğrulanır — aşan nesne HEMEN silinir.
  const maxBytes = parsed.scope === 'driver-document' ? MAX_DOC_BYTES : MAX_PHOTO_BYTES;
  const uploadedSize = (found.metadata as { size?: number } | null)?.size;
  if (typeof uploadedSize === 'number' && uploadedSize > maxBytes) {
    await serviceClient.storage.from(BUCKET).remove([body.path as string]);
    return err('gecersiz_girdi');
  }

  // magic-byte imza kapısı: content_type/uzantı beyanı (parsePath'in
  // EXT_WHITELIST doğrulaması) yeterli DEĞİLDİR; nesnenin GERÇEK ilk baytları
  // path uzantısından türetilen ham mime imzasıyla karşılaştırılır. Uyuşmazlıkta
  // nesne SİLİNİR (boyut-aşımı telafi kalıbı BİREBİR — remove + err).
  const ext = filename.slice(filename.lastIndexOf('.') + 1).toLowerCase();
  const rawContentType = EXT_TO_CONTENT_TYPE[ext];
  if (!rawContentType || !(await magicByteGecerli(serviceClient, BUCKET, body.path as string, rawContentType))) {
    await serviceClient.storage.from(BUCKET).remove([body.path as string]);
    return err('gecersiz_girdi');
  }

  if (parsed.scope === 'driver-document') {
    // Y8-1 — "Değiştir"de eski dosya: yol, yeni kayıt yazılmadan ÖNCE veritabanından okunur (istemciden alınmaz);
    // silme kayıt ve işlem kaydı yazıldıktan SONRA yapılır (manage-guardian-documents `handleFinalize` kalıbı).
    const { data: eskiSatir, error: eskiHatasi } = await serviceClient
      .from('driver_documents')
      .select('file_path')
      .eq('organization_id', parsed.organizationId)
      .eq('driver_id', parsed.driverId)
      .eq('doc_type', parsed.docType)
      .maybeSingle();
    if (eskiHatasi) throw eskiHatasi;
    const eskiYol = (eskiSatir as { file_path: string | null } | null)?.file_path ?? null;

    // TASARIM KARARI (manage-child-documents AYNEN): file_path'i YAZAR,
    // is_submitted'a HİÇ DOKUNMAZ — upsert payload'ında is_submitted YOK,
    // bu yüzden mevcut satırda değişmez; YENİ satırda tablo DEFAULT'u
    // (false) uygulanır. is_submitted'ı YALNIZ set_driver_document RPC'si
    // yazar (YAPMA listesi).
    const { error: upsertError } = await serviceClient.from('driver_documents').upsert(
      {
        organization_id: parsed.organizationId,
        driver_id: parsed.driverId,
        doc_type: parsed.docType,
        file_path: body.path as string,
        updated_by: user.id,
      },
      { onConflict: 'organization_id,driver_id,doc_type' },
    );
    if (upsertError) throw upsertError;

    // Audit — veri-minimizasyonu (manage-child-documents AYNEN): diff dosya
    // yolu/isim TAŞIMAZ; entity_id şoförün id'si, entity_type 'driver_document'.
    const { error: auditError } = await serviceClient.from('audit_log').insert({
      organization_id: parsed.organizationId,
      actor_id: user.id,
      action: 'driver_document.updated',
      entity_type: 'driver_document',
      entity_id: parsed.driverId,
      diff: { doc_type: parsed.docType },
    });
    if (auditError) throw auditError;

    await eskiDosyayiSil(serviceClient, eskiYol, body.path as string, folder);

    return json(200, { path: body.path });
  }

  // Y8-1 — fotoğrafın eski yolu da güncellemeden ÖNCE okunur (tablo düzeyindeki `grant select … to service_role`
  // yeterli; güncellemeye `photo_path` dışında kolon EKLENMEZ).
  const { data: eskiSurucu, error: eskiSurucuHatasi } = await serviceClient
    .from('drivers')
    .select('photo_path')
    .eq('id', parsed.driverId)
    .eq('organization_id', parsed.organizationId)
    .maybeSingle();
  if (eskiSurucuHatasi) throw eskiSurucuHatasi;
  const eskiFotoYolu = (eskiSurucu as { photo_path: string | null } | null)?.photo_path ?? null;

  // driver-photo: ⚠ YALNIZ photo_path yazılır. Faz 1 grant'i kolon-
  // seviyesidir (20260813100000_g21_sofor_sema.sql:249 — `grant update
  // (photo_path)`); payload'a `updated_by` EKLENİRSE service_role 42501
  // alır (evrak_grant_duzeltme.sql olayının birebir tekrarı olurdu).
  // `updated_at`'i drivers'ın set_updated_at trigger'ı zaten günceller;
  // aktör bilgisi audit satırındadır. WHERE'deki id/organization_id okuması
  // Faz 1'in tablo-seviyesi `grant select … to service_role` satırı (aynı
  // migration) sayesinde yetkilidir.
  const { error: photoError } = await serviceClient
    .from('drivers')
    .update({ photo_path: body.path as string })
    .eq('id', parsed.driverId)
    .eq('organization_id', parsed.organizationId);
  if (photoError) throw photoError;

  // Fotoğraf güncellemesinin audit'lenmesi bilinçli bir karardır (child
  // EF'in belge finalize'ı da audit atar, ama absence-notice atmaz) — şoför
  // fotoğrafı kişisel veridir, diff dosya yolu TAŞIMAZ.
  const { error: photoAuditError } = await serviceClient.from('audit_log').insert({
    organization_id: parsed.organizationId,
    actor_id: user.id,
    action: 'driver.photo_updated',
    entity_type: 'driver',
    entity_id: parsed.driverId,
    diff: { driver_id: parsed.driverId, cleared: false },
  });
  if (photoAuditError) throw photoAuditError;

  await eskiDosyayiSil(serviceClient, eskiFotoYolu, body.path as string, folder);

  return json(200, { path: body.path });
}

// Y8-1 — yenilenen dosyanın eskisini kovadan siler (manage-child-documents `eskiDosyayiSil` ile aynı kural). Yalnız
// eski yol yeni dosyanın klasöründeyse (kalan kısımda `/` yok) ve yeni yoldan farklıysa: veritabanındaki bozuk bir
// değer başka bir kişinin dosyasını sildiremez, aynı yol yeniden gelirse yeni dosya silinmez. Best-effort: kayıt zaten
// yazıldı, silme düşerse işlem başarılı sayılır; günlüğe yalnız program adı, kova ve hata iletisi yazılır (yol yazılmaz).
async function eskiDosyayiSil(
  serviceClient: SupabaseClient,
  eskiYol: string | null,
  yeniYol: string,
  klasor: string,
): Promise<void> {
  const onek = `${klasor}/`;
  if (
    eskiYol === null ||
    eskiYol === yeniYol ||
    !eskiYol.startsWith(onek) ||
    eskiYol.length === onek.length ||
    eskiYol.slice(onek.length).includes('/')
  ) {
    return;
  }
  const { error } = await serviceClient.storage.from(BUCKET).remove([eskiYol]);
  if (error) console.error('manage-driver-documents finalize: eski dosya silinemedi', BUCKET, error.message);
}

async function handleSignView(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const parsed = parsePath(body.path);
  if (!parsed) return err('gecersiz_girdi');

  // G38 — `user` bu handler'da ARTIK kullanılmıyor; kimlik kapısı duruyor.
  if (!(await requireUser(userClient))) return err('yetkisiz');

  // Her iki scope de AYNI rol kümesi (dosya başı YETKİ MATRİSİ notu).
  const baglam = await authorize(userClient, parsed.organizationId, parsed.driverId, ROL_KUMELERI.adminler);
  if (!baglam) {
    return err('yetkisiz');
  }

  const { data: signed, error: signError } = await serviceClient.storage
    .from(BUCKET)
    .createSignedUrl(body.path as string, SIGN_VIEW_TTL_SECONDS);
  if (signError || !signed) return err('nesne_bulunamadi');

  return json(200, { url: signed.signedUrl });
}

async function handleDelete(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const parsed = parsePath(body.path);
  if (!parsed) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  const baglam = await authorize(userClient, parsed.organizationId, parsed.driverId, ROL_KUMELERI.adminler);
  if (!baglam) {
    return err('yetkisiz');
  }

  const { error: removeError } = await serviceClient.storage.from(BUCKET).remove([body.path as string]);
  if (removeError) throw removeError;

  if (parsed.scope === 'driver-document') {
    // Sarkan referans BIRAKMA (manage-child-documents'ın AYNI veri-
    // bütünlüğü sertleştirmesi): yalnız SİLİNEN path hâlâ güncel file_path
    // İSE temizlenir (bir yarış durumunda YENİ bir file_path'i yanlışlıkla
    // temizlemez — son `.eq` yarış guard'ı).
    const { error: clearError } = await serviceClient
      .from('driver_documents')
      .update({ file_path: null, updated_by: user.id })
      .eq('organization_id', parsed.organizationId)
      .eq('driver_id', parsed.driverId)
      .eq('doc_type', parsed.docType)
      .eq('file_path', body.path as string);
    if (clearError) throw clearError;

    return json(200, { ok: true });
  }

  // driver-photo: AYNI yarış-güvenli temizlik ilkesi, yalnız `photo_path`
  // yazılır (AYNI kolon-grant gerekçesi — finalize'daki notla BİREBİR).
  const { error: clearError } = await serviceClient
    .from('drivers')
    .update({ photo_path: null })
    .eq('id', parsed.driverId)
    .eq('organization_id', parsed.organizationId)
    .eq('photo_path', body.path as string);
  if (clearError) throw clearError;

  // Fotoğraf SİLMENİN audit'lenmesi bilinçli bir karardır (child EF'in
  // belge silmesi audit ATMAZ) — şoför fotoğrafı kişisel veridir.
  const { error: photoAuditError } = await serviceClient.from('audit_log').insert({
    organization_id: parsed.organizationId,
    actor_id: user.id,
    action: 'driver.photo_updated',
    entity_type: 'driver',
    entity_id: parsed.driverId,
    diff: { driver_id: parsed.driverId, cleared: true },
  });
  if (photoAuditError) throw photoAuditError;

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
    hataGunlugeYaz({ function: 'manage-driver-documents' }, e);
    return json(500, { error: 'bilinmeyen' });
  }
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer;
// handleRequest'in İÇİ HİÇ DEĞİŞMEDİ.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
