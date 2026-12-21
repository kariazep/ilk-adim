// Sağlık katalog bekçisi (Y6-7 kartı G6). Gömülü veritabanı boş kökten gerçek migration klasörüyle kurulur; katalogda
// gövdesi iki sağlık tablosundan birini anan her `public` işlevi ya ağ geçidinin sağlık kapısı listesindedir ya da
// aşağıdaki gerekçeli istisna listesindedir. Yeni bir sağlık işlevi eklenirse bu test düşer: işlev ya kapıya girer ya
// da (dışarıdan çağrılamıyorsa) gerekçesiyle istisnaya.
// Geri gönderim 1 ile üç ek iddia: (a) iki tablonun üzerindeki ya da onlara başvuran her yabancı anahtar kısıtının
// adı iki tablo adından birini içerir (kapı kısıt adıyla gömmeyi böyle yakalar); (b) `public` şemasında iki tabloya
// bağlı görünüm / materyalize görünüm yok; (c) gövdesi beş salt sağlık işlevinden birini anan her `public` işlevi de
// kapı listesinde ya da gerekçeli istisnada.
// Standart çıktıya katalogdan çıkan tam liste yazılır: SAGLIK_KATALOG <imza> authenticated=<t|f> anon=<t|f> tur=<…>;
// SAGLIK_FK <kısıt> <tablo> -> <hedef>; SAGLIK_GORUNUM <ad> <tür>; SAGLIK_CAGIRAN <imza> authenticated=<t|f> tur=<…>
import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import { SAGLIK_DOSYA_TURLERI, SAGLIK_ISLEVLERI, SAGLIK_TABLOLARI } from '../src/cekirdek/gecit/saglik-kapisi.ts';
import { postgresDenetcisi, type PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { geciciKok } from './yardimci/gecici-kok.ts';

const SURE_SINIRI = 900_000;

// Kapının bildiği işlevler: beş salt sağlık işlevi + sağlık alanını yalnız Öğrenci Bilgi Formu'nda döndüren karma işlev
// (kapı onu form verisine bakarak kilitler).
const KAPI_ISLEVLERI = new Set([...SAGLIK_ISLEVLERI, 'get_registration_form_data']);

// Gerekçeli istisnalar (imza → gerekçe). Her biri ya tetikleyicidir ya da anon ve authenticated rolleri onu
// çağıramaz (aşağıdaki iddia ölçer); PostgREST üzerinden dışarıdan çağrılamaz.
const ISTISNALAR: ReadonlyMap<string, string> = new Map([
  [
    'set_location_id_default()',
    'tetikleyici (trigger döndürür; PostgREST çağıramaz, doğrudan çağrı reddedilir): yeni satırın location_id ' +
      'değerini çocuğun kaydından doldurur; medication_logs adı yalnız gövdedeki yorumda geçer, sağlık verisi okumaz',
  ],
  [
    'upgrade_legal_texts_v2(uuid,uuid)',
    'anon ve authenticated EXECUTE hakkı yok (yalnız bakım / DEFINER içi): hukuki metin sürümünü yükseltir; ' +
      'child_health_profiles adı yalnız gövdedeki yorumda geçer, sağlık verisi okumaz',
  ],
]);

interface Islev {
  imza: string;
  ad: string;
  authenticated: boolean;
  anon: boolean;
  tetikleyici: boolean;
}

const KATALOG_SORGUSU = `
select p.oid::regprocedure::text,
       p.proname,
       has_function_privilege('authenticated', p.oid, 'execute'),
       has_function_privilege('anon', p.oid, 'execute'),
       p.prorettype = 'trigger'::regtype
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and (p.prosrc ~ '\\mchild_health_profiles\\M' or p.prosrc ~ '\\mmedication_logs\\M')
 order by 1;
`;

const TABLO_DIZISI = `array[${SAGLIK_TABLOLARI.map((t) => `'public.${t}'::regclass`).join(', ')}]`;

// (a) iki tablonun üzerindeki ya da onlara başvuran yabancı anahtar kısıtları.
const FK_SORGUSU = `
select c.conname, c.conrelid::regclass::text, c.confrelid::regclass::text
  from pg_constraint c
 where c.contype = 'f'
   and (c.conrelid = any(${TABLO_DIZISI}) or c.confrelid = any(${TABLO_DIZISI}))
 order by 1;
`;

// (b) iki tabloya bağlı görünüm ve materyalize görünümler (her şema; iddia public için).
const GORUNUM_SORGUSU = `
select distinct v.oid::regclass::text, v.relkind, n.nspname
  from pg_depend d
  join pg_rewrite r on r.oid = d.objid
  join pg_class v on v.oid = r.ev_class
  join pg_namespace n on n.oid = v.relnamespace
 where d.classid = 'pg_rewrite'::regclass
   and d.refclassid = 'pg_class'::regclass
   and d.refobjid = any(${TABLO_DIZISI})
   and v.oid <> all(${TABLO_DIZISI})
 order by 1;
`;

// (c) adaylar: gövdesi beş salt sağlık işlevinden birini anan public işlevler; gövde onaltılık olarak döner (satır
// sonları psql çıktısını bölmesin). Çağrı süzgeci (yorum ayıklama + çağrı kalıbı) testte uygulanır.
const CAGIRAN_SORGUSU = `
select p.oid::regprocedure::text,
       p.proname,
       has_function_privilege('authenticated', p.oid, 'execute'),
       has_function_privilege('anon', p.oid, 'execute'),
       p.prorettype = 'trigger'::regtype,
       encode(convert_to(p.prosrc, 'UTF8'), 'hex')
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.prosrc ~ '\\m(${SAGLIK_ISLEVLERI.join('|')})\\M'
 order by 1;
`;

// (c) için: gövdeden satır yorumları (`--` … satır sonu), iç içe blok yorumları (`/* … */`) ve tek tırnaklı dize
// içerikleri atılır; çift tırnaklı adların tırnağı kaldırılır. Kalan metinde "beş addan biri + isteğe bağlı boşluk +
// `(`" (şema önekli ya da öneksiz) bir çağrıdır. G6'nın ilk iddiası (tablo adı) bu ayıklamayı KULLANMAZ.
function yorumlariAyikla(govde: string): string {
  let sonuc = '';
  let i = 0;
  while (i < govde.length) {
    const iki = govde.slice(i, i + 2);
    if (iki === '--') {
      const son = govde.indexOf('\n', i);
      i = son < 0 ? govde.length : son;
    } else if (iki === '/*') {
      let derinlik = 0;
      while (i < govde.length) {
        const parca = govde.slice(i, i + 2);
        if (parca === '/*') {
          derinlik += 1;
          i += 2;
        } else if (parca === '*/') {
          derinlik -= 1;
          i += 2;
          if (derinlik === 0) break;
        } else i += 1;
      }
      sonuc += ' ';
    } else if (govde[i] === "'") {
      i += 1;
      while (i < govde.length) {
        if (govde[i] === "'" && govde[i + 1] === "'") i += 2;
        else if (govde[i] === "'") break;
        else i += 1;
      }
      i += 1;
      sonuc += "''";
    } else {
      sonuc += govde[i];
      i += 1;
    }
  }
  return sonuc;
}

const CAGRI = new RegExp(`(?<![a-z0-9_$])(?:public\\s*\\.\\s*)?(?:${SAGLIK_ISLEVLERI.join('|')})\\s*\\(`);

function saglikIslevCagiriyorMu(govde: string): boolean {
  return CAGRI.test(yorumlariAyikla(govde).replaceAll('"', '').toLowerCase());
}

function satirlar(stdout: string): string[][] {
  return stdout
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map((s) => s.split('|'));
}

// Y7-1 kartı P1-14: ağ geçidinin dosya kapısındaki iki tür = sunucu programının rıza isteyen türleri = arayüzün
// sağlık rızası türleri. Kaynak metinden okunur (program Deno'da, arayüz web paketinde koşar).
it('sağlık dosya türleri üç yerde aynı küme (kapı, manage-child-documents, arayüz)', () => {
  const depoKoku = path.resolve(import.meta.dirname, '..', '..', '..');
  const dizi = (dosya: string, kalip: RegExp): string[] => {
    const metin = fs.readFileSync(path.join(depoKoku, dosya), 'utf8');
    const govde = kalip.exec(metin)?.[1];
    expect(govde, dosya).toBeDefined();
    return [...(govde ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
  };
  const program = dizi(
    'supabase/functions/manage-child-documents/index.ts',
    /const RIZA_GEREKEN_TURLER = new Set\(\[([^\]]*)\]\)/,
  );
  const arayuz = dizi(
    'apps/web/src/features/settings/components/evrak-katalog-listesi.tsx',
    /export const SAGLIK_RIZASI_TURLERI = \[([^\]]*)\]/,
  );
  const kapi = [...SAGLIK_DOSYA_TURLERI].sort();
  expect(kapi).toHaveLength(2);
  expect(program).toEqual(kapi);
  expect(arayuz).toEqual(kapi);
});

it('yorum ayıklama ve çağrı kalıbı (c): yorumdaki anma eşleşmez, gerçek çağrı eşleşir', () => {
  expect(saglikIslevCagiriyorMu("-- send_message/save_health_profile'daki abonelik\nselect 1;")).toBe(false);
  expect(saglikIslevCagiriyorMu('/* get_child_health_summary(p_org, p_child) İLE aynı */ select 1;')).toBe(false);
  expect(saglikIslevCagiriyorMu('/* dış /* iç log_medication( */ hâlâ yorum */ select 1;')).toBe(false);
  expect(saglikIslevCagiriyorMu("select 'log_medication(' as metin;")).toBe(false);
  expect(saglikIslevCagiriyorMu('select my_log_medication(x);')).toBe(false);
  expect(saglikIslevCagiriyorMu('select log_medication_x(x);')).toBe(false);
  expect(saglikIslevCagiriyorMu('perform log_medication(p_org, p_child, x, y, z);')).toBe(true);
  expect(saglikIslevCagiriyorMu('select * from public.get_child_health_summary (p_org, p_child);')).toBe(true);
  expect(saglikIslevCagiriyorMu('v := public . save_health_profile(a, b, c); -- kayıt')).toBe(true);
  expect(saglikIslevCagiriyorMu('select "public"."get_org_health_roster"(a, b);')).toBe(true);
  expect(saglikIslevCagiriyorMu("select 'x--y', LOG_HEALTH_EXPORT(a);")).toBe(true);
  expect(saglikIslevCagiriyorMu('select 1; -- yorum\nperform log_health_export(a);')).toBe(true);
});

it('gövdesi sağlık tablosu anan her public işlevi kapı listesinde ya da gerekçeli istisnada', async () => {
  const kok = await geciciKok();
  let postgres: PostgresDenetcisi | null = null;
  try {
    const hazir = await veritabaniniHazirla({ yollar: kok.yollar, sirlar: kok.sirlar });
    postgres = hazir.postgres;
    const sonuc = await postgres.psql(KATALOG_SORGUSU);
    expect(sonuc.cikisKodu, sonuc.stderr).toBe(0);
    const islevler: Islev[] = sonuc.stdout
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s !== '')
      .map((satir) => {
        const [imza, ad, authenticated, anon, tetikleyici] = satir.split('|');
        return { imza, ad, authenticated: authenticated === 't', anon: anon === 't', tetikleyici: tetikleyici === 't' };
      });
    // console.log DEĞİL: vitest ajan ortamında geçen testlerin konsol çıktısını gizler.
    for (const i of islevler) {
      const tur = KAPI_ISLEVLERI.has(i.ad) ? 'kapi' : ISTISNALAR.has(i.imza) ? 'istisna' : 'LISTEDE-YOK';
      process.stdout.write(
        `SAGLIK_KATALOG ${i.imza} authenticated=${i.authenticated ? 't' : 'f'} anon=${i.anon ? 't' : 'f'} ` +
          `tetikleyici=${i.tetikleyici ? 't' : 'f'} tur=${tur}\n`,
      );
    }

    // Kör tarama sigortası: sorgu en az bilinen sağlık işlevlerini bulur.
    expect(islevler.map((i) => i.ad)).toEqual(expect.arrayContaining(['get_child_health_summary', 'save_health_profile']));

    // Ana iddia: listede olmayan işlev yok.
    const listedeOlmayan = islevler.filter((i) => !KAPI_ISLEVLERI.has(i.ad) && !ISTISNALAR.has(i.imza));
    expect(listedeOlmayan).toEqual([]);

    // İstisnalar dışarıdan çağrılamaz: tetikleyicidir ya da anon / authenticated EXECUTE hakkı yoktur.
    const cagrilabilirIstisna = islevler.filter(
      (i) => ISTISNALAR.has(i.imza) && !i.tetikleyici && (i.authenticated || i.anon),
    );
    expect(cagrilabilirIstisna).toEqual([]);

    // İstisna listesi bayatlamaz: her istisna katalogda hâlâ sağlık tablosu anar.
    expect([...ISTISNALAR.keys()].filter((imza) => !islevler.some((i) => i.imza === imza))).toEqual([]);

    // Kapının saydığı her işlev katalogda var (ad bayatlamaz).
    const varOlanlar = await postgres.psql(
      "select string_agg(distinct p.proname, ',' order by p.proname) from pg_proc p " +
        "join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = any(array[" +
        [...KAPI_ISLEVLERI].map((ad) => `'${ad}'`).join(',') +
        ']);',
    );
    expect(varOlanlar.cikisKodu, varOlanlar.stderr).toBe(0);
    expect(varOlanlar.stdout.trim().split(',')).toEqual([...KAPI_ISLEVLERI].sort());

    // (a) yabancı anahtar kısıtlarının adı tablo adını içerir.
    const fk = await postgres.psql(FK_SORGUSU);
    expect(fk.cikisKodu, fk.stderr).toBe(0);
    const kisitlar = satirlar(fk.stdout).map(([ad, tablo, hedef]) => ({ ad, tablo, hedef }));
    for (const k of kisitlar) process.stdout.write(`SAGLIK_FK ${k.ad} ${k.tablo} -> ${k.hedef}\n`);
    expect(kisitlar.length).toBeGreaterThan(0);
    expect(kisitlar.filter((k) => !SAGLIK_TABLOLARI.some((t) => k.ad.toLowerCase().includes(t)))).toEqual([]);

    // (b) public şemasında iki tabloya bağlı görünüm yok.
    const gorunum = await postgres.psql(GORUNUM_SORGUSU);
    expect(gorunum.cikisKodu, gorunum.stderr).toBe(0);
    const gorunumler = satirlar(gorunum.stdout).map(([ad, tur, sema]) => ({ ad, tur, sema }));
    for (const g of gorunumler) process.stdout.write(`SAGLIK_GORUNUM ${g.ad} ${g.tur} ${g.sema}\n`);
    expect(gorunumler.filter((g) => g.sema === 'public')).toEqual([]);

    // (c) sağlık işlevini çağıran her işlev kapı listesinde ya da gerekçeli istisnada; istisna dışarıdan çağrılamaz.
    const cagiran = await postgres.psql(CAGIRAN_SORGUSU);
    expect(cagiran.cikisKodu, cagiran.stderr).toBe(0);
    const adaylar = satirlar(cagiran.stdout).map(([imza, ad, authenticated, anon, tetikleyici, hex]) => ({
      imza,
      ad,
      authenticated: authenticated === 't',
      anon: anon === 't',
      tetikleyici: tetikleyici === 't',
      cagiriyor: saglikIslevCagiriyorMu(Buffer.from(hex, 'hex').toString('utf8')),
    }));
    expect(adaylar.length).toBeGreaterThan(0);
    for (const i of adaylar.filter((a) => !a.cagiriyor)) process.stdout.write(`SAGLIK_CAGIRAN_DUSEN ${i.imza}\n`);
    const cagiranlar: Islev[] = adaylar.filter((a) => a.cagiriyor);
    for (const i of cagiranlar) {
      const tur = KAPI_ISLEVLERI.has(i.ad) ? 'kapi' : ISTISNALAR.has(i.imza) ? 'istisna' : 'LISTEDE-YOK';
      process.stdout.write(
        `SAGLIK_CAGIRAN ${i.imza} authenticated=${i.authenticated ? 't' : 'f'} anon=${i.anon ? 't' : 'f'} tur=${tur}\n`,
      );
    }
    expect(cagiranlar.filter((i) => !KAPI_ISLEVLERI.has(i.ad) && !ISTISNALAR.has(i.imza))).toEqual([]);
    expect(
      cagiranlar.filter((i) => ISTISNALAR.has(i.imza) && !i.tetikleyici && (i.authenticated || i.anon)),
    ).toEqual([]);
  } finally {
    await (postgres ?? postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar })).durdur();
    await kok.temizle();
  }
}, SURE_SINIRI);
