// packages/shared/src/lottery-engine.ts — G41 Kura v2 (Görev 6). Spec
// docs/superpowers/specs/2026-08-27-kura-v2-design.md §5, §5.0, §5.4 (md.5-6),
// E13 — motorun TARAYICI İKİZİ. Davranış kaynağı SQL'dir, bu dosya onu BİT-BİT
// taklit eder:
//   - supabase/migrations/20260829120000_g41_motor.sql — çekiliş yarısı
//     (`g41_payload_text`, `g41_result_text`, `g41_tier_seed`, `lottery_engine`
//     a-e adımları).
//   - supabase/migrations/20260829130000_g41_motor_dagitim.sql — dağıtım
//     yarısı (`g41_assignment_text`, `lottery_engine`in `p_secrets` doluyken
//     genişleyen gövdesi, §5.4 md.6).
// Sabit vektörler (V4-V8 — pgTAP dosyası supabase/tests/database/97_g41_motor.sql)
// apps/web/tests/shared/lottery-engine.test.ts'e AYNEN kopyalanır — tek kaynak
// pgTAP'tır (task-6 brief madde 5c ile aynı ilke, canonical-json.ts/
// lottery-shuffle.ts emsali).
//
// ═══════════════════ Tasarım kararları ═══════════════════════════════════
// (1) ASENKRON — WebCrypto (`crypto.subtle.digest`) tarayıcı/Deno ortamında
//     ASENKRON çalışır (Node `crypto` modülü KULLANILMAZ — `lottery-shuffle.ts`
//     ile AYNI kalıp, spec §5 önsözü "tarayıcı ikizi" gerekçesiyle). `tier_seed`
//     türetimi VE `result_hash`/`assignment_hash` hesapları bu yüzden hepsi
//     `Promise` döner; `lotteryEngine` bütünüyle `async`.
// (2) `g41_months` PORT EDİLMEDİ (task-6 brief: "ihtiyaç yoksa atla") — motor
//     TABLO OKUMAZ ve payload'dan DOĞRUDAN `age_months`/`bucket` okur (§5.2
//     md.3'te kilit RPC'si tarafından ÖNCEDEN hesaplanıp payload'a gömülür);
//     `lottery_engine`in kendisi hiçbir yerde ay farkı HESAPLAMAZ. Bu yüzden
//     V4 (g41_months) pgTAP vektörleri bu dosyada YOKTUR — o formül bu modülün
//     kapsamına girmez (kilit RPC'sinin TS ikizi ayrı, gelecekteki bir görev).
// (3) `g41_canonical_json` (V8a, pgTAP BÖLÜM D) da BURADA YOK — TS ikizi zaten
//     `@shared/canonical-json` (Görev 3, kendi testiyle TAM kapsanmış) ve
//     `lottery_engine`in KENDİSİ `g41_canonical_json`ı HİÇ ÇAĞIRMAZ (yalnız
//     kilit RPC'si `rules_hash`/`payload_hash` üretirken kullanır — o da bu
//     motorun DIŞINDA, ayrı bir kapsam). Yeniden test etmek TEK KAYNAK ilkesini
//     ihlal ederdi (task-6 brief madde: "iki dosya arasında sayı farkı = görev
//     reddi" — o disiplin yalnız GERÇEKTEN PORT EDİLEN fonksiyonlar için).
// (4) `p_secrets` parametre adı `secrets` (opsiyonel, `undefined`/`null`/
//     `{}`/`{se:null}` HEPSİ "dağıtım atla" anlamına gelir — SQL'in
//     `p_secrets is null or not(p_secrets ? 'se') or jsonb_typeof(...) =
//     'null'` üçlü kapısı AYNEN, bkz. 20260829130000 dosyası başlık bloğu).
// (5) `gecersiz_payload` — SQL'in TÜM `raise exception 'gecersiz_payload'`
//     kapıları burada `Error` fırlatır, mesaj HER ZAMAN `'gecersiz_payload: '`
//     ile başlar (kontrolör sözleşme notu 6) — testler `/gecersiz_payload/`
//     ile eşleştirir, SQLSTATE/DETAIL ayrımı TS'te YOK (gerek de yok, pgTAP
//     yalnız mesaj öneki eşleştirir, `throws_ok(..., 'P0001', 'gecersiz_payload', ...)`).
// ═══════════════════════════════════════════════════════════════════════

import { hexToBytes, lotteryShuffle } from './lottery-shuffle';

// ════════════════════════════════════════════════════════════════════
// Payload/secrets giriş tipleri — §5.2 md.5 jsonb şeması AYNEN (alan adları).
// Motor tablo okumadığından bu tipler GEVŞEK tutulur (SQL'in jsonb'si gibi) —
// yalnız motor'un GERÇEKTEN okuduğu alanlar tipe girer.
// ════════════════════════════════════════════════════════════════════

export interface G41RulesBalance {
  gender?: boolean;
  age?: boolean;
}

export interface G41Rules {
  family_unit?: boolean;
  priority_tiers?: readonly unknown[];
  balance?: G41RulesBalance;
  inclusion_max_per_class?: number;
}

export interface G41GroupClass {
  class_id: string;
  effective_cap: number;
}

export interface G41Group {
  key: string;
  quota: number;
  reserve_count: number;
  direct_count?: number;
  se_count?: number;
  median?: number;
  classes?: readonly G41GroupClass[];
}

export interface G41Entry {
  no: number;
  group: string;
  position: 'dogrudan' | 'havuz';
  family_no?: string | number | null;
  together?: boolean;
  class_pref?: string;
  tier?: number | null;
  gender?: string;
  age_months?: number;
  bucket?: string;
  pref_classes?: readonly string[];
  name_c?: string;
  se_c?: string;
}

export interface G41Request {
  no: number;
  other_no: number;
  kind: 'ayni' | 'ayri';
}

export interface G41Payload {
  rules_hash?: string;
  rules?: G41Rules;
  groups: readonly G41Group[];
  entries: readonly G41Entry[];
  requests?: readonly G41Request[];
}

export interface G41Secrets {
  se?: Record<string, boolean> | null;
}

// ════════════════════════════════════════════════════════════════════
// Dönüş tipleri — `lottery_engine`in jsonb dönüşüyle AYNI alan adları.
// ════════════════════════════════════════════════════════════════════

export interface G41ResultRow {
  group: string;
  rank: number;
  candidate_no: number;
  outcome: 'placed' | 'reserve';
  kind: 'dogrudan' | 'kura';
  class_id?: string | null;
}

export interface G41TierReport {
  group: string;
  index: number;
  tickets: number[][];
}

export interface G41ConstraintRelaxed {
  group: string;
  rule: 'kapasite_bolme' | 'kapasite_asimi' | 'kaynastirma_tavani' | 'aile_ayri';
  family_no?: string | null;
  candidate_no?: number;
}

export interface G41Unmet {
  group: string;
  candidate_no: number;
  other_candidate_no: number | null;
  kind:
    | 'ayni'
    | 'ayri'
    | 'aile_ayri'
    | 'aile_gruplar_arasi'
    | 'tercih_sinif'
    | 'kaynastirma_tavani'
    | 'kapasite_bolme';
}

export interface G41UnmetSummary {
  group: string;
  ayni: number;
  ayri: number;
  aile_ayri: number;
  aile_gruplar_arasi: number;
  aile_bolundu: number;
  tercih_sinif: number;
  kaynastirma_tavani: number;
  kapasite_bolme: number;
}

export interface G41AssignedClass {
  class_id: string;
  count: number;
  se_count: number;
}

export interface G41AssignedGroup {
  group: string;
  classes: G41AssignedClass[];
}

export interface G41EngineDrawResult {
  results: G41ResultRow[];
  waitlisted: number[];
  result_hash: string;
  tiers: G41TierReport[];
}

export interface G41EngineFullResult extends G41EngineDrawResult {
  assigned: G41AssignedGroup[];
  constraint_relaxed: G41ConstraintRelaxed[];
  unmet: G41Unmet[];
  unmet_summary: G41UnmetSummary[];
  assignment_hash: string;
}

export type G41EngineResult = G41EngineDrawResult | G41EngineFullResult;

// ════════════════════════════════════════════════════════════════════
// Ortak yardımcılar
// ════════════════════════════════════════════════════════════════════

function isMissing(value: unknown): value is null | undefined {
  return value === null || value === undefined;
}

/** SQL'in `raise exception 'gecersiz_payload' using detail = ...` kapılarının
 * TS ikizi — mesaj HER ZAMAN 'gecersiz_payload' öneki taşır (kontrolör
 * sözleşme notu 6), bağlam ':' sonrasında. */
function throwGecersizPayload(context: string): never {
  throw new Error(`gecersiz_payload: ${context}`);
}

/** `IS DISTINCT FROM` — null-güvenli eşitsizlik (SQL: iki NULL DISTINCT
 * DEĞİLDİR; bir NULL bir değerse HER ZAMAN DISTINCT'tir). */
function isDistinctFrom<T>(a: T | null, b: T | null): boolean {
  if (a === null && b === null) return false;
  if (a === null || b === null) return true;
  return a !== b;
}

/** SQL `min()`/`max()` agregatları NULL'ları ATLAR (hepsi null ise sonuç null). */
function sqlMin(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}
function sqlMax(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.max(a, b);
}
function sqlMaxText(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  return a > b ? a : b;
}

const UTF8_ENCODER = new TextEncoder();

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  // `new Uint8Array(bytes)` — lottery-shuffle.ts'teki AYNI kopyalama kalıbı
  // (SubtleCrypto'nun beklediği BufferSource tipiyle uyum, fonksiyonel fark yok).
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return new Uint8Array(digest);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function concatBytes(...parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

async function sha256Hex(text: string): Promise<string> {
  return bytesToHex(await sha256(UTF8_ENCODER.encode(text)));
}

// ════════════════════════════════════════════════════════════════════
// g41_tier_seed — §5.0 AYNEN: sha256(mix_seed ‖ utf8(group.key) ‖ ':' ‖
// utf8(tier_index ondalık)). SQL'in `ascii()`/`convert_to(...,'UTF8')` HAM BAYT
// birleşimiyle AYNI (Postgres `ascii()` kod noktasını verir, `convert_to`
// HAM UTF-8 baytları üretir — TS `TextEncoder` doğrudan UTF-8 bayt dizisi
// üretir, ikisi EŞDEĞER).
// ════════════════════════════════════════════════════════════════════

async function tierSeedBytes(mixSeedBytes: Uint8Array, groupKey: string, tierIndex: number): Promise<Uint8Array> {
  const combined = concatBytes(
    mixSeedBytes,
    UTF8_ENCODER.encode(groupKey),
    UTF8_ENCODER.encode(':'),
    UTF8_ENCODER.encode(String(tierIndex)),
  );
  return sha256(combined);
}

/** `g41_tier_seed(bytea, text, int)` — pgTAP BÖLÜM F sabit hex vektörleriyle
 * doğrudan test edilir. `mixSeedHex` küçük/büyük harf fark etmez (`hexToBytes`
 * her ikisini de kabul eder), çıktı hex HER ZAMAN küçük harf (spec §5.0). */
export async function g41TierSeedHex(mixSeedHex: string, groupKey: string, tierIndex: number): Promise<string> {
  const digest = await tierSeedBytes(hexToBytes(mixSeedHex), groupKey, tierIndex);
  return bytesToHex(digest);
}

// ════════════════════════════════════════════════════════════════════
// g41_payload_text — §5.2 md.5 kanonik metin AYNEN. `g41_payload_text`
// SQL fonksiyonunun BİREBİR ikizi: satır sırası rules= → grup başına
// group=+class=* → entry=* (TÜM entries, no ASC) → req=* (no ASC, sonra
// other_no ASC); '\n' birleşik, SONDA yok. Her satır bileşeni AÇIKÇA
// null-denetlenir (family_no/pref_classes İSTİSNA); gender/bucket bilinmeyen
// değerde hata fırlatır (20260829120000 migration madde 5, B3/B4).
// ════════════════════════════════════════════════════════════════════

export function buildG41PayloadText(payload: G41Payload): string {
  const lines: string[] = [];

  if (isMissing(payload.rules_hash)) {
    throwGecersizPayload('payload_text: rules_hash alani eksik/null');
  }
  lines.push(`rules=${payload.rules_hash}`);

  const groups = payload.groups ?? [];
  for (const group of groups) {
    if (
      isMissing(group.key) ||
      isMissing(group.quota) ||
      isMissing(group.reserve_count) ||
      isMissing(group.direct_count) ||
      isMissing(group.se_count) ||
      isMissing(group.median)
    ) {
      throwGecersizPayload(
        `payload_text: grup (key=${group.key ?? '?'}) key/quota/reserve_count/direct_count/se_count/median alanlarindan biri eksik`,
      );
    }
    lines.push(
      `group=${group.key}|${group.quota}|${group.reserve_count}|${group.direct_count}|${group.se_count}|${group.median}`,
    );

    const classes = group.classes ?? [];
    for (const cls of classes) {
      if (isMissing(cls.class_id) || isMissing(cls.effective_cap)) {
        throwGecersizPayload(`payload_text: grup=${group.key} sinif: class_id/effective_cap eksik`);
      }
      lines.push(`class=${group.key}|${cls.class_id}|${cls.effective_cap}`);
    }
  }

  const entries = [...(payload.entries ?? [])].sort((a, b) => a.no - b.no);
  for (const entry of entries) {
    if (
      isMissing(entry.no) ||
      isMissing(entry.group) ||
      isMissing(entry.position) ||
      isMissing(entry.together) ||
      isMissing(entry.class_pref) ||
      isMissing(entry.tier) ||
      isMissing(entry.gender) ||
      isMissing(entry.age_months) ||
      isMissing(entry.bucket) ||
      isMissing(entry.name_c) ||
      isMissing(entry.se_c)
    ) {
      throwGecersizPayload(
        `payload_text: aday no=${entry.no ?? '?'}: zorunlu alanlardan biri eksik (no/group/position/together/class_pref/tier/gender/age_months/bucket/name_c/se_c)`,
      );
    }

    let genderCode: string;
    if (entry.gender === 'female') genderCode = 'f';
    else if (entry.gender === 'male') genderCode = 'm';
    else if (entry.gender === 'unspecified') genderCode = 'u';
    else return throwGecersizPayload(`payload_text: aday no=${entry.no}: bilinmeyen gender degeri "${entry.gender}"`);

    let bucketCode: string;
    if (entry.bucket === 'buyuk') bucketCode = 'b';
    else if (entry.bucket === 'kucuk') bucketCode = 'k';
    else return throwGecersizPayload(`payload_text: aday no=${entry.no}: bilinmeyen bucket degeri "${entry.bucket}"`);

    const prefClasses = entry.pref_classes ?? [];
    const pref = prefClasses.length === 0 ? '-' : prefClasses.join(',');
    const familyNo = isMissing(entry.family_no) ? '-' : String(entry.family_no);
    const together = entry.together === true ? '1' : '0';

    lines.push(
      `entry=${entry.no}|${entry.group}|${entry.position}|${familyNo}|${together}|${entry.class_pref}|${entry.tier}|${genderCode}|${entry.age_months}|${bucketCode}|${pref}|${entry.name_c}|${entry.se_c}`,
    );
  }

  const requests = [...(payload.requests ?? [])].sort((a, b) => a.no - b.no || a.other_no - b.other_no);
  for (const req of requests) {
    if (isMissing(req.no) || isMissing(req.other_no) || isMissing(req.kind)) {
      throwGecersizPayload(
        `payload_text: talep (no=${req.no ?? '?'}, other_no=${req.other_no ?? '?'}): zorunlu alan eksik`,
      );
    }
    lines.push(`req=${req.no}|${req.other_no}|${req.kind}`);
  }

  return lines.join('\n');
}

// ════════════════════════════════════════════════════════════════════
// g41_result_text — §5.4 md.7 satırı AYNEN: `<group>|<rank>|<no>|<outcome>|
// <kind>`. SQL'inki gibi HİÇBİR alan doğrulaması YAPMAZ (yalnız `lottery_engine`
// kendi ürettiği, HER ZAMAN tam dolu `results` dizisiyle çağrılır — bkz.
// 20260829120000 migration madde 6 başlık notu); dizi SIRASI korunur, YENİDEN
// SIRALAMA yapılmaz.
// ════════════════════════════════════════════════════════════════════

export function buildG41ResultText(results: readonly Pick<G41ResultRow, 'group' | 'rank' | 'candidate_no' | 'outcome' | 'kind'>[]): string {
  return results.map((r) => `${r.group}|${r.rank}|${r.candidate_no}|${r.outcome}|${r.kind}`).join('\n');
}

// ════════════════════════════════════════════════════════════════════
// g41_assignment_text — §5.4 md.6 satırı AYNEN: `<group>|<rank>|<no>|
// <class_id>`, YALNIZ placed. `g41_result_text` kalıbı AYNEN (dizi sırası
// korunur); tek fark: placed satırlarda `class_id` NULL ise `gecersiz_payload`
// (B7 sözleşme kapısı, 20260829130000 migration).
// ════════════════════════════════════════════════════════════════════

export function buildG41AssignmentText(
  results: readonly Pick<G41ResultRow, 'group' | 'rank' | 'candidate_no' | 'outcome' | 'class_id'>[],
): string {
  const lines: string[] = [];
  for (const r of results) {
    if (r.outcome !== 'placed') continue;
    if (isMissing(r.class_id)) {
      throwGecersizPayload(`assignment_text: placed aday no=${r.candidate_no} icin class_id NULL (B7 sozlesme ihlali)`);
    }
    lines.push(`${r.group}|${r.rank}|${r.candidate_no}|${r.class_id}`);
  }
  return lines.join('\n');
}

// ════════════════════════════════════════════════════════════════════
// lottery_engine — çekiliş (a-e) + dağıtım. İki alt bölüme ayrıldı: `runDraw`
// (§5.4 md.5) ve `runDistribution` (§5.4 md.6, yalnız `secrets` doluyken).
// ════════════════════════════════════════════════════════════════════

type FamilyOutcome = 'placed' | 'reserve' | 'waitlisted';
const OUTCOME_PRIORITY: Record<FamilyOutcome, number> = { placed: 3, reserve: 2, waitlisted: 1 };

/** B2 (birikimli kader haritası, öncelik-korumalı yazma) — 20260829120000
 * migration başlık notu (2) AYNEN: yeni yazma yalnız MEVCUTTAN YÜKSEK
 * öncelikliyse haritayı günceller. */
function updateFamilyOutcome(map: Record<string, FamilyOutcome>, familyNo: string, newOutcome: FamilyOutcome): void {
  if (!Object.prototype.hasOwnProperty.call(map, familyNo)) {
    map[familyNo] = newOutcome;
    return;
  }
  if (OUTCOME_PRIORITY[map[familyNo]] < OUTCOME_PRIORITY[newOutcome]) {
    map[familyNo] = newOutcome;
  }
}

type TicketFate = 'normal' | 'kader_reserve' | 'kader_waitlisted';

interface PoolTicketAccumulator {
  members: number[];
  tierMin: number | null;
  tierMax: number | null;
  familyNo: string | null;
  linked: boolean;
}

interface EngineTicket {
  repNo: number;
  members: number[];
  tier: number | null;
  tierMax: number | null;
  familyNo: string | null;
  linked: boolean;
  fate: TicketFate;
  effectiveTier: number | null;
}

/** Motorun yer-tutucu uuid şeması (§5.4-5b + 20260829120000 migration TASARIM
 * KARARLARI (1)) — `lottery_shuffle` KONUM-TABANLI olduğundan uuid DEĞERİ
 * SONUCU etkilemez; temsilci (bilet içi min no) buraya gömülür, sonra geri
 * çözülür. */
function placeholderUuid(repNo: number): string {
  return `00000000-0000-4000-8000-${String(repNo).padStart(12, '0')}`;
}

function repNoFromPlaceholderUuid(uuid: string): number {
  const parts = uuid.split('-');
  return Number.parseInt(parts[4] ?? '', 10);
}

interface DrawState {
  results: G41ResultRow[];
  waitlisted: number[];
  tiers: G41TierReport[];
}

async function runDraw(payload: G41Payload, mixSeedBytes: Uint8Array): Promise<DrawState> {
  const rules = payload.rules ?? {};
  const familyUnit = rules.family_unit ?? false;
  const totalTiers = 1 + (rules.priority_tiers?.length ?? 0) + 1;

  const groups = payload.groups ?? [];
  const allEntries = payload.entries ?? [];

  let prevFamilyOutcome: Record<string, FamilyOutcome> = {};
  const results: G41ResultRow[] = [];
  const waitlisted: number[] = [];
  const tiersReport: G41TierReport[] = [];

  for (const group of groups) {
    const groupKey = group.key;
    const quota = group.quota;
    const reserve = group.reserve_count;
    let kalanAsil = quota;
    let rank = 0;
    let groupWaitlistedCount = 0;
    const thisFamilyOutcome: Record<string, FamilyOutcome> = { ...prevFamilyOutcome };

    const groupEntries = allEntries.filter((e) => e.group === groupKey);
    const groupTotal = groupEntries.length;

    // ── (a) Doğrudan ──────────────────────────────────────────────────
    const direct = groupEntries.filter((e) => e.position === 'dogrudan').sort((a, b) => a.no - b.no);
    for (const ticket of direct) {
      rank += 1;
      kalanAsil -= 1;
      results.push({ group: groupKey, rank, candidate_no: ticket.no, outcome: 'placed', kind: 'dogrudan' });
      if (familyUnit && ticket.together === true && !isMissing(ticket.family_no)) {
        updateFamilyOutcome(thisFamilyOutcome, String(ticket.family_no), 'placed');
      }
    }

    // ── (b) Havuz → biletler ────────────────────────────────────────
    const havuz = groupEntries.filter((e) => e.position === 'havuz');
    const ticketMap = new Map<string, PoolTicketAccumulator>();
    for (const e of havuz) {
      const hasFamilyNo = !isMissing(e.family_no);
      const linked = familyUnit && e.together === true && hasFamilyNo;
      const familyNoStr = hasFamilyNo ? String(e.family_no) : null;
      const key = linked ? `F:${familyNoStr}` : `S:${e.no}`;
      let bucket = ticketMap.get(key);
      if (!bucket) {
        bucket = { members: [], tierMin: null, tierMax: null, familyNo: null, linked };
        ticketMap.set(key, bucket);
      }
      bucket.members.push(e.no);
      const tierVal = isMissing(e.tier) ? null : e.tier;
      bucket.tierMin = sqlMin(bucket.tierMin, tierVal);
      bucket.tierMax = sqlMax(bucket.tierMax, tierVal);
      bucket.familyNo = sqlMaxText(bucket.familyNo, familyNoStr);
    }

    const tickets: EngineTicket[] = Array.from(ticketMap.values())
      .map((t) => ({
        repNo: Math.min(...t.members),
        members: [...t.members].sort((a, b) => a - b),
        tier: t.tierMin,
        tierMax: t.tierMax,
        familyNo: t.familyNo,
        linked: t.linked,
        fate: 'normal' as TicketFate,
        effectiveTier: null as number | null,
      }))
      .sort((a, b) => a.repNo - b.repNo);

    // B8: aile bileti üyeleri FARKLI tier taşıyorsa hata.
    const b8Ticket = tickets.find((t) => isDistinctFrom(t.tier, t.tierMax));
    if (b8Ticket) {
      throwGecersizPayload(
        `B8 (aile tier tutarsizligi): grup=${groupKey} family_no=${b8Ticket.familyNo} temsilci_no=${b8Ticket.repNo} tier=${b8Ticket.tier} tier_max=${b8Ticket.tierMax}`,
      );
    }

    // ── (c) Kader bağlama: fate + effective_tier (BİRİKİMLİ harita) ──
    for (const ticket of tickets) {
      const familyNo = ticket.familyNo;
      const hasPrevOutcome =
        ticket.linked && familyNo !== null && Object.prototype.hasOwnProperty.call(prevFamilyOutcome, familyNo);

      let fate: TicketFate = 'normal';
      if (hasPrevOutcome) {
        const prevOutcome = prevFamilyOutcome[familyNo as string];
        if (prevOutcome === 'reserve') fate = 'kader_reserve';
        else if (prevOutcome === 'waitlisted') fate = 'kader_waitlisted';
        else fate = 'normal';
      }
      const effectiveTier =
        hasPrevOutcome && prevFamilyOutcome[familyNo as string] === 'placed' ? 0 : ticket.tier;

      ticket.fate = fate;
      ticket.effectiveTier = effectiveTier;
    }

    // B1: normal fate biletlerin effective_tier'i null/aralık-dışı OLAMAZ.
    const b1Ticket = tickets.find(
      (t) =>
        t.fate === 'normal' &&
        (t.effectiveTier === null || t.effectiveTier < 0 || t.effectiveTier > totalTiers - 1),
    );
    if (b1Ticket) {
      throwGecersizPayload(
        `B1 (tier alani eksik/aralik disi): grup=${groupKey} temsilci_no=${b1Ticket.repNo} effective_tier=${b1Ticket.effectiveTier ?? 'null'} izin_verilen_aralik=0..${totalTiers - 1}`,
      );
    }

    // kader_waitlisted: dolaysız waitlisted, hiçbir kuyruğa girmez.
    for (const ticket of tickets) {
      if (ticket.fate !== 'kader_waitlisted') continue;
      waitlisted.push(...ticket.members);
      groupWaitlistedCount += ticket.members.length;
      if (ticket.familyNo !== null) {
        updateFamilyOutcome(thisFamilyOutcome, ticket.familyNo, 'waitlisted');
      }
    }

    // ── (d) Katmanlar: normal biletler tier sırasıyla shuffle edilir ─
    let grupSirasi: EngineTicket[] = [];
    for (let tierIndex = 0; tierIndex < totalTiers; tierIndex += 1) {
      const tierTickets = tickets
        .filter((t) => t.fate === 'normal' && t.effectiveTier === tierIndex)
        .sort((a, b) => a.repNo - b.repNo);

      const tierIds = tierTickets.map((t) => placeholderUuid(t.repNo));
      const tierSeedHexValue = bytesToHex(await tierSeedBytes(mixSeedBytes, groupKey, tierIndex));
      const shuffled = await lotteryShuffle(tierIds, tierSeedHexValue);

      const tierTicketsOrdered: EngineTicket[] = shuffled.map((uuid) => {
        const repNo = repNoFromPlaceholderUuid(uuid);
        const found = tierTickets.find((t) => t.repNo === repNo);
        if (!found) {
          // Ulaşılmaz: `lottery_shuffle` yalnız KONUM permüte eder, uuid kümesi
          // girdi kümesiyle AYNI kalır (savunma — motor kusuru olurdu).
          throw new Error(`lottery-engine: iç tutarlılık hatası — tier ${tierIndex} rep_no=${repNo} bulunamadı`);
        }
        return found;
      });

      grupSirasi = grupSirasi.concat(tierTicketsOrdered);
      tiersReport.push({
        group: groupKey,
        index: tierIndex,
        tickets: tierTicketsOrdered.map((t) => t.members),
      });
    }

    // ── (e) Kova: tek geçiş, FIFO yedek kuyruğu ──────────────────────
    const yedekKuyrugu: EngineTicket[] = tickets
      .filter((t) => t.fate === 'kader_reserve')
      .sort((a, b) => a.repNo - b.repNo);

    for (const ticket of grupSirasi) {
      const boyut = ticket.members.length;
      if (boyut <= kalanAsil) {
        for (const no of ticket.members) {
          rank += 1;
          results.push({ group: groupKey, rank, candidate_no: no, outcome: 'placed', kind: 'kura' });
        }
        kalanAsil -= boyut;
        if (ticket.linked && ticket.familyNo !== null) {
          updateFamilyOutcome(thisFamilyOutcome, ticket.familyNo, 'placed');
        }
      } else {
        yedekKuyrugu.push(ticket);
      }
    }

    let kalanYedek = reserve;
    for (const ticket of yedekKuyrugu) {
      const boyut = ticket.members.length;
      if (boyut <= kalanYedek) {
        for (const no of ticket.members) {
          rank += 1;
          results.push({ group: groupKey, rank, candidate_no: no, outcome: 'reserve', kind: 'kura' });
        }
        kalanYedek -= boyut;
        if (ticket.linked && ticket.familyNo !== null) {
          updateFamilyOutcome(thisFamilyOutcome, ticket.familyNo, 'reserve');
        }
      } else {
        waitlisted.push(...ticket.members);
        groupWaitlistedCount += boyut;
        if (ticket.linked && ticket.familyNo !== null) {
          updateFamilyOutcome(thisFamilyOutcome, ticket.familyNo, 'waitlisted');
        }
      }
    }

    // B1 (2. katman): grup-yerel korunum denetimi.
    const groupResultCount = results.filter((r) => r.group === groupKey).length;
    if (groupResultCount + groupWaitlistedCount !== groupTotal) {
      throwGecersizPayload(
        `korunum (grup): grup=${groupKey} sonuc=${groupResultCount} waitlisted=${groupWaitlistedCount} toplam=${groupResultCount + groupWaitlistedCount} beklenen(grup adaylari)=${groupTotal}`,
      );
    }

    // B2: bu grubun BİRİKMİŞ sonucu bir sonraki grubun donmuş anlık
    // görüntüsüne TERFİ EDER.
    prevFamilyOutcome = thisFamilyOutcome;
  } // gruplar

  // Y1 — GLOBAL korunum denetimi (yetim grup anahtarı yakalanır).
  if (results.length + waitlisted.length !== allEntries.length) {
    throwGecersizPayload(
      `korunum (global): toplam sonuc=${results.length} waitlisted=${waitlisted.length} toplam=${results.length + waitlisted.length} beklenen(payload.entries)=${allEntries.length} (yetim grup anahtari olasi)`,
    );
  }

  waitlisted.sort((a, b) => a - b);

  return { results, waitlisted, tiers: tiersReport };
}

// ════════════════════════════════════════════════════════════════════
// Dağıtım (§5.4 md.6) — yalnız `secrets` doluyken (p_secrets sözleşmesi,
// 20260829130000 migration başlık bloğu AYNEN).
// ════════════════════════════════════════════════════════════════════

interface PlacedRow {
  candidate_no: number;
  rank: number;
  class_pref: string;
  family_no: string | null;
  pref_classes: readonly string[];
  se: boolean;
}

interface DistributionUnit {
  members: number[];
  family_no: string | null;
  class_pref: string;
  minRank: number;
}

interface DistributionState {
  results: G41ResultRow[];
  assigned: G41AssignedGroup[];
  constraintRelaxed: G41ConstraintRelaxed[];
  unmet: G41Unmet[];
  unmetSummary: G41UnmetSummary[];
}

function hasSeKey(secrets: G41Secrets | null | undefined): secrets is G41Secrets {
  return (
    secrets !== null &&
    secrets !== undefined &&
    Object.prototype.hasOwnProperty.call(secrets, 'se') &&
    secrets.se !== null &&
    secrets.se !== undefined
  );
}

async function runDistribution(
  payload: G41Payload,
  secrets: G41Secrets | null | undefined,
  drawResults: readonly G41ResultRow[],
): Promise<DistributionState | null> {
  if (!hasSeKey(secrets)) return null;

  const seValue: unknown = secrets.se;
  if (typeof seValue !== 'object' || seValue === null || Array.isArray(seValue)) {
    throwGecersizPayload(`p_secrets.se nesne olmali (bulunan tip=${Array.isArray(seValue) ? 'array' : typeof seValue})`);
  }
  const secretsSe = seValue as Record<string, boolean>;

  const rules = payload.rules ?? {};
  if (isMissing(rules.balance?.gender) || isMissing(rules.balance?.age)) {
    throwGecersizPayload('dagitim: rules.balance.gender/age eksik');
  }
  const balanceGender = rules.balance?.gender as boolean;
  const balanceAge = rules.balance?.age as boolean;

  if (isMissing(rules.inclusion_max_per_class)) {
    throwGecersizPayload('dagitim: rules.inclusion_max_per_class eksik');
  }
  const inclusionMax = rules.inclusion_max_per_class as number;

  // HER placed adayin secrets.se anahtari OLMALI VE boolean OLMALI (sessiz
  // false varsayımı YASAK, kontrolör eki (e)).
  for (const r of drawResults) {
    if (r.outcome !== 'placed') continue;
    const key = String(r.candidate_no);
    if (!Object.prototype.hasOwnProperty.call(secretsSe, key)) {
      throwGecersizPayload(`dagitim: p_secrets.se icinde aday no=${r.candidate_no} icin anahtar YOK (sessiz false yasak)`);
    }
    if (typeof secretsSe[key] !== 'boolean') {
      throwGecersizPayload(`dagitim: p_secrets.se[${r.candidate_no}] boolean degil (tip=${typeof secretsSe[key]})`);
    }
  }

  const entriesByNo: Record<string, G41Entry> = {};
  for (const e of payload.entries ?? []) {
    entriesByNo[String(e.no)] = e;
  }

  const requestsByNo: Record<string, G41Request[]> = {};
  for (const req of payload.requests ?? []) {
    const noKey = String(req.no);
    const otherKey = String(req.other_no);
    (requestsByNo[noKey] ??= []).push(req);
    (requestsByNo[otherKey] ??= []).push(req);
  }

  // B1 (kontrolör düzeltme turu 1): requests[]'teki no/other_no HER ZAMAN
  // payload.entries'te bulunmalı (yetim referans sessizce yok sayılmaz).
  for (const req of payload.requests ?? []) {
    if (!Object.prototype.hasOwnProperty.call(entriesByNo, String(req.no)) || !Object.prototype.hasOwnProperty.call(entriesByNo, String(req.other_no))) {
      throwGecersizPayload(`dagitim: requests[] no=${req.no}/other_no=${req.other_no} icin payload.entries kaydi YOK (yetim referans)`);
    }
  }

  // results icindeki HER satira class_id alani eklenir (placed olmayanlar
  // null kalir; placed olanlar asagida GERCEK class_id ile guncellenir).
  const results: G41ResultRow[] = drawResults.map((r) => ({ ...r, class_id: null as string | null }));

  // v_assigned — GLOBAL harita (TÜM gruplar boyunca persist eder, grup
  // başına SIFIRLANMAZ — bkz. 20260829130000_g41_motor_dagitim.sql:954 yorumu).
  const assigned: Record<string, string> = {};
  const assignedEvent: G41AssignedGroup[] = [];
  const constraintRelaxed: G41ConstraintRelaxed[] = [];
  const unmet: G41Unmet[] = [];

  for (const group of payload.groups ?? []) {
    const groupKey = group.key;
    const classes = group.classes ?? [];
    const numClasses = classes.length;

    const groupResultCount = results.filter((r) => r.group === groupKey && r.outcome === 'placed').length;

    if (groupResultCount > 0 && numClasses === 0) {
      throwGecersizPayload(`dagitim: grup=${groupKey} icin placed aday var ama classes bos`);
    }
    if (numClasses === 0) {
      assignedEvent.push({ group: groupKey, classes: [] });
      continue;
    }

    // B5: AYNI grupta yinelenen class_id → gecersiz_payload (E14 kilitte
    // zaten yasak, motor tablo okumadığından kendi kapısını taşır).
    const distinctClassIds = new Set(classes.map((c) => c.class_id));
    if (distinctClassIds.size !== numClasses) {
      throwGecersizPayload(`dagitim: grup=${groupKey} classes dizisinde yinelenen class_id (E14 kilitte yasak)`);
    }

    const classCount: Record<string, number> = {};
    const classSe: Record<string, number> = {};
    const classF: Record<string, number> = {};
    const classM: Record<string, number> = {};
    const classBuyuk: Record<string, number> = {};
    const classKucuk: Record<string, number> = {};
    for (const cls of classes) {
      if (isMissing(cls.class_id) || isMissing(cls.effective_cap)) {
        throwGecersizPayload(`dagitim: grup=${groupKey} sinif: class_id/effective_cap eksik`);
      }
      classCount[cls.class_id] = 0;
      classSe[cls.class_id] = 0;
      classF[cls.class_id] = 0;
      classM[cls.class_id] = 0;
      classBuyuk[cls.class_id] = 0;
      classKucuk[cls.class_id] = 0;
    }

    // B8 (kontrolör düzeltme turu 2): grup başına DEĞİŞMEZ kapısı — motor
    // kilit-zamanı garantisine (Σ effective_cap ≥ quota) körü körüne
    // güvenemez, KENDİSİ denetler.
    const sumCap = classes.reduce((sum, c) => sum + c.effective_cap, 0);
    if (sumCap < groupResultCount) {
      throwGecersizPayload(
        `dagitim: grup=${groupKey} degismez ihlali - Sigma effective_cap=${sumCap} < placed(kura+dogrudan)=${groupResultCount}`,
      );
    }

    const groupSePlaced = results.filter(
      (r) => r.group === groupKey && r.outcome === 'placed' && secretsSe[String(r.candidate_no)] === true,
    ).length;
    const seIdeal = Math.ceil(groupSePlaced / numClasses);

    const placedRows: PlacedRow[] = results
      .filter((r) => r.group === groupKey && r.outcome === 'placed')
      .map((r) => {
        const entry = entriesByNo[String(r.candidate_no)] as G41Entry | undefined;
        const familyNo = entry && !isMissing(entry.family_no) ? String(entry.family_no) : null;
        return {
          candidate_no: r.candidate_no,
          rank: r.rank,
          class_pref: entry?.class_pref ?? 'farketmez',
          family_no: familyNo,
          pref_classes: entry?.pref_classes ?? [],
          se: secretsSe[String(r.candidate_no)],
        };
      })
      .sort((a, b) => a.rank - b.rank);

    // B9 (kontrolör kararı) — ikinci katman denetim: üst kapı gerçekten
    // çalıştığını doğrular (savunma, pratikte tetiklenmemeli).
    if (placedRows.some((p) => typeof p.se !== 'boolean')) {
      throwGecersizPayload(`dagitim: ic tutarlilik hatasi - grup=${groupKey} bir adayin se alani boolean degil (motor kusuru)`);
    }

    const familyUnitsMap = new Map<string, { members: number[]; minRank: number }>();
    for (const p of placedRows) {
      if (p.class_pref === 'ayni' && p.family_no !== null) {
        let fu = familyUnitsMap.get(p.family_no);
        if (!fu) {
          fu = { members: [], minRank: p.rank };
          familyUnitsMap.set(p.family_no, fu);
        }
        fu.members.push(p.candidate_no);
        fu.minRank = Math.min(fu.minRank, p.rank);
      }
    }
    const familyUnits: DistributionUnit[] = Array.from(familyUnitsMap.entries())
      .map(([familyNo, fu]) => ({
        members: [...fu.members].sort((a, b) => a - b),
        family_no: familyNo,
        class_pref: 'ayni',
        minRank: fu.minRank,
      }))
      .sort((a, b) => a.minRank - b.minRank);

    const singleUnits: DistributionUnit[] = placedRows
      .filter((p) => !(p.class_pref === 'ayni' && p.family_no !== null))
      .map((p) => ({ members: [p.candidate_no], family_no: p.family_no, class_pref: p.class_pref, minRank: p.rank }))
      .sort((a, b) => a.minRank - b.minRank);

    // KUYRUK: AİLE birimleri ÖNCE (min rank ASC), sonra TEKİLLER (rank ASC).
    let queue: DistributionUnit[] = [...familyUnits, ...singleUnits];

    while (queue.length > 0) {
      const unit = queue.shift() as DistributionUnit;
      let forcedKapasiteAsimi = false;

      const unitMembers = [...unit.members].sort((a, b) => a - b);
      const unitMemberCount = unitMembers.length;
      const unitClassPref = unit.class_pref;
      const unitFamilyNo = unit.family_no;

      const unitSeCount = unitMembers.filter((no) => secretsSe[String(no)] === true).length;

      if (balanceGender) {
        for (const no of unitMembers) {
          const g = entriesByNo[String(no)]?.gender;
          if (g !== 'female' && g !== 'male' && g !== 'unspecified') {
            throwGecersizPayload(`dagitim: grup=${groupKey} balance.gender acik ama bir adayin gender degeri gecersiz`);
          }
        }
      }
      if (balanceAge) {
        for (const no of unitMembers) {
          const b = entriesByNo[String(no)]?.bucket;
          if (b !== 'buyuk' && b !== 'kucuk') {
            throwGecersizPayload(`dagitim: grup=${groupKey} balance.age acik ama bir adayin bucket degeri gecersiz`);
          }
        }
      }

      // ── skorlama: uygun (count_after<=cap) siniflar arasinda MIN skor ──
      let bestClassId: string | null = null;
      let bestScore: number | null = null;
      let anyEligible = false;

      for (const cls of classes) {
        const classId = cls.class_id;
        const cap = cls.effective_cap;
        const countAfter = (classCount[classId] ?? 0) + unitMemberCount;
        if (countAfter > cap) continue;
        anyEligible = true;

        const seAfter = (classSe[classId] ?? 0) + unitSeCount;
        let score = 0;
        if (seAfter > inclusionMax) score += 5000;

        let ayriFlag = false;
        if (unitMemberCount === 1 && unitClassPref === 'ayri' && unitFamilyNo !== null) {
          ayriFlag = placedRows.some(
            (p2) =>
              p2.class_pref === 'ayri' &&
              p2.family_no === unitFamilyNo &&
              p2.candidate_no !== unitMembers[0] &&
              assigned[String(p2.candidate_no)] === classId,
          );
        }
        if (ayriFlag) score += 3000;

        let term = 0;
        for (const memberNo of unitMembers) {
          const reqList = requestsByNo[String(memberNo)] ?? [];
          for (const req of reqList) {
            const otherNo = req.no === memberNo ? String(req.other_no) : String(req.no);
            if (Object.prototype.hasOwnProperty.call(assigned, otherNo) && entriesByNo[otherNo]?.group === groupKey) {
              const otherClass = assigned[otherNo];
              if (req.kind === 'ayni' && otherClass !== classId) term += 1000;
              else if (req.kind === 'ayri' && otherClass === classId) term += 1000;
            }
          }
        }
        score += term;

        score += 500 * Math.abs(seAfter - seIdeal);

        term = 0;
        for (const memberNo of unitMembers) {
          const memberEntry = entriesByNo[String(memberNo)];
          const prefClasses = memberEntry?.pref_classes ?? [];
          if (prefClasses.length > 0 && !prefClasses.includes(classId)) term += 300;
        }
        score += term;

        if (balanceGender) {
          let fAfter = classF[classId] ?? 0;
          let mAfter = classM[classId] ?? 0;
          for (const no of unitMembers) {
            const g = entriesByNo[String(no)]?.gender;
            if (g === 'female') fAfter += 1;
            else if (g === 'male') mAfter += 1;
          }
          score += 100 * Math.abs(fAfter - mAfter);
        }

        if (balanceAge) {
          let buyukAfter = classBuyuk[classId] ?? 0;
          let kucukAfter = classKucuk[classId] ?? 0;
          for (const no of unitMembers) {
            const b = entriesByNo[String(no)]?.bucket;
            if (b === 'buyuk') buyukAfter += 1;
            else if (b === 'kucuk') kucukAfter += 1;
          }
          score += 10 * Math.abs(buyukAfter - kucukAfter);
        }

        score += countAfter;

        if (bestScore === null || score < bestScore) {
          bestScore = score;
          bestClassId = classId;
        }
      }

      if (!anyEligible) {
        if (unitMemberCount > 1) {
          constraintRelaxed.push({ group: groupKey, rule: 'kapasite_bolme', family_no: unitFamilyNo });
          const splitUnits: DistributionUnit[] = [...unitMembers]
            .sort((a, b) => a - b)
            .map((no) => ({ members: [no], family_no: unitFamilyNo, class_pref: unitClassPref, minRank: 0 }));
          for (const memberNo of [...unitMembers].sort((a, b) => a - b)) {
            unmet.push({ group: groupKey, candidate_no: memberNo, other_candidate_no: null, kind: 'kapasite_bolme' });
          }
          queue = [...splitUnits, ...queue];
          continue; // while — bu birim atanmadı; üyeleri hemen ardından tekil işlenir.
        }

        forcedKapasiteAsimi = true;
        bestClassId = null;
        let minCount: number | null = null;
        for (const cls of classes) {
          const countAfter2 = classCount[cls.class_id] ?? 0;
          if (bestClassId === null || countAfter2 < (minCount as number)) {
            minCount = countAfter2;
            bestClassId = cls.class_id;
          }
        }
        constraintRelaxed.push({ group: groupKey, rule: 'kapasite_asimi', candidate_no: unitMembers[0] });
      }

      const chosenClassId = bestClassId as string;
      classCount[chosenClassId] = (classCount[chosenClassId] ?? 0) + unitMemberCount;
      classSe[chosenClassId] = (classSe[chosenClassId] ?? 0) + unitSeCount;

      if (balanceGender) {
        let fAfter = classF[chosenClassId] ?? 0;
        let mAfter = classM[chosenClassId] ?? 0;
        for (const no of unitMembers) {
          const g = entriesByNo[String(no)]?.gender;
          if (g === 'female') fAfter += 1;
          else if (g === 'male') mAfter += 1;
        }
        classF[chosenClassId] = fAfter;
        classM[chosenClassId] = mAfter;
      }
      if (balanceAge) {
        let buyukAfter = classBuyuk[chosenClassId] ?? 0;
        let kucukAfter = classKucuk[chosenClassId] ?? 0;
        for (const no of unitMembers) {
          const b = entriesByNo[String(no)]?.bucket;
          if (b === 'buyuk') buyukAfter += 1;
          else if (b === 'kucuk') kucukAfter += 1;
        }
        classBuyuk[chosenClassId] = buyukAfter;
        classKucuk[chosenClassId] = kucukAfter;
      }

      for (const memberNo of unitMembers) {
        assigned[String(memberNo)] = chosenClassId;
      }

      for (const r of results) {
        if (r.group === groupKey && r.outcome === 'placed' && unitMembers.includes(r.candidate_no)) {
          r.class_id = chosenClassId;
        }
      }

      if (!forcedKapasiteAsimi) {
        const seAfterFinal = classSe[chosenClassId] ?? 0;
        if (seAfterFinal > inclusionMax) {
          constraintRelaxed.push({ group: groupKey, rule: 'kaynastirma_tavani', family_no: unitFamilyNo });
          for (const memberNo of [...unitMembers].sort((a, b) => a - b)) {
            if (secretsSe[String(memberNo)] === true) {
              unmet.push({ group: groupKey, candidate_no: memberNo, other_candidate_no: null, kind: 'kaynastirma_tavani' });
            }
          }
        }

        if (unitMemberCount === 1 && unitClassPref === 'ayri' && unitFamilyNo !== null) {
          const candidates = placedRows
            .filter(
              (p2) =>
                p2.class_pref === 'ayri' &&
                p2.family_no === unitFamilyNo &&
                p2.candidate_no !== unitMembers[0] &&
                assigned[String(p2.candidate_no)] === chosenClassId,
            )
            .sort((a, b) => a.candidate_no - b.candidate_no);
          if (candidates.length > 0) {
            const ayriOtherNo = candidates[0].candidate_no;
            constraintRelaxed.push({ group: groupKey, rule: 'aile_ayri', family_no: unitFamilyNo });
            unmet.push({ group: groupKey, candidate_no: unitMembers[0], other_candidate_no: ayriOtherNo, kind: 'aile_ayri' });
          }
        }

        for (const memberNo of [...unitMembers].sort((a, b) => a - b)) {
          const reqList = requestsByNo[String(memberNo)] ?? [];
          for (const req of reqList) {
            const otherNo = req.no === memberNo ? String(req.other_no) : String(req.no);
            if (Object.prototype.hasOwnProperty.call(assigned, otherNo) && entriesByNo[otherNo]?.group === groupKey) {
              const otherClass = assigned[otherNo];
              if (req.kind === 'ayni' && otherClass !== chosenClassId) {
                unmet.push({ group: groupKey, candidate_no: memberNo, other_candidate_no: Number(otherNo), kind: 'ayni' });
              } else if (req.kind === 'ayri' && otherClass === chosenClassId) {
                unmet.push({ group: groupKey, candidate_no: memberNo, other_candidate_no: Number(otherNo), kind: 'ayri' });
              }
            }
          }

          const memberEntry = entriesByNo[String(memberNo)];
          const prefClasses = memberEntry?.pref_classes ?? [];
          if (prefClasses.length > 0 && !prefClasses.includes(chosenClassId)) {
            unmet.push({ group: groupKey, candidate_no: memberNo, other_candidate_no: null, kind: 'tercih_sinif' });
          }
        }
      }
    } // while kuyruk

    const classesReport: G41AssignedClass[] = classes.map((c) => ({
      class_id: c.class_id,
      count: classCount[c.class_id] ?? 0,
      se_count: classSe[c.class_id] ?? 0,
    }));
    assignedEvent.push({ group: groupKey, classes: classesReport });
  } // gruplar (dağıtım)

  // ── gruplar arası 'ayni' talep: E14 nedeniyle hiçbir sınıf seçimiyle
  // karşılaştırılamaz, HER ZAMAN unmet 'aile_gruplar_arasi' ──
  for (const req of payload.requests ?? []) {
    if (
      req.kind === 'ayni' &&
      Object.prototype.hasOwnProperty.call(assigned, String(req.no)) &&
      Object.prototype.hasOwnProperty.call(assigned, String(req.other_no))
    ) {
      const noGroup = entriesByNo[String(req.no)]?.group as string;
      const otherGroup = entriesByNo[String(req.other_no)]?.group;
      if (noGroup !== otherGroup) {
        unmet.push({ group: noGroup, candidate_no: req.no, other_candidate_no: req.other_no, kind: 'aile_gruplar_arasi' });
      }
    }
  }

  // ── unmet_summary: grup basina kind sayimlari (aile_bolundu HEP 0) ──
  const unmetSummary: G41UnmetSummary[] = (payload.groups ?? []).map((group) => {
    const groupKey = group.key;
    const inGroup = unmet.filter((u) => u.group === groupKey);
    const count = (kind: G41Unmet['kind']) => inGroup.filter((u) => u.kind === kind).length;
    return {
      group: groupKey,
      ayni: count('ayni'),
      ayri: count('ayri'),
      aile_ayri: count('aile_ayri'),
      aile_gruplar_arasi: count('aile_gruplar_arasi'),
      aile_bolundu: 0,
      tercih_sinif: count('tercih_sinif'),
      kaynastirma_tavani: count('kaynastirma_tavani'),
      kapasite_bolme: count('kapasite_bolme'),
    };
  });

  if (results.some((r) => r.outcome === 'placed' && isMissing(r.class_id))) {
    throwGecersizPayload('dagitim: ic tutarlilik hatasi - placed adaylardan biri sinif atamasi ALMADAN kaldi (motor kusuru)');
  }

  return { results, assigned: assignedEvent, constraintRelaxed, unmet, unmetSummary };
}

// ════════════════════════════════════════════════════════════════════
// lotteryEngine — dış API. `p_secrets` yok/null/`{}`/`{se:null}` → çekiliş-
// yalnız mod (E13); `secrets.se` doluysa dağıtım da üretilir.
// ════════════════════════════════════════════════════════════════════

/**
 * `public.lottery_engine(payload jsonb, secrets jsonb, mix_seed bytea)`'in
 * tarayıcı ikizi (spec §5, E13). `mixSeedHex` küçük/büyük harf fark etmez.
 * Saf/deterministik: AYNI girdi → AYNI çıktı (yalnız iç veri yapıları hariç
 * hiçbir dış duruma bağımlı değildir); girdi nesneleri MUTATE EDİLMEZ.
 */
export async function lotteryEngine(
  payload: G41Payload,
  mixSeedHex: string,
  secrets?: G41Secrets | null,
): Promise<G41EngineResult> {
  const mixSeedBytes = hexToBytes(mixSeedHex);
  const draw = await runDraw(payload, mixSeedBytes);
  const distribution = await runDistribution(payload, secrets, draw.results);

  if (distribution === null) {
    const resultHash = await sha256Hex(buildG41ResultText(draw.results));
    return {
      results: draw.results,
      waitlisted: draw.waitlisted,
      result_hash: resultHash,
      tiers: draw.tiers,
    };
  }

  const resultHash = await sha256Hex(buildG41ResultText(distribution.results));
  const assignmentHash = await sha256Hex(buildG41AssignmentText(distribution.results));

  return {
    results: distribution.results,
    waitlisted: draw.waitlisted,
    result_hash: resultHash,
    tiers: draw.tiers,
    assigned: distribution.assigned,
    constraint_relaxed: distribution.constraintRelaxed,
    unmet: distribution.unmet,
    unmet_summary: distribution.unmetSummary,
    assignment_hash: assignmentHash,
  };
}
