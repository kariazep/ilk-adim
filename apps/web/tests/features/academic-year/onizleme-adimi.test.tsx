// apps/web/tests/features/academic-year/onizleme-adimi.test.tsx — G67-D1
// Görev 2 (Sonnet-B; B5). `OnizlemeAdimi` (adım 3) SAF bir bileşendir: beş
// sayı kartı (`Stat`), uyarı listesi, "geri alınamaz" uyarısı ve Geri/Uygula
// eylem çubuğu. Uygula düğmesi artık KONTROLLÜ `ConfirmDialog`in
// TETİKLEYİCİSİ — onay sonrası diyalog HER ZAMAN kapanır (apply asenkron ve
// başarısız olsa da adım 3'te AÇIK KALMAZ; diyaloğun kapanması `onUygula`nın
// sonucundan BAĞIMSIZDIR — bkz. onizleme-adimi.tsx dosya başı yorumu).
//
// G88-D (Sonnet-B) — bileşen artık `acikBorc` varken bir `Link` (`/fees`)
// render ediyor; `Link` `react-router`ın `useHref`ini KULLANIR ve bir Router
// bağlamı OLMADAN "useHref may be used only in the context of a Router"
// hatasıyla ÇÖKER — bu yüzden TÜM `render(...)` çağrıları (mevcut 5 test
// DAHİL) `MemoryRouter` ile SARILDI.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { formatTutar } from '@shared/fees';
import { OnizlemeAdimi } from '../../../src/features/academic-year/components/onizleme-adimi';
import { ACADEMIC_YEAR_METIN } from '../../../src/features/academic-year/messages';
import type { OnizlemeAdimiProps } from '../../../src/features/academic-year/tipler';

function baseProps(overrides: Partial<OnizlemeAdimiProps> = {}): OnizlemeAdimiProps {
  return {
    ozet: { terfi: 12, sinifsiz: 2, mezun: 4, ayrildi: 1 },
    yeniSinif: 3,
    fromYear: '2026-2027',
    toYear: '2027-2028',
    uyarilar: [],
    uygulaniyor: false,
    onGeri: vi.fn(),
    onUygula: vi.fn(),
    ...overrides,
  };
}

function renderOnizleme(props: OnizlemeAdimiProps) {
  return render(
    <MemoryRouter>
      <OnizlemeAdimi {...props} />
    </MemoryRouter>,
  );
}

describe('OnizlemeAdimi', () => {
  it('1) Uygula tıklanınca onay diyaloğu açılır, onayda onUygula çağrılır', async () => {
    const user = userEvent.setup();
    const onUygula = vi.fn();
    renderOnizleme(baseProps({ onUygula }));

    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.onizleme.uygula }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(onUygula).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.onizleme.onay.onayla }));
    expect(onUygula).toHaveBeenCalledTimes(1);
  });

  it('2) onay sonrası diyalog KAPANIR — kapanma kararı LOKAL state\'te, onUygula\'nın (apply) sonucunu BEKLEMEZ', async () => {
    const user = userEvent.setup();
    // Gerçek `use-devir.ts` `uygula()`sı hataları KENDİSİ yakalar (asla
    // reddetmez/fırlatmaz — toast.error ile gösterir) — `onUygula` prop'u bu
    // yüzden burada da hata FIRLATMAZ/REDDETMEZ; kanıtlanan şey, diyaloğun
    // kapanmasının `onUygula`nın DÖNÜŞ DEĞERİNE bağlı OLMADIĞI (senkron,
    // `onConfirm` içinde önce kapat SONRA çağır sırası — adım 3'te apply
    // başarısız olsa da diyalog AÇIK KALMAZ, çünkü zaten kapatılmıştır).
    const onUygula = vi.fn();
    renderOnizleme(baseProps({ onUygula }));

    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.onizleme.uygula }));
    await screen.findByRole('dialog');

    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.onizleme.onay.onayla }));

    expect(onUygula).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('3) beş Stat değeri, uyarı listesi ve geriAlinamaz metni render edilir', () => {
    renderOnizleme(
      baseProps({
        uyarilar: [ACADEMIC_YEAR_METIN.onizleme.uyarilar.sinifsizVar(2)],
      }),
    );

    expect(screen.getByText(ACADEMIC_YEAR_METIN.onizleme.sayilar.yeniSinif)).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText(ACADEMIC_YEAR_METIN.onizleme.sayilar.terfi)).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText(ACADEMIC_YEAR_METIN.onizleme.sayilar.sinifsiz)).toBeInTheDocument();
    expect(screen.getByText(ACADEMIC_YEAR_METIN.onizleme.sayilar.mezun)).toBeInTheDocument();
    expect(screen.getByText(ACADEMIC_YEAR_METIN.onizleme.sayilar.ayrildi)).toBeInTheDocument();
    expect(screen.getByText(ACADEMIC_YEAR_METIN.onizleme.uyarilar.sinifsizVar(2))).toBeInTheDocument();
    expect(screen.getByText(ACADEMIC_YEAR_METIN.onizleme.geriAlinamaz)).toBeInTheDocument();
  });

  it('uyarılar boşken uyarı kutusu render EDİLMEZ', () => {
    renderOnizleme(baseProps({ uyarilar: [] }));
    expect(screen.queryByText(ACADEMIC_YEAR_METIN.onizleme.uyarilar.sinifsizVar(2))).not.toBeInTheDocument();
  });

  it('Geri tıklanınca onGeri çağrılır', async () => {
    const user = userEvent.setup();
    const onGeri = vi.fn();
    renderOnizleme(baseProps({ onGeri }));
    await user.click(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.dugmeler.geri }));
    expect(onGeri).toHaveBeenCalledTimes(1);
  });

  // G88-D (Sonnet-B) — açık borç uyarısı: `acikBorc` verildiğinde başlık
  // (n + biçimli toplam tutar), açıklama, her satır (ad · tutar) ve `/fees`
  // bağlantısı görünür.
  it('acikBorc verilince başlık, açıklama, satırlar ve /fees bağlantısı görünür', () => {
    renderOnizleme(
      baseProps({
        acikBorc: {
          cocukSayisi: 2,
          toplam: 1500,
          satirlar: [
            { childId: 'child-1', ad: 'Ayşe Yılmaz', tutar: 1000 },
            { childId: 'child-2', ad: 'Mehmet Demir', tutar: 500 },
          ],
        },
      }),
    );

    expect(
      screen.getByText(ACADEMIC_YEAR_METIN.onizleme.acikBorc.baslik(2, formatTutar(1500))),
    ).toBeInTheDocument();
    expect(screen.getByText(ACADEMIC_YEAR_METIN.onizleme.acikBorc.aciklama)).toBeInTheDocument();
    expect(screen.getByText(`Ayşe Yılmaz · ${formatTutar(1000)}`)).toBeInTheDocument();
    expect(screen.getByText(`Mehmet Demir · ${formatTutar(500)}`)).toBeInTheDocument();

    const link = screen.getByRole('link', { name: ACADEMIC_YEAR_METIN.onizleme.acikBorc.aidatEkrani });
    expect(link).toHaveAttribute('href', '/fees');
  });

  // NEGATİF — `acikBorc` verilmeyince uyarı ve bağlantı HİÇ render edilmez.
  it('acikBorc verilmeyince açık borç uyarısı ve /fees bağlantısı GÖRÜNMEZ', () => {
    renderOnizleme(baseProps());

    expect(screen.queryByText(ACADEMIC_YEAR_METIN.onizleme.acikBorc.aciklama)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: ACADEMIC_YEAR_METIN.onizleme.acikBorc.aidatEkrani }),
    ).not.toBeInTheDocument();
  });

  // `acikBorc` hiçbir düğmeyi KİLİTLEMEZ — Uygula hâlâ ETKİN.
  it('acikBorc varken Uygula düğmesi hâlâ ETKİN', () => {
    renderOnizleme(
      baseProps({
        acikBorc: {
          cocukSayisi: 1,
          toplam: 500,
          satirlar: [{ childId: 'child-1', ad: 'Ayşe Yılmaz', tutar: 500 }],
        },
      }),
    );

    expect(screen.getByRole('button', { name: ACADEMIC_YEAR_METIN.onizleme.uygula })).toBeEnabled();
  });
});
