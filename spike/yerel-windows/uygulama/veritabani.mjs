// Uygulamanın gömülü PostgreSQL kümesi (D5a-B): ilk çalıştırmada küme kurulumu (initdb), Supabase taklit
// katmanı, 267 migration ve tohum; sonraki çalıştırmalarda yalnız sunucu başlatma. Mantık arac/pg-ortak.mjs
// ve arac/goc.mjs ile aynıdır (aynı bayraklar, aynı sıra); fark: yollar paketli uygulamanın kaynaklarından
// gelir, gizli değerler uygulamanın kendi veri kökündedir ve işler eşzamansızdır.
//
// Kurallar (deneme dersleri):
//   - SQL psql'e YALNIZ stdin'den verilir (-f -); komut satırı ANSI kod sayfasında Türkçe karakteri bozar.
//   - PGPASSWORD ve PGCLIENTENCODING yalnız alt süreç ortamındadır; hata metinleri gizli değerlerden arındırılır.
//   - pg_ctl'ın stdio'su bir DOSYAYA yönlendirilir, boruya ASLA (torun postgres borunun tutamacını devralır).
//   - Çocuk süreçlerin PATH'i yalnız Windows sistem klasörleridir (sistemde başka PostgreSQL olabilir).
//   - initdb, paylaşılan dizin yolunu SQL metni olarak sunucuya gönderir; yol ASCII değilse (ana makinede
//     E:\Proje\Kayıt\...) UTF8 veritabanında düşer. Bu durumda pg/share, veri kökü altında (calisma/pgshare)
//     ASCII bir kopyaya açılır, -L ile verilir ve initdb'den sonra silinir. Kurulumda (C:\Program Files\IlkAdim)
//     yol ASCII'dir, kopya gerekmez.
//   - Pgtap KURULMAZ (ürün pgTAP kullanmaz); pg_cron taklidinin dosyaları pg/share/extension içindedir.
//
// İçe aktarmak yan etki üretmez.
import fs from 'node:fs';
import path from 'node:path';
import { calistir, calistirDosyaya, calistirSessiz, pidOku } from './surec.mjs';
import { HOST, PORTLAR } from './yollar.mjs';

const KULLANICI = 'postgres';
const VERITABANI = 'postgres';
const MIGRATION_AD_DESENI = /^(\d{14})_(.+)\.sql$/;
const INITDB_ZAMAN_ASIMI_MS = 300000;
const PG_CTL_ZAMAN_ASIMI_MS = 90000;
const DURUM_ZAMAN_ASIMI_MS = 30000;
const PSQL_ZAMAN_ASIMI_MS = 120000;
const HATA_METNI_SINIRI = 4000;

// goc.mjs ile aynı sıra. yerTutucu true olanlar bellekte doldurulur ve SQL olarak verilir; döküm dosyaları
// (03, 03b) yer tutucu taşımaz ve olduğu gibi (dosya kipinde) gider.
const TAKLIT_SIRASI = Object.freeze([
  { ad: '00-roller.sql', yerTutucu: true },
  { ad: '01-semalar.sql', yerTutucu: true },
  { ad: '03-auth-storage.sql', yerTutucu: false },
  { ad: '03b-realtime.sql', yerTutucu: false },
  { ad: '04-sahiplik.sql', yerTutucu: true },
  { ad: '05-acl.sql', yerTutucu: true },
]);

function asciiMi(metin) {
  return /^[\x00-\x7f]*$/.test(metin);
}

// Dosya başındaki BOM (U+FEFF) atılır; psql BOM'u SQL metninin parçası sayardı.
function bomAt(metin) {
  return metin.charCodeAt(0) === 0xfeff ? metin.slice(1) : metin;
}

// SQL kipi: sonda ';' yoksa eklenir. Dosya kipi: BOM atılır, satır sonlarına dokunulmaz, yalnız sona '\n' eklenir
// (';' EKLENMEZ: migration metni değişmez).
function sqlGirdisi(sql) {
  const kirpilmis = sql.trimEnd();
  return `${kirpilmis}${kirpilmis.endsWith(';') ? '' : ';'}\n`;
}

function dosyaGirdisi(yol) {
  return `${bomAt(fs.readFileSync(yol, 'utf8'))}\n`;
}

// { ilk, initdbMs, taklitMs, migrationMs, migrationSayisi, tohumMs, pgBaslatMs, paylasilanKopya } döndüren
// hazirla() ile birlikte sunucuyu durduran sunucuDurdur() ve küçük okuyucuları sunar.
export function veritabaniOlustur({ yollar, gizli, logla, iptalMi = () => false }) {
  const pgCtl = path.join(yollar.pgBin, 'pg_ctl.exe');
  const initdb = path.join(yollar.pgBin, 'initdb.exe');
  const psql = path.join(yollar.pgBin, 'psql.exe');
  const kumeYolu = yollar.pgKumesi;
  const sunucuGunlugu = path.join(yollar.gunlukDizini, 'pg.log');
  const pgCtlGunlugu = path.join(yollar.gunlukDizini, 'pg_ctl.log');
  const taklitDizini = path.join(yollar.sqlDizini, 'taklit');
  const migrationDizini = path.join(yollar.sqlDizini, 'migrations');
  const tohumDosyasi = path.join(yollar.sqlDizini, 'seed.sql');

  const temizHata = (metin) => gizli.maskele(String(metin).replace(/\r\n/g, '\n')).slice(0, HATA_METNI_SINIRI);

  function iptalDenetle() {
    if (iptalMi()) throw new Error('kurulum iptal edildi');
  }

  function araclariDenetle() {
    for (const yol of [initdb, pgCtl, psql, taklitDizini, migrationDizini, tohumDosyasi]) {
      if (!fs.existsSync(yol)) throw new Error(`Paket kaynağı eksik: ${path.basename(yol)}`);
    }
  }

  function isaretVarMi() {
    return fs.existsSync(yollar.isaretDosyasi);
  }

  function postmasterPid() {
    return pidOku(path.join(kumeYolu, 'postmaster.pid'));
  }

  async function psqlKos({ girdi, tekIslem = false, zamanAsimiMs = PSQL_ZAMAN_ASIMI_MS }) {
    const argumanlar = ['-h', HOST, '-p', String(PORTLAR.pg), '-U', KULLANICI, '-d', VERITABANI, '-X', '-At', '-v', 'ON_ERROR_STOP=1'];
    if (tekIslem) argumanlar.push('--single-transaction');
    argumanlar.push('-f', '-');
    const sonuc = await calistir(psql, argumanlar, {
      zamanAsimiMs,
      girdi,
      ortam: { PGPASSWORD: gizli.postgresParola, PGCLIENTENCODING: 'UTF8', PGCONNECT_TIMEOUT: '15' },
    });
    return { status: sonuc.status, stdout: sonuc.stdout.replace(/\r\n/g, '\n'), stderr: sonuc.stderr };
  }

  async function psqlBasarili(etiket, secenekler) {
    const sonuc = await psqlKos(secenekler);
    if (sonuc.status !== 0) {
      throw new Error(`${etiket} başarısız (çıkış ${sonuc.status}):\n${temizHata(sonuc.stderr)}`);
    }
    return sonuc;
  }

  // 0 çalışıyor, 3 çalışmıyor, 4 veri klasörü yok. Bayat bir postmaster.pid (süreç ölmüş) 3 verir.
  async function pgCtlDurumu() {
    const sonuc = await calistirSessiz(pgCtl, ['-D', kumeYolu, 'status'], { zamanAsimiMs: DURUM_ZAMAN_ASIMI_MS });
    return sonuc.status;
  }

  // Sunucu zaten çalışıyorsa 0 döner. Başarıda başlatma süresi (ms).
  async function sunucuBaslat() {
    if ((await pgCtlDurumu()) === 0) return 0;
    const bas = performance.now();
    const sonuc = await calistirDosyaya(pgCtl, ['-D', kumeYolu, '-l', sunucuGunlugu, '-w', '-t', '60', 'start'], {
      dosya: pgCtlGunlugu,
      zamanAsimiMs: PG_CTL_ZAMAN_ASIMI_MS,
    });
    if (sonuc.status !== 0) {
      throw new Error(`pg_ctl start başarısız (çıkış ${sonuc.status}); ayrıntı: gunluk/pg_ctl.log ve gunluk/pg.log`);
    }
    return Math.round(performance.now() - bas);
  }

  // Çalışıyorsa pg_ctl stop -m fast. Çalışmıyorsa (3) ya da küme yoksa (4) bir şey yapmaz ve ok döner.
  async function sunucuDurdur() {
    const durum = await pgCtlDurumu();
    if (durum === 3 || durum === 4) return { calisiyordu: false, ok: true, ms: 0 };
    if (durum !== 0) return { calisiyordu: false, ok: false, ms: 0 };
    const bas = performance.now();
    const sonuc = await calistirDosyaya(pgCtl, ['-D', kumeYolu, '-m', 'fast', '-w', '-t', '40', 'stop'], {
      dosya: pgCtlGunlugu,
      zamanAsimiMs: 60000,
    });
    const durdu = (await pgCtlDurumu()) !== 0 && !fs.existsSync(path.join(kumeYolu, 'postmaster.pid'));
    return { calisiyordu: true, ok: sonuc.status === 0 && durdu, ms: Math.round(performance.now() - bas) };
  }

  async function surumOku() {
    const sonuc = await psqlKos({ girdi: 'show server_version;\n', zamanAsimiMs: 30000 });
    return sonuc.status === 0 ? sonuc.stdout.trim() : null;
  }

  // İşaretsiz bir küme yarım kalmış önceki ilk kurulumdur: içinde gerçek veri yoktur (işaret en sonda yazılır).
  async function oncekiKalintiyiTemizle() {
    if (!fs.existsSync(kumeYolu)) return;
    logla('işaretsiz küme bulundu (yarım kalmış ilk kurulum); silinip baştan kurulacak');
    const durdu = await sunucuDurdur();
    if (!durdu.ok) throw new Error('Yarım kalmış kümenin sunucusu durdurulamadı');
    fs.rmSync(kumeYolu, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }

  async function initdbKos(sonuc) {
    let kopyaDizini = null;
    if (!asciiMi(yollar.pgPaylasilan)) {
      if (!asciiMi(yollar.paylasilanGeciciDizin)) {
        throw new Error('Paket yolu da veri kökü de ASCII değil; initdb için ASCII bir yol gerekir');
      }
      fs.rmSync(yollar.paylasilanGeciciDizin, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      fs.mkdirSync(yollar.paylasilanGeciciDizin, { recursive: true });
      kopyaDizini = path.join(yollar.paylasilanGeciciDizin, 'share');
      fs.cpSync(yollar.pgPaylasilan, kopyaDizini, { recursive: true });
      sonuc.paylasilanKopya = true;
    }
    try {
      const calisma = await calistir(
        initdb,
        [
          '-D',
          kumeYolu,
          ...(kopyaDizini === null ? [] : ['-L', kopyaDizini]),
          '--encoding=UTF8',
          '--locale-provider=icu',
          '--icu-locale=en-US',
          '--locale=en-US',
          `--username=${KULLANICI}`,
          `--pwfile=${gizli.dosyalar.postgres}`,
          '--auth-host=scram-sha-256',
          '--auth-local=scram-sha-256',
        ],
        { zamanAsimiMs: INITDB_ZAMAN_ASIMI_MS },
      );
      if (calisma.status !== 0) {
        throw new Error(`initdb başarısız (çıkış ${calisma.status}):\n${temizHata(`${calisma.stdout}\n${calisma.stderr}`)}`);
      }
    } finally {
      if (kopyaDizini !== null) {
        fs.rmSync(yollar.paylasilanGeciciDizin, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      }
    }
    // Port kümenin kendi ayar dosyasına yazılır: pg_ctl portu komut satırından almaz.
    const ayarDosyasi = path.join(kumeYolu, 'postgresql.conf');
    const mevcut = fs.readFileSync(ayarDosyasi, 'utf8');
    const ek = ["timezone = 'UTC'", "log_timezone = 'UTC'", `listen_addresses = '${HOST}'`, `port = ${PORTLAR.pg}`];
    fs.appendFileSync(ayarDosyasi, `${mevcut.endsWith('\n') ? '' : '\n'}${ek.join('\n')}\n`, 'utf8');
  }

  // Yer tutucular yalnız bellekte doldurulur; doldurulmuş metin diske yazılmaz.
  function yerTutucuDoldur(metin) {
    const degerler = { AUTHENTICATOR_PAROLA: gizli.authenticatorParola, JWT_GIZLI: gizli.jwtGizli };
    return metin.replace(/\$\{([A-Z_]+)\}/g, (_eslesme, ad) => {
      if (!Object.hasOwn(degerler, ad)) throw new Error(`Bilinmeyen yer tutucu: ${ad}`);
      return degerler[ad];
    });
  }

  async function taklitUygula() {
    for (const { ad, yerTutucu } of TAKLIT_SIRASI) {
      iptalDenetle();
      const yol = path.join(taklitDizini, ad);
      const girdi = yerTutucu
        ? sqlGirdisi(yerTutucuDoldur(bomAt(fs.readFileSync(yol, 'utf8'))))
        : dosyaGirdisi(yol);
      await psqlBasarili(ad, { girdi, tekIslem: true });
    }
  }

  async function migrationlariUygula(sonuc) {
    const dosyalar = fs
      .readdirSync(migrationDizini)
      .filter((ad) => ad.endsWith('.sql'))
      .sort();
    let uygulanan = 0;
    for (const ad of dosyalar) {
      iptalDenetle();
      const eslesme = MIGRATION_AD_DESENI.exec(ad);
      if (!eslesme) throw new Error(`Migration dosya adı <14 haneli sürüm>_<ad>.sql biçiminde değil: ${ad}`);
      const [, surum, isim] = eslesme;
      await psqlBasarili(`migration ${ad}`, { girdi: dosyaGirdisi(path.join(migrationDizini, ad)), tekIslem: true });
      await psqlBasarili(`migration kaydı ${ad}`, {
        girdi: sqlGirdisi(
          `insert into supabase_migrations.schema_migrations (version, name) values ('${surum}', '${isim.replaceAll("'", "''")}')`,
        ),
      });
      uygulanan += 1;
      sonuc.migrationSayisi = uygulanan;
      if (uygulanan % 50 === 0) logla(`migration ${uygulanan}/${dosyalar.length} uygulandı`);
    }
  }

  async function tohumUygula() {
    iptalDenetle();
    await psqlBasarili('tohum', { girdi: dosyaGirdisi(tohumDosyasi), tekIslem: true });
  }

  function isaretYaz(sonuc) {
    fs.mkdirSync(path.dirname(yollar.isaretDosyasi), { recursive: true });
    const icerik = { tarih: new Date().toISOString(), migrationSayisi: sonuc.migrationSayisi };
    fs.writeFileSync(yollar.isaretDosyasi, `${JSON.stringify(icerik, null, 2)}\n`, 'utf8');
  }

  async function olc(is) {
    const bas = performance.now();
    await is();
    return Math.round(performance.now() - bas);
  }

  // postgres.exe --version: Visual C++ çalışma zamanı (VCRUNTIME140, MSVCP140) gibi bir sistem kitaplığı eksikse Windows
  // hata iletişim kutusunu konsola değil ekrana yazar ve süreç askıda kalır. initdb'nin 300 sn'lik sınırı beklenmeden,
  // kısa bir yoklamayla açık bir hata verilir (temiz Windows'ta DK-6 ölçümünü hızlandırır).
  async function calismaYoklamasi() {
    const ipucu = 'Visual C++ çalışma zamanı gibi bir sistem kitaplığı eksik olabilir';
    let sonuc;
    try {
      sonuc = await calistirSessiz(path.join(yollar.pgBin, 'postgres.exe'), ['--version'], { zamanAsimiMs: 15000 });
    } catch (hata) {
      throw new Error(`postgres.exe çalıştırılamadı (${hata.message}); ${ipucu}`);
    }
    if (sonuc.status !== 0) throw new Error(`postgres.exe --version başarısız (çıkış ${sonuc.status}); ${ipucu}`);
  }

  // İlk çalıştırmada küme sıfırdan kurulur; işaret EN SONDA yazılır. Sonraki çalıştırmalarda yalnız sunucu
  // başlatılır ve atlanan adımların süreleri 0'dır.
  async function hazirla() {
    araclariDenetle();
    const ilk = !isaretVarMi();
    const sonuc = {
      ilk,
      initdbMs: 0,
      taklitMs: 0,
      migrationMs: 0,
      migrationSayisi: 0,
      tohumMs: 0,
      pgBaslatMs: 0,
      paylasilanKopya: false,
    };
    if (!ilk) {
      sonuc.pgBaslatMs = await sunucuBaslat();
      return sonuc;
    }
    await calismaYoklamasi();
    await oncekiKalintiyiTemizle();
    iptalDenetle();
    sonuc.initdbMs = await olc(() => initdbKos(sonuc));
    iptalDenetle();
    sonuc.pgBaslatMs = await sunucuBaslat();
    sonuc.taklitMs = await olc(taklitUygula);
    sonuc.migrationMs = await olc(() => migrationlariUygula(sonuc));
    sonuc.tohumMs = await olc(tohumUygula);
    isaretYaz(sonuc);
    return sonuc;
  }

  return { hazirla, sunucuDurdur, surumOku, postmasterPid, isaretVarMi };
}
