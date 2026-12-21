// Kapatma onayı köprüsü (Y6-3 kartı P4): sayfadaki `beforeunload` dinleyicisi boşaltmayı durdurmak isteyince
// (yeniden yükleme, gezinti, pencereyi kapatma) Türkçe onay kutusu gösterilir. Varsayılan ve iptal "Sayfada kal"dır;
// yalnız "Kaydetmeden çık" seçilince `preventDefault()` ile sayfanın bırakılmasına izin verilir.
// Günlüğe yalnız seçim yazılır (G14). `dialog` çağrı anında modül nesnesi üstünden okunur.
// Y6-6 kartı A11, G11: `sormadanBirak()` true iken (uygulama kilitlenirken) kutu açılmaz, sayfa sormadan bırakılır.
import { app, BrowserWindow, dialog, type MessageBoxSyncOptions } from 'electron';
import type { Gunluk } from '../../cekirdek/gunluk.ts';
import { ANA_MESAJLAR } from '../../mesajlar/ana.ts';

const KAL = 0;
const CIK = 1;

export function kapatmaOnayiniBagla(baglam: { gunluk: Gunluk; sormadanBirak?: () => boolean }): void {
  app.on('web-contents-created', (_olay, icerik) => {
    icerik.on('will-prevent-unload', (olay) => {
      if (baglam.sormadanBirak?.() === true) {
        olay.preventDefault();
        return;
      }
      const secenekler: MessageBoxSyncOptions = {
        type: 'warning',
        title: ANA_MESAJLAR.uygulamaAdi,
        message: ANA_MESAJLAR.kapatmaOnayi.mesaj,
        detail: ANA_MESAJLAR.kapatmaOnayi.ayrinti,
        buttons: [ANA_MESAJLAR.kapatmaOnayi.kal, ANA_MESAJLAR.kapatmaOnayi.cik],
        defaultId: KAL,
        cancelId: KAL,
        noLink: true,
      };
      const pencere = BrowserWindow.fromWebContents(icerik);
      const secim = pencere === null ? dialog.showMessageBoxSync(secenekler) : dialog.showMessageBoxSync(pencere, secenekler);
      baglam.gunluk.bilgi('kapatma-onayi', { secim: secim === CIK ? 'cik' : 'kal' });
      if (secim === CIK) olay.preventDefault();
    });
  });
}
