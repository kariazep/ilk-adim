// Oturum kuralları (Y6-3 kartı P3, G9, G10, G14): izinler, ağ isteği süzgeci, `<webview>` engeli.
// Kararlar `kurallar/erisim.ts`teki saf işlevlerdendir; burada yalnız Electron olaylarına bağlanır.
// Günlüğe izin adı ve engellenen isteğin yalnız kökeni yazılır (aynı köken bir çalışmada bir kez).
// Y6-5 kartı A8, G6: API kökenleri okuyucu işlevle alınır (arka uç hazır olana dek liste boştur).
// Y8-5 kartı G9, L4: güncelleme kütüphanesi isteklerini kendi oturum bölümünden atar (varsayılan oturumun süzgeci
// onları görmez); o bölüme ayrı süzgeç bağlanır, karar `guncellemeIstegiKarari`ndandır. Aynı bölümde giden her isteğin
// başlıkları `guncellemeBasliklari`ndan geçer: kütüphanenin kalıcı kurulum kimliği başlığı dışarı gitmez.
import { app, session } from 'electron';
import type { Gunluk } from '../cekirdek/gunluk.ts';
import { agIstegiKarari, guncellemeBasliklari, guncellemeIstegiKarari, izinKarari } from './kurallar/erisim.ts';

/** `electron-updater`ın ağ oturumu bölümünün adı (kütüphanedeki `NET_SESSION_NAME`; bekçi: tests/guncelleyici.test.ts). */
export const GUNCELLEME_OTURUM_BOLUMU = 'electron-updater';

// Süzgeç yalnız ağ şemalarına bağlanır; app:// istekleri şema işleyicisine gider.
const AG_ADRESLERI = ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'];

function kokeniBul(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

// Engellenen isteğin kökeni günlüğe bir çalışmada bir kez yazılır.
function engelGunlugu(gunluk: Gunluk): (url: string) => void {
  const yazilanlar = new Set<string>();
  return (url) => {
    const koken = kokeniBul(url);
    if (yazilanlar.has(koken)) return;
    yazilanlar.add(koken);
    gunluk.uyari('ag-engellendi', { koken });
  };
}

/** Güncelleme kütüphanesinin oturum bölümüne süzgeç bağlanır (her istek; şema ayrımı yok). */
export function guncellemeOturumunuKur(girdi: { gunluk: Gunluk; testAdresi: string | null }): void {
  const engellendi = engelGunlugu(girdi.gunluk);
  // Seçenek kütüphanenin kendi çağrısıyla aynıdır: bölüm ilk açılışta kurulur, sonraki çağrı aynı oturumu verir.
  const oturum = session.fromPartition(GUNCELLEME_OTURUM_BOLUMU, { cache: false });
  oturum.webRequest.onBeforeRequest((ayrinti, geriBildir) => {
    if (guncellemeIstegiKarari({ url: ayrinti.url, testAdresi: girdi.testAdresi }) === 'izin') {
      geriBildir({});
      return;
    }
    engellendi(ayrinti.url);
    geriBildir({ cancel: true });
  });
  oturum.webRequest.onBeforeSendHeaders((ayrinti, geriBildir) => {
    geriBildir({ requestHeaders: guncellemeBasliklari(ayrinti.requestHeaders) });
  });
}

export function oturumKurallariniKur(girdi: { gunluk: Gunluk; apiKokenleri: () => readonly string[] }): void {
  const { gunluk, apiKokenleri } = girdi;
  const oturum = session.defaultSession;

  oturum.setPermissionRequestHandler((_icerik, izin, geriBildir) => {
    const karar = izinKarari(izin);
    if (!karar) gunluk.uyari('izin-reddedildi', { izin });
    geriBildir(karar);
  });
  oturum.setPermissionCheckHandler((_icerik, izin) => izinKarari(izin));

  const engellendi = engelGunlugu(gunluk);
  oturum.webRequest.onBeforeRequest({ urls: AG_ADRESLERI }, (ayrinti, geriBildir) => {
    if (agIstegiKarari({ url: ayrinti.url, apiKokenleri: apiKokenleri() }) === 'izin') {
      geriBildir({});
      return;
    }
    engellendi(ayrinti.url);
    geriBildir({ cancel: true });
  });

  app.on('web-contents-created', (_olay, icerik) => {
    icerik.on('will-attach-webview', (olay) => olay.preventDefault());
  });
}
