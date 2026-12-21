import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AdimPatikasi, type AdimTanimi } from '../../src/components/ui/adim-patikasi';
import { UI_METIN } from '../../src/components/ui/messages';

// Yedi adımlı bir sihirbaz örneği (Y3-3'te silinen ön kayıt sihirbazının biçimi): dördü tamam, biri sırada, ikisi bekliyor.
// Uzun etiketler ('Sağlık & Özel Durum', 'Onay & Gönder') dar ekranda sarma düzeltmesinin asıl konusudur:
// flex öğesinin `min-width: auto` değeri sütunu en uzun sözcüğe göre genişletir ve son etiket kartın dışına çıkar;
// `min-w-0` + `break-words` 640 px ve üstü içindir (yedi sütun, her etiket kendi noktasının altında).
// K-G113-21: 640 px altında yalnız sıradaki adımın etiketi görünür, öbür altı öğe ekran okuyucuya özel (sr-only) kalır.
// jsdom yerleşimi ve medya sorgusunu ölçemediği için bu dosya sınıf sözleşmesini kilitler; gerçek tarayıcı ölçümü
// (320 / 375'te görünür etiket 1 ve tek satır, 640 / 768'de yedi etiket ve en çok iki satır) Fable turundadır.
const ADIMLAR: AdimTanimi[] = [
  { id: 'okulDonem', etiket: 'Okul & Dönem', durum: 'tamam' },
  { id: 'cocuk', etiket: 'Çocuk', durum: 'tamam' },
  { id: 'veli', etiket: 'Veli', durum: 'tamam' },
  { id: 'beyan', etiket: 'Öncelik Beyanı', durum: 'tamam' },
  { id: 'saglik', etiket: 'Sağlık & Özel Durum', durum: 'sirada' },
  { id: 'belgeler', etiket: 'Gerekli Belgeler', durum: 'bekliyor' },
  { id: 'onay', etiket: 'Onay & Gönder', durum: 'bekliyor' },
];

describe('AdimPatikasi', () => {
  it('her adım öğesi min-w-0 ve break-words taşır; sıradaki dışındaki öğeler max-sm:sr-only taşır, sıradaki taşımaz; öğe ve etiketi kesilmez (truncate, whitespace-nowrap yok)', () => {
    render(<AdimPatikasi adimlar={ADIMLAR} ariaLabel="Sihirbaz adımları" />);
    const ogeler = screen.getAllByRole('listitem');
    expect(ogeler).toHaveLength(7);
    ogeler.forEach((oge, sira) => {
      expect(oge).toHaveClass('min-w-0', 'break-words');
      if (ADIMLAR[sira].durum === 'sirada') {
        expect(oge).not.toHaveClass('max-sm:sr-only');
      } else {
        expect(oge).toHaveClass('max-sm:sr-only');
      }
      for (const dugum of [oge, ...Array.from(oge.querySelectorAll('*'))]) {
        expect(dugum).not.toHaveClass('truncate');
        expect(dugum).not.toHaveClass('whitespace-nowrap');
      }
    });
    // Yedi öğenin altısı dar ekranda gizlenir, yalnız sıradaki öğe görünür kalır.
    expect(ogeler.filter((oge) => oge.classList.contains('max-sm:sr-only'))).toHaveLength(6);
  });

  it('durum sözcükleri UI_METIN.adimPatikasi metinleriyle, ekran okuyucuya özel (sr-only) olarak her öğede okunur', () => {
    render(<AdimPatikasi adimlar={ADIMLAR} ariaLabel="Sihirbaz adımları" />);
    const ogeler = screen.getAllByRole('listitem');
    ogeler.forEach((oge, sira) => {
      const sozcuk = within(oge).getByText(UI_METIN.adimPatikasi[ADIMLAR[sira].durum], { exact: false });
      expect(sozcuk).toHaveClass('sr-only');
    });
  });

  it('görünür özet UI_METIN.adimPatikasi.ozet(4, 7) metnidir ve ekran okuyucuya özel değildir', () => {
    render(<AdimPatikasi adimlar={ADIMLAR} ariaLabel="Sihirbaz adımları" />);
    const ozet = UI_METIN.adimPatikasi.ozet(4, 7);
    expect(ozet).toBe('4/7 tamamlandı');
    const dugum = screen.getByText(ozet);
    expect(dugum).toBeInTheDocument();
    expect(dugum).not.toHaveClass('sr-only');
  });

  it('yalnız sıradaki adım aria-current="step" taşır', () => {
    render(<AdimPatikasi adimlar={ADIMLAR} ariaLabel="Sihirbaz adımları" />);
    const ogeler = screen.getAllByRole('listitem');
    ogeler.forEach((oge, sira) => {
      if (ADIMLAR[sira].durum === 'sirada') {
        expect(oge).toHaveAttribute('aria-current', 'step');
      } else {
        expect(oge).not.toHaveAttribute('aria-current');
      }
    });
  });
});
