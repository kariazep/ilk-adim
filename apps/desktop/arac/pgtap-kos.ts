// Gömülü pgTAP koşucusu (Y6-2 kartı P4, G10, G11, G14):
//
//   ILKADIM_VERI=<boş ASCII klasör> node arac/pgtap-kos.ts --beklenen-dosya <N> --beklenen-iddia <M>
//   ILKADIM_VERI=<boş ASCII klasör> node arac/pgtap-kos.ts --dosya <ad>
//
// Tek kullanımlık bir küme kurar (veritabaniniHazirla, rastgele sırlar, tohum supabase/seed.sql), içine pgTAP'i kurar
// (`create extension if not exists pgtap with schema extensions`; dosyaları önce arac/pgtap-kur.ts koyar) ve
// supabase/tests altındaki BÜTÜN .sql dosyalarını (alt klasörler dahil) ada göre sayısal sırayla koşar. Her dosya
// metniHazirla'dan geçip postgres.psql ile gider; --single-transaction YOK: dosyalar kendi begin / rollback bloğunu
// taşır. Denemedeki koşucudan taşındı (spike/yerel-windows/arac/pgtap-kos.mjs); deneme yalnız database klasörünü
// tarıyor, ölçüm dosyası yazıyor ve beklenen sayı almıyordu.
//
// Kırık dosya: psql çıkışı 0 değil, plan satırı (1..N) yok, koşan iddia sayısı plana eşit değil ya da en az bir
// `not ok` var. Koşu öncesi ve sonrası public, auth ve storage tablolarının satır sayımları karşılaştırılır (testler
// veri bırakmamalı: veriDegisti).
//
// Sahte yeşile karşı (G14): tam koşuda beklenen dosya ve iddia sayısı ZORUNLU argümandır; yoksa küme kurulmadan
// çıkış 2. Kökte `pg` klasörü varsa hiçbir şeye dokunmadan çıkış 2 ("boş kök ver"). Araç finally içinde sunucuyu
// durdurur ve kendi kurduğu pg, calisma, gunluk klasörlerini siler. Ölçüm dosyası yazılmaz (G11). Sırlar yalnız
// bellekte yaşar; çıktıya giden her metin maskelenir.
//
// Son satır: `PGTAP dosya=<n> kirilan=<n> toplam=<n> gecen=<n> basarisiz=<n> veriDegisti=<0|1>`. Çıkış 0 ancak
// kirilan 0, basarisiz 0, veriDegisti 0 ve (tam koşuda) dosya ve toplam beklenene eşitse; değilse 1. Koşu
// yapılamadıysa (argüman, dolu kök, kurulum hatası) son satır `PGTAP_HATA <neden>`, çıkış 2.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { metniHazirla, veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import type { PostgresDenetcisi, PsqlSonucu } from '../src/cekirdek/surec/postgres.ts';
import { maskele, type VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';
import { yollariCoz, type Yollar } from '../src/cekirdek/yollar.ts';

const KOK = path.resolve(import.meta.dirname, '..');
const TEST_DIZINI = path.join(KOK, '..', '..', 'supabase', 'tests');
const TOHUM = path.join(KOK, '..', '..', 'supabase', 'seed.sql');

const DOSYA_SURESI_MS = 600_000;
const HATA_SINIRI = 2000;

// ---------------------------------------------------------------------------
// TAP ayrıştırma ve dosya kaydı (saf)
// ---------------------------------------------------------------------------

const PLAN = /^(\d+)\.\.(\d+)$/;
const OK = /^ok (\d+)(?: - (.*))?$/;
const NOT_OK = /^not ok (\d+)(?: - (.*))?$/;
const OZET_TANISI = /^#\s*Looks like you\b/;
const BILDIRIM_DEVAMI = /^(DETAIL|HINT|CONTEXT|QUERY|LOCATION):/;

export interface BasarisizIddia {
  no: number;
  aciklama: string;
  tani: string[];
}

export interface TapSonucu {
  plan: number | null;
  ok: number;
  notOk: number;
  basarisizlar: BasarisizIddia[];
}

// Plan sayısı ilk plan satırının ikinci sayısıdır. Tanı satırları (#) yalnız hemen önceki TAP satırı `not ok` ise
// ona eklenir; "# Looks like you …" özetleri alınmaz. Komut etiketleri (BEGIN, INSERT 0 1 …) yok sayılır.
export function tapAyristir(metin: string): TapSonucu {
  const sonuc: TapSonucu = { plan: null, ok: 0, notOk: 0, basarisizlar: [] };
  let son: BasarisizIddia | null = null;
  for (const ham of metin.split('\n')) {
    const satir = ham.endsWith('\r') ? ham.slice(0, -1) : ham;
    let es = PLAN.exec(satir);
    if (es) {
      if (sonuc.plan === null) sonuc.plan = Number(es[2]);
      son = null;
      continue;
    }
    es = OK.exec(satir);
    if (es) {
      sonuc.ok += 1;
      son = null;
      continue;
    }
    es = NOT_OK.exec(satir);
    if (es) {
      sonuc.notOk += 1;
      son = { no: Number(es[1]), aciklama: es[2] ?? '', tani: [] };
      sonuc.basarisizlar.push(son);
      continue;
    }
    if (son !== null && satir.startsWith('#') && !OZET_TANISI.test(satir)) son.tani.push(satir.replace(/^#\s?/, ''));
  }
  return sonuc;
}

// psql stderr'inden NOTICE satırları (ve devam satırları) ile boş satırlar atılır: her dosyanın basdığı
// 'extension "pgtap" already exists' bildirimi asıl hatayı örtmesin.
export function hataSatirlariniSuz(stderr: string): string {
  const kalan: string[] = [];
  let bildirimde = false;
  for (const ham of stderr.split('\n')) {
    const satir = ham.endsWith('\r') ? ham.slice(0, -1) : ham;
    if (satir.includes('NOTICE:')) {
      bildirimde = true;
      continue;
    }
    if (bildirimde && BILDIRIM_DEVAMI.test(satir)) continue;
    if (satir.trim() === '') continue;
    bildirimde = false;
    kalan.push(satir);
  }
  return kalan.join('\n');
}

export interface DosyaKaydi extends TapSonucu {
  ad: string;
  kirik: boolean;
  neden: string | null;
  hata: string;
  ms: number;
}

export function dosyaDegerlendir(ad: string, sonuc: PsqlSonucu, ms = 0): DosyaKaydi {
  const tap = tapAyristir(sonuc.stdout);
  let neden: string | null = null;
  if (sonuc.cikisKodu !== 0) neden = `psql çıkış ${sonuc.cikisKodu}`;
  else if (tap.plan === null) neden = 'plan satırı yok';
  else if (tap.ok + tap.notOk !== tap.plan) neden = `plan ${tap.plan}, koşan ${tap.ok + tap.notOk}`;
  else if (tap.notOk > 0) neden = `${tap.notOk} iddia başarısız`;
  const hata = neden !== null && sonuc.cikisKodu !== 0 ? hataSatirlariniSuz(sonuc.stderr).slice(0, HATA_SINIRI) : '';
  return { ad, ...tap, kirik: neden !== null, neden, hata, ms };
}

export interface Ozet {
  dosya: number;
  kirilan: number;
  toplam: number;
  gecen: number;
  basarisiz: number;
}

export function ozetle(kayitlar: readonly DosyaKaydi[]): Ozet {
  const ozet: Ozet = { dosya: kayitlar.length, kirilan: 0, toplam: 0, gecen: 0, basarisiz: 0 };
  for (const k of kayitlar) {
    if (k.kirik) ozet.kirilan += 1;
    ozet.toplam += k.ok + k.notOk;
    ozet.gecen += k.ok;
    ozet.basarisiz += k.notOk;
  }
  return ozet;
}

export function sonSatir(ozet: Ozet, veriDegisti: boolean): string {
  return (
    `PGTAP dosya=${ozet.dosya} kirilan=${ozet.kirilan} toplam=${ozet.toplam} gecen=${ozet.gecen} ` +
    `basarisiz=${ozet.basarisiz} veriDegisti=${veriDegisti ? 1 : 0}`
  );
}

// beklenen null: tek dosya kipi (sayı denetlenmez).
export function cikisKodunuBelirle(
  ozet: Ozet,
  veriDegisti: boolean,
  beklenen: { dosya: number; iddia: number } | null,
): 0 | 1 {
  if (ozet.kirilan !== 0 || ozet.basarisiz !== 0 || veriDegisti) return 1;
  if (beklenen !== null && (ozet.dosya !== beklenen.dosya || ozet.toplam !== beklenen.iddia)) return 1;
  return 0;
}

// ---------------------------------------------------------------------------
// Argümanlar ve dosya listesi
// ---------------------------------------------------------------------------

export type Argumanlar =
  | { tur: 'tam'; beklenen: { dosya: number; iddia: number } }
  | { tur: 'tek'; dosya: string };

const KULLANIM =
  'kullanım: node arac/pgtap-kos.ts --beklenen-dosya <N> --beklenen-iddia <M>  |  node arac/pgtap-kos.ts --dosya <ad>';

export function argumanlariCoz(argumanlar: readonly string[]): Argumanlar | { hata: string } {
  const degerler = new Map<string, string>();
  for (let i = 0; i < argumanlar.length; i += 2) {
    const ad = argumanlar[i];
    const deger = argumanlar[i + 1];
    if (!['--beklenen-dosya', '--beklenen-iddia', '--dosya'].includes(ad) || deger === undefined || deger === '') {
      return { hata: KULLANIM };
    }
    if (degerler.has(ad)) return { hata: KULLANIM };
    degerler.set(ad, deger);
  }
  const dosya = degerler.get('--dosya');
  if (dosya !== undefined) return degerler.size === 1 ? { tur: 'tek', dosya } : { hata: KULLANIM };
  const sayi = (ad: string): number | null => {
    const deger = degerler.get(ad);
    return deger !== undefined && /^\d+$/.test(deger) ? Number(deger) : null;
  };
  const beklenenDosya = sayi('--beklenen-dosya');
  const beklenenIddia = sayi('--beklenen-iddia');
  if (beklenenDosya === null || beklenenIddia === null) {
    return { hata: `tam koşuda --beklenen-dosya ve --beklenen-iddia zorunlu (G14); ${KULLANIM}` };
  }
  return { tur: 'tam', beklenen: { dosya: beklenenDosya, iddia: beklenenIddia } };
}

const SIRALAYICI = new Intl.Collator('en', { numeric: true });

// Alt klasörler dahil bütün .sql dosyaları; göreli ad / ayraçlı, ada göre sayısal sırayla.
export function testDosyalariniBul(dizin: string = TEST_DIZINI): string[] {
  if (!fs.existsSync(dizin) || !fs.statSync(dizin).isDirectory()) throw new Error(`test klasörü yok: ${dizin}`);
  const adlar: string[] = [];
  for (const girdi of fs.readdirSync(dizin, { recursive: true, withFileTypes: true })) {
    if (!girdi.isFile() || !girdi.name.toLowerCase().endsWith('.sql')) continue;
    adlar.push(path.relative(dizin, path.join(girdi.parentPath, girdi.name)).split(path.sep).join('/'));
  }
  if (adlar.length === 0) throw new Error(`test klasöründe .sql dosyası yok: ${dizin}`);
  return adlar.sort(SIRALAYICI.compare);
}

function tekDosyayiCoz(istenen: string, adlar: readonly string[]): string {
  const ad = istenen.replaceAll('\\', '/').replace(/^(\.\.\/)*supabase\/tests\//, '');
  const tam = ad.endsWith('.sql') ? ad : `${ad}.sql`;
  const eslesen = adlar.filter((a) => a === tam || a.endsWith(`/${tam}`));
  if (eslesen.length !== 1) throw new Error(`test dosyası tek anlamlı bulunamadı: ${tam} (eşleşen ${eslesen.length})`);
  return eslesen[0];
}

// ---------------------------------------------------------------------------
// Koşu (yan etkili)
// ---------------------------------------------------------------------------

// public, auth ve storage şemalarındaki her tablonun satır sayısı (bölümler üst tabloda sayılır).
const SAYIM_SQL =
  `select coalesce(string_agg(t.ad || '=' || (xpath('/row/c/text()', ` +
  `query_to_xml('select count(*) as c from ' || t.ad, false, true, '')))[1]::text, ' ' order by t.ad), '') ` +
  `from (select format('%I.%I', n.nspname, c.relname) as ad from pg_class c ` +
  `join pg_namespace n on n.oid = c.relnamespace ` +
  `where c.relkind in ('r', 'p') and not c.relispartition and n.nspname in ('public', 'auth', 'storage')) t`;

class KosuHatasi extends Error {}

// GocHatasi ve SurecHatasi'nin ayrinti alanı denetçinin maskelediği psql / sunucu çıktısıdır.
function hataMetni(hata: unknown): string {
  if (!(hata instanceof Error)) return String(hata);
  const ayrinti = 'ayrinti' in hata && typeof hata.ayrinti === 'string' ? hata.ayrinti.slice(0, 500) : '';
  return ayrinti !== '' ? `${hata.message} — ${ayrinti}` : hata.message;
}

function rastgeleSirlar(): VeritabaniSirlari {
  const uret = (bayt: number): string => crypto.randomBytes(bayt).toString('base64url');
  return { postgresParolasi: uret(24), authenticatorParolasi: uret(24), jwtGizlisi: uret(36) };
}

async function sorgu(postgres: PostgresDenetcisi, sql: string, etiket: string): Promise<string> {
  const sonuc = await postgres.psql(sql);
  if (sonuc.cikisKodu !== 0) {
    throw new KosuHatasi(`${etiket} başarısız: ${hataSatirlariniSuz(sonuc.stderr).slice(0, 500)}`);
  }
  return sonuc.stdout.trim();
}

async function dosyaKos(postgres: PostgresDenetcisi, ad: string): Promise<DosyaKaydi> {
  const baslangic = performance.now();
  const metin = metniHazirla(fs.readFileSync(path.join(TEST_DIZINI, ...ad.split('/')), 'utf8'));
  let sonuc: PsqlSonucu;
  try {
    sonuc = await postgres.psql(metin, { zamanAsimiMs: DOSYA_SURESI_MS });
  } catch (hata) {
    // Zaman aşımı ya da süreç hatası dosyayı kırık yapar; koşu sürer.
    sonuc = { cikisKodu: -1, stdout: '', stderr: hata instanceof Error ? hata.message : String(hata) };
  }
  return dosyaDegerlendir(ad, sonuc, Math.round(performance.now() - baslangic));
}

function dosyaSatiri(k: DosyaKaydi): string {
  const plan = k.plan ?? '?';
  if (!k.kirik) return `ok ${k.ok}/${plan} ${k.ad} ${k.ms} ms`;
  const ilk = k.hata.split('\n')[0].slice(0, 200);
  return `KIRIK ${k.ok}/${plan} ${k.ad} ${k.ms} ms (${k.neden})${ilk !== '' ? ` ${ilk}` : ''}`;
}

function ayrintiSatirlari(k: DosyaKaydi): string[] {
  const satirlar: string[] = [];
  for (const b of k.basarisizlar) {
    satirlar.push(`  BASARISIZ_IDDIA ${b.no} ${b.aciklama}`);
    for (const t of b.tani) satirlar.push(`    ${t}`);
  }
  for (const s of k.hata.split('\n')) if (s !== '') satirlar.push(`  HATA ${s}`);
  return satirlar;
}

// Araç yalnız kendi yarattığı klasörleri siler: koşudan önce var olan calisma / gunluk yerinde kalır.
function kendiKlasorleriniSil(yollar: Yollar, oncedenVar: ReadonlySet<string>): void {
  for (const klasor of [yollar.pgKumesi, yollar.calismaDizini, yollar.gunlukDizini]) {
    if (oncedenVar.has(klasor)) continue;
    fs.rmSync(klasor, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
}

async function main(argv: readonly string[], yaz: (satir: string) => void): Promise<number> {
  const argumanlar = argumanlariCoz(argv);
  if ('hata' in argumanlar) throw new KosuHatasi(argumanlar.hata);
  const yollar = yollariCoz({ paketli: false, kaynakKoku: KOK, ortam: process.env });
  if (fs.existsSync(yollar.pgKumesi)) {
    throw new KosuHatasi(`veri kökünde pg klasörü var; boş bir kök ver (${yollar.veriKoku})`);
  }
  const tumAdlar = testDosyalariniBul();
  const kosulacak = argumanlar.tur === 'tam' ? tumAdlar : [tekDosyayiCoz(argumanlar.dosya, tumAdlar)];

  const sirlar = rastgeleSirlar();
  const oncedenVar = new Set(
    [yollar.calismaDizini, yollar.gunlukDizini].filter((klasor) => fs.existsSync(klasor)),
  );
  const maskeli = (metin: string): string => maskele(metin, sirlar);
  const baslangic = performance.now();
  let postgres: PostgresDenetcisi | null = null;
  try {
    try {
      postgres = (await veritabaniniHazirla({ yollar, sirlar, tohumDosyasi: TOHUM })).postgres;
      await sorgu(postgres, 'create extension if not exists pgtap with schema extensions', 'pgTAP kurulumu');
    } catch (hata) {
      throw new KosuHatasi(maskeli(`küme kurulamadı: ${hataMetni(hata)}`));
    }
    const onceki = await sorgu(postgres, SAYIM_SQL, 'veri sayımı');
    const kayitlar: DosyaKaydi[] = [];
    for (const ad of kosulacak) {
      const kayit = await dosyaKos(postgres, ad);
      kayitlar.push(kayit);
      yaz(maskeli(dosyaSatiri(kayit)));
      if (argumanlar.tur === 'tek' || kayit.kirik) for (const s of ayrintiSatirlari(kayit)) yaz(maskeli(s));
    }
    const sonraki = await sorgu(postgres, SAYIM_SQL, 'veri sayımı');
    const veriDegisti = onceki !== sonraki;
    if (veriDegisti) {
      const once = new Set(onceki.split(' '));
      yaz(`VERI_DEGISTI ${sonraki.split(' ').filter((s) => !once.has(s)).join(' ')}`);
    }
    const ozet = ozetle(kayitlar);
    yaz(`SURE ${Math.round(performance.now() - baslangic)} ms`);
    yaz(sonSatir(ozet, veriDegisti));
    return cikisKodunuBelirle(ozet, veriDegisti, argumanlar.tur === 'tam' ? argumanlar.beklenen : null);
  } finally {
    try {
      await postgres?.durdur();
    } finally {
      kendiKlasorleriniSil(yollar, oncedenVar);
    }
  }
}

if (import.meta.main) {
  const yaz = (satir: string): void => {
    process.stdout.write(`${satir}\n`);
  };
  try {
    process.exitCode = await main(process.argv.slice(2), yaz);
  } catch (hata) {
    // Sır değerleri yalnız main içindedir ve çıktıya maskelenmeden gitmez; buradaki mesajlar denetçinin maskelediği
    // psql çıktısından ya da sır taşımayan hatalardan gelir.
    yaz(`PGTAP_HATA ${(hata instanceof Error ? hata.message : String(hata)).replace(/\s+/g, ' ').slice(0, 1000)}`);
    process.exitCode = 2;
  }
}
