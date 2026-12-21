// Kapanış kararı (Y8-3 kartı G4, G5; YÇ-4): ana pencerenin çarpısına basılınca ne olacağını söyleyen saf kural.
// `olagan` → bugünkü kapanış · `yoksay` → hiçbir şey olmaz · `denetle` → yedek gerekip gerekmediği sorulur ·
// `yedekle` → kapanış ekranı ve kapanış yedeği.
import { describe, expect, it } from 'vitest';
import { kapanisKarari, type KapanisGirdisi, type KapanisKarari } from '../src/ana/kurallar/kapanis.ts';

/** Kilidi açık, arka ucu hazır, hiçbir kapanışın sürmediği olağan durum; yedek gerekliliği henüz sorulmamış. */
const TABAN: KapanisGirdisi = {
  duman: false,
  oturumBitiyor: false,
  cikiliyor: false,
  izinli: false,
  kapanisEkraninda: false,
  denetleniyor: false,
  mesgul: false,
  arkaUc: true,
  kilit: 'acik',
  gerekli: undefined,
};

const TABLO: Array<[string, Partial<KapanisGirdisi>, KapanisKarari]> = [
  ['arka uç yok (açılıyor ya da açılış hatası)', { arkaUc: false, kilit: null }, 'olagan'],
  ['parola belirlenmemiş', { kilit: 'parola-yok' }, 'olagan'],
  ['kilit dosyası bozuk', { kilit: 'bozuk' }, 'olagan'],
  ['kilit açık, henüz sorulmadı', {}, 'denetle'],
  ['kilitli, henüz sorulmadı', { kilit: 'kilitli' }, 'denetle'],
  ['kilit açık, veri değişmiş', { gerekli: true }, 'yedekle'],
  ['kilitli, veri değişmiş', { kilit: 'kilitli', gerekli: true }, 'yedekle'],
  ['kilit açık, veri değişmemiş', { gerekli: false }, 'olagan'],
  ['Windows oturumu bitiyor', { oturumBitiyor: true, gerekli: true }, 'olagan'],
  ['duman koşusu', { duman: true, gerekli: true }, 'olagan'],
  ['çıkış zaten sürüyor (app.quit, beklenmeyen hata)', { cikiliyor: true, gerekli: true }, 'olagan'],
  ['denetim bitti, kapanışa izin verildi', { izinli: true }, 'olagan'],
  ['kapanış ekranında çarpı', { kapanisEkraninda: true }, 'yoksay'],
  ['denetim sürerken ikinci çarpı', { denetleniyor: true }, 'yoksay'],
  ['kapanış ekranındayken oturum sonu', { kapanisEkraninda: true, oturumBitiyor: true }, 'olagan'],
  ['kapanış ekranındayken yedeklemeden kapat (çıkış sürüyor)', { kapanisEkraninda: true, cikiliyor: true }, 'olagan'],
  // Y8-4 (G14): geri yükleme ya da kapatma yedeği sürerken çarpı.
  ['geri yükleme sürüyor, arka uç durdurulmuş', { mesgul: true, arkaUc: false, kilit: null }, 'yoksay'],
  ['güvenlik yedeği alınıyor, program kilitli', { mesgul: true, kilit: 'kilitli' }, 'yoksay'],
  ['geri yükleme sürerken yedek gerekliliği bilinse de', { mesgul: true, gerekli: true }, 'yoksay'],
  ['geri yükleme sürerken oturum sonu', { mesgul: true, oturumBitiyor: true, arkaUc: false, kilit: null }, 'olagan'],
  ['geri yükleme sürerken çıkış zaten başlamış', { mesgul: true, cikiliyor: true }, 'olagan'],
];

describe('kapanisKarari', () => {
  it('YÇ-4, GK-8: karar tablosu yirmi bir durumda', () => {
    expect(TABLO).toHaveLength(21);
  });

  for (const [ad, fark, beklenen] of TABLO) {
    it(`YÇ-4: ${ad} → ${beklenen}`, () => {
      expect(kapanisKarari({ ...TABAN, ...fark })).toBe(beklenen);
    });
  }

  it('YÇ-4: arka uç yokken yedek gerekliliği ne olursa olsun olağan kapanış', () => {
    for (const gerekli of [undefined, true, false]) {
      for (const kilit of [null, 'acik', 'kilitli'] as const) {
        expect(kapanisKarari({ ...TABAN, arkaUc: false, kilit, gerekli })).toBe('olagan');
      }
    }
  });

  it('YÇ-4: duman, oturum sonu ve süren çıkış her durumu ezer', () => {
    const durumlar: Array<Partial<KapanisGirdisi>> = [
      {},
      { kapanisEkraninda: true },
      { denetleniyor: true },
      { mesgul: true },
      { gerekli: true },
      { kilit: 'kilitli', gerekli: true },
    ];
    for (const ezen of [{ duman: true }, { oturumBitiyor: true }, { cikiliyor: true }]) {
      for (const d of durumlar) expect(kapanisKarari({ ...TABAN, ...d, ...ezen })).toBe('olagan');
    }
  });
});
