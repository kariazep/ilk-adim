// Geri yükleme kuralları (Y8-4 kartı G1, A2). Saf işlevlerdir; electron'ı ithal etmez.
//
// `geriYuklemeKurali` açılış durumundan geri yüklemenin açılıp açılamayacağını, güvenlik yedeğinin gerekip gerekmediğini
// ve eski verinin silineceğini mi kenara alınacağını söyler. Tanınmayan durum `null` verir (kapalı devre). `hazir`
// yalnız Ayarlar'dan gelen istek içindir; kilidin açık olduğunu köprü ayrıca sorar.
//
// Güvenlik yedeği yalnız çalışan programda alınır. Veritabanı ya da güvenlik dosyaları okunamıyorsa yedek alınamaz; eski
// veri bu yüzden silinmez, kenara alınır. Yarım kurulumda ve kapatılmış kopyada korunacak yeni veri yoktur (kapatılmış
// kopyanın son hâli kapatma yedeğindedir).
import type { AcilisDurumu, GeriYuklemeAdimi, GeriYuklemeGirisi } from '../../../../../packages/shared/src/masaustu-kopru.js';

export interface GeriYuklemeKurali {
  giris: GeriYuklemeGirisi;
  /** Geri yüklemeden önce bugünkü verinin yedeği alınır; alınamazsa geri yükleme başlamaz. */
  guvenlikYedegi: boolean;
  /** Eski veri silinmez, kenara alınır. */
  eskiyiSakla: boolean;
}

const KENARA: GeriYuklemeKurali = { giris: 'hata', guvenlikYedegi: false, eskiyiSakla: true };

export function geriYuklemeKurali(durum: AcilisDurumu): GeriYuklemeKurali | null {
  switch (durum.asama) {
    case 'hazir':
      return { giris: 'ayar', guvenlikYedegi: true, eskiyiSakla: false };
    case 'kurulum-gerekli':
      return { giris: 'kurulum', guvenlikYedegi: false, eskiyiSakla: false };
    case 'kopya-kapali':
      return { giris: 'kopya-kapali', guvenlikYedegi: false, eskiyiSakla: false };
    case 'sir-kurtarma':
    case 'kilit-bozuk':
      return KENARA;
    case 'hata':
      return durum.neden === 'veritabani' || durum.neden === 'sirlar' ? KENARA : null;
    default:
      return null;
  }
}

/** Çekirdeğin geri yükleme adımı ekranda hangi adım olarak gösterilir; tanınmayan adım son adımdır. */
export function geriYuklemeAdimi(cekirdekAdimi: string): GeriYuklemeAdimi {
  switch (cekirdekAdimi) {
    case 'acma':
    case 'denetim':
    case 'surum':
    case 'hazirlik':
      return 'denetim';
    case 'kume':
      return 'kurulum';
    case 'dosyalar':
      return 'dosyalar';
    default:
      return 'tamamlama';
  }
}
