// apps/web/tests/features/fees-invoice-items-dialog.test.tsx
// InvoiceItemsDialog (G89-B, K11-b) — fatura satırının "Kalemleri düzenle"
// dialogu. Kalıp: nakil-dialog.test.tsx (importOriginal kısmi mock + yerel
// <Toaster/>, router GEREKMEZ — bileşen navigasyon yapmaz).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';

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

vi.mock('../../src/features/fees/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/fees/api')>();
  return { ...actual, updateInvoiceItems: vi.fn() };
});

import { updateInvoiceItems, feeKeys, type InvoiceItem, type InvoiceRow } from '../../src/features/fees/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { FEES_METIN } from '../../src/features/fees/messages';
import { InvoiceItemsDialog } from '../../src/features/fees/components/invoice-items-dialog';

const mockedUpdateInvoiceItems = vi.mocked(updateInvoiceItems);

const BOS_FILTRE = { status: null, classId: null, month: null };

function kalem(overrides: Partial<InvoiceItem> = {}): InvoiceItem {
  return { id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000, feeAdjustmentId: null, ...overrides };
}

function fatura(overrides: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id: 'inv-1',
    childId: 'child-1',
    childFirstName: 'Elif',
    childLastName: 'Demir',
    classId: 'class-1',
    feePlanName: 'Tam Gün',
    dueDate: '2026-08-01',
    amount: 5000,
    paidTotal: 0,
    status: 'pending',
    note: null,
    ...overrides,
  };
}

function renderDialog(invoice: InvoiceRow | null, queryClient = createQueryClient()) {
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <InvoiceItemsDialog
        key={invoice?.id ?? 'closed'}
        open={invoice !== null}
        onOpenChange={vi.fn()}
        orgId="org-1"
        invoice={invoice}
        filters={BOS_FILTRE}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('InvoiceItemsDialog', () => {
  it('kalemli faturada mevcut satırları gösterir; kalemsiz faturada ortukKalemler ile tek aidat satırı türetir', async () => {
    renderDialog(
      fatura({
        kalemler: [
          kalem({ id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000 }),
          kalem({ id: 'item-2', sira: 2, tur: 'ek_kalem', ad: 'Servis', tutar: 500 }),
        ],
      }),
    );

    expect(await screen.findByRole('heading', { name: FEES_METIN.kalemDialog.baslik })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: FEES_METIN.kalemDialog.satirAdAria(1) })).toHaveValue('Tam Gün');
    expect(screen.getByRole('textbox', { name: FEES_METIN.kalemDialog.satirAdAria(2) })).toHaveValue('Servis');
  });

  it('kalemsiz (eski) faturada tek örtük aidat satırı (ortukKalemler) gösterilir', async () => {
    renderDialog(fatura({ feePlanName: 'Yarım Gün', amount: 3000, kalemler: undefined }));

    const adAlani = await screen.findByRole('textbox', { name: FEES_METIN.kalemDialog.satirAdAria(1) });
    expect(adAlani).toHaveValue('Yarım Gün');
    expect(screen.getByRole('textbox', { name: FEES_METIN.kalemDialog.satirTutarAria(1) })).toHaveValue('3.000,00');
  });

  // NEGATİF — aidat türündeki SON kalem silinemez (ADIM 4 kuralı).
  it('NEGATİF: tek aidat kalemi varken Sil butonu disabled + title', async () => {
    renderDialog(fatura({ kalemler: [kalem({ id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000 })] }));

    const silButonu = await screen.findByRole('button', { name: FEES_METIN.kalemDialog.satirSilAria(1) });
    expect(silButonu).toBeDisabled();
    expect(silButonu).toHaveAttribute('title', FEES_METIN.kalemDialog.aidatSilinemez);
  });

  it('iki aidat kalemi varken HER İKİSİ de silinebilir (yalnız SON kalan aidat kilitlenir)', async () => {
    const user = userEvent.setup();
    renderDialog(
      fatura({
        kalemler: [
          kalem({ id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000 }),
          kalem({ id: 'item-2', sira: 2, tur: 'aidat', ad: 'İkinci Aidat', tutar: 1000 }),
        ],
      }),
    );

    const silButonu1 = await screen.findByRole('button', { name: FEES_METIN.kalemDialog.satirSilAria(1) });
    expect(silButonu1).toBeEnabled();
    await user.click(silButonu1);

    // Tek aidat kaldı — kalan (şimdi 1. sırada) satır artık kilitli.
    const kalanSilButonu = await screen.findByRole('button', { name: FEES_METIN.kalemDialog.satirSilAria(1) });
    expect(kalanSilButonu).toBeDisabled();
  });

  // NEGATİF — 21. satır eklenemez (ADIM 4 kuralı, 20 kalem üst sınırı).
  it('NEGATİF: 20 kalemde "Kalem Ekle" disabled; tıklansa da 21. satır EKLENMEZ', async () => {
    const yirmiKalem: InvoiceItem[] = [
      kalem({ id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000 }),
      ...Array.from({ length: 19 }, (_, i) =>
        kalem({ id: `item-ek-${i}`, sira: i + 2, tur: 'ek_kalem', ad: `Ek ${i}`, tutar: 10 }),
      ),
    ];
    expect(yirmiKalem).toHaveLength(20);
    const user = userEvent.setup();
    renderDialog(fatura({ kalemler: yirmiKalem }));

    const ekleButonu = await screen.findByRole('button', { name: FEES_METIN.kalemler.ekle });
    expect(ekleButonu).toBeDisabled();
    await user.click(ekleButonu);
    expect(screen.queryByRole('textbox', { name: FEES_METIN.kalemDialog.satirAdAria(21) })).not.toBeInTheDocument();
    expect(screen.getAllByRole('textbox', { name: /kalemin adı/ })).toHaveLength(20);
  });

  it('19 kalemde "Kalem Ekle" etkin; tıklanınca 20. satır eklenir', async () => {
    const ondokuzKalem: InvoiceItem[] = [
      kalem({ id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000 }),
      ...Array.from({ length: 18 }, (_, i) =>
        kalem({ id: `item-ek-${i}`, sira: i + 2, tur: 'ek_kalem', ad: `Ek ${i}`, tutar: 10 }),
      ),
    ];
    expect(ondokuzKalem).toHaveLength(19);
    const user = userEvent.setup();
    renderDialog(fatura({ kalemler: ondokuzKalem }));

    const ekleButonu = await screen.findByRole('button', { name: FEES_METIN.kalemler.ekle });
    expect(ekleButonu).toBeEnabled();
    await user.click(ekleButonu);
    expect(await screen.findByRole('textbox', { name: FEES_METIN.kalemDialog.satirAdAria(20) })).toBeInTheDocument();
  });

  it('canlı toplam kalemToplam ile hesaplanır ve tutar değiştikçe güncellenir', async () => {
    const user = userEvent.setup();
    renderDialog(
      fatura({
        kalemler: [
          kalem({ id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000 }),
          kalem({ id: 'item-2', sira: 2, tur: 'ek_kalem', ad: 'Servis', tutar: 500 }),
        ],
      }),
    );

    // 5000 + 500 = 5500.
    expect(await screen.findByText('₺5.500,00')).toBeInTheDocument();

    const tutarAlani = screen.getByRole('textbox', { name: FEES_METIN.kalemDialog.satirTutarAria(2) });
    await user.clear(tutarAlani);
    await user.type(tutarAlani, '800');

    // 5000 + 800 = 5800.
    await waitFor(() => expect(screen.getByText('₺5.800,00')).toBeInTheDocument());
  });

  it('Kaydet → updateInvoiceItems doğru payload ile çağrılır + başarı toast + invalidation', async () => {
    mockedUpdateInvoiceItems.mockResolvedValue({ amount: 5000 });
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderDialog(
      fatura({ kalemler: [kalem({ id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000 })] }),
      queryClient,
    );

    await user.click(await screen.findByRole('button', { name: FEES_METIN.kalemler.kaydet }));

    await waitFor(() =>
      expect(mockedUpdateInvoiceItems).toHaveBeenCalledWith('org-1', 'inv-1', [
        { tur: 'aidat', ad: 'Tam Gün', tutar: 5000 },
      ]),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: feeKeys.invoices('org-1', BOS_FILTRE, null) });
    await screen.findByText(FEES_METIN.kalemler.basarili);
  });

  // Tutar alanı metin girişidir (inputMode decimal): Türkçe biçim ("5.000" =
  // beş bin) Kaydet'te @shared/sayi ile ayrıştırılır; boş ya da geçersiz tutar
  // sessizce 0 OLMAZ — satır içi hata gösterilir ve mutation çağrılmaz.
  it('tutara Türkçe binlik biçimi ("5.000") yazılıp Kaydet → updateInvoiceItems beş bin ile çağrılır', async () => {
    mockedUpdateInvoiceItems.mockResolvedValue({ amount: 5000 });
    const user = userEvent.setup();
    renderDialog(fatura({ kalemler: [kalem({ id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 3000 })] }));

    const tutarAlani = await screen.findByRole('textbox', { name: FEES_METIN.kalemDialog.satirTutarAria(1) });
    await user.clear(tutarAlani);
    await user.type(tutarAlani, '5.000');
    await user.click(screen.getByRole('button', { name: FEES_METIN.kalemler.kaydet }));

    await waitFor(() =>
      expect(mockedUpdateInvoiceItems).toHaveBeenCalledWith('org-1', 'inv-1', [
        { tur: 'aidat', ad: 'Tam Gün', tutar: 5000 },
      ]),
    );
  });

  // G114-A2 (F4) — kayıtlı tutar Türkçe biçimle ön-doldurulur ("1.250,50"); alan
  // @shared/sayi ile aynı değeri geri okur, kullanıcı DEĞİŞTİRMEDEN Kaydet'e
  // bassa da payload kayıtlı tutarla birebir aynıdır (eskiden ham "1250.5" yazılırdı).
  it('kayıtlı tutar Türkçe biçimle ön-doldurulur ("1.250,50") ve değiştirilmeden Kaydet → aynı tutar (1250.5) gider', async () => {
    mockedUpdateInvoiceItems.mockResolvedValue({ amount: 1250.5 });
    const user = userEvent.setup();
    renderDialog(fatura({ kalemler: [kalem({ id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 1250.5 })] }));

    const tutarAlani = await screen.findByRole('textbox', { name: FEES_METIN.kalemDialog.satirTutarAria(1) });
    expect(tutarAlani).toHaveValue('1.250,50');
    await user.click(screen.getByRole('button', { name: FEES_METIN.kalemler.kaydet }));

    await waitFor(() =>
      expect(mockedUpdateInvoiceItems).toHaveBeenCalledWith('org-1', 'inv-1', [
        { tur: 'aidat', ad: 'Tam Gün', tutar: 1250.5 },
      ]),
    );
  });

  // NEGATİF — boş tutar sessizce 0 yapılmaz: satır içi hata + mutation YOK.
  it('NEGATİF: boş tutar → satır içi role=alert hata ve aria-invalid, updateInvoiceItems ÇAĞRILMAZ', async () => {
    const user = userEvent.setup();
    renderDialog(fatura({ kalemler: [kalem({ id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 3000 })] }));

    const tutarAlani = await screen.findByRole('textbox', { name: FEES_METIN.kalemDialog.satirTutarAria(1) });
    await user.clear(tutarAlani);
    await user.click(screen.getByRole('button', { name: FEES_METIN.kalemler.kaydet }));

    const hata = await screen.findByText(FEES_METIN.kalemDialog.tutarHata);
    expect(hata).toHaveAttribute('role', 'alert');
    expect(tutarAlani).toHaveAttribute('aria-invalid', 'true');
    expect(tutarAlani).toHaveAttribute('aria-describedby', hata.id);
    expect(mockedUpdateInvoiceItems).not.toHaveBeenCalled();

    // Düzeltmeye başlanınca hata satırı kalkar (eski hata yeni girdiyi suçlamaz).
    await user.type(tutarAlani, '1');
    expect(screen.queryByText(FEES_METIN.kalemDialog.tutarHata)).not.toBeInTheDocument();
    expect(tutarAlani).not.toHaveAttribute('aria-invalid');
  });

  it('duzenlenemez hatası mapFeeError mesajı olarak toast gösterir', async () => {
    mockedUpdateInvoiceItems.mockRejectedValue(new Error('duzenlenemez'));
    const user = userEvent.setup();
    renderDialog(fatura({ kalemler: [kalem({ id: 'item-1', sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000 })] }));

    await user.click(await screen.findByRole('button', { name: FEES_METIN.kalemler.kaydet }));

    await screen.findByText(FEES_METIN.hatalar.duzenlenemez);
  });
});
