// Güncelleme akışı (Y8-5 kartı A3, G10, L6, L7, L8, L-11): indirilmiş güncellemenin kurulum sırası. Electron'ı ithal
// etmez; yönetici, arka uç, pencere ve kurucu girdidir (giris.ts verir; geri yükleme akışının düzeni).
//
// Sıra (L6): (1) ön koşullar → (2) `yedek.al('guncelleme')` → (3) kapı sayfası `guncelleniyor` + kilit → (4) arka ucun
// durması → (5) kurucu → çıkış. Yedek alınamazsa (2)'de durulur, program olduğu gibi çalışır. Arka uç süresinde durmazsa
// ya da kurucu başlatılamazsa kurucu çalışmaz, yönetici `kurulamadi()` alır ve arka uç yeniden açılır (kilit ekranı).
// Paketsiz çalıştırmada kurucu başlatılmaz (L7): günlüğe `paketsiz` yazılır ve program kapanır.
// Ön koşullar (L8): yöneticinin aşaması ve açılış durumu `hazir`, çıkış yok, akış boşta; değilse `hazir-degil` (geri
// yükleme, ilk kurulum, sır kurtarma ve kapanış sürerken açılış durumu zaten `hazir` değildir). Engel: tören penceresi
// açık (`toren`) ya da yedek alınıyor (`yedek-suruyor`).
// Günlüğe yalnız `guncelleme-kurulum { adim, durum }` yazılır (L-11).
import type {
  AcilisDurumu,
  GuncellemeEngeli,
  GuncellemeKurSonucu,
  YedekAlmaSonucu,
} from '../../../../packages/shared/src/masaustu-kopru.js';
import type { GuncellemeYoneticisi } from '../cekirdek/guncelleme/yonetici.ts';
import type { Gunluk } from '../cekirdek/gunluk.ts';
import type { YedekYoneticisi } from '../cekirdek/yedek/yonetici.ts';
import type { KurucuSonucu } from './guncelleyici.ts';

export interface GuncellemeAkisiGirdisi {
  gunluk: Gunluk;
  yonetici: { durum(): Pick<ReturnType<GuncellemeYoneticisi['durum']>, 'asama'>; kurulamadi(): void };
  acilisDurumu: () => AcilisDurumu;
  /** Hazır arka ucun yedek yöneticisi; hazır değilken ya da durdurulmuşken null. */
  arkaUcAl: () => {
    readonly yedek: { al(neden: 'guncelleme'): Promise<YedekAlmaSonucu>; durum(): Pick<ReturnType<YedekYoneticisi['durum']>, 'suren'> };
  } | null;
  cikiliyorMu: () => boolean;
  /** Kura töreni (Sahne) penceresi açık. */
  torenAcikMi: () => boolean;
  /** Ana pencere kapı sayfasına gider (kaydedilmemiş değişiklik sorusu burada çıkar); "Sayfada kal" → false. */
  kapiyaGec: () => Promise<boolean>;
  /** Program kilitlenir, ikincil pencereler sormadan kapanır. */
  kilitle: () => void;
  /** Arka uç durur; süresi içinde durmadıysa false. */
  durdur: () => Promise<boolean>;
  /** Arka uç baştan açılır. */
  ac: () => Promise<boolean>;
  kurucuyuBaslat: () => KurucuSonucu;
  /** Program kapanır (kapanış yedeği alınmaz: çıkış sürerken pencere olağan kapanır). */
  cik: () => void;
}

export interface GuncellemeAkisi {
  /** `hazir` iken kurulumu şu an engelleyen neden. */
  engel(): GuncellemeEngeli | null;
  kur(): Promise<GuncellemeKurSonucu>;
  /** Kapı sayfası `guncelleniyor` aşamasını gösterir. */
  guncelleniyorMu(): boolean;
  /** Kurulum isteği yürüyor (yedekten çıkışa dek): pencerenin çarpısı yoksayılır. */
  mesgulMu(): boolean;
}

const HAZIR_DEGIL: GuncellemeKurSonucu = { durum: 'hazir-degil' };
const KURULAMADI: GuncellemeKurSonucu = { durum: 'kurulamadi' };

export function guncellemeAkisi(girdi: GuncellemeAkisiGirdisi): GuncellemeAkisi {
  const { gunluk } = girdi;
  let mesgul = false;
  let guncelleniyor = false;

  const yaz = (adim: 'yedek' | 'durdurma' | 'kurucu', durum: 'tamam' | 'hata' | 'paketsiz'): void => {
    if (durum === 'tamam') gunluk.bilgi('guncelleme-kurulum', { adim, durum });
    else gunluk.uyari('guncelleme-kurulum', { adim, durum });
  };

  function engel(): GuncellemeEngeli | null {
    if (girdi.torenAcikMi()) return 'toren';
    return girdi.arkaUcAl()?.yedek.durum().suren != null ? 'yedek-suruyor' : null;
  }

  function hazirMi(): boolean {
    return (
      !mesgul &&
      !girdi.cikiliyorMu() &&
      girdi.yonetici.durum().asama === 'hazir' &&
      girdi.acilisDurumu().asama === 'hazir' &&
      girdi.arkaUcAl() !== null
    );
  }

  // Kurulum başlatılamadı: arka uç yeniden açılır (kilit ekranı gelir), sonraki denetim yeniden indirir.
  async function geriDon(): Promise<GuncellemeKurSonucu> {
    girdi.yonetici.kurulamadi();
    guncelleniyor = false;
    try {
      await girdi.ac();
    } finally {
      mesgul = false;
    }
    return KURULAMADI;
  }

  async function kur(): Promise<GuncellemeKurSonucu> {
    if (!hazirMi()) return HAZIR_DEGIL;
    const neden = engel();
    if (neden !== null) return { durum: 'engelli', neden };
    const arkaUc = girdi.arkaUcAl();
    if (arkaUc === null) return HAZIR_DEGIL;
    mesgul = true;

    let yedek: YedekAlmaSonucu;
    try {
      yedek = await arkaUc.yedek.al('guncelleme');
    } catch {
      yedek = { tamam: false, hata: 'bilinmeyen' };
    }
    if (!yedek.tamam) {
      yaz('yedek', 'hata');
      mesgul = false;
      return { durum: 'yedek-alinamadi', hata: yedek.hata };
    }
    yaz('yedek', 'tamam');
    if (girdi.cikiliyorMu()) {
      mesgul = false;
      return HAZIR_DEGIL;
    }

    guncelleniyor = true; // kapı sayfası ilk yoklamada `guncelleniyor`u görür
    if (!(await girdi.kapiyaGec())) {
      guncelleniyor = false;
      mesgul = false;
      return HAZIR_DEGIL;
    }
    girdi.kilitle();

    if (!(await girdi.durdur())) {
      yaz('durdurma', 'hata');
      return geriDon();
    }
    yaz('durdurma', 'tamam');

    let kurucu: KurucuSonucu;
    try {
      kurucu = girdi.kurucuyuBaslat();
    } catch {
      kurucu = 'baslamadi';
    }
    if (kurucu === 'baslamadi') {
      yaz('kurucu', 'hata');
      return geriDon();
    }
    yaz('kurucu', kurucu === 'basladi' ? 'tamam' : 'paketsiz');
    girdi.cik();
    // Kurulum başladı: söz çözülmez (pencere kapı sayfasındadır, program kapanıyor).
    return new Promise<never>(() => undefined);
  }

  return {
    engel,
    kur,
    guncelleniyorMu: () => guncelleniyor,
    mesgulMu: () => mesgul,
  };
}
