// apps/web/tests/routes/lottery-draw.test.tsx
// /lottery/draw (G41 Kura v2 Görev 15) — durum-bazlı kura kontrol ekranı.
// v1'in TEK-ADIMLI "Kilitle ve Çek" akışı YERİNE dört blok: (1) draft —
// Doğrula/Kilitle; (2) locked — taahhüt kartı + geri sayım + Kilidi Aç/
// Ertele/Töreni Başlat düğme durumları; (3) beacon hata dalları + salon
// paneli set_stage çağrısı; (4) drawn/approved kısa özet.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LotteryRow } from '../../src/features/lottery/api';
import type { CriteriaV2Input } from '@shared/lottery';

if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return { ...actual, fetchClasses: vi.fn().mockResolvedValue([]) };
});
vi.mock('../../src/features/lottery/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/lottery/api')>();
  return {
    ...actual,
    fetchLotteries: vi.fn(),
    fetchApplicationPoolCount: vi.fn(),
    fetchLotterySnapshot: vi.fn(),
    validateLottery: vi.fn(),
    lockLottery: vi.fn(),
    unlockLottery: vi.fn(),
    rescheduleLottery: vi.fn(),
    setStage: vi.fn(),
    drawLottery: vi.fn(),
    saveLottery: vi.fn(),
  };
});
// Y7-4 — sunucu saati sapması Sahne sayfasının durum çağrısından ölçülür.
vi.mock('../../src/features/lottery/sahne/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/lottery/sahne/api')>();
  return { ...actual, fetchKuraStatus: vi.fn() };
});
// G111 Koşu A — kura dönemi varsayılanı okulun cari eğitim yılından türer
// (ayar sorgusu burada sabit bir cari yıla çevrilir: cari 2026-2027 →
// varsayılan dönem 2027-2028).
vi.mock('../../src/features/academic-year/use-cari-yil', () => ({ useCariYil: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { useCariYil, type CariYil } from '../../src/features/academic-year/use-cari-yil';
import {
  fetchLotteries,
  fetchApplicationPoolCount,
  fetchLotterySnapshot,
  validateLottery,
  lockLottery,
  unlockLottery,
  rescheduleLottery,
  setStage,
  drawLottery,
  LotteryLockError,
} from '../../src/features/lottery/api';
import { fetchKuraStatus } from '../../src/features/lottery/sahne/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { TooltipProvider } from '../../src/components/ui/tooltip';
import { LOTTERY_METIN, KILIT_DETAY_ETIKETLERI } from '../../src/features/lottery/messages';
import LotteryDrawPage from '../../src/routes/lottery/draw';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseCariYil = vi.mocked(useCariYil);
const mockedFetchLotteries = vi.mocked(fetchLotteries);
const mockedFetchApplicationPoolCount = vi.mocked(fetchApplicationPoolCount);
const mockedFetchSnapshot = vi.mocked(fetchLotterySnapshot);
const mockedFetchKuraStatus = vi.mocked(fetchKuraStatus);
const mockedValidateLottery = vi.mocked(validateLottery);
const mockedLockLottery = vi.mocked(lockLottery);
const mockedUnlockLottery = vi.mocked(unlockLottery);
const mockedRescheduleLottery = vi.mocked(rescheduleLottery);
const mockedSetStage = vi.mocked(setStage);
const mockedDrawLottery = vi.mocked(drawLottery);

// Eskiden takvim yılından türeyen `defaultApplicationPeriod` çağrısıydı; artık
// sayfanın dönem varsayılanı okulun cari yılı (mockedUseCariYil: 2026-2027) + 1.
const DONEM = '2027-2028';

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
}

function orgValue(partial: Partial<OrganizationContextValue> = {}): OrganizationContextValue {
  const m = membership('owner');
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

const CRITERIA_V2: CriteriaV2Input = {
  version: 2,
  template: 'ozel',
  reference_date: '2027-09-30',
  show_initials: false,
  age_groups: [
    {
      key: 'bes_yas',
      label: '5 Yaş',
      min_months: 57,
      max_months: 71,
      quota: 20,
      reserve_count: 5,
      class_ids: ['11111111-1111-1111-1111-111111111111'],
    },
  ],
  priority_tiers: [['sibling']],
  family_unit: false,
  balance: { gender: false, age: false },
  inclusion_max_per_class: 2,
  class_capacity_max: 20,
};

function lotteryRow(overrides: Partial<LotteryRow> = {}): LotteryRow {
  return {
    id: 'lot-1',
    period: DONEM,
    title: '2027-2028 Asıl Kura',
    quota: 20,
    reserveCount: 5,
    criteria: CRITERIA_V2,
    status: 'draft',
    seedHash: null,
    seed: null,
    resultHash: null,
    verifyCode: null,
    lockedAt: null,
    drawnAt: null,
    approvedAt: null,
    minutesUrl: null,
    createdAt: '2027-01-10T10:00:00Z',
    plannedDate: null,
    ceremonyAt: '2027-09-15T09:00:00Z',
    ceremonyStage: 'bekliyor',
    lockNo: 0,
    unlockCount: 0,
    beaconChain: null,
    beaconRound: null,
    rulesHash: null,
    assignmentHash: null,
    commissionMembers: null,
    ceremonyNotes: null,
    publicUntil: null,
    drawFailedAt: null,
    ...overrides,
  };
}

function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [
      {
        id: 'loc-1',
        organizationId: 'org-1',
        name: 'Merkez',
        code: null,
        city: null,
        district: null,
        address: null,
        phone: null,
        email: null,
        capacity: null,
        isActive: true,
      },
    ],
    activeLocationId: 'loc-1',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function renderPage(queryClient = createQueryClient(), initialPath = '/') {
  const router = createMemoryRouter(
    [
      { path: '/', element: <LotteryDrawPage /> },
      { path: '/lottery/results', element: <div>Sonuçlar Sayfası</div> },
    ],
    { initialEntries: [initialPath] },
  );
  const view = render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={0}>
        <Toaster />
        <RouterProvider router={router} />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return { ...view, router };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'ayar', isPending: false });
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchApplicationPoolCount.mockResolvedValue(0);
  mockedFetchSnapshot.mockResolvedValue(null);
  // `serverNow` ÇAĞRI ANINDA hesaplanır (`mockImplementation`, `mockResolvedValue`
  // DEĞİL) — bazı testler `renderPage()`den ÖNCE `vi.setSystemTime` çağırır;
  // bu mock o testin MOCKLANMIŞ "şu an"ını yansıtmalı (drift ≈ 0 kalsın,
  // mevcut PRECISE geri sayım assertion'larını BOZMASIN).
  mockedFetchKuraStatus.mockImplementation(() =>
    Promise.resolve({
      status: 'locked',
      ceremonyStage: 'bekliyor',
      ceremonyAt: null,
      serverNow: new Date().toISOString(),
      drawnAt: null,
      approvedAt: null,
      lockNo: 0,
      unlockCount: 0,
      eventCount: 0,
      publicUntil: null,
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('LotteryDrawPage — yükleniyor/hata', () => {
  it('kura listesi sorgusu hata verirse mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: LOTTERY_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchLotteries.mockResolvedValue([lotteryRow()]);
    await user.click(tekrarDene);

    await screen.findByText('2027-2028 Asıl Kura');
  });

  it('boş listede "Bu dönemde henüz kura yok" + Kura Oluştur eylemi', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(LOTTERY_METIN.cekim.bos.baslik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: LOTTERY_METIN.cekim.bos.eylem })).toBeInTheDocument();
  });
});

describe('LotteryDrawPage — Blok 1: draft (Doğrula/Kilitle)', () => {
  it('draft kura için Kontrol Paneli "Doğrula" + "Kilitle" düğmelerini gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'draft' })]);
    renderPage();

    await screen.findByText('2027-2028 Asıl Kura');
    expect(screen.getByRole('button', { name: LOTTERY_METIN.cekim.dogrula.buton })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilitle.buton })).toBeInTheDocument();
  });

  // G93-E (Görev B1d, D-2) — PageHeader artık `description` alır.
  it('G93-E — sayfa açıklaması LOTTERY_METIN.cekim.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ status: 'draft' })]);
    renderPage();

    expect(await screen.findByText(LOTTERY_METIN.cekim.aciklama)).toBeInTheDocument();
  });

  it('"Doğrula" → validateLottery çağrılır; hatalar/uyarılar dialogda listelenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'draft' })]);
    mockedValidateLottery.mockResolvedValue({
      gecerli: false,
      hatalar: [{ code: 'havuz_bos' }],
      uyarilar: [{ code: 'referans_gunu_uyari' }],
      gruplar: [{ key: 'bes_yas', count: 18, direct: 2, seCount: 1 }],
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('2027-2028 Asıl Kura');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.dogrula.buton }));

    await waitFor(() => expect(mockedValidateLottery).toHaveBeenCalledWith('org-1', 'lot-1'));
    const dialog = await screen.findByRole('dialog');
    // Düzeltme turu 1 (B10) — gruplar özet tablosu (aday/doğrudan/SE).
    expect(within(dialog).getByText('bes_yas')).toBeInTheDocument();
    expect(within(dialog).getByText(`${LOTTERY_METIN.cekim.dogrula.gruplarKolon.aday}: 18`)).toBeInTheDocument();
    expect(within(dialog).getByText(`${LOTTERY_METIN.cekim.dogrula.gruplarKolon.dogrudan}: 2`)).toBeInTheDocument();
    expect(within(dialog).getByText(`${LOTTERY_METIN.cekim.dogrula.gruplarKolon.se}: 1`)).toBeInTheDocument();
    expect(within(dialog).getByText(LOTTERY_METIN.cekim.dogrula.gecersiz)).toBeInTheDocument();
    expect(within(dialog).getByText(KILIT_DETAY_ETIKETLERI.havuz_bos)).toBeInTheDocument();
    expect(within(dialog).getByText(LOTTERY_METIN.cekim.dogrula.uyarilarBaslik)).toBeInTheDocument();
  });

  it('"Kilitle" → ConfirmDialog geri-dönüşsüzlük metnini gösterir; onayla → lockLottery çağrılır, panel "locked"a geçer', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries
      .mockResolvedValueOnce([lotteryRow({ id: 'lot-1', status: 'draft' })])
      .mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'locked', lockNo: 1 })]);
    mockedFetchApplicationPoolCount.mockResolvedValue(18);
    mockedLockLottery.mockResolvedValue({
      lockNo: 1,
      entryCount: 18,
      payloadHash: 'hash-payload',
      seedHash: 'hash-seed',
      beaconRound: 999,
      verifyCode: 'abc123',
      uyarilar: [],
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('2027-2028 Asıl Kura');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilitle.buton }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(LOTTERY_METIN.cekim.kilitle.aciklama(18))).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilitle.onayla }));

    await waitFor(() => expect(mockedLockLottery).toHaveBeenCalledWith('org-1', 'lot-1', expect.any(String)));
    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    expect(screen.getByText('hash-payload')).toBeInTheDocument();
  });

  // Düzeltme turu 1 (B10, kontrolör kararı) — "Doğrula" ÖNCE çalıştırılmışsa
  // "Kilitle" onayının aday sayısı `poolQuery` (dönemin TÜM 'pending'
  // başvuruları) DEĞİL, `validateLottery`nin `gruplar[].count` TOPLAMINDAN
  // (havuz_disi bu toplama HİÇ GİRMEZ, `g41_kilit_havuz`nin yapısı gereği)
  // gelir — ikisi BİLEREK FARKLI sayılar.
  it('"Doğrula" ÖNCE çalıştırılmışsa "Kilitle" onay sayısı validate gruplar TOPLAMINI gösterir (poolCount DEĞİL)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'draft' })]);
    // poolCount 25 (dönemin TÜM pending başvuruları) — gruplar toplamı
    // (18+5=23) BİLEREK FARKLI, hangisinin kullanıldığını AYIRT ETSİN.
    mockedFetchApplicationPoolCount.mockResolvedValue(25);
    mockedValidateLottery.mockResolvedValue({
      gecerli: true,
      hatalar: [],
      uyarilar: [],
      gruplar: [
        { key: 'bes_yas', count: 18, direct: 1, seCount: 0 },
        { key: 'dort_yas', count: 5, direct: 0, seCount: 0 },
      ],
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('2027-2028 Asıl Kura');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.dogrula.buton }));
    await waitFor(() => expect(mockedValidateLottery).toHaveBeenCalled());
    // Doğrulama dialogunu kapat, Kilitle dialogunu aç. "Kapat" ADI iki
    // düğmede geçer (alt bilgi butonu + Radix'in X ikonu, dialog.tsx'in
    // sabit `aria-label="Kapat"`ı) — footer'daki (İLKİ) hedeflenir.
    const dogrulaDialog = screen.getByRole('dialog');
    await user.click(within(dogrulaDialog).getAllByRole('button', { name: LOTTERY_METIN.cekim.dogrula.kapat })[0]);
    await waitFor(() => expect(screen.queryByText(LOTTERY_METIN.cekim.dogrula.baslik)).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilitle.buton }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(LOTTERY_METIN.cekim.kilitle.aciklama(23))).toBeInTheDocument();
    expect(within(dialog).queryByText(LOTTERY_METIN.cekim.kilitle.aciklama(25))).not.toBeInTheDocument();
  });

  it('lockLottery kilit_dogrulama (LotteryLockError) fırlatırsa dialog KAPANMAZ, hata detayları gösterilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'draft' })]);
    mockedLockLottery.mockRejectedValue(new LotteryLockError('kilit_dogrulama', [{ code: 'yas_grubu_yok' }]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('2027-2028 Asıl Kura');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilitle.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilitle.onayla }));

    await waitFor(() => expect(mockedLockLottery).toHaveBeenCalled());
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(LOTTERY_METIN.cekim.dogrula.hatalarBaslik)).toBeInTheDocument();
  });

  // Düzeltme turu 1 (madde 10, rapor düzeltmesi — ÖNCEKİ raporun "Kilitle
  // için retry testi var" iddiası YANLIŞTI, bu test EKSİKTİ). draw-confirm-
  // dialog.tsx'in `idempotencyKeyRef` mutation-scope deseni: genel (details'sız)
  // bir hatadan SONRA dialog AÇIK kalır (`detay` set edilmez), AYNI onayla
  // düğmesine tekrar basmak AYNI anahtarı taşımalı.
  it('lockLottery genel hatadan SONRA "Evet, Kilitle" tekrar tıklanırsa AYNI Idempotency-Key ile dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'draft' })]);
    mockedLockLottery
      .mockRejectedValueOnce(new Error('yetkisiz'))
      .mockResolvedValueOnce({
        lockNo: 1,
        entryCount: 5,
        payloadHash: 'h1',
        seedHash: 'h2',
        beaconRound: 1,
        verifyCode: 'kod1',
        uyarilar: [],
      });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('2027-2028 Asıl Kura');
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilitle.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilitle.onayla }));
    await waitFor(() => expect(mockedLockLottery).toHaveBeenCalledTimes(1));

    // Genel hata — dialog AÇIK kalır (detay YOK), AYNI düğme tekrar tıklanabilir.
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: LOTTERY_METIN.cekim.kilitle.onayla }));
    await waitFor(() => expect(mockedLockLottery).toHaveBeenCalledTimes(2));

    expect(mockedLockLottery.mock.calls[0][2]).toBe(mockedLockLottery.mock.calls[1][2]);
  });
});

describe('LotteryDrawPage — Blok 2: locked (taahhüt kartı + geri sayım + düğme durumları)', () => {
  // Y7-4 (K-Y7-20) — doğrulama kodu ve eski kura adresi ekranda gösterilmez; satırda kod dolu olsa bile.
  it('taahhüt kartı hash\'leri + kilit no gösterir, doğrulama kodu göstermez; geri sayım render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    // ceremonyAt'ten 3 GÜN önce (>48 saat — geriSayimBicimle "N gün M saat"
    // dalını tetikler; 1-48 saat aralığı "HH:MM" biçimini üretirdi).
    vi.setSystemTime(new Date('2027-09-12T09:00:00Z'));
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({
        id: 'lot-1',
        status: 'locked',
        lockNo: 2,
        seedHash: 'hash-seed',
        rulesHash: 'hash-rules',
        verifyCode: 'kod123',
        ceremonyAt: '2027-09-15T09:00:00Z',
        beaconRound: 999,
      }),
    ]);
    // Düzeltme turu 1 (B5) — snapshot artık {payloadHash,entryCount} döner
    // (sayfa yenilenince "aday sayısı" ARTIK KAYBOLMASIN, kalıcı kaynak).
    mockedFetchSnapshot.mockResolvedValue({ payloadHash: 'hash-payload-snapshot', entryCount: 42 });
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    // Rozet HEM Kontrol Paneli'nde HEM listedeki satırda görünür (ikisi de
    // AYNI durumu doğru yansıtır) — bu yüzden getAllByText.
    expect(screen.getAllByText(LOTTERY_METIN.cekim.durum.locked).length).toBeGreaterThan(0);
    expect(screen.getByText('hash-seed')).toBeInTheDocument();
    expect(screen.getByText('hash-rules')).toBeInTheDocument();
    expect(screen.queryByText(/kod123/)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('hash-payload-snapshot')).toBeInTheDocument());
    // B5 — sayfa yenilendikten SONRA (lastLockResult YOK) bile aday sayısı
    // snapshot'tan gösterilir.
    expect(screen.getByText('42')).toBeInTheDocument();
    // B1 — drand bağlantısı KANONİK zincirle (round NUMARASI da AYRICA
    // `kilit.beaconTuru` dt/dd'sinde görünür, B10 ölü-anahtar temizliği).
    const drandLink = screen.getByRole('link', { name: LOTTERY_METIN.cekim.kilit.beaconBaglanti });
    expect(drandLink).toHaveAttribute(
      'href',
      'https://api.drand.sh/v2/chains/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/rounds/999',
    );
    expect(screen.getByText('999')).toBeInTheDocument();
    // "3 gün 0 saat" — geriSayimBicimle(72 saat).
    expect(screen.getByText('3 gün 0 saat')).toBeInTheDocument();
  });

  it('tek Sahne Modu bağlantısı vardır: /lottery/sahne/<kura kimliği>, ayrı pencerede; kod olmasa da görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'locked', verifyCode: null })]);
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    const sahneBaglantilari = screen
      .getAllByRole('link')
      .filter((a) => /\/(lottery\/sahne|kura)\//.test(a.getAttribute('href') ?? ''));
    expect(sahneBaglantilari).toHaveLength(1);
    const [baglanti] = sahneBaglantilari;
    expect(baglanti).toHaveAccessibleName(LOTTERY_METIN.cekim.kilit.sahneModu);
    expect(baglanti).toHaveAttribute('href', '/lottery/sahne/lot-1');
    expect(baglanti).toHaveAttribute('target', '_blank');
    expect(baglanti).toHaveAttribute('rel', 'noreferrer');
  });

  // Düzeltme turu 1 (B6-ii, kontrolör kararı) — geri sayım YEREL saate değil
  // `fetchKuraStatus`in `server_now`ına göre DRİFT-DÜZELTİLİR.
  // İstemci saati sunucudan 2 SAAT GERİ kalıyor gibi davranılır (`serverNow`
  // yerel `now`dan 2 saat İLERİ) — DÜZELTİLMİŞ geri sayım 2 saat KISA olmalı
  // ("3 gün 0 saat" DEĞİL "2 gün 22 saat").
  it('geri sayım sunucu saatine göre DRIFT-DÜZELTİLİR (yerel saat kayması etkisiz kalmaz)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    vi.setSystemTime(new Date('2027-09-12T09:00:00Z'));
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'locked', ceremonyAt: '2027-09-15T09:00:00Z' }),
    ]);
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'locked',
      ceremonyStage: 'bekliyor',
      ceremonyAt: '2027-09-15T09:00:00Z',
      // Yerel saatten (2027-09-12T09:00:00Z) 2 SAAT İLERİ — istemci saati
      // 2 saat GERİ kalıyormuş gibi.
      serverNow: '2027-09-12T11:00:00Z',
      drawnAt: null,
      approvedAt: null,
      lockNo: 0,
      unlockCount: 0,
      eventCount: 0,
      publicUntil: null,
    });
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await waitFor(() => expect(screen.getByText('2 gün 22 saat')).toBeInTheDocument());
    expect(screen.queryByText('3 gün 0 saat')).not.toBeInTheDocument();
    // Y7-4 — durum, doğrulama koduyla değil kuranın kimliğiyle sorulur.
    expect(mockedFetchKuraStatus).toHaveBeenCalledWith('lot-1');
  });

  // Düzeltme turu 1 (B6-i, kontrolör kararı) — SERT disabled KALDIRILDI:
  // buton saat gelmeden de TIKLANABİLİR (uyarı metni YİNE gösterilir),
  // asıl kapı sunucudadır (`lottery_draw`nin `toren_saati_gelmedi` 409'u).
  it('tören saati GELMEDEN "Töreni Başlat" AÇIKTIR + kalan süre uyarısı gösterilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    vi.setSystemTime(new Date('2027-09-14T09:00:00Z'));
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'locked', ceremonyAt: '2027-09-15T09:00:00Z' }),
    ]);
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    expect(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.buton })).toBeEnabled();
    // 24 saat kaldı — geriSayimBicimle 1-48 saat aralığında "HH:MM" üretir
    // (48'İ AŞMADIĞI için "N gün M saat" dalı TETİKLENMEZ).
    expect(screen.getByText(LOTTERY_METIN.cekim.kilit.toreniBaslat.kalanSure('24:00'))).toBeInTheDocument();
  });

  it('tören saati GELİNCE "Töreni Başlat" etkin kalır (uyarı kaybolur)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    vi.setSystemTime(new Date('2027-09-15T09:00:01Z'));
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'locked', ceremonyAt: '2027-09-15T09:00:00Z' }),
    ]);
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    expect(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.buton })).toBeEnabled();
    expect(screen.queryByText(/kaldı/)).not.toBeInTheDocument();
  });

  it('"Kilidi Aç" → gerekçe seçip onaylayınca unlockLottery çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'locked' })]);
    mockedUnlockLottery.mockResolvedValue({ unlockCount: 1 });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.kilidiAc.buton }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(LOTTERY_METIN.cekim.kilit.kilidiAc.uyari)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('combobox', { name: LOTTERY_METIN.cekim.kilit.kilidiAc.gerekce.etiket }));
    await user.click(
      within(await screen.findByRole('listbox')).getByRole('option', {
        name: LOTTERY_METIN.cekim.kilit.kilidiAc.gerekceSecenekleri.gec_basvuru,
      }),
    );
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.kilidiAc.onayla }));

    await waitFor(() =>
      expect(mockedUnlockLottery).toHaveBeenCalledWith('org-1', 'lot-1', expect.any(String), 'gec_basvuru', ''),
    );
  });

  it('"Ertele" → gerekçe seçmeden onay düğmesi devre dışıdır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'locked' })]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.ertele.buton }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.ertele.onayla })).toBeDisabled();
  });

  // Düzeltme turu 1 (B10, kontrolör kararı) — istemci-taraflı +10 dk kapısı
  // (sunucunun `erteleme_araligi` kapısının ÖN denetimi).
  it('"Ertele" → 10 dakikadan YAKIN bir saat seçilirse onay devre dışı kalır + uyarı gösterilir; 10 dk\'yı GEÇİNCE etkinleşir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    vi.setSystemTime(new Date(2027, 6, 20, 10, 0));
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'locked' })]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.ertele.buton }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByLabelText(LOTTERY_METIN.cekim.kilit.ertele.yeniTarih.etiket));
    await screen.findByRole('grid');
    // "20 Temmuz 2027" MOCKLANMIŞ sistem saatiyle BUGÜN'e denk gelir —
    // react-day-picker'ın tr locale'i bu durumda etikete "Bugün, " ÖNEKİ
    // ekler (date-picker.tsx başlık yorumu) — bu yüzden tam eşleşme DEĞİL.
    await user.click(screen.getByRole('button', { name: /20 Temmuz 2027 Salı/ }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    await user.click(within(dialog).getByRole('combobox', { name: LOTTERY_METIN.cekim.kilit.ertele.gerekce.etiket }));
    await user.click(
      within(await screen.findByRole('listbox')).getByRole('option', {
        name: LOTTERY_METIN.cekim.kilit.ertele.gerekceSecenekleri.diger,
      }),
    );

    const saatAlani = within(dialog).getByLabelText(LOTTERY_METIN.cekim.kilit.ertele.yeniSaat.etiket);
    const onaylaButonu = within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.ertele.onayla });

    // 5 dk sonrası — eşiğin ALTINDA.
    await user.type(saatAlani, '10:05');
    expect(within(dialog).getByText(LOTTERY_METIN.cekim.kilit.ertele.araligiGecersiz)).toBeInTheDocument();
    expect(onaylaButonu).toBeDisabled();

    // 15 dk sonrası — eşiğin ÜSTÜNDE.
    await user.clear(saatAlani);
    await user.type(saatAlani, '10:15');
    expect(within(dialog).queryByText(LOTTERY_METIN.cekim.kilit.ertele.araligiGecersiz)).not.toBeInTheDocument();
    expect(onaylaButonu).toBeEnabled();
  });

  it('"Ertele" → tarih/saat/gerekçe doldurulup onaylanınca rescheduleLottery ISO tarihle çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    vi.setSystemTime(new Date('2027-07-01T00:00:00Z'));
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'locked' })]);
    // lottery-lock-panel-dialogs.tsx'in ceremonyToIso'suyla AYNI YEREL
    // tarih kurma yöntemi (attendance-detail-sheet.tsx saatToIso emsali) —
    // beklenen ISO'yu SABİT bir UTC dizgisiyle DEĞİL, test ortamının KENDİ
    // yerel saat dilimiyle TÜRETİLMİŞ olarak hesaplar (CI/yerel makine
    // saat dilimi ne olursa olsun kırılgan olmasın diye).
    const beklenenIso = new Date(2027, 6, 20, 10, 30).toISOString();
    mockedRescheduleLottery.mockResolvedValue({ ceremonyAt: beklenenIso, beaconRound: 111 });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.ertele.buton }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByLabelText(LOTTERY_METIN.cekim.kilit.ertele.yeniTarih.etiket));
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '20 Temmuz 2027 Salı' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    await user.type(within(dialog).getByLabelText(LOTTERY_METIN.cekim.kilit.ertele.yeniSaat.etiket), '10:30');

    await user.click(within(dialog).getByRole('combobox', { name: LOTTERY_METIN.cekim.kilit.ertele.gerekce.etiket }));
    await user.click(
      within(await screen.findByRole('listbox')).getByRole('option', {
        name: LOTTERY_METIN.cekim.kilit.ertele.gerekceSecenekleri.salon_gecikmesi,
      }),
    );
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.ertele.onayla }));

    await waitFor(() =>
      expect(mockedRescheduleLottery).toHaveBeenCalledWith(
        'org-1',
        'lot-1',
        expect.any(String),
        beklenenIso,
        'salon_gecikmesi',
        '',
      ),
    );
  });

  // Düzeltme turu 1 (madde 10, rapor düzeltmesi) — Unlock/Reschedule
  // dialoglarının `idempotencyKeyRef`i (lottery-lock-panel-dialogs.tsx)
  // YAZIM SIRASINDA `mutationFn` İÇİNDE `crypto.randomUUID()` çağırıyordu
  // (HER tıklamada YENİ anahtar — idempotency garantisini BOZARDI); rapor
  // öncesi persisted-ref'e düzeltildi, bu testler o davranışı KANITLAR.
  it('unlockLottery genel hatadan SONRA tekrar onaylanırsa AYNI Idempotency-Key ile dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'locked' })]);
    mockedUnlockLottery
      .mockRejectedValueOnce(new Error('toren_saati_gecti'))
      .mockResolvedValueOnce({ unlockCount: 1 });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.kilidiAc.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: LOTTERY_METIN.cekim.kilit.kilidiAc.gerekce.etiket }));
    await user.click(
      within(await screen.findByRole('listbox')).getByRole('option', {
        name: LOTTERY_METIN.cekim.kilit.kilidiAc.gerekceSecenekleri.gec_basvuru,
      }),
    );
    const onaylaButonu = within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.kilidiAc.onayla });
    await user.click(onaylaButonu);
    await waitFor(() => expect(mockedUnlockLottery).toHaveBeenCalledTimes(1));

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.kilidiAc.onayla }));
    await waitFor(() => expect(mockedUnlockLottery).toHaveBeenCalledTimes(2));

    expect(mockedUnlockLottery.mock.calls[0][2]).toBe(mockedUnlockLottery.mock.calls[1][2]);
  });

  it('rescheduleLottery genel hatadan SONRA tekrar onaylanırsa AYNI Idempotency-Key ile dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    vi.setSystemTime(new Date('2027-07-01T00:00:00Z'));
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'locked' })]);
    const beklenenIso = new Date(2027, 6, 20, 10, 30).toISOString();
    mockedRescheduleLottery
      .mockRejectedValueOnce(new Error('erteleme_araligi'))
      .mockResolvedValueOnce({ ceremonyAt: beklenenIso, beaconRound: 111 });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.ertele.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByLabelText(LOTTERY_METIN.cekim.kilit.ertele.yeniTarih.etiket));
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '20 Temmuz 2027 Salı' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());
    await user.type(within(dialog).getByLabelText(LOTTERY_METIN.cekim.kilit.ertele.yeniSaat.etiket), '10:30');
    await user.click(within(dialog).getByRole('combobox', { name: LOTTERY_METIN.cekim.kilit.ertele.gerekce.etiket }));
    await user.click(
      within(await screen.findByRole('listbox')).getByRole('option', {
        name: LOTTERY_METIN.cekim.kilit.ertele.gerekceSecenekleri.salon_gecikmesi,
      }),
    );
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.ertele.onayla }));
    await waitFor(() => expect(mockedRescheduleLottery).toHaveBeenCalledTimes(1));

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.ertele.onayla }));
    await waitFor(() => expect(mockedRescheduleLottery).toHaveBeenCalledTimes(2));

    expect(mockedRescheduleLottery.mock.calls[0][2]).toBe(mockedRescheduleLottery.mock.calls[1][2]);
  });
});

describe('LotteryDrawPage — Blok 3: beacon hata dalları + salon paneli', () => {
  it('beacon_erisilemedi hatasında "Yeniden Dene" görünür; AYNI Idempotency-Key ile tekrar dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    // Tören saati geçti ama salon eşiği (10 dk) HENÜZ geçmedi.
    vi.setSystemTime(new Date('2027-09-15T09:01:00Z'));
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'locked', ceremonyAt: '2027-09-15T09:00:00Z' }),
    ]);
    mockedDrawLottery.mockRejectedValue(new Error('beacon_erisilemedi'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.onayla }));

    await waitFor(() => expect(mockedDrawLottery).toHaveBeenCalledTimes(1));
    const yenidenDeneButonu = await within(dialog).findByRole('button', {
      name: LOTTERY_METIN.cekim.kilit.toreniBaslat.yenidenDene,
    });
    await user.click(yenidenDeneButonu);

    await waitFor(() => expect(mockedDrawLottery).toHaveBeenCalledTimes(2));
    const [ilkKey] = mockedDrawLottery.mock.calls[0].slice(2, 3);
    const [ikinciKey] = mockedDrawLottery.mock.calls[1].slice(2, 3);
    expect(ilkKey).toBe(ikinciKey);
  });

  it('salon eşiği (10 dk) GEÇTİYSE beacon hatasında salon paneli OTOMATİK açılır + setStage("salon_girisi") çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    // ceremonyAt + 15 dk — hem tören saati hem salon eşiği geçti.
    vi.setSystemTime(new Date('2027-09-15T09:15:00Z'));
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'locked', ceremonyAt: '2027-09-15T09:00:00Z' }),
    ]);
    mockedDrawLottery.mockRejectedValue(new Error('beacon_erisilemedi'));
    mockedSetStage.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.onayla }));

    await waitFor(() =>
      expect(within(dialog).getByText(LOTTERY_METIN.cekim.kilit.toreniBaslat.salonPaneli.baslik)).toBeInTheDocument(),
    );
    await waitFor(() => expect(mockedSetStage).toHaveBeenCalledWith('org-1', 'lot-1', 'salon_girisi'));
  });

  // Düzeltme turu 1 (madde 9/10) — salon dalının KENDİ formunu doldurup
  // gönderme (entropi + yöntem) — ÖNCEKİ salon testi yalnız PANELİN
  // AÇILDIĞINI doğruluyordu, gönderimi DEĞİL. `drawLottery` AYNI Idempotency-
  // Key ile (başarısız drand denemesinden DEVRALINAN) çağrılmalı.
  it('salon paneli dolup "Devam Et" tıklanınca drawLottery salonEntropy/salonEntropyMethod ile, AYNI anahtarla çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    vi.setSystemTime(new Date('2027-09-15T09:15:00Z'));
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'locked', ceremonyAt: '2027-09-15T09:00:00Z' }),
    ]);
    mockedDrawLottery
      .mockRejectedValueOnce(new Error('beacon_erisilemedi'))
      .mockResolvedValueOnce({
        placed: 1,
        reserve: 0,
        waitlisted: 0,
        verifyCode: 'kod1',
        resultHash: 'h1',
        assignmentHash: 'h2',
        beaconMode: 'salon',
      });
    mockedSetStage.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.onayla }));
    await waitFor(() =>
      expect(within(dialog).getByText(LOTTERY_METIN.cekim.kilit.toreniBaslat.salonPaneli.baslik)).toBeInTheDocument(),
    );

    await user.type(
      within(dialog).getByLabelText(LOTTERY_METIN.cekim.kilit.toreniBaslat.salonPaneli.entropi.etiket),
      '482913',
    );
    await user.click(
      within(dialog).getByRole('combobox', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.salonPaneli.yontem.etiket }),
    );
    await user.click(
      within(await screen.findByRole('listbox')).getByRole('option', {
        name: LOTTERY_METIN.cekim.kilit.toreniBaslat.salonPaneli.yontemSecenekleri.zar,
      }),
    );
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.salonPaneli.devamEt }));

    await waitFor(() => expect(mockedDrawLottery).toHaveBeenCalledTimes(2));
    expect(mockedDrawLottery.mock.calls[1]).toEqual([
      'org-1',
      'lot-1',
      mockedDrawLottery.mock.calls[0][2],
      { salonEntropy: '482913', salonEntropyMethod: 'zar' },
    ]);
  });

  it('gecersiz_payload (entry-kaybı) hatasında çıkış-yolu kutusu Ertele/Kilidi Aç kısayollarını gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    vi.setSystemTime(new Date('2027-09-15T09:01:00Z'));
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'locked', ceremonyAt: '2027-09-15T09:00:00Z' }),
    ]);
    mockedDrawLottery.mockRejectedValue(new Error('gecersiz_payload'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.onayla }));

    expect(await within(dialog).findByText(LOTTERY_METIN.cekim.kilit.toreniBaslat.entryKaybi.baslik)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.entryKaybi.erteleyeGit }));

    // Töreni Başlat dialogu kapanır, Ertele dialogu açılır.
    await waitFor(() => expect(screen.getByText(LOTTERY_METIN.cekim.kilit.ertele.baslik)).toBeInTheDocument());
  });

  it('çekim BAŞARILI olursa sonuç özeti gösterir; kura listesi yeniden yüklenip "drawn" panelini gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    vi.setSystemTime(new Date('2027-09-15T09:01:00Z'));
    mockedFetchLotteries
      .mockResolvedValueOnce([lotteryRow({ id: 'lot-1', status: 'locked', ceremonyAt: '2027-09-15T09:00:00Z' })])
      .mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'drawn', ceremonyAt: '2027-09-15T09:00:00Z' })]);
    mockedDrawLottery.mockResolvedValue({
      placed: 15,
      reserve: 3,
      waitlisted: 2,
      verifyCode: 'kod123',
      resultHash: 'hash-sonuc',
      assignmentHash: 'hash-atama',
      beaconMode: 'drand',
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik);
    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.buton }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: LOTTERY_METIN.cekim.kilit.toreniBaslat.onayla }));

    await waitFor(() => expect(mockedDrawLottery).toHaveBeenCalled());
    expect(await within(dialog).findByText('Asil: 15')).toBeInTheDocument();
    expect(within(dialog).getByText('Yedek: 3')).toBeInTheDocument();
  });
});

describe('LotteryDrawPage — Blok 4: drawn/approved kısa özet', () => {
  it('drawn kura — listede "Sonuçlara Git" linki (doğru href)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'drawn' })]);
    renderPage();

    await screen.findByText('2027-2028 Asıl Kura');
    const linkler = screen.getAllByRole('link', { name: LOTTERY_METIN.cekim.sonuclaraGit });
    expect(linkler[0]).toHaveAttribute('href', `/lottery/results?period=${DONEM}&kuraId=lot-1`);
  });

  it('drawn kura — Kontrol Paneli kartında tek Sahne Modu bağlantısı vardır: /lottery/sahne/<kura kimliği>, ayrı pencerede', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'drawn' })]);
    renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.sonucOzeti.baslik);
    const sahneBaglantilari = screen
      .getAllByRole('link')
      .filter((a) => /\/(lottery\/sahne|kura)\//.test(a.getAttribute('href') ?? ''));
    expect(sahneBaglantilari).toHaveLength(1);
    const [baglanti] = sahneBaglantilari;
    expect(baglanti).toHaveAccessibleName(LOTTERY_METIN.cekim.kilit.sahneModu);
    expect(baglanti).toHaveAttribute('href', '/lottery/sahne/lot-1');
    expect(baglanti).toHaveAttribute('target', '_blank');
    expect(baglanti).toHaveAttribute('rel', 'noreferrer');
  });

  it('approved kura — durum rozeti "Onaylandı"; Kontrol Paneli render EDİLMEZ (yalnız draft/locked/drawn)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'approved', approvedAt: '2027-09-16T00:00:00Z' }),
    ]);
    renderPage();

    await screen.findByText('2027-2028 Asıl Kura');
    expect(screen.getByText(LOTTERY_METIN.cekim.durum.approved)).toBeInTheDocument();
    expect(screen.queryByText(LOTTERY_METIN.cekim.kilit.taahhutBaslik)).not.toBeInTheDocument();
    expect(screen.queryByText(LOTTERY_METIN.cekim.sonucOzeti.baslik)).not.toBeInTheDocument();
    expect(screen.queryAllByRole('link').filter((a) => /\/lottery\/sahne\//.test(a.getAttribute('href') ?? ''))).toHaveLength(0);
  });

  it('durum rozeti Taslak/Kilitli/Çekildi/Onaylandı Türkçe metinle render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-4', title: 'Onaylı Kura', status: 'approved' }),
    ]);
    renderPage();

    await screen.findByText('Onaylı Kura');
    expect(screen.getByText(LOTTERY_METIN.cekim.durum.approved)).toBeInTheDocument();
  });
});

// G58 A3 (D1a) — liste kartındaki "Düzenle" düğmesi. NOT: ilk test, ikinci
// <LotteryFormDialog> örneğinin `lottery` prop'unu düzenleme moduna
// çevirmesine (Sonnet-A'nın lottery-form-dialog.tsx eki) BAĞLIDIR — o ek
// henüz yoksa dialog "Kura Oluştur" başlığıyla açılır ve bu test KIRMIZI
// kalır (bağımlılık notu, rapora yazılır). İkinci ve üçüncü test A'dan
// BAĞIMSIZDIR (yalnız düğmenin varlığını/yokluğunu ölçer).
describe('LotteryDrawPage — Görev A3: liste kartı Düzenle düğmesi', () => {
  it('draft kurada "Düzenle" düğmesi form dialogunu düzenleme modunda açar', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'draft' })]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('2027-2028 Asıl Kura');
    await user.click(await screen.findByRole('button', { name: LOTTERY_METIN.cekim.duzenle }));

    expect(await screen.findByRole('heading', { name: LOTTERY_METIN.cekim.form.baslikDuzenle })).toBeInTheDocument();
  });

  it('v1 satırda (criteria.version yok) "Düzenle" düğmesi YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([
      lotteryRow({ id: 'lot-1', status: 'draft', criteria: { tiers: [['sibling']], tieNote: null } }),
    ]);
    renderPage();

    await screen.findByText('2027-2028 Asıl Kura');
    expect(screen.queryByRole('button', { name: LOTTERY_METIN.cekim.duzenle })).not.toBeInTheDocument();
  });

  it('drawn kurada "Düzenle" düğmesi YOK, "Sonuçlara Git" VAR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([lotteryRow({ id: 'lot-1', status: 'drawn' })]);
    renderPage();

    await screen.findByText('2027-2028 Asıl Kura');
    expect(screen.queryByRole('button', { name: LOTTERY_METIN.cekim.duzenle })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: LOTTERY_METIN.cekim.sonuclaraGit }).length).toBeGreaterThan(0);
  });
});

// G111 Koşu A — dönem seçicisi ve adres çubuğu takvim yılına değil okulun cari
// eğitim yılına bağlıdır (D11 pencere + D15 ayar beklenirken adres yazılmaz).
describe('LotteryDrawPage — dönem varsayılanı (G111 Koşu A)', () => {
  it('dönem seçici seçenekleri cari yıldan türer; iki yıl bayat ayarda takvim dönemi de listede (4 seçenek)', async () => {
    vi.setSystemTime(new Date('2027-04-10T09:00:00Z'));
    mockedUseCariYil.mockReturnValue({ yil: '2024-2025', kaynak: 'ayar', isPending: false });
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('combobox', { name: LOTTERY_METIN.cekim.donemSecici }));
    const listbox = await screen.findByRole('listbox');

    expect(within(listbox).getAllByRole('option').map((secenek) => secenek.textContent)).toEqual([
      '2024-2025',
      '2025-2026',
      '2026-2027',
      '2028-2029',
    ]);
  });

  it('ayar beklenirken URL\'ye dönem yazılmaz; ayar gelince yalnız ayar değeri yazılır (D15)', async () => {
    vi.setSystemTime(new Date('2026-10-17T09:00:00Z'));
    let cari: CariYil = { yil: '2026-2027', kaynak: 'turetilmis', isPending: true };
    mockedUseCariYil.mockImplementation(() => cari);
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchLotteries.mockResolvedValue([]);
    const { router } = renderPage();

    await screen.findByText(LOTTERY_METIN.cekim.bos.baslik);
    expect(router.state.location.search).toBe('');

    cari = { yil: '2027-2028', kaynak: 'ayar', isPending: false };
    await act(async () => {
      await router.navigate('/', { replace: true });
    });

    await waitFor(() => expect(router.state.location.search).toBe('?period=2028-2029'));
  });
});
