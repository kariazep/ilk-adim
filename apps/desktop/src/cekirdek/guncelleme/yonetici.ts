// Güncelleme yöneticisi (Y8-5 kartı A2; G1 – G4, G6; L2, L3, L9, L-11). Electron ve electron-updater ithal ETMEZ:
// kütüphaneye dokunan parça (`Guncelleyici`) ana süreçte kurulur ve buraya verilir.
//
// Ne zaman (G1, L2): `baslat()`tan 60 sn sonra, ardından her denetimden 24 saat sonra. Sayaç yöneticinin kendisindedir
// (gece işleri zamanlayıcısına girmez) ve süreci açık tutmaz (`unref`). `durdur()` sayacı kaldırır, süren işi beklemez;
// sonra gelen denetim hiçbir şey yapmaz. Aynı anda tek denetim koşar: süren denetim varken gelen istek aynı sözü bekler;
// indirme sürerken gelen istek hiçbir şey yapmadan döner (durum `indiriliyor` gösterir).
//
// Akış (G2, G4): yeni sürüm yalnız kuruludan büyük `x.y.z` ise vardır (surum.ts). Varsa indirme hemen başlar
// (`indiriliyor`, yüzde 0 – 100 tamsayı), bitince `hazir`. `hazir` iken aynı sürüm yeniden indirilmez; daha yeni sürüm
// gelirse o indirilir. Denetim "yok" derse aşama `bos`a döner. Denetim sürerken aşama `denetleniyor`dur; `hazir` iken
// yapılan denetim aşamayı değiştirmez (şerit ve kurulum düğmesi denetim boyunca kaybolmaz) ve ulaşılamazsa hazır
// güncelleme kaybolmaz.
//
// Hatalar (G3, L3): kendiliğinden turun hatası yalnız günlüğe yazılır, `sonHata` değişmez, sonraki turda yeniden denenir.
// Elle denetimde (ve onun başlattığı indirmede) hata `sonHata`ya yazılır: denetimin hatası → `baglanti` (güncelleyici
// denetimde yalnız ulaşılamayınca fırlatır), indirmede `GuncellemeDogrulamaHatasi` → `dogrulama`, indirmenin öbür
// hatası → `bilinmeyen`. Başarılı her denetim `sonHata`yı siler ve `sonDenetim`i günceller.
//
// Günlük (L-11): `guncelleme-denetim { tur, durum, surum? }` (`tur`: `kendiliginden` / `elle`; `durum`: `guncel`,
// `yeni`, `baglanti`) ve `guncelleme-indirme { durum, surum }` (`durum`: `basladi`, `tamam`, `dogrulama`,
// `bilinmeyen`). Hata iletisi, adres, yol ve not metni yazılmaz; sürüm yalnız geçerli `x.y.z` ise yazılır.
import type { GuncellemeDurumu, GuncellemeHatasi } from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../gunluk.ts';
import { notlariDuzMetneCevir } from './notlar.ts';
import { surumBuyukMu } from './surum.ts';

/** İndirilen dosyanın özeti beklenene uymadı (kütüphanenin özet hatası buna çevrilir). */
export class GuncellemeDogrulamaHatasi extends Error {
  constructor() {
    super('İndirilen güncelleme doğrulanamadı');
    this.name = 'GuncellemeDogrulamaHatasi';
  }
}

export interface Guncelleyici {
  /** Yeni sürüm varsa sürümünü ve ham notlarını verir, yoksa null. Ulaşılamazsa fırlatır. */
  denetle(): Promise<{ surum: string; notlar: unknown } | null>;
  /** Son denetlenen sürümü indirir. Özet tutmazsa GuncellemeDogrulamaHatasi fırlatır. */
  indir(ilerleme: (yuzde: number) => void): Promise<void>;
}

export type YoneticiDurumu = Omit<GuncellemeDurumu, 'engel'>;

export interface GuncellemeYoneticisi {
  baslat(): void;
  durum(): YoneticiDurumu;
  /** Elle denetim; fırlatmaz. */
  denetle(): Promise<void>;
  /** Kurulum başlatılamadığında: aşama `bos`a döner, sonraki denetim yeniden indirir. */
  kurulamadi(): void;
  durdur(): void;
}

type Tur = 'kendiliginden' | 'elle';

const ILK_GECIKME_MS = 60_000;
const ARALIK_MS = 86_400_000;

export function guncellemeYoneticisi(girdi: {
  surum: string;
  etkin: boolean;
  guncelleyici: Guncelleyici;
  gunluk: Gunluk;
  simdi: () => number;
}): GuncellemeYoneticisi {
  const { etkin, guncelleyici, gunluk, simdi } = girdi;
  let durum: YoneticiDurumu = {
    surum: girdi.surum,
    etkin,
    asama: 'bos',
    yeniSurum: null,
    notlar: null,
    yuzde: null,
    sonDenetim: null,
    sonHata: null,
  };
  let sayac: NodeJS.Timeout | null = null;
  let basladi = false;
  let durduruldu = false;
  let denetim: Promise<void> | null = null;
  let indiriliyor = false;

  const bos = (): void => {
    durum = { ...durum, asama: 'bos', yeniSurum: null, notlar: null, yuzde: null };
  };

  function indir(surum: string, notlar: string | null, tur: Tur): void {
    indiriliyor = true;
    durum = { ...durum, asama: 'indiriliyor', yeniSurum: surum, notlar, yuzde: 0 };
    gunluk.bilgi('guncelleme-indirme', { durum: 'basladi', surum });
    const ilerleme = (yuzde: number): void => {
      if (durum.asama !== 'indiriliyor' || !Number.isFinite(yuzde)) return;
      durum = { ...durum, yuzde: Math.min(100, Math.max(0, Math.round(yuzde))) };
    };
    void (async () => {
      try {
        await guncelleyici.indir(ilerleme);
        durum = { ...durum, asama: 'hazir', yuzde: null };
        gunluk.bilgi('guncelleme-indirme', { durum: 'tamam', surum });
      } catch (hata) {
        const tip: GuncellemeHatasi = hata instanceof GuncellemeDogrulamaHatasi ? 'dogrulama' : 'bilinmeyen';
        bos();
        if (tur === 'elle') durum = { ...durum, sonHata: tip };
        gunluk.uyari('guncelleme-indirme', { durum: tip, surum });
      } finally {
        indiriliyor = false;
      }
    })();
  }

  async function denetimYap(tur: Tur): Promise<void> {
    const hazirdi = durum.asama === 'hazir';
    if (!hazirdi) durum = { ...durum, asama: 'denetleniyor' };
    let sonuc: { surum: string; notlar: unknown } | null;
    try {
      sonuc = await guncelleyici.denetle();
    } catch {
      if (!hazirdi) bos();
      if (tur === 'elle') durum = { ...durum, sonHata: 'baglanti' };
      gunluk.uyari('guncelleme-denetim', { tur, durum: 'baglanti' });
      return;
    }
    durum = { ...durum, sonDenetim: new Date(simdi()).toISOString(), sonHata: null };
    const surum = sonuc?.surum;
    if (typeof surum !== 'string' || !surumBuyukMu(surum, girdi.surum)) {
      bos();
      gunluk.bilgi('guncelleme-denetim', { tur, durum: 'guncel' });
      return;
    }
    gunluk.bilgi('guncelleme-denetim', { tur, durum: 'yeni', surum });
    const notlar = notlariDuzMetneCevir(sonuc?.notlar);
    if (hazirdi && durum.yeniSurum === surum) {
      durum = { ...durum, notlar };
      return;
    }
    indir(surum, notlar, tur);
  }

  function tur(t: Tur): Promise<void> {
    if (!etkin || durduruldu) return Promise.resolve();
    if (denetim !== null) return denetim;
    if (indiriliyor) return Promise.resolve();
    denetim = denetimYap(t).finally(() => {
      denetim = null;
    });
    return denetim;
  }

  function zamanla(ms: number): void {
    if (durduruldu) return;
    sayac = setTimeout(() => {
      sayac = null;
      void tur('kendiliginden').then(() => zamanla(ARALIK_MS));
    }, ms);
    sayac.unref();
  }

  return {
    baslat() {
      if (!etkin || basladi || durduruldu) return;
      basladi = true;
      zamanla(ILK_GECIKME_MS);
    },
    durum: () => ({ ...durum }),
    denetle: () => tur('elle'),
    kurulamadi() {
      if (indiriliyor) return;
      bos();
    },
    durdur() {
      durduruldu = true;
      if (sayac !== null) clearTimeout(sayac);
      sayac = null;
    },
  };
}
