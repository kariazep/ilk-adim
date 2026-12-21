// Kura yönetimi Edge Function'ı v2 (G41 Kura v2 Görev 11 + düzeltme turu 1 —
// docs/superpowers/specs/2026-08-27-kura-v2-design.md §4.6, §4.7, §5.3, §5.4).
// v1 iskeleti (Aşama 12 Görev 8) KORUNUR: ince katman — action yönlendirme +
// kullanıcı JWT'li anon client + gövdedeki `payload`'ı doğrudan RPC'nin tek
// jsonb parametresine (`p`) aktarma; iş kuralı TAMAMEN DEFINER RPC'lerdedir
// (kura tablolarında client YAZMA policy'si HİÇ YOK). verify_jwt AÇIK
// (varsayılan; bu programa istisna YOK).
//
// SAF (yan etkisiz) sözleşme mantığı (hata eşleme, lock anahtar türetimi,
// draw kapıları, beacon/salon dal seçimi) `./sozlesme.ts`e ÇIKARILDI —
// Deno'suz saf TS, hem burada hem `apps/web/tests/features/manage-lottery-
// sozlesme.test.ts`te doğrudan İTHAL EDİLİR (`_shared/beacon.ts` İLE AYNI
// ilke). Bu dosya yalnız Deno'ya özgü kısmı (env okuma, `createClient`,
// gerçek RPC/relay çağrıları, `Deno.serve`) taşır.
//
// v1→v2 FARKLARI:
//   - ACTION_RPC genişledi: validate/lock/unlock/reschedule/set_stage/
//     promote_reserve/save_family_group/save_class_request/entry_card
//     EKLENDİ; `lock_draw` aksiyonu VE `lottery_lock_draw` RPC'si KALKTI.
//   - `draw` artık TEK RPC ÇAĞRISI DEĞİL, §5.3/§5.4'ün özel akışını yürüten
//     `handleDraw` (aşağıda): TEK RLS SELECT ile durum/saat KAPILARI
//     (`sozlesme.ts#drawKapilariDegerlendir`) → yalnız geçilirse
//     `set_stage('baslatildi')` → iki relay HER ZAMAN paralel (`beaconGetir`)
//     → dal seçimi (`sozlesme.ts#beaconDaliSec`: drand/salon/reddet) →
//     `lottery_draw` (service_role) → beklenmeyen hatada
//     `set_stage({failed:true})`.
//   - `set_stage`/`draw` SERVICE_ROLE-ONLY RPC'lerdir (grant tablosu §4.6) —
//     bu ikisi `actor_id`'yi kullanıcının JWT'sinden (`userClient.auth.
//     getUser()`) OKUYUP service client ile çağrılır; geri kalan TÜM
//     aksiyonlar (authenticated-grant'lı RPC'ler) `auth.uid()`'e güvenen
//     userClient ile ÇAĞRILIR.
//   - Idempotency-Key ZORUNLU seti: lock/unlock/reschedule/draw/
//     promote_reserve (§4.6 tablosu). `lock` aksiyonunun SAKLAMA anahtarı
//     `${key}:${lock_no}` — `lock_no` SUNUCUDA (userClient RLS SELECT'i ile)
//     okunur, istemci gövdesi ASLA GÜVENİLMEZ (düzeltme turu 1 B1); RLS
//     SELECT'i satır DÖNDÜRMEZSE 409 `gecersiz_durum` (düzeltme turu 2, B1
//     artığı — SESSİZCE 0'a düşülmez). Düzeltme turu 2 (Y1, kontrolör kararı)
//     — `_shared/idempotency.ts`nin `UUID_PATTERN`i KATI kaldı (yalnız çıplak
//     UUID, ':' soneki İSTEMCİ başlığında ASLA kabul edilmez — `withIdempotency`
//     bunu TÜM EF'lerde zaten doğrular); istemci DOĞRULAMASI ile SAKLAMA
//     anahtarı `withIdempotency`nin AYRI `storageKey` parametresiyle
//     AYRIŞTIRILDI. `lock` dalındaki YEREL ':' ön-kontrolü (düzeltme turu 1
//     B12) bu yüzden ARTIK yalnız bir OPTİMİZASYON (lock_no SELECT'ini boşa
//     çıkarmama) — TEK güvenlik sınırı `withIdempotency`nin kendisidir.
//   - ERROR_STATUS §4.7 tablosunun TAMAMINI + save_family_group'un TK-H kod
//     ailesini (`aile_grubu_bulunamadi`/`zaten_grupta`) kapsar (`sozlesme.ts`);
//     `kilit_dogrulama` PostgREST `error.details` alanındaki JSON dizisini
//     yanıt gövdesine `details` olarak TAŞIR.
//
// Kalıp: manage-fees/index.ts (iskelet + ERROR_STATUS + yorum üslubu);
// BEACON_MODE fail-closed kalıbı aşağıdadır — tanımsız/'live' → gerçek ağ;
// YALNIZ AÇIKÇA 'test' iken sahte imza.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { withIdempotency, type IdempotentResponse } from '../_shared/idempotency.ts';
import { hataGunlugeYaz } from '../_shared/hata-gunlugu.ts';
import { corsUygula } from '../_shared/cors.ts';
import { beaconGetir, beaconRelayUrls } from '../_shared/beacon.ts';
import {
  errorResult,
  esdegerKod,
  idempotencySonekVarMi,
  lockStorageKeyDegerlendir,
  drawKapilariDegerlendir,
  beaconDaliSec,
} from './sozlesme.ts';

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — Access-Control-Allow-Origin BURADAN
// ÇIKARILDI (corsUygula ile eklenir); Access-Control-Allow-Headers BİREBİR
// (idempotency-key GENİŞLETİLMİŞ liste, v1'den KORUNDU).
const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, idempotency-key',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// action → RPC adı eşlemesi (§4.6 tablosu AYNEN). `draw` BİLEREK BURADA YOK —
// tek bir RPC çağrısı değil, `handleDraw`in özel akışı (aşağıda).
const ACTION_RPC: Record<string, string> = {
  save_lottery: 'save_lottery',
  save_application: 'save_application',
  validate: 'lottery_validate',
  lock: 'lottery_lock',
  unlock: 'lottery_unlock',
  reschedule: 'lottery_reschedule',
  set_stage: 'lottery_set_stage',
  approve: 'approve_lottery',
  enroll: 'enroll_application',
  promote_reserve: 'promote_reserve',
  save_family_group: 'save_family_group',
  save_class_request: 'save_class_request',
  entry_card: 'get_entry_card',
};

// service_role-only RPC'ler (§4.6 grant sütunu) — `actor_id` kullanıcının
// JWT'sinden okunup payload'a EKLENİR, çağrı service client ile yapılır.
const SERVICE_ROLE_ACTIONS = new Set(['set_stage', 'draw']);

// Idempotency-Key ZORUNLU aksiyonlar (§4.6 tablosu + görev kartı KONTROLÖR
// EKİ — `promote_reserve` İDEMPOTENT DEĞİL, tekrar çağrı sıradaki yedeği
// terfi ettirir, bu yüzden ZORUNLU listede).
const IDEMPOTENCY_REQUIRED_ACTIONS = new Set(['lock', 'unlock', 'reschedule', 'draw', 'promote_reserve']);

function serviceClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
}

// BEACON_MODE — fail-closed kalıp: tanımsız ortam değişkeni 'live'a düşer
// (unutulmuş bir env var sessizce gerçek beacon doğrulamasını KAPATMAMALI —
// yalnız AÇIKÇA 'test' iken sahte imza). Yalnız yerel/CI
// `supabase/functions/.env`'de tanımlanır; prod'da tanımsız kalır.
const BEACON_MODE = Deno.env.get('BEACON_MODE') ?? 'live';

// §5.3 md.3 — "server_now ≥ ceremony_at + 10 dk" eşiği (RPC'nin `beacon_
// suresi_dolmadi` kapısıyla AYNI 10 dakikalık pencere,
// 20260829170000_g41_kayit_rpc.sql `lottery_draw` `interval '10 minutes'`).
const SALON_ESIK_MS = 10 * 60 * 1000;

// §5.3/§5.4 EF draw akışı (düzeltme turu 1 sonrası):
//   1. TEK RLS SELECT (status, ceremony_at, beacon_round — düzeltme turu 2
//      "küçükler": kullanılmayan `lock_no` kolonu SELECT'ten çıkarıldı) →
//      `drawKapilariDegerlendir` (durum makinesi + saat kapısı). Kapılardan
//      biri REDDEDERSE `set_stage`e HİÇ gidilmez (B2/B9).
//   2. Kapılar geçildiyse `set_stage('baslatildi')` (idempotent no-op
//      güvencesi DB'de).
//   3. İki relay HER ZAMAN paralel denenir (B3 — "salon kestirmesi" YOK,
//      spec kazanır) → `beaconDaliSec` dal seçer: drand (başarı) / salon
//      (fetch başarısız ∧ süre doldu ∧ entropi var) / reddet (aksi hâlde —
//      `set_stage('beacon_bekleniyor')` + sınıflandırılmış hata).
//   4. `lottery_draw` (service client) — dal seçimine göre kurulan payload.
//   5. RPC beklenmeyen (bilinen kod listesi DIŞI) hatayla düşerse
//      `set_stage({failed:true})` + 500.
//   B11 — bu akıştaki YAN-ETKİ `set_stage` çağrılarının (adım 3 reddet dalı,
//   adım 5) KENDİ hataları artık SESSİZCE yutulmaz, yerel hata günlüğüne
//   yazılır (birincil yanıtı DEĞİŞTİRMEZ — yalnız görünürlük).
async function handleDraw(
  payload: Record<string, unknown>,
  orgId: string | null,
  actorId: string,
  userClient: SupabaseClient,
  serviceCl: SupabaseClient,
): Promise<IdempotentResponse> {
  const lotteryId = typeof payload.lottery_id === 'string' ? payload.lottery_id : null;
  if (orgId === null || lotteryId === null) return { status: 400, body: { error: 'gecersiz_girdi' } };

  // İstemciden `beacon_signature` ASLA alınmaz (§5.3 md.1) — gövdede
  // varsa bile YOK SAYILIR (aşağıda hiç okunmaz).
  const salonEntropy = typeof payload.salon_entropy === 'string' ? payload.salon_entropy : undefined;
  const salonMethod = typeof payload.salon_entropy_method === 'string' ? payload.salon_entropy_method : undefined;
  // salon_entropy/method İKİSİ BİRLİKTE ya da HİÇ (EF ön-doğrulaması —
  // RPC de AYNI kuralı kendi içinde tekrar denetler, savunma derinliği).
  if ((salonEntropy === undefined) !== (salonMethod === undefined)) {
    return { status: 400, body: { error: 'gecersiz_girdi' } };
  }

  // Düzeltme turu 1 B2 — TEK RLS SELECT, `set_stage`DEN ÖNCE (RLS staff,
  // `lotteries_select` policy'si RPC'lerin kapılarıyla AYNI role/lokasyon
  // koşulunu taşır).
  const { data: lotteryRow, error: lotteryErr } = await userClient
    .from('lotteries')
    .select('status, ceremony_at, beacon_round')
    .eq('organization_id', orgId)
    .eq('id', lotteryId)
    .maybeSingle();
  if (lotteryErr) return errorResult(lotteryErr);

  const kapi = drawKapilariDegerlendir(lotteryRow, Date.now());
  if (!kapi.ok) return { status: kapi.status, body: { error: kapi.error } };

  const stageStart = await serviceCl.rpc('lottery_set_stage', {
    p: { actor_id: actorId, organization_id: orgId, lottery_id: lotteryId, stage: 'baslatildi' },
  });
  if (stageStart.error) return errorResult(stageStart.error);

  // §5.3 md.2 — İKİ RELAY HER ZAMAN denenir (B3: "salon kestirmesi" YOK).
  const relays = [...beaconRelayUrls(kapi.beaconRound)];
  const beaconSonuc = await beaconGetir(kapi.beaconRound, { mode: BEACON_MODE });

  const dal = beaconDaliSec(beaconSonuc, {
    salonEntropyProvided: salonEntropy !== undefined,
    nowMs: Date.now(),
    ceremonyAtMs: kapi.ceremonyAtMs,
    salonEsikMs: SALON_ESIK_MS,
  });

  let beaconSignature: string | null = null;
  let beaconError: string | null = null;

  if (dal.yol === 'drand') {
    beaconSignature = dal.beaconSignature;
  } else if (dal.yol === 'salon') {
    beaconError = dal.beaconError;
  } else {
    // dal.yol === 'reddet' — RPC'ye HİÇ gidilmeden çağırana sınıflandırılmış
    // hata + set_stage('beacon_bekleniyor').
    const stageWait = await serviceCl.rpc('lottery_set_stage', {
      p: { actor_id: actorId, organization_id: orgId, lottery_id: lotteryId, stage: 'beacon_bekleniyor' },
    });
    if (stageWait.error) {
      hataGunlugeYaz(
        { function: 'manage-lottery', action: 'draw_beacon_bekleniyor' },
        new Error(stageWait.error.message),
      );
    }
    return { status: dal.status, body: { error: dal.error, beacon_error: dal.beaconError } };
  }

  const drawPayload: Record<string, unknown> = {
    actor_id: actorId,
    organization_id: orgId,
    lottery_id: lotteryId,
    beacon_signature: beaconSignature,
    relays,
  };
  // "entropi verilmişse yalnız EK girdi olarak geçer" (§5.3 md.2) — drand
  // başarılı OLSA BİLE istemci salon_entropy sağladıysa AYNEN taşınır.
  if (salonEntropy !== undefined) {
    drawPayload.salon_entropy = salonEntropy;
    drawPayload.salon_entropy_method = salonMethod;
  }
  if (beaconError !== null) {
    drawPayload.beacon_error = beaconError;
  }

  const { data, error } = await serviceCl.rpc('lottery_draw', { p: drawPayload });
  if (error) {
    const bilinenKod = esdegerKod(error.message);
    if (bilinenKod === 'bilinmeyen') {
      // §5.4/5 — beklenmeyen (bilinen kod listesi DIŞI) hata.
      const stageFailed = await serviceCl.rpc('lottery_set_stage', {
        p: { actor_id: actorId, organization_id: orgId, lottery_id: lotteryId, failed: true },
      });
      if (stageFailed.error) {
        hataGunlugeYaz(
          { function: 'manage-lottery', action: 'draw_set_failed' },
          new Error(stageFailed.error.message),
        );
      }
      return { status: 500, body: { error: 'bilinmeyen' } };
    }
    return errorResult(error);
  }

  return { status: 200, body: { data } };
}

async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  // Genel (dar kapsamlı) güvenlik ağı — Aşama 13 Görev 5 (§8.8): aşağıdaki
  // spesifik catch'lerin (ör. `req.json()` parse hatası) YAKALAMADIĞI
  // beklenmeyen istisnalar artık ham/etiketsiz bir 500 yerine yerel hata
  // günlüğüne yazılıp standart `{error:'bilinmeyen'}` şeklinde döner.
  try {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: 'gecersiz_girdi' });
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json(401, { error: 'yetkisiz' });

    const { action, payload } = body;
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      return json(400, { error: 'gecersiz_girdi' });
    }
    const payloadObj = payload as Record<string, unknown>;

    const isDraw = action === 'draw';
    const rpcName = typeof action === 'string' && !isDraw ? ACTION_RPC[action] : undefined;
    if (!isDraw && !rpcName) return json(400, { error: 'gecersiz_girdi' });

    const orgId = typeof payloadObj.organization_id === 'string' ? payloadObj.organization_id : null;

    // Düzeltme turu 2 (Y1, kontrolör kararı) — istemci başlığının BİÇİM
    // doğrulaması artık YALNIZ `withIdempotency`nin kendi katı
    // `isValidIdempotencyKey`indedir (`_shared/idempotency.ts`, TÜM EF'lerde
    // AYNI) — burada AYRICA ':' YASAKLANMAZ (düzeltme turu 1 B12'nin
    // buradaki genel/erken kontrolü KALDIRILDI, tek istisna aşağıdaki `lock`
    // dalının KENDİ hafif ön-kontrolü — `idempotencySonekVarMi`).
    let idempotencyKey: string | null = null;
    if (typeof action === 'string' && IDEMPOTENCY_REQUIRED_ACTIONS.has(action)) {
      idempotencyKey = req.headers.get('Idempotency-Key');
      if (!idempotencyKey) return json(400, { error: 'idempotency_gerekli' });
    }

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    );

    const needsService = typeof action === 'string' && SERVICE_ROLE_ACTIONS.has(action);
    let actorId: string | null = null;
    let svcClient: SupabaseClient | null = null;

    if (needsService) {
      const { data: userData, error: userErr } = await userClient.auth.getUser();
      if (userErr || !userData?.user) return json(401, { error: 'yetkisiz' });
      actorId = userData.user.id;
      svcClient = serviceClient();
    }

    if (isDraw) {
      // `draw` IDEMPOTENCY_REQUIRED_ACTIONS'ta — Idempotency-Key BURADA
      // KESİN dolu (üstteki kapı garantisi). Yalnız BAŞARILI (2xx) sonuç
      // önbelleğe alınır (`withIdempotency`) — bir 409/500/503 ASLA
      // saklanmaz, EF retry'ları `handleDraw`in TAMAMINI (set_stage'in
      // KENDİ idempotentliğine güvenerek) yeniden çalıştırır.
      const result = await withIdempotency(svcClient as SupabaseClient, idempotencyKey as string, orgId, () =>
        handleDraw(payloadObj, orgId, actorId as string, userClient, svcClient as SupabaseClient),
      );
      return json(result.status, result.body);
    }

    const callRpc = async (): Promise<IdempotentResponse> => {
      let rpcPayload: Record<string, unknown> = payloadObj;
      let client: SupabaseClient = userClient;
      if (action === 'set_stage') {
        rpcPayload = { ...payloadObj, actor_id: actorId };
        client = svcClient as SupabaseClient;
      }
      const { data, error } = await client.rpc(rpcName as string, { p: rpcPayload });
      if (error) return errorResult(error);
      return { status: 200, body: { data } };
    };

    if (idempotencyKey !== null) {
      let storageKey: string | undefined;
      if (action === 'lock') {
        // Düzeltme turu 2 (Y1) — hafif erken-red: bariz bozuk bir başlık
        // (':' taşıyan — sunucu-türetilmiş soneki TAKLİT eden) için aşağıdaki
        // `lock_no` SELECT'i BOŞA ÇIKMASIN. YETKİLİ doğrulama HER ZAMAN
        // `withIdempotency`nindir (aşağıda, `idempotencyKey` HAM geçirilir).
        if (idempotencySonekVarMi(idempotencyKey)) {
          return json(400, { error: 'gecersiz_idempotency_key' });
        }

        const lotteryId = typeof payloadObj.lottery_id === 'string' ? payloadObj.lottery_id : null;
        if (orgId === null || lotteryId === null) return json(400, { error: 'gecersiz_girdi' });

        // Düzeltme turu 1 B1 (YÜKSEK) — `lock_no` istemciden ASLA OKUNMAZ
        // (`payloadObj.lock_no`ya hiç erişilmez); userClient (RLS staff) ile
        // kuranın SUNUCU-taraflı GÜNCEL `lock_no`su okunur.
        const { data: lockRow, error: lockRowErr } = await userClient
          .from('lotteries')
          .select('lock_no')
          .eq('organization_id', orgId)
          .eq('id', lotteryId)
          .maybeSingle();
        if (lockRowErr) {
          const r = errorResult(lockRowErr);
          return json(r.status, r.body);
        }

        // Düzeltme turu 2 (B1 artığı) — satır DÖNDÜRMEZSE (RLS reddi/gerçekten
        // yok/silinmiş) artık SESSİZCE 0'a DÜŞÜLMEZ, 409 gecersiz_durum.
        const karar = lockStorageKeyDegerlendir(idempotencyKey, lockRow);
        if (!karar.ok) return json(karar.status, { error: karar.error });
        storageKey = karar.storageKey;
      }
      // `key` HER ZAMAN istemcinin HAM başlığıdır (`withIdempotency`
      // katı UUID desenine göre doğrular); `storageKey` verilmişse (yalnız
      // `lock`ta) SAKLAMA/OKUMA O anahtarla yapılır — Y1 anahtar uzayı
      // ayrışması (istemci ':' ekleyerek soneki TAKLİT EDEMEZ).
      const result = await withIdempotency(serviceClient(), idempotencyKey, orgId, callRpc, storageKey);
      return json(result.status, result.body);
    }

    const result = await callRpc();
    return json(result.status, result.body);
  } catch (e) {
    hataGunlugeYaz({ function: 'manage-lottery' }, e);
    return json(500, { error: 'bilinmeyen' });
  }
}

// G27 DÜŞÜK turu #12 (D3 Aşama 2) — TEK ÇIKIŞ noktası corsUygula'dan geçer;
// handleRequest'in İÇİ HİÇ DEĞİŞMEDİ.
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
