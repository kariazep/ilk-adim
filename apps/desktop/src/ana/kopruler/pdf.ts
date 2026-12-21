// PDF kaydetme köprüsü (Y6-3 kartı P4, G3): `window.ilkadim.pdfKaydet` çağrısı sayfayı A4 PDF olarak, kullanıcının
// Türkçe kayıt penceresinde seçtiği yola yazar. Bu koşuda hiçbir ekrandan çağrılmaz (ekranlara bağlanması Y7).
//   - çağrı yalnız uygulama kökeninden yüklenmiş ana çerçeveden kabul edilir (`gonderenUygunMu`);
//   - önerilen ad doğrulanır ve Windows'ta güvenli bir dosya adına çevrilir (`pdfAdiniTemizle`);
//   - sonuç her zaman `KaydetSonucu`dur; işleyici hata fırlatmaz.
// Günlüğe yalnız durum ve bayt yazılır; yazma hatasında hata nesnesi değil yalnız kodu (mesajı hedef yolu taşır) (G14).
// `dialog` çağrı anında modül nesnesi üstünden okunur.
import { app, BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent, type SaveDialogSyncOptions } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { KaydetSonucu } from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import { ANA_MESAJLAR } from '../../mesajlar/ana.ts';
import { KANALLAR } from '../kopru-kanallari.ts';
import { gonderenUygunMu, pdfAdiniTemizle } from '../kurallar/erisim.ts';

function onerilenAdi(yuk: unknown): unknown {
  return yuk !== null && typeof yuk === 'object' ? (yuk as { onerilenAd?: unknown }).onerilenAd : undefined;
}

function hataKodu(hata: unknown): string {
  const kod = hata !== null && typeof hata === 'object' ? (hata as { code?: unknown }).code : undefined;
  return typeof kod === 'string' ? kod : 'bilinmiyor';
}

async function kaydet(olay: IpcMainInvokeEvent, yuk: unknown, gunluk: Gunluk): Promise<KaydetSonucu> {
  const cerceve = olay.senderFrame;
  if (cerceve === null || !gonderenUygunMu({ url: cerceve.url, anaCerceve: cerceve === olay.sender.mainFrame })) {
    gunluk.uyari('pdf-kaydet', { durum: 'reddedildi' });
    return { durum: 'hata' };
  }

  const ad = pdfAdiniTemizle(onerilenAdi(yuk), ANA_MESAJLAR.kaydet.varsayilanPdfAdi);
  const pencere = BrowserWindow.fromWebContents(olay.sender);
  const secenekler: SaveDialogSyncOptions = {
    title: ANA_MESAJLAR.kaydet.pdfBaslik,
    defaultPath: path.join(app.getPath('downloads'), `${ad}.pdf`),
    filters: [{ name: ANA_MESAJLAR.kaydet.pdfSuzgeci, extensions: ['pdf'] }],
  };
  const yol = pencere === null ? dialog.showSaveDialogSync(secenekler) : dialog.showSaveDialogSync(pencere, secenekler);
  if (yol === undefined || yol === '') {
    gunluk.bilgi('pdf-kaydet', { durum: 'vazgecildi' });
    return { durum: 'vazgecildi' };
  }

  const veri = await olay.sender.printToPDF({ pageSize: 'A4', printBackground: true });
  await fs.promises.writeFile(yol, veri);
  gunluk.bilgi('pdf-kaydet', { durum: 'kaydedildi', bayt: veri.length });
  return { durum: 'kaydedildi' };
}

export function pdfKaydetmeyiBagla(baglam: { gunluk: Gunluk }): void {
  const { gunluk } = baglam;
  ipcMain.handle(KANALLAR.pdfKaydet, async (olay, yuk: unknown): Promise<KaydetSonucu> => {
    try {
      return await kaydet(olay, yuk, gunluk);
    } catch (hata) {
      gunluk.hata('pdf-kaydet', undefined, { durum: 'hata', kod: hataKodu(hata) });
      return { durum: 'hata' };
    }
  });
}
