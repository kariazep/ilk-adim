// Yedek alma (Y8-2 kartı A5, G8 – G12; kabul YY-1 … YY-5; Y8-3 kartı A2: iptal, göç başlığı, tek kopya — YG-7, YG-9).
// Gerçek ikililer, geçici ASCII kökler, sahte güvenli depo, tohum supabase/seed.sql. Kaynak arka uç tohumlu kökte
// açılır, sekiz kovaya dosya yüklenir; yedek çekirdekten kaynak arka ucun kilidi ve kümesiyle (YY-2'de arka ucun
// yedek yöneticisiyle) alınır ve boş köke geri yüklenip karşılaştırılır. Sunucu programı kabuğu tek, sahte bir programla kurulur
// (yedek programlara dokunmaz). Dosya deposu olduğu gibi koşar; test yalnız okumadan önce bir kanca çalıştırabilir
// (YY-2: kullanıcı işlemleri dosyalar okunurken araya girer) ve kırmızı kanıt için bekletmeyi kapatabilir.
// Parola, sır ve öğrenci adı test çıktısına yazılmaz.
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GuvenliDepo } from '../src/ana/guvenli-depo.ts';
import { arkaUcuBaslat, type ArkaUc } from '../src/cekirdek/arka-uc.ts';
import type { DiskOkuma } from '../src/cekirdek/disk-sifreleme/oku.ts';
import { dosyaDeposu, KOVALAR, type Kova } from '../src/cekirdek/dosyalar/depo.ts';
import type { YedekAlmaSonucu } from '../../../packages/shared/src/masaustu-kopru.js';
import { anahtarlariUret } from '../src/cekirdek/gecit/jwt.ts';
import { sonGocSurumu } from '../src/cekirdek/goc.ts';
import { gunlukAc } from '../src/cekirdek/gunluk.ts';
import { sirlariYukleVeyaUret } from '../src/cekirdek/sirlar.ts';
import { portAcikMi, SurecHatasi } from '../src/cekirdek/surec/ortak.ts';
import { postgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import type { VeritabaniSirlari } from '../src/cekirdek/vt-sirlari.ts';
import {
  yedegiKopyala,
  yedekAl,
  yedekHatasiEsle,
  type YedekIlerlemesi,
  type YedekSonucu,
} from '../src/cekirdek/yedek/al.ts';
import { geriYukle } from '../src/cekirdek/yedek/geri-yukle.ts';
import { yedekBasligiOku, yedegiAc } from '../src/cekirdek/yedek/kapsayici.ts';
import { yollariCoz, type Yollar } from '../src/cekirdek/yollar.ts';
import { SESSIZ_ISLER } from '../src/cekirdek/zamanlayici/isler.ts';

// Dosya deposu kancası: `okumadan` verilmişse ilk `oku` çağrısından önce bir kez beklenir; `bekletmeKapali` iken
// `silmeyiBeklet` hiçbir şeyi bekletmez (YY-2'nin kırmızı kanıtı için elle açılır, sonra geri kapatılır).
const depoKancasi = vi.hoisted(() => ({
  okumadan: null as null | (() => Promise<void>),
  bekletmeKapali: false,
}));
vi.mock('../src/cekirdek/dosyalar/depo.ts', async (asliniAl) => {
  const asil = await asliniAl<typeof import('../src/cekirdek/dosyalar/depo.ts')>();
  return {
    ...asil,
    dosyaDeposu: (girdi: Parameters<typeof asil.dosyaDeposu>[0]) => {
      const d = asil.dosyaDeposu(girdi);
      return {
        ...d,
        silmeyiBeklet: () => (depoKancasi.bekletmeKapali ? async () => undefined : d.silmeyiBeklet()),
        oku: async (kova: Kova, kimlik: string) => {
          const kanca = depoKancasi.okumadan;
          depoKancasi.okumadan = null;
          if (kanca !== null) await kanca();
          return d.oku(kova, kimlik);
        },
      };
    },
  };
});

const MASAUSTU_KOKU = path.resolve(import.meta.dirname, '..');
const DEPO_KOKU = path.resolve(MASAUSTU_KOKU, '..', '..');
const TOHUM = path.join(DEPO_KOKU, 'supabase', 'seed.sql');
const KOKEN = 'app://ilkadim';
const OTURUM_ANAHTARI = 'ilkadim-oturum';
const SURE = 600_000;
const PROGRAM = '0.0.0-deneme';
const AD_KALIBI = /^ILKADIM-\d{4}-\d{2}-\d{2}-\d{6}-[a-z-]+\.ilkyedek$/;

const tohumMetni = fs.readFileSync(TOHUM, 'utf8');
// Ad ile soyad birlikte: ekrandaki biçim ve şifresiz dökümün satır biçimi (sekmeyle ayrılmış sütunlar). Tek başına kısa
// ad (3 – 4 bayt) şifreli dosyanın rastgele baytlarında rastlantıyla geçer; kalıp olarak kullanılmaz.
const OGRENCI_ADLARI = [...tohumMetni.matchAll(/'([^']+)','([^']+)','\d{4}-\d{2}-\d{2}','(?:female|male)'/g)].flatMap(
  (m) => [`${m[1]} ${m[2]}`, `${m[1]}\t${m[2]}`],
);

// Sahte güvenli depo: "şifreli" veri açık metnin ters çevrilmiş base64'üdür (açık metin dosyada görünmez).
function sahteDepo(): GuvenliDepo {
  return {
    kullanilabilirMi: async () => true,
    sifrele: async (metin) => Buffer.from(Buffer.from(metin, 'utf8').toString('base64').split('').reverse().join('')),
    coz: async (veri) => ({
      metin: Buffer.from(veri.toString().split('').reverse().join(''), 'base64').toString('utf8'),
      yenidenSifrele: false,
    }),
  };
}

function bosPort(): Promise<number> {
  return new Promise((coz, reddet) => {
    const sunucu = net.createServer();
    sunucu.once('error', reddet);
    sunucu.listen({ host: '127.0.0.1', port: 0 }, () => {
      const { port } = sunucu.address() as net.AddressInfo;
      sunucu.close(() => coz(port));
    });
  });
}

async function yollarAl(kok: string): Promise<Yollar> {
  const yollar = yollariCoz({ paketli: false, kaynakKoku: MASAUSTU_KOKU, ortam: { ILKADIM_VERI: kok } });
  yollar.portlar = { pg: await bosPort(), postgrest: await bosPort() };
  yollar.gecitPortu = await bosPort();
  return yollar;
}

// Testin başında var olan geçici klasör girdileri; YY-3 yalnız sonradan gelenleri tarar.
const ONCEKI_GECICI = new Set(fs.readdirSync(os.tmpdir()));
const BASLANGIC = Date.now();
const kokler: string[] = [];

function kokAc(onek: string): string {
  const kok = fs.mkdtempSync(path.join(os.tmpdir(), `ilkadim-yedek-al-${onek}-`));
  kokler.push(kok);
  return kok;
}

function kokSil(kok: string): void {
  fs.rmSync(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

function gunlukMetni(kok: string): string {
  const dosya = path.join(kok, 'gunluk', 'ilkadim.log');
  return fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
}

function gunlukOlaylari(kok: string): Array<{ o: string; a?: Record<string, unknown> }> {
  return gunlukMetni(kok)
    .split('\n')
    .filter((s) => s !== '')
    .map((s) => JSON.parse(s) as { o: string; a?: Record<string, unknown> });
}

// Tek, sahte sunucu programı (kabuk en az bir program ister).
const efDizini = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-yedek-al-ef-'));
fs.mkdirSync(path.join(efDizini, 'deneme'));
fs.writeFileSync(path.join(efDizini, 'deneme', 'index.js'), "Deno.serve(() => new Response('ok'));\n");

const depo = sahteDepo();
const PAROLA = crypto.randomBytes(12).toString('base64url');
const diskOkuyucu = {
  kaynak: 'test-kipi' as const,
  oku: async (): Promise<DiskOkuma> => ({ ham: 1, sureMs: 0, hata: null }),
};

function baslat(yollar: Yollar, tohum = false): Promise<ArkaUc> {
  return arkaUcuBaslat({
    yollar,
    depo,
    anahtarKaliciMi: () => true,
    gunluk: gunlukAc({ dizin: yollar.gunlukDizini }),
    efDizini,
    izinliKoken: KOKEN,
    yoneticiAdi: 'Yönetici',
    tohumDosyasi: tohum ? TOHUM : undefined,
    diskOkuyucu,
    surum: PROGRAM,
  });
}

async function sirlariOku(yollar: Yollar): Promise<VeritabaniSirlari> {
  const { sirlar } = await sirlariYukleVeyaUret({
    dosya: yollar.sirDosyasi,
    depo,
    kurulumTamamMi: true,
    anahtarKaliciMi: () => true,
  });
  return sirlar;
}

async function servisAnahtariUret(yollar: Yollar, a: ArkaUc): Promise<string> {
  const sirlar = await sirlariOku(yollar);
  const anonYuk = JSON.parse(Buffer.from(a.baglanti.anonAnahtar.split('.')[1], 'base64url').toString('utf8')) as {
    iat: number;
  };
  return anahtarlariUret({ jwtGizlisi: sirlar.jwtGizlisi, simdi: () => anonYuk.iat * 1000 }).servis;
}

function istemciAl(a: ArkaUc) {
  const bellek = new Map<string, string>();
  const oturum = a.oturumAl();
  if (oturum !== null) bellek.set(OTURUM_ANAHTARI, JSON.stringify(oturum));
  return createClient(a.baglanti.adres, a.baglanti.anonAnahtar, {
    auth: {
      storageKey: OTURUM_ANAHTARI,
      detectSessionInUrl: false,
      autoRefreshToken: false,
      storage: {
        getItem: async (k: string) => bellek.get(k) ?? null,
        setItem: async (k: string, d: string) => void bellek.set(k, d),
        removeItem: async (k: string) => void bellek.delete(k),
      },
    },
  });
}

async function bekleKadar(kosul: () => boolean | Promise<boolean>, ms = 120_000): Promise<void> {
  const son = Date.now() + ms;
  while (!(await kosul())) {
    if (Date.now() > son) throw new Error('koşul zamanında sağlanmadı');
    await new Promise((c) => setTimeout(c, 200));
  }
}

// Bütün tabloların satır sayısı ve içerik özeti (şema.tablo=sayı:md5), tek metin.
const OZET_SQL = `select string_agg(format('%s.%s=%s', n.nspname, c.relname,
  (xpath('/row/x/text()', query_to_xml(format(
    'select count(*)::text || '':'' || coalesce(md5(string_agg(t::text, E''\\n'' order by t::text)), '''') as x from %I.%I t',
    n.nspname, c.relname), false, true, '')))[1]::text), E'\\n' order by n.nspname, c.relname)
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p') and n.nspname not in ('pg_catalog', 'information_schema')
  and n.nspname not like 'pg_toast%' and n.nspname not like 'pg_temp%';`;

// Kökün kümesini (arka uç kapalıyken) açar, sorguyu koşar, kapatır.
async function kumedeSorgula(yollar: Yollar, sql: string): Promise<string> {
  const pg = postgresDenetcisi({ yollar, sirlar: await sirlariOku(yollar) });
  await pg.baslat();
  try {
    const sonuc = await pg.psql(sql);
    if (sonuc.cikisKodu !== 0) throw new Error(`sorgu düştü (${sonuc.cikisKodu})`);
    return sonuc.stdout.trim();
  } finally {
    await pg.durdur();
  }
}

function diskDosyalari(dosyalarDizini: string): Map<string, Buffer> {
  const sonuc = new Map<string, Buffer>();
  for (const kova of KOVALAR) {
    const dizin = path.join(dosyalarDizini, kova);
    if (!fs.existsSync(dizin)) continue;
    for (const g of fs.readdirSync(dizin, { recursive: true, withFileTypes: true })) {
      if (g.isFile()) sonuc.set(`${kova}/${g.name}`, fs.readFileSync(path.join(g.parentPath, g.name)));
    }
  }
  return sonuc;
}

function hedefAc(ad: string): string {
  const kok = kokAc('hedef');
  const dizin = path.join(kok, ad);
  fs.mkdirSync(dizin);
  return dizin;
}

// Kök ya da hedefte yasak içerik: PGDMP imzalı dosya ya da öğrenci adı (UTF-8 ve UTF-16). `pg` ve `dosyalar`
// klasörlerine girilmez (kümenin ve dosya deposunun kendisi).
const KALIPLAR = OGRENCI_ADLARI.flatMap((ad) => [Buffer.from(ad, 'utf8'), Buffer.from(ad, 'utf16le')]);

function dosyaYasakMi(yol: string): boolean {
  try {
    if (fs.statSync(yol).size > 64 * 1024 * 1024) return false;
    const veri = fs.readFileSync(yol);
    return veri.subarray(0, 5).toString('latin1') === 'PGDMP' || KALIPLAR.some((k) => veri.includes(k));
  } catch {
    return false; // bu arada silindi ya da kilitli
  }
}

function yasakDosyalar(klasorler: readonly string[]): string[] {
  const bulunan: string[] = [];
  const gez = (dizin: string): void => {
    let girdiler: fs.Dirent[];
    try {
      girdiler = fs.readdirSync(dizin, { withFileTypes: true });
    } catch {
      return;
    }
    for (const g of girdiler) {
      const yol = path.join(dizin, g.name);
      if (g.isDirectory()) {
        if (g.name !== 'pg' && g.name !== 'dosyalar') gez(yol);
      } else if (g.isFile() && dosyaYasakMi(yol)) {
        bulunan.push(yol);
      }
    }
  };
  for (const k of klasorler) gez(k);
  return bulunan;
}

// Geçici klasörde testten sonra açılan girdiler gezilir; önceden var olan üst düzey dosyalar yalnız testten sonra
// değiştiyse okunur (önceden var olan klasörler bu testin değildir).
function geciciKlasordeYasak(): string[] {
  const tmp = os.tmpdir();
  const bulunan: string[] = [];
  for (const g of fs.readdirSync(tmp, { withFileTypes: true })) {
    const yol = path.join(tmp, g.name);
    if (g.isDirectory()) {
      if (!ONCEKI_GECICI.has(g.name)) bulunan.push(...yasakDosyalar([yol]));
      continue;
    }
    if (!g.isFile()) continue;
    let yeni = !ONCEKI_GECICI.has(g.name);
    if (!yeni) {
      try {
        yeni = fs.statSync(yol).mtimeMs >= BASLANGIC;
      } catch {
        yeni = false;
      }
    }
    if (yeni && dosyaYasakMi(yol)) bulunan.push(yol);
  }
  return bulunan;
}

// Bu sürecin çocuğu ya da komut satırında köklerimizden biri geçen ikili süreçler.
function bizimSurecler(): Promise<string[]> {
  const sistem = process.env.SystemRoot ?? 'C:\\Windows';
  const komut =
    "Get-CimInstance Win32_Process -Filter \"Name='postgres.exe' OR Name='postgrest.exe' OR Name='pg_dump.exe' OR Name='pg_restore.exe' OR Name='pg_ctl.exe'\" | " +
    'ForEach-Object { "$($_.ParentProcessId)|$($_.Name)|$($_.CommandLine)" }';
  return new Promise((coz, reddet) => {
    execFile(
      path.join(sistem, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-Command', komut],
      { timeout: 60000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 },
      (hata, cikti) => {
        if (hata) {
          reddet(new Error('süreç listesi okunamadı'));
          return;
        }
        const satirlar = String(cikti).split(/\r?\n/).filter((s) => s.trim() !== '');
        coz(
          satirlar
            .filter((s) => {
              const [ebeveyn, , komutSatiri = ''] = s.split('|');
              return Number(ebeveyn) === process.pid || kokler.some((k) => komutSatiri.toLowerCase().includes(k.toLowerCase()));
            })
            .map((s) => s.split('|')[1]),
        );
      },
    );
  });
}

let kaynakKok = '';
let kaynakYollar: Yollar;
let kaynak: ArkaUc;
let servis = '';
let okul = '';
let parolasizSonuc: YedekSonucu | undefined;
let parolasizHedef = '';
// Yüklenen dosyalar: kova → (kimlik → içerik); adlar YY-2 için.
const yuklenen: Array<{ kova: Kova; ad: string; id: string; icerik: Buffer; tur: string }> = [];

function servisIstemcisi() {
  return createClient(kaynak.baglanti.adres, servis, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function kovalariOku(): Promise<Array<{ id: Kova; tur: string }>> {
  const yanit = await fetch(`http://127.0.0.1:${kaynakYollar.portlar.postgrest}/buckets?select=id,allowed_mime_types&order=id.asc`, {
    headers: { authorization: `Bearer ${servis}`, 'accept-profile': 'storage' },
  });
  expect(yanit.status).toBe(200);
  const satirlar = (await yanit.json()) as Array<{ id: Kova; allowed_mime_types: string[] }>;
  return satirlar.map((s) => ({ id: s.id, tur: s.allowed_mime_types[0] }));
}

async function yukle(kova: Kova, tur: string, icerik: Buffer): Promise<{ ad: string; id: string }> {
  const istemci = servisIstemcisi();
  const ad = `${okul}/yedek-${crypto.randomUUID()}/${crypto.randomUUID()}`;
  const adres = await istemci.storage.from(kova).createSignedUploadUrl(ad);
  expect(adres.error, kova).toBeNull();
  const yukleme = await istemci.storage.from(kova).uploadToSignedUrl(ad, adres.data?.token ?? '', icerik, { contentType: tur });
  expect(yukleme.error, kova).toBeNull();
  const yanit = await fetch(
    `http://127.0.0.1:${kaynakYollar.portlar.postgrest}/objects?select=id&bucket_id=eq.${kova}&name=eq.${encodeURIComponent(ad)}`,
    { headers: { authorization: `Bearer ${servis}`, 'accept-profile': 'storage' } },
  );
  const satirlar = (await yanit.json()) as Array<{ id: string }>;
  expect(satirlar, kova).toHaveLength(1);
  return { ad, id: satirlar[0].id };
}

// Kaynaktan bağımsız çağrılar için çekirdek girdileri (dosya deposu ayrı bir örnek; kaynak arka uç kilitli de açık da
// olabilir, yedek verisi kilitliyken de okunur).
async function cekirdekGirdisi(hedefler: readonly string[]) {
  return {
    yollar: kaynakYollar,
    program: PROGRAM,
    postgres: { dokumAl: async () => undefined },
    dosyalar: dosyaDeposu({ dosyalarDizini: kaynakYollar.dosyalarDizini }),
    kilit: { durum: () => kaynak.kilit.durum(), yedekVerisi: () => kaynak.kilit.yedekVerisi() },
    sirlar: await sirlariOku(kaynakYollar),
    gunluk: gunlukAc({ dizin: kaynakYollar.gunlukDizini }),
    neden: 'elle' as const,
    hedefler,
  };
}

// Y8-3: arka uç yedeği yöneticiden alır; hedef, ilerleme ve iptal denemeleri çekirdeği kaynak arka ucun kilidi ve
// kümesiyle doğrudan çağırır (dosya deposu ayrı bir örnek).
async function kaynakYedegi(
  g: Partial<Parameters<typeof yedekAl>[0]> & { hedefler: readonly string[] },
): Promise<YedekSonucu> {
  const girdi = await cekirdekGirdisi(g.hedefler);
  return yedekAl({ ...girdi, postgres: postgresDenetcisi({ yollar: kaynakYollar, sirlar: girdi.sirlar }), ...g });
}

function yerelYedekler(): string[] {
  return fs.existsSync(kaynakYollar.yedeklerDizini)
    ? fs.readdirSync(kaynakYollar.yedeklerDizini).filter((ad) => AD_KALIBI.test(ad))
    : [];
}

// Arka ucun yöneticisiyle elle yedek (ağ geçidinin dosya deposu: silme bekletmesi aynı nesnededir); dosya, yerel yedek
// klasörüne bu çağrıyla gelen tek yedektir.
async function yoneticiYedegi(): Promise<{ sonuc: YedekAlmaSonucu; dosya: string | null }> {
  const once = new Set(yerelYedekler());
  const sonuc = await kaynak.yedek.al('elle');
  const yeni = yerelYedekler().filter((ad) => !once.has(ad));
  return { sonuc, dosya: yeni.length === 1 ? path.join(kaynakYollar.yedeklerDizini, yeni[0]) : null };
}

// Bu sürecin başlattığı ya da köklerimizden birinde çalışan döküm aracı (G6: iptal edilen yedek pg_dump bırakmaz).
async function dokumAraclari(): Promise<string[]> {
  return (await bizimSurecler()).filter((ad) => ad.toLowerCase() === 'pg_dump.exe');
}

// Boş bir köke geri yükler; kök yolları döner.
async function bosKokeGeriYukle(dosya: string): Promise<Yollar> {
  const yollar = await yollarAl(kokAc('kopya'));
  const sonuc = await geriYukle({
    yollar,
    depo,
    anahtarKaliciMi: () => true,
    gunluk: gunlukAc({ dizin: yollar.gunlukDizini }),
    dosya,
    anahtar: { tur: 'parola', sir: PAROLA },
    eskiyiSakla: false,
  });
  expect(sonuc).toEqual({ tamam: true });
  return yollar;
}

beforeAll(async () => {
  expect(OGRENCI_ADLARI.length).toBeGreaterThan(0);
  kaynakKok = kokAc('kaynak');
  kaynakYollar = await yollarAl(kaynakKok);
  kaynak = await baslat(kaynakYollar, true);
  servis = await servisAnahtariUret(kaynakYollar, kaynak);

  // YY-4: parola yokken yedek alınmaz; hedefte hiçbir dosya kalmaz.
  parolasizHedef = hedefAc('parolasiz');
  parolasizSonuc = await kaynakYedegi({ neden: 'elle', hedefler: [parolasizHedef] });

  const hazirlama = await kaynak.kilit.parolaHazirla(PAROLA);
  expect(hazirlama.tamam).toBe(true);
  expect(await kaynak.kilit.parolaOnayla()).toBe(true);
  const { data } = await istemciAl(kaynak).from('organizations').select('id');
  okul = String(data?.[0]?.id ?? '');
  expect(okul).not.toBe('');
  // Açılış temizliği ve gece işlerinin ilk turu bitmeden yükleme başlamaz (veri yedekten önce durulsun).
  await bekleKadar(() => gunlukOlaylari(kaynakKok).some((s) => s.o === 'dosya-temizlik'));
  await bekleKadar(
    () =>
      gunlukOlaylari(kaynakKok).filter((s) => s.o === 'zamanlayici' || s.o === 'zamanlayici-hata').length >=
      SESSIZ_ISLER.length,
  );

  const kovalar = await kovalariOku();
  expect(kovalar.map((k) => k.id)).toEqual([...KOVALAR].sort());
  for (const { id: kova, tur } of kovalar) {
    for (const boy of [100, kova === 'documents' ? 1_500_000 : 70_000]) {
      const icerik = crypto.randomBytes(boy);
      const { ad, id } = await yukle(kova, tur, icerik);
      yuklenen.push({ kova, ad, id, icerik, tur });
    }
  }
}, SURE);

afterAll(async () => {
  await kaynak?.durdur();
  for (const kok of kokler) kokSil(kok);
  fs.rmSync(efDizini, { recursive: true, force: true });
  // Sona kalan süreç yok: bu sürecin çocuğu ya da köklerimizden birinde çalışan ikili.
  expect(await bizimSurecler()).toEqual([]);
}, SURE);

describe('yedekAl — tam döngü', () => {
  it('YY-1 — sekiz kovalı tohumlu kök yedeklenir, boş köke geri yüklenir: tablolar ve dosyalar aynı, kopya olağan açılır', async () => {
    const hedef = hedefAc('tam');
    const oncesi = await kumedeSorgulaCanli();
    const sonuc = await kaynakYedegi({ neden: 'elle', hedefler: [hedef] });
    expect(sonuc.tamam).toBe(true);
    if (!sonuc.tamam) return;
    expect(path.dirname(sonuc.dosya)).toBe(hedef);
    expect(path.basename(sonuc.dosya)).toMatch(AD_KALIBI);
    expect(sonuc.kopyaHatalari).toEqual([]);
    expect(fs.readdirSync(hedef)).toEqual([path.basename(sonuc.dosya)]);
    expect(sonuc.bayt).toBe(fs.statSync(sonuc.dosya).size);
    const baslik = await yedekBasligiOku(sonuc.dosya);
    expect(baslik).toMatchObject({ program: PROGRAM, neden: 'elle' });
    expect(await kumedeSorgulaCanli()).toBe(oncesi);

    const kopya = await bosKokeGeriYukle(sonuc.dosya);
    expect(await kumedeSorgula(kopya, OZET_SQL)).toBe(oncesi);
    const kaynakDosyalari = diskDosyalari(kaynakYollar.dosyalarDizini);
    const kopyaDosyalari = diskDosyalari(kopya.dosyalarDizini);
    expect([...kopyaDosyalari.keys()].sort()).toEqual([...kaynakDosyalari.keys()].sort());
    for (const [ad, veri] of kaynakDosyalari) expect(kopyaDosyalari.get(ad)?.equals(veri), ad).toBe(true);
    for (const y of yuklenen) expect(kopyaDosyalari.get(`${y.kova}/${y.id}`)?.equals(y.icerik), y.kova).toBe(true);

    const b = await baslat(kopya);
    try {
      expect(b.kilit.durum()).toBe('kilitli');
      expect(await b.kilit.ac(PAROLA)).toEqual({ tamam: true });
      const { data, error } = await istemciAl(b).from('organizations').select('id');
      expect(error).toBeNull();
      expect(data?.map((s) => s.id)).toEqual([okul]);
    } finally {
      await b.durdur();
    }
  }, SURE);
});

// Kaynak kümesinde (arka uç açıkken) özet sorgusu: kümeye yeni bağlantı açmadan arka ucun psql'i yok; sırlarla
// doğrudan psql koşulur.
async function kumedeSorgulaCanli(): Promise<string> {
  const pg = postgresDenetcisi({ yollar: kaynakYollar, sirlar: await sirlariOku(kaynakYollar) });
  const sonuc = await pg.psql(OZET_SQL);
  if (sonuc.cikisKodu !== 0) throw new Error(`sorgu düştü (${sonuc.cikisKodu})`);
  return sonuc.stdout.trim();
}

describe('yedekAl — hedef ve hata durumları (YY-4)', () => {
  it('YY-4 — parola yokken parola-yok; hedefte dosya kalmaz', () => {
    expect(parolasizSonuc).toEqual({ tamam: false, hata: 'parola-yok' });
    expect(fs.readdirSync(parolasizHedef)).toEqual([]);
  });

  it('YY-4 — hedef verilmezse, birincil hedef yoksa ya da klasör değilse hedef-yok', async () => {
    expect(await kaynakYedegi({ neden: 'elle', hedefler: [] })).toEqual({ tamam: false, hata: 'hedef-yok' });
    const yok = path.join(hedefAc('yok-ust'), 'olmayan');
    expect(await kaynakYedegi({ neden: 'elle', hedefler: [yok] })).toEqual({ tamam: false, hata: 'hedef-yok' });
    expect(fs.existsSync(yok)).toBe(false);
    const dosyaHedef = path.join(hedefAc('dosya-ust'), 'dosya.txt');
    fs.writeFileSync(dosyaHedef, 'x');
    expect(await kaynakYedegi({ neden: 'elle', hedefler: [dosyaHedef] })).toEqual({ tamam: false, hata: 'hedef-yok' });
  }, SURE);

  it('YY-4 — birincil tamam, ikinci hedef yoksa tamam + bir kopya hatası; iki hedefte aynı dosya', async () => {
    const birincil = hedefAc('birincil');
    const yok = path.join(hedefAc('ikinci-ust'), 'takili-degil');
    const sonuc = await kaynakYedegi({ neden: 'gunluk', hedefler: [birincil, yok] });
    expect(sonuc).toMatchObject({ tamam: true, kopyaHatalari: [{ hedef: yok, hata: 'hedef-yok' }] });
    expect(fs.existsSync(yok)).toBe(false);

    const ikinci = hedefAc('ikinci');
    const iki = await kaynakYedegi({ neden: 'kapanis', hedefler: [birincil, ikinci] });
    expect(iki).toMatchObject({ tamam: true, kopyaHatalari: [] });
    if (!iki.tamam) return;
    const ad = path.basename(iki.dosya);
    expect(fs.readdirSync(ikinci)).toEqual([ad]);
    expect(fs.readFileSync(path.join(ikinci, ad)).equals(fs.readFileSync(iki.dosya))).toBe(true);
    expect(fs.readdirSync(birincil).filter((d) => d.endsWith('.yazim'))).toEqual([]);
  }, SURE);

  it('YY-4 — son ada taşıma kısa süreli EPERM alırsa yinelenir: asıl yedek ve kopya tamam, .yazim kalmaz', async () => {
    const birincil = hedefAc('eperm-asil');
    const ikinci = hedefAc('eperm-kopya');
    const gercek = fs.promises.rename;
    const reddedilen = new Set<string>();
    const casus = vi.spyOn(fs.promises, 'rename').mockImplementation(async (eski, yeni) => {
      const dizin = path.dirname(String(eski));
      if (String(eski).endsWith('.yazim') && [birincil, ikinci].includes(dizin) && !reddedilen.has(dizin)) {
        reddedilen.add(dizin);
        throw Object.assign(new Error('meşgul'), { code: 'EPERM' });
      }
      return gercek.call(fs.promises, eski, yeni);
    });
    let sonuc: YedekSonucu;
    try {
      sonuc = await kaynakYedegi({ neden: 'elle', hedefler: [birincil, ikinci] });
    } finally {
      casus.mockRestore();
    }
    expect(sonuc).toMatchObject({ tamam: true, kopyaHatalari: [] });
    expect([...reddedilen].sort()).toEqual([birincil, ikinci].sort());
    if (!sonuc.tamam) return;
    const ad = path.basename(sonuc.dosya);
    expect(fs.readdirSync(birincil)).toEqual([ad]);
    expect(fs.readdirSync(ikinci)).toEqual([ad]);
    expect(fs.readFileSync(path.join(ikinci, ad)).equals(fs.readFileSync(sonuc.dosya))).toBe(true);
  }, SURE);

  it('YY-4 — Türkçe harfli ve boşluklu hedef klasörü çalışır; dosya bu bilgisayarın anahtarıyla açılır', async () => {
    const hedef = hedefAc('Yedek Klasörü çğış ÖĞÜ');
    const sonuc = await kaynakYedegi({ neden: 'elle', hedefler: [hedef] });
    expect(sonuc.tamam).toBe(true);
    if (!sonuc.tamam) return;
    expect(path.dirname(sonuc.dosya)).toBe(hedef);
    const veri = await kaynak.kilit.yedekVerisi();
    expect(veri).not.toBeNull();
    const okuyucu = await yedegiAc(sonuc.dosya, { tur: 'parola', sir: PAROLA });
    expect(okuyucu).not.toBeNull();
    const adlar: string[] = [];
    for await (const olay of okuyucu?.oku() ?? []) if (olay.tur === 'basla') adlar.push(olay.ad);
    expect(adlar.slice(0, 2)).toEqual(['bilgi', 'dokum']);
    expect(adlar.slice(2).every((a) => /^dosya\/[a-z-]+\/[0-9a-f-]{36}$/.test(a))).toBe(true);
    expect(new Set(adlar.slice(2)).size).toBe(adlar.length - 2);
  }, SURE);

  it('YY-4 — yöneticide aynı anda iki çağrı sırayla koşar: ikisi de tamamlanır, iki ayrı yedek', async () => {
    const alindi = (): number => gunlukOlaylari(kaynakKok).filter((s) => s.o === 'yedek-alindi').length;
    const once = alindi();
    const [bir, iki] = await Promise.all([kaynak.yedek.al('elle'), kaynak.yedek.al('elle')]);
    expect(bir.tamam).toBe(true);
    expect(iki.tamam).toBe(true);
    // G8: bilgisayarda gün başına en yeni yedek kalır; iki yedek de alındı (günlükte iki satır), en yenisi duruyor.
    expect(alindi()).toBe(once + 2);
    expect(yerelYedekler().length).toBeGreaterThan(0);
    expect(fs.readdirSync(kaynakYollar.yedeklerDizini).filter((d) => d.endsWith('.yazim'))).toEqual([]);
  }, SURE);

  it('YY-4 — döküm aracı düşerse dokum; hedefte dosya ya da .yazim kalmaz', async () => {
    const hedef = hedefAc('dokum');
    const girdi = await cekirdekGirdisi([hedef]);
    const sonuc = await yedekAl({
      ...girdi,
      postgres: {
        dokumAl: async (yaz) => {
          await yaz(Buffer.from('PGDMP-yarim'));
          throw new SurecHatasi('dokumAl', 'pg_dump düştü', { cikisKodu: 1 });
        },
      },
    });
    expect(sonuc).toEqual({ tamam: false, hata: 'dokum' });
    expect(fs.readdirSync(hedef)).toEqual([]);
  }, SURE);

  it('YY-4 — hata eşlemesi: ENOSPC yer-yok, ENOENT hedef-yok, süreç hatası dokum, öbürü bilinmeyen', () => {
    const kodlu = (code: string): Error => Object.assign(new Error(`Yedek dosyası yazılamadı (${code})`), { code });
    expect(yedekHatasiEsle(kodlu('ENOSPC'))).toBe('yer-yok');
    expect(yedekHatasiEsle(kodlu('ENOENT'))).toBe('hedef-yok');
    expect(yedekHatasiEsle(new SurecHatasi('dokumAl', 'x', { cikisKodu: 1 }))).toBe('dokum');
    expect(yedekHatasiEsle(new Error('x'))).toBe('bilinmeyen');
    expect(yedekHatasiEsle('x')).toBe('bilinmeyen');
  });

  it('YY-4 — yazım sırasında disk dolarsa yer-yok; hedefte dosya ya da .yazim kalmaz', async () => {
    const hedef = hedefAc('dolu');
    const girdi = await cekirdekGirdisi([hedef]);
    const sonuc = await yedekAl({
      ...girdi,
      postgres: {
        dokumAl: async () => {
          throw Object.assign(new Error('Yedek dosyası yazılamadı (ENOSPC)'), { code: 'ENOSPC' });
        },
      },
    });
    expect(sonuc).toEqual({ tamam: false, hata: 'yer-yok' });
    expect(fs.readdirSync(hedef)).toEqual([]);
  }, SURE);

  it('YY-4 — hedefteki eski .yazim artığı silinir, başka dosyaya dokunulmaz; aynı ad varsa üstüne yazılmaz', async () => {
    const hedef = hedefAc('artik');
    const artik = 'ILKADIM-2026-01-01-000000-elle.ilkyedek.yazim';
    fs.writeFileSync(path.join(hedef, artik), 'yarım');
    fs.writeFileSync(path.join(hedef, 'not.txt'), 'kullanıcının dosyası');
    const sabit = new Date(2026, 5, 15, 10, 20, 30);
    const girdi = { ...(await cekirdekGirdisi([hedef])), simdi: () => sabit };
    const pg = postgresDenetcisi({ yollar: kaynakYollar, sirlar: girdi.sirlar });
    const bir = await yedekAl({ ...girdi, postgres: pg });
    expect(bir).toMatchObject({ tamam: true, dosya: path.join(hedef, 'ILKADIM-2026-06-15-102030-elle.ilkyedek') });
    expect(fs.readdirSync(hedef).sort()).toEqual(['ILKADIM-2026-06-15-102030-elle.ilkyedek', 'not.txt']);
    const once = fs.readFileSync(path.join(hedef, 'ILKADIM-2026-06-15-102030-elle.ilkyedek'));
    const iki = await yedekAl({ ...girdi, postgres: pg });
    expect(iki.tamam).toBe(false);
    expect(fs.readFileSync(path.join(hedef, 'ILKADIM-2026-06-15-102030-elle.ilkyedek')).equals(once)).toBe(true);
    expect(fs.readdirSync(hedef).sort()).toEqual(['ILKADIM-2026-06-15-102030-elle.ilkyedek', 'not.txt']);
  }, SURE);
});

describe('yedekAl — doğrulama (YY-5)', () => {
  it('YY-5 — son ada geçmeden önce dosya bozulursa dogrulama; son ad ve .yazim kalmaz', async () => {
    const hedef = hedefAc('bozuk');
    const sonuc = await kaynakYedegi({
      neden: 'elle',
      hedefler: [hedef],
      ilerleme: (o) => {
        if (o.asama !== 'dogrulama') return;
        const yazim = fs.readdirSync(hedef).find((d) => d.endsWith('.yazim'));
        if (yazim === undefined) return;
        const yol = path.join(hedef, yazim);
        const fd = fs.openSync(yol, 'r+');
        try {
          const boyut = fs.fstatSync(fd).size;
          const konum = Math.floor(boyut / 2);
          const b = Buffer.alloc(1);
          fs.readSync(fd, b, 0, 1, konum);
          b[0] ^= 0xff;
          fs.writeSync(fd, b, 0, 1, konum);
        } finally {
          fs.closeSync(fd);
        }
      },
    });
    expect(sonuc).toEqual({ tamam: false, hata: 'dogrulama' });
    expect(fs.readdirSync(hedef)).toEqual([]);
  }, SURE);
});

// Y8-3 kartı A2, G6, G9, G13.
describe('yedekAl — iptal ve göç başlığı (Y8-3)', () => {
  it('YG-7 — döküm, dosyalar ve doğrulama adımında iptal: sonuç iptal, .yazim ve pg_dump kalmaz, sonraki yedek çalışır', async () => {
    for (const adim of ['dokum', 'dosyalar', 'dogrulama']) {
      const hedef = hedefAc(`iptal-${adim}`);
      const denetleyici = new AbortController();
      const sonuc = await kaynakYedegi({
        neden: 'elle',
        hedefler: [hedef],
        iptal: denetleyici.signal,
        ilerleme: (o) => {
          if (o.asama === adim && (adim !== 'dokum' || o.bayt > 0)) denetleyici.abort();
        },
      });
      expect(sonuc, adim).toEqual({ tamam: false, hata: 'iptal' });
      expect(fs.readdirSync(hedef), adim).toEqual([]);
      expect(await dokumAraclari(), adim).toEqual([]);
      const sonraki = await kaynakYedegi({ neden: 'elle', hedefler: [hedef] });
      expect(sonraki.tamam, adim).toBe(true);
    }
  }, SURE);

  it('YG-7 — önceden iptal edilmiş sinyalle yedek başlamaz; kopya adımında iptal edilen kopya .yazim bırakmaz', async () => {
    const hedef = hedefAc('iptal-once');
    const onceden = new AbortController();
    onceden.abort();
    expect(await kaynakYedegi({ neden: 'elle', hedefler: [hedef], iptal: onceden.signal })).toEqual({
      tamam: false,
      hata: 'iptal',
    });
    expect(fs.readdirSync(hedef)).toEqual([]);

    // 200 MB'lık kaynak: kopya akışı sürerken (.yazim görününce) iptal edilir.
    const kaynakDizin = hedefAc('iptal-kopya-kaynak');
    const buyuk = path.join(kaynakDizin, 'ILKADIM-2026-12-17-120000-elle.ilkyedek');
    fs.writeFileSync(buyuk, Buffer.alloc(200 * 1024 * 1024, 7));
    const kopyaHedef = hedefAc('iptal-kopya');
    const denetleyici = new AbortController();
    const izleyici = setInterval(() => {
      if (fs.readdirSync(kopyaHedef).some((d) => d.endsWith('.yazim'))) denetleyici.abort();
    }, 2);
    const veri = await kaynak.kilit.yedekVerisi();
    if (veri === null) throw new Error('yedek verisi yok');
    try {
      expect(await yedegiKopyala({ kaynak: buyuk, hedef: kopyaHedef, anahtar: veri.anahtar, iptal: denetleyici.signal })).toBe(
        'iptal',
      );
    } finally {
      clearInterval(izleyici);
      veri.anahtar.fill(0);
    }
    expect(denetleyici.signal.aborted).toBe(true);
    expect(fs.readdirSync(kopyaHedef)).toEqual([]);
  }, SURE);

  it('YG-13 — yedegiKopyala doğrulanmış yedeği klasöre bayt bayt aynı yazar; aynı ad varsa ve klasör yoksa yazmaz', async () => {
    const yerel = hedefAc('kopya-yerel');
    const sonuc = await kaynakYedegi({ neden: 'gunluk', hedefler: [yerel] });
    if (!sonuc.tamam) throw new Error('yedek alınamadı');
    const klasor = hedefAc('kopya-klasor');
    const veri = await kaynak.kilit.yedekVerisi();
    if (veri === null) throw new Error('yedek verisi yok');
    try {
      expect(await yedegiKopyala({ kaynak: sonuc.dosya, hedef: klasor, anahtar: veri.anahtar })).toBeNull();
      const ad = path.basename(sonuc.dosya);
      expect(fs.readdirSync(klasor)).toEqual([ad]);
      expect(fs.readFileSync(path.join(klasor, ad)).equals(fs.readFileSync(sonuc.dosya))).toBe(true);
      expect(await yedegiKopyala({ kaynak: sonuc.dosya, hedef: klasor, anahtar: veri.anahtar })).toBe('bilinmeyen');
      const yok = path.join(hedefAc('kopya-yok'), 'takili-degil');
      expect(await yedegiKopyala({ kaynak: sonuc.dosya, hedef: yok, anahtar: veri.anahtar })).toBe('hedef-yok');
    } finally {
      veri.anahtar.fill(0);
    }
  }, SURE);

  it('YG-9 — goc verilirse başlığa o yazılır; verilmezse programın son migration damgası', async () => {
    const hedef = hedefAc('goc-baslik');
    const eski = await kaynakYedegi({ neden: 'goc', hedefler: [hedef], goc: '20200101000000' });
    if (!eski.tamam) throw new Error('yedek alınamadı');
    expect((await yedekBasligiOku(eski.dosya)).goc).toBe('20200101000000');
    const olagan = await kaynakYedegi({ neden: 'elle', hedefler: [hedef] });
    if (!olagan.tamam) throw new Error('yedek alınamadı');
    expect((await yedekBasligiOku(olagan.dosya)).goc).toBe(sonGocSurumu(kaynakYollar));
  }, SURE);
});

describe('yedekAl — sızıntı (YY-3)', () => {
  it('YY-3 — yedek sürerken ve sonra veri kökünde, hedefte ve geçici klasörde şifresiz döküm ya da öğrenci adı yok', async () => {
    const hedef = hedefAc('sizinti');
    const goruldu = new Set<string>();
    const bulunan: string[] = [];
    const tara = (): void => {
      bulunan.push(...yasakDosyalar([kaynakKok, hedef]), ...geciciKlasordeYasak());
    };
    const sonuc = await kaynakYedegi({
      neden: 'elle',
      hedefler: [hedef],
      ilerleme: (o: YedekIlerlemesi) => {
        if (goruldu.has(o.asama)) return;
        goruldu.add(o.asama);
        tara();
      },
    });
    expect(sonuc.tamam).toBe(true);
    tara();
    expect([...goruldu].sort()).toEqual(['dogrulama', 'dokum', 'dosyalar']);
    expect(bulunan.map((y) => path.relative(os.tmpdir(), y))).toEqual([]);
    // G12: günlükte yol yok; yalnız neden, sayılar ve süreler.
    const metin = gunlukMetni(kaynakKok);
    expect(metin.includes(hedef)).toBe(false);
    expect(metin.includes(path.basename(hedef))).toBe(false);
    expect(metin.includes(PAROLA)).toBe(false);
    const alindi = gunlukOlaylari(kaynakKok).filter((s) => s.o === 'yedek-alindi');
    expect(alindi.length).toBeGreaterThan(0);
    for (const s of alindi) {
      for (const deger of Object.values(s.a ?? {})) expect(typeof deger === 'number' || /^[a-z-]+$/.test(String(deger))).toBe(true);
    }
  }, SURE);
});

describe('yedekAl — kullanıcı işlemleri yedekle aynı anda (YY-2)', () => {
  it('YY-2 — dosyalar okunurken bir belge silinir, biri yenilenir, biri yüklenir: hata yok, her kayıtlı dosya yedekte, silinen sonra diskte yok', async () => {
    const silinen = yuklenen.find((y) => y.kova === 'documents');
    const yenilenen = yuklenen.find((y) => y.kova === 'child-photos');
    if (silinen === undefined || yenilenen === undefined) throw new Error('deneme dosyası yok');
    const silinenYol = path.join(kaynakYollar.dosyalarDizini, silinen.kova, silinen.id.slice(0, 2), silinen.id);
    expect(fs.existsSync(silinenYol)).toBe(true);
    const hatalar: unknown[] = [];
    let islemler = 0;
    depoKancasi.okumadan = async () => {
      const istemci = servisIstemcisi();
      const silme = await istemci.storage.from(silinen.kova).remove([silinen.ad]);
      if (silme.error !== null || silme.data?.length !== 1) hatalar.push(silme.error ?? 'silme');
      const yenileme = await istemci.storage
        .from(yenilenen.kova)
        .upload(yenilenen.ad, crypto.randomBytes(500), { upsert: true, contentType: yenilenen.tur });
      if (yenileme.error !== null) hatalar.push(yenileme.error);
      try {
        await yukle('documents', 'application/pdf', crypto.randomBytes(300));
      } catch (hata) {
        hatalar.push(hata);
      }
      islemler += 1;
    };
    const { sonuc, dosya } = await yoneticiYedegi();
    expect(islemler).toBe(1);
    expect(hatalar).toEqual([]);
    expect(sonuc.tamam).toBe(true);
    if (dosya === null) throw new Error('yedek dosyası yok');
    expect(fs.existsSync(silinenYol)).toBe(false);

    const kopya = await bosKokeGeriYukle(dosya);
    const kayitlar = (await kumedeSorgula(kopya, "select bucket_id || '/' || id from storage.objects order by 1"))
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s !== '');
    expect(kayitlar).toContain(`${silinen.kova}/${silinen.id}`);
    const eksik = kayitlar.filter((k) => {
      const [kova, id] = k.split('/');
      return !fs.existsSync(path.join(kopya.dosyalarDizini, kova, id.slice(0, 2), id));
    });
    expect(eksik).toEqual([]);
  }, SURE);
});

describe('yedekAl — kapanış', () => {
  it('YY-4 — arka uç durunca yönetici yedek almaz (bilinmeyen); portlar kapalı', async () => {
    await kaynak.durdur();
    const once = yerelYedekler();
    expect(await kaynak.yedek.al('elle')).toEqual({ tamam: false, hata: 'bilinmeyen' });
    expect(yerelYedekler()).toEqual(once);
    for (const port of [kaynakYollar.gecitPortu, kaynakYollar.portlar.postgrest, kaynakYollar.portlar.pg]) {
      expect(await portAcikMi(port)).toBe(false);
    }
  }, SURE);
});
