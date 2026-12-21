// Yedek paritesi (Y8-2 kartı P1 adım 5, YD-8; K-Y8-7 ölçümünün kalıcı aracı):
//
//   ILKADIM_VERI=<ASCII klasör> node arac/yedek-parite.ts --beklenen-dosya <N> --beklenen-iddia <M>
//
// Veri kökünün altında iki tek kullanımlık küme kurar: `kaynak` (veritabaniniHazirla, rastgele sırlar, tohum
// supabase/seed.sql) ve `geri` (kaynağın pg_dump dökümünden dokumdenKur, BAŞKA rastgele sırlar). Döküm yalnız bellekte
// tutulur. Geri kurulan küme olağan açılış yoluyla açılır (kurulum 'mevcut', uygulanan 0 beklenir); sonra iki kümenin
// yirmi katalog başlığı ve bütün tablolarının satır sayısı + içerik özeti karşılaştırılır; en sonda geri kurulan kümede
// supabase/tests altındaki bütün pgTAP dosyaları koşar (pgtap-kos.ts'in dışa aktardığı işlevlerle).
//
// Katalog karşılaştırmasında boş hak (NULL acl) `acldefault` ile açılır: dökümden kurulan ilişkide PostgreSQL'in aynı
// varsayılanı açık yazılmamış olabilir (lottery_secrets, lottery_entry_secrets). Satır karşılaştırması tablo adı,
// satır sayısı ve satırların md5 özetini kullanır; çıktıya satır içeriği, sır ve dosya yolu yazılmaz (fark satırları
// maskelenir).
//
// Sahte yeşile karşı: --beklenen-dosya ve --beklenen-iddia ZORUNLU; yoksa küme kurulmadan çıkış 2. Veri kökünde
// `kaynak` ya da `geri` klasörü varsa hiçbir şeye dokunmadan çıkış 2. Araç finally içinde iki sunucuyu durdurur ve
// kendi kurduğu iki klasörü siler.
//
// Son satır: `YEDEK_PARITE fark=<n> dosya=<n> kirilan=<n> toplam=<n>`. Çıkış 0 ancak fark 0, kirilan 0 ve dosya ile
// toplam beklenene eşitse; değilse 1. Koşu yapılamadıysa son satır `YEDEK_PARITE_HATA <neden>`, çıkış 2.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { dokumdenKur, metniHazirla, veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import { postgresDenetcisi, type PostgresDenetcisi, type PsqlSonucu } from '../src/cekirdek/surec/postgres.ts';
import { maskele, type VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';
import { yollariCoz, type Yollar } from '../src/cekirdek/yollar.ts';
import { argumanlariCoz, dosyaDegerlendir, ozetle, testDosyalariniBul, type DosyaKaydi } from './pgtap-kos.ts';

const KOK = path.resolve(import.meta.dirname, '..');
const TEST_DIZINI = path.join(KOK, '..', '..', 'supabase', 'tests');
const TOHUM = path.join(KOK, '..', '..', 'supabase', 'seed.sql');
const DOSYA_SURESI_MS = 600_000;
const SORGU_SURESI_MS = 600_000;
const ORNEK_FARK = 4;

// Kullanıcı şemaları (sistem şemaları ve geçici şemalar dışı).
const KUL =
  "n.nspname not in ('pg_catalog', 'information_schema', 'pg_toast') " +
  "and n.nspname not like 'pg\\_temp%' and n.nspname not like 'pg\\_toast%'";
const ACL = (sutun: string): string =>
  `coalesce((select string_agg(x::text, ',' order by x::text) from unnest(${sutun}) x), '-')`;

// Kartın Kanıt tablosundaki yirmi katalog başlığı.
const KATALOG: ReadonlyArray<readonly [string, string]> = [
  ['sema', `select n.nspname, pg_get_userbyid(n.nspowner), ${ACL('n.nspacl')} from pg_namespace n where ${KUL} order by 1`],
  [
    'iliski',
    `select n.nspname, c.relname, c.relkind, pg_get_userbyid(c.relowner), ` +
      `(select string_agg(x::text, ',' order by x::text) from unnest(coalesce(c.relacl, acldefault(` +
      `case when c.relkind = 'S' then 'S'::"char" else 'r'::"char" end, c.relowner))) x), ` +
      `c.relrowsecurity, c.relforcerowsecurity, c.reloptions::text, c.relreplident, c.relispartition, ` +
      `pg_get_expr(c.relpartbound, c.oid), pg_get_partkeydef(c.oid) ` +
      `from pg_class c join pg_namespace n on n.oid = c.relnamespace where ${KUL} order by 1, 2, 3`,
  ],
  [
    'kolon',
    `select n.nspname, c.relname, row_number() over (partition by c.oid order by a.attnum), a.attname, ` +
      `format_type(a.atttypid, a.atttypmod), a.attnotnull, a.attidentity, a.attgenerated, ` +
      `pg_get_expr(d.adbin, d.adrelid), ${ACL('a.attacl')}, a.attstattarget, a.attstorage, coalesce(co.collname, '-') ` +
      `from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace ` +
      `left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum ` +
      `left join pg_collation co on co.oid = a.attcollation ` +
      `where a.attnum > 0 and not a.attisdropped and ${KUL} order by 1, 2, 3`,
  ],
  [
    'kisit',
    `select n.nspname, c.conrelid::regclass::text, c.conname, c.contype, c.convalidated, c.condeferrable, ` +
      `pg_get_constraintdef(c.oid) from pg_constraint c join pg_namespace n on n.oid = c.connamespace ` +
      `where ${KUL} order by 1, 2, 3`,
  ],
  [
    'dizin',
    `select n.nspname, c.relname, pg_get_indexdef(c.oid), i.indisvalid, i.indisclustered from pg_index i ` +
      `join pg_class c on c.oid = i.indexrelid join pg_namespace n on n.oid = c.relnamespace where ${KUL} order by 1, 2`,
  ],
  [
    'tetikleyici',
    `select n.nspname, c.relname, t.tgname, t.tgenabled, pg_get_triggerdef(t.oid) from pg_trigger t ` +
      `join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace ` +
      `where not t.tgisinternal and ${KUL} order by 1, 2, 3`,
  ],
  [
    'politika',
    'select schemaname, tablename, policyname, permissive, roles::text, cmd, qual, with_check from pg_policies order by 1, 2, 3',
  ],
  [
    'islev',
    `select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid), pg_get_userbyid(p.proowner), ` +
      `${ACL('p.proacl')}, md5(case when p.prokind in ('f', 'p') then pg_get_functiondef(p.oid) else p.prosrc end) ` +
      `from pg_proc p join pg_namespace n on n.oid = p.pronamespace where ${KUL} order by 1, 2, 3`,
  ],
  [
    'tur',
    `select n.nspname, t.typname, t.typtype, pg_get_userbyid(t.typowner), ${ACL('t.typacl')}, ` +
      `(select string_agg(enumlabel, ',' order by enumsortorder) from pg_enum e where e.enumtypid = t.oid) ` +
      `from pg_type t join pg_namespace n on n.oid = t.typnamespace where ${KUL} order by 1, 2`,
  ],
  [
    'sayac',
    'select schemaname, sequencename, sequenceowner, last_value, increment_by, start_value, cache_size ' +
      'from pg_sequences order by 1, 2',
  ],
  [
    'varsayilanHak',
    `select pg_get_userbyid(d.defaclrole), coalesce(n.nspname, '-'), d.defaclobjtype, ${ACL('d.defaclacl')} ` +
      'from pg_default_acl d left join pg_namespace n on n.oid = d.defaclnamespace order by 1, 2, 3',
  ],
  [
    'uzanti',
    'select e.extname, e.extversion, n.nspname, pg_get_userbyid(e.extowner), ' +
      "coalesce((select string_agg(x::regclass::text, ',' order by x::regclass::text) from unnest(e.extconfig) x), '-') " +
      'from pg_extension e join pg_namespace n on n.oid = e.extnamespace order by 1',
  ],
  [
    'yayin',
    'select p.pubname, pg_get_userbyid(p.pubowner), p.puballtables, p.pubinsert, ' +
      "(select string_agg(x.prrelid::regclass::text, ',' order by x.prrelid::regclass::text) " +
      'from pg_publication_rel x where x.prpubid = p.oid) from pg_publication p order by 1',
  ],
  ['olayTetikleyicisi', 'select evtname, evtevent, evtenabled from pg_event_trigger order by 1'],
  [
    'veritabani',
    'select datname, pg_get_userbyid(datdba), pg_encoding_to_char(encoding), datlocprovider, datlocale, datcollate, ' +
      `datctype, ${ACL('datacl')} from pg_database where datname = 'postgres'`,
  ],
  [
    'ayar',
    "select coalesce(d.datname, '-'), coalesce(r.rolname, '-'), " +
      "(select string_agg(x, '|' order by x) from unnest(s.setconfig) x) from pg_db_role_setting s " +
      'left join pg_database d on d.oid = s.setdatabase left join pg_roles r on r.oid = s.setrole order by 1, 2',
  ],
  [
    'rol',
    'select rolname, rolsuper, rolinherit, rolcreaterole, rolcreatedb, rolcanlogin, rolreplication, rolbypassrls, ' +
      "rolconnlimit from pg_roles where rolname not like 'pg\\_%' order by 1",
  ],
  [
    'uyelik',
    'select pg_get_userbyid(roleid), pg_get_userbyid(member), admin_option, inherit_option, set_option, ' +
      "pg_get_userbyid(grantor) from pg_auth_members where pg_get_userbyid(member) not like 'pg\\_%' order by 1, 2",
  ],
  [
    'aciklama',
    'select classoid::regclass::text, md5(description), count(*) from pg_description where objoid >= 16384 ' +
      'group by 1, 2 order by 1, 2',
  ],
  ['buyukNesne', 'select count(*) from pg_largeobject_metadata'],
];

const TABLOLAR =
  "select format('%I.%I', n.nspname, c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace " +
  `where c.relkind = 'r' and ${KUL} order by 1`;

class KosuHatasi extends Error {}

async function* akis(parcalar: readonly Buffer[]): AsyncGenerator<Uint8Array> {
  for (const parca of parcalar) yield parca;
}

function rastgeleSirlar(): VeritabaniSirlari {
  const uret = (bayt: number): string => crypto.randomBytes(bayt).toString('base64url');
  return { postgresParolasi: uret(24), authenticatorParolasi: uret(24), jwtGizlisi: uret(36) };
}

async function satirlar(postgres: PostgresDenetcisi, sql: string, etiket: string): Promise<string[]> {
  const sonuc = await postgres.psql(`set search_path = '';\n${sql}`, { zamanAsimiMs: SORGU_SURESI_MS });
  if (sonuc.cikisKodu !== 0) throw new KosuHatasi(`${etiket} sorgusu başarısız (psql çıkış ${sonuc.cikisKodu})`);
  return sonuc.stdout.split('\n').filter((s) => s !== '' && s !== 'SET');
}

type Goruntu = Map<string, string[]>;

async function goruntuAl(postgres: PostgresDenetcisi): Promise<Goruntu> {
  const goruntu: Goruntu = new Map();
  for (const [ad, sql] of KATALOG) goruntu.set(ad, await satirlar(postgres, sql, ad));
  const tablolar = await satirlar(postgres, TABLOLAR, 'tablo listesi');
  const sorgu = tablolar
    .map(
      (t) =>
        `select '${t.replaceAll("'", "''")}', count(*), ` +
        `coalesce(md5(string_agg(md5(x::text), '' order by md5(x::text))), '-') from ${t} x`,
    )
    .join(' union all ');
  goruntu.set('satir', tablolar.length === 0 ? [] : await satirlar(postgres, `${sorgu} order by 1`, 'satır'));
  return goruntu;
}

function karsilastir(kaynak: Goruntu, geri: Goruntu, yaz: (satir: string) => void): number {
  let toplam = 0;
  for (const [ad, a] of kaynak) {
    const b = geri.get(ad) ?? [];
    const kumeA = new Set(a);
    const kumeB = new Set(b);
    const yalnizKaynak = a.filter((x) => !kumeB.has(x));
    const yalnizGeri = b.filter((x) => !kumeA.has(x));
    const fark = yalnizKaynak.length + yalnizGeri.length;
    toplam += fark;
    yaz(`KATALOG ${ad} satir=${a.length}/${b.length} fark=${fark}`);
    for (const x of yalnizKaynak.slice(0, ORNEK_FARK)) yaz(`  KAYNAKTA ${x.slice(0, 200)}`);
    for (const x of yalnizGeri.slice(0, ORNEK_FARK)) yaz(`  GERIDE ${x.slice(0, 200)}`);
  }
  return toplam;
}

async function pgtapKos(postgres: PostgresDenetcisi, yaz: (satir: string) => void): Promise<DosyaKaydi[]> {
  const kur = await postgres.psql('create extension if not exists pgtap with schema extensions');
  if (kur.cikisKodu !== 0) throw new KosuHatasi(`pgTAP kurulamadı (psql çıkış ${kur.cikisKodu})`);
  const kayitlar: DosyaKaydi[] = [];
  for (const ad of testDosyalariniBul(TEST_DIZINI)) {
    const metin = metniHazirla(fs.readFileSync(path.join(TEST_DIZINI, ...ad.split('/')), 'utf8'));
    const baslangic = performance.now();
    let sonuc: PsqlSonucu;
    try {
      sonuc = await postgres.psql(metin, { zamanAsimiMs: DOSYA_SURESI_MS });
    } catch (hata) {
      // Zaman aşımı ya da süreç hatası dosyayı kırık yapar; koşu sürer.
      sonuc = { cikisKodu: -1, stdout: '', stderr: hata instanceof Error ? hata.message : String(hata) };
    }
    const kayit = dosyaDegerlendir(ad, sonuc, Math.round(performance.now() - baslangic));
    if (kayit.kirik) yaz(`KIRIK ${kayit.ok}/${kayit.plan ?? '?'} ${ad} (${kayit.neden})`);
    kayitlar.push(kayit);
  }
  return kayitlar;
}

async function main(argv: readonly string[], yaz: (satir: string) => void, maskeler: VeritabaniSirlari[]): Promise<number> {
  const argumanlar = argumanlariCoz(argv);
  if ('hata' in argumanlar || argumanlar.tur !== 'tam') {
    throw new KosuHatasi(
      'kullanım: node arac/yedek-parite.ts --beklenen-dosya <N> --beklenen-iddia <M> (ikisi de zorunlu)',
    );
  }
  const beklenen = argumanlar.beklenen;
  const ana = yollariCoz({ paketli: false, kaynakKoku: KOK, ortam: process.env });
  const kokYollari = (alt: string): Yollar => ({
    ...yollariCoz({ paketli: false, kaynakKoku: KOK, ortam: { ILKADIM_VERI: path.join(ana.veriKoku, alt) } }),
    portlar: { pg: 0, postgrest: 0 },
  });
  const kaynak = kokYollari('kaynak');
  const geri = kokYollari('geri');
  for (const y of [kaynak, geri]) {
    if (fs.existsSync(y.veriKoku)) throw new KosuHatasi('veri kökünde kaynak ya da geri klasörü var; boş bir kök ver');
  }
  const kaynakSirlari = rastgeleSirlar();
  const geriSirlari = rastgeleSirlar();
  maskeler.push(kaynakSirlari, geriSirlari);
  const baslangic = performance.now();
  const denetciler: PostgresDenetcisi[] = [];
  try {
    const kaynakPg = (await veritabaniniHazirla({ yollar: kaynak, sirlar: kaynakSirlari, tohumDosyasi: TOHUM })).postgres;
    denetciler.push(kaynakPg);
    const kaynakGoruntu = await goruntuAl(kaynakPg);
    const dokum: Buffer[] = [];
    let bayt = 0;
    const dokumBaslangic = performance.now();
    await kaynakPg.dokumAl(async (parca) => {
      dokum.push(Buffer.from(parca));
      bayt += parca.length;
    });
    yaz(`DOKUM bayt=${bayt} sure=${Math.round(performance.now() - dokumBaslangic)} ms`);
    await kaynakPg.durdur();

    const kurBaslangic = performance.now();
    await dokumdenKur({ yollar: geri, sirlar: geriSirlari, dokum: akis(dokum) });
    yaz(`KURULUM sure=${Math.round(performance.now() - kurBaslangic)} ms`);
    const acilis = await veritabaniniHazirla({ yollar: geri, sirlar: geriSirlari });
    denetciler.push(acilis.postgres);
    yaz(`ACILIS kurulum=${acilis.sonuc.kurulum} uygulanan=${acilis.sonuc.uygulanan}`);
    let fark = acilis.sonuc.kurulum === 'mevcut' && acilis.sonuc.uygulanan === 0 ? 0 : 1;
    fark += karsilastir(kaynakGoruntu, await goruntuAl(acilis.postgres), yaz);

    const ozet = ozetle(await pgtapKos(acilis.postgres, yaz));
    yaz(`PGTAP dosya=${ozet.dosya} kirilan=${ozet.kirilan} toplam=${ozet.toplam} gecen=${ozet.gecen} basarisiz=${ozet.basarisiz}`);
    yaz(`SURE ${Math.round(performance.now() - baslangic)} ms`);
    yaz(`YEDEK_PARITE fark=${fark} dosya=${ozet.dosya} kirilan=${ozet.kirilan} toplam=${ozet.toplam}`);
    const tamam = fark === 0 && ozet.kirilan === 0 && ozet.dosya === beklenen.dosya && ozet.toplam === beklenen.iddia;
    return tamam ? 0 : 1;
  } finally {
    for (const d of denetciler) await d.durdur().catch(() => undefined);
    for (const [y, s] of [
      [kaynak, kaynakSirlari],
      [geri, geriSirlari],
    ] as const) {
      await postgresDenetcisi({ yollar: y, sirlar: s }).durdur().catch(() => undefined);
      fs.rmSync(y.veriKoku, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
    }
  }
}

if (import.meta.main) {
  const maskeler: VeritabaniSirlari[] = [];
  const maskeli = (metin: string): string => maskeler.reduce((m, s) => maskele(m, s), metin);
  const yaz = (satir: string): void => {
    process.stdout.write(`${maskeli(satir)}\n`);
  };
  try {
    process.exitCode = await main(process.argv.slice(2), yaz, maskeler);
  } catch (hata) {
    // Yalnız ileti yazılır: hata nesnesinin ayrıntısı psql çıktısı (satır) taşıyabilir.
    yaz(`YEDEK_PARITE_HATA ${(hata instanceof Error ? hata.message : String(hata)).replace(/\s+/g, ' ').slice(0, 500)}`);
    process.exitCode = 2;
  }
}
