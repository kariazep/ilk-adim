// Yedek çekirdeğinin döküm ve kurulum yolu (Y8-2 kartı A1, G7, G12; kabul YD-1 … YD-5). Gerçek ikililer, gerçek
// migration'lar ve geliştirme tohumu: dosya başına tek kaynak küme kurulur (beforeAll); öbür kümeler onun dökümünden
// kurulur. Döküm yalnız bellekte tutulur, diske şifresiz döküm yazılmaz. Her kök sonunda durdurulur ve silinir.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { inspect } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dokumdenKur, gocDosyalari, kurulumKimligi, sonGocSurumu, veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import { postgresDenetcisi, type PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { SurecHatasi, surecCanliMi } from '../src/cekirdek/surec/ortak.ts';
import { geciciKok, MASAUSTU_KOKU } from './yardimci/gecici-kok.ts';

type Kok = Awaited<ReturnType<typeof geciciKok>>;

const UZUN = 900_000;
const TOHUM = path.join(MASAUSTU_KOKU, '..', '..', 'supabase', 'seed.sql');
const DENEME_METNI = 'Yedek denemesi satırı — çğıöşü ÇĞİÖŞÜ';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const kokler: Kok[] = [];
const denetciler: PostgresDenetcisi[] = [];
let kaynak: Kok;
let kaynakPg: PostgresDenetcisi;
let kaynakDokumu: Buffer[];
let kaynakRunid: string;
let kaynakDeneme: string;

async function yeniKok(): Promise<Kok> {
  const kok = await geciciKok();
  kokler.push(kok);
  return kok;
}

async function sorgu(p: PostgresDenetcisi, sql: string): Promise<string> {
  const sonuc = await p.psql(sql);
  if (sonuc.cikisKodu !== 0) throw new Error(`sorgu düştü (${sonuc.cikisKodu})`);
  return sonuc.stdout.trim();
}

async function dokumuAl(p: PostgresDenetcisi): Promise<Buffer[]> {
  const parcalar: Buffer[] = [];
  await p.dokumAl(async (parca) => {
    parcalar.push(Buffer.from(parca));
  });
  return parcalar;
}

async function* akis(parcalar: readonly Buffer[]): AsyncGenerator<Uint8Array> {
  for (const parca of parcalar) yield parca;
}

// Kümeyi olağan açılış yoluyla açar (Y8-2 kartı G14'ün kullandığı yol).
async function ac(kok: Kok): Promise<{ pg: PostgresDenetcisi; kurulum: string; uygulanan: number }> {
  const { sonuc, postgres } = await veritabaniniHazirla({ yollar: kok.yollar, sirlar: kok.sirlar });
  denetciler.push(postgres);
  return { pg: postgres, kurulum: sonuc.kurulum, uygulanan: sonuc.uygulanan };
}

async function kopyaKur(parcalar: readonly Buffer[]): Promise<Kok> {
  const kok = await yeniKok();
  await dokumdenKur({ yollar: kok.yollar, sirlar: kok.sirlar, dokum: akis(parcalar) });
  return kok;
}

// Bu test sürecinin doğrudan çocuğu olan, adı verilen süreçlerin numaraları.
function cocukSurecler(ad: string): Promise<number[]> {
  const sistem = process.env.SystemRoot ?? 'C:\\Windows';
  const komut =
    `Get-CimInstance Win32_Process -Filter "ParentProcessId=${process.pid} AND Name='${ad}'" | ` +
    'ForEach-Object { $_.ProcessId }';
  return new Promise((coz, reddet) => {
    execFile(
      path.join(sistem, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-Command', komut],
      { timeout: 60000, windowsHide: true },
      (hata, cikti) => {
        if (hata) reddet(new Error('süreç listesi okunamadı'));
        else coz(String(cikti).split(/\r?\n/).map((s) => s.trim()).filter((s) => /^\d+$/.test(s)).map(Number));
      },
    );
  });
}

async function hataYakala(is: () => Promise<unknown>): Promise<unknown> {
  try {
    await is();
  } catch (hata) {
    return hata;
  }
  throw new Error('hata bekleniyordu, iş başarıyla bitti');
}

// Hata nesnesinin her alanı ve dökümü: sır, tablo satırı (deneme metni) geçmez.
function hataTemiz(hata: unknown): boolean {
  const e = hata as Error & Record<string, unknown>;
  const dokum = [e.message, String(e.stack), inspect(e, { depth: 5 }), JSON.stringify(Object.entries(e))].join('\n');
  const yasak = [DENEME_METNI, ...kokler.flatMap((k) => [k.sirlar.postgresParolasi, k.sirlar.authenticatorParolasi, k.sirlar.jwtGizlisi])];
  return yasak.every((m) => !dokum.includes(m));
}

// YD-2: gece işleri ve çalıştırma kaydı geri gelir; yeni satırlar çakışmayan numara alır (geri alınan işlemde).
async function cronDenetle(pg: PostgresDenetcisi): Promise<void> {
  expect(await sorgu(pg, 'select count(*) from cron.job')).toBe('6');
  expect(
    await sorgu(pg, `select count(*) from cron.job_run_details where runid = ${kaynakRunid} and return_message = 'yedek deneme'`),
  ).toBe('1');
  const cikti = await sorgu(
    pg,
    "begin;\ninsert into cron.job_run_details (jobid, status) values (1, 'succeeded') returning runid;\n" +
      "insert into cron.job (schedule, command) values ('0 0 * * *', 'select 1') returning jobid;\n" +
      "select max(jobid) from cron.job where command <> 'select 1';\nrollback;",
  );
  const [yeniRunid, yeniJobid, eskiEnBuyuk] = cikti.split('\n').map((s) => s.trim()).filter((s) => /^\d+$/.test(s)).map(Number);
  expect(yeniRunid).toBeGreaterThan(Number(kaynakRunid));
  expect(yeniJobid).toBeGreaterThan(eskiEnBuyuk);
}

beforeAll(async () => {
  kaynak = await yeniKok();
  kaynakPg = (await veritabaniniHazirla({ yollar: kaynak.yollar, sirlar: kaynak.sirlar, tohumDosyasi: TOHUM })).postgres;
  denetciler.push(kaynakPg);
  await sorgu(
    kaynakPg,
    'create schema yedek_deneme;\n' +
      'create table yedek_deneme.ornek (id integer primary key, metin text not null, ikili bytea not null);\n' +
      `insert into yedek_deneme.ornek select 1, $m$${DENEME_METNI}$m$, ` +
      "decode(string_agg(lpad(to_hex(i), 2, '0'), '' order by i), 'hex') from generate_series(0, 255) i;",
  );
  kaynakRunid = await sorgu(
    kaynakPg,
    "insert into cron.job_run_details (jobid, status, return_message) values (1, 'succeeded', 'yedek deneme') returning runid",
  ).then((s) => s.split('\n')[0].trim());
  kaynakDeneme = await sorgu(kaynakPg, "select metin || '|' || encode(ikili, 'hex') from yedek_deneme.ornek");
  kaynakDokumu = await dokumuAl(kaynakPg);
}, UZUN);

afterAll(async () => {
  for (const d of denetciler) await d.durdur().catch(() => undefined);
  for (const k of kokler) {
    await postgresDenetcisi({ yollar: k.yollar, sirlar: k.sirlar }).durdur().catch(() => undefined);
    await k.temizle();
  }
}, UZUN);

let ilkKopya: Promise<{ kok: Kok; pg: PostgresDenetcisi; kurulum: string; uygulanan: number }> | null = null;
function kopya(): Promise<{ kok: Kok; pg: PostgresDenetcisi; kurulum: string; uygulanan: number }> {
  ilkKopya ??= (async () => {
    const kok = await kopyaKur(kaynakDokumu);
    return { kok, ...(await ac(kok)) };
  })();
  return ilkKopya;
}

describe('döküm → dokumdenKur → olağan açılış', () => {
  it('YD-1 kopya olağan yoldan açılır (mevcut, 0 uygulandı); Türkçe metin ve bytea birebir', async () => {
    const { kurulum, uygulanan, pg } = await kopya();
    expect(kurulum).toBe('mevcut');
    expect(uygulanan).toBe(0);
    expect(kaynakDeneme.startsWith(`${DENEME_METNI}|00010203`)).toBe(true);
    expect(await sorgu(pg, "select metin || '|' || encode(ikili, 'hex') from yedek_deneme.ornek")).toBe(kaynakDeneme);
    const sayim = 'select count(*) from supabase_migrations.schema_migrations';
    expect(await sorgu(pg, sayim)).toBe(await sorgu(kaynakPg, sayim));
  }, UZUN);

  it('YD-2 cron.job 6 satır ve eklenen çalıştırma kaydı geri gelir; yeni satır çakışmayan numara alır', async () => {
    expect(await sorgu(kaynakPg, 'select count(*) from cron.job')).toBe('6');
    await cronDenetle((await kopya()).pg);
  }, UZUN);

  it('YD-3 ikinci nesil: kopyanın dökümünden kurulan üçüncü kümede de YD-2 geçer ve metin birebir', async () => {
    const ikinciDokum = await dokumuAl((await kopya()).pg);
    const kok = await kopyaKur(ikinciDokum);
    const { pg, kurulum, uygulanan } = await ac(kok);
    expect(kurulum).toBe('mevcut');
    expect(uygulanan).toBe(0);
    await cronDenetle(pg);
    expect(await sorgu(pg, "select metin || '|' || encode(ikili, 'hex') from yedek_deneme.ornek")).toBe(kaynakDeneme);
  }, UZUN);
});

describe('YD-4 hata yolları: hata gelir, süreç kalmaz, işaret yazılmaz, hatada satır ve sır yok', () => {
  it('YD-4 yaz hata verince pg_dump sonlandırılır ve yazma hatası yayılır', async () => {
    const yazmaHatasi = new Error('yazma düştü');
    let surecler: number[] = [];
    const hata = await hataYakala(() =>
      kaynakPg.dokumAl(async () => {
        surecler = await cocukSurecler('pg_dump.exe');
        throw yazmaHatasi;
      }),
    );
    expect(hata).toBe(yazmaHatasi);
    expect(surecler.length).toBe(1);
    expect(surecler.filter(surecCanliMi)).toEqual([]);
    expect(await cocukSurecler('pg_dump.exe')).toEqual([]);
  }, UZUN);

  it('YD-4 döküm yarıda kesilince (pg_dump dışarıdan öldürülür) SurecHatasi yalnız adım ve çıkış kodu taşır', async () => {
    let surecler: number[] = [];
    const hata = await hataYakala(() =>
      kaynakPg.dokumAl(async () => {
        if (surecler.length > 0) return;
        surecler = await cocukSurecler('pg_dump.exe');
        for (const pid of surecler) process.kill(pid);
      }),
    );
    expect(surecler.length).toBe(1);
    expect(hata).toBeInstanceOf(SurecHatasi);
    const s = hata as SurecHatasi;
    expect(s.adim).toBe('dokumAl');
    expect(s.cikisKodu).not.toBe(0);
    expect(s.ayrinti).toBe('');
    expect(s.name).toBe('SurecHatasi');
    expect(Object.keys(s).sort()).toEqual(['adim', 'ayrinti', 'cikisKodu', 'name']);
    expect(hataTemiz(s)).toBe(true);
    expect(await cocukSurecler('pg_dump.exe')).toEqual([]);
  }, UZUN);

  it('YD-4 pg_restore düşünce (kesik döküm) hata gelir; sunucu durur, işaret yok, pg_restore kalmaz', async () => {
    const tum = Buffer.concat(kaynakDokumu);
    const kesik = [tum.subarray(0, Math.floor(tum.length / 2))];
    const kok = await yeniKok();
    let surecler: number[] = [];
    async function* izlenen(): AsyncGenerator<Uint8Array> {
      surecler = await cocukSurecler('pg_restore.exe');
      yield* akis(kesik);
    }
    const hata = await hataYakala(() => dokumdenKur({ yollar: kok.yollar, sirlar: kok.sirlar, dokum: izlenen() }));
    expect(hata).toBeInstanceOf(SurecHatasi);
    const s = hata as SurecHatasi;
    expect(s.adim).toBe('dokumYukle');
    expect(s.cikisKodu).not.toBe(0);
    expect(s.ayrinti).toBe('');
    expect(hataTemiz(s)).toBe(true);
    expect(surecler.length).toBe(1);
    expect(surecler.filter(surecCanliMi)).toEqual([]);
    expect(await cocukSurecler('pg_restore.exe')).toEqual([]);
    expect(fs.existsSync(kok.yollar.kurulumIsareti)).toBe(false);
    expect(await postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar }).durum()).toBe('durmus');
  }, UZUN);

  it('YD-4 döküm kaynağı hata verince kaynağın hatası yayılır; pg_restore sonlandırılır, işaret yok', async () => {
    const kaynakHatasi = new Error('kaynak düştü');
    const kok = await yeniKok();
    let surecler: number[] = [];
    async function* bozulan(): AsyncGenerator<Uint8Array> {
      yield kaynakDokumu[0];
      surecler = await cocukSurecler('pg_restore.exe');
      throw kaynakHatasi;
    }
    const hata = await hataYakala(() => dokumdenKur({ yollar: kok.yollar, sirlar: kok.sirlar, dokum: bozulan() }));
    expect(hata).toBe(kaynakHatasi);
    expect(surecler.length).toBe(1);
    expect(surecler.filter(surecCanliMi)).toEqual([]);
    expect(await cocukSurecler('pg_restore.exe')).toEqual([]);
    expect(fs.existsSync(kok.yollar.kurulumIsareti)).toBe(false);
    expect(await postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar }).durum()).toBe('durmus');
  }, UZUN);
});

describe('YD-5 kurulum kimliği ve son migration', () => {
  it('YD-5 kurulum işaretinde rastgele kimlik; geri yüklenen kümeninki farklı; işaretsiz kökte null', async () => {
    const kaynakKimligi = kurulumKimligi(kaynak.yollar);
    expect(kaynakKimligi).toMatch(UUID);
    const isaret = JSON.parse(fs.readFileSync(kaynak.yollar.kurulumIsareti, 'utf8')) as { kimlik: unknown };
    expect(isaret.kimlik).toBe(kaynakKimligi);
    const kopyaKimligi = kurulumKimligi((await kopya()).kok.yollar);
    expect(kopyaKimligi).toMatch(UUID);
    expect(kopyaKimligi).not.toBe(kaynakKimligi);
    expect(kurulumKimligi((await yeniKok()).yollar)).toBeNull();
  }, UZUN);

  it('YD-5 sonGocSurumu klasördeki son damgadır ve kurulu kümedeki en yeni kayıtla aynıdır', async () => {
    const son = sonGocSurumu(kaynak.yollar);
    expect(son).toMatch(/^\d{14}$/);
    expect(son).toBe(gocDosyalari(kaynak.yollar.gocDizini).at(-1)?.surum);
    expect(await sorgu(kaynakPg, 'select max(version) from supabase_migrations.schema_migrations')).toBe(son);
  }, UZUN);
});
