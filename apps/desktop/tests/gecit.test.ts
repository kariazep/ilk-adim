// Ağ geçidi (Y6-4 kartı A5, G7, G8, G16). Üst akış olarak testin açtığı sahte bir HTTP sunucusu kullanılır; gerçek
// PostgREST gerekmez. İstekler node:http ile atılır ki Host ve Origin başlıkları elle verilebilsin.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dosyaDeposu, type DosyaDeposu } from '../src/cekirdek/dosyalar/depo.ts';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import type { PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { gecidiBaslat, ZAMAN_ASIMI_MS, type Gecit } from '../src/cekirdek/gecit/gecit.ts';
import { anahtarlariUret } from '../src/cekirdek/gecit/jwt.ts';
import { oturumYoneticisi, type OturumYoneticisi } from '../src/cekirdek/gecit/oturum.ts';
import { sahteDepolama, type SahteDepolama } from './yardimci/sahte-depolama.ts';

const KOKEN = 'app://ilkadim';
const GIZLI = crypto.randomBytes(36).toString('base64url');
const ANAHTARLAR = anahtarlariUret({ jwtGizlisi: GIZLI });
const MB = 1024 * 1024;

interface Kayit {
  duzey: 'bilgi' | 'uyari' | 'hata';
  olay: string;
  ayrinti?: Record<string, unknown>;
}

function sahteGunluk(): { gunluk: Gunluk; kayitlar: Kayit[] } {
  const kayitlar: Kayit[] = [];
  return {
    kayitlar,
    gunluk: {
      bilgi: (olay, ayrinti) => kayitlar.push({ duzey: 'bilgi', olay, ayrinti }),
      uyari: (olay, ayrinti) => kayitlar.push({ duzey: 'uyari', olay, ayrinti }),
      hata: (olay, hata, ayrinti) => kayitlar.push({ duzey: 'hata', olay, ayrinti: { ...ayrinti, hata } }),
    },
  };
}

interface UstAkisIstegi {
  yontem: string;
  yol: string;
  basliklar: http.IncomingHttpHeaders;
  govde: string;
}

type UstIsleyici = (istek: http.IncomingMessage, yanit: http.ServerResponse, sira: number, govde?: string) => void;

const varsayilanUst: UstIsleyici = (_istek, yanit) => {
  yanit.writeHead(200, {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
    'access-control-expose-headers': 'x-ust',
    'content-range': '0-0/1',
  });
  yanit.end('[{"a":1}]');
};

async function ustAkisKur(isleyici: UstIsleyici = varsayilanUst): Promise<{
  port: number;
  istekler: UstAkisIstegi[];
  kapat(): Promise<void>;
}> {
  const istekler: UstAkisIstegi[] = [];
  let sira = 0;
  const sunucu = http.createServer((istek, yanit) => {
    sira += 1;
    const benimSiram = sira;
    const parcalar: Buffer[] = [];
    istek.on('data', (p: Buffer) => parcalar.push(p));
    istek.on('end', () => {
      const govde = Buffer.concat(parcalar).toString('utf8');
      istekler.push({ yontem: istek.method ?? '', yol: istek.url ?? '', basliklar: istek.headers, govde });
      isleyici(istek, yanit, benimSiram, govde);
    });
  });
  await new Promise<void>((coz) => sunucu.listen({ host: '127.0.0.1', port: 0 }, () => coz()));
  return {
    port: (sunucu.address() as net.AddressInfo).port,
    istekler,
    kapat: () =>
      new Promise<void>((coz) => {
        sunucu.close(() => coz());
        sunucu.closeAllConnections();
      }),
  };
}

interface Yanit {
  durum: number;
  basliklar: http.IncomingHttpHeaders;
  govde: string;
}

function istek(
  port: number,
  secenek: { yontem?: string; yol: string; basliklar?: Record<string, string>; govde?: Buffer | string },
): Promise<Yanit> {
  return new Promise((coz, reddet) => {
    const basliklar: Record<string, string> = { ...secenek.basliklar };
    if (secenek.govde !== undefined) basliklar['content-length'] = String(Buffer.byteLength(secenek.govde));
    const r = http.request(
      { host: '127.0.0.1', port, method: secenek.yontem ?? 'GET', path: secenek.yol, headers: basliklar, agent: false },
      (y) => {
        const parcalar: Buffer[] = [];
        y.on('data', (p: Buffer) => parcalar.push(p));
        y.on('end', () => coz({ durum: y.statusCode ?? 0, basliklar: y.headers, govde: Buffer.concat(parcalar).toString('utf8') }));
        y.on('error', reddet);
      },
    );
    r.on('error', reddet);
    r.end(secenek.govde);
  });
}

function bosPort(): Promise<number> {
  return new Promise((coz) => {
    const s = net.createServer();
    s.listen({ host: '127.0.0.1', port: 0 }, () => {
      const p = (s.address() as net.AddressInfo).port;
      s.close(() => coz(p));
    });
  });
}

function portAcikMi(port: number): Promise<boolean> {
  return new Promise((coz) => {
    const s = net.connect({ host: '127.0.0.1', port });
    s.once('connect', () => {
      s.destroy();
      coz(true);
    });
    s.once('error', () => coz(false));
  });
}

interface EfCagrisi {
  ad: string;
  yontem: string;
  govde: string;
  yetki: string | null;
  url: string;
}

const KULLANICI = { id: crypto.randomUUID(), eposta: 'yonetici@ornek.test', olusturulma: '2026-01-01T00:00:00+00:00' };

const acik: Array<{ kapat(): Promise<void> }> = [];
afterEach(async () => {
  while (acik.length > 0) await acik.pop()?.kapat();
});

async function kur(ek: {
  ust?: UstIsleyici;
  ustPort?: number;
  tercihPort?: number;
  efCagir?: (ad: string, istek: Request) => Promise<Response | null>;
  acikMi?: () => boolean;
  saglikKilitliMi?: () => boolean;
  psqlCiktisi?: string;
  zamanAsimiMs?: number;
} = {}): Promise<{
  gecit: Gecit;
  ust: Awaited<ReturnType<typeof ustAkisKur>> | null;
  kayitlar: Kayit[];
  efCagrilari: EfCagrisi[];
  oturum: OturumYoneticisi;
  istek: (s: Parameters<typeof istek>[1]) => Promise<Yanit>;
  depo: DosyaDeposu;
  depoCagrilari: string[];
  psqlCagrilari: string[];
}> {
  const ust = ek.ustPort === undefined ? await ustAkisKur(ek.ust) : null;
  if (ust !== null) acik.push(ust);
  const { gunluk, kayitlar } = sahteGunluk();
  // Dosya deposu gerçektir (os.tmpdir altında, test sonunda silinir); her yöntem çağrısı sayılır.
  const depoKoku = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-gecit-'));
  acik.push({ kapat: async () => fs.rmSync(depoKoku, { recursive: true, force: true }) });
  const gercekDepo = dosyaDeposu({ dosyalarDizini: depoKoku });
  const depoCagrilari: string[] = [];
  const depo = new Proxy(gercekDepo, {
    get(hedef, ad) {
      const deger = hedef[ad as keyof DosyaDeposu];
      if (typeof deger !== 'function') return deger;
      return (...argumanlar: unknown[]) => {
        depoCagrilari.push(String(ad));
        return (deger as (...a: unknown[]) => unknown).apply(hedef, argumanlar);
      };
    },
  });
  const psqlCagrilari: string[] = [];
  const psql: PostgresDenetcisi['psql'] = async (sql) => {
    psqlCagrilari.push(sql);
    return { cikisKodu: 0, stdout: `\n${ek.psqlCiktisi ?? '[]'}\n`, stderr: '' };
  };
  const efCagrilari: EfCagrisi[] = [];
  const oturum = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: GIZLI });
  const efCagir =
    ek.efCagir ??
    (async (ad: string, r: Request): Promise<Response | null> => {
      efCagrilari.push({ ad, yontem: r.method, govde: await r.text(), yetki: r.headers.get('authorization'), url: r.url });
      if (ad === 'yok') return null;
      return new Response('{"tamam":true}', {
        status: 200,
        headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'x-program': ad },
      });
    });
  const gecit = await gecidiBaslat({
    tercihPort: ek.tercihPort ?? 0,
    izinliKoken: KOKEN,
    postgrestPortu: ust?.port ?? (ek.ustPort as number),
    anahtarlar: ANAHTARLAR,
    oturum,
    efCagir,
    gunluk,
    acikMi: ek.acikMi ?? (() => true),
    saglikKilitliMi: ek.saglikKilitliMi ?? (() => false),
    dosyalar: { depo, psql },
    zamanAsimiMs: ek.zamanAsimiMs,
  });
  acik.push(gecit);
  return {
    gecit,
    ust,
    kayitlar,
    efCagrilari,
    oturum,
    istek: (s) => istek(gecit.port, s),
    depo: gercekDepo,
    depoCagrilari,
    psqlCagrilari,
  };
}

const ANON = { apikey: ANAHTARLAR.anon };

// Anon anahtarı ve geçerli kullanıcı belirteci (program çağrısı oturum ister; Y7-2 kartı G1).
function oturumlu(oturum: OturumYoneticisi): Record<string, string> {
  return { ...ANON, authorization: `Bearer ${oturum.oturumAl()?.access_token}` };
}

describe('gecidiBaslat — kimi kabul eder (G7)', () => {
  it('adres 127.0.0.1 ve gerçek port', async () => {
    const { gecit } = await kur();
    expect(gecit.adres).toBe(`http://127.0.0.1:${gecit.port}`);
    expect(gecit.port).toBeGreaterThan(0);
  });

  it('yanlış Host 403 gecit-yasak; CORS başlığı yok', async () => {
    const { gecit, istek: at, ust } = await kur();
    for (const host of ['localhost:' + gecit.port, 'kotu.ornek', `127.0.0.1:${gecit.port + 1}`]) {
      const y = await at({ yol: '/rest/v1/x', basliklar: { ...ANON, host, origin: KOKEN } });
      expect(y.durum).toBe(403);
      expect(JSON.parse(y.govde)).toEqual({ code: 'gecit-yasak', message: 'gecit-yasak' });
      expect(y.basliklar['access-control-allow-origin']).toBeUndefined();
    }
    expect(ust?.istekler).toEqual([]);
  });

  it('yabancı Origin 403 ve yanıtta access-control-allow-origin YOK (OPTIONS dahil)', async () => {
    const { istek: at, ust } = await kur();
    for (const yontem of ['GET', 'OPTIONS']) {
      for (const origin of ['http://kotu.ornek', 'null', 'app://ilkadim.kotu']) {
        const y = await at({ yontem, yol: '/rest/v1/x', basliklar: { ...ANON, origin } });
        expect(y.durum).toBe(403);
        expect(JSON.parse(y.govde).code).toBe('gecit-yasak');
        expect(Object.keys(y.basliklar).filter((b) => b.startsWith('access-control-'))).toEqual([]);
      }
    }
    expect(ust?.istekler).toEqual([]);
  });

  it('OPTIONS 204 + CORS, apikey istemez, üst akışa gitmez; istenen başlıklar yansır', async () => {
    const { istek: at, ust } = await kur();
    const y = await at({
      yontem: 'OPTIONS',
      yol: '/rest/v1/x',
      basliklar: { origin: KOKEN, 'access-control-request-headers': 'authorization, x-ozel' },
    });
    expect(y.durum).toBe(204);
    expect(y.govde).toBe('');
    expect(y.basliklar['access-control-allow-origin']).toBe(KOKEN);
    expect(y.basliklar.vary).toBe('Origin');
    expect(y.basliklar['access-control-allow-methods']).toBe('GET, POST, PATCH, PUT, DELETE, HEAD, OPTIONS');
    expect(y.basliklar['access-control-allow-headers']).toBe('authorization, x-ozel');
    expect(y.basliklar['access-control-expose-headers']).toBe('content-range, preference-applied, content-profile, location');
    expect(y.basliklar['access-control-max-age']).toBe('600');
    expect(y.basliklar['access-control-allow-private-network']).toBe('true');
    expect(ust?.istekler).toEqual([]);
  });

  it('apikey yok ve yanlış apikey 401 gecit-yetkisiz (köken eşleşince CORS ile)', async () => {
    const { istek: at, ust } = await kur();
    const baskaGizliAnon = anahtarlariUret({ jwtGizlisi: crypto.randomBytes(36).toString('base64url') }).anon;
    const adaylar: Array<Record<string, string>> = [
      {},
      { apikey: '' },
      { apikey: 'yanlis' },
      { apikey: baskaGizliAnon },
      { apikey: `${ANAHTARLAR.anon}x` },
    ];
    for (const basliklar of adaylar) {
      const y = await at({ yol: '/rest/v1/x', basliklar: { ...basliklar, origin: KOKEN } });
      expect(y.durum).toBe(401);
      expect(JSON.parse(y.govde)).toEqual({ code: 'gecit-yetkisiz', message: 'gecit-yetkisiz' });
      expect(y.basliklar['access-control-allow-origin']).toBe(KOKEN);
    }
    expect(ust?.istekler).toEqual([]);
  });

  it('servis anahtarı Origin ile 401, Originsiz 200; Origin varken Bearer servis anahtarı da 401', async () => {
    const { istek: at, ust } = await kur();
    expect((await at({ yol: '/rest/v1/x', basliklar: { apikey: ANAHTARLAR.servis, origin: KOKEN } })).durum).toBe(401);
    expect(
      (await at({ yol: '/rest/v1/x', basliklar: { ...ANON, origin: KOKEN, authorization: `Bearer ${ANAHTARLAR.servis}` } }))
        .durum,
    ).toBe(401);
    // Şema büyük / küçük harf duyarsız, aradaki boşluk sayısı serbest: yazım farkı denetimi atlatamaz.
    for (const yetki of [`bearer ${ANAHTARLAR.servis}`, `Bearer  ${ANAHTARLAR.servis}`]) {
      const y = await at({ yol: '/rest/v1/x', basliklar: { ...ANON, origin: KOKEN, authorization: yetki } });
      expect(y.durum).toBe(401);
    }
    expect(ust?.istekler).toEqual([]);
    expect((await at({ yol: '/rest/v1/x', basliklar: { apikey: ANAHTARLAR.servis } })).durum).toBe(200);
    expect((await at({ yol: '/rest/v1/x', basliklar: { ...ANON, origin: KOKEN } })).durum).toBe(200);
    expect(
      (await at({ yol: '/rest/v1/x', basliklar: { ...ANON, authorization: `bearer ${ANAHTARLAR.servis}` } })).durum,
    ).toBe(200);
  });
});

describe('gecidiBaslat — /rest/v1', () => {
  it('/rest/v1/x?select=a üst akışa /x?select=a olarak gider; apikey ve origin ulaşmaz; Authorization aynen ulaşır', async () => {
    const { istek: at, ust, oturum } = await kur();
    // Y6-6 A4 (4c): uydurma belirteç artık ağ geçidinde düşer; burada geçerli kullanıcı belirteci kullanılır.
    const yetki = `Bearer ${oturum.oturumAl()?.access_token}`;
    await at({ yol: '/rest/v1/x?select=a&id=eq.1', basliklar: { ...ANON, origin: KOKEN, authorization: yetki } });
    const ilk = ust?.istekler[0];
    expect(ilk?.yol).toBe('/x?select=a&id=eq.1');
    expect(ilk?.basliklar.apikey).toBeUndefined();
    expect(ilk?.basliklar.origin).toBeUndefined();
    expect(ilk?.basliklar.authorization).toBe(yetki);
    expect(ilk?.basliklar.host).toBe(`127.0.0.1:${ust?.port}`);
    expect(ilk?.basliklar['keep-alive']).toBeUndefined();
    expect(ilk?.basliklar.connection).not.toBe('keep-alive');
  });

  it('Authorization yoksa üst akışa Bearer <anon> eklenir; kök yol /', async () => {
    const { istek: at, ust } = await kur();
    await at({ yol: '/rest/v1', basliklar: ANON });
    await at({ yol: '/rest/v1?x=1', basliklar: ANON });
    expect(ust?.istekler.map((i) => i.yol)).toEqual(['/', '/?x=1']);
    expect(ust?.istekler[0].basliklar.authorization).toBe(`Bearer ${ANAHTARLAR.anon}`);
  });

  it('POST gövdesi ve yöntemi üst akışa aynen gider; bağlantı başlıkları düşer', async () => {
    const { istek: at, ust } = await kur();
    await at({
      yontem: 'PATCH',
      yol: '/rest/v1/x?id=eq.1',
      basliklar: { ...ANON, 'content-type': 'application/json', prefer: 'return=representation', 'proxy-authorization': 'x', te: 'trailers' },
      govde: '{"ad":"Çağrı"}',
    });
    const ilk = ust?.istekler[0];
    expect(ilk?.yontem).toBe('PATCH');
    expect(ilk?.govde).toBe('{"ad":"Çağrı"}');
    expect(ilk?.basliklar.prefer).toBe('return=representation');
    expect(ilk?.basliklar['proxy-authorization']).toBeUndefined();
    expect(ilk?.basliklar.te).toBeUndefined();
  });

  it("üst akışın access-control-allow-origin: * başlığı yanıtta app://ilkadim olur; content-range geçer", async () => {
    const { istek: at } = await kur();
    const y = await at({ yol: '/rest/v1/x', basliklar: { ...ANON, origin: KOKEN } });
    expect(y.durum).toBe(200);
    expect(y.govde).toBe('[{"a":1}]');
    expect(y.basliklar['access-control-allow-origin']).toBe(KOKEN);
    expect(y.basliklar['access-control-expose-headers']).toBe('content-range, preference-applied, content-profile, location');
    expect(y.basliklar['content-range']).toBe('0-0/1');
  });

  it('Originsiz istekte yanıtta access-control-* başlığı yok; content-range geçer', async () => {
    const { istek: at } = await kur();
    const y = await at({ yol: '/rest/v1/x', basliklar: ANON });
    expect(Object.keys(y.basliklar).filter((b) => b.startsWith('access-control-'))).toEqual([]);
    expect(y.basliklar['content-range']).toBe('0-0/1');
  });

  it('kapalı üst akış 502 gecit-ust-akis ve günlükte gecit-hata (yol öneki + durum, yol yok)', async () => {
    const { istek: at, kayitlar } = await kur({ ustPort: await bosPort() });
    const y = await at({ yol: '/rest/v1/gizli_tablo?select=a', basliklar: ANON });
    expect(y.durum).toBe(502);
    expect(JSON.parse(y.govde)).toEqual({ code: 'gecit-ust-akis', message: 'gecit-ust-akis' });
    const hatalar = kayitlar.filter((k) => k.olay === 'gecit-hata');
    expect(hatalar).toHaveLength(1);
    expect(hatalar[0].ayrinti).toMatchObject({ onek: '/rest/v1', durum: 502 });
    expect(JSON.stringify(kayitlar)).not.toContain('gizli_tablo');
  });

  it('üst akış yanıt vermeden bağlantıyı keserse gövdesiz GET bir kez yinelenir; POST yinelenmez (502)', async () => {
    const kes: UstIsleyici = (istek, yanit, sira) => {
      if (sira === 1) istek.socket.destroy();
      else varsayilanUst(istek, yanit, sira);
    };
    const a = await kur({ ust: kes });
    expect((await a.istek({ yol: '/rest/v1/x', basliklar: ANON })).durum).toBe(200);
    expect(a.ust?.istekler).toHaveLength(2);

    const b = await kur({ ust: kes });
    expect((await b.istek({ yontem: 'POST', yol: '/rest/v1/x', basliklar: ANON, govde: '{}' })).durum).toBe(502);
    expect(b.ust?.istekler).toHaveLength(1);
  });

  it('üst akışın 5xx yanıtı aynen geçer ve günlüğe gecit-hata düşer', async () => {
    const { istek: at, kayitlar } = await kur({
      ust: (_i, y) => {
        y.writeHead(503, { 'content-type': 'application/json' });
        y.end('{"m":"x"}');
      },
    });
    const y = await at({ yol: '/rest/v1/x', basliklar: ANON });
    expect(y.durum).toBe(503);
    expect(kayitlar.filter((k) => k.olay === 'gecit-hata').map((k) => k.ayrinti)).toEqual([
      expect.objectContaining({ onek: '/rest/v1', durum: 503 }),
    ]);
  });

  it('25 MB üstü gövde 413 gecit-buyuk-govde; üst akışa gitmez', async () => {
    const { istek: at, ust } = await kur();
    const y = await at({ yontem: 'POST', yol: '/rest/v1/x', basliklar: ANON, govde: Buffer.alloc(25 * MB + 1, 97) });
    expect(y.durum).toBe(413);
    expect(JSON.parse(y.govde).code).toBe('gecit-buyuk-govde');
    expect(ust?.istekler).toEqual([]);
  });
});

describe('gecidiBaslat — /auth/v1 (G8, G9)', () => {
  it('/auth/v1/user geçerli belirteçle 200 kullanıcı, bozuk ya da eksik belirteçle 401', async () => {
    const { istek: at, oturum } = await kur();
    const o = oturum.oturumAl();
    const y = await at({ yol: '/auth/v1/user', basliklar: { ...ANON, authorization: `Bearer ${o?.access_token}` } });
    expect(y.durum).toBe(200);
    expect(JSON.parse(y.govde)).toEqual(o?.user);
    const yetkiler: Array<Record<string, string>> = [
      { authorization: 'Bearer bozuk' },
      {},
      { authorization: `Bearer ${ANAHTARLAR.anon}` },
    ];
    for (const yetki of yetkiler) {
      const r = await at({ yol: '/auth/v1/user', basliklar: { ...ANON, ...yetki } });
      expect(r.durum).toBe(401);
      expect(JSON.parse(r.govde).code).toBe('gecit-yetkisiz');
    }
  });

  it('yenileme: doğru belirteçle 200 oturum, yanlışla 400', async () => {
    const { istek: at, oturum } = await kur();
    const o = oturum.oturumAl();
    const yol = '/auth/v1/token?grant_type=refresh_token';
    const basliklar = { ...ANON, 'content-type': 'application/json' };
    const y = await at({ yontem: 'POST', yol, basliklar, govde: JSON.stringify({ refresh_token: o?.refresh_token }) });
    expect(y.durum).toBe(200);
    const yeni = JSON.parse(y.govde) as Record<string, unknown>;
    expect(yeni.refresh_token).toBe(o?.refresh_token);
    expect(yeni.token_type).toBe('bearer');
    expect(yeni.user).toEqual(o?.user);
    for (const govde of [JSON.stringify({ refresh_token: 'yanlis' }), '{}', 'json değil']) {
      expect((await at({ yontem: 'POST', yol, basliklar, govde })).durum).toBe(400);
    }
    const baskaTur = await at({
      yontem: 'POST',
      yol: '/auth/v1/token?grant_type=password',
      basliklar,
      govde: JSON.stringify({ refresh_token: o?.refresh_token }),
    });
    expect(baskaTur.durum).toBe(404);
  });

  it('/auth/v1/logout 204; /auth/v1/signup ve parola değiştirme 404', async () => {
    const { istek: at } = await kur();
    const cikis = await at({ yontem: 'POST', yol: '/auth/v1/logout?scope=global', basliklar: ANON });
    expect(cikis.durum).toBe(204);
    expect(cikis.govde).toBe('');
    const kayit = await at({ yontem: 'POST', yol: '/auth/v1/signup', basliklar: ANON, govde: '{}' });
    expect(kayit.durum).toBe(404);
    expect(JSON.parse(kayit.govde).code).toBe('gecit-desteklenmiyor');
    expect((await at({ yontem: 'PUT', yol: '/auth/v1/user', basliklar: ANON, govde: '{}' })).durum).toBe(404);
  });
});

describe('gecidiBaslat — /functions/v1', () => {
  it('/functions/v1/a-b efCagir\'a Request olarak ulaşır (yöntem, gövde, Authorization); yanıt CORS kararını ağ geçidinden alır', async () => {
    const { istek: at, efCagrilari, oturum } = await kur();
    // Y6-6 A4 (4c): uydurma belirteç artık ağ geçidinde düşer; burada geçerli kullanıcı belirteci kullanılır.
    const yetki = `Bearer ${oturum.oturumAl()?.access_token}`;
    const y = await at({
      yontem: 'POST',
      yol: '/functions/v1/a-b?x=1',
      basliklar: { ...ANON, origin: KOKEN, authorization: yetki, 'content-type': 'application/json' },
      govde: '{"action":"list"}',
    });
    expect(y.durum).toBe(200);
    expect(y.govde).toBe('{"tamam":true}');
    expect(y.basliklar['x-program']).toBe('a-b');
    expect(y.basliklar['access-control-allow-origin']).toBe(KOKEN);
    expect(efCagrilari).toEqual([
      { ad: 'a-b', yontem: 'POST', govde: '{"action":"list"}', yetki, url: expect.stringMatching(/\/functions\/v1\/a-b\?x=1$/) },
    ]);
  });

  it('efCagir null dönünce 404; geçersiz ad (Büyük_AD, alt yol, boş) efCagir\'a ulaşmadan 404', async () => {
    const { istek: at, efCagrilari, oturum } = await kur();
    const basliklar = oturumlu(oturum);
    const yok = await at({ yontem: 'POST', yol: '/functions/v1/yok', basliklar, govde: '{}' });
    expect(yok.durum).toBe(404);
    expect(JSON.parse(yok.govde).code).toBe('gecit-bulunamadi');
    for (const yol of ['/functions/v1/Büyük_AD', '/functions/v1/a/b', '/functions/v1/', '/functions/v1', '/functions/v1/a_b']) {
      expect((await at({ yontem: 'POST', yol: encodeURI(yol), basliklar, govde: '{}' })).durum).toBe(404);
    }
    expect(efCagrilari.map((c) => c.ad)).toEqual(['yok']);
  });

  it('10 MB üstü program gövdesi 413; efCagir çağrılmaz', async () => {
    const { istek: at, efCagrilari, oturum } = await kur();
    const y = await at({ yontem: 'POST', yol: '/functions/v1/a', basliklar: oturumlu(oturum), govde: Buffer.alloc(10 * MB + 1, 97) });
    expect(y.durum).toBe(413);
    expect(JSON.parse(y.govde).code).toBe('gecit-buyuk-govde');
    expect(efCagrilari).toEqual([]);
  });

  it('efCagir fırlatırsa 502 ve günlükte gecit-hata; programın 500 yanıtı da günlüğe düşer', async () => {
    const a = await kur({
      efCagir: async () => {
        throw new Error('patladı');
      },
    });
    expect((await a.istek({ yontem: 'POST', yol: '/functions/v1/a', basliklar: oturumlu(a.oturum), govde: '{}' })).durum).toBe(502);
    expect(a.kayitlar.filter((k) => k.olay === 'gecit-hata').map((k) => k.ayrinti?.onek)).toEqual(['/functions/v1']);

    const b = await kur({ efCagir: async () => new Response('{"error":"bilinmeyen"}', { status: 500 }) });
    expect((await b.istek({ yontem: 'POST', yol: '/functions/v1/a', basliklar: oturumlu(b.oturum), govde: '{}' })).durum).toBe(500);
    expect(b.kayitlar.filter((k) => k.olay === 'gecit-hata').map((k) => k.ayrinti?.durum)).toEqual([500]);
  });
});

describe('gecidiBaslat — öbür yollar ve günlük (G8, G16)', () => {
  it('/storage/v1 altında listede olmayan yol 404 gecit-desteklenmiyor; üst akışa gitmez; günlüğe satır düşmez', async () => {
    const { istek: at, kayitlar, ust } = await kur();
    for (const [yontem, yol] of [
      ['POST', '/storage/v1/object/move'],
      ['GET', '/storage/v1/bucket'],
      ['GET', '/storage/v1/render/image/authenticated/child-photos/a.png'],
      ['GET', '/storage/v1'],
    ]) {
      const y = await at({ yontem, yol, basliklar: { ...ANON, origin: KOKEN } });
      expect(y.durum, `${yontem} ${yol}`).toBe(404);
      expect(JSON.parse(y.govde).code).toBe('gecit-desteklenmiyor');
      expect(y.basliklar['access-control-allow-origin']).toBe(KOKEN);
    }
    expect(ust?.istekler).toEqual([]);
    expect(kayitlar).toEqual([]);
  });

  it('/baska 404 gecit-bulunamadi', async () => {
    const { istek: at } = await kur();
    for (const yol of ['/baska', '/', '/rest', '/rest/v2/x']) {
      const y = await at({ yol, basliklar: ANON });
      expect(y.durum).toBe(404);
      expect(JSON.parse(y.govde).code).toBe('gecit-bulunamadi');
    }
  });

  it('başarılı ve 4xx isteklerde günlüğe satır DÜŞMEZ', async () => {
    const { istek: at, kayitlar, oturum } = await kur();
    const yetki = { authorization: `Bearer ${oturum.oturumAl()?.access_token}` };
    expect((await at({ yol: '/rest/v1/x', basliklar: { ...ANON, origin: KOKEN } })).durum).toBe(200);
    expect((await at({ yol: '/auth/v1/user', basliklar: { ...ANON, ...yetki } })).durum).toBe(200);
    expect((await at({ yontem: 'POST', yol: '/functions/v1/a', basliklar: { ...ANON, ...yetki }, govde: '{}' })).durum).toBe(200);
    expect((await at({ yol: '/rest/v1/x', basliklar: {} })).durum).toBe(401);
    expect((await at({ yol: '/baska', basliklar: ANON })).durum).toBe(404);
    expect(kayitlar).toEqual([]);
  });
});

// Kilitliyken denenen beş istek (Y6-6 P2 kabul 1): geçerli anon anahtarı ve geçerli kullanıcı belirteciyle.
function kilitIstekleri(oturum: OturumYoneticisi): Array<Parameters<typeof istek>[1]> {
  const o = oturum.oturumAl();
  const basliklar = { ...ANON, origin: KOKEN, authorization: `Bearer ${o?.access_token}`, 'content-type': 'application/json' };
  return [
    { yol: '/rest/v1/x?select=a', basliklar },
    { yontem: 'POST', yol: '/rest/v1/rpc/islev', basliklar, govde: '{}' },
    { yontem: 'POST', yol: '/functions/v1/a', basliklar, govde: '{}' },
    { yol: '/auth/v1/user', basliklar },
    {
      yontem: 'POST',
      yol: '/auth/v1/token?grant_type=refresh_token',
      basliklar,
      govde: JSON.stringify({ refresh_token: o?.refresh_token }),
    },
  ];
}

describe('gecidiBaslat — kilit kapısı (Y6-6 A4 4b)', () => {
  it('kilitliyken geçerli anahtar ve belirteçle beş istek 401 gecit-kilitli; CORS var; üst akışa ve programa istek gitmez', async () => {
    const { istek: at, ust, efCagrilari, oturum } = await kur({ acikMi: () => false });
    for (const s of kilitIstekleri(oturum)) {
      const y = await at(s);
      expect(y.durum).toBe(401);
      expect(JSON.parse(y.govde)).toEqual({ code: 'gecit-kilitli', message: 'gecit-kilitli' });
      expect(y.basliklar['access-control-allow-origin']).toBe(KOKEN);
      expect(y.basliklar.vary).toBe('Origin');
    }
    expect(ust?.istekler).toEqual([]);
    expect(efCagrilari).toEqual([]);
  });

  it('kilitliyken OPTIONS 204 + CORS', async () => {
    const { istek: at, ust } = await kur({ acikMi: () => false });
    const y = await at({ yontem: 'OPTIONS', yol: '/rest/v1/x', basliklar: { origin: KOKEN } });
    expect(y.durum).toBe(204);
    expect(y.basliklar['access-control-allow-origin']).toBe(KOKEN);
    expect(ust?.istekler).toEqual([]);
  });

  it('kilitliyken servis anahtarlı kökensiz istek üst akışa ve programa ulaşır; Origin ile 401 gecit-yetkisiz', async () => {
    const { istek: at, ust, efCagrilari } = await kur({ acikMi: () => false });
    const servis = { apikey: ANAHTARLAR.servis, authorization: `Bearer ${ANAHTARLAR.servis}` };
    expect((await at({ yol: '/rest/v1/x', basliklar: servis })).durum).toBe(200);
    expect((await at({ yontem: 'POST', yol: '/functions/v1/a', basliklar: servis, govde: '{}' })).durum).toBe(200);
    expect(ust?.istekler).toHaveLength(1);
    expect(efCagrilari).toHaveLength(1);
    const pencereden = await at({ yol: '/rest/v1/x', basliklar: { apikey: ANAHTARLAR.servis, origin: KOKEN } });
    expect(pencereden.durum).toBe(401);
    expect(JSON.parse(pencereden.govde).code).toBe('gecit-yetkisiz');
    expect(ust?.istekler).toHaveLength(1);
  });

  it('kilitliyken apikey yoksa bugünkü gibi gecit-yetkisiz (sıra: anahtar kilitten önce)', async () => {
    const { istek: at, ust } = await kur({ acikMi: () => false });
    const adaylar: Array<Record<string, string>> = [{ origin: KOKEN }, { origin: KOKEN, apikey: 'yanlis' }];
    for (const basliklar of adaylar) {
      const y = await at({ yol: '/rest/v1/x', basliklar });
      expect(y.durum).toBe(401);
      expect(JSON.parse(y.govde).code).toBe('gecit-yetkisiz');
    }
    expect(ust?.istekler).toEqual([]);
  });

  it('acikMi her istekte sorulur: kilit açılınca aynı beş istek bugünkü gibi çalışır, yeniden kilitlenince düşer', async () => {
    let acikMi = false;
    const { istek: at, ust, efCagrilari, oturum } = await kur({ acikMi: () => acikMi });
    const istekler = kilitIstekleri(oturum);
    expect((await at(istekler[0])).durum).toBe(401);
    acikMi = true;
    const durumlar: number[] = [];
    for (const s of istekler) durumlar.push((await at(s)).durum);
    expect(durumlar).toEqual([200, 200, 200, 200, 200]);
    expect(ust?.istekler.map((i) => i.yol)).toEqual(['/x?select=a', '/rpc/islev']);
    expect(efCagrilari.map((c) => c.ad)).toEqual(['a']);
    acikMi = false;
    expect(JSON.parse((await at(istekler[0])).govde).code).toBe('gecit-kilitli');
    expect(ust?.istekler).toHaveLength(2);
  });
});

describe('gecidiBaslat — belirteç doğrulaması (Y6-6 A4 4c)', () => {
  const YOLLAR: Array<{ yontem: string; yol: string }> = [
    { yontem: 'GET', yol: '/rest/v1/x' },
    { yontem: 'POST', yol: '/rest/v1/rpc/islev' },
    { yontem: 'POST', yol: '/functions/v1/a' },
  ];

  it('/rest/v1 ve /functions/v1 geçerli kullanıcı belirteciyle geçer; belirteç üst akışa aynen ulaşır', async () => {
    const { istek: at, ust, efCagrilari, oturum } = await kur();
    const yetki = `Bearer ${oturum.oturumAl()?.access_token}`;
    for (const { yontem, yol } of YOLLAR) {
      const y = await at({ yontem, yol, basliklar: { ...ANON, origin: KOKEN, authorization: yetki }, govde: '{}' });
      expect(y.durum).toBe(200);
    }
    expect(ust?.istekler.map((i) => i.basliklar.authorization)).toEqual([yetki, yetki]);
    expect(efCagrilari.map((c) => c.yetki)).toEqual([yetki]);
  });

  it('uydurma, başka gizliyle imzalı ve sifirla() öncesi belirteç 401 gecit-yetkisiz; üst akışa ve programa gitmez', async () => {
    const { istek: at, ust, efCagrilari, oturum } = await kur();
    const baskaGizli = crypto.randomBytes(36).toString('base64url');
    const baskaGizliyle = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: baskaGizli }).oturumAl()?.access_token;
    const eski = oturum.oturumAl()?.access_token;
    oturum.sifirla();
    for (const belirtec of ['kullanici', baskaGizliyle, eski]) {
      for (const { yontem, yol } of YOLLAR) {
        const y = await at({
          yontem,
          yol,
          basliklar: { ...ANON, origin: KOKEN, authorization: `Bearer ${belirtec}` },
          govde: '{}',
        });
        expect(y.durum).toBe(401);
        expect(JSON.parse(y.govde)).toEqual({ code: 'gecit-yetkisiz', message: 'gecit-yetkisiz' });
        expect(y.basliklar['access-control-allow-origin']).toBe(KOKEN);
      }
    }
    expect(ust?.istekler).toEqual([]);
    expect(efCagrilari).toEqual([]);
    // sifirla() sonrası alınan belirteç geçer.
    const yeni = `Bearer ${oturum.oturumAl()?.access_token}`;
    expect((await at({ yol: '/rest/v1/x', basliklar: { ...ANON, authorization: yeni } })).durum).toBe(200);
  });

  it('okunamayan Authorization (fazlalıklı Bearer, Basic, belirteçsiz Bearer, boş) 401 gecit-yetkisiz; üst akışa ve programa gitmez', async () => {
    const { istek: at, ust, efCagrilari, oturum } = await kur();
    const eski = oturum.oturumAl()?.access_token;
    oturum.sifirla();
    const gecerli = oturum.oturumAl()?.access_token;
    const okunamayanlar = [`Bearer ${eski} x`, `Bearer ${gecerli} x`, 'Basic abc', 'Bearer', ''];
    for (const yetki of okunamayanlar) {
      for (const { yontem, yol } of YOLLAR) {
        const y = await at({ yontem, yol, basliklar: { ...ANON, origin: KOKEN, authorization: yetki }, govde: '{}' });
        expect(y.durum).toBe(401);
        expect(JSON.parse(y.govde)).toEqual({ code: 'gecit-yetkisiz', message: 'gecit-yetkisiz' });
        expect(y.basliklar['access-control-allow-origin']).toBe(KOKEN);
      }
    }
    expect(ust?.istekler).toEqual([]);
    expect(efCagrilari).toEqual([]);
    // Şema büyük / küçük harf duyarsız: küçük harfli bearer ile geçerli belirteç geçer.
    for (const { yontem, yol } of YOLLAR) {
      const y = await at({ yontem, yol, basliklar: { ...ANON, origin: KOKEN, authorization: `bearer ${gecerli}` }, govde: '{}' });
      expect(y.durum).toBe(200);
    }
    // Servis yetkili istek (servis anahtarı, Origin yok) değişmez: başlık okunamasa da geçer.
    expect((await at({ yol: '/rest/v1/x', basliklar: { apikey: ANAHTARLAR.servis, authorization: 'Basic abc' } })).durum).toBe(200);
  });

  it('/rest/v1: Authorization yoksa anon olarak geçer, Bearer <anon> geçer; kökensiz Bearer <servis> üç yolda da geçer', async () => {
    const { istek: at, ust, efCagrilari } = await kur();
    for (const { yontem, yol } of YOLLAR) {
      if (yol.startsWith('/rest/v1/')) {
        expect((await at({ yontem, yol, basliklar: ANON, govde: '{}' })).durum).toBe(200);
        const anon = { ...ANON, origin: KOKEN, authorization: `Bearer ${ANAHTARLAR.anon}` };
        expect((await at({ yontem, yol, basliklar: anon, govde: '{}' })).durum).toBe(200);
      }
      const servis = { apikey: ANAHTARLAR.servis, authorization: `Bearer ${ANAHTARLAR.servis}` };
      expect((await at({ yontem, yol, basliklar: servis, govde: '{}' })).durum).toBe(200);
    }
    expect(ust?.istekler).toHaveLength(6);
    expect(ust?.istekler[0].basliklar.authorization).toBe(`Bearer ${ANAHTARLAR.anon}`);
    expect(efCagrilari).toHaveLength(1);
  });
});

describe('gecidiBaslat — program çağrısında oturum zorunluluğu (Y7-2 kartı A1, G1 – G4)', () => {
  const OTURUMSUZ: Array<Record<string, string>> = [ANON, { ...ANON, authorization: `Bearer ${ANAHTARLAR.anon}` }];
  const YETKISIZ = { code: 'gecit-yetkisiz', message: 'gecit-yetkisiz' };

  it('başlıksız ve Bearer <anon> 401 gecit-yetkisiz (CORS ile); program adı çözülmeden: olmayan, geçersiz ve boş ad da 401; programa ulaşmaz', async () => {
    const { istek: at, efCagrilari, kayitlar } = await kur();
    for (const basliklar of OTURUMSUZ) {
      for (const yol of ['/functions/v1/a', '/functions/v1/yok', '/functions/v1/A_B', '/functions/v1/a/b', '/functions/v1/', '/functions/v1']) {
        for (const yontem of ['POST', 'GET']) {
          const y = await at({ yontem, yol, basliklar: { ...basliklar, origin: KOKEN } });
          expect(y.durum, `${yontem} ${yol}`).toBe(401);
          expect(JSON.parse(y.govde)).toEqual(YETKISIZ);
          expect(y.basliklar['access-control-allow-origin']).toBe(KOKEN);
        }
      }
    }
    expect(efCagrilari).toEqual([]);
    expect(kayitlar).toEqual([]);
  });

  it('kural gövde okunmadan önce: 10 MB üstü oturumsuz gövde 401 (413 değil); gövde hiç gelmeden de 401', async () => {
    const { istek: at, gecit, efCagrilari } = await kur();
    for (const basliklar of OTURUMSUZ) {
      // Canlı tutulan bağlantı (tarayıcı gibi): sunucu yanıttan sonra kalan gövdeyi okuyup atar.
      const y = await at({
        yontem: 'POST',
        yol: '/functions/v1/a',
        basliklar: { ...basliklar, connection: 'keep-alive' },
        govde: Buffer.alloc(10 * MB + 1, 97),
      });
      expect(y.durum).toBe(401);
      expect(JSON.parse(y.govde)).toEqual(YETKISIZ);

      const durum = await new Promise<number | undefined>((coz, reddet) => {
        const r = http.request(
          {
            host: '127.0.0.1',
            port: gecit.port,
            method: 'POST',
            path: '/functions/v1/a',
            headers: { ...basliklar, 'content-length': '10' },
            agent: false,
          },
          (yanit) => {
            coz(yanit.statusCode);
            r.destroy();
          },
        );
        r.on('error', reddet);
        r.flushHeaders();
      });
      expect(durum).toBe(401);
    }
    expect(efCagrilari).toEqual([]);
  });

  it('servis belirteci pencere dışından geçer, pencereden 401; belirteçsiz servis apikey de 401', async () => {
    const { istek: at, efCagrilari } = await kur();
    const yetki = { authorization: `Bearer ${ANAHTARLAR.servis}` };
    const cagir = (basliklar: Record<string, string>): Promise<Yanit> =>
      at({ yontem: 'POST', yol: '/functions/v1/a', basliklar, govde: '{}' });
    expect((await cagir({ apikey: ANAHTARLAR.servis, ...yetki })).durum).toBe(200);
    expect((await cagir({ ...ANON, ...yetki })).durum).toBe(200);
    expect(efCagrilari).toHaveLength(2);
    const reddedilenler: Array<Record<string, string>> = [
      { apikey: ANAHTARLAR.servis, ...yetki, origin: KOKEN },
      { ...ANON, ...yetki, origin: KOKEN },
      { apikey: ANAHTARLAR.servis },
      { apikey: ANAHTARLAR.servis, authorization: `Bearer ${ANAHTARLAR.anon}` },
    ];
    for (const basliklar of reddedilenler) {
      const y = await cagir(basliklar);
      expect(y.durum).toBe(401);
      expect(JSON.parse(y.govde)).toEqual(YETKISIZ);
    }
    expect(efCagrilari).toHaveLength(2);
  });

  it('kilit açık değilken oturumsuz program çağrısı gecit-kilitli (öncelik kilitte)', async () => {
    const { istek: at, efCagrilari } = await kur({ acikMi: () => false });
    for (const basliklar of OTURUMSUZ) {
      const y = await at({ yontem: 'POST', yol: '/functions/v1/a', basliklar, govde: '{}' });
      expect(y.durum).toBe(401);
      expect(JSON.parse(y.govde).code).toBe('gecit-kilitli');
    }
    expect(efCagrilari).toEqual([]);
  });

  it('kural yalnız /functions/v1 yolunda: anon ile /rest/v1 200, org-logos herkese açık okuma 200, /auth/v1/token 200, /functions/v1x 404', async () => {
    const sahte = sahteDepolama(SAHTE_KOVALAR);
    const depolama = depolamaUst(sahte);
    const { istek: at, depo, oturum } = await kur({
      ust: (istek, yanit, sira, govde) => {
        if (istek.url === '/x') varsayilanUst(istek, yanit, sira);
        else depolama(istek, yanit, sira, govde);
      },
    });
    const logo = `${OKUL}/logo.png`;
    await dosyaKoy(depo, sahte, 'org-logos', logo, 'LOGO', 'image/png');
    for (const basliklar of OTURUMSUZ) {
      expect((await at({ yol: '/rest/v1/x', basliklar })).durum).toBe(200);
      expect((await at({ yol: `/storage/v1/object/public/org-logos/${kodla(logo)}`, basliklar })).durum).toBe(200);
      const yenileme = await at({
        yontem: 'POST',
        yol: '/auth/v1/token?grant_type=refresh_token',
        basliklar: { ...basliklar, 'content-type': 'application/json' },
        govde: JSON.stringify({ refresh_token: oturum.oturumAl()?.refresh_token }),
      });
      expect(yenileme.durum).toBe(200);
      expect((await at({ yol: '/functions/v1x', basliklar })).durum).toBe(404);
    }
  });
});

describe('gecidiBaslat — zaman aşımı (Y7-2 kartı G5)', () => {
  const bekle = (ms: number): Promise<void> => new Promise((coz) => setTimeout(coz, ms));
  const hatalar = (kayitlar: Kayit[]): unknown[] => kayitlar.filter((k) => k.olay === 'gecit-hata').map((k) => k.ayrinti);

  it('program hiç çözülmezse 504 gecit-zaman-asimi ve günlükte gecit-hata; program iptal edilmez; ikinci istek 200', async () => {
    const istekler: Request[] = [];
    const a = await kur({
      zamanAsimiMs: 200,
      efCagir: (_ad, r) => {
        istekler.push(r);
        return istekler.length === 1 ? new Promise(() => undefined) : Promise.resolve(Response.json({ tamam: true }));
      },
    });
    const s = { yontem: 'POST', yol: '/functions/v1/a', basliklar: oturumlu(a.oturum), govde: '{}' };
    const y = await a.istek(s);
    expect(y.durum).toBe(504);
    expect(JSON.parse(y.govde)).toEqual({ code: 'gecit-zaman-asimi', message: 'gecit-zaman-asimi' });
    expect(hatalar(a.kayitlar)).toEqual([expect.objectContaining({ onek: '/functions/v1', durum: 504 })]);
    expect(istekler[0].signal.aborted).toBe(false);
    expect((await a.istek(s)).durum).toBe(200);
  });

  it('PostgREST yanıt vermezse 504 gecit-zaman-asimi; istek yeniden denenmez; ikinci istek 200', async () => {
    const a = await kur({
      zamanAsimiMs: 200,
      ust: (istek, yanit, sira) => {
        if (sira > 1) varsayilanUst(istek, yanit, sira);
      },
    });
    const y = await a.istek({ yol: '/rest/v1/x', basliklar: ANON });
    expect(y.durum).toBe(504);
    expect(JSON.parse(y.govde).code).toBe('gecit-zaman-asimi');
    expect(a.ust?.istekler).toHaveLength(1);
    expect(hatalar(a.kayitlar)).toEqual([expect.objectContaining({ onek: '/rest/v1', durum: 504 })]);
    expect((await a.istek({ yol: '/rest/v1/x', basliklar: ANON })).durum).toBe(200);
    expect(a.ust?.istekler).toHaveLength(2);
  });

  it('zaman aşımından sonra program çözülür ya da reddederse yakalanmamış hata olmaz; ağ geçidi yanıt vermeyi sürdürür', async () => {
    const yakalanmayan: unknown[] = [];
    const dinle = (hata: unknown): void => void yakalanmayan.push(hata);
    process.on('unhandledRejection', dinle);
    process.on('uncaughtException', dinle);
    try {
      for (const bitir of ['coz', 'reddet'] as const) {
        let gecSonuc: () => void = () => undefined;
        let sira = 0;
        const a = await kur({
          zamanAsimiMs: 200,
          efCagir: () => {
            sira += 1;
            if (sira > 1) return Promise.resolve(Response.json({ tamam: true }));
            return new Promise((coz, reddet) => {
              gecSonuc = () => (bitir === 'coz' ? coz(Response.json({ gec: true })) : reddet(new Error('geç')));
            });
          },
        });
        const s = { yontem: 'POST', yol: '/functions/v1/a', basliklar: oturumlu(a.oturum), govde: '{}' };
        expect((await a.istek(s)).durum, bitir).toBe(504);
        gecSonuc();
        await bekle(50);
        expect(yakalanmayan, bitir).toEqual([]);
        const sonraki = await a.istek(s);
        expect(sonraki.durum, bitir).toBe(200);
        expect(JSON.parse(sonraki.govde)).toEqual({ tamam: true });
        expect(hatalar(a.kayitlar), bitir).toHaveLength(1);
      }
    } finally {
      process.off('unhandledRejection', dinle);
      process.off('uncaughtException', dinle);
    }
  });

  it('zamanAsimiMs verilmezse iki yol da ZAMAN_ASIMI_MS (60 000) kullanır', async () => {
    expect(ZAMAN_ASIMI_MS).toBe(60_000);
    const a = await kur();
    const kurma = vi.spyOn(globalThis, 'setTimeout');
    try {
      const kurulan = (): number => kurma.mock.calls.filter(([, ms]) => ms === ZAMAN_ASIMI_MS).length;
      expect((await a.istek({ yol: '/rest/v1/x', basliklar: ANON })).durum).toBe(200);
      expect(kurulan()).toBe(1);
      expect((await a.istek({ yontem: 'POST', yol: '/functions/v1/a', basliklar: oturumlu(a.oturum), govde: '{}' })).durum).toBe(200);
      expect(kurulan()).toBe(2);
    } finally {
      kurma.mockRestore();
    }
  });
});

// Sağlık kapısının kilitlediği istekler (Y6-7 kartı P1-6 / P1-7): iki tablo × dört yöntem, beş salt sağlık işlevi,
// gömülü select, Öğrenci Bilgi Formu verisi. Başlıklar geçerli anon anahtarı ve geçerli kullanıcı belirteci taşır.
function saglikIstekleri(basliklar: Record<string, string>): Array<Parameters<typeof istek>[1]> {
  const istekler: Array<Parameters<typeof istek>[1]> = [];
  for (const tablo of ['child_health_profiles', 'medication_logs']) {
    istekler.push({ yontem: 'GET', yol: `/rest/v1/${tablo}?select=*`, basliklar });
    istekler.push({ yontem: 'POST', yol: `/rest/v1/${tablo}`, basliklar, govde: '{"x":1}' });
    istekler.push({ yontem: 'PATCH', yol: `/rest/v1/${tablo}?id=eq.1`, basliklar, govde: '{"x":1}' });
    istekler.push({ yontem: 'DELETE', yol: `/rest/v1/${tablo}?id=eq.1`, basliklar });
  }
  for (const islev of ['get_child_health_summary', 'get_org_health_roster', 'save_health_profile', 'log_medication', 'log_health_export']) {
    istekler.push({ yontem: 'POST', yol: `/rest/v1/rpc/${islev}`, basliklar, govde: '{"p_org":"o"}' });
  }
  istekler.push({ yontem: 'GET', yol: '/rest/v1/children?select=*,child_health_profiles(*)', basliklar });
  istekler.push({ yontem: 'GET', yol: '/rest/v1/children?select=*,%20MEDICATION_LOGS%20(*)', basliklar });
  // Yabancı anahtar kısıtı adıyla gömme ve tablo adını içeren ad (geri gönderim 1).
  istekler.push({ yontem: 'GET', yol: '/rest/v1/children?select=*,child_health_profiles_child_id_fkey(*)', basliklar });
  istekler.push({ yontem: 'GET', yol: '/rest/v1/child_health_profiles_x', basliklar });
  istekler.push({
    yontem: 'POST',
    yol: '/rest/v1/rpc/get_registration_form_data',
    basliklar,
    govde: JSON.stringify({ p: { organization_id: 'o', child_id: 'c', form: 'ogrenci-bilgi-formu' } }),
  });
  istekler.push({ yontem: 'POST', yol: '/rest/v1/rpc/get_registration_form_data', basliklar, govde: 'bozuk' });
  return istekler;
}

// Kilitliyken de serbest kalan istekler.
function serbestIstekler(basliklar: Record<string, string>): Array<Parameters<typeof istek>[1]> {
  return [
    { yontem: 'GET', yol: '/rest/v1/children?select=*', basliklar },
    { yontem: 'GET', yol: '/rest/v1/medications', basliklar },
    { yontem: 'POST', yol: '/rest/v1/rpc/upsert_child', basliklar, govde: '{}' },
    {
      yontem: 'POST',
      yol: '/rest/v1/rpc/get_registration_form_data',
      basliklar,
      govde: JSON.stringify({ p: { organization_id: 'o', child_id: 'c', form: 'acil-durum-formu' } }),
    },
  ];
}

describe('gecidiBaslat — sağlık kapısı (Y6-7 kartı A2, G5)', () => {
  function kullaniciBasliklari(oturum: OturumYoneticisi): Record<string, string> {
    return {
      ...ANON,
      origin: KOKEN,
      authorization: `Bearer ${oturum.oturumAl()?.access_token}`,
      'content-type': 'application/json',
    };
  }

  it('kilitliyken sağlık istekleri 403 gecit-saglik-kilitli; CORS var; üst akışa İSTEK GİTMEZ', async () => {
    const { istek: at, ust, oturum } = await kur({ saglikKilitliMi: () => true });
    const istekler = saglikIstekleri(kullaniciBasliklari(oturum));
    expect(istekler).toHaveLength(19);
    for (const s of istekler) {
      const y = await at(s);
      expect(y.durum, `${s.yontem} ${s.yol}`).toBe(403);
      expect(JSON.parse(y.govde)).toEqual({ code: 'gecit-saglik-kilitli', message: 'gecit-saglik-kilitli' });
      expect(y.basliklar['access-control-allow-origin']).toBe(KOKEN);
    }
    expect(ust?.istekler).toEqual([]);
  });

  it('kilitli değilken aynı istekler üst akışa gider', async () => {
    const { istek: at, ust, oturum } = await kur({ saglikKilitliMi: () => false });
    const istekler = saglikIstekleri(kullaniciBasliklari(oturum));
    for (const s of istekler) expect((await at(s)).durum, `${s.yontem} ${s.yol}`).toBe(200);
    expect(ust?.istekler.map((i) => `${i.yontem} ${i.yol}`)).toEqual(
      istekler.map((s) => `${s.yontem} ${(s.yol as string).slice('/rest/v1'.length)}`),
    );
  });

  it('kilitliyken sağlık dışı istekler üst akışa gider', async () => {
    const { istek: at, ust, oturum } = await kur({ saglikKilitliMi: () => true });
    const istekler = serbestIstekler(kullaniciBasliklari(oturum));
    for (const s of istekler) expect((await at(s)).durum, `${s.yontem} ${s.yol}`).toBe(200);
    expect(ust?.istekler).toHaveLength(istekler.length);
  });

  it('servis yetkili istek (servis anahtarı, Origin yok) de 403 alır; üst akışa gitmez', async () => {
    const { istek: at, ust } = await kur({ saglikKilitliMi: () => true, acikMi: () => false });
    const servis = { apikey: ANAHTARLAR.servis, authorization: `Bearer ${ANAHTARLAR.servis}`, 'content-type': 'application/json' };
    for (const s of saglikIstekleri(servis)) {
      const y = await at(s);
      expect(y.durum, `${s.yontem} ${s.yol}`).toBe(403);
      expect(JSON.parse(y.govde).code).toBe('gecit-saglik-kilitli');
      expect(y.basliklar['access-control-allow-origin']).toBeUndefined();
    }
    expect(ust?.istekler).toEqual([]);
    expect((await at({ yol: '/rest/v1/children', basliklar: servis })).durum).toBe(200);
  });

  it('sıra: uygulama kilidi kapalıyken yanıt yine 401 gecit-kilitli; geçersiz belirteç 401 gecit-yetkisiz', async () => {
    const a = await kur({ saglikKilitliMi: () => true, acikMi: () => false });
    for (const s of saglikIstekleri(kullaniciBasliklari(a.oturum))) {
      const y = await a.istek(s);
      expect(y.durum).toBe(401);
      expect(JSON.parse(y.govde).code).toBe('gecit-kilitli');
    }
    const b = await kur({ saglikKilitliMi: () => true });
    const bozuk = { ...ANON, origin: KOKEN, authorization: 'Bearer uydurma' };
    const y = await b.istek({ yol: '/rest/v1/child_health_profiles', basliklar: bozuk });
    expect(y.durum).toBe(401);
    expect(JSON.parse(y.govde).code).toBe('gecit-yetkisiz');
    expect([...a.ust?.istekler ?? [], ...b.ust?.istekler ?? []]).toEqual([]);
  });

  it('saglikKilitliMi her istekte sorulur: kilit kalkınca yeniden başlatmadan geçer, yeniden kilitlenince düşer', async () => {
    let kilitli = true;
    const { istek: at, ust, oturum } = await kur({ saglikKilitliMi: () => kilitli });
    const s = { yol: '/rest/v1/child_health_profiles?select=*', basliklar: kullaniciBasliklari(oturum) };
    expect((await at(s)).durum).toBe(403);
    kilitli = false;
    expect((await at(s)).durum).toBe(200);
    kilitli = true;
    expect((await at(s)).durum).toBe(403);
    expect(ust?.istekler).toHaveLength(1);
  });

  it('kilitliyken program çağrısı (/functions/v1) programa ulaşır; programın sağlık isteği ağ geçidinde düşer', async () => {
    const { istek: at, efCagrilari, oturum } = await kur({ saglikKilitliMi: () => true });
    const y = await at({ yontem: 'POST', yol: '/functions/v1/document-pdf', basliklar: kullaniciBasliklari(oturum), govde: '{}' });
    expect(y.durum).toBe(200);
    expect(efCagrilari.map((c) => c.ad)).toEqual(['document-pdf']);
  });

  it('kilitliyken sağlık isteğinde de gövde sınırı önce gelir (413)', async () => {
    const { istek: at, ust } = await kur({ saglikKilitliMi: () => true });
    const y = await at({ yontem: 'POST', yol: '/rest/v1/child_health_profiles', basliklar: ANON, govde: Buffer.alloc(25 * MB + 1, 97) });
    expect(y.durum).toBe(413);
    expect(ust?.istekler).toEqual([]);
  });
});

describe('gecidiBaslat — port ve kapanış', () => {
  it('kapat() sonrası port kapalı; ikinci kapat() hata vermez', async () => {
    const { gecit } = await kur();
    expect(await portAcikMi(gecit.port)).toBe(true);
    await gecit.kapat();
    expect(await portAcikMi(gecit.port)).toBe(false);
    await expect(gecit.kapat()).resolves.toBeUndefined();
  });

  it('kapat() boşta bağlantıyı hemen, süren isteği en geç ~2 sn sonra keser', async () => {
    let birak: () => void = () => undefined;
    const { gecit, oturum } = await kur({ efCagir: () => new Promise((coz) => (birak = () => coz(null))) });
    const suren = istek(gecit.port, { yontem: 'POST', yol: '/functions/v1/a', basliklar: oturumlu(oturum), govde: '{}' }).catch(
      (hata: unknown) => hata,
    );
    await new Promise((coz) => setTimeout(coz, 100));
    const bas = Date.now();
    await gecit.kapat();
    const sure = Date.now() - bas;
    expect(sure).toBeGreaterThanOrEqual(1500);
    expect(sure).toBeLessThan(5000);
    expect(await suren).toBeInstanceOf(Error);
    birak();
  });

  it('tercih edilen port boşsa onda, doluyken başka portta açılır', async () => {
    const tercih = await bosPort();
    const a = await kur({ tercihPort: tercih });
    expect(a.gecit.port).toBe(tercih);
    const b = await kur({ tercihPort: tercih });
    expect(b.gecit.port).not.toBe(tercih);
    expect((await b.istek({ yol: '/rest/v1/x', basliklar: ANON })).durum).toBe(200);
  });
});

// --- dosya uçları (Y7-1 kartı P1-8 … P1-11) ------------------------------------------------------------------------

const OKUL = crypto.randomUUID();
const SAHTE_KOVALAR = [
  { id: 'org-logos', public: true, file_size_limit: 2 * MB, allowed_mime_types: ['image/png'] },
  { id: 'child-photos', public: false, file_size_limit: 2 * MB, allowed_mime_types: ['image/png'] },
  { id: 'documents', public: false, file_size_limit: 10 * MB, allowed_mime_types: ['application/pdf'] },
];

// Üst akış: `storage` profilli istekleri sahte depolama karşılar, gerisi 404.
function depolamaUst(sahte: SahteDepolama): UstIsleyici {
  return (istek, yanit, _sira, govde) => {
    if (sahte.isle(istek, govde ?? '', yanit)) return;
    yanit.writeHead(404, { 'content-type': 'application/json' });
    yanit.end('{"code":"PGRST205"}');
  };
}

// Depoya bir dosya koyar ve sahte kayıtlara satırını ekler.
async function dosyaKoy(depo: DosyaDeposu, sahte: SahteDepolama, kova: 'org-logos' | 'child-photos' | 'documents', ad: string, icerik: string, tur: string): Promise<void> {
  const satir = sahte.satirEkle(kova, ad, { size: icerik.length, mimetype: tur });
  const gecici = await depo.geciciYaz(Buffer.from(icerik));
  await gecici.tasi(kova, satir.id);
}

function kodla(ad: string): string {
  return ad.split('/').map(encodeURIComponent).join('/');
}

// Dokuz dosya ucu (anahtarsız iki uç hariç yedi istek): geçerli anon anahtarı ve kullanıcı belirteciyle.
function dosyaIstekleri(basliklar: Record<string, string>, ad: string): Array<Parameters<typeof istek>[1]> {
  const json = { ...basliklar, 'content-type': 'application/json' };
  return [
    { yontem: 'POST', yol: `/storage/v1/object/child-photos/${kodla(ad)}`, basliklar: { ...basliklar, 'content-type': 'image/png' }, govde: 'png' },
    { yol: `/storage/v1/object/child-photos/${kodla(ad)}`, basliklar },
    { yontem: 'POST', yol: `/storage/v1/object/sign/child-photos/${kodla(ad)}`, basliklar: json, govde: '{"expiresIn":60}' },
    { yontem: 'POST', yol: `/storage/v1/object/upload/sign/child-photos/${kodla(ad)}`, basliklar },
    {
      yontem: 'PUT',
      yol: `/storage/v1/object/upload/sign/child-photos/${kodla(ad)}?token=x`,
      basliklar: { ...basliklar, 'content-type': 'image/png' },
      govde: 'png',
    },
    { yontem: 'POST', yol: '/storage/v1/object/list/child-photos', basliklar: json, govde: '{"prefix":""}' },
    { yontem: 'DELETE', yol: '/storage/v1/object/child-photos', basliklar: json, govde: JSON.stringify({ prefixes: [ad] }) },
  ];
}

describe('gecidiBaslat — anahtarsız dosya uçları (Y7-1 G8)', () => {
  it('S-1: apikey olmadan imzalı okuma ve org-logos herkese açık okuma 200; Originsiz ve uygulama kökeniyle', async () => {
    const sahte = sahteDepolama(SAHTE_KOVALAR);
    const { istek: at, depo, oturum, kayitlar } = await kur({ ust: depolamaUst(sahte) });
    const logo = `${OKUL}/logo.png`;
    await dosyaKoy(depo, sahte,'org-logos', logo, 'LOGO-VERISI', 'image/png');
    const foto = `${OKUL}/${crypto.randomUUID()}/foto.png`;
    await dosyaKoy(depo, sahte,'child-photos', foto, 'FOTO-VERISI', 'image/png');
    const yetki = { ...ANON, origin: KOKEN, authorization: `Bearer ${oturum.oturumAl()?.access_token}`, 'content-type': 'application/json' };
    const imza = await at({ yontem: 'POST', yol: `/storage/v1/object/sign/child-photos/${kodla(foto)}`, basliklar: yetki, govde: '{"expiresIn":60}' });
    expect(imza.durum).toBe(200);
    const { signedURL } = JSON.parse(imza.govde) as { signedURL: string };
    const baslikSecenekleri: Array<Record<string, string>> = [{}, { origin: KOKEN }];
    for (const basliklar of baslikSecenekleri) {
      const y = await at({ yol: `/storage/v1${encodeURI(signedURL)}`, basliklar });
      expect(y.durum).toBe(200);
      expect(y.govde).toBe('FOTO-VERISI');
      const acik = await at({ yol: `/storage/v1/object/public/org-logos/${kodla(logo)}`, basliklar });
      expect(acik.durum).toBe(200);
      expect(acik.govde).toBe('LOGO-VERISI');
      expect(acik.basliklar['x-content-type-options']).toBe('nosniff');
    }
    const metin = JSON.stringify(kayitlar);
    for (const gizli of [foto, logo, 'token=', signedURL.split('token=')[1]]) expect(metin.includes(gizli)).toBe(false);
  });

  it('S-2: apikey olmadan öbür dosya uçları 401 gecit-yetkisiz; public yolunda başka kova 404', async () => {
    const sahte = sahteDepolama(SAHTE_KOVALAR);
    const { istek: at, ust, depoCagrilari } = await kur({ ust: depolamaUst(sahte) });
    for (const s of dosyaIstekleri({ origin: KOKEN }, `${OKUL}/a.png`)) {
      const y = await at(s);
      expect(y.durum, `${s.yontem} ${s.yol}`).toBe(401);
      expect(JSON.parse(y.govde).code).toBe('gecit-yetkisiz');
    }
    expect(ust?.istekler).toEqual([]);
    expect(depoCagrilari).toEqual([]);
    const baska = await at({ yol: `/storage/v1/object/public/child-photos/${OKUL}/a.png` });
    expect(baska.durum).toBe(404);
  });

  it('S-3: anahtarsız uçta yabancı Origin 403 ve yanlış Host 403; depoya ve üst akışa gitmez', async () => {
    const sahte = sahteDepolama(SAHTE_KOVALAR);
    const { istek: at, ust, depo, depoCagrilari, gecit } = await kur({ ust: depolamaUst(sahte) });
    const logo = `${OKUL}/logo.png`;
    await dosyaKoy(depo, sahte,'org-logos', logo, 'LOGO', 'image/png');
    depoCagrilari.length = 0;
    const yol = `/storage/v1/object/public/org-logos/${kodla(logo)}`;
    const yabanci = await at({ yol, basliklar: { origin: 'http://kotu.ornek' } });
    expect(yabanci.durum).toBe(403);
    expect(JSON.parse(yabanci.govde).code).toBe('gecit-yasak');
    const host = await at({ yol, basliklar: { host: `localhost:${gecit.port}` } });
    expect(host.durum).toBe(403);
    expect(ust?.istekler).toEqual([]);
    expect(depoCagrilari).toEqual([]);
  });
});

describe('gecidiBaslat — dosya uçlarında uygulama kilidi (Y7-1 P1-9)', () => {
  it('S-4: kilitliyken dokuz uç (anahtarsız ikisi dahil) 401 gecit-kilitli; üst akışa ve depoya gitmez', async () => {
    const sahte = sahteDepolama(SAHTE_KOVALAR);
    const { istek: at, ust, oturum, depoCagrilari, psqlCagrilari } = await kur({ ust: depolamaUst(sahte), acikMi: () => false });
    const ad = `${OKUL}/a.png`;
    const basliklar = { ...ANON, origin: KOKEN, authorization: `Bearer ${oturum.oturumAl()?.access_token}` };
    const istekler = [
      ...dosyaIstekleri(basliklar, ad),
      { yol: `/storage/v1/object/sign/child-photos/${kodla(ad)}?token=x`, basliklar: { origin: KOKEN } },
      { yol: `/storage/v1/object/public/org-logos/${kodla(ad)}`, basliklar: {} },
    ];
    expect(istekler).toHaveLength(9);
    for (const s of istekler) {
      const y = await at(s);
      expect(y.durum, `${s.yontem} ${s.yol}`).toBe(401);
      expect(JSON.parse(y.govde).code).toBe('gecit-kilitli');
    }
    expect(ust?.istekler).toEqual([]);
    expect(depoCagrilari).toEqual([]);
    expect(psqlCagrilari).toEqual([]);
  });

  it('S-5: kilitliyken servis yetkili istek (servis anahtarı, Origin yok) dosya uçlarına ulaşır', async () => {
    const sahte = sahteDepolama(SAHTE_KOVALAR);
    const { istek: at, ust } = await kur({ ust: depolamaUst(sahte), acikMi: () => false });
    const servis = { apikey: ANAHTARLAR.servis, authorization: `Bearer ${ANAHTARLAR.servis}`, 'content-type': 'application/json' };
    const liste = await at({ yontem: 'POST', yol: '/storage/v1/object/list/child-photos', basliklar: servis, govde: '{"prefix":""}' });
    expect(liste.durum).toBe(200);
    expect(JSON.parse(liste.govde)).toEqual([]);
    const adres = await at({ yontem: 'POST', yol: `/storage/v1/object/upload/sign/documents/${OKUL}/a.pdf`, basliklar: servis });
    expect(adres.durum).toBe(200);
    expect(ust?.istekler.map((i) => i.basliklar.authorization)).toEqual(
      ust?.istekler.map(() => `Bearer ${ANAHTARLAR.servis}`),
    );
  });
});

describe('gecidiBaslat — dosya uçlarında sağlık kilidi (Y7-1 G14, P1-10)', () => {
  it('S-6: kilitliyken sağlık dosyasında beş işlem ve imzalı okuma 403 gecit-saglik-kilitli; depoya ve kayda İSTEK GİTMEZ', async () => {
    const sahte = sahteDepolama(SAHTE_KOVALAR);
    let kilitli = false;
    const { istek: at, ust, depo, depoCagrilari, psqlCagrilari } = await kur({
      ust: depolamaUst(sahte),
      saglikKilitliMi: () => kilitli,
    });
    const ad = `${OKUL}/children/${crypto.randomUUID()}/asi-karti/kart.pdf`;
    await dosyaKoy(depo, sahte,'documents', ad, '%PDF-SAGLIK', 'application/pdf');
    const servis = { apikey: ANAHTARLAR.servis, authorization: `Bearer ${ANAHTARLAR.servis}`, 'content-type': 'application/json' };
    const imza = await at({ yontem: 'POST', yol: `/storage/v1/object/sign/documents/${kodla(ad)}`, basliklar: servis, govde: '{"expiresIn":60}' });
    const { signedURL } = JSON.parse(imza.govde) as { signedURL: string };
    const adres = await at({ yontem: 'POST', yol: `/storage/v1/object/upload/sign/documents/${kodla(ad)}`, basliklar: servis });
    const { token } = JSON.parse(adres.govde) as { token: string };
    kilitli = true;
    if (ust !== null) ust.istekler.length = 0;
    depoCagrilari.length = 0;
    const pdf = { ...servis, 'content-type': 'application/pdf' };
    const istekler: Array<Parameters<typeof istek>[1]> = [
      { yontem: 'POST', yol: `/storage/v1/object/documents/${kodla(ad)}`, basliklar: pdf, govde: '%PDF' },
      { yol: `/storage/v1/object/documents/${kodla(ad)}`, basliklar: servis },
      { yontem: 'POST', yol: `/storage/v1/object/sign/documents/${kodla(ad)}`, basliklar: servis, govde: '{"expiresIn":60}' },
      { yontem: 'POST', yol: `/storage/v1/object/upload/sign/documents/${kodla(ad)}`, basliklar: servis },
      {
        yontem: 'PUT',
        yol: `/storage/v1/object/upload/sign/documents/${kodla(ad)}?token=${encodeURIComponent(token)}`,
        basliklar: pdf,
        govde: '%PDF',
      },
      { yol: `/storage/v1${encodeURI(signedURL)}`, basliklar: {} },
    ];
    for (const s of istekler) {
      const y = await at(s);
      expect(y.durum, `${s.yontem} ${s.yol.split('?')[0]}`).toBe(403);
      expect(JSON.parse(y.govde)).toEqual({ code: 'gecit-saglik-kilitli', message: 'gecit-saglik-kilitli' });
    }
    expect(ust?.istekler).toEqual([]);
    expect(depoCagrilari).toEqual([]);
    expect(psqlCagrilari).toEqual([]);

    // Silme ve listeleme kilitliyken de çalışır; sağlık dışı tür (kimlik-fotokopisi) serbest.
    const liste = await at({
      yontem: 'POST',
      yol: '/storage/v1/object/list/documents',
      basliklar: servis,
      govde: JSON.stringify({ prefix: ad.split('/').slice(0, -1).join('/') }),
    });
    expect(liste.durum).toBe(200);
    const sil = await at({ yontem: 'DELETE', yol: '/storage/v1/object/documents', basliklar: servis, govde: JSON.stringify({ prefixes: [ad] }) });
    expect(sil.durum).toBe(200);
    expect(psqlCagrilari).toHaveLength(1);
    const serbest = `${OKUL}/children/${crypto.randomUUID()}/kimlik-fotokopisi/k.pdf`;
    await dosyaKoy(depo, sahte,'documents', serbest, '%PDF-SERBEST', 'application/pdf');
    const oku = await at({ yol: `/storage/v1/object/documents/${kodla(serbest)}`, basliklar: servis });
    expect(oku.durum).toBe(200);
    expect(oku.govde).toBe('%PDF-SERBEST');
  });
});

describe('gecidiBaslat — /rest/v1 profil başlığı (Y7-1 G2, P1-11)', () => {
  it('S-7: accept-profile ya da content-profile storage 403 gecit-yasak; üst akışa istek gitmez', async () => {
    const { istek: at, ust, oturum } = await kur();
    const yetki = { ...ANON, origin: KOKEN, authorization: `Bearer ${oturum.oturumAl()?.access_token}` };
    const adaylar: Array<Parameters<typeof istek>[1]> = [
      { yol: '/rest/v1/objects?select=*', basliklar: { ...yetki, 'accept-profile': 'storage' } },
      { yol: '/rest/v1/objects?select=*', basliklar: { ...yetki, 'accept-profile': 'STORAGE' } },
      { yontem: 'POST', yol: '/rest/v1/objects', basliklar: { ...yetki, 'content-profile': 'storage', 'content-type': 'application/json' }, govde: '{}' },
      { yol: '/rest/v1/x', basliklar: { ...yetki, 'accept-profile': 'auth' } },
      { yontem: 'POST', yol: '/rest/v1/x', basliklar: { apikey: ANAHTARLAR.servis, authorization: `Bearer ${ANAHTARLAR.servis}`, 'content-profile': 'storage' }, govde: '{}' },
    ];
    for (const s of adaylar) {
      const y = await at(s);
      expect(y.durum).toBe(403);
      expect(JSON.parse(y.govde)).toEqual({ code: 'gecit-yasak', message: 'gecit-yasak' });
    }
    expect(ust?.istekler).toEqual([]);
  });

  it('S-8: profil başlığı yoksa ya da public ise istek üst akışa gider', async () => {
    const { istek: at, ust } = await kur();
    expect((await at({ yol: '/rest/v1/x', basliklar: ANON })).durum).toBe(200);
    expect((await at({ yol: '/rest/v1/x', basliklar: { ...ANON, 'accept-profile': 'public' } })).durum).toBe(200);
    expect(
      (await at({ yontem: 'POST', yol: '/rest/v1/x', basliklar: { ...ANON, 'content-profile': 'public', 'content-type': 'application/json' }, govde: '{}' }))
        .durum,
    ).toBe(200);
    expect(ust?.istekler).toHaveLength(3);
  });
});
