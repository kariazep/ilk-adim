// Masaüstü koşum programı (D4a-B, deneme kapıları DK-5 ve DK-11): ürünün GERÇEK Vite build'ini
// (apps/web/dist) Electron'da app://ilkadim/ altından açar. Giriş ekranı atlanır: sabit bir yerel oturum
// localStorage'a tohumlanır. Ana panel ve 5 ekran gezilir; ekran görüntüleri, konsol mesajları ve ağ
// geçidi isteklerinin sınıfları ölçülür. Ek olarak açılış süresi ve bu makinedeki bellek kullanımı
// (Electron + PostgreSQL + PostgREST + ağ geçidi) toplanır.
//
// Kullanım (spike/yerel-windows klasöründen):
//   env -u ELECTRON_RUN_AS_NODE npx electron electron/masaustu-test.mjs
// ELECTRON_RUN_AS_NODE tanımlıyken electron.exe düz Node gibi çalışır ve bu dosya kırılır.
//
// Ön koşul: Fable'ın başlattığı PostgreSQL (54401), PostgREST (54402) ve ağ geçidi (54403) çalışıyor
// olmalı. Bu program hiçbirini başlatmaz, durdurmaz ya da yazmaz. Ürün akışı salt okumadır: düğmeye
// tıklanmaz, form gönderilmez, veritabanına yazılmaz. Ağdan bir şey indirilmez; yalnız app:// ve
// http://127.0.0.1:54403 (+ aynı adrese ws denemesi) açıktır, diğer uzak istekler iptal edilir.
//
// CORS (plan boşluğu; D4a ağ geçidi): ağ geçidi CORS başlığı DÖNMEZ ve ön-uçuş isteklerine anlamlı yanıt vermez;
// app://ilkadim kökenli supabase-js istekleri Chromium'da engellenir. Ağ geçidine ve ürüne dokunulmaz; çözüm bu ana
// süreçtedir: protocol.handle('http') köprüsü YALNIZ http://127.0.0.1:54403 adresine istek yapar, yanıta
// Access-Control-* başlıklarını ekler ve ön-uçuşa (OPTIONS) 204 döner. Başka her http adresi istek
// yapılmadan 403 alır. Köprü kurulmadan önce ve sonra bos.html sayfasından üç yoklama (basit GET, özel
// başlıklı ön-uçuşlu GET ve OPTIONS yöntemli istek) koşulur; sonuçlar olcum dosyasında cors.denemeler altındadır.
// İzin listesi de sınanır: ağ geçidi dışı bir http adresi iki katmanda (sayfada CSP, ana süreçte köprünün 403 yanıtı)
// ve bir https adresi ağ sigortasında engellenir (cors.hedefDisi ve uzakIstekler.yoklama).
//
// CSP: yanıt başlığı olarak HTML yanıtlarına eklenir (protocol.handle yanıtının kendi başlığı en basit ve güvenilir
// yoldur). webRequest.onHeadersReceived'ın özel şemada tetiklenip tetiklenmediği de ölçülür (csp.onHeadersReceivedTetik).
// _headers dosyasındaki upgrade-insecure-requests KOPYALANMAZ: http://127.0.0.1 adresini https'e yükseltir ve API'yi
// kırar; Supabase, Sentry ve Turnstile adresleri de yoktur. connect-src ws://127.0.0.1:54403 adresini de içerir:
// realtime denemesi CSP'ye takılmadan ağ geçidine ulaşsın ve ağ sayımında realtime sınıfına yazılsın.
//
// Tanı anahtarları: MASAUSTU_GEZINTI=yukle verilirse uygulama içi gezinti (pushState) atlanır ve 5 ekranın hepsi
// loadURL ile açılır; böylece SPA yedeği (uzantısız yolda index.html) ve tam sayfa yükleme yolu da ölçülebilir.
// MASAUSTU_ZAMAN_ASIMI_MS toplam güvenlik süresini (varsayılan 180000) kısaltır; zaman aşımı yolunu (çıkış kodu 2,
// o ana dek ölçülenlerin yazılması, oturumun temizlenmesi) sınamak içindir. MASAUSTU_OTURUM=yok oturum tohumunu
// atlar; panel açılmaz ve düşülen kapı yolunun teşhisi (acilis.kapi, engeller, çıkış kodu 1) sınanır.
//
// Köprü anahtarı (D4b-B): MASAUSTU_KOPRU=kapali (yalnız tam bu değer) verilirse protocol.handle('http') köprüsü
// KAYDEDİLMEZ (app şeması ve diğer her şey aynen). Sayfanın http istekleri doğrudan Chromium ağ yığınından ağ
// geçidine gider; CORS ön-uçuşuna ve yanıt başlıklarına ağ geçidinin KENDİSİ güvenilir (cors.yontem 'gecit').
// CORS yoklaması yalnız bir kez, köprüsüz koşulur. Köprünün 403 katmanı olmadığından ağ geçidi dışı http adresleri ağ
// sigortasında istekten ÖNCE iptal edilir (onBeforeRequest süzgecine http://*/* eklenir; http://127.0.0.1:54403 ve
// ws://127.0.0.1:54403 serbesttir): hedefDisi yoklamasının ana süreç net.fetch ayağı bu iptali ölçer, istek ağa ya da
// DNS'e çıkmaz. Sayfanın http istekleri köprüden geçmediği için ağ sayımı webRequest onCompleted / onErrorOccurred
// olaylarından yapılır (yalnız kapalı modda; varsayılanda köprünün net.fetch çağrısı da webRequest'e uğrar ve çift
// sayardı). Çıktılar AYRIDIR: olcum/d4-masaustu-kopru-kapali.json ve veri/ekran-kopru-kapali/d4k-*.png; varsayılan
// koşunun d4-masaustu.json ve veri/ekran/d4-*.png dosyalarına DOKUNULMAZ. Köprüsüz koşuda ağ geçidi CORS başlığı
// döndürmüyorsa (D4a ağ geçidi) panel=0 ve çıkış 1 BEKLENİR (kırmızı taban; JSON yine yazılır); D4b ağ geçidinin
// CORS desteğiyle (ön-uçuşa apikey'siz 204, tek Access-Control-Allow-Origin) yeşil olması beklenir.
//
// Çıktı: olcum/d4-masaustu.json, veri/ekran/d4-*.png ve stdout'ta TEK satır
//   MASAUSTU_OK yukleme=<0|1> panel=<0|1> konsolHata=<n> gezinti=<n>/5 bellekToplamMB=<n>
// (MASAUSTU_KOPRU=kapali iken olcum/d4-masaustu-kopru-kapali.json ve veri/ekran-kopru-kapali/d4k-*.png; aynı satır.)
// Çıkış kodu: 0 = yukleme=1 ve panel=1; 1 = en az biri 0 ya da ölümcül hata; 2 = 180 sn güvenlik zaman aşımı.
// Uyarı ve hata satırları (MASAUSTU_UYARI, MASAUSTU_HATA, MASAUSTU_ZAMAN_ASIMI) stderr'e gider.
// Gizli değerler ve tam JWT'ler hiçbir çıktıya yazılmaz; koşu sonunda oturum anahtarı localStorage'dan silinir.
import { app, BrowserWindow, net, protocol, session } from 'electron';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as jwt from '../arac/jwt.mjs';
import { olcumOku, olcumYaz } from '../arac/olcum.mjs';

const KOK = path.join(import.meta.dirname, '..');
const DEPO_KOKU = path.resolve(KOK, '..', '..');
const DIST = path.join(DEPO_KOKU, 'apps', 'web', 'dist');
const DASHBOARD_MESAJLARI = path.join(DEPO_KOKU, 'apps', 'web', 'src', 'features', 'dashboard', 'messages.ts');
const MASAUSTU_DIZINI = path.join(KOK, 'electron', 'masaustu');
const PRELOAD_YOLU = path.join(MASAUSTU_DIZINI, 'preload.cjs');
const BOS_SAYFA = path.join(MASAUSTU_DIZINI, 'bos.html');
const VERI = path.join(KOK, 'veri');
// MASAUSTU_KOPRU=kapali (yalnız tam bu değer): köprü kaydedilmez; çıktılar ayrı dosya ve dizinlere yazılır.
const KOPRU_KAPALI = process.env.MASAUSTU_KOPRU === 'kapali';
const EKRAN_DIZINI = path.join(VERI, KOPRU_KAPALI ? 'ekran-kopru-kapali' : 'ekran');
const EKRAN_ONEKI = KOPRU_KAPALI ? 'd4k' : 'd4';
const EKRAN_DESENI = new RegExp(`^${EKRAN_ONEKI}-.*\\.png$`);
const OLCUM_ADI = KOPRU_KAPALI ? 'd4-masaustu-kopru-kapali.json' : 'd4-masaustu.json';
const OLCUM_YOLU = path.join(KOK, 'olcum', OLCUM_ADI);

const KOK_ADRES = 'app://ilkadim';
const BOS_YOLU = '/bos.html';
const API_KOKENI = 'http://127.0.0.1:54403';
const API_WS_KOKENI = 'ws://127.0.0.1:54403';
// Köprüsüz (MASAUSTU_KOPRU=kapali) modda JSON'a giden cors.aciklama metni: tek satır, en çok 300 karakter (JSON'da kesilmesin).
const KAPALI_CORS_ACIKLAMASI = 'Köprü kaydedilmedi (MASAUSTU_KOPRU=kapali): http istekleri doğrudan ağ geçidine gider ve CORS yanıtlarını ağ geçidi verir (izinli köken app://ilkadim). Ağ geçidi dışı http adresleri istekten önce iptal edilir; ağ sayımı webRequest olaylarından yapılır.';

// Sabit yerel oturum (seed'deki owner). Anahtar adı supabase-js'in formülüdür:
// sb-<ana makine adının ilk etiketi>-auth-token (127.0.0.1 -> 127); build içinde ayrıca doğrulanır.
const OTURUM_SUB = '90000000-0000-0000-0000-000000000001';
const OTURUM_EPOSTA = 'demo-mudur@ornek.local';
const OTURUM_OMRU_SN = 315360000;
const OTURUM_ANAHTARI = `sb-${new URL(API_KOKENI).hostname.split('.')[0]}-auth-token`;

// Gezilecek 5 ekran. Planın '/reports' yolu router'da yoktur ('*' bulunamadı sayfasına düşer); router'daki
// salt okunur karşılığı '/reports/analytics' kullanılır.
const GEZINTILER = [
  { yol: '/children', ad: 'children' },
  { yol: '/fees', ad: 'fees' },
  { yol: '/attendance', ad: 'attendance' },
  { yol: '/settings', ad: 'settings' },
  {
    yol: '/reports/analytics',
    ad: 'reports-analytics',
    planYolu: '/reports',
    gerekce:
      "Router'da '/reports' rotası yok ('*' bulunamadı sayfasına düşer); yalnız /reports/new, /reports/analytics ve /reports/:childId/:date vardır. Salt okunur analitik ekranı seçildi.",
  },
];

const ADIM_ZAMAN_ASIMI_MS = 10000;
const YUKLEME_ZAMAN_ASIMI_MS = 20000;
// Tanı anahtarı MASAUSTU_ZAMAN_ASIMI_MS toplam güvenlik süresini kısaltır (zaman aşımı yolunu sınamak için).
const TOPLAM_ZAMAN_ASIMI_MS = Number.parseInt(process.env.MASAUSTU_ZAMAN_ASIMI_MS ?? '', 10) || 180000;
const SERT_CIKIS_MS = 25000;
const PANEL_BEKLEME_MS = 8000;
const YOKLAMA_ARALIGI_MS = 250;
const ACILIS_YERLESME_MS = 2000;
const GEZINTI_TEPKI_MS = 1000;
const GEZINTI_BEKLEME_MS = 3000;
const YUKARI_AKIS_ZAMAN_ASIMI_MS = 20000;
const POWERSHELL_ZAMAN_ASIMI_MS = 20000;
const EN_KUCUK_EKRAN_BAYT = 20000;
// Tanı anahtarları (başlık yorumuna bkz.): uygulama içi gezinti atlanır, 5 ekran da loadURL ile açılır; oturum tohumu atlanır.
const YUKLE_ZORLA = process.env.MASAUSTU_GEZINTI === 'yukle';
const OTURUM_YOK = process.env.MASAUSTU_OTURUM === 'yok';

const POWERSHELL = path.join(
  process.env.SystemRoot ?? 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe',
);

const MIME = {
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
};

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

const KOPRU_YONTEMLERI = 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS';
const KOPRU_ACIK_BASLIKLAR = 'Content-Range, Content-Profile, Preference-Applied, Range-Unit, X-Total-Count';

const SINIFLAR = ['rest', 'auth', 'functions', 'storage', 'realtime', 'app', 'diger'];

// Tek satırlık, gizli değersiz metin için desenler. Satır atıfı süzgeci yığın izlerindeki "dosya, iki nokta, satır,
// iki nokta, sütun" atıflarını temizler; tek geçiş yalnız satır numarasını siler ve sütun numarasını yeni bir atıf
// olarak bırakır, bu yüzden metin değişmeyene dek yinelenir.
const ATIF_DESENI = /\.(mjs|cjs|js|ts|tsx|sql|md|json|html)(?::| satır )\d+/g;
const JWT_DESENI = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;

// --- ready ÖNCESİ kurulum ------------------------------------------------------------------

// Kullanıcı verisi deneme klasöründe kalır; %APPDATA%'ya dosya yazılmaz.
app.setPath('userData', path.join(VERI, 'electron-masaustu'));

// localStorage, fetch ve göreli adresler için şema standart olmalı (D2 ile aynı).
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
]);

// Windows yerel pencere örtüşme hesabı kapatılır: örtülü ya da kilitli ekranda boyama durur ve
// capturePage boş ya da çok küçük bir PNG döndürür (D2-B dersi).
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

// ZORUNLU: dinleyici yoksa Electron son pencere kapanınca uygulamadan çıkar ve JSON yazılamaz.
app.on('window-all-closed', () => {});

// Önceki koşunun çıktıları silinir: yalnız bu koşunun dosyaları kalsın.
fs.mkdirSync(EKRAN_DIZINI, { recursive: true });
for (const ad of fs.readdirSync(EKRAN_DIZINI)) {
  if (EKRAN_DESENI.test(ad)) fs.rmSync(path.join(EKRAN_DIZINI, ad), { force: true });
}
fs.rmSync(OLCUM_YOLU, { force: true });

// --- durum ----------------------------------------------------------------------------------

const baslangicMs = Date.now();
const baslangicIso = new Date(baslangicMs).toISOString();

// Gizli dosyaların değerleri yalnız bellekte maskeleme için okunur; hiçbir çıktıya girmez.
const GIZLI_DEGERLER = [];
for (const ad of ['.parola', '.parola-authenticator', '.jwt-gizli']) {
  try {
    const deger = fs.readFileSync(path.join(VERI, ad), 'utf8').trim();
    if (deger.length >= 8) GIZLI_DEGERLER.push(deger);
  } catch {
    // dosya yoksa maskelenecek değer de yoktur
  }
}

function bosAg() {
  return Object.fromEntries(SINIFLAR.map((sinif) => [sinif, {}]));
}

const ag = bosAg();
const yoklamaAg = bosAg();
// Sayım hedefi: yoklama evresinde yoklamaAg, uygulama evresinde ag.
let aktifAg = yoklamaAg;
const ucNoktalar = new Map();
// uzak.iptal uygulama evrelerinin, yoklamaIptal yoklama evresinin (uzakYoklamasi) iptal sayısıdır.
const uzak = { iptal: 0, yoklamaIptal: 0, hostlar: new Set() };
const kopru = { istek: 0, options: 0, hedefDisi: 0, hata: 0, hedefDisiHostlar: new Set() };
const appSayaci = { cspBaslikli: 0, onHeadersReceived: { app: 0, http: 0, diger: 0 } };

const konsol = {
  hata: 0,
  uyari: 0,
  bilgi: 0,
  ilk30: [],
  siniflar: { hata: {}, uyari: {} },
  cspMesajlari: 0,
  pnaMesajlari: 0,
  // Olay hattının çalıştığının kanıtı: evre ve seviyeye göre ham olay sayıları (sayım süzgecinden ÖNCE).
  ham: { toplam: 0, evreler: {}, seviyeler: {} },
};
// Olay hattı sınaması: sayfaya bilinen bir console.error gönderilir; mesaj sayımlara GİRMEZ.
const PROB_METNI = 'masaustu-test-prob';
let probAlindi = false;
const yoklamaKonsol = [];
const olaylar = {
  renderCokme: [],
  yuklemeHatalari: [],
  altSurecCokme: [],
  engellenenGezinti: [],
  pencereAcma: [],
  izinIstekleri: [],
};
const hatalar = [];
const engeller = [];
const adimMs = {};

// Evre: baslangic | yoklama | tohum | acilis | gezinti. Konsol ve ağ sayımı yalnız uygulama evrelerinde asıl sayaçlara yazılır.
let evre = 'baslangic';
let pencere = null;
let bitiyor = false;

const durum = {
  oturumTohumlandi: false,
  yuklemeTamam: false,
  ilkRenderMs: null,
  panel: false,
  panelMs: null,
  acilisUrl: null,
  ornek: null,
  acilisEkran: null,
  konsolProbu: null,
  uygulamaCspEvalEngellendi: null,
  gezinti: [],
  bellek: null,
  bellekPanel: null,
  cors: { yoklamalar: [] },
  uzakYoklama: null,
  csp: null,
  dashboardMetin: null,
  oturumAnahtariDogrulandi: null,
  oturumTemizlik: null,
  oturumBilgisi: null,
  zamanAsimi: false,
};

// --- yardımcılar ----------------------------------------------------------------------------

const uyku = (ms) => new Promise((coz) => setTimeout(coz, ms));
const yuvarla0 = (sayi) => Math.round(sayi);
const yuvarla1 = (sayi) => Math.round(sayi * 10) / 10;

// Tek satır, gizli değersiz, JWT'siz, satır atıfsız, en çok 300 karakter.
function temizle(deger) {
  let metin = String(deger).replace(/\s+/g, ' ').trim();
  for (const gizli of GIZLI_DEGERLER) metin = metin.split(gizli).join('***');
  metin = metin.replace(JWT_DESENI, '***').slice(0, 300);
  for (;;) {
    const onceki = metin;
    metin = metin.replace(ATIF_DESENI, '.$1');
    if (metin === onceki) return metin;
  }
}

// Yığın izi JSON'a girmesin: iletinin yalnız ilk satırı.
function hataMetni(hata) {
  const ileti = String(hata && hata.message ? hata.message : hata).split('\n')[0];
  return temizle(ileti);
}

function derinTemizle(deger) {
  if (typeof deger === 'string') return temizle(deger);
  if (Array.isArray(deger)) return deger.map(derinTemizle);
  if (deger instanceof Set) return Array.from(deger).map(derinTemizle);
  if (deger !== null && typeof deger === 'object') {
    return Object.fromEntries(Object.entries(deger).map(([anahtar, icerik]) => [anahtar, derinTemizle(icerik)]));
  }
  if (typeof deger === 'number' && !Number.isFinite(deger)) return null;
  return deger;
}

function uyari(mesaj) {
  console.error(`MASAUSTU_UYARI ${temizle(mesaj)}`);
}

// Zaman aşımlı bekleme: vaat zamanında bitmezse reddedilir (asıl iş iptal edilemese de akış sürer).
function zamanAsimli(vaat, ms, ad) {
  let zamanlayici;
  const zaman = new Promise((_coz, reddet) => {
    zamanlayici = setTimeout(() => reddet(new Error(`zaman aşımı: ${ad}`)), ms);
  });
  return Promise.race([vaat, zaman]).finally(() => clearTimeout(zamanlayici));
}

function betik(wc, kod, ms = ADIM_ZAMAN_ASIMI_MS) {
  return zamanAsimli(wc.executeJavaScript(kod, true), ms, 'executeJavaScript');
}

async function adim(ad, islem) {
  const bas = performance.now();
  try {
    return await islem();
  } catch (hata) {
    hatalar.push(`${ad}: ${hataMetni(hata)}`);
    uyari(`adım ${ad}: ${hataMetni(hata)}`);
    return undefined;
  } finally {
    adimMs[ad] = yuvarla0(performance.now() - bas);
  }
}

// --- ağ sayımı ------------------------------------------------------------------------------

function apiSinifi(yol) {
  if (yol === '/rest/v1' || yol.startsWith('/rest/v1/')) return 'rest';
  if (yol === '/auth/v1' || yol.startsWith('/auth/v1/')) return 'auth';
  if (yol === '/functions/v1' || yol.startsWith('/functions/v1/')) return 'functions';
  if (yol === '/storage/v1' || yol.startsWith('/storage/v1/')) return 'storage';
  if (yol === '/realtime/v1' || yol.startsWith('/realtime/v1/')) return 'realtime';
  return 'diger';
}

function agSay(sinif, durumKodu, yontem = null, yol = null) {
  const hedef = aktifAg[sinif] ?? (aktifAg[sinif] = {});
  const anahtar = String(durumKodu);
  hedef[anahtar] = (hedef[anahtar] ?? 0) + 1;
  // Uç nokta dökümü yalnız uygulama evresinde ve API sınıflarında tutulur (app dosyaları çok fazladır).
  if (aktifAg === ag && sinif !== 'app' && yontem !== null && yol !== null) {
    const kayit = `${yontem} ${yol}`;
    const mevcut = ucNoktalar.get(kayit) ?? { yontem, yol, sinif, durumlar: {} };
    mevcut.durumlar[anahtar] = (mevcut.durumlar[anahtar] ?? 0) + 1;
    ucNoktalar.set(kayit, mevcut);
  }
}

function agKopya() {
  return JSON.parse(JSON.stringify(ag));
}

function agFarki(once, sonra) {
  const fark = {};
  for (const sinif of Object.keys(sonra)) {
    for (const [durumKodu, n] of Object.entries(sonra[sinif])) {
      const d = n - (once[sinif]?.[durumKodu] ?? 0);
      if (d > 0) (fark[sinif] ??= {})[durumKodu] = d;
    }
  }
  return fark;
}

// --- app:// işleyicisi ----------------------------------------------------------------------

async function dosyaYaniti(dosya) {
  const tur = MIME[path.extname(dosya).toLowerCase()];
  if (!tur) return new Response('Bulunamadi', { status: 404 });
  try {
    const icerik = await fs.promises.readFile(dosya);
    const basliklar = { 'content-type': tur };
    if (tur.startsWith('text/html')) {
      basliklar['content-security-policy'] = CSP;
      appSayaci.cspBaslikli += 1;
    }
    return new Response(icerik, { headers: basliklar });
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
  // Özel yol dist dışındadır ve önce denetlenir.
  if (yol === BOS_YOLU) return dosyaYaniti(BOS_SAYFA);
  const hedef = path.normalize(path.join(DIST, yol));
  if (!hedef.startsWith(DIST + path.sep)) return yok();
  const bilgi = await fs.promises.stat(hedef).catch(() => null);
  if (bilgi && bilgi.isFile()) return dosyaYaniti(hedef);
  // SPA yedeği: uzantısız yol bir istemci rotasıdır, index.html verilir; uzantılı eksik dosya 404'tür.
  if (path.extname(yol) === '') return dosyaYaniti(path.join(DIST, 'index.html'));
  return yok();
}

// app sınıfı sayımı burada yapılır: webRequest süzgeçleri yalnız http, https ve ws adreslerine kuruludur (özel şemada
// yalnız onHeadersReceived dinlenir ve yalnız tetik sayısı ölçülür).
async function appIsleyici(istek) {
  const yanit = await appYaniti(istek).catch(() => new Response('Sunucu hatasi', { status: 500 }));
  agSay('app', yanit.status);
  return yanit;
}

// --- CORS köprüsü (http://127.0.0.1:54403) --------------------------------------------------

async function kopruIsleyici(istek) {
  kopru.istek += 1;
  let url;
  try {
    url = new URL(istek.url);
  } catch {
    agSay('diger', 400);
    return new Response('Hatali adres', { status: 400 });
  }
  if (url.origin !== API_KOKENI) {
    // Hedef yalnız ağ geçididir; başka her http adresi istek yapılmadan reddedilir.
    kopru.hedefDisi += 1;
    kopru.hedefDisiHostlar.add(url.host);
    agSay('diger', 403);
    return new Response('Yasak', { status: 403 });
  }
  const sinif = apiSinifi(url.pathname);

  if (istek.method === 'OPTIONS') {
    kopru.options += 1;
    const basliklar = new Headers({
      'Access-Control-Allow-Origin': KOK_ADRES,
      'Access-Control-Allow-Methods': KOPRU_YONTEMLERI,
      'Access-Control-Max-Age': '600',
      Vary: 'Origin',
    });
    const istenen = istek.headers.get('access-control-request-headers');
    if (istenen) basliklar.set('Access-Control-Allow-Headers', istenen);
    if (istek.headers.get('access-control-request-private-network') === 'true') {
      basliklar.set('Access-Control-Allow-Private-Network', 'true');
    }
    agSay(sinif, 204, 'OPTIONS', url.pathname);
    return new Response(null, { status: 204, headers: basliklar });
  }

  try {
    const sinyal = AbortSignal.any([istek.signal, AbortSignal.timeout(YUKARI_AKIS_ZAMAN_ASIMI_MS)]);
    const yanit = await net.fetch(istek, { bypassCustomProtocolHandlers: true, signal: sinyal });
    const basliklar = new Headers(yanit.headers);
    // net.fetch gövdeyi çözer: eski kodlama ve uzunluk başlıkları yeni yanıtı bozardı.
    basliklar.delete('content-encoding');
    basliklar.delete('content-length');
    basliklar.delete('transfer-encoding');
    basliklar.set('Access-Control-Allow-Origin', KOK_ADRES);
    basliklar.set('Access-Control-Expose-Headers', KOPRU_ACIK_BASLIKLAR);
    basliklar.append('Vary', 'Origin');
    agSay(sinif, yanit.status, istek.method, url.pathname);
    return new Response(yanit.body, { status: yanit.status, statusText: yanit.statusText, headers: basliklar });
  } catch (hata) {
    // Sayfa gezinirken ya da yenilenirken iptal edilen istek hata değildir; ayrı sayılır.
    const iptal = istek.signal.aborted;
    if (!iptal) {
      kopru.hata += 1;
      uyari(`köprü ${istek.method} ${sinif}: ${hataMetni(hata)}`);
    }
    agSay(sinif, iptal ? 'iptal' : 'hata', istek.method, url.pathname);
    return new Response('Ag gecidi hatasi', {
      status: 502,
      headers: { 'Access-Control-Allow-Origin': KOK_ADRES },
    });
  }
}

// --- oturum düzeyi kurulum ------------------------------------------------------------------

function agKur(varsayilanOturum) {
  // İzin istekleri kaydedilir ve reddedilir; uygulamanın bu akışta izin istemesi beklenmez.
  varsayilanOturum.setPermissionRequestHandler((_wc, izin, geriCagri) => {
    olaylar.izinIstekleri.push(String(izin));
    geriCagri(false);
  });

  // Ağ sigortası: https ve wss ile ağ geçidi dışındaki ws istekleri istekten ÖNCE iptal edilir (ana süreçteki
  // net.fetch çağrıları da buraya uğrar). Köprü açıkken sayfanın http istekleri protocol.handle köprüsünde karşılanır
  // ve bu süzgece girmez; ağ geçidine ws denemesi serbesttir. Köprü kapalıyken (MASAUSTU_KOPRU=kapali) http adresleri
  // de süzgeçtedir: ağ geçidi (http://127.0.0.1:54403) serbesttir, başka her http adresi istekten önce iptal edilir.
  const sigortaAdresleri = ['https://*/*', 'wss://*/*', 'ws://*/*'];
  if (KOPRU_KAPALI) sigortaAdresleri.push('http://*/*');
  varsayilanOturum.webRequest.onBeforeRequest(
    { urls: sigortaAdresleri },
    (ayrinti, geriCagri) => {
      let url = null;
      try {
        url = new URL(ayrinti.url);
      } catch {
        // geçersiz adres iptal edilir
      }
      if (url !== null && (url.origin === API_WS_KOKENI || (KOPRU_KAPALI && url.origin === API_KOKENI))) {
        geriCagri({});
        return;
      }
      if (evre === 'yoklama') {
        uzak.yoklamaIptal += 1;
      } else {
        uzak.iptal += 1;
        if (url !== null) uzak.hostlar.add(url.host);
      }
      agSay('diger', 'iptal');
      geriCagri({ cancel: true });
    },
  );

  // ws denemesi (realtime) ağ geçidine ulaşırsa sonucu burada sayılır. Köprü kapalıyken sayfanın http istekleri de
  // buradan sayılır (köprü sayımı yapamaz). Her olaya TEK dinleyici bağlanır (sonraki çağrı öncekinin yerine geçer):
  // süzgeç adresleri genişletilir, ws / http ayrımı dinleyicinin içinde yapılır.
  const izlenenAdresler = [`${API_WS_KOKENI}/*`];
  if (KOPRU_KAPALI) izlenenAdresler.push(`${API_KOKENI}/*`);
  const apiOlayiniSay = (ayrinti, sonuc) => {
    const url = new URL(ayrinti.url);
    const yontem = url.protocol === 'ws:' ? 'WS' : String(ayrinti.method);
    agSay(apiSinifi(url.pathname), sonuc, yontem, url.pathname);
  };
  varsayilanOturum.webRequest.onCompleted({ urls: izlenenAdresler }, (ayrinti) => {
    apiOlayiniSay(ayrinti, ayrinti.statusCode);
  });
  varsayilanOturum.webRequest.onErrorOccurred({ urls: izlenenAdresler }, (ayrinti) => {
    apiOlayiniSay(ayrinti, ayrinti.error ?? 'hata');
  });

  // Özel şemada (ve köprünün net.fetch çağrılarında) tetiklenip tetiklenmediği ölçülür; yanıt DEĞİŞTİRİLMEZ
  // (CSP, protocol.handle yanıtının kendi başlığıyla verilir).
  try {
    varsayilanOturum.webRequest.onHeadersReceived({ urls: ['<all_urls>'] }, (ayrinti, geriCagri) => {
      const sema = ayrinti.url.startsWith(`${KOK_ADRES}/`) ? 'app' : ayrinti.url.startsWith('http://') ? 'http' : 'diger';
      appSayaci.onHeadersReceived[sema] += 1;
      geriCagri({});
    });
  } catch (hata) {
    uyari(`onHeadersReceived kurulamadı: ${hataMetni(hata)}`);
  }
}

// --- konsol ---------------------------------------------------------------------------------

const ESKI_SEVIYE_ADI = { 0: 'debug', 1: 'info', 2: 'warning', 3: 'error' };

// URL'lerde sorgu ve parça (apikey vb.) atılır.
function kaynakTemizle(kaynak) {
  return temizle(String(kaynak ?? '').split(/[?#]/)[0]);
}

function konsolSinifi(ileti, kaynak) {
  const metin = `${ileti} ${kaynak}`;
  if (/CORS|Access-Control|cross-origin/i.test(metin)) return 'cors';
  if (/Private Network|Local Network|loopback address space/i.test(metin)) return 'pna';
  if (/\/realtime\/v1|WebSocket/i.test(metin)) return 'ag-realtime';
  if (/\/functions\/v1/.test(metin)) return 'ag-functions';
  if (/\/storage\/v1/.test(metin)) return 'ag-storage';
  if (/\/auth\/v1/.test(metin)) return 'ag-auth';
  if (/\/rest\/v1/.test(metin)) return 'ag-rest';
  if (/Content Security Policy|violates the following/i.test(metin)) return 'csp';
  if (/Failed to load resource|net::ERR_/i.test(metin)) return 'kaynak-yukleme';
  return 'diger';
}

function konsolKaydet(seviye, ileti, kaynak, satir) {
  konsol.ham.toplam += 1;
  konsol.ham.evreler[evre] = (konsol.ham.evreler[evre] ?? 0) + 1;
  konsol.ham.seviyeler[seviye] = (konsol.ham.seviyeler[seviye] ?? 0) + 1;
  if (ileti.includes(PROB_METNI)) {
    probAlindi = true;
    return;
  }
  const sinif = konsolSinifi(ileti, kaynak);
  if (evre === 'yoklama') {
    if (yoklamaKonsol.length < 10 && (seviye === 'error' || seviye === 'warning')) {
      yoklamaKonsol.push({ seviye, sinif, ileti: temizle(ileti), kaynak: kaynakTemizle(kaynak) });
    }
    return;
  }
  if (evre !== 'acilis' && evre !== 'gezinti') return;
  if (seviye === 'error') {
    konsol.hata += 1;
    konsol.siniflar.hata[sinif] = (konsol.siniflar.hata[sinif] ?? 0) + 1;
  } else if (seviye === 'warning') {
    konsol.uyari += 1;
    konsol.siniflar.uyari[sinif] = (konsol.siniflar.uyari[sinif] ?? 0) + 1;
  } else {
    konsol.bilgi += 1;
    return;
  }
  if (sinif === 'csp') konsol.cspMesajlari += 1;
  if (sinif === 'pna') konsol.pnaMesajlari += 1;
  if (konsol.ilk30.length < 30) {
    // Kaynak ve satır AYRI alanlardır; dosya adı, iki nokta ve satır numarasının birleşik yazımı kullanılmaz.
    konsol.ilk30.push({
      seviye,
      sinif,
      ileti: temizle(ileti),
      kaynak: kaynakTemizle(kaynak),
      satir: Number.isInteger(satir) ? satir : null,
    });
  }
}

// --- sayfa örnekleme ------------------------------------------------------------------------

function ornekBetigi(hataBasligi) {
  return `(() => {
    const basliklar = Array.from(document.querySelectorAll('h1')).map((e) => (e.textContent || '').trim().slice(0, 120));
    return {
      belgeBasligi: document.title,
      yol: location.pathname,
      basliklar: basliklar.slice(0, 6),
      dashboardHata: document.body ? document.body.innerText.includes(${JSON.stringify(hataBasligi)}) : false,
      kokHata: Boolean(document.querySelector('[data-testid="kok-hata"]')),
    };
  })()`;
}

async function ornekAl() {
  return betik(pencere.webContents, ornekBetigi(durum.dashboardMetin.hataBasligi));
}

// Kosul sağlanana dek (en çok sinirMs) 250 ms aralıkla örnek alır; sağlanmazsa null.
async function ornekBekle(kosul, sinirMs) {
  const bas = performance.now();
  for (;;) {
    let ornek = null;
    try {
      ornek = await ornekAl();
    } catch {
      // sayfa geçişteyken örnek alınamayabilir; yoklama sürer
    }
    if (ornek !== null && kosul(ornek)) return ornek;
    if (performance.now() - bas >= sinirMs) return null;
    await uyku(YOKLAMA_ARALIGI_MS);
  }
}

function dashboardMetinleriniOku() {
  const varsayilan = { baslik: 'Genel Durum', hataBasligi: 'Genel Durum yüklenemedi', kaynak: 'sabit' };
  try {
    const metin = fs.readFileSync(DASHBOARD_MESAJLARI, 'utf8');
    const baslik = /export const DASHBOARD_METIN\s*=\s*\{[^]*?\bbaslik:\s*'([^']+)'/.exec(metin)?.[1];
    const hataBasligi = /\bhata:\s*\{\s*baslik:\s*'([^']+)'/.exec(metin)?.[1];
    if (baslik && hataBasligi && hataBasligi.startsWith(baslik)) {
      return { baslik, hataBasligi, kaynak: 'DASHBOARD_METIN' };
    }
  } catch {
    // dosya okunamazsa sabit değerler kullanılır
  }
  return varsayilan;
}

// Build'deki supabase-js yığını oturum anahtarını formülle üretir; formülün dist içinde bulunduğu doğrulanır.
function oturumAnahtariniDogrula() {
  try {
    const varliklar = path.join(DIST, 'assets');
    for (const ad of fs.readdirSync(varliklar)) {
      if (!/^supabase-.*\.js$/.test(ad)) continue;
      const icerik = fs.readFileSync(path.join(varliklar, ad), 'utf8');
      if (/`sb-\$\{[^}]*hostname\.split\(`\.`\)\[0\]\}-auth-token`/.test(icerik)) return true;
    }
  } catch {
    return null;
  }
  return false;
}

// --- ekran görüntüsü ------------------------------------------------------------------------

async function ekranAl(dosyaAdi) {
  let bayt = 0;
  for (let deneme = 1; deneme <= 2; deneme += 1) {
    const imge = await zamanAsimli(pencere.webContents.capturePage(), ADIM_ZAMAN_ASIMI_MS, 'capturePage');
    const png = imge.toPNG();
    bayt = png.length;
    if (bayt > EN_KUCUK_EKRAN_BAYT || deneme === 2) {
      fs.writeFileSync(path.join(EKRAN_DIZINI, dosyaAdi), png);
      return bayt;
    }
    // Küçük çıktı genellikle henüz boyanmamış pencere demektir; bir kez daha denenir.
    await uyku(500);
  }
  return bayt;
}

// --- bellek ---------------------------------------------------------------------------------

function pidOku(dosya) {
  try {
    const ilk = fs.readFileSync(dosya, 'utf8').split(/\r?\n/)[0].trim();
    const pid = Number.parseInt(ilk, 10);
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

function powershellJson(komut, ms) {
  return new Promise((coz) => {
    execFile(
      POWERSHELL,
      ['-NoProfile', '-NonInteractive', '-Command', komut],
      { timeout: ms, windowsHide: true, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 },
      (hata, cikti) => {
        if (hata) {
          coz({ hata: hataMetni(hata) });
          return;
        }
        const metin = String(cikti).trim();
        if (metin === '') {
          coz({ satirlar: [] });
          return;
        }
        try {
          const ayristirilan = JSON.parse(metin);
          coz({ satirlar: Array.isArray(ayristirilan) ? ayristirilan : [ayristirilan] });
        } catch (h) {
          coz({ hata: `çıktı ayrıştırılamadı: ${hataMetni(h)}` });
        }
      },
    );
  });
}

// WorkingSet (calismaMB) ve taahhüt edilen özel bellek (taahhutMB, PrivatePageCount); ölçülemezse hata alanı
// döner, değer UYDURULMAZ.
async function surecBellegiOlc(etiket, pid, beklenenAd, agacMi) {
  if (pid === null) return { etiket, hata: 'pid dosyası okunamadı' };
  const filtre = agacMi ? `ProcessId=${pid} or ParentProcessId=${pid}` : `ProcessId=${pid}`;
  const komut = `Get-CimInstance Win32_Process -Filter '${filtre}' | Select-Object ProcessId,ParentProcessId,Name,WorkingSetSize,PrivatePageCount | ConvertTo-Json -Compress`;
  const yanit = await powershellJson(komut, POWERSHELL_ZAMAN_ASIMI_MS);
  if (yanit.hata) return { etiket, hata: yanit.hata };
  const kok = yanit.satirlar.find((s) => s.ProcessId === pid);
  if (!kok) return { etiket, hata: 'süreç bulunamadı (bayat pid dosyası olabilir)' };
  if (String(kok.Name).toLowerCase() !== beklenenAd) {
    return { etiket, hata: `süreç adı beklenenle uyuşmuyor (${kok.Name}, beklenen ${beklenenAd})` };
  }
  const satirlar = agacMi ? yanit.satirlar.filter((s) => String(s.Name).toLowerCase() === beklenenAd) : [kok];
  const calisma = satirlar.reduce((toplam, s) => toplam + Number(s.WorkingSetSize ?? 0), 0);
  const taahhut = satirlar.reduce((toplam, s) => toplam + Number(s.PrivatePageCount ?? 0), 0);
  return {
    etiket,
    surecSayisi: satirlar.length,
    calismaMB: yuvarla1(calisma / 1048576),
    taahhutMB: yuvarla1(taahhut / 1048576),
  };
}

// app.getAppMetrics() değerleri kilobayttır; privateBytes özel çalışma kümesidir (yalnız Windows).
function electronBellegi() {
  const metrikler = app.getAppMetrics();
  let calismaKB = 0;
  let ozelKB = 0;
  const turler = {};
  for (const m of metrikler) {
    calismaKB += m.memory?.workingSetSize ?? 0;
    ozelKB += m.memory?.privateBytes ?? 0;
    turler[m.type] = (turler[m.type] ?? 0) + 1;
  }
  return {
    surecSayisi: metrikler.length,
    turler,
    calismaMB: yuvarla1(calismaKB / 1024),
    ozelCalismaMB: yuvarla1(ozelKB / 1024),
  };
}

async function bellekOlc() {
  const elec = electronBellegi();
  const anaSurec = await zamanAsimli(process.getProcessMemoryInfo(), ADIM_ZAMAN_ASIMI_MS, 'getProcessMemoryInfo').catch(
    () => null,
  );
  const [pg, rest, gecit] = await Promise.all([
    surecBellegiOlc('postgres', pidOku(path.join(VERI, 'pg', 'postmaster.pid')), 'postgres.exe', true),
    surecBellegiOlc('postgrest', pidOku(path.join(VERI, 'postgrest.pid')), 'postgrest.exe', false),
    surecBellegiOlc('gecit', pidOku(path.join(VERI, 'gecit.pid')), 'node.exe', false),
  ]);
  const parcalar = { postgres: pg, postgrest: rest, gecit };
  const eksik = [];
  for (const [ad, parca] of Object.entries(parcalar)) {
    if (parca.hata) {
      eksik.push(ad);
      engeller.push(`bellek ${ad}: ${parca.hata}`);
    }
  }
  // Toplam yalnız ölçülebilen bileşenlerin toplamıdır; eksik olanlar toplamEksik'te adıyla listelenir.
  const toplamCalisma = yuvarla1(
    elec.calismaMB + [pg, rest, gecit].reduce((toplam, p) => toplam + (p.calismaMB ?? 0), 0),
  );
  return {
    electronMB: elec.calismaMB,
    postgresMB: pg.calismaMB ?? null,
    postgrestMB: rest.calismaMB ?? null,
    gecitMB: gecit.calismaMB ?? null,
    toplamMB: toplamCalisma,
    toplamEksik: eksik,
    ek: {
      electronOzelCalismaMB: elec.ozelCalismaMB,
      taahhutMB: {
        postgres: pg.taahhutMB ?? null,
        postgrest: rest.taahhutMB ?? null,
        gecit: gecit.taahhutMB ?? null,
      },
    },
    ayrinti: {
      electronSurecSayisi: elec.surecSayisi,
      electronTurler: elec.turler,
      postgresSurecSayisi: pg.surecSayisi ?? null,
      anaSurecKB: anaSurec
        ? { ozel: anaSurec.private ?? null, paylasilan: anaSurec.shared ?? null, residentSet: anaSurec.residentSet ?? null }
        : null,
    },
    yontem:
      'WorkingSet paylaşılan sayfaları süreç başına tekrar sayar: toplam gerçek RAM yükünün üst sınırıdır. ek.electronOzelCalismaMB Electron privateBytes (özel çalışma kümesi); ek.taahhutMB Win32_Process PrivatePageCount (taahhüt edilen özel bellek).',
  };
}

// --- adımlar --------------------------------------------------------------------------------

async function yukle(adres) {
  const bas = performance.now();
  await zamanAsimli(pencere.webContents.loadURL(adres), YUKLEME_ZAMAN_ASIMI_MS, `loadURL ${adres}`);
  return performance.now() - bas;
}

const YOKLAMA_BETIGI = `(async () => {
  const API = ${JSON.stringify(API_KOKENI)};
  const dene = async (url, init) => {
    try {
      const r = await fetch(url, init);
      return { ok: true, durum: r.status };
    } catch (e) {
      return { ok: false, hata: String(e && e.message ? e.message : e).slice(0, 100) };
    }
  };
  return {
    basitGet: await dene(API + '/health'),
    onUcus: await dene(API + '/rest/v1/', { headers: { apikey: 'deneme', 'x-client-info': 'masaustu-test' } }),
    optionsYontemi: await dene(API + '/rest/v1/', { method: 'OPTIONS' }),
  };
})()`;

// bos.html sayfasından köprü öncesi ve sonrası üç yoklama: basit GET, özel başlıklı (ön-uçuşlu) GET ve OPTIONS
// yöntemli istek. Sonuncusu köprünün OPTIONS dalını çalıştırır (Access-Control-Request-Headers başlığını sayfa
// gönderemez; o başlık yalnız Chromium'un kendi ön-uçuşunda bulunur).
async function corsYoklamasi(yontem) {
  const bas = performance.now();
  const sonuc = await betik(pencere.webContents, YOKLAMA_BETIGI, 15000);
  // Konsol mesajları asenkron gelir; kısa bir bekleme sonrası bu yoklamaya ait olanlar alınır.
  await uyku(300);
  const konsolMesajlari = yoklamaKonsol.splice(0, yoklamaKonsol.length);
  const kayit = { yontem, ...sonuc, konsol: konsolMesajlari, ms: yuvarla0(performance.now() - bas) };
  durum.cors.yoklamalar.push(kayit);
  return kayit;
}

// İzin listesi sınaması (köprü kurulduktan SONRA): ağ geçidi dışındaki bir http adresi iki katmanda engellenmelidir.
// Katman 1 sayfadır: CSP connect-src bu adresi istekten ÖNCE reddeder ve köprüye hiç ulaşmaz. Katman 2 ana
// süreçtir: bypassCustomProtocolHandlers verilmeyen net.fetch çağrısı protocol.handle('http') köprüsüne gelir ve
// istek yapılmadan 403 alır (CSP'yi aşan bir kaynak olursa köprü son kapıdır). Adres RFC 2606 gereği çözümlenemeyen
// ayrılmış bir alan adıdır; engel işlemese bile hiçbir gerçek sunucuya gitmezdi.
const HEDEF_DISI_ADRES = 'http://deneme.invalid/';

async function hedefDisiYoklamasi() {
  const sayfaSonucu = await betik(
    pencere.webContents,
    `(async () => { try { await fetch(${JSON.stringify(HEDEF_DISI_ADRES)}); return 'gecti'; } catch (e) { return 'engellendi'; } })()`,
    15000,
  );
  await uyku(300);
  const sayfaKonsol = yoklamaKonsol.splice(0, yoklamaKonsol.length);

  if (KOPRU_KAPALI) {
    // Köprü yok: ana süreçteki net.fetch isteği ağ sigortasında (onBeforeRequest) istekten ÖNCE iptal edilmelidir;
    // iptal sayacı köprü sayacının yerine geçer. İstek ağa ya da DNS'e çıkmaz.
    const iptalOnce = uzak.yoklamaIptal;
    let anaSurecSonucu;
    try {
      const yanit = await zamanAsimli(net.fetch(HEDEF_DISI_ADRES), ADIM_ZAMAN_ASIMI_MS, 'net.fetch hedefDisi');
      anaSurecSonucu = `yanit ${yanit.status}`;
    } catch (hata) {
      anaSurecSonucu = hataMetni(hata);
    }
    durum.cors.hedefDisi = {
      adres: HEDEF_DISI_ADRES,
      sayfa: { sonuc: sayfaSonucu, konsolSinifi: sayfaKonsol[0]?.sinif ?? null },
      anaSurec: { sonuc: anaSurecSonucu, iptalSayaciArtisi: uzak.yoklamaIptal - iptalOnce },
    };
    return;
  }

  const once = kopru.hedefDisi;
  let kopruDurumu;
  try {
    const yanit = await zamanAsimli(net.fetch(HEDEF_DISI_ADRES), ADIM_ZAMAN_ASIMI_MS, 'net.fetch hedefDisi');
    kopruDurumu = yanit.status;
  } catch (hata) {
    kopruDurumu = `hata: ${hataMetni(hata)}`;
  }
  durum.cors.hedefDisi = {
    adres: HEDEF_DISI_ADRES,
    sayfa: { sonuc: sayfaSonucu, konsolSinifi: sayfaKonsol[0]?.sinif ?? null },
    kopru: { durum: kopruDurumu, sayacArtisi: kopru.hedefDisi - once },
  };
}

// https iptal sınaması: ağ sigortası (onBeforeRequest) ana süreçteki net.fetch isteğini de görür ve istekten ÖNCE iptal
// eder. Adres çözümlenemeyen ayrılmış bir alan adıdır; iptal işlemese bile hiçbir gerçek sunucuya gitmezdi.
const UZAK_ADRES = 'https://deneme.invalid/';

async function uzakYoklamasi() {
  const once = uzak.yoklamaIptal;
  let sonuc;
  try {
    const yanit = await zamanAsimli(net.fetch(UZAK_ADRES), ADIM_ZAMAN_ASIMI_MS, 'net.fetch uzak');
    sonuc = `yanit ${yanit.status}`;
  } catch (hata) {
    sonuc = hataMetni(hata);
  }
  durum.uzakYoklama = { adres: UZAK_ADRES, sonuc, iptalSayaciArtisi: uzak.yoklamaIptal - once };
}

// Sayfaya bilinen bir console.error gönderir ve ana süreçte console-message olarak geldiğini doğrular.
async function konsolProbu() {
  probAlindi = false;
  await betik(pencere.webContents, `console.error(${JSON.stringify(PROB_METNI)})`);
  for (let i = 0; i < 8 && !probAlindi; i += 1) await uyku(125);
  return probAlindi;
}

// Gerçek ürün sayfasının da CSP altında çalıştığının kanıtı: sayfada eval engellenmelidir. Engellenen eval bir CSP
// ihlali iletisi üretir; ileti sayımlara girmesin diye kısa süre ayrı bir evrede (cspSinama) toplanır ve atılır.
async function uygulamaCspSinamasi() {
  const onceki = evre;
  evre = 'cspSinama';
  try {
    const sonuc = await betik(
      pencere.webContents,
      `(() => { try { (0, eval)('1'); return false; } catch (e) { return true; } })()`,
    );
    await uyku(300);
    return sonuc === true;
  } finally {
    evre = onceki;
  }
}

const CSP_BETIGI = `(async () => {
  let evalEngellendi = false;
  try {
    (0, eval)('1');
  } catch {
    evalEngellendi = true;
  }
  let baslikVar = false;
  try {
    const r = await fetch(location.href);
    const baslik = r.headers.get('content-security-policy');
    baslikVar = typeof baslik === 'string' && baslik.length > 0;
  } catch {
    baslikVar = false;
  }
  return { evalEngellendi, baslikVar };
})()`;

async function cspDogrula() {
  const sonuc = await betik(pencere.webContents, CSP_BETIGI, 15000);
  await uyku(300);
  yoklamaKonsol.splice(0, yoklamaKonsol.length);
  durum.csp = {
    yol: 'yanit-basligi',
    ilke: CSP,
    baslikVar: sonuc.baslikVar === true,
    evalEngellendi: sonuc.evalEngellendi === true,
    uygulandi: sonuc.baslikVar === true && sonuc.evalEngellendi === true,
    htmlYanitiBaslikli: appSayaci.cspBaslikli,
    not: "upgrade-insecure-requests ile Supabase, Sentry ve Turnstile adresleri yoktur; connect-src ws://127.0.0.1:54403 adresini de içerir (realtime denemesi CSP'ye takılmadan ağ geçidine ulaşsın).",
  };
}

async function oturumuTohumla() {
  const jeton = jwt.kullanici(OTURUM_SUB, OTURUM_EPOSTA, OTURUM_OMRU_SN, {
    aal: 'aal1',
    amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) }],
    session_id: crypto.randomUUID(),
  });
  const iddialar = jwt.dogrula(jeton);
  if (iddialar === null) throw new Error('üretilen jeton doğrulanamadı');
  const oturum = {
    access_token: jeton,
    token_type: 'bearer',
    expires_in: OTURUM_OMRU_SN,
    expires_at: iddialar.exp,
    refresh_token: 'yerel-deneme',
    user: {
      id: OTURUM_SUB,
      aud: 'authenticated',
      role: 'authenticated',
      email: OTURUM_EPOSTA,
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      created_at: new Date(iddialar.iat * 1000).toISOString(),
      factors: [],
    },
  };
  durum.oturumBilgisi = {
    anahtar: OTURUM_ANAHTARI,
    sub: OTURUM_SUB,
    expiresAt: new Date(iddialar.exp * 1000).toISOString(),
    omurSn: OTURUM_OMRU_SN,
    aal: iddialar.aal,
  };
  // Jeton yalnız bu betik metnine gömülür; hiçbir çıktıya yazılmaz.
  const kod = `(() => {
    try {
      localStorage.setItem(${JSON.stringify(OTURUM_ANAHTARI)}, ${JSON.stringify(JSON.stringify(oturum))});
      return localStorage.getItem(${JSON.stringify(OTURUM_ANAHTARI)}) !== null;
    } catch (e) {
      return false;
    }
  })()`;
  durum.oturumTohumlandi = (await betik(pencere.webContents, kod)) === true;
  if (!durum.oturumTohumlandi) throw new Error("oturum localStorage'a yazılamadı");
}

function panelMi(ornek) {
  const metin = durum.dashboardMetin;
  return (
    ornek.yol === '/' &&
    ornek.basliklar.some((b) => b.includes(metin.baslik)) &&
    ornek.dashboardHata !== true &&
    ornek.kokHata !== true
  );
}

async function acilisAdimi() {
  const bas = performance.now();
  try {
    durum.ilkRenderMs = yuvarla0(await yukle(`${KOK_ADRES}/`));
    durum.yuklemeTamam = true;
  } catch (hata) {
    hatalar.push(`acilis-yukleme: ${hataMetni(hata)}`);
  }
  const ornek = await ornekBekle(panelMi, PANEL_BEKLEME_MS);
  durum.acilisUrl = kaynakTemizle(pencere.webContents.getURL());
  if (ornek !== null) {
    durum.panelMs = yuvarla0(performance.now() - bas);
    durum.panel = true;
    durum.ornek = ornek;
    // Panel ölçümü anında Electron süreçlerinin belleği (ağ geçidi ve veritabanı sürecine dokunmadan).
    const elec = electronBellegi();
    durum.bellekPanel = { electronMB: elec.calismaMB, electronOzelCalismaMB: elec.ozelCalismaMB };
    // Veri sorguları tamamlansın diye ekran görüntüsünden önce kısa bir yerleşme beklenir (panelMs'ye girmez).
    await uyku(ACILIS_YERLESME_MS);
  } else {
    durum.ornek = await ornekAl().catch(() => null);
    engeller.push(
      `panel bulunamadı: yol=${durum.ornek?.yol ?? '?'} başlık=${durum.ornek?.basliklar?.[0] ?? '?'} dashboardHata=${durum.ornek?.dashboardHata ?? '?'}`,
    );
  }
  const acilisEkranAdi = `${EKRAN_ONEKI}-01-acilis.png`;
  const bayt = await ekranAl(acilisEkranAdi);
  durum.acilisEkran = { ad: acilisEkranAdi, bayt };
  durum.konsolProbu = await konsolProbu().catch(() => false);
  durum.uygulamaCspEvalEngellendi = await uygulamaCspSinamasi().catch(() => null);
}

async function gezintiAdimi(hedef, sira) {
  const kayit = {
    yol: hedef.yol,
    sonYol: null,
    yontem: null,
    ms: null,
    baslikBulundu: false,
    konsolHata: 0,
    ag: {},
    ekran: null,
    ekranBayt: null,
    basari: false,
  };
  if (hedef.planYolu) {
    kayit.planYolu = hedef.planYolu;
    kayit.planYoluGerekcesi = hedef.gerekce;
  }
  const agOnce = agKopya();
  const hataOnce = konsol.hata;
  const bas = performance.now();
  try {
    const once = await ornekAl();
    const oncekiBaslik = once.basliklar[0] ?? '';
    let tepki = null;
    if (!YUKLE_ZORLA) {
      // Uygulama içi gezinti: yeni kayıt ekle ve popstate gönder (yönlendirici adresi yeniden okur).
      await betik(
        pencere.webContents,
        `(() => { history.pushState({}, '', ${JSON.stringify(hedef.yol)}); window.dispatchEvent(new PopStateEvent('popstate')); })()`,
      );
      kayit.yontem = 'pushState';
      tepki = await ornekBekle((o) => (o.basliklar[0] ?? '') !== '' && o.basliklar[0] !== oncekiBaslik, GEZINTI_TEPKI_MS);
    }
    if (tepki === null) {
      // Yedek: tam yükleme (SPA yedeği index.html verir; oturum localStorage'da durur).
      kayit.yontem = 'loadURL';
      await yukle(`${KOK_ADRES}${hedef.yol}`);
      tepki = await ornekBekle((o) => (o.basliklar[0] ?? '') !== '', PANEL_BEKLEME_MS);
    }
    kayit.baslikBulundu = tepki !== null;
    kayit.ms = yuvarla0(performance.now() - bas);
  } catch (hata) {
    kayit.hata = hataMetni(hata);
    kayit.ms = yuvarla0(performance.now() - bas);
  }
  await uyku(GEZINTI_BEKLEME_MS);
  try {
    const son = await ornekAl();
    kayit.sonYol = son.yol;
    kayit.baslik = son.basliklar[0] ?? '';
    kayit.kokHata = son.kokHata === true;
  } catch (hata) {
    kayit.hata ??= hataMetni(hata);
  }
  try {
    const ekranAdi = `${EKRAN_ONEKI}-${String(sira + 2).padStart(2, '0')}-${hedef.ad}.png`;
    kayit.ekranBayt = await ekranAl(ekranAdi);
    kayit.ekran = ekranAdi;
  } catch (hata) {
    kayit.hata ??= `ekran: ${hataMetni(hata)}`;
  }
  kayit.konsolHata = konsol.hata - hataOnce;
  kayit.ag = agFarki(agOnce, ag);
  // Başarı: son yol hedefin ilk bölümüyle başlar ve render çökmesi yok.
  const ilkBolum = `/${hedef.yol.split('/')[1]}`;
  kayit.basari =
    typeof kayit.sonYol === 'string' && kayit.sonYol.startsWith(ilkBolum) && olaylar.renderCokme.length === 0;
  durum.gezinti.push(kayit);
}

// --- kapanış --------------------------------------------------------------------------------

// Tam JWT diskte kalmasın: anahtar silinir, localStorage temizlenir ve yazılmamış veri diske itilir.
async function oturumuTemizle() {
  const sonuc = { anahtarSilindi: false, depoTemizlendi: false, diskeYazildi: false };
  if (pencere && !pencere.isDestroyed()) {
    try {
      const kod = `(() => {
        try {
          localStorage.removeItem(${JSON.stringify(OTURUM_ANAHTARI)});
          return localStorage.getItem(${JSON.stringify(OTURUM_ANAHTARI)}) === null;
        } catch (e) {
          return false;
        }
      })()`;
      sonuc.anahtarSilindi = (await betik(pencere.webContents, kod, 5000)) === true;
    } catch (hata) {
      hatalar.push(`temizlik-anahtar: ${hataMetni(hata)}`);
    }
  }
  const varsayilanOturum = session.defaultSession;
  try {
    await zamanAsimli(varsayilanOturum.clearStorageData({ storages: ['localstorage'] }), 5000, 'clearStorageData');
    sonuc.depoTemizlendi = true;
  } catch (hata) {
    hatalar.push(`temizlik-depo: ${hataMetni(hata)}`);
  }
  try {
    varsayilanOturum.flushStorageData();
    await uyku(500);
    sonuc.diskeYazildi = true;
  } catch (hata) {
    hatalar.push(`temizlik-disk: ${hataMetni(hata)}`);
  }
  return sonuc;
}

function bellekToplamiYaz() {
  return durum.bellek ? durum.bellek.toplamMB : null;
}

// Yükleme: ana çerçeve yüklendi VE ana çerçevede yükleme hatası ya da render çökmesi yok.
function yuklemeBasarili() {
  return durum.yuklemeTamam && olaylar.yuklemeHatalari.length === 0 && olaylar.renderCokme.length === 0;
}

function jsonHazirla() {
  const metin = durum.dashboardMetin ?? { baslik: 'Genel Durum', hataBasligi: '', kaynak: 'okunamadı' };
  const basarili = durum.gezinti.filter((g) => g.basari).length;
  const ekranlar = [];
  if (durum.acilisEkran) ekranlar.push(durum.acilisEkran);
  for (const g of durum.gezinti) if (g.ekran) ekranlar.push({ ad: g.ekran, bayt: g.ekranBayt });
  const yukleme = yuklemeBasarili();

  const d1 = olcumOku('d1.json');
  const d3 = olcumOku('d3-api.json');
  const bilesenler = [];
  const bilesenEkle = (ad, ms, kaynak, alan) => {
    if (typeof ms === 'number') bilesenler.push({ ad, ms, kaynak, alan });
    else engeller.push(`açılış bileşeni ${ad} okunamadı (${kaynak} ${alan})`);
  };
  bilesenEkle('postgresql', d1?.postgresql?.baslatMs, 'olcum/d1.json', 'postgresql.baslatMs');
  bilesenEkle('postgrest', d3?.postgrest?.baslatMs, 'olcum/d3-api.json', 'postgrest.baslatMs');
  bilesenEkle('electronPencere', d1?.electron?.acilisMs, 'olcum/d1.json', 'electron.acilisMs');
  bilesenEkle('panel', durum.panelMs, 'bu koşu', 'acilis.panelMs');
  const tahmin = bilesenler.length === 4 ? bilesenler.reduce((toplam, b) => toplam + b.ms, 0) : null;

  const konsolOzeti = {
    hata: konsol.hata,
    uyari: konsol.uyari,
    bilgi: konsol.bilgi,
    ilk30: konsol.ilk30,
    siniflar: konsol.siniflar,
    sayimEvreleri: 'açılış ve gezinti (yoklama evresi cors.denemeler altındadır)',
    ham: konsol.ham,
    prob: { gonderildi: durum.konsolProbu !== null, alindi: durum.konsolProbu === true },
  };

  const agUcNoktalari = Array.from(ucNoktalar.values())
    .sort((a, b) => (a.sinif + a.yol).localeCompare(b.sinif + b.yol))
    .slice(0, 100);

  // Salt okuma kanıtı: yöntem dağılımı, çağrılan RPC adları ve RPC dışı yola yapılan yazma yöntemli istek sayısı.
  const yontemSayilari = {};
  const rpcAdlari = [];
  let tabloYazmasi = 0;
  for (const u of ucNoktalar.values()) {
    const n = Object.values(u.durumlar).reduce((toplam, sayi) => toplam + sayi, 0);
    yontemSayilari[u.yontem] = (yontemSayilari[u.yontem] ?? 0) + n;
    if (u.sinif !== 'rest') continue;
    if (u.yol.startsWith('/rest/v1/rpc/')) rpcAdlari.push(u.yol.slice('/rest/v1/rpc/'.length));
    else if (!['GET', 'HEAD', 'OPTIONS'].includes(u.yontem)) tabloYazmasi += n;
  }

  const kopruCalisti = durum.cors.yoklamalar.find((y) => y.yontem === 'kopru');
  const koprusuz = durum.cors.yoklamalar.find((y) => y.yontem === 'kopru-yok');
  const koprusuzEngelli = koprusuz ? koprusuz.basitGet?.ok === false || koprusuz.onUcus?.ok === false : null;
  const kopruOk = kopruCalisti
    ? kopruCalisti.basitGet?.ok === true && kopruCalisti.onUcus?.ok === true && kopruCalisti.optionsYontemi?.ok === true
    : false;
  // Köprü kapalıyken ağ geçidinin kendi CORS desteği: köprüsüz üç yoklamanın üçü de geçmeli.
  const gecitCorsOk = koprusuz
    ? koprusuz.basitGet?.ok === true && koprusuz.onUcus?.ok === true && koprusuz.optionsYontemi?.ok === true
    : false;
  let corsNeden;
  if (KOPRU_KAPALI) {
    if (!koprusuz) {
      corsNeden = 'Köprü kaydedilmedi; köprüsüz yoklama ölçülemedi.';
    } else if (gecitCorsOk) {
      corsNeden =
        'Köprü kaydedilmedi; köprüsüz yoklama geçti (ölçüldü): ağ geçidinin kendi CORS başlıkları app://ilkadim kökeni için yeterli.';
    } else {
      corsNeden =
        'Köprü kaydedilmedi; köprüsüz yoklama engellendi (ölçüldü): ağ geçidi bu koşuda app://ilkadim kökeni için CORS başlığı döndürmüyor ya da ön-uçuşa anlamlı yanıt vermiyor; köprüsüz çalışma için ağ geçidinde CORS desteği gerekir.';
    }
  } else if (koprusuzEngelli === true) {
    corsNeden =
      'Ağ geçidi CORS başlığı döndürmüyor; köprü kurulmadan önce app://ilkadim kökenli istek engellendi (ölçüldü), köprüden sonra yanıt okunabiliyor.';
  } else if (koprusuzEngelli === false) {
    corsNeden = 'Köprü kurulmadan önce de yoklama geçti (ölçüldü); köprü yine de uygulandı.';
  } else {
    corsNeden = 'Köprü öncesi yoklama ölçülemedi.';
  }

  return {
    tarih: baslangicIso,
    electron: {
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
    },
    oturum: durum.oturumBilgisi
      ? { ...durum.oturumBilgisi, anahtarDogrulandi: durum.oturumAnahtariDogrulandi, tohumlandi: durum.oturumTohumlandi, temizlik: durum.oturumTemizlik }
      : { anahtar: OTURUM_ANAHTARI, sub: OTURUM_SUB, expiresAt: null, tohumlandi: false },
    acilis: {
      ilkRenderMs: durum.ilkRenderMs,
      panelMs: durum.panelMs,
      panelYoklamaAraligiMs: YOKLAMA_ARALIGI_MS,
      yerlesmeMs: ACILIS_YERLESME_MS,
      url: durum.acilisUrl,
      yol: durum.ornek?.yol ?? null,
      baslik: durum.ornek?.basliklar?.find((b) => b.includes(metin.baslik)) ?? durum.ornek?.basliklar?.[0] ?? '',
      belgeBasligi: durum.ornek?.belgeBasligi ?? null,
      panel: durum.panel === true,
      ...(durum.panel ? {} : { kapi: durum.ornek?.yol ?? null }),
      dashboardMetinKaynagi: metin.kaynak,
      ekran: durum.acilisEkran?.ad ?? null,
      ekranBayt: durum.acilisEkran?.bayt ?? null,
    },
    konsol: konsolOzeti,
    ag,
    agUcNoktalari,
    saltOkuma: {
      yontemler: yontemSayilari,
      rpcAdlari,
      tabloYazmasi,
      not: 'tabloYazmasi: /rest/v1/rpc dışındaki yola GET, HEAD ya da OPTIONS dışı yöntemle yapılan istek sayısı. Düğmeye tıklanmadı, form gönderilmedi.',
    },
    tani: { gezintiYukleZorlandi: YUKLE_ZORLA, oturumTohumuAtlandi: OTURUM_YOK },
    gezinti: durum.gezinti,
    planYolu: {
      plan: '/reports',
      kullanilan: '/reports/analytics',
      gerekce: GEZINTILER.find((g) => g.planYolu)?.gerekce ?? null,
    },
    bellek: durum.bellek,
    bellekPanel: durum.bellekPanel,
    acilisTahminiMs: tahmin,
    acilisBilesenleri: bilesenler,
    acilisNotu:
      'Tahmin = PostgreSQL başlatma + PostgREST hazırlık + Electron pencere + bu koşunun loadURL ile panel arası süresi (seri toplam). Ağ geçidi başlatma süresi ölçülmedi (küçük bir Node süreci).',
    ortamNotu:
      'Bu makinede ölçüldü (30,9 GB RAM); sanal makine ölçümü D5te. A tarafının pgTAP ve EF koşusu eşzamanlı çalışabilir, süreler gürültülü olabilir.',
    ekranlar: ekranlar.map((e) => e.ad),
    ekranBoyutlari: Object.fromEntries(ekranlar.map((e) => [e.ad, e.bayt])),
    cors: {
      yontem: KOPRU_KAPALI ? 'gecit' : 'kopru',
      aciklama: KOPRU_KAPALI
        ? KAPALI_CORS_ACIKLAMASI
        : "Köprü açık (varsayılan): protocol.handle('http') ana süreçte yalnız http://127.0.0.1:54403 adresine istek yapar, yanıta Access-Control-* başlıklarını ekler ve ön-uçuşa (OPTIONS) 204 döner; ağ geçidinin kendi CORS başlıkları kullanılmaz. Başka her http adresi istek yapılmadan 403 alır.",
      neden: corsNeden,
      denemeler: durum.cors.yoklamalar,
      kopruIstekleri: {
        toplam: kopru.istek,
        istek: kopru.istek,
        options: kopru.options,
        hedefDisi: kopru.hedefDisi,
        hedefDisiHostlar: Array.from(kopru.hedefDisiHostlar),
        hata: kopru.hata,
      },
      hedefDisi: durum.cors.hedefDisi ?? null,
      pna: { konsolMesajlari: konsol.pnaMesajlari, izinIstekleri: olaylar.izinIstekleri },
      yedekYontem: 'webPreferences.webSecurity=false (kullanılmadı)',
    },
    csp: durum.csp
      ? {
          ...durum.csp,
          uygulamaSayfasiEvalEngellendi: durum.uygulamaCspEvalEngellendi,
          onHeadersReceivedTetik: appSayaci.onHeadersReceived,
          onHeadersReceivedOzelSemada: appSayaci.onHeadersReceived.app > 0,
        }
      : null,
    uzakIstekler: { iptal: uzak.iptal, hostlar: Array.from(uzak.hostlar), yoklama: durum.uzakYoklama ?? null },
    yoklamaAg,
    olaylar,
    hatalar,
    engeller,
    adimMs,
    bayraklar: {
      yukleme,
      panel: durum.panel === true,
      ortusmeKapali: true,
      oturumTohumlandi: durum.oturumTohumlandi,
      gezinti5: basarili === 5,
      ekran6: ekranlar.length >= 6 && ekranlar.every((e) => e.bayt > EN_KUCUK_EKRAN_BAYT),
      bellekTam: durum.bellek !== null && durum.bellek.toplamEksik.length === 0,
      corsKopru: kopruOk,
      ...(KOPRU_KAPALI ? { corsGecit: gecitCorsOk } : {}),
      // Köprü kapalıyken köprü sayacı yerine ana süreç isteğinin ağ sigortasında iptal edildiği ölçülür.
      hedefDisiEngelli: KOPRU_KAPALI
        ? durum.cors.hedefDisi?.sayfa?.sonuc === 'engellendi' && durum.cors.hedefDisi?.anaSurec?.iptalSayaciArtisi === 1
        : durum.cors.hedefDisi?.sayfa?.sonuc === 'engellendi' &&
          durum.cors.hedefDisi?.kopru?.durum === 403 &&
          durum.cors.hedefDisi?.kopru?.sayacArtisi === 1,
      uzakIptalEdildi: durum.uzakYoklama?.iptalSayaciArtisi === 1,
      cspUygulandi: durum.csp?.uygulandi === true && durum.uygulamaCspEvalEngellendi === true,
      zamanAsimi: durum.zamanAsimi,
    },
    gezintiBasarili: basarili,
    sureMs: Date.now() - baslangicMs,
  };
}

function cikisYaz(kod, satir) {
  const cik = () => app.exit(kod);
  if (satir === null) {
    cik();
    return;
  }
  try {
    process.stdout.write(`${satir}\n`, cik);
  } catch {
    cik();
  }
  // Yazma geri çağrısı hiç gelmezse süreç yine de çıkar.
  setTimeout(cik, 3000);
}

async function bitir(kodZorla = null) {
  if (bitiyor) return;
  bitiyor = true;
  clearTimeout(guvenlikZamanlayicisi);
  // Temizlik ya da yazma takılırsa süreç yine de çıkar.
  setTimeout(() => app.exit(kodZorla ?? 1), SERT_CIKIS_MS);

  try {
    durum.oturumTemizlik = await oturumuTemizle();
  } catch (hata) {
    hatalar.push(`oturumTemizle: ${hataMetni(hata)}`);
  }
  try {
    if (pencere && !pencere.isDestroyed()) pencere.destroy();
  } catch {
    // pencere zaten yok
  }

  let parca;
  try {
    parca = jsonHazirla();
  } catch (hata) {
    // JSON derlenemezse en azından hata ve engeller yazılır; süreç takılı kalmaz.
    hatalar.push(`jsonHazirla: ${hataMetni(hata)}`);
    parca = {
      tarih: baslangicIso,
      hatalar,
      engeller,
      gezintiBasarili: durum.gezinti.filter((g) => g.basari).length,
      sureMs: Date.now() - baslangicMs,
    };
  }
  const yukleme = yuklemeBasarili();
  try {
    fs.rmSync(OLCUM_YOLU, { force: true });
    olcumYaz(derinTemizle(parca), OLCUM_ADI);
  } catch (hata) {
    uyari(`ölçüm dosyası yazılamadı: ${hataMetni(hata)}`);
  }

  const kod = kodZorla ?? (yukleme && durum.panel ? 0 : 1);
  if (kodZorla === null) {
    const satir = `MASAUSTU_OK yukleme=${yukleme ? 1 : 0} panel=${durum.panel ? 1 : 0} konsolHata=${konsol.hata} gezinti=${parca.gezintiBasarili}/5 bellekToplamMB=${bellekToplamiYaz()}`;
    cikisYaz(kod, satir);
  } else {
    cikisYaz(kod, null);
  }
}

function olumcul(kaynak, hata) {
  console.error(`MASAUSTU_HATA ${kaynak} ${hataMetni(hata)}`);
  hatalar.push(`${kaynak}: ${hataMetni(hata)}`);
  void bitir(1);
}

// Güvenlik zamanlayıcısı: 180 sn içinde bitmezse o ana dek ölçülenler yazılır, çıkış kodu 2 olur.
const guvenlikZamanlayicisi = setTimeout(() => {
  console.error('MASAUSTU_ZAMAN_ASIMI');
  durum.zamanAsimi = true;
  engeller.push(`güvenlik zaman aşımı (${TOPLAM_ZAMAN_ASIMI_MS / 1000} sn): ölçümler yarım kaldı`);
  void bitir(2);
}, TOPLAM_ZAMAN_ASIMI_MS);

// Yakalanmamış hata Electron'da modal bir iletişim kutusu açar ve koşumu askıya alır; bu yüzden yakalanır.
process.on('uncaughtException', (hata) => olumcul('uncaughtException', hata));
process.on('unhandledRejection', (neden) => olumcul('unhandledRejection', neden));

// --- akış -----------------------------------------------------------------------------------

function pencereOlustur() {
  return new BrowserWindow({
    width: 1280,
    height: 800,
    useContentSize: true,
    show: true,
    webPreferences: {
      preload: PRELOAD_YOLU,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
}

function olaylariBagla(wc) {
  // Kapanışta bekleyen sayfa kapanışı engellemesin (ürün beforeunload dinleyicisi kurabilir).
  wc.on('will-prevent-unload', (olay) => olay.preventDefault());
  wc.setWindowOpenHandler(({ url }) => {
    olaylar.pencereAcma.push(kaynakTemizle(url));
    return { action: 'deny' };
  });
  wc.on('will-navigate', (olay, ...eski) => {
    const url = typeof olay.url === 'string' ? olay.url : String(eski[0]);
    if (!url.startsWith(`${KOK_ADRES}/`)) {
      olay.preventDefault();
      olaylar.engellenenGezinti.push(kaynakTemizle(url));
    }
  });
  // Electron 45: olay nesnesinde level, message, lineNumber ve sourceId vardır; eski konumsal parametreler yedektir.
  wc.on('console-message', (olay, ...eski) => {
    const yeni = olay !== null && typeof olay === 'object' && typeof olay.message === 'string';
    const seviye = yeni
      ? typeof olay.level === 'number'
        ? (ESKI_SEVIYE_ADI[olay.level] ?? 'info')
        : String(olay.level)
      : (ESKI_SEVIYE_ADI[eski[0]] ?? 'info');
    const ileti = yeni ? olay.message : String(eski[1] ?? '');
    const satir = yeni ? olay.lineNumber : eski[2];
    const kaynak = yeni ? olay.sourceId : eski[3];
    konsolKaydet(seviye, ileti, kaynak, satir);
  });
  wc.on('render-process-gone', (_olay, ayrinti) => {
    if (bitiyor) return;
    olaylar.renderCokme.push({ neden: String(ayrinti.reason), kod: ayrinti.exitCode ?? null });
  });
  wc.on('did-fail-load', (_olay, hataKodu, hataAciklamasi, dogrulananUrl, anaCerceve) => {
    // -3: iptal edilen gezinti (ERR_ABORTED); yeni bir yükleme eskisini keserse beklenir.
    if (bitiyor || !anaCerceve || hataKodu === -3) return;
    olaylar.yuklemeHatalari.push({ kod: hataKodu, aciklama: temizle(hataAciklamasi), url: kaynakTemizle(dogrulananUrl) });
  });
  app.on('child-process-gone', (_olay, ayrinti) => {
    olaylar.altSurecCokme.push({ tur: String(ayrinti.type), neden: String(ayrinti.reason) });
  });
}

async function kos() {
  const varsayilanOturum = session.defaultSession;
  durum.dashboardMetin = dashboardMetinleriniOku();
  durum.oturumAnahtariDogrulandi = oturumAnahtariniDogrula();
  agKur(varsayilanOturum);
  protocol.handle('app', appIsleyici);

  pencere = pencereOlustur();
  olaylariBagla(pencere.webContents);

  // 1) Boş sayfa: CSP ve CORS yoklamaları (kopru kurulmadan önce ve sonra).
  evre = 'yoklama';
  aktifAg = yoklamaAg;
  await adim('bosSayfa', () => yukle(`${KOK_ADRES}${BOS_YOLU}`));
  await adim('csp', () => cspDogrula());
  await adim('corsKoprusuz', () => corsYoklamasi('kopru-yok'));
  if (!KOPRU_KAPALI) {
    protocol.handle('http', kopruIsleyici);
    await adim('corsKopruyle', () => corsYoklamasi('kopru'));
  }
  await adim('hedefDisi', () => hedefDisiYoklamasi());
  await adim('uzak', () => uzakYoklamasi());

  // 2) Oturum tohumu (hâlâ boş sayfada; aynı köken, aynı localStorage).
  evre = 'tohum';
  if (!OTURUM_YOK) await adim('tohum', () => oturumuTohumla());

  // 3) Uygulama: açılış ve panel.
  evre = 'acilis';
  aktifAg = ag;
  await adim('acilis', () => acilisAdimi());

  // 4) 5 gezinti (yalnız panel açıldıysa anlamlıdır; panel açılmadıysa da denenir, kapı yolu raporlanır).
  evre = 'gezinti';
  for (let i = 0; i < GEZINTILER.length; i += 1) {
    await adim(`gezinti-${GEZINTILER[i].ad}`, () => gezintiAdimi(GEZINTILER[i], i));
  }

  // 5) Bellek.
  durum.bellek = (await adim('bellek', () => bellekOlc())) ?? null;
  if (durum.bellek === null) engeller.push('bellek ölçülemedi');

  await bitir();
}

app
  .whenReady()
  .then(kos)
  .catch((hata) => olumcul('kos', hata));
