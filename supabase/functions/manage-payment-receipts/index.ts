// G30 Faz 5/B — dekont / ödeme belgesi (payment_receipts.file_path) imzalı
// yükleme Edge Function'ı. manage-child-documents/index.ts İKİZİ (CORS/json/
// hata-eşleme/HMAC upload_sig/aksiyon iskeleti oradan kopyalandı) — TEK
// yapısal fark: bu domain'de kapılar (rol/girdi/durum) neredeyse tamamen
// DB'dedir (submit_payment_receipt DEFINER RPC'si; veli dalı
// 20260825130000_g30_dekont_sema.sql, yönetici dalı Y4-4
// 20261118120000_y4_belge_ekle.sql) — EF yalnız dosya işlemlerini (imzalı
// yükleme/görüntüleme/silme) taşır. Y4-4: onay / ret kuyruğu kalktı; veli
// dekontu `bekliyor` doğar, yöneticinin (fees.manage) eklediği belge tek
// adımda `onaylandi` doğar (tahsilat oluşturmaz).
//
// YOL ŞEMASI — manage-child-documents'ın `{org}/children/{child}/{doc_type}/
// {uuid}.{ext}` düzeninden FARKLI (dekontun kendi kimliği var, doc_type YOK):
//   {organization_id}/{invoice_id}/{receipt_id}.{ext}
// receipt_id EF'in KENDİSİ üretir (crypto.randomUUID()) — finalize/sign-view/
// delete bunu path'ten TÜRETİR, DB satırının `payment_receipts.id`'siyle
// eşleşir (submit_payment_receipt bu id'yi p_receipt olarak ALMAZ — kendi
// insert'i kendi id'sini üretir; EF'in ürettiği receipt_id yalnız STORAGE
// yolunun bir PARÇASIDIR, DB'ye submit_payment_receipt'in döndürdüğü GERÇEK
// id yazılır — path'teki receipt_id ile DB id'si PRATİKTE aynı olsa da (aynı
// akışta aynı sırada üretiliyor değil, DB kendi id'sini kendisi üretiyor)
// BUNLAR AYRI DEĞERLERDİR; sign-view/delete bu yüzden path'ten DEĞİL,
// DOĞRUDAN payment_receipts.file_path eşleşmesiyle satırı bulur).
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { hataGunlugeYaz } from '../_shared/hata-gunlugu.ts';
import { magicByteGecerli } from '../_shared/magic-bytes.ts';
import { corsUygula } from '../_shared/cors.ts';
import { ROL_KUMELERI, rolGecerli } from '../_shared/roller.ts';
import { resolveRole } from '../_shared/rol.ts';

const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// manage-media/manage-child-documents İLE AYNI kanonik eşleme (§18).
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  gecersiz_durum: 409,
  nesne_bulunamadi: 404,
};

function err(code: string): Response {
  return json(ERROR_STATUS[code] ?? 500, { error: code });
}

// _shared/idempotency.ts'teki UUID_PATTERN İLE AYNI desen — manage-media/
// manage-child-documents emsalindeki gerekçeyle (Deno/npm paket sınırı) küçük
// sabitler EF'ler arasında KOPYALANIR, ortak modülden import EDİLMEZ.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

const BUCKET = 'payment-receipts';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // K-B3 AYNEN — 10 MB
const SIGN_VIEW_TTL_SECONDS = 300; // kart AYNEN — 300 sn (manage-child-documents'ın 3600'ünden BİLİNÇLİ FARKLI, dekont daha kısa ömürlü görüntüleme bağlantısı)

// K-B3: pdf/jpg/png/webp — manage-child-documents'ın CONTENT_TYPE_TO_EXT'iyle
// BİREBİR AYNI küme (farklı bir dosyada KOPYALANDI, Deno EF npm sınırı AYNI
// gerekçe).
const CONTENT_TYPE_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const EXT_WHITELIST = new Set(Object.values(CONTENT_TYPE_TO_EXT));
const EXT_TO_CONTENT_TYPE: Record<string, string> = Object.fromEntries(
  Object.entries(CONTENT_TYPE_TO_EXT).map(([mime, ext]) => [ext, mime]),
);

// ════════════════════════════════════════════════════════════════════
// upload_sig — manage-media/manage-child-documents'taki signUploadPath/
// verifyUploadPath AYNEN (HMAC anahtarı SUPABASE_SERVICE_ROLE_KEY'den
// türetilir, yeni bir secret EKLENMEZ). Domain-ayırıcı önek BU EF'e ÖZGÜ.
// ════════════════════════════════════════════════════════════════════
let cachedHmacKeyPromise: Promise<CryptoKey> | null = null;

function getHmacKey(): Promise<CryptoKey> {
  if (!cachedHmacKeyPromise) {
    cachedHmacKeyPromise = (async () => {
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
      const material = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(`manage-payment-receipts:upload-sig:v1:${serviceKey}`),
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
// path ayrıştırma — {organization_id}/{invoice_id}/{receipt_id}.{ext}
// ════════════════════════════════════════════════════════════════════
interface ParsedPath {
  organizationId: string;
  invoiceId: string;
}

function parsePath(path: unknown): ParsedPath | null {
  if (typeof path !== 'string' || path.length === 0 || path.length > 512) return null;
  const parts = path.split('/');
  if (parts.length !== 3) return null;
  const [organizationId, invoiceId, filename] = parts;
  if (!isUuid(organizationId) || !isUuid(invoiceId)) return null;

  const dot = filename.lastIndexOf('.');
  if (dot < 1) return null;
  const uuidPart = filename.slice(0, dot);
  const ext = filename.slice(dot + 1).toLowerCase();
  if (!isUuid(uuidPart) || !EXT_WHITELIST.has(ext)) return null;

  return { organizationId, invoiceId };
}

async function requireUser(userClient: SupabaseClient): Promise<{ id: string } | null> {
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

async function handleRequestUpload(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationId = body.organization_id;
  const invoiceId = body.invoice_id;
  if (!isUuid(organizationId) || !isUuid(invoiceId)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  const contentTypeRaw = body.content_type;
  if (typeof contentTypeRaw !== 'string') return err('gecersiz_girdi');
  const ext = CONTENT_TYPE_TO_EXT[contentTypeRaw];
  if (!ext) return err('gecersiz_girdi');

  // Fatura erişimi USER CLIENT ile (RLS kapısı): veli yalnız KENDİ çocuğunun
  // faturasını (invoices_guardian_select), fees.manage sahibi personel kendi
  // kampüsündekileri (invoices_select) görebilir — RLS zaten org+çocuk
  // korelasyonunu doğruluyor, EF burada AYRI bir sorgu YAZMAZ (rol / kampüs /
  // durum kapılarının asıl yeri finalize'daki submit_payment_receipt'tir).
  const { data: invoice, error: invoiceError } = await userClient
    .from('invoices')
    .select('id')
    .eq('id', invoiceId)
    .eq('organization_id', organizationId)
    .maybeSingle();
  if (invoiceError || !invoice) return err('yetkisiz');

  const path = `${organizationId}/${invoiceId}/${crypto.randomUUID()}.${ext}`;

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
  // AYNI mı? (manage-media/manage-child-documents İLE AYNI gerekçe).
  if (!(await verifyUploadPath(body.path as string, user.id, body.upload_sig))) return err('gecersiz_girdi');

  // Nesne gerçekten yüklendi mi? (manage-media/manage-child-documents'ın
  // list+search kalıbı AYNEN).
  const lastSlash = (body.path as string).lastIndexOf('/');
  const folder = (body.path as string).slice(0, lastSlash);
  const filename = (body.path as string).slice(lastSlash + 1);
  const { data: files, error: listError } = await serviceClient.storage.from(BUCKET).list(folder, { search: filename });
  if (listError) throw listError;
  const found = (files ?? []).find((f) => f.name === filename);
  if (!found) return err('nesne_bulunamadi');

  // 10 MB sınırı — GERÇEKTEN yüklenen nesnenin storage metadata'sındaki
  // boyuttan doğrulanır (istemci beyanı DEĞİL, spoof EDİLEMEZ). Aşan nesne
  // HEMEN silinir.
  const uploadedSize = (found.metadata as { size?: number } | null)?.size;
  if (typeof uploadedSize === 'number' && uploadedSize > MAX_UPLOAD_BYTES) {
    await serviceClient.storage.from(BUCKET).remove([body.path as string]);
    return err('gecersiz_girdi');
  }

  // v1.1 G5 — magic-byte imza kapısı: content_type/uzantı beyanı yeterli
  // DEĞİLDİR; nesnenin GERÇEK ilk baytları path uzantısından türetilen ham
  // mime imzasıyla karşılaştırılır. Uyuşmazlıkta nesne SİLİNİR.
  const ext = filename.slice(filename.lastIndexOf('.') + 1).toLowerCase();
  const rawContentType = EXT_TO_CONTENT_TYPE[ext];
  if (!rawContentType || !(await magicByteGecerli(serviceClient, BUCKET, body.path as string, rawContentType))) {
    await serviceClient.storage.from(BUCKET).remove([body.path as string]);
    return err('gecersiz_girdi');
  }

  // Kapılar DB'de: submit_payment_receipt USER CLIENT ile çağrılır (rol/
  // girdi/durum kapıları RPC'nin KENDİ içinde). declaredAmount
  // OPSİYONEL (K-B5) — gövdede varsa AYNEN geçirilir.
  const rpcPayload: Record<string, unknown> = {
    invoiceId: parsed.invoiceId,
    filePath: body.path,
    fileMime: rawContentType,
  };
  if (body.declared_amount !== undefined && body.declared_amount !== null) {
    rpcPayload.declaredAmount = body.declared_amount;
  }

  const { data: receiptId, error: rpcError } = await userClient.rpc('submit_payment_receipt', {
    p_org: parsed.organizationId,
    p_receipt: null,
    p_data: rpcPayload,
  });
  if (rpcError) {
    // RPC reddederse (ör. gecersiz_durum — veli için zaten bekleyen dekont
    // var ya da aidat iptal edilmiş; yetkisiz — kampüs dışı fatura) nesne
    // YETİM kalmasın diye SİLİNİR (manage-child-documents'ın boyut-aşımı
    // telafi kalıbıyla AYNI ilke — başarısız finalize storage'da iz BIRAKMAZ).
    await serviceClient.storage.from(BUCKET).remove([body.path as string]);
    return errorResponse(rpcError);
  }

  return json(200, { path: body.path, receipt_id: receiptId });
}

async function handleSignView(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const parsed = parsePath(body.path);
  if (!parsed) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // Yetki USER CLIENT okumasıyla — RLS satırı görebiliyor mu (payment_
  // receipts_parent_select/payment_receipts_staff_select, dosya sahipliği
  // BURADA AYRIŞTIRILMAZ — her iki policy de "görebiliyorsan indirebilirsin"
  // ilkesiyle AYNI kapsamı taşır).
  const { data: receipt, error: receiptError } = await userClient
    .from('payment_receipts')
    .select('id')
    .eq('file_path', body.path as string)
    .maybeSingle();
  if (receiptError || !receipt) return err('yetkisiz');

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

  // Yetki USER CLIENT okumasıyla (RLS) — veli yalnız KENDİ çocuğunun dekontunu
  // görebilir (payment_receipts_parent_select). Silinebilir satır (Y4-4 F4):
  // `bekliyor` YA DA tahsilata bağlanmamış `onaylandi` (yöneticinin eklediği
  // ödeme belgesi). Tahsilata bağlanmış (payment_id dolu) ve reddedilmiş dekont
  // silinemez (denetim izi korunur, TASARIM KARARI 3).
  const { data: receipt, error: receiptError } = await userClient
    .from('payment_receipts')
    .select('id, status, payment_id, organization_id, submitted_by')
    .eq('file_path', body.path as string)
    .maybeSingle();
  if (receiptError || !receipt) return err('yetkisiz');
  const typedReceipt = receipt as {
    id: string; status: string; payment_id: string | null; organization_id: string; submitted_by: string;
  };
  const silinebilir = typedReceipt.status === 'bekliyor'
    || (typedReceipt.status === 'onaylandi' && typedReceipt.payment_id === null);
  if (!silinebilir) return err('gecersiz_durum');

  // G34 (F13, kullanıcı kararı K-G34-2) — manage-media delete emsali
  // (manage-media/index.ts `handleDelete`): silme yalnız YÜKLEYEN VELİ ya da
  // owner/admin. RLS-görünürlüğü tek başına yetki DEĞİLDİR — accounting
  // satırı görür (payment_receipts_staff_select) ama veli beyan-kanıtını
  // SİLEMEZ.
  const baglam = await resolveRole(userClient, typedReceipt.organization_id);
  const isOwnerOrAdmin = rolGecerli(baglam.role, ROL_KUMELERI.adminler);
  const isUploader = typedReceipt.submitted_by === user.id;
  if (!isOwnerOrAdmin && !isUploader) return err('yetkisiz');

  // Soft-delete + nesne temizliği — SERVICE ROLE (yazma policy'si YOK, tek
  // yol RPC'ler + bu EF'in service client'ı; yetki YUKARIDA zaten doğrulandı).
  // Güncelleme okunan durumla koşullanır: arada durum değiştiyse ya da satır
  // tahsilata bağlandıysa hiçbir satır etkilenmez (silinebilir her satırda
  // payment_id boştur).
  const { error: updateError } = await serviceClient
    .from('payment_receipts')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', typedReceipt.id)
    .eq('status', typedReceipt.status)
    .is('payment_id', null);
  if (updateError) throw updateError;

  const { error: removeError } = await serviceClient.storage.from(BUCKET).remove([body.path as string]);
  if (removeError) throw removeError;

  return json(200, { ok: true });
}

// submit_payment_receipt'in raise ettiği kod hata mesajına GÖMÜLÜ gelir
// (Postgres exception message) — manage-fees/manage-child-documents İLE AYNI
// "includes" eşleme kalıbı.
function errorResponse(error: { message: string }): Response {
  const code = Object.keys(ERROR_STATUS).find((k) => error.message.includes(k)) ?? 'bilinmeyen';
  return err(code === 'bilinmeyen' ? 'bilinmeyen' : code);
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
    hataGunlugeYaz({ function: 'manage-payment-receipts' }, e);
    return json(500, { error: 'bilinmeyen' });
  }
}

// G27 DÜŞÜK turu #12 kalıbı AYNEN — TEK ÇIKIŞ noktası corsUygula'dan geçer.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
