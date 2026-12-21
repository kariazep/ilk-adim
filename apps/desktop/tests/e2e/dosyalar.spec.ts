// Dosya saklama uçtan uca testleri (Y7-1 kartı P4, D-1 – D-7 ve D-9; D-8 saglik-kilidi.spec.ts içindedir; Y7-10 P5:
// D-10 fotoğraf türü değişimi, D-11 fotoğraf kaldırma — eski dosya diskte kalmaz; Y8-1 P1: D-12 öğrenci evrakı,
// D-13 sürücü belgesi ve fotoğrafı, D-14 logo türü değişimi — yenilenen dosyanın eskisi diskte kalmaz). Tek bir
// tohumlu kök `os.tmpdir()` altında `ilkadim-e2e-dosya-` önekiyle açılır, testler sırayla koşar ve dosya sonunda kök
// silinir. Yüklenen PNG / PDF / WebM baytları testin içinde üretilir (depoda ikili fikstür yok). Dosya seçimi
// `FileTrigger`ın gizli alanına `dosyaSec` ile verilir; "Görüntüle"nin açtığı program ve indirmenin kayıt penceresi
// `taklitKur` ile taklit edilir. Nesne adı, yol ve imzalı adres test çıktısına yazılmaz.
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  dosyaSec,
  kilidiAc,
  kilitBasligi,
  kokuTemizle,
  pdfUret,
  pngUret,
  sablonuKopyala,
  taklitKaydi,
  taklitKur,
  uygulamayiAc,
  type AcikUygulama,
} from './yardimci/uygulama.ts';

const KOKEN = 'app://ilkadim';
const KOK_ONEKI = 'ilkadim-e2e-dosya-';
const ELIF = { ad: 'Elif', soyad: 'Demir', sinif: 'Papatya' };
/** Tohumdaki sürücü (supabase/seed.sql). */
const SOFOR = 'Hasan Koç';
const SAGLIK_TURLERI = ['asi-karti', 'ram-heyet-raporu'];

// Metinler apps/web ile birebir: SETTINGS_METIN.organizasyon.logo, CHILDREN_METIN.foto, DOCUMENTS_METIN,
// MEDIA_METIN.galeri, FEES_METIN.belgeler (features/<x>/messages.ts).
const M = {
  logoYukle: 'Logo Yükle',
  logoBasarili: 'Logo güncellendi.',
  fotoBaslik: 'Fotoğraf',
  fotoYukle: 'Fotoğraf Yükle',
  fotoBasarili: 'Fotoğraf yüklendi.',
  fotoKaldir: 'Fotoğrafı Kaldır',
  fotoKaldirildi: 'Fotoğraf kaldırıldı.',
  evrakAc: (isim: string) => `${isim} için evrak ayrıntılarını aç`,
  evrakYuklendi: 'Dosya yüklendi.',
  goruntule: 'Görüntüle',
  sinif: 'Sınıf',
  medyaDosya: 'Fotoğraf veya video seçin',
  medyaBaslik: 'Başlık',
  tekOgrenci: 'Yalnızca bir öğrenci',
  ogrenciSec: 'Öğrenci seçin',
  ekle: 'Ekle',
  eklendi: 'Eklendi.',
  belgeEkleAria: (isim: string) => `${isim} için belge ekle`,
  belgeEkle: 'Belge ekle',
  belgeEklendi: 'Belge eklendi.',
  kaldir: 'Kaldır',
  belgeKaldirildi: 'Belge kaldırıldı.',
  belgeBos: 'Bu aidata henüz belge eklenmedi.',
  belgelerBaslik: 'Ödeme Belgeleri',
  kaldirOnayBaslik: 'Belgeyi kaldır',
  evrakDegistir: 'Değiştir',
  // DRIVERS_METIN (features/drivers/messages.ts).
  soforDetay: 'Detay',
  soforDetayBaslik: 'Şoför Detayı',
  soforFotoYukle: 'Fotoğraf Yükle',
  soforBelgeYukle: 'Yükle',
} as const;

type Baglanti = { adres: string; anonAnahtar: string };

let kok = '';
let indirmeKlasoru = '';
let acik: AcikUygulama | undefined;
const kimlik: { elif: string } = { elif: '' };
/** D-2'nin yüklediği fotoğrafın baytları (D-6 indirmesi bunlarla karşılaştırılır). */
let cocukFotografi: Buffer = Buffer.alloc(0);

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), KOK_ONEKI));
  await fs.promises.rm(kok, { recursive: true, force: true });
  await sablonuKopyala(kok, 'tohumlu');
  indirmeKlasoru = await fs.promises.mkdtemp(path.join(os.tmpdir(), `${KOK_ONEKI}indir-`));
});

test.afterAll(async () => {
  await kapat();
  if (kok !== '') {
    kokuTemizle(kok);
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
  if (indirmeKlasoru !== '') await fs.promises.rm(indirmeKlasoru, { recursive: true, force: true });
});

async function kapat(): Promise<void> {
  if (acik === undefined) return;
  await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
  await acik.kapat();
  acik = undefined;
}

/** Kök açık değilse açar; taklit, verilen kayıt yoluyla yeniden kurulur (kayıt sıfırlanır). */
async function ac(kaydetYolu: string | null = null): Promise<{ uygulama: ElectronApplication; sayfa: Page }> {
  if (acik === undefined) {
    acik = await uygulamayiAc({ veriKoku: kok });
    await expect(icerik(acik.sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });
    if (kimlik.elif === '') await kimlikleriOku(acik.sayfa);
  }
  await taklitKur(acik.uygulama, { kaydetYolu, mesajKutusuSecimi: 1 });
  return { uygulama: acik.uygulama, sayfa: acik.sayfa };
}

function icerik(sayfa: Page) {
  return sayfa.locator('main#icerik');
}

function toast(sayfa: Page, metin: string) {
  return sayfa.locator('[data-sonner-toast]').filter({ hasText: metin });
}

async function gezin(sayfa: Page, yol: string): Promise<void> {
  await sayfa.goto(`${KOKEN}${yol}`);
  await expect(icerik(sayfa).locator('h1').first()).toBeVisible({ timeout: 30_000 });
  await sayfa.waitForLoadState('networkidle');
}

async function baglanti(sayfa: Page): Promise<Baglanti> {
  const b = await sayfa.evaluate(
    () => (window as unknown as { ilkadim?: { baglanti: Baglanti | null } }).ilkadim?.baglanti ?? null,
  );
  if (b === null) throw new Error('köprü bağlantı vermedi');
  return b;
}

async function belirtec(sayfa: Page): Promise<string> {
  const oturum = await sayfa.evaluate(() =>
    (window as unknown as { ilkadim: { oturumAl(): Promise<{ access_token: string } | null> } }).ilkadim.oturumAl(),
  );
  if (oturum === null) throw new Error('köprü oturum vermedi');
  return oturum.access_token;
}

/** Pencereden (Origin: app://ilkadim), geçerli oturumla ağ geçidine istek; durum ve JSON gövdesi. */
async function penceredenIste(
  sayfa: Page,
  istek: { yontem: 'GET' | 'POST'; yol: string; govde?: unknown },
): Promise<{ durum: number; json: unknown }> {
  const b = await baglanti(sayfa);
  const jeton = await belirtec(sayfa);
  return sayfa.evaluate(
    async (i) => {
      const basliklar: Record<string, string> = { apikey: i.anon, Authorization: `Bearer ${i.jeton}` };
      if (i.govde !== undefined) basliklar['Content-Type'] = 'application/json';
      const yanit = await fetch(`${i.adres}${i.yol}`, {
        method: i.yontem,
        headers: basliklar,
        body: i.govde === undefined ? undefined : JSON.stringify(i.govde),
      });
      const metin = await yanit.text();
      let json: unknown = null;
      try {
        json = JSON.parse(metin) as unknown;
      } catch {
        // gövde JSON değil
      }
      return { durum: yanit.status, json };
    },
    { adres: b.adres, anon: b.anonAnahtar, jeton, yontem: istek.yontem, yol: istek.yol, govde: istek.govde },
  );
}

async function kimlikleriOku(sayfa: Page): Promise<void> {
  const { durum, json } = await penceredenIste(sayfa, {
    yontem: 'GET',
    yol: `/rest/v1/children?select=id&first_name=eq.${encodeURIComponent(ELIF.ad)}&last_name=eq.${encodeURIComponent(ELIF.soyad)}`,
  });
  const satirlar = json as Array<{ id: string }>;
  if (durum !== 200 || satirlar.length !== 1) throw new Error('tohum öğrencisi bulunamadı');
  kimlik.elif = satirlar[0].id;
}

// --- test dosyaları (bellekte üretilir) ---------------------------------------------------------------------------

/** Pencerede tuval akışından kısa bir WebM kaydı üretir (oynatılabilir video). */
async function webmUret(sayfa: Page): Promise<Buffer> {
  const taban64 = await sayfa.evaluate(async () => {
    const tuval = document.createElement('canvas');
    tuval.width = 64;
    tuval.height = 64;
    const cizim = tuval.getContext('2d');
    if (cizim === null) throw new Error('tuval yok');
    const kayit = new MediaRecorder(tuval.captureStream(15), { mimeType: 'video/webm' });
    const parcalar: Blob[] = [];
    kayit.ondataavailable = (olay) => parcalar.push(olay.data);
    const durdu = new Promise<void>((coz) => {
      kayit.onstop = () => coz();
    });
    let sira = 0;
    const zaman = setInterval(() => {
      cizim.fillStyle = sira++ % 2 === 0 ? 'red' : 'blue';
      cizim.fillRect(0, 0, 64, 64);
    }, 60);
    kayit.start(200);
    await new Promise((coz) => setTimeout(coz, 1500));
    kayit.stop();
    await durdu;
    clearInterval(zaman);
    const bayt = new Uint8Array(await new Blob(parcalar).arrayBuffer());
    let ikili = '';
    for (const b of bayt) ikili += String.fromCharCode(b);
    return btoa(ikili);
  });
  return Buffer.from(taban64, 'base64');
}

/** Pencerede tuvalden JPEG üretir (gerçek JPEG baytları; depoda ikili fikstür yok). */
async function jpgUret(sayfa: Page, renk: string): Promise<Buffer> {
  const taban64 = await sayfa.evaluate((r) => {
    const tuval = document.createElement('canvas');
    tuval.width = 40;
    tuval.height = 40;
    const cizim = tuval.getContext('2d');
    if (cizim === null) throw new Error('tuval yok');
    cizim.fillStyle = r;
    cizim.fillRect(0, 0, 40, 40);
    return tuval.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, renk);
  return Buffer.from(taban64, 'base64');
}

// --- disk ---------------------------------------------------------------------------------------------------------

/** Kovanın disk klasöründeki dosya sayısı (`.gecici` dışında). */
function diskDosyaSayisi(kova: string): number {
  const say = (klasor: string): number => {
    if (!fs.existsSync(klasor)) return 0;
    let n = 0;
    for (const g of fs.readdirSync(klasor, { withFileTypes: true })) {
      n += g.isDirectory() ? say(path.join(klasor, g.name)) : 1;
    }
    return n;
  };
  return say(path.join(kok, 'dosyalar', kova));
}

/** Kovanın disk klasöründe baytları verilen içerikle birebir aynı dosya var mı (`.gecici` dışında). */
function diskteBaytVar(kova: string, bayt: Buffer): boolean {
  const ara = (klasor: string): boolean => {
    if (!fs.existsSync(klasor)) return false;
    for (const g of fs.readdirSync(klasor, { withFileTypes: true })) {
      const yol = path.join(klasor, g.name);
      if (g.isDirectory() ? ara(yol) : fs.statSync(yol).size === bayt.length && fs.readFileSync(yol).equals(bayt)) {
        return true;
      }
    }
    return false;
  };
  return ara(path.join(kok, 'dosyalar', kova));
}

function klasorIcerigi(klasor: string): string[] {
  return fs.existsSync(klasor) ? fs.readdirSync(klasor) : [];
}

// --- ekran yardımcıları -------------------------------------------------------------------------------------------

/** Görsel gerçekten çizildi mi: yüklenmiş ve genişliği sıfırdan büyük. */
async function gorselCizildi(gorsel: ReturnType<Page['locator']>): Promise<void> {
  await expect
    .poll(
      () =>
        gorsel.evaluate((e) => {
          const g = e as HTMLImageElement;
          return g.complete ? g.naturalWidth : 0;
        }),
      { timeout: 30_000 },
    )
    .toBeGreaterThan(0);
}

/** Yeni pencere ya da dosya açan düğmeye sayfa betiğinden tıklar (yardımcı kuralı). */
async function betiktenTikla(dugme: ReturnType<Page['locator']>): Promise<void> {
  await dugme.evaluate((d) => (d as HTMLButtonElement).click());
}

/** "Görüntüle" sonrası: taklit kaydında tek `openPath`, yol `calisma\goruntule` altında, uzantı ve baytlar doğru. */
async function acilanDosyayiDenetle(uygulama: ElectronApplication, uzanti: string, bayt: Buffer): Promise<void> {
  await expect.poll(async () => (await taklitKaydi(uygulama)).acilanYollar.length, { timeout: 30_000 }).toBe(1);
  const kayit = await taklitKaydi(uygulama);
  const yol = kayit.acilanYollar[0];
  const goruntule = path.join(kok, 'calisma', 'goruntule') + path.sep;
  expect(yol.toLowerCase().startsWith(goruntule.toLowerCase()), 'yol calisma\\goruntule altında').toBe(true);
  expect(path.extname(yol)).toBe(`.${uzanti}`);
  expect(fs.readFileSync(yol).equals(bayt), 'açılan kopyanın baytları').toBe(true);
  expect(kayit.mesajKutulari).toEqual([]);
}

function elifIsmi(): string {
  return `${ELIF.ad} ${ELIF.soyad}`;
}

// --- testler ------------------------------------------------------------------------------------------------------

test('D-1 — logo: Ayarlar\'da yüklenir, menüde gerçekten çizilir; uygulama yeniden açılınca yine çizilir', async () => {
  test.setTimeout(400_000);
  let { sayfa } = await ac();
  await gezin(sayfa, '/settings/okul/bilgiler');
  await dosyaSec(icerik(sayfa).getByRole('button', { name: M.logoYukle, exact: true }), {
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: pngUret(48, 48, [30, 120, 200]),
  });
  await expect(toast(sayfa, M.logoBasarili)).toBeVisible({ timeout: 30_000 });
  await gorselCizildi(sayfa.locator('img[src*="org-logos"]').first());

  await kapat();
  ({ sayfa } = await ac());
  await gorselCizildi(sayfa.locator('img[src*="org-logos"]').first());
});

test('D-2 — çocuk fotoğrafı: yüklenir ve imzalı adresle çizilir', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac();
  await gezin(sayfa, `/children/${kimlik.elif}`);
  cocukFotografi = pngUret(40, 40, [220, 90, 40]);
  await dosyaSec(icerik(sayfa).getByRole('button', { name: M.fotoYukle, exact: true }), {
    name: 'foto.png',
    mimeType: 'image/png',
    buffer: cocukFotografi,
  });
  await expect(toast(sayfa, M.fotoBasarili)).toBeVisible({ timeout: 30_000 });
  const gorsel = icerik(sayfa).getByRole('img', { name: M.fotoBaslik, exact: true });
  await expect(gorsel).toBeVisible({ timeout: 30_000 });
  expect(await gorsel.getAttribute('src')).toContain('/storage/v1/object/sign/child-photos/');
  await gorselCizildi(gorsel);
});

test('D-3 — evrak: taranmış kopya program yoluyla yüklenir, "Görüntüle" geçici kopyayı açar, silinince kayıt ve dosya yok', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await ac();
  const katalog = await penceredenIste(sayfa, {
    yontem: 'GET',
    yol: '/rest/v1/document_catalog?select=doc_type,etiket,dosya_izinli,aktif,sira&order=sira',
  });
  expect(katalog.durum).toBe(200);
  const tur = (katalog.json as Array<{ doc_type: string; etiket: string; dosya_izinli: boolean; aktif: boolean }>).find(
    (s) => s.aktif && s.dosya_izinli && !SAGLIK_TURLERI.includes(s.doc_type),
  );
  if (tur === undefined) throw new Error('dosya yüklenebilen evrak türü yok');
  const oncekiSayi = diskDosyaSayisi('documents');

  await gezin(sayfa, '/documents');
  await icerik(sayfa).getByRole('button', { name: M.evrakAc(elifIsmi()), exact: true }).filter({ visible: true }).first().click();
  const widget = icerik(sayfa).getByTestId(`evrak-widget-${tur.doc_type}`);
  await expect(widget).toBeVisible({ timeout: 30_000 });
  const pdf = pdfUret();
  await dosyaSec(widget.getByRole('button'), { name: 'evrak.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(toast(sayfa, M.evrakYuklendi)).toBeVisible({ timeout: 30_000 });
  expect(diskDosyaSayisi('documents')).toBe(oncekiSayi + 1);

  const kart = icerik(sayfa)
    .locator('div')
    .filter({ has: sayfa.getByTitle(tur.etiket, { exact: true }) })
    .filter({ has: sayfa.getByTestId(`evrak-widget-${tur.doc_type}`) })
    .last();
  const goruntule = kart.getByRole('button', { name: M.goruntule, exact: true });
  await expect(goruntule).toBeVisible({ timeout: 30_000 });
  await betiktenTikla(goruntule);
  await acilanDosyayiDenetle(uygulama, 'pdf', pdf);

  // Arayüzde evrak silme düğmesi yok; silme, sunucu programının kendi eylemiyle (manage-child-documents `delete`)
  // pencereden geçerli oturumla yapılır.
  const satir = await penceredenIste(sayfa, {
    yontem: 'GET',
    yol: `/rest/v1/child_documents?select=file_path&child_id=eq.${kimlik.elif}&doc_type=eq.${tur.doc_type}`,
  });
  const dosyaYolu = (satir.json as Array<{ file_path: string | null }>)[0]?.file_path ?? null;
  expect(dosyaYolu !== null, 'evrak satırında dosya var').toBe(true);
  const silme = await penceredenIste(sayfa, {
    yontem: 'POST',
    yol: '/functions/v1/manage-child-documents',
    govde: { action: 'delete', path: dosyaYolu },
  });
  expect(silme.durum).toBe(200);
  const sonra = await penceredenIste(sayfa, {
    yontem: 'GET',
    yol: `/rest/v1/child_documents?select=file_path&child_id=eq.${kimlik.elif}&doc_type=eq.${tur.doc_type}`,
  });
  expect((sonra.json as Array<{ file_path: string | null }>)[0]?.file_path ?? null).toBeNull();
  expect(diskDosyaSayisi('documents')).toBe(oncekiSayi);
});

test('D-4 — galeri: görsel ve video yüklenir; görsel çizilir, video oynatılabilir duruma gelir', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac();
  await gezin(sayfa, '/gallery');
  const sinifSecimi = icerik(sayfa).getByRole('combobox', { name: M.sinif, exact: true });
  await sinifSecimi.click();
  await sayfa.getByRole('option', { name: ELIF.sinif, exact: true }).click();

  const yukle = async (dosya: { name: string; mimeType: string; buffer: Buffer }, baslik: string): Promise<void> => {
    await dosyaSec(icerik(sayfa).getByRole('button', { name: M.medyaDosya, exact: true }), dosya);
    await icerik(sayfa).getByLabel(M.medyaBaslik, { exact: true }).fill(baslik);
    await icerik(sayfa).getByLabel(M.tekOgrenci, { exact: true }).click();
    await icerik(sayfa).getByRole('combobox', { name: M.ogrenciSec, exact: true }).click();
    await sayfa.getByRole('option', { name: elifIsmi(), exact: true }).click();
    await icerik(sayfa).getByRole('button', { name: M.ekle, exact: true }).click();
    await expect(icerik(sayfa).getByRole('status').filter({ hasText: M.eklendi })).toBeVisible({ timeout: 60_000 });
  };

  await yukle({ name: 'gorsel.png', mimeType: 'image/png', buffer: pngUret(32, 32, [40, 160, 80]) }, 'e2e görsel');
  await yukle({ name: 'video.webm', mimeType: 'video/webm', buffer: await webmUret(sayfa) }, 'e2e video');

  await gorselCizildi(icerik(sayfa).getByRole('img', { name: 'e2e görsel', exact: true }));
  const video = icerik(sayfa).locator('video').first();
  await expect(video).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).readyState), { timeout: 60_000 })
    .toBeGreaterThanOrEqual(2);
});

test('D-5 — dekont: aidata belge yüklenir, "Görüntüle" geçici kopyayı açar, kaldırılınca kayıt ve dosya yok', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await ac();
  const oncekiSayi = diskDosyaSayisi('payment-receipts');
  await gezin(sayfa, '/fees');
  await betiktenTikla(
    icerik(sayfa).getByRole('button', { name: M.belgeEkleAria(elifIsmi()), exact: true }).filter({ visible: true }).first(),
  );
  const pencere = sayfa.getByRole('dialog', { name: M.belgelerBaslik, exact: true });
  await expect(pencere).toBeVisible({ timeout: 30_000 });
  const pdf = pdfUret();
  await dosyaSec(pencere.getByRole('button', { name: M.belgeEkle, exact: true }), {
    name: 'dekont.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  });
  await expect(toast(sayfa, M.belgeEklendi)).toBeVisible({ timeout: 30_000 });
  expect(diskDosyaSayisi('payment-receipts')).toBe(oncekiSayi + 1);

  const goruntule = pencere.getByRole('button', { name: M.goruntule, exact: true });
  await expect(goruntule).toBeVisible({ timeout: 30_000 });
  await betiktenTikla(goruntule);
  await acilanDosyayiDenetle(uygulama, 'pdf', pdf);

  await pencere.getByRole('button', { name: M.kaldir, exact: true }).click();
  await sayfa
    .getByRole('dialog', { name: M.kaldirOnayBaslik, exact: true })
    .getByRole('button', { name: M.kaldir, exact: true })
    .click();
  await expect(toast(sayfa, M.belgeKaldirildi)).toBeVisible({ timeout: 30_000 });
  await expect(pencere.getByText(M.belgeBos, { exact: true })).toBeVisible({ timeout: 30_000 });
  expect(diskDosyaSayisi('payment-receipts')).toBe(oncekiSayi);
});

test('D-6 — indirme: download parametreli dosya adresi kayıt penceresinden geçer, seçilen yola baytlar eşit yazılır', async () => {
  test.setTimeout(300_000);
  const hedef = path.join(indirmeKlasoru, 'indirilen.png');
  const { sayfa, uygulama } = await ac(hedef);
  await gezin(sayfa, `/children/${kimlik.elif}`);
  const gorsel = icerik(sayfa).getByRole('img', { name: M.fotoBaslik, exact: true });
  await gorselCizildi(gorsel);
  // supabase-js `createSignedUrl(…, { download })` imzalı adrese `download` parametresini ekler; aynı biçim burada
  // ekrandaki imzalı adresle kurulur ve pencereden açılır.
  await gorsel.evaluate((g) => {
    const adres = new URL((g as HTMLImageElement).src);
    adres.searchParams.set('download', 'e2e-indirme.png');
    window.open(adres.toString(), '_blank', 'noopener,noreferrer');
  });
  await expect.poll(() => fs.existsSync(hedef) && fs.statSync(hedef).size, { timeout: 30_000 }).toBe(cocukFotografi.length);
  const kayit = await taklitKaydi(uygulama);
  expect(kayit.kaydetPencereleri).toHaveLength(1);
  expect(path.basename(kayit.kaydetPencereleri[0].defaultPath)).toBe('e2e-indirme.png');
  expect(kayit.acilanYollar).toEqual([]);
  expect(fs.readFileSync(hedef).equals(cocukFotografi), 'indirilen baytlar').toBe(true);
});

test('D-7 — kilit: kilitlenince çizilmiş imzalı adres 401 gecit-kilitli; kilit açılınca ekran yeniden çizer', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac();
  await gezin(sayfa, `/children/${kimlik.elif}`);
  const gorsel = icerik(sayfa).getByRole('img', { name: M.fotoBaslik, exact: true });
  await gorselCizildi(gorsel);
  const imzaliAdres = (await gorsel.getAttribute('src')) ?? '';
  expect((await fetch(imzaliAdres)).status).toBe(200);

  await sayfa.evaluate(() => {
    void (window as unknown as { ilkadim: { kilitle(): Promise<void> } }).ilkadim.kilitle();
  });
  await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 60_000 });
  const yanit = await fetch(imzaliAdres);
  const govde = (await yanit.json()) as { code?: string };
  expect({ durum: yanit.status, kod: govde.code }).toEqual({ durum: 401, kod: 'gecit-kilitli' });

  await kilidiAc(sayfa);
  await expect(sayfa).toHaveURL(`${KOKEN}/children/${kimlik.elif}`);
  await gorselCizildi(icerik(sayfa).getByRole('img', { name: M.fotoBaslik, exact: true }));
});

/** Fotoğraf seçilir; ekrandaki görsel yeni nesne adıyla imzalanıp çizilene dek beklenir (önceki bildirim hâlâ açık
 * olabileceği için bildirim tek başına yeterli değil). Adres test çıktısına yazılmaz. */
async function fotografYukle(sayfa: Page, dosya: { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
  await dosyaSec(icerik(sayfa).getByRole('button', { name: M.fotoYukle, exact: true }), dosya);
  const gorsel = icerik(sayfa).getByRole('img', { name: M.fotoBaslik, exact: true });
  await expect
    .poll(async () => ((await gorsel.getAttribute('src').catch(() => null)) ?? '').includes(`/${dosya.name}?`), {
      timeout: 30_000,
      message: 'görsel yeni dosyayla imzalandı',
    })
    .toBe(true);
  await gorselCizildi(gorsel);
}

test('D-10 — fotoğraf başka türle değişince (PNG → JPG → PNG) eski dosya diskte kalmaz, yeni dosya durur ve çizilir', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac();
  await gezin(sayfa, `/children/${kimlik.elif}`);
  await gorselCizildi(icerik(sayfa).getByRole('img', { name: M.fotoBaslik, exact: true }));
  const sayi = diskDosyaSayisi('child-photos');
  const ilkPng = cocukFotografi;
  expect(diskteBaytVar('child-photos', ilkPng), 'D-2 fotoğrafı diskte').toBe(true);

  const jpg = await jpgUret(sayfa, 'rgb(40, 90, 220)');
  await fotografYukle(sayfa, { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: jpg });
  cocukFotografi = jpg;
  expect(diskDosyaSayisi('child-photos'), 'JPG yüklenince kovadaki dosya sayısı').toBe(sayi);
  expect(diskteBaytVar('child-photos', ilkPng), 'eski PNG diskte kalmadı').toBe(false);
  expect(diskteBaytVar('child-photos', jpg), 'yeni JPG diskte').toBe(true);

  const png = pngUret(40, 40, [60, 200, 120]);
  await fotografYukle(sayfa, { name: 'foto.png', mimeType: 'image/png', buffer: png });
  cocukFotografi = png;
  expect(diskDosyaSayisi('child-photos'), 'PNG yüklenince kovadaki dosya sayısı').toBe(sayi);
  expect(diskteBaytVar('child-photos', jpg), 'eski JPG diskte kalmadı').toBe(false);
  expect(diskteBaytVar('child-photos', png), 'yeni PNG diskte').toBe(true);
});

test('D-11 — fotoğraf kaldırılınca dosya diskte kalmaz, ekranda fotoğraf çizilmez', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac();
  await gezin(sayfa, `/children/${kimlik.elif}`);
  const gorsel = icerik(sayfa).getByRole('img', { name: M.fotoBaslik, exact: true });
  await gorselCizildi(gorsel);
  const sayi = diskDosyaSayisi('child-photos');
  expect(diskteBaytVar('child-photos', cocukFotografi), 'gösterilen fotoğraf diskte').toBe(true);

  const kaldir = icerik(sayfa).getByRole('button', { name: M.fotoKaldir, exact: true });
  await kaldir.click();
  await expect(toast(sayfa, M.fotoKaldirildi)).toBeVisible({ timeout: 30_000 });
  await expect(kaldir).toHaveCount(0, { timeout: 30_000 });
  await expect(gorsel).toHaveCount(0);
  expect(diskDosyaSayisi('child-photos'), 'kaldırınca kovadaki dosya sayısı').toBe(sayi - 1);
  expect(diskteBaytVar('child-photos', cocukFotografi), 'kaldırılan fotoğraf diskte kalmadı').toBe(false);
});

/** Geçerli bir PDF'in sonuna iz eklenmiş kopyası: her çağrıda baytları ayırt edilebilir bir dosya. */
function izliPdf(iz: string): Buffer {
  return Buffer.concat([pdfUret(), Buffer.from(`%${iz}\n`, 'ascii')]);
}

/** Yenilemeden sonra: eski baytlar diskten gidene ve yenisi diske gelene dek bekler, sonra dosya sayısını ölçer. */
async function yenilemeyiDenetle(kova: string, eski: Buffer, yeni: Buffer, beklenenSayi: number, ad: string): Promise<void> {
  await expect.poll(() => diskteBaytVar(kova, yeni), { timeout: 30_000, message: `${ad}: yeni dosya diskte` }).toBe(true);
  await expect
    .poll(() => diskteBaytVar(kova, eski), { timeout: 30_000, message: `${ad}: eski dosya diskte kalmadı` })
    .toBe(false);
  expect(diskDosyaSayisi(kova), `${ad}: kovadaki dosya sayısı aynı`).toBe(beklenenSayi);
}

test('D-12 — öğrenci evrakı "Değiştir": eski dosya diskte kalmaz, yenisi durur, "Görüntüle" yenisini açar', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await ac();
  const katalog = await penceredenIste(sayfa, {
    yontem: 'GET',
    yol: '/rest/v1/document_catalog?select=doc_type,etiket,dosya_izinli,aktif,sira&order=sira',
  });
  expect(katalog.durum).toBe(200);
  const tur = (katalog.json as Array<{ doc_type: string; etiket: string; dosya_izinli: boolean; aktif: boolean }>).find(
    (s) => s.aktif && s.dosya_izinli && !SAGLIK_TURLERI.includes(s.doc_type),
  );
  if (tur === undefined) throw new Error('dosya yüklenebilen evrak türü yok');

  await gezin(sayfa, '/documents');
  await icerik(sayfa).getByRole('button', { name: M.evrakAc(elifIsmi()), exact: true }).filter({ visible: true }).first().click();
  const widget = icerik(sayfa).getByTestId(`evrak-widget-${tur.doc_type}`);
  await expect(widget).toBeVisible({ timeout: 30_000 });
  const oncekiSayi = diskDosyaSayisi('documents');

  const ilk = izliPdf('d12-ilk');
  await dosyaSec(widget.getByRole('button'), { name: 'ilk.pdf', mimeType: 'application/pdf', buffer: ilk });
  await expect(widget.getByRole('button', { name: M.evrakDegistir, exact: true })).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => diskteBaytVar('documents', ilk), { timeout: 30_000 }).toBe(true);
  expect(diskDosyaSayisi('documents')).toBe(oncekiSayi + 1);

  const yeni = izliPdf('d12-yeni');
  await dosyaSec(widget.getByRole('button'), { name: 'yeni.pdf', mimeType: 'application/pdf', buffer: yeni });
  await yenilemeyiDenetle('documents', ilk, yeni, oncekiSayi + 1, 'öğrenci evrakı');
  await expect(widget.getByRole('button', { name: M.evrakDegistir, exact: true })).toBeVisible({ timeout: 30_000 });
  await sayfa.waitForLoadState('networkidle');

  const kart = icerik(sayfa)
    .locator('div')
    .filter({ has: sayfa.getByTitle(tur.etiket, { exact: true }) })
    .filter({ has: sayfa.getByTestId(`evrak-widget-${tur.doc_type}`) })
    .last();
  const goruntule = kart.getByRole('button', { name: M.goruntule, exact: true });
  await expect(goruntule).toBeVisible({ timeout: 30_000 });
  await betiktenTikla(goruntule);
  await acilanDosyayiDenetle(uygulama, 'pdf', yeni);
});

test('D-13 — sürücü belgesi ve fotoğrafı yenilenince eski dosya diskte kalmaz, yenisi durur', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac();
  await gezin(sayfa, '/transport?sekme=soforler');
  await icerik(sayfa)
    .locator('tr')
    .filter({ hasText: SOFOR })
    .getByRole('button', { name: M.soforDetay, exact: true })
    .click();
  const pencere = sayfa.getByRole('dialog', { name: M.soforDetayBaslik, exact: true });
  await expect(pencere).toBeVisible({ timeout: 30_000 });

  // Belge (ehliyet): ilk yükleme bir dosya ekler, yenileme sayıyı değiştirmez.
  const belgeDugmesi = pencere.getByTestId('sofor-belge-ehliyet').getByRole('button', { name: M.soforBelgeYukle, exact: true });
  const belgeOncesi = diskDosyaSayisi('documents');
  const ilkBelge = izliPdf('d13-belge-ilk');
  await dosyaSec(belgeDugmesi, { name: 'ehliyet.pdf', mimeType: 'application/pdf', buffer: ilkBelge });
  await expect.poll(() => diskteBaytVar('documents', ilkBelge), { timeout: 30_000 }).toBe(true);
  await expect.poll(() => diskDosyaSayisi('documents'), { timeout: 30_000 }).toBe(belgeOncesi + 1);
  await sayfa.waitForLoadState('networkidle');
  const yeniBelge = izliPdf('d13-belge-yeni');
  await dosyaSec(belgeDugmesi, { name: 'ehliyet-yeni.pdf', mimeType: 'application/pdf', buffer: yeniBelge });
  await yenilemeyiDenetle('documents', ilkBelge, yeniBelge, belgeOncesi + 1, 'sürücü belgesi');
  await sayfa.waitForLoadState('networkidle');

  // Fotoğraf: aynı üç iddia.
  const fotoDugmesi = pencere.getByRole('button', { name: M.soforFotoYukle, exact: true });
  const fotoOncesi = diskDosyaSayisi('documents');
  const ilkFoto = pngUret(36, 36, [200, 40, 160]);
  await dosyaSec(fotoDugmesi, { name: 'sofor.png', mimeType: 'image/png', buffer: ilkFoto });
  await expect.poll(() => diskteBaytVar('documents', ilkFoto), { timeout: 30_000 }).toBe(true);
  await expect.poll(() => diskDosyaSayisi('documents'), { timeout: 30_000 }).toBe(fotoOncesi + 1);
  await sayfa.waitForLoadState('networkidle');
  const yeniFoto = pngUret(36, 36, [20, 180, 200]);
  await dosyaSec(fotoDugmesi, { name: 'sofor-yeni.png', mimeType: 'image/png', buffer: yeniFoto });
  await yenilemeyiDenetle('documents', ilkFoto, yeniFoto, fotoOncesi + 1, 'sürücü fotoğrafı');
});

test('D-14 — logo PNG → JPG: eski dosya diskte kalmaz, adres image/jpeg verir, menüde çizilir', async () => {
  test.setTimeout(300_000);
  let { sayfa } = await ac();
  await gezin(sayfa, '/settings/okul/bilgiler');
  // Yükleme bitişi Ayarlar'daki görselden okunur: sayfa okul bilgisini yükleme sonrası yeniden çeker ve görselin
  // adresi yeni `?v=` ile değişir. Menü (yan çubuk) okul bilgisini yükleme sonrası yeniden çekmez; menüdeki çizim
  // D-1 gibi uygulama yeniden açılınca ölçülür.
  const ayarLogosu = icerik(sayfa).locator('img[src*="org-logos"]');
  const logoYukle = async (dosya: { name: string; mimeType: string; buffer: Buffer }): Promise<void> => {
    const onceki = (await ayarLogosu.getAttribute('src').catch(() => null)) ?? '';
    await dosyaSec(icerik(sayfa).getByRole('button', { name: M.logoYukle, exact: true }), dosya);
    await expect
      .poll(async () => ((await ayarLogosu.getAttribute('src').catch(() => null)) ?? '') !== onceki, {
        timeout: 30_000,
        message: 'Ayarlar\'daki logo yeni adresle çizildi',
      })
      .toBe(true);
    await gorselCizildi(ayarLogosu);
  };

  const png = pngUret(44, 44, [250, 200, 30]);
  await logoYukle({ name: 'logo.png', mimeType: 'image/png', buffer: png });
  expect(diskteBaytVar('org-logos', png), 'PNG logo diskte').toBe(true);
  const sayi = diskDosyaSayisi('org-logos');

  const jpg = await jpgUret(sayfa, 'rgb(30, 160, 90)');
  await logoYukle({ name: 'logo.jpg', mimeType: 'image/jpeg', buffer: jpg });
  await yenilemeyiDenetle('org-logos', png, jpg, sayi, 'logo');

  await kapat();
  ({ sayfa } = await ac());
  const menuLogosu = sayfa.getByRole('complementary').locator('img[src*="org-logos"]');
  await gorselCizildi(menuLogosu);
  const adres = (await menuLogosu.getAttribute('src')) ?? '';
  const yanit = await sayfa.evaluate(async (a) => {
    const y = await fetch(a);
    return { tur: y.headers.get('content-type'), boyut: (await y.arrayBuffer()).byteLength };
  }, adres);
  expect(yanit, 'menüdeki logo adresi yeni JPG\'yi verir').toEqual({ tur: 'image/jpeg', boyut: jpg.length });
});

test('D-9 — uygulama kapanınca calisma\\goruntule ve dosyalar\\.gecici boş', async () => {
  test.setTimeout(120_000);
  await ac();
  await kapat();
  expect(klasorIcerigi(path.join(kok, 'calisma', 'goruntule'))).toEqual([]);
  expect(klasorIcerigi(path.join(kok, 'dosyalar', '.gecici'))).toEqual([]);
});
