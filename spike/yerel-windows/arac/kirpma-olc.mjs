// Kırpma ölçümü (D4b-B): .bin/postgresql klasöründeki HER dosya tam bir gruba atanır, grup başına bayt ve
// dosya sayısı ölçülür, "koru" gruplarından bir ASGARİ küme (veri/kirpma-deneme/pg-asgari) kopyalanır ve bu
// kopya gerçek bir kümeyle DENEYSEL doğrulanır: initdb, başlatma, sorgu, pgcrypto, pgTAP, pg_dump, durdurma.
// Amaç, dağıtım paketinin ne kadar küçülebileceğini (ve neyin kırpılamayacağını) tahmin değil ölçümle
// söylemektir. Bu aracın kendisi hiçbir şeyi kırpmaz: .bin/postgresql salt okunur ve koşu öncesi / sonrası
// bağımsız sayımla aynı olduğu doğrulanır.
//
//   node arac/kirpma-olc.mjs [--koru]
//
//   --koru  deneme klasörünü (veri/kirpma-deneme) sonda silmez (sunucu yine durdurulur).
//
// Gruplar ve kurallar (ilk eşleşen kazanır; eşleşmeyen dosya kalırsa bölümleme TAM değildir ve araç düşer):
//   python           kirp  bin/Lib, bin/DLLs, bin/python*.dll, bin/python*.exe, lib ve share/extension altındaki
//                          plpython dosyaları (PL/Python çalışma zamanı)
//   gelistirme       kirp  include, lib/*.a, lib/*.lib, lib/pgxs, lib/pkgconfig, kökteki derleme manifestleri
//   istemci-araclari kirp  çekirdek dışı 27 EXE (createdb, dropdb, pgbench, pg_upgrade, pg_basebackup ...)
//   cekirdek         koru  postgres, pg_ctl, initdb, pg_isready, psql, pg_dump, pg_restore, pg_amcheck,
//                          pg_resetwal, pg_controldata, pg_checksums + bin altındaki Python dışı HER DLL
//   uzantilar        koru  lib/*.dll kalanı + share/extension kalanı
//   lisans           koru  dependency-notices, LICENSE, COPYRIGHT, README.md, runtime-dependencies.json
//   share            koru  share kalanı (timezone, timezonesets, tsearch_data, bki, sql, conf örnekleri, doc)
// Doğrulama bir adımda düşerse (ör. eksik DLL), kırpılan gruplardan biri sırayla koruya alınır
// (istemci-araclari, gelistirme), gerekçesi asgari.duzeltmeler alanına yazılır ve doğrulama yeniden denenir
// (en çok 3 deneme). python grubu hiçbir koşulda koruya alınmaz.
//
// uzantiKullanilmayanBayt: supabase/migrations içinde create extension ile kurulan uzantılar + plpgsql +
// pgtap + amcheck dışında kalan UZANTILARIN (share/extension altında .control dosyası olanların) dosyaları:
// control + sürüm betikleri + module_pathname ile gösterilen lib DLL'i. Kodlama dönüşümü DLL'leri,
// dict_snowball, libpqwalreceiver, pgoutput gibi altyapı modülleri bu sayıya girmez. Bu sayı yalnız
// RAPORLANIR; bu koşuda bu dosyalar KORUNUR.
//
// Deneme kümesi 127.0.0.1:54432 üzerinde çalışır, kendi günlüklerine yazar (ana kümenin veri/pg.log ve
// veri/pg_ctl.log dosyalarına DOKUNMAZ) ve iş bitince durdurulup silinir. PGPASSWORD yalnız alt süreç
// ortamındadır; hiçbir gizli değer çıktıya yazılmaz.
//
// Çıktı: olcum/d4-kirpma.json ve stdout'ta son satır
//   KIRPMA_OK toplamMB=<n> kirpilabilirMB=<n> asgariMB=<n> dogrulama=<0|1>
// (MB = bayt / 1048576, bir ondalık, ondalık ayırıcı nokta; dogrulama=1 ancak yedi adım da başarılıysa.)
// Çıkış kodu: 0 = bölümleme tam, doğrulama yedi adım başarılı, temizlik tamam; 1 = aksi.
import fs from 'node:fs';
import path from 'node:path';
import { olcumYaz } from './olcum.mjs';
import {
  BIN,
  HOST,
  KULLANICI,
  VERI,
  VERITABANI,
  anaKumeMi,
  calistir,
  kumeKur,
  parolaOku,
  pgCtlDurumu,
  psqlKos,
  sunucuBaslat,
  sunucuDurdur,
} from './pg-ortak.mjs';
import { portAcikMi } from './postgrest.mjs';

const KOK = path.join(import.meta.dirname, '..');
const OLCUM_ADI = 'd4-kirpma.json';
const OLCUM_YOLU = path.join(KOK, 'olcum', OLCUM_ADI);
const PG_KOKU = path.join(KOK, '.bin', 'postgresql');
const DEPO = path.resolve(KOK, '..', '..');
const MIGRATION_DIZINI = path.join(DEPO, 'supabase', 'migrations');

const DENEME_KLASORU = path.join(VERI, 'kirpma-deneme');
const ASGARI_KOKU = path.join(DENEME_KLASORU, 'pg-asgari');
const ASGARI_BIN = path.join(ASGARI_KOKU, 'bin');
const KUME_YOLU = path.join(DENEME_KLASORU, 'kume');
const SUNUCU_GUNLUGU_YOLU = path.join(DENEME_KLASORU, 'sunucu.log');
const PG_CTL_GUNLUGU_YOLU = path.join(DENEME_KLASORU, 'pg_ctl.log');
const DUMP_DOSYASI = path.join(DENEME_KLASORU, 'yedek.sql');
const DENEME_PORTU = 54432;

const AZAMI_DENEME = 3;
const SORGU_ZAMAN_ASIMI_MS = 120000;
const DUMP_ZAMAN_ASIMI_MS = 120000;

// SHA-256('a') sabit bir değerdir: pgcrypto'nun gerçekten çalıştığının kanıtı.
const SHA256_A = 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb';

const ISTEMCI_EXE = new Set([
  'clusterdb',
  'createdb',
  'createuser',
  'dropdb',
  'dropuser',
  'ecpg',
  'oid2name',
  'pgbench',
  'pg_archivecleanup',
  'pg_basebackup',
  'pg_combinebackup',
  'pg_config',
  'pg_createsubscriber',
  'pg_dumpall',
  'pg_receivewal',
  'pg_recvlogical',
  'pg_rewind',
  'pg_test_fsync',
  'pg_test_timing',
  'pg_upgrade',
  'pg_verifybackup',
  'pg_waldump',
  'pg_walsummary',
  'reindexdb',
  'test_cloexec',
  'vacuumdb',
  'vacuumlo',
]);

const CEKIRDEK_EXE = new Set([
  'postgres',
  'pg_ctl',
  'initdb',
  'pg_isready',
  'psql',
  'pg_dump',
  'pg_restore',
  'pg_amcheck',
  'pg_resetwal',
  'pg_controldata',
  'pg_checksums',
]);

const GELISTIRME_KOK_DOSYALARI = new Set(['build-manifest.json', 'source-input.json', 'target-validation.json']);
const LISANS_KOK_DOSYALARI = new Set(['LICENSE', 'COPYRIGHT', 'README.md', 'runtime-dependencies.json']);

function exeAdi(yol) {
  const eslesme = /^bin\/([^/]+)\.exe$/i.exec(yol);
  return eslesme ? eslesme[1].toLowerCase() : null;
}

// Eşleşme sırası kuraldır: ilk eşleşen kazanır.
const KURALLAR = [
  {
    ad: 'python',
    uyar: (y) =>
      /^bin\/(Lib|DLLs)\//.test(y) ||
      /^bin\/python[^/]*\.(dll|exe)$/i.test(y) ||
      /^lib\/[^/]*plpython[^/]*$/i.test(y) ||
      /^share\/extension\/[^/]*plpython[^/]*$/i.test(y),
  },
  {
    ad: 'gelistirme',
    uyar: (y) =>
      y.startsWith('include/') ||
      /^lib\/[^/]+\.(a|lib)$/i.test(y) ||
      /^lib\/(pgxs|pkgconfig)\//.test(y) ||
      GELISTIRME_KOK_DOSYALARI.has(y),
  },
  { ad: 'istemci-araclari', uyar: (y) => ISTEMCI_EXE.has(exeAdi(y) ?? '') },
  {
    ad: 'cekirdek',
    uyar: (y) => CEKIRDEK_EXE.has(exeAdi(y) ?? '') || /^bin\/[^/]+\.dll$/i.test(y),
  },
  { ad: 'uzantilar', uyar: (y) => /^lib\/[^/]+\.dll$/i.test(y) || y.startsWith('share/extension/') },
  { ad: 'lisans', uyar: (y) => y.startsWith('dependency-notices/') || LISANS_KOK_DOSYALARI.has(y) },
  { ad: 'share', uyar: (y) => y.startsWith('share/') },
];

// JSON'daki grup sırası ve ilk kararlar.
const GRUP_SIRASI = [
  { ad: 'cekirdek', karar: 'koru' },
  { ad: 'python', karar: 'kirp' },
  { ad: 'istemci-araclari', karar: 'kirp' },
  { ad: 'gelistirme', karar: 'kirp' },
  { ad: 'uzantilar', karar: 'koru' },
  { ad: 'share', karar: 'koru' },
  { ad: 'lisans', karar: 'koru' },
];

// Doğrulama düşerse sırayla koruya alınacak kırpılmış gruplar. python bu listede YOKTUR.
const DUZELTME_SIRASI = ['istemci-araclari', 'gelistirme'];

const ATIF_DESENI = /\.(mjs|cjs|js|ts|tsx|sql|md|json|html)(?::| satır )\d+/g;

let gizliDeger = null;
try {
  const deger = parolaOku();
  if (deger.length >= 8) gizliDeger = deger;
} catch {
  // parola dosyası yoksa maskelenecek değer de yoktur
}

// Tek satır, gizli değersiz, satır atıfsız, en çok sinir karakter.
function temizMetin(deger, sinir = 240) {
  let metin = String(deger).replace(/\s+/g, ' ').trim();
  if (gizliDeger !== null) metin = metin.split(gizliDeger).join('***');
  for (;;) {
    const onceki = metin;
    metin = metin.replace(ATIF_DESENI, '.$1');
    if (metin === onceki) break;
  }
  return metin.slice(0, sinir);
}

function adim(ad, bilgi = '') {
  console.log(`KIRPMA_ADIM ${ad}${bilgi === '' ? '' : ` ${bilgi}`}`);
}

// --- ölçüm -----------------------------------------------------------------------------------

// Bağımsız yürüyüş: klasör ise içine girilir, değilse boyutu toplanır ve dosya sayılır.
function dosyalariYuru(kok) {
  const sonuc = [];
  const gez = (dizin) => {
    for (const girdi of fs.readdirSync(dizin, { withFileTypes: true })) {
      const tam = path.join(dizin, girdi.name);
      if (girdi.isDirectory()) gez(tam);
      else {
        sonuc.push({ goreli: path.relative(kok, tam).split(path.sep).join('/'), bayt: fs.statSync(tam).size });
      }
    }
  };
  gez(kok);
  sonuc.sort((a, b) => (a.goreli < b.goreli ? -1 : a.goreli > b.goreli ? 1 : 0));
  return sonuc;
}

function bolumle(dosyalar) {
  const gruplar = new Map(GRUP_SIRASI.map((g) => [g.ad, { ...g, bayt: 0, dosya: 0, ornekler: [], dosyalar: [] }]));
  const eslesmeyen = [];
  for (const d of dosyalar) {
    const kural = KURALLAR.find((k) => k.uyar(d.goreli));
    if (!kural) {
      eslesmeyen.push(d.goreli);
      continue;
    }
    const grup = gruplar.get(kural.ad);
    grup.bayt += d.bayt;
    grup.dosya += 1;
    grup.dosyalar.push(d);
    if (grup.ornekler.length < 5) grup.ornekler.push(d.goreli);
  }
  return { gruplar, eslesmeyen };
}

function yorumsuz(metin) {
  return metin.replace(/\/\*[^]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ');
}

// Migration dosyalarında create extension [if not exists] <ad> taraması (salt okuma).
function migrationTara() {
  const adlar = fs.readdirSync(MIGRATION_DIZINI).filter((ad) => ad.endsWith('.sql'));
  const uzantilar = new Set();
  let plpythonDosya = 0;
  for (const ad of adlar) {
    const metin = yorumsuz(fs.readFileSync(path.join(MIGRATION_DIZINI, ad), 'utf8'));
    for (const eslesme of metin.matchAll(/create\s+extension\s+(?:if\s+not\s+exists\s+)?("[^"]+"|[A-Za-z0-9_]+)/gi)) {
      uzantilar.add(eslesme[1].replace(/"/g, '').toLowerCase());
    }
    if (/plpython/i.test(metin)) plpythonDosya += 1;
  }
  return { dosyaSayisi: adlar.length, uzantilar: [...uzantilar].sort(), plpythonDosya };
}

// uzantilar grubundaki, kullanılmayan uzantılara ait dosyaların toplam baytı (başlık yorumundaki tanım).
function kullanilmayanUzantiBayti(uzantilarGrubu, kullanilan) {
  const korunan = new Set([...kullanilan, 'plpgsql', 'pgtap', 'amcheck']);
  const grupYollari = new Map(uzantilarGrubu.dosyalar.map((d) => [d.goreli, d]));
  const uzantiAdi = (yol) => path.posix.basename(yol).split('--')[0].replace(/\.(control|sql)$/, '');
  const kontrolAdlari = new Set();
  for (const yol of grupYollari.keys()) {
    if (yol.startsWith('share/extension/') && yol.endsWith('.control')) kontrolAdlari.add(uzantiAdi(yol));
  }
  const sayilan = new Set();
  for (const yol of grupYollari.keys()) {
    if (!yol.startsWith('share/extension/')) continue;
    const ad = uzantiAdi(yol);
    if (kontrolAdlari.has(ad) && !korunan.has(ad)) sayilan.add(yol);
  }
  // module_pathname ile gösterilen DLL (kontrol dosyaları sürümlü ad taşıyabilir).
  for (const yol of [...grupYollari.keys()]) {
    if (!yol.startsWith('share/extension/') || !yol.endsWith('.control')) continue;
    const ad = uzantiAdi(yol);
    if (korunan.has(ad)) continue;
    const metin = fs.readFileSync(path.join(PG_KOKU, ...yol.split('/')), 'utf8');
    const eslesme = /^\s*module_pathname\s*=\s*'\$libdir\/([^']+)'/m.exec(metin);
    if (!eslesme) continue;
    const dll = `lib/${eslesme[1]}.dll`;
    if (grupYollari.has(dll)) sayilan.add(dll);
  }
  let toplam = 0;
  for (const yol of sayilan) toplam += grupYollari.get(yol).bayt;
  return toplam;
}

const ACIKLAMALAR = {
  cekirdek:
    'Sunucu ve küme kurulumu için gerekli çekirdek: postgres, pg_ctl, initdb, pg_isready, psql, pg_dump, pg_restore, ' +
    "pg_amcheck, pg_resetwal, pg_controldata, pg_checksums ve bin altındaki Python dışı tüm DLL'ler (ICU verisi, " +
    'OpenSSL, libpq, libxml2, ...). Kümeyi kurmak, başlatmak, yedeklemek ve onarmak için asgari araç seti.',
  python: (tarama) =>
    "PL/Python çalışma zamanı: bin/Lib, bin/DLLs, python DLL'leri, python.exe ve plpython uzantı dosyaları. " +
    `Migration taraması: ${tarama.dosyaSayisi} dosyada plpython geçen dosya sayısı ${tarama.plpythonDosya}.`,
  'istemci-araclari':
    'Çekirdek dışı 27 istemci ve bakım aracı (createdb, dropdb, pgbench, pg_upgrade, pg_basebackup, pg_dumpall ...). ' +
    'Sunucunun çalışması, yedek alınması ve onarım için gerekmez.',
  gelistirme:
    "Derleme ve geliştirme dosyaları: include, statik kitaplıklar (.a, .lib), pgxs, pkgconfig ve kök dizindeki " +
    'derleme manifestleri. Çalışma zamanında kullanılmaz.',
  uzantilar: (kullanilmayanBayt, kullanilan) =>
    "lib altındaki DLL'ler (uzantılar, kodlama dönüşümleri, dict_snowball, libpqwalreceiver ...) ve share/extension: " +
    `bu koşuda hepsi KORUNUR. Migration'larda kurulan uzantılar: ${kullanilan.join(', ')}; plpgsql, pgtap ve amcheck de ` +
    `gereklidir. Kullanılmayan uzantıların dosyaları ${kullanilmayanBayt} bayttır (uzantiKullanilmayanBayt; yalnız ` +
    'raporlanır, kodlama dönüşümü DLL\'leri ve dict_snowball gibi altyapı modülleri bu sayıya girmez).',
  share:
    'Sunucunun çalışması için gerekli veri dosyaları: timezone, timezonesets, tsearch_data, postgres.bki, sql ' +
    'betikleri, conf örnekleri ve doc.',
  lisans:
    'Lisans, telif ve bağımlılık bildirimleri (dependency-notices, LICENSE, COPYRIGHT, README.md, ' +
    'runtime-dependencies.json): dağıtımda bulunması gereken yasal içerik.',
};

// --- asgari küme ------------------------------------------------------------------------------

function klasoruSil(klasor) {
  fs.rmSync(klasor, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}

function asgariKopyala(korunacaklar) {
  for (const d of korunacaklar) {
    const yol = d.goreli.split('/');
    const hedef = path.join(ASGARI_KOKU, ...yol);
    fs.mkdirSync(path.dirname(hedef), { recursive: true });
    fs.copyFileSync(path.join(PG_KOKU, ...yol), hedef);
  }
}

function sorgu(sql) {
  const sonuc = psqlKos({ sql, port: DENEME_PORTU, bin: ASGARI_BIN, sessiz: true, zamanAsimiMs: SORGU_ZAMAN_ASIMI_MS });
  if (sonuc.status !== 0) throw new Error(`sorgu başarısız (çıkış ${sonuc.status}): ${temizMetin(sonuc.stderr, 160)}`);
  return sonuc.stdout.trim();
}

// Yalnız KENDİ deneme kümemizi durdurur. Asgari kopya henüz yoksa (ya da yarım kaldıysa) tam ikili
// klasörün pg_ctl aracı kullanılır.
function denemeSunucusunuDurdur() {
  if (!fs.existsSync(path.join(KUME_YOLU, 'PG_VERSION'))) return;
  const bin = fs.existsSync(path.join(ASGARI_BIN, 'pg_ctl.exe')) ? ASGARI_BIN : BIN;
  if (pgCtlDurumu({ kume: KUME_YOLU, bin }).status === 0) {
    sunucuDurdur({ kume: KUME_YOLU, bin, pgCtlGunlugu: PG_CTL_GUNLUGU_YOLU });
  }
}

// Yedi adım sırayla koşar; bir adım düşerse kalanlar koşmaz ve false kalır.
async function dogrulamaKos() {
  const ok = {
    initdbOk: false,
    startOk: false,
    sorguOk: false,
    pgcryptoOk: false,
    pgtapOk: false,
    dumpOk: false,
    stopOk: false,
  };
  let hata = null;
  const adimKos = async (ad, islem) => {
    if (hata !== null) return;
    try {
      ok[ad] = (await islem()) === true;
      if (!ok[ad]) hata = `${ad} beklenen sonucu vermedi`;
    } catch (h) {
      hata = `${ad}: ${temizMetin(h.message, 200)}`;
    }
    adim(ad, `${ok[ad]}`);
  };

  const bin = ASGARI_BIN;
  await adimKos('initdbOk', () => {
    kumeKur({ kume: KUME_YOLU, port: DENEME_PORTU, bin });
    return fs.existsSync(path.join(KUME_YOLU, 'PG_VERSION'));
  });
  await adimKos('startOk', async () => {
    sunucuBaslat({
      kume: KUME_YOLU,
      port: DENEME_PORTU,
      gunluk: SUNUCU_GUNLUGU_YOLU,
      bin,
      pgCtlGunlugu: PG_CTL_GUNLUGU_YOLU,
    });
    return portAcikMi(DENEME_PORTU);
  });
  await adimKos('sorguOk', () => sorgu('select 1') === '1');
  await adimKos('pgcryptoOk', () =>
    sorgu("create extension pgcrypto; select encode(digest('a','sha256'),'hex')").endsWith(SHA256_A),
  );
  await adimKos('pgtapOk', () => /^\d+\.\d+/.test(sorgu('create extension pgtap; select pgtap_version()')));
  await adimKos('dumpOk', () => {
    const sonuc = calistir(
      path.join(bin, 'pg_dump.exe'),
      ['-h', HOST, '-p', String(DENEME_PORTU), '-U', KULLANICI, '-d', VERITABANI, '--no-password', '-f', DUMP_DOSYASI],
      { ortam: { PGPASSWORD: parolaOku() }, zamanAsimiMs: DUMP_ZAMAN_ASIMI_MS },
    );
    if (sonuc.status !== 0) throw new Error(`pg_dump çıkış ${sonuc.status}: ${temizMetin(sonuc.stderr, 120)}`);
    return fs.existsSync(DUMP_DOSYASI) && fs.statSync(DUMP_DOSYASI).size > 0;
  });
  await adimKos('stopOk', () => {
    sunucuDurdur({ kume: KUME_YOLU, bin, pgCtlGunlugu: PG_CTL_GUNLUGU_YOLU });
    return pgCtlDurumu({ kume: KUME_YOLU, bin }).status === 3;
  });
  return { ok, hata };
}

// --- akış -------------------------------------------------------------------------------------

const mb = (bayt) => (bayt / 1048576).toFixed(1);

async function main(argv) {
  const koru = argv.includes('--koru');
  const bilinmeyen = argv.filter((a) => a !== '--koru');
  if (bilinmeyen.length > 0) {
    console.error(`KULLANIM bilinmeyen argüman: ${bilinmeyen[0]}`);
    console.error('Kullanım: node arac/kirpma-olc.mjs [--koru]');
    return 2;
  }
  const bas = Date.now();
  fs.rmSync(OLCUM_YOLU, { force: true });

  // Önceki bir koşudan kalmış deneme kümesi (yalnız KENDİ kümemiz) varsa önce durdurulur.
  if (anaKumeMi(KUME_YOLU)) throw new Error('deneme kümesi yolu ana kümeyle aynı; durduruldu');
  denemeSunucusunuDurdur();
  if (await portAcikMi(DENEME_PORTU)) {
    console.error(`KIRPMA_HATA ${HOST}:${DENEME_PORTU} zaten bağlantı kabul ediyor; deneme başlatılmadı`);
    return 1;
  }

  // 1) Bölümleme (salt okuma).
  const dosyalar = dosyalariYuru(PG_KOKU);
  const toplamBayt = dosyalar.reduce((t, d) => t + d.bayt, 0);
  const { gruplar, eslesmeyen } = bolumle(dosyalar);
  adim('bolumleme', `toplamBayt=${toplamBayt} dosya=${dosyalar.length} eslesmeyen=${eslesmeyen.length}`);
  if (eslesmeyen.length > 0) {
    console.error(`KIRPMA_HATA bölümleme tam değil; eşleşmeyen dosyalar (ilk 5): ${eslesmeyen.slice(0, 5).join(', ')}`);
    return 1;
  }
  const tarama = migrationTara();
  const kullanilmayanBayt = kullanilmayanUzantiBayti(gruplar.get('uzantilar'), tarama.uzantilar);
  adim('migration-tarama', `dosya=${tarama.dosyaSayisi} uzantilar=${tarama.uzantilar.join(',')} plpython=${tarama.plpythonDosya}`);

  // 2) Asgari küme: kopyala ve DENEYSEL doğrula (gerekirse kırpılan bir grup koruya alınır).
  const duzeltmeler = [];
  let denemeSayisi = 0;
  let dogrulama = { ok: {}, hata: null };
  let ilerleme = true;
  while (ilerleme && denemeSayisi < AZAMI_DENEME) {
    denemeSayisi += 1;
    klasoruSil(DENEME_KLASORU);
    fs.mkdirSync(DENEME_KLASORU, { recursive: true });
    const korunacaklar = [...gruplar.values()].filter((g) => g.karar === 'koru').flatMap((g) => g.dosyalar);
    asgariKopyala(korunacaklar);
    adim('deneme', `no=${denemeSayisi} kopyalanan=${korunacaklar.length}`);
    try {
      dogrulama = await dogrulamaKos();
    } finally {
      try {
        denemeSunucusunuDurdur();
      } catch (hata) {
        adim('durdurma-uyarisi', temizMetin(hata.message, 160));
      }
    }
    const tamam = Object.values(dogrulama.ok).every((v) => v === true);
    if (tamam) break;
    const sonraki = DUZELTME_SIRASI.find((ad) => gruplar.get(ad).karar === 'kirp');
    if (sonraki === undefined || denemeSayisi >= AZAMI_DENEME) {
      ilerleme = false;
    } else {
      gruplar.get(sonraki).karar = 'koru';
      duzeltmeler.push(
        temizMetin(`deneme ${denemeSayisi}: ${dogrulama.hata ?? 'doğrulama düştü'}; ${sonraki} grubu koruya alındı (eksik dosya olasılığı)`),
      );
    }
  }

  // 3) Toplamlar ve tutarlılık.
  const grupListesi = GRUP_SIRASI.map(({ ad }) => {
    const g = gruplar.get(ad);
    const aciklama =
      ad === 'python'
        ? ACIKLAMALAR.python(tarama)
        : ad === 'uzantilar'
          ? ACIKLAMALAR.uzantilar(kullanilmayanBayt, tarama.uzantilar)
          : ACIKLAMALAR[ad];
    return { ad, karar: g.karar, bayt: g.bayt, dosya: g.dosya, aciklama: temizMetin(aciklama, 600), ornekler: g.ornekler };
  });
  const asgariBayt = grupListesi.filter((g) => g.karar === 'koru').reduce((t, g) => t + g.bayt, 0);
  const asgariDosya = grupListesi.filter((g) => g.karar === 'koru').reduce((t, g) => t + g.dosya, 0);
  const kirpilabilirBayt = grupListesi.filter((g) => g.karar === 'kirp').reduce((t, g) => t + g.bayt, 0);
  const bolumlemeTam =
    grupListesi.reduce((t, g) => t + g.bayt, 0) === toplamBayt &&
    grupListesi.reduce((t, g) => t + g.dosya, 0) === dosyalar.length &&
    asgariBayt + kirpilabilirBayt === toplamBayt;

  // Kaynak klasör değişmedi mi? (bağımsız ikinci yürüyüş)
  const ikinci = dosyalariYuru(PG_KOKU);
  const kaynakAyni =
    ikinci.length === dosyalar.length && ikinci.reduce((t, d) => t + d.bayt, 0) === toplamBayt;
  adim('kaynak', `degismedi=${kaynakAyni}`);

  // 4) Temizlik.
  let denemeKlasoruSilindi = false;
  if (!koru) {
    try {
      denemeSunucusunuDurdur();
      klasoruSil(DENEME_KLASORU);
    } catch (hata) {
      adim('temizlik-uyarisi', temizMetin(hata.message, 160));
    }
    denemeKlasoruSilindi = !fs.existsSync(DENEME_KLASORU);
  }

  const dogrulamaTamam = Object.values(dogrulama.ok).length === 7 && Object.values(dogrulama.ok).every((v) => v === true);
  const temizlikTamam = koru ? true : denemeKlasoruSilindi;
  const rapor = {
    kok: '.bin/postgresql',
    toplamBayt,
    dosyaSayisi: dosyalar.length,
    gruplar: grupListesi,
    kirpilabilirBayt,
    uzantiKullanilmayanBayt: kullanilmayanBayt,
    kullanilanUzantilar: tarama.uzantilar,
    asgari: {
      bayt: asgariBayt,
      dosya: asgariDosya,
      denemeSayisi,
      dogrulama: dogrulama.ok,
      duzeltmeler,
    },
    temizlik: { denemeKlasoruSilindi },
    sureMs: Date.now() - bas,
  };
  if (!dogrulamaTamam && dogrulama.hata) rapor.asgari.sonHata = temizMetin(dogrulama.hata, 240);
  olcumYaz(rapor, OLCUM_ADI);

  console.log(
    `KIRPMA_OK toplamMB=${mb(toplamBayt)} kirpilabilirMB=${mb(kirpilabilirBayt)} asgariMB=${mb(asgariBayt)} ` +
      `dogrulama=${dogrulamaTamam ? 1 : 0}`,
  );
  return bolumlemeTam && kaynakAyni && dogrulamaTamam && temizlikTamam ? 0 : 1;
}

if (import.meta.main) {
  main(process.argv.slice(2)).then(
    (kod) => {
      process.exitCode = kod;
    },
    (hata) => {
      console.error(`KIRPMA_HATA ${temizMetin(hata.message ?? hata, 300)}`);
      process.exitCode = 1;
    },
  );
}
