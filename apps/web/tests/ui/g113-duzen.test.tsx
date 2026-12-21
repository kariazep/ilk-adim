// apps/web/tests/ui/g113-duzen.test.tsx
// G113 Dalga 1 · Koşu 1c (T5) — ortak düzen bileşenleri: KpiSeridi / KpiHucre,
// AracCubugu, IconButton, SatirMenusu, SayfaSekmeleri (+ SekmeBasligiContext),
// FormBolumu, KaydetCubugu, ErrorState, ParaGirisi / SayiGirisi.
// jsdom notu: görünüm alanı sorgusu yoktur; AracCubugu'nun dar görünümü
// `useKartGorunumu` kancası mock'lanarak kurulur. Radix menü ve ipucu kalıbı
// group4b.test.tsx ile aynıdır (menü pointerdown ile açılır, ipucu klavye
// odağıyla açılır). Metinler UI_METIN anahtarlarından okunur.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Kanca mock'u dosyanın başındadır (vitest zaten en üste taşır): AracCubugu'nun görünüm
// alanı sorgusu testten yönetilir; her testte `beforeEach` varsayılanı geniş görünüme sıfırlar.
vi.mock('../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: vi.fn(() => false) }));

import { createRef, useState, type ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { X } from 'lucide-react';
import { UI_METIN } from '../../src/components/ui/messages';
import { KpiHucre, KpiSeridi } from '../../src/components/ui/kpi-seridi';
import { AracCubugu } from '../../src/components/ui/arac-cubugu';
import { IconButton } from '../../src/components/ui/icon-button';
import { SatirMenusu } from '../../src/components/ui/satir-menusu';
import { SayfaSekmeleri, type SayfaSekmesi } from '../../src/components/ui/sayfa-sekmeleri';
import { SekmeBasligiContext, useSekmeBasligi } from '../../src/components/ui/sekme-basligi-baglami';
import { FormBolumu } from '../../src/components/ui/form-bolumu';
import { KaydetCubugu } from '../../src/components/ui/kaydet-cubugu';
import { ErrorState } from '../../src/components/ui/error-state';
import { ParaGirisi, SayiGirisi } from '../../src/components/ui/para-girisi';
import { useKartGorunumu } from '../../src/hooks/use-kart-gorunumu';

const mockedKartGorunumu = vi.mocked(useKartGorunumu);

// Ham kaynak: sınıf adlarının şablon dizesiyle üretilmediğini kaynak metninden ölçer.
const KPI_KAYNAKLARI = import.meta.glob('/src/components/ui/kpi-seridi.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

beforeEach(() => {
  mockedKartGorunumu.mockReset();
  mockedKartGorunumu.mockReturnValue(false);
});

describe('KpiSeridi', () => {
  function seridiCiz(sutun?: 2 | 3 | 4, className?: string) {
    const { container } = render(
      <KpiSeridi sutun={sutun} className={className}>
        <KpiHucre etiket="Öğrenci" deger={128} />
        <KpiHucre etiket="Sınıf" deger={6} />
      </KpiSeridi>,
    );
    const kart = container.firstElementChild as HTMLElement;
    return { kart, izgara: kart.firstElementChild as HTMLElement };
  }

  it('varsayılan: iki sütunlu ızgara, lg:grid-cols-4 ve ayraç çizgisi', () => {
    const { izgara } = seridiCiz();
    expect(izgara).toHaveClass('grid', 'grid-cols-2', 'lg:grid-cols-4', 'divide-x');
  });

  it.each([
    [2, 'lg:grid-cols-2'],
    [3, 'lg:grid-cols-3'],
    [4, 'lg:grid-cols-4'],
  ] as const)('sutun=%i sabit eşlemeden %s verir, öbür sütun sınıfları gelmez', (sutun, sinif) => {
    const { izgara } = seridiCiz(sutun);
    expect(izgara).toHaveClass(sinif, 'grid-cols-2');
    for (const diger of ['lg:grid-cols-2', 'lg:grid-cols-3', 'lg:grid-cols-4'].filter((s) => s !== sinif)) {
      expect(izgara).not.toHaveClass(diger);
    }
  });

  it('kök tek Card: rounded-2xl, ince kenarlık ve shadow-card; className eklenir', () => {
    const { kart } = seridiCiz(undefined, 'mt-4');
    expect(kart).toHaveClass('rounded-2xl', 'border', 'border-natural-border-subtle', 'shadow-card', 'mt-4');
  });

  it('kaynak: sütun sınıfı şablon dizesiyle üretilmez (Tailwind taramaz)', () => {
    const kaynak = KPI_KAYNAKLARI['/src/components/ui/kpi-seridi.tsx'];
    expect(kaynak).toBeDefined();
    expect(kaynak).not.toMatch(/grid-cols-\$\{/);
  });
});

describe('KpiHucre', () => {
  it('hazır: etiket ve değer görünür', () => {
    render(<KpiHucre etiket="Kayıtlı öğrenci" deger={128} />);
    expect(screen.getByText('Kayıtlı öğrenci')).toBeInTheDocument();
    expect(screen.getByText('128')).toBeInTheDocument();
  });

  it.each([
    ['danger', 'text-semantic-danger'],
    ['success', 'text-semantic-success'],
    ['warning', 'text-semantic-warning'],
    ['default', 'text-natural-text'],
  ] as const)('tone=%s değer öğesine %s rengini verir', (tone, renk) => {
    render(<KpiHucre etiket="Gecikmiş" deger="14" tone={tone} />);
    expect(screen.getByText('14')).toHaveClass(renk);
  });

  it('altBilgi ve delta değerin yanında çizilir', () => {
    render(
      <KpiHucre
        etiket="Bu hafta"
        deger={9}
        altBilgi="Geçen haftaya göre"
        delta={<span data-testid="delta">+3</span>}
      />,
    );
    expect(screen.getByText('Geçen haftaya göre')).toHaveClass('text-natural-text-muted');
    expect(screen.getByTestId('delta')).toBeInTheDocument();
  });

  it('yükleniyor: tam iki iskelet, değer metni yok, etiket görünür, hücre aria-busy', () => {
    const { container } = render(<KpiHucre etiket="Toplam" deger={4321} durum="yukleniyor" />);
    expect(container.querySelectorAll('.animate-pulse')).toHaveLength(2);
    expect(screen.queryByText('4321')).not.toBeInTheDocument();
    expect(screen.getByText('Toplam')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
  });

  it('hata: varsayılan metin UI_METIN.kpi.hata, danger renk, aria-hidden ikon, değer yok', () => {
    const { container } = render(<KpiHucre etiket="Toplam" deger={4321} durum="hata" />);
    const hata = screen.getByText(UI_METIN.kpi.hata);
    expect(hata).toHaveClass('text-semantic-danger');
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByText('4321')).not.toBeInTheDocument();
    expect(screen.getByText('Toplam')).toBeInTheDocument();
  });

  it('hata: hataMetni verilince o metin görünür, varsayılan görünmez', () => {
    render(<KpiHucre etiket="Toplam" deger={4321} durum="hata" hataMetni="Aidat verisi alınamadı" />);
    expect(screen.getByText('Aidat verisi alınamadı')).toBeInTheDocument();
    expect(screen.queryByText(UI_METIN.kpi.hata)).not.toBeInTheDocument();
  });

  it('ilerleme: etiketli progressbar çizilir ve aria-valuenow oranı taşır', () => {
    render(<KpiHucre etiket="Doluluk" deger="%82" ilerleme={{ oran: 82, etiket: 'Kontenjan doluluk oranı' }} />);
    const cubuk = screen.getByRole('progressbar', { name: 'Kontenjan doluluk oranı' });
    expect(cubuk).toHaveAttribute('aria-valuenow', '82');
  });

  it('uzun tutar text-title boyutunda kalır, satır kırmaz ve sm:text-display almaz; dar ekranda text-subtitle\'a iner', () => {
    render(<KpiHucre etiket="Gelir" deger="₺3.147.500,00" />);
    const deger = screen.getByText('₺3.147.500,00');
    expect(deger).toHaveClass('text-title', 'whitespace-nowrap', 'max-sm:text-subtitle');
    expect(deger).not.toHaveClass('sm:text-display');
  });

  it('kısa değer sm:text-display alır, tabular-nums taşır ve dar ekran küçültmesi almaz', () => {
    render(<KpiHucre etiket="Öğrenci" deger="128" />);
    const deger = screen.getByText('128');
    expect(deger).toHaveClass('text-title', 'sm:text-display', 'tabular-nums', 'font-bold');
    expect(deger).not.toHaveClass('max-sm:text-subtitle');
  });

  it('değer uzunluğu eşiği 10 karakterdir: dokuz karakter kısa, on karakter uzun sayılır', () => {
    const { rerender } = render(<KpiHucre etiket="Gelir" deger="₺1.250,50" />);
    expect(screen.getByText('₺1.250,50')).toHaveClass('sm:text-display');
    rerender(<KpiHucre etiket="Gelir" deger="₺12.250,50" />);
    expect(screen.getByText('₺12.250,50')).not.toHaveClass('sm:text-display');
  });
});

describe('AracCubugu', () => {
  const CIPLER = (onToggleBuAy: () => void, onToggleGecikmis: () => void) => [
    { id: 'bu-ay', etiket: 'Bu ay', secili: true, onToggle: onToggleBuAy },
    { id: 'gecikmis', etiket: 'Gecikmiş', secili: false, onToggle: onToggleGecikmis },
  ];

  it('geniş görünüm: arama kutusu etiketiyle bulunur ve yazınca onChange yeni değerle çağrılır', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<AracCubugu arama={{ deger: '', onChange, etiket: 'Öğrenci ara', placeholder: 'Ad yazın' }} />);
    const kutu = screen.getByRole('searchbox', { name: 'Öğrenci ara' });
    expect(kutu).toHaveAttribute('placeholder', 'Ad yazın');
    await user.type(kutu, 'a');
    expect(onChange).toHaveBeenCalledWith('a');
  });

  it('arama verilmezse arama kutusu çizilmez', () => {
    render(<AracCubugu sayac="5 kayıt" />);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('geniş görünüm: süzgeç düğümü satırda, Süzgeçler düğmesi yok; kanca md eşiğiyle çağrılır', () => {
    render(<AracCubugu suzgecler={<div data-testid="suzgec">Sınıf süzgeci</div>} />);
    expect(screen.getByTestId('suzgec')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: UI_METIN.aracCubugu.suzgecler })).not.toBeInTheDocument();
    expect(mockedKartGorunumu).toHaveBeenCalledWith('md');
  });

  it('çipler aria-pressed taşır ve tıklayınca kendi onToggle çağrılır', async () => {
    const user = userEvent.setup();
    const onToggleBuAy = vi.fn();
    const onToggleGecikmis = vi.fn();
    render(<AracCubugu cipler={CIPLER(onToggleBuAy, onToggleGecikmis)} />);
    const secili = screen.getByRole('button', { name: 'Bu ay' });
    const degil = screen.getByRole('button', { name: 'Gecikmiş' });
    expect(secili).toHaveAttribute('aria-pressed', 'true');
    expect(degil).toHaveAttribute('aria-pressed', 'false');
    await user.click(degil);
    expect(onToggleGecikmis).toHaveBeenCalledTimes(1);
    expect(onToggleBuAy).not.toHaveBeenCalled();
  });

  it('sayaç metni görünür ve canlı bölge olarak duyurulur', () => {
    render(<AracCubugu sayac="81 kayıt · 12 gösteriliyor" />);
    const sayac = screen.getByText('81 kayıt · 12 gösteriliyor');
    expect(sayac).toHaveClass('text-caption', 'text-natural-text-secondary');
    expect(sayac).toHaveAttribute('aria-live', 'polite');
  });

  it('children en sonda çizilir', () => {
    const { container } = render(
      <AracCubugu sayac="5 kayıt">
        <span data-testid="ek">Dışa aktar</span>
      </AracCubugu>,
    );
    const kok = container.firstElementChild as HTMLElement;
    expect(kok.lastElementChild).toBe(screen.getByTestId('ek'));
  });

  it('dar görünüm: süzgeç düğümü DOM\'da yok, tetik düğmesi var; tıklayınca Sheet içinde açılır', async () => {
    mockedKartGorunumu.mockReturnValue(true);
    const user = userEvent.setup();
    render(<AracCubugu suzgecler={<div data-testid="suzgec">Sınıf süzgeci</div>} />);
    expect(screen.queryByTestId('suzgec')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: UI_METIN.aracCubugu.suzgecler }));

    const panel = await screen.findByRole('dialog', { name: UI_METIN.aracCubugu.suzgecler });
    expect(within(panel).getByTestId('suzgec')).toBeInTheDocument();
  });

  it('dar görünüm: çipler ve sayaç satırda kalır, panel dışındadır', () => {
    mockedKartGorunumu.mockReturnValue(true);
    render(
      <AracCubugu
        suzgecler={<div data-testid="suzgec">Sınıf süzgeci</div>}
        cipler={CIPLER(vi.fn(), vi.fn())}
        sayac="81 kayıt · 12 gösteriliyor"
      />,
    );
    expect(screen.getByRole('button', { name: 'Bu ay' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('81 kayıt · 12 gösteriliyor')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('dar görünüm: süzgeç verilmezse tetik düğmesi çizilmez', () => {
    mockedKartGorunumu.mockReturnValue(true);
    render(<AracCubugu sayac="5 kayıt" />);
    expect(screen.queryByRole('button', { name: UI_METIN.aracCubugu.suzgecler })).not.toBeInTheDocument();
  });
});

describe('IconButton', () => {
  it('erişilebilir ad aria-label değerinden gelir, tür button ve varsayılan ghost', () => {
    render(
      <IconButton aria-label="Kapat">
        <X aria-hidden />
      </IconButton>,
    );
    const dugme = screen.getByRole('button', { name: 'Kapat' });
    expect(dugme).toHaveAttribute('type', 'button');
    expect(dugme).toHaveClass('text-natural-text-secondary');
  });

  it('TooltipProvider sarmadan render edilir (kendi sağlayıcısını taşır)', () => {
    expect(() =>
      render(
        <IconButton aria-label="Sil">
          <X aria-hidden />
        </IconButton>,
      ),
    ).not.toThrow();
  });

  it('dar yatay dolgu: px-2 gelir, Button sm taban dolgusu px-3 düşer', () => {
    render(
      <IconButton aria-label="Kapat">
        <X aria-hidden />
      </IconButton>,
    );
    const dugme = screen.getByRole('button', { name: 'Kapat' });
    expect(dugme).toHaveClass('px-2');
    expect(dugme).not.toHaveClass('px-3');
  });

  it('variant ve size iletilir', () => {
    render(
      <IconButton aria-label="Kapat" variant="secondary" size="md">
        <X aria-hidden />
      </IconButton>,
    );
    const dugme = screen.getByRole('button', { name: 'Kapat' });
    expect(dugme).toHaveClass('border-natural-border-strong', 'h-11');
  });

  it('klavye odağında ipucu görünür: varsayılan metin aria-label', async () => {
    const user = userEvent.setup();
    render(
      <IconButton aria-label="Kapat">
        <X aria-hidden />
      </IconButton>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Kapat' })).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Kapat');
  });

  it('ipucu verilince ipucu metni görünür, ad yine aria-label kalır', async () => {
    const user = userEvent.setup();
    render(
      <IconButton aria-label="Sil" ipucu="Kaydı kalıcı olarak sil">
        <X aria-hidden />
      </IconButton>,
    );
    await user.tab();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Kaydı kalıcı olarak sil');
    expect(screen.getByRole('button', { name: 'Sil' })).toBeInTheDocument();
  });

  it('ref düğme öğesine ulaşır', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <IconButton ref={ref} aria-label="Kapat">
        <X aria-hidden />
      </IconButton>,
    );
    expect(ref.current).toBe(screen.getByRole('button', { name: 'Kapat' }));
  });

  it('aria-label tip düzeyinde zorunludur', () => {
    // @ts-expect-error — aria-label zorunlu; verilmeyen kullanım derlenmemeli
    const eksik = <IconButton>?</IconButton>;
    expect(eksik.type).toBe(IconButton);
  });
});

describe('SatirMenusu', () => {
  function menuCiz(ek: Partial<Parameters<typeof SatirMenusu>[0]> = {}) {
    const onDuzenle = vi.fn();
    const onArsivle = vi.fn();
    const onSil = vi.fn();
    render(
      <SatirMenusu
        ad="Ayşe Yılmaz"
        ogeler={[
          { id: 'duzenle', etiket: 'Düzenle', onSelect: onDuzenle },
          { id: 'arsivle', etiket: 'Arşivle', onSelect: onArsivle, disabled: true },
          { id: 'sil', etiket: 'Kaydı sil', onSelect: onSil, yikici: true },
        ]}
        {...ek}
      />,
    );
    return { onDuzenle, onArsivle, onSil };
  }

  async function menuyuAc() {
    const user = userEvent.setup();
    const kok = screen.getByTestId('satir-menusu');
    await user.click(within(kok).getByRole('button', { name: UI_METIN.satirMenusu.aria('Ayşe Yılmaz') }));
    await screen.findByRole('menu');
    return user;
  }

  it('kök data-testid taşır, tetik adı "{ad} için eylemler", menü kapalı başlar', () => {
    menuCiz();
    const kok = screen.getByTestId('satir-menusu');
    expect(within(kok).getByRole('button', { name: 'Ayşe Yılmaz için eylemler' })).toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('açılınca menuitem sayısı öğe sayısına eşittir', async () => {
    menuCiz();
    await menuyuAc();
    expect(screen.getAllByRole('menuitem')).toHaveLength(3);
  });

  it('yıkıcı öğe text-semantic-danger alır ve önünde tam bir ayraç vardır', async () => {
    menuCiz();
    await menuyuAc();
    const sil = screen.getByRole('menuitem', { name: 'Kaydı sil' });
    expect(sil).toHaveClass('text-semantic-danger');
    expect(screen.getAllByRole('separator')).toHaveLength(1);
    expect(sil.previousElementSibling).toHaveAttribute('role', 'separator');
  });

  it('devre dışı öğe aria-disabled taşır ve onSelect çağırmaz', async () => {
    const { onArsivle } = menuCiz();
    const user = await menuyuAc();
    const arsivle = screen.getByRole('menuitem', { name: 'Arşivle' });
    expect(arsivle).toHaveAttribute('aria-disabled', 'true');
    await user.click(arsivle);
    expect(onArsivle).not.toHaveBeenCalled();
  });

  it('öğe seçilince onSelect çağrılır ve menü kapanır', async () => {
    const { onDuzenle } = menuCiz();
    const user = await menuyuAc();
    await user.click(screen.getByRole('menuitem', { name: 'Düzenle' }));
    expect(onDuzenle).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('yıkıcı öğe yoksa ayraç çizilmez', async () => {
    render(
      <SatirMenusu
        ad="Ayşe Yılmaz"
        ogeler={[
          { id: 'duzenle', etiket: 'Düzenle', onSelect: vi.fn() },
          { id: 'kopyala', etiket: 'Kopyala', onSelect: vi.fn() },
        ]}
      />,
    );
    await menuyuAc();
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
  });

  it('yıkıcı öğe listenin ilkiyse önüne ayraç konmaz', async () => {
    render(
      <SatirMenusu
        ad="Ayşe Yılmaz"
        ogeler={[
          { id: 'sil', etiket: 'Kaydı sil', onSelect: vi.fn(), yikici: true },
          { id: 'duzenle', etiket: 'Düzenle', onSelect: vi.fn() },
        ]}
      />,
    );
    await menuyuAc();
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
  });

  it('art arda iki yıkıcı öğede ayraç yalnız ilkinin önüne konur', async () => {
    render(
      <SatirMenusu
        ad="Ayşe Yılmaz"
        ogeler={[
          { id: 'duzenle', etiket: 'Düzenle', onSelect: vi.fn() },
          { id: 'arsivle', etiket: 'Arşivle', onSelect: vi.fn(), yikici: true },
          { id: 'sil', etiket: 'Kaydı sil', onSelect: vi.fn(), yikici: true },
        ]}
      />,
    );
    await menuyuAc();
    expect(screen.getAllByRole('separator')).toHaveLength(1);
    expect(screen.getByRole('menuitem', { name: 'Arşivle' }).previousElementSibling).toHaveAttribute(
      'role',
      'separator',
    );
  });
});

describe('SayfaSekmeleri', () => {
  const UC_SEKME: SayfaSekmesi[] = [
    { id: 'bugun', etiket: 'Bugün', to: '/attendance', end: true },
    { id: 'gecmis', etiket: 'Geçmiş', to: '/attendance/history' },
    { id: 'uyarilar', etiket: 'Devamsızlık uyarıları', to: '/attendance/alerts' },
  ];

  function sekmeleriCiz(sekmeler: SayfaSekmesi[], yol: string, sarmal?: (cocuk: ReactNode) => ReactNode) {
    const icerik = <SayfaSekmeleri sekmeler={sekmeler} ariaLabel="Yoklama bölümleri" />;
    return render(<MemoryRouter initialEntries={[yol]}>{sarmal ? sarmal(icerik) : icerik}</MemoryRouter>);
  }

  it('tek sekmede hiçbir şey çizilmez: kap boş, navigation yok', () => {
    const { container } = sekmeleriCiz([UC_SEKME[0]!], '/attendance');
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('sekme yokken de hiçbir şey çizilmez', () => {
    const { container } = sekmeleriCiz([], '/attendance');
    expect(container).toBeEmptyDOMElement();
  });

  it('iki ve daha çok sekmede aria-label\'lı navigation çizilir', () => {
    sekmeleriCiz(UC_SEKME, '/attendance/history');
    const nav = screen.getByRole('navigation', { name: 'Yoklama bölümleri' });
    expect(within(nav).getAllByRole('link')).toHaveLength(3);
    expect(nav).toHaveClass('overflow-x-auto', 'snap-x');
  });

  it('aktif bağlantı aria-current=page taşır, pasifler taşımaz (end=true kökü ön ek eşleşmez)', () => {
    sekmeleriCiz(UC_SEKME, '/attendance/history');
    expect(screen.getByRole('link', { name: 'Geçmiş' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Bugün' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Devamsızlık uyarıları' })).not.toHaveAttribute('aria-current');
  });

  it('aktif bağlantı accent alt çizgisini, pasif bağlantı saydam alt çizgiyi alır', () => {
    sekmeleriCiz(UC_SEKME, '/attendance/history');
    expect(screen.getByRole('link', { name: 'Geçmiş' })).toHaveClass('border-natural-accent', 'text-natural-text');
    const pasif = screen.getByRole('link', { name: 'Bugün' });
    expect(pasif).toHaveClass('border-transparent', 'text-natural-text-secondary');
    expect(pasif).toHaveClass('h-11', 'border-b-2');
  });

  it('nav\'dan sonra aktif sekme etiketli sr-only h2 gelir', () => {
    sekmeleriCiz(UC_SEKME, '/attendance/history');
    const nav = screen.getByRole('navigation', { name: 'Yoklama bölümleri' });
    const baslik = screen.getByRole('heading', { level: 2, name: 'Geçmiş' });
    expect(baslik).toHaveClass('sr-only');
    expect(nav.nextElementSibling).toBe(baslik);
  });

  it('hiçbir sekme aktif değilse h2 ve aria-current çizilmez', () => {
    sekmeleriCiz(UC_SEKME, '/baska-sayfa');
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(document.querySelector('[aria-current]')).toBeNull();
  });

  it('bağlam sağlayıcısı varken aktif etiket ayarla ile yazılır, kaldırılınca null ile temizlenir', () => {
    const ayarla = vi.fn();
    const { unmount } = sekmeleriCiz(UC_SEKME, '/attendance/history', (cocuk) => (
      <SekmeBasligiContext.Provider value={{ etiket: null, ayarla }}>{cocuk}</SekmeBasligiContext.Provider>
    ));
    expect(ayarla).toHaveBeenCalledWith('Geçmiş');
    unmount();
    expect(ayarla).toHaveBeenLastCalledWith(null);
  });

  it('tek sekmede bağlama etiket yazılmaz: ayarla null ile çağrılır', () => {
    const ayarla = vi.fn();
    sekmeleriCiz([UC_SEKME[0]!], '/attendance', (cocuk) => (
      <SekmeBasligiContext.Provider value={{ etiket: null, ayarla }}>{cocuk}</SekmeBasligiContext.Provider>
    ));
    expect(ayarla).toHaveBeenCalledWith(null);
    expect(ayarla).not.toHaveBeenCalledWith('Bugün');
  });

  it('örtüşen ön ekli sekmelerde en uzun eşleşen aktif sayılır (h2 ve bağlam)', () => {
    const ayarla = vi.fn();
    const orten: SayfaSekmesi[] = [
      { id: 'faturalar', etiket: 'Faturalar', to: '/fees' },
      { id: 'planlar', etiket: 'Planlar', to: '/fees/plans' },
    ];
    sekmeleriCiz(orten, '/fees/plans', (cocuk) => (
      <SekmeBasligiContext.Provider value={{ etiket: null, ayarla }}>{cocuk}</SekmeBasligiContext.Provider>
    ));
    expect(screen.getByRole('heading', { level: 2, name: 'Planlar' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Faturalar' })).not.toBeInTheDocument();
    expect(ayarla).toHaveBeenCalledWith('Planlar');
  });

  it('durum tutan sağlayıcı her renderda yeni değer nesnesi verse de döngü olmaz ve okuyucu etiketi görür', () => {
    function Saglayici({ children }: { children: ReactNode }) {
      const [etiket, setEtiket] = useState<string | null>(null);
      return <SekmeBasligiContext.Provider value={{ etiket, ayarla: setEtiket }}>{children}</SekmeBasligiContext.Provider>;
    }
    function Okuyucu() {
      return <p data-testid="okunan">{useSekmeBasligi() ?? 'bağlam yok'}</p>;
    }
    render(
      <MemoryRouter initialEntries={['/attendance/history']}>
        <Saglayici>
          <SayfaSekmeleri sekmeler={UC_SEKME} ariaLabel="Yoklama bölümleri" />
          <Okuyucu />
        </Saglayici>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('okunan')).toHaveTextContent('Geçmiş');
  });

  it('useSekmeBasligi() sağlayıcısız null döner', () => {
    function SaglayicisizOkuyucu() {
      return <p data-testid="okunan">{String(useSekmeBasligi())}</p>;
    }
    render(<SaglayicisizOkuyucu />);
    expect(screen.getByTestId('okunan')).toHaveTextContent('null');
  });
});

describe('SayfaSekmeleri — taşmada aktif sekme görünür kılınır', () => {
  const SEKMELER: SayfaSekmesi[] = [
    { id: 'bugun', etiket: 'Bugün', to: '/attendance', end: true },
    { id: 'gecmis', etiket: 'Geçmiş', to: '/attendance/history' },
  ];

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });

  function ciz() {
    render(
      <MemoryRouter initialEntries={['/attendance/history']}>
        <SayfaSekmeleri sekmeler={SEKMELER} ariaLabel="Yoklama bölümleri" />
      </MemoryRouter>,
    );
  }

  it('şerit taşarsa aktif bağlantı için scrollIntoView çağrılır', () => {
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(600);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(300);
    const kaydir = vi.fn();
    Element.prototype.scrollIntoView = kaydir;
    ciz();
    expect(kaydir).toHaveBeenCalledWith({ inline: 'nearest', block: 'nearest' });
  });

  it('şerit taşmazsa (jsdom ölçüsü sıfır) scrollIntoView çağrılmaz', () => {
    const kaydir = vi.fn();
    Element.prototype.scrollIntoView = kaydir;
    ciz();
    expect(kaydir).not.toHaveBeenCalled();
  });

  it('scrollIntoView tanımsız ortamda taşma olsa da hata fırlatmaz', () => {
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(600);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(300);
    expect(() => ciz()).not.toThrow();
  });
});

describe('FormBolumu', () => {
  it('region adı başlıktan gelir; h2 ve açıklama çizilir', () => {
    render(
      <FormBolumu baslik="Veli bilgileri" aciklama="Velinin iletişim bilgileri.">
        <p>Alan</p>
      </FormBolumu>,
    );
    const bolum = screen.getByRole('region', { name: 'Veli bilgileri' });
    const baslik = within(bolum).getByRole('heading', { level: 2, name: 'Veli bilgileri' });
    expect(baslik).toHaveClass('text-subtitle', 'font-semibold');
    expect(within(bolum).getByText('Velinin iletişim bilgileri.')).toHaveClass('text-body', 'text-natural-text-secondary');
    expect(within(bolum).getByText('Alan')).toBeInTheDocument();
  });

  it('açıklama verilmezse açıklama paragrafı çizilmez', () => {
    render(
      <FormBolumu baslik="Veli bilgileri">
        <p>Alan</p>
      </FormBolumu>,
    );
    expect(screen.getByRole('region', { name: 'Veli bilgileri' }).querySelectorAll('p')).toHaveLength(1);
  });

  it('tek sütun: ızgara gap-4 taşır, md:grid-cols-2 taşımaz', () => {
    const { container } = render(
      <FormBolumu baslik="Veli bilgileri">
        <p>Alan</p>
      </FormBolumu>,
    );
    const izgara = container.querySelector('.grid') as HTMLElement;
    expect(izgara).toHaveClass('gap-4');
    expect(izgara).not.toHaveClass('md:grid-cols-2');
  });

  it('ikiSutun: ızgara md:grid-cols-2 alır', () => {
    const { container } = render(
      <FormBolumu baslik="Veli bilgileri" ikiSutun>
        <p>Alan</p>
      </FormBolumu>,
    );
    expect(container.querySelector('.grid')).toHaveClass('md:grid-cols-2');
  });
});

describe('KaydetCubugu', () => {
  it('Kaydet düğmesi submit türündedir ve form özniteliğini taşır', () => {
    render(<KaydetCubugu form="duzenle-formu" />);
    const kaydet = screen.getByRole('button', { name: UI_METIN.kaydet.kaydet });
    expect(kaydet).toHaveAttribute('type', 'submit');
    expect(kaydet).toHaveAttribute('form', 'duzenle-formu');
  });

  it('kaydetEtiketi varsayılan metnin yerine geçer', () => {
    render(<KaydetCubugu kaydetEtiketi="Değişiklikleri kaydet" />);
    expect(screen.getByRole('button', { name: 'Değişiklikleri kaydet' })).toHaveAttribute('type', 'submit');
    expect(screen.queryByRole('button', { name: UI_METIN.kaydet.kaydet })).not.toBeInTheDocument();
  });

  it('onVazgec verilince Vazgeç düğmesi çıkar ve tıklama onVazgec çağırır', async () => {
    const user = userEvent.setup();
    const onVazgec = vi.fn();
    render(<KaydetCubugu onVazgec={onVazgec} />);
    const vazgec = screen.getByRole('button', { name: UI_METIN.kaydet.vazgec });
    expect(vazgec).toHaveAttribute('type', 'button');
    await user.click(vazgec);
    expect(onVazgec).toHaveBeenCalledTimes(1);
  });

  it('onVazgec verilmezse Vazgeç düğmesi yoktur', () => {
    render(<KaydetCubugu />);
    expect(screen.queryByRole('button', { name: UI_METIN.kaydet.vazgec })).not.toBeInTheDocument();
  });

  it('kirli iken kaydedilmemiş notu görünür, temizken görünmez', () => {
    const { rerender } = render(<KaydetCubugu kirli />);
    expect(screen.getByText(UI_METIN.kaydet.kaydedilmemis)).toHaveClass(
      'text-caption',
      'text-natural-text-secondary',
    );
    rerender(<KaydetCubugu />);
    expect(screen.queryByText(UI_METIN.kaydet.kaydedilmemis)).not.toBeInTheDocument();
  });

  it('yapışık: kök sticky ve bottom-0 taşır; yapışık değilse taşımaz', () => {
    const { container, rerender } = render(<KaydetCubugu yapisik />);
    expect(container.firstElementChild).toHaveClass(
      'sticky',
      'bottom-0',
      'border-t',
      'border-natural-border-subtle',
      'backdrop-blur',
    );
    rerender(<KaydetCubugu />);
    expect(container.firstElementChild).not.toHaveClass('sticky');
  });

  it('loading: Kaydet düğmesi aria-busy ve devre dışıdır', () => {
    render(<KaydetCubugu loading />);
    const kaydet = screen.getByRole('button', { name: new RegExp(UI_METIN.kaydet.kaydet) });
    expect(kaydet).toHaveAttribute('aria-busy', 'true');
    expect(kaydet).toBeDisabled();
  });
});

describe('ErrorState', () => {
  it('varsayılan: role=alert, UI_METIN başlığı ve açıklaması, Tekrar dene düğmesi yok', () => {
    render(<ErrorState />);
    const uyari = screen.getByRole('alert');
    expect(within(uyari).getByText(UI_METIN.hata.baslik)).toBeInTheDocument();
    expect(within(uyari).getByText(UI_METIN.hata.aciklama)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: UI_METIN.hata.tekrarDene })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('baslik ve aciklama verilince varsayılanların yerine geçer', () => {
    render(<ErrorState baslik="Bildirimler yüklenemedi" aciklama="Birazdan yeniden deneyin." />);
    expect(screen.getByText('Bildirimler yüklenemedi')).toBeInTheDocument();
    expect(screen.getByText('Birazdan yeniden deneyin.')).toBeInTheDocument();
    expect(screen.queryByText(UI_METIN.hata.baslik)).not.toBeInTheDocument();
  });

  it('onTekrarDene verilince düğme çıkar ve tıklama çağırır', async () => {
    const user = userEvent.setup();
    const onTekrarDene = vi.fn();
    render(<ErrorState onTekrarDene={onTekrarDene} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.hata.tekrarDene }));
    expect(onTekrarDene).toHaveBeenCalledTimes(1);
  });

  it('destekKodu verilince "Destek kodu: {kod}" metni çizilir', () => {
    render(<ErrorState destekKodu="AB12" />);
    expect(screen.getByText(UI_METIN.hata.destekKodu('AB12'))).toHaveClass('tabular-mono');
    expect(screen.getByText('Destek kodu: AB12')).toBeInTheDocument();
  });

  it('titleAs=h2 başlığı ikinci düzey başlık yapar', () => {
    render(<ErrorState titleAs="h2" />);
    expect(screen.getByRole('heading', { level: 2, name: UI_METIN.hata.baslik })).toBeInTheDocument();
  });

  it('kucuk: kök flex-row, açıklama çizilmez, başlık ve düğme kalır', () => {
    render(<ErrorState kucuk aciklama="Ayrıntı metni" onTekrarDene={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveClass('flex-row');
    expect(screen.queryByText('Ayrıntı metni')).not.toBeInTheDocument();
    expect(screen.queryByText(UI_METIN.hata.aciklama)).not.toBeInTheDocument();
    expect(screen.getByText(UI_METIN.hata.baslik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: UI_METIN.hata.tekrarDene })).toBeInTheDocument();
  });

  it('varsayılan düzen dikey ortalıdır (flex-col)', () => {
    render(<ErrorState />);
    expect(screen.getByRole('alert')).toHaveClass('flex-col', 'items-center', 'text-center');
  });
});

describe('ParaGirisi ve SayiGirisi', () => {
  it('ParaGirisi: type=text, inputmode=decimal, varsayılan yer tutucu, pattern yok', () => {
    render(<ParaGirisi aria-label="Tutar" />);
    const alan = screen.getByRole('textbox', { name: 'Tutar' });
    expect(alan).toHaveAttribute('type', 'text');
    expect(alan).toHaveAttribute('inputmode', 'decimal');
    expect(alan).toHaveAttribute('placeholder', UI_METIN.para.ornek);
    expect(alan).not.toHaveAttribute('pattern');
  });

  it('ParaGirisi: birim eki aria-hidden ve alan sağ dolgu alır', () => {
    render(<ParaGirisi aria-label="Tutar" />);
    expect(screen.getByText(UI_METIN.para.birim)).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('textbox', { name: 'Tutar' })).toHaveClass('pr-9');
  });

  it('ParaGirisi: placeholder verilirse varsayılanın yerine geçer', () => {
    render(<ParaGirisi aria-label="Tutar" placeholder="0,00" />);
    expect(screen.getByRole('textbox', { name: 'Tutar' })).toHaveAttribute('placeholder', '0,00');
  });

  it('ParaGirisi: error aria-invalid, disabled devre dışı', () => {
    const { rerender } = render(<ParaGirisi aria-label="Tutar" error />);
    expect(screen.getByRole('textbox', { name: 'Tutar' })).toHaveAttribute('aria-invalid', 'true');
    rerender(<ParaGirisi aria-label="Tutar" disabled />);
    expect(screen.getByRole('textbox', { name: 'Tutar' })).toBeDisabled();
  });

  it('ParaGirisi: ref input öğesine ulaşır ve yazılan değer okunur', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLInputElement>();
    render(<ParaGirisi ref={ref} aria-label="Tutar" />);
    const alan = screen.getByRole('textbox', { name: 'Tutar' });
    expect(ref.current).toBe(alan);
    await user.type(alan, '1250,5');
    expect(alan).toHaveValue('1250,5');
  });

  it('SayiGirisi: inputmode=decimal, birim verilmezse ek ve varsayılan yer tutucu yok', () => {
    const { container } = render(<SayiGirisi aria-label="Miktar" />);
    const alan = screen.getByRole('textbox', { name: 'Miktar' });
    expect(alan).toHaveAttribute('inputmode', 'decimal');
    expect(alan).not.toHaveAttribute('placeholder');
    expect(alan).not.toHaveAttribute('pattern');
    expect(container.querySelector('span[aria-hidden]')).toBeNull();
  });

  it('SayiGirisi: birim verilirse ek aria-hidden çizilir', () => {
    render(<SayiGirisi aria-label="Miktar" birim="kg" />);
    expect(screen.getByText('kg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('textbox', { name: 'Miktar' })).toHaveClass('pr-9');
  });
});
