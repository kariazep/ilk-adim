// features/lottery/sahne/dogrulama.ts — G41 Görev 18. İstemci doğrulama
// orkestrasyonu (spec §5.5 kanıt zinciri; §6.2 Faz B "tarayıcı payload +
// tohumları alır, ÇEKİLİŞİ tam üretir"). Tamamı SAF/asenkron — DOM'suz, side
// effect'siz; aynı girdi HER ZAMAN aynı çıktıyı verir.
//
// ZİNCİR (§5.5 AYNEN, browser tarafı — BLS/beacon imza doğrulaması HARİÇ,
// "BLS tarayıcıda doğrulanmaz" bilinçli sınırı):
//   1. rules_hash   = sha256(canonicalJson(payload.rules))
//   2. payload_hash = sha256(g41PayloadText(payload))         [TS ikizi: buildG41PayloadText]
//   3. seed_hash    = sha256(seed)
//   4. mix_seed     = sha256(seed ‖ randomness ‖ salon)        [randomness = sha256(beacon_signature) ya da boş — beacon_mode'a göre]
//   5. result_hash  = lotteryEngine(payload, mix_seed).result_hash  [secrets'SİZ — SE gizli kalır, sonuç HASH'i secrets'tan BAĞIMSIZ]
// (4) ve (5) BİLEREK sunucunun `mix_seed`/`result_hash` DEĞERLERİNE
// GÜVENMEZ — her ikisi de tarayıcıda SIFIRDAN, yalnız kamu verisinden
// (seed/beacon_signature/beacon_mode/salon_entropy + payload) yeniden
// hesaplanır; sonra sunucunun BEYAN ETTİĞİ değerle KARŞILAŞTIRILIR. Bu, "bir
// okul mix_seed'i BİLEREK kendi lehine seçip sonra o mix_seed'den tutarlı bir
// sonuç üretebilir" saldırı yüzeyini kapatır (yalnız sunucunun mix_seed'ini
// yeniden kullanıp motoru koşturmak bu saldırıyı YAKALAMAZDI).
//
// `assignment_hash` (dağıtım/sınıf ataması) BİLEREK yeniden ÜRETİLMEZ —
// dağıtım motoru `secrets.se` (özel nitelikli veri, kaynaştırma/SE bayrağı)
// ister, bu bilgi kamu yükünde HİÇ YOK (§7 PII sınırı). Bunun yerine
// `checkAssignmentBoundaries` PUBLIC `results` + `payload.groups[].classes[].
// effective_cap` üzerinde saf bir aritmetik SINIR denetimi yapar (hiçbir
// sınıf effective_cap'i AŞMAMIŞ) — spec §5.5 "assignment_hash (dağıtım:
// sunucu; tarayıcı sınır denetimi + komisyon denetim ekiyle)" AYNEN.
import { canonicalJson } from '@shared/canonical-json';
import { hexToBytes } from '@shared/lottery-shuffle';
import {
  buildG41PayloadText,
  lotteryEngine,
  type G41AssignedClass,
  type G41AssignedGroup,
  type G41EngineDrawResult,
  type G41EngineFullResult,
  type G41Payload,
  type G41ResultRow,
} from '@shared/lottery-engine';
import type { KuraPublicPayloadV2, KuraPublicResultRow } from './api';
import { toG41ResultRow } from './api';

const UTF8 = new TextEncoder();

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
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

async function sha256HexOfText(text: string): Promise<string> {
  return bytesToHex(await sha256(UTF8.encode(text)));
}

/** Boş dize/undefined/null AYNI davranır: "salon entropisi verilmedi". */
function isBosMu(v: string | null | undefined): v is null | undefined {
  return v === null || v === undefined || v === '';
}

// ════════════════════════════════════════════════════════════════════
// 1-3. Hash zincirinin ilk üç halkası — bağımsız, birbirine BAĞIMLI DEĞİL
// (hepsi doğrudan public payload'dan hesaplanır).
// ════════════════════════════════════════════════════════════════════

export async function rulesHashHesapla(payload: G41Payload): Promise<string> {
  return sha256HexOfText(canonicalJson(payload.rules));
}

export async function payloadHashHesapla(payload: G41Payload): Promise<string> {
  return sha256HexOfText(buildG41PayloadText(payload));
}

export async function seedHashHesapla(seedHex: string): Promise<string> {
  return bytesToHex(await sha256(hexToBytes(seedHex)));
}

// ════════════════════════════════════════════════════════════════════
// 4. mix_seed — §5.0 AYNEN: sha256(school_seed ‖ randomness ‖ salon).
//    `randomness` — beacon_mode='drand' ise sha256(beacon_signature bytes),
//    'salon' ise boş bayt dizisi (20260829160000_g41_cekim_rpc.sql:256-275
//    BİREBİR — server'ın KENDİ dallanması).
// ════════════════════════════════════════════════════════════════════

export interface MixSeedGirdi {
  seedHex: string;
  beaconMode: 'drand' | 'salon' | null | undefined;
  beaconSignature: string | null | undefined;
  salonEntropy: string | null | undefined;
}

export async function mixSeedHesapla(girdi: MixSeedGirdi): Promise<string> {
  const seedBytes = hexToBytes(girdi.seedHex);
  const randomnessBytes =
    girdi.beaconMode === 'drand' && !isBosMu(girdi.beaconSignature)
      ? await sha256(hexToBytes(girdi.beaconSignature))
      : new Uint8Array(0);
  const salonBytes = isBosMu(girdi.salonEntropy) ? new Uint8Array(0) : UTF8.encode(girdi.salonEntropy);
  return bytesToHex(await sha256(concatBytes(seedBytes, randomnessBytes, salonBytes)));
}

// ════════════════════════════════════════════════════════════════════
// Sınır denetimi (assignment_hash'in tarayıcı tarafı — §5.5).
// ════════════════════════════════════════════════════════════════════

export interface SinirIhlali {
  group: string;
  /** `null` — Düzeltme turu 1 (Orta/Düşük #14): placed satırın class_id'si
   * YOK ya da kilit-anı sınıf listesinde bulunamadı (bilinmeyen sınıf). */
  classId: string | null;
  atanan: number;
  /** `null` — yukarıdaki "bilinmeyen sınıf" durumunda karşılaştırılacak bir
   * kapasite YOK (`SinirIhlali` yine de bir İHLAL olarak listelenir). */
  effectiveCap: number | null;
}

export interface SinirDenetimSonucu {
  ok: boolean;
  ihlaller: readonly SinirIhlali[];
}

/** PUBLIC `results` (server) üzerinden, her sınıfın atanan aday sayısının
 * kilit-anı `effective_cap`ini AŞMADIĞINI doğrular — secrets GEREKMEZ, saf
 * sayım. `payload` yoksa (Faz A/önce) ya da `results` boşsa "uygulanamaz"
 * anlamında `ok:true, ihlaller:[]` döner (henüz denetlenecek bir dağıtım YOK). */
export function sinirDenetimiYap(
  payload: G41Payload | undefined,
  results: readonly KuraPublicResultRow[] | undefined,
): SinirDenetimSonucu {
  if (!payload || !results || results.length === 0) {
    return { ok: true, ihlaller: [] };
  }
  const ihlaller: SinirIhlali[] = [];
  const gruplarByKey = new Map((payload.groups ?? []).map((g) => [g.key, g] as const));

  for (const group of payload.groups ?? []) {
    for (const cls of group.classes ?? []) {
      const atanan = results.filter(
        (r) => r.group === group.key && r.outcome === 'placed' && r.classId === cls.class_id,
      ).length;
      if (atanan > cls.effective_cap) {
        ihlaller.push({ group: group.key, classId: cls.class_id, atanan, effectiveCap: cls.effective_cap });
      }
    }
  }

  // Düzeltme turu 1 (Orta/Düşük #14, kontrolör kararı) — `classId` NULL ya da
  // kilit-anı sınıf listesinde OLMAYAN bir "placed" satır sessizce ✅
  // VERMEZ: bu, dağıtımın (assignment_hash'in tarayıcıda yeniden
  // ÜRETİLEMEDİĞİ göz önüne alındığında) beklenmedik/tutarsız bir durumda
  // olduğunun tek istemci-taraflı işaretidir — açıkça bir ihlal olarak
  // listelenir (kapasite karşılaştırması YAPILAMAZ, `effectiveCap: null`).
  for (const r of results) {
    if (r.outcome !== 'placed') continue;
    const grup = gruplarByKey.get(r.group);
    const biliniyorMu = r.classId !== null && (grup?.classes ?? []).some((c) => c.class_id === r.classId);
    if (!biliniyorMu) {
      ihlaller.push({ group: r.group, classId: r.classId, atanan: 1, effectiveCap: null });
    }
  }

  return { ok: ihlaller.length === 0, ihlaller };
}

// ════════════════════════════════════════════════════════════════════
// Ana orkestrasyon — kanit-karti/sahne bileşenlerinin tükettiği tek sonuç
// nesnesi. Motor `gecersiz_payload` FIRLATIRSA (bozuk/düşmanca veri) burada
// YAKALANIR — kanıt kartı "hesaplanamadı" durumuna düşer, throw YUKARI
// SIZMAZ (ErrorBoundary'ye ihtiyaç bu FONKSİYON seviyesinde YOK; kalan
// tek risk `buildCeremonyTimeline`nin çağıranı — routes/lottery/sahne.tsx kendi
// ErrorBoundary'sini AYRICA kurar, görev kartı KONTROLÖR EKİ).
// ════════════════════════════════════════════════════════════════════

export interface KuraDogrulamaSonucu {
  rulesHash: string | null;
  rulesHashOk: boolean | null;
  payloadHash: string | null;
  payloadHashOk: boolean | null;
  seedHashOk: boolean | null;
  mixSeedHex: string | null;
  mixSeedOk: boolean | null;
  resultHash: string | null;
  resultHashOk: boolean | null;
  sinirDenetimi: SinirDenetimSonucu;
  /** Tarayıcının SIFIRDAN koştuğu çekiliş — secrets'siz (§5.4 draw-only mod);
   * `result_hash` bu YÜZDEN secrets'tan (dağıtım) bağımsızdır — kimlik/SE
   * verisi olmadan da bit-bit doğrulanabilir. */
  engineResult: G41EngineDrawResult | null;
  engineHata: string | null;
  /** Düzeltme turu 2 (Y1, kontrolör kararı — E13 ayrımı) — YALNIZ hash
   * ZİNCİRİ (rules/payload/seed/mixSeed/result) doğru: "Çekiliş sonucunu
   * tarayıcınız bağımsız üretti ✅" rozetinin (`DogrulamaRozeti`) TEK
   * kaynağı. `sinirDenetimi.ok` BİLEREK BURAYA KARIŞMAZ — sınır denetimi
   * dağıtımın (assignment_hash'in) tarayıcı tarafıdır, ÇEKİLİŞTEN (bu
   * alanların doğruladığı şeyden) KAVRAMSAL OLARAK AYRI bir soru: "sonuç
   * sırası doğru mu" ile "sınıf ataması kapasiteyi aşmış mı" bağımsız
   * denetimlerdir — biri bozuksa öbürünün ✅'i SAHTE bir ✅ değildir. Bir
   * sınır anomalisi (ör. bilinmeyen class_id) VARKEN bu alan hâlâ `true`
   * olabilir; o durumda kanıt kartındaki KENDİ satırı (`sinirDenetimiIhlal`)
   * uyarır, sahne YİNE DE oynar (çekiliş kendisi doğru üretildi — bkz.
   * routes/lottery/sahne.tsx `timeline` `useMemo`'sunun YALNIZ `resultHashOk`e
   * bakması, B5 düzeltme turu 1). */
  tamDogrulandi: boolean;
}

export async function kuraCekilisiniDogrula(data: KuraPublicPayloadV2): Promise<KuraDogrulamaSonucu | null> {
  if (!data.payload || !data.seed || !data.seedHash || !data.rulesHash) {
    return null; // Henüz çekilmemiş (draft/locked) — doğrulama uygulanamaz.
  }

  const payload = data.payload;
  const rulesHash = await rulesHashHesapla(payload);
  // Düzeltme turu 1 (B4, kontrolör kararı — "gömülü değer sahte-✅ yüzeyi")
  // — yalnız ÜST DÜZEY `data.rulesHash`e (lotteries.rules_hash) KARŞI değil,
  // payload'ın KENDİ İÇİNE GÖMÜLÜ `rules_hash` alanına karşı da çapraz
  // denetlenir: `payload_hash` hesabı (`buildG41PayloadText`) BU gömülü
  // alanı OLDUĞU GİBİ kullanır — eğer gömülü değer sahte/bayat bir hash ise
  // (ör. canlı rules_hash'le TUTARSIZ ama payload_hash zincirinde İÇ TUTARLI),
  // yalnız üst-düzey karşılaştırma bunu YAKALAYAMAZDI (payload_hash kendi
  // BAĞIMSIZ, gömülü değere göre "doğru" hesaplanmış olurdu).
  const rulesHashOk = rulesHash === data.rulesHash && payload.rules_hash === rulesHash;

  const payloadHash = await payloadHashHesapla(payload);
  const payloadHashOk = data.payloadHash !== null ? payloadHash === data.payloadHash : null;

  const seedHashComputed = await seedHashHesapla(data.seed);
  const seedHashOk = seedHashComputed === data.seedHash;

  const mixSeedHex = await mixSeedHesapla({
    seedHex: data.seed,
    beaconMode: data.beaconMode,
    beaconSignature: data.beaconSignature,
    salonEntropy: data.salonEntropy,
  });
  const mixSeedOk = data.mixSeed !== undefined ? mixSeedHex === data.mixSeed : null;

  let engineResult: G41EngineDrawResult | null = null;
  let resultHash: string | null = null;
  let resultHashOk: boolean | null = null;
  let engineHata: string | null = null;
  try {
    // secrets'siz — draw-only mod (E13); `result_hash` dağıtımdan (SE'den)
    // BAĞIMSIZ olduğundan bu yeterli (dosya başı yorumu).
    const sonuc = await lotteryEngine(payload, mixSeedHex);
    engineResult = sonuc as G41EngineDrawResult;
    resultHash = sonuc.result_hash;
    resultHashOk = data.resultHash !== undefined ? resultHash === data.resultHash : null;
  } catch (e) {
    engineHata = e instanceof Error ? e.message : 'bilinmeyen';
  }

  const sinirDenetimi = sinirDenetimiYap(payload, data.results);

  // Düzeltme turu 2 (Y1) — `sinirDenetimi.ok` BİLEREK bu AND zincirine
  // KATILMAZ (yukarıdaki `tamDogrulandi` alan yorumuna bkz.).
  const tamDogrulandi = Boolean(rulesHashOk && payloadHashOk && seedHashOk && mixSeedOk && resultHashOk);

  return {
    rulesHash,
    rulesHashOk,
    payloadHash,
    payloadHashOk,
    seedHashOk,
    mixSeedHex,
    mixSeedOk,
    resultHash,
    resultHashOk,
    sinirDenetimi,
    engineResult,
    engineHata,
    tamDogrulandi,
  };
}

// ════════════════════════════════════════════════════════════════════
// Sahne (tören oynatıcı) girdisi — yerel motor çıktısını (tiers/waitlisted,
// class_id İÇERMEZ) PUBLIC `results` (class_id/class_name İÇERİR, sunucu
// dağıtımı) ile BİRLEŞTİRİR. `resultHashOk` doğruysa yerel `draw.results`
// sırası (group/rank/candidate_no/outcome/kind) sunucununkiyle BİT-BİT
// AYNIDIR (result_hash bunu ZATEN kanıtlar) — bu yüzden candidate_no ile
// eşleştirip class_id'yi PUBLIC veriden "ödünç almak" güvenlidir; motor
// kendisi secrets olmadan class_id ÜRETEMEZ.
// ════════════════════════════════════════════════════════════════════

export function sahneIcinTamSonucOlustur(
  engineResult: G41EngineDrawResult,
  publicResults: readonly KuraPublicResultRow[] | undefined,
): G41EngineFullResult | G41EngineDrawResult {
  if (!publicResults || publicResults.length === 0) {
    return engineResult;
  }

  const classById = new Map<number, KuraPublicResultRow>();
  for (const r of publicResults) classById.set(r.candidateNo, r);

  const mergedResults: G41ResultRow[] = engineResult.results.map((r) => {
    const eslesen = classById.get(r.candidate_no);
    return { ...r, class_id: eslesen?.classId ?? null };
  });

  // Grup başına sınıf sayımı (`assigned`) — yalnız gösterim İÇİN, gerçek
  // dağıtım motoru burada KOŞMUYOR (secrets yok); se_count HER ZAMAN 0
  // (sahne bu alanı OKUMAZ — lottery-ceremony.ts#buildCeremonyTimeline
  // yalnız `class_id` filtresiyle ilgilenir).
  const gruplar = new Map<string, Map<string, number>>();
  for (const row of mergedResults) {
    if (row.outcome !== 'placed' || !row.class_id) continue;
    const grup = gruplar.get(row.group) ?? new Map<string, number>();
    grup.set(row.class_id, (grup.get(row.class_id) ?? 0) + 1);
    gruplar.set(row.group, grup);
  }
  const assigned: G41AssignedGroup[] = Array.from(gruplar.entries()).map(([group, siniflar]) => ({
    group,
    classes: Array.from(siniflar.entries()).map(([class_id, count]): G41AssignedClass => ({
      class_id,
      count,
      se_count: 0,
    })),
  }));

  if (assigned.length === 0) {
    return { ...engineResult, results: mergedResults };
  }

  return {
    ...engineResult,
    results: mergedResults,
    assigned,
    constraint_relaxed: [],
    unmet: [],
    unmet_summary: [],
    assignment_hash: '',
  };
}

// Yeniden dışa aktarım — components/sonuc-listesi.tsx gibi tüketiciler
// `toG41ResultRow`ı `api.ts`den değil buradan da alabilir (aynı modül
// grubunun bir parçası); ayrı bir kopya OLUŞTURULMADI.
export { toG41ResultRow };
