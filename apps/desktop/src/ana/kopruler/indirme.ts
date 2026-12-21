// İndirme köprüsü (Y6-3 kartı P4): sayfanın başlattığı her indirme (`lib/indir.ts` kalıbı: blob adresi + `download`)
// Türkçe kayıt penceresinden geçer.
//   - kaynak uygulama kökeninden ya da ağ geçidinin dosya adresinden değilse (`indirmeKaynagiUygunMu`; Y7-1 kartı
//     G15: `download` parametreli dosya adresi pencere kuralından `downloadURL` ile gelir) indirme iptal edilir;
//   - kayıt penceresi İndirilenler klasörü + sayfanın önerdiği adla açılır; vazgeçilirse indirme iptal edilir;
//   - seçilen yol AYNI olay işleyicisinde eşzamanlı verilir (beklenirse blob adresi geri alınmış olur);
//   - yazma yarıda kalırsa (`interrupted`) Türkçe hata kutusu gösterilir.
// Günlüğe yalnız uzantı, bayt ve durum yazılır; dosya adı, klasör yolu ve sayfa adresi yazılmaz (G14).
// `dialog` çağrı anında modül nesnesi üstünden okunur.
import { app, BrowserWindow, dialog, session, type MessageBoxOptions, type SaveDialogSyncOptions } from 'electron';
import path from 'node:path';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import { ANA_MESAJLAR } from '../../mesajlar/ana.ts';
import { indirmeKaynagiUygunMu } from '../kurallar/erisim.ts';

function semasi(url: string): string {
  try {
    return new URL(url).protocol;
  } catch {
    return '';
  }
}

function hataKutusuGoster(pencere: BrowserWindow | null, gunluk: Gunluk): void {
  const secenekler: MessageBoxOptions = {
    type: 'error',
    title: ANA_MESAJLAR.uygulamaAdi,
    message: ANA_MESAJLAR.kaydet.basarisiz,
    detail: ANA_MESAJLAR.kaydet.basarisizAyrinti,
    buttons: [ANA_MESAJLAR.tamam],
    noLink: true,
  };
  const kutu = pencere === null || pencere.isDestroyed() ? dialog.showMessageBox(secenekler) : dialog.showMessageBox(pencere, secenekler);
  kutu.catch(() => gunluk.uyari('indirme', { durum: 'kutu-gosterilemedi' }));
}

export function indirmeyiBagla(baglam: { gunluk: Gunluk; apiKokenleri: () => readonly string[] }): void {
  const { gunluk } = baglam;
  session.defaultSession.on('will-download', (_olay, oge, icerik) => {
    const kaynak = oge.getURL();
    if (!indirmeKaynagiUygunMu(kaynak, baglam.apiKokenleri())) {
      oge.cancel();
      gunluk.uyari('indirme-engellendi', { sema: semasi(kaynak) });
      return;
    }

    const uzanti = path.extname(oge.getFilename()).toLowerCase();
    const pencere = BrowserWindow.fromWebContents(icerik);
    const secenekler: SaveDialogSyncOptions = {
      title: ANA_MESAJLAR.kaydet.baslik,
      defaultPath: path.join(app.getPath('downloads'), oge.getFilename()),
    };
    const yol = pencere === null ? dialog.showSaveDialogSync(secenekler) : dialog.showSaveDialogSync(pencere, secenekler);
    if (yol === undefined || yol === '') {
      oge.cancel();
      gunluk.bilgi('indirme', { uzanti, durum: 'vazgecildi' });
      return;
    }

    oge.setSavePath(yol);
    oge.once('done', (_bitti, durum) => {
      const ayrinti = { uzanti, bayt: oge.getReceivedBytes(), durum };
      if (durum === 'completed') {
        gunluk.bilgi('indirme', ayrinti);
        return;
      }
      gunluk.uyari('indirme', ayrinti);
      if (durum === 'interrupted') hataKutusuGoster(pencere, gunluk);
    });
  });
}
