// apps/web/tests/features/sozlesme-ozel-hususlar.test.tsx
// G46 Dalga B (Görev B2, spec §6.5) — Ayarlar > Kayıt > Evrak sayfasındaki
// "Sözleşme Ek Maddeleri" kartı (`SozlesmeOzelHususlarKarti`). Kalıp:
// tests/features/hukuki-metin.test.tsx (QueryClientProvider + Toaster +
// `vi.mock(...importOriginal...)`). Yedi senaryo (a-g), plan Görev B2 Adım 4.
//
// NOT — bu dosya `features/settings/components/sozlesme-ozel-hususlar-karti.tsx`
// (Sonnet-A, Görev B1) tüketir. B1 bitmeden bu dosya İTHALAT AŞAMASINDA
// KIRMIZI kalabilir; bu BEKLENEN bir ara durumdur.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ContractTermsRow } from '../../src/features/registration-forms/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';

vi.mock('../../src/features/registration-forms/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/registration-forms/api')>();
  return { ...actual, fetchContractTerms: vi.fn(), saveContractTerms: vi.fn() };
});

import { fetchContractTerms, saveContractTerms } from '../../src/features/registration-forms/api';
import { REGISTRATION_FORMS_METIN } from '../../src/features/registration-forms/messages';
import { SozlesmeOzelHususlarKarti } from '../../src/features/settings/components/sozlesme-ozel-hususlar-karti';

const mockedFetchContractTerms = vi.mocked(fetchContractTerms);
const mockedSaveContractTerms = vi.mocked(saveContractTerms);
const A = REGISTRATION_FORMS_METIN.ayar;
const H = REGISTRATION_FORMS_METIN.hatalar;

function satir(overrides: Partial<ContractTermsRow> = {}): ContractTermsRow {
  return {
    id: 'ct-1',
    surum: 'v1',
    icerik: 'Madde A\nMadde B',
    yayinlandiAt: '2026-09-01T00:00:00.000Z',
    ...overrides,
  };
}

function renderKart(orgId = 'org-1') {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <SozlesmeOzelHususlarKarti orgId={orgId} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('SozlesmeOzelHususlarKarti', () => {
  it('(a) yükleniyor durumunda iskelet gösterir', () => {
    mockedFetchContractTerms.mockReturnValue(new Promise(() => {}));
    const { container } = renderKart();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('(a) hazır durumda aktif sürümü sozlesme-aktif-surum testid\'i altında etiket ve içerikle gösterir', async () => {
    mockedFetchContractTerms.mockResolvedValue([satir({ surum: 'v2', icerik: 'Ek madde metni' })]);
    renderKart();

    const aktif = await screen.findByTestId('sozlesme-aktif-surum');
    expect(aktif).toHaveTextContent('v2');
    expect(aktif).toHaveTextContent('Ek madde metni');
  });

  it('(b) hata: ayar.hata.baslik gösterir; Tekrar dene sonrası liste yeniden çekilir', async () => {
    mockedFetchContractTerms.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderKart();

    await screen.findByText(A.hata.baslik, {}, { timeout: 3000 });
    const oncekiCagriSayisi = mockedFetchContractTerms.mock.calls.length;
    mockedFetchContractTerms.mockResolvedValue([]);
    await user.click(screen.getByRole('button', { name: A.hata.tekrarDene }));

    await waitFor(() => expect(mockedFetchContractTerms.mock.calls.length).toBeGreaterThan(oncekiCagriSayisi));
    await screen.findByText(A.bos.baslik);
  });

  it('(c) boş liste: ayar.bos.baslik gösterir, form yine görünür', async () => {
    mockedFetchContractTerms.mockResolvedValue([]);
    renderKart();

    await screen.findByText(A.bos.baslik);
    expect(screen.getByLabelText(A.form.surum)).toBeInTheDocument();
    expect(screen.getByLabelText(A.form.icerik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: A.form.yayimla })).toBeInTheDocument();
  });

  it('(d) 3 satırlık sürüm geçmişinde sozlesme-surum-gecmisi 2 li içerir (aktif sürüm hariç)', async () => {
    mockedFetchContractTerms.mockResolvedValue([
      satir({ id: 'ct-3', surum: 'v3', yayinlandiAt: '2026-09-10T00:00:00.000Z' }),
      satir({ id: 'ct-2', surum: 'v2', yayinlandiAt: '2026-09-05T00:00:00.000Z' }),
      satir({ id: 'ct-1', surum: 'v1', yayinlandiAt: '2026-09-01T00:00:00.000Z' }),
    ]);
    renderKart();

    const gecmis = await screen.findByTestId('sozlesme-surum-gecmisi');
    expect(within(gecmis).getAllByRole('listitem')).toHaveLength(2);
  });

  it('(e) yayımla: saveContractTerms doğru argümanlarla çağrılır, başarı bildirimi görünür, liste yeniden çekilir', async () => {
    mockedFetchContractTerms.mockResolvedValue([]);
    mockedSaveContractTerms.mockResolvedValue('ct-2');
    const user = userEvent.setup();
    renderKart();

    await screen.findByText(A.bos.baslik);
    const oncekiCagriSayisi = mockedFetchContractTerms.mock.calls.length;
    await user.type(screen.getByLabelText(A.form.surum), 'v2');
    await user.type(screen.getByLabelText(A.form.icerik), 'Yeni ek madde');
    await user.click(screen.getByRole('button', { name: A.form.yayimla }));

    await waitFor(() =>
      expect(mockedSaveContractTerms).toHaveBeenCalledWith({ organizationId: 'org-1', surum: 'v2', icerik: 'Yeni ek madde' }),
    );
    expect(await screen.findByText(A.basari)).toBeInTheDocument();
    await waitFor(() => expect(mockedFetchContractTerms.mock.calls.length).toBeGreaterThan(oncekiCagriSayisi));
  });

  it('(f) saveContractTerms Error(\'surum_mevcut\') ile reddederse hatalar.surumMevcut gösterilir', async () => {
    mockedFetchContractTerms.mockResolvedValue([]);
    mockedSaveContractTerms.mockRejectedValue(new Error('surum_mevcut'));
    const user = userEvent.setup();
    renderKart();

    await screen.findByText(A.bos.baslik);
    await user.type(screen.getByLabelText(A.form.surum), 'v1');
    await user.type(screen.getByLabelText(A.form.icerik), 'Madde');
    await user.click(screen.getByRole('button', { name: A.form.yayimla }));

    // Bileşen bu hatayı İKİ yerde gösterir (toast + alan hatası, plan Adım 6
    // "yalnız surum_mevcut'ta form.setError" notu) — `findAllByText` bu ikisini
    // ayırt etmeden en az birinin varlığını doğrular.
    expect((await screen.findAllByText(H.surumMevcut)).length).toBeGreaterThan(0);
  });

  it('(g) boş sürüm etiketiyle gönderilirse ayar.dogrulama.surumGerekli gösterilir; saveContractTerms ÇAĞRILMAZ', async () => {
    mockedFetchContractTerms.mockResolvedValue([]);
    const user = userEvent.setup();
    renderKart();

    await screen.findByText(A.bos.baslik);
    await user.type(screen.getByLabelText(A.form.icerik), 'Madde');
    await user.click(screen.getByRole('button', { name: A.form.yayimla }));

    expect(await screen.findByText(A.dogrulama.surumGerekli)).toBeInTheDocument();
    expect(mockedSaveContractTerms).not.toHaveBeenCalled();
  });
});
