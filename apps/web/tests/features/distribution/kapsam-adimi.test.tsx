// apps/web/tests/features/distribution/kapsam-adimi.test.tsx — G66 Dalga C
// Görev C (Sonnet-A). `KapsamAdimi` (adım 1) SAF bir bileşendir (hook/context
// YOK) — provider gerekmez, yalnız prop + `vi.fn()` callback'leri.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KapsamAdimi, type KapsamAdimiProps } from '../../../src/features/distribution/components/kapsam-adimi';
import { DISTRIBUTION_METIN } from '../../../src/features/distribution/messages';
import type { DagitimSecimi, DagitimKurallar, DagitimSinif } from '../../../src/features/distribution/tipler';

// nakil-dialog.test.tsx İLE AYNI polyfill — jsdom Radix Select/Pointer
// Events API'lerini (hasPointerCapture/setPointerCapture/scrollIntoView)
// tanımaz; userEvent.click(trigger) bunlar YOKSA fırlar.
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

const SINIF_A: DagitimSinif = {
  classId: 'c1',
  ad: 'Kelebekler',
  kapasite: 15,
  yasGrubu: '3-4 yaş',
  mevcut: 10,
  academicYear: '2026-2027',
  locationId: 'loc1',
  shift: null,
};

const SINIF_B: DagitimSinif = {
  classId: 'c2',
  ad: 'Papatyalar',
  kapasite: null,
  yasGrubu: null,
  mevcut: 5,
  academicYear: '2026-2027',
  locationId: 'loc1',
  shift: 'sabah',
};

function baseSecim(overrides: Partial<DagitimSecimi> = {}): DagitimSecimi {
  return { academicYear: '2026-2027', locationId: null, mod: 'sinifsizlar', classIds: [], ...overrides };
}

function baseKurallar(overrides: Partial<DagitimKurallar> = {}): DagitimKurallar {
  return { cinsiyet: true, yas: true, kardes: true, ozelEgitimTavan: null, ...overrides };
}

function baseProps(overrides: Partial<KapsamAdimiProps> = {}): KapsamAdimiProps {
  return {
    siniflar: [SINIF_A, SINIF_B],
    secim: baseSecim(),
    kurallar: baseKurallar(),
    yillar: ['2026-2027', '2025-2026'],
    kampusler: [{ id: 'loc1', ad: 'Merkez' }],
    onSecim: vi.fn(),
    onKurallar: vi.fn(),
    onOneriUret: vi.fn(),
    uretiliyor: false,
    ...overrides,
  };
}

describe('KapsamAdimi', () => {
  it('1) mod yeniden_dengele iken uyarı kutusu görünür, sinifsizlar iken görünmez', () => {
    const { rerender } = render(<KapsamAdimi {...baseProps({ secim: baseSecim({ mod: 'sinifsizlar' }) })} />);
    expect(screen.queryByText(DISTRIBUTION_METIN.yenidenDengeleUyarisi)).not.toBeInTheDocument();

    rerender(<KapsamAdimi {...baseProps({ secim: baseSecim({ mod: 'yeniden_dengele' }) })} />);
    expect(screen.getByText(DISTRIBUTION_METIN.yenidenDengeleUyarisi)).toBeInTheDocument();
  });

  it('2) sınıf checkbox işaretlenince onSecim({classIds}) çağrılır', async () => {
    const user = userEvent.setup();
    const onSecim = vi.fn();
    render(<KapsamAdimi {...baseProps({ onSecim })} />);
    await user.click(screen.getByRole('checkbox', { name: new RegExp(SINIF_A.ad) }));
    expect(onSecim).toHaveBeenCalledWith({ classIds: [SINIF_A.classId] });
  });

  it('3) kural checkbox işaretlenince onKurallar çağrılır', async () => {
    const user = userEvent.setup();
    const onKurallar = vi.fn();
    render(<KapsamAdimi {...baseProps({ onKurallar, kurallar: baseKurallar({ cinsiyet: false }) })} />);
    await user.click(screen.getByRole('checkbox', { name: DISTRIBUTION_METIN.kural.cinsiyet }));
    expect(onKurallar).toHaveBeenCalledWith({ cinsiyet: true });
  });

  it('4) özel eğitim tavanı boş bırakılınca onKurallar({ozelEgitimTavan: null}) çağrılır', async () => {
    const user = userEvent.setup();
    const onKurallar = vi.fn();
    render(<KapsamAdimi {...baseProps({ onKurallar, kurallar: baseKurallar({ ozelEgitimTavan: 3 }) })} />);
    const input = screen.getByLabelText(DISTRIBUTION_METIN.kural.ozelEgitimTavan.etiket);
    await user.clear(input);
    expect(onKurallar).toHaveBeenLastCalledWith({ ozelEgitimTavan: null });
  });

  it('5) classIds boşken "Öneri üret" disabled VE role=status öğesinde kapsam.sinifSecimGerekli görünür', () => {
    render(<KapsamAdimi {...baseProps({ secim: baseSecim({ classIds: [] }) })} />);
    expect(screen.getByRole('button', { name: DISTRIBUTION_METIN.dugmeler.oneriUret })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(DISTRIBUTION_METIN.kapsam.sinifSecimGerekli);
  });

  it('classIds doluyken "Öneri üret" disabled DEĞİL ve role=status uyarısı YOK', () => {
    render(<KapsamAdimi {...baseProps({ secim: baseSecim({ classIds: ['c1'] }) })} />);
    expect(screen.getByRole('button', { name: DISTRIBUTION_METIN.dugmeler.oneriUret })).not.toBeDisabled();
    expect(screen.queryByText(DISTRIBUTION_METIN.kapsam.sinifSecimGerekli)).not.toBeInTheDocument();
  });

  it('6) kampusler.length <= 1 iken kampüs Select render EDİLMEZ', () => {
    render(<KapsamAdimi {...baseProps({ kampusler: [{ id: 'loc1', ad: 'Merkez' }] })} />);
    expect(screen.queryByRole('combobox', { name: DISTRIBUTION_METIN.kapsam.kampusEtiket })).not.toBeInTheDocument();
  });

  it('DÜZELTME TURU 1: kampüs Select tetikleyicisi varsayılan (locationId null) durumda kapsam.kampusTumu metnini GÖSTERİR (boş kutu DEĞİL)', () => {
    render(
      <KapsamAdimi
        {...baseProps({
          kampusler: [
            { id: 'loc1', ad: 'Merkez' },
            { id: 'loc2', ad: 'Şube' },
          ],
          secim: baseSecim({ locationId: null }),
        })}
      />,
    );
    const tetikleyici = screen.getByRole('combobox', { name: DISTRIBUTION_METIN.kapsam.kampusEtiket });
    expect(tetikleyici).toHaveTextContent(DISTRIBUTION_METIN.kapsam.kampusTumu);
  });

  it('kampusler.length > 1 iken kampüs Select render edilir, ilk seçenek kampusTumu → locationId null', async () => {
    const user = userEvent.setup();
    const onSecim = vi.fn();
    render(
      <KapsamAdimi
        {...baseProps({
          onSecim,
          kampusler: [
            { id: 'loc1', ad: 'Merkez' },
            { id: 'loc2', ad: 'Şube' },
          ],
          secim: baseSecim({ locationId: 'loc2' }),
        })}
      />,
    );
    const tetikleyici = screen.getByRole('combobox', { name: DISTRIBUTION_METIN.kapsam.kampusEtiket });
    await user.click(tetikleyici);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: DISTRIBUTION_METIN.kapsam.kampusTumu }));
    expect(onSecim).toHaveBeenCalledWith({ locationId: null });
  });

  it('siniflar boşken kapsam.siniflarBos metni gösterilir', () => {
    render(<KapsamAdimi {...baseProps({ siniflar: [] })} />);
    expect(screen.getByText(DISTRIBUTION_METIN.kapsam.siniflarBos)).toBeInTheDocument();
  });

  it('eğitim yılı değişince onSecim({academicYear}) çağrılır', async () => {
    const user = userEvent.setup();
    const onSecim = vi.fn();
    render(<KapsamAdimi {...baseProps({ onSecim, yillar: ['2026-2027', '2025-2026'] })} />);
    await user.click(screen.getByRole('combobox', { name: DISTRIBUTION_METIN.kapsam.yilEtiket }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: '2025-2026' }));
    expect(onSecim).toHaveBeenCalledWith({ academicYear: '2025-2026' });
  });
});
