// Tanılama dosyası köprüsü (Y7-5 kartı A1, A3, G3): `window.ilkadim.tanilamaKaydet` çağrısı tanılama paketini
// (`cekirdek/tanilama/paket.ts`) üretir ve kullanıcının Türkçe kayıt penceresinde seçtiği yola yazar. Düzen
// `kopruler/pdf.ts` ile aynıdır:
//   - çağrı yalnız uygulama kökeninden yüklenmiş ana çerçeveden kabul edilir (`gonderenUygunMu`);
//   - varsayılan ad `IlkAdim-Tanilama-<YYYY-AA-GG>.txt` (yerel tarih), klasör İndirilenler; metin UTF-8, BOM yok;
//   - sonuç her zaman `KaydetSonucu`dur; işleyici hata fırlatmaz.
// Günlüğe `tanilama-kaydet` olayı yalnız durum, bayt, satır sayısı ve hata koduyla yazılır; seçilen yol yazılmaz.
// Disk şifrelemesi satırı arka ucun son bildiği durumdan gelir; arka uç yokken "okunamadı" yazılır.
// Veritabanı sırları köprüye taşınmaz (lider kararı G10): her biri en az 24 karakterlik `[A-Za-z0-9_-]` dizisidir ve
// ayıklamanın uzun kimlik kuralı (20+) onları her izinli anahtarda zaten atar; serbest metin anahtarları hiç geçmez.
import { app, BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent, type SaveDialogSyncOptions } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DiskSifrelemeDurumu, KaydetSonucu } from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import { tanilamaDosyaAdi, tanilamaMetni } from '../../cekirdek/tanilama/paket.ts';
import { ANA_MESAJLAR } from '../../mesajlar/ana.ts';
import { KANALLAR } from '../kopru-kanallari.ts';
import { gonderenUygunMu } from '../kurallar/erisim.ts';

/** Köprünün ana süreçten aldığı sabit bilgiler (`giris.ts` verir). */
export interface TanilamaKaynagi {
  gunlukDizini: string;
  dosyalarDizini: string;
  surum: string;
  paketli: boolean;
}

const OLAY = 'tanilama-kaydet';

function hataKodu(hata: unknown): string {
  const kod = hata !== null && typeof hata === 'object' ? (hata as { code?: unknown }).code : undefined;
  return typeof kod === 'string' ? kod : 'bilinmiyor';
}

function diskKodu(arkaUc: { diskSifreleme(): DiskSifrelemeDurumu } | null): string | null {
  if (arkaUc === null) return null;
  try {
    const durum = arkaUc.diskSifreleme();
    return durum.durum === 'acik' ? 'acik' : `kilitli:${durum.neden}`;
  } catch {
    return null;
  }
}

export function tanilamaKoprusunuBagla(baglam: {
  gunluk: Gunluk;
  tanilama: TanilamaKaynagi;
  arkaUcAl: () => { diskSifreleme(): DiskSifrelemeDurumu } | null; // arka uç hazır değilken null
}): void {
  const { gunluk, tanilama, arkaUcAl } = baglam;

  async function kaydet(olay: IpcMainInvokeEvent): Promise<KaydetSonucu> {
    const cerceve = olay.senderFrame;
    if (cerceve === null || !gonderenUygunMu({ url: cerceve.url, anaCerceve: cerceve === olay.sender.mainFrame })) {
      gunluk.uyari(OLAY, { durum: 'reddedildi' });
      return { durum: 'hata' };
    }

    const simdi = new Date();
    const pencere = BrowserWindow.fromWebContents(olay.sender);
    const secenekler: SaveDialogSyncOptions = {
      title: ANA_MESAJLAR.tanilama.baslik,
      defaultPath: path.join(app.getPath('downloads'), tanilamaDosyaAdi(simdi)),
      filters: [{ name: ANA_MESAJLAR.tanilama.suzgec, extensions: ['txt'] }],
    };
    const yol = pencere === null ? dialog.showSaveDialogSync(secenekler) : dialog.showSaveDialogSync(pencere, secenekler);
    if (yol === undefined || yol === '') {
      gunluk.bilgi(OLAY, { durum: 'vazgecildi' });
      return { durum: 'vazgecildi' };
    }

    const { metin, satir } = tanilamaMetni({
      gunlukDizini: tanilama.gunlukDizini,
      dosyalarDizini: tanilama.dosyalarDizini,
      ortam: {
        olusturulma: simdi,
        uygulamaSurumu: tanilama.surum,
        paketli: tanilama.paketli,
        electron: process.versions.electron ?? '-',
        chrome: process.versions.chrome ?? '-',
        node: process.versions.node,
        windows: os.release(),
        mimari: os.arch(),
        bellekBayt: os.totalmem(),
        diskSifreleme: diskKodu(arkaUcAl()),
      },
    });
    const veri = Buffer.from(metin, 'utf8');
    await fs.promises.writeFile(yol, veri);
    gunluk.bilgi(OLAY, { durum: 'kaydedildi', bayt: veri.length, satir });
    return { durum: 'kaydedildi' };
  }

  ipcMain.handle(KANALLAR.tanilamaKaydet, async (olay): Promise<KaydetSonucu> => {
    try {
      return await kaydet(olay);
    } catch (hata) {
      gunluk.hata(OLAY, undefined, { durum: 'hata', kod: hataKodu(hata) });
      return { durum: 'hata' };
    }
  });
}
