// apps/web/tests/ui/group2.test.tsx
// Grup 2 — Card · PageHeader · Tabs · Separator · Badge · Avatar
// (teknik-mimari.md §9.3/§9.4). Komponent başına ≥2 anlamlı assert.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Megaphone } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '../../src/components/ui/card';
import { PageHeader } from '../../src/components/ui/page-header';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../src/components/ui/tabs';
import { Separator } from '../../src/components/ui/separator';
import { Badge, type BadgeTone } from '../../src/components/ui/badge';
import { MuhurRozet } from '../../src/components/ui/muhur-rozet';
import { Avatar } from '../../src/components/ui/avatar';
import { SekmeCubugu, tasmaYonu, sekmePanelOzellikleri } from '../../src/components/ui/sekme-cubugu';
import { UI_METIN } from '../../src/components/ui/messages';

describe('Card', () => {
  it('gövde: köşe/gölge/yüzey token sınıfları uygulanır', () => {
    render(
      <Card data-testid="kart">
        <CardHeader>
          <CardTitle>Grup Bilgisi</CardTitle>
        </CardHeader>
        <CardContent>İçerik</CardContent>
        <CardFooter>Alt bilgi</CardFooter>
      </Card>,
    );
    const card = screen.getByTestId('kart');
    expect(card.className).toContain('rounded-2xl');
    expect(card.className).toContain('shadow-card');
    expect(card.className).toContain('bg-natural-surface-raised');
  });

  it('CardTitle başlık metnini gösterir', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Arı Sınıfı</CardTitle>
        </CardHeader>
        <CardContent>İçerik</CardContent>
      </Card>,
    );
    expect(screen.getByText('Arı Sınıfı')).toBeInTheDocument();
    expect(screen.getByText('İçerik')).toBeInTheDocument();
  });
});

describe('PageHeader', () => {
  it('başlık + açıklama render edilir', () => {
    render(<PageHeader title="Kayıtlar" description="Tüm başvurular burada listelenir" />);
    expect(screen.getByRole('heading', { name: 'Kayıtlar' })).toBeInTheDocument();
    expect(screen.getByText('Tüm başvurular burada listelenir')).toBeInTheDocument();
  });

  it('actions sağda render edilir, description yokken atlanır', () => {
    render(<PageHeader title="Kayıtlar" actions={<button type="button">Yeni Kayıt</button>} />);
    expect(screen.getByRole('button', { name: 'Yeni Kayıt' })).toBeInTheDocument();
    expect(screen.queryByText('Tüm başvurular burada listelenir')).not.toBeInTheDocument();
  });

  // G93-E — yazdırma sözleşmesi: kök `data-print-baslik` taşır (print.css
  // `:has([data-print-area])` kuralı yalnız bir yazdırma alanı mount'luyken
  // gizler), `actions` sarmalayıcısı her zaman `data-print-hidden` taşır.
  it('kök data-print-baslik, actions sarmalayıcısı data-print-hidden taşır', () => {
    const { container } = render(
      <PageHeader title="Kayıtlar" actions={<button type="button">Yeni Kayıt</button>} />,
    );
    const kok = container.firstElementChild as HTMLElement;
    expect(kok).toHaveAttribute('data-print-baslik');
    expect(screen.getByRole('button', { name: 'Yeni Kayıt' }).closest('[data-print-hidden]')).not.toBeNull();
  });
});

describe('Tabs', () => {
  function TestTabs() {
    return (
      <Tabs defaultValue="genel">
        <TabsList aria-label="Ayarlar">
          <TabsTrigger value="genel">Genel</TabsTrigger>
          <TabsTrigger value="gizlilik">Gizlilik</TabsTrigger>
        </TabsList>
        <TabsContent value="genel">Genel içerik</TabsContent>
        <TabsContent value="gizlilik">Gizlilik içeriği</TabsContent>
      </Tabs>
    );
  }

  it('boş/varsayılan: ilk sekme aktif, içeriği görünür', () => {
    render(<TestTabs />);
    expect(screen.getByRole('tab', { name: 'Genel' })).toHaveAttribute('data-state', 'active');
    expect(screen.getByText('Genel içerik')).toBeInTheDocument();
  });

  it('klavye: ok tuşu ile sekmeler arası geçer ve içerik değişir', async () => {
    render(<TestTabs />);
    const genel = screen.getByRole('tab', { name: 'Genel' });
    const gizlilik = screen.getByRole('tab', { name: 'Gizlilik' });
    genel.focus();
    // Not: RadioGroup testindeki (Görev 6) jsdom zamanlama inceliği burada da
    // geçerli — Radix Tabs de roving-focus kullanıyor; user.keyboard() yerine
    // fireEvent.keyDown ile gerçek klavye erişimini (odak + seçim) doğruluyoruz.
    fireEvent.keyDown(genel, { key: 'ArrowRight' });
    await waitFor(() => expect(gizlilik).toHaveFocus());
    await waitFor(() => expect(gizlilik).toHaveAttribute('data-state', 'active'));
    expect(screen.getByText('Gizlilik içeriği')).toBeInTheDocument();
  });

  it('tıklama: pasif sekme text-natural-text-secondary, aktif olunca değişir', async () => {
    const user = userEvent.setup();
    render(<TestTabs />);
    const gizlilik = screen.getByRole('tab', { name: 'Gizlilik' });
    expect(gizlilik.className).toContain('text-natural-text-secondary');
    await user.click(gizlilik);
    expect(gizlilik).toHaveAttribute('data-state', 'active');
  });
});

describe('Separator', () => {
  it('yatay: bg-natural-border-subtle sınıfı + varsayılan yönelim', () => {
    const { container } = render(<Separator data-testid="ayrac-yatay" />);
    const sep = container.querySelector('[data-testid="ayrac-yatay"]');
    expect(sep).not.toBeNull();
    expect(sep?.className).toContain('bg-natural-border-subtle');
    expect(sep).toHaveAttribute('data-orientation', 'horizontal');
  });

  it('dikey: role=separator + orientation=vertical (decorative=false)', () => {
    render(<Separator orientation="vertical" decorative={false} />);
    const sep = screen.getByRole('separator');
    expect(sep).toHaveAttribute('data-orientation', 'vertical');
    expect(sep.className).toContain('w-px');
  });
});

describe('Badge', () => {
  const tones: BadgeTone[] = ['success', 'warning', 'danger', 'info', 'neutral'];
  const expectedClasses: Record<BadgeTone, string[]> = {
    success: ['bg-semantic-success-bg', 'text-semantic-success'],
    warning: ['bg-semantic-warning-bg', 'text-semantic-warning'],
    // G28 Adım 4 Tur 2 · C5a — AA kontrast borcu kapandı: bg-semantic-
    // danger/10 (4.28, AA-altı) → -bg (4.52); success/warning/info/neutral
    // kardeşleriyle aynı desene döndü.
    danger: ['bg-semantic-danger-bg', 'text-semantic-danger'],
    info: ['bg-semantic-info-bg', 'text-semantic-info-text'],
    neutral: ['bg-semantic-neutral-bg', 'text-semantic-neutral'],
  };

  it.each(tones)('tone=%s doğru renk sınıflarıyla render edilir', (tone) => {
    render(<Badge tone={tone}>Etiket</Badge>);
    const badge = screen.getByText('Etiket');
    for (const cls of expectedClasses[tone]) {
      expect(badge.className).toContain(cls);
    }
    expect(badge.className).toContain('text-caption');
    expect(badge.className).toContain('font-semibold');
  });

  it('5 tone bir arada, hepsi ayrı ayrı render edilir', () => {
    render(
      <>
        {tones.map((tone) => (
          <Badge key={tone} tone={tone}>
            {tone}
          </Badge>
        ))}
      </>,
    );
    for (const tone of tones) {
      expect(screen.getByText(tone)).toBeInTheDocument();
    }
  });

  it('TS düzeyinde: kapalı union — 6. tone derlenmez', () => {
    render(
      // @ts-expect-error — 'brand' 5 tone kapalı union'a dahil değil, derlenmemeli
      <Badge tone="brand">Geçersiz</Badge>,
    );
    // Yalnızca yukarıdaki @ts-expect-error satırının gerçekten bir hata
    // yakaladığını (derlemenin bunu reddettiğini) doğrular; çalışma zamanı
    // davranışı önemsiz.
    expect(true).toBe(true);
  });

  // G113 T3 (D18) — durum ikonu: renk tek başına anlam taşımasın (WCAG 1.4.1).
  // danger ve warning varsayılanda ikon taşır; success / info / neutral taşımaz.
  it.each([
    ['danger', 'lucide-circle-alert'],
    ['warning', 'lucide-triangle-alert'],
  ] as const)('tone=%s varsayılanda TEK aria-hidden ikon taşır', (tone, ikonSinifi) => {
    const { container } = render(<Badge tone={tone}>Etiket</Badge>);
    const ikonlar = container.querySelectorAll('svg[aria-hidden="true"]');

    expect(ikonlar).toHaveLength(1);
    expect(ikonlar[0]).toHaveClass(ikonSinifi);
    expect(ikonlar[0]).toHaveClass('size-3.5', 'shrink-0');
  });

  it.each(['success', 'info', 'neutral'] as const)('tone=%s ikon taşımaz', (tone) => {
    const { container } = render(<Badge tone={tone}>Etiket</Badge>);

    expect(container.querySelector('svg')).toBeNull();
  });

  it('ikon={false} varsayılan ikonu kapatır', () => {
    const { container } = render(
      <>
        <Badge tone="danger" ikon={false}>
          Hata
        </Badge>
        <Badge tone="warning" ikon={false}>
          Uyarı
        </Badge>
      </>,
    );

    expect(container.querySelector('svg')).toBeNull();
  });

  it('özel düğüm olarak verilen ikon çizilir ve varsayılan ikonun yerine geçer; ikon metinden önce gelir', () => {
    render(
      <Badge tone="danger" ikon={<span data-testid="ozel-ikon" />}>
        Etiket
      </Badge>,
    );
    const rozet = screen.getByText('Etiket');

    expect(screen.getByTestId('ozel-ikon')).toBeInTheDocument();
    expect(rozet.querySelector('svg')).toBeNull();
    expect(rozet.firstElementChild).toBe(screen.getByTestId('ozel-ikon'));
  });

  it('kök gap-1 ve rozet-kenarlik taşır; ikon prop DOM niteliği olmaz', () => {
    render(<Badge tone="danger">Etiket</Badge>);
    const rozet = screen.getByText('Etiket');

    expect(rozet).toHaveClass('gap-1', 'rozet-kenarlik');
    expect(rozet.getAttributeNames()).not.toContain('ikon');
  });
});

// G113 T3 (D18) — MuhurRozet aynı ikon sözleşmesini taşır; ama kökü rozet-kenarlik
// ALMAZ (forced-colors bloğundaki 1 px düz çerçeve, mührün border-4 border-double
// çerçevesini ezerdi — mühür zaten kenarlıklıdır).
describe('MuhurRozet — durum ikonu', () => {
  it.each([
    ['danger', 'lucide-circle-alert'],
    ['warning', 'lucide-triangle-alert'],
  ] as const)('tone=%s varsayılanda TEK aria-hidden ikon taşır', (tone, ikonSinifi) => {
    const { container } = render(<MuhurRozet tone={tone}>Mühür</MuhurRozet>);
    const ikonlar = container.querySelectorAll('svg[aria-hidden="true"]');

    expect(ikonlar).toHaveLength(1);
    expect(ikonlar[0]).toHaveClass(ikonSinifi);
  });

  it.each(['success', 'info', 'neutral'] as const)('tone=%s ikon taşımaz', (tone) => {
    const { container } = render(<MuhurRozet tone={tone}>Mühür</MuhurRozet>);

    expect(container.querySelector('svg')).toBeNull();
  });

  it('ikon={false} ikonu kapatır', () => {
    const { container } = render(
      <MuhurRozet tone="danger" ikon={false}>
        Mühür
      </MuhurRozet>,
    );

    expect(container.querySelector('svg')).toBeNull();
  });

  it('kök gap-1 taşır, rozet-kenarlik taşımaz', () => {
    render(<MuhurRozet tone="danger">Mühür</MuhurRozet>);
    const rozet = screen.getByText('Mühür');

    expect(rozet).toHaveClass('gap-1');
    expect(rozet).not.toHaveClass('rozet-kenarlik');
    expect(rozet.getAttributeNames()).not.toContain('ikon');
  });
});

describe('Avatar', () => {
  it('boş/src yok: baş harf fallback + token sınıfları', () => {
    render(<Avatar alt="Ayşe Yılmaz" fallback="AY" />);
    const fallback = screen.getByText('AY');
    expect(fallback).toBeInTheDocument();
    expect(fallback.className).toContain('text-natural-text-secondary');
  });

  it('src verilse de jsdom img yüklemediği için fallback yolu geçerli kalır', async () => {
    // Not: jsdom'da <img> yüklenmesi gerçekleşmediğinden Radix Avatar Image
    // onLoadingStatusChange 'loaded' durumuna geçmez; bu yüzden src'li görsel
    // doğrulaması burada değil /dev/showcase'te elle yapılır (brief notu).
    // src varken Fallback'in kısa (600ms) gecikmesi var (yanıp sönmeyi önler)
    // — findByText ile bu gecikmeyi bekliyoruz.
    render(<Avatar src="https://example.com/foto.jpg" alt="Ayşe Yılmaz" fallback="AY" />);
    expect(await screen.findByText('AY')).toBeInTheDocument();
  });

  it('boyut varyantı: sm/lg farklı ölçü sınıfı üretir', () => {
    const { rerender, container } = render(<Avatar alt="Ayşe" fallback="A" size="sm" />);
    const smRoot = container.firstElementChild as HTMLElement;
    expect(smRoot.className).toContain('size-8');
    rerender(<Avatar alt="Ayşe" fallback="A" size="lg" />);
    const lgRoot = container.firstElementChild as HTMLElement;
    expect(lgRoot.className).toContain('size-16');
  });
});

const SEKMELER = ['a', 'b', 'c'].map((id) => ({ id, etiket: id.toUpperCase(), icon: Megaphone }));

describe('SekmeCubugu — G93-B a11y + taşma', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('tab id / aria-controls / roving tabindex: yalnız aktif sekme tabIndex=0', () => {
    render(<SekmeCubugu sekmeler={SEKMELER} aktif="b" onSecim={() => {}} ariaLabel="Test" panelIdOneki="t" />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.id)).toEqual(['t-tab-a', 't-tab-b', 't-tab-c']);
    expect(tabs.map((t) => t.getAttribute('aria-controls'))).toEqual(['t-panel-a', 't-panel-b', 't-panel-c']);
    expect(tabs.map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
  });

  it('ArrowRight/ArrowLeft/Home/End odağı taşır ve seçer', async () => {
    const onSecim = vi.fn();
    render(<SekmeCubugu sekmeler={SEKMELER} aktif="a" onSecim={onSecim} ariaLabel="Test" />);
    const [a, b, c] = screen.getAllByRole('tab');
    a.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(b);
    expect(onSecim).toHaveBeenLastCalledWith('b');
    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(c);
    expect(onSecim).toHaveBeenLastCalledWith('c');
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(a);
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(c); // sarmal
  });

  it('aktif sekme mount/değişimde scrollIntoView ile görünür kılınır', () => {
    render(<SekmeCubugu sekmeler={SEKMELER} aktif="c" onSecim={() => {}} ariaLabel="Test" />);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ inline: 'nearest', block: 'nearest' });
  });

  it('tasmaYonu saf fonksiyonu', () => {
    expect(tasmaYonu(0, 300, 300)).toBe('yok');
    expect(tasmaYonu(0, 600, 300)).toBe('sag');
    expect(tasmaYonu(300, 600, 300)).toBe('sol');
    expect(tasmaYonu(100, 600, 300)).toBe('iki');
  });

  it('sekmePanelOzellikleri tabpanel sözleşmesi', () => {
    expect(sekmePanelOzellikleri('t', 'a')).toEqual({
      role: 'tabpanel',
      id: 't-panel-a',
      'aria-labelledby': 't-tab-a',
      tabIndex: 0,
    });
  });

  // G97-B2 (bulgu 9) — dokunmatik cihazda (kaba işaretçi, `pointer: coarse`)
  // kaydırma çubuğu gizlenir, fareli cihazda ince çubuk (`[scrollbar-width:
  // thin]`, mevcut emsal) kalır (kullanıcı kararı 2026-09-29 "Dokunmatikte
  // gizle"). Sınıf bekçisi — üretim değişikliğinden ÖNCE bu test KIRMIZI.
  it('tablist sınıfları: dokunmatikte kaydırma çubuğu gizli, ince çubuk emsali korunur', () => {
    render(<SekmeCubugu sekmeler={SEKMELER} aktif="a" onSecim={() => {}} ariaLabel="Test" />);
    const siniflar = screen.getByRole('tablist').className.split(/\s+/);
    expect(siniflar).toContain('pointer-coarse:[scrollbar-width:none]');
    expect(siniflar).toContain('pointer-coarse:[&::-webkit-scrollbar]:hidden');
    expect(siniflar).toContain('[scrollbar-width:thin]');
  });
});

// G113 T3 (C25 + D7) — sekme düğmesi 44 px dokunma hedefi taşır; şerit taştığında
// iki uca ok düğmesi çizilir. jsdom'da ölçüler 0'dır: taşma `scrollWidth` /
// `clientWidth` / `scrollLeft` getter'ları Element.prototype üzerinde taklit
// edilerek kurulur (SekmeCubugu ölçüyü bu üç özellikten okur).
describe('SekmeCubugu — G113 T3 dokunma hedefi ve taşma okları', () => {
  const orijinalScrollBy = Element.prototype.scrollBy;

  function tasmaKur(scrollWidth: number, clientWidth: number, scrollLeft = 0) {
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(clientWidth);
    vi.spyOn(Element.prototype, 'scrollLeft', 'get').mockReturnValue(scrollLeft);
  }

  function cubukCiz() {
    return render(<SekmeCubugu sekmeler={SEKMELER} aktif="a" onSecim={() => {}} ariaLabel="Test" />);
  }

  const onceki = () => screen.queryByRole('button', { name: UI_METIN.sekmeCubugu.onceki });
  const sonraki = () => screen.queryByRole('button', { name: UI_METIN.sekmeCubugu.sonraki });

  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Element.prototype.scrollBy = orijinalScrollBy;
    Reflect.deleteProperty(window, 'matchMedia');
  });

  it('sekme düğmesi 44 px dokunma hedefi taşır: min-h-11 + py-2, py-2.5 değil', () => {
    cubukCiz();

    for (const sekme of screen.getAllByRole('tab')) {
      const sinif = sekme.className.split(/\s+/);
      expect(sinif).toContain('min-h-11');
      expect(sinif).toContain('py-2');
      expect(sinif).not.toContain('py-2.5');
    }
  });

  // G113 T6 (P16 KP10) — kök kap bir grid ya da flex kolon ebeveyninde de daralabilmeli: `min-w-0 max-w-full` yoksa
  // çok sekmeli şerit kabın içinde kaydırılmak yerine belgeyi genişletirdi (Duyurular 320 px'te 327 px). jsdom
  // gerçek düzeni ölçemez; burada yalnız sınıf sözleşmesi kilitlenir, 320 px ölçümü tarayıcı kapısındadır.
  it('kök kap min-w-0 ve max-w-full taşır: şerit dar bir üst kapta belgeyi genişletmez', () => {
    cubukCiz();
    const kok = screen.getByRole('tablist').closest('[data-tasma]');

    expect(kok).not.toBeNull();
    expect(kok).toHaveClass('min-w-0', 'max-w-full');
  });

  it('taşma yokken (jsdom 0/0) iki ok düğmesi de DOM\'da YOK', () => {
    cubukCiz();

    expect(onceki()).not.toBeInTheDocument();
    expect(sonraki()).not.toBeInTheDocument();
  });

  it('şerit tam sığınca (scrollWidth = clientWidth) ok düğmesi çizilmez', () => {
    tasmaKur(300, 300);
    cubukCiz();

    expect(onceki()).not.toBeInTheDocument();
    expect(sonraki()).not.toBeInTheDocument();
  });

  it('şerit taşınca iki ok düğmesi çizilir; başta Önceki devre dışı, Sonraki etkin', () => {
    tasmaKur(600, 300);
    cubukCiz();

    expect(onceki()).toBeInTheDocument();
    expect(sonraki()).toBeInTheDocument();
    expect(onceki()).toBeDisabled();
    expect(sonraki()).toBeEnabled();
  });

  it('ok düğmeleri tablist İÇİNDE değil: tablist çocukları yalnız sekmedir', () => {
    tasmaKur(600, 300);
    cubukCiz();
    const tablist = screen.getByRole('tablist');

    expect(onceki()).toBeInTheDocument();
    expect(sonraki()).toBeInTheDocument();
    expect(tablist.contains(onceki())).toBe(false);
    expect(tablist.contains(sonraki())).toBe(false);
    expect(tablist.children).toHaveLength(SEKMELER.length);
    for (const cocuk of Array.from(tablist.children)) {
      expect(cocuk).toHaveAttribute('role', 'tab');
    }
  });

  it('sonda (tasma=sol) Sonraki devre dışı, Önceki etkin; ortada ikisi de etkin', () => {
    tasmaKur(600, 300, 300);
    const { unmount } = cubukCiz();

    expect(sonraki()).toBeDisabled();
    expect(onceki()).toBeEnabled();

    unmount();
    vi.restoreAllMocks();
    tasmaKur(600, 300, 100);
    cubukCiz();

    expect(onceki()).toBeEnabled();
    expect(sonraki()).toBeEnabled();
  });

  it('Sonraki tıklaması scrollBy\'ı POZİTİF left ile, Önceki NEGATİF left ile çağırır', async () => {
    tasmaKur(600, 300, 100);
    const scrollBy = vi.fn();
    Element.prototype.scrollBy = scrollBy;
    cubukCiz();

    await userEvent.click(sonraki() as HTMLElement);
    expect(scrollBy).toHaveBeenCalledTimes(1);
    expect((scrollBy.mock.calls[0][0] as ScrollToOptions).left).toBeGreaterThan(0);

    await userEvent.click(onceki() as HTMLElement);
    expect(scrollBy).toHaveBeenCalledTimes(2);
    expect((scrollBy.mock.calls[1][0] as ScrollToOptions).left).toBeLessThan(0);
  });

  it('scrollBy tanımsız ortamda (jsdom) ok tıklaması hata fırlatmaz', async () => {
    tasmaKur(600, 300, 100);
    Element.prototype.scrollBy = undefined as unknown as typeof Element.prototype.scrollBy;
    cubukCiz();

    await expect(userEvent.click(sonraki() as HTMLElement)).resolves.toBeUndefined();
  });

  it.each([
    [true, 'auto'],
    [false, 'smooth'],
  ] as const)('hareket azaltma tercihi=%s iken kaydırma davranışı %s', async (azalt, davranis) => {
    tasmaKur(600, 300);
    const scrollBy = vi.fn();
    Element.prototype.scrollBy = scrollBy;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue({ matches: azalt }),
    });
    cubukCiz();

    await userEvent.click(sonraki() as HTMLElement);
    expect((scrollBy.mock.calls[0][0] as ScrollToOptions).behavior).toBe(davranis);
  });

  it('tablist rolleri, roving tabindex ve ok tuşu davranışı taşma okları varken de aynen sürer', async () => {
    tasmaKur(600, 300);
    const onSecim = vi.fn();
    render(<SekmeCubugu sekmeler={SEKMELER} aktif="b" onSecim={onSecim} ariaLabel="Test" panelIdOneki="t" />);
    const sekmeler = screen.getAllByRole('tab');

    expect(sekmeler.map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
    sekmeler[1].focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onSecim).toHaveBeenLastCalledWith('c');
  });
});
