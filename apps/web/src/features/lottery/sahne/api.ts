// features/lottery/sahne/api.ts — G41 Görev 18; Y7-4'te uygulama içine alındı.
// `/lottery/sahne/:lotteryId` tören sayfasının VERİ katmanı: iki okuma işlevi
// (`lottery_sahne_durum`, `lottery_sahne_yuk`) kuranın kimliğiyle, oturumlu
// paylaşılan istemci üzerinden çağrılır (Y7-4 kartı A1 / A2). Hata, işlevin
// hata adıyla (`kura_bulunamadi`, `yetkisiz`) fırlatılır.
//
// Alan adı sözleşmesi (BİLİNÇLİ karışık kalıp, aşağıda ayrıntılı): sunucudan
// gelen İÇ `payload` (kilit anındaki DONMUŞ kanonik veri — rules/groups/
// entries/requests) ve `results` dizisi HAM sunucu alan adlarıyla (snake_case)
// AYNEN taşınır — bunlar `dogrulama.ts`nin `@shared/lottery-engine`
// (`buildG41PayloadText`/`lotteryEngine`) ve `@shared/canonical-json`
// fonksiyonlarına DOKUNULMADAN geçirilir; herhangi bir yeniden-adlandırma
// (snake→camel) burada YANLIŞLIKLA bir alanı atlarsa hash hesapları SESSİZCE
// yanlış sonuç verir (bütünlük denetiminin kendisi kırılır) — bu riskten
// kaçınmak için İÇ veri HİÇ dönüştürülmez. Zarfın (envelope) geri kalanı
// (title/period/status/ceremonyAt/lockNo/… ve `entries`/`events`/
// `placementEvents` gösterim dizileri) sıradan ekran tüketimi için camelCase'e
// çevrilir.
import type { G41Payload, G41ResultRow } from '@shared/lottery-engine';
import type { CriteriaV2Input } from '@shared/lottery';
import type { CeremonyStage } from '../api';
import { supabase } from '../../../lib/supabase';

// `G41Payload.rules` (`@shared/lottery-engine`) motorun GERÇEKTEN okuduğu
// dar alt kümedir (family_unit/priority_tiers/balance/inclusion_max_per_class)
// — `age_groups`/`template`/`show_initials` gibi GÖSTERİM alanlarını
// TAŞIMAZ. Kamu yükünün `payload.rules`i sunucuda GERÇEKTEN `criteriaV2Schema`
// biçimindedir (kilit RPC'si `v_criteria`yı olduğu gibi gömer) — bu tip
// kesişimi (`G41Payload` + tam `CriteriaV2Input`) hem motora (yapısal olarak
// `G41Rules`e uyumlu) hem ekrana (age_groups/label/…) DOĞRU tip verir.
export type KuraPublicG41Payload = Omit<G41Payload, 'rules'> & { rules: CriteriaV2Input };

// ════════════════════════════════════════════════════════════════════
// `lottery_sahne_durum` yanıtı (Faz 0 alt kümesi / tam küme).
// ════════════════════════════════════════════════════════════════════

export interface KuraStatusPhase0 {
  status: 'draft';
  lockNo: number;
  unlockCount: number;
  eventCount: number;
  serverNow: string;
}

export interface KuraStatusFull {
  status: 'locked' | 'drawn' | 'approved';
  ceremonyStage: CeremonyStage;
  ceremonyAt: string | null;
  serverNow: string;
  drawnAt: string | null;
  approvedAt: string | null;
  lockNo: number;
  unlockCount: number;
  eventCount: number;
  publicUntil: string | null;
}

export type KuraStatus = KuraStatusPhase0 | KuraStatusFull;

interface KuraStatusResponseBody {
  status: 'draft' | 'locked' | 'drawn' | 'approved';
  ceremony_stage?: CeremonyStage;
  ceremony_at?: string | null;
  server_now: string;
  drawn_at?: string | null;
  approved_at?: string | null;
  lock_no: number;
  unlock_count: number;
  event_count: number;
  public_until?: string | null;
}

function toKuraStatus(body: KuraStatusResponseBody): KuraStatus {
  if (body.status === 'draft' && body.ceremony_stage === undefined) {
    return {
      status: 'draft',
      lockNo: body.lock_no,
      unlockCount: body.unlock_count,
      eventCount: body.event_count,
      serverNow: body.server_now,
    };
  }
  return {
    status: body.status as 'locked' | 'drawn' | 'approved',
    ceremonyStage: body.ceremony_stage as CeremonyStage,
    ceremonyAt: body.ceremony_at ?? null,
    serverNow: body.server_now,
    drawnAt: body.drawn_at ?? null,
    approvedAt: body.approved_at ?? null,
    lockNo: body.lock_no,
    unlockCount: body.unlock_count,
    eventCount: body.event_count,
    publicUntil: body.public_until ?? null,
  };
}

// ════════════════════════════════════════════════════════════════════
// `lottery_sahne_yuk` yanıtı. v1 (eski motor) ve v2 (G41) iki AYRI
// gövde döner (`engine:'v1'` ayırt edici alan) — sunucu tarafı
// (20260829180000_g41_public_rpc.sql §4.4 geçiş kuralı) AYNEN.
// ════════════════════════════════════════════════════════════════════

/** Eski (v1) motorla çekilmiş, hâlâ `drawn`/`approved` bir kuranın kamu
 * yükü — G41-ÖNCESİ doğrulama sayfasının (silindi, Y3-3) tükettiği şemayla
 * AYNI alanlar, yalnız `engine:'v1'` ayırt edicisi eklendi. */
export interface KuraPublicPayloadV1 {
  engine: 'v1';
  okulAdi: string;
  kuraBasligi: string;
  donem: string;
  kontenjan: number;
  yedekSayisi: number;
  payloadHash: string | null;
  seedHash: string;
  seed: string;
  resultHash: string;
  lockedAt: string | null;
  drawnAt: string | null;
  status: 'drawn' | 'approved';
}

interface KuraPublicPayloadV1ResponseBody {
  engine: 'v1';
  okul_adi: string;
  kura_basligi: string;
  donem: string;
  kontenjan: number;
  yedek_sayisi: number;
  payload_hash: string | null;
  seed_hash: string;
  seed: string;
  result_hash: string;
  locked_at: string | null;
  drawn_at: string | null;
  status: 'drawn' | 'approved';
}

export interface KuraPublicEvent {
  seq: number;
  kind: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface KuraPublicResultRow {
  group: string;
  rank: number;
  candidateNo: number;
  outcome: 'placed' | 'reserve';
  kind: 'dogrudan' | 'kura';
  classId: string | null;
  className: string | null;
}

export interface KuraPublicPlacementEvent {
  kind: string;
  fromCandidateNo: number | null;
  toCandidateNo: number | null;
  className: string | null;
}

export interface KuraPublicEntry {
  candidateNo: number;
  group: string;
  initials?: string;
}

/**
 * G41 (v2) kamu yükü. `payload`/`results` BİLİNÇLİ olarak sunucunun HAM
 * (snake_case) alan adlarıyla kalır — bkz. dosya başı yorumu. `status`
 * `draft`da yalnız `events` doludur (aday listesi/taahhüt Faz 0'da GİZLİ,
 * sunucu tarafının kendisi bu alanları hiç SORGULAMAZ — sızıntı kapısı).
 */
export interface KuraPublicPayloadV2 {
  engine?: undefined;
  title: string;
  period: string;
  status: 'draft' | 'locked' | 'drawn' | 'approved';
  ceremonyStage: CeremonyStage | null;
  ceremonyAt: string | null;
  lockedAt: string | null;
  drawnAt: string | null;
  approvedAt: string | null;
  lockNo: number;
  unlockCount: number;
  rulesHash: string | null;
  payloadHash: string | null;
  seedHash: string | null;
  beaconChain: string | null;
  beaconRound: number | string | null;
  publicUntil: string | null;
  commissionMembers: readonly string[] | null;
  /** Kilit anındaki DONMUŞ kanonik payload (`{version:2, rules, rules_hash,
   * groups, entries, requests}`) — `status<>'draft'` iken dolu. HAM alan
   * adları `@shared/lottery-engine`nin `G41Payload` tipiyle BİREBİR. */
  payload?: KuraPublicG41Payload;
  /** Gösterim listesi (aday no + grup + [ayar açıksa] baş harf) —
   * `payload.entries`den FARKLI, motor doğrulaması İÇİN DEĞİL. */
  entries?: readonly KuraPublicEntry[];
  events?: readonly KuraPublicEvent[];
  /** `status` `drawn`/`approved` iken dolu — grup/sıra/aday no/sonuç/sınıf. */
  results?: readonly KuraPublicResultRow[];
  placementEvents?: readonly KuraPublicPlacementEvent[];
  /** Reveal seti — yalnız `drawn`/`approved`. `seed` HEX (32 bayt). */
  seed?: string;
  beaconSignature?: string | null;
  beaconRandomness?: string | null;
  beaconMode?: 'drand' | 'salon' | null;
  salonEntropy?: string | null;
  salonEntropyMethod?: string | null;
  mixSeed?: string;
  resultHash?: string;
  assignmentHash?: string;
}

export type KuraPublicPayload = KuraPublicPayloadV1 | KuraPublicPayloadV2;

interface KuraPublicResultRowResponseBody {
  group: string;
  rank: number;
  candidate_no: number;
  outcome: 'placed' | 'reserve';
  kind: 'dogrudan' | 'kura';
  class_id: string | null;
  class_name: string | null;
}

interface KuraPublicPlacementEventResponseBody {
  kind: string;
  from_candidate_no: number | null;
  to_candidate_no: number | null;
  class_name: string | null;
}

interface KuraPublicEntryResponseBody {
  candidate_no: number;
  group: string;
  initials?: string;
}

interface KuraPublicEventResponseBody {
  seq: number;
  kind: string;
  payload: Record<string, unknown>;
  created_at: string;
}

interface KuraPublicPayloadV2ResponseBody {
  title: string;
  period: string;
  status: 'draft' | 'locked' | 'drawn' | 'approved';
  ceremony_stage: CeremonyStage | null;
  ceremony_at: string | null;
  locked_at: string | null;
  drawn_at: string | null;
  approved_at: string | null;
  lock_no: number;
  unlock_count: number;
  rules_hash: string | null;
  payload_hash: string | null;
  seed_hash: string | null;
  beacon_chain: string | null;
  beacon_round: number | string | null;
  public_until: string | null;
  commission_members: readonly string[] | null;
  payload?: KuraPublicG41Payload;
  entries?: readonly KuraPublicEntryResponseBody[];
  events?: readonly KuraPublicEventResponseBody[];
  results?: readonly KuraPublicResultRowResponseBody[];
  placement_events?: readonly KuraPublicPlacementEventResponseBody[];
  seed?: string;
  beacon_signature?: string | null;
  beacon_randomness?: string | null;
  beacon_mode?: 'drand' | 'salon' | null;
  salon_entropy?: string | null;
  salon_entropy_method?: string | null;
  mix_seed?: string;
  result_hash?: string;
  assignment_hash?: string;
}

type KuraPublicResponseBody = KuraPublicPayloadV1ResponseBody | KuraPublicPayloadV2ResponseBody;

function isV1(body: KuraPublicResponseBody): body is KuraPublicPayloadV1ResponseBody {
  return (body as KuraPublicPayloadV1ResponseBody).engine === 'v1';
}

function toKuraPublicPayload(body: KuraPublicResponseBody): KuraPublicPayload {
  if (isV1(body)) {
    return {
      engine: 'v1',
      okulAdi: body.okul_adi,
      kuraBasligi: body.kura_basligi,
      donem: body.donem,
      kontenjan: body.kontenjan,
      yedekSayisi: body.yedek_sayisi,
      payloadHash: body.payload_hash,
      seedHash: body.seed_hash,
      seed: body.seed,
      resultHash: body.result_hash,
      lockedAt: body.locked_at,
      drawnAt: body.drawn_at,
      status: body.status,
    };
  }

  const b = body;
  return {
    title: b.title,
    period: b.period,
    status: b.status,
    ceremonyStage: b.ceremony_stage ?? null,
    ceremonyAt: b.ceremony_at,
    lockedAt: b.locked_at,
    drawnAt: b.drawn_at,
    approvedAt: b.approved_at,
    lockNo: b.lock_no,
    unlockCount: b.unlock_count,
    rulesHash: b.rules_hash,
    payloadHash: b.payload_hash,
    seedHash: b.seed_hash,
    beaconChain: b.beacon_chain,
    beaconRound: b.beacon_round,
    publicUntil: b.public_until,
    commissionMembers: b.commission_members,
    payload: b.payload,
    entries: b.entries?.map((e) => ({ candidateNo: e.candidate_no, group: e.group, initials: e.initials })),
    events: b.events?.map((e) => ({ seq: e.seq, kind: e.kind, payload: e.payload, createdAt: e.created_at })),
    results: b.results?.map((r) => ({
      group: r.group,
      rank: r.rank,
      candidateNo: r.candidate_no,
      outcome: r.outcome,
      kind: r.kind,
      classId: r.class_id,
      className: r.class_name,
    })),
    placementEvents: b.placement_events?.map((p) => ({
      kind: p.kind,
      fromCandidateNo: p.from_candidate_no,
      toCandidateNo: p.to_candidate_no,
      className: p.class_name,
    })),
    seed: b.seed,
    beaconSignature: b.beacon_signature,
    beaconRandomness: b.beacon_randomness,
    beaconMode: b.beacon_mode,
    salonEntropy: b.salon_entropy,
    salonEntropyMethod: b.salon_entropy_method,
    mixSeed: b.mix_seed,
    resultHash: b.result_hash,
    assignmentHash: b.assignment_hash,
  };
}

export async function fetchKuraStatus(lotteryId: string): Promise<KuraStatus> {
  const { data, error } = await supabase.rpc('lottery_sahne_durum', { p_lottery_id: lotteryId });
  if (error) throw new Error(error.message);
  return toKuraStatus(data as KuraStatusResponseBody);
}

export async function fetchKuraPublicPayload(lotteryId: string): Promise<KuraPublicPayload> {
  const { data, error } = await supabase.rpc('lottery_sahne_yuk', { p_lottery_id: lotteryId });
  if (error) throw new Error(error.message);
  return toKuraPublicPayload(data as KuraPublicResponseBody);
}

// `dogrulama.ts`/bileşenlerin `G41ResultRow`a ihtiyaç duyduğu yerlerde
// (ör. yerel motor çıktısıyla birleştirme) kamu satırını motorun kendi HAM
// biçimine çevirir.
export function toG41ResultRow(row: KuraPublicResultRow): G41ResultRow {
  return {
    group: row.group,
    rank: row.rank,
    candidate_no: row.candidateNo,
    outcome: row.outcome,
    kind: row.kind,
    class_id: row.classId,
  };
}
