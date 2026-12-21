// Yedek köprüsü (Y8-3 kartı A1, P2). Yedeği alan, saklayan, klasöre kopyalayan ve uyaran çekirdekteki yedek
// yöneticisidir (`cekirdek/yedek/yonetici.ts`); bu köprü yalnız durumu verir ve isteği iletir. Altı `invoke` kanalı
// vardır; ana süreçten sayfaya olay iten kanal yoktur. Düzen `kopruler/imha.ts` ile aynıdır:
//   - kanallar yalnız uygulama kökeninden yüklenmiş ana çerçeveden kabul edilir (`gonderenUygunMu`); uygun olmayan
//     gönderende günlüğe `reddedildi` düşer;
//   - kapalı devre: `yedekDurumu`, `yedekAl`, `yedekKlasoruSec`, `yedekKlasorunuErtele` gönderen uygun değilken, arka
//     uç hazır değilken ve uygulama kilidi `acik` değilken yöneticiyi HİÇ çağırmaz; yönetici hata verirse de yanıt
//     başarısızdır (`null`, `bilinmeyen`, `false`);
//   - kapanış çifti (`yedeklemedenKapat`, `kapanisYedeginiYenile`) kilide bakmaz (kapanışta program kilitlidir); yalnız
//     açılış durumu `kapaniyor` iken çalışır, "Yeniden dene" ayrıca yalnız yedek durmuşken (`hata` doluyken);
//   - klasör (G12): yol arayüzden KABUL EDİLMEZ (gelen yük yok sayılır); Windows'un klasör penceresiyle burada seçilir
//     ve yalnız yöneticiye verilir. Aynı anda tek pencere açılır; açıkken gelen ikinci istek vazgeçilmiş sayılır;
//   - sayfaya yalnız sözleşmedeki alanlar kopyalanır. Klasörün yolu sayfaya yalnız `yedekDurumu().hedef`te gider;
//     günlüğe hiçbir durumda yazılmaz (günlüğe yalnız olay adı ve durum düşer, hata nesnesi yazılmaz).
import { BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent, type OpenDialogOptions } from 'electron';
import type {
  AcilisDurumu,
  YedekAlmaSonucu,
  YedekDurumu,
  YedekKlasoruSonucu,
} from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import type { KilitYoneticisi } from '../../cekirdek/kilit/yonetici.ts';
import type { YedekYoneticisi } from '../../cekirdek/yedek/yonetici.ts';
import { ANA_MESAJLAR } from '../../mesajlar/ana.ts';
import { KANALLAR } from '../kopru-kanallari.ts';
import { gonderenUygunMu } from '../kurallar/erisim.ts';

/** Köprünün arka uçtan okuduğu parça (`ArkaUc` bunu karşılar). */
export interface YedekKaynagi {
  readonly kilit: Pick<KilitYoneticisi, 'durum'>;
  readonly yedek: Pick<YedekYoneticisi, 'durum' | 'al' | 'klasorSec' | 'ertele'>;
}

const ALINAMADI: YedekAlmaSonucu = { tamam: false, hata: 'bilinmeyen' };
const SECILEMEDI: YedekKlasoruSonucu = { durum: 'hata', neden: 'bilinmeyen' };
const VAZGECILDI: YedekKlasoruSonucu = { durum: 'vazgecildi' };

function uygunMu(olay: IpcMainInvokeEvent): boolean {
  const cerceve = olay.senderFrame;
  return cerceve !== null && gonderenUygunMu({ url: cerceve.url, anaCerceve: cerceve === olay.sender.mainFrame });
}

function durumKopyasi(d: YedekDurumu): YedekDurumu {
  return {
    hedef: d.hedef,
    sonYedek: d.sonYedek === null ? null : { tarih: d.sonYedek.tarih, bayt: d.sonYedek.bayt },
    sonKopya: d.sonKopya,
    kopyaBekliyor: d.kopyaBekliyor,
    suren: d.suren,
    uyari: d.uyari,
    sonHata: d.sonHata,
  };
}

function alimKopyasi(s: YedekAlmaSonucu): YedekAlmaSonucu {
  return s.tamam ? { tamam: true, kopya: s.kopya } : { tamam: false, hata: s.hata };
}

function secimKopyasi(s: YedekKlasoruSonucu): YedekKlasoruSonucu {
  return s.durum === 'hata' ? { durum: 'hata', neden: s.neden } : { durum: s.durum };
}

export function yedekKoprusunuBagla(baglam: {
  gunluk: Gunluk;
  arkaUcAl: () => YedekKaynagi | null; // arka uç hazır değilken null
  acilisDurumu: () => AcilisDurumu;
  yedeklemedenKapat: () => void; // kapanış ekranındaki "Yedeklemeden kapat" (giris.ts)
  kapanisYedeginiYenile: () => void; // kapanış ekranındaki "Yeniden dene" (giris.ts)
}): void {
  const { gunluk, arkaUcAl, acilisDurumu } = baglam;

  // Kilit isteyen kanal: gönderen denetimi, kilit `acik` denetimi, hata yakalama. Gelen yük işe hiç verilmez.
  function isle<T>(
    kanal: string,
    olayAdi: string,
    kapali: T,
    is: (yedek: YedekKaynagi['yedek'], olay: IpcMainInvokeEvent) => Promise<T>,
  ): void {
    ipcMain.handle(kanal, async (olay: IpcMainInvokeEvent): Promise<T> => {
      if (!uygunMu(olay)) {
        gunluk.uyari(olayAdi, { durum: 'reddedildi' });
        return kapali;
      }
      const kaynak = arkaUcAl();
      if (kaynak === null || kaynak.kilit.durum() !== 'acik') return kapali;
      try {
        return await is(kaynak.yedek, olay);
      } catch {
        gunluk.hata(olayAdi, undefined, { durum: 'hata' });
        return kapali;
      }
    });
  }

  // Kapanış kanalı: gönderen denetimi ve `kapaniyor` aşaması; kilide bakılmaz.
  function kapanisIsle(kanal: string, olayAdi: string, kosul: (d: { hata: unknown }) => boolean, is: () => void): void {
    ipcMain.handle(kanal, async (olay: IpcMainInvokeEvent): Promise<undefined> => {
      if (!uygunMu(olay)) {
        gunluk.uyari(olayAdi, { durum: 'reddedildi' });
        return undefined;
      }
      try {
        const d = acilisDurumu();
        if (d.asama === 'kapaniyor' && kosul(d)) is();
      } catch {
        gunluk.hata(olayAdi, undefined, { durum: 'hata' });
      }
      return undefined;
    });
  }

  // G12: Windows'un klasör penceresi; aynı anda tek pencere.
  let pencereAcik = false;
  async function klasorSor(olay: IpcMainInvokeEvent): Promise<string | null> {
    const secenekler: OpenDialogOptions = {
      title: ANA_MESAJLAR.yedek.klasorBaslik,
      buttonLabel: ANA_MESAJLAR.yedek.klasorDugme,
      properties: ['openDirectory', 'createDirectory'],
    };
    const pencere = BrowserWindow.fromWebContents(olay.sender);
    const yanit = pencere === null ? await dialog.showOpenDialog(secenekler) : await dialog.showOpenDialog(pencere, secenekler);
    const yol = yanit.canceled ? undefined : yanit.filePaths[0];
    return yol === undefined || yol === '' ? null : yol;
  }

  isle<YedekDurumu | null>(KANALLAR.yedekDurumu, 'yedek-durumu-kopru', null, async (yedek) => durumKopyasi(yedek.durum()));
  isle<YedekAlmaSonucu>(KANALLAR.yedekAl, 'yedek-al-kopru', ALINAMADI, async (yedek) => alimKopyasi(await yedek.al('elle')));
  isle<YedekKlasoruSonucu>(KANALLAR.yedekKlasoruSec, 'yedek-klasoru-sec-kopru', SECILEMEDI, async (_yedek, olay) => {
    if (pencereAcik) return VAZGECILDI;
    pencereAcik = true;
    let yol: string | null;
    try {
      yol = await klasorSor(olay);
    } finally {
      pencereAcik = false;
    }
    if (yol === null) return VAZGECILDI;
    // Pencere dakikalarca açık kalabilir: bu arada program kilitlendiyse ya da arka uç kapandıysa seçim uygulanmaz.
    const kaynak = arkaUcAl();
    if (kaynak === null || kaynak.kilit.durum() !== 'acik') return SECILEMEDI;
    return secimKopyasi(await kaynak.yedek.klasorSec(yol));
  });
  isle<boolean>(KANALLAR.yedekKlasorunuErtele, 'yedek-ertele-kopru', false, async (yedek) => yedek.ertele() === true);

  kapanisIsle(KANALLAR.yedeklemedenKapat, 'yedeklemeden-kapat-kopru', () => true, baglam.yedeklemedenKapat);
  kapanisIsle(KANALLAR.kapanisYedeginiYenile, 'kapanis-yedegi-yenile-kopru', (d) => d.hata !== null, baglam.kapanisYedeginiYenile);
}
