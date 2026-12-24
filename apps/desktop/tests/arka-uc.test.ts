// Arka uç (Y6-4 kartı A9, P4 kabul 2): sırlar → veritabanı → PostgREST → sahip → ağ geçidi → program kabuğu.
// Gerçek ikililer, geçici ASCII kök, sahte güvenli depo, tohum supabase/seed.sql. Sunucu programları test başında
// .bin/ef-arka-uc-<rastgele>/ altına derlenir (çıplak paket adları ancak apps/desktop altında çözülür) ve sonunda
// silinir. Kişisel değer (tohumdaki e-posta adresi) test çıktısına yazılmaz.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { efDerle } from '../arac/ef-derle.ts';
import type { GuvenliDepo } from '../src/ana/guvenli-depo.ts';
import { arkaUcuBaslat, type ArkaUc } from '../src/cekirdek/arka-uc.ts';
import type { DiskOkuma } from '../src/cekirdek/disk-sifreleme/oku.ts';
import { anahtarlariUret, jwtImzala } from '../src/cekirdek/gecit/jwt.ts';
import { sonGocSurumu } from '../src/cekirdek/goc.ts';
import { gunlukAc } from '../src/cekirdek/gunluk.ts';
import { sirlariYukleVeyaUret } from '../src/cekirdek/sirlar.ts';
import { portAcikMi } from '../src/cekirdek/surec/ortak.ts';
import { postgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { geriYukle, oncekiVeriyeDon, type GeriYukleAnahtari } from '../src/cekirdek/yedek/geri-yukle.ts';
import { yedekBasligiOku } from '../src/cekirdek/yedek/kapsayici.ts';
import { yollariCoz, type Yollar } from '../src/cekirdek/yollar.ts';
import { SESSIZ_ISLER } from '../src/cekirdek/zamanlayici/isler.ts';
import { kimlikCanliMi, surecKimligi, type SurecKimligi } from './yardimci/gecici-kok.ts';
import { oturumSonuSorusuGonder } from './yardimci/pencere-iletisi.ts';

// Program kabuğu olduğu gibi koşar; yalnız kendisine verilen ortam değişkeni ADLARI kaydedilir (değerler tutulmaz).
const kabukOrtamlari = vi.hoisted((): string[][] => []);
vi.mock('../src/cekirdek/ef-kabuk.ts', async (asliniAl) => {
  const asil = await asliniAl<typeof import('../src/cekirdek/ef-kabuk.ts')>();
  return {
    ...asil,
    efKabuguKur: (girdi: Parameters<typeof asil.efKabuguKur>[0]) => {
      kabukOrtamlari.push(Object.keys(girdi.ortam).sort());
      return asil.efKabuguKur(girdi);
    },
  };
});

// Y7-6 kartı P4-3: oturum sonu yardımcısı olduğu gibi koşar; yalnız durdurucusunun çağrıldığı anda kümenin
// postmaster.pid dosyasının durup durmadığı kaydedilir (PostgreSQL'den SONRA durduğunun kanıtı).
const nobetciDurdurmalari = vi.hoisted((): Array<{ kume: string; pgPidVar: boolean }> => []);
vi.mock('../src/cekirdek/surec/nobetci.ts', async (asliniAl) => {
  const asil = await asliniAl<typeof import('../src/cekirdek/surec/nobetci.ts')>();
  const dosya = await import('node:fs');
  const yol = await import('node:path');
  return {
    ...asil,
    nobetciBaslat: (girdi: Parameters<typeof asil.nobetciBaslat>[0]) => {
      const nobetci = asil.nobetciBaslat(girdi);
      return {
        pid: nobetci.pid,
        durdur: async () => {
          const kume = girdi.yollar.pgKumesi;
          nobetciDurdurmalari.push({ kume, pgPidVar: dosya.existsSync(yol.join(kume, 'postmaster.pid')) });
          await nobetci.durdur();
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
const SURE = 240_000;

const tohumMetni = fs.readFileSync(TOHUM, 'utf8');
const TOHUM_EPOSTASI = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]+/.exec(tohumMetni)?.[0] ?? '';
// Tohumdaki öğrencilerin adları: "insert into children" satırlarındaki (…,'Ad','Soyad','tarih',…) dizileri.
const OGRENCI_ADLARI = [...tohumMetni.matchAll(/'([^']+)','([^']+)','\d{4}-\d{2}-\d{2}','(?:female|male)'/g)].flatMap(
  (m) => [m[1], `${m[1]} ${m[2]}`],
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

function kokAc(onek: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), `ilkadim-arka-uc-${onek}-`));
}

function kokSil(kok: string): void {
  fs.rmSync(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

// supabase/functions altındaki program klasörleri (beforeAll'da efDerle'nin dizin okumasından dolar).
let programlar: string[] = [];
const efDizini = path.join(MASAUSTU_KOKU, '.bin', `ef-arka-uc-${crypto.randomBytes(6).toString('hex')}`);
const depo = sahteDepo();

const YONETICI_ADI = 'Yönetici';
// Y6-6 kartı A10: atılabilir test parolası (her koşuda rastgele; test çıktısına yazılmaz).
const PAROLA = crypto.randomBytes(12).toString('base64url');

// Parolayı belirler (iki adım: hazırla → onayla); kilit `acik` olur.
async function parolaBelirle(a: ArkaUc): Promise<void> {
  const hazirlama = await a.kilit.parolaHazirla(PAROLA);
  expect(hazirlama.tamam).toBe(true);
  expect(await a.kilit.parolaOnayla()).toBe(true);
}

// Erişim belirtecinin yükündeki oturum dönemi.
function oturumKimligi(belirtec: string | undefined): unknown {
  const yuk = (belirtec ?? '').split('.')[1] ?? '';
  return (JSON.parse(Buffer.from(yuk, 'base64url').toString('utf8') || '{}') as { session_id?: unknown }).session_id;
}

async function restKodu(a: ArkaUc, belirtec: string | undefined): Promise<{ durum: number; kod: unknown }> {
  const yanit = await fetch(`${a.baglanti.adres}/rest/v1/organizations?select=id`, {
    headers: { apikey: a.baglanti.anonAnahtar, ...(belirtec === undefined ? {} : { authorization: `Bearer ${belirtec}` }) },
  });
  const metin = await yanit.text();
  let kod: unknown;
  try {
    kod = (JSON.parse(metin) as { code?: unknown }).code;
  } catch {
    kod = undefined;
  }
  return { durum: yanit.status, kod };
}

// Y6-7 kartı A3: sahte disk okuyucusu. Her okuma o anki `disk.ham` değerini verir ve sayılır; `disk.bekle` verilmişse
// okuma o söz çözülene dek sürer.
const disk: { ham: number | null; sayi: number; bekle: Promise<void> | null } = { ham: 1, sayi: 0, bekle: null };
const diskOkuyucu = {
  kaynak: 'test-kipi' as const,
  oku: async (): Promise<DiskOkuma> => {
    disk.sayi += 1;
    if (disk.bekle !== null) await disk.bekle;
    return { ham: disk.ham, sureMs: 0, hata: null };
  },
};

function baslat(
  yollar: Yollar,
  ek: { tohum?: boolean; ilerleme?: Parameters<typeof arkaUcuBaslat>[0]['ilerleme'] } = {},
): Promise<ArkaUc> {
  return arkaUcuBaslat({
    yollar,
    depo,
    anahtarKaliciMi: () => true,
    gunluk: gunlukAc({ dizin: yollar.gunlukDizini }),
    efDizini,
    izinliKoken: KOKEN,
    yoneticiAdi: YONETICI_ADI,
    tohumDosyasi: ek.tohum === true ? TOHUM : undefined,
    ilerleme: ek.ilerleme,
    diskOkuyucu,
  });
}

// Belirteçle /rest/v1 isteği: durum ve (varsa) hata kodu.
async function restIstek(a: ArkaUc, yol: string, belirtec: string | undefined): Promise<{ durum: number; kod: unknown }> {
  const yanit = await fetch(`${a.baglanti.adres}/rest/v1/${yol}`, {
    headers: { apikey: a.baglanti.anonAnahtar, ...(belirtec === undefined ? {} : { authorization: `Bearer ${belirtec}` }) },
  });
  const metin = await yanit.text();
  let kod: unknown;
  try {
    kod = (JSON.parse(metin) as { code?: unknown }).code;
  } catch {
    kod = undefined;
  }
  return { durum: yanit.status, kod };
}

// Servis anahtarını testte yeniden üretir (çıktıya yazılmaz). Arka uç anon ve servis anahtarını aynı `iat` ile üretir;
// ağ geçidi servis anahtarını birebir karşılaştırır. `iat` açık anon anahtarın yükünden okunur (saniye sınırında yarış
// olmasın).
async function servisAnahtariUret(yollar: Yollar, a: ArkaUc): Promise<string> {
  const { sirlar } = await sirlariYukleVeyaUret({
    dosya: yollar.sirDosyasi,
    depo,
    kurulumTamamMi: true,
    anahtarKaliciMi: () => true,
  });
  const anonYuk = JSON.parse(Buffer.from(a.baglanti.anonAnahtar.split('.')[1], 'base64url').toString('utf8')) as {
    iat: number;
  };
  return anahtarlariUret({ jwtGizlisi: sirlar.jwtGizlisi, simdi: () => anonYuk.iat * 1000 }).servis;
}

// Oturum verilmişse bellekte tutan supabase-js istemcisi (ağ geçidi üzerinden).
function istemciAl(a: ArkaUc, oturumlu: boolean) {
  const bellek = new Map<string, string>();
  const oturum = a.oturumAl();
  if (oturumlu && oturum !== null) bellek.set(OTURUM_ANAHTARI, JSON.stringify(oturum));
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

const OKUL_ADI = 'Gökkuşağı Deneme Anaokulu';
const SEHIR = 'Eskişehir';

function kurulumGirdisi() {
  return {
    organization: { name: OKUL_ADI, city: SEHIR },
    academicYear: '2026-2027',
    classes: [{ name: 'Minikler', ageGroup: '3 yaş', capacity: 15 }],
  };
}

beforeAll(() => {
  expect(TOHUM_EPOSTASI).not.toBe('');
  expect(OGRENCI_ADLARI.length).toBeGreaterThan(0);
  const paket = JSON.parse(fs.readFileSync(path.join(MASAUSTU_KOKU, 'package.json'), 'utf8')) as {
    dependencies: Record<string, string>;
  };
  const sonuc = efDerle({
    kaynakDizini: path.join(DEPO_KOKU, 'supabase', 'functions'),
    hedefDizini: efDizini,
    bagimliliklar: paket.dependencies,
  });
  expect(sonuc.programlar).toHaveLength(15);
  programlar = sonuc.programlar;
});

afterAll(() => {
  fs.rmSync(efDizini, { recursive: true, force: true });
});

describe('arkaUcuBaslat — tohumlu kök', () => {
  const kok = kokAc('tohumlu');
  let yollar: Yollar;
  let arkaUc: ArkaUc | undefined;

  beforeAll(async () => {
    yollar = await yollarAl(kok);
    Object.assign(disk, { ham: 1, sayi: 0, bekle: null });
    arkaUc = await baslat(yollar, { tohum: true });
  }, SURE);

  afterAll(async () => {
    await arkaUc?.durdur();
    kokSil(kok);
  }, SURE);

  function istemci(oturumlu: boolean) {
    const a = arkaUc as ArkaUc;
    const bellek = new Map<string, string>();
    const oturum = a.oturumAl();
    if (oturumlu && oturum !== null) bellek.set(OTURUM_ANAHTARI, JSON.stringify(oturum));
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

  async function programCagir(
    ad: string,
    basliklar: Record<string, string>,
    govde: unknown = {},
  ): Promise<{ durum: number; govde: string }> {
    const a = arkaUc as ArkaUc;
    const yanit = await fetch(`${a.baglanti.adres}/functions/v1/${ad}`, {
      method: 'POST',
      headers: { apikey: a.baglanti.anonAnahtar, 'content-type': 'application/json', ...basliklar },
      body: JSON.stringify(govde),
    });
    return { durum: yanit.status, govde: await yanit.text() };
  }

  const YETKISIZ = { durum: 401, kod: 'gecit-yetkisiz' };

  function anonYetkisi(): Record<string, string> {
    return { authorization: `Bearer ${(arkaUc as ArkaUc).baglanti.anonAnahtar}` };
  }

  function oturumYetkisi(): Record<string, string> {
    return { authorization: `Bearer ${arkaUc?.oturumAl()?.access_token}` };
  }

  // Durum ve ağ geçidi hata kodu (programın kendi yanıtında `code` yoktur).
  function sonucKodu(sonuc: { durum: number; govde: string }): { durum: number; kod: unknown } {
    let kod: unknown;
    try {
      kod = (JSON.parse(sonuc.govde) as { code?: unknown }).code;
    } catch {
      kod = undefined;
    }
    return { durum: sonuc.durum, kod };
  }

  // Y6-7 kartı A3, G3: ilk disk okuması arkaUcuBaslat dönmeden bitmiştir; sonuç günlüğe arka-uc-hazir'dan önce düşer.
  it('disk şifrelemesi: ilk okuma başlatma dönmeden bitti; diskSifreleme() açık, günlükte G11 alanları', () => {
    const a = arkaUc as ArkaUc;
    expect(disk.sayi).toBe(1);
    expect(a.diskSifreleme()).toEqual({ durum: 'acik' });
    const olaylar = gunlukOlaylari(kok);
    const diskSatiri = olaylar.findIndex((s) => s.o === 'disk-sifreleme');
    expect(diskSatiri).toBeGreaterThanOrEqual(0);
    expect(diskSatiri).toBeLessThan(olaylar.findIndex((s) => s.o === 'arka-uc-hazir'));
    expect(olaylar[diskSatiri].a).toEqual({ durum: 'acik', neden: null, ham: 1, sureMs: 0, kaynak: 'test-kipi' });
  });

  // Y6-6 kartı A10: sahipli ama parolasız kökte oturum verilmez; parola onayından sonra verilir. Bu test sonraki
  // testlerin oturumunu açar (sıra bağımlı).
  it('parolasız sahipli kök: oturumAl() null ve kilit parola-yok; parola onayından sonra oturum verilir', async () => {
    const a = arkaUc as ArkaUc;
    expect(a.kilit.durum()).toBe('parola-yok');
    expect(a.oturumAl()).toBeNull();
    expect(await restKodu(a, undefined)).toMatchObject({ durum: 401, kod: 'gecit-kilitli' });
    await parolaBelirle(a);
    expect(a.kilit.durum()).toBe('acik');
    expect(a.oturumAl()?.user.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(fs.existsSync(yollar.kilitDosyasi)).toBe(true);
  });

  it('kurulum yeni; oturumAl() tohumdaki sahibin oturumunu verir', () => {
    expect(arkaUc?.kurulum).toBe('yeni');
    const oturum = arkaUc?.oturumAl();
    expect(oturum?.user.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(oturum?.user.email).toBe(TOHUM_EPOSTASI);
    expect(arkaUc?.baglanti.adres).toBe(`http://127.0.0.1:${yollar.gecitPortu}`);
  });

  it('supabase-js istemcisi ağ geçidi üzerinden tohumdaki okul satırını okur', async () => {
    const { data, error, count } = await istemci(true).from('organizations').select('id', { count: 'exact' });
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(count).toBe(1);
  });

  it('oturumsuz (yalnız anon anahtarlı) okuma satır döndürmez', async () => {
    const { data, error } = await istemci(false).from('organizations').select('id');
    // Ölçüm (rapor için): hata mı, 0 satır mı.
    console.info(`OTURUMSUZ_OKUMA ${error === null ? `satir=${data?.length}` : `hata=${error.code}`}`);
    expect(error !== null || (data ?? []).length === 0).toBe(true);
    expect(data ?? []).toHaveLength(0);
  });

  it('manage-child gövde {}: geçerli oturumla 400 gecersiz_girdi', async () => {
    const oturum = arkaUc?.oturumAl();
    const sonuc = await programCagir('manage-child', { authorization: `Bearer ${oturum?.access_token}` });
    expect(sonuc).toEqual({ durum: 400, govde: JSON.stringify({ error: 'gecersiz_girdi' }) });

    const { error } = await istemci(true).functions.invoke('manage-child', { body: {} });
    expect((error as { context?: Response } | null)?.context?.status).toBe(400);
  });

  it('manage-child: Authorization yok 401; olmayan program oturumsuz 401, oturumlu 404', async () => {
    expect((await programCagir('manage-child', {})).durum).toBe(401);
    for (const basliklar of [{}, anonYetkisi()]) {
      expect(sonucKodu(await programCagir('olmayan-program', basliklar))).toEqual(YETKISIZ);
    }
    expect((await programCagir('olmayan-program', oturumYetkisi())).durum).toBe(404);
  });

  // Y7-2 kartı P1 (G1 – G4): oturumsuz çağrı programa ulaşmadan ağ geçidinde 401 alır.
  describe('program çağrısında oturum zorunluluğu (Y7-2)', () => {
    it.each([
      ['S-1', 'create-organization'],
      ['S-2', 'manage-child'],
      ['S-3', 'manage-fees'],
      ['S-4', 'lottery-report'],
      ['S-5', 'manage-lottery'],
      ['S-6', 'document-pdf'],
    ])('%s — %s gövde {}: Bearer anon ile 401 gecit-yetkisiz', async (_no, ad) => {
      expect(sonucKodu(await programCagir(ad, anonYetkisi()))).toEqual(YETKISIZ);
    });

    // Saklı yanıt, çağıran doğrulanmadan dönen tek yoldu (_shared/idempotency.ts `withIdempotency`). Aynı çağrının
    // oturumla saklı yanıtı döndürmesi, kaydın gerçekten yerinde olduğunu gösterir.
    it.each([
      ['S-7', 'create-organization', false, () => ({})],
      [
        'S-8',
        'manage-child',
        true,
        (okul: string) => ({ action: 'import', payload: { organization_id: okul, dry_run: false, rows: [{}] } }),
      ],
      [
        'S-9',
        'manage-lottery',
        true,
        (okul: string) => ({ action: 'unlock', payload: { organization_id: okul, lottery_id: crypto.randomUUID() } }),
      ],
    ] as const)('%s — %s saklı tekrar anahtarı: Bearer anon ile 401 gecit-yetkisiz, oturumla saklı yanıt', async (_no, ad, okullu, govdeAl) => {
      const a = arkaUc as ArkaUc;
      const { data } = await istemci(true).from('organizations').select('id');
      const okul = data?.[0]?.id as string;
      const anahtar = crypto.randomUUID();
      const sakli = { sakli: ad };
      // Ağ geçidinden değil, doğrudan PostgREST'e yazılır.
      const yazma = await fetch(`http://127.0.0.1:${yollar.portlar.postgrest}/idempotency_keys`, {
        method: 'POST',
        headers: { authorization: `Bearer ${await servisAnahtariUret(yollar, a)}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          key: anahtar,
          organization_id: okullu ? okul : null,
          response: { status: 200, body: sakli },
        }),
      });
      expect(yazma.status).toBe(201);

      const govde = govdeAl(okul);
      const anonSonuc = await programCagir(ad, { ...anonYetkisi(), 'idempotency-key': anahtar }, govde);
      expect(sonucKodu(anonSonuc)).toEqual(YETKISIZ);
      const oturumlu = await programCagir(ad, { ...oturumYetkisi(), 'idempotency-key': anahtar }, govde);
      expect(oturumlu).toEqual({ durum: 200, govde: JSON.stringify(sakli) });
    });

    it('supabase/functions altındaki her program: Bearer anon ve başlıksız çağrı 401 gecit-yetkisiz', async () => {
      expect(programlar.length).toBeGreaterThan(0);
      for (const ad of programlar) {
        expect(sonucKodu(await programCagir(ad, anonYetkisi())), `${ad} anon`).toEqual(YETKISIZ);
        expect(sonucKodu(await programCagir(ad, {})), `${ad} başlıksız`).toEqual(YETKISIZ);
      }
    });

    // Y7-4 kartı P1-9: halka açık kura programı silindi; Sahne Modu işlevi doğrudan /rest/v1/rpc ile çağrılır.
    it('lottery_sahne_durum: yalnız apikey ile 401; oturumla uydurma kimlik işlevin kendi kura_bulunamadi yanıtı', async () => {
      const a = arkaUc as ArkaUc;
      const durumSor = async (basliklar: Record<string, string>): Promise<{ durum: number; govde: string }> => {
        const yanit = await fetch(`${a.baglanti.adres}/rest/v1/rpc/lottery_sahne_durum`, {
          method: 'POST',
          headers: { apikey: a.baglanti.anonAnahtar, 'content-type': 'application/json', ...basliklar },
          body: JSON.stringify({ p_lottery_id: crypto.randomUUID() }),
        });
        return { durum: yanit.status, govde: await yanit.text() };
      };
      expect((await durumSor({})).durum).toBe(401);
      const oturumlu = await durumSor(oturumYetkisi());
      expect(oturumlu.durum).toBe(400);
      expect(JSON.parse(oturumlu.govde)).toMatchObject({ code: 'P0001', message: 'kura_bulunamadi' });
    });

    it('lottery-verify kalktı: oturumlu çağrı olmayan programla aynı 404 yanıtını alır', async () => {
      expect(programlar).not.toContain('lottery-verify');
      const olmayan = await programCagir('olmayan-program', oturumYetkisi());
      expect(olmayan.durum).toBe(404);
      expect(await programCagir('lottery-verify', oturumYetkisi())).toEqual(olmayan);
    });

    // Y7-4 kartı P1-10, G11: programlar sınama kipi almaz; BEACON_MODE yokken manage-lottery canlı kipte koşar.
    it('programlara verilen ortam tam olarak üç addır; BEACON_MODE yok', () => {
      expect(kabukOrtamlari.length).toBeGreaterThan(0);
      for (const adlar of kabukOrtamlari) {
        expect(adlar).toEqual(['SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_URL']);
      }
    });

    it('geçerli oturum programa ulaşır: create-organization 409, lottery-report olmayan kura 404 kura_bulunamadi', async () => {
      const kurum = await programCagir('create-organization', oturumYetkisi());
      expect(kurum).toEqual({ durum: 409, govde: JSON.stringify({ error: 'zaten_uye' }) });
      const { data } = await istemci(true).from('organizations').select('id');
      const rapor = await programCagir('lottery-report', oturumYetkisi(), {
        organization_id: data?.[0]?.id,
        lottery_id: crypto.randomUUID(),
      });
      expect(rapor).toEqual({ durum: 404, govde: JSON.stringify({ error: 'kura_bulunamadi' }) });
    });
  });

  // manage-child kendi içinde `auth.getUser` çağırmaz; oturumsuz ve uydurma belirteçli çağrıyı ağ geçidi keser
  // (Y7-2 kartı G1). Karttan sapma (kullanıcı onaylı, 2026-12-10): uydurma belirteç iddiası `getUser` çağıran
  // manage-media'dadır. `sign-view` gövdesi biçim denetiminden
  // geçer, sonra oturum sorulur: uydurma belirteç 401, geçerli oturum 401 değil (oturum doğrulaması ağ geçidinin
  // `/auth/v1/user` ucundan gerçekten geçer).
  it('manage-media: uydurma belirteç 401; aynı gövdeyle geçerli oturum 401 değil', async () => {
    const { data } = await istemci(true).from('organizations').select('id');
    const govde = { action: 'sign-view', organization_id: data?.[0]?.id, ids: [crypto.randomUUID()] };
    const uydurma = jwtImzala(
      { sub: crypto.randomUUID(), role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 600 },
      crypto.randomBytes(36).toString('base64url'),
    );
    expect((await programCagir('manage-media', { authorization: `Bearer ${uydurma}` }, govde)).durum).toBe(401);

    const gecerli = await programCagir('manage-media', { authorization: `Bearer ${arkaUc?.oturumAl()?.access_token}` }, govde);
    console.info(`MANAGE_MEDIA_GECERLI durum=${gecerli.durum}`);
    expect(gecerli.durum).not.toBe(401);

    // Ölçüm (iddia değil): manage-child uydurma belirteçte ne döndürür.
    console.info(`MANAGE_CHILD_UYDURMA durum=${(await programCagir('manage-child', { authorization: `Bearer ${uydurma}` })).durum}`);
  });

  it('tohumlu kökte kurulumGerekliMi() false; ilkKurulum zaten-kurulu, oturum AYNI kalır, okul sayısı değişmez', async () => {
    const a = arkaUc as ArkaUc;
    expect(a.kurulumGerekliMi()).toBe(false);
    const onceki = a.oturumAl();
    expect(await a.ilkKurulum(kurulumGirdisi())).toEqual({ tamam: false, hata: 'zaten-kurulu' });
    expect(a.kurulumGerekliMi()).toBe(false);
    const sonraki = a.oturumAl();
    expect(sonraki?.user.id).toBe(onceki?.user.id);
    expect(sonraki?.refresh_token).toBe(onceki?.refresh_token);
    const { count } = await istemci(true).from('organizations').select('id', { count: 'exact' });
    expect(count).toBe(1);
  });

  // Y6-6 kartı A10, G10: kilit oturum dönemini değiştirir; eski belirteç ağ geçidinde geçmez.
  it('kilitle(): oturumAl() null, eski belirteç 401; ac sonrası yeni oturumun session_id farklı, eski belirteç gecit-yetkisiz', async () => {
    const a = arkaUc as ArkaUc;
    const eski = a.oturumAl();
    expect(await restKodu(a, eski?.access_token)).toMatchObject({ durum: 200 });
    expect(a.kilitle()).toBe(true);
    expect(a.kilit.durum()).toBe('kilitli');
    expect(a.oturumAl()).toBeNull();
    expect(await restKodu(a, eski?.access_token)).toEqual({ durum: 401, kod: 'gecit-kilitli' });
    expect(a.kilitle()).toBe(false);

    expect(await a.kilit.ac(PAROLA)).toEqual({ tamam: true });
    const yeni = a.oturumAl();
    expect(oturumKimligi(yeni?.access_token)).toEqual(expect.any(String));
    expect(oturumKimligi(yeni?.access_token)).not.toBe(oturumKimligi(eski?.access_token));
    expect(yeni?.refresh_token).not.toBe(eski?.refresh_token);
    expect(await restKodu(a, eski?.access_token)).toEqual({ durum: 401, kod: 'gecit-yetkisiz' });
    expect(await restKodu(a, yeni?.access_token)).toMatchObject({ durum: 200 });
  });

  // Y6-7 kartı A3, G3, G5: ağ geçidinin sağlık kapısı izleyiciyi izler; kilitli → açık geçişi yeniden başlatma istemez.
  it('disk şifrelemesi: kilitliyken sağlık tablosu 403 gecit-saglik-kilitli, children 200; açılınca aynı istek 200', async () => {
    const a = arkaUc as ArkaUc;
    const belirtec = a.oturumAl()?.access_token;
    const saglik = 'child_health_profiles?select=child_id';
    const gomulu = 'children?select=id,child_health_profiles_child_id_fkey(child_id)';
    expect(await restIstek(a, saglik, belirtec)).toMatchObject({ durum: 200 });

    disk.ham = 2;
    expect(await a.diskSifrelemeYenile()).toEqual({ durum: 'kilitli', neden: 'kapali' });
    expect(a.diskSifreleme()).toEqual({ durum: 'kilitli', neden: 'kapali' });
    expect(await restIstek(a, saglik, belirtec)).toEqual({ durum: 403, kod: 'gecit-saglik-kilitli' });
    expect(await restIstek(a, gomulu, belirtec)).toEqual({ durum: 403, kod: 'gecit-saglik-kilitli' });
    expect(await restIstek(a, 'children?select=id', belirtec)).toMatchObject({ durum: 200 });

    disk.ham = null;
    expect(await a.diskSifrelemeYenile()).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
    expect(await restIstek(a, saglik, belirtec)).toEqual({ durum: 403, kod: 'gecit-saglik-kilitli' });

    disk.ham = 1;
    expect(await a.diskSifrelemeYenile()).toEqual({ durum: 'acik' });
    expect(a.diskSifreleme()).toEqual({ durum: 'acik' });
    expect(await restIstek(a, saglik, belirtec)).toMatchObject({ durum: 200 });
    // Durum her değiştiğinde tek satır: acik → kapali → okunamadi → acik.
    expect(
      gunlukOlaylari(kok)
        .filter((s) => s.o === 'disk-sifreleme')
        .map((s) => [s.a?.durum, s.a?.neden]),
    ).toEqual([
      ['acik', null],
      ['kilitli', 'kapali'],
      ['kilitli', 'okunamadi'],
      ['acik', null],
    ]);
  });

  it('durdur(): ağ geçidi, PostgREST ve PostgreSQL portları kapanır, postmaster.pid kalmaz; ikinci durdur hata vermez', async () => {
    const a = arkaUc as ArkaUc;
    const portlar = [yollar.gecitPortu, yollar.portlar.postgrest, yollar.portlar.pg];
    for (const port of portlar) expect(await portAcikMi(port), `açık ${port}`).toBe(true);
    await a.durdur();
    for (const port of portlar) expect(await portAcikMi(port), `kapalı ${port}`).toBe(false);
    expect(fs.existsSync(path.join(yollar.pgKumesi, 'postmaster.pid'))).toBe(false);
    await expect(a.durdur()).resolves.toBeUndefined();
    expect(gunlukOlaylari(kok).filter((s) => s.o === 'arka-uc-durdu')).toHaveLength(1);
  }, SURE);

  // Y6-7 kartı A3: durdur() izleyiciyi de durdurur; sonrasında okuma yapılmaz, son bilinen durum döner.
  it('durdur() sonrası diskSifrelemeYenile() okuma yapmaz ve son durumu verir', async () => {
    const a = arkaUc as ArkaUc;
    const sayi = disk.sayi;
    disk.ham = 2;
    expect(await a.diskSifrelemeYenile()).toEqual({ durum: 'acik' });
    expect(disk.sayi).toBe(sayi);
    disk.ham = 1;
  });

  it('aynı kökle ikinci başlatma: kurulum mevcut, AYNI kullanıcı', async () => {
    const ilkKullanici = arkaUc?.oturumAl()?.user.id;
    arkaUc = await baslat(await yollarAl(kok));
    expect(arkaUc.kurulum).toBe('mevcut');
    // Y6-6: parolası belirlenmiş kök kilitli açılır; oturum parola girilince verilir.
    expect(arkaUc.kilit.durum()).toBe('kilitli');
    expect(arkaUc.oturumAl()).toBeNull();
    expect(await arkaUc.kilit.ac(PAROLA)).toEqual({ tamam: true });
    expect(arkaUc.oturumAl()?.user.id).toBe(ilkKullanici);
    const hazir = gunlukOlaylari(kok).filter((s) => s.o === 'arka-uc-hazir');
    expect(hazir.map((s) => s.a?.kurulum)).toEqual(['yeni', 'mevcut']);
    expect(hazir[0].a).toMatchObject({ programlar: 15 });
    await arkaUc.durdur();
  }, SURE);

  it('günlük dosyasında eyJ, tohumdaki e-posta ve öğrenci adları geçmez', () => {
    const metin = gunlukMetni(kok);
    expect(metin.length).toBeGreaterThan(0);
    expect(metin.includes('eyJ')).toBe(false);
    expect(metin.includes(TOHUM_EPOSTASI)).toBe(false);
    for (const ad of OGRENCI_ADLARI) expect(metin.includes(ad), 'öğrenci adı').toBe(false);
  });
});

// Y7-1 kartı A6, P4-2 – P4-4: dosya deposu ağ geçidine bağlı, yetim temizliği açılıştan sonra arka planda koşar.
// Her adımdan sonra `storage.objects` satır sayısı = `dosyalar` altındaki dosya sayısı (`.gecici` hariç). Nesne adı,
// belirteç ve imzalı adres test çıktısına yazılmaz.
describe('arkaUcuBaslat — dosyalar (tohumlu kök)', () => {
  const kok = kokAc('dosya');
  let yollar: Yollar;
  let arkaUc: ArkaUc | undefined;
  let servis = '';
  let okul = '';
  // Yönetici yüklemelerinin adları ve kimlikleri; P4-3 ve P4-4 bunları kullanır.
  const yuklenen: Record<string, { ad: string; id: string; icerik: Buffer; imzaliAdres: string }> = {};

  const bayt = (n: number): Buffer => crypto.randomBytes(n);

  async function bekleKadar(kosul: () => boolean | Promise<boolean>, ms = 60_000): Promise<void> {
    const son = Date.now() + ms;
    while (!(await kosul())) {
      if (Date.now() > son) throw new Error('koşul zamanında sağlanmadı');
      await new Promise((c) => setTimeout(c, 200));
    }
  }

  function temizlikSatirlari() {
    return gunlukOlaylari(kok).filter((s) => s.o === 'dosya-temizlik');
  }

  // PostgREST'e doğrudan (ağ geçidi `storage` profilini reddeder, G2), servis anahtarıyla.
  async function kayitlariOku(tablo: 'objects' | 'buckets', sorgu: string): Promise<Array<Record<string, unknown>>> {
    const yanit = await fetch(`http://127.0.0.1:${yollar.portlar.postgrest}/${tablo}?${sorgu}`, {
      headers: { authorization: `Bearer ${servis}`, 'accept-profile': 'storage' },
    });
    expect(yanit.status).toBe(200);
    return (await yanit.json()) as Array<Record<string, unknown>>;
  }

  function diskDosyaSayisi(): number {
    const kokDizin = yollar.dosyalarDizini;
    if (!fs.existsSync(kokDizin)) return 0;
    return fs
      .readdirSync(kokDizin, { recursive: true, withFileTypes: true })
      .filter((g) => g.isFile() && !path.relative(kokDizin, path.join(g.parentPath, g.name)).startsWith('.gecici'))
      .length;
  }

  async function sayilarEsit(adim: string): Promise<void> {
    const satirlar = await kayitlariOku('objects', 'select=id&limit=100000');
    expect(diskDosyaSayisi(), adim).toBe(satirlar.length);
  }

  function servisIstemcisi() {
    const a = arkaUc as ArkaUc;
    return createClient(a.baglanti.adres, servis, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  async function bayt32(adres: string): Promise<{ durum: number; govde: Buffer; aralik: string | null }> {
    const yanit = await fetch(adres, { headers: { range: 'bytes=0-31' } });
    return { durum: yanit.status, govde: Buffer.from(await yanit.arrayBuffer()), aralik: yanit.headers.get('content-range') };
  }

  async function okulKimligi(a: ArkaUc): Promise<string> {
    const { data } = await istemciAl(a, true).from('organizations').select('id');
    const id = data?.[0]?.id as string | undefined;
    if (id === undefined) throw new Error('okul okunamadı');
    return id;
  }

  beforeAll(async () => {
    yollar = await yollarAl(kok);
    Object.assign(disk, { ham: 1, sayi: 0, bekle: null });
    arkaUc = await baslat(yollar, { tohum: true });
    servis = await servisAnahtariUret(yollar, arkaUc);
    await parolaBelirle(arkaUc);
    okul = await okulKimligi(arkaUc);
    // Açılış temizliği bitmeden yükleme başlamaz (kartın "bilinen dar sınır" 1).
    await bekleKadar(() => temizlikSatirlari().length === 1);
  }, SURE);

  afterAll(async () => {
    await arkaUc?.durdur();
    kokSil(kok);
  }, SURE);

  it('P4-2 — açılış temizliği tek satır, yalnız sayılar; başlangıçta kayıt sayısı = dosya sayısı', async () => {
    const [satir] = temizlikSatirlari();
    expect(Object.keys(satir.a ?? {}).sort()).toEqual(['boyutFarki', 'dosyasizKayit', 'gecici', 'kayitsizDosya']);
    await sayilarEsit('başlangıç');
  });

  it('P4-2 — yönetici oturumuyla child-photos, report-photos, org-logos yüklenir ve imzalı adresle okunur', async () => {
    const a = arkaUc as ArkaUc;
    const istemci = istemciAl(a, true);
    for (const [kova, ad] of [
      ['child-photos', `${okul}/${crypto.randomUUID()}/foto.png`],
      ['report-photos', `${okul}/${crypto.randomUUID()}/rapor.png`],
      ['org-logos', `${okul}/logo.png`],
    ] as const) {
      const icerik = bayt(256);
      const yukleme = await istemci.storage.from(kova).upload(ad, icerik, { contentType: 'image/png' });
      expect(yukleme.error, kova).toBeNull();
      expect(yukleme.data?.id, kova).toMatch(/^[0-9a-f-]{36}$/);
      await sayilarEsit(`${kova} yükleme`);

      const imza = await istemci.storage.from(kova).createSignedUrl(ad, 600);
      expect(imza.error, kova).toBeNull();
      const yanit = await fetch(imza.data?.signedUrl ?? '');
      expect(yanit.status, kova).toBe(200);
      expect(Buffer.from(await yanit.arrayBuffer()).equals(icerik), kova).toBe(true);
      yuklenen[kova] = { ad, id: yukleme.data?.id ?? '', icerik, imzaliAdres: imza.data?.signedUrl ?? '' };
    }
  });

  it('P4-2 — servis istemcisiyle sekiz kovada imzalı yükleme → listeleme → imzalı okuma (0-31) → silme', async () => {
    const istemci = servisIstemcisi();
    const kovalar = await kayitlariOku('buckets', 'select=id,allowed_mime_types&order=id.asc');
    expect(kovalar).toHaveLength(8);
    for (const kova of kovalar) {
      const id = String(kova.id);
      const tur = (kova.allowed_mime_types as string[])[0];
      const klasor = `${okul}/p4-${crypto.randomUUID()}`;
      const ad = `${klasor}/${crypto.randomUUID()}`;
      const icerik = bayt(100);

      const adres = await istemci.storage.from(id).createSignedUploadUrl(ad);
      expect(adres.error, id).toBeNull();
      const yukleme = await istemci.storage.from(id).uploadToSignedUrl(ad, adres.data?.token ?? '', icerik, { contentType: tur });
      expect(yukleme.error, id).toBeNull();
      await sayilarEsit(`${id} yükleme`);

      const liste = await istemci.storage.from(id).list(klasor);
      expect(liste.error, id).toBeNull();
      expect(liste.data?.map((n) => n.name), id).toEqual([ad.slice(klasor.length + 1)]);

      const imza = await istemci.storage.from(id).createSignedUrl(ad, 60);
      expect(imza.error, id).toBeNull();
      const okuma = await bayt32(imza.data?.signedUrl ?? '');
      expect(okuma.durum, id).toBe(206);
      expect(okuma.aralik, id).toBe('bytes 0-31/100');
      expect(okuma.govde.equals(icerik.subarray(0, 32)), id).toBe(true);
      await sayilarEsit(`${id} okuma`);

      const silme = await istemci.storage.from(id).remove([ad]);
      expect(silme.error, id).toBeNull();
      expect(silme.data, id).toHaveLength(1);
      await sayilarEsit(`${id} silme`);
    }
  });

  it('P4-3, P4-4 — kapalıyken yetim, geçici dosya ve dosyasız kayıt üretilir; yeniden açılışta temizlenir, dosyalar okunur, eski imzalı adres 401', async () => {
    const a = arkaUc as ArkaUc;
    await a.durdur();

    // Kayıtsız dosya, .gecici altında dosya ve dosyası silinmiş kayıt (report-photos).
    const yetim = crypto.randomUUID();
    const yetimYolu = path.join(yollar.dosyalarDizini, 'child-photos', yetim.slice(0, 2), yetim);
    fs.mkdirSync(path.dirname(yetimYolu), { recursive: true });
    fs.writeFileSync(yetimYolu, bayt(10));
    const geciciDizin = path.join(yollar.dosyalarDizini, '.gecici');
    fs.mkdirSync(geciciDizin, { recursive: true });
    fs.writeFileSync(path.join(geciciDizin, crypto.randomUUID()), bayt(10));
    const rapor = yuklenen['report-photos'];
    fs.rmSync(path.join(yollar.dosyalarDizini, 'report-photos', rapor.id.slice(0, 2), rapor.id));

    // Ağ geçidi aynı portta açılır: önceki açılışın imzalı adresi yeni ağ geçidine gider (P4-3).
    const gecitPortu = yollar.gecitPortu;
    yollar = await yollarAl(kok);
    yollar.gecitPortu = gecitPortu;
    arkaUc = await baslat(yollar);
    const b = arkaUc;
    expect(await b.kilit.ac(PAROLA)).toEqual({ tamam: true });
    await bekleKadar(() => temizlikSatirlari().length === 2);
    expect(temizlikSatirlari()[1].a).toEqual({ dosyasizKayit: 1, kayitsizDosya: 1, gecici: 1, boyutFarki: 0 });
    expect(fs.existsSync(yetimYolu)).toBe(false);
    expect(fs.readdirSync(geciciDizin)).toEqual([]);
    expect(await kayitlariOku('objects', `select=id&id=eq.${rapor.id}`)).toEqual([]);
    await sayilarEsit('yeniden açılış');

    // P4-3: önceki açılışın imzalı adresi geçmez; dosya yeni adresle okunur.
    const foto = yuklenen['child-photos'];
    expect((await fetch(foto.imzaliAdres)).status).toBe(401);
    const imza = await istemciAl(b, true).storage.from('child-photos').createSignedUrl(foto.ad, 60);
    expect(imza.error).toBeNull();
    const yanit = await fetch(imza.data?.signedUrl ?? '');
    expect(yanit.status).toBe(200);
    expect(Buffer.from(await yanit.arrayBuffer()).equals(foto.icerik)).toBe(true);
  }, SURE);

  it('durdur(): sürüyorsa temizlik beklenir, sonra portlar kapanır; günlükte nesne adı, belirteç ve imzalı adres yok', async () => {
    const a = arkaUc as ArkaUc;
    await a.durdur();
    for (const port of [yollar.gecitPortu, yollar.portlar.postgrest, yollar.portlar.pg]) {
      expect(await portAcikMi(port)).toBe(false);
    }
    const metin = gunlukMetni(kok);
    expect(metin.includes('token=')).toBe(false);
    expect(metin.includes('eyJ')).toBe(false);
    for (const { ad } of Object.values(yuklenen)) expect(metin.includes(ad), 'nesne adı').toBe(false);
    expect(metin.includes(okul)).toBe(false);
  }, SURE);
});

// Y7-3 kartı A4, P4-1 ve P4-2: zamanlayıcı yetim temizliğinden sonra üç sessiz işi günde bir kez koşar; kalıcı silme
// yapan üç iş açılışta, kapanışta ve yeniden açılışta HİÇ koşmaz. Uygulama kilidi bu kökte hiç açılmaz (`parola-yok`).
// Silinecek deneme verisi: süresi dolmuş 1 öğrenci, 40 eski işlem kaydı, 100 eski dönem kura başvurusu.
describe('arkaUcuBaslat — zamanlayıcı ve imha (tohumlu kök)', () => {
  const kok = kokAc('zaman');
  const COCUK = '90000000-9999-0000-0000-00000000d001';
  const DOLU = { ayrilanCocuk: 1, islemKaydi: 40, kuraBasvurusu: 100 };
  let yollar: Yollar;
  let arkaUc: ArkaUc | undefined;

  // Önceki açılışı (düşen bir testten kalmış olsa da) kapatır ve kökü yeniden açar.
  async function ac(tohum = false): Promise<ArkaUc> {
    await arkaUc?.durdur();
    yollar = await yollarAl(kok);
    arkaUc = await baslat(yollar, { tohum });
    return arkaUc;
  }

  // Çalışan kümede doğrudan SQL (kilit almaz); arka uç açıkken çağrılır.
  async function sql(metin: string): Promise<string> {
    const { sirlar } = await sirlariYukleVeyaUret({
      dosya: yollar.sirDosyasi,
      depo,
      kurulumTamamMi: true,
      anahtarKaliciMi: () => true,
    });
    const sonuc = await postgresDenetcisi({ yollar, sirlar }).psql(metin);
    expect(sonuc.cikisKodu, sonuc.stderr).toBe(0);
    return sonuc.stdout.trim();
  }

  async function bekleKadar(kosul: () => boolean | Promise<boolean>, ms = 30_000): Promise<void> {
    const son = Date.now() + ms;
    while (!(await kosul())) {
      if (Date.now() > son) throw new Error('koşul zamanında sağlanmadı');
      await new Promise((c) => setTimeout(c, 100));
    }
  }

  const isSatirlari = () => gunlukOlaylari(kok).filter((s) => s.o === 'zamanlayici');
  const olaySayisi = (ad: string): number => gunlukOlaylari(kok).filter((s) => s.o === ad).length;

  // Bu açılışın ilk turu bitene dek bekler (bugünün işleri koşmuşsa tur yalnız kaydı okur ve günlüğe satır yazmaz).
  async function turuBekle(): Promise<void> {
    await bekleKadar(() => olaySayisi('dosya-temizlik') === olaySayisi('arka-uc-hazir'));
    await new Promise((c) => setTimeout(c, 2_000));
  }

  // Silinebilecek kayıtların bugünkü sayısı (kuru koşudan bağımsız, doğrudan tablolardan) ve silme / karar izleri.
  async function veriSayilari(): Promise<unknown> {
    return JSON.parse(
      await sql(`select json_build_object(
        'ayrilanCocuk', (select count(*) from public.children where id = '${COCUK}'),
        'islemKaydi', (select count(*) from public.audit_log where created_at < now() - interval '12 months'),
        'kuraBasvurusu', (select count(*) from public.applications
          where period = '2020-2021' and child_first_name <> 'ANONİM'),
        'iz', (select count(*) from public.audit_log where action = 'data.deleted' or action like 'retention.%'))::text;`),
    );
  }

  const kapaliMi = async (): Promise<void> => {
    for (const port of [yollar.gecitPortu, yollar.portlar.postgrest, yollar.portlar.pg]) {
      expect(await portAcikMi(port)).toBe(false);
    }
    expect(fs.existsSync(path.join(yollar.pgKumesi, 'postmaster.pid'))).toBe(false);
  };

  afterAll(async () => {
    await arkaUc?.durdur();
    Object.assign(disk, { ham: 1, sayi: 0, bekle: null });
    kokSil(kok);
  }, SURE);

  it('P4-1 — açılışta sıra arka-uc-hazir, dosya-temizlik, üç sessiz iş; aynı gün ikinci açılışta iş koşmaz', async () => {
    const a = await ac(true);
    await bekleKadar(() => isSatirlari().length === SESSIZ_ISLER.length);
    const izlenen = ['arka-uc-hazir', 'dosya-temizlik', 'zamanlayici', 'zamanlayici-hata'];
    expect(gunlukOlaylari(kok).map((s) => s.o).filter((o) => izlenen.includes(o))).toEqual([
      'arka-uc-hazir',
      'dosya-temizlik',
      ...SESSIZ_ISLER.map(() => 'zamanlayici'),
    ]);
    expect(isSatirlari().map((s) => s.a?.is)).toEqual(SESSIZ_ISLER.map((i) => i.ad));
    for (const { a: alanlar } of isSatirlari()) expect(Object.keys(alanlar ?? {}).sort()).toEqual(['is', 'sonuc', 'sureMs']);
    await a.durdur();

    const ikinci = await ac();
    await turuBekle();
    await ikinci.durdur();
    expect(olaySayisi('dosya-temizlik')).toBe(2);
    expect(isSatirlari()).toHaveLength(SESSIZ_ISLER.length);
    expect(olaySayisi('zamanlayici-hata')).toBe(0);
  }, SURE);

  it('P4-2 — süresi dolmuş kayıtlar açılış, kapanış ve yeniden açılıştan sonra yerinde; süreç kalmaz', async () => {
    let a = await ac();
    await turuBekle();
    await sql(`
      insert into public.retention_policies (organization_id, data_category, retention_months)
      select o.id, k.ad, 12 from public.organizations o cross join (values ('ayrilan_cocuk'), ('islem_kaydi')) as k(ad)
      on conflict (organization_id, data_category) do update set retention_months = excluded.retention_months;
      insert into public.children (id, organization_id, first_name, last_name, birth_date, deleted_at)
      select '${COCUK}', id, 'Deneme', 'Kayıt', date '2020-01-01', now() - interval '13 months' from public.organizations;
      insert into public.applications
        (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, status)
      select o.id, '2020-2021', 'Deneme' || n, 'Kayıt', date '2016-01-01', 'Deneme', '0555 000 00 00', 'waitlisted'
      from public.organizations o cross join generate_series(1, 100) as n;
      delete from public.audit_log;
      insert into public.audit_log (organization_id, action, entity_type, created_at)
      select o.id, 'child.created', 'children', now() - interval '13 months'
      from public.organizations o cross join generate_series(1, 40) as n;
      delete from cron.job_run_details;`);
    const once = { ...DOLU, iz: 0 };
    expect(await veriSayilari()).toEqual(once);
    await a.durdur();
    await kapaliMi();

    // Yeniden açılış: bugünün koşu kaydı silindiği için sessiz işler yeniden koşar; disk şifrelemesi de kapalıdır (G1).
    Object.assign(disk, { ham: 2 });
    const oncekiIs = isSatirlari().length;
    a = await ac();
    expect(a.diskSifreleme().durum).toBe('kilitli');
    expect(a.kilit.durum()).not.toBe('acik');
    await bekleKadar(() => isSatirlari().length === oncekiIs + SESSIZ_ISLER.length);
    // Yönetici bekleyen kayıtları görür (veri gerçekten süresi dolmuş); sormak silmez.
    expect(await a.imha.durum()).toEqual({ tamam: true, sayilar: DOLU, hatirlat: true });
    expect(await veriSayilari()).toEqual(once);
    await a.durdur();
    await kapaliMi();

    a = await ac();
    await turuBekle();
    expect(await veriSayilari()).toEqual(once);
    expect(isSatirlari()).toHaveLength(oncekiIs + SESSIZ_ISLER.length);
    await a.durdur();
  }, SURE);

  // Koşu kaydı yazımını 3 saniye sürdürür; süren iş `bekleyenVar` ile görülür.
  const yavaslat = (): Promise<string> =>
    sql(`
      create or replace function public.deneme_bekle() returns trigger language plpgsql as
        $f$ begin perform pg_sleep(3); return null; end $f$;
      create or replace trigger deneme_bekle before insert on cron.job_run_details
        for each statement execute function public.deneme_bekle();`);
  const bekleyenVar = async (): Promise<boolean> =>
    (await sql("select count(*) from pg_stat_activity where wait_event = 'PgSleep';")) === '1';

  it('P4-2 — durdur() süren işi bekler, sıradakini başlatmaz; durdurma başlayınca imha çağrıları kapalı devredir', async () => {
    let a = await ac();
    await turuBekle();
    await yavaslat();
    await sql('delete from cron.job_run_details;');
    await a.durdur();

    const oncekiIs = isSatirlari().length;
    a = await ac();
    await bekleKadar(bekleyenVar);
    const durdurma = a.durdur();
    // Sayılar doğru olduğu halde onay işlemez: veritabanı bu anda hâlâ ayaktadır.
    const yanitlar = await Promise.all([a.imha.onayla({ ...DOLU }), a.imha.durum(), a.imha.ertele()]);
    await durdurma;
    await kapaliMi();
    expect(yanitlar).toEqual([{ tamam: false, hata: 'bilinmeyen' }, { tamam: false }, false]);
    expect(isSatirlari().slice(oncekiIs).map((s) => s.a?.is)).toEqual([SESSIZ_ISLER[0].ad]);
    expect(olaySayisi('zamanlayici-hata')).toBe(0);
    const sonIkisi = gunlukOlaylari(kok).map((s) => s.o).filter((o) => o === 'zamanlayici' || o === 'arka-uc-durdu').slice(-2);
    expect(sonIkisi).toEqual(['zamanlayici', 'arka-uc-durdu']);

    // Yeniden açılışta yalnız kalan iki iş koşar; silinen ve karara bağlanan kayıt yoktur.
    await ac();
    await bekleKadar(() => isSatirlari().length === oncekiIs + SESSIZ_ISLER.length);
    expect(isSatirlari().slice(oncekiIs).map((s) => s.a?.is)).toEqual(SESSIZ_ISLER.map((i) => i.ad));
    expect(await veriSayilari()).toEqual({ ...DOLU, iz: 0 });
  }, SURE);

  it('P4-2 — durdur() önceden verilmiş imha çağrısının bitmesini bekler', async () => {
    let a = await ac();
    await turuBekle();
    await yavaslat();
    const erteleme = a.imha.ertele();
    await bekleKadar(bekleyenVar);
    await Promise.all([a.durdur(), erteleme]);
    expect(await erteleme).toBe(true);
    expect(olaySayisi('imha-hata')).toBe(0);
    await kapaliMi();

    a = await ac();
    expect(await a.imha.durum()).toEqual({ tamam: true, sayilar: DOLU, hatirlat: false });
    expect(await veriSayilari()).toEqual({ ...DOLU, iz: 1 });
    await a.durdur();
  }, SURE);

  // Y8-3 kartı G7, G10.
  it('YG-8 — imha önce imha yedeği alır: alınamazsa hiçbir şey silinmez; alınırsa silmeden önce alınır, klasöre gitmez, izi değiştirmez', async () => {
    const a = await ac();
    await turuBekle();
    if (a.kilit.durum() === 'parola-yok') await parolaBelirle(a);
    else if (a.kilit.durum() !== 'acik') expect(await a.kilit.ac(PAROLA)).toEqual({ tamam: true });
    const klasor = kokAc('imha-klasor');
    try {
      expect(await a.yedek.klasorSec(klasor)).toEqual({ durum: 'secildi' });
      const once = (await veriSayilari()) as Record<string, number>;
      expect(once).toMatchObject(DOLU);
      const KOSU = 'select count(*) from cron.job_run_details;';
      const kosuOnce = await sql(KOSU);
      const sonYedekOnce = a.yedek.durum().sonYedek;
      const kayitOnce = fs.existsSync(yollar.yedekAyari) ? fs.readFileSync(yollar.yedekAyari, 'utf8') : null;
      const izOnce = kayitOnce === null ? null : (JSON.parse(kayitOnce) as { sonYedek: unknown }).sonYedek;

      // Yerel yedek klasörünün yerinde bir dosya: yedek alınamaz, onay hiçbir şey silmez.
      fs.rmSync(yollar.yedeklerDizini, { recursive: true, force: true });
      fs.writeFileSync(yollar.yedeklerDizini, 'yer tutucu');
      try {
        expect(await a.imha.onayla({ ...DOLU })).toEqual({ tamam: false, hata: 'yedek-alinamadi' });
      } finally {
        fs.rmSync(yollar.yedeklerDizini, { force: true });
      }
      expect(await veriSayilari()).toEqual(once);
      expect(await sql(KOSU)).toBe(kosuOnce);

      expect((await a.imha.onayla({ ...DOLU })).tamam).toBe(true);
      const sonra = (await veriSayilari()) as Record<string, number>;
      expect(sonra).toMatchObject({ ayrilanCocuk: 0, islemKaydi: 0, kuraBasvurusu: 0 });
      const imhaYedekleri = fs.readdirSync(yollar.yedeklerDizini).filter((ad) => ad.endsWith('-imha.ilkyedek'));
      expect(imhaYedekleri).toHaveLength(1);
      expect(fs.readdirSync(klasor)).toEqual([]);
      // Yedek, silme kararından önceki işlemde yazıldı.
      expect(
        await sql(`select (select max(created_at) from public.audit_log
            where action = 'backup.created' and diff ->> 'neden' = 'imha')
          < (select min(created_at) from public.audit_log where action = 'retention.purge_approved');`),
      ).toBe('t');
      // İşlem öncesi yedek değişiklik izini ve "bugün yedek var" bilgisini değiştirmez.
      expect(a.yedek.durum().sonYedek).toEqual(sonYedekOnce);
      const kayitSonra = JSON.parse(fs.readFileSync(yollar.yedekAyari, 'utf8')) as { sonYedek: unknown };
      expect(kayitSonra.sonYedek).toEqual(izOnce);
    } finally {
      await a.durdur();
      kokSil(klasor);
    }
  }, SURE);
});

describe('arkaUcuBaslat — tohumsuz kök', () => {
  const kok = kokAc('bos');

  afterAll(() => kokSil(kok));

  it('sahip yoksa oturumAl() null ve günlükte oturum-yok', async () => {
    const arkaUc = await baslat(await yollarAl(kok));
    try {
      expect(arkaUc.kurulum).toBe('yeni');
      expect(arkaUc.oturumAl()).toBeNull();
      expect(gunlukOlaylari(kok).map((s) => s.o)).toContain('oturum-yok');
    } finally {
      await arkaUc.durdur();
    }
  }, SURE);

  it('PostgREST ikilisi eksikse başlatma hata verir ve PostgreSQL KALMAZ', async () => {
    const yollar = await yollarAl(kok);
    yollar.postgrestExe = path.join(kok, 'olmayan', 'postgrest.exe');
    await expect(baslat(yollar)).rejects.toThrow();
    expect(fs.existsSync(path.join(yollar.pgKumesi, 'postmaster.pid'))).toBe(false);
    expect(await portAcikMi(yollar.portlar.pg)).toBe(false);
    const hata = gunlukOlaylari(kok).find((s) => s.o === 'arka-uc-hatasi');
    expect(hata?.a).toMatchObject({ ad: 'SurecHatasi', adim: 'postgrest' });
    // Hata satırı yol taşımaz.
    expect(JSON.stringify(hata)).not.toContain(kok.replaceAll('\\', '\\\\'));
  }, SURE);

  // Y6-7 kartı A3, G3: ilk okuma sürerken ağ geçidi açılmış olsa da başlatma çözülmez; okuma bitince çözülür.
  it('disk şifrelemesi: ilk okuma bitmeden arkaUcuBaslat çözülmez; bitince diskSifreleme() okunan durumu verir', async () => {
    const yollar = await yollarAl(kok);
    let birak: () => void = () => undefined;
    Object.assign(disk, { ham: 2, sayi: 0, bekle: new Promise<void>((coz) => (birak = coz)) });
    let cozuldu = false;
    const baslatma = baslat(yollar).then((a) => ((cozuldu = true), a));
    // İddia düşse de (kırmızı koşu dahil) başlatma beklenir ve arka uç durdurulur: süreç ve kök kalmaz.
    try {
      try {
        const son = Date.now() + SURE;
        while (!(await portAcikMi(yollar.gecitPortu)) && Date.now() < son) await new Promise((c) => setTimeout(c, 200));
        expect(await portAcikMi(yollar.gecitPortu)).toBe(true);
        await new Promise((c) => setTimeout(c, 2_000));
        expect(cozuldu).toBe(false);
        expect(disk.sayi).toBe(1);
      } finally {
        birak();
      }
      const arkaUc = await baslatma;
      expect(arkaUc.diskSifreleme()).toEqual({ durum: 'kilitli', neden: 'kapali' });
      expect(disk.sayi).toBe(1);
    } finally {
      birak();
      await baslatma.then(
        (a) => a.durdur(),
        () => undefined,
      );
      Object.assign(disk, { ham: 1, bekle: null });
    }
  }, SURE);

  // Y6-7 kartı A3: başlatma yarıda düşerse izleyicinin zamanlayıcısı da temizlenir (60 sn / 10 dk aralıklı okuma kalmaz).
  it('PostgREST ikilisi eksikse disk izleyicisinin zamanlayıcısı kalmaz', async () => {
    const yollar = await yollarAl(kok);
    yollar.postgrestExe = path.join(kok, 'olmayan', 'postgrest.exe');
    Object.assign(disk, { ham: 1, sayi: 0, bekle: null });
    const kurulan: unknown[] = [];
    const temizlenen = new Set<unknown>();
    const asilKur = globalThis.setTimeout;
    const asilTemizle = globalThis.clearTimeout;
    const kur = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((is: () => void, ms?: number) => {
      const t = asilKur(is, ms);
      if (ms === 60_000 || ms === 600_000) kurulan.push(t);
      return t;
    }) as typeof setTimeout);
    const temizle = vi.spyOn(globalThis, 'clearTimeout').mockImplementation(((t?: NodeJS.Timeout) => {
      temizlenen.add(t);
      asilTemizle(t);
    }) as typeof clearTimeout);
    try {
      await expect(baslat(yollar)).rejects.toThrow();
    } finally {
      kur.mockRestore();
      temizle.mockRestore();
    }
    expect(disk.sayi).toBe(1);
    expect(kurulan.length).toBeGreaterThan(0);
    expect(kurulan.filter((t) => !temizlenen.has(t))).toEqual([]);
  }, SURE);

  it('bozuk sır dosyası + kurulum işareti: SirHatasi, küme klasörü durur', async () => {
    const yollar = await yollarAl(kok);
    fs.writeFileSync(yollar.sirDosyasi, 'bozuk');
    await expect(baslat(yollar)).rejects.toMatchObject({ name: 'SirHatasi', tur: 'cozulemedi' });
    expect(fs.existsSync(yollar.kurulumIsareti)).toBe(true);
  });
});

// Kökteki her dosyanın göreli yolu, boyutu ve SHA-256 özeti (klasörler de listelenir).
function kokDokumu(kok: string): string[] {
  const sonuc: string[] = [];
  for (const ad of fs.readdirSync(kok, { recursive: true }) as string[]) {
    const yol = path.join(kok, ad);
    const bilgi = fs.lstatSync(yol);
    if (bilgi.isDirectory()) sonuc.push(`${ad}/`);
    else sonuc.push(`${ad} ${bilgi.size} ${crypto.createHash('sha256').update(fs.readFileSync(yol)).digest('hex')}`);
  }
  return sonuc.sort();
}

// Y8-5 kartı GN-14 (G7, L-10): kümenin PG_VERSION'u programın ana sürümü değilse PostgreSQL başlatılmaz ve veri kökünde
// hiçbir dosya değişmez. Günlük bu testte kökün DIŞINA yazılır ki kök bayt bayt karşılaştırılabilsin.
describe('arkaUcuBaslat — küme sürümü (tohumsuz kök)', () => {
  const kok = kokAc('kume');
  const gunlukKoku = kokAc('kume-gunluk');

  afterAll(() => {
    kokSil(kok);
    kokSil(gunlukKoku);
  });

  it('GN-14 — PG_VERSION 16: KumeSurumuHatasi, PostgreSQL başlamaz, kök bayt bayt aynı; 17 geri yazılınca açılır', async () => {
    const yollar = await yollarAl(kok);
    yollar.gunlukDizini = path.join(gunlukKoku, 'gunluk');
    await (await baslat(yollar)).durdur();
    const surumDosyasi = path.join(yollar.pgKumesi, 'PG_VERSION');
    expect(fs.readFileSync(surumDosyasi, 'utf8').trim()).toBe('17');

    fs.writeFileSync(surumDosyasi, '16\n');
    const once = kokDokumu(kok);
    const gunlukOncesi = gunlukOlaylari(gunlukKoku).length;
    await expect(baslat(yollar)).rejects.toMatchObject({ name: 'KumeSurumuHatasi', kume: 16, program: 17 });
    expect(fs.existsSync(path.join(yollar.pgKumesi, 'postmaster.pid'))).toBe(false);
    expect(await portAcikMi(yollar.portlar.pg)).toBe(false);
    expect(kokDokumu(kok)).toEqual(once);

    const yeni = gunlukOlaylari(gunlukKoku).slice(gunlukOncesi);
    expect(yeni.find((s) => s.o === 'kume-surumu-uyusmuyor')?.a).toEqual({ kume: 16, program: 17 });
    expect(yeni.find((s) => s.o === 'arka-uc-hatasi')?.a).toEqual({ asama: 'kume-surumu', ad: 'KumeSurumuHatasi' });
    expect(yeni.map((s) => s.o)).not.toContain('arka-uc-hazir');

    fs.writeFileSync(surumDosyasi, '17\n');
    const arkaUc = await baslat(yollar);
    try {
      expect(arkaUc.kurulum).toBe('mevcut');
    } finally {
      await arkaUc.durdur();
    }
  }, SURE);
});

// Y6-5 kartı A5, G5: tek uçuşlu ilk kurulum ve yenilenen oturum yöneticisi.
describe('arkaUcuBaslat — ilk kurulum (tohumsuz kök)', () => {
  const kok = kokAc('ilk');
  let arkaUc: ArkaUc | undefined;
  let kullaniciKimligi: string | undefined;

  beforeAll(async () => {
    arkaUc = await baslat(await yollarAl(kok));
  }, SURE);

  afterAll(async () => {
    await arkaUc?.durdur();
    kokSil(kok);
  }, SURE);

  it('kurulumdan önce kurulumGerekliMi() true, oturumAl() null', () => {
    expect(arkaUc?.kurulumGerekliMi()).toBe(true);
    expect(arkaUc?.oturumAl()).toBeNull();
  });

  // Y6-6 kartı A10: ilk kurulum ağ geçidinden geçmez; kilit açık değilken (parola-yok) de çalışır.
  it('kilit açık değilken (parola-yok) ağ geçidi gecit-kilitli verir; ilk kurulum yolu bundan etkilenmez', async () => {
    const a = arkaUc as ArkaUc;
    expect(a.kilit.durum()).toBe('parola-yok');
    expect(await restKodu(a, undefined)).toEqual({ durum: 401, kod: 'gecit-kilitli' });
  });

  it('aynı anda iki ilkKurulum: biri tamam, öbürü zaten-kurulu; sonra oturum dolu ve ağ geçidi üzerinden tek okul okunur', async () => {
    const a = arkaUc as ArkaUc;
    const sonuclar = await Promise.all([a.ilkKurulum(kurulumGirdisi()), a.ilkKurulum(kurulumGirdisi())]);
    expect(sonuclar).toContainEqual({ tamam: true });
    expect(sonuclar).toContainEqual({ tamam: false, hata: 'zaten-kurulu' });
    // Tek uçuş: ikinci kurulum birincisi bittikten sonra başlar (olaylar iç içe geçmez).
    expect(gunlukOlaylari(kok).map((s) => s.o).filter((o) => o.startsWith('ilk-kurulum-'))).toEqual([
      'ilk-kurulum-basladi',
      'ilk-kurulum-tamam',
      'ilk-kurulum-basladi',
      'ilk-kurulum-hatasi',
    ]);

    expect(a.kurulumGerekliMi()).toBe(false);
    // Y6-6: kurulum parola belirlemez; oturum parola onayından sonra verilir.
    expect(a.kilit.durum()).toBe('parola-yok');
    expect(a.oturumAl()).toBeNull();
    await parolaBelirle(a);
    const oturum = a.oturumAl();
    expect(oturum?.user.id).toMatch(/^[0-9a-f-]{36}$/);
    kullaniciKimligi = oturum?.user.id;

    const { data, error, count } = await istemciAl(a, true).from('organizations').select('name', { count: 'exact' });
    expect(error).toBeNull();
    expect(count).toBe(1);
    expect(data).toEqual([{ name: OKUL_ADI }]);
    const uyelik = await istemciAl(a, true).from('organization_members').select('role, user_id');
    expect(uyelik.data).toEqual([{ role: 'owner', user_id: kullaniciKimligi }]);
  }, SURE);

  it('kurulumdan sonra yeni çağrı zaten-kurulu; oturum (yenileme belirteci) değişmez', async () => {
    const a = arkaUc as ArkaUc;
    const onceki = a.oturumAl();
    expect(await a.ilkKurulum(kurulumGirdisi())).toEqual({ tamam: false, hata: 'zaten-kurulu' });
    expect(a.oturumAl()?.refresh_token).toBe(onceki?.refresh_token);
  }, SURE);

  it('ağ geçidinin /auth/v1/token yenilemesi yeni yöneticiyle çalışır', async () => {
    const a = arkaUc as ArkaUc;
    const yanit = await fetch(`${a.baglanti.adres}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: a.baglanti.anonAnahtar, 'content-type': 'application/json', origin: KOKEN },
      body: JSON.stringify({ refresh_token: a.oturumAl()?.refresh_token }),
    });
    expect(yanit.status).toBe(200);
    expect(((await yanit.json()) as { user?: { id?: string } }).user?.id).toBe(kullaniciKimligi);
  });

  it('durdur() sonrası ilkKurulum bilinmeyen', async () => {
    const a = arkaUc as ArkaUc;
    await a.durdur();
    expect(await a.ilkKurulum(kurulumGirdisi())).toEqual({ tamam: false, hata: 'bilinmeyen' });
  }, SURE);

  it('yeniden başlatılan arka uçta kurulumGerekliMi() false ve AYNI kullanıcı', async () => {
    arkaUc = await baslat(await yollarAl(kok));
    expect(arkaUc.kurulum).toBe('mevcut');
    expect(arkaUc.kurulumGerekliMi()).toBe(false);
    expect(arkaUc.oturumAl()).toBeNull();
    expect(await arkaUc.kilit.ac(PAROLA)).toEqual({ tamam: true });
    expect(arkaUc.oturumAl()?.user.id).toBe(kullaniciKimligi);
    await arkaUc.durdur();
  }, SURE);

  it('günlük dosyasında okul adı, şehir ve eyJ geçmez; ilk-kurulum-tamam olayı var', () => {
    const metin = gunlukMetni(kok);
    for (const deger of [OKUL_ADI, SEHIR, 'Minikler', YONETICI_ADI]) {
      expect(metin.includes(deger), 'kişisel değer').toBe(false);
      expect(metin.includes(JSON.stringify(deger).slice(1, -1)), 'kişisel değer (kaçışlı)').toBe(false);
    }
    expect(metin.includes('eyJ')).toBe(false);
    const olaylar = gunlukOlaylari(kok).map((s) => s.o);
    expect(olaylar.filter((o) => o === 'ilk-kurulum-tamam')).toHaveLength(1);
    expect(olaylar).toContain('ilk-kurulum-basladi');
  });
});

// Y7-6 kartı A7, P4-2, P4-3: oturum sonu yardımcısı (ilkadim-nobetci.exe, ön koşul `npm run nobetci-derle`) arka uçla
// açılır ve kapanır. Oturum sonu sorusu oturum kapatılmadan, yalnız oturumSonuSorusuGonder ile ve yalnız arka ucun
// başlattığı yardımcının penceresine gider.
function kumeDurumu(yollar: Yollar): string {
  const sonuc = spawnSync(path.join(yollar.pgKoku, 'bin', 'pg_controldata.exe'), ['-D', yollar.pgKumesi], {
    encoding: 'latin1',
    timeout: 30_000,
    windowsHide: true,
  });
  const eslesme = /Database cluster state:\s*([^\r\n]+)/.exec(String(sonuc.stdout));
  if (sonuc.status !== 0 || eslesme === null) throw new Error(`pg_controldata okunamadı (çıkış ${sonuc.status})`);
  return eslesme[1].trim();
}

describe('arkaUcuBaslat — oturum sonu yardımcısı (tohumsuz kök)', () => {
  const kok = kokAc('nobetci');

  afterAll(() => kokSil(kok));

  it('arka uç açıkken oturum sonu sorusu: küme temiz durur (shut down); sonra durdur() hatasız biter ve yardımcı kalmaz', async () => {
    const yollar = await yollarAl(kok);
    const bastan = gunlukOlaylari(kok).length;
    const arkaUc = await baslat(yollar);
    let kimlik: SurecKimligi | undefined;
    try {
      const basladi = gunlukOlaylari(kok)
        .slice(bastan)
        .filter((s) => s.o === 'nobetci-basladi');
      expect(basladi).toHaveLength(1);
      const pid = basladi[0].a?.pid as number;
      kimlik = await surecKimligi(pid);
      expect(kumeDurumu(yollar)).toBe('in production');
      const pgLog = path.join(yollar.gunlukDizini, 'pg.log');
      const oncekiBoyut = fs.statSync(pgLog).size;

      const { yanit } = await oturumSonuSorusuGonder(pid);
      expect(yanit).not.toBe(0);

      // Yardımcı yanıtı en çok 4 sn tutar (tasarım). Yavaş makinede kapanış daha uzun sürebilir: test kapanışın
      // bittiğini gözler (postmaster.pid kalkar), öyle ölçer.
      const son = Date.now() + 60_000;
      while (fs.existsSync(path.join(yollar.pgKumesi, 'postmaster.pid'))) {
        if (Date.now() > son) throw new Error('küme 60 saniyede durmadı (postmaster.pid duruyor)');
        await new Promise((c) => setTimeout(c, 100));
      }
      expect(kumeDurumu(yollar)).toBe('shut down');
      expect(fs.existsSync(path.join(yollar.pgKumesi, 'postmaster.pid'))).toBe(false);
      const yeni = fs.readFileSync(pgLog).subarray(oncekiBoyut).toString('utf8');
      expect(yeni).toContain('received fast shutdown request');
      expect(yeni).toContain('database system is shut down');
    } finally {
      await expect(arkaUc.durdur()).resolves.toBeUndefined();
    }
    expect(await kimlikCanliMi(kimlik as SurecKimligi)).toBe(false);
    const olaylar = gunlukOlaylari(kok)
      .slice(bastan)
      .map((s) => s.o);
    expect(olaylar).toContain('arka-uc-durdu');
    expect(olaylar).not.toContain('arka-uc-durdurma-hatasi');
    expect(olaylar).not.toContain('nobetci-cikti');
  }, SURE);

  it('yardımcı veritabanından önce başlar (ilk göç ilerlemesinden ve arka-uc-hazir satırından önce), durdur() içinde PostgreSQL durduktan sonra durur', async () => {
    const yollar = await yollarAl(kok);
    const bastan = gunlukOlaylari(kok).length;
    // Her göç ilerlemesi anında günlükte yardımcının başladığı yazılı mı?
    const ilerlemede: boolean[] = [];
    const arkaUc = await baslat(yollar, {
      ilerleme: () => {
        ilerlemede.push(gunlukOlaylari(kok).slice(bastan).some((s) => s.o === 'nobetci-basladi'));
      },
    });
    let kimlik: SurecKimligi | undefined;
    const oncekiDurdurma = nobetciDurdurmalari.length;
    try {
      const olaylar = gunlukOlaylari(kok).slice(bastan);
      const sira = olaylar.map((s) => s.o);
      expect(sira.indexOf('nobetci-basladi')).toBeGreaterThan(-1);
      expect(sira.indexOf('nobetci-basladi')).toBeLessThan(sira.indexOf('arka-uc-hazir'));
      expect(ilerlemede.length).toBeGreaterThan(0);
      expect(ilerlemede[0]).toBe(true);
      kimlik = await surecKimligi(olaylar.find((s) => s.o === 'nobetci-basladi')?.a?.pid as number);
      expect(await kimlikCanliMi(kimlik)).toBe(true);
      expect(fs.existsSync(path.join(yollar.pgKumesi, 'postmaster.pid'))).toBe(true);
    } finally {
      await arkaUc.durdur();
    }
    // Yardımcının durdurucusu çağrıldığında PostgreSQL çoktan durmuştu.
    expect(nobetciDurdurmalari.slice(oncekiDurdurma)).toEqual([{ kume: yollar.pgKumesi, pgPidVar: false }]);
    expect(await kimlikCanliMi(kimlik as SurecKimligi)).toBe(false);
  }, SURE);
});

// Y8-2 kartı A5, P4 (YY-6): yedek kilitliyken de alınır; durdur() süren yedeği bekler. Açılışın ilk adımı yarım kalan
// geri yüklemeyi tamamlar ya da artığını siler (G15); hazır işareti okunamıyorsa açılış yine tamamlanır ve eski veri
// kenara alınır (Y8-4 kartı G10). Geri yüklemeden sonraki ilk açılış: ilk yedek ve `backup.restored` (Y8-4 G11, G12).
describe('arkaUcuBaslat — yedek (tohumsuz kök)', () => {
  const kok = kokAc('yedek');

  afterAll(() => {
    kokSil(kok);
  });

  // Yerel yedek klasöründeki en yeni yedek (ad zamanı taşır; aynı saniyede +1 sn kaydırılır).
  function sonYedek(yollar: Yollar): string {
    const adlar = fs.readdirSync(yollar.yedeklerDizini).filter((ad) => ad.endsWith('.ilkyedek')).sort();
    const son = adlar.at(-1);
    if (son === undefined) throw new Error('yedek yok');
    return path.join(yollar.yedeklerDizini, son);
  }

  // Süre iddiası yedeğin bırakılmasını ölçer: `durdur()` çağrısından süren yedeğin sözünün sonuçlanmasına dek. Arka ucun
  // tamamının duruşu (PostgREST, PostgreSQL, nöbetçi) makinenin yüküne bağlıdır ve burada ölçülmez (Y8-7 kartı P3,
  // K-Y8-29); duruş süresini sanal makine turunun K-5 ve K-9 senaryoları ölçer.
  it('YY-6, YG-7 — kilitliyken yedek alınır; durdur() süren yedeği 3 saniyede bırakır, .yazim kalmaz; sonra portlar kapalı, küme durmuş, yedek alınmaz', async () => {
    const yollar = await yollarAl(kok);
    const bastan = gunlukOlaylari(kok).length;
    const a = await baslat(yollar);
    let durduruldu = false;
    let birakilma: number | undefined;
    let iki: Promise<unknown> | undefined;
    // 200 MB'lık kayıtsız dosya: yedeğin dosya adımı bu dosyayı okurken durdurulur.
    const kimlik = crypto.randomUUID();
    const buyukDizin = path.join(yollar.dosyalarDizini, 'documents', kimlik.slice(0, 2));
    try {
      await parolaBelirle(a);
      expect(a.kilitle()).toBe(true);
      expect(a.kilit.durum()).toBe('kilitli');
      expect(await a.yedek.al('elle')).toEqual({ tamam: true, kopya: 'klasor-secilmedi' });
      expect((await yedekBasligiOku(sonYedek(yollar))).program).toBe('bilinmiyor');

      fs.mkdirSync(buyukDizin, { recursive: true });
      fs.writeFileSync(path.join(buyukDizin, kimlik), Buffer.alloc(200 * 1024 * 1024, 7));
      iki = a.yedek.al('elle');
      const son = Date.now() + 60_000;
      while (a.yedek.durum().suren !== 'dosyalar') {
        if (Date.now() > son) throw new Error('yedek dosya adımına gelmedi');
        await new Promise((c) => setTimeout(c, 5));
      }
      const baslangic = performance.now();
      const birakildi = iki.then(() => performance.now() - baslangic);
      await a.durdur();
      birakilma = await birakildi;
      durduruldu = true;
    } finally {
      if (!durduruldu) await a.durdur();
      fs.rmSync(buyukDizin, { recursive: true, force: true });
    }
    expect(birakilma ?? Number.POSITIVE_INFINITY).toBeLessThan(3_000);
    expect(await iki).toEqual({ tamam: false, hata: 'iptal' });
    expect(fs.readdirSync(yollar.yedeklerDizini).filter((ad) => ad.endsWith('.yazim'))).toEqual([]);
    for (const port of [yollar.gecitPortu, yollar.portlar.postgrest, yollar.portlar.pg]) {
      expect(await portAcikMi(port)).toBe(false);
    }
    expect(fs.existsSync(path.join(yollar.pgKumesi, 'postmaster.pid'))).toBe(false);
    const sayi = fs.readdirSync(yollar.yedeklerDizini).length;
    expect(await a.yedek.al('elle')).toEqual({ tamam: false, hata: 'bilinmeyen' });
    expect(fs.readdirSync(yollar.yedeklerDizini)).toHaveLength(sayi);
    const sira = gunlukOlaylari(kok)
      .slice(bastan)
      .map((s) => s.o)
      .filter((o) => o === 'yedek-alindi' || o === 'arka-uc-durdu');
    expect(sira).toEqual(['yedek-alindi', 'arka-uc-durdu']);
  }, SURE);

  it('YY-6 — sürüm verilirse yedek başlığına yazılır; açılışta hazır işaretsiz geri yükleme artığı silinir', async () => {
    const yollar = await yollarAl(kok);
    const artik = path.join(kok, 'geri-yukleme', 'yeni', 'dosyalar');
    fs.mkdirSync(artik, { recursive: true });
    fs.writeFileSync(path.join(artik, 'yarim'), 'x');
    const a = await arkaUcuBaslat({
      yollar,
      depo,
      anahtarKaliciMi: () => true,
      gunluk: gunlukAc({ dizin: yollar.gunlukDizini }),
      efDizini,
      izinliKoken: KOKEN,
      yoneticiAdi: YONETICI_ADI,
      diskOkuyucu,
      surum: '1.2.3-deneme',
    });
    try {
      expect(fs.existsSync(path.join(kok, 'geri-yukleme'))).toBe(false);
      expect(gunlukOlaylari(kok).map((s) => s.o)).toContain('geri-yukleme-artigi-silindi');
      expect((await a.yedek.al('elle')).tamam).toBe(true);
      expect((await yedekBasligiOku(sonYedek(yollar))).program).toBe('1.2.3-deneme');
    } finally {
      await a.durdur();
    }
  }, SURE);

  // Y8-4 kartı G10 bu iddiayı değiştirdi: okunamayan işaret açılışı düşürmez; kökteki veri aynı kalır, `eski` silinmez,
  // kenara alınır. İşaret okunamadığı için `backup.restored` kaydı da yazılmaz.
  it('YY-6, GY-12 — hazır işareti okunamıyorsa açılış tamamlanır: kökteki veri aynı, eski veri kenara alınır', async () => {
    const yollar = await yollarAl(kok);
    const klasor = path.join(kok, 'geri-yukleme');
    fs.mkdirSync(path.join(klasor, 'eski'), { recursive: true });
    fs.writeFileSync(path.join(klasor, 'eski', 'kilit.json'), 'asıl eski');
    fs.writeFileSync(path.join(klasor, 'hazir.json'), '{bozuk');
    const kilitOnce = fs.readFileSync(yollar.kilitDosyasi);
    const bastan = gunlukOlaylari(kok).length;
    const a = await baslat(yollar);
    try {
      expect(await yedekKayitlari(yollar, 'backup.restored')).toEqual([]);
    } finally {
      await a.durdur();
    }
    expect(fs.existsSync(klasor)).toBe(false);
    const kenar = fs.readdirSync(yollar.kenaraAlinanDizini);
    expect(kenar).toHaveLength(1);
    expect(fs.readFileSync(path.join(yollar.kenaraAlinanDizini, kenar[0], 'kilit.json'), 'utf8')).toBe('asıl eski');
    expect(fs.readFileSync(yollar.kilitDosyasi).equals(kilitOnce)).toBe(true);
    const olaylar = gunlukOlaylari(kok).slice(bastan).map((s) => s.o);
    expect(olaylar).toContain('geri-yukleme-isareti-okunamadi');
    expect(olaylar).not.toContain('arka-uc-hatasi');
    fs.rmSync(yollar.kenaraAlinanDizini, { recursive: true, force: true });
  }, SURE);

  // Çalışan kümedeki yedek kayıtlarının farkı.
  async function yedekKayitlari(yollar: Yollar, eylem: string): Promise<string[]> {
    const { sirlar } = await sirlariYukleVeyaUret({
      dosya: yollar.sirDosyasi,
      depo,
      kurulumTamamMi: true,
      anahtarKaliciMi: () => true,
    });
    const { cikisKodu, stdout } = await postgresDenetcisi({ yollar, sirlar }).psql(
      `select row_to_json(k)::text from public.audit_log k where action = '${eylem}';`,
    );
    expect(cikisKodu).toBe(0);
    return stdout.split(/\r?\n/).filter((s) => s !== '');
  }

  // Bu açılışın ilk yedek turunun sonucu.
  async function ilkTur(yollar: Yollar, bastan: number): Promise<unknown> {
    const son = Date.now() + 60_000;
    for (;;) {
      const satir = gunlukOlaylari(yollar.veriKoku)
        .slice(bastan)
        .find((s) => s.o === 'yedek-turu' && s.a?.ilk === true);
      if (satir !== undefined) return satir.a?.durum;
      if (Date.now() > son) throw new Error('ilk yedek turu gelmedi');
      await new Promise((c) => setTimeout(c, 50));
    }
  }

  function geriYukleCagir(yollar: Yollar, dosya: string, anahtar: GeriYukleAnahtari): ReturnType<typeof geriYukle> {
    return geriYukle({
      yollar,
      depo,
      anahtarKaliciMi: () => true,
      gunluk: gunlukAc({ dizin: yollar.gunlukDizini }),
      dosya,
      anahtar,
      eskiyiSakla: false,
    });
  }

  it('GY-15, GY-18 — geri yüklemeden sonraki ilk açılış yedek alır, tek backup.restored yazar; ikinci açılışta ve önceki veriye dönüşte yazmaz', async () => {
    const yollar = await yollarAl(kok);
    const hedef = kokAc('geri-klasor');
    const yeniKok = kokAc('geri-yeni');
    try {
      // Kayıt organizations satırına bağlıdır: önce ilk kurulum, sonra klasör ve yedek.
      let a = await baslat(yollar);
      try {
        expect((await a.ilkKurulum(kurulumGirdisi())).tamam).toBe(true);
        expect(await a.yedek.klasorSec(hedef)).toEqual({ durum: 'secildi' });
        expect((await a.yedek.al('elle')).tamam).toBe(true);
      } finally {
        await a.durdur();
      }
      const dosya = sonYedek(yollar);
      const { tarih, kurulum } = await yedekBasligiOku(dosya);
      // Sonraki açılışların yedekleri bu dosyayı saklama dışına iter; yeni bilgisayar kopyadan kurulur.
      const tasinan = path.join(yeniKok, path.basename(dosya));
      fs.copyFileSync(dosya, tasinan);

      // Yarıda kalmayan geri yükleme: ayar işaretten önce güncellenmiştir.
      expect(await geriYukleCagir(yollar, dosya, { tur: 'bu-bilgisayar' })).toEqual({ tamam: true });
      const ayar = JSON.parse(fs.readFileSync(yollar.yedekAyari, 'utf8')) as {
        hedef: string | null;
        kurulumlar: string[];
        sonYedek: { iz: { islem: string | null } } | null;
      };
      expect(ayar.hedef).toBe(path.resolve(hedef));
      expect(ayar.kurulumlar).toContain(kurulum);
      expect(ayar.sonYedek?.iz.islem).toBeNull();

      const yedekSayisi = (): number => fs.readdirSync(yollar.yedeklerDizini).length;
      const once = new Set(fs.readdirSync(yollar.yedeklerDizini));
      let bastan = gunlukOlaylari(kok).length;
      a = await baslat(yollar);
      try {
        expect(await ilkTur(yollar, bastan)).toBe('yedek');
        expect(fs.readdirSync(yollar.yedeklerDizini).filter((ad) => !once.has(ad))).toHaveLength(1);
        const kayitlar = await yedekKayitlari(yollar, 'backup.restored');
        expect(kayitlar).toHaveLength(1);
        const kayit = JSON.parse(kayitlar[0]) as { diff: unknown; actor_id: unknown; entity_type: unknown };
        expect(kayit.diff).toEqual({ tarih });
        expect(kayit).toMatchObject({ actor_id: null, entity_type: 'backup' });
        for (const yasak of [path.basename(dosya), kok, JSON.stringify(kok).slice(1, -1), hedef]) {
          expect(kayitlar[0].includes(yasak)).toBe(false);
        }
      } finally {
        await a.durdur();
      }
      expect(fs.existsSync(path.join(kok, 'geri-yukleme'))).toBe(false);

      // İkinci açılış: kayıt yinelenmez.
      bastan = gunlukOlaylari(kok).length;
      a = await baslat(yollar);
      try {
        await ilkTur(yollar, bastan);
        expect(await yedekKayitlari(yollar, 'backup.restored')).toHaveLength(1);
      } finally {
        await a.durdur();
      }

      // Önceki veriye dönüş: yeni kayıt yok (bir önceki geri yüklemenin kaydı önceki verinin içindedir).
      expect(await geriYukleCagir(yollar, sonYedek(yollar), { tur: 'bu-bilgisayar' })).toEqual({ tamam: true });
      expect(await oncekiVeriyeDon({ yollar, gunluk: gunlukAc({ dizin: yollar.gunlukDizini }) })).toBe(true);
      bastan = gunlukOlaylari(kok).length;
      a = await baslat(yollar);
      try {
        await ilkTur(yollar, bastan);
        expect(await yedekKayitlari(yollar, 'backup.restored')).toHaveLength(1);
        expect(yedekSayisi()).toBeGreaterThan(0);
      } finally {
        await a.durdur();
      }

      // Yeni bilgisayar: yedek.json yoktur; klasör sorulur ve seçilmeden klasöre hiçbir şey yazılmaz.
      const klasorIcerigi = fs.readdirSync(hedef).sort();
      const yeni = await yollarAl(yeniKok);
      expect(await geriYukleCagir(yeni, tasinan, { tur: 'parola', sir: PAROLA })).toEqual({ tamam: true });
      a = await baslat(yeni);
      try {
        expect(await ilkTur(yeni, 0)).toBe('yedek');
        expect(a.yedek.klasorSorulacakMi()).toBe(true);
        expect(a.yedek.durum().hedef).toBeNull();
        expect(await yedekKayitlari(yeni, 'backup.restored')).toHaveLength(1);
      } finally {
        await a.durdur();
      }
      expect(fs.readdirSync(hedef).sort()).toEqual(klasorIcerigi);
    } finally {
      kokSil(hedef);
      kokSil(yeniKok);
    }
  }, SURE * 2);
});

// Y8-3 kartı G9: migration öncesi `goc` yedeği. Gerçek şema; migration klasörü kökün yanında bir kopyadır, deneme
// migration'ları ona eklenir (damgaları gerçek klasördeki her damgadan büyük).
describe('arkaUcuBaslat — göç yedeği (tohumlu kök)', () => {
  const kok = kokAc('goc');
  const gocKopyasi = kokAc('goc-klasor');
  const BIR = '20991231000001_yg9_bir.sql';
  const IKI = '20991231000002_yg9_iki.sql';
  let yollar: Yollar;

  afterAll(() => {
    kokSil(kok);
    kokSil(gocKopyasi);
  });

  const gocYedekleri = (): string[] =>
    fs.existsSync(yollar.yedeklerDizini)
      ? fs.readdirSync(yollar.yedeklerDizini).filter((ad) => ad.endsWith('-goc.ilkyedek')).sort()
      : [];

  async function kapaliSorgula(metin: string): Promise<string> {
    const { sirlar } = await sirlariYukleVeyaUret({
      dosya: yollar.sirDosyasi,
      depo,
      kurulumTamamMi: true,
      anahtarKaliciMi: () => true,
    });
    const pg = postgresDenetcisi({ yollar, sirlar });
    await pg.baslat();
    try {
      const sonuc = await pg.psql(metin);
      expect(sonuc.cikisKodu, sonuc.stderr).toBe(0);
      return sonuc.stdout.trim().split(/\r?\n/).join(' ');
    } finally {
      await pg.durdur();
    }
  }

  const GOC_KAYITLARI =
    "select count(*) from public.audit_log where action = 'backup.created' and diff ->> 'neden' = 'goc';";

  // Göç yedeğinin kaydı açılıştan sonra, yedeğin ilk turundan önce yazılır: son açılışın ilk tur satırı beklenir.
  async function ilkTuruBekle(): Promise<void> {
    const son = Date.now() + 60_000;
    for (;;) {
      const satirlar = gunlukOlaylari(kok);
      const hazir = satirlar.map((s) => s.o).lastIndexOf('arka-uc-hazir');
      if (satirlar.slice(hazir + 1).some((s) => s.o === 'yedek-turu' && s.a?.ilk === true)) return;
      if (Date.now() > son) throw new Error('ilk yedek turu gelmedi');
      await new Promise((c) => setTimeout(c, 100));
    }
  }

  it('YG-9 — bekleyen migration varken goc yedeği alınır (başlıkta eski sürüm, eski program geri yükler); yedek alınamazsa migration koşmaz; düşen migration üç açılışta tek yedek', async () => {
    const gercek = path.join(DEPO_KOKU, 'supabase', 'migrations');
    for (const ad of fs.readdirSync(gercek)) {
      if (ad.endsWith('.sql')) fs.copyFileSync(path.join(gercek, ad), path.join(gocKopyasi, ad));
    }
    yollar = { ...(await yollarAl(kok)), gocDizini: gocKopyasi };
    const eskiSurum = sonGocSurumu(yollar);

    // Yeni kurulum: göç yedeği alınmaz.
    let a = await baslat(yollar, { tohum: true });
    await parolaBelirle(a);
    await a.durdur();
    expect(gocYedekleri()).toEqual([]);

    // Bekleyen bir migration: önce goc yedeği, sonra migration; kayıt açılıştan sonra yazılır.
    fs.writeFileSync(path.join(gocKopyasi, BIR), 'create table public.yg9_bir (id integer primary key);\n');
    a = await baslat(yollar);
    try {
      expect(gocYedekleri()).toHaveLength(1);
      const dosya = path.join(yollar.yedeklerDizini, gocYedekleri()[0]);
      expect(await yedekBasligiOku(dosya)).toMatchObject({ neden: 'goc', goc: eskiSurum });
      await ilkTuruBekle();
      const ayar = JSON.parse(fs.readFileSync(yollar.yedekAyari, 'utf8')) as { goc: unknown };
      expect(ayar.goc).toBeNull();
      const eski = await yollarAl(kokAc('goc-eski-program'));
      try {
        const sonuc = await geriYukle({
          yollar: eski,
          depo,
          anahtarKaliciMi: () => true,
          gunluk: gunlukAc({ dizin: eski.gunlukDizini }),
          dosya,
          anahtar: { tur: 'parola', sir: PAROLA },
          eskiyiSakla: false,
        });
        expect(sonuc).toEqual({ tamam: true });
      } finally {
        kokSil(eski.veriKoku);
      }
    } finally {
      await a.durdur();
    }
    expect(await kapaliSorgula(`select to_regclass('public.yg9_bir') is not null; ${GOC_KAYITLARI}`)).toBe('t 1');

    // Yedek alınamaz (yerel yedek klasörünün yerinde dosya): açılış GocYedegiHatasi ile düşer, migration koşmaz.
    fs.writeFileSync(path.join(gocKopyasi, IKI), 'create table public.yg9_iki (id integer primary key);\n');
    const kenar = `${yollar.yedeklerDizini}-kenar`;
    fs.renameSync(yollar.yedeklerDizini, kenar);
    fs.writeFileSync(yollar.yedeklerDizini, 'yer tutucu');
    try {
      await expect(baslat(yollar)).rejects.toMatchObject({ name: 'GocYedegiHatasi' });
    } finally {
      fs.rmSync(yollar.yedeklerDizini, { force: true });
      fs.renameSync(kenar, yollar.yedeklerDizini);
    }
    expect(await kapaliSorgula("select to_regclass('public.yg9_iki') is null;")).toBe('t');

    // Düşen migration: üç açılışta tek goc yedeği; düzelince yeni yedek alınmaz, kayıt bir kez yazılır.
    fs.writeFileSync(path.join(gocKopyasi, IKI), 'select * from public.yg9_olmayan_tablo;\n');
    for (let i = 0; i < 3; i += 1) {
      const hata = await baslat(yollar).then(
        () => null,
        (h: unknown) => h,
      );
      expect((hata as Error | null)?.name, String(i)).toBe('GocHatasi');
    }
    expect(gocYedekleri()).toHaveLength(2);
    fs.writeFileSync(path.join(gocKopyasi, IKI), 'create table public.yg9_iki (id integer primary key);\n');
    a = await baslat(yollar);
    try {
      await ilkTuruBekle();
    } finally {
      await a.durdur();
    }
    expect(gocYedekleri()).toHaveLength(2);
    expect((JSON.parse(fs.readFileSync(yollar.yedekAyari, 'utf8')) as { goc: unknown }).goc).toBeNull();
    expect(await kapaliSorgula(`select to_regclass('public.yg9_iki') is not null; ${GOC_KAYITLARI}`)).toBe('t 2');
  }, SURE * 3);

  it('YG-9 — parola yokken goc yedeği alınmaz, migration koşar', async () => {
    const parolasiz = kokAc('goc-parolasiz');
    const gocDizini = kokAc('goc-parolasiz-klasor');
    try {
      for (const ad of fs.readdirSync(gocKopyasi)) {
        if (ad.endsWith('.sql') && ad !== BIR && ad !== IKI) fs.copyFileSync(path.join(gocKopyasi, ad), path.join(gocDizini, ad));
      }
      const y = { ...(await yollarAl(parolasiz)), gocDizini };
      await (await baslat(y)).durdur();
      fs.writeFileSync(path.join(gocDizini, BIR), 'create table public.yg9_bir (id integer primary key);\n');
      const bastan = gunlukOlaylari(parolasiz).length;
      await (await baslat(y)).durdur();
      expect(fs.existsSync(y.yedeklerDizini)).toBe(false);
      const goc = gunlukOlaylari(parolasiz)
        .slice(bastan)
        .filter((s) => s.o === 'goc-yedegi');
      expect(goc.map((s) => s.a)).toEqual([{ durum: 'atlandi' }]);
    } finally {
      kokSil(parolasiz);
      kokSil(gocDizini);
    }
  }, SURE * 2);
});
