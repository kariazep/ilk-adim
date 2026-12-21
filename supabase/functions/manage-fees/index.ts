// Aidat yönetimi Edge Function'ı (teknik-mimari.md §7.2a/§11.2 #24, Aşama 11
// Görev 4 brief'i). İş kuralı 4 SECURITY DEFINER RPC'sindedir (pgTAP'lı, bkz.
// supabase/migrations/20260801100000_fee_rpc.sql + 20260801110000_payments_overdue.sql)
// — burası ince katman: action yönlendirme + kullanıcı JWT'li anon client +
// gövdedeki `payload`'ı doğrudan RPC'nin tek jsonb parametresine (`p`) aktarma.
// verify_jwt AÇIK (varsayılan; bu programa istisna YOK): yalnız oturumlu
// kullanıcı; RPC içindeki yetki kapısı (yetkisiz)
// ikinci emniyet — aidat tablolarında client YAZMA policy'si HİÇ YOK, yetki
// kontrolü tamamen RPC'de yürütülür (bkz. 20260801100000_fee_rpc.sql başlığı).
// Kalıp: manage-child/index.ts (iskelet ve payload
// doğrudan aktarım biçimi, örn. `upsert` aksiyonu) — AYNEN.
//
// G89-A — üç yeni ince eylem (`save-adjustment`/`delete-adjustment`/
// `update-invoice-items`) `save-plan` kalıbıyla BİREBİR: şekil kontrolü →
// `userClient.rpc(...)` → `json(200, {data})`. `generate-invoices` eylemi
// KOD DEĞİŞİKLİĞİ GEREKTİRMEDİ — `payload` zaten OLDUĞU GİBİ `generate_invoices`
// RPC'sine aktarılıyordu (aşağıdaki blok AYNEN), bu yüzden `dry_run` alanı
// istemciden (`generateInvoices(...,{dryRun:true})`) gövdeye eklendiği anda
// hiçbir aracı kod olmadan RPC'ye ulaşır (spec K3).
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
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

// Hata eşleme (brief §Görev 4 "Arayüzler (Produces)"): RPC'lerin raise ettiği
// exception mesajları bu anahtarlardan biridir; eşleşmeyen her şey 500 bilinmeyen.
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  plan_bulunamadi: 404,
  fatura_bulunamadi: 404,
  tutar_asimi: 409,
  iptal_edilemez: 409,
  // G89-A — save_fee_adjustment/delete_fee_adjustment/update_invoice_items
  // RPC'lerinin fırlattığı yeni kodlar (spec K1/K4). `bulunamadi` = tanım/
  // fatura org içinde yok ya da çocuk silinmiş; `tutar_negatif` = generate_
  // invoices'in yazma yolunda toplam <0 (dry_run'da istisna YERİNE satırda
  // döner, buraya HİÇ gelmez); `duzenlenemez` = fatura pending DEĞİL ya da
  // ödemesi var.
  bulunamadi: 404,
  tutar_negatif: 409,
  duzenlenemez: 409,
};

function errorResponse(error: { message: string }): Response {
  const code = Object.keys(ERROR_STATUS).find((k) => error.message.includes(k)) ?? 'bilinmeyen';
  const status = ERROR_STATUS[code] ?? 500;
  return json(status, { error: code });
}

async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'gecersiz_girdi' });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json(401, { error: 'yetkisiz' });

  const userClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } },
  );

  const { action } = body;

  if (action === 'save-plan') {
    const { payload } = body;
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    const { data, error } = await userClient.rpc('save_fee_plan', { p: payload });
    if (error) return errorResponse(error);
    return json(200, { data });
  }

  if (action === 'generate-invoices') {
    const { payload } = body;
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    const { data, error } = await userClient.rpc('generate_invoices', { p: payload });
    if (error) return errorResponse(error);
    return json(200, { data });
  }

  if (action === 'record-payment') {
    const { payload } = body;
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    // G30 5/B: record_payment artık jsonb {status, payment_id} döner
    // (payment_id dekont onayı için); istemci sözleşmesi DEĞİŞMEZ — yalnız
    // status geçirilir.
    const { data, error } = await userClient.rpc('record_payment', { p: payload });
    if (error) return errorResponse(error);
    return json(200, { data: (data as { status: string } | null)?.status ?? data });
  }

  if (action === 'cancel-invoice') {
    const { payload } = body;
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    const { data, error } = await userClient.rpc('cancel_invoice', { p: payload });
    if (error) return errorResponse(error);
    return json(200, { data });
  }

  // G89-A — çocuğa kalıcı indirim/ek kalem tanımı kaydet/sil (spec K1).
  if (action === 'save-adjustment') {
    const { payload } = body;
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    const { data, error } = await userClient.rpc('save_fee_adjustment', { p: payload });
    if (error) return errorResponse(error);
    return json(200, { data });
  }

  if (action === 'delete-adjustment') {
    const { payload } = body;
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    const { data, error } = await userClient.rpc('delete_fee_adjustment', { p: payload });
    if (error) return errorResponse(error);
    return json(200, { data });
  }

  // G89-A — bir faturanın kalemlerini tümüyle değiştirir (spec K4; yalnız
  // pending + ödemesiz fatura, aksi `duzenlenemez`).
  if (action === 'update-invoice-items') {
    const { payload } = body;
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    const { data, error } = await userClient.rpc('update_invoice_items', { p: payload });
    if (error) return errorResponse(error);
    return json(200, { data });
  }

  return json(400, { error: 'gecersiz_girdi' });
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer;
// handleRequest'in İÇİ HİÇ DEĞİŞMEDİ.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
