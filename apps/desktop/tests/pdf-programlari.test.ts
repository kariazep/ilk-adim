// PDF programları ve uzun iş (Y7-2 kartı P2; G6, G8, G9): kayıt belgesi, makbuz, kura raporu ve devamsızlık yazısı
// gerçek gömülü yığında (PostgreSQL + PostgREST + ağ geçidi + program kabuğu) üretilir, diske yazılır, imzalı adresten
// okunur ve Türkçe harf eşlemesi denetlenir. Kurulum kalıbı tests/arka-uc.test.ts ile aynıdır: geçici ASCII kök, sahte
// güvenli depo, tohum supabase/seed.sql + pdfFiksturSql(). İmzalı adres, nesne yolu ve kişi adı test çıktısına
// yazılmaz: bu değerler yalnız doğru / yanlış iddiasına girer.
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fontkit from '@pdf-lib/fontkit';
import { createClient } from '@supabase/supabase-js';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { efDerle } from '../arac/ef-derle.ts';
import type { GuvenliDepo } from '../src/ana/guvenli-depo.ts';
import { arkaUcuBaslat, type ArkaUc } from '../src/cekirdek/arka-uc.ts';
import { gunlukAc } from '../src/cekirdek/gunluk.ts';
import { yollariCoz, type Yollar } from '../src/cekirdek/yollar.ts';
import { pdfOzetle, TURKCE_HARFLER, type HarfDurumu, type PdfOzeti } from './yardimci/pdf-denetim.ts';
import { FIKSTUR, FIKSTUR_ADLARI, FIKSTUR_SOYADLARI, FIKSTUR_VELISI, pdfFiksturSql } from './yardimci/pdf-fikstur.ts';

const MASAUSTU_KOKU = path.resolve(import.meta.dirname, '..');
const DEPO_KOKU = path.resolve(MASAUSTU_KOKU, '..', '..');
const SURE = 240_000;
const TIKANMA_ESIGI_MS = 250;
const OKUMA_ESIGI_MS = 1_000;

const hepsi = (durum: HarfDurumu): PdfOzeti['turkce'] =>
  Object.fromEntries(TURKCE_HARFLER.map((harf) => [harf, durum])) as PdfOzeti['turkce'];

describe('pdfOzetle', () => {
  // Programların gömdüğü Inter verisi. Yol değişkenden verilir: `supabase/functions` bu paketin tür denetimi dışındadır.
  const interYolu = path.join(DEPO_KOKU, 'supabase', 'functions', '_shared', 'inter-base64.ts');

  // Yazı tipi alt kümelenir: eşleme yalnız metinde geçen harfleri taşır, yani sonuç metne bağlıdır.
  async function interPdf(metin: string): Promise<Uint8Array> {
    const { INTER_REGULAR_BASE64 } = (await import(pathToFileURL(interYolu).href)) as { INTER_REGULAR_BASE64: string };
    const belge = await PDFDocument.create();
    belge.registerFontkit(fontkit);
    const yaziTipi = await belge.embedFont(Buffer.from(INTER_REGULAR_BASE64, 'base64'), { subset: true });
    belge.addPage([300, 400]).drawText(metin, { x: 20, y: 200, size: 12, font: yaziTipi });
    belge.addPage([100, 100]);
    return belge.save();
  }

  it('P-1 — gömülü yazı tipiyle Türkçe metin: yedi harf var; sayfa sayısı ve ilk sayfanın ölçüsü doğru', async () => {
    expect(await pdfOzetle(await interPdf(TURKCE_HARFLER.join(' ')))).toEqual({
      sayfa: 2,
      genislik: 300,
      yukseklik: 400,
      turkce: hepsi('var'),
    });
  });

  it('P-1 — olumsuz denetim: gömülü yazı tipiyle yalnız ğ yazılınca öbür altısı yok', async () => {
    expect((await pdfOzetle(await interPdf('abc ğ'))).turkce).toEqual({ ...hepsi('yok'), ğ: 'var' });
  });

  it('P-1 — olumsuz denetim: standart yazı tipiyle abc yazan PDF’te yedi harf yok', async () => {
    const belge = await PDFDocument.create();
    const yaziTipi = await belge.embedFont(StandardFonts.Helvetica);
    belge.addPage().drawText('abc', { x: 20, y: 200, font: yaziTipi });
    expect((await pdfOzetle(await belge.save())).turkce).toEqual(hepsi('yok'));
  });

  it('P-1 — olumsuz denetim: glif numarası 0 olan harf eksik-glif sayılır', async () => {
    const belge = await PDFDocument.create();
    belge.addPage();
    belge.context.register(belge.context.flateStream('2 beginbfchar\n<0000> <011F>\n<0007> <015F>\nendbfchar'));
    expect((await pdfOzetle(await belge.save())).turkce).toEqual({ ...hepsi('yok'), ğ: 'eksik-glif', ş: 'var' });
  });

  it('P-1 — %PDF- ile başlamayan girdide hata', async () => {
    await expect(pdfOzetle(Buffer.from('<html></html>'))).rejects.toThrow('PDF değil');
    await expect(pdfOzetle(new Uint8Array())).rejects.toThrow('PDF değil');
  });
});

// Sahte güvenli depo: "şifreli" veri açık metnin ters çevrilmiş base64'üdür.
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

describe('PDF programları — gerçek arka uç', () => {
  // Veri kökü ve birleşik tohumun klasörü; beforeAll'da açılır (yalnız `pdfOzetle` koşulurken geride klasör kalmasın).
  const geciciler: string[] = [];
  const efDizini = path.join(MASAUSTU_KOKU, '.bin', `ef-pdf-${crypto.randomBytes(6).toString('hex')}`);
  let yollar: Yollar;
  let arkaUc: ArkaUc | undefined;
  let istemci: ReturnType<typeof istemciAl>;
  let cocuk = '';
  let odeme = '';
  let uyari = '';
  const kisiAdlari = new Set<string>([...FIKSTUR_ADLARI, ...FIKSTUR_SOYADLARI, FIKSTUR_VELISI]);
  // Koşu boyunca görülen nesne yolları ve imzalı adres belirteçleri; P-7 günlükte geçmediklerini denetler.
  const gizliler = new Set<string>();

  // Oturumu bellekte tutan supabase-js istemcisi (ağ geçidi üzerinden).
  function istemciAl(a: ArkaUc) {
    const bellek = new Map([['ilkadim-oturum', JSON.stringify(a.oturumAl())]]);
    return createClient(a.baglanti.adres, a.baglanti.anonAnahtar, {
      auth: {
        storageKey: 'ilkadim-oturum',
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

  function basliklar(): Record<string, string> {
    const a = arkaUc as ArkaUc;
    return { apikey: a.baglanti.anonAnahtar, authorization: `Bearer ${a.oturumAl()?.access_token}` };
  }

  async function programCagir(ad: string, govde: object): Promise<{ durum: number; govde: Record<string, unknown> }> {
    const yanit = await fetch(`${(arkaUc as ArkaUc).baglanti.adres}/functions/v1/${ad}`, {
      method: 'POST',
      headers: { ...basliklar(), 'content-type': 'application/json' },
      body: JSON.stringify({ organization_id: FIKSTUR.okul, ...govde }),
    });
    return { durum: yanit.status, govde: (await yanit.json()) as Record<string, unknown> };
  }

  function gunlukMetni(): string {
    const dosya = path.join(yollar.gunlukDizini, 'ilkadim.log');
    return fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
  }

  function belgeSayisi(): number {
    const dizin = path.join(yollar.dosyalarDizini, 'documents');
    if (!fs.existsSync(dizin)) return 0;
    return fs.readdirSync(dizin, { recursive: true, withFileTypes: true }).filter((g) => g.isFile()).length;
  }

  // İmzalı adresi başlıksız okur (varsayılan PDF programının yapacağı gibi); gövdeyi ve başlıkları verir.
  async function adresOku(adres: unknown): Promise<{ bayt: Uint8Array; baslik: Headers }> {
    const belirtec = new URL(String(adres)).searchParams.get('token');
    expect(belirtec === null || belirtec === '', 'belirteçsiz adres').toBe(false);
    gizliler.add(belirtec as string);
    const yanit = await fetch(String(adres));
    expect(yanit.status).toBe(200);
    expect(yanit.headers.get('content-type')).toBe('application/pdf');
    return { bayt: new Uint8Array(await yanit.arrayBuffer()), baslik: yanit.headers };
  }

  async function belgeOku(id: unknown): Promise<PdfOzeti> {
    const imza = await programCagir('document-pdf', { action: 'sign-view', id });
    expect(imza.durum).toBe(200);
    return pdfOzetle((await adresOku((imza.govde.data as { url: string }).url)).bayt);
  }

  beforeAll(async () => {
    const [kok, tohumDizini] = ['ilkadim-pdf-', 'ilkadim-pdf-tohum-'].map((onek) => {
      const dizin = fs.mkdtempSync(path.join(os.tmpdir(), onek));
      geciciler.push(dizin);
      return dizin;
    });
    const paket = JSON.parse(fs.readFileSync(path.join(MASAUSTU_KOKU, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    efDerle({
      kaynakDizini: path.join(DEPO_KOKU, 'supabase', 'functions'),
      hedefDizini: efDizini,
      bagimliliklar: paket.dependencies,
    });
    const tohumDosyasi = path.join(tohumDizini, 'tohum-pdf.sql');
    fs.writeFileSync(tohumDosyasi, fs.readFileSync(path.join(DEPO_KOKU, 'supabase', 'seed.sql'), 'utf8') + pdfFiksturSql());

    yollar = yollariCoz({ paketli: false, kaynakKoku: MASAUSTU_KOKU, ortam: { ILKADIM_VERI: kok } });
    yollar.portlar = { pg: await bosPort(), postgrest: await bosPort() };
    yollar.gecitPortu = await bosPort();
    arkaUc = await arkaUcuBaslat({
      yollar,
      depo: sahteDepo(),
      anahtarKaliciMi: () => true,
      gunluk: gunlukAc({ dizin: yollar.gunlukDizini }),
      efDizini,
      izinliKoken: 'app://ilkadim',
      yoneticiAdi: 'Yönetici',
      tohumDosyasi,
      diskOkuyucu: { kaynak: 'test-kipi', oku: async () => ({ ham: 1, sureMs: 0, hata: null }) },
    });
    // Atılabilir test parolası (her koşuda rastgele; test çıktısına yazılmaz).
    expect((await arkaUc.kilit.parolaHazirla(crypto.randomBytes(12).toString('base64url'))).tamam).toBe(true);
    expect(await arkaUc.kilit.parolaOnayla()).toBe(true);
    istemci = istemciAl(arkaUc);

    // Açılış temizliği (yetimleriTemizle) bitmeden dosya üretilmez: yeni dosya yetim sanılmasın.
    await vi.waitFor(() => expect(gunlukMetni().includes('"dosya-temizlik"')).toBe(true), { timeout: 60_000, interval: 200 });

    const cocuklar = await istemci.from('children').select('id, first_name, last_name').order('first_name');
    const veliler = await istemci.from('guardians').select('full_name');
    const odemeler = await istemci.from('payments').select('id');
    const uyarilar = await istemci.from('attendance_alerts').select('id');
    const sonuclar = await istemci.from('lottery_results').select('id', { count: 'exact', head: true });
    expect([cocuklar, veliler, odemeler, uyarilar, sonuclar].map((s) => s.error?.code ?? null)).toEqual(Array(5).fill(null));
    expect([odemeler.data?.length, uyarilar.data?.length, sonuclar.count]).toEqual([1, 1, FIKSTUR.kuraSonucSayisi]);
    for (const c of cocuklar.data ?? []) kisiAdlari.add(c.first_name).add(c.last_name);
    for (const v of veliler.data ?? []) kisiAdlari.add(v.full_name);
    // Elif'in (tohumda iki velili, faturalı) kimliği: sözleşme ve bilgi formu dolu veriyle çizilir.
    cocuk = cocuklar.data?.find((c) => c.first_name === 'Elif')?.id ?? '';
    odeme = odemeler.data?.[0].id;
    uyari = uyarilar.data?.[0].id;
    expect(cocuk).not.toBe('');
  }, SURE);

  afterAll(async () => {
    await arkaUc?.durdur();
    for (const dizin of [efDizini, ...geciciler]) {
      fs.rmSync(dizin, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
    }
  }, SURE);

  // Kura raporunun ilk çağrısı bu testtedir: programın PDF yazıcısı ilk kez burada yüklenir (en ağır durum).
  it('P-6 — uzun iş: 300 sonuçlu kura raporu sürerken olay döngüsü ve /rest/v1 okuması eşiğin altında', async () => {
    let enUzunTikanma = 0;
    let onceki = performance.now();
    const olc = (): void => {
      const simdi = performance.now();
      enUzunTikanma = Math.max(enUzunTikanma, simdi - onceki - 10);
      onceki = simdi;
    };
    const sayac = setInterval(olc, 10);
    let suruyor = true;
    const raporBasi = performance.now();
    const rapor = programCagir('lottery-report', { lottery_id: FIKSTUR.kura }).finally(() => (suruyor = false));
    // Rapor bitene dek ardışık okuma: en yavaşı ölçülür.
    const okumalar: Array<{ durum: number; ms: number }> = [];
    do {
      const bas = performance.now();
      const yanit = await fetch(`${(arkaUc as ArkaUc).baglanti.adres}/rest/v1/organizations?select=id`, { headers: basliklar() });
      await yanit.arrayBuffer();
      okumalar.push({ durum: yanit.status, ms: performance.now() - bas });
    } while (suruyor);
    const { durum } = await rapor;
    const raporMs = performance.now() - raporBasi;
    olc();
    clearInterval(sayac);
    const enYavasOkuma = Math.max(...okumalar.map((o) => o.ms));
    console.info(
      `UZUN_IS rapor=${Math.round(raporMs)}ms tikanma=${Math.round(enUzunTikanma)}ms ` +
        `okuma=${okumalar.length} en_yavas_okuma=${Math.round(enYavasOkuma)}ms`,
    );
    expect(durum).toBe(200);
    expect(new Set(okumalar.map((o) => o.durum))).toEqual(new Set([200]));
    expect(enUzunTikanma).toBeLessThanOrEqual(TIKANMA_ESIGI_MS);
    expect(enYavasOkuma).toBeLessThanOrEqual(OKUMA_ESIGI_MS);
  });

  it.each(['ogrenci-bilgi-formu', 'acil-durum-formu', 'veli-sozlesmesi'])(
    'P-2 — kayıt belgesi %s: üretilir, diske bir dosya eklenir, imzalı adresten okunur, yedi harf var',
    async (form) => {
      const once = belgeSayisi();
      const uretim = await programCagir('document-pdf', { action: 'generate', child_id: cocuk, form });
      expect(uretim.durum).toBe(200);
      expect(belgeSayisi()).toBe(once + 1);
      const ozet = await belgeOku((uretim.govde.data as { id: string }).id);
      expect(ozet.sayfa).toBeGreaterThanOrEqual(1);
      expect(ozet.turkce).toEqual(hepsi('var'));
    },
  );

  it('P-3 — makbuz: ilk çağrı üretir, ikinci çağrı aynı belgeyi verir ve yeni dosya yazmaz', async () => {
    const once = belgeSayisi();
    const ilk = await programCagir('document-pdf', { action: 'receipt', payment_id: odeme });
    expect(ilk).toMatchObject({ durum: 200, govde: { data: { mevcut: false } } });
    expect(belgeSayisi()).toBe(once + 1);
    const { id } = ilk.govde.data as { id: string };
    const ikinci = await programCagir('document-pdf', { action: 'receipt', payment_id: odeme });
    expect(ikinci).toMatchObject({ durum: 200, govde: { data: { mevcut: true, id } } });
    expect(belgeSayisi()).toBe(once + 1);
    expect((await belgeOku(id)).sayfa).toBeGreaterThanOrEqual(1);
  });

  it('P-4 — kura raporu (300 sonuç): yol döner, yönetici oturumunun imzalı adresinden okunur, yedi harf var', async () => {
    const { durum, govde } = await programCagir('lottery-report', { lottery_id: FIKSTUR.kura });
    expect(durum).toBe(200);
    expect(typeof govde.path === 'string' && govde.path !== '', 'yol dolu').toBe(true);
    gizliler.add(govde.path as string);
    const imza = await istemci.storage.from('documents').createSignedUrl(govde.path as string, 3600);
    expect(imza.error).toBeNull();
    const ozet = await pdfOzetle((await adresOku(imza.data?.signedUrl)).bayt);
    console.info(`KURA_RAPORU sayfa=${ozet.sayfa}`);
    expect(ozet.sayfa).toBeGreaterThanOrEqual(2);
    expect(ozet.turkce).toEqual(hepsi('var'));
  });

  it('P-5 — devamsızlık yazısı: üretilir, uyarı gonderildi olur, adres ek olarak iner; ikinci üretim 409 gecersiz_durum', async () => {
    expect((await programCagir('manage-attendance-alerts', { action: 'generate-letter', alert_id: uyari })).durum).toBe(200);
    const satir = await istemci.from('attendance_alerts').select('durum, belge_path').eq('id', uyari).single();
    expect(satir.error).toBeNull();
    expect(satir.data?.durum).toBe('gonderildi');
    expect(Boolean(satir.data?.belge_path), 'belge_path dolu').toBe(true);
    gizliler.add(satir.data?.belge_path);

    const imza = await programCagir('manage-attendance-alerts', { action: 'sign-letter-url', alert_id: uyari });
    expect(imza.durum).toBe(200);
    const { bayt, baslik } = await adresOku(imza.govde.url);
    expect(baslik.get('content-disposition')?.split(';')[0]).toBe('attachment');
    expect((await pdfOzetle(bayt)).turkce).toEqual(hepsi('var'));

    expect(await programCagir('manage-attendance-alerts', { action: 'generate-letter', alert_id: uyari })).toEqual({
      durum: 409,
      govde: { error: 'gecersiz_durum' },
    });
  });

  // Son test: arka uç durdurulur, bütün koşunun günlüğü okunur.
  it('P-7 — günlükte eyJ, kişi adı, nesne yolu ve imzalı adres belirteci geçmez', async () => {
    await arkaUc?.durdur();
    const metin = gunlukMetni();
    expect(metin.includes('"arka-uc-durdu"')).toBe(true);
    expect(metin.includes('eyJ')).toBe(false);
    expect(metin.includes('token=')).toBe(false);
    // Altı belgenin adresi (üç form, makbuz, kura raporu, devamsızlık yazısı) ve iki nesne yolu.
    expect(gizliler.size).toBe(8);
    expect([...gizliler].filter((g) => metin.includes(g)).length, 'yol ya da belirteç').toBe(0);
    expect([...kisiAdlari].filter((ad) => metin.includes(ad)).length, 'kişi adı').toBe(0);
  }, SURE);
});
