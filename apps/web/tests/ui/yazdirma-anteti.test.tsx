// apps/web/tests/ui/yazdirma-anteti.test.tsx
// G93-E Görev A2-1 — `YazdirmaAnteti`/`YazdirmaAltBilgi` (components/ui/
// yazdirma-anteti.tsx) yazdırma alanlarının ortak antet sözleşmesi.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { YazdirmaAnteti, YazdirmaAltBilgi } from '../../src/components/ui/yazdirma-anteti';
import { UI_METIN } from '../../src/components/ui/messages';
import { URUN_ADI } from '../../src/lib/brand';

afterEach(() => {
  vi.useRealTimers();
});

describe('YazdirmaAnteti — içerik', () => {
  it('okul adı + belge adı render eder', () => {
    render(<YazdirmaAnteti okulAdi="Demo Anaokulu" belgeAdi="Sağlık Listesi" />);
    expect(screen.getByText('Demo Anaokulu')).toBeInTheDocument();
    expect(screen.getByText('Sağlık Listesi')).toBeInTheDocument();
  });

  it('kampusEtiketi YOKKEN kampüs satırı yok, VERİLİNCE görünür (G20 Faz 5C kalıbı)', () => {
    const { rerender } = render(<YazdirmaAnteti okulAdi="Demo Anaokulu" belgeAdi="Rapor" />);
    expect(screen.queryByText('Merkez Kampüs')).not.toBeInTheDocument();

    rerender(<YazdirmaAnteti okulAdi="Demo Anaokulu" belgeAdi="Rapor" kampusEtiketi="Merkez Kampüs" />);
    expect(screen.getByText('Merkez Kampüs')).toBeInTheDocument();
  });

  it('tarih verilmezse bugünü dd.MM.yyyy ile basar, verilince VERİLENİ basar', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-24T09:00:00'));
    const { rerender } = render(<YazdirmaAnteti okulAdi="Demo Anaokulu" belgeAdi="Rapor" />);
    expect(screen.getByText(`${UI_METIN.yazdirma.tarih}: 24.09.2026`)).toBeInTheDocument();

    rerender(<YazdirmaAnteti okulAdi="Demo Anaokulu" belgeAdi="Rapor" tarih="01.01.2025" />);
    expect(screen.getByText(`${UI_METIN.yazdirma.tarih}: 01.01.2025`)).toBeInTheDocument();
  });

  it('filtreOzeti undefined İKEN filtre satırı YOK', () => {
    render(<YazdirmaAnteti okulAdi="Demo Anaokulu" belgeAdi="Rapor" />);
    expect(screen.queryByText(UI_METIN.yazdirma.filtreYok)).not.toBeInTheDocument();
    expect(screen.queryByText(`${UI_METIN.yazdirma.filtre}:`)).not.toBeInTheDocument();
  });

  it('filtreOzeti null İKEN "Filtre uygulanmadı" basar', () => {
    render(<YazdirmaAnteti okulAdi="Demo Anaokulu" belgeAdi="Rapor" filtreOzeti={null} />);
    expect(screen.getByText(UI_METIN.yazdirma.filtreYok)).toBeInTheDocument();
  });

  it('filtreOzeti string İKEN değer KENDİ düğümünde tam eşleşir + "Filtre" etiketi görünür', () => {
    render(<YazdirmaAnteti okulAdi="Demo Anaokulu" belgeAdi="Rapor" filtreOzeti="Sınıf: Papatya" />);
    expect(screen.getByText('Sınıf: Papatya')).toBeInTheDocument();
    expect(screen.getByText(`${UI_METIN.yazdirma.filtre}:`)).toBeInTheDocument();
  });

  it('logoUrl verilince <img> render eder, YOKKEN marka Logo (svg) render eder', () => {
    const { container, rerender } = render(
      <YazdirmaAnteti okulAdi="Demo Anaokulu" belgeAdi="Rapor" logoUrl="https://ornek.test/logo.png" />,
    );
    const img = container.querySelector('img[src="https://ornek.test/logo.png"]');
    expect(img).not.toBeNull();
    expect(screen.queryByRole('img', { name: URUN_ADI })).not.toBeInTheDocument();

    rerender(<YazdirmaAnteti okulAdi="Demo Anaokulu" belgeAdi="Rapor" logoUrl={null} />);
    expect(screen.getByRole('img', { name: URUN_ADI })).toBeInTheDocument();
  });

  // İnceleme Odağı 4 (plan) — serif/sans ayrımı yalnız `data-print-yazi`
  // özniteliğiyle, `@media print` içinde uygulanır; antet KÖKÜNDE ekranı da
  // etkileyecek bir `font-serif` sınıfı YAZILMAZ.
  it('kökte font-serif sınıfı YOK (serif/sans ayrımı yalnız data-print-yazi özniteliğiyle)', () => {
    const { container } = render(<YazdirmaAnteti okulAdi="Demo Anaokulu" belgeAdi="Rapor" />);
    expect(container.querySelector('header')?.className).not.toContain('font-serif');
  });
});

describe('YazdirmaAltBilgi — koşullu satırlar', () => {
  it('tarih ve sayfa notu YOKKEN hiçbir satır render etmez', () => {
    const { container } = render(<YazdirmaAltBilgi />);
    expect(container.querySelector('footer')?.textContent).toBe('');
  });

  // Y5-6 — altbilgide hesabın adı yok: tarih verilince yalnız tarih satırı basılır.
  it('tarih verilince yalnız tarihi basar; hesap adı satırı yok', () => {
    const { container } = render(<YazdirmaAltBilgi tarih="24.09.2026" />);
    const satirlar = Array.from(container.querySelectorAll('footer p')).map((p) => p.textContent);
    expect(satirlar).toEqual(['24.09.2026']);
  });

  it('sayfaNotu bağımsız olarak render edilir', () => {
    render(<YazdirmaAltBilgi sayfaNotu="* Islak imza ile asılması önerilir." />);
    expect(screen.getByText('* Islak imza ile asılması önerilir.')).toBeInTheDocument();
  });
});
