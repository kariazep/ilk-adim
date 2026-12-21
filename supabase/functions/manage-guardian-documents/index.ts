// G22 Faz 3 — vasi mahkeme kararı belgesi için imzalı yükleme/görüntüleme/
// silme Edge Function'ı. `manage-driver-documents/index.ts`'in KLONU (CORS/
// json/hata-eşleme/HMAC upload_sig/aksiyon iskeleti, magic-byte doğrulaması,
// boyut sınırı BİREBİR aynı kalıp) — istemciden HİÇBİR YENİ storage bucket/
// policy AÇILMAZ, tüm erişim BU EF'in service_role client'ından geçer.
// Kaynak brief: .superpowers/sdd/22-vasi-veli/task-3-brief.md.
//
// KLON SAPMALARI (emsalden BİLEREK farklı olan HER şey — self-review bu
// listeyle karşılaştırılır, task-3-report.md'de tekrarlanır):
//   1) YOL ŞEMASI — TEK segment (emsalin drivers/foto ikilisi YOK):
//        {organization_id}/child-guardians/{child_guardian_id}/mahkeme-karari/{uuid}.{ext}
//   2) HMAC ÖNEKİ — 'manage-guardian-documents:upload-sig:v1:' (domain-ayırıcı,
//      diğer belge EF'lerinin imzasıyla DEĞİŞTİRİLEMEZ).
//   3) TEK SCOPE — vasi fotoğrafı diye bir şey YOK; emsalin scope dallanması
//      (driver-document/driver-photo) SADELEŞTİRİLDİ — dört fiil (request-
//      upload/finalize/sign-view/delete) AYNEN kalır, ParsedPath artık bir
//      union DEĞİL tek şekilli bir obje.
//   4) HEDEF TABLO — `guardian_court_orders.document_path` (driver_documents.
//      file_path/drivers.photo_path YERİNE). Bu EF satır YARATMAZ — satırı
//      `upsert_child_with_guardians` RPC'si (20260814130000_g22_vasi_rpc.sql,
//      "mahkeme üçlüsü" yorumlu vasi dalı) yaratır; EF yalnız var olan satırın
//      document_path'ini GÜNCELLER. court_decision_date/no/name kolonlarına
//      HİÇ DOKUNULMAZ (yalnız document_path). Finalize'da hedef satır GERÇEKTEN
//      yoksa (fix turu 1, Opus IMPORTANT 1) nesne SİLİNİR + `nesne_bulunamadi`
//      döner, audit YAZILMAZ — sessiz 200/yetim-nesne/sahte-audit ÜÇLÜSÜ engellenir.
//   5) REQUEST-UPLOAD'A YENİ BİR GUARD EKLENDİ — emsalde YOK: hedef
//      child_guardian_id için guardian_court_orders satırı service_role ile
//      (org eşleşmesi dahil) VAR mı diye sorgulanır; yoksa gecersiz_girdi
//      (satır RPC'de vasi kaydıyla doğar, satırsız yükleme anlamsız).
//   6) AUDIT ANAHTARI — `child_guardian.court_document_updated`
//      (packages/shared/src/audit-actions.ts `AUDIT_ACTIONS` kataloğu — Faz 2'de eklendi,
//      "child_guardian_id + temizlendi mi bilgisi" sözü verir). Diff { child_guardian_id, cleared }
//      — dosya yolu/kişi adı/mahkeme bilgisi GİRMEZ; emsalin `driver.
//      photo_updated`'daki `cleared` bayrağı AYNEN (fix turu 1, Opus IMPORTANT 2):
//      finalize `cleared: false`, delete `cleared: true` yazar (G21 karar (d)
//      emsali: "finalize kadar delete de audit'lenir"). `entity_type: 'child_
//      guardian'` — kod tabanı kuralı entity_type=aksiyon öneki (fix turu 1,
//      Opus MINOR 3).
//   7) FİNALİZE'DA "ESKİ DOSYA BEST-EFFORT SİLİNİR" — emsalde YOK (emsal eski
//      dosyayı SİLMEZ, yalnız üzerine yazar). Burada update'ten ÖNCE eski
//      document_path okunur; update+audit'ten SONRA best-effort silinir
//      (manage-media/index.ts `handleDelete`'in "atomik yazı önce, storage silme
//      best-effort sonra" ilkesi AYNEN — silme başarısız olursa yetim nesne
//      kabul edilir, ASLA throw ETMEZ, UI kırılmaz).
//   8) GRANT DURUŞU — `guardian_court_orders`'a service_role FULL grant var
//      (20260814100000_g22_vasi_sema.sql:119 — `grant all ... to service_role`);
//      drivers/driver_documents'ın kolon-seviyeli dar grant'i (yalnız
//      photo_path) BURADA YOK — `document_path` update'i özel bir kolon
//      listesi GEREKTİRMEZ, tabloda `updated_by` gibi bir kolon da YOK.
//
// YETKİ MATRİSİ — TEK küme, dört fiilin HEPSİ: `ROL_KUMELERI.adminler`
// (owner/admin) — mahkeme kararı hassas/hukuki veri, teacher/parent HİÇBİR
// yola erişemez (guardian_court_orders_select RLS'in TEK-dal kararıyla AYNI,
// 20260814100000_g22_vasi_sema.sql:108-112).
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

// manage-driver-documents/manage-child-documents ERROR_STATUS İLE AYNI
// kanonik eşleme.
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  nesne_bulunamadi: 404,
};

function err(code: string): Response {
  return json(ERROR_STATUS[code] ?? 500, { error: code });
}

// _shared/idempotency.ts'teki UUID_PATTERN İLE AYNI desen — manage-driver-
// documents emsalindeki gerekçeyle (Deno/npm paket sınırı) küçük sabitler
// EF'ler arasında KOPYALANIR, ortak modülden import EDİLMEZ.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

const BUCKET = 'documents';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // emsalin belge sınırı AYNEN — 10 MB
const SIGN_VIEW_TTL_SECONDS = 3600; // emsal AYNEN — 1 saat

// Yol ayrımının SABİT segmenti — emsalin DOC_TYPE_SLUGS/PHOTO_SEGMENT
// ikilisinin YERİNE (tek scope, dallanma YOK).
const COURT_ORDER_SEGMENT = 'mahkeme-karari';

// content_type beyaz listesi → dosya uzantısı. Emsalin DOC_CONTENT_TYPE_TO_EXT
// (belge listesi) AYNEN — webp dahil (brief: logo akışındaki webp-kaldırma
// kararı BELGE akışını kapsamaz). İstemci content_type'ı yalnız request-
// upload'da (uzantı SEÇMEK için) kullanılır; finalize/sign-view/delete
// uzantıyı path'in KENDİSİNDEN türetir (istemci beyanına HİÇ güvenilmez).
const CONTENT_TYPE_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const EXT_WHITELIST = new Set(Object.values(CONTENT_TYPE_TO_EXT));

// CONTENT_TYPE_TO_EXT'in TERSİ (uzantı → HAM mime) — magic-byte kontrolü
// (magicByteGecerli) MAGIC_IMZALAR'ı ham mime ile indeksler; finalize path'ten
// yalnız UZANTIYI bilir, bu yüzden ters eşleme gerekir.
const EXT_TO_CONTENT_TYPE: Record<string, string> = Object.fromEntries(
  Object.entries(CONTENT_TYPE_TO_EXT).map(([mime, ext]) => [ext, mime]),
);

// ════════════════════════════════════════════════════════════════════
// upload_sig — manage-driver-documents/index.ts'teki signUploadPath/
// verifyUploadPath AYNEN (HMAC anahtarı SUPABASE_SERVICE_ROLE_KEY'den
// türetilir, yeni bir secret EKLENMEZ). Domain-ayırıcı önek BU EF'e ÖZGÜ —
// diğer belge EF'lerinin imzaları bu EF'te KULLANILAMASIN diye.
// ════════════════════════════════════════════════════════════════════
let cachedHmacKeyPromise: Promise<CryptoKey> | null = null;

function getHmacKey(): Promise<CryptoKey> {
  if (!cachedHmacKeyPromise) {
    cachedHmacKeyPromise = (async () => {
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
      const material = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(`manage-guardian-documents:upload-sig:v1:${serviceKey}`),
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
// organization_id/child_guardian_id BURADAN türetilir (biçim + whitelist
// dışına çıkan hiçbir path ayrıştırılamaz → gecersiz_girdi). Emsalden farklı
// olarak TEK şekil (union DEĞİL) — tek scope var.
// ════════════════════════════════════════════════════════════════════
type ParsedPath = { organizationId: string; childGuardianId: string };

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

  if (parts.length === 5 && parts[1] === 'child-guardians' && parts[3] === COURT_ORDER_SEGMENT) {
    const [organizationId, , childGuardianId, , filename] = parts;
    if (!isUuid(organizationId) || !isUuid(childGuardianId)) return null;
    if (!parseFileSegment(filename)) return null;
    return { organizationId, childGuardianId };
  }

  return null;
}

async function requireUser(userClient: SupabaseClient): Promise<{ id: string } | null> {
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

// Kullanıcı client'ı ZORUNLU: `child_guardians_select` policy'si
// (20260808110000_merkez_policyler_a.sql) `role_can(…,'org.admin')` dalı
// (owner/admin org geneli) ZATEN içerdiği için rol + org-korelasyon erişimi
// bu TEK sorguda çözülür. service_role client'ı RLS'i ATLAR — bu kontrol
// ASLA onunla yapılmaz. `child_guardians`'ta `deleted_at` kolonu YOKTUR —
// `.is('deleted_at', null)` EKLENMEZ (emsalin drivers notuyla AYNI gerekçe).
async function canAccessChildGuardian(userClient: SupabaseClient, organizationId: string, childGuardianId: string): Promise<boolean> {
  const { data, error } = await userClient
    .from('child_guardians')
    .select('id')
    .eq('id', childGuardianId)
    .eq('organization_id', organizationId)
    .maybeSingle();
  return !error && Boolean(data);
}

// rol(allowedRoles içinde) + canAccessChildGuardian — dosya başındaki YETKİ
// MATRİSİ'nin HER hücresi bu tek fonksiyonun (HER ZAMAN ROL_KUMELERI.
// adminler ile) çağrılmasıyla üretilir.
// G38 — dönüş `RolBaglami | null` (null = yetkisiz); `userId` DÜŞTÜ.
async function authorize(
  userClient: SupabaseClient,
  organizationId: string,
  childGuardianId: string,
  allowedRoles: readonly string[],
): Promise<RolBaglami | null> {
  const baglam = await resolveRole(userClient, organizationId);
  if (!baglam.role || !allowedRoles.includes(baglam.role)) return null;
  if (!(await canAccessChildGuardian(userClient, organizationId, childGuardianId))) return null;
  return baglam;
}

// Brief'e ÖZGÜ guard (emsalde YOK): hedef child_guardian_id için
// guardian_court_orders satırı service_role ile (org eşleşmesi dahil) VAR
// mı? Satır RPC'de vasi kaydıyla doğar (20260814130000_g22_vasi_rpc.sql:
// 386-399) — satırsız yükleme anlamsız, request-upload'ı erkenden reddeder.
async function courtOrderRowExists(serviceClient: SupabaseClient, organizationId: string, childGuardianId: string): Promise<boolean> {
  const { data, error } = await serviceClient
    .from('guardian_court_orders')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('child_guardian_id', childGuardianId)
    .maybeSingle();
  return !error && Boolean(data);
}

async function handleRequestUpload(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationId = body.organization_id;
  const childGuardianId = body.child_guardian_id;
  if (!isUuid(organizationId) || !isUuid(childGuardianId)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // ── Kapı 1a: rol — TEK küme (adminler), dosya başı YETKİ MATRİSİ notu.
  //    `readonly string[]`e genişletilir — aksi halde `as const` tanımının
  //    dar tipi üzerinde `.includes(role)` (role: string) TS2345 verir
  //    (manage-driver-documents:303/manage-child-documents:289 kalıbı AYNEN).
  const allowedRoles: readonly string[] = ROL_KUMELERI.adminler;
  const baglam = await resolveRole(userClient, organizationId);
  if (!baglam.role || !allowedRoles.includes(baglam.role)) return err('yetkisiz');

  // ── Kapı 3: girdi ───────────────────────────────────────────────────
  const contentTypeRaw = body.content_type;
  if (typeof contentTypeRaw !== 'string') return err('gecersiz_girdi');
  const ext = CONTENT_TYPE_TO_EXT[contentTypeRaw];
  if (!ext) return err('gecersiz_girdi');
  const fileName = body.file_name;
  if (typeof fileName !== 'string' || fileName.trim().length < 1 || fileName.length > 255) {
    return err('gecersiz_girdi');
  }

  // ── Org-korelasyon + erişim (Kapı 1b) ──────────────────────────────
  if (!(await canAccessChildGuardian(userClient, organizationId, childGuardianId))) return err('yetkisiz');

  // ── Kapı 4: hedef satır var mı (brief'e özgü guard, emsalde YOK) ───
  if (!(await courtOrderRowExists(serviceClient, organizationId, childGuardianId))) return err('gecersiz_girdi');

  const path = `${organizationId}/child-guardians/${childGuardianId}/${COURT_ORDER_SEGMENT}/${crypto.randomUUID()}.${ext}`;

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

  // request-upload'ı GERÇEKTEN İSTEYEN kullanıcı ile finalize'i ÇAĞIRAN AYNI
  // mı? (emsal İLE AYNI gerekçe).
  if (!(await verifyUploadPath(body.path as string, user.id, body.upload_sig))) return err('gecersiz_girdi');

  // ── Kapı 1a + org-korelasyon/erişim — request-upload'daki AYNI
  //    kapılar BURADA TEKRAR uygulanır (emsal İLE AYNI sertleştirme: bu karar
  //    path öneki gibi ÖRTÜK bir şeye DEĞİL, AÇIK bir yeniden-kontrole
  //    dayanır — finalize'da kapılar "zaten bakıldı" diye ATLANMAZ). ───────
  const baglam = await authorize(userClient, parsed.organizationId, parsed.childGuardianId, ROL_KUMELERI.adminler);
  if (!baglam) {
    return err('yetkisiz');
  }

  // Nesne gerçekten yüklendi mi? (emsalin list+search kalıbı AYNEN).
  const lastSlash = (body.path as string).lastIndexOf('/');
  const folder = (body.path as string).slice(0, lastSlash);
  const filename = (body.path as string).slice(lastSlash + 1);
  const { data: files, error: listError } = await serviceClient.storage.from(BUCKET).list(folder, { search: filename });
  if (listError) throw listError;
  const found = (files ?? []).find((f) => f.name === filename);
  if (!found) return err('nesne_bulunamadi');

  // Boyut sınırı — istemci BEYANI yerine GERÇEKTEN yüklenen nesnenin storage
  // metadata'sındaki boyuttan (spoof EDİLEMEZ) doğrulanır — aşan nesne HEMEN
  // silinir (emsal AYNEN).
  const uploadedSize = (found.metadata as { size?: number } | null)?.size;
  if (typeof uploadedSize === 'number' && uploadedSize > MAX_UPLOAD_BYTES) {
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

  // Eski dosya yolu — update'ten ÖNCE okunur (best-effort silme SONRA yapılır,
  // brief'in "AYNI akışta audit → eski dosya best-effort silinir" sırası AYNEN).
  const { data: existingRow, error: existingError } = await serviceClient
    .from('guardian_court_orders')
    .select('document_path')
    .eq('organization_id', parsed.organizationId)
    .eq('child_guardian_id', parsed.childGuardianId)
    .maybeSingle();
  if (existingError) throw existingError;

  // Fix turu 1 (Opus incelemesi IMPORTANT 1) — hedef satır GERÇEKTEN yok
  // İSE (RPC'nin yarattığı satır silinmiş/hiç yok) sessizce 200 dönmek YETİM
  // storage nesnesi + SAHTE audit kaydı üretirdi (UPDATE 0 satır etkiler,
  // hata FIRLATMAZ). Boyut-aşımı/magic-byte telafi kalıbı BİREBİR: nesne
  // SİLİNİR + err döner; audit YAZILMAZ (bu dal DB satırına HİÇ dokunmadı).
  if (!existingRow) {
    await serviceClient.storage.from(BUCKET).remove([body.path as string]);
    return err('nesne_bulunamadi');
  }
  const oldPath = (existingRow as { document_path: string | null }).document_path;

  // TASARIM KARARI (brief AYNEN): bu EF satır YARATMAZ (satırı vasi kaydıyla
  // upsert_child_with_guardians RPC'si yaratır) — UPDATE, upsert DEĞİL;
  // court_decision_date/no/name kolonlarına HİÇ DOKUNULMAZ (yalnız
  // document_path). WHERE'deki organization_id + child_guardian_id eşleşmesi
  // Faz 1'in bileşik FK'siyle ZATEN garanti altında olan org-korelasyonun EF
  // katmanındaki tekrarıdır (derinlemesine savunma, emsal İLE AYNI ilke).
  const { error: updateError } = await serviceClient
    .from('guardian_court_orders')
    .update({ document_path: body.path as string })
    .eq('organization_id', parsed.organizationId)
    .eq('child_guardian_id', parsed.childGuardianId);
  if (updateError) throw updateError;

  // Audit — veri-minimizasyonu (brief AYNEN): diff dosya yolu/kişi adı/
  // mahkeme bilgisi TAŞIMAZ. Fix turu 1 (Opus incelemesi IMPORTANT 2 —
  // kontrolör ruling'i, audit-actions.ts `AUDIT_ACTIONS` kataloğuyla AYNI): emsalin
  // `driver.photo_updated`'daki `cleared` bayrağı AYNEN geri getirildi —
  // finalize `cleared: false`, delete `cleared: true` yazar.
  const { error: auditError } = await serviceClient.from('audit_log').insert({
    organization_id: parsed.organizationId,
    actor_id: user.id,
    action: 'child_guardian.court_document_updated',
    entity_type: 'child_guardian',
    entity_id: parsed.childGuardianId,
    diff: { child_guardian_id: parsed.childGuardianId, cleared: false },
  });
  if (auditError) throw auditError;

  // Eski dosya varsa best-effort silme — manage-media/index.ts `handleDelete`'in
  // "atomik yazı önce, storage silme best-effort sonra" ilkesi AYNEN: DB
  // satırı + audit ZATEN yazıldı, storage silme başarısız olursa yetim nesne
  // kabul edilir (UI kırılmaz); ASLA throw ETMEZ.
  if (oldPath && oldPath !== (body.path as string)) {
    const { error: removeOldError } = await serviceClient.storage.from(BUCKET).remove([oldPath]);
    if (removeOldError) {
      console.error('manage-guardian-documents finalize: eski dosya silme basarisiz (yetim nesne)', removeOldError);
    }
  }

  return json(200, { path: body.path });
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

  const baglam = await authorize(userClient, parsed.organizationId, parsed.childGuardianId, ROL_KUMELERI.adminler);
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

  const baglam = await authorize(userClient, parsed.organizationId, parsed.childGuardianId, ROL_KUMELERI.adminler);
  if (!baglam) {
    return err('yetkisiz');
  }

  const { error: removeError } = await serviceClient.storage.from(BUCKET).remove([body.path as string]);
  if (removeError) throw removeError;

  // Sarkan referans BIRAKMA (emsalin AYNI veri-bütünlüğü sertleştirmesi):
  // yalnız SİLİNEN path hâlâ güncel document_path İSE temizlenir (bir yarış
  // durumunda YENİ bir document_path'i yanlışlıkla temizlemez — son `.eq`
  // yarış guard'ı).
  const { error: clearError } = await serviceClient
    .from('guardian_court_orders')
    .update({ document_path: null })
    .eq('organization_id', parsed.organizationId)
    .eq('child_guardian_id', parsed.childGuardianId)
    .eq('document_path', body.path as string);
  if (clearError) throw clearError;

  // Silme de finalize KADAR audit'lenir (G21 karar (d) emsali) — AYNI
  // anahtar, AYNI minimal diff alanları; `cleared: true` finalize'daki
  // `false`'tan AYIRT EDER (fix turu 1, Opus incelemesi IMPORTANT 2).
  const { error: auditError } = await serviceClient.from('audit_log').insert({
    organization_id: parsed.organizationId,
    actor_id: user.id,
    action: 'child_guardian.court_document_updated',
    entity_type: 'child_guardian',
    entity_id: parsed.childGuardianId,
    diff: { child_guardian_id: parsed.childGuardianId, cleared: true },
  });
  if (auditError) throw auditError;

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
    hataGunlugeYaz({ function: 'manage-guardian-documents' }, e);
    return json(500, { error: 'bilinmeyen' });
  }
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer;
// handleRequest'in İÇİ HİÇ DEĞİŞMEDİ.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
