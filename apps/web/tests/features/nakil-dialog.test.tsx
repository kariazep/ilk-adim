// apps/web/tests/features/nakil-dialog.test.tsx
// NakilDialog (G20 Faz 4C) — çocuk detayının "Nakil et" diyaloğu. Kalıp:
// tests/routes/settings-locations.test.tsx (useLocations mock + api'nin
// importOriginal ile kısmi mock'u). Router GEREKMEZ (bileşen navigasyon
// yapmaz) — yalnız QueryClientProvider + yerel <Toaster/>.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { LocationContextValue } from '../../src/hooks/use-locations';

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

vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/locations/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/locations/api')>();
  return {
    ...actual,
    fetchChildLocationId: vi.fn(),
    transferChild: vi.fn(),
  };
});

import { useLocations } from '../../src/hooks/use-locations';
import { fetchChildLocationId, transferChild } from '../../src/features/locations/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { LOCATIONS_METIN } from '../../src/features/locations/messages';
import { NakilDialog } from '../../src/features/locations/components/nakil-dialog';

const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchChildLocationId = vi.mocked(fetchChildLocationId);
const mockedTransferChild = vi.mocked(transferChild);

function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [
      { id: 'loc-1', organizationId: 'org-1', name: 'Merkez Kampüs', code: null, city: null, district: null, address: null, phone: null, email: null, capacity: null, isActive: true },
      { id: 'loc-2', organizationId: 'org-1', name: 'Bahçelievler Kampüs', code: null, city: null, district: null, address: null, phone: null, email: null, capacity: null, isActive: true },
      { id: 'loc-3', organizationId: 'org-1', name: 'Eski Şube', code: null, city: null, district: null, address: null, phone: null, email: null, capacity: null, isActive: false },
    ],
    activeLocationId: 'all',
    canSelectAll: true,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function renderDialog(queryClient = createQueryClient(), open = true) {
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <NakilDialog open={open} onOpenChange={vi.fn()} orgId="org-1" childId="child-1" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchChildLocationId.mockResolvedValue('loc-1');
});

describe('NakilDialog', () => {
  it('açılışta uyarı metni ve başlık görünür', async () => {
    renderDialog();

    expect(await screen.findByText(LOCATIONS_METIN.nakil.baslik)).toBeInTheDocument();
    expect(screen.getByText(LOCATIONS_METIN.nakil.uyari)).toBeInTheDocument();
  });

  it('hedef listesi yalnız AKTİF kampüsleri VE çocuğun mevcut kampüsünü (loc-1) HARİÇ gösterir', async () => {
    const user = userEvent.setup();
    renderDialog();

    const trigger = await screen.findByRole('combobox', { name: LOCATIONS_METIN.nakil.hedefEtiket });
    await user.click(trigger);

    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getByText('Bahçelievler Kampüs')).toBeInTheDocument();
    expect(within(listbox).queryByText('Merkez Kampüs')).not.toBeInTheDocument(); // mevcut kampüs
    expect(within(listbox).queryByText('Eski Şube')).not.toBeInTheDocument(); // pasif
  });

  it('hedef seçilip onaylayınca transferChild(childId, targetId) çağrılır + başarı toast\'ı "Nakledildi"', async () => {
    mockedTransferChild.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderDialog();

    const trigger = await screen.findByRole('combobox', { name: LOCATIONS_METIN.nakil.hedefEtiket });
    await user.click(trigger);
    await user.click(await screen.findByText('Bahçelievler Kampüs'));
    await user.click(screen.getByRole('button', { name: LOCATIONS_METIN.nakil.onayla }));

    await waitFor(() => expect(mockedTransferChild).toHaveBeenCalledWith('child-1', 'loc-2'));
    await screen.findByText(LOCATIONS_METIN.nakil.basarili);
  });

  it('hedef seçilmeden onay butonu disabled kalır', async () => {
    renderDialog();

    await screen.findByRole('combobox', { name: LOCATIONS_METIN.nakil.hedefEtiket });
    expect(screen.getByRole('button', { name: LOCATIONS_METIN.nakil.onayla })).toBeDisabled();
  });

  it('yetkisiz hatası Türkçe toast gösterir', async () => {
    mockedTransferChild.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderDialog();

    const trigger = await screen.findByRole('combobox', { name: LOCATIONS_METIN.nakil.hedefEtiket });
    await user.click(trigger);
    await user.click(await screen.findByText('Bahçelievler Kampüs'));
    await user.click(screen.getByRole('button', { name: LOCATIONS_METIN.nakil.onayla }));

    await screen.findByText('Bu kampüs için yetkiniz yok.');
  });

  it('gecersiz_girdi hatası Türkçe toast gösterir', async () => {
    mockedTransferChild.mockRejectedValue(new Error('gecersiz_girdi'));
    const user = userEvent.setup();
    renderDialog();

    const trigger = await screen.findByRole('combobox', { name: LOCATIONS_METIN.nakil.hedefEtiket });
    await user.click(trigger);
    await user.click(await screen.findByText('Bahçelievler Kampüs'));
    await user.click(screen.getByRole('button', { name: LOCATIONS_METIN.nakil.onayla }));

    await screen.findByText('Seçtiğiniz kampüs geçerli değil. Kampüsün aktif olduğundan emin olun.');
  });

  // transfer_child RPC'si idempotent (aynı hedefe ikinci çağrı no-op) —
  // dialog için bu, ikinci başarılı çağrının da AYNI "Nakledildi" toast'ını
  // ve HİÇBİR hata fırlatmadan başarıyla kapanmayı görmesi demektir (RPC'nin
  // kendi idempotency garantisi, DB seviyesinde 50_nakil_rpc.sql'de kanıtlı;
  // burada yalnız istemcinin bu başarı yanıtını NORMAL AKIŞ gibi ele aldığı
  // doğrulanır — özel bir "zaten nakledildi" dalı YOK).
  it('idempotent ikinci çağrı da (RPC hata fırlatmaz) başarı toast\'ı gösterir', async () => {
    mockedTransferChild.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderDialog();

    const trigger = await screen.findByRole('combobox', { name: LOCATIONS_METIN.nakil.hedefEtiket });
    await user.click(trigger);
    await user.click(await screen.findByText('Bahçelievler Kampüs'));
    await user.click(screen.getByRole('button', { name: LOCATIONS_METIN.nakil.onayla }));

    await waitFor(() => expect(mockedTransferChild).toHaveBeenCalledTimes(1));
    await screen.findByText(LOCATIONS_METIN.nakil.basarili);
  });
});
