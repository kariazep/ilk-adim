// Bağlantı ve oturum köprüsü (Y6-4 kartı A7). Preload yüklenirken `KANALLAR.baglanti` ile eşzamanlı olarak yerel ağ
// geçidinin adresini ve anon anahtarını, arayüz `KANALLAR.oturumAl` ile ana sürecin ürettiği oturumu ister.
//   - iki kanal da yalnız uygulama kökeninden yüklenmiş ana çerçeveden kabul edilir (`gonderenUygunMu`); uygun
//     olmayan gönderene `null` döner ve günlüğe `reddedildi` düşer;
//   - belirteç ve anahtar günlüğe yazılmaz; `oturumAl` hata fırlatırsa yalnız durum yazılır ve `null` döner.
// Y6-5 kartı A8, G6: köprü pencereden ve arka uçtan ÖNCE bağlanır; bağlantı ve oturum okuyucu işlevlerle alınır ve
// arka uç hazır olana dek `null`dır (kapı sayfası ağ isteği yapmaz).
// Bağlama P4'ündür (`kopruleriBagla`); bu dosya kendiliğinden hiçbir yerden çağrılmaz.
import { ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import type { MasaustuBaglantisi, MasaustuOturumu } from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import { KANALLAR } from '../kopru-kanallari.ts';
import { gonderenUygunMu } from '../kurallar/erisim.ts';

function uygunMu(olay: IpcMainEvent | IpcMainInvokeEvent): boolean {
  const cerceve = olay.senderFrame;
  return cerceve !== null && gonderenUygunMu({ url: cerceve.url, anaCerceve: cerceve === olay.sender.mainFrame });
}

export function baglantiKoprusunuBagla(baglam: {
  gunluk: Gunluk;
  baglantiAl: () => MasaustuBaglantisi | null;
  oturumAl: () => MasaustuOturumu | null;
}): void {
  const { gunluk, baglantiAl, oturumAl } = baglam;

  ipcMain.on(KANALLAR.baglanti, (olay: IpcMainEvent) => {
    if (!uygunMu(olay)) {
      gunluk.uyari('baglanti', { durum: 'reddedildi' });
      olay.returnValue = null;
      return;
    }
    const baglanti = baglantiAl();
    olay.returnValue = baglanti === null ? null : { adres: baglanti.adres, anonAnahtar: baglanti.anonAnahtar };
  });

  ipcMain.handle(KANALLAR.oturumAl, (olay: IpcMainInvokeEvent): MasaustuOturumu | null => {
    if (!uygunMu(olay)) {
      gunluk.uyari('oturum-al', { durum: 'reddedildi' });
      return null;
    }
    try {
      return oturumAl();
    } catch {
      gunluk.hata('oturum-al', undefined, { durum: 'hata' });
      return null;
    }
  });
}
