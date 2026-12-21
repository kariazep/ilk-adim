import { describe, it, expect } from 'vitest';
import {
  buildCeremonyTimeline,
  adimKonumu,
  CEREMONY_SABITLER,
  type CeremonyStep,
  type CeremonyTimelinePayload,
} from '@shared/lottery-ceremony';
import type { G41EngineFullResult, G41EngineDrawResult, G41ResultRow, G41UnmetSummary } from '@shared/lottery-engine';

// G41 Kura v2 (Görev 17) — @shared/lottery-ceremony tören zaman çizelgesi
// motoru. Spec docs/superpowers/specs/2026-08-27-kura-v2-design.md §6.2
// Faz B (sahne dizisi + süreler AYNEN). `buildCeremonyTimeline`/
// `adimKonumu` `@shared/lottery-engine`in ÇIKTISINI (results/waitlisted/
// tiers/assigned) girdi alır — motoru KENDİSİ ÇALIŞTIRMAZ; bu yüzden
// aşağıdaki fikstürler `lotteryEngine()`i koşturmadan ELLE kurulur (bu
// dosyanın tek kaygısı zamanlama/adım üretimi, çekiliş/dağıtım DEĞİL).

// ════════════════════════════════════════════════════════════════════
// Küçük fikstür — 2 grup ('buyuk' doğrudanlı, 'kucuk' doğrudansız),
// aile bileti (202+203), yedeğe atlayan aile bileti (ticket_skipped),
// düz yedek bilet (204), waitlisted (205), dağıtım sonucu (sınıf ataması).
// ════════════════════════════════════════════════════════════════════

const KUCUK_PAYLOAD: CeremonyTimelinePayload = {
  rules: { age_groups: [{ key: 'buyuk' }, { key: 'kucuk' }] },
  groups: [
    { key: 'buyuk', quota: 3 },
    { key: 'kucuk', quota: 1 },
  ],
  entries: [
    { no: 101, group: 'buyuk' },
    { no: 201, group: 'buyuk' },
    { no: 202, group: 'buyuk' },
    { no: 203, group: 'buyuk' },
    { no: 204, group: 'buyuk' },
    { no: 205, group: 'buyuk' },
    { no: 301, group: 'kucuk' },
  ],
};

const KUCUK_RESULTS: G41ResultRow[] = [
  { group: 'buyuk', rank: 1, candidate_no: 101, outcome: 'placed', kind: 'dogrudan', class_id: 'C1' },
  { group: 'buyuk', rank: 2, candidate_no: 201, outcome: 'placed', kind: 'kura', class_id: 'C1' },
  { group: 'buyuk', rank: 3, candidate_no: 202, outcome: 'reserve', kind: 'kura', class_id: null },
  { group: 'buyuk', rank: 4, candidate_no: 203, outcome: 'reserve', kind: 'kura', class_id: null },
  { group: 'buyuk', rank: 5, candidate_no: 204, outcome: 'reserve', kind: 'kura', class_id: null },
  { group: 'kucuk', rank: 1, candidate_no: 301, outcome: 'placed', kind: 'kura', class_id: 'D1' },
];

const KUCUK_UNMET_SUMMARY: G41UnmetSummary[] = [
  {
    group: 'buyuk',
    ayni: 0,
    ayri: 0,
    aile_ayri: 0,
    aile_gruplar_arasi: 0,
    aile_bolundu: 0,
    tercih_sinif: 0,
    kaynastirma_tavani: 0,
    kapasite_bolme: 0,
  },
  {
    group: 'kucuk',
    ayni: 0,
    ayri: 0,
    aile_ayri: 0,
    aile_gruplar_arasi: 0,
    aile_bolundu: 0,
    tercih_sinif: 0,
    kaynastirma_tavani: 0,
    kapasite_bolme: 0,
  },
];

const KUCUK_ENGINE_RESULT: G41EngineFullResult = {
  results: KUCUK_RESULTS,
  waitlisted: [205],
  result_hash: 'deadbeef',
  tiers: [
    { group: 'buyuk', index: 0, tickets: [[201], [202, 203]] },
    { group: 'buyuk', index: 1, tickets: [[204], [205]] },
    { group: 'kucuk', index: 0, tickets: [[301]] },
  ],
  assigned: [
    { group: 'buyuk', classes: [{ class_id: 'C1', count: 2, se_count: 0 }] },
    { group: 'kucuk', classes: [{ class_id: 'D1', count: 1, se_count: 0 }] },
  ],
  constraint_relaxed: [],
  unmet: [],
  unmet_summary: KUCUK_UNMET_SUMMARY,
  assignment_hash: 'cafebabe',
};

// Elle hesaplanmış TAM beklenen dizi (bkz. task-17-report.md "fikstür
// hesabı") — kümülatif `baslangicMs` GRACE'in başladığı 0 noktasından.
const BEKLENEN_ADIMLAR: CeremonyStep[] = [
  { kind: 'giris', baslangicMs: 0, sureMs: 20_000 },
  { kind: 'kilit_kaniti', baslangicMs: 20_000, sureMs: 4_000 },
  { kind: 'beacon', baslangicMs: 24_000, sureMs: 4_000 },
  { kind: 'tohum', baslangicMs: 28_000, sureMs: 4_000 },
  { kind: 'grup_giris', groupKey: 'buyuk', baslangicMs: 32_000, sureMs: 2_000 },
  { kind: 'direct_block', groupKey: 'buyuk', baslangicMs: 34_000, sureMs: 3_000 },
  { kind: 'tier_intro', groupKey: 'buyuk', tierIndex: 0, baslangicMs: 37_000, sureMs: 2_000 },
  { kind: 'karistirma', groupKey: 'buyuk', tierIndex: 0, baslangicMs: 39_000, sureMs: 6_000 },
  {
    kind: 'ticket',
    groupKey: 'buyuk',
    tierIndex: 0,
    ticket: { candidateNos: [201], outcome: 'placed', aile: false, boyut: 1 },
    baslangicMs: 45_000,
    sureMs: 1_500,
  },
  {
    kind: 'ticket_skipped',
    groupKey: 'buyuk',
    tierIndex: 0,
    ticket: { candidateNos: [202, 203], outcome: 'reserve', aile: true, boyut: 2, kalanYer: 1 },
    baslangicMs: 46_500,
    sureMs: 1_500,
  },
  { kind: 'tier_intro', groupKey: 'buyuk', tierIndex: 1, baslangicMs: 48_000, sureMs: 2_000 },
  { kind: 'karistirma', groupKey: 'buyuk', tierIndex: 1, baslangicMs: 50_000, sureMs: 6_000 },
  {
    kind: 'ticket',
    groupKey: 'buyuk',
    tierIndex: 1,
    ticket: { candidateNos: [204], outcome: 'reserve', aile: false, boyut: 1 },
    baslangicMs: 56_000,
    sureMs: 1_500,
  },
  { kind: 'kalan_ozet', groupKey: 'buyuk', kalanSayisi: 1, baslangicMs: 57_500, sureMs: 3_000 },
  {
    kind: 'assign_sayfa',
    groupKey: 'buyuk',
    sayfa: { classId: 'C1', adaylar: [101, 201], sayfaNo: 1, toplamSayfa: 1 },
    baslangicMs: 60_500,
    sureMs: 2_000,
  },
  { kind: 'grup_ozet', groupKey: 'buyuk', baslangicMs: 62_500, sureMs: 3_000 },
  { kind: 'grup_giris', groupKey: 'kucuk', baslangicMs: 65_500, sureMs: 2_000 },
  { kind: 'tier_intro', groupKey: 'kucuk', tierIndex: 0, baslangicMs: 67_500, sureMs: 2_000 },
  { kind: 'karistirma', groupKey: 'kucuk', tierIndex: 0, baslangicMs: 69_500, sureMs: 6_000 },
  {
    kind: 'ticket',
    groupKey: 'kucuk',
    tierIndex: 0,
    ticket: { candidateNos: [301], outcome: 'placed', aile: false, boyut: 1 },
    baslangicMs: 75_500,
    sureMs: 1_500,
  },
  { kind: 'kalan_ozet', groupKey: 'kucuk', kalanSayisi: 0, baslangicMs: 77_000, sureMs: 3_000 },
  {
    kind: 'assign_sayfa',
    groupKey: 'kucuk',
    sayfa: { classId: 'D1', adaylar: [301], sayfaNo: 1, toplamSayfa: 1 },
    baslangicMs: 80_000,
    sureMs: 2_000,
  },
  { kind: 'grup_ozet', groupKey: 'kucuk', baslangicMs: 82_000, sureMs: 3_000 },
  { kind: 'final_ozet', baslangicMs: 85_000, sureMs: 0 },
];

describe('@shared/lottery-ceremony — buildCeremonyTimeline (küçük fikstür, TAM literal)', () => {
  it('adım dizisi + toplamMs beklenenle BİREBİR eşleşir (düzeltme turu 1, B8: toStrictEqual)', () => {
    const { steps, toplamMs } = buildCeremonyTimeline(KUCUK_PAYLOAD, KUCUK_ENGINE_RESULT);
    expect(steps).toStrictEqual(BEKLENEN_ADIMLAR);
    expect(toplamMs).toBe(85_000);
  });

  it('deterministik — aynı girdi iki çağrıda AYNI çıktıyı verir', () => {
    const birinci = buildCeremonyTimeline(KUCUK_PAYLOAD, KUCUK_ENGINE_RESULT);
    const ikinci = buildCeremonyTimeline(KUCUK_PAYLOAD, KUCUK_ENGINE_RESULT);
    expect(ikinci).toStrictEqual(birinci);
  });

  it('B6 — ticket.candidateNos motorun tiers dizisine takma ad DEĞİL, kopyadır', () => {
    const { steps } = buildCeremonyTimeline(KUCUK_PAYLOAD, KUCUK_ENGINE_RESULT);
    const biletAdimi = steps.find((s) => s.kind === 'ticket' && s.groupKey === 'buyuk' && s.tierIndex === 0);
    const orijinalBilet = KUCUK_ENGINE_RESULT.tiers[0]?.tickets[0];
    expect(biletAdimi?.ticket?.candidateNos).toEqual(orijinalBilet);

    // Döndürülen diziyi mutasyona uğrat — motorun KENDİ `tiers` dizisi
    // (KUCUK_ENGINE_RESULT.tiers[0].tickets[0]) ETKİLENMEMELİ.
    (biletAdimi?.ticket?.candidateNos as number[]).push(999);
    expect(KUCUK_ENGINE_RESULT.tiers[0]?.tickets[0]).toEqual([201]);
  });
});

// ════════════════════════════════════════════════════════════════════
// Süre tavanı + bilet süresi clamp — 200 biletlik sentetik (draw-only,
// dağıtım YOK → assign_sayfa üretilmez, sadeleştirilmiş kontrol).
// ════════════════════════════════════════════════════════════════════

function tekTierEngineResult(adaySayisi: number, groupKey: string): G41EngineDrawResult {
  const results: G41ResultRow[] = Array.from({ length: adaySayisi }, (_, i) => ({
    group: groupKey,
    rank: i + 1,
    candidate_no: i + 1,
    outcome: 'placed',
    kind: 'kura',
  }));
  const tickets = Array.from({ length: adaySayisi }, (_, i) => [i + 1]);
  return {
    results,
    waitlisted: [],
    result_hash: 'x',
    tiers: [{ group: groupKey, index: 0, tickets }],
  };
}

function tekGrupPayload(groupKey: string, quota: number): CeremonyTimelinePayload {
  return {
    rules: { age_groups: [{ key: groupKey }] },
    groups: [{ key: groupKey, quota }],
    entries: [],
  };
}

describe('@shared/lottery-ceremony — buildCeremonyTimeline (bilet süresi formülü)', () => {
  it('200 bilet → süre 400ms tabanına KLAMPLENIR, toplam ≤ 600000ms', () => {
    const engineResult = tekTierEngineResult(200, 'g');
    const payload = tekGrupPayload('g', 200);
    const { steps, toplamMs } = buildCeremonyTimeline(payload, engineResult);

    const biletAdimlari = steps.filter((s) => s.kind === 'ticket');
    expect(biletAdimlari).toHaveLength(200);
    for (const adim of biletAdimlari) {
      expect(adim.sureMs).toBe(CEREMONY_SABITLER.TICKET_MIN_MS);
    }
    expect(toplamMs).toBeLessThanOrEqual(CEREMONY_SABITLER.TOPLAM_MAX_MS);
  });

  it('30 bilet → 60000/30=2000ms, 1500ms ÜST tavanına klamplenir', () => {
    const engineResult = tekTierEngineResult(30, 'g');
    const payload = tekGrupPayload('g', 30);
    const { steps } = buildCeremonyTimeline(payload, engineResult);

    const biletAdimlari = steps.filter((s) => s.kind === 'ticket');
    expect(biletAdimlari).toHaveLength(30);
    for (const adim of biletAdimlari) {
      expect(adim.sureMs).toBe(CEREMONY_SABITLER.TICKET_MAX_MS);
    }
  });

  it('100 bilet → 60000/100=600ms, HİÇBİR sınıra dokunmaz (formülün kendisi)', () => {
    const engineResult = tekTierEngineResult(100, 'g');
    const payload = tekGrupPayload('g', 100);
    const { steps } = buildCeremonyTimeline(payload, engineResult);

    const biletAdimlari = steps.filter((s) => s.kind === 'ticket');
    expect(biletAdimlari).toHaveLength(100);
    for (const adim of biletAdimlari) {
      expect(adim.sureMs).toBe(600);
    }
  });
});

describe('@shared/lottery-ceremony — buildCeremonyTimeline (toplam tavan — İKİ KADEMELİ kısma, düzeltme turu 1 B2/B3)', () => {
  it('1. kademe: aşırı çok grup×katman → tier_intro/karistirma oransal KISILIR, toplam ≤ 600000ms', () => {
    const GRUP_SAYISI = 6;
    const KATMAN_SAYISI = 20;
    const groups = Array.from({ length: GRUP_SAYISI }, (_, i) => ({ key: `g${i}`, quota: 0 }));
    const ageGroups = groups.map((g) => ({ key: g.key }));
    const tiers = groups.flatMap((g) =>
      Array.from({ length: KATMAN_SAYISI }, (_, t) => ({ group: g.key, index: t, tickets: [] as number[][] })),
    );
    const engineResult: G41EngineDrawResult = { results: [], waitlisted: [], result_hash: 'x', tiers };
    const payload: CeremonyTimelinePayload = { rules: { age_groups: ageGroups }, groups, entries: [] };

    const { steps, toplamMs } = buildCeremonyTimeline(payload, engineResult);

    expect(toplamMs).toBeLessThanOrEqual(CEREMONY_SABITLER.TOPLAM_MAX_MS);
    const tierIntroAdimi = steps.find((s) => s.kind === 'tier_intro');
    const karistirmaAdimi = steps.find((s) => s.kind === 'karistirma');
    expect(tierIntroAdimi?.sureMs ?? 0).toBeLessThan(CEREMONY_SABITLER.TIER_INTRO_MS);
    expect(karistirmaAdimi?.sureMs ?? 0).toBeLessThan(CEREMONY_SABITLER.KARISTIRMA_MS);
    // 1. kademe TEK BAŞINA yeterli olduğundan (bu fikstürde hiç bilet YOK)
    // hiçbir adım 1ms'nin altına inmedi (Math.max(1,...) tabanı — henüz test
    // edilmemiş olan asıl "0'a inme" savunması bir SONRAKİ testte).
    for (const s of steps) expect(s.sureMs).toBeGreaterThanOrEqual(s.kind === 'final_ozet' ? 0 : 1);
  });

  it('2. kademe: 1. kademe TEK BAŞINA yetmezse ticket/assign_sayfa da kısılır — 2000 biletlik sentetik, toplam MUTLAK ≤ 600000ms (B2, throw KALKTI)', () => {
    // 2000 bilet × formülün ZATEN verdiği 400ms taban = 800.000ms — TEK
    // BAŞINA 600.000ms tavanını aşıyor; 1. kademe (tek katmanın tier_intro/
    // karistirma'sı, en fazla 8.000ms) bunu ASLA absorbe edemez → 2. kademe
    // MUTLAKA devreye girmeli.
    const BILET_SAYISI = 2000;
    const engineResult = tekTierEngineResult(BILET_SAYISI, 'g');
    const payload = tekGrupPayload('g', BILET_SAYISI);

    const { steps, toplamMs } = buildCeremonyTimeline(payload, engineResult);

    expect(toplamMs).toBeLessThanOrEqual(CEREMONY_SABITLER.TOPLAM_MAX_MS);

    const biletAdimlari = steps.filter((s) => s.kind === 'ticket');
    expect(biletAdimlari).toHaveLength(BILET_SAYISI);
    for (const adim of biletAdimlari) {
      // Formülün kendi tabanı (400ms) bile 2. kademede DAHA DA kısıldı.
      expect(adim.sureMs).toBeLessThan(CEREMONY_SABITLER.TICKET_MIN_MS);
      expect(adim.sureMs).toBeGreaterThanOrEqual(1);
    }

    // HİÇBİR adım (final_ozet HARİÇ) 0ms'ye düşmedi — B3 tabanı.
    for (const s of steps) {
      if (s.kind === 'final_ozet') expect(s.sureMs).toBe(0);
      else expect(s.sureMs).toBeGreaterThanOrEqual(1);
    }
  });
});

// ════════════════════════════════════════════════════════════════════
// Sayfalama — 40 adaylı tek sınıf → 3 sayfa (18/18/4).
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-ceremony — buildCeremonyTimeline (assign_sayfa sayfalama)', () => {
  it('40 adaylı sınıf → 3 sayfa (18+18+4), sayfaNo/toplamSayfa doğru', () => {
    const adaySayisi = 40;
    const results: G41ResultRow[] = Array.from({ length: adaySayisi }, (_, i) => ({
      group: 'g',
      rank: i + 1,
      candidate_no: i + 1,
      outcome: 'placed',
      kind: 'kura',
      class_id: 'X',
    }));
    const engineResult: G41EngineFullResult = {
      results,
      waitlisted: [],
      result_hash: 'x',
      tiers: [{ group: 'g', index: 0, tickets: Array.from({ length: adaySayisi }, (_, i) => [i + 1]) }],
      assigned: [{ group: 'g', classes: [{ class_id: 'X', count: adaySayisi, se_count: 0 }] }],
      constraint_relaxed: [],
      unmet: [],
      unmet_summary: [],
      assignment_hash: 'y',
    };
    const payload = tekGrupPayload('g', adaySayisi);

    const { steps } = buildCeremonyTimeline(payload, engineResult);
    const sayfalar = steps.filter((s) => s.kind === 'assign_sayfa');

    expect(sayfalar).toHaveLength(3);
    expect(sayfalar[0]?.sayfa).toEqual({ classId: 'X', adaylar: Array.from({ length: 18 }, (_, i) => i + 1), sayfaNo: 1, toplamSayfa: 3 });
    expect(sayfalar[1]?.sayfa).toEqual({
      classId: 'X',
      adaylar: Array.from({ length: 18 }, (_, i) => i + 19),
      sayfaNo: 2,
      toplamSayfa: 3,
    });
    expect(sayfalar[2]?.sayfa).toEqual({ classId: 'X', adaylar: [37, 38, 39, 40], sayfaNo: 3, toplamSayfa: 3 });
  });
});

// ════════════════════════════════════════════════════════════════════
// Boş grup kenar durumu — hiç adayı olmayan grup: yalnız grup_giris →
// kalan_ozet(0) → grup_ozet (doğrudan bloğu/katman/sayfa YOK).
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-ceremony — buildCeremonyTimeline (boş grup kenarı)', () => {
  it('adayı olmayan grup → yalnız grup_giris + kalan_ozet(0) + grup_ozet', () => {
    const engineResult: G41EngineFullResult = {
      results: [],
      waitlisted: [],
      result_hash: 'x',
      tiers: [],
      assigned: [{ group: 'bos', classes: [] }],
      constraint_relaxed: [],
      unmet: [],
      unmet_summary: [],
      assignment_hash: 'y',
    };
    const payload = tekGrupPayload('bos', 5);

    const { steps } = buildCeremonyTimeline(payload, engineResult);
    const grupAdimlari = steps.filter((s) => s.groupKey === 'bos').map((s) => s.kind);

    expect(grupAdimlari).toEqual(['grup_giris', 'kalan_ozet', 'grup_ozet']);
    const kalanOzet = steps.find((s) => s.kind === 'kalan_ozet');
    expect(kalanOzet?.kalanSayisi).toBe(0);
  });
});

// ════════════════════════════════════════════════════════════════════
// ticket_skipped — kesin geri-oynatma (düzeltme turu 1, B1/B8). Eski
// "yalnız İLK yedek bilet" heuristiği KALKTI — artık motorun tek-geçişli
// açgözlü kova döngüsünün BİREBİR simülasyonu: `kalanAsil` yalnız GERÇEKTEN
// asile sığan biletlerde azalır, bu yüzden BÜYÜK bir bilet atlandıktan
// SONRA gelen KÜÇÜK bir bilet aynı boşluğa sığabilir (ve sığar) — ÇOKLU
// atlama, HER birinin KENDİ ANINA özgü `kalanYer` değeriyle.
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-ceremony — buildCeremonyTimeline (ticket_skipped kesin geri-oynatma)', () => {
  it('iki-sığmayan-FIFO + araya sığan küçük bilet → İKİ ticket_skipped, FARKLI kalanYer (B1)', () => {
    // quota=5, tek katman, sıra: A=[1,2,3](3) B=[4,5,6](3) C=[7](1) D=[8,9](2) E=[10](1)
    // Yürüyüş: kalanAsil=5 → A sığar(placed) kalanAsil=2 → B(3) SIĞMAZ
    // (kalanAsil>0 && 3>2) → SKIP kalanYer=2, kalanAsil DEĞİŞMEZ(2) → C(1)
    // sığar(placed) kalanAsil=1 → D(2) SIĞMAZ (kalanAsil>0 && 2>1) → SKIP
    // kalanYer=1, kalanAsil DEĞİŞMEZ(1) → E(1) sığar(placed) kalanAsil=0.
    const groupKey = 'g';
    const payload = tekGrupPayload(groupKey, 5);
    const results: G41ResultRow[] = [
      { group: groupKey, rank: 1, candidate_no: 1, outcome: 'placed', kind: 'kura' },
      { group: groupKey, rank: 2, candidate_no: 2, outcome: 'placed', kind: 'kura' },
      { group: groupKey, rank: 3, candidate_no: 3, outcome: 'placed', kind: 'kura' },
      { group: groupKey, rank: 4, candidate_no: 7, outcome: 'placed', kind: 'kura' },
      { group: groupKey, rank: 5, candidate_no: 10, outcome: 'placed', kind: 'kura' },
      { group: groupKey, rank: 6, candidate_no: 4, outcome: 'reserve', kind: 'kura' },
      { group: groupKey, rank: 7, candidate_no: 5, outcome: 'reserve', kind: 'kura' },
      { group: groupKey, rank: 8, candidate_no: 6, outcome: 'reserve', kind: 'kura' },
      { group: groupKey, rank: 9, candidate_no: 8, outcome: 'reserve', kind: 'kura' },
      { group: groupKey, rank: 10, candidate_no: 9, outcome: 'reserve', kind: 'kura' },
    ];
    const engineResult: G41EngineDrawResult = {
      results,
      waitlisted: [],
      result_hash: 'x',
      tiers: [{ group: groupKey, index: 0, tickets: [[1, 2, 3], [4, 5, 6], [7], [8, 9], [10]] }],
    };

    const { steps } = buildCeremonyTimeline(payload, engineResult);
    const biletAdimlari = steps.filter((s) => s.kind === 'ticket' || s.kind === 'ticket_skipped');

    expect(biletAdimlari.map((s) => [s.kind, s.ticket?.candidateNos, s.ticket?.kalanYer])).toEqual([
      ['ticket', [1, 2, 3], undefined],
      ['ticket_skipped', [4, 5, 6], 2],
      ['ticket', [7], undefined],
      ['ticket_skipped', [8, 9], 1],
      ['ticket', [10], undefined],
    ]);
    expect(biletAdimlari.filter((s) => s.kind === 'ticket_skipped')).toHaveLength(2);
  });

  it('negatif — quota=0 (hiç asil yer yok, V5b) → ticket_skipped ASLA üretilmez', () => {
    // supabase/tests/database/97_g41_motor.sql V5b'nin AYNISI (pgTAP assert
    // 69): kalanAsil baştan 0 olduğundan `kalanAsil>0` kapısı HİÇ açılmaz —
    // sığmayan bilet var (aile [3,4] tümden waitlisted) ama bu "boşluk var
    // ama sığmadı" DEĞİL, "hiç boşluk YOK" — skip İŞARETİ YANLIŞ olurdu.
    const groupKey = 'g1';
    const payload = tekGrupPayload(groupKey, 0);
    const engineResult: G41EngineDrawResult = {
      results: [
        { group: groupKey, rank: 1, candidate_no: 1, outcome: 'reserve', kind: 'kura' },
        { group: groupKey, rank: 2, candidate_no: 2, outcome: 'reserve', kind: 'kura' },
      ],
      waitlisted: [3, 4],
      result_hash: 'x',
      tiers: [
        { group: groupKey, index: 0, tickets: [] },
        { group: groupKey, index: 1, tickets: [[1, 2]] },
        { group: groupKey, index: 2, tickets: [[3, 4]] },
        { group: groupKey, index: 3, tickets: [] },
      ],
    };

    const { steps } = buildCeremonyTimeline(payload, engineResult);

    expect(steps.some((s) => s.kind === 'ticket_skipped')).toBe(false);
    const yedekBileti = steps.find((s) => s.kind === 'ticket' && s.tierIndex === 1);
    expect(yedekBileti?.ticket).toEqual({ candidateNos: [1, 2], outcome: 'reserve', aile: true, boyut: 2 });
  });
});

// ════════════════════════════════════════════════════════════════════
// adimKonumu — küçük fikstürün 24 adımlık dizisi üzerinden konum testleri.
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-ceremony — adimKonumu', () => {
  const { steps } = buildCeremonyTimeline(KUCUK_PAYLOAD, KUCUK_ENGINE_RESULT);
  const DRAWN_AT = 1_000_000_000_000; // sabit epoch ms (rastgele/gerçekçi olması önemsiz)

  it('başta (elapsed=0) → index 0 (giris), bitti=false', () => {
    const konum = adimKonumu(steps, DRAWN_AT, DRAWN_AT);
    expect(konum).toEqual({ index: 0, adimIciMs: 0, bitti: false });
  });

  it('ortada (elapsed=42000, karistirma buyuk/tier0 içinde) → index 7', () => {
    const konum = adimKonumu(steps, DRAWN_AT + 42_000, DRAWN_AT);
    expect(konum).toEqual({ index: 7, adimIciMs: 3_000, bitti: false });
  });

  it('adım sınırında (elapsed=45000, TAM sınır) → SONRAKİ adıma (index 8) düşer', () => {
    const konum = adimKonumu(steps, DRAWN_AT + 45_000, DRAWN_AT);
    expect(konum).toEqual({ index: 8, adimIciMs: 0, bitti: false });
  });

  it('sonda (elapsed=85000, final_ozet başlangıcı) → son adım, bitti=true', () => {
    const konum = adimKonumu(steps, DRAWN_AT + 85_000, DRAWN_AT);
    expect(konum).toEqual({ index: steps.length - 1, adimIciMs: 0, bitti: true });
  });

  it('çok geç giren (elapsed +10.000.000ms) → son adım, bitti=true, adimIciMs büyük', () => {
    const konum = adimKonumu(steps, DRAWN_AT + 10_000_000, DRAWN_AT);
    expect(konum.index).toBe(steps.length - 1);
    expect(konum.bitti).toBe(true);
    expect(konum.adimIciMs).toBe(10_000_000 - 85_000);
  });

  it('negatif now-drawnAt (saat kayması, GRACE içinde sayılır) → index 0, adimIciMs=0', () => {
    const konum = adimKonumu(steps, DRAWN_AT - 5_000, DRAWN_AT);
    expect(konum).toEqual({ index: 0, adimIciMs: 0, bitti: false });
  });

  it('boş adım dizisiyle çağrı → hata fırlatır', () => {
    expect(() => adimKonumu([], DRAWN_AT, DRAWN_AT)).toThrow();
  });
});
