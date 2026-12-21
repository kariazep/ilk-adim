// Gömülü PostgreSQL'e Supabase taklit katmanını, 267 migration'ı, tohumu kurar ve dev
// yığınıyla paritesini ölçer.
//
//   node arac/goc.mjs sifirla | taklit [--yenile] | uygula | tohum | parite | hepsi
//
//   sifirla  sunucuyu durdurur, YALNIZ veri/pg kümesini siler ve initdb ile baştan kurar
//   taklit   roller, şemalar, pg_cron taklidi, pgcrypto, pgTAP, auth + storage + realtime
//            dökümü, sahiplik ve nesne ACL'leri (taklit/ klasörü); --yenile dökümü dev'den
//            yeniden üretir. Migration uygulanmış kümede (kayıtlı migration > 0) YALNIZ
//            05-acl.sql uygulanır; 00-04 atlanır (G40 varsayılan ayrıcalıkları yeniden açılmasın)
//   uygula   supabase/migrations/*.sql dosyalarını ad sırasıyla, her biri tek işlemde uygular
//   tohum    supabase/seed.sql dosyasını uygular
//   parite   gömülü veritabanını dev yığınıyla (supabase_db_anaokulu) karşılaştırır
//   hepsi    sifirla, taklit, uygula, tohum, parite, durdur; en son satır GOC_OK ... olur
//
// Migration ve seed ASLA düzenlenmez: uyumsuzluk taklit katmanında çözülür. Tek başına
// koşan taklit, uygula, tohum ve parite sunucuyu gerekirse BAŞLATIR ve AÇIK bırakır.
// Docker yalnız OKUMA için kullanılır. Ölçümler olcum/d2-veritabani.json dosyasına yazılır.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { olcumYaz } from './olcum.mjs';
import {
  KOK,
  KUME,
  PAROLA_DOSYASI,
  VERI,
  dockerKos,
  klasorBoyutu,
  kumeKur,
  pgCtlDurumu,
  psqlKos,
  sunucuBaslat,
  sunucuDurdur,
} from './pg-ortak.mjs';
import { pgtapAl } from './pgtap-al.mjs';
import { taklitUret } from './taklit-uret.mjs';

const DEPO = path.resolve(KOK, '..', '..');
const MIGRATION_DIZINI = path.join(DEPO, 'supabase', 'migrations');
const TOHUM_DOSYASI = path.join(DEPO, 'supabase', 'seed.sql');
const TAKLIT_DIZINI = path.join(KOK, 'taklit');
const UZANTI_DIZINI = path.join(KOK, '.bin', 'postgresql', 'share', 'extension');
const AUTHENTICATOR_PAROLA_DOSYASI = path.join(VERI, '.parola-authenticator');
const JWT_GIZLI_DOSYASI = path.join(VERI, '.jwt-gizli');

const OLCUM = 'd2-veritabani.json';
const DEV_KONTEYNER = 'supabase_db_anaokulu';
const MIGRATION_AD_DESENI = /^(\d{14})_(.+)\.sql$/;
const HATA_METNI_SINIRI = 2000;

// Taklit rolleri (00-roller.sql); ölçüm için: * süper, + oturum açabilir, ! RLS atlar.
const TAKLIT_ROLLERI = [
  'anon',
  'authenticated',
  'service_role',
  'authenticator',
  'supabase_admin',
  'supabase_auth_admin',
  'supabase_storage_admin',
  'dashboard_user',
  'supabase_functions_admin',
  'supabase_realtime_admin',
  'supabase_read_only_user',
  'supabase_replication_admin',
  'supabase_etl_admin',
  'supabase_privileged_role',
  'pgbouncer',
];

// ---------------------------------------------------------------------------
// Gizli değerler: parola ve JWT gizli anahtarı dosyalardan okunur, hiçbir çıktıya,
// ölçüme ya da hata metnine maskelenmeden girmez.
// ---------------------------------------------------------------------------

function gizliHazirla(dosya, bayt) {
  fs.mkdirSync(VERI, { recursive: true });
  if (!fs.existsSync(dosya)) {
    fs.writeFileSync(dosya, crypto.randomBytes(bayt).toString('base64url'), 'utf8');
  }
  return fs.readFileSync(dosya, 'utf8').trim();
}

function gizlileriOku() {
  const degerler = [];
  for (const dosya of [PAROLA_DOSYASI, AUTHENTICATOR_PAROLA_DOSYASI, JWT_GIZLI_DOSYASI]) {
    if (!fs.existsSync(dosya)) continue;
    const deger = fs.readFileSync(dosya, 'utf8').trim();
    if (deger !== '') degerler.push(deger);
  }
  return degerler;
}

function maskele(metin) {
  let sonuc = (metin ?? '').replace(/\r\n/g, '\n');
  for (const gizli of gizlileriOku()) sonuc = sonuc.split(gizli).join('***');
  return sonuc;
}

// Yer tutucular yalnız bellekte doldurulur; doldurulmuş metin diske yazılmaz.
function yerTutucuDoldur(metin) {
  const degerler = {
    AUTHENTICATOR_PAROLA: gizliHazirla(AUTHENTICATOR_PAROLA_DOSYASI, 24),
    JWT_GIZLI: gizliHazirla(JWT_GIZLI_DOSYASI, 48),
  };
  return metin.replace(/\$\{([A-Z_]+)\}/g, (_eslesme, ad) => {
    if (!Object.hasOwn(degerler, ad)) throw new Error(`Bilinmeyen yer tutucu: ${ad}`);
    return degerler[ad];
  });
}

// ---------------------------------------------------------------------------
// psql yardımcıları
// ---------------------------------------------------------------------------

// Hata durumunda maskelenmiş stderr ile özel bir hata fırlatır.
function basariyiDenetle(sonuc, etiket) {
  if (sonuc.status !== 0) {
    throw new Error(`${etiket} başarısız (çıkış ${sonuc.status}):\n${maskele(sonuc.stderr).slice(0, 4000)}`);
  }
  return sonuc;
}

function sqlKos(sql, etiket, secenekler = {}) {
  return basariyiDenetle(psqlKos({ sql, ...secenekler }), etiket);
}

function jsonSorgu(sql, etiket) {
  const sonuc = sqlKos(sql, etiket);
  return JSON.parse(sonuc.stdout.trim());
}

function taklitSqlDosyasiKos(ad) {
  const yol = path.join(TAKLIT_DIZINI, ad);
  const metin = fs.readFileSync(yol, 'utf8').replace(/^﻿/, '');
  const sonuc = psqlKos({ sql: yerTutucuDoldur(metin), tekIslem: true });
  return basariyiDenetle(sonuc, ad);
}

// Dökümden gelen dosyalar yer tutucu taşımaz; içerik olduğu gibi (dosya kipinde) gider.
function dokumDosyasiKos(ad) {
  return basariyiDenetle(psqlKos({ dosya: path.join(TAKLIT_DIZINI, ad), tekIslem: true }), ad);
}

function semaVarMi(ad) {
  const sonuc = sqlKos(`select count(*) from pg_namespace where nspname = '${ad}'`, `şema sorgusu (${ad})`);
  return sonuc.stdout.trim() !== '0';
}

// hepsi komutu sunucuyu kendisi durdurur; tek başına koşan komutlardaki "açık bırakılır"
// bildirimi orada yanıltıcı olurdu.
let hepsiKipi = false;

// Tek başına koşan komutlar için: sunucu kapalıysa başlatılır ve AÇIK bırakılır. sessiz true ise
// zaten çalışan sunucu için "Sunucu zaten çalışıyor." bildirimi basılmaz (taklit, migration'lı
// kümede stdout'a tek satır yazar).
function sunucuyuHazirla({ sessiz = false } = {}) {
  const durum = pgCtlDurumu().status;
  if (durum === 4) {
    throw new Error('Küme yok (veri/pg); önce "node arac/goc.mjs sifirla" ya da "node arac/pg.mjs init" koşulmalı');
  }
  if (durum === 0 && sessiz) return;
  const sonuc = sunucuBaslat();
  if (!sonuc.atlandi && !hepsiKipi) {
    console.log('Sunucu bu komut için başlatıldı ve AÇIK bırakılır (durdurmak için: node arac/pg.mjs stop).');
  }
}

// ---------------------------------------------------------------------------
// sifirla
// ---------------------------------------------------------------------------

function sifirla() {
  // veri/ kökü, veri/.parola, veri/.parola-authenticator, veri/.jwt-gizli ve diğer
  // koşuların dizinleri (veri/indirme, veri/electron-kopru) ASLA silinmez: yalnız veri/pg.
  if (path.basename(KUME) !== 'pg' || path.basename(path.dirname(KUME)) !== 'veri') {
    throw new Error(`Silinecek yol beklenen veri/pg değil: ${KUME}`);
  }
  let durum = pgCtlDurumu().status;
  if (durum === 0) {
    sunucuDurdur();
    durum = pgCtlDurumu().status;
  }
  if (durum !== 3 && durum !== 4) {
    throw new Error(`pg_ctl status beklenmeyen kod döndürdü (${durum}); küme silinmedi`);
  }
  if (fs.existsSync(KUME)) {
    fs.rmSync(KUME, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
  return kumeKur();
}

// ---------------------------------------------------------------------------
// taklit
// ---------------------------------------------------------------------------

function pgCronDosyalariniKopyala() {
  fs.mkdirSync(UZANTI_DIZINI, { recursive: true });
  for (const ad of ['pg_cron.control', 'pg_cron--1.6.4.sql']) {
    fs.copyFileSync(path.join(TAKLIT_DIZINI, '02-pg_cron', ad), path.join(UZANTI_DIZINI, ad));
  }
}

// Üretim atlandığında (dosyalar zaten var) sayılar dosya başlığından okunur.
function dosyaIstatistigi(ad) {
  const icerik = fs.readFileSync(path.join(TAKLIT_DIZINI, ad), 'utf8');
  const eslesme = /Dökümdeki ifade: (\d+) · yazılan: (\d+) · atılan: (\d+)/.exec(icerik);
  return {
    satir: icerik.split('\n').length - 1,
    toplamIfade: eslesme ? Number(eslesme[1]) : null,
    atilanIfade: eslesme ? Number(eslesme[3]) : null,
    publicAnma: icerik.split('\n').filter((satir) => satir.includes('public.')).length,
  };
}

// supabase_migrations tablosu yoksa (taklit henüz kurulmamış) sayı 0 sayılır.
function kayitliMigrationSayisi() {
  const sonuc = psqlKos({ sql: 'select count(*) from supabase_migrations.schema_migrations' });
  return sonuc.status === 0 ? Number(sonuc.stdout.trim()) : 0;
}

function taklitKur({ yenile = false } = {}) {
  sunucuyuHazirla({ sessiz: true });
  // 01 ve 04'teki "alter default privileges ... grant" ifadeleri G40 migration'ının daralttığı
  // varsayılan ayrıcalıkları yeniden açar ve dev paritesini sessizce bozar: migration
  // uygulanmış kümede 00-04 yeniden KOŞULMAZ. 05-acl.sql ise varsayılan ayrıcalıklara ve
  // migration'ların nesnelerine dokunmaz (yalnız auth, storage ve realtime nesnelerinin kendi
  // ACL'lerini dev'deki hedefe eşitler) ve idempotenttir: o kümede YALNIZ o uygulanır.
  const kayitli = kayitliMigrationSayisi();
  if (kayitli > 0) {
    if (yenile) {
      throw new Error(
        '--yenile migration uygulanmış kümede anlamsız: yeniden üretilen döküm (03, 03b) o kümeye uygulanmaz. ' +
          'Önce "node arac/goc.mjs sifirla" koşulmalı',
      );
    }
    const aclBaslangic = performance.now();
    taklitSqlDosyasiKos('05-acl.sql');
    const aclMs = Math.round(performance.now() - aclBaslangic);
    // olcumYaz ÇAĞRILMAZ: d2-veritabani.json içindeki taklit bölümü son tam koşuyu (hepsi) yansıtır.
    console.log(`Taklit: kümede ${kayitli} migration kayıtlı; yalnız 05-acl.sql uygulandı (${aclMs} ms); 00–04 atlandı.`);
    return { yalnizAcl: true, kayitli, aclMs };
  }
  const baslangic = performance.now();

  // Gizli değerler 00 ve 01 çalışmadan üretilir (yer tutucu doldurma bunları ister).
  gizliHazirla(AUTHENTICATOR_PAROLA_DOSYASI, 24);
  gizliHazirla(JWT_GIZLI_DOSYASI, 48);

  const dosyalar = ['03-auth-storage.sql', '03b-realtime.sql'].map((ad) => path.join(TAKLIT_DIZINI, ad));
  const uretim = yenile || dosyalar.some((yol) => !fs.existsSync(yol)) ? taklitUret() : null;

  taklitSqlDosyasiKos('00-roller.sql');
  taklitSqlDosyasiKos('01-semalar.sql');
  pgCronDosyalariniKopyala();
  const pgtap = pgtapAl();

  // Şema varsa dökümden yeniden kurulmaz (CREATE SCHEMA ikinci kez düşerdi).
  if (!semaVarMi('auth')) dokumDosyasiKos('03-auth-storage.sql');
  if (!semaVarMi('realtime')) dokumDosyasiKos('03b-realtime.sql');
  taklitSqlDosyasiKos('04-sahiplik.sql');
  taklitSqlDosyasiKos('05-acl.sql');
  sqlKos('create extension if not exists pgtap with schema extensions', 'pgtap uzantısı');

  const roller = jsonSorgu(
    `select coalesce(jsonb_agg(rolname::text || case when rolsuper then '*' else '' end || ` +
      `case when rolcanlogin then '+' else '' end || case when rolbypassrls then '!' else '' end ` +
      `order by rolname collate "C"), '[]'::jsonb) from pg_roles ` +
      `where rolname in (${TAKLIT_ROLLERI.map((ad) => `'${ad}'`).join(', ')})`,
    'rol ölçümü',
  );
  const uzantilar = jsonSorgu(kumeSorgusuSar(KUME_SORGULARI.uzantilar), 'uzantı ölçümü');

  const authStorage = uretim?.authStorage ?? dosyaIstatistigi('03-auth-storage.sql');
  const realtimeIst = uretim?.realtime ?? dosyaIstatistigi('03b-realtime.sql');
  const realtime = { satir: realtimeIst.satir, toplamIfade: realtimeIst.toplamIfade, atilanIfade: realtimeIst.atilanIfade };
  olcumYaz({ taklit: { roller, uzantilar, pgtap, authStorage, realtime } }, OLCUM);
  const ms = Math.round(performance.now() - baslangic);
  console.log(
    `Taklit katmanı kuruldu (${ms} ms): ${roller.length} rol, ${uzantilar.length} uzantı, pgTAP ${pgtap.surum}` +
      `${uretim ? ' (döküm dev yığınından yeniden üretildi)' : ''}.`,
  );
  return { roller, uzantilar, pgtap, authStorage, realtime };
}

// ---------------------------------------------------------------------------
// uygula
// ---------------------------------------------------------------------------

function migrationDosyalari() {
  return fs
    .readdirSync(MIGRATION_DIZINI)
    .filter((ad) => ad.endsWith('.sql'))
    .sort();
}

function migrationlariUygula() {
  sunucuyuHazirla();
  const baslangic = performance.now();
  const dosyalar = migrationDosyalari();
  const kayitli = psqlKos({ sql: 'select version from supabase_migrations.schema_migrations' });
  if (kayitli.status !== 0) {
    throw new Error(`supabase_migrations.schema_migrations okunamadı; önce taklit koşulmalı:\n${maskele(kayitli.stderr)}`);
  }
  const uygulanmisSurumler = new Set(kayitli.stdout.split('\n').map((s) => s.trim()).filter(Boolean));

  const sureler = [];
  const basarisiz = [];
  let atlanan = 0;
  for (const ad of dosyalar) {
    const eslesme = MIGRATION_AD_DESENI.exec(ad);
    if (!eslesme) throw new Error(`Migration dosya adı <14 haneli sürüm>_<ad>.sql biçiminde değil: ${ad}`);
    const [, surum, isim] = eslesme;
    if (uygulanmisSurumler.has(surum)) {
      atlanan += 1;
      continue;
    }
    const sonuc = psqlKos({ dosya: path.join(MIGRATION_DIZINI, ad), tekIslem: true });
    if (sonuc.status !== 0) {
      basarisiz.push({ dosya: ad, hata: maskele(sonuc.stderr).slice(0, HATA_METNI_SINIRI) });
      break;
    }
    const kayit = psqlKos({
      sql:
        'insert into supabase_migrations.schema_migrations (version, name) ' +
        `values ('${surum}', '${isim.replaceAll("'", "''")}')`,
    });
    if (kayit.status !== 0) {
      basarisiz.push({ dosya: ad, hata: `kayıt yazılamadı: ${maskele(kayit.stderr).slice(0, HATA_METNI_SINIRI)}` });
      break;
    }
    sureler.push({ dosya: ad, ms: sonuc.ms });
    if (sureler.length % 25 === 0) console.log(`  migration ${sureler.length} uygulandı (son: ${ad})`);
  }

  const toplamMs = Math.round(performance.now() - baslangic);
  const enYavas = [...sureler].sort((a, b) => b.ms - a.ms).slice(0, 5);
  const ozet = {
    toplam: dosyalar.length,
    uygulanan: sureler.length,
    atlanan,
    basarisiz,
    toplamMs,
    enYavas,
  };
  olcumYaz({ migration: ozet }, OLCUM);
  if (basarisiz.length > 0) {
    console.error(`MIGRATION HATASI: ${basarisiz[0].dosya}\n${basarisiz[0].hata}`);
  } else {
    console.log(
      `Migration: ${ozet.uygulanan}/${ozet.toplam} uygulandı, ${atlanan} atlandı (${toplamMs} ms). ` +
        `En yavaş: ${enYavas.map((e) => `${e.dosya} ${e.ms} ms`).join('; ')}`,
    );
  }
  return ozet;
}

// ---------------------------------------------------------------------------
// tohum
// ---------------------------------------------------------------------------

function tohumUygula() {
  sunucuyuHazirla();
  const sonuc = psqlKos({ dosya: TOHUM_DOSYASI, tekIslem: true });
  const basarili = sonuc.status === 0;
  const ozet = { basarili, sureMs: sonuc.ms };
  if (!basarili) ozet.hata = maskele(sonuc.stderr).slice(0, HATA_METNI_SINIRI);
  olcumYaz({ tohum: ozet }, OLCUM);
  if (basarili) console.log(`Tohum uygulandı (${sonuc.ms} ms).`);
  else console.error(`TOHUM HATASI:\n${ozet.hata}`);
  return ozet;
}

// ---------------------------------------------------------------------------
// parite: aynı SQL iki tarafta; her sorgu TEK JSON değeri döndürür
// ---------------------------------------------------------------------------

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
  cronIsleri:
    `select replace(coalesce(jobname::text, '') || ' ' || schedule || ' ' || command, E'\\r', '') from cron.job`,
  uzantilar:
    `select e.extname::text || '@' || e.extversion || '(' || n.nspname::text || ')' ` +
    `from pg_extension e join pg_namespace n on n.oid = e.extnamespace`,
  defaultAcl:
    `select coalesce(n.nspname::text, '(global)') || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text ` +
    `from pg_default_acl d left join pg_namespace n on n.oid = d.defaclnamespace ` +
    `where d.defaclrole = 'postgres'::regrole`,
  semaAcl:
    `select nspname::text || '=' || coalesce(nspacl::text, '-') from pg_namespace ` +
    `where nspname in ('public', 'extensions', 'auth', 'storage')`,
  rls:
    `select n.nspname::text || '.' || c.relname::text || '=' || c.relrowsecurity::text || '/' || ` +
    `c.relforcerowsecurity::text from pg_class c join pg_namespace n on n.oid = c.relnamespace ` +
    `where (n.nspname, c.relname) in (('auth', 'users'), ('storage', 'buckets'), ('storage', 'objects'))`,
  // Nesne ACL'leri (taklit/05-acl.sql): auth, storage ve realtime şemalarındaki tablo, dizi ve
  // bölümlü üst tabloların relacl'i ile işlevlerin proacl'i, METİN olarak (aclitem SIRASI dahil).
  // Günlük realtime.messages_YYYY_MM_DD bölümleri hariçtir: adları tarihle değişir. ACL'i NULL
  // olan nesne '-' yazar (NULL = varsayılan ACL). Aşırı yüklenmiş işlevler aynı satırı verir.
  nesneAcl:
    `select n.nspname::text || '.' || c.relname::text || ' ' || coalesce(c.relacl::text, '-') ` +
    `from pg_class c join pg_namespace n on n.oid = c.relnamespace ` +
    `where n.nspname in ('auth', 'storage', 'realtime') and c.relkind in ('r', 'S', 'p') and not c.relispartition ` +
    `union all ` +
    `select n.nspname::text || '.' || p.proname::text || ' ' || coalesce(p.proacl::text, '-') ` +
    `from pg_proc p join pg_namespace n on n.oid = p.pronamespace ` +
    `where n.nspname in ('auth', 'storage', 'realtime')`,
};

// Dev'de 86 public işlev gövdesinde satır sonu CRLF'tir (Windows'ta uygulanan migration
// dosyaları); özet \r atılarak hesaplanır, yoksa her iki taraf sahte farklı çıkardı.
const ISLEV_GOVDESI_SORGUSU =
  `select p.proname::text || '(' || pg_get_function_identity_arguments(p.oid) || ')=' || ` +
  `md5(replace(p.prosrc, E'\\r', '')) from pg_proc p join pg_namespace n on n.oid = p.pronamespace ` +
  `where n.nspname = 'public'`;

// pg_settings'te ad karışık harfli olabilir (DateStyle, IntervalStyle, TimeZone): küçük harfle
// eşlenir. Gömülüde olmayan ayar satır vermez; `show` kullanılmaz. app.settings.* ve
// pg_db_role_setting ASLA sorgulanmaz (gizli anahtar).
const GUC_ADLARI = [
  'search_path',
  'row_security',
  'datestyle',
  'intervalstyle',
  'lc_messages',
  'lc_monetary',
  'lc_numeric',
  'lc_time',
  'default_text_search_config',
  'timezone',
  'log_timezone',
  'server_encoding',
  'bytea_output',
  'extra_float_digits',
  'jit',
  'max_connections',
  'password_encryption',
  'statement_timeout',
  'lock_timeout',
  'wal_level',
  'cron.database_name',
  'shared_preload_libraries',
];

const GUC_SORGUSU =
  `select coalesce(jsonb_object_agg(lower(name), setting), '{}'::jsonb) from pg_settings ` +
  `where lower(name) in (${GUC_ADLARI.map((ad) => `'${ad}'`).join(', ')})`;

// datlocprovider|datlocale|kodlama|datcollversion (dev: i|en-US|UTF8|153.121).
const LOCALE_SORGUSU =
  `select datlocprovider::text || '|' || coalesce(datlocale, '-') || '|' || pg_encoding_to_char(encoding) || '|' || ` +
  `coalesce(datcollversion, '-') from pg_database where datname = 'postgres'`;

const SIRALAMA_ADLARI = [
  'Çağla',
  'Cem',
  'Ceren',
  'Şule',
  'Selin',
  'Sevgi',
  'Işıl',
  'Irmak',
  'İrem',
  'Ilgaz',
  'Ömer',
  'Oğuz',
  'Onur',
  'Ülkü',
  'Umut',
  'Ufuk',
  'Gül',
  'Güneş',
  'Ğ-test',
  'Zeynep',
  'ali',
  'Ali',
  'Âdem',
  'Adem',
  'Ece',
  'Elif',
  'Öykü',
  'Oya',
  'ışık',
  'Işık',
];

function siralamaSorgusu(harmanlama) {
  const dizi = SIRALAMA_ADLARI.map((ad) => `'${ad}'`).join(',');
  return `select string_agg(s, ',' order by s collate "${harmanlama}") from unnest(array[${dizi}]) s`;
}

// Tek JSON değeri döndüren küme sorgusu: satır bölme yok, Node'da JSON.parse edilir.
function kumeSorgusuSar(altSorgu) {
  return `select coalesce(jsonb_agg(v order by v collate "C"), '[]'::jsonb) from (${altSorgu}) q(v)`;
}

// Dev tarafı: SQL stdin'den, süreç ortamıyla; yalnız SELECT.
function devSorgu(sql, etiket) {
  const sonuc = dockerKos(
    [
      'exec',
      '-i',
      '-e',
      'PGCLIENTENCODING=UTF8',
      DEV_KONTEYNER,
      'psql',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-X',
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
      '-f',
      '-',
    ],
    { girdi: `${sql.trimEnd().replace(/;$/, '')};\n` },
  );
  if (sonuc.status !== 0) {
    throw new Error(`dev sorgusu başarısız (${etiket}, çıkış ${sonuc.status}): ${sonuc.stderr.trim()}`);
  }
  return sonuc.stdout.replace(/\r\n/g, '\n').trim();
}

function iki(sql, etiket) {
  return {
    dev: JSON.parse(devSorgu(sql, `${etiket} dev`)),
    gomulu: JSON.parse(sqlKos(sql, `${etiket} gömülü`).stdout.trim()),
  };
}

function ikiMetin(sql, etiket) {
  return {
    dev: devSorgu(sql, `${etiket} dev`),
    gomulu: sqlKos(sql, `${etiket} gömülü`).stdout.trim(),
  };
}

function kumeKarsilastir(devDizi, gomuluDizi) {
  const devKume = new Set(devDizi);
  const gomuluKume = new Set(gomuluDizi);
  const yalnizDev = devDizi.filter((x) => !gomuluKume.has(x));
  const yalnizGomulu = gomuluDizi.filter((x) => !devKume.has(x));
  return {
    dev: devDizi.length,
    gomulu: gomuluDizi.length,
    yalnizDev,
    yalnizGomulu,
    esit: yalnizDev.length === 0 && yalnizGomulu.length === 0,
  };
}

function pariteKos() {
  sunucuyuHazirla();
  const baslangic = performance.now();
  const parite = {};
  let toplamFark = 0;

  for (const [ad, altSorgu] of Object.entries(KUME_SORGULARI)) {
    const { dev, gomulu } = iki(kumeSorgusuSar(altSorgu), ad);
    parite[ad] = kumeKarsilastir(dev, gomulu);
    toplamFark += parite[ad].yalnizDev.length + parite[ad].yalnizGomulu.length;
  }

  // İşlev gövdesi özetleri: iki tarafta da olup özeti farklı imzalar.
  {
    const { dev, gomulu } = iki(kumeSorgusuSar(ISLEV_GOVDESI_SORGUSU), 'islevGovdesi');
    const ayir = (satir) => {
      const eslesme = /^(.*)=([0-9a-f]{32})$/s.exec(satir);
      return [eslesme[1], eslesme[2]];
    };
    const devHarita = new Map(dev.map(ayir));
    const gomuluHarita = new Map(gomulu.map(ayir));
    const farkli = [...devHarita.keys()].filter((imza) => gomuluHarita.has(imza) && gomuluHarita.get(imza) !== devHarita.get(imza));
    parite.islevGovdesi = { dev: dev.length, gomulu: gomulu.length, farkli };
  }

  // GUC: ad -> değer; gömülüde olmayan ad da fark sayılır.
  {
    const { dev, gomulu } = iki(GUC_SORGUSU, 'guc');
    const adlar = [...new Set([...Object.keys(dev), ...Object.keys(gomulu)])].sort();
    const farkli = adlar
      .filter((ad) => dev[ad] !== gomulu[ad])
      .map((ad) => ({ ad, dev: dev[ad] ?? null, gomulu: gomulu[ad] ?? null }));
    parite.guc = { dev, gomulu, farkli };
  }

  {
    const { dev, gomulu } = ikiMetin(LOCALE_SORGUSU, 'locale');
    parite.locale = { dev, gomulu, esit: dev === gomulu };
  }

  // Sıralama: eşitlik zorunlu DEĞİL, ölçüm zorunlu. Harmanlama gömülüde yoksa hata kaydedilir.
  parite.siralama = {};
  for (const [anahtar, harmanlama] of [
    ['varsayilan', 'default'],
    ['trXIcu', 'tr-x-icu'],
  ]) {
    const sql = siralamaSorgusu(harmanlama);
    const dev = devSorgu(sql, `siralama ${harmanlama} dev`);
    const gomuluSonuc = psqlKos({ sql });
    if (gomuluSonuc.status === 0) {
      const gomulu = gomuluSonuc.stdout.trim();
      parite.siralama[anahtar] = { dev, gomulu, esit: dev === gomulu };
    } else {
      parite.siralama[anahtar] = {
        dev,
        gomulu: null,
        esit: false,
        hata: maskele(gomuluSonuc.stderr).split('\n')[0],
      };
    }
  }

  olcumYaz({ parite }, OLCUM);
  const ms = Math.round(performance.now() - baslangic);
  const satirlar = Object.keys(KUME_SORGULARI).map((ad) => {
    const k = parite[ad];
    return `  ${ad.padEnd(14)} dev ${String(k.dev).padStart(4)}  gömülü ${String(k.gomulu).padStart(4)}  ` +
      `yalnız-dev ${k.yalnizDev.length}  yalnız-gömülü ${k.yalnizGomulu.length}`;
  });
  console.log(`Parite ölçüldü (${ms} ms), toplam küme farkı ${toplamFark}:\n${satirlar.join('\n')}`);
  console.log(
    `  işlev gövdesi farklı ${parite.islevGovdesi.farkli.length} · GUC farklı ${parite.guc.farkli.length} · ` +
      `locale eşit ${parite.locale.esit} · sıralama (varsayılan) eşit ${parite.siralama.varsayilan.esit} · ` +
      `sıralama (tr-x-icu) eşit ${parite.siralama.trXIcu.esit}`,
  );
  return { parite, toplamFark };
}

// ---------------------------------------------------------------------------
// hepsi
// ---------------------------------------------------------------------------

function hepsi() {
  const baslangic = performance.now();
  hepsiKipi = true;
  // Son dosya yalnız son tam koşuyu yansıtır; d1.json'a dokunulmaz.
  fs.rmSync(path.join(KOK, 'olcum', OLCUM), { force: true });

  let migrationOzeti = { uygulanan: 0, toplam: migrationDosyalari().length };
  let tohumBasarili = false;
  let toplamFark = null;
  let hata = null;
  try {
    sifirla();
    taklitKur({});
    migrationOzeti = migrationlariUygula();
    if (migrationOzeti.basarisiz.length > 0) {
      throw new Error(`migration başarısız: ${migrationOzeti.basarisiz[0].dosya}`);
    }
    const tohum = tohumUygula();
    tohumBasarili = tohum.basarili;
    if (!tohum.basarili) throw new Error('tohum başarısız');
    toplamFark = pariteKos().toplamFark;
  } catch (h) {
    hata = h;
  } finally {
    try {
      sunucuDurdur();
    } catch (durdurmaHatasi) {
      if (!hata) hata = durdurmaHatasi;
      else console.error(`Ayrıca durdurma hatası: ${durdurmaHatasi.message}`);
    }
  }

  // Sunucu durmuşken ölçülür: dosyalar tam yazılmış olur.
  const kume = { boyutBayt: fs.existsSync(KUME) ? klasorBoyutu(KUME) : null };
  olcumYaz({ kume, toplamMs: Math.round(performance.now() - baslangic) }, OLCUM);

  const uygulanan = migrationOzeti.uygulanan + (migrationOzeti.atlanan ?? 0);
  const ozet = `migration=${uygulanan}/${migrationOzeti.toplam} tohum=${tohumBasarili}`;
  if (hata) {
    console.error(`HATA: ${maskele(hata.message)}`);
    console.log(`GOC_HATA ${ozet}`);
    return 1;
  }
  // EN SON stdout satırı: bundan sonra hiçbir şey basılmaz.
  console.log(`GOC_OK ${ozet} parite=${toplamFark}`);
  return 0;
}

// ---------------------------------------------------------------------------
// Komut satırı
// ---------------------------------------------------------------------------

function kullanimYaz() {
  console.error('Kullanım: node arac/goc.mjs sifirla | taklit [--yenile] | uygula | tohum | parite | hepsi');
}

// Çıkış kodunu döndürür.
function main(argumanlar) {
  const [komut, ...bayraklar] = argumanlar;
  switch (komut) {
    case 'sifirla':
      sifirla();
      return 0;
    case 'taklit':
      taklitKur({ yenile: bayraklar.includes('--yenile') });
      return 0;
    case 'uygula':
      return migrationlariUygula().basarisiz.length > 0 ? 1 : 0;
    case 'tohum':
      return tohumUygula().basarili ? 0 : 1;
    case 'parite':
      pariteKos();
      return 0;
    case 'hepsi':
      return hepsi();
    default:
      kullanimYaz();
      return 2;
  }
}

if (import.meta.main) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (hata) {
    console.error(`HATA: ${maskele(hata.message)}`);
    process.exitCode = 1;
  }
}
