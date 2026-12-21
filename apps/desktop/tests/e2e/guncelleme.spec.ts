// Güncelleme pencere testleri (Y8-5 kartı P4, GN-60 – GN-68). Gerçek Electron ve gerçek `electron-updater` sınanır;
// besleme bu bilgisayardaki sahte sunucudur (yardimci/besleme-sunucusu.ts): yalnız `127.0.0.1`, rastgele kapı, "kurucu"
// rastgele bayttır. GitHub'a ya da başka dış adrese istek atılmaz.
//
// Test kipi (K-Y8-24 (a)): güncelleme adresi `uygulamayiAc({ guncellemeAdresi })` ile yalnız paketsiz programa verilir;
// o koşuda `LOCALAPPDATA` kökün içindeki bir alt klasöre çevrilir, kütüphanenin indirdiği dosya oraya düşer ve kökle
// birlikte silinir (gerçek `%LOCALAPPDATA%` altına hiçbir şey yazılmaz). Paketsiz programda kurucu HİÇBİR koşulda
// başlatılmaz (L7): "Güncelle ve yeniden başlat" yedeği alır, arka ucu durdurur, günlüğe `paketsiz` yazar ve kapanır.
//
// Kendiliğinden denetim 60 sn sonra başlar (L2); testler onu beklemez, Ayarlar → Okul → Güncelleme sayfasındaki
// "Denetle" düğmesini kullanır. Her test kendi geçici ASCII kökünü `tohumlu` şablondan kopyalar ve sonunda siler.
// Adres, kapı, klasör yolu, dosya adı, parola ve not metni test çıktısına yazılmaz (karşılaştırmalar `includes` ile).
// Besleme gelen isteklerin yalnız başlık ADLARINI tutar: GN-60 beslemeye kurulum kimliği (`x-user-staging-id`), çerez ve
// yetki başlığı gitmediğini ölçer.
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sonrakiSurum } from '../../arac/paket-kurallari.ts';
import { beslemeBaslat, type SahteBesleme } from './yardimci/besleme-sunucusu.ts';
import { sqlKos } from './yardimci/sql.ts';
import {
  GUNCELLEME_TEST_ONBELLEGI,
  MASAUSTU_KOKU,
  TEST_PAROLASI,
  YEREL_UYGULAMA_VERISI,
  guncellemeBekleyenKlasoru,
  kokSurecleri,
  kokuTemizle,
  kumeSurecleri,
  sablonuKopyala,
  taklitKur,
  tasklistteVarMi,
  uygulamayiAc,
  type AcikUygulama,
} from './yardimci/uygulama.ts';

const KOKEN = 'app://ilkadim';
const GUNCELLEME_YOLU = '/settings/okul/guncelleme';
const KURULU_SURUM = (JSON.parse(fs.readFileSync(path.join(MASAUSTU_KOKU, 'package.json'), 'utf8')) as { version: string }).version;
const SISTEM = process.env.SystemRoot ?? 'C:\\Windows';
const PG_CONTROLDATA = path.join(MASAUSTU_KOKU, '.bin', 'postgresql', 'bin', 'pg_controldata.exe');
const YEDEK_KALIBI = /^ILKADIM-\d{4}-\d{2}-\d{2}-\d{6}-[a-z-]+\.ilkyedek$/;
// Beslemeye gelen hiçbir istekte bulunmaması gereken başlık adları (GN-60).
const YASAK_BESLEME_BASLIKLARI = ['x-user-staging-id', 'cookie', 'authorization'] as const;

// Metinler apps/web `MASAUSTU_METIN.guncelleme`, `.yedek.hatalar`, `.acilisHatasi`, `.tanilama`
// (features/masaustu/messages.ts) ile birebir.
const M = {
  seritEtiketi: 'Güncelleme bildirimi', // guncelleme.seritEtiketi
  serit: (surum: string) => `Yeni sürüm hazır: ${surum}`, // guncelleme.serit
  guncelle: 'Güncelle ve yeniden başlat', // guncelleme.guncelle
  engelToren: 'Kura töreni ekranı açıkken güncelleme kurulamaz. Tören ekranı kapanınca güncelleyebilirsiniz.', // guncelleme.engeller.toren
  onayBaslik: 'Yeni sürüm kurulsun mu?', // guncelleme.onay.baslik
  sonra: 'Sonra', // guncelleme.onay.sonra
  yenidenDene: 'Yeniden dene', // guncelleme.onay.yenidenDene
  yedekAlinamadi: (neden: string) => `Yedek alınamadığı için güncelleme başlatılmadı. ${neden}`, // guncelleme.onay.yedekAlinamadi
  durumEtiketi: 'Güncelleme durumu', // guncelleme.sayfa.durumEtiketi
  guncel: 'Program güncel.', // guncelleme.sayfa.durumlar.guncel
  indiriliyor: (surum: string) => new RegExp(`^${surum.replaceAll('.', '\\.')} sürümü indiriliyor: %\\d{1,3}$`), // .durumlar.indiriliyor
  hazir: (surum: string) => `Yeni sürüm hazır: ${surum}`, // guncelleme.sayfa.durumlar.hazir
  henuzDenetlenmedi: 'Henüz denetlenmedi', // guncelleme.sayfa.henuzDenetlenmedi
  denetle: 'Denetle', // guncelleme.sayfa.denetle
  baglanti:
    'Yeni sürüm olup olmadığı öğrenilemedi. Bilgisayar ağa bağlı değilse bağlandıktan sonra yeniden deneyin.', // .hatalar.baglanti
  dogrulama: 'İndirilen güncelleme dosyası doğrulanamadığı için kurulmayacak. Yeniden denetleyin.', // .hatalar.dogrulama
  kapali: 'Güncelleme yalnız kurulum dosyasıyla yüklenen programda kullanılabilir.', // guncelleme.sayfa.kapali
  kuruluyor: 'Güncelleme kuruluyor', // guncelleme.kuruluyor.baslik
  yedekHatalari: [
    'Bilgisayarda yeterli boş yer yok. Yer açıp yeniden deneyin.', // yedek.hatalar['yer-yok']
    'Yedek klasörüne ulaşılamadı.', // yedek.hatalar['klasor-yok']
    'Yedek yarıda bırakıldı.', // yedek.hatalar.iptal
    'Yedek alınamadı. Lütfen yeniden deneyin.', // yedek.hatalar.bilinmeyen
  ],
  acilisHatasiBaslik: 'İLK ADIM açılamadı', // acilisHatasi.baslik
  kumeSurumu:
    'Verileriniz İLK ADIM\'ın başka bir sürümüyle oluşturulmuş; bu sürüm onları açamaz. Verilerinize dokunulmadı. Önceki sürümü yeniden kurun ya da verilerinizi yedekten geri yükleyin.', // acilisHatasi.nedenler['kume-surumu']
  acilisKapat: 'Kapat', // acilisHatasi.kapat
  tanilamaOlustur: 'Tanılama dosyası oluştur', // tanilama.kaydet
  tanilamaKaydedildi: 'Tanılama dosyası kaydedildi.', // tanilama.kaydedildi
} as const;

// Beslemenin sürüm notu: etiket, betik ve iki satır. Ekranda yalnız düz metin kalmalıdır (L5).
const NOT_IZI = `iz${Date.now().toString(36)}`;
const HAM_NOT = [
  'Bu sürümde neler değişti:',
  '<b>Yoklama</b> ekranı hızlandı.',
  `<script>window.__guncellemeNotuCalisti = true;</script>Sahte surum notu ${NOT_IZI}`,
].join('\n');
const TEMIZ_NOT = ['Bu sürümde neler değişti:', 'Yoklama ekranı hızlandı.', `Sahte surum notu ${NOT_IZI}`].join('\n');

type Kayit = { z: string; d: string; o: string; a?: Record<string, unknown> };

const kokler: string[] = [];
const beslemeler: SahteBesleme[] = [];
let acik: AcikUygulama | undefined;

test.describe.configure({ mode: 'serial' });

test.afterEach(async () => {
  await kapat();
  while (beslemeler.length > 0) await beslemeler.pop()?.kapat();
});

test.afterAll(async () => {
  for (const kok of kokler) {
    kokuTemizle(kok);
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
});

// --- kök, besleme ve uygulama -------------------------------------------------------------------------------------

async function geciciKlasor(onek: string): Promise<string> {
  const yol = await fs.promises.mkdtemp(path.join(os.tmpdir(), onek));
  kokler.push(yol);
  return yol;
}

async function kokKur(): Promise<string> {
  const kok = await geciciKlasor('ilkadim-e2e-guncelleme-');
  await fs.promises.rm(kok, { recursive: true, force: true });
  await sablonuKopyala(kok, 'tohumlu');
  return kok;
}

async function besleme(secenek: Parameters<typeof beslemeBaslat>[0] = {}): Promise<SahteBesleme> {
  const b = await beslemeBaslat({ notlar: HAM_NOT, yeniSurum: sonrakiSurum(KURULU_SURUM), ...secenek });
  beslemeler.push(b);
  return b;
}

async function kapat(): Promise<void> {
  if (acik === undefined) return;
  const a = acik;
  acik = undefined;
  await taklitKur(a.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
  await a.kapat();
}

async function ac(
  kok: string,
  secenek: { guncellemeAdresi?: string; kilit?: 'ac' | 'birak' } = {},
): Promise<{ uygulama: ElectronApplication; sayfa: Page }> {
  await kapat();
  acik = await uygulamayiAc({ veriKoku: kok, kilit: secenek.kilit ?? 'ac', guncellemeAdresi: secenek.guncellemeAdresi });
  await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  return { uygulama: acik.uygulama, sayfa: acik.sayfa };
}

function sql(metin: string): Promise<string> {
  if (acik === undefined) throw new Error('uygulama açık değil');
  return sqlKos(acik.uygulama, acik.veriKoku, metin);
}

/** Veride bir değişiklik: tohumdaki ilk sınıfın eşi verilen adla eklenir. */
const sinifEkle = (ad: string): string => `insert into public.classes (organization_id, name, academic_year, location_id)
  select organization_id, '${ad}', academic_year, location_id from public.classes order by created_at limit 1;`;
const sinifSay = (ad: string): string => `select count(*) from public.classes where name = '${ad}';`;

/** Programın çıkışı: en çok `ms` beklenir; çıkmazsa null. */
async function cikisiBekle(uygulama: ElectronApplication, ms: number): Promise<number | null> {
  const surec = uygulama.process();
  if (surec.exitCode !== null) return surec.exitCode;
  const cikis = new Promise<number | null>((coz) => surec.once('exit', (kod) => coz(kod)));
  return Promise.race([cikis, new Promise<null>((coz) => setTimeout(() => coz(null), ms))]);
}

/** Ana pencere kullanıcının çarpıya basması gibi kapatılır (Playwright `close()` değil). */
async function pencereyiKapat(uygulama: ElectronApplication): Promise<void> {
  await uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close()).catch(() => undefined);
}

/** Kümenin durumu (`pg_controldata`; uygulama kapalıyken okunur). */
function kumeDurumu(kok: string): string {
  const cikti = execFileSync(PG_CONTROLDATA, ['-D', path.join(kok, 'pg')], {
    encoding: 'latin1',
    windowsHide: true,
    env: { SystemRoot: SISTEM, PATH: path.join(SISTEM, 'System32') },
  });
  return /Database cluster state:\s*([^\r\n]+)/.exec(cikti)?.[1]?.trim() ?? '';
}

// --- günlük ve sızıntı --------------------------------------------------------------------------------------------

function gunlukMetni(kok: string): string {
  const dosya = path.join(kok, 'gunluk', 'ilkadim.log');
  return fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
}

function olaylar(kok: string, olay: string): Kayit[] {
  return gunlukMetni(kok)
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit)
    .filter((s) => s.o === olay);
}

/** Günlükteki olay adları ve durumları (hata iletisi için; yol ve değer taşımaz). */
function gunlukOzeti(kok: string): string {
  return gunlukMetni(kok)
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit)
    .map((s) => `${s.o}${typeof s.a?.durum === 'string' ? `:${s.a.durum}` : ''}`)
    .join(' ');
}

const kurulumAdimlari = (kok: string): unknown[] => olaylar(kok, 'guncelleme-kurulum').map((s) => s.a);

/** Metinde besleme adresi, kapı, kök yolu, dosya adı, not metni ve parola geçmez (GN-67). */
function sizintiYok(metin: string, kok: string, b: SahteBesleme, ad: string): void {
  const yasaklar: Array<[string, string]> = [
    [b.adres, 'besleme adresi'],
    ['127.0.0.1', 'yerel adres'],
    [`:${b.kapi}/`, 'kapı numarası'],
    [`:${b.kapi}"`, 'kapı numarası'],
    ['/besleme', 'besleme yolu'],
    [b.dosyaAdi, 'kurucu dosya adı'],
    ['sahte-kurucu', 'kurucu dosya adı'],
    [NOT_IZI, 'not metni'],
    ['Yoklama', 'not metni'],
    ['<script', 'not metni'],
    [kok, 'kök yolu'],
    [kok.replaceAll('\\', '/'), 'kök yolu'],
    [kok.replaceAll('\\', '\\\\'), 'kök yolu'],
    ['ilkadim-e2e-', 'kök adı'],
    [YEREL_UYGULAMA_VERISI, 'önbellek yolu'],
    [GUNCELLEME_TEST_ONBELLEGI, 'önbellek adı'],
    ['guncelleme-test.yml', 'ayar dosyası adı'],
    ['pending', 'önbellek yolu'],
    [TEST_PAROLASI, 'parola'],
  ];
  for (const [yasak, neden] of yasaklar) expect(metin.includes(yasak), `${ad}: ${neden}`).toBe(false);
}

// --- ekran --------------------------------------------------------------------------------------------------------

function icerik(sayfa: Page) {
  return sayfa.locator('main#icerik');
}

async function gezin(sayfa: Page, yol: string): Promise<void> {
  await sayfa.goto(`${KOKEN}${yol}`);
  await expect(icerik(sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });
}

function serit(sayfa: Page) {
  return sayfa.getByRole('status', { name: M.seritEtiketi, exact: true });
}

function durumSatiri(sayfa: Page) {
  return icerik(sayfa).getByRole('status', { name: M.durumEtiketi, exact: true }).locator('p').first();
}

function denetleDugmesi(sayfa: Page) {
  return icerik(sayfa).getByRole('button', { name: M.denetle, exact: true });
}

function onayPenceresi(sayfa: Page) {
  return sayfa.getByRole('dialog', { name: M.onayBaslik, exact: true });
}

function toastlar(sayfa: Page) {
  return sayfa.locator('[data-sonner-toast]');
}

/** Güncelleme sayfasına gider ve "Denetle"ye basar. */
async function denetle(sayfa: Page): Promise<void> {
  if (new URL(sayfa.url()).pathname !== GUNCELLEME_YOLU) await gezin(sayfa, GUNCELLEME_YOLU);
  await expect(denetleDugmesi(sayfa)).toBeEnabled({ timeout: 30_000 });
  await denetleDugmesi(sayfa).click();
}

/** "Denetle" → indirme biter → sayfa hazır sürümü, şerit hazır sürümü gösterir. */
async function hazirla(sayfa: Page, b: SahteBesleme): Promise<void> {
  await denetle(sayfa);
  await expect(durumSatiri(sayfa)).toHaveText(M.hazir(b.yeniSurum), { timeout: 60_000 });
  await expect(serit(sayfa)).toBeVisible({ timeout: 30_000 });
  await expect(serit(sayfa)).toContainText(M.serit(b.yeniSurum));
}

/** Bekleyen klasöründeki dosya adları (klasör yoksa boş). */
function bekleyenler(kok: string): string[] {
  const dizin = guncellemeBekleyenKlasoru(kok);
  return fs.existsSync(dizin) ? fs.readdirSync(dizin) : [];
}

function yedekler(kok: string): string[] {
  const dizin = path.join(kok, 'yedekler');
  if (!fs.existsSync(dizin) || !fs.statSync(dizin).isDirectory()) return [];
  return fs.readdirSync(dizin).filter((ad) => YEDEK_KALIBI.test(ad)).sort();
}

/** `<kök>\yedekler` kenara alınır, yerine aynı adda dosya konur; dönen işlev engeli kaldırır. */
async function yedeklerEngelle(kok: string): Promise<() => Promise<void>> {
  const dizin = path.join(kok, 'yedekler');
  const kenar = path.join(kok, 'yedekler-kenar');
  if (fs.existsSync(dizin)) await fs.promises.rename(dizin, kenar);
  await fs.promises.writeFile(dizin, 'engel');
  return async () => {
    await fs.promises.rm(dizin, { force: true });
    if (fs.existsSync(kenar)) await fs.promises.rename(kenar, dizin);
  };
}

/**
 * Kapı ekranı program kapanmadan hemen önce kısa bir süre görünür; yoklamalı `expect` onu kaçırabilir. Bu yüzden her
 * sayfa yüklemesine bir gözlemci konur: verilen metinli görünür `h1` DOM'a girdiği an teste bildirilir.
 */
async function basligiIzle(sayfa: Page, metin: string): Promise<() => boolean> {
  let goruldu = false;
  await sayfa.exposeFunction('__ilkadimBaslikGoruldu', () => {
    goruldu = true;
  });
  await sayfa.addInitScript((aranan: string) => {
    const bildir = (window as unknown as { __ilkadimBaslikGoruldu: () => void }).__ilkadimBaslikGoruldu;
    const bak = (): void => {
      for (const h of Array.from(document.querySelectorAll('h1'))) {
        if (h.textContent === aranan && h.checkVisibility()) bildir();
      }
    };
    new MutationObserver(bak).observe(document, { childList: true, subtree: true, characterData: true });
  }, metin);
  return () => goruldu;
}

/** Sayfanın konsol hataları ve yakalanmamış hataları sayılır (metin yazılmaz). */
function konsolHatalariniSay(sayfa: Page): () => number {
  let sayi = 0;
  sayfa.on('console', (ileti) => {
    if (ileti.type() === 'error') sayi += 1;
  });
  sayfa.on('pageerror', () => {
    sayi += 1;
  });
  return () => sayi;
}

// --- testler ------------------------------------------------------------------------------------------------------

test('GN-60 — yeni sürüm: "Denetle"den sonra sayfa indirmeyi sonra hazır sürümü gösterir, şerit çıkar, sürüm notu düz metindir', async () => {
  test.setTimeout(300_000);
  const kok = await kokKur();
  const b = await besleme({ akisSuresiMs: 12_000 });
  const { sayfa } = await ac(kok, { guncellemeAdresi: b.adres });
  await gezin(sayfa, GUNCELLEME_YOLU);
  await expect(durumSatiri(sayfa)).toHaveText(M.guncel);
  await expect(icerik(sayfa).getByText(KURULU_SURUM, { exact: true })).toBeVisible();
  await expect(icerik(sayfa).getByText(M.henuzDenetlenmedi, { exact: true })).toBeVisible();
  await expect(serit(sayfa)).toHaveCount(0);

  await denetle(sayfa);
  await expect(durumSatiri(sayfa)).toHaveText(M.indiriliyor(b.yeniSurum), { timeout: 30_000 });
  await expect(serit(sayfa), 'indirilirken şerit yok').toHaveCount(0);
  await expect(durumSatiri(sayfa)).toHaveText(M.hazir(b.yeniSurum), { timeout: 60_000 });
  await expect(serit(sayfa)).toBeVisible({ timeout: 30_000 });
  await expect(serit(sayfa)).toContainText(M.serit(b.yeniSurum));
  await expect(icerik(sayfa).getByText(M.henuzDenetlenmedi, { exact: true })).toHaveCount(0);
  // Kütüphane `latest.yml`i ve kurucuyu aynı kökenden istedi; kurucu bekleyen klasöründe.
  const istekler = b.istekler();
  expect(istekler.some((i) => i.yol.endsWith('/latest.yml')), 'latest.yml isteği').toBe(true);
  expect(istekler.some((i) => i.yol.endsWith(`/${b.dosyaAdi}`)), 'kurucu isteği').toBe(true);
  // Beslemeye kurulum kimliği (kütüphanenin `x-user-staging-id` başlığı), çerez ve yetki başlığı gitmez.
  for (const i of istekler) {
    for (const yasak of YASAK_BESLEME_BASLIKLARI) {
      expect(i.basliklar.includes(yasak), `${i.yontem} isteğinde ${yasak} başlığı`).toBe(false);
    }
  }
  expect(bekleyenler(kok).includes(b.dosyaAdi), 'indirilen kurucu bekleyen klasöründe').toBe(true);

  await serit(sayfa).getByRole('button', { name: M.guncelle, exact: true }).click();
  const pencere = onayPenceresi(sayfa);
  await expect(pencere).toBeVisible();
  const not = pencere.getByTestId('guncelleme-notlari');
  await expect(not).toBeVisible();
  expect(await not.evaluate((el) => el.textContent)).toBe(TEMIZ_NOT);
  // Not HTML olarak yorumlanmadı: içinde öğe yok, etiket metin olarak da görünmüyor, betik çalışmadı.
  await expect(not.locator('*')).toHaveCount(0);
  expect(await sayfa.evaluate(() => (window as unknown as { __guncellemeNotuCalisti?: unknown }).__guncellemeNotuCalisti)).toBeUndefined();
  await pencere.getByRole('button', { name: M.sonra, exact: true }).click();
  await expect(pencere).toHaveCount(0);
  // "Sonra" kurulum başlatmaz.
  expect(kurulumAdimlari(kok)).toEqual([]);
  expect(olaylar(kok, 'guncelleme-indirme').map((s) => s.a)).toEqual([
    { durum: 'basladi', surum: b.yeniSurum },
    { durum: 'tamam', surum: b.yeniSurum },
  ]);
  sizintiYok(gunlukMetni(kok), kok, b, 'günlük');
});

test('GN-61 — "Güncelle ve yeniden başlat": güncelleme yedeği, kapı ekranı, çıkış 0, sıra yedek → durdurma → kurucu (paketsiz); yeniden açılış kurtarmasız ve veri tam', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur();
  const b = await besleme();
  const { uygulama, sayfa } = await ac(kok, { guncellemeAdresi: b.adres });
  const sinif = `Guncelleme Sinifi ${NOT_IZI}`;
  await sql(sinifEkle(sinif));
  await hazirla(sayfa, b);
  const once = yedekler(kok);

  await serit(sayfa).getByRole('button', { name: M.guncelle, exact: true }).click();
  const pencere = onayPenceresi(sayfa);
  await expect(pencere).toBeVisible();
  const kapiGorundu = await basligiIzle(sayfa, M.kuruluyor);
  await pencere.getByRole('button', { name: M.guncelle, exact: true }).click();
  expect(await cikisiBekle(uygulama, 120_000), gunlukOzeti(kok)).toBe(0);
  expect(kapiGorundu(), 'kapı sayfasında "Güncelleme kuruluyor" ekranı').toBe(true);
  await kapat();

  // Sıra (L6, L7): yedek → durdurma → kurucu `paketsiz`; kapanış yedeği alınmadı.
  expect(kurulumAdimlari(kok), gunlukOzeti(kok)).toEqual([
    { adim: 'yedek', durum: 'tamam' },
    { adim: 'durdurma', durum: 'tamam' },
    { adim: 'kurucu', durum: 'paketsiz' },
  ]);
  expect(olaylar(kok, 'kapanis-yedegi')).toEqual([]);
  const yeni = yedekler(kok).filter((ad) => !once.includes(ad));
  expect(yeni).toHaveLength(1);
  expect(yeni[0]).toMatch(/-guncelleme\.ilkyedek$/);
  // Küme temiz durdu.
  expect(fs.existsSync(path.join(kok, 'pg', 'postmaster.pid')), 'postmaster.pid').toBe(false);
  expect(kumeSurecleri(kok)).toEqual([]);
  expect(kumeDurumu(kok)).toBe('shut down');
  sizintiYok(gunlukMetni(kok), kok, b, 'günlük');

  // Aynı kökle yeniden açılış (güncelleme adresi verilmeden): kurtarma yok, kayıt yerinde, beslemeye istek yok.
  const pgGunlugu = path.join(kok, 'gunluk', 'pg.log');
  const pgOnce = fs.existsSync(pgGunlugu) ? fs.statSync(pgGunlugu).size : 0;
  const istekOnce = b.istekSayisi();
  const { sayfa: ikinci } = await ac(kok);
  await expect(icerik(ikinci).locator('h1').first()).toBeVisible({ timeout: 60_000 });
  const pgYeni = fs.readFileSync(pgGunlugu).subarray(pgOnce).toString('latin1');
  expect(pgYeni.includes('automatic recovery'), 'pg.log: kurtarma satırı').toBe(false);
  expect(pgYeni.includes('was not properly shut down'), 'pg.log: düzgün kapanmadı satırı').toBe(false);
  expect(olaylar(kok, 'arka-uc-hazir').at(-1)?.a?.kurulum).toBe('mevcut');
  expect(await sql(sinifSay(sinif))).toBe('1');
  expect(b.istekSayisi(), 'adres verilmeyen programdan beslemeye istek').toBe(istekOnce);
});

test('GN-62 — özeti yanlış besleme: doğrulama hatası, şerit yok, kurucu kalmaz; besleme düzelince "Denetle" hazır yapar', async () => {
  test.setTimeout(300_000);
  const kok = await kokKur();
  const b = await besleme({ kip: 'ozet-yanlis' });
  const { sayfa } = await ac(kok, { guncellemeAdresi: b.adres });

  await denetle(sayfa);
  await expect(icerik(sayfa).getByText(M.dogrulama, { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(durumSatiri(sayfa)).toHaveText(M.guncel);
  await expect(serit(sayfa)).toHaveCount(0);
  expect(b.istekler().some((i) => i.yol.endsWith(`/${b.dosyaAdi}`)), 'kurucu indirildi').toBe(true);
  expect(bekleyenler(kok).filter((ad) => ad.endsWith('.exe') || ad === b.dosyaAdi), 'bekleyen klasöründe kurucu').toEqual([]);
  expect(olaylar(kok, 'guncelleme-indirme').map((s) => s.a?.durum)).toEqual(['basladi', 'dogrulama']);

  await b.kipAyarla('dogru');
  await denetle(sayfa);
  await expect(durumSatiri(sayfa)).toHaveText(M.hazir(b.yeniSurum), { timeout: 60_000 });
  await expect(icerik(sayfa).getByText(M.dogrulama, { exact: true })).toHaveCount(0);
  await expect(serit(sayfa)).toBeVisible({ timeout: 30_000 });
  expect(bekleyenler(kok).includes(b.dosyaAdi), 'doğru özetle indirilen kurucu bekleyen klasöründe').toBe(true);
  sizintiYok(gunlukMetni(kok), kok, b, 'günlük');
});

test('GN-63 — yedek alınamazken güncelleme: onay penceresi yedek hatasını gösterir, program çalışmayı sürdürür, kurucu adımı yok', async () => {
  test.setTimeout(300_000);
  const kok = await kokKur();
  const b = await besleme();
  const { sayfa } = await ac(kok, { guncellemeAdresi: b.adres });
  await hazirla(sayfa, b);

  const engeliKaldir = await yedeklerEngelle(kok);
  try {
    await serit(sayfa).getByRole('button', { name: M.guncelle, exact: true }).click();
    const pencere = onayPenceresi(sayfa);
    await pencere.getByRole('button', { name: M.guncelle, exact: true }).click();
    // Yedek hatası var olan yedek metinlerinden biriyle söylenir (hangisi olduğu yedek çekirdeğinin işidir).
    const kacis = (metin: string): string => metin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const beklenen = new RegExp(`^(${M.yedekHatalari.map((h) => kacis(M.yedekAlinamadi(h))).join('|')})$`);
    await expect(pencere.getByRole('alert')).toHaveText(beklenen, { timeout: 120_000 });
    await expect(pencere.getByRole('button', { name: M.yenidenDene, exact: true })).toBeVisible();
    await pencere.getByRole('button', { name: M.sonra, exact: true }).click();
    await expect(pencere).toHaveCount(0);

    // Program olduğu gibi çalışır: bir kayıt eklenir ve okunur, sayfa açık, şerit yerinde.
    const sinif = `Yedeksiz Sinif ${NOT_IZI}`;
    await sql(sinifEkle(sinif));
    expect(await sql(sinifSay(sinif))).toBe('1');
    await gezin(sayfa, '/');
    await expect(serit(sayfa)).toBeVisible({ timeout: 30_000 });
    expect(kurulumAdimlari(kok), gunlukOzeti(kok)).toEqual([{ adim: 'yedek', durum: 'hata' }]);
    expect(olaylar(kok, 'kilitlendi')).toEqual([]);
  } finally {
    await kapat();
    await engeliKaldir();
  }
  expect(kurulumAdimlari(kok)).toEqual([{ adim: 'yedek', durum: 'hata' }]);
  sizintiYok(gunlukMetni(kok), kok, b, 'günlük');
});

test('GN-64 — kapalı besleme: elle denetimde "öğrenilemedi", şerit / bildirim / konsol hatası yok, öbür ekranlar çalışır; eski sürüm: "güncel"', async () => {
  test.setTimeout(300_000);
  const kok = await kokKur();
  const b = await besleme({ kip: 'kapali' });
  const { sayfa } = await ac(kok, { guncellemeAdresi: b.adres });
  const konsolHatalari = konsolHatalariniSay(sayfa);

  const basladi = Date.now();
  await denetle(sayfa);
  await expect(icerik(sayfa).getByText(M.baglanti, { exact: true })).toBeVisible({ timeout: 30_000 });
  const sureMs = Date.now() - basladi;
  console.info(`GN64_OLCUM ${JSON.stringify({ hataMs: sureMs })}`);
  expect(sureMs).toBeLessThan(60_000);
  await expect(durumSatiri(sayfa)).toHaveText(M.guncel);
  await expect(serit(sayfa)).toHaveCount(0);
  await expect(toastlar(sayfa)).toHaveCount(0);
  expect(b.istekSayisi(), 'kapalı kapıya istek ulaşmadı').toBe(0);

  // Öbür ekranlar çalışır.
  await gezin(sayfa, '/');
  await gezin(sayfa, '/settings/hesabim');
  await expect(serit(sayfa)).toHaveCount(0);
  await expect(toastlar(sayfa)).toHaveCount(0);

  // Eski sürüm veren besleme: "güncel", hata metni kalkar.
  await b.kipAyarla('eski-surum');
  await denetle(sayfa);
  await expect(durumSatiri(sayfa)).toHaveText(M.guncel, { timeout: 30_000 });
  await expect(icerik(sayfa).getByText(M.baglanti, { exact: true })).toHaveCount(0, { timeout: 30_000 });
  await expect(icerik(sayfa).getByText(M.henuzDenetlenmedi, { exact: true })).toHaveCount(0);
  await expect(serit(sayfa)).toHaveCount(0);
  expect(b.istekler().some((i) => i.yol.endsWith(`/${b.dosyaAdi}`)), 'eski sürümde kurucu istenmez').toBe(false);
  expect(olaylar(kok, 'guncelleme-denetim').map((s) => s.a)).toEqual([
    { tur: 'elle', durum: 'baglanti' },
    { tur: 'elle', durum: 'guncel' },
  ]);
  expect(olaylar(kok, 'guncelleme-indirme')).toEqual([]);
  expect(olaylar(kok, 'konsol-hata')).toEqual([]);
  expect(konsolHatalari(), 'sayfa konsol hatası').toBe(0);
  sizintiYok(gunlukMetni(kok), kok, b, 'günlük');
});

test('GN-65 — tören penceresi açıkken şeridin düğmesi kapalıdır ve nedeni yazar; pencere kapanınca açılır', async () => {
  test.setTimeout(300_000);
  const kok = await kokKur();
  const b = await besleme();
  const { uygulama, sayfa } = await ac(kok, { guncellemeAdresi: b.adres });
  await hazirla(sayfa, b);
  await gezin(sayfa, '/');
  const dugme = serit(sayfa).getByRole('button', { name: M.guncelle, exact: true });
  await expect(dugme).toBeEnabled();

  // Sahne Modu penceresi Kura ekranındaki bağlantının biçimiyle açılır (yalnız adres ölçülür: `sahneAdresiMi`).
  const yeniPencere = uygulama.waitForEvent('window');
  await sayfa.evaluate((adres) => {
    const baglanti = document.createElement('a');
    baglanti.href = adres;
    baglanti.target = '_blank';
    baglanti.rel = 'noreferrer';
    document.body.append(baglanti);
    baglanti.click();
    baglanti.remove();
  }, `/lottery/sahne/${randomUUID()}`);
  await yeniPencere;
  expect(await uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(2);

  await gezin(sayfa, '/');
  await expect(dugme).toBeDisabled({ timeout: 30_000 });
  await expect(serit(sayfa).getByText(M.engelToren, { exact: true })).toBeVisible();

  await uygulama.evaluate(({ BrowserWindow }) => {
    for (const p of BrowserWindow.getAllWindows()) if (p.webContents.getURL().includes('/lottery/sahne/')) p.close();
  });
  await expect.poll(() => uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), { timeout: 30_000 }).toBe(1);
  await gezin(sayfa, '/');
  await expect(dugme).toBeEnabled({ timeout: 30_000 });
  await expect(serit(sayfa).getByText(M.engelToren, { exact: true })).toHaveCount(0);
  expect(kurulumAdimlari(kok)).toEqual([]);
  sizintiYok(gunlukMetni(kok), kok, b, 'günlük');
});

test('GN-66 — hazır güncelleme varken pencere çarpıyla kapatılır: olağan kapanış, kurulum olayı yok', async () => {
  test.setTimeout(300_000);
  const kok = await kokKur();
  const b = await besleme();
  const { uygulama, sayfa } = await ac(kok, { guncellemeAdresi: b.adres });
  await hazirla(sayfa, b);
  const once = yedekler(kok);

  await pencereyiKapat(uygulama);
  expect(await cikisiBekle(uygulama, 60_000), gunlukOzeti(kok)).toBe(0);
  await kapat();
  expect(kurulumAdimlari(kok)).toEqual([]);
  expect(olaylar(kok, 'arka-uc-durdu')).toHaveLength(1);
  expect(yedekler(kok)).toEqual(once);
  expect(fs.existsSync(path.join(kok, 'pg', 'postmaster.pid')), 'postmaster.pid').toBe(false);
  sizintiYok(gunlukMetni(kok), kok, b, 'günlük');
});

test('GN-67 — günlükte ve tanılama dosyasında adres, kapı, yol, dosya adı ve not yok; adres verilmeyen program beslemeye hiç istek atmaz', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur();
  const hedef = await geciciKlasor('ilkadim-e2e-guncelleme-hedef-');
  const b = await besleme({ kip: 'ozet-yanlis' });
  const { uygulama, sayfa } = await ac(kok, { guncellemeAdresi: b.adres });
  // Denetimin, indirmenin ve hatanın her olayı günlüğe düşsün: önce yanlış özet, sonra doğru, sonra kapalı besleme.
  await denetle(sayfa);
  await expect(icerik(sayfa).getByText(M.dogrulama, { exact: true })).toBeVisible({ timeout: 60_000 });
  await b.kipAyarla('dogru');
  await hazirla(sayfa, b);
  await b.kipAyarla('kapali');
  await denetle(sayfa);
  await expect(icerik(sayfa).getByText(M.baglanti, { exact: true })).toBeVisible({ timeout: 30_000 });

  const yol = path.join(hedef, 'tanilama-gn67.txt');
  await taklitKur(uygulama, { kaydetYolu: yol, mesajKutusuSecimi: 1 });
  await gezin(sayfa, '/settings/hesabim');
  await icerik(sayfa).getByRole('button', { name: M.tanilamaOlustur, exact: true }).click();
  await expect(sayfa.locator('[data-sonner-toast]').filter({ hasText: M.tanilamaKaydedildi })).toBeVisible({ timeout: 30_000 });
  const tanilama = fs.readFileSync(yol, 'utf8');
  expect(tanilama).toContain('guncelleme-denetim');
  expect(tanilama).toContain('guncelleme-indirme');
  sizintiYok(tanilama, kok, b, 'tanılama dosyası');
  expect(tanilama.includes(':\\'), 'tanılama dosyası: Windows yolu').toBe(false);
  expect(tanilama.includes(os.userInfo().username), 'tanılama dosyası: kullanıcı adı').toBe(false);
  await kapat();
  const gunluk = gunlukMetni(kok);
  expect(gunluk).toContain('"o":"guncelleme-denetim"');
  sizintiYok(gunluk, kok, b, 'günlük');
  expect(gunluk.includes(':\\\\'), 'günlük: Windows yolu').toBe(false);

  // Güncelleme adresi verilmeden açılan program: "Denetle" kapalı, nedeni yazılı, beslemeye 0 istek.
  const ikinciBesleme = await besleme();
  const { sayfa: ikinci } = await ac(await kokKur());
  await gezin(ikinci, GUNCELLEME_YOLU);
  await expect(denetleDugmesi(ikinci)).toBeDisabled();
  await expect(icerik(ikinci).getByText(M.kapali, { exact: true })).toBeVisible();
  expect(ikinciBesleme.istekSayisi(), 'adres verilmeyen programdan beslemeye istek').toBe(0);
});

test('GN-68 — PG_VERSION 16: hata ekranı küme sürümü metniyle açılır, postgres başlamaz; dosya geri alınınca program açılır', async () => {
  test.setTimeout(300_000);
  const kok = await kokKur();
  const surumDosyasi = path.join(kok, 'pg', 'PG_VERSION');
  const asil = fs.readFileSync(surumDosyasi);
  fs.writeFileSync(surumDosyasi, '16\n');

  const { uygulama, sayfa } = await ac(kok, { kilit: 'birak' });
  await expect(sayfa.getByRole('heading', { level: 1, name: M.acilisHatasiBaslik, exact: true })).toBeVisible({ timeout: 120_000 });
  await expect(sayfa.getByText(M.kumeSurumu, { exact: true })).toBeVisible();
  expect(fs.existsSync(path.join(kok, 'pg', 'postmaster.pid')), 'postmaster.pid').toBe(false);
  expect(kumeSurecleri(kok)).toEqual([]);
  const postgrest = kokSurecleri(kok).postgrest;
  if (postgrest !== null) expect(tasklistteVarMi(postgrest, 'postgrest.exe')).toBe(false);
  expect(olaylar(kok, 'kume-surumu-uyusmuyor').map((s) => s.a)).toEqual([{ kume: 16, program: 17 }]);
  expect(fs.readFileSync(surumDosyasi, 'utf8')).toBe('16\n');

  await sayfa.getByRole('button', { name: M.acilisKapat, exact: true }).click();
  expect(await cikisiBekle(uygulama, 30_000)).toBe(0);
  await kapat();

  fs.writeFileSync(surumDosyasi, asil);
  const { sayfa: ikinci } = await ac(kok);
  await expect(icerik(ikinci).locator('h1').first()).toBeVisible({ timeout: 60_000 });
  expect(await sql('select count(*) > 0 from public.children;')).toBe('t');
});
