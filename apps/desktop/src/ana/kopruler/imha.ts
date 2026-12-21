// Bekleyen imha köprüsü (Y7-3 kartı A3). Arayüz süresi dolan kayıtların sayısını sorar, görülen sayıyla onaylar ya da
// erteler; üç `invoke` kanalı vardır ve ana süreçten sayfaya olay iten kanal yoktur.
//   - kanallar yalnız uygulama kökeninden yüklenmiş ana çerçeveden kabul edilir (`gonderenUygunMu`); uygun olmayan
//     gönderende günlüğe `reddedildi` düşer;
//   - kapalı devre: gönderen uygun değilken, arka uç hazır değilken, uygulama kilidi `acik` değilken kaynak HİÇ
//     çağrılmaz; kaynak hata verirse de yanıt başarısızdır (`{ tamam: false }`, `bilinmeyen`, `false`);
//   - onayın taşıdığı sayılar burada denetlenmez, imha yöneticisine olduğu gibi verilir (denetim orada);
//   - Y8-3 kartı G10: imhadan önce yedek alınamazsa arka uç `yedek-alinamadi` döner; köprü bunu da olduğu gibi iletir
//     (tek kayıt silinmemiştir);
//   - sayfaya yalnız sözleşmedeki alanlar kopyalanır; günlüğe yalnız olay adı ve sonuç türü yazılır.
import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type {
  ImhaDurumu,
  ImhaOnaySonucu,
  ImhaSayilari,
} from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import type { KilitYoneticisi } from '../../cekirdek/kilit/yonetici.ts';
import type { ImhaYoneticisi } from '../../cekirdek/zamanlayici/imha.ts';
import { KANALLAR } from '../kopru-kanallari.ts';
import { gonderenUygunMu } from '../kurallar/erisim.ts';

/** Köprünün arka uçtan okuduğu parça (`ArkaUc` bunu karşılar). */
export interface ImhaKaynagi {
  readonly kilit: Pick<KilitYoneticisi, 'durum'>;
  readonly imha: Pick<ImhaYoneticisi, 'durum' | 'onayla' | 'ertele'>;
}

function uygunMu(olay: IpcMainInvokeEvent): boolean {
  const cerceve = olay.senderFrame;
  return cerceve !== null && gonderenUygunMu({ url: cerceve.url, anaCerceve: cerceve === olay.sender.mainFrame });
}

function sayiKopyasi(s: ImhaSayilari): ImhaSayilari {
  return { ayrilanCocuk: s.ayrilanCocuk, islemKaydi: s.islemKaydi, kuraBasvurusu: s.kuraBasvurusu };
}

export function imhaKoprusunuBagla(baglam: {
  gunluk: Gunluk;
  arkaUcAl: () => ImhaKaynagi | null; // arka uç hazır değilken null
}): void {
  const { gunluk, arkaUcAl } = baglam;

  function isle<T>(
    kanal: string,
    olayAdi: string,
    kapali: T,
    is: (imha: ImhaKaynagi['imha'], ham: unknown) => Promise<T>,
  ): void {
    ipcMain.handle(kanal, async (olay: IpcMainInvokeEvent, ham: unknown): Promise<T> => {
      if (!uygunMu(olay)) {
        gunluk.uyari(olayAdi, { durum: 'reddedildi' });
        return kapali;
      }
      const kaynak = arkaUcAl();
      if (kaynak === null || kaynak.kilit.durum() !== 'acik') return kapali;
      try {
        return await is(kaynak.imha, ham);
      } catch {
        gunluk.hata(olayAdi, undefined, { durum: 'hata' });
        return kapali;
      }
    });
  }

  // Olay adları yöneticinin satırlarından (`imha-onay`, `imha-erteleme`, `imha-hata`) ayrıdır.
  isle<ImhaDurumu>(KANALLAR.imhaDurumu, 'imha-durumu-kopru', { tamam: false }, async (imha) => {
    const d = await imha.durum();
    return d.tamam ? { tamam: true, sayilar: sayiKopyasi(d.sayilar), hatirlat: d.hatirlat } : { tamam: false };
  });
  isle<ImhaOnaySonucu>(
    KANALLAR.imhaOnayla,
    'imha-onayla-kopru',
    { tamam: false, hata: 'bilinmeyen' },
    async (imha, ham) => {
      const s = await imha.onayla(ham);
      return s.tamam ? { tamam: true, silinen: sayiKopyasi(s.silinen) } : { tamam: false, hata: s.hata };
    },
  );
  isle<boolean>(KANALLAR.imhaErtele, 'imha-ertele-kopru', false, (imha) => imha.ertele());
}
