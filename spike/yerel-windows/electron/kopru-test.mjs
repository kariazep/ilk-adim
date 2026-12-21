// Köprü koşum programı (D2-B): ürünün kullandığı tarayıcı ilkellerinin Electron karşılıklarını otomatik ölçer.
// Kullanım (spike/yerel-windows klasöründen):
//   env -u ELECTRON_RUN_AS_NODE npx electron electron/kopru-test.mjs
// ELECTRON_RUN_AS_NODE tanımlıyken electron.exe düz Node gibi çalışır ve bu dosya kırılır.
// Varsayılan koşu Chromium'un kendi özellik kümesiyle yapılır. Tanı için KOPRU_ORTUSME_KAPAT=1 verilirse Windows yerel
// pencere örtüşme hesabı (CalculateNativeWinOcclusion) kapatılır ve ölçüm dosyasına visibility.not notu yazılır:
//   KOPRU_ORTUSME_KAPAT=1 env -u ELECTRON_RUN_AS_NODE npx electron electron/kopru-test.mjs
// Ölçülenler: app:// şeması, belge başlığı, printToPDF A4, will-download, dış köprü ve dış gezinti
// yakalama, safeStorage, visibilitychange, will-prevent-unload. Veritabanına dokunmaz; ağdan bir şey indirmez.
// Çıktı: olcum/d2-kopruler.json ve stdout'ta TEK satır KOPRU_OK ... (başarısız bayrak 0).
// Çıkış kodu: 0 = 12 bayrağın hepsi 1; 1 = en az bir bayrak 0 ya da ölümcül hata; 2 = toplam zaman aşımı.
// Uyarı ve hata satırları (KOPRU_UYARI, KOPRU_HATA, KOPRU_ZAMAN_ASIMI) stderr'e gider; stdout'a yalnız KOPRU_OK satırı yazılır.
// Sayfa yardımcıları (belgeAdiylaYazdir, blobIndir, uyar) electron/kopru/ altında ürün dosyalarından kopyadır.
import { app, BrowserWindow, protocol, session, ipcMain, safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const KOK = path.join(import.meta.dirname, '..');
const KOPRU_DIZINI = path.join(KOK, 'electron', 'kopru');
const PRELOAD_YOLU = path.join(KOPRU_DIZINI, 'preload.cjs');
const INDIRME_DIZINI = path.join(KOK, 'veri', 'indirme');
const OLCUM_DOSYASI = path.join(KOK, 'olcum', 'd2-kopruler.json');
const KOK_ADRES = 'app://ilkadim';

const ADIM_ZAMAN_ASIMI_MS = 15000;
const KAPANIS_ZAMAN_ASIMI_MS = 10000;
const TOPLAM_ZAMAN_ASIMI_MS = 120000;

// Renderer 'ad;soyad' içeriğini kopru.js içinde kurar; ana süreç indirilen dosyayı bununla karşılaştırır.
const BEKLENEN_CSV = 'ad;soyad\nAli;Veli\n';
const SIFRELENECEK_METIN = 'ilk-adim-deneme';
const BASLIK_DESENI = /^Deneme Belgesi — \d{2}\.\d{2}\.\d{4}$/;
const A4_KUTU_DESENI = /^0(\.0+)? 0(\.0+)? 595/;
const LETTER_KUTU_DESENI = /^0(\.0+)? 0(\.0+)? 612/;
const ATIF_DESENI = /\.(mjs|cjs|js|ts|tsx|sql|md|json|html)(?::| satır )\d+/g;
// Tanı anahtarı: yalnız KOPRU_ORTUSME_KAPAT=1 iken örtüşme hesabı kapatılır; varsayılan Chromium özellik kümesidir.
const ORTUSME_KAPAT = process.env.KOPRU_ORTUSME_KAPAT === '1';
const VISIBILITY_NOTU =
  'KOPRU_ORTUSME_KAPAT=1 verildi: Windows yerel pencere örtüşme hesabı (CalculateNativeWinOcclusion) baştan kapatıldı. Açıkken ekran kilidi ya da başka bir pencerenin örtmesi sayfa görünürlüğünü hidden yapabilir (bu makinede örtülen pencerede ölçüldü) ve hide/show ölçümünü bozar. Bu tanı koşusunda ölçülen yalnız pencerenin hide() ve show() ile sürülmesidir.';

const BAYRAK_SIRASI = [
  'appScheme',
  'localStorage',
  'fetch',
  'title',
  'pdfA4',
  'pdfLetterDefault',
  'willDownload',
  'externalLink',
  'externalNavigate',
  'safeStorage',
  'visibility',
  'willPreventUnload',
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

// --- ready ÖNCESİ kurulum ------------------------------------------------------------------

// Kullanıcı verisi deneme klasöründe kalır; %APPDATA%'ya dosya yazılmaz.
app.setPath('userData', path.join(KOK, 'veri', 'electron-kopru'));

// Önceki koşunun çıktıları silinir; YALNIZ deneme*.csv ve deneme*.pdf.
fs.mkdirSync(INDIRME_DIZINI, { recursive: true });
for (const ad of fs.readdirSync(INDIRME_DIZINI)) {
  if (/^deneme.*\.(csv|pdf)$/.test(ad)) {
    fs.rmSync(path.join(INDIRME_DIZINI, ad), { force: true });
  }
}

// localStorage, fetch ve göreli adresler için şema standart olmalı.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
]);

// Varsayılan koşu Chromium'un kendi özellik kümesiyle yapılır (ürün de böyle çalışacak). Tanı için KOPRU_ORTUSME_KAPAT=1
// verilirse Windows yerel pencere örtüşme hesabı kapatılır: açıkken ekran kilidi ya da başka bir pencerenin tamamen
// örtmesi sayfa görünürlüğünü 'hidden' yapabilir (bu makinede ölçüldü) ve hide/show ölçümünü bozar.
// Anahtar ready ÖNCESİ verilmelidir; visibility.not notu (VISIBILITY_NOTU) yalnız bu durumda yazılır.
if (ORTUSME_KAPAT) {
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
}

// ZORUNLU: dinleyici yoksa Electron son pencere kapanınca uygulamadan çıkar ve JSON yazılamaz.
app.on('window-all-closed', () => {});

// --- durum ----------------------------------------------------------------------------------

const baslangicMs = Date.now();

const sonuc = {
  tarih: new Date().toISOString(),
  electron: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
  appScheme: { standard: false, localStorage: false, fetch: false },
  title: {
    beklenen: null,
    olculen: null,
    esit: false,
    not: 'window.print() çağrılmadı: işletim sistemi yazdırma iletişim kutusu otomatikleştirilemez. Ölçülen yalnız belge başlığı ilkelidir (document.title); afterprint olayı elle gönderilerek ürünün geri yükleme yolu da çalıştırıldı. esit: olculen, bildirilen başlığa eşit ve "Deneme Belgesi — gg.aa.yyyy" desenine uyuyor.',
  },
  printToPdf: {
    a4Bayt: 0,
    a4MediaBox: null,
    varsayilanMediaBox: null,
    mediaBoxKaynak: 'bulunamadi',
    a4Dosya: null,
    varsayilanDosya: null,
  },
  willDownload: { dosya: null, bayt: 0, durum: null },
  externalLink: { url: null, engellendi: false, donus: null },
  externalNavigate: { url: null, engellendi: false, protokol: null },
  safeStorage: { available: false, api: null, backend: null, roundtrip: false },
  visibility: { ilk: null, gizli: null, gorunur: null },
  willPreventUnload: { geldi: false, kapandi: false, zamanAsimi: false, etkinlestirme: null },
  bayraklar: {},
  adimMs: {},
  sureMs: 0,
};

// Not YALNIZ anahtar uygulandığında yazılır; varsayılan koşuda visibility.not alanı yoktur.
if (ORTUSME_KAPAT) sonuc.visibility.not = VISIBILITY_NOTU;

// Bayrak hesabında kullanılan, JSON sözleşmesinde alanı olmayan ara değerler.
const ara = {
  a4PdfBasligi: false,
  varsayilanPdfBasligi: false,
  indirmeIcerigiTamam: false,
  agSizintisi: 0,
};

let bitiyor = false;
// Bilerek kapatılan pencereler: kapanış sırasındaki renderer kaybı ve yükleme olayları ölümcül sayılmaz.
const kapatilanlar = new WeakSet();

// --- yardımcılar ----------------------------------------------------------------------------

function uyari(mesaj) {
  console.error(`KOPRU_UYARI ${mesaj}`);
}

// Yığın izi ve satır numaralı atıf JSON'a girmesin: yalnız iletinin ilk satırı, sınırlı uzunlukta.
function hataMetni(hata) {
  const ileti = String(hata && hata.message ? hata.message : hata).split('\n')[0];
  return ileti.replace(ATIF_DESENI, '.$1').slice(0, 300);
}

function jsonYaz() {
  fs.mkdirSync(path.dirname(OLCUM_DOSYASI), { recursive: true });
  fs.writeFileSync(OLCUM_DOSYASI, `${JSON.stringify(sonuc, null, 2)}\n`, 'utf8');
}

function bayraklariHesapla() {
  const a = sonuc.appScheme;
  const p = sonuc.printToPdf;
  const d = sonuc.willDownload;
  const k = sonuc.externalLink;
  const g = sonuc.externalNavigate;
  const s = sonuc.safeStorage;
  const v = sonuc.visibility;
  const u = sonuc.willPreventUnload;
  return {
    appScheme: a.standard === true,
    localStorage: a.localStorage === true,
    fetch: a.fetch === true,
    title: sonuc.title.esit === true,
    pdfA4: ara.a4PdfBasligi && A4_KUTU_DESENI.test(p.a4MediaBox ?? ''),
    pdfLetterDefault: ara.varsayilanPdfBasligi && LETTER_KUTU_DESENI.test(p.varsayilanMediaBox ?? ''),
    willDownload: d.durum === 'completed' && d.bayt > 0 && d.dosya === 'deneme.csv' && ara.indirmeIcerigiTamam,
    externalLink: k.engellendi === true && k.donus === null,
    externalNavigate: g.engellendi === true && g.protokol === 'app:',
    safeStorage: s.available === true && s.roundtrip === true,
    visibility: v.gizli === 'hidden' && v.gorunur === 'visible',
    willPreventUnload: u.geldi === true && u.kapandi === true,
  };
}

// Normal ya da ölümcül çıkış: JSON yazılır, çıkış kodu verilir. Çıkış kodu zorlanmazsa bayraklar belirler.
function bitir(kodZorla = null) {
  if (bitiyor) return;
  bitiyor = true;
  clearTimeout(guvenlikZamanlayicisi);

  sonuc.bayraklar = bayraklariHesapla();
  sonuc.sureMs = Date.now() - baslangicMs;
  try {
    jsonYaz();
  } catch (hata) {
    uyari(`olcum dosyasi yazilamadi: ${hataMetni(hata)}`);
  }

  const hepsi = BAYRAK_SIRASI.every((ad) => sonuc.bayraklar[ad] === true);
  const kod = kodZorla ?? (hepsi ? 0 : 1);
  const cik = () => app.exit(kod);

  if (kodZorla === null) {
    const satir = `KOPRU_OK ${BAYRAK_SIRASI.map((ad) => `${ad}=${sonuc.bayraklar[ad] === true ? 1 : 0}`).join(' ')}`;
    try {
      process.stdout.write(`${satir}\n`, cik);
    } catch {
      cik();
    }
    // Yazma geri çağrısı hiç gelmezse süreç yine de çıkar.
    setTimeout(cik, 3000);
  } else {
    cik();
  }
}

function olumcul(kaynak, hata) {
  console.error(`KOPRU_HATA ${kaynak} ${hataMetni(hata)}`);
  bitir(1);
}

// Güvenlik zamanlayıcısı: 120 sn içinde bitmezse süreç 2 koduyla çıkar (o ana dek ölçülenler yazılır).
const guvenlikZamanlayicisi = setTimeout(() => {
  console.error('KOPRU_ZAMAN_ASIMI');
  sonuc.bayraklar = bayraklariHesapla();
  sonuc.sureMs = Date.now() - baslangicMs;
  try {
    jsonYaz();
  } catch {
    // yazılamıyorsa yine de çık
  }
  process.exit(2);
}, TOPLAM_ZAMAN_ASIMI_MS);

// Yakalanmamış hata Electron'da modal bir iletişim kutusu açar ve koşumu askıya alır; bu yüzden yakalanır.
process.on('uncaughtException', (hata) => olumcul('uncaughtException', hata));
process.on('unhandledRejection', (neden) => olumcul('unhandledRejection', neden));

// --- posta kutusu: IPC bildirimleri ve ana süreç olayları tek yerde, erken gelen kaybolmaz ----------

const kutular = new Map();

function kutuAl(ad) {
  let kutu = kutular.get(ad);
  if (!kutu) {
    kutu = { gelenler: [], bekleyenler: [] };
    kutular.set(ad, kutu);
  }
  return kutu;
}

function postala(ad, deger) {
  const kutu = kutuAl(ad);
  const sira = kutu.bekleyenler.findIndex((b) => b.kosul === null || b.kosul(deger));
  if (sira >= 0) {
    const [bekleyen] = kutu.bekleyenler.splice(sira, 1);
    clearTimeout(bekleyen.zamanlayici);
    bekleyen.coz(deger);
    return;
  }
  kutu.gelenler.push(deger);
}

function kutuBosalt(ad) {
  kutuAl(ad).gelenler.length = 0;
}

// Her bekleme zaman aşımlıdır. Beklemeyi komuttan ÖNCE kur: erken gelen bildirim kutuda saklanır.
function bekle(ad, { ms = ADIM_ZAMAN_ASIMI_MS, kosul = null } = {}) {
  const kutu = kutuAl(ad);
  const hazirSira = kutu.gelenler.findIndex((d) => kosul === null || kosul(d));
  if (hazirSira >= 0) {
    return Promise.resolve(kutu.gelenler.splice(hazirSira, 1)[0]);
  }
  const vaat = new Promise((coz, reddet) => {
    const bekleyen = {
      kosul,
      coz,
      zamanlayici: setTimeout(() => {
        const j = kutu.bekleyenler.indexOf(bekleyen);
        if (j >= 0) kutu.bekleyenler.splice(j, 1);
        reddet(new Error(`zaman asimi: ${ad}`));
      }, ms),
    };
    kutu.bekleyenler.push(bekleyen);
  });
  // Beklemeyi kimse sonuna dek izlemese de işlenmemiş ret olarak sayılmasın.
  vaat.catch(() => {});
  return vaat;
}

ipcMain.on('kopru:sonuc', (_olay, ad, deger) => {
  postala(ad, deger);
});

// Komutu göndermeden önce bildirimi beklemeye alır; bildirim adı varsayılan olarak komut adıdır.
function komutla(pencere, komut, secenek = {}) {
  const { bildirim = komut, ms = ADIM_ZAMAN_ASIMI_MS, kosul = null } = secenek;
  const bekleyen = bekle(bildirim, { ms, kosul });
  pencere.webContents.send('kopru:komut', komut);
  return bekleyen;
}

// Ana süreç olayını (ör. page-title-updated) zaman aşımlı vaade çevirir.
function olayBekle(kaynak, olay, ms = ADIM_ZAMAN_ASIMI_MS) {
  return new Promise((coz, reddet) => {
    const isleyici = (...argumanlar) => {
      clearTimeout(zamanlayici);
      coz(argumanlar);
    };
    const zamanlayici = setTimeout(() => {
      kaynak.off(olay, isleyici);
      reddet(new Error(`zaman asimi: ${olay}`));
    }, ms);
    kaynak.once(olay, isleyici);
  });
}

// Ürün kodundaki çağrılar kullanıcı tıklamasından gelir; burada karşılığı yapay etkinleştirmedir.
async function kullaniciEtkinligi(pencere) {
  await pencere.webContents.executeJavaScript('void 0', true);
}

function pdfBasligiVarMi(arabellek) {
  return arabellek.subarray(0, 5).toString('latin1') === '%PDF-';
}

// PDF içinden ilk /MediaBox değerini bulur. Kademe 1: düz baytlar. Kademe 2: /FlateDecode akışları açılıp aranır.
function mediaBoxBul(arabellek) {
  const desen = /\/MediaBox\s*\[\s*([^\]]+?)\s*\]/;
  const metin = arabellek.toString('latin1');

  const duz = desen.exec(metin);
  if (duz) {
    return { deger: duz[1].replace(/\s+/g, ' '), kaynak: 'duz' };
  }

  const akisBasi = /stream\r?\n/g;
  let eslesme;
  while ((eslesme = akisBasi.exec(metin)) !== null) {
    // "endstream" sözcüğünün içindeki "stream" eşleşmesini atla.
    if (eslesme.index >= 3 && metin.slice(eslesme.index - 3, eslesme.index) === 'end') continue;
    const veriBasi = eslesme.index + eslesme[0].length;
    const veriSonu = metin.indexOf('endstream', veriBasi);
    if (veriSonu < 0) break;
    // Akışın sözlüğü: bu akıştan önceki en yakın "obj" sözcüğünden akışa dek.
    const sozlukBasi = Math.max(metin.lastIndexOf('obj', eslesme.index), 0);
    const sozluk = metin.slice(sozlukBasi, eslesme.index);
    if (sozluk.includes('/FlateDecode')) {
      try {
        const acik = zlib.inflateSync(arabellek.subarray(veriBasi, veriSonu), {
          finishFlush: zlib.constants.Z_SYNC_FLUSH,
        });
        const akisEslesmesi = desen.exec(acik.toString('latin1'));
        if (akisEslesmesi) {
          return { deger: akisEslesmesi[1].replace(/\s+/g, ' '), kaynak: 'objstm' };
        }
      } catch {
        // açılamayan akış PDF'in başka bir parçasıdır (görüntü, yazı tipi, ...); atla
      }
    }
    akisBasi.lastIndex = veriSonu + 'endstream'.length;
  }
  return { deger: null, kaynak: 'bulunamadi' };
}

async function adimKos(ad, islem) {
  const bas = Date.now();
  try {
    await islem();
  } catch (hata) {
    sonuc[ad].hata = hataMetni(hata);
    uyari(`adim ${ad}: ${sonuc[ad].hata}`);
  }
  sonuc.adimMs[ad] = Date.now() - bas;
}

// --- pencereler -----------------------------------------------------------------------------

function pencereOlustur(boyut) {
  return new BrowserWindow({
    ...boyut,
    show: true,
    webPreferences: { preload: PRELOAD_YOLU, contextIsolation: true, sandbox: true },
  });
}

// D1 kalıbı: yükleme hatası ya da renderer kaybı ölümcüldür (kapanış sırasında değil).
function olumcuIzle(pencere, etiket) {
  const wc = pencere.webContents;
  wc.on('did-fail-load', (_olay, hataKodu, hataAciklamasi, _url, anaCerceve) => {
    // -3: iptal edilen gezinti (ERR_ABORTED); engellenen dış gezintilerde bu beklenir.
    if (kapatilanlar.has(pencere) || !anaCerceve || hataKodu === -3) return;
    olumcul(`${etiket}-yukleme`, new Error(`kod=${hataKodu} aciklama=${hataAciklamasi}`));
  });
  wc.on('render-process-gone', (_olay, ayrinti) => {
    if (kapatilanlar.has(pencere) || ayrinti.reason === 'clean-exit') return;
    olumcul(`${etiket}-render`, new Error(`neden=${ayrinti.reason}`));
  });
}

// --- adımlar --------------------------------------------------------------------------------

async function appSchemeAdimi(pencere) {
  const rapor = await komutla(pencere, 'appScheme');
  sonuc.appScheme.standard = rapor.standard === true;
  sonuc.appScheme.localStorage = rapor.localStorage === true;
  sonuc.appScheme.fetch = rapor.fetch === true;
  if (typeof rapor.hata === 'string') sonuc.appScheme.hata = hataMetni(rapor.hata);
}

async function titleAdimi(pencere) {
  const wc = pencere.webContents;
  // Dinleyici komuttan HEMEN ÖNCE kurulur: sayfa yüklenirken gelen başlık olayı sayılmaz.
  const baslikOlayi = olayBekle(wc, 'page-title-updated');
  baslikOlayi.catch(() => {});
  const rapor = await komutla(pencere, 'title');
  if (typeof rapor.baslik !== 'string') throw new Error(rapor.hata ?? 'renderer baslik bildirmedi');
  await baslikOlayi;
  const olculen = wc.getTitle();
  sonuc.title.beklenen = rapor.baslik;
  sonuc.title.olculen = olculen;
  sonuc.title.esit = olculen === rapor.baslik && BASLIK_DESENI.test(olculen);
  // Eski başlık geri yüklenir (ürün afterprint'te böyle yapar).
  await komutla(pencere, 'titleGeriYukle');
}

async function pdfAdimi(pencere) {
  const wc = pencere.webContents;
  const a4 = await wc.printToPDF({ pageSize: 'A4', printBackground: true });
  const varsayilan = await wc.printToPDF({});

  fs.writeFileSync(path.join(INDIRME_DIZINI, 'deneme-a4.pdf'), a4);
  fs.writeFileSync(path.join(INDIRME_DIZINI, 'deneme-varsayilan.pdf'), varsayilan);

  ara.a4PdfBasligi = pdfBasligiVarMi(a4);
  ara.varsayilanPdfBasligi = pdfBasligiVarMi(varsayilan);

  // Electron 'A4' değerini 8,27 x 11,7 inç olarak çevirir; ölçülen kutu aynen yazılır, 841'e bağlanmaz.
  const a4Kutu = mediaBoxBul(a4);
  const varsayilanKutu = mediaBoxBul(varsayilan);

  const p = sonuc.printToPdf;
  p.a4Bayt = a4.length;
  p.a4MediaBox = a4Kutu.deger;
  p.varsayilanMediaBox = varsayilanKutu.deger;
  p.mediaBoxKaynak = a4Kutu.kaynak;
  p.a4Dosya = 'veri/indirme/deneme-a4.pdf';
  p.varsayilanDosya = 'veri/indirme/deneme-varsayilan.pdf';
  if (varsayilanKutu.kaynak !== a4Kutu.kaynak) {
    p.varsayilanMediaBoxKaynak = varsayilanKutu.kaynak;
  }
}

async function indirmeAdimi(pencere) {
  const biten = bekle('main:indirme');
  const rapor = await komutla(pencere, 'willDownload');
  if (rapor.tetiklendi !== true) throw new Error(rapor.hata ?? 'renderer indirmeyi tetiklemedi');
  const indirme = await biten;

  let bayt = indirme.bayt;
  let icerik = null;
  try {
    icerik = fs.readFileSync(indirme.hedef, 'utf8');
    if (bayt === 0) bayt = fs.statSync(indirme.hedef).size;
  } catch {
    // dosya yoksa bayt 0 kalır ve bayrak düşer
  }
  ara.indirmeIcerigiTamam = icerik === BEKLENEN_CSV;
  // dosya: item.getFilename() değeri, yani ÇIPLAK ad (yol değil).
  sonuc.willDownload = { dosya: indirme.dosya, bayt, durum: indirme.durum };
  if (!ara.indirmeIcerigiTamam) {
    sonuc.willDownload.hata = 'indirilen dosyanın içeriği beklenenle aynı değil';
  }
}

async function disKopruAdimi(pencere) {
  const agOnce = ara.agSizintisi;
  await kullaniciEtkinligi(pencere);
  const yakalanan = bekle('main:disKopru');
  const rapor = await komutla(pencere, 'externalLink');
  if (typeof rapor.hata === 'string') throw new Error(rapor.hata);
  const kayit = await yakalanan;
  sonuc.externalLink = {
    url: kayit.url,
    // Yakalandı VE ağa tek istek bile sızmadı.
    engellendi: ara.agSizintisi === agOnce,
    donus: rapor.donus === null ? null : String(rapor.donus),
  };
}

async function disGezintiAdimi(pencere) {
  const agOnce = ara.agSizintisi;
  await kullaniciEtkinligi(pencere);
  const yakalanan = bekle('main:disGezinti');
  const rapor = await komutla(pencere, 'externalNavigate');
  if (typeof rapor.hata === 'string') throw new Error(rapor.hata);
  const kayit = await yakalanan;
  sonuc.externalNavigate = {
    url: kayit.url,
    engellendi: ara.agSizintisi === agOnce,
    protokol: rapor.protokol,
  };
}

async function safeStorageAdimi() {
  const s = sonuc.safeStorage;
  const asenkron =
    typeof safeStorage.encryptStringAsync === 'function' && typeof safeStorage.decryptStringAsync === 'function';
  s.api = asenkron ? 'async' : 'sync';

  // Electron 45'te senkron isEncryptionAvailable eskimiştir; eşdeğeri isAsyncEncryptionAvailable'dır.
  if (asenkron && typeof safeStorage.isAsyncEncryptionAvailable === 'function') {
    s.available = (await safeStorage.isAsyncEncryptionAvailable()) === true;
  } else {
    s.available = safeStorage.isEncryptionAvailable() === true;
  }

  // Linux'a özgüdür; Windows'ta işlev yoktur ya da hata verir.
  try {
    s.backend = safeStorage.getSelectedStorageBackend?.() ?? null;
  } catch {
    s.backend = null;
  }

  if (!s.available) return;

  if (asenkron) {
    const sifreli = await safeStorage.encryptStringAsync(SIFRELENECEK_METIN);
    const cozulen = await safeStorage.decryptStringAsync(sifreli);
    const metin = typeof cozulen === 'string' ? cozulen : cozulen?.result;
    s.roundtrip = metin === SIFRELENECEK_METIN;
  } else {
    const sifreli = safeStorage.encryptString(SIFRELENECEK_METIN);
    s.roundtrip = safeStorage.decryptString(sifreli) === SIFRELENECEK_METIN;
  }
}

async function gorunurlukAdimi() {
  const pencere2 = pencereOlustur({ width: 600, height: 400 });
  olumcuIzle(pencere2, 'sahne');
  pencere2.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  try {
    await pencere2.loadURL(`${KOK_ADRES}/sahne.html`);
    const ilk = await bekle('sahne:ilk');
    sonuc.visibility.ilk = ilk.durum;

    // Pencere henüz görünür sayılmamış olabilir; kısa süre görünür olmasını bekle.
    if (ilk.durum !== 'visible') {
      await bekle('sahne:degisim', { ms: 3000, kosul: (d) => d.durum === 'visible' }).catch(() => {});
    }

    kutuBosalt('sahne:degisim');
    const gizliBekleyen = bekle('sahne:degisim', { kosul: (d) => d.durum === 'hidden' });
    pencere2.hide();
    sonuc.visibility.gizli = (await gizliBekleyen).durum;

    kutuBosalt('sahne:degisim');
    const gorunurBekleyen = bekle('sahne:degisim', { kosul: (d) => d.durum === 'visible' });
    pencere2.show();
    sonuc.visibility.gorunur = (await gorunurBekleyen).durum;
  } finally {
    kapatilanlar.add(pencere2);
    if (!pencere2.isDestroyed()) pencere2.destroy();
  }
}

// EN SON adım: pencere kapanır.
async function kapatmaAdimi(pencere) {
  const wc = pencere.webContents;
  const u = sonuc.willPreventUnload;
  u.etkinlestirme = 'executeJavaScript';

  const rapor = await komutla(pencere, 'willPreventUnload');
  if (rapor.kuruldu !== true) throw new Error(rapor.hata ?? 'renderer beforeunload dinleyicisi kurmadı');

  // Kapanış başladıktan sonra renderer kaybı ve yükleme olayları ölümcül sayılmaz.
  kapatilanlar.add(pencere);

  // Chromium, kullanıcı etkileşimi almamış sayfada beforeunload iptalini YOK SAYAR; önce etkinleştirme verilir.
  await kullaniciEtkinligi(pencere);

  wc.once('will-prevent-unload', (olay) => {
    u.geldi = true;
    // Ürünün beforeunload dinleyicisini yok say ve kapanışa izin ver.
    olay.preventDefault();
  });

  const kapandi = new Promise((coz) => {
    pencere.once('closed', () => coz(true));
  });
  let zamanlayici;
  const zamanAsimi = new Promise((coz) => {
    zamanlayici = setTimeout(() => coz(false), KAPANIS_ZAMAN_ASIMI_MS);
  });

  pencere.close();
  u.kapandi = await Promise.race([kapandi, zamanAsimi]);
  clearTimeout(zamanlayici);

  if (!u.kapandi) {
    u.zamanAsimi = true;
    if (!pencere.isDestroyed()) pencere.destroy();
  }
}

// --- akış -----------------------------------------------------------------------------------

async function kos() {
  const oturum = session.defaultSession;

  // Ağ sigortası: dış köprü ve dış gezinti istekten ÖNCE engellenir. Buraya gelen her istek sızıntıdır.
  oturum.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (ayrinti, geriCagri) => {
      ara.agSizintisi += 1;
      geriCagri({ cancel: true });
    },
  );

  // item.setSavePath will-download içinde EŞZAMANLI çağrılmazsa kayıt iletişim kutusu açılır ve koşum askıda kalır.
  oturum.on('will-download', (_olay, item) => {
    const dosyaAdi = item.getFilename();
    const hedef = path.join(INDIRME_DIZINI, path.basename(dosyaAdi));
    item.setSavePath(hedef);
    item.once('done', (_o, durum) => {
      postala('main:indirme', { dosya: dosyaAdi, durum, bayt: item.getReceivedBytes(), hedef });
    });
  });

  // app:// şemasını electron/kopru/ altındaki dosyalardan sun; kök dışına çıkış 404.
  protocol.handle('app', async (istek) => {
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
    const hedef = path.normalize(path.join(KOPRU_DIZINI, yol));
    if (!hedef.startsWith(KOPRU_DIZINI + path.sep)) return yok();
    const tur = MIME[path.extname(hedef).toLowerCase()];
    if (!tur) return yok();
    try {
      const icerik = await fs.promises.readFile(hedef);
      return new Response(icerik, { headers: { 'content-type': tur } });
    } catch {
      return yok();
    }
  });

  const pencere = pencereOlustur({ width: 900, height: 700 });
  olumcuIzle(pencere, 'ana');

  // Gerçek üründe burada adres sistem tarayıcısında açılır; deneme yalnız yakalamayı ölçer, tarayıcı açmaz.
  pencere.webContents.setWindowOpenHandler(({ url }) => {
    postala('main:disKopru', { url });
    return { action: 'deny' };
  });
  pencere.webContents.on('will-navigate', (olay, ...eski) => {
    const url = typeof olay.url === 'string' ? olay.url : String(eski[0]);
    if (!url.startsWith('app://')) {
      olay.preventDefault();
      postala('main:disGezinti', { url });
    }
  });

  const yuklemeBasi = Date.now();
  await pencere.loadURL(`${KOK_ADRES}/index.html`);
  await bekle('hazir');
  sonuc.adimMs.yukleme = Date.now() - yuklemeBasi;

  await adimKos('appScheme', () => appSchemeAdimi(pencere));
  await adimKos('title', () => titleAdimi(pencere));
  await adimKos('printToPdf', () => pdfAdimi(pencere));
  await adimKos('willDownload', () => indirmeAdimi(pencere));
  await adimKos('externalLink', () => disKopruAdimi(pencere));
  await adimKos('externalNavigate', () => disGezintiAdimi(pencere));
  await adimKos('safeStorage', () => safeStorageAdimi());
  await adimKos('visibility', () => gorunurlukAdimi());
  await adimKos('willPreventUnload', () => kapatmaAdimi(pencere));

  bitir();
}

app.whenReady().then(kos).catch((hata) => olumcul('kos', hata));
