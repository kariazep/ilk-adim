// apps/web/tests/features/fees-adjustments-karti.test.tsx — G89-B:
// features/fees/components/fee-adjustments-karti.tsx (FeeAdjustmentListesi
// SAF bileşen + FeeAdjustmentsKarti sorgulu kart). nakil-dialog.test.tsx İLE
// AYNI QueryClientProvider+Toaster+importOriginal kısmi-mock kalıbı.
// 4 durum (yükleniyor/hata/boş/dolu) + Ekle/Düzenle/Sil eylemleri.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { FeeAdjustment } from '../../src/features/fees/api';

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

vi.mock('../../src/features/academic-year/use-cari-yil', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/features/academic-year/use-cari-yil')>()),
  useCariYil: vi.fn(),
}));
vi.mock('../../src/features/fees/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/fees/api')>();
  return {
    ...actual,
    fetchFeeAdjustments: vi.fn(),
    deleteFeeAdjustment: vi.fn(),
  };
});

import { useCariYil } from '../../src/features/academic-year/use-cari-yil';
import { fetchFeeAdjustments, deleteFeeAdjustment } from '../../src/features/fees/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { FEES_METIN } from '../../src/features/fees/messages';
import { FeeAdjustmentListesi, FeeAdjustmentsKarti } from '../../src/features/fees/components/fee-adjustments-karti';

const mockedUseCariYil = vi.mocked(useCariYil);
const mockedFetch = vi.mocked(fetchFeeAdjustments);
const mockedDelete = vi.mocked(deleteFeeAdjustment);
const D = FEES_METIN.duzeltme;

function tanim(overrides: Partial<FeeAdjustment> = {}): FeeAdjustment {
  return {
    id: 'tanim-1',
    childId: 'child-1',
    tur: 'indirim',
    ad: 'Kardeş İndirimi',
    hesap: 'yuzde',
    deger: 10,
    academicYear: '2026-2027',
    isActive: true,
    note: null,
    ...overrides,
  };
}

function renderKart() {
  const queryClient = createQueryClient();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <FeeAdjustmentsKarti orgId="org-1" childId="child-1" />
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'ayar', isPending: false });
});

describe('FeeAdjustmentListesi (SAF)', () => {
  it('satır: tür accent pill + ad + %değer/tutar + yıl/"Her yıl" + pasif rozeti', () => {
    render(
      <FeeAdjustmentListesi
        tanimlar={[
          tanim({ id: 't1', tur: 'indirim', hesap: 'yuzde', deger: 10, academicYear: null }),
          tanim({ id: 't2', tur: 'ek_kalem', ad: 'Servis', hesap: 'tutar', deger: 500, isActive: false }),
        ]}
        onDuzenle={vi.fn()}
        onSil={vi.fn()}
      />,
    );

    expect(screen.getByText(D.turEtiketleri.indirim)).toBeInTheDocument();
    expect(screen.getByText('%10')).toBeInTheDocument();
    expect(screen.getByText(D.herYil)).toBeInTheDocument();
    expect(screen.getByText('Servis')).toBeInTheDocument();
    expect(screen.getByText('₺500,00')).toBeInTheDocument();
    expect(screen.getByText(D.kart.pasif)).toBeInTheDocument();
  });

  it('Düzenle/Sil tıklanınca ilgili callback tanımla çağrılır', async () => {
    const user = userEvent.setup();
    const onDuzenle = vi.fn();
    const onSil = vi.fn();
    const t = tanim();
    render(<FeeAdjustmentListesi tanimlar={[t]} onDuzenle={onDuzenle} onSil={onSil} />);

    await user.click(screen.getByRole('button', { name: D.kart.duzenleAria(t.ad) }));
    expect(onDuzenle).toHaveBeenCalledWith(t);
    await user.click(screen.getByRole('button', { name: D.kart.silAria(t.ad) }));
    expect(onSil).toHaveBeenCalledWith(t);
  });
});

describe('FeeAdjustmentsKarti — 4 durum', () => {
  it('yükleniyor: iskelet gösterir', async () => {
    mockedFetch.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderKart();
    expect(await screen.findByText(D.baslik)).toBeInTheDocument();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata: mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    // createQueryClient varsayılanı retry:1 — İLK deneme VE retry İKİSİ DE
    // reddetmeli ki sorgu isError'a düşsün (children-detail.test.tsx'teki
    // AYNI kalıp: mockRejectedValueOnce DEĞİL, kalıcı mockRejectedValue).
    mockedFetch.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderKart();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: FEES_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );
    expect(screen.getByText(D.kart.hata.baslik)).toBeInTheDocument();

    mockedFetch.mockResolvedValue([]);
    await user.click(tekrarDene);

    expect(await screen.findByText(D.bos.baslik)).toBeInTheDocument();
  });

  it('boş: "Henüz indirim/ek kalem tanımı yok" gösterir', async () => {
    mockedFetch.mockResolvedValue([]);
    renderKart();
    expect(await screen.findByText(D.bos.baslik)).toBeInTheDocument();
  });

  it('dolu: liste render edilir', async () => {
    mockedFetch.mockResolvedValue([tanim()]);
    renderKart();
    expect(await screen.findByText('Kardeş İndirimi')).toBeInTheDocument();
  });
});

describe('FeeAdjustmentsKarti — eylemler', () => {
  it('"Ekle" tıklanınca oluşturma modunda dialog açılır', async () => {
    mockedFetch.mockResolvedValue([]);
    const user = userEvent.setup();
    renderKart();

    await user.click(await screen.findByRole('button', { name: D.ekle }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: D.dialog.baslikYeni })).toBeInTheDocument();
  });

  it('"Düzenle" tıklanınca düzenleme modunda dialog açılır (ad alanı dolu)', async () => {
    const t = tanim({ ad: 'Yemek Ücreti' });
    mockedFetch.mockResolvedValue([t]);
    const user = userEvent.setup();
    renderKart();

    await user.click(await screen.findByRole('button', { name: D.kart.duzenleAria(t.ad) }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: D.dialog.baslikDuzenle })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(D.alanlar.ad.etiket, { exact: false })).toHaveValue('Yemek Ücreti');
  });

  it('"Sil" → ConfirmDialog onayında deleteFeeAdjustment çağrılır + başarı toast', async () => {
    const t = tanim();
    mockedFetch.mockResolvedValue([t]);
    mockedDelete.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderKart();

    await user.click(await screen.findByRole('button', { name: D.kart.silAria(t.ad) }));
    const confirmDialog = await screen.findByRole('dialog');
    await user.click(within(confirmDialog).getByRole('button', { name: D.kart.silOnay.onayla }));

    await waitFor(() => expect(mockedDelete).toHaveBeenCalledWith('org-1', 'tanim-1'));
    expect(await screen.findByText(D.basariliSil)).toBeInTheDocument();
  });
});
