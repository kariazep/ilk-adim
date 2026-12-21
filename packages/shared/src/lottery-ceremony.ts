// packages/shared/src/lottery-ceremony.ts — G41 Kura v2 (Görev 3 İSKELETİ).
// Tören adım motoru (spec docs/superpowers/specs/2026-08-27-kura-v2-design.md
// §5.3 "Tören — EF akışı" / §5.4 "Tören — RPC ve motor") Görev 17'de bu
// dosyanın ÜZERİNE eklenecek — BURADA TAŞINMAYACAK. Şimdilik yalnız personel
// panosunun (§6.1 son madde) geri sayım şeridi BİÇİMLEYİCİSİ yaşıyor.

// tr-TR sayı biçimi — apps/web/src/features/dashboard/messages.ts'teki `kalanGun`
// (`gun.toLocaleString('tr-TR')`) İLE AYNI kalıp: kullanıcıya İngilizce
// sayı/ayraç biçimi SIZMASIN (turkce-yerel-guard bekçisi kapsamı —
// apps/web/tests/turkce-yerel-guard.test.ts yalnız apps/web/src'i tarasa da
// bu dosyanın tükettiği apps/web ekranlarıyla AYNI yerelleştirme ilkesine
// UYAR — ayrı bir istisna YARATILMAZ).
function trSayi(n: number): string {
  return n.toLocaleString('tr-TR');
}

// HH:MM / MM:SS parçaları için iki haneli (sıfır dolgulu) tr-TR biçimi.
function ikiHaneli(n: number): string {
  return n.toLocaleString('tr-TR', { minimumIntegerDigits: 2 });
}

/**
 * Kilitli bir kuranın geri sayım şeridini (§6.1 son madde) biçimler:
 *   - `kalanMs` > 48 saat → `"N gün M saat"`
 *   - 1 saat ≤ `kalanMs` ≤ 48 saat → `"HH:MM"`
 *   - `kalanMs` < 1 saat (ve > 0) → `"MM:SS"`
 *   - `kalanMs` ≤ 0 (tarih geçti/tam o an) → `"00:00"`
 * Sayılar `tr-TR` biçiminde yazılır (turkce-yerel bekçisi kapsamı).
 */
export function geriSayimBicimle(kalanMs: number): string {
  if (kalanMs <= 0) {
    return '00:00';
  }

  const toplamSaniye = Math.floor(kalanMs / 1000);
  const toplamSaat = kalanMs / (1000 * 60 * 60);

  if (toplamSaat > 48) {
    const tamSaat = Math.floor(toplamSaniye / 3600);
    const gun = Math.floor(tamSaat / 24);
    const saat = tamSaat % 24;
    return `${trSayi(gun)} gün ${trSayi(saat)} saat`;
  }

  if (toplamSaat >= 1) {
    const saat = Math.floor(toplamSaniye / 3600);
    const dakika = Math.floor((toplamSaniye % 3600) / 60);
    return `${ikiHaneli(saat)}:${ikiHaneli(dakika)}`;
  }

  const dakika = Math.floor(toplamSaniye / 60);
  const saniye = toplamSaniye % 60;
  return `${ikiHaneli(dakika)}:${ikiHaneli(saniye)}`;
}

// ════════════════════════════════════════════════════════════════════
// G41 Kura v2 (Görev 17) — TÖREN ZAMAN ÇİZELGESİ MOTORU. Spec
// docs/superpowers/specs/2026-08-27-kura-v2-design.md §6.2 Faz B (sahne
// dizisi + süreler AYNEN). Bu bölüm SAF/DOM'suzdur: `@shared/lottery-engine`
// (Görev 6) hâlihazırda üretmiş olduğu `results`/`waitlisted`/`tiers`/
// `assigned` çıktısını girdi alır, YALNIZ zamanlama/adım listesi üretir —
// çekilişi/dağıtımı YENİDEN HESAPLAMAZ, motor mantığını TAKLİT ETMEZ.
// Sahne sayfası (`routes/lottery/sahne.tsx`) tarayıcıda `lotteryEngine()`i kendisi koşturup
// sonucu BURAYA besler.
// ════════════════════════════════════════════════════════════════════

import type {
  G41AssignedClass,
  G41EngineFullResult,
  G41EngineResult,
  G41ResultRow,
  G41TierReport,
} from './lottery-engine';

/**
 * Tören süreleri — TEK yer (spec §6.2 Faz B "AYNEN"). `TICKET_MIN_MS`/
 * `TICKET_MAX_MS`/`TICKET_BUDGET_MS` bilet süresi formülünün üç parçası:
 * `clamp(TICKET_MIN_MS, TICKET_BUDGET_MS / biletSayisi, TICKET_MAX_MS)`.
 * `TOPLAM_MAX_MS` (10 dk) — `buildCeremonyTimeline` bu tavanı GARANTİ eder
 * (bkz. fonksiyon başlığındaki "oransal kısma" notu).
 */
export const CEREMONY_SABITLER = {
  GRACE_MS: 20_000,
  KILIT_KANITI_MS: 4_000,
  BEACON_MS: 4_000,
  TOHUM_MS: 4_000,
  GRUP_GIRIS_MS: 2_000,
  DIRECT_BLOCK_MS: 3_000,
  TIER_INTRO_MS: 2_000,
  KARISTIRMA_MS: 6_000,
  TICKET_MIN_MS: 400,
  TICKET_MAX_MS: 1_500,
  TICKET_BUDGET_MS: 60_000,
  KALAN_OZET_MS: 3_000,
  ASSIGN_SAYFA_MS: 2_000,
  ASSIGN_SAYFA_BOYU: 18,
  GRUP_OZET_MS: 3_000,
  TOPLAM_MAX_MS: 600_000,
} as const;

function clampMs(min: number, deger: number, max: number): number {
  return Math.min(max, Math.max(min, deger));
}

// ── Adım tipleri (Görev 18'in tükettiği sözleşme) ─────────────────────

/** Sahne akışındaki tek bir adımın türü — spec §6.2 Faz B sahne dizisiyle
 * BİREBİR (yalnız `giris` [GRACE penceresi] ve `assign` yerine daha somut
 * `assign_sayfa` — sayfalama Görev kartında ayrı alan istediğinden). */
export type CeremonyStepKind =
  | 'giris'
  | 'kilit_kaniti'
  | 'beacon'
  | 'tohum'
  | 'grup_giris'
  | 'direct_block'
  | 'tier_intro'
  | 'karistirma'
  | 'ticket'
  | 'ticket_skipped'
  | 'kalan_ozet'
  | 'assign_sayfa'
  | 'grup_ozet'
  | 'final_ozet';

/** `placed` = asil (kontenjana yerleşti), `reserve` = yedek. Waitlisted
 * (sıraya bile giremeyen) biletler HİÇ `ticket` adımı ALMAZ — yalnız
 * `kalan_ozet`ün sayısına girer (spec: "sırada kalanlar tek özet kart"). */
export type CeremonyTicketOutcome = 'placed' | 'reserve';

export interface CeremonyTicket {
  /** Bilet üyeleri (aile bileti ise >1); artan sırada. */
  candidateNos: readonly number[];
  outcome: CeremonyTicketOutcome;
  /** `candidateNos.length > 1` — aile şeridi (spec: "Aile bileti · N kişi"). */
  aile: boolean;
  boyut: number;
  /** Yalnız `kind:'ticket_skipped'` — asil kovasında bu bilete AYRILAN yer
   * sayısı (spec: "1 yer kaldı → yedeğin başına"). */
  kalanYer?: number;
}

export interface CeremonySayfa {
  classId: string;
  /** Bu sayfadaki aday no'ları (rank sırası). */
  adaylar: readonly number[];
  sayfaNo: number;
  toplamSayfa: number;
}

export interface CeremonyStep {
  kind: CeremonyStepKind;
  /** `giris|kilit_kaniti|beacon|tohum|final_ozet` DIŞINDA HER ZAMAN dolu. */
  groupKey?: string;
  /** Yalnız `tier_intro|karistirma|ticket|ticket_skipped`. */
  tierIndex?: number;
  /** Yalnız `ticket|ticket_skipped`. */
  ticket?: CeremonyTicket;
  /** Yalnız `assign_sayfa`. */
  sayfa?: CeremonySayfa;
  /** Yalnız `kalan_ozet` — bu grupta sıraya kalan (waitlisted) aday sayısı. */
  kalanSayisi?: number;
  /** Tören başlangıcına (= `drawn_at`) göre KÜMÜLATİF ms — `adimKonumu`nun
   * çapası. */
  baslangicMs: number;
  /** `final_ozet` HARİÇ her adımda >0; `final_ozet` 0 = kalıcı/son adım
   * (spec: "özet" — sahne biter, sonuç ekranı sabit kalır). */
  sureMs: number;
}

// ── Girdi: kamu payload'ının BU motorun ihtiyaç duyduğu DAR kesiti ────
// Tam şekil `lottery_public_payload` RPC'sinin döndürdüğü `payload` alanı
// (20260829180000 migration, `v_payload := jsonb_build_object('version',2,
// 'rules', v_criteria, 'groups', v_groups_payload, 'entries', ...)`) — bu
// motor YALNIZ grup SIRASINI (`rules.age_groups`), asil kontenjanı
// (`groups[].quota` — `ticket_skipped` türetimi için) ve waitlisted aday →
// grup eşlemesini (`entries[].group`) okur; motorun kendi `G41Payload`
// tipine (lottery-engine.ts) KASITLI OLARAK bağlanmaz (ayrı kaygı — bu
// modül çekiliş ÇALIŞTIRMAZ, yalnız SONUCUNU zamanlar).
export interface CeremonyTimelinePayload {
  rules: {
    /** Sıra = çekim sırası (spec §4.5) — grup adımları BU sırayla üretilir. */
    age_groups: readonly { key: string }[];
  };
  /** Yalnız `key`/`quota` okunur (bkz. yukarı not). */
  groups: readonly { key: string; quota: number }[];
  /** Yalnız `no`/`group` okunur — `waitlisted` numaralarını gruba bağlar. */
  entries: readonly { no: number; group: string }[];
}

export interface CeremonyTimelineOptions {
  /** `assign_sayfa` sayfalama eşiği — varsayılan `CEREMONY_SABITLER.
   * ASSIGN_SAYFA_BOYU` (18). Yalnız test/gelecekteki ekran ayarı için. */
  sayfaBoyu?: number;
}

export interface CeremonyTimeline {
  steps: CeremonyStep[];
  /** Son (kalıcı) adımın `baslangicMs`'i — törenin "biten" ucu. */
  toplamMs: number;
}

// ── İç: grup başına bilet sınıflandırması ──────────────────────────────

interface SiniflandirilmisBilet {
  members: readonly number[];
  /** `results`te bulunamazsa (yalnız `waitlisted`te) 'dropped' — bu bilet
   * HİÇBİR `ticket` adımı ÜRETMEZ. */
  outcome: CeremonyTicketOutcome | 'dropped';
  /** `ticket_skipped` işareti (bkz. fonksiyon başlığı derivasyon notu). */
  atlandi: boolean;
  /** Yalnız `atlandi` iken dolu — skip anındaki kalan asil yer sayısı. */
  kalanYer?: number;
}

interface KatmanBlogu {
  tierIndex: number;
  biletler: SiniflandirilmisBilet[];
}

interface GrupSiniflandirma {
  dogrudanVar: boolean;
  katmanlar: KatmanBlogu[];
}

/**
 * Bir grubun biletlerini (`tiers[].tickets`, zaten karıştırılmış/nihai
 * sırada) `results`teki GERÇEK sonuca göre asil/yedek/düşen olarak
 * sınıflandırır. Her biletin NİHAİ kaderi (placed/reserve/dropped) HER
 * ZAMAN doğrudan `results`ten (varsa) veya yokluğundan (`waitlisted`
 * demektir) OKUNUR — motorun `kader_reserve`/aileler-arası kova mantığı
 * (§5.4 md.5c) YENİDEN YAZILMAZ, bu yüzden karmaşık etkileşimlerde bile
 * bilet DURUMU her zaman doğrudur.
 *
 * `ticket_skipped` (bir biletin asil kovasına sığmayıp yedeğe İTİLMESİ)
 * ARTIK heuristik DEĞİL — motorun asil-doldurma döngüsünün (§5.4 md.5e
 * "(e) Kova: tek geçiş, FIFO yedek kuyruğu") BİREBİR GERİ-OYNATIMI
 * (düzeltme turu 1, B1): `kalanAsil` grubun asil turunun BAŞINDA
 * (`quota − doğrudan sayısı`, motorun doğrudan döngüsü BİTTİKTEN sonraki
 * değeriyle AYNI) başlar; tiers sırasındaki HER bilet için — `outcome
 * ==='placed'` İSE bu bilet GERÇEKTEN asile sığmıştır, `kalanAsil` motorun
 * YAPTIĞI GİBİ `boyut` kadar AZALTILIR; DEĞİLSE (reserve/dropped) bilet
 * asile GİRMEMİŞTİR — `kalanAsil>0 && boyut>kalanAsil` İSE bu TAM OLARAK
 * "sığmadı, yedeğe atıldı" anıdır (`ticket_skipped`, `kalanYer` = O ANKİ
 * `kalanAsil`), `kalanAsil` bu durumda DEĞİŞMEZ (tıpkı motorda olduğu
 * gibi — atlanan bir bilet asil sayacını TÜKETMEZ, bu yüzden SONRAKİ daha
 * küçük bir bilet aynı boşluğa yine sığabilir; ÇOKLU atlama bu yüzden
 * doğal olarak desteklenir, her atlamanın `kalanYer`i KENDİ ANINA
 * özgüdür). Bu replay motorun grupSirasi döngüsüyle AYNI sırayı (tiers
 * index sırasıyla birleştirilmiş bilet dizisi) ve AYNI başlangıç değerini
 * kullandığından — ve `outcome`u YENİDEN HESAPLAMAK yerine GERÇEK
 * sonuçtan okuduğundan — `kalanAsil` yörüngesi motorunkiyle HER ZAMAN
 * BİT-BİT AYNIDIR (kanıt: her iki taraf da aynı sırayla, aynı kuralla
 * [yalnız fits olan bilette azalt] güncelliyor).
 */
function grubuSiniflandir(
  groupKey: string,
  quota: number,
  tumKatmanlar: readonly G41TierReport[],
  tumSonuclar: readonly G41ResultRow[],
): GrupSiniflandirma {
  const grupKatmanlari = tumKatmanlar
    .filter((t) => t.group === groupKey)
    .slice()
    .sort((a, b) => a.index - b.index);

  const sonucByNo = new Map<number, CeremonyTicketOutcome>();
  let dogrudanSayisi = 0;
  for (const r of tumSonuclar) {
    if (r.group !== groupKey) continue;
    if (r.kind === 'dogrudan') {
      dogrudanSayisi += 1;
      continue;
    }
    sonucByNo.set(r.candidate_no, r.outcome);
  }

  let kalanAsil = quota - dogrudanSayisi;

  const katmanlar: KatmanBlogu[] = grupKatmanlari.map((katman) => ({
    tierIndex: katman.index,
    biletler: katman.tickets.map((members): SiniflandirilmisBilet => {
      const temsilci = members[0];
      const outcome = sonucByNo.get(temsilci) ?? 'dropped';
      let atlandi = false;
      let kalanYer: number | undefined;
      if (outcome === 'placed') {
        kalanAsil -= members.length;
      } else if (kalanAsil > 0 && members.length > kalanAsil) {
        atlandi = true;
        kalanYer = kalanAsil;
      }
      return { members, outcome, atlandi, kalanYer };
    }),
  }));

  return { dogrudanVar: dogrudanSayisi > 0, katmanlar };
}

function tamSonucMu(sonuc: G41EngineResult): sonuc is G41EngineFullResult {
  return 'assigned' in sonuc;
}

// ── Ana taslak (kümülatif ofsetlerden ÖNCE) ────────────────────────────

interface AdimTaslagi {
  kind: CeremonyStepKind;
  groupKey?: string;
  tierIndex?: number;
  ticket?: CeremonyTicket;
  sayfa?: CeremonySayfa;
  kalanSayisi?: number;
  /** `KADEME1_TURLER`/`KADEME2_TURLER` DIŞINDAKİ türlerde HER ZAMAN nihai
   * değer; bu iki kademe toplam tavan aşılırsa oransal KISILIR (düzeltme
   * turu 1, B2/B3 — bkz. `buildCeremonyTimeline`). */
  sureMsTaban: number;
}

// Düzeltme turu 1 (B2/B3) — İKİ KADEMELİ oransal kısma. 1. kademe yalnız
// tier_intro/karistirma'yı kısar (ucuz, görsel etkisi en düşük); bu YETMEZSE
// (aşırı sayıda bilet/sayfa da bütçeyi zorluyorsa) 2. kademe AYRICA ticket/
// ticket_skipped/assign_sayfa'yı da kısar — TOPLAM ≤600000ms MUTLAK garanti
// (throw KALKTI, bkz. `buildCeremonyTimeline`).
const KADEME1_TURLER: ReadonlySet<CeremonyStepKind> = new Set(['tier_intro', 'karistirma']);
const KADEME2_TURLER: ReadonlySet<CeremonyStepKind> = new Set(['ticket', 'ticket_skipped', 'assign_sayfa']);

/** Bir adım süresini `carpan` ile kısar — `Math.max(1, ...)` TABANI
 * (düzeltme turu 1, B3): kısılan bir adım ASLA 0ms'ye düşmez, `sureMs:0`
 * YALNIZ `final_ozet`e ÖZGÜDÜR (0 = "kalıcı/sınırsız son adım" anlamı
 * taşır — kısılmış bir adımla KARIŞTIRILAMAZ). `carpan=1` (kısma
 * gerekmiyorsa) bu fonksiyon tabanı DEĞİŞTİRMEZ (tüm taban değerleri zaten
 * ≥1 olduğundan `Math.floor(taban*1)=taban`).
 */
function kisilmisSure(tabanMs: number, carpan: number): number {
  return Math.max(1, Math.floor(tabanMs * carpan));
}

/**
 * `lottery_engine`in (Görev 6 TS ikizi) çıktısını (§6.2 Faz B) tören sahne
 * DİZİSİNE + zamanlamasına çevirir. SAF fonksiyon — DOM/zaman/rastgelelik
 * YOK; aynı girdi HER ZAMAN aynı çıktıyı üretir.
 *
 * Sıra (spec §6.2 Faz B AYNEN): giriş(GRACE) → kilit kanıtı → beacon →
 * tohum → HER grup (`payload.rules.age_groups` sırası): grup girişi →
 * [doğrudan bloğu — varsa] → HER katman: katman başlığı → karıştırma →
 * o katmanın asil+yedek biletleri (`ticket`/`ticket_skipped`) → sırada
 * kalanlar özeti → [dağıtım sonucu varsa] sınıf sayfaları → grup özeti →
 * final özet (kalıcı, `sureMs:0`).
 *
 * Bilet süresi TEK bir kura-geneli formülle (spec): `clamp(400,
 * 60000/toplamBiletSayisi, 1500)` — `toplamBiletSayisi` TÜM gruplardaki
 * asil+yedek (waitlisted HARİÇ) bilet SAYISI (aile bileti = 1 bilet).
 *
 * TOPLAM ≤ `CEREMONY_SABITLER.TOPLAM_MAX_MS` (10 dk) MUTLAK GARANTİ
 * (düzeltme turu 1, B2 — ÖNCEKİ turun `throw`u KALKTI): İKİ KADEMELİ
 * deterministik kısma. 1. kademe yalnız `tier_intro`/`karistirma`
 * sürelerini `kalan bütçe / kademe-1 toplamı` çarpanıyla kısar (görsel
 * etkisi en düşük adımlar). Bu TEK BAŞINA yetmiyorsa (aşırı sayıda
 * bilet/sayfa da bütçeyi zorluyorsa) 2. kademe AYRICA `ticket`/
 * `ticket_skipped`/`assign_sayfa` sürelerini KENDİ çarpanıyla kısar.
 * Her iki kademede de `kisilmisSure` (`Math.max(1, Math.floor(...))`)
 * kullanılır — kısılan bir adım ASLA 0ms'ye İNMEZ (`sureMs:0` YALNIZ
 * `final_ozet`e özgü kalır). Diğer TÜM adımlar (giriş/kilit
 * kanıtı/beacon/tohum, grup girişi, doğrudan bloğu, sırada-kalanlar/grup
 * özetleri) spec'teki SABİT değerleriyle HİÇ DEĞİŞMEZ.
 */
export function buildCeremonyTimeline(
  payload: CeremonyTimelinePayload,
  engineResult: G41EngineResult,
  opts?: CeremonyTimelineOptions,
): CeremonyTimeline {
  const S = CEREMONY_SABITLER;
  const sayfaBoyu = opts?.sayfaBoyu ?? S.ASSIGN_SAYFA_BOYU;

  const grupSirasi = payload.rules.age_groups.map((g) => g.key);
  const kontenjanByGrup = new Map(payload.groups.map((g) => [g.key, g.quota] as const));
  const grupByAdayNo = new Map(payload.entries.map((e) => [e.no, e.group] as const));

  const tamSonuc = tamSonucMu(engineResult);
  const atananByGrup = new Map<string, readonly G41AssignedClass[]>();
  if (tamSonuc) {
    for (const a of engineResult.assigned) atananByGrup.set(a.group, a.classes);
  }

  const siniflandirmaByGrup = new Map<string, GrupSiniflandirma>();
  let toplamBiletSayisi = 0;
  for (const groupKey of grupSirasi) {
    const quota = kontenjanByGrup.get(groupKey) ?? 0;
    const siniflandirma = grubuSiniflandir(groupKey, quota, engineResult.tiers, engineResult.results);
    siniflandirmaByGrup.set(groupKey, siniflandirma);
    for (const katman of siniflandirma.katmanlar) {
      for (const bilet of katman.biletler) {
        if (bilet.outcome !== 'dropped') toplamBiletSayisi += 1;
      }
    }
  }

  const biletSuresiMs = clampMs(S.TICKET_MIN_MS, S.TICKET_BUDGET_MS / toplamBiletSayisi, S.TICKET_MAX_MS);

  // ── Taslak: kümülatif ofset OLMADAN, tüm adımlar sırayla ────────────
  const taslak: AdimTaslagi[] = [];
  taslak.push({ kind: 'giris', sureMsTaban: S.GRACE_MS });
  taslak.push({ kind: 'kilit_kaniti', sureMsTaban: S.KILIT_KANITI_MS });
  taslak.push({ kind: 'beacon', sureMsTaban: S.BEACON_MS });
  taslak.push({ kind: 'tohum', sureMsTaban: S.TOHUM_MS });

  for (const groupKey of grupSirasi) {
    const siniflandirma = siniflandirmaByGrup.get(groupKey);
    if (!siniflandirma) continue;

    taslak.push({ kind: 'grup_giris', groupKey, sureMsTaban: S.GRUP_GIRIS_MS });
    if (siniflandirma.dogrudanVar) {
      taslak.push({ kind: 'direct_block', groupKey, sureMsTaban: S.DIRECT_BLOCK_MS });
    }

    for (const katman of siniflandirma.katmanlar) {
      taslak.push({ kind: 'tier_intro', groupKey, tierIndex: katman.tierIndex, sureMsTaban: S.TIER_INTRO_MS });
      taslak.push({ kind: 'karistirma', groupKey, tierIndex: katman.tierIndex, sureMsTaban: S.KARISTIRMA_MS });

      for (const bilet of katman.biletler) {
        if (bilet.outcome === 'dropped') continue;
        const ticket: CeremonyTicket = {
          // B6 (düzeltme turu 1) — `bilet.members` motorun kendi
          // `tiers[].tickets` dizisine (`engineResult`in İÇİNDEKİ diziye)
          // takma addır; `.slice()` ile KOPYALANMADAN döndürülseydi çağıran
          // bu diziyi değiştirirse motor sonucu SESSİZCE bozulurdu.
          candidateNos: bilet.members.slice(),
          outcome: bilet.outcome,
          aile: bilet.members.length > 1,
          boyut: bilet.members.length,
          ...(bilet.atlandi && bilet.kalanYer !== undefined ? { kalanYer: bilet.kalanYer } : {}),
        };
        taslak.push({
          kind: bilet.atlandi ? 'ticket_skipped' : 'ticket',
          groupKey,
          tierIndex: katman.tierIndex,
          ticket,
          sureMsTaban: biletSuresiMs,
        });
      }
    }

    const kalanSayisi = engineResult.waitlisted.filter((no) => grupByAdayNo.get(no) === groupKey).length;
    taslak.push({ kind: 'kalan_ozet', groupKey, kalanSayisi, sureMsTaban: S.KALAN_OZET_MS });

    if (tamSonuc) {
      const siniflar = atananByGrup.get(groupKey) ?? [];
      for (const sinif of siniflar) {
        const adaylar = engineResult.results
          .filter((r) => r.group === groupKey && r.outcome === 'placed' && r.class_id === sinif.class_id)
          .sort((a, b) => a.rank - b.rank)
          .map((r) => r.candidate_no);
        if (adaylar.length === 0) continue;

        const toplamSayfa = Math.ceil(adaylar.length / sayfaBoyu);
        for (let sayfaNo = 1; sayfaNo <= toplamSayfa; sayfaNo += 1) {
          const dilimBaslangic = (sayfaNo - 1) * sayfaBoyu;
          taslak.push({
            kind: 'assign_sayfa',
            groupKey,
            sayfa: {
              classId: sinif.class_id,
              adaylar: adaylar.slice(dilimBaslangic, dilimBaslangic + sayfaBoyu),
              sayfaNo,
              toplamSayfa,
            },
            sureMsTaban: S.ASSIGN_SAYFA_MS,
          });
        }
      }
    }

    taslak.push({ kind: 'grup_ozet', groupKey, sureMsTaban: S.GRUP_OZET_MS });
  }

  taslak.push({ kind: 'final_ozet', sureMsTaban: 0 });

  // ── Tavan garantisi — İKİ KADEME (düzeltme turu 1, B2/B3) ────────────
  let sabitToplam = 0;
  let kademe1Toplam = 0;
  let kademe2Toplam = 0;
  for (const t of taslak) {
    if (KADEME1_TURLER.has(t.kind)) kademe1Toplam += t.sureMsTaban;
    else if (KADEME2_TURLER.has(t.kind)) kademe2Toplam += t.sureMsTaban;
    else sabitToplam += t.sureMsTaban;
  }

  // 1. kademe: tier_intro/karistirma — kademe-2 HENÜZ tabanıyla (kısılmamış)
  // sayılır, bu yüzden 1. kademe tek başına yeterliyse 2. kademeye HİÇ
  // dokunulmaz (kısma her zaman en düşük görsel etkili adımdan başlar).
  let carpan1 = 1;
  if (sabitToplam + kademe1Toplam + kademe2Toplam > S.TOPLAM_MAX_MS && kademe1Toplam > 0) {
    const kalanButce1 = Math.max(0, S.TOPLAM_MAX_MS - sabitToplam - kademe2Toplam);
    carpan1 = kalanButce1 / kademe1Toplam;
  }
  let kademe1Gercek = 0;
  for (const t of taslak) {
    if (KADEME1_TURLER.has(t.kind)) kademe1Gercek += kisilmisSure(t.sureMsTaban, carpan1);
  }

  // 2. kademe: 1. kademe `Math.max(1,...)` tabanına kadar kısılsa BİLE
  // hâlâ bütçeyi aşıyorsa (aşırı sayıda bilet/sayfa), ticket/ticket_skipped/
  // assign_sayfa da AYNI mantıkla kısılır.
  let carpan2 = 1;
  if (sabitToplam + kademe1Gercek + kademe2Toplam > S.TOPLAM_MAX_MS && kademe2Toplam > 0) {
    const kalanButce2 = Math.max(0, S.TOPLAM_MAX_MS - sabitToplam - kademe1Gercek);
    carpan2 = kalanButce2 / kademe2Toplam;
  }

  // ── Kümülatif ofsetlerle nihai dizi ──────────────────────────────────
  const steps: CeremonyStep[] = [];
  let imlec = 0;
  for (const t of taslak) {
    let sureMs: number;
    if (KADEME1_TURLER.has(t.kind)) sureMs = kisilmisSure(t.sureMsTaban, carpan1);
    else if (KADEME2_TURLER.has(t.kind)) sureMs = kisilmisSure(t.sureMsTaban, carpan2);
    else sureMs = t.sureMsTaban;

    steps.push({
      kind: t.kind,
      ...(t.groupKey !== undefined ? { groupKey: t.groupKey } : {}),
      ...(t.tierIndex !== undefined ? { tierIndex: t.tierIndex } : {}),
      ...(t.ticket !== undefined ? { ticket: t.ticket } : {}),
      ...(t.sayfa !== undefined ? { sayfa: t.sayfa } : {}),
      ...(t.kalanSayisi !== undefined ? { kalanSayisi: t.kalanSayisi } : {}),
      baslangicMs: imlec,
      sureMs,
    });
    imlec += sureMs;
  }

  // Düzeltme turu 1 (B2, kullanıcı kararı) — throw KALDIRILDI: iki kademeli
  // kısma spec'in belirttiği tüm gerçekçi (ve çoğu sentetik-aşırı)
  // senaryoda toplamı MUTLAK olarak ≤600000ms'ye indirir. Yalnız `sabitToplam`
  // (giriş/kilit/beacon/tohum + grup başına SABİT adımlar — bunlar HİÇBİR
  // kademede kısılmaz) TEK BAŞINA tavanı aşarsa (binlerce grup gibi
  // pratikte imkansız bir kombinasyon) `toplamMs` teorik olarak tavanı
  // aşabilir — bu artık sessizce KABUL edilen, atılmayan bir uç durumdur
  // (bkz. task-17-report.md "Toplam tavan garantisi" bölümü).
  return { steps, toplamMs: imlec };
}

// ── Konum hesabı (geç giren / duraklat-devam Görev 18'de) ──────────────

export interface CeremonyKonum {
  index: number;
  /** Bulunan adımın İÇİNDE geçen ms — adım sınırında >=0, `final_ozet`te
   * (sınırsız) çok büyük olabilir. */
  adimIciMs: number;
  /** `index` son adım (`final_ozet`) mi. */
  bitti: boolean;
}

/**
 * `drawnAtMs` çapasına göre `nowMs` anında HANGİ adımda olunduğunu bulur
 * (spec §6.2 Faz B: "Zaman çapası `drawn_at + GRACE_MS`" — `steps[0]`
 * zaten `GRACE_MS` süreli `giris` adımı olduğundan çapa doğrudan
 * `drawnAtMs`tir, ayrı bir GRACE toplamı GEREKMEZ). Yarı-açık aralık
 * `[baslangicMs, baslangicMs+sureMs)` — TAM sınırda bir SONRAKİ adım
 * başlar. `nowMs < drawnAtMs` (saat kayması) → 0'a KIRPILIR (GRACE'in
 * başında sayılır, negatif adımIciMs ASLA dönmez). `nowMs` son adımın
 * ötesindeyse (çok geç giren) → son adım, `bitti:true`.
 */
export function adimKonumu(steps: readonly CeremonyStep[], nowMs: number, drawnAtMs: number): CeremonyKonum {
  if (steps.length === 0) {
    throw new Error('lottery-ceremony: adimKonumu bos adim dizisiyle cagrilamaz');
  }

  const gecenMsHam = nowMs - drawnAtMs;
  const gecenMs = gecenMsHam < 0 ? 0 : gecenMsHam;
  const sonIndex = steps.length - 1;

  for (let i = 0; i < sonIndex; i += 1) {
    const adim = steps[i];
    if (gecenMs < adim.baslangicMs + adim.sureMs) {
      return { index: i, adimIciMs: gecenMs - adim.baslangicMs, bitti: false };
    }
  }

  const sonAdim = steps[sonIndex];
  return { index: sonIndex, adimIciMs: gecenMs - sonAdim.baslangicMs, bitti: true };
}
