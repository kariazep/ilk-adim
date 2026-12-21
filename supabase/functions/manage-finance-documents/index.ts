// G99 Koşu B — gelir/gider kaydının kanıt belgesi (fatura, makbuz vb.) için
// imzalı yükleme/görüntüleme/silme Edge Function'ı. `manage-driver-documents/
// index.ts`'in KLONU (CORS/json/hata-eşleme/HMAC upload_sig/aksiyon iskeleti,
// magic-byte doğrulaması BİREBİR aynı kalıp). Her kayıt (gelir ya da gider)
// EN FAZLA BİR dosya taşır; dosya `incomes`/`expenses` satırının üç kolonunda
// (`file_path`, `file_mime`, `file_name`) yaşar.
//
// YOL ŞEMASI (`yol.ts` — saf modül; vitest aynı kaynağı okur):
//   {organization_id}/{income|expense}/{entry_id}/{uuid}.{ext}
// Yalnız request-upload org/kayıt kimliğini PARAMETRE olarak alır;
// finalize/sign-view/delete bunları TAMAMEN `path`ten TÜRETİR
// (`parseFinancePath`). İstemci content_type'ı yalnız uzantı SEÇMEK için
// kullanılır; mime uzantıdan türetilir, istemci beyanına güvenilmez.
//
// YETKİ MATRİSİ — TEK küme, İKİ scope, DÖRT aksiyon: `ROL_KUMELERI.
// aidatYonetimi` (owner/admin; muhasebe rolü Y5-3'te kalktı, küme adı Y5-7'de
// değişti).
//
// SATIR ERİŞİMİ KULLANICI İSTEMCİSİYLE: `canAccessEntry`, `incomes`/`expenses`
// satırını kullanıcının kendi oturumuyla SELECT eder; RLS rol
// (`expense.manage`) + org + kampüs + silik-değil koşullarını ZATEN içerir —
// erişilemeyen kaydın satırı dönmez. Kayıt satırı
// HİÇBİR yerde service-role istemcisiyle OKUNMAZ; o istemci yalnız depo
// çağrıları, iki dosya-kolonu güncellemesi ve iki audit satırı içindir.
//
// KOVA POLİTİKASIZ: `finance-documents` kovasına hiçbir erişim politikası
// YAZILMAZ (dekont kovası TASARIM KARARI 2 / G99 KARAR 3 — RLS açık +
// politika yok = kimse erişemez); her erişim BU EF'in service-role
// istemcisinden geçer, istemci kovaya yalnız `uploadToSignedUrl` ile dokunur.
//
// SİLİK KAYIT: yumuşak silinmiş kaydın dosyası depoda KALIR (K-G99-3); EF
// silik kaydı göremez (`canAccessEntry` `deleted_at is null` arar).
//
// `file_*` YAZIMI: `expenses`'te service_role yalnız `file_path`, `file_mime`,
// `file_name` kolonlarında UPDATE taşır (kolon düzeyi grant, G99 KARAR 4);
// güncelleme payload'ına başka kolon (`updated_by`, `updated_at` …) EKLENİRSE
// service_role 42501 alır. Aktör bilgisi audit satırındadır (`actor_id`).
//
// KVKK: karşı taraf ve dosya adı kişisel veri olabilir — audit diff'i ve hata
// bağlamı yalnız tür + kayıt kimliği taşır; dosya adı ve yol HİÇBİR log
// satırına yazılmaz.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { hataGunlugeYaz } from '../_shared/hata-gunlugu.ts';
import { magicByteGecerli } from '../_shared/magic-bytes.ts';
import { ROL_KUMELERI } from '../_shared/roller.ts';
import { resolveRole } from '../_shared/rol.ts';
import type { RolBaglami } from '../_shared/rol-mantik.ts';
import { corsUygula } from '../_shared/cors.ts';
import {
  CONTENT_TYPE_TO_EXT,
  EXT_TO_CONTENT_TYPE,
  dosyaAdiTemizle,
  financePathOlustur,
  financeScopeMu,
  parseFinancePath,
  tabloAdi,
} from './yol.ts';
import type { FinanceScope } from './yol.ts';

// Access-Control-Allow-Origin BURADA YOKTUR (corsUygula ile eklenir);
// Access-Control-Allow-Headers diğer EF'lerle BİREBİR aynıdır.
const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// manage-driver-documents/index.ts ERROR_STATUS ile AYNI kanonik eşleme +
// `gecersiz_durum` (delete: satırın dosyası istenen yol değil; finalize: kayıt
// arada silindi ya da dosya yolu eşzamanlı değişti — koşullu update 0 satır
// etkiledi, yeni nesne silinir, eski dosyaya ve audit'e dokunulmaz).
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  gecersiz_durum: 409,
  nesne_bulunamadi: 404,
};

function err(code: string): Response {
  return json(ERROR_STATUS[code] ?? 500, { error: code });
}

// _shared/idempotency.ts'teki UUID_PATTERN ile AYNI desen (Deno/npm paket
// sınırı yüzünden küçük sabitler EF'ler arasında KOPYALANIR). Yalnız
// request-upload gövde kontrolü içindir; yol çözümü `yol.ts`'tedir.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

const BUCKET = 'finance-documents';
const MAX_BYTES = 10 * 1024 * 1024; // kova file_size_limit (10485760) ile AYNI
const SIGN_VIEW_TTL_SECONDS = 3600; // 1 saat

// ════════════════════════════════════════════════════════════════════
// upload_sig — manage-driver-documents/index.ts'teki signUploadPath/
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
        new TextEncoder().encode(`manage-finance-documents:upload-sig:v1:${serviceKey}`),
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

async function requireUser(userClient: SupabaseClient): Promise<{ id: string } | null> {
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

// Rol kapısı — dört aksiyonun HEPSİNDE aynı küme (dosya başı YETKİ MATRİSİ).
// `readonly string[]`e genişletilir: aksi halde `as const` dar tipi
// (`readonly ["owner","admin"]`) üzerinde `.includes(role)`
// (role: string) TS2345 verir (manage-driver-documents emsali).
// Dönüş `RolBaglami | null` (null = yetkisiz).
async function rolKapisi(userClient: SupabaseClient, organizationId: string): Promise<RolBaglami | null> {
  const baglam = await resolveRole(userClient, organizationId);
  const izinliRoller: readonly string[] = ROL_KUMELERI.aidatYonetimi;
  if (!baglam.role || !izinliRoller.includes(baglam.role)) return null;
  return baglam;
}

// Kayıt erişimi KULLANICI istemcisiyle ZORUNLU: `incomes`/`expenses` RLS'i rol +
// org + kampüs + silik-değil koşullarını ZATEN içerir, bu TEK sorguda çözülür.
// service_role istemcisi RLS'i ATLAR — bu kontrol ASLA onunla yapılmaz. Silik
// kayıt `deleted_at is null` ile elenir (dosyası depoda kalır, K-G99-3).
// Dönüş: erişim yoksa null; varsa kaydın GÜNCEL dosya yolu (yoksa null).
async function canAccessEntry(
  userClient: SupabaseClient,
  scope: FinanceScope,
  organizationId: string,
  entryId: string,
): Promise<{ filePath: string | null } | null> {
  const { data, error } = await userClient
    .from(tabloAdi(scope))
    .select('id,file_path')
    .eq('id', entryId)
    .eq('organization_id', organizationId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error || !data) return null;
  return { filePath: (data as { file_path?: string | null }).file_path ?? null };
}

async function handleRequestUpload(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationIdRaw = body.organization_id;
  const entryIdRaw = body.entry_id;
  const scope = body.scope;
  if (!isUuid(organizationIdRaw) || !isUuid(entryIdRaw) || !financeScopeMu(scope)) {
    return err('gecersiz_girdi');
  }
  // DB `file_path` CHECK'i `organization_id::text` ve `id::text` (küçük harf)
  // ile LIKE karşılaştırır — yol küçük harfli kimliklerle kurulur.
  const organizationId = organizationIdRaw.toLowerCase();
  const entryId = entryIdRaw.toLowerCase();

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // ── Kapı 1a: rol ──────────────────────────────────────────────────────
  const baglam = await rolKapisi(userClient, organizationId);
  if (!baglam) return err('yetkisiz');

  // ── Kapı 3: girdi ───────────────────────────────────────────────────
  // Beyaz liste araması `Object.hasOwn` ile: `constructor` gibi prototip
  // anahtarları "tanınan mime" sayılmaz.
  const contentType = body.content_type;
  if (typeof contentType !== 'string' || !Object.hasOwn(CONTENT_TYPE_TO_EXT, contentType)) {
    return err('gecersiz_girdi');
  }
  const ext = CONTENT_TYPE_TO_EXT[contentType];
  // Ad burada yalnız DOĞRULANIR; saklanan temiz ad finalize'da yazılır.
  if (dosyaAdiTemizle(body.file_name) === null) return err('gecersiz_girdi');

  // ── Kapı 4: kayıt erişimi (RLS: rol + org + kampüs + silik-değil) ──────
  if (!(await canAccessEntry(userClient, scope, organizationId, entryId))) return err('yetkisiz');

  const path = financePathOlustur(organizationId, scope, entryId, crypto.randomUUID(), ext);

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
  const parsed = parseFinancePath(body.path);
  if (!parsed) return err('gecersiz_girdi');
  const path = body.path as string;

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // request-upload'ı GERÇEKTEN İSTEYEN kullanıcı ile finalize'ı ÇAĞIRAN AYNI mı?
  if (!(await verifyUploadPath(path, user.id, body.upload_sig))) return err('gecersiz_girdi');

  // ── Kapı 1a + kayıt erişimi — request-upload'daki AYNI
  //    kapılar BURADA TEKRAR uygulanır (finalize'da "zaten bakıldı" diye
  //    ATLANMAZ; karar path önekine değil AÇIK yeniden-kontrole dayanır). ───
  const baglam = await rolKapisi(userClient, parsed.organizationId);
  if (!baglam) return err('yetkisiz');
  const kayit = await canAccessEntry(userClient, parsed.scope, parsed.organizationId, parsed.entryId);
  if (!kayit) return err('yetkisiz');

  // Nesne gerçekten yüklendi mi? (list + search kalıbı AYNEN).
  const lastSlash = path.lastIndexOf('/');
  const folder = path.slice(0, lastSlash);
  const filename = path.slice(lastSlash + 1);
  const { data: files, error: listError } = await serviceClient.storage.from(BUCKET).list(folder, { search: filename });
  if (listError) throw listError;
  const found = (files ?? []).find((f) => f.name === filename);
  if (!found) return err('nesne_bulunamadi');

  // Boyut sınırı: istemci BEYANI yerine GERÇEKTEN yüklenen nesnenin metadata
  // boyutundan (spoof EDİLEMEZ) doğrulanır — aşan nesne HEMEN silinir.
  const uploadedSize = (found.metadata as { size?: number } | null)?.size;
  if (typeof uploadedSize === 'number' && uploadedSize > MAX_BYTES) {
    await serviceClient.storage.from(BUCKET).remove([path]);
    return err('gecersiz_girdi');
  }

  // magic-byte imza kapısı: mime YOLDAKİ uzantıdan türetilir (parseFinancePath
  // beyaz listeyi zaten doğruladı); nesnenin GERÇEK ilk baytları bu mime'ın
  // imzasıyla karşılaştırılır. Uyuşmazlıkta nesne SİLİNİR.
  const mime = EXT_TO_CONTENT_TYPE[parsed.ext];
  if (!(await magicByteGecerli(serviceClient, BUCKET, path, mime))) {
    await serviceClient.storage.from(BUCKET).remove([path]);
    return err('gecersiz_girdi');
  }

  const temizAd = dosyaAdiTemizle(body.file_name);
  if (temizAd === null) return err('gecersiz_girdi');

  // ⚠ YALNIZ üç dosya kolonu yazılır: `expenses`'te service_role bu üç kolon
  // dışında UPDATE taşımaz (payload'a `updated_by`/`updated_at` EKLENİRSE 42501).
  // WHERE ve `.select('id')` için tablo düzeyi SELECT hakkı yeter.
  //
  // EŞZAMANLILIK KOŞULU: `canAccessEntry` ile bu update arasında kayıt yumuşak
  // silinebilir ya da eşzamanlı bir finalize/delete dosya yolunu değiştirebilir.
  // Bu yüzden update YALNIZ `canAccessEntry`in GÖRDÜĞÜ dosya yolu hâlâ güncelse
  // uygulanır (dosya yoksa `file_path is null`, varsa `file_path = eski yol`);
  // `.select('id')` kaç satırın etkilendiğini görünür kılar.
  const guncelleme = serviceClient
    .from(tabloAdi(parsed.scope))
    .update({ file_path: path, file_mime: mime, file_name: temizAd })
    .eq('id', parsed.entryId)
    .eq('organization_id', parsed.organizationId)
    .is('deleted_at', null);
  const { data: guncellenen, error: updateError } = await (
    kayit.filePath === null ? guncelleme.is('file_path', null) : guncelleme.eq('file_path', kayit.filePath)
  ).select('id');
  if (updateError) throw updateError;
  if (!guncellenen || guncellenen.length === 0) {
    // Hiç satır etkilenmedi: yeni yüklenen nesne SAHİPSİZ kalmasın diye silinir;
    // ESKİ dosyaya ve audit'e DOKUNULMAZ (silik kaydın dosyası depoda kalır,
    // K-G99-3; yanıltıcı "yüklendi" audit satırı yazılmaz).
    // Tek istisna: AYNI yolun eşzamanlı ikinci finalize'ı kazandıysa nesne artık
    // kaydın CANLI dosyasıdır — silinirse satır var olmayan nesneye işaret eder.
    const guncel = await canAccessEntry(userClient, parsed.scope, parsed.organizationId, parsed.entryId);
    if (guncel?.filePath !== path) {
      await serviceClient.storage.from(BUCKET).remove([path]);
    }
    return err('gecersiz_durum');
  }

  // Değiştirme: YENİ dosya satıra yazıldıktan SONRA eski nesne silinir. Silme
  // hatası kullanıcıya yansımaz (yeni dosya zaten kayıtlı) — yalnız yerel
  // hata günlüğüne yazılır.
  if (kayit.filePath && kayit.filePath !== path) {
    const { error: removeOldError } = await serviceClient.storage.from(BUCKET).remove([kayit.filePath]);
    if (removeOldError) {
      hataGunlugeYaz({ function: 'manage-finance-documents', action: 'finalize' }, removeOldError);
    }
  }

  // Audit — veri-minimizasyonu: diff dosya adı/yolu TAŞIMAZ.
  const { error: auditError } = await serviceClient.from('audit_log').insert({
    organization_id: parsed.organizationId,
    actor_id: user.id,
    action: 'finance_document.uploaded',
    entity_type: parsed.scope,
    entity_id: parsed.entryId,
    diff: { entry_type: parsed.scope, entry_id: parsed.entryId },
  });
  if (auditError) throw auditError;

  return json(200, { path, file_name: temizAd });
}

async function handleSignView(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const parsed = parseFinancePath(body.path);
  if (!parsed) return err('gecersiz_girdi');
  const path = body.path as string;

  if (!(await requireUser(userClient))) return err('yetkisiz');

  // Okuma aksiyonu: rol + kayıt erişimi yeter.
  if (!(await rolKapisi(userClient, parsed.organizationId))) return err('yetkisiz');
  const kayit = await canAccessEntry(userClient, parsed.scope, parsed.organizationId, parsed.entryId);
  if (!kayit) return err('yetkisiz');
  // Yol, satırın GÜNCEL dosyası olmalı: eski/yetim bir yol için URL üretilmez.
  if (kayit.filePath !== path) return err('nesne_bulunamadi');

  const { data: signed, error: signError } = await serviceClient.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGN_VIEW_TTL_SECONDS);
  if (signError || !signed) return err('nesne_bulunamadi');

  return json(200, { url: signed.signedUrl });
}

async function handleDelete(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const parsed = parseFinancePath(body.path);
  if (!parsed) return err('gecersiz_girdi');
  const path = body.path as string;

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  const baglam = await rolKapisi(userClient, parsed.organizationId);
  if (!baglam) return err('yetkisiz');

  const kayit = await canAccessEntry(userClient, parsed.scope, parsed.organizationId, parsed.entryId);
  if (!kayit) return err('yetkisiz');
  // Yalnız satırın GÜNCEL dosyası silinebilir.
  if (kayit.filePath !== path) return err('gecersiz_durum');

  const { error: removeError } = await serviceClient.storage.from(BUCKET).remove([path]);
  if (removeError) throw removeError;

  // Sarkan referans BIRAKMA: yalnız SİLİNEN yol hâlâ güncel file_path İSE
  // temizlenir (bir yarış durumunda YENİ dosyanın yolunu yanlışlıkla
  // temizlemez — son `.eq` yarış koruması). YALNIZ üç dosya kolonu yazılır.
  const { error: clearError } = await serviceClient
    .from(tabloAdi(parsed.scope))
    .update({ file_path: null, file_mime: null, file_name: null })
    .eq('id', parsed.entryId)
    .eq('organization_id', parsed.organizationId)
    .eq('file_path', path);
  if (clearError) throw clearError;

  const { error: auditError } = await serviceClient.from('audit_log').insert({
    organization_id: parsed.organizationId,
    actor_id: user.id,
    action: 'finance_document.deleted',
    entity_type: parsed.scope,
    entity_id: parsed.entryId,
    diff: { entry_type: parsed.scope, entry_id: parsed.entryId },
  });
  if (auditError) throw auditError;

  return json(200, { ok: true });
}

async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  try {
    let govde: unknown;
    try {
      govde = await req.json();
    } catch {
      return json(400, { error: 'gecersiz_girdi' });
    }
    // Gövde bir NESNE olmalı: null/dizi/ilkel değer alan okumasında fırlatırdı.
    if (typeof govde !== 'object' || govde === null || Array.isArray(govde)) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    const body = govde as Record<string, unknown>;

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
    hataGunlugeYaz({ function: 'manage-finance-documents' }, e);
    return json(500, { error: 'bilinmeyen' });
  }
}

// TEK ÇIKIŞ noktası: her yanıt (hata dahil) corsUygula'dan geçer; izinli
// origin'e göre Access-Control-Allow-Origin burada eklenir.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
