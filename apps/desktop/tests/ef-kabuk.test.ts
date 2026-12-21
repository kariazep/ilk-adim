// Sunucu programı kabuğu (Y6-4 kartı A4, G2, G10, G11). İlk bölüm tests/fikstur/ef altındaki küçük örnek
// programlarla kabuğun sözleşmesini ölçer; ikinci bölüm supabase/functions ağacını derleyip (arac/ef-derle.ts)
// gerçek 15 programı yükler. Gerçek programlara verilen SUPABASE_URL kapalı bir yerel porttur ve fetch casuslanır:
// test ağa ÇIKMAZ.
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { efDerle } from '../arac/ef-derle.ts';
import { efKabuguKur, type EfKabugu } from '../src/cekirdek/ef-kabuk.ts';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';

const MASAUSTU_KOKU = path.resolve(import.meta.dirname, '..');
const FIKSTUR = path.join(import.meta.dirname, 'fikstur', 'ef');
const ADRES = 'http://127.0.0.1:54492';

interface Kayit {
  duzey: 'bilgi' | 'uyari' | 'hata';
  olay: string;
  ayrinti: Record<string, unknown>;
}

function sahteGunluk(): Gunluk & { kayitlar: Kayit[] } {
  const kayitlar: Kayit[] = [];
  return {
    kayitlar,
    bilgi: (olay, ayrinti) => kayitlar.push({ duzey: 'bilgi', olay, ayrinti: ayrinti ?? {} }),
    uyari: (olay, ayrinti) => kayitlar.push({ duzey: 'uyari', olay, ayrinti: ayrinti ?? {} }),
    hata: (olay, hata, ayrinti) => kayitlar.push({ duzey: 'hata', olay, ayrinti: { ...ayrinti, ...(hata ? { hata } : {}) } }),
  };
}

function istek(ad: string, govde?: unknown, baslik: Record<string, string> = {}): Request {
  return new Request(`${ADRES}/functions/v1/${ad}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...baslik },
    body: govde === undefined ? undefined : JSON.stringify(govde),
  });
}

const ORTAM = { SUPABASE_URL: ADRES, SUPABASE_ANON_KEY: 'anon-deneme', SUPABASE_SERVICE_ROLE_KEY: 'servis-deneme' };
const GIZLI = 'GizliDeger_1234567890abcdef';

describe('efKabuguKur — örnek programlar', () => {
  let gunluk: ReturnType<typeof sahteGunluk>;
  let kabuk: EfKabugu;

  beforeAll(async () => {
    gunluk = sahteGunluk();
    kabuk = await efKabuguKur({ efDizini: path.join(FIKSTUR, 'gecerli'), ortam: ORTAM, gunluk, gizliler: [GIZLI] });
  });

  it('adlar index.js taşıyan klasörlerin adlarıdır; _shared ve index.js taşımayan klasör listede yok', () => {
    expect([...kabuk.adlar]).toEqual(['firlatan', 'konusan-a', 'konusan-b', 'yanit-degil', 'yanki']);
  });

  it('Deno.env.get verilen ortamı okur (yüklemede ve istekte); olmayan ad undefined', async () => {
    const yanit = await kabuk.cagir('yanki', istek('yanki', { a: 1 }, { authorization: 'Bearer x' }));
    expect(yanit.status).toBe(200);
    const govde = (await yanit.json()) as Record<string, unknown>;
    expect(govde).toMatchObject({
      yuklemedekiAdres: ADRES,
      adres: ADRES,
      olmayan: 'undefined',
      yontem: 'POST',
      govde: '{"a":1}',
      yetki: 'Bearer x',
    });
  });

  it('bilinmeyen ad hata fırlatır', async () => {
    await expect(kabuk.cagir('olmayan', istek('olmayan'))).rejects.toThrow(/olmayan/);
  });

  it('fırlatan işleyici → 500 {"error":"bilinmeyen"}; günlükte ef-hata (program, hata adı), mesaj YOK', async () => {
    const once = gunluk.kayitlar.length;
    const yanit = await kabuk.cagir('firlatan', istek('firlatan'));
    expect(yanit.status).toBe(500);
    expect(await yanit.json()).toEqual({ error: 'bilinmeyen' });
    const yeni = gunluk.kayitlar.slice(once);
    expect(yeni).toEqual([{ duzey: 'hata', olay: 'ef-hata', ayrinti: { program: 'firlatan', hata: 'TypeError' } }]);
    expect(JSON.stringify(yeni)).not.toContain('ornek.com');
  });

  it('Response dışı dönüş → 500 ve ef-hata', async () => {
    const once = gunluk.kayitlar.length;
    const yanit = await kabuk.cagir('yanit-degil', istek('yanit-degil'));
    expect(yanit.status).toBe(500);
    expect(await yanit.json()).toEqual({ error: 'bilinmeyen' });
    expect(gunluk.kayitlar.slice(once).map((k) => [k.olay, k.ayrinti.program])).toEqual([['ef-hata', 'yanit-degil']]);
  });

  it('bağlam içi console.error ef-cikti olur; sır, eyJ… belirteci, e-posta ve 11 haneli sayı *** olur', async () => {
    const once = gunluk.kayitlar.length;
    const belirtec = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ltemE_-x';
    const satir = `sir=${GIZLI} b=${belirtec} e=ali.veli@ornek.com.tr tc=12345678901 kisa=1234567890 uzun=123456789012`;
    await kabuk.cagir('konusan-a', istek('konusan-a', { satir, ekler: ['ek', 3] }));
    const yeni = gunluk.kayitlar.slice(once);
    expect(yeni).toHaveLength(1);
    expect(yeni[0]).toMatchObject({ duzey: 'uyari', olay: 'ef-cikti', ayrinti: { program: 'konusan-a', duzey: 'error' } });
    expect(yeni[0].ayrinti.satir).toBe('sir=*** b=*** e=*** tc=*** kisa=1234567890 uzun=123456789012 ek 3');
  });

  it('1 000 karakterden uzun çıktı kesilir', async () => {
    const once = gunluk.kayitlar.length;
    await kabuk.cagir('konusan-b', istek('konusan-b', { satir: 'x'.repeat(5000) }));
    const satir = gunluk.kayitlar.slice(once)[0].ayrinti.satir as string;
    expect(satir).toHaveLength(1000);
  });

  it('bağlam DIŞINDAKİ console çağrısı günlüğe düşmez', () => {
    const once = gunluk.kayitlar.length;
    console.debug('ef-kabuk testi: bağlam dışı satır');
    console.info('ef-kabuk testi: bağlam dışı satır');
    expect(gunluk.kayitlar.length).toBe(once);
  });

  it('eşzamanlı iki çağrının satırları doğru program adını taşır', async () => {
    const once = gunluk.kayitlar.length;
    await Promise.all([
      kabuk.cagir('konusan-a', istek('konusan-a', { satir: 'A satiri', bekle: 60 })),
      kabuk.cagir('konusan-b', istek('konusan-b', { satir: 'B satiri', bekle: 0 })),
    ]);
    const yeni = gunluk.kayitlar.slice(once).map((k) => [k.ayrinti.satir, k.ayrinti.program]);
    expect(yeni).toEqual([
      ['B satiri', 'konusan-b'],
      ['A satiri', 'konusan-a'],
    ]);
  });

  it('aynı süreçte ikinci efKabuguKur programları yeniden yükler', async () => {
    const ikinciGunluk = sahteGunluk();
    const ikinci = await efKabuguKur({
      efDizini: path.join(FIKSTUR, 'gecerli'),
      ortam: { ...ORTAM, SUPABASE_URL: 'http://127.0.0.1:1' },
      gunluk: ikinciGunluk,
      gizliler: [],
    });
    const birinciYanit = (await (await kabuk.cagir('yanki', istek('yanki'))).json()) as Record<string, unknown>;
    const ikinciYanit = (await (await ikinci.cagir('yanki', istek('yanki'))).json()) as Record<string, unknown>;
    expect(ikinciYanit.kimlik).not.toBe(birinciYanit.kimlik);
    expect(ikinciYanit.yuklemedekiAdres).toBe('http://127.0.0.1:1');
    expect(birinciYanit.adres).toBe(ADRES);
    await ikinci.cagir('konusan-a', istek('konusan-a', { satir: 'ikinci' }));
    expect(ikinciGunluk.kayitlar.map((k) => k.ayrinti.satir)).toEqual(['ikinci']);
  });
});

describe('efKabuguKur — yükleme hataları', () => {
  it('serve çağırmayan program hata (adıyla)', async () => {
    await expect(
      efKabuguKur({ efDizini: path.join(FIKSTUR, 'serve-yok'), ortam: ORTAM, gunluk: sahteGunluk(), gizliler: [] }),
    ).rejects.toThrow(/sessiz/);
  });

  it('serve iki kez çağıran program hata (adıyla)', async () => {
    await expect(
      efKabuguKur({ efDizini: path.join(FIKSTUR, 'iki-serve'), ortam: ORTAM, gunluk: sahteGunluk(), gizliler: [] }),
    ).rejects.toThrow(/cift/);
  });

  it('program yoksa hata', async () => {
    const bos = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-ef-bos-'));
    try {
      fs.mkdirSync(path.join(bos, '_shared'));
      await expect(efKabuguKur({ efDizini: bos, ortam: ORTAM, gunluk: sahteGunluk(), gizliler: [] })).rejects.toThrow();
    } finally {
      fs.rmSync(bos, { recursive: true, force: true });
    }
  });
});

function kapaliPort(): Promise<number> {
  return new Promise((coz, reddet) => {
    const sunucu = net.createServer();
    sunucu.once('error', reddet);
    sunucu.listen({ host: '127.0.0.1', port: 0 }, () => {
      const { port } = sunucu.address() as net.AddressInfo;
      sunucu.close(() => coz(port));
    });
  });
}

describe('efKabuguKur — gerçek sunucu programları (supabase/functions derlenip yüklenir)', () => {
  const hedef = path.join(MASAUSTU_KOKU, '.bin', `ef-test-${crypto.randomBytes(6).toString('hex')}`);
  const ozgunFetch = globalThis.fetch;
  const fetchCagrilari: string[] = [];
  let kabuk: EfKabugu;

  beforeAll(async () => {
    const paket = JSON.parse(fs.readFileSync(path.join(MASAUSTU_KOKU, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    const sonuc = efDerle({
      kaynakDizini: path.resolve(MASAUSTU_KOKU, '..', '..', 'supabase', 'functions'),
      hedefDizini: hedef,
      bagimliliklar: paket.dependencies,
    });
    expect(sonuc.programlar).toHaveLength(15);
    globalThis.fetch = async (girdi) => {
      fetchCagrilari.push(String(girdi instanceof Request ? girdi.url : girdi));
      throw new TypeError('test ağa çıkmaz');
    };
    const port = await kapaliPort();
    kabuk = await efKabuguKur({
      efDizini: hedef,
      ortam: { ...ORTAM, SUPABASE_URL: `http://127.0.0.1:${port}` },
      gunluk: sahteGunluk(),
      gizliler: [],
    });
  }, 60_000);

  afterAll(() => {
    globalThis.fetch = ozgunFetch;
    fs.rmSync(hedef, { recursive: true, force: true });
  });

  it('15 program yüklenir', () => {
    expect(kabuk.adlar).toHaveLength(15);
    expect(kabuk.adlar).toContain('manage-child');
    expect(kabuk.adlar).not.toContain('_shared');
  });

  it('her programa OPTIONS 200', async () => {
    for (const ad of kabuk.adlar) {
      const yanit = await kabuk.cagir(ad, new Request(`${ADRES}/functions/v1/${ad}`, { method: 'OPTIONS' }));
      expect(yanit.status, ad).toBe(200);
    }
  });

  it('Authorization başlıksız, gövdesi {} olan POST: 15 programın hepsinde 401; ağa istek yok', async () => {
    const durumlar: Record<string, number> = {};
    for (const ad of kabuk.adlar) durumlar[ad] = (await kabuk.cagir(ad, istek(ad, {}))).status;
    const beklenen = Object.fromEntries(kabuk.adlar.map((ad) => [ad, 401]));
    expect(durumlar).toEqual(beklenen);
    expect(fetchCagrilari).toEqual([]);
  });
});
