// Dosya uçları (Y7-1 kartı P1-4 … P1-7, P1-12, P1-16). Kayıt katmanı sahtedir (bellekte; belirtece göre izin verir ya
// da reddeder), depo gerçektir (os.tmpdir altında geçici klasör), imzacı gerçektir. Uçlar testin açtığı küçük bir HTTP
// sunucusuna bağlanır; ağ geçidinin anahtar, kilit ve belirteç adımları burada yoktur (onlar gecit.test.ts'te).
// İstekler node:http ile atılır ki yol olduğu gibi (normalleştirilmeden) gitsin. Nesne adı ve belirteç test adına ve
// iddia mesajına yazılmaz.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dosyaDeposu, type DosyaDeposu, type GeciciDosya } from '../src/cekirdek/dosyalar/depo.ts';
import { dosyaImzacisi } from '../src/cekirdek/gecit/dosya-imza.ts';
import type { DosyaKayitlari, KayitSonucu, KovaAyari, NesneKaydi, YeniSatir } from '../src/cekirdek/gecit/dosya-kayit.ts';
import { DOSYA_ONEKI, dosyaUclari, type DosyaBaglami } from '../src/cekirdek/gecit/dosya-uclari.ts';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';

const SERVIS = 'servis-belirteci';
const KULLANICI = 'kullanici-belirteci';
const ANON = 'anon-belirteci';
const KULLANICI_KIMLIGI = crypto.randomUUID();
const OKUL = crypto.randomUUID();
const MB = 1024 * 1024;
const KOVA_AYARLARI: KovaAyari[] = [
  { id: 'child-photos', public: false, file_size_limit: 2 * MB, allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'] },
  { id: 'org-logos', public: true, file_size_limit: 2 * MB, allowed_mime_types: ['image/png', 'image/jpeg', 'image/webp'] },
  { id: 'documents', public: false, file_size_limit: 10 * MB, allowed_mime_types: ['application/pdf', 'image/*'] },
  { id: 'payment-receipts', public: false, file_size_limit: 10 * MB, allowed_mime_types: ['application/pdf'] },
];

interface Kayit {
  olay: string;
  ayrinti?: Record<string, unknown>;
}

// Sahte kayıt: servis her şeyi yapar; kullanıcı payment-receipts'e yazamaz ve onu göremez; anon 401.
function sahteKayit(): DosyaKayitlari & { satirlar: Map<string, NesneKaydi>; cagrilar: string[] } {
  const satirlar = new Map<string, NesneKaydi>();
  const cagrilar: string[] = [];
  const anahtar = (kova: string, ad: string): string => `${kova}\u0000${ad}`;
  function izin(belirtec: string, kova: string): KayitSonucu<never> | null {
    if (belirtec === SERVIS) return null;
    if (belirtec === ANON) return { tamam: false, durum: 401, kod: '42501' };
    if (belirtec === KULLANICI && kova !== 'payment-receipts') return null;
    return { tamam: false, durum: 403, kod: '42501' };
  }
  function satirYap(s: YeniSatir, eski?: NesneKaydi): NesneKaydi {
    const simdi = new Date().toISOString();
    return {
      id: eski?.id ?? crypto.randomUUID(),
      bucket_id: s.kova,
      name: s.ad,
      owner: s.sahip,
      owner_id: s.sahip,
      metadata: s.metadata,
      created_at: eski?.created_at ?? simdi,
      updated_at: simdi,
      last_accessed_at: simdi,
    };
  }
  return {
    satirlar,
    cagrilar,
    async tumu() {
      cagrilar.push('tumu');
      return [...satirlar.values()].map((s) => ({ kova: s.bucket_id, kimlik: s.id, boyut: null }));
    },
    async kimlikleSil(kova, kimlikler) {
      cagrilar.push('kimlikleSil');
      let sayi = 0;
      for (const [k, s] of satirlar) {
        if (s.bucket_id === kova && kimlikler.includes(s.id)) {
          satirlar.delete(k);
          sayi += 1;
        }
      }
      return sayi;
    },
    async adlarlaSil(kova, adlar) {
      cagrilar.push('adlarlaSil');
      const silinen: Array<{ id: string; bucket_id: string; name: string }> = [];
      for (const ad of adlar) {
        const s = satirlar.get(anahtar(kova, ad));
        if (s !== undefined) {
          satirlar.delete(anahtar(kova, ad));
          silinen.push({ id: s.id, bucket_id: s.bucket_id, name: s.name });
        }
      }
      return silinen;
    },
    async kovalar() {
      cagrilar.push('kovalar');
      return KOVA_AYARLARI;
    },
    async ekle(belirtec, s) {
      cagrilar.push('ekle');
      const red = izin(belirtec, s.kova);
      if (red !== null) return red;
      if (satirlar.has(anahtar(s.kova, s.ad))) return { tamam: false, durum: 409, kod: '23505' };
      const satir = satirYap(s);
      satirlar.set(anahtar(s.kova, s.ad), satir);
      return { tamam: true, deger: satir };
    },
    async guncelle(belirtec, s) {
      cagrilar.push('guncelle');
      const red = izin(belirtec, s.kova);
      if (red !== null) return red;
      const eski = satirlar.get(anahtar(s.kova, s.ad));
      if (eski === undefined) return { tamam: true, deger: null };
      const satir = satirYap(s, eski);
      satirlar.set(anahtar(s.kova, s.ad), satir);
      return { tamam: true, deger: satir };
    },
    async bul(belirtec, kova, ad) {
      cagrilar.push('bul');
      if (belirtec === ANON) return { tamam: false, durum: 401, kod: '42501' };
      if (belirtec === KULLANICI && kova === 'payment-receipts') return { tamam: true, deger: null };
      return { tamam: true, deger: satirlar.get(anahtar(kova, ad)) ?? null };
    },
    async listele(belirtec, kova, onek) {
      cagrilar.push('listele');
      if (belirtec === ANON) return { tamam: false, durum: 401, kod: '42501' };
      if (belirtec === KULLANICI && kova === 'payment-receipts') return { tamam: true, deger: [] };
      return { tamam: true, deger: [...satirlar.values()].filter((s) => s.bucket_id === kova && s.name.startsWith(`${onek}/`)) };
    },
  };
}

interface Yanit {
  durum: number;
  basliklar: http.IncomingHttpHeaders;
  govde: Buffer;
}

function istek(
  port: number,
  s: { yontem?: string; yol: string; basliklar?: Record<string, string>; govde?: Buffer | string },
): Promise<Yanit> {
  return new Promise((coz, reddet) => {
    const basliklar: Record<string, string> = { ...s.basliklar };
    if (s.govde !== undefined) basliklar['content-length'] = String(Buffer.byteLength(s.govde));
    const r = http.request({ host: '127.0.0.1', port, method: s.yontem ?? 'GET', path: s.yol, headers: basliklar, agent: false }, (y) => {
      const parcalar: Buffer[] = [];
      y.on('data', (p: Buffer) => parcalar.push(p));
      y.on('end', () => coz({ durum: y.statusCode ?? 0, basliklar: y.headers, govde: Buffer.concat(parcalar) }));
      y.on('error', reddet);
    });
    r.on('error', reddet);
    r.end(s.govde);
  });
}

async function cokParcali(parcalar: Array<[string, string | Blob, string?]>): Promise<{ govde: Buffer; tur: string }> {
  const form = new FormData();
  for (const [ad, deger, dosyaAdi] of parcalar) {
    if (typeof deger === 'string') form.append(ad, deger);
    else form.append(ad, deger, dosyaAdi);
  }
  const r = new Request('http://yerel.test/', { method: 'POST', body: form });
  return { govde: Buffer.from(await r.arrayBuffer()), tur: r.headers.get('content-type') ?? '' };
}

function json(y: Yanit): unknown {
  return JSON.parse(y.govde.toString('utf8'));
}

function dosyalariSay(kok: string): string[] {
  const sonuc: string[] = [];
  if (!fs.existsSync(kok)) return sonuc;
  for (const girdi of fs.readdirSync(kok, { recursive: true, withFileTypes: true })) {
    if (girdi.isFile()) sonuc.push(path.relative(kok, path.join(girdi.parentPath, girdi.name)));
  }
  return sonuc;
}

// Yol bölümleri ayrı ayrı yüzde kodlanır (istemcinin yaptığı gibi).
function kodla(ad: string): string {
  return ad.split('/').map(encodeURIComponent).join('/');
}

let kok = '';
let sunucu: http.Server | null = null;
let port = 0;
let kayit: ReturnType<typeof sahteKayit>;
let kayitlar: Kayit[] = [];
let tasiHatasi = false;
let gercekDepo: DosyaDeposu;

beforeEach(async () => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-dosya-uclari-'));
  gercekDepo = dosyaDeposu({ dosyalarDizini: kok });
  tasiHatasi = false;
  // Taşıma hatası testi için tasi() düşürülebilir; geri kalan her işlem gerçek depoya gider.
  const depo: DosyaDeposu = {
    ...gercekDepo,
    async geciciYaz(icerik) {
      const g = await gercekDepo.geciciYaz(icerik);
      const sarili: GeciciDosya = {
        async tasi(kova, kimlik) {
          if (tasiHatasi) throw new Error('taşıma düştü');
          await g.tasi(kova, kimlik);
        },
        vazgec: () => g.vazgec(),
      };
      return sarili;
    },
  };
  kayit = sahteKayit();
  kayitlar = [];
  const gunluk: Gunluk = {
    bilgi: (olay, ayrinti) => kayitlar.push({ olay, ayrinti }),
    uyari: (olay, ayrinti) => kayitlar.push({ olay, ayrinti }),
    hata: (olay, hata, ayrinti) => kayitlar.push({ olay, ayrinti: { ...ayrinti, hata } }),
  };
  const uclar = dosyaUclari({
    depo,
    kayit,
    imzaci: dosyaImzacisi(),
    servisAnahtari: SERVIS,
    saglikKilitliMi: () => false,
    gunluk,
    corsEkle: (b, cors) => ({ ...b, ...cors }),
  });
  sunucu = http.createServer((ist, yan) => {
    const url = ist.url ?? '';
    const soru = url.indexOf('?');
    const yol = soru === -1 ? url : url.slice(0, soru);
    const sorgu = soru === -1 ? '' : url.slice(soru + 1);
    if (uclar.anahtarsizMi(ist.method ?? 'GET', yol)) {
      void uclar.anahtarsizIsle(ist, yan, yol.slice(DOSYA_ONEKI.length), sorgu, {});
      return;
    }
    const rol = ist.headers['x-test-rol'];
    const baglam: DosyaBaglami = {
      cors: {},
      belirtec: rol === 'servis' ? SERVIS : rol === 'anon' ? ANON : KULLANICI,
      servis: rol === 'servis',
      kullanici: rol === 'servis' || rol === 'anon' ? null : KULLANICI_KIMLIGI,
    };
    void uclar.isle(ist, yan, yol.slice(DOSYA_ONEKI.length), sorgu, baglam);
  });
  await new Promise<void>((coz) => sunucu?.listen({ host: '127.0.0.1', port: 0 }, () => coz()));
  port = (sunucu.address() as net.AddressInfo).port;
});

afterEach(async () => {
  await new Promise<void>((coz) => {
    sunucu?.close(() => coz());
    sunucu?.closeAllConnections();
  });
  fs.rmSync(kok, { recursive: true, force: true });
});

const at = (s: Parameters<typeof istek>[1]): Promise<Yanit> => istek(port, s);

async function yukle(kova: string, ad: string, bayt: Buffer, tur: string, ek: Record<string, string> = {}): Promise<Yanit> {
  return at({ yontem: 'POST', yol: `${DOSYA_ONEKI}/object/${kova}/${kodla(ad)}`, basliklar: { 'content-type': tur, ...ek }, govde: bayt });
}

function gunlukTemizMi(gizliler: string[]): void {
  const metin = JSON.stringify(kayitlar);
  expect(metin.includes('token=')).toBe(false);
  for (const g of gizliler) expect(metin.includes(g)).toBe(false);
}

describe('dosya uçları — dokuz uç (P1-4)', () => {
  it('D-1: yükle, indir, HEAD, imzalı adres + anahtarsız okuma, listele, sil — yanıt biçimleri', async () => {
    const ad = `${OKUL}/${crypto.randomUUID()}/foto.png`;
    const bayt = crypto.randomBytes(100);
    const y = await yukle('child-photos', ad, bayt, 'image/png');
    expect(y.durum).toBe(200);
    const yuklenen = json(y) as { Id: string; Key: string };
    expect(Object.keys(yuklenen).sort()).toEqual(['Id', 'Key']);
    expect(yuklenen.Id).toMatch(/^[0-9a-f-]{36}$/);
    expect(yuklenen.Key).toBe(`child-photos/${ad}`);
    expect(await gercekDepo.boyut('child-photos', yuklenen.Id)).toBe(100);
    const satir = kayit.satirlar.get(`child-photos\u0000${ad}`);
    expect(satir?.owner).toBe(KULLANICI_KIMLIGI);
    expect(satir?.metadata).toMatchObject({ size: 100, mimetype: 'image/png', contentLength: 100, httpStatusCode: 200 });
    expect((satir?.metadata as { eTag: string }).eTag).toBe(`"${crypto.createHash('md5').update(bayt).digest('hex')}"`);

    const indir = await at({ yol: `${DOSYA_ONEKI}/object/child-photos/${kodla(ad)}` });
    expect(indir.durum).toBe(200);
    expect(indir.basliklar['content-type']).toBe('image/png');
    expect(indir.govde.equals(bayt)).toBe(true);

    const bas = await at({ yontem: 'HEAD', yol: `${DOSYA_ONEKI}/object/child-photos/${kodla(ad)}` });
    expect(bas.durum).toBe(200);
    expect(bas.basliklar['content-length']).toBe('100');
    expect(bas.govde.length).toBe(0);

    const imza = await at({
      yontem: 'POST',
      yol: `${DOSYA_ONEKI}/object/sign/child-photos/${kodla(ad)}`,
      basliklar: { 'content-type': 'application/json' },
      govde: JSON.stringify({ expiresIn: 60 }),
    });
    expect(imza.durum).toBe(200);
    const { signedURL } = json(imza) as { signedURL: string };
    expect(Object.keys(json(imza) as object)).toEqual(['signedURL']);
    expect(signedURL.startsWith(`/object/sign/child-photos/${ad}?token=`)).toBe(true);
    const imzali = await at({ yol: `${DOSYA_ONEKI}${encodeURI(signedURL)}` });
    expect(imzali.durum).toBe(200);
    expect(imzali.govde.equals(bayt)).toBe(true);
    const bozuk = await at({ yol: `${DOSYA_ONEKI}${encodeURI(signedURL)}x` });
    expect(bozuk.durum).toBe(401);

    const klasor = ad.split('/').slice(0, -1).join('/');
    const liste = await at({
      yontem: 'POST',
      yol: `${DOSYA_ONEKI}/object/list/child-photos`,
      basliklar: { 'content-type': 'application/json' },
      govde: JSON.stringify({ prefix: klasor, search: 'fot', limit: 100, offset: 0, sortBy: { column: 'name', order: 'asc' } }),
    });
    expect(liste.durum).toBe(200);
    const girdiler = json(liste) as Array<Record<string, unknown>>;
    expect(girdiler).toHaveLength(1);
    expect(girdiler[0]).toMatchObject({ name: 'foto.png', id: yuklenen.Id, metadata: { size: 100 } });
    expect(Object.keys(girdiler[0]).sort()).toEqual(['created_at', 'id', 'last_accessed_at', 'metadata', 'name', 'updated_at']);

    const sil = await at({
      yontem: 'DELETE',
      yol: `${DOSYA_ONEKI}/object/child-photos`,
      basliklar: { 'content-type': 'application/json', 'x-test-rol': 'servis' },
      govde: JSON.stringify({ prefixes: [ad] }),
    });
    expect(sil.durum).toBe(200);
    expect(json(sil)).toEqual([{ name: ad, bucket_id: 'child-photos', id: yuklenen.Id }]);
    expect(await gercekDepo.boyut('child-photos', yuklenen.Id)).toBeNull();
    expect(kayit.satirlar.size).toBe(0);
    gunlukTemizMi([ad, signedURL.split('token=')[1]]);
  });

  it('D-2: imzalı yükleme adresi (yalnız servis) + imzalı yükleme; herkese açık okuma', async () => {
    const ad = `${OKUL}/children/${crypto.randomUUID()}/kimlik/belge.pdf`;
    const kullanicidan = await at({
      yontem: 'POST',
      yol: `${DOSYA_ONEKI}/object/upload/sign/documents/${kodla(ad)}`,
    });
    expect(kullanicidan.durum).toBe(403);
    const adres = await at({
      yontem: 'POST',
      yol: `${DOSYA_ONEKI}/object/upload/sign/documents/${kodla(ad)}`,
      basliklar: { 'x-test-rol': 'servis' },
    });
    expect(adres.durum).toBe(200);
    const { url, token } = json(adres) as { url: string; token: string };
    expect(url).toBe(`/object/upload/sign/documents/${ad}?token=${token}`);
    const bayt = Buffer.from('%PDF-1.4 deneme');
    const yuklendi = await at({
      yontem: 'PUT',
      yol: `${DOSYA_ONEKI}/object/upload/sign/documents/${kodla(ad)}?token=${encodeURIComponent(token)}`,
      basliklar: { 'content-type': 'application/pdf' },
      govde: bayt,
    });
    expect(yuklendi.durum).toBe(200);
    expect(json(yuklendi)).toEqual({ Key: `documents/${ad}` });
    expect(kayit.satirlar.get(`documents\u0000${ad}`)?.owner).toBeNull();
    const baskaAd = await at({
      yontem: 'PUT',
      yol: `${DOSYA_ONEKI}/object/upload/sign/documents/${kodla(`${ad}x`)}?token=${encodeURIComponent(token)}`,
      basliklar: { 'content-type': 'application/pdf' },
      govde: bayt,
    });
    expect(baskaAd.durum).toBe(401);

    const logo = `${OKUL}/logo.png`;
    expect((await yukle('org-logos', logo, Buffer.from('png'), 'image/png')).durum).toBe(200);
    const acik = await at({ yol: `${DOSYA_ONEKI}/object/public/org-logos/${kodla(logo)}` });
    expect(acik.durum).toBe(200);
    expect(acik.govde.toString()).toBe('png');
    const baskaKova = await at({ yol: `${DOSYA_ONEKI}/object/public/child-photos/${kodla(logo)}` });
    expect(baskaKova.durum).toBe(404);
    gunlukTemizMi([ad, token, logo]);
  });

  it('D-3: listede olmayan yol ve kova 404 gecit-desteklenmiyor', async () => {
    const adaylar: Array<{ yontem: string; yol: string }> = [
      { yontem: 'POST', yol: '/object/move' },
      { yontem: 'POST', yol: '/object/copy' },
      { yontem: 'GET', yol: '/render/image/authenticated/child-photos/a.png' },
      { yontem: 'GET', yol: '/bucket' },
      { yontem: 'POST', yol: '/object/olmayan-kova/a.png' },
      { yontem: 'PATCH', yol: '/object/child-photos/a.png' },
      { yontem: 'GET', yol: '/object/authenticated/child-photos/a.png' },
    ];
    for (const a of adaylar) {
      const y = await at({ yontem: a.yontem, yol: `${DOSYA_ONEKI}${a.yol}` });
      expect(y.durum, `${a.yontem} ${a.yol}`).toBe(404);
      expect(json(y)).toEqual({ code: 'gecit-desteklenmiyor', message: 'gecit-desteklenmiyor' });
    }
  });
});

describe('dosya uçları — kova ayarı (G4, G11)', () => {
  it('D-15: kovaMi geçen ama ayar satırı okunamayan kova 502 gecit-ust-akis (ad reddi değil); depoya gitmez', async () => {
    const y = await yukle('report-photos', `${OKUL}/r.png`, Buffer.from('png'), 'image/png');
    expect(y.durum).toBe(502);
    expect(json(y)).toEqual({ code: 'gecit-ust-akis', message: 'gecit-ust-akis' });
    expect(dosyalariSay(kok)).toEqual([]);
    expect(kayit.cagrilar).toEqual(['kovalar']);
  });
});

describe('dosya uçları — yükleme sırası (P1-5, G5)', () => {
  it('D-4: kayıt reddedilince geçici dosya kalmaz ve kalıcı dosya oluşmaz', async () => {
    const red = await yukle('payment-receipts', `${OKUL}/dekont.pdf`, Buffer.from('%PDF'), 'application/pdf');
    expect(red.durum).toBe(403);
    expect(json(red)).toMatchObject({ statusCode: '403', error: 'Unauthorized' });
    const anon = await yukle('child-photos', `${OKUL}/a.png`, Buffer.from('png'), 'image/png', { 'x-test-rol': 'anon' });
    expect(anon.durum).toBe(403);
    expect(dosyalariSay(kok)).toEqual([]);
    expect(kayit.satirlar.size).toBe(0);
  });

  it('D-5: taşıma başarısız olunca yeni kayıt geri silinir; yanıt 500; günlükte nesne adı yok', async () => {
    tasiHatasi = true;
    const ad = `${OKUL}/${crypto.randomUUID()}/foto.png`;
    const y = await yukle('child-photos', ad, Buffer.from('png'), 'image/png');
    expect(y.durum).toBe(500);
    expect(json(y)).toEqual({ statusCode: '500', error: 'internal', message: 'Internal Server Error' });
    expect(kayit.cagrilar).toContain('kimlikleSil');
    expect(kayit.satirlar.size).toBe(0);
    expect(dosyalariSay(kok)).toEqual([]);
    expect(kayitlar.some((k) => k.olay === 'gecit-hata' && k.ayrinti?.neden === 'tasima')).toBe(true);
    gunlukTemizMi([ad]);
  });

  it('D-6: üstüne yazma kapalıyken ikinci yükleme 409, baytlar değişmez; açıkken baytlar yenisiyle değişir, kimlik aynı', async () => {
    const ad = `${OKUL}/${crypto.randomUUID()}/foto.png`;
    const ilk = await yukle('child-photos', ad, Buffer.from('ilk'), 'image/png');
    const { Id } = json(ilk) as { Id: string };
    const ikinci = await yukle('child-photos', ad, Buffer.from('ikinci'), 'image/png');
    expect(ikinci.durum).toBe(409);
    expect(json(ikinci)).toEqual({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists' });
    expect((await at({ yol: `${DOSYA_ONEKI}/object/child-photos/${kodla(ad)}` })).govde.toString()).toBe('ilk');
    const ucuncu = await yukle('child-photos', ad, Buffer.from('ucuncu'), 'image/png', { 'x-upsert': 'true' });
    expect(ucuncu.durum).toBe(200);
    expect((json(ucuncu) as { Id: string }).Id).toBe(Id);
    expect((await at({ yol: `${DOSYA_ONEKI}/object/child-photos/${kodla(ad)}` })).govde.toString()).toBe('ucuncu');
    expect(dosyalariSay(kok).filter((d) => d.startsWith('.gecici'))).toEqual([]);
  });
});

describe('dosya uçları — boyut ve tür (P1-6, G11)', () => {
  it('D-7: 2 MB + 1 bayt child-photos 413 (ham ve çok parçalı); kayda istek gitmez', async () => {
    const buyuk = Buffer.alloc(2 * MB + 1, 1);
    const ham = await yukle('child-photos', `${OKUL}/b.png`, buyuk, 'image/png');
    expect(ham.durum).toBe(413);
    const cp = await cokParcali([['cacheControl', '3600'], ['', new Blob([buyuk], { type: 'image/png' }), 'b.png']]);
    const parcali = await yukle('child-photos', `${OKUL}/b.png`, cp.govde, cp.tur);
    expect(parcali.durum).toBe(413);
    expect(kayit.cagrilar.filter((c) => c === 'ekle')).toEqual([]);
    expect(dosyalariSay(kok)).toEqual([]);
  });

  it('D-8: image/gif org-logos 415 (ham ve çok parçalı); dosya parçası olmayan çok parçalı gövde 400', async () => {
    const gif = Buffer.from('GIF89a');
    const ham = await yukle('org-logos', `${OKUL}/l.gif`, gif, 'image/gif');
    expect(ham.durum).toBe(415);
    expect(json(ham)).toMatchObject({ statusCode: '415', error: 'invalid_mime_type' });
    const cp = await cokParcali([['', new Blob([gif], { type: 'image/gif' }), 'l.gif']]);
    expect((await yukle('org-logos', `${OKUL}/l.gif`, cp.govde, cp.tur)).durum).toBe(415);
    const dosyasiz = await cokParcali([['cacheControl', '3600']]);
    const y = await yukle('org-logos', `${OKUL}/l.png`, dosyasiz.govde, dosyasiz.tur);
    expect(y.durum).toBe(400);
    const cokParcaliPng = await cokParcali([['cacheControl', '60'], ['', new Blob([Buffer.from('png')], { type: 'image/png' }), 'l.png']]);
    const kabul = await yukle('org-logos', `${OKUL}/l.png`, cokParcaliPng.govde, cokParcaliPng.tur);
    expect(kabul.durum).toBe(200);
    expect(kayit.satirlar.get(`org-logos\u0000${OKUL}/l.png`)?.metadata).toMatchObject({ cacheControl: 'max-age=60', size: 3 });
    expect(kayit.cagrilar.filter((c) => c === 'ekle')).toHaveLength(1);
  });
});

describe('dosya uçları — nesne adı (P1-7, G13)', () => {
  it('D-9: .., ., boş bölüm, ters bölü, %00, bozuk yüzde kodu ve 1 025 baytlık ad 400', async () => {
    const uzun = `${OKUL}/${'a'.repeat(1025 - OKUL.length - 1)}`;
    expect(Buffer.byteLength(uzun)).toBe(1025);
    const hamYollar = [
      `${OKUL}/../x.png`,
      `${OKUL}/./x.png`,
      `${OKUL}//x.png`,
      `${OKUL}/a%5Cb.png`,
      `${OKUL}/a%00b.png`,
      `${OKUL}/a%ZZb.png`,
      `${OKUL}/a%2F..%2Fb.png`,
      uzun,
    ];
    for (const ham of hamYollar) {
      for (const [yontem, yol] of [
        ['POST', `/object/child-photos/${ham}`],
        ['GET', `/object/child-photos/${ham}`],
        ['POST', `/object/sign/child-photos/${ham}`],
      ] as const) {
        const y = await at({ yontem, yol: `${DOSYA_ONEKI}${yol}`, basliklar: { 'content-type': 'image/png' }, govde: 'png' });
        expect(y.durum, yontem).toBe(400);
        expect(json(y)).toMatchObject({ statusCode: '400', error: 'invalid_key' });
      }
    }
    const silme = await at({
      yontem: 'DELETE',
      yol: `${DOSYA_ONEKI}/object/child-photos`,
      basliklar: { 'content-type': 'application/json', 'x-test-rol': 'servis' },
      govde: JSON.stringify({ prefixes: [`${OKUL}/../x.png`] }),
    });
    expect(silme.durum).toBe(400);
    expect(kayit.cagrilar.filter((c) => c !== 'kovalar')).toEqual([]);
    expect(dosyalariSay(kok)).toEqual([]);
  });

  it('D-10: Türkçe harfli ve boşluklu ad kabul edilir ve aynı adla okunur', async () => {
    const ad = `${OKUL}/Çocuğun Fotoğrafı ŞİÜ ı.png`;
    const y = await yukle('child-photos', ad, Buffer.from('turkce'), 'image/png');
    expect(y.durum).toBe(200);
    expect((json(y) as { Key: string }).Key).toBe(`child-photos/${ad}`);
    const oku = await at({ yol: `${DOSYA_ONEKI}/object/child-photos/${kodla(ad)}` });
    expect(oku.durum).toBe(200);
    expect(oku.govde.toString()).toBe('turkce');
    gunlukTemizMi([ad, kodla(ad)]);
  });
});

describe('dosya uçları — yanıt başlıkları ve aralık (P1-12, G10, G12)', () => {
  it('D-11: nosniff, no-store, Accept-Ranges; download → attachment + filename*; satır içi varsayılan', async () => {
    const ad = `${OKUL}/children/${crypto.randomUUID()}/kimlik/belge.pdf`;
    const bayt = crypto.randomBytes(64);
    expect((await yukle('documents', ad, bayt, 'application/pdf')).durum).toBe(200);
    const satirIci = await at({ yol: `${DOSYA_ONEKI}/object/documents/${kodla(ad)}` });
    expect(satirIci.basliklar['x-content-type-options']).toBe('nosniff');
    expect(satirIci.basliklar['cache-control']).toBe('no-store');
    expect(satirIci.basliklar['accept-ranges']).toBe('bytes');
    expect(satirIci.basliklar['content-type']).toBe('application/pdf');
    expect(satirIci.basliklar['content-disposition']).toBe('inline');
    const ek = await at({ yol: `${DOSYA_ONEKI}/object/documents/${kodla(ad)}?download=${encodeURIComponent('Türkçe ad.pdf')}` });
    expect(ek.basliklar['content-disposition']).toBe("attachment; filename*=UTF-8''T%C3%BCrk%C3%A7e%20ad.pdf");
    // supabase-js'in imzalı adreste ürettiği iki kez kodlanmış biçim de aynı adı verir.
    const ikiKez = encodeURI(`?${new URLSearchParams({ download: 'Türkçe ad.pdf' }).toString()}`);
    const ek2 = await at({ yol: `${DOSYA_ONEKI}/object/documents/${kodla(ad)}${ikiKez}` });
    expect(ek2.basliklar['content-disposition']).toBe("attachment; filename*=UTF-8''T%C3%BCrk%C3%A7e%20ad.pdf");
    const bosEk = await at({ yol: `${DOSYA_ONEKI}/object/documents/${kodla(ad)}?download=` });
    expect(bosEk.basliklar['content-disposition']).toBe("attachment; filename*=UTF-8''belge.pdf");
  });

  it('D-12: Range bytes=0-31 → 206, 32 bayt, doğru Content-Range; boyut dışı → 416', async () => {
    const ad = `${OKUL}/${crypto.randomUUID()}/foto.png`;
    const bayt = crypto.randomBytes(100);
    expect((await yukle('child-photos', ad, bayt, 'image/png')).durum).toBe(200);
    const parca = await at({ yol: `${DOSYA_ONEKI}/object/child-photos/${kodla(ad)}`, basliklar: { range: 'bytes=0-31' } });
    expect(parca.durum).toBe(206);
    expect(parca.govde.length).toBe(32);
    expect(parca.govde.equals(bayt.subarray(0, 32))).toBe(true);
    expect(parca.basliklar['content-range']).toBe('bytes 0-31/100');
    expect(parca.basliklar['content-length']).toBe('32');
    const son = await at({ yol: `${DOSYA_ONEKI}/object/child-photos/${kodla(ad)}`, basliklar: { range: 'bytes=-10' } });
    expect(son.durum).toBe(206);
    expect(son.govde.equals(bayt.subarray(90))).toBe(true);
    const disari = await at({ yol: `${DOSYA_ONEKI}/object/child-photos/${kodla(ad)}`, basliklar: { range: 'bytes=100-' } });
    expect(disari.durum).toBe(416);
    expect(disari.basliklar['content-range']).toBe('bytes */100');
  });

  it('D-13: kovanın tür listesinde olmayan kayıt türü application/octet-stream olarak verilir', async () => {
    const ad = `${OKUL}/${crypto.randomUUID()}/sayfa.png`;
    expect((await yukle('child-photos', ad, Buffer.from('<script>'), 'image/png')).durum).toBe(200);
    const satir = kayit.satirlar.get(`child-photos\u0000${ad}`);
    if (satir === undefined) throw new Error('kayıt yok');
    satir.metadata = { ...satir.metadata, mimetype: 'text/html' };
    const y = await at({ yol: `${DOSYA_ONEKI}/object/child-photos/${kodla(ad)}` });
    expect(y.durum).toBe(200);
    expect(y.basliklar['content-type']).toBe('application/octet-stream');
    expect(y.basliklar['x-content-type-options']).toBe('nosniff');
  });

  it('D-14: kayıt var, dosya yok → 404 ve günlükte yalnız kova (dosya-eksik)', async () => {
    const ad = `${OKUL}/${crypto.randomUUID()}/foto.png`;
    const { Id } = json(await yukle('child-photos', ad, Buffer.from('x'), 'image/png')) as { Id: string };
    expect(await gercekDepo.sil('child-photos', Id)).toBe(true);
    const y = await at({ yol: `${DOSYA_ONEKI}/object/child-photos/${kodla(ad)}` });
    expect(y.durum).toBe(404);
    expect(kayitlar).toEqual([{ olay: 'dosya-eksik', ayrinti: { kova: 'child-photos' } }]);
  });
});
