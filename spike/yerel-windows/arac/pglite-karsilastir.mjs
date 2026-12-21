// PGlite (WASM PostgreSQL) karşılaştırması (deneme D4c, deneme kapısı DK-12, K-YW-21): gömülü
// PostgreSQL 17 yerine WASM PGlite kullanılsaydı projenin 267 migration'ı, tohumu, RLS davranışı ve
// 148 pgTAP dosyası çalışır mıydı; açılış süresi, bellek ve disk ne olurdu? Araç YALNIZ ÖLÇER, eşik
// Fable'ındır (pgtap-kos ilkesi): düşen migration ya da test BAŞARISIZLIK DEĞİL ölçümdür ve çıkış
// kodunu etkilemez.
//
//   node arac/pglite-karsilastir.mjs [--pgtap yok] [--koru]
//   (depo kökünden: node spike/yerel-windows/arac/pglite-karsilastir.mjs; yollar dosyanın yerinden bulunur)
//
//   --pgtap yok   pgTAP uzantısı yüklenmez ve test dosyaları koşulmaz (geliştirme koşusu; ölçümde pgtap: null)
//   --koru        veri/pglite ve veri/pglite-uzanti iş bitince SİLİNMEZ (varsayılan: silinir)
//
// Dokuz aşama: (1) API ve uzantı paketleri (Windows tar.exe), (2) soğuk açılış, (3) taklit katmanı
// (taklit/00-05), (4) 267 migration, (5) tohum, (6) dev paritesi (dört katalog sorgusu), (7) RLS / rol
// davranışı (aynı SQL PGlite'ta ve ana kümede), (8) pgTAP, (9) sıcak açılış, boyut ve temizlik.
//
// Ana kümeye (127.0.0.1:54401, Fable'ın) YALNIZ salt-okuma sorgu gider: dört parite sorgusu ve altı RLS
// sorgusu (RLS sorguları begin ... rollback içindedir). PGlite süreç içidir; verisi yalnız veri/pglite
// altındadır. Taklit dosyalarındaki yer tutucular (AUTHENTICATOR_PAROLA, JWT_GIZLI) YALNIZ bellekte
// doldurulur; üç gizli dosya OKUNUR, yoksa araç hata verir (üretilmez).
//
// Oturum durumu: PGlite TEK oturumdur, gömülü yol (psql) her dosyayı AYRI oturumda koşar. Taklit
// dökümleri (03, 03b) oturum ayarları taşır (search_path, row_security, check_function_bodies,
// client_min_messages ...); sıfırlanmazsa sonraki migration'lar boş search_path ve kapalı
// row_security ile koşardı. Bu yüzden HER dosyadan ve sorgudan sonra rollback, reset all, reset role
// koşar ve 00 / 01 dosyalarından AYIKLANAN oturum ayarları yeniden uygulanır (alter role / alter
// database ... set ayarları açık oturuma yansımaz). Ayarların yalnız ADLARI ölçüme yazılır.
//
// Çıktı: olcum/d4-pglite.json (baştan yazılır). stdout'a yalnız iki satır gider (ilerleme stderr'e):
//   PGLITE_GIZLI_TARAMA sizinti=<n>
//   PGLITE_OK migration=<uygulanan>/267 tohum=<0|1> parite=<0|1> rls=<0|1> pgtap=<geçen>/<plan>|yok baslatmaMs=<soğuk>
// Çıkış kodu 0 = ölçüm akışının dokuz aşaması koşuldu VE JSON yazıldı VE gizli sızıntı 0; 1 = aracın
// kendi hatası (ana küme erişilemez, gizli dosya yok, PGlite açılamadı, yakalanmayan istisna; mümkünse
// JSON tamamlandi: false ile yazılır). JSON'a ve stdout'a giden her metin tek satır, maskeli,
// atıfsız (dosya adı + iki nokta ya da `satır` + sayı) ve kısadır.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { olcumYaz } from './olcum.mjs';
import { KOK, PAROLA_DOSYASI, VERI, klasorBoyutu, psqlKos } from './pg-ortak.mjs';
import { maskele } from './postgrest.mjs';

// PGlite ve bağımlılıkları stdout'a bir şey yazarsa son satır kuralı bozulmasın: her şey stderr'e gider.
console.log = (...argumanlar) => console.error(...argumanlar);

const DEPO = path.resolve(KOK, '..', '..');
const MIGRATION_DIZINI = path.join(DEPO, 'supabase', 'migrations');
const TOHUM_DOSYASI = path.join(DEPO, 'supabase', 'seed.sql');
const TEST_DIZINI = path.join(DEPO, 'supabase', 'tests', 'database');
const TAKLIT_DIZINI = path.join(KOK, 'taklit');
const UZANTI_KAYNAGI = path.join(KOK, '.bin', 'postgresql', 'share', 'extension');
const PGLITE_PAKETI = path.join(KOK, 'node_modules', '@electric-sql', 'pglite');
const PGLITE_VERI = path.join(VERI, 'pglite');
const UZANTI_DIZINI = path.join(VERI, 'pglite-uzanti');
const D2_OLCUMU = path.join(KOK, 'olcum', 'd2-veritabani.json');
const OLCUM_ADI = 'd4-pglite.json';
const OLCUM_YOLU = path.join(KOK, 'olcum', OLCUM_ADI);
const AUTHENTICATOR_PAROLA_DOSYASI = path.join(VERI, '.parola-authenticator');
const JWT_GIZLI_DOSYASI = path.join(VERI, '.jwt-gizli');
const TAR_EXE = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');

const MIGRATION_AD_DESENI = /^(\d{14})_(.+)\.sql$/;
const PG_CRON_SATIRI = /^create extension if not exists pg_cron;/gm;
const YER_TUTUCU_DESENI = /\$\{([A-Z_]+)\}/g;
const ATIF_DESENI = /\.(mjs|cjs|js|ts|tsx|sql|md|json|html)(?::| satır )\d+/g;
const JETON_DESENI = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;
// TAP satırları (arac/pgtap-kos.mjs ile aynı tanım). Plan sayısı ikinci sayıdır (1..N).
const PLAN_DESENI = /^(\d+)\.\.(\d+)$/;
const OK_DESENI = /^ok (\d+)(?: - (.*))?$/;
const NOT_OK_DESENI = /^not ok (\d+)(?: - (.*))?$/;

const ISLEM_ZAMAN_ASIMI_MS = 600000;
const ACILIS_ZAMAN_ASIMI_MS = 180000;
const PGTAP_TOPLAM_SINIRI_MS = 20 * 60 * 1000;
const HATA_SINIRI = 200;
const METIN_SINIRI = 300;
const BASARISIZ_SINIRI = 5;
const ARDISIK_OLU_SINIRI = 3;

// Bir dosya adından PGlite uzantısı ve ayrı birkaç ayar için kaynak dosya listeleri (UZANTI_KAYNAGI içinde).
const PG_CRON_DOSYALARI = [
  path.join(TAKLIT_DIZINI, '02-pg_cron', 'pg_cron.control'),
  path.join(TAKLIT_DIZINI, '02-pg_cron', 'pg_cron--1.6.4.sql'),
];
const PGTAP_DOSYALARI = ['pgtap.control', 'pgtap--1.3.3.control', 'pgtap--1.3.3.sql'].map((ad) => path.join(UZANTI_KAYNAGI, ad));

// Veri değişmezliği tabanı (gömülüde `3 3 2 4 2`): tohum sonrası ve pgTAP sonrası aynı sayım.
const SAYIM_SQL =
  "select (select count(*) from public.children)||' '||(select count(*) from public.invoices)||' '||(select count(*) from public.classes)||' '||(select count(*) from auth.users)||' '||(select count(*) from public.announcement_templates)";

// arac/goc.mjs parite bölümünden BİREBİR kopya (goc.mjs dışa aktarım vermez, içe aktarılmaz).
const KUME_SORGULARI = {
  tablolar:
    `select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace ` +
    `where n.nspname = 'public' and c.relkind = 'r'`,
  islevler:
    `select p.proname::text || '(' || pg_get_function_identity_arguments(p.oid) || ')' ` +
    `from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`,
  politikalar:
    `select schemaname::text || '.' || tablename::text || '.' || policyname::text ` +
    `from pg_policies where schemaname in ('public', 'storage')`,
  tetikleyiciler:
    `select n.nspname::text || '.' || c.relname::text || '.' || t.tgname::text from pg_trigger t ` +
    `join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace ` +
    `where not t.tgisinternal and n.nspname in ('public', 'auth', 'storage')`,
};

// Tek JSON değeri döndüren küme sorgusu (goc.mjs kumeSorgusuSar ile aynı).
function kumeSorgusuSar(altSorgu) {
  return `select coalesce(jsonb_agg(v order by v collate "C"), '[]'::jsonb) from (${altSorgu}) q(v)`;
}

// RLS karşılaştırması: tohumdaki iki kullanıcı (owner ve veli) ve anon.
const KULLANICILAR = {
  owner: {
    rol: 'authenticated',
    claims: '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated","email":"demo-mudur@ornek.local"}',
  },
  veli: {
    rol: 'authenticated',
    claims: '{"sub":"90000000-0000-0000-0000-000000000003","role":"authenticated","email":"demo-veli@ornek.local"}',
  },
  anon: { rol: 'anon', claims: '{"role":"anon"}' },
};
const RLS_SORGULARI = [
  { ad: 'owner_children', kullanici: 'owner', sql: 'select count(*)::text from public.children' },
  { ad: 'veli_children', kullanici: 'veli', sql: 'select count(*)::text from public.children' },
  { ad: 'anon_children', kullanici: 'anon', sql: 'select count(*)::text from public.children' },
  { ad: 'owner_current_org_ids', kullanici: 'owner', sql: 'select count(*)::text from public.current_org_ids()' },
  { ad: 'owner_v_dashboard_stats', kullanici: 'owner', sql: 'select count(*)::text from public.v_dashboard_stats' },
  { ad: 'owner_auth_uid', kullanici: 'owner', sql: 'select auth.uid()::text' },
];

// --- yardımcılar ----------------------------------------------------------------------------

const ilerleme = (metin) => console.error(`PGLITE_ADIM ${metin}`);
const ms = (deger) => Math.round(deger);
const mb = (bayt) => Math.round((bayt / 1048576) * 10) / 10;

// JSON'a ve stdout'a giden her metin buradan geçer: tek satır, gizli değerler ve jetonlar ***, atıfsız
// (iki sayılı bir atıf tek geçişte tek sayılıya iner, ikinci geçiş onu da siler), kısa.
// Sıra: maskele, kes, atıfı kırp.
function temiz(metin, sinir = METIN_SINIRI) {
  let sonuc = String(metin ?? '').replace(/\r/g, '').split('\n')[0];
  sonuc = maskele(sonuc).replace(JETON_DESENI, '***').slice(0, sinir);
  let onceki;
  do {
    onceki = sonuc;
    sonuc = sonuc.replace(ATIF_DESENI, '.$1');
  } while (sonuc !== onceki);
  return sonuc;
}

function dosyaMetni(yol) {
  return fs.readFileSync(yol, 'utf8').replace(/^﻿/, '');
}

function gizliOku(yol) {
  const deger = dosyaMetni(yol).trim();
  if (deger === '') throw new Error(`gizli dosya boş: ${path.basename(yol)}`);
  return deger;
}

function dosyaSay(klasor) {
  let sayi = 0;
  const gez = (dizin) => {
    for (const girdi of fs.readdirSync(dizin, { withFileTypes: true })) {
      if (girdi.isDirectory()) gez(path.join(dizin, girdi.name));
      else if (girdi.isFile()) sayi += 1;
    }
  };
  gez(klasor);
  return sayi;
}

function klasoruSil(yol) {
  fs.rmSync(yol, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

function zamanAsimli(vaat, sureMs, etiket) {
  let zamanlayici;
  const asim = new Promise((_coz, reddet) => {
    zamanlayici = setTimeout(() => reddet(new Error(`${etiket}: ${sureMs / 1000} sn içinde bitmedi (zaman aşımı)`)), sureMs);
  });
  return Promise.race([vaat, asim]).finally(() => clearTimeout(zamanlayici));
}

function argumanlariCoz(argumanlar) {
  const secenek = { pgtap: true, koru: false };
  for (let i = 0; i < argumanlar.length; i += 1) {
    if (argumanlar[i] === '--koru') secenek.koru = true;
    else if (argumanlar[i] === '--pgtap' && argumanlar[i + 1] === 'yok') {
      secenek.pgtap = false;
      i += 1;
    } else return null;
  }
  return secenek;
}

// --- PGlite sarmalayıcıları -----------------------------------------------------------------

// Tek ifade iptal edilemez: zaman aşımından sonra örnek yanıt vermez sayılır ve sonraki çağrılar hemen düşer.
const durum = { olu: false, oturumAyarlari: [], yontem: 'exec' };

async function sqlKos(pg, sql, secenek = {}) {
  if (durum.olu) throw new Error('PGlite önceki bir zaman aşımından sonra yanıt vermiyor');
  try {
    return await zamanAsimli(pg.exec(sql, secenek), ISLEM_ZAMAN_ASIMI_MS, 'exec');
  } catch (hata) {
    if (/zaman aşımı\)?$/.test(String(hata?.message ?? ''))) durum.olu = true;
    throw hata;
  }
}

// Her dosyadan / sorgudan sonra: açık ya da bozuk işlemi geri al, tüm ayarları ve rolü sıfırla, 00 / 01
// dosyalarından ayıklanan oturum ayarlarını yeniden uygula. İşlem yokken rollback yalnız uyarı verir.
async function oturumuSifirla(pg) {
  if (durum.olu) return;
  for (const sql of ['rollback', 'reset all; reset role;']) {
    try {
      await sqlKos(pg, sql);
    } catch {
      // Sıfırlama sürer: hata ilerleyen çağrıda yine görünür.
    }
  }
  if (durum.oturumAyarlari.length > 0) {
    try {
      await sqlKos(pg, durum.oturumAyarlari.map((ayar) => ayar.sql).join('\n'));
    } catch {
      // Ayar uygulanamadıysa sonraki dosyanın sonucu bunu zaten gösterir.
    }
  }
}

// Bir SQL metnini PGlite'ta koşar; hata FIRLATMAZ. islem true ise pg.transaction (API varsa) ile tek işlemde
// (psql --single-transaction karşılığı), false ise düz exec (dosya kendi begin / rollback'ini taşır).
async function dosyaKos(pg, metin, islem) {
  const bas = performance.now();
  let sonuclar = [];
  let hata = null;
  try {
    if (islem && durum.yontem === 'transaction') {
      if (durum.olu) throw new Error('PGlite önceki bir zaman aşımından sonra yanıt vermiyor');
      sonuclar = await zamanAsimli(pg.transaction(async (tx) => tx.exec(metin, { rowMode: 'array' })), ISLEM_ZAMAN_ASIMI_MS, 'transaction');
    } else {
      sonuclar = await sqlKos(pg, metin, { rowMode: 'array' });
    }
  } catch (h) {
    if (/zaman aşımı\)?$/.test(String(h?.message ?? ''))) durum.olu = true;
    hata = temiz(h?.message ?? h, HATA_SINIRI);
  }
  const sure = ms(performance.now() - bas);
  await oturumuSifirla(pg);
  return { ok: hata === null, hata, ms: sure, sonuclar: hata === null ? sonuclar : [] };
}

// Tek değer döndüren sorgu (son satır taşıyan sonuç kümesinin ilk değeri).
function ilkDeger(sonuclar) {
  const son = [...sonuclar].reverse().find((sonuc) => Array.isArray(sonuc.rows) && sonuc.rows.length > 0);
  return son === undefined ? null : son.rows[0][0];
}

async function sorguDegeri(pg, sql) {
  const sonuclar = await sqlKos(pg, sql, { rowMode: 'array' });
  return ilkDeger(sonuclar);
}

// --- ana küme (salt-okuma) ------------------------------------------------------------------

function anaKumeKos(sql) {
  const sonuc = psqlKos({ sql, sessiz: true, zamanAsimiMs: 60000 });
  if (sonuc.status !== 0) {
    const ilkHata = sonuc.stderr.split('\n').find((satir) => /ERROR:/.test(satir));
    const ileti = (ilkHata ?? sonuc.stderr.split('\n')[0] ?? '').replace(/^.*?ERROR:\s+/, '');
    return { ok: false, deger: `hata:${temiz(ileti, HATA_SINIRI)}` };
  }
  const satirlar = sonuc.stdout.split('\n').filter((satir) => satir.trim() !== '');
  return { ok: true, deger: satirlar[satirlar.length - 1] ?? '' };
}

// --- aşama 1: uzantı paketleri --------------------------------------------------------------

function tarKos(argumanlar, cwd) {
  const sonuc = spawnSync(TAR_EXE, argumanlar, { cwd, encoding: 'utf8', timeout: 60000, windowsHide: true });
  if (sonuc.error || sonuc.status !== 0) {
    throw new Error(`tar.exe başarısız: ${temiz(sonuc.error?.message ?? sonuc.stderr ?? sonuc.status, HATA_SINIRI)}`);
  }
  return sonuc.stdout.split('\n').map((satir) => satir.replace(/\r$/, '')).filter((satir) => satir !== '');
}

// PGlite'ın paketli uzantılarıyla AYNI göreli düzen (share/postgresql/extension/<dosya>; ölçüldü) ve ustar
// biçimi: PGlite'ın tar okuyucusu `.` ile başlayan adları atlar, bu yüzden `./` öneki konmaz ve yalnız
// DOSYA girdileri yazılır. Paket veri/pglite-uzanti/<ad>.tar.gz dosyasıdır.
function paketUret(ad, kaynaklar) {
  const hazirlama = path.join(UZANTI_DIZINI, ad);
  const hedef = path.join(hazirlama, 'share', 'postgresql', 'extension');
  fs.mkdirSync(hedef, { recursive: true });
  const goreli = kaynaklar.map((kaynak) => {
    const dosyaAdi = path.basename(kaynak);
    fs.copyFileSync(kaynak, path.join(hedef, dosyaAdi));
    return `share/postgresql/extension/${dosyaAdi}`;
  });
  tarKos(['--format', 'ustar', '-czf', `../${ad}.tar.gz`, ...goreli], hazirlama);
  const liste = tarKos(['-tzf', `${ad}.tar.gz`], UZANTI_DIZINI);
  ilerleme(`paket ${ad}.tar.gz: ${liste.join(', ')}`);
  return { yol: path.join(UZANTI_DIZINI, `${ad}.tar.gz`), liste };
}

function ozelUzanti(ad, paketYolu) {
  return { name: ad, setup: async () => ({ bundlePath: pathToFileURL(paketYolu) }) };
}

// --- aşama 2: açılış ------------------------------------------------------------------------

async function pgAc(uzantilar) {
  const bas = performance.now();
  const pg = await zamanAsimli(PGlite.create({ dataDir: PGLITE_VERI, extensions: uzantilar }), ACILIS_ZAMAN_ASIMI_MS, 'PGlite.create');
  await zamanAsimli(pg.waitReady, ACILIS_ZAMAN_ASIMI_MS, 'waitReady');
  return { pg, ms: ms(performance.now() - bas) };
}

// --- aşama 3: taklit katmanı ----------------------------------------------------------------

function yerTutucuDoldur(metin, degerler) {
  return metin.replace(YER_TUTUCU_DESENI, (_eslesme, ad) => {
    if (!Object.hasOwn(degerler, ad)) throw new Error(`Bilinmeyen yer tutucu: ${ad}`);
    return degerler[ad];
  });
}

// Oturum ayarları dosyalardan AYIKLANIR (sabit yazılmaz). Rol düzeyi search_path veritabanı düzeyindekini
// ezdiği için yalnız rol düzeyi alınır; veritabanı düzeyi search_path atlanır.
function oturumAyarlariniAyikla(roller, semalar) {
  const ayarlar = [];
  const aramaYolu = /^alter role postgres set search_path = (.+);\s*$/m.exec(roller);
  if (aramaYolu) ayarlar.push({ ad: 'search_path', sql: `set search_path = ${aramaYolu[1]};` });
  for (const eslesme of semalar.matchAll(/^alter database postgres set ([\w.]+) = (.+);\s*$/gm)) {
    if (eslesme[1] === 'search_path') continue;
    ayarlar.push({ ad: eslesme[1], sql: `set ${eslesme[1]} = ${eslesme[2]};` });
  }
  return ayarlar;
}

async function taklitKur(pg, parca, degerler) {
  const dosyalar = [];
  const kaydet = (ad, sonuc) => dosyalar.push({ ad, ok: sonuc.ok, hata: sonuc.hata });
  let roller = '';
  let semalar = '';

  roller = dosyaMetni(path.join(TAKLIT_DIZINI, '00-roller.sql'));
  kaydet('00-roller.sql', await dosyaKos(pg, yerTutucuDoldur(roller, degerler), true));

  semalar = yerTutucuDoldur(dosyaMetni(path.join(TAKLIT_DIZINI, '01-semalar.sql')), degerler);
  const semaSonucu = await dosyaKos(pg, semalar, true);
  kaydet('01-semalar.sql', semaSonucu);
  if (semaSonucu.ok) {
    // 01 başarıyla koştuktan SONRA devreye girer; açık oturuma da hemen uygulanır.
    durum.oturumAyarlari = oturumAyarlariniAyikla(roller, semalar);
    parca.taklit.oturumAyarlari = durum.oturumAyarlari.map((ayar) => ayar.ad);
    await oturumuSifirla(pg);
  }

  // 02: paket yolunda migration'lar `create extension` ile kurar (gömülüdeki gibi); yedek yolda SQL doğrudan koşar.
  if (parca.taklit.pgCron === 'sql') {
    kaydet('02-pg_cron', await dosyaKos(pg, dosyaMetni(PG_CRON_DOSYALARI[1]), true));
  } else {
    const mevcut = await sorguDegeri(pg, "select count(*)::int from pg_available_extensions where name = 'pg_cron'");
    kaydet('02-pg_cron', { ok: mevcut === 1, hata: mevcut === 1 ? null : 'pg_cron uzantı paketi kullanılabilir değil' });
  }

  for (const ad of ['03-auth-storage.sql', '03b-realtime.sql', '04-sahiplik.sql', '05-acl.sql']) {
    ilerleme(`taklit ${ad}`);
    kaydet(ad, await dosyaKos(pg, dosyaMetni(path.join(TAKLIT_DIZINI, ad)), true));
  }

  if (parca.taklit.pgtapYukleme === 'paket') {
    kaydet('pgtap', await dosyaKos(pg, 'create extension if not exists pgtap with schema extensions', true));
  } else if (parca.taklit.pgtapYukleme === 'sql') {
    kaydet('pgtap', await dosyaKos(pg, `set local search_path = extensions;\n${dosyaMetni(PGTAP_DOSYALARI[2])}`, true));
  }
  parca.taklit.dosyalar = dosyalar;
}

// --- aşama 4-5: migration ve tohum ----------------------------------------------------------

async function migrationlariUygula(pg, parca) {
  const adlar = fs.readdirSync(MIGRATION_DIZINI).filter((ad) => ad.endsWith('.sql')).sort();
  const sureler = [];
  const basarisiz = [];
  let pgCronDegisen = 0;
  const bas = performance.now();
  for (const ad of adlar) {
    const eslesme = MIGRATION_AD_DESENI.exec(ad);
    if (!eslesme) throw new Error(`Migration dosya adı <14 haneli sürüm>_<ad>.sql biçiminde değil: ${ad}`);
    let metin = dosyaMetni(path.join(MIGRATION_DIZINI, ad));
    if (parca.taklit.pgCron === 'sql') {
      metin = metin.replace(PG_CRON_SATIRI, () => {
        pgCronDegisen += 1;
        return 'select 1;';
      });
    }
    const sonuc = await dosyaKos(pg, metin, true);
    if (!sonuc.ok) {
      basarisiz.push({ dosya: ad, hata: sonuc.hata });
      continue;
    }
    try {
      await sqlKos(
        pg,
        `insert into supabase_migrations.schema_migrations (version, name) values ('${eslesme[1]}', '${eslesme[2].replaceAll("'", "''")}')`,
      );
    } catch (hata) {
      basarisiz.push({ dosya: ad, hata: temiz(`kayıt yazılamadı: ${hata?.message ?? hata}`, HATA_SINIRI) });
      continue;
    }
    sureler.push({ dosya: ad, ms: sonuc.ms });
    if ((sureler.length + basarisiz.length) % 25 === 0) ilerleme(`migration ${sureler.length + basarisiz.length}/${adlar.length} (uygulanan ${sureler.length}, düşen ${basarisiz.length})`);
  }
  Object.assign(parca.migration, {
    toplam: adlar.length,
    uygulanan: sureler.length,
    basarisiz,
    toplamMs: ms(performance.now() - bas),
    enYavas: [...sureler].sort((a, b) => b.ms - a.ms).slice(0, 5),
  });
  if (parca.taklit.pgCron === 'sql') parca.taklit.pgCronDegisenSatir = pgCronDegisen;
}

async function tohumuUygula(pg, parca) {
  const sonuc = await dosyaKos(pg, dosyaMetni(TOHUM_DOSYASI), true);
  parca.tohum = { ok: sonuc.ok, hata: sonuc.hata, sureMs: sonuc.ms };
}

async function sayimOku(pg) {
  try {
    return String(await sorguDegeri(pg, SAYIM_SQL));
  } catch (hata) {
    await oturumuSifirla(pg);
    return `hata:${temiz(hata?.message ?? hata, HATA_SINIRI)}`;
  }
}

// --- aşama 6: parite ------------------------------------------------------------------------

function fark(a, b) {
  const kume = new Set(b);
  return a.filter((oge) => !kume.has(oge));
}

async function pariteyiOlc(pg, parca) {
  let d2 = null;
  try {
    d2 = JSON.parse(dosyaMetni(D2_OLCUMU));
  } catch {
    d2 = null;
  }
  const parite = {};
  for (const [ad, altSorgu] of Object.entries(KUME_SORGULARI)) {
    const sql = kumeSorgusuSar(altSorgu);
    const ana = anaKumeKos(sql);
    if (!ana.ok) throw new Error(`parite ${ad}: ana küme sorgusu düştü: ${ana.deger}`);
    const canli = JSON.parse(ana.deger);
    let pglite = [];
    try {
      const ham = (await sorguDegeri(pg, sql)) ?? [];
      pglite = typeof ham === 'string' ? JSON.parse(ham) : ham;
    } catch (hata) {
      await oturumuSifirla(pg);
      ilerleme(`parite ${ad}: PGlite sorgusu düştü: ${temiz(hata?.message ?? hata, HATA_SINIRI)}`);
    }
    const gomulu = d2?.parite?.[ad]?.gomulu ?? null;
    const yalnizGomulu = fark(canli, pglite);
    const yalnizPglite = fark(pglite, canli);
    parite[ad] = {
      gomulu,
      pglite: pglite.length,
      esit: yalnizGomulu.length === 0 && yalnizPglite.length === 0,
      yalnizGomulu: yalnizGomulu.slice(0, 20).map((oge) => temiz(oge, 120)),
      yalnizPglite: yalnizPglite.slice(0, 20).map((oge) => temiz(oge, 120)),
    };
    if (gomulu !== canli.length) parite[ad].gomuluCanli = canli.length;
  }
  parca.parite = parite;
}

// --- aşama 7: RLS / rol ---------------------------------------------------------------------

function rlsSql(kullanici, sorgu) {
  const k = KULLANICILAR[kullanici];
  return `begin; set local role ${k.rol}; select set_config('request.jwt.claims', '${k.claims}', true); ${sorgu}; rollback;`;
}

async function rlsOlc(pg, parca) {
  const sorgular = [];
  for (const { ad, kullanici, sql } of RLS_SORGULARI) {
    const tam = rlsSql(kullanici, sql);
    const ana = anaKumeKos(tam).deger;
    let pglite;
    try {
      const sonuclar = await sqlKos(pg, tam, { rowMode: 'array' });
      pglite = String(ilkDeger(sonuclar));
    } catch (hata) {
      pglite = `hata:${temiz(String(hata?.message ?? hata).split('\n')[0], HATA_SINIRI)}`;
    }
    await oturumuSifirla(pg);
    sorgular.push({ ad, pg: ana, pglite, esit: ana === pglite });
  }
  parca.rls = { sorgular, esit: sorgular.every((sorgu) => sorgu.esit) };
}

// --- aşama 8: pgTAP -------------------------------------------------------------------------

// Her sonuç satırındaki metin değerleri satırlara bölünür (ok() başarısızlıkta tanı satırını aynı değere ekler).
function tapSay(sonuclar) {
  let plan = null;
  let ok = 0;
  let notOk = 0;
  const basarisizlar = [];
  for (const sonuc of sonuclar) {
    for (const satir of sonuc.rows) {
      for (const deger of satir) {
        if (typeof deger !== 'string') continue;
        for (const ham of deger.split('\n')) {
          const duz = ham.endsWith('\r') ? ham.slice(0, -1) : ham;
          let es = PLAN_DESENI.exec(duz);
          if (es) {
            if (plan === null) plan = Number(es[2]);
            continue;
          }
          if (OK_DESENI.test(duz)) {
            ok += 1;
            continue;
          }
          es = NOT_OK_DESENI.exec(duz);
          if (es) {
            notOk += 1;
            basarisizlar.push(temiz(es[2] ?? '', HATA_SINIRI));
          }
        }
      }
    }
  }
  return { plan, ok, notOk, basarisizlar };
}

async function pgtapKos(pg, parca, tohumSayimi) {
  const adlar = fs.readdirSync(TEST_DIZINI).filter((ad) => ad.endsWith('.sql')).sort();
  const kirilan = [];
  const basarisizlar = [];
  let toplamIddia = 0;
  let gecenIddia = 0;
  let basarisizIddia = 0;
  let planToplami = 0;
  let isledi = 0;
  let ardisikOlu = 0;
  const bas = performance.now();
  for (const ad of adlar) {
    if (performance.now() - bas > PGTAP_TOPLAM_SINIRI_MS || ardisikOlu >= ARDISIK_OLU_SINIRI || durum.olu) break;
    const sonuc = await dosyaKos(pg, dosyaMetni(path.join(TEST_DIZINI, ad)), false);
    isledi += 1;
    const tap = tapSay(sonuc.sonuclar);
    toplamIddia += tap.ok + tap.notOk;
    gecenIddia += tap.ok;
    basarisizIddia += tap.notOk;
    planToplami += tap.plan ?? 0;
    const kirildi = !sonuc.ok || tap.plan === null || tap.ok + tap.notOk !== tap.plan;
    if (kirildi) kirilan.push(ad);
    if (tap.notOk > 0 && basarisizlar.length < BASARISIZ_SINIRI) {
      basarisizlar.push({ dosya: ad, aciklama: tap.basarisizlar[0] ?? '', sayi: tap.notOk });
    }
    // Örnek ölü sayılırsa (WASM çökmesi vb.) arka arkaya düşen dosyalarda koşu kesilir.
    ardisikOlu = !sonuc.ok && /Aborted|RuntimeError|unreachable|out of bounds|yanıt vermiyor|closed/i.test(sonuc.hata ?? '') ? ardisikOlu + 1 : 0;
    if (isledi % 10 === 0) ilerleme(`pgTAP ${isledi}/${adlar.length} dosya (kırık ${kirilan.length}, geçen ${gecenIddia}/${planToplami})`);
  }
  const sonrakiSayim = await sayimOku(pg);
  parca.pgtap = {
    toplamDosya: isledi,
    kirilanDosya: kirilan,
    toplamIddia,
    gecenIddia,
    basarisizIddia,
    planToplami,
    sureMs: ms(performance.now() - bas),
    tamamlandi: isledi === adlar.length,
    kalanDosya: adlar.length - isledi,
    veriDegisti: sonrakiSayim !== tohumSayimi,
    basarisizlar,
  };
}

// --- ana akış -------------------------------------------------------------------------------

function gizliSizintiSay(parca, satirlar) {
  const aranan = [PAROLA_DOSYASI, AUTHENTICATOR_PAROLA_DOSYASI, JWT_GIZLI_DOSYASI]
    .map((yol) => {
      try {
        return dosyaMetni(yol).trim();
      } catch {
        return null;
      }
    })
    .filter((deger) => typeof deger === 'string' && deger.length >= 12)
    .map((deger) => deger.slice(0, 12));
  const metin = `${JSON.stringify(parca)}\n${satirlar.join('\n')}`;
  let sayi = 0;
  for (const deger of aranan) sayi += metin.split(deger).length - 1;
  return sayi;
}

function ozetSatiri(parca) {
  const p = parca.pgtap;
  const pgtap = p === null || p === undefined ? 'yok' : `${p.gecenIddia}/${p.planToplami}`;
  return `PGLITE_OK migration=${parca.migration?.uygulanan ?? 0}/${parca.migration?.toplam ?? 267} tohum=${parca.tohum?.ok ? 1 : 0} parite=${parca.bayraklar?.parite ? 1 : 0} rls=${parca.bayraklar?.rls ? 1 : 0} pgtap=${pgtap} baslatmaMs=${parca.baslatma?.sogukMs ?? 0}`;
}

async function calistir(secenek) {
  const baslangic = performance.now();
  const hatalar = [];
  const asamalar = [];
  const parca = {
    surum: { pglite: null, postgres: null, node: process.version },
    paket: { bayt: 0, dosya: 0 },
    baslatma: { sogukMs: null, sicakMs: null, bellekRssMB: null },
    taklit: { dosyalar: [], pgCron: 'paket', pgtapYukleme: secenek.pgtap ? 'paket' : 'yok', oturumAyarlari: [] },
    migration: { toplam: 0, uygulanan: 0, basarisiz: [], toplamMs: 0, enYavas: [], tekIslem: null, yontem: 'exec' },
    tohum: { ok: false, hata: null, sureMs: 0 },
    parite: {},
    rls: { sorgular: [], esit: false },
    pgtap: null,
    veriDizini: { bayt: 0 },
    bellek: { rssSonMB: null },
    temizlik: { silindi: false },
    bayraklar: { migrationTam: false, tohum: false, parite: false, rls: false, tamamlandi: false },
    sureMs: 0,
  };
  let pg = null;
  let uzantilar = { pgcrypto };
  let tohumSayimi = null;

  // Her aşama kendi hatasını yutar: ölçüm akışı sürsün (aracın kendi hatası hatalar listesine girer).
  const asama = async (ad, is) => {
    try {
      await is();
      asamalar.push(ad);
    } catch (hata) {
      hatalar.push(`${ad}: ${temiz(hata?.message ?? hata, HATA_SINIRI)}`);
      ilerleme(`${ad} HATA ${temiz(hata?.message ?? hata, HATA_SINIRI)}`);
    }
  };

  // Ön koşullar: ana küme ve üç gizli dosya. Yoksa aracın hatası (hiçbir şey başlatılmaz).
  for (const yol of [PAROLA_DOSYASI, AUTHENTICATOR_PAROLA_DOSYASI, JWT_GIZLI_DOSYASI]) {
    if (!fs.existsSync(yol)) throw new Error(`gizli dosya yok: ${path.basename(yol)}`);
  }
  const erisim = psqlKos({ sql: 'select 1', zamanAsimiMs: 30000 });
  if (erisim.status !== 0) throw new Error('ana küme erişilemiyor (127.0.0.1:54401)');
  const degerler = { AUTHENTICATOR_PAROLA: gizliOku(AUTHENTICATOR_PAROLA_DOSYASI), JWT_GIZLI: gizliOku(JWT_GIZLI_DOSYASI) };

  parca.surum.pglite = JSON.parse(dosyaMetni(path.join(PGLITE_PAKETI, 'package.json'))).version;
  parca.paket = { bayt: klasorBoyutu(PGLITE_PAKETI), dosya: dosyaSay(PGLITE_PAKETI) };
  klasoruSil(PGLITE_VERI);
  klasoruSil(UZANTI_DIZINI);

  try {
    // (1) API ve uzantı paketleri. pgcrypto paketlidir; pg_cron taklidi ve pgTAP özel paket olarak üretilir.
    await asama('api', async () => {
      ilerleme(`PGlite ${parca.surum.pglite}; paketli pgcrypto: ${tarKos(['-tzf', 'dist/pgcrypto.tar.gz'], PGLITE_PAKETI).join(', ')}`);
      fs.mkdirSync(UZANTI_DIZINI, { recursive: true });
      parca.taklit.paketDosyalari = {};
      // Paket üretilemezse YEDEK yol (SQL doğrudan koşar); ölçüm sürer.
      try {
        const pgCron = paketUret('pg_cron', PG_CRON_DOSYALARI);
        parca.taklit.paketDosyalari.pg_cron = pgCron.liste;
        uzantilar.pg_cron = ozelUzanti('pg_cron', pgCron.yol);
      } catch (hata) {
        parca.taklit.pgCron = 'sql';
        parca.taklit.uzantiHatasi = temiz(`pg_cron paketi üretilemedi: ${hata?.message ?? hata}`, HATA_SINIRI);
      }
      if (secenek.pgtap) {
        try {
          const pgtap = paketUret('pgtap', PGTAP_DOSYALARI);
          parca.taklit.paketDosyalari.pgtap = pgtap.liste;
          uzantilar.pgtap = ozelUzanti('pgtap', pgtap.yol);
        } catch (hata) {
          parca.taklit.pgtapYukleme = 'sql';
          parca.taklit.uzantiHatasi = temiz(`pgtap paketi üretilemedi: ${hata?.message ?? hata}`, HATA_SINIRI);
        }
      }
    });

    // (2) soğuk açılış (boş veri dizini, tüm uzantılarla). Özel paket yüklenemezse YEDEK: yalnız pgcrypto.
    await asama('soguk-acilis', async () => {
      let acilis;
      try {
        acilis = await pgAc(uzantilar);
      } catch (hata) {
        parca.taklit.uzantiHatasi = temiz(`özel uzantı paketleriyle açılamadı: ${hata?.message ?? hata}`, HATA_SINIRI);
        ilerleme(parca.taklit.uzantiHatasi);
        klasoruSil(PGLITE_VERI);
        uzantilar = { pgcrypto };
        parca.taklit.pgCron = 'sql';
        parca.taklit.pgtapYukleme = secenek.pgtap ? 'sql' : 'yok';
        acilis = await pgAc(uzantilar);
      }
      pg = acilis.pg;
      parca.baslatma.sogukMs = acilis.ms;
      parca.baslatma.bellekRssMB = mb(process.memoryUsage().rss);
      parca.surum.postgres = temiz(await sorguDegeri(pg, 'select version()'), 40);
      durum.yontem = typeof pg.transaction === 'function' ? 'transaction' : 'exec';
      parca.migration.yontem = durum.yontem;
      ilerleme(`soğuk açılış ${acilis.ms} ms, rss ${parca.baslatma.bellekRssMB} MB, ${parca.surum.postgres}`);

      // Yerel ayar (gömülü kümede ICU en-US; sıralama iddialarının farkını açıklar): ek ölçüm.
      const yerel = await sqlKos(
        pg,
        "select datlocprovider::text, datcollate::text, datctype::text, (select count(*)::int from pg_collation), (select count(*)::int from pg_collation where collname like 'tr%') from pg_database where datname = current_database()",
        { rowMode: 'array' },
      );
      const [saglayici, harmanlama, ctype, harmanlamaSayisi, trHarmanlama] = yerel[0]?.rows[0] ?? [];
      parca.yerelAyar = { saglayici, harmanlama, ctype, harmanlamaSayisi, trHarmanlama };

      // Uzantı erişilebilirliği: pg_available_extensions listesinde yoksa YEDEK yol (SQL doğrudan).
      const kullanilabilir = await sqlKos(pg, "select name from pg_available_extensions where name in ('pgcrypto','pg_cron','pgtap')", { rowMode: 'array' });
      const adlar = new Set(kullanilabilir[0]?.rows.map((satir) => satir[0]) ?? []);
      if (!adlar.has('pg_cron')) parca.taklit.pgCron = 'sql';
      if (secenek.pgtap && !adlar.has('pgtap')) parca.taklit.pgtapYukleme = 'sql';

      // Tek işlem ölçümü (taklitten ÖNCE): çok ifadeli exec hata verince önceki ifade de geri alınıyor mu?
      let hataVerdi = false;
      try {
        await sqlKos(pg, 'create table deneme_tek_islem (x int); select 1/0;');
      } catch {
        hataVerdi = true;
      }
      await oturumuSifirla(pg);
      const kaldi = await sorguDegeri(pg, "select to_regclass('public.deneme_tek_islem')::text");
      parca.migration.tekIslem = hataVerdi && kaldi === null;
      if (kaldi !== null) await sqlKos(pg, 'drop table public.deneme_tek_islem');
    });

    if (pg !== null) {
      // (3) taklit katmanı
      await asama('taklit', () => taklitKur(pg, parca, degerler));
      // (4) migration
      await asama('migration', async () => {
        ilerleme('migration başlıyor');
        await migrationlariUygula(pg, parca);
      });
      // (5) tohum ve veri tabanı sayımı
      await asama('tohum', async () => {
        await tohumuUygula(pg, parca);
        tohumSayimi = await sayimOku(pg);
        ilerleme(`tohum ${parca.tohum.ok ? 'tamam' : 'DÜŞTÜ'} (${parca.tohum.sureMs} ms); sayım ${tohumSayimi}`);
      });
      // (6) parite
      await asama('parite', () => pariteyiOlc(pg, parca));
      // (7) RLS / rol
      await asama('rls', () => rlsOlc(pg, parca));
      // (8) pgTAP
      await asama('pgtap', async () => {
        if (!secenek.pgtap) return;
        ilerleme('pgTAP başlıyor');
        await pgtapKos(pg, parca, tohumSayimi);
      });

      // (9) sıcak açılış, boyut, temizlik
      await asama('sicak-acilis', async () => {
        await zamanAsimli(pg.close(), ACILIS_ZAMAN_ASIMI_MS, 'close');
        pg = null;
        const sicak = await pgAc(uzantilar);
        parca.baslatma.sicakMs = sicak.ms;
        await sorguDegeri(sicak.pg, 'select 1');
        parca.bellek.rssSonMB = mb(process.memoryUsage().rss);
        await zamanAsimli(sicak.pg.close(), ACILIS_ZAMAN_ASIMI_MS, 'close');
        parca.veriDizini = { bayt: klasorBoyutu(PGLITE_VERI) };
        ilerleme(`sıcak açılış ${sicak.ms} ms; veri dizini ${mb(parca.veriDizini.bayt)} MB`);
      });
    }
  } finally {
    if (pg !== null && !durum.olu) {
      try {
        await zamanAsimli(pg.close(), ACILIS_ZAMAN_ASIMI_MS, 'close');
      } catch {
        // Kapanış hatası ölçümü değiştirmez.
      }
    }
    if (!secenek.koru) {
      klasoruSil(PGLITE_VERI);
      klasoruSil(UZANTI_DIZINI);
    }
    parca.temizlik = { silindi: !secenek.koru && !fs.existsSync(PGLITE_VERI) && !fs.existsSync(UZANTI_DIZINI) };
  }

  if (parca.bellek.rssSonMB === null) parca.bellek.rssSonMB = mb(process.memoryUsage().rss);
  parca.bayraklar = {
    migrationTam: parca.migration.uygulanan === 267,
    tohum: parca.tohum.ok === true,
    parite: ['tablolar', 'islevler', 'politikalar', 'tetikleyiciler'].every((ad) => parca.parite[ad]?.esit === true),
    rls: parca.rls.esit === true,
    tamamlandi: asamalar.length === 9 && hatalar.length === 0,
  };
  if (hatalar.length > 0) parca.hatalar = hatalar.slice(0, 10);
  parca.sureMs = ms(performance.now() - baslangic);
  return parca;
}

// JSON'u yazar (gizli sızıntı varsa maskelenerek) ve stdout satırlarını ve çıkış kodunu hesaplar.
function bitir(parca, kosuHatasi) {
  if (kosuHatasi !== null) {
    parca.hatalar = [...(parca.hatalar ?? []), temiz(kosuHatasi, HATA_SINIRI)].slice(0, 10);
    parca.bayraklar = { ...(parca.bayraklar ?? {}), tamamlandi: false };
  }
  const satir = ozetSatiri(parca);
  const sizinti = gizliSizintiSay(parca, [satir]);
  parca.gizliTarama = { sizinti };
  let yazilacak = parca;
  if (sizinti > 0) yazilacak = JSON.parse(maskele(JSON.stringify(parca)));
  let yazildi = true;
  try {
    fs.rmSync(OLCUM_YOLU, { force: true });
    olcumYaz(yazilacak, OLCUM_ADI);
  } catch (hata) {
    yazildi = false;
    console.error(`PGLITE_HATA ölçüm yazılamadı: ${temiz(hata?.message ?? hata)}`);
  }
  const tamam = parca.bayraklar?.tamamlandi === true && yazildi && sizinti === 0;
  return { cikti: `PGLITE_GIZLI_TARAMA sizinti=${sizinti}\n${satir}\n`, kod: tamam ? 0 : 1 };
}

async function main() {
  const secenek = argumanlariCoz(process.argv.slice(2));
  if (secenek === null) {
    console.error('Kullanım: node arac/pglite-karsilastir.mjs [--pgtap yok] [--koru]');
    return { cikti: '', kod: 1 };
  }
  let sonuc;
  try {
    const parca = await calistir(secenek);
    sonuc = bitir(parca, null);
  } catch (hata) {
    console.error(`PGLITE_HATA ${temiz(hata?.message ?? hata)}`);
    sonuc = bitir(
      {
        surum: { pglite: null, postgres: null, node: process.version },
        migration: { toplam: 267, uygulanan: 0 },
        pgtap: null,
        bayraklar: { tamamlandi: false },
        sureMs: 0,
      },
      String(hata?.message ?? hata),
    );
  }
  return sonuc;
}

if (import.meta.main) {
  main().then(({ cikti, kod }) => {
    process.stdout.write(cikti, () => process.exit(kod));
  });
}
