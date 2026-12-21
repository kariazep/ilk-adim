// apps/web/tests/features/classes/telefon-listesi-modal.test.tsx
// Y4-5b F5 — sınıf telefon listesi penceresi. Telefon kişisel veridir: Veliler dışa aktarmasının
// kuralı aynen uygulanır — yazdırmadan ÖNCE dışa aktarma kaydı (paket `veliler`), kayıt
// reddedilirse window.print ÇAĞRILMAZ ve Veliler ekranının hata iletisi gösterilir. Yazdırma alanı
// (G19 / F8) yalnız pencere açıkken ve "Yazdır / PDF" anında DOM'dadır; bu yüzden "DOM'da mı"
// sorusu window.print sahtesinin İÇİNDEN sorulur (tests/print-alanlari.test.tsx kalıbı).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../../src/features/classes/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/classes/api')>()),
  fetchSinifTelefonListesi: vi.fn(),
}));
vi.mock('../../../src/features/data-export/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/data-export/api')>()),
  logOrganizationExport: vi.fn(),
}));

import { fetchSinifTelefonListesi } from '../../../src/features/classes/api';
import { logOrganizationExport } from '../../../src/features/data-export/api';
import { TelefonListesiModal } from '../../../src/features/classes/components/telefon-listesi-modal';
import { CLASSES_METIN } from '../../../src/features/classes/messages';
import { veliHataMetni } from '../../../src/features/guardians/disa-aktarim';
import { createQueryClient } from '../../../src/lib/query';
import { Toaster } from '../../../src/components/ui/toast';

const mockedFetch = vi.mocked(fetchSinifTelefonListesi);
const mockedLog = vi.mocked(logOrganizationExport);
const M = CLASSES_METIN.telefonListesi;

const SATIRLAR = [
  { ogrenci: 'Çağla Demir', veliAdi: 'Ayşe Demir', telefon: '5550000002' },
  { ogrenci: 'Çağla Demir', veliAdi: 'Mehmet Demir', telefon: '5550000003' },
];

function renderModal(open = true) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <Toaster />
      <TelefonListesiModal
        open={open}
        onOpenChange={vi.fn()}
        orgId="org-1"
        classId="class-1"
        sinifAdi="Papatya"
        okulAdi="Yıldız Anaokulu"
        logoUrl={null}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockedFetch.mockReset();
  mockedFetch.mockResolvedValue(SATIRLAR);
  mockedLog.mockReset();
  mockedLog.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TelefonListesiModal', () => {
  it('önizlemede iki velili çocuk iki satır; telefon maskelenmez', async () => {
    renderModal();

    const onizleme = await screen.findByTestId('telefon-listesi-onizleme');
    const alan = within(onizleme);
    expect(await alan.findByText('Ayşe Demir')).toBeInTheDocument();
    expect(alan.getByText('Mehmet Demir')).toBeInTheDocument();
    expect(alan.getAllByText('Çağla Demir')).toHaveLength(2);
    expect(alan.getByText('5550000002')).toBeInTheDocument();
    expect(mockedFetch).toHaveBeenCalledWith('org-1', 'class-1');
  });

  it('pencere açıkken yazdırma alanı DOM\'da yok ("Yazdır / PDF"e basılmadan)', async () => {
    renderModal();

    await screen.findByText('Ayşe Demir');
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('kapalı pencerede sorgu atılmaz, yazdırma alanı yok', () => {
    renderModal(false);

    expect(mockedFetch).not.toHaveBeenCalled();
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('"Yazdır / PDF": önce dışa aktarma kaydı (paket veliler), SONRA window.print; alan yalnız o an DOM\'da', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getByText('Yıldız Anaokulu')).toBeInTheDocument();
      expect(alan.getByText(M.belgeAdi)).toBeInTheDocument();
      expect(alan.getByText('Mehmet Demir')).toBeInTheDocument();
      expect(alan.getByText('5550000003')).toBeInTheDocument();
    });
    const user = userEvent.setup();
    renderModal();

    await screen.findByText('Ayşe Demir');
    await user.click(screen.getByRole('button', { name: M.yazdir }));

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    expect(mockedLog).toHaveBeenCalledTimes(1);
    expect(mockedLog).toHaveBeenCalledWith({
      organizationId: 'org-1',
      paketler: ['veliler'],
      hassas: { tckn: false, saglik: false },
    });
    expect(mockedLog.mock.invocationCallOrder[0]).toBeLessThan(printSpy.mock.invocationCallOrder[0]);
    await waitFor(() => expect(document.querySelector('[data-print-area]')).toBeNull());
  });

  it('kayıt reddedilirse window.print çağrılmaz, alan açılmaz, Veliler ekranının hata iletisi çıkar', async () => {
    mockedLog.mockRejectedValueOnce(new Error('ornek_hata'));
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderModal();

    await screen.findByText('Ayşe Demir');
    await user.click(screen.getByRole('button', { name: M.yazdir }));

    expect(await screen.findByText(veliHataMetni(new Error('ornek_hata')))).toBeInTheDocument();
    expect(printSpy).not.toHaveBeenCalled();
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('liste boşken boş durum iletisi; "Yazdır / PDF" kapalı', async () => {
    mockedFetch.mockResolvedValue([]);
    renderModal();

    expect(await screen.findByText(M.bos)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: M.yazdir })).toBeDisabled();
  });

  it('sorgu hata verirse hata iletisi ve "Tekrar dene"', async () => {
    mockedFetch.mockRejectedValue(new Error('boom'));
    renderModal();

    // createQueryClient bir kez yeniden dener (retry 1) — hata dalı bekleme süresinden sonra gelir.
    expect(await screen.findByText(M.hata, undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: M.tekrarDene })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: M.yazdir })).toBeDisabled();
  });
});
