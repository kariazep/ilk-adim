// PostgREST süreç denetçisi — gerçek ikililerle bütünleşik testler (Y6-2 kartı A5, P2 "PostgREST ayrıntısı").
// Test kendi fikstür şemasını kurar: authenticator ve anon rolleri, extensions şeması, anon'a okuma hakkı verilmiş
// public.duman tablosu, public.topla(a int, b int) işlevi. Gerçek şema ve göç P3 / P4'ün işidir.
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { postgresDenetcisi, type PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { postgrestDenetcisi } from '../src/cekirdek/surec/postgrest.ts';
import { dinleyenSurec, surecCanliMi, SurecHatasi } from '../src/cekirdek/surec/ortak.ts';
import {
  dinle,
  geciciKok,
  kapat,
  kimlikCanliMi,
  metinGecenDosyalar,
  portAcikMi,
  surecKimligi,
  yerelAdresler,
} from './yardimci/gecici-kok.ts';

type Kok = Awaited<ReturnType<typeof geciciKok>>;

const UZUN = 180_000;

async function getir(port: number, yol: string, istek: RequestInit = {}): Promise<{ durum: number; govde: unknown }> {
  const yanit = await fetch(`http://127.0.0.1:${port}${yol}`, { ...istek, signal: AbortSignal.timeout(10_000) });
  const metin = await yanit.text();
  return { durum: yanit.status, govde: metin === '' ? null : (JSON.parse(metin) as unknown) };
}

describe('postgrestDenetcisi', () => {
  let kok: Kok;
  let pg: PostgresDenetcisi;
  let pgPort: number;

  beforeAll(async () => {
    kok = await geciciKok();
    pg = postgresDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    await pg.kumeKur();
    pgPort = await pg.baslat();
    const fikstur = await pg.psql(
      [
        `create role authenticator login noinherit password '${kok.sirlar.authenticatorParolasi}';`,
        'create role anon nologin;',
        'grant anon to authenticator;',
        // Ek arama yolu (public, extensions) var olmayan şemada şema önbelleğini kuramaz; gerçek şemada taklit yaratır.
        'create schema extensions;',
        'create table public.duman (id int primary key, ad text not null);',
        "insert into public.duman values (1, 'bir'), (2, 'iki');",
        'grant select on public.duman to anon;',
        'create function public.topla(a int, b int) returns int language sql immutable as $$ select a + b $$;',
        'grant execute on function public.topla(int, int) to anon;',
        // Y7-1 kartı G1: storage şeması da açılır; aynı adlı tablo iki şemada (profil seçimini ölçmek için).
        'create schema storage;',
        'grant usage on schema storage to anon;',
        'create table storage.duman (id int primary key, ad text not null);',
        "insert into storage.duman values (7, 'depo');",
        'grant select on storage.duman to anon;',
      ].join('\n'),
      { tekIslem: true },
    );
    expect(fikstur.cikisKodu, fikstur.stderr).toBe(0);
  }, UZUN);

  afterAll(async () => {
    await pg?.durdur();
    await kok?.temizle();
  }, UZUN);

  it('GET /duman 200 ve JSON dizi; POST /rpc/topla 5 döner; netstat yalnız 127.0.0.1', async () => {
    const rest = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    try {
      const port = await rest.baslat(pgPort);
      expect(await rest.calisiyorMu()).toBe(true);

      const liste = await getir(port, '/duman?order=id');
      expect(liste.durum).toBe(200);
      expect(liste.govde).toEqual([
        { id: 1, ad: 'bir' },
        { id: 2, ad: 'iki' },
      ]);

      const toplam = await getir(port, '/rpc/topla', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ a: 2, b: 3 }),
      });
      expect(toplam.durum).toBe(200);
      expect(toplam.govde).toBe(5);

      const adresler = await yerelAdresler(port);
      expect(adresler.length).toBeGreaterThan(0);
      expect(new Set(adresler)).toEqual(new Set([`127.0.0.1:${port}`]));
    } finally {
      await rest.durdur();
    }
  }, UZUN);

  it('storage şeması profil başlığıyla okunur; başlıksız ve public profilli istek public şemasına gider (Y7-1 G1)', async () => {
    const rest = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    try {
      const port = await rest.baslat(pgPort);
      const depo = await getir(port, '/duman', { headers: { 'accept-profile': 'storage' } });
      expect(depo.durum).toBe(200);
      expect(depo.govde).toEqual([{ id: 7, ad: 'depo' }]);
      for (const basliklar of [{}, { 'accept-profile': 'public' }]) {
        const genel = await getir(port, '/duman?order=id', { headers: basliklar });
        expect(genel.durum).toBe(200);
        expect(genel.govde).toEqual([
          { id: 1, ad: 'bir' },
          { id: 2, ad: 'iki' },
        ]);
      }
    } finally {
      await rest.durdur();
    }
  }, UZUN);

  it('tercih edilen port doluyken başka portla başlar', async () => {
    const dolu = await dinle();
    const tercih = (dolu.address() as { port: number }).port;
    const rest = postgrestDenetcisi({ yollar: { ...kok.yollar, portlar: { pg: 0, postgrest: tercih } }, sirlar: kok.sirlar });
    try {
      const port = await rest.baslat(pgPort);
      expect(port).not.toBe(tercih);
      expect((await getir(port, '/duman')).durum).toBe(200);
    } finally {
      await rest.durdur();
      await kapat(dolu);
    }
  }, UZUN);

  it('günlükte parola ve JWT gizlisi geçmez; calisma altında yapılandırma dosyası yok', async () => {
    const rest = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    try {
      const port = await rest.baslat(pgPort);
      // Günlüğe bir şey düşsün diye yetkisiz bir istek ve bilinmeyen bir tablo istenir.
      await getir(port, '/olmayan_tablo');
      expect(fs.readdirSync(kok.yollar.calismaDizini)).toEqual(['postgrest.pid']);
    } finally {
      await rest.durdur();
    }
    const gunluk = path.join(kok.yollar.gunlukDizini, 'postgrest.log');
    expect(fs.existsSync(gunluk)).toBe(true);
    const sirlar = [kok.sirlar.postgresParolasi, kok.sirlar.authenticatorParolasi, kok.sirlar.jwtGizlisi];
    expect(metinGecenDosyalar(kok.yollar.gunlukDizini, sirlar)).toEqual([]);
    expect(metinGecenDosyalar(kok.yollar.calismaDizini, sirlar)).toEqual([]);
  }, UZUN);

  it('durdur sonrası port kapalı ve calisiyorMu() false', async () => {
    const rest = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    const port = await rest.baslat(pgPort);
    await rest.durdur();
    expect(await portAcikMi(port)).toBe(false);
    expect(await rest.calisiyorMu()).toBe(false);
    expect(fs.existsSync(path.join(kok.yollar.calismaDizini, 'postgrest.pid'))).toBe(false);
  }, UZUN);

  it('önceki koşudan kalan postgrest.exe yeni baslat çağrısında sonlandırılır', async () => {
    const onceki = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    const yeni = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    try {
      const eskiPort = await onceki.baslat(pgPort);
      const eskiPid = Number(fs.readFileSync(path.join(kok.yollar.calismaDizini, 'postgrest.pid'), 'utf8'));
      expect(surecCanliMi(eskiPid)).toBe(true);
      // Ölüm numara + başlangıç anıyla sınanır: eski numara yeni bir sürece verilmiş olabilir (surecKimligi yorumu).
      const eski = await surecKimligi(eskiPid);
      expect(await kimlikCanliMi(eski)).toBe(true);

      const port = await yeni.baslat(pgPort);
      expect(await kimlikCanliMi(eski)).toBe(false);
      expect(await portAcikMi(eskiPort)).toBe(false);
      expect((await getir(port, '/duman')).durum).toBe(200);
    } finally {
      await yeni.durdur();
      await onceki.durdur();
    }
  }, UZUN);

  it('port sahibi (A6): portu başka süreç dinliyorsa baslat SurecHatasi verir ve çocuk süreç KALMAZ', async () => {
    const gorulen: Array<{ port: number; cocuk: number }> = [];
    const rest = postgrestDenetcisi({
      yollar: kok.yollar,
      sirlar: kok.sirlar,
      dinleyenSurec: async (port) => {
        const cocuk = Number(fs.readFileSync(path.join(kok.yollar.calismaDizini, 'postgrest.pid'), 'utf8'));
        gorulen.push({ port, cocuk });
        return cocuk + 4;
      },
    });
    try {
      const hata = await rest.baslat(pgPort).then(
        () => null,
        (h: unknown) => h,
      );
      expect(hata).toBeInstanceOf(SurecHatasi);
      expect(gorulen).toHaveLength(1);
      expect(surecCanliMi(gorulen[0].cocuk)).toBe(false);
      expect(await portAcikMi(gorulen[0].port)).toBe(false);
      expect(await rest.calisiyorMu()).toBe(false);
      expect(fs.existsSync(path.join(kok.yollar.calismaDizini, 'postgrest.pid'))).toBe(false);
    } finally {
      await rest.durdur();
    }
  }, UZUN);

  it('port sahibi (A6): dinleyen hiç bulunamazsa (null) da SurecHatasi; gerçek dinleyenSurec çocuğu bulur', async () => {
    const yok = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar, dinleyenSurec: async () => null });
    try {
      await expect(yok.baslat(pgPort)).rejects.toBeInstanceOf(SurecHatasi);
    } finally {
      await yok.durdur();
    }
    let olculen: number | null = null;
    const gercek = postgrestDenetcisi({
      yollar: kok.yollar,
      sirlar: kok.sirlar,
      dinleyenSurec: async (port) => (olculen = await dinleyenSurec(port)),
    });
    try {
      await gercek.baslat(pgPort);
      expect(olculen).toBe(Number(fs.readFileSync(path.join(kok.yollar.calismaDizini, 'postgrest.pid'), 'utf8')));
    } finally {
      await gercek.durdur();
    }
  }, UZUN);

  it('kapanış sırası PostgREST → PostgreSQL: sonunda iki port da kapalı', async () => {
    const rest = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    const restPort = await rest.baslat(pgPort);
    await rest.durdur();
    await pg.durdur();
    expect(await portAcikMi(restPort)).toBe(false);
    expect(await portAcikMi(pgPort)).toBe(false);
    expect(await pg.durum()).toBe('durmus');
  }, UZUN);
});
