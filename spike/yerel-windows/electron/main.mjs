// Electron duman testi: pencere açar, sürümleri yazdırır, kendiliğinden kapanır.
// Kullanım: npm run duman:electron (betik ELECTRON_RUN_AS_NODE değişkenini temizler).
import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import { olcumYaz } from '../arac/olcum.mjs';

const KOK = path.join(import.meta.dirname, '..');

// Kullanıcı verisi deneme klasöründe kalır; %APPDATA%'ya dosya yazılmaz.
// ready olayından ÖNCE çağrılmalıdır.
app.setPath('userData', path.join(KOK, 'veri', 'electron'));

// Güvenlik zamanlayıcısı: 60 sn içinde bitmezse süreç 2 koduyla çıkar.
const guvenlikZamanlayicisi = setTimeout(() => {
  console.error('ELECTRON_ZAMAN_ASIMI');
  process.exit(2);
}, 60000);

app.whenReady().then(() => {
  const pencere = new BrowserWindow({ width: 800, height: 600 });

  pencere.webContents.once('did-finish-load', () => {
    const acilisMs = Math.round(process.uptime() * 1000);
    const { electron, chrome, node } = process.versions;
    console.log(`ELECTRON_OK electron=${electron} chrome=${chrome} node=${node} acilisMs=${acilisMs}`);
    olcumYaz({ electron: { electron, chrome, node, acilisMs } });
    clearTimeout(guvenlikZamanlayicisi);
    app.quit();
  });

  pencere.webContents.on('did-fail-load', (_olay, hataKodu, hataAciklamasi) => {
    console.error(`ELECTRON_YUKLEME_HATASI kod=${hataKodu} aciklama=${hataAciklamasi}`);
    app.exit(1);
  });

  pencere.webContents.on('render-process-gone', (_olay, ayrinti) => {
    console.error(`ELECTRON_RENDER_KAYBI neden=${ayrinti.reason}`);
    app.exit(1);
  });

  pencere.loadFile(path.join(KOK, 'electron', 'index.html'));
});
