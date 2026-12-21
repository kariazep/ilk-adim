// apps/web/tests/ui/disa-aktar-menusu.test.tsx
// G109 T5 — `DisaAktarMenusu` (components/ui/disa-aktar-menusu.tsx): tek "Dışa aktar"
// menüsü (Excel / CSV / PDF raporu). İndirme ve yazdırma uçları taklit edilir;
// menü gerçek bileşendir. Radix DropdownMenu kalıbı tests/ui/group4b.test.tsx ile aynı
// (düz userEvent.setup()).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
vi.mock('../../src/lib/excel', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/lib/excel')>()), xlsxIndir: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
// `belgeyiPdfKaydet` gerçek kalır: masaüstü testleri sahte köprünün `pdfKaydet` çağrısını ölçer.
vi.mock('../../src/lib/print', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/lib/print')>()), belgeAdiylaYazdir: vi.fn() }));
import type { IlkadimKoprusu, KaydetSonucu } from '@shared/masaustu-kopru';
import { xlsxIndir } from '../../src/lib/excel';
import { csvIndir } from '../../src/lib/csv';
import { belgeAdiylaYazdir } from '../../src/lib/print';
import { Toaster, toast } from '../../src/components/ui/toast';
import { DisaAktarMenusu, baslikSatirlariUret } from '../../src/components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../src/components/ui/messages';
import type { DisaAktarimTanimi } from '../../src/lib/disa-aktarim';

interface Satir { ad: string; tutar: number }
function tanimOlustur(ek: Partial<DisaAktarimTanimi<Satir>> = {}): DisaAktarimTanimi<Satir> {
  return {
    dosyaAdiGovdesi: 'aidat-listesi', belgeAdi: 'Aidat Listesi', okulAdi: 'Demo Anaokulu', kampusEtiketi: 'Merkez',
    filtreOzeti: 'Durum: Gecikmiş',
    kolonlar: [{ baslik: 'Öğrenci', deger: (s) => s.ad, tip: 'metin' }, { baslik: 'Tutar', deger: (s) => s.tutar, tip: 'sayi' }],
    satirlariGetir: vi.fn().mockResolvedValue({ satirlar: [{ ad: 'Ayşe', tutar: 10 }], kirpildi: false }),
    ...ek,
  };
}
beforeEach(() => { vi.mocked(xlsxIndir).mockClear(); vi.mocked(csvIndir).mockClear(); vi.mocked(belgeAdiylaYazdir).mockClear(); });
afterEach(() => { document.body.querySelectorAll('[data-print-area]').forEach((n) => n.remove()); });

// Y7-2 kartı K-Y7-15 (a), G11 — masaüstünde (köprü varken) PDF raporu yazdırma penceresi yerine dosyaya kaydedilir.
describe('DisaAktarMenusu — masaüstü (köprü var)', () => {
  let coz: (sonuc: KaydetSonucu) => void = () => undefined;
  let reddet: (hata: Error) => void = () => undefined;
  const pdfKaydet = vi.fn<IlkadimKoprusu['pdfKaydet']>();
  const alan = () => document.body.querySelector('[data-print-area]');
  beforeEach(() => {
    pdfKaydet.mockReset().mockImplementation(() => new Promise((c, r) => { coz = c; reddet = r; }));
    window.ilkadim = { pdfKaydet } as unknown as IlkadimKoprusu;
  });
  afterEach(() => { delete window.ilkadim; vi.restoreAllMocks(); });

  async function pdfSec(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.pdfKaydet }));
    await waitFor(() => expect(pdfKaydet).toHaveBeenCalled());
  }

  it('etiket "PDF raporu (kaydet)"; yazdırma etiketi menüde yok', async () => {
    const user = userEvent.setup();
    render(<DisaAktarMenusu tanim={tanimOlustur()} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent?.trim())).toEqual([UI_METIN.disaAktar.excel, UI_METIN.disaAktar.csv, 'PDF raporu (kaydet)']);
  });

  it('kayıt sürerken yazdırma alanı ve gövde işareti durur, tetik kilitlidir; belge adı değişse de ikinci kayıt başlamaz', async () => {
    const user = userEvent.setup();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const { container, rerender } = render(<DisaAktarMenusu tanim={tanimOlustur()} />);
    await pdfSec(user);
    expect(pdfKaydet.mock.calls[0][0].onerilenAd).toMatch(/^Aidat Listesi — \d{2}\.\d{2}\.\d{4}$/);
    rerender(<DisaAktarMenusu tanim={tanimOlustur({ belgeAdi: 'Başka Ad' })} />);
    await user.click(screen.getByTestId('disa-aktar'));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByTestId('disa-aktar')).toBeDisabled();
    expect(alan()).not.toBeNull();
    expect(container).toHaveAttribute('data-print-govde');
    coz({ durum: 'kaydedildi' });
    await waitFor(() => expect(alan()).toBeNull());
    expect(container).not.toHaveAttribute('data-print-govde');
    expect(pdfKaydet).toHaveBeenCalledTimes(1);
    expect(belgeAdiylaYazdir).not.toHaveBeenCalled();
    expect(printSpy).not.toHaveBeenCalled();
  });

  it.each<{ ad: string; bitir: () => void; basari: string[]; hata: string[] }>([
    { ad: 'kaydedildi', bitir: () => coz({ durum: 'kaydedildi' }), basari: ['PDF kaydedildi.'], hata: [] },
    { ad: 'hata', bitir: () => coz({ durum: 'hata' }), basari: [], hata: [UI_METIN.disaAktar.hata] },
    { ad: 'vazgecildi', bitir: () => coz({ durum: 'vazgecildi' }), basari: [], hata: [] },
    { ad: 'köprü çağrısı reddedilir', bitir: () => reddet(new Error('ornek_hata')), basari: [], hata: [UI_METIN.disaAktar.hata] },
  ])('sonuç: $ad → bildirim, alan kaldırılır, tetik açılır', async ({ bitir, basari, hata }) => {
    const user = userEvent.setup();
    const basariCasusu = vi.spyOn(toast, 'success');
    const hataCasusu = vi.spyOn(toast, 'error');
    const bilgiCasusu = vi.spyOn(toast, 'info');
    render(<DisaAktarMenusu tanim={tanimOlustur()} />);
    await pdfSec(user);
    bitir();
    await waitFor(() => expect(screen.getByTestId('disa-aktar')).toBeEnabled());
    expect(alan()).toBeNull();
    expect(basariCasusu.mock.calls.map((c) => c[0])).toEqual(basari);
    expect(hataCasusu.mock.calls.map((c) => c[0])).toEqual(hata);
    expect(bilgiCasusu).not.toHaveBeenCalled();
    await pdfSec(user); // menü yeniden kullanılabilir
    await waitFor(() => expect(pdfKaydet).toHaveBeenCalledTimes(2));
    coz({ durum: 'vazgecildi' });
    await waitFor(() => expect(alan()).toBeNull());
  });
});

describe('DisaAktarMenusu', () => {
  it('tetik + üç öğe; Excel öğesi xlsxIndir\'i türetilmiş başlık satırları, sütunlar ve satırlarla çağırır', async () => {
    const user = userEvent.setup();
    const tanim = tanimOlustur();
    render(<DisaAktarMenusu tanim={tanim} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent?.trim())).toEqual([UI_METIN.disaAktar.excel, UI_METIN.disaAktar.csv, UI_METIN.disaAktar.pdf]);
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.excel }));
    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    const arg = vi.mocked(xlsxIndir).mock.calls[0][0];
    expect(arg.dosyaAdiGovdesi).toBe('aidat-listesi');
    expect(arg.sayfaAdi).toBe('Aidat Listesi');
    expect(arg.baslikSatirlari).toEqual(baslikSatirlariUret(tanim, arg.baslikSatirlari[3].split(': ')[1]));
    expect(arg.baslikSatirlari[1]).toBe('Demo Anaokulu — Merkez');
    expect(arg.satirlar).toEqual([{ ad: 'Ayşe', tutar: 10 }]);
  });
  it('CSV öğesi csvIndir\'i çağırır; excelIndir verilince Excel öğesi onu çağırır ve satirlariGetir çalışmaz', async () => {
    const user = userEvent.setup();
    const excelIndir = vi.fn().mockResolvedValue(undefined);
    const tanim = tanimOlustur({ excelIndir });
    render(<DisaAktarMenusu tanim={tanim} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.csv }));
    await waitFor(() => expect(csvIndir).toHaveBeenCalledWith(expect.objectContaining({ dosyaAdiGovdesi: 'aidat-listesi' })));
    await waitFor(() => expect(screen.getByTestId('disa-aktar')).toBeEnabled()); // kilit kalkmadan ikinci açılış denenmez
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.excel }));
    await waitFor(() => expect(excelIndir).toHaveBeenCalledTimes(1));
    expect(tanim.satirlariGetir).toHaveBeenCalledTimes(1); // yalnız CSV için
    expect(xlsxIndir).not.toHaveBeenCalled();
  });
  it('PDF öğesi yazdırma alanını yalnız window.print anında DOM\'da tutar, belge adıyla yazdırır, sonra kaldırır', async () => {
    const user = userEvent.setup();
    let printAnindaAlanVar = false;
    vi.mocked(belgeAdiylaYazdir).mockImplementation(() => { printAnindaAlanVar = document.body.querySelector('[data-print-area]') !== null; });
    render(<DisaAktarMenusu tanim={tanimOlustur()} />);
    expect(document.body.querySelector('[data-print-area]')).toBeNull();
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.pdf }));
    await waitFor(() => expect(belgeAdiylaYazdir).toHaveBeenCalledWith('Aidat Listesi'));
    expect(printAnindaAlanVar).toBe(true);
    await waitFor(() => expect(document.body.querySelector('[data-print-area]')).toBeNull());
  });
  it('PDF yazdırma anında alan dışındaki body çocukları geçici data-print-govde taşır; önceden işaretli olan kalıcıdır', async () => {
    const user = userEvent.setup();
    const onceden = document.createElement('div');
    onceden.setAttribute('data-print-govde', '');
    document.body.appendChild(onceden);
    try {
      const { container } = render(<DisaAktarMenusu tanim={tanimOlustur()} />);
      const olcum = { kapsayiciIsaretli: false, alanIsaretli: true, oncedenIsaretli: false };
      vi.mocked(belgeAdiylaYazdir).mockImplementationOnce(() => {
        olcum.kapsayiciIsaretli = container.hasAttribute('data-print-govde');
        olcum.alanIsaretli = screen.getByTestId('disa-aktar-yazdirma-alani').hasAttribute('data-print-govde');
        olcum.oncedenIsaretli = onceden.hasAttribute('data-print-govde');
      });
      await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
      await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.pdf }));
      await waitFor(() => expect(belgeAdiylaYazdir).toHaveBeenCalledWith('Aidat Listesi'));
      expect(olcum).toEqual({ kapsayiciIsaretli: true, alanIsaretli: false, oncedenIsaretli: true });
      await waitFor(() => expect(container).not.toHaveAttribute('data-print-govde'));
      expect(onceden).toHaveAttribute('data-print-govde');
    } finally {
      onceden.remove();
    }
  });
  it('üretim sürerken ikinci tıklama ikinci satirlariGetir çağrısı yapmaz (loading)', async () => {
    const user = userEvent.setup();
    let coz: (v: { satirlar: Satir[] }) => void = () => undefined;
    const satirlariGetir = vi.fn(() => new Promise<{ satirlar: Satir[] }>((r) => { coz = r; }));
    render(<DisaAktarMenusu tanim={tanimOlustur({ satirlariGetir })} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.csv }));
    const tetik = screen.getByTestId('disa-aktar');
    expect(tetik).toHaveAttribute('aria-busy', 'true');
    expect(tetik).toBeDisabled();
    await user.click(tetik);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    coz({ satirlar: [] });
    await waitFor(() => expect(csvIndir).toHaveBeenCalledTimes(1));
    expect(satirlariGetir).toHaveBeenCalledTimes(1);
  });
  it('kirpildi bilgi toast\'ı; hata → hata toast\'ı (özel hataMetni öncelikli); oncesi fırlatırsa satirlariGetir çağrılmaz', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<><Toaster /><DisaAktarMenusu tanim={tanimOlustur({ satirlariGetir: vi.fn().mockResolvedValue({ satirlar: [], kirpildi: true }) })} /></>);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.csv }));
    expect(await screen.findByText(UI_METIN.disaAktar.tavan(0))).toBeInTheDocument();
    unmount();
    const satirlariGetir = vi.fn();
    render(<><Toaster /><DisaAktarMenusu tanim={tanimOlustur({ oncesi: vi.fn().mockRejectedValue(new Error('ornek_hata')), hataMetni: () => 'Özel hata', satirlariGetir })} /></>);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.excel }));
    expect(await screen.findByText('Özel hata')).toBeInTheDocument();
    expect(satirlariGetir).not.toHaveBeenCalled();
  });
  // Koşu E-1 T5e: tetik açıkken kaynak boş dönebilir ve başarı bildirimi yoktur (D8); sessiz boş dosya yerine
  // bilgi bildirimi çıkar, dosya yine iner (D9). `toast` taklit edilmez: yerel casus kurulur, finally'de geri alınır.
  it('boş sonuç: Excel dosyası yine iner ve "Dışa aktarılacak kayıt yok" bilgi bildirimi bir kez çıkar', async () => {
    const user = userEvent.setup();
    const bilgi = vi.spyOn(toast, 'info');
    try {
      render(<DisaAktarMenusu tanim={tanimOlustur({ satirlariGetir: vi.fn().mockResolvedValue({ satirlar: [] }) })} />);
      await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
      await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.excel }));
      await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
      expect(vi.mocked(xlsxIndir).mock.calls[0][0].satirlar).toEqual([]);
      expect(bilgi).toHaveBeenCalledTimes(1);
      expect(bilgi).toHaveBeenCalledWith(UI_METIN.disaAktar.kayitYok);
    } finally {
      bilgi.mockRestore();
    }
  });
  it('disabled tetik title taşır; ekOgeler ayraçtan sonra listelenir ve onSelect çağrılır', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DisaAktarMenusu tanim={tanimOlustur()} disabled disabledNedeni={UI_METIN.disaAktar.bos} />);
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeDisabled();
    expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.bos);
    expect(tetik.parentElement).toHaveAttribute('title', UI_METIN.disaAktar.bos);
    await user.click(tetik);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    const onSelect = vi.fn();
    rerender(<DisaAktarMenusu tanim={tanimOlustur()} ekOgeler={[{ id: 'acil', etiket: 'Acil Durum Listesi (yazdır)', onSelect }]} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    expect(screen.getAllByRole('menuitem')).toHaveLength(4);
    await user.click(screen.getByRole('menuitem', { name: 'Acil Durum Listesi (yazdır)' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
  it('etkin tetikte disabledNedeni verilse bile düğme title taşımaz', () => {
    render(<DisaAktarMenusu tanim={tanimOlustur()} disabledNedeni={UI_METIN.disaAktar.bos} />);
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeEnabled();
    expect(tetik).not.toHaveAttribute('title');
    expect(tetik.parentElement).not.toHaveAttribute('title');
  });
  // WCAG 2.4.3 (odak sırası): Radix, menü içeriği söküldükten sonra kapanış odağını bir
  // setTimeout(0) ile verir. satirlariGetir bekleyen bir Promise olduğundan tetik o anda hâlâ
  // kilitlidir; düzeltmesiz kodda odak tetiğe verilemez ve sayfa gövdesine düşer (düzeltme
  // öncesi çalıştırmada odaklı öğe `body` olarak ölçüldü). Promise bilerek bekletilir: işlem
  // kapanış anından önce biterse tetik yeniden etkinleşir ve bu senaryo sınanmamış olurdu.
  it('klavyeyle öğe seçildikten sonra odak tetiğe döner (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    let coz: (v: { satirlar: Satir[] }) => void = () => undefined;
    const satirlariGetir = vi.fn(() => new Promise<{ satirlar: Satir[] }>((r) => { coz = r; }));
    render(<DisaAktarMenusu tanim={tanimOlustur({ satirlariGetir })} />);
    const tetik = screen.getByTestId('disa-aktar');
    tetik.focus();
    await user.keyboard('{Enter}');
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(tetik).toBeDisabled();
    coz({ satirlar: [{ ad: 'Ayşe', tutar: 10 }] });
    await waitFor(() => expect(csvIndir).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(tetik).toHaveFocus());
  });
  it('ozetOlustur fırlatırsa hata toast\'ı görünür, yazdırma alanı mount olmaz, belgeAdiylaYazdir çağrılmaz', async () => {
    const user = userEvent.setup();
    render(<><Toaster /><DisaAktarMenusu tanim={tanimOlustur({ ozetOlustur: () => { throw new Error('özet'); } })} /></>);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.pdf }));
    expect(await screen.findByText(UI_METIN.disaAktar.hata)).toBeInTheDocument();
    expect(document.body.querySelector('[data-print-area]')).toBeNull();
    expect(belgeAdiylaYazdir).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId('disa-aktar')).toBeEnabled());
  });
  it('kolon deger() fırlatırsa hata toast\'ı görünür, yazdırma alanı mount olmaz, belgeAdiylaYazdir çağrılmaz', async () => {
    const user = userEvent.setup();
    render(<><Toaster /><DisaAktarMenusu tanim={tanimOlustur({ kolonlar: [{ baslik: 'X', tip: 'metin', deger: () => { throw new Error('deger'); } }] })} /></>);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.pdf }));
    expect(await screen.findByText(UI_METIN.disaAktar.hata)).toBeInTheDocument();
    expect(document.body.querySelector('[data-print-area]')).toBeNull();
    expect(belgeAdiylaYazdir).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId('disa-aktar')).toBeEnabled());
  });
  it('baslikSatirlariUret kampüslü+süzgeçli ve kampüssüz+süzgeçsiz başlık satırlarını üretir', () => {
    expect(baslikSatirlariUret(tanimOlustur(), '14.10.2026')).toEqual([
      'Aidat Listesi',
      'Demo Anaokulu — Merkez',
      UI_METIN.yazdirma.filtre + ': Durum: Gecikmiş',
      UI_METIN.yazdirma.tarih + ': 14.10.2026',
    ]);
    expect(baslikSatirlariUret(tanimOlustur({ kampusEtiketi: undefined, filtreOzeti: null }), '14.10.2026')).toEqual([
      'Aidat Listesi',
      'Demo Anaokulu',
      UI_METIN.yazdirma.filtreYok,
      UI_METIN.yazdirma.tarih + ': 14.10.2026',
    ]);
  });
  it('secenekler öğeleri gizler ve ayraç kuralını korur', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<DisaAktarMenusu tanim={tanimOlustur()} secenekler={{ csv: false }} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent?.trim())).toEqual([UI_METIN.disaAktar.excel, UI_METIN.disaAktar.pdf]);
    expect(screen.getAllByRole('separator')).toHaveLength(1);
    await user.keyboard('{Escape}');
    unmount();
    render(<DisaAktarMenusu tanim={tanimOlustur()} secenekler={{ excel: false, csv: false }} ekOgeler={[{ id: 'ek', etiket: 'Ek', onSelect: vi.fn() }]} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent?.trim())).toEqual([UI_METIN.disaAktar.pdf, 'Ek']);
    expect(screen.getAllByRole('separator')).toHaveLength(1);
  });
});
