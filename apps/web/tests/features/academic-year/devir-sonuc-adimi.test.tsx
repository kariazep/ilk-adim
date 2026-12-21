// apps/web/tests/features/academic-year/devir-sonuc-adimi.test.tsx — G86-B
// Dalga B (Sonnet-B; plan "Dalga B" T4). `DevirSonucAdimi` (adım 4) SAF bir
// bileşendir — `onizleme-adimi.test.tsx` İLE AYNI kalıp (baseProps + overrides).
//
// G86-B (C8) — "Kura dönemini aç" düğmesi YALNIZ `onKuraGit` prop'u
// verilmişse render edilir; kapı kararı (yetki + özellik) kabukta
// (devir-sihirbazi.tsx) verilir, bu testler yalnız SAF bileşenin prop
// varlığına göre davranışını sınar.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DevirSonucAdimi } from '../../../src/features/academic-year/components/devir-sonuc-adimi';
import { ACADEMIC_YEAR_METIN } from '../../../src/features/academic-year/messages';
import type { DevirSonucAdimiProps } from '../../../src/features/academic-year/tipler';

function baseProps(overrides: Partial<DevirSonucAdimiProps> = {}): DevirSonucAdimiProps {
  return {
    sonuc: {
      yeniSinif: 1,
      terfi: 10,
      sinifsiz: 0,
      mezun: 2,
      ayrildi: 0,
      fromYear: '2026-2027',
      toYear: '2027-2028',
    },
    onSiniflaraGit: vi.fn(),
    onDagitimaGit: vi.fn(),
    onListeyeDon: vi.fn(),
    onYeniDevir: vi.fn(),
    ...overrides,
  };
}

describe('DevirSonucAdimi — "Kura dönemini aç" (G86-B, C8)', () => {
  it('onKuraGit PROP\'SUZ iken düğme YOK', () => {
    render(<DevirSonucAdimi {...baseProps()} />);
    expect(screen.queryByRole('button', { name: ACADEMIC_YEAR_METIN.sonuc.kuraGit })).toBeNull();
  });

  it('onKuraGit PROP VARKEN düğme var ve tıklanınca TEK kez çağrılır', async () => {
    const user = userEvent.setup();
    const onKuraGit = vi.fn();
    render(<DevirSonucAdimi {...baseProps({ onKuraGit })} />);

    const dugme = screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.sonuc.kuraGit });
    expect(dugme).toBeInTheDocument();
    await user.click(dugme);
    expect(onKuraGit).toHaveBeenCalledTimes(1);
  });
});

describe('DevirSonucAdimi — dört mevcut düğme AYNEN (regresyon)', () => {
  it('sonuç metni + Sınıflara git/Listeye dön/Yeni devir HER ZAMAN render edilir', () => {
    render(<DevirSonucAdimi {...baseProps()} />);

    expect(
      screen.getByText(
        ACADEMIC_YEAR_METIN.sonuc.metin({ terfi: 10, sinifsiz: 0, mezun: 2, ayrildi: 0 }, 1, '2027-2028'),
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.sonuc.siniflaraGit })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.sonuc.listeyeDon })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.sonuc.yeniDevir })).toBeInTheDocument();
  });

  it('"Şube dağıtımına git" YALNIZ sonuc.sinifsiz > 0 iken render edilir', () => {
    const { rerender } = render(
      <DevirSonucAdimi {...baseProps({ sonuc: { ...baseProps().sonuc, sinifsiz: 0 } })} />,
    );
    expect(screen.queryByRole('button', { name: ACADEMIC_YEAR_METIN.sonuc.dagitimaGit })).toBeNull();

    rerender(<DevirSonucAdimi {...baseProps({ sonuc: { ...baseProps().sonuc, sinifsiz: 3 } })} />);
    expect(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.sonuc.dagitimaGit })).toBeInTheDocument();
  });

  it('Sınıflara git/Listeye dön/Yeni devir tıklanınca kendi callback\'i çağrılır', async () => {
    const user = userEvent.setup();
    const onSiniflaraGit = vi.fn();
    const onListeyeDon = vi.fn();
    const onYeniDevir = vi.fn();
    render(<DevirSonucAdimi {...baseProps({ onSiniflaraGit, onListeyeDon, onYeniDevir })} />);

    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.sonuc.siniflaraGit }));
    expect(onSiniflaraGit).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.sonuc.listeyeDon }));
    expect(onListeyeDon).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.sonuc.yeniDevir }));
    expect(onYeniDevir).toHaveBeenCalledTimes(1);
  });
});
