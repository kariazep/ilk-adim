// Evrak (child_documents.file_path) + mazeret-belgesi (absence-notice ek'i)
// imzalı yükleme Edge Function'ı (Dalga 3 sağlık & kayıt Görev 13 brief'i:
// .superpowers/sdd/2026-08-05-dalga-3-saglik-kayit/gorev-13-brief.md).
// `documents` bucket'ına (20260804100000_kura_tutanak_bucket.sql, private)
// istemciden HİÇBİR YENİ storage policy AÇILMADI — tüm erişim BU EF'in
// service_role client'ından geçer (manage-media/index.ts emsali BİREBİR:
// CORS/json/hata-eşleme/HMAC upload_sig/aksiyon iskeleti oradan kopyalandı).
//
// YOL ŞEMASI (spec yapı taşı 6) — aksiyonun kendisi organization_id/child_id
// PARAMETRE olarak ALMAZ (yalnız request-upload alır); finalize/sign-view/
// delete TAMAMEN `path`ten TÜRETİLİR (`parsePath`) — path'in bütünlüğü
// `upload_sig` HMAC'i ile (yalnız finalize'de) veya path'in KENDİSİNİN
// biçim/whitelist doğrulamasıyla (sign-view/delete) garanti edilir:
//   {organization_id}/children/{child_id}/{doc_type}/{uuid}.{ext}   (child-document)
//   {organization_id}/absence-notices/{child_id}/{uuid}.{ext}       (absence-notice)
//
// YETKİ MATRİSİ (Y5-2, 2026-12-07 — veli hiçbir eyleme giremez):
//   children/…         → owner/admin (org geneli) + teacher-of-child:
//                         yükle/finalize/sign-view/sil — HEPSİ bu üçlü.
//   absence-notices/…  → yükle/finalize: HİÇ KİMSE (herkese `yetkisiz`; bu
//                         iki eylem yalnız veliye açıktı, veli tarafı Y5-2'de
//                         kalktı — yeni mazeret belgesi yüklenemez);
//                         sign-view: personel (owner/admin/teacher-of-child) —
//                         önceden yüklenmiş belgeleri görüntülemek için;
//                         sil: YALNIZ owner/admin.
//
// `authorize()` tek bir sorguya (children_select RLS — org geneli owner/
// admin | current_teacher_child_ids(), bkz. 20260727221226_domain_core.sql;
// veli dalı 20261208100000_y5_veli_tarafi.sql ile kalktı) DAYANIR: rol +
// org-korelasyon + rol-özel daraltmanın (silinen yazı taslağı programının gelişim raporu kapısı
// emsali) ÜÇÜNÜ TEK sorguda doğru ayırt eder — bulunamayan/yetkisiz-olunan
// çocuk AYNI 'yetkisiz'e düşer (bilgi sızdırmaz).
//
// HATA EŞLEMESİ NOTU (brief'in Adım 2 metniyle FARK — rapora yazılan
// sayım çelişkisi): brief dosyasının Adım 2'si veli/children ve org-B için
// `403` yazıyor; bu EF'te (ve tüm kod tabanında, manage-media ERROR_STATUS'u
// dahil) `yetkisiz` KANONİK olarak HER YERDE 401'dir. Görev talimatının
// kendisi de (görev metni) veli/children için AÇIKÇA 401 diyor — bu EF o
// kanonik/tutarlı yorumu izler, brief'in 403'ü göz ardı edilir (kaynak/emsal
// spec'i yener).
//
// GÜNCELLEME (G45 Görev 9, 2026-09-03): yukarıdaki paragraf yazıldığında
// (Dalga 3 Görev 13) bu domain'de health_data rıza kapısı YOKTU (G12
// TASARIM KARARI 1) — bu artık DOĞRU DEĞİL. G45 evrak takibi katalog
// modeliyle birlikte `asi-karti`/`ram-heyet-raporu` belge türlerinin
// taranmış kopyası yüklenirken (yalnız request-upload/finalize, yalnız bu
// iki tür) çocuğun geçerli health_data açık rızası aranır; yoksa `riza_yok`
// (403) — bkz. RIZA_GEREKEN_TURLER. "Teslim alındı" işareti (set_child_
// document RPC'si — bu EF'ten GEÇMEZ, frontend'den DOĞRUDAN çağrılır) bu
// kapıdan MUAFTIR — Dalga 3 TASARIM KARARI 1 (işaretin kendisi sağlık
// verisi DEĞİL) hâlâ GEÇERLİ, yalnız DOSYA yüklemesi için istisna EKLENDİ.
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

// manage-media/index.ts ERROR_STATUS İLE AYNI kanonik eşleme (§18). G45
// Görev 9 — `riza_yok` (403, manage-media/manage-bulletin-photos İLE AYNI
// kanonik statü) ve `gecersiz_durum` (409, manage-attendance-alerts/manage-
// child/manage-payment-receipts İLE AYNI kanonik statü — repo
// genelinde BU koda HER YERDE 409 verilir) EKLENDİ.
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  riza_yok: 403,
  // G45 Faz 2 Görev 4B — rıza VAR ama `text_version`'ı aktif `legal_texts`
  // sürümüyle EŞLEŞMİYOR (bkz. saglikRizasiDurumu). `riza_yok`'tan (hiç rıza
  // yok) AYRI kod: personelin göreceği eylem farklı (ilk rıza isteği vs.
  // velinin güncel metni onaylaması).
  riza_bayat: 403,
  nesne_bulunamadi: 404,
  gecersiz_durum: 409,
};

function err(code: string): Response {
  return json(ERROR_STATUS[code] ?? 500, { error: code });
}

// _shared/idempotency.ts'teki UUID_PATTERN İLE AYNI desen — manage-media
// emsalindeki gerekçeyle (Deno/npm paket sınırı) küçük sabitler EF'ler
// arasında KOPYALANIR, ortak modülden import EDİLMEZ.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

const BUCKET = 'documents';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // brief AYNEN — 10 MB
const SIGN_VIEW_TTL_SECONDS = 3600; // brief AYNEN — 1 saat

// G45 Görev 9 — sabit sekiz slug listesi (packages/shared/src/documents.ts
// DOCUMENT_TYPE_SLUGS'ın buradaki eski kopyası) KALDIRILDI: doc_type artık
// document_catalog'dan (organization_id, doc_type bileşik anahtarı,
// 20260903100000_g45_evrak_katalog_sema.sql) TEK KAYNAK olarak doğrulanır
// (bkz. handleRequestUpload/handleFinalize'deki katalog kapısı). Burada
// yalnız BİÇİM (path/foldering güvenliği) kontrol edilir — desen document_
// catalog_doc_type_check CHECK'i İLE AYNI (`^[a-z0-9-]{3,40}$`).
const DOC_TYPE_PATTERN = /^[a-z0-9-]{3,40}$/;
function isDocTypeFormat(value: unknown): value is string {
  return typeof value === 'string' && DOC_TYPE_PATTERN.test(value);
}

// G45 E9 (KVKK md.6): bu iki tür ıslak belgede özel nitelikli sağlık verisi
// taşır. Taranmış kopya yüklenecekse (request-upload/finalize) çocuğun
// health_data açık rızası aranır; yoksa `riza_yok` (403). "Teslim alındı"
// işareti (set_child_document RPC'si — bu EF'ten GEÇMEZ, frontend'den
// DOĞRUDAN çağrılır) bu kapıdan MUAFTIR — işaretin kendisi sağlık verisi
// DEĞİLDİR (Dalga 3 TASARIM KARARI 1, dosya başı notu).
const RIZA_GEREKEN_TURLER = new Set(['asi-karti', 'ram-heyet-raporu']);

// content_type beyaz listesi (brief AYNEN: pdf/jpg/png/webp) → dosya uzantısı.
// manage-media'nın CONTENT_TYPE_MAP kalıbı AYNEN — istemci content_type'ı
// yalnız request-upload'da (uzantı SEÇMEK için) kullanılır; finalize/sign-
// view/delete uzantıyı path'in KENDİSİNDEN türetir (EF'in KENDİ ürettiği
// path — istemci beyanına HİÇ güvenilmez, manage-media düzeltme turu 1
// Minor #3 dersiyle AYNI ilke).
const CONTENT_TYPE_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const EXT_WHITELIST = new Set(Object.values(CONTENT_TYPE_TO_EXT));

// CONTENT_TYPE_TO_EXT'in TERSİ (uzantı → HAM mime) — v1.1 G5: magic-byte
// kontrolü (`magicByteGecerli`) MAGIC_IMZALAR'ı ham mime ile indeksler;
// finalize path'ten yalnız UZANTIYI bilir, bu yüzden ters eşleme gerekir.
const EXT_TO_CONTENT_TYPE: Record<string, string> = Object.fromEntries(
  Object.entries(CONTENT_TYPE_TO_EXT).map(([mime, ext]) => [ext, mime]),
);

// ════════════════════════════════════════════════════════════════════
// upload_sig — manage-media/index.ts'teki signUploadPath/verifyUploadPath
// AYNEN (HMAC anahtarı SUPABASE_SERVICE_ROLE_KEY'den türetilir, yeni bir
// secret EKLENMEZ). Domain-ayırıcı önek BU EF'e ÖZGÜ ('manage-media:...'
// DEĞİL) — iki EF'in imzaları birbirinin yerine KULLANILAMASIN diye.
// ════════════════════════════════════════════════════════════════════
let cachedHmacKeyPromise: Promise<CryptoKey> | null = null;

function getHmacKey(): Promise<CryptoKey> {
  if (!cachedHmacKeyPromise) {
    cachedHmacKeyPromise = (async () => {
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
      const material = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(`manage-child-documents:upload-sig:v1:${serviceKey}`),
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
// organization_id/child_id/doc_type BURADAN türetilir (biçim + whitelist
// dışına çıkan hiçbir path ayrıştırılamaz → gecersiz_girdi).
// ════════════════════════════════════════════════════════════════════
type ParsedPath =
  | { scope: 'child-document'; organizationId: string; childId: string; docType: string }
  | { scope: 'absence-notice'; organizationId: string; childId: string };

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

  if (parts.length === 5 && parts[1] === 'children') {
    const [organizationId, , childId, docType, filename] = parts;
    if (!isUuid(organizationId) || !isUuid(childId) || !isDocTypeFormat(docType)) return null;
    if (!parseFileSegment(filename)) return null;
    return { scope: 'child-document', organizationId, childId, docType };
  }

  if (parts.length === 4 && parts[1] === 'absence-notices') {
    const [organizationId, , childId, filename] = parts;
    if (!isUuid(organizationId) || !isUuid(childId)) return null;
    if (!parseFileSegment(filename)) return null;
    return { scope: 'absence-notice', organizationId, childId };
  }

  return null;
}

async function requireUser(userClient: SupabaseClient): Promise<{ id: string } | null> {
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

// TEK sorguda org-korelasyon + rol-özel daraltma: `children_select` RLS'i
// (20260727221226_domain_core.sql; veli dalı Y5-2'de kalktı) owner/admin'i
// org geneline, teacher'ı current_teacher_child_ids()'e ZATEN daraltıyor —
// silinen yazı taslağı programındaki gelişim raporu kapısının "TEK sorguda teacher-of-child" kalıbının çocuk-genel HALİ.
async function canAccessChild(userClient: SupabaseClient, organizationId: string, childId: string): Promise<boolean> {
  const { data, error } = await userClient
    .from('children')
    .select('id')
    .eq('id', childId)
    .eq('organization_id', organizationId)
    .is('deleted_at', null)
    .maybeSingle();
  return !error && Boolean(data);
}

// rol(ALLOWED_ROLES içinde) + canAccessChild — dosya başındaki YETKİ
// MATRİSİ'nin HER hücresi bu tek fonksiyonun farklı allowedRoles'larla
// çağrılmasıyla üretilir.
// G38 — dönüş tipi `RolBaglami | null` (null = yetkisiz); ikinci bir
// round-trip açılmaz. `userId` parametresi DÜŞTÜ (ef_rol_baglami auth.uid()
// kullanır).
async function authorize(
  userClient: SupabaseClient,
  organizationId: string,
  childId: string,
  allowedRoles: readonly string[],
): Promise<RolBaglami | null> {
  const baglam = await resolveRole(userClient, organizationId);
  if (!baglam.role || !allowedRoles.includes(baglam.role)) return null;
  if (!(await canAccessChild(userClient, organizationId, childId))) return null;
  return baglam;
}

// G45 Faz 2 Görev 4B — sağlık rızası kapısı ARTIK SÜRÜM-DUYARLI.
// Önceki hâli yalnız `revoked_at is null` bakıyordu; bu, hukuki metnin yeni
// bir sürümü yayımlandığında ESKİ sürüm kapsamında verilmiş bir rızanın yeni
// kapsamı (aşı kartı / RAM raporu taraması, v3.0-2026-09) yetkilendirmesine
// izin veriyordu. Rıza, kapsamadığı bir işlemeyi meşrulaştıramaz.
//
// Üç çağrı yeri (request-upload / finalize / sign-view) AYNI yardımcıyı
// çağırır — sorgu kopyalanmaz (Faz 1 KK6 dersi).
type RizaDurumu = 'gecerli' | 'yok' | 'bayat';

async function saglikRizasiDurumu(
  serviceClient: SupabaseClient,
  organizationId: string,
  childId: string,
): Promise<RizaDurumu> {
  // Kanonik kaynak `consents` — durum YALNIZ `revoked_at is null`ten okunur
  // (`granted` revoke'da DEĞİŞMEZ, repo kuralı — manage-media/index.ts'in
  // `photo` rızası İLE AYNI ilke, assertConsentOrDeclaration emsali).
  const { data: riza } = await serviceClient
    .from('consents')
    .select('id,text_version')
    .eq('organization_id', organizationId)
    .eq('subject_type', 'child')
    .eq('subject_id', childId)
    .eq('consent_type', 'health_data')
    .is('revoked_at', null)
    .maybeSingle();
  if (!riza) return 'yok';

  // Aktif sürüm = legal_texts'in en son yayımlanan satırı (save_legal_text ve
  // upgrade_legal_texts_vN İLE AYNI mekanizma — ayrı bir "aktif" bayrağı YOK).
  // Düzeltme turu 1 Important #1 — `error` da destructure EDİLİR: yukarıdaki
  // `consents` sorgusunda aynı yutma fail-CLOSED sonuç verir ('yok'), ama
  // BURADA fail-OPEN'a düşerdi (`data === null` hem "gerçek sorgu hatası" hem
  // "okul hiç metin yayımlamamış" durumunda aynı görünür — ikincisi BİLİNÇLİ
  // bir muafiyettir, birincisi bir ARIZADIR ve bu muafiyetin arkasına
  // saklanamaz). Hata varsa EF'in geri kalanındaki kalıba uyulur: throw → 500
  // (handleRequest'in dış try/catch'i yakalar) — sessizce açık kapı yerine
  // gürültülü arıza.
  const { data: metin, error: metinError } = await serviceClient
    .from('legal_texts')
    .select('surum')
    .eq('organization_id', organizationId)
    .eq('consent_type', 'health_data')
    .order('yayinlandi_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (metinError) throw metinError;

  // Okul hiç metin yayımlamamışsa (legal_texts boş — sorgu HATASIZ ama
  // `metin` yine null) sürüm karşılaştırması yapılamaz — mevcut rıza GEÇERLİ
  // sayılır. Kapıyı burada kapatmak, metni olmayan bir okulda çalışan bir
  // akışı sebepsiz kırardı. Bu dala yalnız `metinError` YOKKEN girilir.
  if (!metin) return 'gecerli';

  return riza.text_version === metin.surum ? 'gecerli' : 'bayat';
}

async function handleRequestUpload(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationId = body.organization_id;
  const childId = body.child_id;
  const scope = body.scope;
  if (!isUuid(organizationId) || !isUuid(childId)) return err('gecersiz_girdi');
  if (scope !== 'child-document' && scope !== 'absence-notice') return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // Y5-2 — absence-notice yüklemesi yalnız veliye açıktı; veli tarafı kalktı,
  // bu kapsamda yükleme herkese `yetkisiz` döner (yöneticinin önceden aldığı yanıt).
  if (scope === 'absence-notice') return err('yetkisiz');

  // ── Kapı 1a: rol ─────────────────────────────────────────────────────
  const allowedRoles: readonly string[] = ROL_KUMELERI.personel;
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

  if (!isDocTypeFormat(body.doc_type)) return err('gecersiz_girdi');
  const docType = body.doc_type;

  // ── Org-korelasyon + rol-özel daraltma (Kapı 1b) ───────────────────────
  if (!(await canAccessChild(userClient, organizationId, childId))) return err('yetkisiz');

  // ── Kapı 4 (G45 Görev 9): katalog aktiflik/dosya izni + sağlık rızası —
  //    çocuk erişimi doğrulandıktan SONRA, storage işleminden (createSigned-
  //    UploadUrl) ÖNCE (spec §4.4, E9 tasarım kararı). ─────────────────────
  const { data: katalog } = await serviceClient
    .from('document_catalog')
    .select('aktif, dosya_izinli')
    .eq('organization_id', organizationId)
    .eq('doc_type', docType)
    .maybeSingle();
  if (!katalog || !katalog.aktif || !katalog.dosya_izinli) {
    return err('gecersiz_durum');
  }

  if (RIZA_GEREKEN_TURLER.has(docType)) {
    const durum = await saglikRizasiDurumu(serviceClient, organizationId, childId);
    if (durum === 'yok') return err('riza_yok');
    if (durum === 'bayat') return err('riza_bayat');
  }

  const path = `${organizationId}/children/${childId}/${docType}/${crypto.randomUUID()}.${ext}`;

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
  // AYNI mı? (manage-media düzeltme turu 1, Important #2 İLE AYNI gerekçe).
  if (!(await verifyUploadPath(body.path as string, user.id, body.upload_sig))) return err('gecersiz_girdi');

  // Y5-2 — absence-notice finalize'ı yalnız veliye açıktı; veli tarafı kalktı,
  // bu kapsamda finalize herkese `yetkisiz` döner (yöneticinin önceden aldığı yanıt).
  if (parsed.scope === 'absence-notice') return err('yetkisiz');

  // ── Kapı 1a + org-korelasyon/rol-özel daraltma — request-
  //    upload'daki AYNI kapılar BURADA TEKRAR uygulanır (manage-media
  //    düzeltme turu 1, Important #1 İLE AYNI sertleştirme: bu karar path
  //    öneki gibi ÖRTÜK bir şeye DEĞİL, AÇIK bir yeniden-kontrole dayanır). ─
  const baglam = await authorize(userClient, parsed.organizationId, parsed.childId, ROL_KUMELERI.personel);
  if (!baglam) {
    return err('yetkisiz');
  }

  // ── Kapı 4 (G45 Görev 9): katalog aktiflik/dosya izni + sağlık rızası —
  //    handleRequestUpload'daki AYNI kapı BURADA TEKRAR uygulanır (manage-
  //    media düzeltme turu 1, Important #1 İLE AYNI sertleştirme gerekçesi:
  //    bu dosyadaki diğer güvenlik kapıları gibi ÖRTÜK yeniden-kullanım
  //    yerine AÇIK yeniden-kontrol) — çocuk erişimi (authorize) doğrulandıktan
  //    SONRA, storage işleminden (storage.list) ÖNCE. ─────────────────────
  const { data: katalog } = await serviceClient
    .from('document_catalog')
    .select('aktif, dosya_izinli')
    .eq('organization_id', parsed.organizationId)
    .eq('doc_type', parsed.docType)
    .maybeSingle();
  if (!katalog || !katalog.aktif || !katalog.dosya_izinli) {
    return err('gecersiz_durum');
  }

  if (RIZA_GEREKEN_TURLER.has(parsed.docType)) {
    const durum = await saglikRizasiDurumu(serviceClient, parsed.organizationId, parsed.childId);
    if (durum === 'yok') return err('riza_yok');
    if (durum === 'bayat') return err('riza_bayat');
  }

  // Nesne gerçekten yüklendi mi? (manage-media'nın list+search kalıbı AYNEN).
  const lastSlash = (body.path as string).lastIndexOf('/');
  const folder = (body.path as string).slice(0, lastSlash);
  const filename = (body.path as string).slice(lastSlash + 1);
  const { data: files, error: listError } = await serviceClient.storage.from(BUCKET).list(folder, { search: filename });
  if (listError) throw listError;
  const found = (files ?? []).find((f) => f.name === filename);
  if (!found) return err('nesne_bulunamadi');

  // 10 MB sınırı — brief'in request-upload sözleşmesi `size_bytes` TAŞIMAZ
  // (manage-media'nın aksine), bu yüzden sınır istemci BEYANI yerine
  // GERÇEKTEN yüklenen nesnenin storage metadata'sındaki boyuttan (spoof
  // EDİLEMEZ) doğrulanır — aşan nesne HEMEN silinir (yarım/aşırı büyük
  // dosya kalıcı KALMAZ).
  const uploadedSize = (found.metadata as { size?: number } | null)?.size;
  if (typeof uploadedSize === 'number' && uploadedSize > MAX_UPLOAD_BYTES) {
    await serviceClient.storage.from(BUCKET).remove([body.path as string]);
    return err('gecersiz_girdi');
  }

  // v1.1 G5 — magic-byte imza kapısı: content_type/uzantı beyanı (parsePath'in
  // EXT_WHITELIST doğrulaması) yeterli DEĞİLDİR; nesnenin GERÇEK ilk baytları
  // path uzantısından türetilen ham mime imzasıyla karşılaştırılır. Uyuşmazlıkta
  // nesne SİLİNİR (boyut-aşımı telafi kalıbı BİREBİR — remove + err).
  const ext = filename.slice(filename.lastIndexOf('.') + 1).toLowerCase();
  const rawContentType = EXT_TO_CONTENT_TYPE[ext];
  if (!rawContentType || !(await magicByteGecerli(serviceClient, BUCKET, body.path as string, rawContentType))) {
    await serviceClient.storage.from(BUCKET).remove([body.path as string]);
    return err('gecersiz_girdi');
  }

  // Y8-1 — "Değiştir"de eski dosya: yol, yeni kayıt yazılmadan ÖNCE veritabanından okunur (istemciden alınmaz);
  // silme kayıt ve işlem kaydı yazıldıktan SONRA yapılır (manage-guardian-documents `handleFinalize` kalıbı).
  const { data: eskiSatir, error: eskiHatasi } = await serviceClient
    .from('child_documents')
    .select('file_path')
    .eq('organization_id', parsed.organizationId)
    .eq('child_id', parsed.childId)
    .eq('doc_type', parsed.docType)
    .maybeSingle();
  if (eskiHatasi) throw eskiHatasi;
  const eskiYol = (eskiSatir as { file_path: string | null } | null)?.file_path ?? null;

  // TASARIM KARARI (G12 devir notu AYNEN): file_path'i YAZAR, `durum`a HİÇ
  // DOKUNMAZ — upsert payload'ında `durum` YOK, bu yüzden mevcut satırda
  // değişmez; YENİ satırda tablo DEFAULT'u ('bekleniyor') uygulanır.
  // (`is_submitted` G59'da düşürüldü — 20260911100000_g59_is_submitted_dusurme.sql.)
  const { error: upsertError } = await serviceClient.from('child_documents').upsert(
    {
      organization_id: parsed.organizationId,
      child_id: parsed.childId,
      doc_type: parsed.docType,
      file_path: body.path as string,
      updated_by: user.id,
    },
    { onConflict: 'organization_id,child_id,doc_type' },
  );
  if (upsertError) throw upsertError;

  // Audit — veri-minimizasyonu (G12 devir notu AYNEN): diff dosya yolu/
  // isim TAŞIMAZ; entity_id çocuğun id'si (set_child_document'taki AYNI
  // kalıp), entity_type 'child_document'.
  const { error: auditError } = await serviceClient.from('audit_log').insert({
    organization_id: parsed.organizationId,
    actor_id: user.id,
    action: 'child_document.updated',
    entity_type: 'child_document',
    entity_id: parsed.childId,
    diff: { doc_type: parsed.docType },
  });
  if (auditError) throw auditError;

  await eskiDosyayiSil(serviceClient, eskiYol, body.path as string, folder);

  return json(200, { path: body.path });
}

// Y8-1 — yenilenen dosyanın eskisini kovadan siler. Yalnız eski yol yeni dosyanın klasöründeyse (kalan kısımda `/`
// yok) ve yeni yoldan farklıysa: veritabanındaki bozuk bir değer başka bir kişinin dosyasını sildiremez, aynı yol
// yeniden gelirse yeni dosya silinmez. Best-effort: kayıt zaten yazıldı, silme düşerse işlem başarılı sayılır; günlüğe
// yalnız program adı, kova ve hata iletisi yazılır (yol yazılmaz).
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
  if (error) console.error('manage-child-documents finalize: eski dosya silinemedi', BUCKET, error.message);
}

async function handleSignView(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const parsed = parsePath(body.path);
  if (!parsed) return err('gecersiz_girdi');

  // G38 — `user` değişkeni burada ARTIK kullanılmıyor (authorize userId
  // almıyor); kimlik kapısı aynen duruyor.
  if (!(await requireUser(userClient))) return err('yetkisiz');

  // children/… ve absence-notices/… → yalnız personel (owner/admin/
  // teacher-of-child); veli dalı Y5-2'de kalktı.
  const baglam = await authorize(userClient, parsed.organizationId, parsed.childId, ROL_KUMELERI.personel);
  if (!baglam) {
    return err('yetkisiz');
  }

  // ── I6a inceleme düzeltmesi (final bütün-dal incelemesi, Ruling R14):
  //    rıza kapısı eskiden YALNIZ yükleme yolunda (request-upload/finalize)
  //    vardı — health_data rızası SONRADAN geri çekilirse (revoked_at
  //    dolunca) aşı kartı/RAM raporu için bu uç hâlâ imzalı URL üretiyordu.
  //    KVKK'da rıza geri çekilmesi İŞLEMEYİ DURDURMALIDIR. request-upload/
  //    finalize'deki AYNI kapı (erişim doğrulaması SONRASI, storage
  //    işleminden ÖNCE) burada da uygulanır — katalog aktiflik/dosya_izinli
  //    denetimi BURAYA TAŞINMADI (o ikisi yalnız YAZMA yolunun kapısıdır,
  //    sign-view zaten var olan bir dosyayı GÖRÜNTÜLER; kapsam yalnız rıza).
  //    `pii.viewed` audit kaydı (spec §9) BU UÇTAN DEĞİL, İSTEMCİDEN yazılır —
  //    G45 Faz 2 Görev 4 (E15 kararı): features/documents/api.ts
  //    `supabase.rpc('log_pii_view', { p_entity_type: 'child_document', … })`,
  //    beyaz liste 20260904110000_g45_pii_evrak_gorunumu.sql, pgTAP 34.
  //    (G74 yorum düzeltmesi — eski "Faz 2'ye devredildi" notu bayattı.)
  if (parsed.scope === 'child-document' && RIZA_GEREKEN_TURLER.has(parsed.docType)) {
    const durum = await saglikRizasiDurumu(serviceClient, parsed.organizationId, parsed.childId);
    if (durum === 'yok') return err('riza_yok');
    if (durum === 'bayat') return err('riza_bayat');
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

  // children/… → personel (owner/admin/teacher-of-child) silebilir. absence-
  // notices/… → YALNIZ owner/admin (brief AYNEN).
  const allowedRoles: readonly string[] = parsed.scope === 'child-document' ? ROL_KUMELERI.personel : ROL_KUMELERI.adminler;
  const baglam = await authorize(userClient, parsed.organizationId, parsed.childId, allowedRoles);
  if (!baglam) {
    return err('yetkisiz');
  }

  const { error: removeError } = await serviceClient.storage.from(BUCKET).remove([body.path as string]);
  if (removeError) throw removeError;

  if (parsed.scope === 'child-document') {
    // Sarkan referans BIRAKMA (brief'in AÇIKÇA belirtmediği ama manage-
    // media'nın handleDelete'inin de aynı ilkeyle DB satırını sildiği bir
    // veri-bütünlüğü sertleştirmesi): yalnız SİLİNEN path hâlâ güncel
    // file_path İSE temizlenir (bir yarış durumunda YENİ bir file_path'i
    // yanlışlıkla temizlemez).
    const { error: clearError } = await serviceClient
      .from('child_documents')
      .update({ file_path: null, updated_by: user.id })
      .eq('organization_id', parsed.organizationId)
      .eq('child_id', parsed.childId)
      .eq('doc_type', parsed.docType)
      .eq('file_path', body.path as string);
    if (clearError) throw clearError;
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
    hataGunlugeYaz({ function: 'manage-child-documents' }, e);
    return json(500, { error: 'bilinmeyen' });
  }
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer;
// handleRequest'in İÇİ HİÇ DEĞİŞMEDİ.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
