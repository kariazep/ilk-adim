// apps/web/tests/features/uretilen-belgeler.test.tsx — G89-D.
// `features/documents/components/uretilen-belgeler.tsx` bekçisi.
// fee-adjustments-karti.test.tsx İLE AYNI QueryClientProvider+Toaster+
// importOriginal kısmi-mock kalıbı. `documentKeys` GERÇEK kalır (dosya-içi
// anahtar testinde ayrıca sınanır — bkz. documents-api.test.ts).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { URETILEN_BELGE_ETIKET } from '@shared/documents';
import type { GeneratedDocument } from '../../src/features/documents/api';

vi.mock('../../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/documents/api')>();
  return { ...actual, fetchGeneratedDocuments: vi.fn(), signGeneratedDocumentView: vi.fn() };
});

import { fetchGeneratedDocuments, signGeneratedDocumentView } from '../../src/features/documents/api';
import { DOCUMENTS_METIN, formatEvrakTarihiKisa } from '../../src/features/documents/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { UretilenBelgeler, UretilenBelgeListesi } from '../../src/features/documents/components/uretilen-belgeler';

const mockedFetch = vi.mocked(fetchGeneratedDocuments);
const mockedSign = vi.mocked(signGeneratedDocumentView);
const U = DOCUMENTS_METIN.uretilen;

function belge(overrides: Partial<GeneratedDocument> = {}): GeneratedDocument {
  return {
    id: 'belge-1',
    childId: 'child-1',
    tur: 'veli-sozlesmesi',
    paymentId: null,
    surum: 'v1',
    byteSize: 245000,
    createdAt: '2026-09-12T10:00:00Z',
    ...overrides,
  };
}

function renderKart() {
  const queryClient = createQueryClient();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <UretilenBelgeler orgId="org-1" childId="child-1" />
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('open', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// (1)-(3)(7) dört durum + data-testid sarmalayıcısı DÖRT durumda da DOM'da.
describe('UretilenBelgeler — dört durum + e2e çapası', () => {
  it('yükleniyor: iskelet gösterir; sarmalayıcı DOM\'da', async () => {
    mockedFetch.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderKart();

    expect(await screen.findByTestId('uretilen-belgeler')).toBeInTheDocument();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata: mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener; sarmalayıcı DOM\'da', async () => {
    // createQueryClient varsayılanı retry:1 — kalıcı red (mockRejectedValue,
    // Once DEĞİL) sorgunun isError'a düşmesi için gerekli.
    mockedFetch.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderKart();

    expect(await screen.findByTestId('uretilen-belgeler')).toBeInTheDocument();
    const tekrarDene = await screen.findByRole('button', { name: U.hata.tekrarDene }, { timeout: 3000 });
    expect(screen.getByText(U.hata.baslik)).toBeInTheDocument();

    mockedFetch.mockResolvedValue([]);
    await user.click(tekrarDene);

    expect(await screen.findByText(U.bos.baslik)).toBeInTheDocument();
  });

  it('boş: "Henüz üretilen belge yok" gösterir; sarmalayıcı DOM\'da', async () => {
    mockedFetch.mockResolvedValue([]);
    renderKart();

    expect(await screen.findByTestId('uretilen-belgeler')).toBeInTheDocument();
    expect(await screen.findByText(U.bos.baslik)).toBeInTheDocument();
  });

  it('liste: tür etiketi + boyut gösterir; sarmalayıcı DOM\'da', async () => {
    mockedFetch.mockResolvedValue([belge()]);
    renderKart();

    expect(await screen.findByTestId('uretilen-belgeler')).toBeInTheDocument();
    expect(await screen.findByText(URETILEN_BELGE_ETIKET['veli-sozlesmesi'])).toBeInTheDocument();
    expect(screen.getByText(U.boyut(Math.round(245000 / 1024)))).toBeInTheDocument();
  });
});

// (5) Y5-6 — üreten hesabın adı gösterilmez; tarih ve tür durur.
describe('UretilenBelgeler — üreten adı (5)', () => {
  it('"Üreten" metni YOK; tür etiketi ve tarih satırı durur', async () => {
    mockedFetch.mockResolvedValue([belge()]);
    renderKart();

    expect(await screen.findByText(URETILEN_BELGE_ETIKET['veli-sozlesmesi'])).toBeInTheDocument();
    expect(screen.getByText(formatEvrakTarihiKisa(new Date('2026-09-12T10:00:00Z')))).toBeInTheDocument();
    expect(screen.queryByText(/Üreten/)).not.toBeInTheDocument();
  });
});

// (6) İndir tıklanınca signGeneratedDocumentView(orgId, id) + window.open.
describe('UretilenBelgeler — İndir (6)', () => {
  it('İndir tıklanınca signGeneratedDocumentView çağrılır ve window.open(url, "_blank", "noopener,noreferrer") ile açılır', async () => {
    mockedFetch.mockResolvedValue([belge({ id: 'belge-9' })]);
    mockedSign.mockResolvedValue('https://imzali-url');
    const user = userEvent.setup();
    renderKart();

    const etiket = URETILEN_BELGE_ETIKET['veli-sozlesmesi'];
    await screen.findByText(etiket);
    await user.click(screen.getByRole('button', { name: U.indirAria(etiket) }));

    expect(mockedSign).toHaveBeenCalledWith('org-1', 'belge-9');
    expect(window.open).toHaveBeenCalledWith('https://imzali-url', '_blank', 'noopener,noreferrer');
  });

  it('signGeneratedDocumentView reddedilirse toast.error gösterir, window.open ÇAĞRILMAZ', async () => {
    mockedFetch.mockResolvedValue([belge({ id: 'belge-9' })]);
    mockedSign.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderKart();

    const etiket = URETILEN_BELGE_ETIKET['veli-sozlesmesi'];
    await screen.findByText(etiket);
    await user.click(screen.getByRole('button', { name: U.indirAria(etiket) }));

    expect(await screen.findByText(DOCUMENTS_METIN.hatalar.yetkisiz)).toBeInTheDocument();
    expect(window.open).not.toHaveBeenCalled();
  });
});

// UretilenBelgeListesi (SAF) — showcase'in de tükettiği bileşen.
describe('UretilenBelgeListesi (SAF)', () => {
  it('useQuery YOK — yalnız prop\'tan render eder; onIndir callback\'i doğru id ile çağrılır', async () => {
    const onIndir = vi.fn();
    const user = userEvent.setup();
    render(
      <UretilenBelgeListesi
        belgeler={[belge({ id: 'belge-5' }), belge({ id: 'belge-6', tur: 'tahsilat-makbuzu' })]}
        onIndir={onIndir}
      />,
    );

    expect(screen.getByText(URETILEN_BELGE_ETIKET['veli-sozlesmesi'])).toBeInTheDocument();
    expect(screen.getByText(URETILEN_BELGE_ETIKET['tahsilat-makbuzu'])).toBeInTheDocument();
    expect(screen.queryByText(/Üreten/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: U.indirAria(URETILEN_BELGE_ETIKET['veli-sozlesmesi']) }));
    expect(onIndir).toHaveBeenCalledWith('belge-5');
  });
});
