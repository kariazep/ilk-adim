// Gömülü PostgreSQL için ortak işlevler: yollar, kısıtlı ortam, süreç çağrısı, küme
// kurulumu, sunucu başlatma / durdurma ve psql çalıştırma. pg.mjs (komut katmanı),
// goc.mjs, pgtap-kos.mjs, D3-B araçları (postgrest.mjs, akis-test.mjs, jwt.mjs,
// gecit.mjs), D4-A araçları (ef-kos.mjs, ef-test.mjs) ve D4b-B araçları (cokme-test.mjs,
// kirpma-olc.mjs) bu modülü içe aktarır.
// İçe aktarmak HİÇBİR yan etki üretmez: süreç başlatmaz, dosya yazmaz,
// ölçüm yazmaz; ANSI kod sayfası ilk kullanımda okunur ve önbelleğe alınır.
//
// Yalnız .bin/postgresql/bin altındaki araçların TAM yolu kullanılır (kırpma denemesi
// başka bir bin klasörünü bin parametresiyle verir). PATH'teki psql, pg_ctl ve initdb
// sistemdeki başka bir PostgreSQL kurulumuna aittir, çıplak adla ÇAĞRILMAZ. Sunucu yalnız
// pg_ctl ile başlatılır ve durdurulur; durdurma varsayılan olarak -m fast ile yapılır
// (sunucuDurdur'un mod parametresi yalnız 'fast' ya da 'smart' kabul eder). Tek istisna
// sunucuyuCokert'tir: çökme kurtarma denemesi için -m immediate koşar ve ana kümeyi hedef
// alamaz. Docker (dev yığınını okumak için) ise kısıtlı ortamla DEĞİL, süreç ortamıyla
// çağrılır: kısıtlı PATH docker.exe'yi bulamaz.
//
// Küme yardımcıları isteğe bağlı { kume, port, bin, gunluk, pgCtlGunlugu } alır. Varsayılanlar ana
// kümeye (veri/pg, 54401, .bin/postgresql/bin) bağlıdır; parametresiz çağrılar D1'den beri aynı
// davranır. Deneme kümeleri (cokme-test.mjs: veri/pg-cokme 54431; kirpma-olc.mjs:
// veri/kirpma-deneme 54432) kendi küme, port, günlük ve pg_ctl günlüğünü AÇIKÇA verir; ana
// kümenin veri/pg.log ve veri/pg_ctl.log dosyalarına yazmaz.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ansiKodSayfasiniOku } from './olcum.mjs';

export const KOK = path.join(import.meta.dirname, '..');
export const BIN = path.join(KOK, '.bin', 'postgresql', 'bin');
export const INITDB = path.join(BIN, 'initdb.exe');
export const PG_CTL = path.join(BIN, 'pg_ctl.exe');
export const PSQL = path.join(BIN, 'psql.exe');

export const VERI = path.join(KOK, 'veri');
export const KUME = path.join(VERI, 'pg');
export const PAROLA_DOSYASI = path.join(VERI, '.parola');
export const SUNUCU_GUNLUGU = path.join(VERI, 'pg.log');
export const PG_CTL_GUNLUGU = path.join(VERI, 'pg_ctl.log');

// Supabase yerel yığını 54320-54330 aralığını kullanır; 54401 serbesttir.
export const HOST = '127.0.0.1';
export const PORT = 54401;
export const KULLANICI = 'postgres';
export const VERITABANI = 'postgres';

const INITDB_ZAMAN_ASIMI_MS = 300000;
const PG_CTL_ZAMAN_ASIMI_MS = 90000;
const DURUM_ZAMAN_ASIMI_MS = 30000;
const PSQL_ZAMAN_ASIMI_MS = 120000;
const DOCKER_ZAMAN_ASIMI_MS = 120000;
const AZAMI_CIKTI_BAYT = 64 * 1024 * 1024;

// PATH'te sistemdeki başka PostgreSQL kurulumlarını görmemek için yalnız Windows
// sistem klasörleri bırakılır. Git Bash 'PATH', cmd ve PowerShell 'Path' yazar;
// ikisi birlikte kalırsa hangisinin geçerli olacağı belirsizdir, bu yüzden büyük
// harfe çevrilince PATH olan her anahtar silinir. SystemRoot, COMSPEC, TEMP gibi
// değişkenler korunur: SystemRoot'suz süreçte Winsock açılmaz, pg_ctl de
// cmd.exe'yi COMSPEC'ten bulur.
export function kisitliOrtam(ek = {}) {
  const sistemKoku = process.env.SystemRoot;
  const ortam = { ...process.env };
  for (const anahtar of Object.keys(ortam)) {
    if (anahtar.toUpperCase() === 'PATH') delete ortam[anahtar];
  }
  ortam.PATH = [
    path.join(sistemKoku, 'System32'),
    sistemKoku,
    path.join(sistemKoku, 'System32', 'Wbem'),
  ].join(';');
  return { ...ortam, ...ek };
}

// pg_ctl ve initdb, yolları Windows ANSI kod sayfasıyla (bu makinede 1254) yazar;
// çıktıları utf8 çözülürse "ı" gibi harfler U+FFFD olur. Kod sayfası bir kez
// okunur, çözücü önbelleğe alınır. Okunamazsa ya da bilinmiyorsa 1252 denenir.
let ansiCozucuOnbellek = null;

function ansiCozucu() {
  if (ansiCozucuOnbellek) return ansiCozucuOnbellek;
  const kodSayfasi = ansiKodSayfasiniOku() ?? '1252';
  for (const ad of [`windows-${kodSayfasi}`, 'windows-1252']) {
    try {
      ansiCozucuOnbellek = new TextDecoder(ad);
      return ansiCozucuOnbellek;
    } catch {
      // Bilinmeyen kodlama adı: sıradaki aday denenir.
    }
  }
  ansiCozucuOnbellek = new TextDecoder('utf-8');
  return ansiCozucuOnbellek;
}

// Bir PostgreSQL aracını kısıtlı ortamla, zaman aşımıyla ve pencere açmadan koşturur.
// Çıktı Buffer alınır: psql çıktısı utf8 (PGCLIENTENCODING=UTF8), pg_ctl ve initdb
// çıktısı ANSI kod sayfasıyla çözülür. stdio dosyaya yönlendirilmişse stdout ve
// stderr boş dize döner.
export function calistir(exe, argumanlar, secenekler = {}) {
  const { ortam, zamanAsimiMs, girdi, stdio } = secenekler;
  const sonuc = spawnSync(exe, argumanlar, {
    windowsHide: true,
    env: kisitliOrtam(ortam),
    timeout: zamanAsimiMs,
    input: typeof girdi === 'string' ? Buffer.from(girdi, 'utf8') : girdi,
    stdio,
    maxBuffer: AZAMI_CIKTI_BAYT,
  });
  if (sonuc.error) {
    const neden = sonuc.error.code === 'ETIMEDOUT' ? 'zaman aşımı' : (sonuc.error.code ?? sonuc.error.message);
    throw new Error(`${path.basename(exe)} çalıştırılamadı (${neden})`);
  }
  const utf8 = path.basename(exe).toLowerCase() === 'psql.exe';
  const coz = (tampon) => {
    if (!tampon) return '';
    return utf8 ? tampon.toString('utf8') : ansiCozucu().decode(tampon);
  };
  return { status: sonuc.status, signal: sonuc.signal, stdout: coz(sonuc.stdout), stderr: coz(sonuc.stderr) };
}

// Docker yalnız OKUMA için kullanılır (docker exec ... pg_dump / psql SELECT,
// docker cp konteynerden dışarı). Süreç ortamıyla çağrılır; çıktı utf8 çözülür.
export function dockerKos(argumanlar, secenekler = {}) {
  const { girdi, zamanAsimiMs = DOCKER_ZAMAN_ASIMI_MS } = secenekler;
  const sonuc = spawnSync('docker', argumanlar, {
    windowsHide: true,
    timeout: zamanAsimiMs,
    input: typeof girdi === 'string' ? Buffer.from(girdi, 'utf8') : girdi,
    maxBuffer: AZAMI_CIKTI_BAYT,
  });
  if (sonuc.error) {
    const neden = sonuc.error.code === 'ETIMEDOUT' ? 'zaman aşımı' : (sonuc.error.code ?? sonuc.error.message);
    throw new Error(`docker çalıştırılamadı (${neden})`);
  }
  return {
    status: sonuc.status,
    stdout: sonuc.stdout ? sonuc.stdout.toString('utf8') : '',
    stderr: sonuc.stderr ? sonuc.stderr.toString('utf8') : '',
  };
}

function surelendir(is) {
  const baslangic = performance.now();
  const sonuc = is();
  return { sonuc, ms: Math.round(performance.now() - baslangic) };
}

function araclariDenetle(bin = BIN) {
  for (const ad of ['initdb.exe', 'pg_ctl.exe', 'psql.exe']) {
    const exe = path.join(bin, ad);
    if (!fs.existsSync(exe)) throw new Error(`${exe} yok; önce "npm run indir" koşulmalı`);
  }
}

function gunlukSonu(dosya) {
  if (!fs.existsSync(dosya)) return `(${path.basename(dosya)} yok)`;
  return fs.readFileSync(dosya, 'utf8').slice(-2000);
}

export function parolaOku() {
  return fs.readFileSync(PAROLA_DOSYASI, 'utf8').trim();
}

function dosyalariListele(klasor) {
  const dosyalar = [];
  const gez = (dizin) => {
    for (const girdi of fs.readdirSync(dizin, { withFileTypes: true })) {
      const tam = path.join(dizin, girdi.name);
      if (girdi.isDirectory()) gez(tam);
      else if (girdi.isFile()) dosyalar.push(tam);
    }
  };
  gez(klasor);
  return dosyalar;
}

// Bir klasörün toplam dosya boyutu (bayt).
export function klasorBoyutu(klasor) {
  return dosyalariListele(klasor).reduce((toplam, dosya) => toplam + fs.statSync(dosya).size, 0);
}

// Süper kullanıcı parolası veri/.parola dosyasındadır. Sonda satır sonu yoktur,
// ASLA %TEMP%'e yazılmaz ve değeri hiçbir çıktıya basılmaz.
function parolaHazirla() {
  fs.mkdirSync(VERI, { recursive: true });
  if (!fs.existsSync(PAROLA_DOSYASI)) {
    fs.writeFileSync(PAROLA_DOSYASI, crypto.randomBytes(24).toString('base64url'), 'utf8');
  }
}

// YALNIZ taze kurulumdan hemen sonra çağrılır. Port kümenin kendi ayar dosyasına yazılır:
// sunucu pg_ctl ile başlatılırken port komut satırından verilmez.
function ekAyarlariYaz({ kume = KUME, port = PORT } = {}) {
  const ayarDosyasi = path.join(kume, 'postgresql.conf');
  const mevcut = fs.readFileSync(ayarDosyasi, 'utf8');
  const ek = [
    "timezone = 'UTC'",
    "log_timezone = 'UTC'",
    `listen_addresses = '${HOST}'`,
    `port = ${port}`,
  ];
  fs.appendFileSync(ayarDosyasi, `${mevcut.endsWith('\n') ? '' : '\n'}${ek.join('\n')}\n`, 'utf8');
}

function asciiMi(metin) {
  return /^[\x00-\x7f]*$/.test(metin);
}

// PLAN SAPMASI (gerekçeli): initdb, post-bootstrap aşamasında paylaşılan dizindeki
// sql_features.txt dosyasının yolunu COPY komutuyla sunucuya SQL metni olarak yollar.
// Bu makinede ANSI kod sayfası 1254 olduğundan "Kayıt" klasöründeki ı harfi bu metinde
// 0xFD baytı olur ve UTF8 veritabanı 'invalid byte sequence for encoding "UTF8": 0xfd'
// hatasıyla düşer. Ölçüldü: ikili yolu, çalışma dizini ve veri dizini ı'lı kalsa bile
// -L ile ASCII bir paylaşılan dizin verilince initdb başarılı olur. Yani ACP 1254 yolun
// çalışması için yetmez; yalnız bu COPY yolunun ASCII olması gerekir. Proje yolu ASCII
// değilse share dizininin (yaklaşık 3,6 MB) geçici ASCII kopyası yalnız -L için açılır ve
// initdb'den hemen sonra silinir. Sunucu kendi dosyalarını dar (ANSI) API ile açtığı için
// kurulumdan sonra ı'lı yol sorun çıkarmaz. Paylaşılan dizin verilen bin klasörünün kardeşidir
// (bin/../share): kırpma denemesindeki asgari kopya da kendi share klasöründen kopyalanır.
export function asciiPaylasilanDizinHazirla(bin = BIN) {
  const gercek = path.join(bin, '..', 'share');
  if (asciiMi(gercek)) return { dizin: null, gecici: null };
  const geciciKok = os.tmpdir();
  if (!asciiMi(geciciKok)) {
    throw new Error(
      `Proje yolu da geçici klasör de ASCII değil (${geciciKok}); initdb için ASCII bir yol gerekir`,
    );
  }
  const gecici = fs.mkdtempSync(path.join(geciciKok, 'ilkadim-pgshare-'));
  const kopya = path.join(gecici, 'share');
  fs.cpSync(gercek, kopya, { recursive: true });
  return { dizin: kopya, gecici };
}

// Dev veritabanıyla aynı yerel ayarı taklit eder. ICU DLL'leri varken initdb ICU
// hatası verirse libc'ye sessizce düşülmez, hata olduğu gibi yükselir. Ölçüm
// dosyasına YAZMAZ: süreleri çağıran (pg.mjs duman, goc.mjs) kaydeder. Parametresiz çağrı
// ana kümeyi (veri/pg, 54401) kurar; deneme kümeleri kendi kume, port ve bin değerlerini verir.
export function kumeKur({ kume = KUME, port = PORT, bin = BIN } = {}) {
  araclariDenetle(bin);
  parolaHazirla();
  if (fs.existsSync(path.join(kume, 'PG_VERSION'))) {
    console.log('Küme zaten kurulu, initdb atlandı.');
    return { atlandi: true };
  }
  if (fs.existsSync(kume) && fs.readdirSync(kume).length > 0) {
    throw new Error(`${kume} boş değil ama PG_VERSION yok; otomatik silinmez, elle incelenmeli`);
  }
  const icuVar = fs.readdirSync(bin).some((ad) => /^icuuc.*\.dll$/i.test(ad));
  const yerelAyar = icuVar
    ? ['--locale-provider=icu', '--icu-locale=en-US', '--locale=en-US']
    : ['--locale-provider=libc', '--locale=en-US'];

  const paylasilan = asciiPaylasilanDizinHazirla(bin);
  const paylasilanBayrak = paylasilan.dizin ? ['-L', paylasilan.dizin] : [];
  console.log(
    `initdb koşuluyor (yerel ayar sağlayıcısı: ${icuVar ? 'icu' : 'libc'}` +
      `${paylasilan.dizin ? `, geçici ASCII paylaşılan dizin: ${paylasilan.dizin}` : ''})`,
  );
  let olcum;
  try {
    olcum = surelendir(() =>
      calistir(
        path.join(bin, 'initdb.exe'),
        [
          '-D',
          kume,
          ...paylasilanBayrak,
          '--encoding=UTF8',
          ...yerelAyar,
          `--username=${KULLANICI}`,
          `--pwfile=${PAROLA_DOSYASI}`,
          '--auth-host=scram-sha-256',
          '--auth-local=scram-sha-256',
        ],
        { zamanAsimiMs: INITDB_ZAMAN_ASIMI_MS },
      ),
    );
  } finally {
    if (paylasilan.gecici) {
      fs.rmSync(paylasilan.gecici, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  }
  const { sonuc, ms } = olcum;
  if (sonuc.status !== 0) {
    throw new Error(`initdb başarısız (çıkış ${sonuc.status}):\n${sonuc.stdout}\n${sonuc.stderr}`);
  }
  ekAyarlariYaz({ kume, port });
  console.log(`initdb tamam (${ms} ms)`);
  return { ms, asciiPaylasilanDizinKullanildi: paylasilan.dizin !== null };
}

// 0 çalışıyor, 3 çalışmıyor, 4 veri klasörü yok. Bayat bir postmaster.pid (süreç ölmüş) 3 verir.
export function pgCtlDurumu({ kume = KUME, bin = BIN } = {}) {
  araclariDenetle(bin);
  return calistir(path.join(bin, 'pg_ctl.exe'), ['-D', kume, 'status'], { zamanAsimiMs: DURUM_ZAMAN_ASIMI_MS });
}

// pg_ctl, postgres.exe'yi tutamaç kalıtımıyla başlatır. stdio 'pipe' olursa torun
// süreç borunun tutamacını devralır, spawnSync EOF bekler ve zaman aşımına düşer.
// Bu yüzden çıktı bir dosyaya yönlendirilir. Deneme kümeleri kendi pg_ctl günlüğünü verir.
function pgCtlGunlugeYazarak(argumanlar, { bin = BIN, pgCtlGunlugu = PG_CTL_GUNLUGU } = {}) {
  fs.mkdirSync(path.dirname(pgCtlGunlugu), { recursive: true });
  const fd = fs.openSync(pgCtlGunlugu, 'a');
  try {
    return calistir(path.join(bin, 'pg_ctl.exe'), argumanlar, {
      zamanAsimiMs: PG_CTL_ZAMAN_ASIMI_MS,
      stdio: ['ignore', fd, fd],
    });
  } finally {
    fs.closeSync(fd);
  }
}

// Deneme kümesi (ana küme dışı) için ayar dosyasındaki SON port değeri verilen portla aynı
// olmalıdır: yanlış kurulmuş bir deneme kümesi ana kümenin portunu (54401) tutmasın.
function denemeKumesiPortunuDenetle(kume, port) {
  let metin;
  try {
    metin = fs.readFileSync(path.join(kume, 'postgresql.conf'), 'utf8');
  } catch {
    return; // ayar dosyası yoksa pg_ctl zaten başarısız olur
  }
  let son = null;
  for (const eslesme of metin.matchAll(/^[ \t]*port[ \t]*=[ \t]*(\d+)/gm)) son = Number(eslesme[1]);
  if (son !== port) {
    throw new Error(`${kume} kümesinin ayar dosyasındaki port (${son ?? 'yok'}) beklenen ${port} değil; başlatılmadı`);
  }
}

// Port, kümenin postgresql.conf dosyasındaki ayarla aynı olmalıdır (kumeKur yazar); pg_ctl portu
// komut satırından almaz, bu yüzden değer ileti için kullanılır ve deneme kümelerinde ayar dosyasıyla
// çapraz denetlenir.
export function sunucuBaslat({
  kume = KUME,
  port = PORT,
  gunluk = SUNUCU_GUNLUGU,
  bin = BIN,
  pgCtlGunlugu = PG_CTL_GUNLUGU,
} = {}) {
  araclariDenetle(bin);
  if (!anaKumeMi(kume)) denemeKumesiPortunuDenetle(kume, port);
  if (pgCtlDurumu({ kume, bin }).status === 0) {
    console.log('Sunucu zaten çalışıyor.');
    return { atlandi: true };
  }
  fs.mkdirSync(path.dirname(gunluk), { recursive: true });
  const { sonuc, ms } = surelendir(() =>
    pgCtlGunlugeYazarak(['-D', kume, '-l', gunluk, '-w', '-t', '60', 'start'], { bin, pgCtlGunlugu }),
  );
  if (sonuc.status !== 0) {
    throw new Error(
      `pg_ctl start başarısız (çıkış ${sonuc.status}).\n${gunlukSonu(pgCtlGunlugu)}\n${gunlukSonu(gunluk)}`,
    );
  }
  console.log(`Sunucu başladı (${ms} ms), ${HOST}:${port}`);
  return { ms };
}

// mod yalnız 'fast' (varsayılan) ya da 'smart'; 'immediate' yalnız sunucuyuCokert'ten gelir.
export function sunucuDurdur({
  kume = KUME,
  bin = BIN,
  mod = 'fast',
  pgCtlGunlugu = PG_CTL_GUNLUGU,
} = {}) {
  if (mod !== 'fast' && mod !== 'smart') {
    throw new Error(
      `sunucuDurdur: mod yalnız 'fast' ya da 'smart' olabilir (verilen: ${String(mod)}); çökme için sunucuyuCokert kullanılır`,
    );
  }
  araclariDenetle(bin);
  const durum = pgCtlDurumu({ kume, bin }).status;
  if (durum === 3) {
    console.log('Sunucu zaten durmuş.');
    return { atlandi: true };
  }
  if (durum !== 0) throw new Error(`pg_ctl status beklenmeyen kod döndürdü: ${durum}`);
  const { sonuc, ms } = surelendir(() =>
    pgCtlGunlugeYazarak(['-D', kume, '-m', mod, '-w', 'stop'], { bin, pgCtlGunlugu }),
  );
  if (sonuc.status !== 0) {
    throw new Error(`pg_ctl stop başarısız (çıkış ${sonuc.status}).\n${gunlukSonu(pgCtlGunlugu)}`);
  }
  console.log(`Sunucu durdu (${ms} ms)`);
  return { ms };
}

// Verilen veri dizini ana küme (veri/pg) mi? Saf işlev: yalnız yol karşılaştırır (path.resolve +
// küçük harf; Windows yolları büyük / küçük harfe duyarsızdır). Küme verilmemişse ana küme sayılır:
// parametresiz çağrılar varsayılan olarak ana kümeyi hedefler.
export function anaKumeMi(kume) {
  if (typeof kume !== 'string' || kume === '') return true;
  return path.resolve(kume).toLowerCase() === path.resolve(KUME).toLowerCase();
}

// <kume>/postmaster.pid ilk satırı (postmaster süreç numarası); dosya yoksa ya da bozuksa null.
export function postmasterPid(kume) {
  try {
    const ilk = fs.readFileSync(path.join(kume, 'postmaster.pid'), 'utf8').split(/\r?\n/)[0].trim();
    return /^\d+$/.test(ilk) && Number(ilk) > 0 ? Number(ilk) : null;
  } catch {
    return null;
  }
}

// Çökme taklidi: pg_ctl -m immediate (denetim noktası YAZMAZ; sunucu yeniden başlarken WAL
// kurtarması gerekir). Süreyi (ms) döndürür. Bu işlev ana kümeyi çökertemez: küme verilmemişse ya da
// ana küme ise (anaKumeIzni true olmadıkça) HİÇBİR süreç başlatılmadan hata fırlatır. anaKumeIzni
// yalnız cokme-test.mjs --hedef ana yolundan gelir (o yol yalnız Fable tarafından koşulur). Deneme
// kümelerinde pg_ctl günlüğü (pgCtlGunlugu) zorunludur: ana kümenin günlüğüne yazılmaz.
export function sunucuyuCokert({ kume, bin = BIN, pgCtlGunlugu, anaKumeIzni = false } = {}) {
  if (typeof kume !== 'string' || kume === '' || (anaKumeMi(kume) && anaKumeIzni !== true)) {
    throw new Error('ana küme çökertilemez; --hedef ana yalnız Fable');
  }
  if (anaKumeIzni !== true) {
    // Yol takma adı (bağlantı noktası, kısa ad) anaKumeMi'yi aldatsa bile aynı postmaster'a işaret
    // eden küme çökertilmez.
    const hedefPid = postmasterPid(kume);
    if (hedefPid !== null && hedefPid === postmasterPid(KUME)) {
      throw new Error('ana küme çökertilemez; --hedef ana yalnız Fable');
    }
    if (typeof pgCtlGunlugu !== 'string' || pgCtlGunlugu === '') {
      throw new Error('sunucuyuCokert: deneme kümesi için pgCtlGunlugu verilmeli (ana kümenin günlüğüne yazılmaz)');
    }
  }
  const gunluk = pgCtlGunlugu ?? PG_CTL_GUNLUGU;
  araclariDenetle(bin);
  const { sonuc, ms } = surelendir(() =>
    pgCtlGunlugeYazarak(['-D', kume, '-m', 'immediate', '-w', 'stop'], { bin, pgCtlGunlugu: gunluk }),
  );
  if (sonuc.status !== 0) {
    throw new Error(`pg_ctl stop -m immediate başarısız (çıkış ${sonuc.status}).\n${gunlukSonu(gunluk)}`);
  }
  console.log(`Sunucu çökertildi (immediate, ${ms} ms)`);
  return { ms };
}

// SQL psql'e komut satırı yerine STDIN'den verilir (-f -). Bu makinede ANSI kod
// sayfası 1254'tür ve theseus psql.exe'sinde UTF-8 manifesti yoktur; -c ile verilen
// Türkçe SQL CP1254 baytlarına çevrilir ve UTF8 istemci kodlamasında
// 'invalid byte sequence' hatası verir. STDIN baytları UTF-8 olarak aynen gider.
//
// `sql` verilirse sonda ';' yoksa eklenir. `dosya` verilirse içerik UTF-8 okunur, BOM
// atılır, satır sonlarına dokunulmaz ve yalnız sona '\n' eklenir (';' EKLENMEZ:
// migration metni değişmez). Biri ve yalnız biri verilmelidir. tekIslem true ise
// psql --single-transaction ile koşar (hata olursa tümü geri alınır). sessiz true ise
// psql -q ile koşar: BEGIN, SET, ROLLBACK gibi komut etiketleri stdout'a basılmaz
// (pg_prove --quiet karşılığı); başka hiçbir davranış değişmez. port ve bin varsayılan olarak ana
// kümeye ve .bin/postgresql/bin klasörüne bağlıdır; deneme kümeleri kendi değerlerini verir.
export function psqlKos({
  sql,
  dosya,
  veritabani = VERITABANI,
  kullanici = KULLANICI,
  tekIslem = false,
  zamanAsimiMs = PSQL_ZAMAN_ASIMI_MS,
  sessiz = false,
  port = PORT,
  bin = BIN,
} = {}) {
  araclariDenetle(bin);
  if ((sql === undefined) === (dosya === undefined)) {
    throw new Error('psqlKos: sql ile dosya parametrelerinden yalnız biri verilmeli');
  }
  let girdi;
  if (dosya !== undefined) {
    girdi = `${fs.readFileSync(dosya, 'utf8').replace(/^﻿/, '')}\n`;
  } else {
    const kirpilmis = sql.trimEnd();
    girdi = `${kirpilmis}${kirpilmis.endsWith(';') ? '' : ';'}\n`;
  }
  const argumanlar = [
    '-h',
    HOST,
    '-p',
    String(port),
    '-U',
    kullanici,
    '-d',
    veritabani,
    '-X',
    '-At',
    '-v',
    'ON_ERROR_STOP=1',
  ];
  if (tekIslem) argumanlar.push('--single-transaction');
  if (sessiz) argumanlar.push('-q');
  argumanlar.push('-f', '-');
  const { sonuc, ms } = surelendir(() =>
    calistir(path.join(bin, 'psql.exe'), argumanlar, {
      zamanAsimiMs,
      girdi,
      ortam: { PGPASSWORD: parolaOku(), PGCLIENTENCODING: 'UTF8' },
    }),
  );
  return {
    status: sonuc.status,
    stdout: sonuc.stdout.replace(/\r\n/g, '\n'),
    stderr: sonuc.stderr,
    ms,
  };
}
