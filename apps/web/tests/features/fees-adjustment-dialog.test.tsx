// apps/web/tests/features/fees-adjustment-dialog.test.tsx — G89-B:
// features/fees/components/fee-adjustment-dialog.tsx. classes-list.test.tsx
// "C1 — academicYear cari yıl senkronu" İLE AYNI `useCariYil` mock kalıbı +
// QueryClientProvider+Toaster render
// yardımcısı. NEGATİF: `ek_kalem` seçiliyken `hesap` Select'inde `yuzde`
// SEÇİLEMEZ (disabled); `academicYear='her'` seçilince `saveFeeAdjustment`a
// `academicYear: null` gider (boş dize DEĞİL).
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
  return { ...actual, saveFeeAdjustment: vi.fn() };
});

import { useCariYil } from '../../src/features/academic-year/use-cari-yil';
import { saveFeeAdjustment, feeKeys } from '../../src/features/fees/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { FEES_METIN } from '../../src/features/fees/messages';
import { FeeAdjustmentDialog } from '../../src/features/fees/components/fee-adjustment-dialog';

const mockedUseCariYil = vi.mocked(useCariYil);
const mockedSave = vi.mocked(saveFeeAdjustment);
const D = FEES_METIN.duzeltme;

function tanim(overrides: Partial<FeeAdjustment> = {}): FeeAdjustment {
  return {
    id: 'tanim-1',
    childId: 'child-1',
    tur: 'indirim',
    ad: 'Kardeş İndirimi',
    hesap: 'yuzde',
    deger: 10,
    academicYear: null,
    isActive: true,
    note: null,
    ...overrides,
  };
}

function renderDialog({ mevcutTanim }: { mevcutTanim?: FeeAdjustment | null } = {}) {
  const queryClient = createQueryClient();
  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
  const onOpenChange = vi.fn();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <FeeAdjustmentDialog
        open
        onOpenChange={onOpenChange}
        orgId="org-1"
        childId="child-1"
        tanim={mevcutTanim ?? null}
      />
    </QueryClientProvider>,
  );
  return { ...view, onOpenChange, queryClient, invalidateSpy };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'ayar', isPending: false });
});

describe('FeeAdjustmentDialog', () => {
  it('oluşturma modunda başlık "İndirim / Ek Kalem Ekle"dir', async () => {
    renderDialog();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: D.dialog.baslikYeni })).toBeInTheDocument();
  });

  it('düzenleme modunda başlık "Tanımı Düzenle" + mevcut değerler dolu gelir', async () => {
    renderDialog({ mevcutTanim: tanim({ ad: 'Servis Ücreti', hesap: 'tutar', deger: 500, academicYear: '2026-2027' }) });
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByRole('heading', { name: D.dialog.baslikDuzenle })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(D.alanlar.ad.etiket, { exact: false })).toHaveValue('Servis Ücreti');
    expect(within(dialog).getByLabelText(D.alanlar.deger.etiket, { exact: false })).toHaveValue('500');
  });

  // NEGATİF — spec K1: tur='ek_kalem' iken hesap ZORLA 'tutar', 'yuzde'
  // seçeneği SEÇİLEMEZ.
  it('tür "Ek kalem" seçilince hesap "Tutar"a kilitlenir; "Yüzde" seçeneği disabled olur', async () => {
    const user = userEvent.setup();
    renderDialog();
    const dialog = await screen.findByRole('dialog');

    const turSecici = within(dialog).getByRole('combobox', { name: new RegExp(D.alanlar.tur.etiket) });
    await user.click(turSecici);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: D.turEtiketleri.ek_kalem }));

    // hesap Select'i artık "Tutar" değerinde VE devre dışı (kilitli) —
    // kullanıcı disabled trigger'ı açamayacağından "yuzde" HİÇBİR ŞEKİLDE
    // seçilemez (NEGATİF senaryonun kendisi).
    const hesapSecici = within(dialog).getByRole('combobox', { name: new RegExp(D.alanlar.hesap.etiket) });
    expect(hesapSecici).toHaveTextContent(D.hesapEtiketleri.tutar);
    expect(hesapSecici).toBeDisabled();
    expect(within(dialog).getByText(D.dialog.hesapKilitli)).toBeInTheDocument();
  });

  it('düzenlemede tur zaten "ek_kalem" ise "Yüzde" seçeneği listede disabled görünür', async () => {
    renderDialog({ mevcutTanim: tanim({ tur: 'ek_kalem', hesap: 'tutar', ad: 'Yemek', deger: 500 }) });
    const dialog = await screen.findByRole('dialog');

    const hesapSecici = within(dialog).getByRole('combobox', { name: new RegExp(D.alanlar.hesap.etiket) });
    expect(hesapSecici).toBeDisabled();
  });

  it('geçerli gönderimde saveFeeAdjustment doğru payload ile çağrılır; başarı toast + iki invalidateQueries', async () => {
    mockedSave.mockResolvedValue('yeni-id');
    const user = userEvent.setup();
    const { invalidateSpy } = renderDialog();
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(D.alanlar.ad.etiket, { exact: false }), 'Kardeş İndirimi');
    await user.type(within(dialog).getByLabelText(D.alanlar.deger.etiket, { exact: false }), '10');
    await user.click(within(dialog).getByRole('button', { name: D.kaydet }));

    await waitFor(() =>
      expect(mockedSave).toHaveBeenCalledWith(
        'org-1',
        'child-1',
        expect.objectContaining({
          tur: 'indirim',
          ad: 'Kardeş İndirimi',
          hesap: 'yuzde',
          deger: 10,
          feeAdjustmentId: null,
        }),
      ),
    );
    expect(await screen.findByText(D.basariliOlustur)).toBeInTheDocument();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: feeKeys.adjustments('org-1', 'child-1') });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: feeKeys.childFees('org-1', 'child-1') });
  });

  it('düzenlemede saveFeeAdjustment feeAdjustmentId=tanim.id ile çağrılır; başarı mesajı "Tanım güncellendi."', async () => {
    mockedSave.mockResolvedValue('tanim-1');
    const user = userEvent.setup();
    renderDialog({ mevcutTanim: tanim() });
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: D.kaydet }));

    await waitFor(() =>
      expect(mockedSave).toHaveBeenCalledWith(
        'org-1',
        'child-1',
        expect.objectContaining({ feeAdjustmentId: 'tanim-1' }),
      ),
    );
    expect(await screen.findByText(D.basariliGuncelle)).toBeInTheDocument();
  });

  // NEGATİF — "her" sentinel'i submit'te `null`e çevrilir (boş dize DEĞİL,
  // Radix Select boş dize sentineli YASAK — G66 dersi).
  it('"Her yıl" seçilince saveFeeAdjustment academicYear:null alır', async () => {
    mockedSave.mockResolvedValue('yeni-id');
    const user = userEvent.setup();
    renderDialog();
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(D.alanlar.ad.etiket, { exact: false }), 'Test');
    await user.type(within(dialog).getByLabelText(D.alanlar.deger.etiket, { exact: false }), '5');

    const yilSecici = within(dialog).getByRole('combobox', { name: new RegExp(D.alanlar.academicYear.etiket) });
    await user.click(yilSecici);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: D.herYil }));

    await user.click(within(dialog).getByRole('button', { name: D.kaydet }));

    await waitFor(() =>
      expect(mockedSave).toHaveBeenCalledWith(
        'org-1',
        'child-1',
        expect.objectContaining({ academicYear: null }),
      ),
    );
  });

  // POZİTİF — G89-B-1: cari yıldan FARKLI bir yıl taşıyan tanım düzenlemeye
  // açılınca Select tetikleyicisinde BOŞ görünmemeli, hem tetikleyicide hem
  // seçenek listesinde mevcut yıl görünmeli (Opus orta bulgusu).
  it('düzenleme modunda tanımın eğitim yılı seçeneklerde ve tetikleyicide görünür', async () => {
    const user = userEvent.setup();
    renderDialog({ mevcutTanim: tanim({ academicYear: '2025-2026' }) });
    const dialog = await screen.findByRole('dialog');

    const yilSecici = within(dialog).getByRole('combobox', { name: new RegExp(D.alanlar.academicYear.etiket) });
    expect(yilSecici).toHaveTextContent('2025-2026');

    await user.click(yilSecici);
    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getByRole('option', { name: '2025-2026' })).toBeInTheDocument();
  });

  // NEGATİF — yeni tanım modunda seçenekler yalnız "Her yıl" + cari yıl;
  // başka bir yıl listede YOKTUR.
  it('yeni tanım modunda eğitim yılı seçenekleri yalnız "Her yıl" + cari yıldır', async () => {
    const user = userEvent.setup();
    renderDialog();
    const dialog = await screen.findByRole('dialog');

    const yilSecici = within(dialog).getByRole('combobox', { name: new RegExp(D.alanlar.academicYear.etiket) });
    await user.click(yilSecici);
    const listbox = await screen.findByRole('listbox');

    expect(within(listbox).queryByRole('option', { name: '2025-2026' })).toBeNull();
    expect(within(listbox).getAllByRole('option')).toHaveLength(2);
  });

  it('sunucu hatası (yetkisiz) mapFeeError metnini toast olarak gösterir', async () => {
    mockedSave.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderDialog();
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(D.alanlar.ad.etiket, { exact: false }), 'Test');
    await user.type(within(dialog).getByLabelText(D.alanlar.deger.etiket, { exact: false }), '5');
    await user.click(within(dialog).getByRole('button', { name: D.kaydet }));

    expect(await screen.findByText(FEES_METIN.hatalar.yetkisiz)).toBeInTheDocument();
  });
});
