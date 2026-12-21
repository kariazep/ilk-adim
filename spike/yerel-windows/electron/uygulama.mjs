// İLK ADIM (deneme) kurulabilir uygulaması — Electron ana süreci (D5a-B). Ürünün GERÇEK Vite build'ini
// (paket kaynağındaki web/) app://ilkadim/ altından açar; gömülü PostgreSQL, PostgREST ve ince ağ geçidi bu
// sürecin çocuklarıdır. Açılış sırası: gizli değerler -> veritabanı (ilk çalıştırmada kurulum) -> PostgREST ->
// ağ geçidi -> pencere -> oturum tohumu -> panel. Kapanış sırası: pencere -> ağ geçidi -> PostgREST -> pg_ctl stop.
//
// Yollar (uygulama/yollar.mjs): kaynaklar resources\kaynak, veri ILKADIM_VERI ya da %ProgramData%\IlkAdim.
// %APPDATA%\IlkAdim ve %APPDATA%\Electron HİÇBİR yolda yazılmaz: userData, ready ÖNCESİ veri kökü altına alınır.
//
// Ortam değişkenleri:
//   ILKADIM_VERI           veri kökü (mutlak yol). Paketlenmemişken zorunludur.
//   ILKADIM_OLCUM=1        ölçüm kipi: süreleri ve belleği ILKADIM_OLCUM_DOSYA yoluna yazar, panel görülünce kapanır.
//   ILKADIM_OLCUM_DOSYA    ölçüm JSON'unun mutlak yolu.
//   ILKADIM_OLCUM_ZAMAN_ASIMI_MS  (isteğe bağlı) ölçüm kipinin güvenlik süresi; varsayılan ilk çalıştırmada 150 sn, sonrakilerde 40 sn.
//   ILKADIM_GUNCELLEME=kapali  electron-updater HİÇ içe aktarılmaz (ölçüm koşuları böyle çalışır).
//
// Ana makinede bu uygulama YALNIZ arac/uygulama-test.mjs üzerinden, dist-kurulum/win-unpacked altından koşar.
import { app, BrowserWindow, dialog, Menu, protocol, session } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { GECIT_KAYNAGI, gecitBaslat } from '../uygulama/gecit-ince.mjs';
import { gizliHazirla } from '../uygulama/gizli.mjs';
import { bellekOlc, hataMetni, jsonBirlestirYaz, olcumAyarlari, temizMetin } from '../uygulama/olcum-kipi.mjs';
import { ISSUER, anonJetonu, oturumDegeri, yukOku } from '../uygulama/oturum.mjs';
import { postgrestBaslat } from '../uygulama/postgrest.mjs';
import { uyku } from '../uygulama/surec.mjs';
import { veritabaniOlustur } from '../uygulama/veritabani.mjs';
import { API_KOKENI, API_WS_KOKENI, KOK_ADRES, PORTLAR, yollariCoz } from '../uygulama/yollar.mjs';

// --- arayüz metinleri (deneme; ürün i18n'i değil) ---------------------------------------------

const METIN = Object.freeze({
  pencereBasligi: 'İLK ADIM (deneme)',
  menu: { dosya: 'Dosya', cikis: 'Çıkış', yardim: 'Yardım', guncelleme: 'Güncellemeleri denetle', hakkinda: 'Hakkında' },
  guncelleme: {
    baslik: 'Güncelleme',
    indirildi: 'Güncelleme indirildi. Şimdi kurulsun mu?',
    evet: 'Evet',
    sonra: 'Sonra',
    yok: 'Güncelleme yok.',
    kapali: 'Güncelleme denetimi kapalı.',
    hata: 'Güncelleme denetlenemedi.',
  },
  hakkinda: { baslik: 'Hakkında' },
  hata: { baslik: 'İLK ADIM (deneme)', govde: 'Uygulama başlatılamadı. Ayrıntı: ' },
});

// --- sabitler ---------------------------------------------------------------------------------

const BOS_YOLU = '/bos.html';
const BOS_SAYFA =
  '<!doctype html><html lang="tr"><head><meta charset="UTF-8" /><title>İLK ADIM</title></head><body></body></html>';

const MIME = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
});

// HTML yanıtlarına başlık olarak eklenir. upgrade-insecure-requests KOPYALANMAZ: http://127.0.0.1 adresini https'e
// yükseltir ve API'yi kırar; Supabase, Sentry ve Turnstile adresleri de yoktur.
const CSP = [
  "default-src 'self' app:",
  "base-uri 'self'",
  "object-src 'none'",
  "script-src 'self'",
  `connect-src 'self' ${API_KOKENI} ${API_WS_KOKENI}`,
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
].join('; ');

const ADIM_ZAMAN_ASIMI_MS = 10000;
const PANEL_BEKLEME_MS = 30000;
const YOKLAMA_ARALIGI_MS = 250;
const BELLEK_YERLESME_MS = 1000;
const GUNCELLEME_GECIKME_MS = 3000;
// Ölçüm kipinde uygulamanın kendi güvenlik süresi; arac/uygulama-test.mjs'in dış sınırlarından (180 / 60 sn) kısadır,
// böylece ölçümler yarım da olsa yazılır.
const GUVENLIK_ILK_MS = 150000;
const GUVENLIK_IKINCI_MS = 40000;

// --- ready ÖNCESİ kurulum (eşzamanlı; ilk await'ten önce) ---------------------------------------

const YOLLAR = (() => {
  try {
    return yollariCoz({ paketli: app.isPackaged });
  } catch (hata) {
    // Ölçüm kipinde modal iletişim kutusu koşumu askıya alırdı: hata yalnız stderr'e yazılır.
    if (process.env.ILKADIM_OLCUM === '1') console.error(`UYGULAMA_HATA yollar: ${hataMetni(hata)}`);
    else dialog.showErrorBox(METIN.hata.baslik, `${METIN.hata.govde}${hata.message}`);
    app.exit(1);
    throw hata;
  }
})();

// userData, ready'den ve requestSingleInstanceLock'tan ÖNCE veri köküne alınır; aksi hâlde %APPDATA%\<ad> oluşur.
fs.mkdirSync(YOLLAR.userData, { recursive: true });
app.setPath('userData', YOLLAR.userData);

// localStorage, fetch ve göreli adresler için şema standart olmalı.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
]);

// Windows yerel pencere örtüşme hesabı kapatılır: örtülü ya da kilitli ekranda boyama durur.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

const OLCUM = (() => {
  try {
    return olcumAyarlari(YOLLAR);
  } catch (hata) {
    console.error(`UYGULAMA_HATA ölçüm ayarı: ${hataMetni(hata)}`);
    app.exit(1);
    throw hata;
  }
})();

const KILIT = app.requestSingleInstanceLock();

// --- durum ------------------------------------------------------------------------------------

const durum = {
  gizli: null,
  vt: null,
  vtSonuc: null,
  postgrest: null,
  gecit: null,
  pencere: null,
  anonDosyalari: new Map(),
  oturumAnahtari: null,
  ilk: false,
  iptal: false,
  kapaniyor: false,
  kapatmaVaadi: null,
  olcumBitti: false,
  guvenlik: null,
  hata: null,
  panel: false,
  sureler: {},
  surumler: { postgres: null, postgrest: null },
  guncelleyici: null,
  guncelleyiciVaadi: null,
  elleDenetim: false,
};

let maskele = (metin) => metin;

function logla(metin) {
  try {
    fs.mkdirSync(YOLLAR.gunlukDizini, { recursive: true });
    fs.appendFileSync(
      path.join(YOLLAR.gunlukDizini, 'uygulama.log'),
      `[${new Date().toISOString()}] ${maskele(String(metin))}\n`,
      'utf8',
    );
  } catch {
    // günlük yazılamıyorsa uygulama yine de çalışır
  }
}

const yuvarla = (sayi) => Math.round(sayi);

async function adim(ad, is) {
  const bas = performance.now();
  try {
    return await is();
  } finally {
    durum.sureler[ad] = yuvarla(performance.now() - bas);
  }
}

function zamanAsimli(vaat, ms, ad) {
  let zamanlayici;
  const zaman = new Promise((_coz, reddet) => {
    zamanlayici = setTimeout(() => reddet(new Error(`zaman aşımı: ${ad}`)), ms);
  });
  return Promise.race([vaat, zaman]).finally(() => clearTimeout(zamanlayici));
}

function mesajKutusu(secenekler) {
  const ust = durum.pencere !== null && !durum.pencere.isDestroyed() ? durum.pencere : null;
  return ust === null ? dialog.showMessageBox(secenekler) : dialog.showMessageBox(ust, secenekler);
}

// --- app:// işleyicisi --------------------------------------------------------------------------

function htmlYaniti(icerik) {
  return new Response(icerik, { headers: { 'content-type': MIME['.html'], 'content-security-policy': CSP } });
}

async function dosyaYaniti(dosya) {
  const tur = MIME[path.extname(dosya).toLowerCase()];
  if (!tur) return new Response('Bulunamadi', { status: 404 });
  try {
    const icerik = await fs.promises.readFile(dosya);
    return tur.startsWith('text/html')
      ? htmlYaniti(icerik)
      : new Response(icerik, { headers: { 'content-type': tur } });
  } catch {
    return new Response('Bulunamadi', { status: 404 });
  }
}

async function appYaniti(istek) {
  const yok = () => new Response('Bulunamadi', { status: 404 });
  const url = new URL(istek.url);
  if (url.hostname !== 'ilkadim') return yok();
  let yol;
  try {
    yol = decodeURIComponent(url.pathname);
  } catch {
    return yok();
  }
  if (yol === '' || yol === '/') yol = '/index.html';
  // Özel yol dosya sisteminde değildir: aynı kökenden boş sayfa (oturum tohumu için), bellekten verilir.
  if (yol === BOS_YOLU) return htmlYaniti(BOS_SAYFA);
  // Derlemeye gömülü anon anahtar uygulamanın kendi gizlisiyle imzalanmış anahtarla bellekte değiştirilmiştir.
  const degisen = durum.anonDosyalari.get(yol);
  if (degisen !== undefined) return new Response(degisen, { headers: { 'content-type': MIME['.js'] } });
  const hedef = path.normalize(path.join(YOLLAR.webDizini, yol));
  if (!hedef.startsWith(YOLLAR.webDizini + path.sep)) return yok();
  const bilgi = await fs.promises.stat(hedef).catch(() => null);
  if (bilgi && bilgi.isFile()) return dosyaYaniti(hedef);
  // SPA yedeği: uzantısız yol bir istemci rotasıdır, index.html verilir; uzantılı eksik dosya 404'tür.
  if (path.extname(yol) === '') return dosyaYaniti(path.join(YOLLAR.webDizini, 'index.html'));
  return yok();
}

async function appIsleyici(istek) {
  return appYaniti(istek).catch(() => new Response('Sunucu hatasi', { status: 500 }));
}

// Vite build'ine gömülü anon JWT, DEPONUN gizlisiyle imzalıdır (iss supabase-yerel, role anon). Uygulama kendi
// gizlisini ürettiği için ağ geçidi o anahtarı reddederdi. Çözüm: web/assets/*.js içinde yükü {iss, role anon}
// olan her JWT bulunur ve bu dosyalar sunulurken BELLEKTE uygulamanın anon JWT'siyle değiştirilir. Diskteki
// kaynak (resources\kaynak\web) DEĞİŞMEZ; derlemede bütünlük (SRI) denetimi yoktur.
async function anonAnahtarlariniTara(anonJeton) {
  const varliklar = path.join(YOLLAR.webDizini, 'assets');
  const degisen = new Map();
  const jetonDeseni = /eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g;
  const adlar = (await fs.promises.readdir(varliklar)).filter((ad) => ad.endsWith('.js'));
  for (const ad of adlar) {
    const metin = await fs.promises.readFile(path.join(varliklar, ad), 'utf8');
    if (!metin.includes('eyJ')) continue;
    let degisti = false;
    const yeni = metin.replace(jetonDeseni, (eslesme) => {
      const yuk = yukOku(eslesme);
      if (yuk !== null && yuk.iss === ISSUER && yuk.role === 'anon') {
        degisti = true;
        return anonJeton;
      }
      return eslesme;
    });
    if (degisti) degisen.set(`/assets/${ad}`, Buffer.from(yeni, 'utf8'));
  }
  return degisen;
}

// --- oturum düzeyi güvenlik ---------------------------------------------------------------------

function agKur() {
  const varsayilanOturum = session.defaultSession;
  // Uygulama izin istemez; istekler reddedilir.
  varsayilanOturum.setPermissionRequestHandler((_wc, _izin, geriCagri) => geriCagri(false));
  // Ağ sigortası: http, https, ws ve wss'de YALNIZ ağ geçidi (127.0.0.1:54403) serbesttir; build'de Turnstile gibi
  // uzak adresler vardır ve istekten ÖNCE iptal edilir. electron-updater kendi ayrı oturumunu (bölüm) kullanır ve
  // bu süzgece girmez.
  varsayilanOturum.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (ayrinti, geriCagri) => {
      let izinli = false;
      try {
        const kok = new URL(ayrinti.url).origin;
        izinli = kok === API_KOKENI || kok === API_WS_KOKENI;
      } catch {
        // geçersiz adres iptal edilir
      }
      geriCagri(izinli ? {} : { cancel: true });
    },
  );
}

// --- pencere ------------------------------------------------------------------------------------

function pencereOlustur() {
  const pencere = new BrowserWindow({
    width: 1280,
    height: 800,
    useContentSize: true,
    show: true,
    title: METIN.pencereBasligi,
    webPreferences: {
      preload: path.join(import.meta.dirname, 'uygulama', 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: !OLCUM.acik,
    },
  });
  // Sayfanın <title> değeri pencere başlığını ezmesin.
  pencere.on('page-title-updated', (olay) => olay.preventDefault());
  return pencere;
}

function olaylariBagla(wc) {
  // Kapanışta bekleyen sayfa kapanışı engellemesin.
  wc.on('will-prevent-unload', (olay) => olay.preventDefault());
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (olay, ...eski) => {
    const url = typeof olay.url === 'string' ? olay.url : String(eski[0]);
    if (!url.startsWith(`${KOK_ADRES}/`)) {
      olay.preventDefault();
      logla('uygulama dışına gezinti engellendi');
    }
  });
  wc.on('render-process-gone', (_olay, ayrinti) => {
    if (!durum.kapaniyor) logla(`render süreci çöktü (${ayrinti.reason})`);
  });
  wc.on('did-fail-load', (_olay, hataKodu, hataAciklamasi, _url, anaCerceve) => {
    // -3: iptal edilen gezinti (ERR_ABORTED); yeni bir yükleme eskisini keserse beklenir.
    if (durum.kapaniyor || !anaCerceve || hataKodu === -3) return;
    logla(`sayfa yüklenemedi (${hataKodu} ${temizMetin(hataAciklamasi, maskele, 100)})`);
  });
}

// localStorage yalnız aynı kökenli bir sayfadan yazılabilir: önce boş sayfa yüklenir, oturum tohumlanır, sonra uygulama açılır.
async function oturumuTohumla() {
  const { anahtar, deger } = oturumDegeri(durum.gizli.jwtGizli);
  durum.oturumAnahtari = anahtar;
  // Jeton yalnız bu betik metnine gömülür; hiçbir çıktıya yazılmaz.
  const kod = `(() => {
    try {
      localStorage.setItem(${JSON.stringify(anahtar)}, ${JSON.stringify(deger)});
      return localStorage.getItem(${JSON.stringify(anahtar)}) !== null;
    } catch (e) {
      return false;
    }
  })()`;
  const tamam = await zamanAsimli(durum.pencere.webContents.executeJavaScript(kod, true), ADIM_ZAMAN_ASIMI_MS, 'oturum tohumu');
  if (tamam !== true) throw new Error("oturum localStorage'a yazılamadı");
}

// Tam jeton diskte kalmasın: anahtar silinir, localStorage temizlenir ve yazılmamış veri diske itilir.
async function oturumuTemizle() {
  if (durum.oturumAnahtari === null) return;
  const pencere = durum.pencere;
  if (pencere !== null && !pencere.isDestroyed()) {
    const kod = `(() => { try { localStorage.removeItem(${JSON.stringify(durum.oturumAnahtari)}); return true; } catch (e) { return false; } })()`;
    await zamanAsimli(pencere.webContents.executeJavaScript(kod, true), 3000, 'oturum anahtarı silme').catch(() => {});
  }
  const varsayilanOturum = session.defaultSession;
  await zamanAsimli(varsayilanOturum.clearStorageData({ storages: ['localstorage'] }), 5000, 'clearStorageData').catch(() => {});
  try {
    varsayilanOturum.flushStorageData();
  } catch {
    // depo zaten kapanmış
  }
}

// --- panel tespiti (ölçüm kipi) ------------------------------------------------------------------

function ornekBetigi(hataBasligi) {
  return `(() => {
    const basliklar = Array.from(document.querySelectorAll('h1')).map((e) => (e.textContent || '').trim().slice(0, 120));
    return {
      yol: location.pathname,
      basliklar: basliklar.slice(0, 6),
      dashboardHata: document.body ? document.body.innerText.includes(${JSON.stringify(hataBasligi)}) : false,
      kokHata: Boolean(document.querySelector('[data-testid="kok-hata"]')),
    };
  })()`;
}

function panelMi(ornek) {
  return (
    ornek.yol === '/' &&
    ornek.basliklar.some((baslik) => baslik.includes(OLCUM.panelBasligi)) &&
    ornek.dashboardHata !== true &&
    ornek.kokHata !== true
  );
}

// Panel görülene dek (en çok PANEL_BEKLEME_MS) 250 ms aralıkla yoklar; görülürse yoklamanın bittiği an (performance.now) döner.
async function panelBekle() {
  const bas = performance.now();
  for (;;) {
    if (durum.kapaniyor) return null;
    try {
      const ornek = await zamanAsimli(
        durum.pencere.webContents.executeJavaScript(ornekBetigi(OLCUM.panelHataBasligi), true),
        ADIM_ZAMAN_ASIMI_MS,
        'panel örneği',
      );
      if (panelMi(ornek)) return performance.now();
    } catch {
      // sayfa geçişteyken örnek alınamayabilir; yoklama sürer
    }
    if (performance.now() - bas >= PANEL_BEKLEME_MS) return null;
    await uyku(YOKLAMA_ARALIGI_MS);
  }
}

// --- kapanış ------------------------------------------------------------------------------------

// Tek kez ve yeniden girişsiz: ikinci çağrı aynı vaadi döndürür. Sıra: pencere -> ağ geçidi -> PostgREST ->
// pg_ctl stop -m fast. duzgun: başlatılan her bileşen temiz durdu.
function kapat() {
  if (durum.kapatmaVaadi !== null) return durum.kapatmaVaadi;
  durum.iptal = true;
  durum.kapaniyor = true;
  durum.kapatmaVaadi = (async () => {
    const bas = performance.now();
    const sonuc = { pencere: true, gecit: true, postgrest: true, pg: true };
    try {
      await oturumuTemizle();
    } catch (hata) {
      logla(`oturum temizliği başarısız: ${hataMetni(hata, maskele)}`);
    }
    try {
      if (durum.pencere !== null && !durum.pencere.isDestroyed()) durum.pencere.destroy();
    } catch (hata) {
      sonuc.pencere = false;
      logla(`pencere kapatılamadı: ${hataMetni(hata, maskele)}`);
    }
    try {
      if (durum.gecit !== null) await durum.gecit.durdur();
    } catch (hata) {
      sonuc.gecit = false;
      logla(`ağ geçidi durdurulamadı: ${hataMetni(hata, maskele)}`);
    }
    try {
      if (durum.postgrest !== null) sonuc.postgrest = (await durum.postgrest.durdur()).ok;
    } catch (hata) {
      sonuc.postgrest = false;
      logla(`PostgREST durdurulamadı: ${hataMetni(hata, maskele)}`);
    }
    try {
      if (durum.vt !== null) sonuc.pg = (await durum.vt.sunucuDurdur()).ok;
    } catch (hata) {
      sonuc.pg = false;
      logla(`PostgreSQL durdurulamadı: ${hataMetni(hata, maskele)}`);
    }
    const duzgun = Object.values(sonuc).every((deger) => deger === true);
    const kapanis = { duzgun, sureMs: yuvarla(performance.now() - bas) };
    logla(`kapanış tamam (düzgün=${duzgun}, ${kapanis.sureMs} ms)`);
    return kapanis;
  })();
  return durum.kapatmaVaadi;
}

// Ölçüm kipi sonu: bellek (panel görüldüyse, yığın çalışırken) -> kapanış -> JSON -> çıkış. Panel yoksa JSON yine
// yazılır ve çıkış kodu 1 olur. Bir kez çalışır.
async function olcumBitir() {
  if (durum.olcumBitti) return;
  durum.olcumBitti = true;
  clearTimeout(durum.guvenlik);

  let bellek = null;
  if (durum.panel && !durum.kapaniyor) {
    await uyku(BELLEK_YERLESME_MS);
    try {
      bellek = await bellekOlc({
        app,
        postmasterPid: durum.vt !== null ? durum.vt.postmasterPid() : null,
        postgrestPid: durum.postgrest !== null ? durum.postgrest.pid : null,
      });
    } catch (hata) {
      logla(`bellek ölçülemedi: ${hataMetni(hata, maskele)}`);
    }
  }
  const kapanis = await kapat();

  const vt = durum.vtSonuc ?? {};
  const calisma = {
    initdbMs: vt.initdbMs ?? 0,
    taklitMs: vt.taklitMs ?? 0,
    migrationMs: vt.migrationMs ?? 0,
    migrationSayisi: vt.migrationSayisi ?? 0,
    tohumMs: vt.tohumMs ?? 0,
    pgBaslatMs: vt.pgBaslatMs ?? 0,
    postgrestMs: durum.sureler.postgrestMs ?? 0,
    gecitMs: durum.sureler.gecitMs ?? 0,
    gecitKaynagi: GECIT_KAYNAGI,
    pencereMs: durum.sureler.pencereMs ?? 0,
    panelMs: durum.sureler.panelMs ?? null,
    toplamMs: durum.sureler.toplamMs ?? null,
    panel: durum.panel,
    bellek:
      bellek === null
        ? null
        : {
            electronMB: bellek.electronMB,
            postgresMB: bellek.postgresMB,
            postgrestMB: bellek.postgrestMB,
            toplamMB: bellek.toplamMB,
            ...(bellek.eksik.length > 0 ? { eksik: bellek.eksik } : {}),
          },
    gizli: { dosya: durum.gizli?.dosyaSayisi ?? 0, acl: durum.gizli?.acl ?? false },
    kapanis,
    paylasilanKopya: vt.paylasilanKopya === true,
  };
  if (durum.hata !== null) calisma.hata = temizMetin(durum.hata, maskele);

  try {
    jsonBirlestirYaz(OLCUM.dosya, {
      surumler: {
        uygulama: app.getVersion(),
        electron: process.versions.electron,
        chrome: process.versions.chrome,
        node: process.versions.node,
        postgres: durum.surumler.postgres,
        postgrest: durum.surumler.postgrest,
      },
      yollar: { kaynakKoku: YOLLAR.kaynakKoku, veriKoku: YOLLAR.veriKoku, userData: app.getPath('userData') },
      portlar: { pg: PORTLAR.pg, postgrest: PORTLAR.postgrest, gecit: PORTLAR.gecit },
      anonAnahtar: { yontem: 'bellekte-degistirme', dosya: durum.anonDosyalari.size },
      [durum.ilk ? 'ilkCalistirma' : 'ikinciCalistirma']: calisma,
    });
  } catch (hata) {
    console.error(`UYGULAMA_HATA ölçüm dosyası yazılamadı: ${hataMetni(hata, maskele)}`);
    app.exit(1);
    return;
  }
  app.exit(durum.panel && kapanis.duzgun && durum.hata === null ? 0 : 1);
}

function olumcul(kaynak, hata) {
  const ileti = hataMetni(hata, maskele);
  logla(`ölümcül hata (${kaynak}): ${maskele(String(hata?.stack ?? hata))}`);
  durum.hata ??= `${kaynak}: ${ileti}`;
  if (OLCUM.acik) {
    void olcumBitir();
    return;
  }
  if (durum.kapaniyor) return;
  dialog.showErrorBox(METIN.hata.baslik, `${METIN.hata.govde}${ileti}`);
  void kapat().finally(() => app.exit(1));
}

// --- güncelleme -----------------------------------------------------------------------------------

function guncellemeGunlugu() {
  const metneCevir = (m) => (typeof m === 'string' ? m : String(m?.stack ?? m?.message ?? JSON.stringify(m)));
  const yaz = (seviye) => (m) => {
    try {
      fs.mkdirSync(YOLLAR.gunlukDizini, { recursive: true });
      fs.appendFileSync(
        path.join(YOLLAR.gunlukDizini, 'guncelleme.log'),
        `[${new Date().toISOString()}] ${seviye} ${maskele(metneCevir(m))}\n`,
        'utf8',
      );
    } catch {
      // günlük yazılamıyorsa güncelleme yine de çalışır
    }
  };
  return { info: yaz('info'), warn: yaz('warn'), error: yaz('error'), debug: yaz('debug') };
}

// electron-updater yalnız gerektiğinde ve YALNIZ dinamik içe aktarımla yüklenir (ILKADIM_GUNCELLEME=kapali ise hiç).
// CJS paketi: adlandırılmış ESM içe aktarımı güvenilmez, VARSAYILAN içe aktarım kullanılır; autoUpdater tembel bir getter'dır.
function guncelleyiciHazirla() {
  if (process.env.ILKADIM_GUNCELLEME === 'kapali') return Promise.resolve(null);
  if (durum.guncelleyiciVaadi !== null) return durum.guncelleyiciVaadi;
  durum.guncelleyiciVaadi = (async () => {
    try {
      const paket = await import('electron-updater');
      const { autoUpdater } = paket.default ?? paket;
      autoUpdater.logger = guncellemeGunlugu();
      autoUpdater.autoDownload = true;
      autoUpdater.on('update-downloaded', async () => {
        const secim = await mesajKutusu({
          type: 'question',
          buttons: [METIN.guncelleme.evet, METIN.guncelleme.sonra],
          defaultId: 0,
          cancelId: 1,
          title: METIN.guncelleme.baslik,
          message: METIN.guncelleme.indirildi,
        });
        if (secim.response === 0) autoUpdater.quitAndInstall();
      });
      autoUpdater.on('update-not-available', () => {
        if (!durum.elleDenetim) return;
        durum.elleDenetim = false;
        void mesajKutusu({ type: 'info', title: METIN.guncelleme.baslik, message: METIN.guncelleme.yok });
      });
      autoUpdater.on('error', (hata) => {
        logla(`güncelleme hatası: ${hataMetni(hata, maskele)}`);
        if (!durum.elleDenetim) return;
        durum.elleDenetim = false;
        void mesajKutusu({ type: 'warning', title: METIN.guncelleme.baslik, message: METIN.guncelleme.hata });
      });
      durum.guncelleyici = autoUpdater;
      return autoUpdater;
    } catch (hata) {
      logla(`güncelleme modülü yüklenemedi: ${hataMetni(hata, maskele)}`);
      return null;
    }
  })();
  return durum.guncelleyiciVaadi;
}

async function guncellemeDenetle(elle) {
  const guncelleyici = await guncelleyiciHazirla();
  if (guncelleyici === null) {
    if (elle) await mesajKutusu({ type: 'info', title: METIN.guncelleme.baslik, message: METIN.guncelleme.kapali });
    return;
  }
  durum.elleDenetim = elle;
  try {
    await guncelleyici.checkForUpdates();
  } catch (hata) {
    logla(`güncelleme denetimi başarısız: ${hataMetni(hata, maskele)}`);
  }
}

// --- menü -----------------------------------------------------------------------------------------

function menuKur() {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { label: METIN.menu.dosya, submenu: [{ label: METIN.menu.cikis, click: () => app.quit() }] },
      {
        label: METIN.menu.yardim,
        submenu: [
          { label: METIN.menu.guncelleme, click: () => void guncellemeDenetle(true) },
          {
            label: METIN.menu.hakkinda,
            click: () =>
              void mesajKutusu({
                type: 'info',
                title: METIN.hakkinda.baslik,
                message: `${METIN.pencereBasligi}\nSürüm ${app.getVersion()} (Electron ${process.versions.electron})`,
              }),
          },
        ],
      },
    ]),
  );
}

// --- açılış akışı ---------------------------------------------------------------------------------

async function ac() {
  durum.ilk = !fs.existsSync(YOLLAR.isaretDosyasi);
  logla(`açılış başladı (sürüm ${app.getVersion()}, ilk çalıştırma=${durum.ilk}, ölçüm=${OLCUM.acik})`);
  menuKur();
  setTimeout(() => void guncellemeDenetle(false), GUNCELLEME_GECIKME_MS);
  if (OLCUM.acik) {
    // Varsayılan sınır ILKADIM_OLCUM_ZAMAN_ASIMI_MS ile değiştirilebilir (yavaş bir sanal makinede ilk çalıştırma için).
    const verilen = Number.parseInt(process.env.ILKADIM_OLCUM_ZAMAN_ASIMI_MS ?? '', 10);
    const sinirMs = verilen > 0 ? verilen : durum.ilk ? GUVENLIK_ILK_MS : GUVENLIK_IKINCI_MS;
    durum.guvenlik = setTimeout(() => {
      durum.iptal = true;
      olumcul('güvenlik zaman aşımı', new Error(`güvenlik zaman aşımı (${sinirMs / 1000} sn)`));
    }, sinirMs);
  }

  // 1) gizli değerler
  durum.gizli = await gizliHazirla(YOLLAR, { isaretVar: !durum.ilk });
  maskele = durum.gizli.maskele;
  logla(`gizli değerler hazır (dosya=${durum.gizli.dosyaSayisi}, acl=${durum.gizli.acl}, yeni=${durum.gizli.yeni})`);

  // 2) anon anahtar taraması arka planda (veritabanı adımlarıyla paralel)
  const anonVaadi = anonAnahtarlariniTara(anonJetonu(durum.gizli.jwtGizli));
  anonVaadi.catch(() => {});

  // 3) veritabanı
  durum.vt = veritabaniOlustur({ yollar: YOLLAR, gizli: durum.gizli, logla, iptalMi: () => durum.iptal });
  durum.vtSonuc = await durum.vt.hazirla();
  durum.surumler.postgres = await durum.vt.surumOku();
  logla(`veritabanı hazır (ilk=${durum.vtSonuc.ilk}, migration=${durum.vtSonuc.migrationSayisi})`);

  // 4) PostgREST
  durum.postgrest = await adim('postgrestMs', () => postgrestBaslat({ yollar: YOLLAR, gizli: durum.gizli, logla }));
  durum.surumler.postgrest = durum.postgrest.surum;

  // 5) ağ geçidi
  durum.gecit = await adim('gecitMs', () =>
    gecitBaslat({ jwtGizli: durum.gizli.jwtGizli, gunlukDosyasi: path.join(YOLLAR.gunlukDizini, 'gecit.log') }),
  );
  logla(`PostgREST ve ağ geçidi hazır (${PORTLAR.postgrest}, ${PORTLAR.gecit})`);

  // 6) uygulama sunumu: anon anahtar taraması, app:// işleyicisi, ağ sigortası
  durum.anonDosyalari = await anonVaadi;
  logla(`anon anahtar bellekte değiştirilecek dosya sayısı: ${durum.anonDosyalari.size}`);
  agKur();
  protocol.handle('app', appIsleyici);

  // 7) pencere: boş sayfa -> oturum tohumu
  const pencereBas = performance.now();
  durum.pencere = pencereOlustur();
  olaylariBagla(durum.pencere.webContents);
  await zamanAsimli(durum.pencere.webContents.loadURL(`${KOK_ADRES}${BOS_YOLU}`), 20000, 'boş sayfa');
  await oturumuTohumla();
  durum.sureler.pencereMs = yuvarla(performance.now() - pencereBas);

  // 8) uygulama
  const panelBas = performance.now();
  await zamanAsimli(durum.pencere.webContents.loadURL(`${KOK_ADRES}/`), 20000, 'uygulama yüklemesi');
  if (!OLCUM.acik) return;
  const algilandi = await panelBekle();
  if (algilandi !== null) {
    durum.panel = true;
    durum.sureler.panelMs = yuvarla(algilandi - panelBas);
    durum.sureler.toplamMs = yuvarla(algilandi);
  } else {
    durum.hata ??= 'panel bulunamadı';
  }
  await olcumBitir();
}

if (KILIT) {
  app.on('second-instance', () => {
    const pencere = durum.pencere;
    if (pencere !== null && !pencere.isDestroyed()) {
      if (pencere.isMinimized()) pencere.restore();
      pencere.focus();
    }
  });
  // Son pencere kapanınca uygulama kapanır; kapanış sırasında kendi yok ettiğimiz pencere bunu tetiklemez.
  app.on('window-all-closed', () => {
    if (!durum.kapaniyor) app.quit();
  });
  app.on('before-quit', (olay) => {
    if (durum.kapatmaVaadi !== null) {
      // kapanış zaten sürüyor: çıkışı app.exit yapacak
      olay.preventDefault();
      return;
    }
    olay.preventDefault();
    void kapat().finally(() => app.exit(0));
  });
  // Yakalanmamış hata Electron'da modal bir iletişim kutusu açar ve süreci askıya alır; bu yüzden yakalanır.
  process.on('uncaughtException', (hata) => olumcul('uncaughtException', hata));
  process.on('unhandledRejection', (neden) => olumcul('unhandledRejection', neden));
  app
    .whenReady()
    .then(ac)
    .catch((hata) => olumcul('açılış', hata));
} else {
  app.quit();
}
