// apps/web/tests/routes/lottery-sahne.test.tsx — G41 Görev 18 / Y7-4. Kura
// töreni Sahne sayfası. `features/lottery/sahne/api.ts` MOCK'lanır (veri
// katmanı); doğrulama zinciri (`dogrulama.ts`) ve motor (`@shared/lottery-
// engine`) İSE GERÇEK çalışır (mock DEĞİL):
// bir küçük, TAMAMEN kendi içinde tutarlı v2 payload fikstürü inşa edilir
// (rules_hash/payload_hash/seed_hash/mix_seed/result_hash hepsi GERÇEK
// crypto ile hesaplanır), sonra istenirse TEK bir alan bilerek bozulup ❌
// yolu test edilir.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '../../src/lib/query';
import { canonicalJson } from '@shared/canonical-json';
import { buildG41PayloadText, lotteryEngine, type G41Payload } from '@shared/lottery-engine';
import {
  kuraCekilisiniDogrula,
  mixSeedHesapla,
  sahneIcinTamSonucOlustur,
  seedHashHesapla,
} from '../../src/features/lottery/sahne/dogrulama';
import type { KuraPublicPayloadV2, KuraPublicResultRow } from '../../src/features/lottery/sahne/api';

vi.mock('../../src/features/lottery/sahne/api', async () => {
  const actual = await vi.importActual<typeof import('../../src/features/lottery/sahne/api')>(
    '../../src/features/lottery/sahne/api',
  );
  return {
    ...actual,
    fetchKuraStatus: vi.fn(),
    fetchKuraPublicPayload: vi.fn(),
  };
});

import { fetchKuraStatus, fetchKuraPublicPayload } from '../../src/features/lottery/sahne/api';
import LotterySahnePage from '../../src/routes/lottery/sahne';
import { Sahne } from '../../src/features/lottery/sahne/components/sahne';
import { SahneHataSiniri } from '../../src/features/lottery/sahne/components/sahne-hata-siniri';
import { KURA_PUBLIC_METIN } from '../../src/features/lottery/sahne/messages';
import { buildCeremonyTimeline, type CeremonyTimeline } from '@shared/lottery-ceremony';
import type { IlkadimKoprusu } from '@shared/masaustu-kopru';

const mockedFetchKuraStatus = vi.mocked(fetchKuraStatus);
const mockedFetchKuraPublicPayload = vi.mocked(fetchKuraPublicPayload);

const KURA_KIMLIGI = '22222222-2222-4222-8222-222222222222';

function renderPage() {
  const router = createMemoryRouter([{ path: '/lottery/sahne/:lotteryId', element: <LotterySahnePage /> }], {
    initialEntries: [`/lottery/sahne/${KURA_KIMLIGI}`],
  });
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function matchMediaKur(azaltilmisHareketMi: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (q: string) => ({
      matches: azaltilmisHareketMi,
      media: q,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  matchMediaKur(false);
});

// Bir test `vi.useFakeTimers()` çağırıp BAŞARISIZ olursa (assertion
// fırlatırsa) `vi.useRealTimers()`e HİÇ ULAŞAMAZ — sahte zamanlayıcılar
// SONRAKİ (tamamen ilgisiz) testlere SIZAR (bu dosyanın erken bir
// taslağında GERÇEKTEN gözlemlendi: tek bir başarısız klavye testi,
// ardından gelen reduced-motion testini 5000ms zaman aşımıyla düşürdü).
// Güvenlik ağı — HER testten sonra koşulsuz gerçek zamanlayıcılara döner.
afterEach(() => {
  vi.useRealTimers();
});

// ════════════════════════════════════════════════════════════════════
// Gerçek, kendi içinde tutarlı bir v2 payload fikstürü (2 aday: 1 asil,
// 1 yedek; quota=1, reserve_count=1). `bozukAlan` VERİLMEZSE TÜM hash'ler
// GERÇEK crypto ile birbirini doğrular (✅ yolu); verilirse YALNIZ O TEK
// alan bilerek bozulur (❌ yolu — Düzeltme turu 1, kontrolör kararı:
// yalnız `result_hash` DEĞİL, `rules`/`payload`/`seed` bozulmalarıyla da).
// ════════════════════════════════════════════════════════════════════

async function fazBVerisiUret(opts: {
  status: 'drawn' | 'approved';
  bozukAlan?: 'rules' | 'payload' | 'seed' | 'result';
}): Promise<KuraPublicPayloadV2> {
  const rules = {
    version: 2 as const,
    template: 'ozel',
    reference_date: '2027-01-01',
    show_initials: true,
    age_groups: [
      { key: 'g1', label: '5 Yaş', min_months: 60, max_months: 71, quota: 1, reserve_count: 1, class_ids: ['c1'] },
    ],
    priority_tiers: [],
    family_unit: false,
    balance: { gender: false, age: false },
    inclusion_max_per_class: 2,
    class_capacity_max: 20,
  };
  const rulesHash = await sha256HexOfText(canonicalJson(rules));

  const payload: G41Payload = {
    rules: rules as unknown as G41Payload['rules'],
    rules_hash: rulesHash,
    groups: [{ key: 'g1', quota: 1, reserve_count: 1, direct_count: 0, se_count: 0, median: 65, classes: [{ class_id: 'c1', effective_cap: 20 }] }],
    entries: [
      { no: 1, group: 'g1', position: 'havuz', together: false, class_pref: 'farketmez', tier: 0, gender: 'unspecified', age_months: 65, bucket: 'buyuk', pref_classes: [], name_c: 'nc1', se_c: 'sc1' },
      { no: 2, group: 'g1', position: 'havuz', together: false, class_pref: 'farketmez', tier: 0, gender: 'unspecified', age_months: 64, bucket: 'buyuk', pref_classes: [], name_c: 'nc2', se_c: 'sc2' },
    ],
    requests: [],
  };
  const payloadHash = await sha256HexOfText(buildG41PayloadText(payload));

  const seed = 'a1'.repeat(32);
  const seedHash = await seedHashHesapla(seed);
  const mixSeedHex = await mixSeedHesapla({ seedHex: seed, beaconMode: 'salon', beaconSignature: undefined, salonEntropy: '654321' });
  const engineResult = await lotteryEngine(payload, mixSeedHex);

  const results: KuraPublicResultRow[] = engineResult.results.map((r) => ({
    group: r.group,
    rank: r.rank,
    candidateNo: r.candidate_no,
    outcome: r.outcome,
    kind: r.kind,
    classId: r.outcome === 'placed' ? 'c1' : null,
    className: r.outcome === 'placed' ? 'Deneme Sınıfı' : null,
  }));

  return {
    title: '2027-2028 Kurası',
    period: '2027-2028',
    status: opts.status,
    ceremonyStage: 'cekildi',
    ceremonyAt: '2027-02-01T09:00:00.000Z',
    lockedAt: '2027-01-15T09:00:00.000Z',
    // Bir saat önce — tören bitmiş sayılır, sonuç bölümleri sahnenin altında görünür.
    // Oynatımın sürdüğü durumu ölçen testler `drawnAt`i kendileri yakına çeker.
    drawnAt: new Date(Date.now() - 3_600_000).toISOString(),
    approvedAt: opts.status === 'approved' ? new Date().toISOString() : null,
    lockNo: 1,
    unlockCount: 0,
    rulesHash: opts.bozukAlan === 'rules' ? '1'.repeat(64) : rulesHash,
    payloadHash: opts.bozukAlan === 'payload' ? '2'.repeat(64) : payloadHash,
    seedHash: opts.bozukAlan === 'seed' ? '3'.repeat(64) : seedHash,
    beaconChain: 'quicknet',
    beaconRound: 123456,
    publicUntil: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
    commissionMembers: ['Ayşe Y.', 'Mehmet K.'],
    payload: payload as unknown as KuraPublicPayloadV2['payload'],
    entries: [
      { candidateNo: 1, group: 'g1', initials: 'A.Y.' },
      { candidateNo: 2, group: 'g1', initials: 'B.Z.' },
    ],
    events: [{ seq: 1, kind: 'locked', payload: {}, createdAt: '2027-01-15T09:00:00.000Z' }],
    results,
    placementEvents: [],
    seed,
    beaconSignature: null,
    beaconRandomness: null,
    beaconMode: 'salon',
    salonEntropy: '654321',
    salonEntropyMethod: 'zar',
    mixSeed: mixSeedHex,
    resultHash: opts.bozukAlan === 'result' ? '0'.repeat(64) : engineResult.result_hash,
    assignmentHash: 'h'.repeat(64),
  };
}

async function sha256HexOfText(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// ════════════════════════════════════════════════════════════════════
// Ortak durumlar — yükleniyor / bulunamadı / hata
// ════════════════════════════════════════════════════════════════════

describe('LotterySahnePage — yükleniyor', () => {
  it('status sorgusu sürerken iskelet gösterir', () => {
    mockedFetchKuraStatus.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });
});

describe('LotterySahnePage — kura bulunamadı', () => {
  it('SA-1: durum sorgusu kura_bulunamadi fırlatırsa "Kura bulunamadı" durumu görünür', async () => {
    mockedFetchKuraStatus.mockRejectedValue(new Error('kura_bulunamadi'));
    renderPage();
    expect(await screen.findByText(KURA_PUBLIC_METIN.bulunamadi.baslik)).toBeInTheDocument();
    expect(mockedFetchKuraStatus).toHaveBeenCalledWith(KURA_KIMLIGI);
  });

  it('SA-2: yük sorgusu kura_bulunamadi fırlatırsa da aynı durum görünür', async () => {
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'draft',
      lockNo: 1,
      unlockCount: 1,
      eventCount: 2,
      serverNow: new Date().toISOString(),
    });
    mockedFetchKuraPublicPayload.mockRejectedValue(new Error('kura_bulunamadi'));
    renderPage();
    expect(await screen.findByText(KURA_PUBLIC_METIN.bulunamadi.baslik)).toBeInTheDocument();
    expect(mockedFetchKuraPublicPayload).toHaveBeenCalledWith(KURA_KIMLIGI);
  });

  it('SA-4: adresteki kimlik uuid değilse "Kura adresi geçersiz görünüyor." yazar', async () => {
    mockedFetchKuraStatus.mockRejectedValue(new Error('invalid input syntax for type uuid: "x"'));
    renderPage();
    expect(await screen.findByText('Kura adresi geçersiz görünüyor.')).toBeInTheDocument();
  });

  it('SA-3: yetkisiz hatası "bulunamadı" değil, hata durumunu gösterir', async () => {
    mockedFetchKuraStatus.mockRejectedValue(new Error('yetkisiz'));
    renderPage();
    expect(await screen.findByText(KURA_PUBLIC_METIN.hata.baslik)).toBeInTheDocument();
    expect(screen.queryByText(KURA_PUBLIC_METIN.bulunamadi.baslik)).not.toBeInTheDocument();
  });
});

describe('LotterySahnePage — hata + tekrar dene', () => {
  it('bilinmeyen hata → genel mesaj + Tekrar dene butonu', async () => {
    mockedFetchKuraStatus.mockRejectedValue(new Error('sunucu_patladi'));
    renderPage();
    expect(await screen.findByText(KURA_PUBLIC_METIN.hatalar.bilinmeyen)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: KURA_PUBLIC_METIN.hata.tekrarDene })).toBeInTheDocument();
  });
});

// ════════════════════════════════════════════════════════════════════
// Faz 0 — Hazırlanıyor
// ════════════════════════════════════════════════════════════════════

describe('LotterySahnePage — Faz 0 (draft ∧ unlock_count>0)', () => {
  it('"yeniden hazırlanıyor" mesajı + zaman çizelgesi gösterir; aday listesi/taahhüt YOK', async () => {
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'draft',
      lockNo: 1,
      unlockCount: 1,
      eventCount: 2,
      serverNow: new Date().toISOString(),
    });
    mockedFetchKuraPublicPayload.mockResolvedValue({
      title: '2027-2028 Kurası',
      period: '2027-2028',
      status: 'draft',
      ceremonyStage: null,
      ceremonyAt: null,
      lockedAt: null,
      drawnAt: null,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 1,
      rulesHash: null,
      payloadHash: null,
      seedHash: null,
      beaconChain: null,
      beaconRound: null,
      publicUntil: null,
      commissionMembers: null,
      events: [{ seq: 1, kind: 'locked', payload: {}, createdAt: '2027-01-10T09:00:00Z' }, { seq: 2, kind: 'unlocked', payload: { reason_code: 'veri_duzeltme' }, createdAt: '2027-01-11T09:00:00Z' }],
    });
    renderPage();
    expect(await screen.findByText(KURA_PUBLIC_METIN.faz0.baslik)).toBeInTheDocument();
    expect(screen.getByText(/Kilit açıldı/)).toBeInTheDocument();
    expect(screen.queryByText(KURA_PUBLIC_METIN.taahhut.baslik)).not.toBeInTheDocument();
    expect(screen.queryByText(KURA_PUBLIC_METIN.adayListesi.baslik)).not.toBeInTheDocument();
  });
});

// ════════════════════════════════════════════════════════════════════
// Faz A — Duyuru
// ════════════════════════════════════════════════════════════════════

describe('LotterySahnePage — Faz A (locked)', () => {
  function fazAVerisi(): KuraPublicPayloadV2 {
    return {
      title: '2027-2028 Kurası',
      period: '2027-2028',
      status: 'locked',
      ceremonyStage: 'bekliyor',
      ceremonyAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
      lockedAt: '2027-01-15T09:00:00Z',
      drawnAt: null,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      rulesHash: 'a'.repeat(64),
      payloadHash: 'b'.repeat(64),
      seedHash: 'c'.repeat(64),
      beaconChain: 'quicknet',
      beaconRound: 999,
      publicUntil: null,
      commissionMembers: ['Ayşe Y.'],
      payload: {
        rules: {
          age_groups: [{ key: 'g1', label: '5 Yaş', min_months: 60, max_months: 71, quota: 20, reserve_count: 5 }],
        },
        groups: [{ key: 'g1', quota: 20, reserve_count: 5, direct_count: 2, se_count: 1, median: 65, classes: [] }],
        entries: [],
        requests: [],
      } as unknown as KuraPublicPayloadV2['payload'],
      entries: [
        { candidateNo: 7, group: 'g1' },
        { candidateNo: 24, group: 'g1' },
      ],
      events: [{ seq: 1, kind: 'locked', payload: {}, createdAt: '2027-01-15T09:00:00Z' }],
    };
  }

  it('geri sayım + gruplar + taahhüt kartı + aday listesi gösterir', async () => {
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'locked',
      ceremonyStage: 'bekliyor',
      ceremonyAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
      serverNow: new Date().toISOString(),
      drawnAt: null,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: null,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(fazAVerisi());
    renderPage();

    expect((await screen.findAllByText('5 Yaş')).length).toBeGreaterThan(0);
    expect(screen.getByText(KURA_PUBLIC_METIN.taahhut.baslik)).toBeInTheDocument();
    expect(screen.getByText('b'.repeat(64))).toBeInTheDocument();
    expect(screen.getByText(KURA_PUBLIC_METIN.adayListesi.baslik)).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('24')).toBeInTheDocument();
  });

  it('aday no süzgeci — yalnız eşleşen aday no gösterilir', async () => {
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'locked',
      ceremonyStage: 'bekliyor',
      ceremonyAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
      serverNow: new Date().toISOString(),
      drawnAt: null,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: null,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(fazAVerisi());
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('7');
    const suzgec = screen.getByLabelText(KURA_PUBLIC_METIN.adayListesi.suzgecPlaceholder);
    await user.type(suzgec, '24');

    expect(screen.queryByText('7')).not.toBeInTheDocument();
    expect(screen.getByText('24')).toBeInTheDocument();
  });

  it('"Aday numaram" kutusu — bulunan aday grubunu gösterir, bulunmayan için uyarı verir', async () => {
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'locked',
      ceremonyStage: 'bekliyor',
      ceremonyAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
      serverNow: new Date().toISOString(),
      drawnAt: null,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: null,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(fazAVerisi());
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(KURA_PUBLIC_METIN.duyuru.adayNumaramAciklama);
    const kutu = screen.getByLabelText(KURA_PUBLIC_METIN.duyuru.adayNumaramBaslik);

    await user.type(kutu, '7');
    expect((await screen.findAllByText('5 Yaş')).length).toBeGreaterThan(0);

    await user.clear(kutu);
    await user.type(kutu, '999');
    expect(await screen.findByText(KURA_PUBLIC_METIN.duyuru.adayNumaramBulunamadi)).toBeInTheDocument();
  });
});

// ════════════════════════════════════════════════════════════════════
// Faz B/C — Tören + Sonuç (drawn/approved) — doğrulama ✅/❌
// ════════════════════════════════════════════════════════════════════

describe('LotterySahnePage — Faz B (drawn) — doğrulama ✅', () => {
  it('tarayıcı bağımsız doğrulama rozeti ✅ görünür + sonuç listesi doğru sınıfı gösterir', async () => {
    const veri = await fazBVerisiUret({ status: 'drawn' });
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'drawn',
      ceremonyStage: 'cekildi',
      ceremonyAt: veri.ceremonyAt,
      serverNow: new Date().toISOString(),
      drawnAt: veri.drawnAt,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: veri.publicUntil,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(veri);
    renderPage();

    const rozetler = await screen.findAllByText(KURA_PUBLIC_METIN.kanit.durumEslesiyor, {}, { timeout: 3000 });
    expect(rozetler.length).toBeGreaterThan(0);
    expect(screen.getByText('Deneme Sınıfı')).toBeInTheDocument();
  });

  // Düzeltme turu 2 (Y1, kontrolör kararı — E13 ayrımı) — DogrulamaRozeti
  // (banner) YALNIZ hash zincirinden beslenir; `sinirDenetimi.ok` rozete
  // GİRMEZ. Bir sınır anomalisi (bilinmeyen class_id) `result_hash`i
  // ETKİLEMEZ (`results` dizisi hash zincirinin DIŞINDadır — dosya başı
  // yorumu) — bu yüzden rozet ✅ KALIR, yalnız kanıt kartının KENDİ sınır
  // denetimi satırı uyarır.
  it('sınır anomalisi VARKEN (bilinmeyen class_id) resultHashOk ✅ ise rozet ✅ kalır, kanıt kartında AYRI bir uyarı görünür', async () => {
    const veri = await fazBVerisiUret({ status: 'drawn' });
    const sonuclar = veri.results ?? [];
    const placedIndex = sonuclar.findIndex((r) => r.outcome === 'placed');
    expect(placedIndex).toBeGreaterThanOrEqual(0);
    veri.results = sonuclar.map((r, i) => (i === placedIndex ? { ...r, classId: 'bilinmeyen-sinif' } : r));

    mockedFetchKuraStatus.mockResolvedValue({
      status: 'drawn',
      ceremonyStage: 'cekildi',
      ceremonyAt: veri.ceremonyAt,
      serverNow: new Date().toISOString(),
      drawnAt: veri.drawnAt,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: veri.publicUntil,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(veri);
    renderPage();

    // Rozet — hash zinciri sağlam olduğundan ✅.
    const rozetler = await screen.findAllByText(KURA_PUBLIC_METIN.toren.dogrulama.dogrulandi, {}, { timeout: 3000 });
    expect(rozetler.length).toBeGreaterThan(0);
    // Kanıt kartının sınır denetimi satırı — AYRI, kendi uyarısını taşır.
    expect(await screen.findByText(KURA_PUBLIC_METIN.kanit.sinirDenetimiIhlal(1))).toBeInTheDocument();
  });
});

describe('LotterySahnePage — Faz B (drawn) — doğrulama ❌', () => {
  it('result_hash bozuksa tarayıcı doğrulama rozeti ❌ görünür', async () => {
    const veri = await fazBVerisiUret({ status: 'drawn', bozukAlan: 'result' });
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'drawn',
      ceremonyStage: 'cekildi',
      ceremonyAt: veri.ceremonyAt,
      serverNow: new Date().toISOString(),
      drawnAt: veri.drawnAt,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: veri.publicUntil,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(veri);
    renderPage();

    const rozetler = await screen.findAllByText(KURA_PUBLIC_METIN.kanit.durumEslesmiyor, {}, { timeout: 3000 });
    expect(rozetler.length).toBeGreaterThan(0);
  });

  // Düzeltme turu 1 (kontrolör kararı) — ❌ yolu YALNIZ result_hash
  // bozulmasıyla DEĞİL, zincirin HER halkasıyla (rules/payload/seed)
  // bağımsız test edilir.
  it.each(['rules', 'payload', 'seed'] as const)(
    '%s_hash bozuksa tarayıcı doğrulama rozeti ❌ görünür',
    async (bozukAlan) => {
      const veri = await fazBVerisiUret({ status: 'drawn', bozukAlan });
      mockedFetchKuraStatus.mockResolvedValue({
        status: 'drawn',
        ceremonyStage: 'cekildi',
        ceremonyAt: veri.ceremonyAt,
        serverNow: new Date().toISOString(),
        drawnAt: veri.drawnAt,
        approvedAt: null,
        lockNo: 1,
        unlockCount: 0,
        eventCount: 1,
        publicUntil: veri.publicUntil,
      });
      mockedFetchKuraPublicPayload.mockResolvedValue(veri);
      renderPage();

      const rozetler = await screen.findAllByText(KURA_PUBLIC_METIN.kanit.durumEslesmiyor, {}, { timeout: 3000 });
      expect(rozetler.length).toBeGreaterThan(0);
    },
  );

  // Düzeltme turu 1 (B4, kontrolör kararı) — "gömülü değer sahte-✅ yüzeyi":
  // ÜST DÜZEY `data.rulesHash` DOĞRU (canlı `lotteries.rules_hash`le
  // eşleşiyor) ama payload'ın KENDİ İÇİNE GÖMÜLÜ `rules_hash` alanı
  // TUTARSIZ/bayat bir değer taşıyorsa — bu, `payload_hash` zincirinin
  // gömülü değere göre "kendi içinde" doğru hesaplanmış olabileceği ama
  // GERÇEK rules_hash'le TUTARSIZ bir payload'ı gösterir; yalnız üst-düzey
  // karşılaştırma bunu YAKALAYAMAZDI.
  it('data.rulesHash DOĞRU ama payload İÇİNDEKİ gömülü rules_hash TUTARSIZSA yine ❌ (B4 çapraz denetim)', async () => {
    const veri = await fazBVerisiUret({ status: 'drawn' });
    // Saldırı senaryosu: `payload.rules_hash`i (gömülü alan) BOZAR, sonra
    // `payload_hash`i BU BOZUK payload'dan YENİDEN hesaplayıp `data.
    // payloadHash`e yazar — payloadHash zinciri KENDİ İÇİNDE tutarlı
    // (payloadHashOk tek başına ✅ verirdi); `data.rulesHash` İSE ÜST DÜZEY
    // DOĞRU bırakılır (payload.rules NESNESİ değişmedi, yalnız yanındaki
    // rules_hash METNİ — bu yüzden rulesHash(hesaplanan)===data.rulesHash
    // de TEK BAŞINA ✅ verirdi). B4'ün ÇAPRAZ denetimi
    // (`payload.rules_hash===hesaplananRulesHash`) OLMASAYDI bu saldırı
    // sessizce ✅ görünürdü.
    const bozukPayload = { ...veri.payload!, rules_hash: 'f'.repeat(64) };
    const tutarliAmaYanlisPayloadHash = await sha256HexOfText(buildG41PayloadText(bozukPayload));
    veri.payload = bozukPayload;
    veri.payloadHash = tutarliAmaYanlisPayloadHash;
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'drawn',
      ceremonyStage: 'cekildi',
      ceremonyAt: veri.ceremonyAt,
      serverNow: new Date().toISOString(),
      drawnAt: veri.drawnAt,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: veri.publicUntil,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(veri);
    renderPage();

    const rozetler = await screen.findAllByText(KURA_PUBLIC_METIN.kanit.durumEslesmiyor, {}, { timeout: 3000 });
    expect(rozetler.length).toBeGreaterThan(0);
  });
});

describe('LotterySahnePage — Faz C (approved) — sahne OYNATILMAZ, doğrudan statik sonuç', () => {
  it('"Tören" bölümü render EDİLMEZ, sonuç listesi + onay damgası doğrudan görünür', async () => {
    const veri = await fazBVerisiUret({ status: 'approved' });
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'approved',
      ceremonyStage: 'cekildi',
      ceremonyAt: veri.ceremonyAt,
      serverNow: new Date().toISOString(),
      drawnAt: veri.drawnAt,
      approvedAt: veri.approvedAt,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: veri.publicUntil,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(veri);
    renderPage();

    expect(await screen.findByText(KURA_PUBLIC_METIN.sonuc.onayDamgasi)).toBeInTheDocument();
    expect(document.getElementById('toren')).toBeNull();
    // Düzeltme turu 1 (Orta/Düşük #15) — henüz yedek çağrılmadığında bölüm
    // ARTIK GİZLENMEZ, `yedekCagriBos` metnini AÇIKÇA gösterir.
    expect(screen.getByText(KURA_PUBLIC_METIN.sonuc.yedekCagriBos)).toBeInTheDocument();
  });

  it('yedek çağrıldığında "Henüz yedek çağrılmadı" YERİNE çağrı listesini gösterir', async () => {
    const veri = await fazBVerisiUret({ status: 'approved' });
    veri.placementEvents = [{ kind: 'reserve_promoted', fromCandidateNo: 2, toCandidateNo: 2, className: 'Deneme Sınıfı' }];
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'approved',
      ceremonyStage: 'cekildi',
      ceremonyAt: veri.ceremonyAt,
      serverNow: new Date().toISOString(),
      drawnAt: veri.drawnAt,
      approvedAt: veri.approvedAt,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: veri.publicUntil,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(veri);
    renderPage();

    expect(await screen.findByText(KURA_PUBLIC_METIN.sonuc.yedekCagri(2, 'Deneme Sınıfı'))).toBeInTheDocument();
    expect(screen.queryByText(KURA_PUBLIC_METIN.sonuc.yedekCagriBos)).not.toBeInTheDocument();
  });
});

describe('LotterySahnePage — Faz C sonuç listesi süzgeç', () => {
  it('aday no ile süzülünce yalnız eşleşen satır kalır', async () => {
    const veri = await fazBVerisiUret({ status: 'drawn' });
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'drawn',
      ceremonyStage: 'cekildi',
      ceremonyAt: veri.ceremonyAt,
      serverNow: new Date().toISOString(),
      drawnAt: veri.drawnAt,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: veri.publicUntil,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(veri);
    const user = userEvent.setup();
    renderPage();

    const sonucBaslik = await screen.findByText(KURA_PUBLIC_METIN.sonuc.baslik);
    const sonucBolumu = sonucBaslik.closest('section') as HTMLElement;
    const suzgec = within(sonucBolumu).getByLabelText(KURA_PUBLIC_METIN.sonuc.adayNoSuzgecPlaceholder);
    await user.type(suzgec, '1');

    expect(within(sonucBolumu).getByText('1')).toBeInTheDocument();
    expect(within(sonucBolumu).queryByText('2')).not.toBeInTheDocument();
  });
});

// Düzeltme turu 1 (B1, kontrolör kararı) — tören zaman çapası İSTEMCİ
// saatinden DEĞİL, SUNUCU saatinden (`serverNow`) türetilir. Test: `drawnAt`
// GERÇEK/istemci saatine göre ÇOK ESKİ (10.000 saniye önce) — istemci saati
// yanlışlıkla kullanılsaydı `initialElapsedMs` timeline'ın TAMAMINI aşar,
// sahne doğrudan `final_ozet`e düşerdi. `serverNow` İSE `drawnAt`ten yalnız
// ~33 saniye SONRASINI gösterir (GRACE 20s + kilit_kaniti 4s + beacon 4s +
// tohum 4s = 32s'yi az geçer) — SUNUCU saati doğru kullanılıyorsa sahne
// erken bir grup adımında (grup_giris, "5 Yaş") başlamalı; grace/final_ozet
// metinlerinin İKİSİ de GÖRÜNMEMELİ.
describe('LotterySahnePage — Faz B geç giren (initialElapsedMs = serverNow − drawnAt, B1)', () => {
  it('istemci saati ÇOK farklı olsa bile SUNUCU saatine göre doğru adımdan başlar', async () => {
    const veri = await fazBVerisiUret({ status: 'drawn' });
    // İstemci/gerçek saate göre drawnAt ÇOK ESKİ — istemci saati yanlışlıkla
    // kullanılsaydı bu fark tek başına sahneyi final_ozet'e düşürürdü.
    const drawnAtGercek = new Date(Date.now() - 10_000_000).toISOString();
    veri.drawnAt = drawnAtGercek;
    // Sunucu saati drawnAt'ten yalnız ~33s sonrasını gösteriyor.
    const serverNow = new Date(new Date(drawnAtGercek).getTime() + 33_000).toISOString();

    mockedFetchKuraStatus.mockResolvedValue({
      status: 'drawn',
      ceremonyStage: 'cekildi',
      ceremonyAt: veri.ceremonyAt,
      serverNow,
      drawnAt: veri.drawnAt,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: veri.publicUntil,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(veri);
    renderPage();

    expect((await screen.findAllByText('5 Yaş', {}, { timeout: 3000 })).length).toBeGreaterThan(0);
    expect(screen.queryByText(KURA_PUBLIC_METIN.toren.graceBaslik)).not.toBeInTheDocument();
    expect(screen.queryByText(KURA_PUBLIC_METIN.toren.finalOzet.baslik)).not.toBeInTheDocument();
  });
});

// Y7-4 (G3) — sayfa HER ZAMAN sahne kipindedir: tam-bleed kabuk (header /
// PublicTemaDugmesi YOK) + kontroller gizli; kipten çıkış düğmesi yok.
describe('LotterySahnePage — her zaman sahne kipi (tam-bleed + kontroller gizli)', () => {
  it('SK-1: adreste parametre olmadan header yok, oynatma ve kip düğmesi yok, klavye ipucu var', async () => {
    const veri = await fazBVerisiUret({ status: 'drawn' });
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'drawn',
      ceremonyStage: 'cekildi',
      ceremonyAt: veri.ceremonyAt,
      serverNow: new Date().toISOString(),
      drawnAt: veri.drawnAt,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: veri.publicUntil,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(veri);
    const { container } = renderPage();

    // Tam-bleed kabuk — normal kabuğun <header>ı (logo + tema düğmesi) YOK.
    await screen.findByText(KURA_PUBLIC_METIN.toren.dogrulama.dogrulandi, {}, { timeout: 3000 });
    expect(container.querySelector('header')).not.toBeInTheDocument();
    // Kontroller gizli — hiçbir oynatma düğmesi render EDİLMEZ.
    expect(screen.queryByRole('button', { name: KURA_PUBLIC_METIN.toren.duraklat })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: KURA_PUBLIC_METIN.toren.bastan })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: KURA_PUBLIC_METIN.toren.sonucaAtla })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /sahne modu/i })).not.toBeInTheDocument();
    expect(screen.getAllByText(KURA_PUBLIC_METIN.toren.klavyeIpucu).length).toBeGreaterThan(0);
  });
});

// Y7-4 (G3 açıklaması) — sonuç bölümleri oynatım sürerken gizli; oynatım bitince ya da tören
// oynatılamayınca sahnenin altında görünür; baştan oynatılınca yeniden gizlenir.
describe('LotterySahnePage — çekilmiş kurada sonuç bölümleri', () => {
  async function ac(opts: { drawnAt?: string; bitiseKalanMs?: number; bozukAlan?: 'result' }) {
    const veri = await fazBVerisiUret({ status: 'drawn', bozukAlan: opts.bozukAlan });
    if (opts.drawnAt) veri.drawnAt = opts.drawnAt;
    if (opts.bitiseKalanMs !== undefined) {
      const { engineResult } = (await kuraCekilisiniDogrula(veri))!;
      const { rules, groups, entries } = veri.payload!;
      const { toplamMs } = buildCeremonyTimeline(
        { rules: { age_groups: rules.age_groups }, groups, entries },
        sahneIcinTamSonucOlustur(engineResult!, veri.results),
      );
      veri.drawnAt = new Date(Date.now() - toplamMs + opts.bitiseKalanMs).toISOString();
    }
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'drawn',
      ceremonyStage: 'cekildi',
      ceremonyAt: veri.ceremonyAt,
      serverNow: new Date().toISOString(),
      drawnAt: veri.drawnAt,
      approvedAt: null,
      lockNo: 1,
      unlockCount: 0,
      eventCount: 1,
      publicUntil: veri.publicUntil,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(veri);
    return renderPage();
  }

  const BOLUMLER = [
    '2027-2028 Kurası',
    KURA_PUBLIC_METIN.sonuc.baslik,
    KURA_PUBLIC_METIN.sonuc.yedekCagriBaslik,
    KURA_PUBLIC_METIN.zamanCizelgesi.baslik,
    KURA_PUBLIC_METIN.kanit.baslik,
  ];

  it('SG-1: oynatım sürerken sonuç bölümleri bir an bile görünmez', async () => {
    let erkenGorundu = false;
    const gozlemci = new MutationObserver(() => {
      if (screen.queryByText(KURA_PUBLIC_METIN.sonuc.baslik)) erkenGorundu = true;
    });
    gozlemci.observe(document.body, { childList: true, subtree: true });
    await ac({ drawnAt: new Date().toISOString() });

    await screen.findByText(KURA_PUBLIC_METIN.toren.graceBaslik, {}, { timeout: 3000 });
    gozlemci.disconnect();
    // Doğrulama hesaplanırken de bir an bile görünmemeli — sonuç törenden önce açığa çıkmaz.
    expect(erkenGorundu).toBe(false);
    for (const metin of BOLUMLER) expect(screen.queryByText(metin)).not.toBeInTheDocument();
  });

  it('SG-5: oynatım bitince sonuç listesi ve öbür bölümler görünür', async () => {
    await ac({ bitiseKalanMs: 700 });
    // Tören henüz sürüyor; sonra kendiliğinden biter (tuşa basılmaz).
    await screen.findByText(KURA_PUBLIC_METIN.toren.dogrulama.dogrulandi, {}, { timeout: 3000 });
    expect(screen.queryByText(KURA_PUBLIC_METIN.sonuc.baslik)).not.toBeInTheDocument();

    expect(await screen.findByText(KURA_PUBLIC_METIN.sonuc.baslik, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.finalOzet.baslik)).toBeInTheDocument();
    for (const metin of BOLUMLER) expect(screen.getByText(metin)).toBeInTheDocument();
  });

  it('SG-6: baştan oynatılınca sonuç bölümleri yeniden gizlenir', async () => {
    await ac({});
    await screen.findByText(KURA_PUBLIC_METIN.sonuc.baslik, {}, { timeout: 3000 });
    act(() => {
      fireEvent.keyDown(window, { key: 'r' });
    });
    for (const metin of BOLUMLER) expect(screen.queryByText(metin)).not.toBeInTheDocument();
  });

  it('SG-2: duraklatılan tören bitmiş sayılmaz — sonuç bölümleri gizli kalır', async () => {
    await ac({ drawnAt: new Date().toISOString() });
    await screen.findByText(KURA_PUBLIC_METIN.toren.graceBaslik, {}, { timeout: 3000 });
    act(() => {
      fireEvent.keyDown(window, { key: ' ' });
    });
    expect(screen.queryByText(KURA_PUBLIC_METIN.sonuc.baslik)).not.toBeInTheDocument();
  });

  it('SG-3: doğrulama tutmadığı için tören oynatılamazsa sonuç bölümleri görünür', async () => {
    await ac({ drawnAt: new Date().toISOString(), bozukAlan: 'result' });
    expect(await screen.findByText(KURA_PUBLIC_METIN.sonuc.baslik, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.dogrulama.hataAciklama)).toBeInTheDocument();
  });

  it('SG-4: sonuç süzgecine yazılan harf ve boşluk töreni yönetmez', async () => {
    await ac({ drawnAt: new Date(Date.now() - 3_600_000).toISOString() });
    const suzgec = await screen.findByLabelText(
      KURA_PUBLIC_METIN.sonuc.adayNoSuzgecPlaceholder,
      {},
      { timeout: 3000 },
    );
    fireEvent.keyDown(suzgec, { key: 'r' });
    expect(screen.getByText(KURA_PUBLIC_METIN.sonuc.baslik)).toBeInTheDocument();
    // `fireEvent` varsayılan engellenince false döner — boşluk kutuya yazılabilmeli.
    expect(fireEvent.keyDown(suzgec, { key: ' ' })).toBe(true);
  });
});

// ════════════════════════════════════════════════════════════════════
// Sahne — izole bileşen testleri (klavye/reduced-motion/anında-geçiş/hata sınırı)
// ════════════════════════════════════════════════════════════════════

const GRUP_ETIKETLERI = new Map([['g1', '5 Yaş']]);
const SINIF_ADLARI = new Map([['c1', 'Deneme Sınıfı']]);
const DOGRUDAN_ADAYLAR = new Map([['g1', []]]);

function ucAdimliZamanCizelgesi(): CeremonyTimeline {
  return {
    steps: [
      { kind: 'giris', baslangicMs: 0, sureMs: 500 },
      { kind: 'grup_giris', groupKey: 'g1', baslangicMs: 500, sureMs: 500 },
      { kind: 'final_ozet', baslangicMs: 1000, sureMs: 0 },
    ],
    toplamMs: 1000,
  };
}

describe('Sahne — klavye kısayolları (sahne modu)', () => {
  it('Boşluk duraklatır/sürdürür; → sonraki adıma geçer; R baştan başlar', async () => {
    const user = userEvent.setup();
    render(
      <Sahne
        timeline={ucAdimliZamanCizelgesi()}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu
      />,
    );

    // İlk adım (giris) — grace metni görünür.
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.graceBaslik)).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByText('5 Yaş')).toBeInTheDocument();

    await user.keyboard('{r}');
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.graceBaslik)).toBeInTheDocument();
  });

  it('ilk 5 saniyede klavye ipucu görünür (aria-live + köşe kartı), sonra kaybolur', async () => {
    vi.useFakeTimers();
    render(
      <Sahne
        timeline={ucAdimliZamanCizelgesi()}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu
      />,
    );
    expect(screen.getAllByText(KURA_PUBLIC_METIN.toren.klavyeIpucu)).toHaveLength(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_001);
    });
    expect(screen.queryByText(KURA_PUBLIC_METIN.toren.klavyeIpucu)).not.toBeInTheDocument();
    vi.useRealTimers();
  });
});

// Düzeltme turu 1 (kontrolör kararı) — klavye testi GERÇEKTEN Boşluk/S
// basar; duraklatmanın KONUMU DONDURDUĞU (zaman geçse bile adım İLERLEMEZ)
// açıkça ölçülür. `fireEvent` kullanılır — `userEvent` + sahte zamanlayıcı
// kombinasyonu gerçekçi gecikmeler yüzünden test'i asılı bırakabiliyordu
// (bu dosyanın erken bir taslağında gözlemlendi).
describe('Sahne — Boşluk/S klavyesi + duraklatma konum-donması', () => {
  it('Boşluk duraklatır (zaman geçse bile konum DONAR), tekrar Boşluk sürdürür; S sonuca atlar', async () => {
    vi.useFakeTimers();
    render(
      <Sahne
        timeline={ucAdimliZamanCizelgesi()}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu
      />,
    );

    // Başlangıç: `giris` adımı (500ms). 300ms ilerlet — hâlâ `giris`te.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.graceBaslik)).toBeInTheDocument();

    // Boşluk — duraklat.
    act(() => {
      fireEvent.keyDown(window, { key: ' ' });
    });
    // Duraklatılmışken adımın KALANINDAN (200ms) ÇOK DAHA FAZLA (5s) zaman
    // geçse BİLE konum İLERLEMEMELİ — "duraklatma çapayı kaydırarak korur"
    // (B2) demenin, konumu DONDURDUĞUNU kanıtlayan doğrudan ölçüm.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.graceBaslik)).toBeInTheDocument();

    // Boşluk — sürdür; kalan süre + pay kadar ilerlet, sonraki adıma geçmeli.
    act(() => {
      fireEvent.keyDown(window, { key: ' ' });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(screen.getByText('5 Yaş')).toBeInTheDocument();

    // S — sonuca atla.
    act(() => {
      fireEvent.keyDown(window, { key: 's' });
    });
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.finalOzet.baslik)).toBeInTheDocument();

    vi.useRealTimers();
  });
});

describe('Sahne — reduced-motion', () => {
  it('normal modda (sahneModu=false) reduced-motion ile OTOMATİK oynatılmaz — "Sonraki adım" düğmesiyle ilerlenir', async () => {
    matchMediaKur(true);
    const user = userEvent.setup();
    render(
      <Sahne
        timeline={ucAdimliZamanCizelgesi()}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu={false}
      />,
    );
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.graceBaslik)).toBeInTheDocument();
    const sonrakiButon = screen.getByRole('button', { name: KURA_PUBLIC_METIN.toren.sonrakiAdim });
    await user.click(sonrakiButon);
    expect(screen.getByText('5 Yaş')).toBeInTheDocument();
  });

  it('sahne modunda reduced-motion olsa BİLE zamana bağlı otomatik ilerler', async () => {
    vi.useFakeTimers();
    matchMediaKur(true);
    render(
      <Sahne
        timeline={ucAdimliZamanCizelgesi()}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu
      />,
    );
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.graceBaslik)).toBeInTheDocument();
    // "Sonraki adım" düğmesi sahne modunda YOK — kontroller gizli.
    expect(screen.queryByRole('button', { name: KURA_PUBLIC_METIN.toren.sonrakiAdim })).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(screen.getByText('5 Yaş')).toBeInTheDocument();
    vi.useRealTimers();
  });
});

describe('Sahne — ≤50ms adım animasyonsuz anında geçer', () => {
  it('sureMs ≤ 50ms olan bir adım animate-* sınıfı ALMAZ', () => {
    const timeline: CeremonyTimeline = {
      steps: [
        { kind: 'tier_intro', groupKey: 'g1', tierIndex: 0, baslangicMs: 0, sureMs: 1 },
        { kind: 'final_ozet', baslangicMs: 1, sureMs: 0 },
      ],
      toplamMs: 1,
    };
    const { container } = render(
      <Sahne
        timeline={timeline}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu={false}
      />,
    );
    expect(container.querySelector('.animate-kart-ac')).not.toBeInTheDocument();
  });
});

// Düzeltme turu 2 (Y2, kontrolör kararı) — `timeline` KİMLİĞİ değişse bile
// (ör. reconnect sonrası `dogrulamaQuery`nin YENİ ama EŞDEĞER bir
// `engineResult` nesnesiyle yeniden çalışması) sahne BAŞA SARILMAMALI.
describe('Sahne — Y2: timeline kimliği değişince konum korunur (rewind yok)', () => {
  it('timeline referansı değişse bile mevcut konum korunur, GRACE ekranına GERİ SARILMAZ', async () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <Sahne
        timeline={ucAdimliZamanCizelgesi()}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu
      />,
    );

    // giris (500ms) + 600ms ilerlet → grup_giris'e ("5 Yaş") geçmeli.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(screen.getByText('5 Yaş')).toBeInTheDocument();

    // YENİ (ama İÇERİK OLARAK eşdeğer) bir timeline NESNESİ ile yeniden
    // render — reconnect sonrası YENİ bir nesne referansı gelmesini
    // simüle eder. `initialElapsedMs={0}` BİLEREK AYNEN kalır (Y2 fix'i
    // BUNU YOK SAYMALI — yalnız İLK mount'ta kullanılır).
    rerender(
      <Sahne
        timeline={ucAdimliZamanCizelgesi()}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu
      />,
    );

    // Konum KORUNMALI — hâlâ "5 Yaş", GRACE metnine GERİ SARILMADI.
    expect(screen.getByText('5 Yaş')).toBeInTheDocument();
    expect(screen.queryByText(KURA_PUBLIC_METIN.toren.graceBaslik)).not.toBeInTheDocument();

    vi.useRealTimers();
  });
});

// Düzeltme turu 3 (madde 2, kontrolör kararı) — Y2'nin AYNI tetikleyicisi
// (timeline kimliği değişimi) ama BU KEZ DURAKLATILMIŞKEN: düzeltmeden ÖNCE
// duraklatma sonrası geçen GERÇEK süre, rerender'daki "konumu koru" bloğunda
// çapadan (`wallAnchorRef`) YENİDEN türetiliyordu — bu, duraklama SÜRESİNİ
// konuma EKLEYİP izleyiciyi timeline SONUNA fırlatırdı. Düzeltme, duraklatma
// SIRASINDA dondurulmuş `elapsedMs` DURUMUNU doğrudan kullanır.
describe('Sahne — Düzeltme turu 3 (madde 2): duraklatılmışken timeline kimliği değişirse ileri zıplama yok', () => {
  it('duraklat + zaman geçsin + timeline kimliği değişince rerender → konum İLERİ SIÇRAMAZ (dondu)', async () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <Sahne
        timeline={ucAdimliZamanCizelgesi()}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu
      />,
    );

    // giris (500ms) + 700ms ilerlet → grup_giris ortasında ("5 Yaş").
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    expect(screen.getByText('5 Yaş')).toBeInTheDocument();

    // Boşluk — duraklat (konum ~700ms'de donar).
    act(() => {
      fireEvent.keyDown(window, { key: ' ' });
    });

    // Duraklatılmışken UZUN bir süre geçsin — düzeltmeden ÖNCE bu süre,
    // aşağıdaki rerender'da konumu timeline SONUNA fırlatırdı.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });

    // YENİ (ama İÇERİK OLARAK eşdeğer) bir timeline NESNESİ ile yeniden
    // render — Y2 senaryosuyla AYNI tetikleyici, ama BU KEZ duraklatılmışken.
    rerender(
      <Sahne
        timeline={ucAdimliZamanCizelgesi()}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu
      />,
    );

    // Konum DONUK kalmalı — hâlâ "5 Yaş"; `final_ozet`e SIÇRAMADI.
    expect(screen.getByText('5 Yaş')).toBeInTheDocument();
    expect(screen.queryByText(KURA_PUBLIC_METIN.toren.finalOzet.baslik)).not.toBeInTheDocument();

    vi.useRealTimers();
  });
});

// Düzeltme turu 2 (B3 testi tamamlayıcısı, kontrolör kararı) — zaman
// çizelgesinin ORTASINDAKİ çok kısa (1ms) bir adımın GERÇEKTEN render
// edildiğini (atlanmadığını) ölçer — sekme GÖRÜNÜR senaryosunda (B3'ün asıl
// iddiası: "her adım en az bir render alır", visibilitychange kısayolu
// DEVREYE GİRMEZ).
describe('Sahne — B3: zaman çizelgesi ORTASINDAKİ 1ms süreli adım GERÇEKTEN render edilir', () => {
  it('1ms süreli orta adım atlanmadan görünür, sonra bir sonrakine geçer', async () => {
    vi.useFakeTimers();
    const timeline: CeremonyTimeline = {
      steps: [
        { kind: 'giris', baslangicMs: 0, sureMs: 100 },
        { kind: 'grup_giris', groupKey: 'g1', baslangicMs: 100, sureMs: 1 },
        { kind: 'kalan_ozet', groupKey: 'g1', kalanSayisi: 3, baslangicMs: 101, sureMs: 100 },
        { kind: 'final_ozet', baslangicMs: 201, sureMs: 0 },
      ],
      toplamMs: 201,
    };
    render(
      <Sahne
        timeline={timeline}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu
      />,
    );

    // t=100 → 1ms'lik grup_giris adımına TAM OLARAK girilir; İÇERİĞİ
    // GÖZLEMLENEBİLİR olmalı (atlanmış olsaydı burada DOĞRUDAN kalan_ozet
    // görünürdü, grup_giris'in "5 Yaş" metni HİÇ render edilmezdi).
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(screen.getByText('5 Yaş')).toBeInTheDocument();

    // +1ms → kalan_ozet'e geçmeli (1ms'lik adım TAM OLARAK bir render aldı,
    // sonra ilerledi — B3'ün "hiçbir adım atlanmaz" iddiası).
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.kalanOzet(3))).toBeInTheDocument();
    expect(screen.queryByText('5 Yaş')).not.toBeInTheDocument();

    vi.useRealTimers();
  });
});

// Y7-4 (A3) — tören sürerken uygulama kilidi devreye girmesin diye Sahne "etkinlik" olayı yollar:
// hemen ve 30 saniyede bir. Duraklatılınca ya da tören bitince yollamaz.
describe('Sahne — etkinlik olayı (ilkadim-etkinlik)', () => {
  const OLAY = 'ilkadim-etkinlik';
  let sayac: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    vi.useFakeTimers();
    sayac = vi.fn<() => void>();
    window.addEventListener(OLAY, sayac);
  });
  afterEach(() => {
    window.removeEventListener(OLAY, sayac);
  });

  // Adım sınırı olayın ritmini bozmasın diye oynatım birkaç adıma yayılır.
  function uzunZamanCizelgesi(): CeremonyTimeline {
    return {
      steps: [
        { kind: 'giris', baslangicMs: 0, sureMs: 20_000 },
        { kind: 'grup_giris', groupKey: 'g1', baslangicMs: 20_000, sureMs: 180_000 },
        { kind: 'final_ozet', baslangicMs: 200_000, sureMs: 0 },
      ],
      toplamMs: 200_000,
    };
  }

  function ciz() {
    return render(
      <Sahne
        timeline={uzunZamanCizelgesi()}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu
      />,
    );
  }

  async function ilerlet(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }

  it('SE-1: oynatım sürerken 65 saniyede üç kez yollanır (hemen, 30. ve 60. saniye)', async () => {
    ciz();
    expect(sayac).toHaveBeenCalledTimes(1);
    await ilerlet(65_000);
    expect(sayac).toHaveBeenCalledTimes(3);
  });

  it('SE-2: duraklatılınca sonraki 65 saniyede yollanmaz; sürdürülünce hemen yollanır', async () => {
    ciz();
    await ilerlet(10_000);
    act(() => {
      fireEvent.keyDown(window, { key: ' ' });
    });
    sayac.mockClear();
    await ilerlet(65_000);
    expect(sayac).not.toHaveBeenCalled();

    act(() => {
      fireEvent.keyDown(window, { key: ' ' });
    });
    expect(sayac).toHaveBeenCalledTimes(1);
  });

  it('SE-3: oynatım kendiliğinden bitince sonraki 65 saniyede yollanmaz', async () => {
    ciz();
    // Adım geçişi `act` bitince işlenir — her adım sınırı ayrı ilerletilir.
    await ilerlet(20_000);
    await ilerlet(180_000);
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.finalOzet.baslik)).toBeInTheDocument();
    expect(sayac.mock.calls.length).toBeGreaterThan(3);
    sayac.mockClear();
    await ilerlet(65_000);
    expect(sayac).not.toHaveBeenCalled();
  });

  it('SE-4: sayfadan çıkılınca yollanmaz', async () => {
    const { unmount } = ciz();
    unmount();
    sayac.mockClear();
    await ilerlet(65_000);
    expect(sayac).not.toHaveBeenCalled();
  });
});

// Y7-4 (A5) — F11 ipucu yalnız masaüstü programında, klavye ipucunun yanında görünür.
describe('Sahne — tam ekran ipucu', () => {
  const IPUCU = 'F11: tam ekran · Esc: tam ekrandan çık';
  afterEach(() => {
    delete window.ilkadim;
  });

  function ciz() {
    render(
      <Sahne
        timeline={ucAdimliZamanCizelgesi()}
        initialElapsedMs={0}
        grupEtiketleri={GRUP_ETIKETLERI}
        sinifAdlari={SINIF_ADLARI}
        dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
        sahneModu
      />,
    );
  }

  it('SI-1: masaüstü köprüsü varken görünür, klavye ipucuyla birlikte kaybolur', async () => {
    vi.useFakeTimers();
    window.ilkadim = {} as unknown as IlkadimKoprusu;
    ciz();
    expect(screen.getAllByText(IPUCU)).toHaveLength(2);
    expect(screen.getAllByText(KURA_PUBLIC_METIN.toren.klavyeIpucu)).toHaveLength(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_001);
    });
    expect(screen.queryByText(IPUCU)).not.toBeInTheDocument();
  });

  it('SI-2: tarayıcıda (köprü yokken) görünmez', () => {
    ciz();
    expect(screen.getAllByText(KURA_PUBLIC_METIN.toren.klavyeIpucu)).toHaveLength(2);
    expect(screen.queryByText(IPUCU)).not.toBeInTheDocument();
  });
});

describe('Sahne — hata sınırı (ErrorBoundary + statik fallback)', () => {
  it('boş adım dizisiyle Sahne render edilirse (adimKonumu throw eder) SahneHataSiniri statik bildirime düşer', () => {
    const bozukTimeline = { steps: [], toplamMs: 0 } as unknown as CeremonyTimeline;
    render(
      <SahneHataSiniri>
        <Sahne
          timeline={bozukTimeline}
          initialElapsedMs={0}
          grupEtiketleri={GRUP_ETIKETLERI}
          sinifAdlari={SINIF_ADLARI}
          dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
          sahneModu={false}
        />
      </SahneHataSiniri>,
    );
    expect(screen.getByText(KURA_PUBLIC_METIN.toren.hataSiniri.baslik)).toBeInTheDocument();
  });
});
