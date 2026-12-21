// apps/web/tests/ui/yazdirma-tablosu.test.tsx
// G109 T4 — `YazdirmaTablosu` (components/ui/yazdirma-tablosu.tsx): ortak dışa
// aktarma menüsünün "PDF raporu" çıktısının tablo gövdesi. Hücre biçimleri
// lib/disa-aktarim.ts biçimleyicilerinden gelir; antet ve altbilgi
// yazdirma-anteti.tsx'in mevcut bileşenleridir.
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { YazdirmaTablosu } from '../../src/components/ui/yazdirma-tablosu';
import { UI_METIN } from '../../src/components/ui/messages';
import type { ExcelKolon } from '../../src/lib/excel';

interface Satir { ad: string; tutar: number; vade: Date; not: string | null }
const KOLONLAR: ExcelKolon<Satir>[] = [
  { baslik: 'Öğrenci', deger: (s) => s.ad, tip: 'metin' },
  { baslik: 'Tutar', deger: (s) => s.tutar, tip: 'sayi' },
  { baslik: 'Vade Tarihi', deger: (s) => s.vade, tip: 'tarih' },
  { baslik: 'Not', deger: (s) => s.not, tip: 'metin' },
];
const SATIRLAR: Satir[] = [{ ad: 'Ayşe Çelik', tutar: 1250.5, vade: new Date('2026-10-05T00:00:00Z'), not: null }];

describe('YazdirmaTablosu', () => {
  it('antet, özet, tablo başlıkları ve altbilgi — sayı sağa hizalı tr-TR, tarih gg.aa.yyyy, boş değer —', () => {
    const { container } = render(
      <YazdirmaTablosu okulAdi="Demo Anaokulu" belgeAdi="Aidat Listesi" kampusEtiketi="Merkez Kampüs"
        filtreOzeti="Durum: Gecikmiş" kolonlar={KOLONLAR} satirlar={SATIRLAR}
        ozet={[{ etiket: 'Toplam tutar', deger: '1.250,50 ₺' }]} tarih="14.10.2026" />,
    );
    expect(screen.getByText('Demo Anaokulu')).toBeInTheDocument();
    expect(screen.getByText('Aidat Listesi')).toBeInTheDocument();
    expect(screen.getByText('Durum: Gecikmiş')).toBeInTheDocument();
    expect(screen.getByText('Toplam tutar')).toBeInTheDocument();
    const tablo = screen.getByRole('table');
    expect(within(tablo).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Öğrenci', 'Tutar', 'Vade Tarihi', 'Not']);
    const hucreler = within(tablo).getAllByRole('cell').map((td) => td.textContent);
    expect(hucreler).toEqual(['Ayşe Çelik', '1.250,5', '05.10.2026', UI_METIN.disaAktar.bosDeger]);
    expect(within(tablo).getAllByRole('cell')[1]).toHaveClass('text-right');
    // Y5-6 — altbilgi yalnız tarih ve kayıt sayısını taşır; hesabın adı yok.
    const altBilgi = Array.from(container.querySelectorAll('footer p')).map((p) => p.textContent);
    expect(altBilgi).toEqual(['14.10.2026', UI_METIN.disaAktar.toplamKayit(1)]);
  });

  it('satır yoksa tek bir "kayıt yok" satırı basar; altbilgi yalnız tarih ve kayıt sayısı', () => {
    const { container } = render(
      <YazdirmaTablosu okulAdi="Demo" belgeAdi="Rapor" filtreOzeti={null} kolonlar={KOLONLAR} satirlar={[]} tarih="14.10.2026" />,
    );
    expect(screen.getByText(UI_METIN.disaAktar.kayitYok)).toBeInTheDocument();
    const altBilgi = Array.from(container.querySelectorAll('footer p')).map((p) => p.textContent);
    expect(altBilgi).toEqual(['14.10.2026', UI_METIN.disaAktar.toplamKayit(0)]);
    expect(screen.getByText(UI_METIN.yazdirma.filtreYok)).toBeInTheDocument();
  });

  it("tip: 'metin' kolonundaki sayı binlik ayraçsız basılır (yıl 2026, 2.026 değil)", () => {
    const yilKolonu: ExcelKolon<Satir>[] = [{ baslik: 'Yıl', deger: () => 2026, tip: 'metin' }];
    render(<YazdirmaTablosu okulAdi="Demo" belgeAdi="Rapor" filtreOzeti={null} kolonlar={yilKolonu} satirlar={SATIRLAR} />);
    const hucreler = within(screen.getByRole('table')).getAllByRole('cell').map((td) => td.textContent);
    expect(hucreler).toEqual(['2026']);
    expect(within(screen.getByRole('table')).getAllByRole('cell')[0]).not.toHaveClass('text-right');
  });

  it('tarih verilmezse antet ve altbilgi AYNI İstanbul gününü basar', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-10-14T21:30:00Z'));
      const { container } = render(
        <YazdirmaTablosu okulAdi="Demo" belgeAdi="Rapor" filtreOzeti={null} kolonlar={KOLONLAR}
          satirlar={SATIRLAR} />,
      );
      expect(screen.getByText(`${UI_METIN.yazdirma.tarih}: 15.10.2026`)).toBeInTheDocument();
      expect(container.querySelector('footer p')?.textContent).toBe('15.10.2026');
    } finally {
      vi.useRealTimers();
    }
  });

  it("'para' kolonu iki ondalık + ₺ ile ve sağa hizalı basılır (K-G109-7)", () => {
    const paraKolonu: ExcelKolon<Satir>[] = [{ baslik: 'Tutar', deger: (s) => s.tutar, tip: 'para' }];
    render(<YazdirmaTablosu okulAdi="Demo" belgeAdi="Rapor" filtreOzeti={null} kolonlar={paraKolonu} satirlar={SATIRLAR} />);
    const tablo = screen.getByRole('table');
    const hucre = within(tablo).getAllByRole('cell')[0];
    expect(hucre.textContent).toBe('1.250,50 ₺');
    expect(hucre).toHaveClass('text-right', 'tabular-nums');
    expect(within(tablo).getAllByRole('columnheader')[0]).toHaveClass('text-right');
  });
});
