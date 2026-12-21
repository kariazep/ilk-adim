// Açılış köprüsü (Y6-5 kartı A6, A8, G2, G16): kapı sayfası (`acilis.html`) `KANALLAR.acilisDurumu` ile açılış
// durumunu yoklar, sihirbaz `KANALLAR.ilkKurulum` ile ilk kurulumu ister.
//   - iki kanal da yalnız uygulama kökeninden yüklenmiş ana çerçeveden kabul edilir (`gonderenUygunMu`); uygun
//     olmayan gönderende `acilisDurumu` reddedilir, `ilkKurulum` `bilinmeyen` döner; günlüğe `reddedildi` düşer;
//   - ilk kurulum girdisi olduğu gibi ana sürece geçer, doğrulamayı arka uç yapar (G16); girdi ve sonuç ayrıntısı
//     günlüğe yazılmaz. `ilkKurulum` hata fırlatırsa yalnız durum yazılır ve `bilinmeyen` döner.
// Bağlama `kopruleriBagla`dadır; bu dosya kendiliğinden hiçbir yerden çağrılmaz.
import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { AcilisDurumu, IlkKurulumSonucu } from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import { KANALLAR } from '../kopru-kanallari.ts';
import { gonderenUygunMu } from '../kurallar/erisim.ts';

function uygunMu(olay: IpcMainInvokeEvent): boolean {
  const cerceve = olay.senderFrame;
  return cerceve !== null && gonderenUygunMu({ url: cerceve.url, anaCerceve: cerceve === olay.sender.mainFrame });
}

export function acilisKoprusunuBagla(baglam: {
  gunluk: Gunluk;
  acilisDurumu: () => AcilisDurumu;
  ilkKurulum: (ham: unknown) => Promise<IlkKurulumSonucu>;
}): void {
  const { gunluk, acilisDurumu, ilkKurulum } = baglam;

  ipcMain.handle(KANALLAR.acilisDurumu, (olay: IpcMainInvokeEvent): AcilisDurumu => {
    if (!uygunMu(olay)) {
      gunluk.uyari('acilis-durumu', { durum: 'reddedildi' });
      throw new Error('reddedildi');
    }
    return acilisDurumu();
  });

  ipcMain.handle(KANALLAR.ilkKurulum, async (olay: IpcMainInvokeEvent, ham: unknown): Promise<IlkKurulumSonucu> => {
    if (!uygunMu(olay)) {
      gunluk.uyari('ilk-kurulum', { durum: 'reddedildi' });
      return { tamam: false, hata: 'bilinmeyen' };
    }
    try {
      return await ilkKurulum(ham);
    } catch {
      gunluk.hata('ilk-kurulum', undefined, { durum: 'hata' });
      return { tamam: false, hata: 'bilinmeyen' };
    }
  });
}
