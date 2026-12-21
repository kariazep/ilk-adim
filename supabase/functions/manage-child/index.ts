// Çocuk yönetimi Edge Function'ı (teknik-mimari.md §5.2/§6.3/§11.2/§16, Aşama 8
// Görev 2 brief'i). İş kuralı 3 SECURITY DEFINER RPC'sindedir (pgTAP'lı, bkz.
// supabase/migrations/20260730100000_children.sql) — burası ince katman:
// action yönlendirme + kullanıcı JWT'li anon client + jsonb'den camelCase.
// verify_jwt AÇIK (varsayılan): yalnız oturumlu kullanıcı; RPC içindeki
// current_role() ikinci emniyet (kiracı izolasyonu RPC'de, coalesce fail-closed).
// Kalıp: ince katman iskeleti (RPC'lerde service_role YOK).
// G64 Dalga B — `import` eylemi eklendi (manage-lottery kalıbı: tekrar koruması
// (idempotency) yalnız yazma yolunda, RPC HER ZAMAN kullanıcı client'ıyla).
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { corsUygula } from '../_shared/cors.ts';
import { withIdempotency } from '../_shared/idempotency.ts';

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — Access-Control-Allow-Origin BURADAN
// ÇIKARILDI (corsUygula ile eklenir); Access-Control-Allow-Headers BİREBİR.
// G64 Dalga B — `idempotency-key` eklendi (manage-lottery:71 kalıbı).
const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, idempotency-key',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// Hata eşleme (brief §"Hata eşleme" + G1 düzeltme turu): RPC'lerin raise ettiği
// exception mesajları bu anahtarlardan biridir; eşleşmeyen her şey 500 bilinmeyen.
// NOT: brief'teki `cocuk_bulunamadi` kodu SQL'de HİÇ ÜRETİLMİYOR — bilinmeyen/
// başka-org'a ait child_id, current_role(null) NULL döndüğü için coalesce
// fail-closed guard'a düşüp doğal olarak 'yetkisiz' veriyor (G1 hakemlik kararı,
// bkz. task-1-report.md CONCERNS #2). Bu yüzden eşleme listesine ALINMADI.
// G22 Faz 3 — `gecersiz_durum` eklendi (409): Faz 1'in deferred
// `check_guardian_invariants_trg`'i (20260814120000_g22_vasi_kurallar.sql)
// bu literali commit anında fırlatabilir (ör. tam 1 birincil/en az 1 yasal
// temsilci kuralı ihlali RPC'nin erken kapısından kaçarsa) — eşleme YOKSA bu
// bugün ham 500 (bilinmeyen)'e düşerdi. Kod tabanındaki kanonik duruş
// (lottery-report/index.ts'teki eşleme ve silinen yazı taslağı programı)
// `gecersiz_durum`u HER YERDE 409 kullanır — dosyadaki kalıba (yeni satır,
// mevcutlarla AYNI biçim) uyularak burada da 409 seçildi.
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  kvkk_onayi_yok: 409,
  gecersiz_durum: 409,
  // G45 Faz 3 Görev 3 düzeltme turu 2 (K-G45-13, Important #2 düzeltmesi —
  // kontrolör bulgusu) — upsert_child_with_guardians'ın özel eğitim rıza
  // kapısı (20260905110000_g45_ozel_egitim_riza_kapisi.sql) bu literali
  // raise ediyordu ama harita YOKTU: eşleşmeyen her şey 'bilinmeyen'e düşüp
  // HAM 500 dönüyordu (istemci sebebi hiç öğrenemiyordu). manage-child-documents/index.ts
  // `ERROR_STATUS` (`riza_yok`) İLE AYNI kod: 403 (manage-media/manage-bulletin-
  // photos'un rıza kapısı emsaliyle AYNI).
  riza_yok: 403,
  // G64 Dalga B — `import` eylemi (spec §4).
  gecersiz_idempotency_key: 400,
};

// hataKodu — errorResponse'un kod çözümleme adımı (aşağıda) İLE `import`
// dalının kendi 200/hata gövdesi kurması (RPC hatasını Response'a değil,
// { status, body }'e çevirmesi gerekiyor) arasında PAYLAŞILIR — kopya YOK.
function hataKodu(error: { message: string }): string {
  return Object.keys(ERROR_STATUS).find((k) => error.message.includes(k)) ?? 'bilinmeyen';
}

function errorResponse(error: { message: string }): Response {
  const code = hataKodu(error);
  const status = ERROR_STATUS[code] ?? 500;
  return json(status, { error: code });
}

function serviceClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
}

// G88-A (K1/K2) — `import` eyleminin rows[].child.servis_ref/aidat_plani_ref
// şekil kontrolü (fail-closed, guncelle/location_id İLE AYNI disiplin).
// Satır ya da `child` nesne DEĞİLSE burada dokunulmaz — MEVCUT davranış
// korunur (RPC zaten kendi satır-şekli kurallarıyla reddeder, yeni bir
// regresyon YARATILMAZ). Nesne İSE, iki alan VARSA string|null OLMALI.
function satirSekliGecerli(row: unknown): boolean {
  if (typeof row !== 'object' || row === null) return true;
  const child = (row as { child?: unknown }).child;
  if (typeof child !== 'object' || child === null) return true;
  const { servis_ref, aidat_plani_ref } = child as { servis_ref?: unknown; aidat_plani_ref?: unknown };
  if (servis_ref !== undefined && servis_ref !== null && typeof servis_ref !== 'string') return false;
  if (aidat_plani_ref !== undefined && aidat_plani_ref !== null && typeof aidat_plani_ref !== 'string') return false;
  return true;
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

  // G64 Dalga B — toplu içe aktarma (spec §4). `dry_run=true` önizleme,
  // `false` yazma (İkisi ZORUNLU). RPC HER ZAMAN userClient ile çağrılır
  // (kiracı izolasyonu RPC'de kalır); service client YALNIZ tekrar koruması
  // (idempotency) için ve yalnız yazma yolunda kurulur — deneme (dry_run)
  // yolu servis istemcisi kurmaz; Idempotency-Key deneme yolunda OKUNMAZ
  // (yalnız yazma yolunda zorunlu).
  // Y3-6 (2026-11-16): iki yoldaki hız sınırlayıcı söküldü.
  if (action === 'import') {
    const payload = body.payload as
      | {
          organization_id?: unknown;
          dry_run?: unknown;
          rows?: unknown;
          guncelle?: unknown;
          location_id?: unknown;
          aidat_vade?: unknown;
        }
      | undefined;
    if (
      !payload ||
      typeof payload.organization_id !== 'string' ||
      !Array.isArray(payload.rows) ||
      payload.rows.length === 0 ||
      payload.rows.length > 500 ||
      // G85 K1/K4 — `guncelle` verildiyse boolean, `location_id` verildiyse
      // string OLMALI (fail-closed şekil kontrolü; tanımsız ikisi de serbest).
      (payload.guncelle !== undefined && typeof payload.guncelle !== 'boolean') ||
      (payload.location_id !== undefined && typeof payload.location_id !== 'string') ||
      // G88-A (K3) — `aidat_vade` verildiyse 'YYYY-MM-DD' biçimli string
      // OLMALI (tanımsız/null serbest — plan sütunu kullanılmıyor demektir;
      // RPC kendi zorunluluk kuralını [plan satırı varsa vade zorunlu] ayrıca
      // uygular, burası yalnız BİÇİM kontrolü — guncelle/location_id İLE AYNI
      // fail-closed kalıp).
      (payload.aidat_vade !== undefined &&
        payload.aidat_vade !== null &&
        (typeof payload.aidat_vade !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(payload.aidat_vade))) ||
      !payload.rows.every(satirSekliGecerli)
    ) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    const dryRun = payload.dry_run !== false;
    const orgId = payload.organization_id;
    const callRpc = async (): Promise<{ status: number; body: Record<string, unknown> }> => {
      const { data, error } = await userClient.rpc('import_children', {
        p: {
          organization_id: orgId,
          dry_run: dryRun,
          rows: payload.rows,
          // G85 K1/K4 — tanımsız alanlar RPC'ye HİÇ geçmez (varsayılanları RPC'de).
          ...(payload.guncelle !== undefined ? { guncelle: payload.guncelle } : {}),
          ...(payload.location_id !== undefined ? { location_id: payload.location_id } : {}),
          // G88-A (K3) — İLE AYNI kalıp: tanımsız aidat_vade RPC'ye HİÇ geçmez.
          ...(payload.aidat_vade !== undefined ? { aidat_vade: payload.aidat_vade } : {}),
        },
      });
      if (error) {
        const kod = hataKodu(error);
        return { status: ERROR_STATUS[kod] ?? 500, body: { error: kod } };
      }
      return { status: 200, body: data as Record<string, unknown> };
    };

    if (dryRun) {
      const r = await callRpc();
      return json(r.status, r.body);
    }

    const idempotencyKey = req.headers.get('Idempotency-Key');
    if (!idempotencyKey) return json(400, { error: 'gecersiz_idempotency_key' });

    const svc = serviceClient();
    const r = await withIdempotency(svc, idempotencyKey, orgId, callRpc);
    return json(r.status, r.body);
  }

  if (action === 'upsert') {
    const { payload } = body;
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    const { data, error } = await userClient.rpc('upsert_child_with_guardians', { p: payload });
    if (error) return errorResponse(error);
    return json(200, { childId: data as string });
  }

  if (action === 'set-photo') {
    const { childId, photoUrl } = body;
    if (typeof childId !== 'string' || (photoUrl !== null && typeof photoUrl !== 'string')) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    // Y7-10 P5 — eski fotoğraf dosyası, kaldırılınca ya da başka türde bir dosyayla değiştirilince kovadan silinir
    // (yoksa diskte kalır; imha kuyruğu `photo_url` üzerinden dolduğu için hiç silinmez). Eski yol istemciden
    // ALINMAZ: kullanıcı istemcisiyle (RLS altında) veritabanından okunur — yetkisiz çağrı satırı göremez, yol
    // yanıta da hiç girmez. Silme yalnız `set_child_photo` başarılı olunca (yetki ve rıza kararı orada) ve eski yol
    // gerçekten bu çocuğun klasöründeyse yapılır; kovadan silme yalnız servis yetkisiyle kabul edildiği için servis
    // istemcisi kullanılır.
    const { data: eski } = await userClient
      .from('children')
      .select('organization_id, photo_url')
      .eq('id', childId)
      .maybeSingle();
    const { error } = await userClient.rpc('set_child_photo', {
      p_child_id: childId,
      p_photo_url: photoUrl,
    });
    if (error) return errorResponse(error);
    const satir = eski as { organization_id: string; photo_url: string | null } | null;
    const eskiYol = satir?.photo_url ?? null;
    const klasor = `${satir?.organization_id}/${childId}/`;
    // Aynı yolsa silme YOK: yükleme `upsert: true` ile aynı ada yazdı, silmek yeni fotoğrafı yok ederdi.
    if (
      eskiYol !== null &&
      eskiYol !== photoUrl &&
      eskiYol.startsWith(klasor) &&
      eskiYol.length > klasor.length &&
      !eskiYol.slice(klasor.length).includes('/')
    ) {
      // Best-effort (manage-media `handleDelete` kalıbı): veritabanı zaten yazıldı, silme düşerse işlem başarılı
      // sayılır. Günlük yalnız olay adı, kova ve hata iletisini taşır; yol ve kişi bilgisi yazılmaz.
      const { error: silmeHatasi } = await serviceClient().storage.from('child-photos').remove([eskiYol]);
      if (silmeHatasi) {
        console.error('manage-child set-photo: eski fotograf silinemedi', 'child-photos', silmeHatasi.message);
      }
    }
    return json(200, { ok: true });
  }

  if (action === 'delete') {
    const { childId } = body;
    if (typeof childId !== 'string') return json(400, { error: 'gecersiz_girdi' });
    const { error } = await userClient.rpc('soft_delete_child', { p_child_id: childId });
    if (error) return errorResponse(error);
    return json(200, { ok: true });
  }

  return json(400, { error: 'gecersiz_girdi' });
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer;
// handleRequest'in İÇİ HİÇ DEĞİŞMEDİ.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
