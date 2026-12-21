// PostgREST 16.5 süreç yönetimi (deneme D3-B): başlat, durdur, durum ve asgari DLL denemesi.
//
//   node arac/postgrest.mjs start | stop | durum | asgari-dll
//
// PostgREST, gömülü PostgreSQL kümesine (127.0.0.1:54401) `authenticator` rolüyle bağlanır
// ve yalnız 127.0.0.1:54402'de dinler. Ayarların TAMAMI PGRST_* ortam değişkenleriyle
// verilir: postgrest.exe argümansız çalışır, gizli anahtar içeren bir ayar dosyası diske
// yazılmaz ve Türkçe karakterli yol argümanı sorunu doğmaz. Gizli değerler
// (veri/.jwt-gizli, veri/.parola-authenticator) yalnız bellekte okunur; günlük ve hata
// iletileri maskelenir. Çıktı veri/postgrest.log dosyasına EKLENİR, süreç numarası
// veri/postgrest.pid dosyasına yazılır, gizlisiz ayar özeti veri/postgrest-ayar.json
// dosyasındadır (üçü de gitignore altında).
//
// İçe aktarmak yan etki üretmez; komut satırı yalnız doğrudan çalıştırmada devreye girer.
// Süreç yardımcıları (surecAdi, surecCanliMi, portAcikMi, portKapanisiniBekle, cikisBekle,
// uyku, maskele) arac/gecit.mjs ve arac/akis-test.mjs tarafından da kullanılır.
//
// Durdurma yalnız process.kill(pid) iledir (taskkill kullanılmaz). pid dosyası bayat
// olabileceği için, başka bir süreçten öldürmeden önce süreç adı tasklist ile doğrulanır:
// başka bir programın yeniden kullandığı numara ASLA öldürülmez.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { gizliOku } from './jwt.mjs';
import {
  HOST as PG_HOST,
  KOK,
  PORT as PG_PORT,
  VERI,
  VERITABANI,
  kisitliOrtam,
  parolaOku,
} from './pg-ortak.mjs';

export const POSTGREST_PORTU = 54402;
export const ASGARI_PORTU = 54412;
export const DINLEME_ADRESI = '127.0.0.1';

const POSTGREST_DIZINI = path.join(KOK, '.bin', 'postgrest');
const POSTGREST_EXE = path.join(POSTGREST_DIZINI, 'postgrest.exe');
const ASGARI_DIZINI = path.join(KOK, '.bin', 'postgrest-asgari');
const ASGARI_EXE = path.join(ASGARI_DIZINI, 'postgrest.exe');
// PE içe aktarım tablosundan çıkan asgari küme (D1 bölme ölçümü); gerçek bağlantıyla sınanır.
const ASGARI_DOSYALARI = ['postgrest.exe', 'libpq.dll', 'libssl-3-x64.dll', 'libcrypto-3-x64.dll'];

export const GUNLUK_DOSYASI = path.join(VERI, 'postgrest.log');
export const PID_DOSYASI = path.join(VERI, 'postgrest.pid');
export const AYAR_DOSYASI = path.join(VERI, 'postgrest-ayar.json');
const AUTHENTICATOR_PAROLA_DOSYASI = path.join(VERI, '.parola-authenticator');

const HAZIRLIK_ZAMAN_ASIMI_MS = 15000;
const HAZIRLIK_ARALIGI_MS = 250;
const ISTEK_ZAMAN_ASIMI_MS = 2000;
const CIKIS_BEKLEME_MS = 5000;
const HELP_ZAMAN_ASIMI_MS = 20000;
const TASKLIST_ZAMAN_ASIMI_MS = 15000;
const GUNLUK_KUYRUK_KARAKTER = 1500;

// Supabase [api] ayarının karşılığı: graphql_public gömülü kümede yok, yalnız public sunulur.
const SEMALAR = ['public'];
const EK_ARAMA_YOLU = ['public', 'extensions'];
const ANON_ROL = 'anon';
const HAVUZ = '10';
const AZAMI_SATIR = '1000';

// Bu süreçte başlatılan PostgREST çocuğu (aynı süreçteki durdur() için); yoksa null.
let aktifCocuk = null;

export function uyku(ms) {
  return new Promise((coz) => {
    setTimeout(coz, ms);
  });
}

// --- maskeleme -----------------------------------------------------------------------------

function authenticatorParolasi() {
  return fs.readFileSync(AUTHENTICATOR_PAROLA_DOSYASI, 'utf8').trim();
}

function gizliDegerler() {
  const degerler = [];
  for (const oku of [gizliOku, authenticatorParolasi, parolaOku]) {
    try {
      const deger = oku();
      if (typeof deger === 'string' && deger.length >= 12) degerler.push(deger);
    } catch {
      // Dosya yoksa maskelenecek değer de yoktur.
    }
  }
  return degerler;
}

// Hata iletisine ve günlük kuyruğuna giren metindeki gizli değerleri ve jeton benzeri üç
// parçalı dizeleri ***'a çevirir. Önce tam değerler, sonra 12 karakterlik önekleri
// (kısmen kesilmiş bir sızıntıyı da yakalamak için) değiştirilir.
export function maskele(metin) {
  let sonuc = String(metin);
  const degerler = gizliDegerler();
  for (const deger of degerler) sonuc = sonuc.split(deger).join('***');
  for (const deger of degerler) sonuc = sonuc.split(deger.slice(0, 12)).join('***');
  return sonuc.replace(/eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]*/g, 'eyJ***');
}

// --- süreç yardımcıları --------------------------------------------------------------------

function dosyaBoyutu(yol) {
  try {
    return fs.statSync(yol).size;
  } catch {
    return 0;
  }
}

function pidOku() {
  try {
    const pid = Number.parseInt(fs.readFileSync(PID_DOSYASI, 'utf8').trim(), 10);
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

function pidSil() {
  fs.rmSync(PID_DOSYASI, { force: true });
}

// process.kill(pid, 0): Windows'ta süreç çıkış kodu STILL_ACTIVE değilse ESRCH verir.
export function surecCanliMi(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (hata) {
    return hata.code === 'EPERM';
  }
}

// Görüntü adını (küçük harf) tasklist ile okur; bulunamazsa ya da araç çalışmazsa null.
// Çıktı CSV'dir ve ilk iki sütun (ad, pid) yerel ayardan bağımsızdır.
export function surecAdi(pid) {
  const sistemKoku = process.env.SystemRoot ?? 'C:\\Windows';
  const sonuc = spawnSync(
    path.join(sistemKoku, 'System32', 'tasklist.exe'),
    ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'],
    { encoding: 'utf8', timeout: TASKLIST_ZAMAN_ASIMI_MS, windowsHide: true },
  );
  if (sonuc.error || sonuc.status !== 0) return null;
  const eslesme = /^"([^"]+)","(\d+)"/m.exec(sonuc.stdout ?? '');
  return eslesme && Number(eslesme[2]) === pid ? eslesme[1].toLowerCase() : null;
}

// 127.0.0.1:port bağlantı kabul ediyor mu? Her deneme zaman aşımlıdır.
export function portAcikMi(port, ms = 1000) {
  return new Promise((coz) => {
    const soket = net.connect({ host: DINLEME_ADRESI, port });
    const bitir = (acik) => {
      soket.destroy();
      coz(acik);
    };
    soket.setTimeout(ms, () => bitir(false));
    soket.once('connect', () => bitir(true));
    soket.once('error', () => bitir(false));
  });
}

// Süreç çıkana dek (ESRCH) en çok ms bekler; çıktıysa true.
export async function cikisBekle(pid, ms = CIKIS_BEKLEME_MS) {
  const son = Date.now() + ms;
  while (surecCanliMi(pid)) {
    if (Date.now() >= son) return false;
    await uyku(50);
  }
  return true;
}

// Süreç çıktıktan sonra dinleyen soket birkaç milisaniye daha açık görünebilir; port
// kapanana dek en çok ms bekler. Kapandıysa true.
export async function portKapanisiniBekle(port, ms = 3000) {
  const son = Date.now() + ms;
  while (await portAcikMi(port)) {
    if (Date.now() >= son) return false;
    await uyku(100);
  }
  return true;
}

// --- PostgREST ortamı ve başlatma ---------------------------------------------------------

export function ayarOzeti(port = POSTGREST_PORTU) {
  return {
    schemas: SEMALAR,
    anonRole: ANON_ROL,
    host: DINLEME_ADRESI,
    port,
    extraSearchPath: EK_ARAMA_YOLU,
  };
}

function postgrestOrtami(port) {
  const dbUri =
    `postgres://authenticator:${encodeURIComponent(authenticatorParolasi())}` +
    `@${PG_HOST}:${PG_PORT}/${VERITABANI}`;
  return kisitliOrtam({
    PGRST_DB_URI: dbUri,
    PGRST_DB_SCHEMAS: SEMALAR.join(','),
    PGRST_DB_EXTRA_SEARCH_PATH: EK_ARAMA_YOLU.join(', '),
    PGRST_DB_ANON_ROLE: ANON_ROL,
    PGRST_DB_POOL: HAVUZ,
    PGRST_DB_MAX_ROWS: AZAMI_SATIR,
    PGRST_JWT_SECRET: gizliOku(),
    PGRST_JWT_SECRET_IS_BASE64: 'false',
    PGRST_SERVER_HOST: DINLEME_ADRESI,
    PGRST_SERVER_PORT: String(port),
    PGRST_LOG_LEVEL: 'warn',
  });
}

// GET / ; gövde okunmaz (OpenAPI büyük olabilir). Yanıt yoksa durum null.
async function kokYoklama(port) {
  try {
    const yanit = await fetch(`http://${DINLEME_ADRESI}:${port}/`, {
      signal: AbortSignal.timeout(ISTEK_ZAMAN_ASIMI_MS),
      redirect: 'manual',
    });
    const server = yanit.headers.get('server');
    await yanit.body?.cancel();
    return { durum: yanit.status, server };
  } catch {
    return { durum: null, server: null };
  }
}

// Sürüm: server başlığındaki postgrest/<sürüm> ; başlık yoksa OpenAPI info.version.
async function surumBul(port, server) {
  const eslesme = /^postgrest\/(.+)$/i.exec(server ?? '');
  if (eslesme) return eslesme[1].trim();
  try {
    const yanit = await fetch(`http://${DINLEME_ADRESI}:${port}/`, {
      signal: AbortSignal.timeout(5000),
    });
    const govde = await yanit.json();
    return typeof govde?.info?.version === 'string' ? govde.info.version : null;
  } catch {
    return null;
  }
}

// Çıktıyı postgrest.log dosyasına ekleyerek çocuğu başlatır. Günlük tanıtıcısı çocukla
// paylaşılır, ebeveynde hemen kapatılır. Çocuk ayrık değildir (Windows'ta ebeveynin iş
// nesnesindedir: ebeveyn çıkınca çocuk da ölür).
function surecBaslat({ exe, cwd, port }) {
  const ortam = postgrestOrtami(port);
  fs.mkdirSync(VERI, { recursive: true });
  const baslangicBayt = dosyaBoyutu(GUNLUK_DOSYASI);
  const fd = fs.openSync(GUNLUK_DOSYASI, 'a');
  let cocuk;
  try {
    fs.writeSync(
      fd,
      `[${new Date().toISOString()}] ${path.basename(path.dirname(exe))}/${path.basename(exe)} baslatiliyor ${DINLEME_ADRESI}:${port}\n`,
    );
    cocuk = spawn(exe, [], {
      cwd,
      env: ortam,
      stdio: ['ignore', fd, fd],
      windowsHide: true,
      detached: false,
    });
  } finally {
    fs.closeSync(fd);
  }
  const durum = { spawnHatasi: null, cikis: null };
  cocuk.once('error', (hata) => {
    durum.spawnHatasi = hata;
  });
  cocuk.once('exit', (kod, sinyal) => {
    durum.cikis = { kod, sinyal };
  });
  return { cocuk, durum, baslangicBayt };
}

function gunlukKuyrugu(baslangicBayt) {
  try {
    const tampon = fs.readFileSync(GUNLUK_DOSYASI);
    const metin = tampon.subarray(Math.min(baslangicBayt, tampon.length)).toString('utf8');
    return maskele(metin.slice(-GUNLUK_KUYRUK_KARAKTER)).trim();
  } catch {
    return '(günlük okunamadı)';
  }
}

// GET / 200 verene dek 250 ms aralıkla yoklar (en çok 15 sn). sapmaKabul true ise kök yol
// hiç 200 vermediğinde (ör. OpenAPI kapalı) 5xx olmayan, postgrest server başlıklı herhangi
// bir yanıt hazırlık sayılır ve sapma metni döner. Başarısızlık ayrıntısı (çıkış kodu) hata
// iletisindedir; günlük kuyruğunu çağıran ekler.
async function hazirBekle({ durum }, port, { sapmaKabul }) {
  const son = Date.now() + HAZIRLIK_ZAMAN_ASIMI_MS;
  let sonYanit = null;
  for (;;) {
    if (durum.spawnHatasi) {
      throw new Error(
        `postgrest.exe başlatılamadı (${durum.spawnHatasi.code ?? durum.spawnHatasi.message})`,
      );
    }
    if (durum.cikis) {
      throw new Error(
        `postgrest.exe erken çıktı (kod ${durum.cikis.kod ?? '-'}, sinyal ${durum.cikis.sinyal ?? '-'})`,
      );
    }
    const yanit = await kokYoklama(port);
    if (yanit.durum === 200) return { ...yanit, sapma: null };
    if (yanit.durum !== null) sonYanit = yanit;
    if (Date.now() >= son) break;
    await uyku(HAZIRLIK_ARALIGI_MS);
  }
  if (sapmaKabul && sonYanit && /^postgrest\//i.test(sonYanit.server ?? '') && sonYanit.durum < 500) {
    return { ...sonYanit, sapma: `kök yol ${sonYanit.durum} verdi (200 beklenirdi)` };
  }
  throw new Error(
    `PostgREST ${HAZIRLIK_ZAMAN_ASIMI_MS / 1000} sn içinde hazır olmadı (${
      sonYanit ? `son yanıt ${sonYanit.durum}` : 'hiç yanıt yok'
    })`,
  );
}

async function cocukOldur({ cocuk, durum }) {
  if (cocuk.pid === undefined || durum.cikis) return;
  try {
    process.kill(cocuk.pid);
  } catch {
    // Süreç zaten çıkmış.
  }
  await cikisBekle(cocuk.pid, CIKIS_BEKLEME_MS);
}

// PostgREST'i 127.0.0.1:port üzerinde başlatır ve kök yol yanıt verene dek bekler.
export async function baslat({ port = POSTGREST_PORTU } = {}) {
  if (aktifCocuk !== null && aktifCocuk.exitCode === null) {
    throw new Error('Bu süreçte PostgREST zaten başlatılmış');
  }
  if (!fs.existsSync(POSTGREST_EXE)) throw new Error('postgrest.exe yok; önce "npm run indir" koşulmalı');
  const eskiPid = pidOku();
  if (eskiPid !== null) {
    if (surecCanliMi(eskiPid) && surecAdi(eskiPid) === 'postgrest.exe') {
      throw new Error(`PostgREST zaten çalışıyor (pid ${eskiPid}); önce durdurulmalı`);
    }
    pidSil();
  }
  if (await portAcikMi(port)) {
    throw new Error(
      `${DINLEME_ADRESI}:${port} zaten bağlantı kabul ediyor (eski bir PostgREST süreci kalmış olabilir)`,
    );
  }

  const bas = performance.now();
  const kap = surecBaslat({ exe: POSTGREST_EXE, cwd: POSTGREST_DIZINI, port });
  if (kap.cocuk.pid !== undefined) fs.writeFileSync(PID_DOSYASI, String(kap.cocuk.pid), 'utf8');
  aktifCocuk = kap.cocuk;

  let hazir;
  try {
    hazir = await hazirBekle(kap, port, { sapmaKabul: true });
  } catch (hata) {
    await cocukOldur(kap);
    pidSil();
    aktifCocuk = null;
    throw new Error(`${hata.message}\n${gunlukKuyrugu(kap.baslangicBayt)}`);
  }
  if (hazir.sapma) console.error(`POSTGREST_UYARI hazırlık sapması: ${hazir.sapma}`);
  const surum = await surumBul(port, hazir.server);
  fs.writeFileSync(AYAR_DOSYASI, `${JSON.stringify(ayarOzeti(port), null, 2)}\n`, 'utf8');
  return { pid: kap.cocuk.pid, surum, baslatMs: Math.round(performance.now() - bas) };
}

// pid dosyasındaki PostgREST'i durdurur. Bu süreçte başlatılmışsa doğrudan, aksi hâlde
// süreç adı postgrest.exe doğrulandıktan sonra. Süreç 5 sn içinde çıkmazsa hata verir ve
// pid dosyası KALIR.
export async function durdur() {
  const pid = pidOku();
  if (pid === null) return { durduruldu: false, neden: 'pid dosyası yok' };
  if (!surecCanliMi(pid)) {
    pidSil();
    return { durduruldu: false, neden: `bayat pid dosyası (${pid}) silindi` };
  }
  const buSurecinki = aktifCocuk !== null && aktifCocuk.pid === pid;
  if (!buSurecinki) {
    const ad = surecAdi(pid);
    if (ad !== 'postgrest.exe') {
      throw new Error(
        `pid ${pid} postgrest.exe değil (${ad ?? 'doğrulanamadı'}); öldürülmedi, pid dosyası bırakıldı`,
      );
    }
  }
  process.kill(pid);
  if (!(await cikisBekle(pid, CIKIS_BEKLEME_MS))) {
    throw new Error(`pid ${pid} ${CIKIS_BEKLEME_MS / 1000} sn içinde çıkmadı`);
  }
  pidSil();
  if (buSurecinki) aktifCocuk = null;
  return { durduruldu: true, pid };
}

export function durum() {
  const pid = pidOku();
  if (pid === null) return { calisiyor: false, pid: null, bayat: false };
  const calisiyor =
    aktifCocuk !== null && aktifCocuk.pid === pid && aktifCocuk.exitCode === null
      ? true
      : surecCanliMi(pid) && surecAdi(pid) === 'postgrest.exe';
  return { calisiyor, pid, bayat: !calisiyor };
}

// --- asgari DLL denemesi -------------------------------------------------------------------

// Yalnız .bin/postgrest-asgari/ içi boşaltılır; kaynak klasöre dokunulmaz.
function asgariKlasoruHazirla() {
  fs.mkdirSync(ASGARI_DIZINI, { recursive: true });
  for (const ad of fs.readdirSync(ASGARI_DIZINI)) {
    fs.rmSync(path.join(ASGARI_DIZINI, ad), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  for (const ad of ASGARI_DOSYALARI) {
    fs.copyFileSync(path.join(POSTGREST_DIZINI, ad), path.join(ASGARI_DIZINI, ad));
  }
}

// postgrest.exe + yalnız libpq.dll, libssl-3-x64.dll ve libcrypto-3-x64.dll ile: önce --help
// (20 sn), sonra 127.0.0.1:54412'de gerçek başlatma (kök yol 200 mü) ve durdurma. Eksik bir
// DLL Windows'ta iletişim kutusu açıp süreci askıda bırakabilir; zaman aşımı bunu yakalar ve
// sonuç olduğu gibi döner: { helpCikisKodu, helpZamanAsimi, baglanti }.
export async function asgariDllDene() {
  if (await portAcikMi(ASGARI_PORTU)) {
    throw new Error(`${DINLEME_ADRESI}:${ASGARI_PORTU} dolu: asgari DLL denemesi başlatılamaz (54412 boş olmalı)`);
  }
  asgariKlasoruHazirla();
  const help = spawnSync(ASGARI_EXE, ['--help'], {
    cwd: ASGARI_DIZINI,
    env: kisitliOrtam(),
    timeout: HELP_ZAMAN_ASIMI_MS,
    windowsHide: true,
    stdio: ['ignore', 'ignore', 'ignore'],
  });
  const sonuc = {
    helpCikisKodu: typeof help.status === 'number' ? help.status : null,
    helpZamanAsimi: help.error?.code === 'ETIMEDOUT',
    baglanti: false,
  };

  const kap = surecBaslat({ exe: ASGARI_EXE, cwd: ASGARI_DIZINI, port: ASGARI_PORTU });
  try {
    await hazirBekle(kap, ASGARI_PORTU, { sapmaKabul: false });
    sonuc.baglanti = true;
  } catch (hata) {
    sonuc.baglanti = false;
    console.error(`POSTGREST_UYARI asgari başlatma: ${maskele(hata.message).split('\n')[0]}`);
  } finally {
    await cocukOldur(kap);
  }
  if (!(await portKapanisiniBekle(ASGARI_PORTU))) {
    console.error(`POSTGREST_UYARI ${DINLEME_ADRESI}:${ASGARI_PORTU} asgari denemeden sonra hâlâ açık`);
  }
  return sonuc;
}

// --- komut satırı --------------------------------------------------------------------------

function kullanimYaz() {
  console.error('Kullanım: node arac/postgrest.mjs start | stop | durum | asgari-dll');
}

// start: ön planda kalır; çocuk çıkınca pid dosyasını silip çıkar.
async function onPlandaBaslat() {
  const sonuc = await baslat();
  console.log(
    `PostgREST ${sonuc.surum} çalışıyor: pid ${sonuc.pid}, ${DINLEME_ADRESI}:${POSTGREST_PORTU}, ${sonuc.baslatMs} ms. Durdurmak için Ctrl+C ya da: node arac/postgrest.mjs stop`,
  );
  const cocuk = aktifCocuk;
  const kapat = () => {
    durdur()
      .catch(() => {})
      .finally(() => process.exit(0));
  };
  process.once('SIGINT', kapat);
  process.once('SIGBREAK', kapat);
  if (cocuk.exitCode === null && cocuk.signalCode === null) {
    await new Promise((coz) => {
      cocuk.once('exit', coz);
    });
  }
  // Başka bir kabuktaki stop süreci öldürüp pid dosyasını siler; dosya hâlâ duruyorsa çıkış beklenmedikti.
  for (let i = 0; i < 20 && fs.existsSync(PID_DOSYASI); i += 1) await uyku(100);
  const beklenmedik = fs.existsSync(PID_DOSYASI);
  pidSil();
  aktifCocuk = null;
  if (beklenmedik) {
    console.error(`PostgREST beklenmedik çıktı (kod ${cocuk.exitCode ?? '-'}); ayrıntı: veri/postgrest.log`);
    return 1;
  }
  console.log('PostgREST durduruldu.');
  return 0;
}

// Çıkış kodunu döndürür.
async function main(argumanlar) {
  const [komut] = argumanlar;
  switch (komut) {
    case 'start':
      return onPlandaBaslat();
    case 'stop': {
      const sonuc = await durdur();
      console.log(
        sonuc.durduruldu ? `PostgREST durduruldu (pid ${sonuc.pid})` : `PostgREST zaten durmuş (${sonuc.neden})`,
      );
      return 0;
    }
    case 'durum': {
      const d = durum();
      if (d.calisiyor) console.log(`çalışıyor ${d.pid}`);
      else console.log(d.bayat ? `durmuş (bayat pid dosyası: ${d.pid})` : 'durmuş');
      return 0;
    }
    case 'asgari-dll': {
      console.log(JSON.stringify(await asgariDllDene()));
      return 0;
    }
    default:
      kullanimYaz();
      return 2;
  }
}

if (import.meta.main) {
  main(process.argv.slice(2)).then(
    (kod) => {
      process.exitCode = kod;
    },
    (hata) => {
      console.error(`HATA: ${maskele(hata.message)}`);
      process.exitCode = 1;
    },
  );
}
