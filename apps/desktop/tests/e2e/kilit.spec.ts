// Uygulama kilidi testleri (Y6-6 kartı P4, L-1 – L-14): ilk kurulumda parola ve kurtarma anahtarı, kilit ekranı, yanlış
// deneme sayacı ve bekleme, elle / boşta / Windows olaylarıyla kilitlenme, ağ geçidi kilit kapısı ve oturum dönemi,
// Hesabım → "Uygulama kilidi", kurtarma anahtarıyla parola yenileme, sır kurtarma ve bozuk kilit dosyası.
// Saat ve güç olayları YALNIZ testin kendi `uygulama.evaluate` çağrısıyla ana süreçte değiştirilir (`Date.now` ileri
// alınır, `powerMonitor.emit`); ürün kodunda test kapısı yoktur. Bilgisayar gerçekten kilitlenmez ya da uyutulmaz.
// Her kök `os.tmpdir()` altında `ilkadim-e2e-kilit-` önekiyle açılır ve test sonunda silinir. Parola ve kurtarma
// anahtarı atılabilir test değerleridir; DEĞERLERİ test çıktısına ve hata iletilerine yazılmaz (karşılaştırmalar
// mantıksal değerle yapılır).
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ANAHTAR_KALIBI,
  KILIT_METIN,
  TEST_PAROLASI,
  betiktenTikla,
  kilidiAc,
  kilitBasligi,
  klasorAdiminiGec,
  kokuTemizle,
  kosVeBekle,
  parolaBelirle,
  sablonuKopyala,
  sihirbaziDoldur,
  sihirbaziGonder,
  taklitKaydi,
  taklitKur,
  uygulamayiAc,
  type AcikUygulama,
  type SablonAdi,
} from './yardimci/uygulama.ts';

const KOKEN = 'app://ilkadim';
const KAPI_ADRESI = `${KOKEN}/acilis.html`;
const KOK_ONEKI = 'ilkadim-e2e-kilit-';
// Tohumdaki öğrenci adları (supabase/seed.sql `insert into children`): kilit ekranında ve günlükte geçmemeli.
const TOHUM_OGRENCILERI = ['Elif Demir', 'Can Yılmaz', 'Zeynep Kaya'];
// Atılabilir ikinci ve üçüncü test parolaları (değerleri test çıktısına yazılmaz).
const YENI_PAROLA = 'e2e-Yeni-Atilabilir-Parola-8';
const BASKA_PAROLA = 'e2e-Baska-Atilabilir-Parola-9';
const ANAHTAR_ABECESI = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

type Kayit = { z: string; d: string; o: string; a?: Record<string, unknown> };
type Sonuc = { tamam: boolean; hata?: string; kalanDeneme?: number; beklemeSn?: number };
type Istek = { durum: number; kod: string | null; satirMi: boolean };

let acik: AcikUygulama | undefined;
const kokler: string[] = [];

test.afterEach(async () => {
  if (acik !== undefined) {
    // Sayfada kaydedilmemiş değişiklik kalmışsa kapanış onayı "çık" ile geçilir.
    await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
    await acik.kapat();
    acik = undefined;
  }
  for (const kok of kokler.splice(0)) await kokuSil(kok);
});

async function kokuSil(kok: string): Promise<void> {
  kokuTemizle(kok);
  await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

/** Şablonun kopyası olan, testin kendi geçici kökü (test sonunda silinir). */
async function kokHazirla(sablon: SablonAdi): Promise<string> {
  const kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), KOK_ONEKI));
  kokler.push(kok);
  await fs.promises.rm(kok, { recursive: true, force: true });
  await sablonuKopyala(kok, sablon);
  return kok;
}

async function kapat(): Promise<void> {
  await acik?.kapat();
  acik = undefined;
}

function gunlukMetni(veriKoku: string): string {
  const dosya = path.join(veriKoku, 'gunluk', 'ilkadim.log');
  return fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
}

function olaySatirlari(veriKoku: string, olay: string): Kayit[] {
  return gunlukMetni(veriKoku)
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit)
    .filter((s) => s.o === olay);
}

/** Bir anahtarın düz metinde aranacak biçimleri: tireli, tiresiz, küçük harfli tiresiz. */
function anahtarBicimleri(anahtar: string): string[] {
  const tiresiz = anahtar.replaceAll('-', '');
  return [anahtar, tiresiz, tiresiz.toLowerCase()];
}

/**
 * Kabul tablosunun günlük taraması maddesi: günlükte gizli değer (parola, kurtarma anahtarı, belirteç), e-posta işareti, kök adı ve
 * öğrenci adı yok; verilen kilit olayları en az bir kez var. Olay sayıları ölçüm satırına yazılır.
 */
function gunlukDenetle(veriKoku: string, etiket: string, gizliler: string[], olaylar: string[]): void {
  const metin = gunlukMetni(veriKoku);
  expect(metin.length).toBeGreaterThan(0);
  const sizan = gizliler.filter((g) => metin.includes(g)).length;
  expect(sizan, 'günlükte gizli değer').toBe(0);
  for (const yasak of ['eyJ', '@', KOK_ONEKI, ...TOHUM_OGRENCILERI]) expect(metin.includes(yasak), yasak).toBe(false);
  const sayim: Record<string, number> = {};
  for (const olay of ['kilitlendi', 'kilit-acildi', 'kilit-yanlis', 'kilit-bekle', 'parola-degisti', 'kurtarma', 'parola-belirlendi']) {
    sayim[olay] = olaySatirlari(veriKoku, olay).length;
  }
  for (const olay of olaylar) expect(sayim[olay], olay).toBeGreaterThan(0);
  const nedenler = olaySatirlari(veriKoku, 'kilitlendi').map((s) => s.a?.neden);
  for (const neden of nedenler) expect(['elle', 'bosta', 'windows-kilidi', 'uyku', 'uyanma', 'saat']).toContain(neden);
  console.info(`GUNLUK_OLCUM ${etiket} ${JSON.stringify({ ...sayim, nedenler, gizliSatir: sizan })}`);
}

/** Klasör ağacında metinlerden birini (utf8 ya da utf16le) taşıyan dosyaların sayısı (Y6-5 sır taraması yöntemi). */
function metinGecenDosyaSayisi(klasor: string, metinler: string[]): number {
  let sayi = 0;
  for (const girdi of fs.readdirSync(klasor, { recursive: true, withFileTypes: true })) {
    if (!girdi.isFile()) continue;
    const icerik = fs.readFileSync(path.join(girdi.parentPath, girdi.name));
    if (metinler.some((m) => icerik.includes(Buffer.from(m, 'utf8')) || icerik.includes(Buffer.from(m, 'utf16le')))) sayi++;
  }
  return sayi;
}

/** Biçimce geçerli, rastgele bir kurtarma anahtarı (gerçek anahtarla eşleşmez). */
function rastgeleAnahtar(): string {
  const baytlar = crypto.randomBytes(24);
  const harfler = [...baytlar].map((b) => ANAHTAR_ABECESI[b % ANAHTAR_ABECESI.length]).join('');
  return (harfler.match(/.{4}/g) as string[]).join('-');
}

/** Sayfadaki `window.ilkadim` köprüsünün bir yöntemini çağırır (gezinti başlatmayan yöntemler için). */
async function kopruCagir<T>(sayfa: Page, ad: string, arguman?: unknown): Promise<T> {
  return sayfa.evaluate(
    async (i) => {
      const kopru = (window as unknown as { ilkadim?: Record<string, (a?: unknown) => Promise<unknown>> }).ilkadim;
      if (kopru === undefined) throw new Error('köprü yok');
      return kopru[i.ad](i.arguman);
    },
    { ad, arguman },
  ) as Promise<T>;
}

/** Köprüden kilitler (çağrı beklenmez: pencere kapı sayfasına gider) ve kilit ekranını bekler. */
async function kopruIleKilitle(sayfa: Page): Promise<void> {
  await sayfa.evaluate(() => {
    void (window as unknown as { ilkadim: { kilitle(): Promise<void> } }).ilkadim.kilitle();
  });
  await kilitEkraniBekle(sayfa);
}

async function kilitEkraniBekle(sayfa: Page): Promise<void> {
  await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 60_000 });
  await expect(sayfa).toHaveURL(KAPI_ADRESI);
}

async function panelHazir(sayfa: Page): Promise<void> {
  await expect(sayfa.locator('main#icerik h1').first()).toBeVisible({ timeout: 60_000 });
  const yol = new URL(sayfa.url()).pathname;
  expect(yol).not.toBe('/acilis.html');
}

/** Bağlantı bilgisi; kapı sayfası arka uçtan önce yüklendiyse (bağlantı `null`) sayfa bir kez yenilenir. */
async function baglantiAl(sayfa: Page, baslik: string): Promise<{ adres: string; anonAnahtar: string }> {
  const oku = () =>
    sayfa.evaluate(() => (window as unknown as { ilkadim?: { baglanti: { adres: string; anonAnahtar: string } | null } }).ilkadim?.baglanti ?? null);
  let baglanti = await oku();
  if (baglanti === null) {
    await sayfa.reload();
    await expect(sayfa.getByRole('heading', { level: 1, name: baslik, exact: true })).toBeVisible({ timeout: 60_000 });
    baglanti = await oku();
  }
  if (baglanti === null) throw new Error('köprü bağlantı vermedi');
  return baglanti;
}

async function erisimBelirteci(sayfa: Page): Promise<string> {
  const oturum = await kopruCagir<{ access_token: string } | null>(sayfa, 'oturumAl');
  if (oturum === null) throw new Error('köprü oturum vermedi');
  return oturum.access_token;
}

function yanitOzeti(durum: number, govde: string): Istek {
  let kod: string | null = null;
  let satirMi = false;
  try {
    const json = JSON.parse(govde) as unknown;
    satirMi = Array.isArray(json);
    if (json !== null && typeof json === 'object' && 'code' in json) kod = String((json as { code: unknown }).code);
  } catch {
    // gövde JSON değil
  }
  return { durum, kod, satirMi };
}

/** Test sürecinden (Origin başlığı yok) `GET /rest/v1/children`. */
async function dogrudanIste(adres: string, anonAnahtar: string, belirtec?: string): Promise<Istek> {
  const yanit = await fetch(`${adres}/rest/v1/children?select=id`, {
    headers: { apikey: anonAnahtar, ...(belirtec === undefined ? {} : { Authorization: `Bearer ${belirtec}` }) },
  });
  return yanitOzeti(yanit.status, await yanit.text());
}

/** Pencereden (Origin: app://ilkadim) `GET /rest/v1/children`. */
async function sayfadanIste(sayfa: Page, adres: string, anonAnahtar: string, belirtec?: string): Promise<Istek> {
  const { durum, govde } = await sayfa.evaluate(
    async (i) => {
      const basliklar: Record<string, string> = { apikey: i.anonAnahtar };
      if (i.belirtec !== undefined) basliklar.Authorization = `Bearer ${i.belirtec}`;
      const yanit = await fetch(`${i.adres}/rest/v1/children?select=id`, { headers: basliklar });
      return { durum: yanit.status, govde: await yanit.text() };
    },
    { adres, anonAnahtar, belirtec },
  );
  return yanitOzeti(durum, govde);
}

/** Ana süreçte `Date.now`ı ileri alır (yalnız testin kendi ana süreç çağrısı). */
async function saatiIlerlet(uygulama: ElectronApplication, ms: number): Promise<void> {
  await uygulama.evaluate((_electron, ileri) => {
    const asil = Date.now;
    Date.now = () => asil() + ileri;
  }, ms);
}

async function pencereSayisi(uygulama: ElectronApplication): Promise<number> {
  return uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
}

function ustMenuKilitle(sayfa: Page) {
  return async () => {
    // Kullanıcı menüsü üst çubuğun son açılır menü düğmesidir; adı profildeki ada göre değişir (tohumda kişi adı).
    await sayfa.locator('header button[aria-haspopup="menu"]').last().click();
    const oge = sayfa.getByRole('menuitem', { name: KILIT_METIN.simdiKilitle, exact: true });
    await expect(oge).toBeVisible();
    await oge.evaluate((el) => (el as HTMLElement).click());
  };
}

function toast(sayfa: Page, metin: string) {
  return sayfa.locator('[data-sonner-toast]').filter({ hasText: metin });
}

/** Kapı sayfasındaki kilit formunun durum kutusu (yanlış parola iletisi `role="alert"`). */
function uyari(sayfa: Page) {
  return sayfa.locator('form').getByRole('alert');
}

async function yanlisGir(sayfa: Page, beklenen: string): Promise<void> {
  await sayfa.getByLabel(KILIT_METIN.parola, { exact: true }).fill(BASKA_PAROLA);
  await betiktenTikla(sayfa, KILIT_METIN.kilidiAc);
  await expect(uyari(sayfa)).toHaveText(beklenen);
}

test.describe.serial('L-1 – L-2: ilk kurulumda parola ve kurtarma anahtarı', () => {
  let kok = '';
  let anahtar = '';

  test.afterAll(async () => {
    await kapat();
    if (kok !== '') await kokuSil(kok);
  });

  test('L-1 — sihirbazdan sonra parola: anahtar biçimi, onay, "Okulunuz hazır.", panel; diskte düz metin yok', async () => {
    test.setTimeout(300_000);
    kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), KOK_ONEKI));
    await fs.promises.rm(kok, { recursive: true, force: true });
    await sablonuKopyala(kok, 'bos');
    acik = await uygulamayiAc({ veriKoku: kok });
    // sihirbaziDoldur: "Okulu Kur" → parola ekranı → anahtar ANAHTAR_KALIBI'na uyar → onay → "Okulunuz hazır." → panel.
    const sonuc = await sihirbaziDoldur(acik.sayfa);
    anahtar = sonuc.kurtarmaAnahtari;
    expect(ANAHTAR_KALIBI.test(anahtar)).toBe(true);
    await panelHazir(acik.sayfa);
    await kapat();

    const kilitDosyasi = path.join(kok, 'kilit.json');
    expect(fs.existsSync(kilitDosyasi)).toBe(true);
    const gizliler = [TEST_PAROLASI, ...anahtarBicimleri(anahtar)];
    const metin = fs.readFileSync(kilitDosyasi, 'utf8');
    expect(gizliler.filter((g) => metin.includes(g)).length, 'kilit dosyasında düz metin').toBe(0);
    const sayi = metinGecenDosyaSayisi(kok, gizliler);
    console.info(`L1_KOK_TARAMASI ${JSON.stringify({ dosya: sayi })}`);
    expect(sayi, 'kökte parola ya da anahtar geçen dosya').toBe(0);
  });

  test('L-2 — anahtar ikinci kez gösterilmez: yeniden açılışta kilit ekranı, sayfada anahtar yok, parola yeniden hazırlanamaz', async () => {
    test.setTimeout(180_000);
    expect(anahtar).not.toBe('');
    acik = await uygulamayiAc({ veriKoku: kok, kilit: 'birak' });
    const { sayfa } = acik;
    await kilitEkraniBekle(sayfa);
    const ekran = await sayfa.locator('body').innerText();
    const kaynak = await sayfa.content();
    const bicimler = anahtarBicimleri(anahtar);
    expect(bicimler.some((b) => ekran.includes(b)), 'ekranda anahtar').toBe(false);
    expect(bicimler.some((b) => kaynak.includes(b)), 'sayfa kaynağında anahtar').toBe(false);
    expect((await kopruCagir<Sonuc>(sayfa, 'parolaHazirla', BASKA_PAROLA)).tamam).toBe(false);
    await kilidiAc(sayfa);
    await panelHazir(sayfa);
  });
});

test('L-3 — onaylanmamış parola: kilit dosyası yazılmaz, yeniden açılışta parola belirleme, yeni anahtar farklı', async () => {
  test.setTimeout(300_000);
  const kok = await kokHazirla('bos');
  acik = await uygulamayiAc({ veriKoku: kok });
  const { sayfa, uygulama } = acik;
  await sihirbaziGonder(sayfa);
  await expect(sayfa.getByRole('heading', { level: 1, name: KILIT_METIN.parolaBaslik, exact: true })).toBeVisible({
    timeout: 120_000,
  });
  await sayfa.getByLabel(KILIT_METIN.parola, { exact: true }).fill(TEST_PAROLASI);
  await sayfa.getByLabel(KILIT_METIN.parolaTekrar, { exact: true }).fill(TEST_PAROLASI);
  await sayfa.getByRole('button', { name: KILIT_METIN.parolaKaydet, exact: true }).click();
  const kutu = sayfa.getByTestId('kurtarma-anahtari');
  await expect(kutu).toBeVisible({ timeout: 30_000 });
  const ilkAnahtar = ((await kutu.textContent()) ?? '').trim();
  expect(ANAHTAR_KALIBI.test(ilkAnahtar)).toBe(true);

  // Gözlem (kabul ölçütü değil): gerçek pencerede "Kopyala" → "Anahtar kopyalandı". Pano hemen boşaltılır.
  await sayfa.getByRole('button', { name: KILIT_METIN.kopyala, exact: true }).click();
  const kopyalandi = await sayfa
    .getByRole('status')
    .filter({ hasText: KILIT_METIN.kopyalandi })
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  await uygulama.evaluate(({ clipboard }) => clipboard.clear());
  console.info(`KOPYALA_GOZLEM ${JSON.stringify({ kopyalandi })}`);

  await kapat();
  expect(fs.existsSync(path.join(kok, 'kilit.json'))).toBe(false);

  acik = await uygulamayiAc({ veriKoku: kok });
  const yeniAnahtar = await parolaBelirle(acik.sayfa);
  expect(yeniAnahtar !== ilkAnahtar, 'yeni anahtar farklı').toBe(true);
  await klasorAdiminiGec(acik.sayfa); // Y8-3: parola onayından sonra yedek klasörü sorulur
  await panelHazir(acik.sayfa);
  expect(fs.existsSync(path.join(kok, 'kilit.json'))).toBe(true);
});

test('L-4 — kilitli açılış: ilk ekran kilit, oturum yok, ağ geçidi gecit-kilitli; doğru parolayla panel ve 200', async () => {
  test.setTimeout(240_000);
  const kok = await kokHazirla('tohumlu');
  acik = await uygulamayiAc({ veriKoku: kok, kilit: 'birak' });
  const { sayfa } = acik;
  await kilitEkraniBekle(sayfa);
  expect(await kopruCagir<unknown>(sayfa, 'oturumAl')).toBeNull();

  const { adres, anonAnahtar } = await baglantiAl(sayfa, KILIT_METIN.kilitBaslik);
  for (const sonuc of [await dogrudanIste(adres, anonAnahtar), await sayfadanIste(sayfa, adres, anonAnahtar)]) {
    expect(sonuc).toEqual({ durum: 401, kod: 'gecit-kilitli', satirMi: false });
  }

  await kilidiAc(sayfa);
  await panelHazir(sayfa);
  const belirtec = await erisimBelirteci(sayfa);
  expect(await sayfadanIste(sayfa, adres, anonAnahtar, belirtec)).toEqual({ durum: 200, kod: null, satirMi: true });
  expect((await dogrudanIste(adres, anonAnahtar, belirtec)).durum).toBe(200);
  await kapat();
  gunlukDenetle(kok, 'L-4', [TEST_PAROLASI, belirtec], ['kilit-acildi']);
});

test('L-5 — beş yanlış: bekleme, yeniden açılışta sürer, beklerken doğru parola bekle; saat ilerleyince açılır, sayaç sıfırdan', async () => {
  test.setTimeout(300_000);
  const kok = await kokHazirla('tohumlu');
  acik = await uygulamayiAc({ veriKoku: kok, kilit: 'birak' });
  let { sayfa } = acik;
  await kilitEkraniBekle(sayfa);
  for (const kalan of [4, 3, 2, 1]) await yanlisGir(sayfa, KILIT_METIN.yanlis(kalan));
  await yanlisGir(sayfa, KILIT_METIN.yanlisBekle);
  await expect(sayfa.locator('form').getByText(KILIT_METIN.bekleOnek)).toBeVisible();
  await expect(sayfa.getByLabel(KILIT_METIN.parola, { exact: true })).toBeDisabled();
  await expect(sayfa.getByRole('button', { name: KILIT_METIN.kilidiAc, exact: true })).toBeDisabled();
  await kapat();

  acik = await uygulamayiAc({ veriKoku: kok, kilit: 'birak' });
  ({ sayfa } = acik);
  await kilitEkraniBekle(sayfa);
  const durum = await kopruCagir<{ asama: string; beklemeSn: number }>(sayfa, 'acilisDurumu');
  expect(durum.asama).toBe('kilitli');
  expect(durum.beklemeSn).toBeGreaterThan(0);
  await expect(sayfa.getByLabel(KILIT_METIN.parola, { exact: true })).toBeDisabled();
  const beklerken = await kopruCagir<Sonuc>(sayfa, 'kilidiAc', TEST_PAROLASI);
  expect(beklerken.tamam).toBe(false);
  expect(beklerken.hata).toBe('bekle');
  expect(beklerken.beklemeSn).toBeGreaterThan(0);

  await saatiIlerlet(acik.uygulama, 61_000);
  expect(await kopruCagir<Sonuc>(sayfa, 'kilidiAc', TEST_PAROLASI)).toEqual({ tamam: true });
  await sayfa.reload();
  await panelHazir(sayfa);

  await kopruIleKilitle(sayfa);
  const sonraki = await kopruCagir<Sonuc>(sayfa, 'kilidiAc', BASKA_PAROLA);
  expect(sonraki).toMatchObject({ tamam: false, hata: 'yanlis', kalanDeneme: 4 });
  await kilidiAc(sayfa);
  await kapat();
  gunlukDenetle(kok, 'L-5', [TEST_PAROLASI, BASKA_PAROLA], ['kilitlendi', 'kilit-acildi', 'kilit-yanlis']);
});

test('L-6 — "Şimdi kilitle": kilit ekranında öğrenci adı yok, eski belirteç 401; doğru parolayla aynı sayfaya dönülür', async () => {
  test.setTimeout(240_000);
  acik = await uygulamayiAc({ sablon: 'tohumlu' });
  const { sayfa, veriKoku } = acik;
  await panelHazir(sayfa);
  await sayfa.goto(`${KOKEN}/children`);
  await expect(sayfa.locator('main#icerik table tbody tr').first()).toBeVisible({ timeout: 60_000 });
  const { adres, anonAnahtar } = await baglantiAl(sayfa, '');
  const eski = await erisimBelirteci(sayfa);
  expect((await dogrudanIste(adres, anonAnahtar, eski)).durum).toBe(200);

  await ustMenuKilitle(sayfa)();
  await kilitEkraniBekle(sayfa);
  const metin = await sayfa.locator('body').innerText();
  for (const ad of TOHUM_OGRENCILERI) expect(metin.includes(ad), ad).toBe(false);
  expect(await dogrudanIste(adres, anonAnahtar, eski)).toEqual({ durum: 401, kod: 'gecit-kilitli', satirMi: false });

  await kilidiAc(sayfa);
  await expect(sayfa).toHaveURL(`${KOKEN}/children`);
  // Kilit açıldıktan sonra arayüz yeni dönemin oturumuyla çalışır; eski belirteç artık geçersiz.
  await expect(sayfa.locator('main#icerik table tbody tr').first()).toBeVisible({ timeout: 60_000 });
  expect(await dogrudanIste(adres, anonAnahtar, eski)).toEqual({ durum: 401, kod: 'gecit-yetkisiz', satirMi: false });
  const yeni = await erisimBelirteci(sayfa);
  expect(yeni !== eski, 'yeni belirteç farklı').toBe(true);
  expect((await dogrudanIste(adres, anonAnahtar, yeni)).durum).toBe(200);
  expect(olaySatirlari(veriKoku, 'kilitlendi').map((s) => s.a)).toEqual([{ neden: 'elle' }]);
});

test('L-7 — kaydedilmemiş değişiklikli form: kilitlenince kapatma onayı sorulmaz, kilit ekranı gelir', async () => {
  test.setTimeout(180_000);
  acik = await uygulamayiAc({ sablon: 'tohumlu' });
  const { sayfa, uygulama } = acik;
  await panelHazir(sayfa);
  await sayfa.goto(`${KOKEN}/settings/hesabim`);
  const alan = sayfa.locator('#ayar-ad-soyad input');
  await expect(alan).toBeVisible({ timeout: 60_000 });
  await alan.fill('Deneme Değişiklik');
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 0 });

  await kopruIleKilitle(sayfa);
  expect((await taklitKaydi(uygulama)).mesajKutulari).toHaveLength(0);
  expect(await pencereSayisi(uygulama)).toBe(1);
});

test('L-8 — boşta: ana süreç saati 11 dakika ileri alınınca 15 sn içinde kilit ekranı', async () => {
  test.setTimeout(180_000);
  acik = await uygulamayiAc({ sablon: 'tohumlu' });
  const { sayfa, uygulama, veriKoku } = acik;
  await panelHazir(sayfa);
  await saatiIlerlet(uygulama, 11 * 60_000);
  await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 15_000 });
  await expect(sayfa).toHaveURL(KAPI_ADRESI);
  expect(olaySatirlari(veriKoku, 'kilitlendi').map((s) => s.a)).toEqual([{ neden: 'bosta' }]);
});

test('L-8 — boşta değilken: saat değişmeden 12 sn beklenince panel açık kalır', async () => {
  test.setTimeout(180_000);
  acik = await uygulamayiAc({ sablon: 'tohumlu' });
  const { sayfa, veriKoku } = acik;
  await panelHazir(sayfa);
  await sayfa.waitForTimeout(2000);
  const bitis = Date.now() + 12_000;
  while (Date.now() < bitis) {
    await sayfa.waitForTimeout(2000);
    await expect(kilitBasligi(sayfa)).toHaveCount(0);
  }
  await panelHazir(sayfa);
  expect(olaySatirlari(veriKoku, 'kilitlendi')).toHaveLength(0);
});

test('L-9 — Windows olayları: lock-screen, suspend ve resume her biri kilit ekranı getirir', async () => {
  test.setTimeout(300_000);
  acik = await uygulamayiAc({ sablon: 'tohumlu' });
  const { sayfa, uygulama, veriKoku } = acik;
  await panelHazir(sayfa);
  for (const olay of ['lock-screen', 'suspend', 'resume'] as const) {
    await uygulama.evaluate(({ powerMonitor }, o) => {
      powerMonitor.emit(o);
    }, olay);
    await kilitEkraniBekle(sayfa);
    await kilidiAc(sayfa);
    await panelHazir(sayfa);
  }
  expect(olaySatirlari(veriKoku, 'kilitlendi').map((s) => s.a?.neden)).toEqual(['windows-kilidi', 'uyku', 'uyanma']);
});

test('L-10 — ikinci pencere: kilitlenince ikinci pencere kapanır, ana pencere kilit ekranında', async () => {
  test.setTimeout(180_000);
  acik = await uygulamayiAc({ sablon: 'tohumlu' });
  const { sayfa, uygulama } = acik;
  await panelHazir(sayfa);
  const yeniPencere = uygulama.waitForEvent('window');
  await sayfa.evaluate(() => {
    const baglanti = document.createElement('a');
    baglanti.href = '/classes';
    baglanti.target = '_blank';
    baglanti.textContent = 'yeni sekme';
    document.body.append(baglanti);
    baglanti.click();
    baglanti.remove();
  });
  const ikinci = await yeniPencere;
  await panelHazir(ikinci);
  expect(await pencereSayisi(uygulama)).toBe(2);
  const kapandi = ikinci.waitForEvent('close', { timeout: 30_000 });

  await kopruIleKilitle(sayfa);
  await kapandi;
  expect(ikinci.isClosed()).toBe(true);
  await expect.poll(() => pencereSayisi(uygulama)).toBe(1);
  await expect(kilitBasligi(sayfa)).toBeVisible();
});

test('L-11 — Hesabım → Uygulama kilidi: parola değişir, eski parola yanlış, yeni açar; boşta süresi kalıcı', async () => {
  test.setTimeout(300_000);
  const kok = await kokHazirla('tohumlu');
  acik = await uygulamayiAc({ veriKoku: kok });
  let { sayfa } = acik;
  await panelHazir(sayfa);
  await sayfa.goto(`${KOKEN}/settings/hesabim`);
  await expect(sayfa.getByLabel(KILIT_METIN.eskiParola, { exact: true })).toBeVisible({ timeout: 60_000 });
  await sayfa.getByLabel(KILIT_METIN.eskiParola, { exact: true }).fill(TEST_PAROLASI);
  await sayfa.getByLabel(KILIT_METIN.yeniParola, { exact: true }).fill(YENI_PAROLA);
  await sayfa.getByLabel(KILIT_METIN.yeniParolaTekrar, { exact: true }).fill(YENI_PAROLA);
  await sayfa.getByRole('button', { name: KILIT_METIN.parolaDegistir, exact: true }).click();
  await expect(toast(sayfa, KILIT_METIN.parolaDegisti)).toBeVisible({ timeout: 30_000 });

  const bes = sayfa.getByRole('radio', { name: '5 dakika', exact: true });
  await bes.click();
  await expect(toast(sayfa, KILIT_METIN.bostaKaydedildi)).toBeVisible({ timeout: 30_000 });
  await expect(bes).toBeChecked();

  await ustMenuKilitle(sayfa)();
  await kilitEkraniBekle(sayfa);
  expect(await kopruCagir<Sonuc>(sayfa, 'kilidiAc', TEST_PAROLASI)).toMatchObject({ tamam: false, hata: 'yanlis' });
  await kilidiAc(sayfa, YENI_PAROLA);
  await expect(sayfa).toHaveURL(`${KOKEN}/settings/hesabim`);
  await kapat();

  acik = await uygulamayiAc({ veriKoku: kok, kilit: 'birak' });
  ({ sayfa } = acik);
  await kilidiAc(sayfa, YENI_PAROLA);
  await sayfa.goto(`${KOKEN}/settings/hesabim`);
  await expect(sayfa.getByRole('radio', { name: '5 dakika', exact: true })).toBeChecked({ timeout: 60_000 });
  expect(await kopruCagir<{ bostaDakika: number } | null>(sayfa, 'kilitAyari')).toEqual({ bostaDakika: 5 });
  await kapat();
  gunlukDenetle(kok, 'L-11', [TEST_PAROLASI, YENI_PAROLA], ['parola-degisti', 'kilitlendi', 'kilit-yanlis', 'kilit-acildi']);
});

test('L-12 — "Parolamı unuttum": küçük harfli tiresiz anahtarla yeni parola; eski parola yanlış, yeni açar; yanlış anahtar', async () => {
  test.setTimeout(300_000);
  const kok = await kokHazirla('bos');
  acik = await uygulamayiAc({ veriKoku: kok });
  const { sayfa } = acik;
  const { kurtarmaAnahtari } = await sihirbaziDoldur(sayfa);
  await kopruIleKilitle(sayfa);

  await sayfa.getByRole('button', { name: KILIT_METIN.unuttum, exact: true }).click();
  await expect(sayfa.getByRole('heading', { level: 1, name: KILIT_METIN.kurtarmaBaslik, exact: true })).toBeVisible();
  const yenile = async (anahtar: string): Promise<void> => {
    await sayfa.getByLabel(KILIT_METIN.anahtar, { exact: true }).fill(anahtar);
    await sayfa.getByLabel(KILIT_METIN.yeniParola, { exact: true }).fill(YENI_PAROLA);
    await sayfa.getByLabel(KILIT_METIN.yeniParolaTekrar, { exact: true }).fill(YENI_PAROLA);
    await betiktenTikla(sayfa, KILIT_METIN.parolayiYenile);
  };
  await yenile(rastgeleAnahtar());
  await expect(uyari(sayfa)).toHaveText(KILIT_METIN.anahtarYanlis);
  await yenile(kurtarmaAnahtari.replaceAll('-', '').toLowerCase());
  await panelHazir(sayfa);

  await kopruIleKilitle(sayfa);
  expect(await kopruCagir<Sonuc>(sayfa, 'kilidiAc', TEST_PAROLASI)).toMatchObject({ tamam: false, hata: 'yanlis' });
  await kilidiAc(sayfa, YENI_PAROLA);
  await panelHazir(sayfa);
  await kapat();
  expect(olaySatirlari(kok, 'kurtarma').map((s) => s.a)).toEqual([{ tur: 'parola' }]);
  gunlukDenetle(
    kok,
    'L-12',
    [TEST_PAROLASI, YENI_PAROLA, ...anahtarBicimleri(kurtarmaAnahtari)],
    ['kurtarma', 'kilitlendi', 'kilit-yanlis', 'kilit-acildi'],
  );
});

test('L-13 — Windows anahtarı kaybı: sır kurtarma ekranı, yanlış anahtar, doğru anahtarla veri aynı; duman çıkış 5', async () => {
  test.setTimeout(600_000);
  const kok = await kokHazirla('bos');
  acik = await uygulamayiAc({ veriKoku: kok });
  let { sayfa } = acik;
  const { kurtarmaAnahtari, okulAdi } = await sihirbaziDoldur(sayfa);
  const sayimlar = async (s: Page) => {
    const belirtec = await erisimBelirteci(s);
    return s.evaluate(
      async (i) => {
        const baglanti = (window as unknown as { ilkadim: { baglanti: { adres: string; anonAnahtar: string } } }).ilkadim.baglanti;
        const oku = async (yol: string) =>
          (await (
            await fetch(`${baglanti.adres}/rest/v1/${yol}`, {
              headers: { apikey: baglanti.anonAnahtar, Authorization: `Bearer ${i.belirtec}` },
            })
          ).json()) as Array<Record<string, unknown>>;
        return {
          okullar: (await oku('organizations?select=name')).map((o) => o.name),
          sinif: (await oku('classes?select=id')).length,
          uye: (await oku('organization_members?select=role')).length,
          ogrenci: (await oku('children?select=id')).length,
        };
      },
      { belirtec },
    );
  };
  const once = await sayimlar(sayfa);
  expect(once.okullar).toEqual([okulAdi]);
  await kapat();

  const yerelDurum = path.join(kok, 'electron', 'Local State');
  const bozuk = (): void => {
    const durum = JSON.parse(fs.readFileSync(yerelDurum, 'utf8')) as { os_crypt?: { encrypted_key?: string } };
    expect(typeof durum.os_crypt?.encrypted_key).toBe('string');
    durum.os_crypt = { ...durum.os_crypt, encrypted_key: Buffer.concat([Buffer.from('DPAPI'), crypto.randomBytes(64)]).toString('base64') };
    fs.writeFileSync(yerelDurum, JSON.stringify(durum));
  };
  bozuk();
  const sirDosyasi = path.join(kok, 'sirlar.bin');
  const sirOnce = fs.readFileSync(sirDosyasi);

  acik = await uygulamayiAc({ veriKoku: kok, kilit: 'birak' });
  ({ sayfa } = acik);
  const sirBasligi = sayfa.getByRole('heading', { level: 1, name: KILIT_METIN.sirKurtarmaBaslik, exact: true });
  await expect(sirBasligi).toBeVisible({ timeout: 120_000 });
  expect(acik.uygulama.process().exitCode).toBeNull();
  const durum = await kopruCagir<{ asama: string }>(sayfa, 'acilisDurumu');
  expect(durum.asama).toBe('sir-kurtarma');

  await sayfa.getByLabel(KILIT_METIN.anahtar, { exact: true }).fill(rastgeleAnahtar());
  await sayfa.getByRole('button', { name: KILIT_METIN.sirKurtarmaDevam, exact: true }).click();
  await expect(uyari(sayfa)).toHaveText(KILIT_METIN.anahtarYanlis);
  expect(fs.readFileSync(sirDosyasi).equals(sirOnce), 'yanlış anahtar sır dosyasını değiştirmedi').toBe(true);
  expect(fs.existsSync(path.join(kok, 'pg', 'ilkadim-kurulum.json'))).toBe(true);

  await sayfa.getByLabel(KILIT_METIN.anahtar, { exact: true }).fill(kurtarmaAnahtari);
  await sayfa.getByRole('button', { name: KILIT_METIN.sirKurtarmaDevam, exact: true }).click();
  await expect(sayfa.getByRole('progressbar')).toBeVisible({ timeout: 30_000 });
  await kilidiAc(sayfa);
  await panelHazir(sayfa);
  expect(await sayimlar(sayfa)).toEqual(once);
  await kapat();
  expect(olaySatirlari(kok, 'kurtarma').map((s) => s.a)).toEqual([{ tur: 'sirlar' }]);

  acik = await uygulamayiAc({ veriKoku: kok, kilit: 'birak' });
  await kilitEkraniBekle(acik.sayfa);
  await expect(acik.sayfa.getByRole('heading', { level: 1, name: KILIT_METIN.sirKurtarmaBaslik })).toHaveCount(0);
  await kapat();

  bozuk();
  const duman = await kosVeBekle(kok, ['--duman']);
  expect(duman.cikisKodu, duman.stderr).toBe(5);
  expect(duman.stderr).toContain('DUMAN_ARKA_UC_HATASI');
  gunlukDenetle(kok, 'L-13', [TEST_PAROLASI, ...anahtarBicimleri(kurtarmaAnahtari)], ['kurtarma', 'kilit-acildi']);
});

test('L-14 — kilit dosyası silinmiş: bozuk kilit ekranı, parola belirleme yok, ağ geçidi gecit-kilitli', async () => {
  test.setTimeout(180_000);
  const kok = await kokHazirla('tohumlu');
  fs.rmSync(path.join(kok, 'kilit.json'));
  acik = await uygulamayiAc({ veriKoku: kok, kilit: 'birak' });
  const { sayfa } = acik;
  const baslik = sayfa.getByRole('heading', { level: 1, name: KILIT_METIN.kilitBozukBaslik, exact: true });
  await expect(baslik).toBeVisible({ timeout: 120_000 });
  await expect(sayfa.getByRole('heading', { level: 1, name: KILIT_METIN.parolaBaslik })).toHaveCount(0);
  expect(await kopruCagir<{ asama: string }>(sayfa, 'acilisDurumu')).toEqual({ asama: 'kilit-bozuk' });
  expect((await kopruCagir<{ tamam: boolean }>(sayfa, 'parolaHazirla', BASKA_PAROLA)).tamam).toBe(false);
  expect(await kopruCagir<unknown>(sayfa, 'oturumAl')).toBeNull();
  const { adres, anonAnahtar } = await baglantiAl(sayfa, KILIT_METIN.kilitBozukBaslik);
  expect(await dogrudanIste(adres, anonAnahtar)).toEqual({ durum: 401, kod: 'gecit-kilitli', satirMi: false });
  expect(await sayfadanIste(sayfa, adres, anonAnahtar)).toEqual({ durum: 401, kod: 'gecit-kilitli', satirMi: false });
  expect(fs.existsSync(path.join(kok, 'kilit.json'))).toBe(false);
});
