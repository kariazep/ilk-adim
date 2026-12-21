// G57 Dalga D Görev D2 (2.1, D1 kararı) — imha kuyruğunu (`purge_queue`)
// FİİLEN İŞLEYEN Edge Function. Kaynak: G26 Bölüm 5 saklama zinciri §6
// bulgu #1 / D4 — `purge_departed_children()` çocuğu ve ilişkili DB
// satırlarını tam siler, storage yollarını `purge_queue`'ya KUYRUKLAR, ama
// kuyruktaki dosyayı storage'dan fiilen silen bir yol YOKTU
// (20260820100000_g26_saklama_sema.sql:62-63 "bu migration'da HİÇ
// İŞLENMEZ" notu). Bu EF o boşluğu kapatır: `claim_purge_queue` RPC'siyle
// bir parti kuyruk satırı kilitler, `storage.remove` ile gerçek nesneleri
// siler, `finalize_purge_batch` RPC'siyle işlenen satırları damgalar.
//
// D1 KARARI (tetikleyici — kullanıcı onaylı): YALNIZ yönetici düğmesi
// (KVKK ayarları, owner/admin). Bu EF'i tetikleyen bir `pg_cron`/`pg_net`
// KÖPRÜSÜ YOKTUR — bu projede DB'den Edge Function'a HTTP köprüsü
// (`pg_net`/`net.http_post`) KURULMAZ (emsal:
// `20260816110000_g24_uyari_tarama.sql` "pg_net YOKTUR" yorumu, aynı doktrin `20260909160000_
// g57_purge_queue_rpc.sql` başlığında tekrarlanır). Tek tetikleyici HTTP
// isteğin kendisidir — bir yönetici KVKK ayarlarındaki "Bekleyen dosyaları
// sil" düğmesine tıklar.
//
// İDEMPOTENTLİK: `claim_purge_queue` yalnız `processed_at is null` satırları
// (satır başına `for update skip locked` ile) kilitler; `storage.remove`
// var-olmayan bir nesne için HATA vermez (idempotent silme). Bir bucket'ın
// silme çağrısı HATA verirse o bucket'ın satır id'leri `finalize_purge_
// batch`'e GİRMEZ — `processed_at` almaz, bir sonraki çağrı bu satırları
// YENİDEN dener (kayıp/atlanmış silme YOK). Aynı yolu iki kez kuyruklayan
// mükerrer satırlar (eşzamanlı imha) bucket'a göre `Set` ile tekilleştirilir
// — aynı nesne iki kez silinmeye ÇALIŞILMAZ.
//
// VERİ MİNİMİZASYONU: `console.error` yalnız bucket adını ve hata mesajını
// loglar — dosya YOLU (`object_path`) hiçbir log satırına YAZILMAZ.
// `finalize_purge_batch`'in yazdığı audit satırı da yol/bucket TAŞIMAZ
// (yalnız sayı — bkz. migration).
//
// İskelet `manage-media/index.ts`teki genel güvenlik ağı BİREBİR
// (corsHeaders/json/err/requireUser yardımcıları + dış try/catch + hata
// günlüğü + `Deno.serve(
// async (req) => corsUygula(await handleRequest(req), req));` tek çıkış).
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { hataGunlugeYaz } from '../_shared/hata-gunlugu.ts';
import { resolveRole } from '../_shared/rol.ts';
import { ROL_KUMELERI, rolGecerli } from '../_shared/roller.ts';
import { corsUygula } from '../_shared/cors.ts';

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — Access-Control-Allow-Origin BURADAN
// ÇIKARILDI (corsUygula ile eklenir); Access-Control-Allow-Headers BİREBİR
// diğer EF'lerle (manage-media/index.ts `corsHeaders`).
const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
};

function err(code: string): Response {
  return json(ERROR_STATUS[code] ?? 500, { error: code });
}

// manage-media/index.ts `requireUser` BİREBİR.
async function requireUser(userClient: SupabaseClient): Promise<{ id: string } | null> {
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

// Parti büyüklüğü — çağrı başına en fazla işlenecek kuyruk satırı sayısı.
// `kalan > 0` dönerse ekran "tekrar çalıştırın" gösterir (arayüz sözleşmesi).
const PARTI = 200;

async function handleProcess(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationId = typeof body.organization_id === 'string' ? body.organization_id : null;
  if (!organizationId) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.adminler)) return err('yetkisiz');

  const { data: satirlar, error: claimError } = await serviceClient.rpc('claim_purge_queue', {
    p_org: organizationId,
    p_limit: PARTI,
  });
  if (claimError) throw claimError;

  const rows = (satirlar ?? []) as { id: number; bucket: string; object_path: string }[];
  if (rows.length === 0) return json(200, { ok: true, secilen: 0, silinen: 0, kalan: 0 });

  // Bucket'a göre grupla; aynı yol iki kez gelirse (mükerrer kuyruk satırı —
  // eşzamanlı imha, bkz. migration başlığı) TEK kez silinir.
  const gruplar = new Map<string, Set<string>>();
  for (const r of rows) {
    const mevcut = gruplar.get(r.bucket);
    if (mevcut) mevcut.add(r.object_path);
    else gruplar.set(r.bucket, new Set([r.object_path]));
  }

  let silinen = 0;
  const basarisizBucketlar = new Set<string>();
  for (const [bucket, yollar] of gruplar) {
    const { data, error } = await serviceClient.storage.from(bucket).remove([...yollar]);
    if (error) {
      // YOL LOGLANMAZ (veri minimizasyonu) — yalnız bucket adı + hata mesajı.
      console.error('purge-storage: storage.remove basarisiz', bucket, error.message);
      basarisizBucketlar.add(bucket);
      continue;
    }
    silinen += (data ?? []).length; // olmayan nesne hata DEĞİL — idempotent
  }

  // Başarısız bucket'ın satır id'leri finalize'a GİRMEZ — `processed_at`
  // almazlar, bir sonraki çağrı bu satırları YENİDEN dener.
  const pIds = rows.filter((r) => !basarisizBucketlar.has(r.bucket)).map((r) => r.id);

  const { error: finError } = await serviceClient.rpc('finalize_purge_batch', {
    p_org: organizationId,
    p_ids: pIds,
    p_silinen: silinen,
    p_actor: user.id,
  });
  if (finError) throw finError;

  const { count } = await serviceClient
    .from('purge_queue')
    .select('id', { count: 'exact', head: true })
    .eq('organization_id', organizationId)
    .is('processed_at', null);

  return json(200, { ok: true, secilen: rows.length, silinen, kalan: count ?? 0 });
}

async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  // Genel (dar kapsamlı) güvenlik ağı — diğer EF'lerle AYNI kalıp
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
    if (!authHeader) return err('yetkisiz');

    const { action } = body;
    if (action !== 'process') return err('gecersiz_girdi');

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    );
    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    return await handleProcess(body, userClient, serviceClient);
  } catch (e) {
    hataGunlugeYaz({ function: 'purge-storage' }, e);
    return json(500, { error: 'bilinmeyen' });
  }
}

// TEK ÇIKIŞ noktası corsUygula'dan geçer (manage-media/index.ts `Deno.serve` kalıbı).
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
