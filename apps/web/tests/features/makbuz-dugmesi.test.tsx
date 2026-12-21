// apps/web/tests/features/makbuz-dugmesi.test.tsx — G89-D Sonnet-B:
// features/fees/components/makbuz-dugmesi.tsx. fees-adjustment-dialog.test.tsx
// İLE AYNI render kalıbı (QueryClientProvider + gerçek Toaster — toast metni
// EKRANDA doğrulanır, mock'lanmaz). documents/api'nin YALNIZ generateReceiptPdf/
// signGeneratedDocumentView'ı sahtelenir; documentKeys GERÇEK kalır ki
// invalidateQueries testi implementasyonla BİREBİR aynı sorgu anahtarını sınasın.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/documents/api')>();
  return {
    ...actual,
    generateReceiptPdf: vi.fn(),
    signGeneratedDocumentView: vi.fn(),
  };
});

import { generateReceiptPdf, signGeneratedDocumentView, documentKeys } from '../../src/features/documents/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { FEES_METIN } from '../../src/features/fees/messages';
import { MakbuzDugmesi } from '../../src/features/fees/components/makbuz-dugmesi';

const mockedGenerateReceiptPdf = vi.mocked(generateReceiptPdf);
const mockedSignGeneratedDocumentView = vi.mocked(signGeneratedDocumentView);

function renderDugme() {
  const queryClient = createQueryClient();
  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <MakbuzDugmesi
        orgId="org-1"
        childId="child-1"
        paymentId="pay-1"
        ariaEtiket="20.07.2026 tahsilatının makbuzunu indir"
      />
    </QueryClientProvider>,
  );
  return { ...view, invalidateSpy };
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MakbuzDugmesi', () => {
  it('tıklama → generateReceiptPdf SONRA signGeneratedDocumentView (çağrı sırası) → window.open yeni sekmede açar', async () => {
    const cagriSirasi: string[] = [];
    mockedGenerateReceiptPdf.mockImplementation(async () => {
      cagriSirasi.push('generate');
      return { id: 'doc-1', byteSize: 1234, mevcut: false };
    });
    mockedSignGeneratedDocumentView.mockImplementation(async () => {
      cagriSirasi.push('sign');
      return 'https://example.test/doc-1.pdf';
    });
    const openSpy = vi.fn();
    vi.stubGlobal('open', openSpy);
    const user = userEvent.setup();
    renderDugme();

    await user.click(screen.getByTestId('makbuz-pdf'));

    await waitFor(() => expect(mockedSignGeneratedDocumentView).toHaveBeenCalled());
    expect(mockedGenerateReceiptPdf).toHaveBeenCalledWith('org-1', 'pay-1');
    expect(mockedSignGeneratedDocumentView).toHaveBeenCalledWith('org-1', 'doc-1');
    // Çağrı SIRASI — generate BİTMEDEN sign başlamamalı.
    expect(cagriSirasi).toEqual(['generate', 'sign']);
    expect(openSpy).toHaveBeenCalledWith('https://example.test/doc-1.pdf', '_blank', 'noopener,noreferrer');
  });

  it('mevcut: true → "Makbuz zaten üretilmişti" toast\'ı gösterir (mutasyon b bu dalı kaldırırsa KIRMIZI)', async () => {
    mockedGenerateReceiptPdf.mockResolvedValue({ id: 'doc-1', byteSize: 1234, mevcut: true });
    mockedSignGeneratedDocumentView.mockResolvedValue('https://example.test/doc-1.pdf');
    vi.stubGlobal('open', vi.fn());
    const user = userEvent.setup();
    renderDugme();

    await user.click(screen.getByTestId('makbuz-pdf'));

    expect(await screen.findByText(FEES_METIN.makbuz.mevcutBasarili)).toBeInTheDocument();
    expect(screen.queryByText(FEES_METIN.makbuz.basarili)).not.toBeInTheDocument();
  });

  it('mevcut: false → "Makbuz hazır" toast\'ı gösterir', async () => {
    mockedGenerateReceiptPdf.mockResolvedValue({ id: 'doc-2', byteSize: 1234, mevcut: false });
    mockedSignGeneratedDocumentView.mockResolvedValue('https://example.test/doc-2.pdf');
    vi.stubGlobal('open', vi.fn());
    const user = userEvent.setup();
    renderDugme();

    await user.click(screen.getByTestId('makbuz-pdf'));

    expect(await screen.findByText(FEES_METIN.makbuz.basarili)).toBeInTheDocument();
    expect(screen.queryByText(FEES_METIN.makbuz.mevcutBasarili)).not.toBeInTheDocument();
  });

  it('NEGATİF: generateReceiptPdf reddedilirse toast.error gösterir; signGeneratedDocumentView VE window.open HİÇ çağrılmaz', async () => {
    mockedGenerateReceiptPdf.mockRejectedValue(new Error('bulunamadi'));
    const openSpy = vi.fn();
    vi.stubGlobal('open', openSpy);
    const user = userEvent.setup();
    renderDugme();

    await user.click(screen.getByTestId('makbuz-pdf'));

    await screen.findByText(FEES_METIN.hatalar.bulunamadi);
    expect(mockedSignGeneratedDocumentView).not.toHaveBeenCalled();
    expect(openSpy).not.toHaveBeenCalled();
  });

  it('başarıda documentKeys.generated(orgId, childId) invalidasyonu tetiklenir', async () => {
    mockedGenerateReceiptPdf.mockResolvedValue({ id: 'doc-3', byteSize: 1234, mevcut: false });
    mockedSignGeneratedDocumentView.mockResolvedValue('https://example.test/doc-3.pdf');
    vi.stubGlobal('open', vi.fn());
    const user = userEvent.setup();
    const { invalidateSpy } = renderDugme();

    await user.click(screen.getByTestId('makbuz-pdf'));

    await waitFor(() =>
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: documentKeys.generated('org-1', 'child-1') }),
    );
  });
});
