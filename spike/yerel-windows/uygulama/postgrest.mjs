// PostgREST 16.5 süreci (D5a-B): başlat, hazır bekle, durdur. arac/postgrest.mjs ile aynı ilke: ayarların TAMAMI
// PGRST_* ortam değişkenleriyle verilir, postgrest.exe argümansız çalışır; gizli anahtar ve parola içeren bir
// ayar dosyası diske YAZILMAZ. Çıktı gunluk/postgrest.log dosyasına eklenir (boru yok). Süreç numarası
// calisma/postgrest.pid dosyasındadır: uygulama beklenmedik biçimde ölürse, sonraki açılışta artık süreç
// bu dosyayla bulunur ve (adı postgrest.exe doğrulanırsa) kapatılır.
//
// Durdurma yalnız process.kill(pid) iledir (taskkill kullanılmaz).
// İçe aktarmak yan etki üretmez.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { cikisBekle, kisitliOrtam, pidOku, portAcikMi, surecAdi, surecCanliMi, uyku } from './surec.mjs';
import { HOST, PORTLAR } from './yollar.mjs';

const SEMALAR = 'public';
const EK_ARAMA_YOLU = 'public, extensions';
const ANON_ROL = 'anon';
const HAVUZ = '10';
const AZAMI_SATIR = '1000';
const HAZIRLIK_ZAMAN_ASIMI_MS = 20000;
const HAZIRLIK_ARALIGI_MS = 250;
const ISTEK_ZAMAN_ASIMI_MS = 2000;
const CIKIS_BEKLEME_MS = 5000;
const GUNLUK_KUYRUK_KARAKTER = 1500;

// GET / ; gövde okunmaz (OpenAPI büyük olabilir). Yanıt yoksa durum null.
async function kokYoklama(port) {
  try {
    const yanit = await fetch(`http://${HOST}:${port}/`, {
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

// Önceki bir çalıştırmadan kalmış PostgREST süreci: pid dosyasındaki numara hâlâ canlıysa VE adı postgrest.exe
// ise öldürülür; başka bir programın yeniden kullandığı numaraya DOKUNULMAZ.
async function artikTemizle(yollar, logla) {
  const pid = pidOku(yollar.postgrestPidDosyasi);
  if (pid === null) return;
  if (surecCanliMi(pid) && (await surecAdi(pid)) === 'postgrest.exe') {
    logla(`önceki çalıştırmadan kalan PostgREST süreci kapatılıyor (pid ${pid})`);
    try {
      process.kill(pid);
    } catch {
      // süreç zaten çıkmış
    }
    await cikisBekle(pid, CIKIS_BEKLEME_MS);
  }
  fs.rmSync(yollar.postgrestPidDosyasi, { force: true });
}

// { pid, surum, durdur } döner. Hata durumunda süreç kapatılır ve günlüğün (gizli değerlerden arındırılmış)
// kuyruğu hata iletisine eklenir.
export async function postgrestBaslat({ yollar, gizli, logla }) {
  if (!fs.existsSync(yollar.postgrestExe)) throw new Error('Paket kaynağı eksik: postgrest.exe');
  await artikTemizle(yollar, logla);
  const port = PORTLAR.postgrest;
  if (await portAcikMi(port)) {
    throw new Error(`${HOST}:${port} zaten bağlantı kabul ediyor (başka bir PostgREST süreci olabilir)`);
  }

  const ortam = kisitliOrtam({
    PGRST_DB_URI: `postgres://authenticator:${encodeURIComponent(gizli.authenticatorParola)}@${HOST}:${PORTLAR.pg}/postgres`,
    PGRST_DB_SCHEMAS: SEMALAR,
    PGRST_DB_EXTRA_SEARCH_PATH: EK_ARAMA_YOLU,
    PGRST_DB_ANON_ROLE: ANON_ROL,
    PGRST_DB_POOL: HAVUZ,
    PGRST_DB_MAX_ROWS: AZAMI_SATIR,
    PGRST_JWT_SECRET: gizli.jwtGizli,
    PGRST_JWT_SECRET_IS_BASE64: 'false',
    PGRST_SERVER_HOST: HOST,
    PGRST_SERVER_PORT: String(port),
    PGRST_LOG_LEVEL: 'warn',
  });

  const gunlukYolu = path.join(yollar.gunlukDizini, 'postgrest.log');
  fs.mkdirSync(yollar.gunlukDizini, { recursive: true });
  const baslangicBayt = fs.existsSync(gunlukYolu) ? fs.statSync(gunlukYolu).size : 0;
  const fd = fs.openSync(gunlukYolu, 'a');
  let cocuk;
  try {
    fs.writeSync(fd, `[${new Date().toISOString()}] postgrest.exe baslatiliyor ${HOST}:${port}\n`);
    cocuk = spawn(yollar.postgrestExe, [], {
      cwd: yollar.postgrestDizini,
      env: ortam,
      stdio: ['ignore', fd, fd],
      windowsHide: true,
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
  const pid = cocuk.pid;
  if (pid !== undefined) {
    fs.mkdirSync(path.dirname(yollar.postgrestPidDosyasi), { recursive: true });
    fs.writeFileSync(yollar.postgrestPidDosyasi, String(pid), 'utf8');
  }

  function pidSil() {
    fs.rmSync(yollar.postgrestPidDosyasi, { force: true });
  }

  async function durdur() {
    if (pid === undefined || durum.cikis !== null) {
      pidSil();
      return { ok: true };
    }
    try {
      process.kill(pid);
    } catch {
      // süreç zaten çıkmış
    }
    const cikti = await cikisBekle(pid, CIKIS_BEKLEME_MS);
    pidSil();
    return { ok: cikti };
  }

  function gunlukKuyrugu() {
    try {
      const tampon = fs.readFileSync(gunlukYolu);
      const metin = tampon.subarray(Math.min(baslangicBayt, tampon.length)).toString('utf8');
      return gizli.maskele(metin.slice(-GUNLUK_KUYRUK_KARAKTER)).trim();
    } catch {
      return '(günlük okunamadı)';
    }
  }

  // GET / 200 verene dek 250 ms aralıkla yoklar (en çok 20 sn).
  const son = Date.now() + HAZIRLIK_ZAMAN_ASIMI_MS;
  let hazir = null;
  let sonYanit = null;
  let hataMetni = null;
  for (;;) {
    if (durum.spawnHatasi) {
      hataMetni = `postgrest.exe başlatılamadı (${durum.spawnHatasi.code ?? durum.spawnHatasi.message})`;
      break;
    }
    if (durum.cikis) {
      hataMetni = `postgrest.exe erken çıktı (kod ${durum.cikis.kod ?? '-'}, sinyal ${durum.cikis.sinyal ?? '-'})`;
      break;
    }
    const yanit = await kokYoklama(port);
    if (yanit.durum === 200) {
      hazir = yanit;
      break;
    }
    if (yanit.durum !== null) sonYanit = yanit;
    if (Date.now() >= son) {
      hataMetni = `PostgREST ${HAZIRLIK_ZAMAN_ASIMI_MS / 1000} sn içinde hazır olmadı (${
        sonYanit ? `son yanıt ${sonYanit.durum}` : 'hiç yanıt yok'
      })`;
      break;
    }
    await uyku(HAZIRLIK_ARALIGI_MS);
  }
  if (hazir === null) {
    await durdur();
    throw new Error(`${hataMetni}\n${gunlukKuyrugu()}`);
  }

  const surum = /^postgrest\/(\S+)/i.exec(hazir.server ?? '')?.[1] ?? null;
  return { pid, surum, durdur };
}
