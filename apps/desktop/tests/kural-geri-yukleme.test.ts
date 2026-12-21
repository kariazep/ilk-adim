// Geri yüklemenin saf kuralları (Y8-4 kartı G1, A2; GK-2): hangi aşamadan geri yükleme açılabilir, güvenlik yedeği
// gerekir mi, eski veri silinir mi yoksa kenara mı alınır; çekirdeğin adımı ekranda hangi adımdır.
import { describe, expect, it } from 'vitest';
import type { AcilisDurumu, GeriYuklemeAdimi } from '../../../packages/shared/src/masaustu-kopru.js';
import { geriYuklemeAdimi, geriYuklemeKurali, type GeriYuklemeKurali } from '../src/ana/kurallar/geri-yukleme.ts';

const hata = (neden: 'veritabani' | 'sirlar' | 'veri-koku-kullanimda' | 'yedek'): AcilisDurumu => ({
  asama: 'hata',
  neden,
  geriYuklenebilir: true,
  oncekiVeri: true,
});
const KENARA: GeriYuklemeKurali = { giris: 'hata', guvenlikYedegi: false, eskiyiSakla: true };

const TABLO: Array<[string, AcilisDurumu, GeriYuklemeKurali | null]> = [
  ['Ayarlar, kilit açık', { asama: 'hazir', donus: null }, { giris: 'ayar', guvenlikYedegi: true, eskiyiSakla: false }],
  ['okul yok', { asama: 'kurulum-gerekli' }, { giris: 'kurulum', guvenlikYedegi: false, eskiyiSakla: false }],
  ['veritabanı açılmadı', hata('veritabani'), KENARA],
  ['güvenlik anahtarları okunamadı', hata('sirlar'), KENARA],
  ['sır kurtarma', { asama: 'sir-kurtarma', beklemeSn: 0 }, KENARA],
  ['kilit bozuk', { asama: 'kilit-bozuk' }, KENARA],
  ['kopya kapalı', { asama: 'kopya-kapali', tarih: null }, { giris: 'kopya-kapali', guvenlikYedegi: false, eskiyiSakla: false }],
  ['göç yedeği alınamadı', hata('yedek'), null],
  ['veri kökü kullanımda', hata('veri-koku-kullanimda'), null],
  ['kilitli', { asama: 'kilitli', beklemeSn: 0 }, null],
  ['parola belirlenmemiş', { asama: 'parola-belirle' }, null],
  ['yedek klasörü soruluyor', { asama: 'yedek-klasoru' }, null],
  ['açılıyor', { asama: 'aciliyor', ilkKurulum: false, yuzde: 10 }, null],
  ['kapanıyor', { asama: 'kapaniyor', adim: null, hata: null }, null],
  ['sihirbaz zaten açık', { asama: 'geri-yukleme', giris: 'ayar' }, null],
  ['geri yükleme sürüyor', { asama: 'geri-yukleniyor', adim: 'denetim' }, null],
  ['sonuç ekranı', { asama: 'geri-yukleme-bitti', sonuc: { tamam: false, hata: 'bozuk' } }, null],
  ['kopya kapatılıyor', { asama: 'kopya-kapatiliyor', adim: null, hata: null }, null],
];

describe('geriYuklemeKurali (G1)', () => {
  it.each(TABLO)('GK-2: %s', (_ad, durum, beklenen) => {
    expect(geriYuklemeKurali(durum)).toStrictEqual(beklenen);
  });

  it('GK-2: tanınmayan aşama ve tanınmayan hata nedeni → giriş yok', () => {
    expect(geriYuklemeKurali({ asama: 'yeni-asama' } as unknown as AcilisDurumu)).toBeNull();
    expect(geriYuklemeKurali({ asama: 'hata', neden: 'yeni-neden' } as unknown as AcilisDurumu)).toBeNull();
  });
});

describe('geriYuklemeAdimi (A2)', () => {
  const ADIMLAR: Array<[string, GeriYuklemeAdimi]> = [
    ['acma', 'denetim'],
    ['denetim', 'denetim'],
    ['surum', 'denetim'],
    ['hazirlik', 'denetim'],
    ['kume', 'kurulum'],
    ['dosyalar', 'dosyalar'],
    ['sirlar', 'tamamlama'],
    ['kilit', 'tamamlama'],
    ['acilis', 'tamamlama'],
    ['indir', 'tamamlama'],
    ['hazir', 'tamamlama'],
    ['takas', 'tamamlama'],
  ];
  it.each(ADIMLAR)('çekirdek adımı %s → %s', (cekirdek, ekran) => {
    expect(geriYuklemeAdimi(cekirdek)).toBe(ekran);
  });
});
