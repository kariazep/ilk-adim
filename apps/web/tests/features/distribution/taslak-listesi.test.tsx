// apps/web/tests/features/distribution/taslak-listesi.test.tsx — G66 Dalga
// D-1 (Sonnet-B; görsel tur T-5): uygulanmış (status='applied') satırda
// "Uygulandı" rozeti + "Kopya olarak aç" düğme metni, draft satırın
// DEĞİŞMEDİĞİ, "Aç"/"Kopya olarak aç" düğmesinin `onAc(taslak)`ı çağırdığı.
// G88 Dalga C (Sonnet-B; görev kartı ADIM 13) genişlemesi — bileşen artık
// `useOrganization` + `useQueryClient`/`useMutation` kullandığından render
// `QueryClientProvider` ile sarılır; `use-organization` tamamen, `distribution/
// api` YALNIZ `fetchDistributionRoster` taklit edilir (importOriginal —
// `mapDistributionError` gibi diğer export'lar GERÇEK kalır). Karşılaştırma
// eylemi YENİ testlerle eklenir; mevcut 5 testin beklentileri GEVŞETİLMEDİ.
// Y4-7: paylaşım eylemi kalktı; yokluğu tek testle ölçülür.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { TaslakListesi } from '../../../src/features/distribution/components/taslak-listesi';
import { DISTRIBUTION_METIN } from '../../../src/features/distribution/messages';
import { createQueryClient } from '../../../src/lib/query';
import { Toaster } from '../../../src/components/ui/toast';
import type { DistributionDraft, DistributionDraftResult } from '../../../src/features/distribution/api';
import type { OrganizationContextValue, Membership } from '../../../src/hooks/use-organization';

vi.mock('../../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../../src/features/distribution/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/distribution/api')>();
  return {
    ...actual,
    fetchDistributionRoster: vi.fn(),
  };
});

import { useOrganization } from '../../../src/hooks/use-organization';
import { fetchDistributionRoster } from '../../../src/features/distribution/api';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchDistributionRoster = vi.mocked(fetchDistributionRoster);

function taslak(overrides: Partial<DistributionDraft> = {}): DistributionDraft {
  return {
    id: 'draft-1',
    title: 'Eylül Yerleşimi',
    period: '2026-2027',
    status: 'draft',
    seed: 'a'.repeat(64),
    resultHash: 'b'.repeat(64),
    updatedAt: '2026-01-01T00:00:00Z',
    appliedAt: null,
    criteria: null,
    result: null,
    ...overrides,
  };
}

function sonuc(): DistributionDraftResult {
  return { yerlesen: [{ childId: 'child-1', classId: 'class-1' }] };
}

function membership(): Membership {
  return {
    organizationId: 'org-1',
    role: 'owner',
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
}

function orgValue(): OrganizationContextValue {
  const m = membership();
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  };
}

const M = DISTRIBUTION_METIN.taslakListesi;

function renderListesi(taslaklar: DistributionDraft[], onAc: (taslak: DistributionDraft) => void = vi.fn()) {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <TaslakListesi taslaklar={taslaklar} yukleniyor={false} onAc={onAc} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
});

describe('TaslakListesi', () => {
  it('1) status="applied" satırda "Uygulandı" rozeti VE düğme metni "Kopya olarak aç"', () => {
    const applied = taslak({ status: 'applied', appliedAt: '2026-01-02T00:00:00Z' });
    renderListesi([applied]);

    expect(screen.getByText(M.uygulandi)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: M.kopyaOlarakAc })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: M.ac })).not.toBeInTheDocument();
  });

  it('2) status="draft" satırda rozet YOK ve düğme metni "Aç" (değişmemiş)', () => {
    const draft = taslak({ status: 'draft' });
    renderListesi([draft]);

    expect(screen.queryByText(M.uygulandi)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: M.ac })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: M.kopyaOlarakAc })).not.toBeInTheDocument();
  });

  it('3) düğme tıklanınca onAc(taslak) doğru taslakla çağrılır (draft satırı)', async () => {
    const user = userEvent.setup();
    const onAc = vi.fn();
    const draft = taslak({ id: 'draft-77' });
    renderListesi([draft], onAc);

    await user.click(screen.getByRole('button', { name: M.ac }));

    expect(onAc).toHaveBeenCalledTimes(1);
    expect(onAc).toHaveBeenCalledWith(draft);
  });

  it('4) düğme tıklanınca onAc(taslak) doğru taslakla çağrılır (applied satırı — "Kopya olarak aç")', async () => {
    const user = userEvent.setup();
    const onAc = vi.fn();
    const applied = taslak({ id: 'draft-88', status: 'applied' });
    renderListesi([applied], onAc);

    await user.click(screen.getByRole('button', { name: M.kopyaOlarakAc }));

    expect(onAc).toHaveBeenCalledTimes(1);
    expect(onAc).toHaveBeenCalledWith(applied);
  });

  it('5) draft VE applied karışık listede yalnız applied satırda rozet görünür', () => {
    const draft = taslak({ id: 'd-1', title: 'Taslak A', status: 'draft' });
    const applied = taslak({ id: 'd-2', title: 'Taslak B', status: 'applied' });
    renderListesi([draft, applied]);

    expect(screen.getAllByText(M.uygulandi)).toHaveLength(1);
    expect(screen.getByRole('button', { name: M.ac })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: M.kopyaOlarakAc })).toBeInTheDocument();
  });

  // ── Y4-7 — "Öğretmenlerle paylaş" tamamen kalktı (kullanıcı ön kararı) ──

  it('6) draft satırında paylaş / paylaşımı kaldır düğmesi ve "Paylaşıldı" rozeti YOK; satırda yalnız "Aç" düğmesi', () => {
    const draft = taslak({ status: 'draft' });
    renderListesi([draft]);

    expect(screen.queryByRole('button', { name: /paylaş/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Paylaşıldı/)).not.toBeInTheDocument();
    const satir = screen.getByRole('listitem');
    expect(within(satir).getAllByRole('button').map((dugme) => dugme.textContent)).toEqual([M.ac]);
  });

  // ── G88 Dalga C — karşılaştırma (ADIM 13) ─────────────────────────────

  it('11) "Karşılaştır" düğmesi taslaklar boşken render edilmez', () => {
    renderListesi([]);
    expect(screen.queryByRole('button', { name: M.karsilastir })).not.toBeInTheDocument();
  });

  it('12) taslaklar doluyken ama 2 seçim/ikisinin de sonucu yokken "Karşılaştır" disabled', () => {
    const taslaklar = [taslak({ id: 't-1', result: sonuc() }), taslak({ id: 't-2', result: null })];
    renderListesi(taslaklar);

    expect(screen.getByRole('button', { name: M.karsilastir })).toBeDisabled();
  });

  it('13) üç taslakta iki kutu seçilince üçüncü Checkbox disabled olur', async () => {
    const user = userEvent.setup();
    const taslaklar = [
      taslak({ id: 't-1', title: 'Taslak 1', result: sonuc() }),
      taslak({ id: 't-2', title: 'Taslak 2', result: sonuc() }),
      taslak({ id: 't-3', title: 'Taslak 3', result: sonuc() }),
    ];
    renderListesi(taslaklar);

    const kutular = screen.getAllByRole('checkbox', { name: M.karsilastirSec });
    expect(kutular).toHaveLength(3);
    await user.click(kutular[0]!);
    await user.click(kutular[1]!);

    expect(kutular[2]).toBeDisabled();
  });

  it('14) iki seçili + result dolu iken "Karşılaştır" tıklanınca dialog açılır (role="dialog" + karsilastir.baslik)', async () => {
    mockedFetchDistributionRoster.mockResolvedValue({ cocuklar: [], siniflar: [] });
    const user = userEvent.setup();
    const taslaklar = [
      taslak({ id: 't-1', title: 'Taslak 1', result: sonuc() }),
      taslak({ id: 't-2', title: 'Taslak 2', result: sonuc() }),
    ];
    renderListesi(taslaklar);

    const kutular = screen.getAllByRole('checkbox', { name: M.karsilastirSec });
    await user.click(kutular[0]!);
    await user.click(kutular[1]!);
    expect(screen.getByRole('button', { name: M.karsilastir })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: M.karsilastir }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(DISTRIBUTION_METIN.karsilastir.baslik)).toBeInTheDocument();
  });
});
