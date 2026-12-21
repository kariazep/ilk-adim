// Yedeğin günlük kullanımı pencere testleri (Y8-3 kartı P4, YP-1 – YP-9). Her test kendi geçici ASCII kökünü şablondan
// kopyalar ve sonunda siler; yedek klasörü de testin kendi geçici klasörüdür (gerçek Google Drive klasörüne yazılmaz).
// Windows'un klasör penceresi `taklitKur` ile yanıtlanır (`klasorYolu`); gerçek pencere açılmaz.
//
// Şablon (yardimci/sablon.ts): `tohumlu` kökte klasör adımı "Şimdilik geç" ile geçilmiş ve şablon kapanmadan önce bir
// "elle" yedek alınmıştır; kopyalanan kökte açılışın ilk turu yedek almaz (YP-2 bunu ölçer).
//
// Yedeği yavaşlatma (YP-4): kapanış yedeğinin sürerken durdurulabilmesi için oturum sırasında dosya deposuna kaydı
// olmayan büyük dosyalar konur (yedek onları da okur). Kaydı olmayan dosyayı yetim temizliği yalnız açılışta siler.
//
// Engel (YP-6, YP-7, YP-9): `<kök>\yedekler` klasörü kenara alınır ve yerine aynı adda bir dosya konur; engel testin
// kendi kökündedir ve `finally`de kaldırılır.
//
// Kurtarma anahtarı, parola, klasör ve dosya yolları test çıktısına yazılmaz; günlükte yol olmadığı ölçülür.
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { yedekBasligiOku, yedegiAc } from '../../src/cekirdek/yedek/kapsayici.ts';
import { ANA_MESAJLAR } from '../../src/mesajlar/ana.ts';
import { sqlKos } from './yardimci/sql.ts';
import {
  KILIT_METIN,
  TEST_PAROLASI,
  YEDEK_METIN,
  betiktenTikla,
  kilitBasligi,
  kokSurecleri,
  kokuTemizle,
  kumeSurecleri,
  parolaBelirle,
  sablonuKopyala,
  sihirbaziDoldur,
  sihirbaziGonder,
  taklitKaydi,
  taklitKur,
  tasklistteVarMi,
  uygulamayiAc,
  type AcikUygulama,
  type SablonAdi,
} from './yardimci/uygulama.ts';

const KOKEN = 'app://ilkadim';
const SISTEM = process.env.SystemRoot ?? 'C:\\Windows';
const YEDEK_KALIBI = /^ILKADIM-\d{4}-\d{2}-\d{2}-\d{6}-[a-z-]+\.ilkyedek$/;
// Yalnız iptal edilebilen (geri alınması güvenli) bir migration: üç `revoke` satırı, yeniden koşması zararsızdır.
const YENIDEN_KOSAN_GOC = '20260823100000';

// Metinler apps/web ile birebir: MASAUSTU_METIN.yedek, .imha, .kurtarmaYenileme, .kurtarmaAnahtari ve açılış hata
// ekranı (features/masaustu/messages.ts).
const M = {
  sonuc: {
    secildi: 'Yedek klasörü seçildi.', // yedek.klasorSonuc.secildi
    alindi: 'Yedek alındı ve yedek klasörüne kopyalandı.', // yedek.sayfa.alindi
    kopyaOlmadi: 'Yedek alındı ama yedek klasörüne kopyalanamadı. İLK ADIM kısa süre sonra yeniden dener.', // yedek.sayfa.kopyaOlmadi
  },
  sayfa: {
    simdiYedekle: 'Şimdi yedekle', // yedek.sayfa.simdiYedekle
    kopyaBekliyor: 'Son yedek klasöre henüz kopyalanmadı. İLK ADIM birkaç dakikada bir yeniden dener.', // yedek.sayfa.kopyaBekliyor
  },
  hataBilinmeyen: 'Yedek alınamadı. Lütfen yeniden deneyin.', // yedek.hatalar.bilinmeyen
  imha: {
    seritEtiketi: 'Bekleyen imha uyarısı', // imha.seritEtiketi
    incele: 'İncele', // imha.incele
    kartBaslik: 'Bekleyen imha', // imha.kartBaslik
    onayaGec: 'Gözden geçir ve onayla', // imha.onayaGec
    pencereBaslik: 'Bekleyen imha — onaylıyor musunuz?', // imha.pencereBaslik
    onayla: 'Onayla ve sil', // imha.onayla
    yedekAlinamadi: 'Yedek alınamadığı için hiçbir kayıt silinmedi.', // imha.yedekAlinamadi
  },
  acilisHatasi: {
    baslik: 'İLK ADIM açılamadı', // acilisHatasi.baslik
    yedek: 'Program güncellenirken yedek alınamadı. Verilerinize dokunulmadı.', // acilisHatasi.nedenler.yedek
  },
  yenileme: {
    dugme: 'Kurtarma anahtarını yenile', // kurtarmaYenileme.dugme
    parola: 'Uygulama parolası', // kurtarmaYenileme.parola
    olustur: 'Yeni anahtar oluştur', // kurtarmaYenileme.olustur
    yenilendi: 'Kurtarma anahtarı yenilendi.', // kurtarmaYenileme.yenilendi
  },
} as const;

type Kayit = { z: string; d: string; o: string; a?: Record<string, unknown> };
type Kopru = {
  acilisDurumu(): Promise<unknown>;
  yedekDurumu(): Promise<{ kopyaBekliyor: boolean; suren: unknown } | null>;
  yedekAl(): Promise<unknown>;
};

const kokler: string[] = [];
let acik: AcikUygulama | undefined;

test.describe.configure({ mode: 'serial' });

test.afterEach(async () => {
  await kapat();
});

test.afterAll(async () => {
  for (const kok of kokler) {
    kokuTemizle(kok);
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
});

// --- kök, klasör ve süreç -----------------------------------------------------------------------------------------

async function geciciKlasor(onek: string): Promise<string> {
  const yol = await fs.promises.mkdtemp(path.join(os.tmpdir(), onek));
  kokler.push(yol);
  return yol;
}

async function kokKur(sablon: SablonAdi): Promise<string> {
  const kok = await geciciKlasor('ilkadim-e2e-yedek-');
  await fs.promises.rm(kok, { recursive: true, force: true });
  await sablonuKopyala(kok, sablon);
  return kok;
}

async function kapat(): Promise<void> {
  if (acik === undefined) return;
  const a = acik;
  acik = undefined;
  await taklitKur(a.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
  await a.kapat();
}

async function ac(kok: string, kilit: 'ac' | 'birak' = 'ac'): Promise<{ uygulama: ElectronApplication; sayfa: Page }> {
  await kapat();
  acik = await uygulamayiAc({ veriKoku: kok, kilit });
  await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  return { uygulama: acik.uygulama, sayfa: acik.sayfa };
}

function sql(metin: string): Promise<string> {
  if (acik === undefined) throw new Error('uygulama açık değil');
  return sqlKos(acik.uygulama, acik.veriKoku, metin);
}

/** Veride bir değişiklik: tohumdaki ilk sınıfın eşi eklenir. */
const SINIF_EKLE = `insert into public.classes (organization_id, name, academic_year, location_id)
  select organization_id, 'Yedek Sınıfı', academic_year, location_id from public.classes order by created_at limit 1;`;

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

/** Electron ana sürecinin numarası (Playwright'ın tuttuğu süreç Windows'ta ara süreçtir). */
function anaSurec(uygulama: ElectronApplication): Promise<number> {
  return uygulama.evaluate(() => process.pid);
}

/** Verilen ana sürecin çocuğu olan, adı verilen süreçlerin numaraları (PowerShell CIM sorgusu). */
function cocukSurecleri(ebeveyn: number, ad: string): number[] {
  const betik = `Get-CimInstance Win32_Process -Filter "Name='${ad}'" | ForEach-Object { "$($_.ProcessId)\`t$($_.ParentProcessId)" }`;
  const cikti = execFileSync(path.join(SISTEM, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-Command', betik], {
    encoding: 'utf8',
    windowsHide: true,
  });
  return cikti
    .split(/\r?\n/)
    .map((satir) => satir.split('\t').map(Number))
    .filter(([pid, ust]) => Number.isInteger(pid) && ust === ebeveyn)
    .map(([pid]) => pid);
}

/** Kökün sunucuları ve ana sürecin yedek çocukları yaşamıyor. */
function surecKalmadi(kok: string, anaPid: number, postgrestPid: number | null): void {
  expect(fs.existsSync(path.join(kok, 'pg', 'postmaster.pid')), 'postmaster.pid').toBe(false);
  expect(kumeSurecleri(kok)).toEqual([]);
  if (postgrestPid !== null) expect(tasklistteVarMi(postgrestPid, 'postgrest.exe'), 'postgrest').toBe(false);
  expect(tasklistteVarMi(anaPid, 'electron.exe'), 'electron').toBe(false);
  expect(cocukSurecleri(anaPid, 'pg_dump.exe'), 'pg_dump').toEqual([]);
}

// --- günlük -------------------------------------------------------------------------------------------------------

function olaylar(kok: string, olay: string): Kayit[] {
  const dosya = path.join(kok, 'gunluk', 'ilkadim.log');
  const metin = fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
  return metin
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit)
    .filter((s) => s.o === olay);
}

/** Günlükteki olay adları ve durumları (hata iletisi için; yol ve değer taşımaz). */
function gunlukOlaylari(kok: string): string {
  const dosya = path.join(kok, 'gunluk', 'ilkadim.log');
  const metin = fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
  return metin
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit)
    .map((s) => `${s.o}${typeof s.a?.durum === 'string' ? `:${s.a.durum}` : ''}`)
    .join(' ');
}

const durumlar = (kok: string, olay: string): unknown[] => olaylar(kok, olay).map((s) => s.a?.durum);

/** Günlükte yol, anahtar biçimi ve test kökünün adı geçmez. */
function gunlukTemizMi(kok: string, anahtarlar: readonly string[] = []): void {
  const metin = fs.readFileSync(path.join(kok, 'gunluk', 'ilkadim.log'), 'utf8');
  for (const yasak of ['ilkadim-e2e-', ':\\\\', 'eyJ', TEST_PAROLASI, ...anahtarlar]) {
    expect(metin.includes(yasak), 'günlükte yasak değer').toBe(false);
  }
}

// --- yedek dosyaları ----------------------------------------------------------------------------------------------

function yedekler(dizin: string): string[] {
  if (!fs.existsSync(dizin) || !fs.statSync(dizin).isDirectory()) return [];
  return fs.readdirSync(dizin).filter((ad) => YEDEK_KALIBI.test(ad)).sort();
}

const yerelYedekler = (kok: string): string[] => yedekler(path.join(kok, 'yedekler'));

function yarimDosyalar(kok: string): string[] {
  const dizin = path.join(kok, 'yedekler');
  return fs.existsSync(dizin) && fs.statSync(dizin).isDirectory()
    ? fs.readdirSync(dizin).filter((ad) => ad.endsWith('.yazim'))
    : [];
}

/** Yedek kurtarma anahtarıyla açılıyor mu (yanlış anahtarda null). */
async function anahtarlaAcilir(dosya: string, anahtar: string): Promise<boolean> {
  return (await yedegiAc(dosya, { tur: 'kurtarma', sir: anahtar })) !== null;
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

/** Dosya deposuna kaydı olmayan büyük dosyalar (yedeği yavaşlatır); kimlikleri döndürür. */
async function buyukDosyalarKoy(kok: string, adet: number, bayt: number): Promise<string[]> {
  const kimlikler: string[] = [];
  for (let i = 0; i < adet; i += 1) {
    const kimlik = crypto.randomUUID();
    const dizin = path.join(kok, 'dosyalar', 'documents', kimlik.slice(0, 2));
    await fs.promises.mkdir(dizin, { recursive: true });
    await fs.promises.writeFile(path.join(dizin, kimlik), crypto.randomBytes(bayt));
    kimlikler.push(kimlik);
  }
  return kimlikler;
}

// --- ekran --------------------------------------------------------------------------------------------------------

function icerik(sayfa: Page) {
  return sayfa.locator('main#icerik');
}

async function panelHazir(sayfa: Page): Promise<void> {
  await expect(icerik(sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });
}

async function gezin(sayfa: Page, yol: string): Promise<void> {
  await sayfa.goto(`${KOKEN}${yol}`);
  await panelHazir(sayfa);
}

function toast(sayfa: Page, metin: string) {
  return sayfa.locator('[data-sonner-toast]').filter({ hasText: metin });
}

function kapiBasligi(sayfa: Page, ad: string) {
  return sayfa.getByRole('heading', { level: 1, name: ad, exact: true });
}

const acilisDurumu = (sayfa: Page): Promise<unknown> =>
  sayfa.evaluate(() => (window as unknown as { ilkadim: Kopru }).ilkadim.acilisDurumu());
const yedekDurumu = (sayfa: Page): ReturnType<Kopru['yedekDurumu']> =>
  sayfa.evaluate(() => (window as unknown as { ilkadim: Kopru }).ilkadim.yedekDurumu());
const yedekAl = (sayfa: Page): Promise<unknown> =>
  sayfa.evaluate(() => (window as unknown as { ilkadim: Kopru }).ilkadim.yedekAl());

/**
 * Kökün `kacinci` açılışının ilk yedek turu günlüğe düşene dek bekler; turun durumunu döndürür (günlük açılışlar boyunca
 * tek dosyadır; kopyalanan şablonun günlüğü boş başlar).
 */
async function ilkTur(kok: string, kacinci = 1): Promise<unknown> {
  const turlar = (): Kayit[] => olaylar(kok, 'yedek-turu').filter((s) => s.a?.ilk === true);
  await expect.poll(() => turlar().length, { timeout: 120_000 }).toBe(kacinci);
  return turlar()[kacinci - 1].a?.durum;
}

// --- testler ------------------------------------------------------------------------------------------------------

test('YP-1 — ilk kurulum: klasör seçilir, kayıt eklenir, pencere kapanınca kapanış yedeği alınır, klasöre kopyalanır, kurtarma anahtarıyla açılır', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur('bos');
  const hedef = await geciciKlasor('ilkadim-e2e-yedekhedef-');
  const { uygulama, sayfa } = await ac(kok);
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1, klasorYolu: hedef });

  await sihirbaziGonder(sayfa);
  const anahtar = await parolaBelirle(sayfa);
  await expect(kapiBasligi(sayfa, YEDEK_METIN.klasorBaslik)).toBeVisible({ timeout: 60_000 });
  await sayfa.getByRole('button', { name: YEDEK_METIN.klasorSec, exact: true }).click();
  // Seçilen klasörün yalnız adı gösterilir.
  await expect(sayfa.getByText(path.basename(hedef), { exact: true })).toBeVisible({ timeout: 30_000 });
  await betiktenTikla(sayfa, YEDEK_METIN.devam);
  await expect(sayfa.getByRole('heading', { level: 2, name: KILIT_METIN.basari, exact: true })).toBeVisible({ timeout: 60_000 });
  await sayfa.getByRole('button', { name: 'Genel Durum’a git', exact: true }).evaluate((d) => (d as HTMLButtonElement).click());
  await panelHazir(sayfa);
  expect(yerelYedekler(kok)).toEqual([]);

  await sql(SINIF_EKLE);
  const kapiya = sayfa.waitForURL(`${KOKEN}/acilis.html`, { timeout: 30_000 }).then(
    () => true,
    () => false,
  );
  await pencereyiKapat(uygulama);
  expect(await cikisiBekle(uygulama, 120_000)).toBe(0);
  expect(await kapiya, 'ana pencere kapı sayfasına gitti').toBe(true);
  await kapat();

  expect(durumlar(kok, 'kapanis-yedegi')).toEqual(['basladi', 'tamam']);
  expect(olaylar(kok, 'kilitlendi').map((s) => s.a?.neden)).toEqual(['kapanis']);
  const yerel = yerelYedekler(kok);
  expect(yerel).toHaveLength(1);
  expect(yerel[0]).toMatch(/-kapanis\.ilkyedek$/);
  expect(yedekler(hedef)).toEqual(yerel);
  const dosya = path.join(kok, 'yedekler', yerel[0]);
  expect(fs.statSync(path.join(hedef, yerel[0])).size).toBe(fs.statSync(dosya).size);
  expect((await yedekBasligiOku(path.join(hedef, yerel[0]))).neden).toBe('kapanis');
  expect(await anahtarlaAcilir(path.join(hedef, yerel[0]), anahtar), 'klasördeki kopya kurtarma anahtarıyla açılır').toBe(true);
  gunlukTemizMi(kok, [anahtar]);
});

test('YP-2 — değişiklik yokken: kopyalanan şablonda ilk tur yedek almaz, pencere kapanınca kapanış ekranı çıkmaz', async () => {
  test.setTimeout(240_000);
  const kok = await kokKur('tohumlu');
  const once = yerelYedekler(kok);
  expect(once).toHaveLength(1);
  const { uygulama, sayfa } = await ac(kok);
  await panelHazir(sayfa);
  expect(await ilkTur(kok)).toBe('yok');

  await pencereyiKapat(uygulama);
  expect(await cikisiBekle(uygulama, 30_000)).toBe(0);
  await kapat();
  expect(olaylar(kok, 'kapanis-yedegi')).toEqual([]);
  expect(olaylar(kok, 'kilitlendi')).toEqual([]);
  expect(yerelYedekler(kok)).toEqual(once);
  expect(olaylar(kok, 'arka-uc-durdu')).toHaveLength(1);
  gunlukTemizMi(kok);
});

test('YP-3 — kaydedilmemiş form: "Sayfada kal" kapanışı iptal eder, yedek alınmaz, form durur', async () => {
  test.setTimeout(240_000);
  const kok = await kokKur('tohumlu');
  const once = yerelYedekler(kok);
  const { uygulama, sayfa } = await ac(kok);
  await panelHazir(sayfa);
  await sql(SINIF_EKLE);

  await gezin(sayfa, '/settings/hesabim');
  const alan = sayfa.locator('#ayar-ad-soyad input');
  await expect(alan).toBeVisible();
  await alan.fill('Deneme Değişiklik');
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 0 }); // 0 = "Sayfada kal"

  await pencereyiKapat(uygulama);
  await expect.poll(() => durumlar(kok, 'kapanis-yedegi'), { timeout: 30_000 }).toEqual(['vazgecildi']);
  expect((await taklitKaydi(uygulama)).mesajKutulari.map((k) => k.message)).toEqual([ANA_MESAJLAR.kapatmaOnayi.mesaj]);
  expect(await uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
  await expect(alan).toHaveValue('Deneme Değişiklik');
  expect(new URL(sayfa.url()).pathname).toBe('/settings/hesabim');
  expect(olaylar(kok, 'kilitlendi')).toEqual([]);
  expect(yerelYedekler(kok)).toEqual(once);
  expect(await acilisDurumu(sayfa)).toEqual({ asama: 'hazir', donus: null });
});

test('YP-4 — "Yedeklemeden kapat": sürerken basılınca program 5 sn içinde kapanır, yarım dosya ve süreç kalmaz; yeniden açılışta kilit ekranındayken yedek alınır', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur('tohumlu');
  const once = yerelYedekler(kok);
  const { uygulama, sayfa } = await ac(kok);
  await panelHazir(sayfa);
  await sql(SINIF_EKLE);
  await buyukDosyalarKoy(kok, 16, 64 * 1024 * 1024);
  const anaPid = await anaSurec(uygulama);
  const postgrestPid = kokSurecleri(kok).postgrest;

  await pencereyiKapat(uygulama);
  await expect(kapiBasligi(sayfa, YEDEK_METIN.kapanisBaslik)).toBeVisible({ timeout: 60_000 });
  // Yedek gerçekten sürerken basılır: adım göstergesi dosya adımındadır (yedeğin en uzun adımı).
  await expect(sayfa.getByRole('status', { name: YEDEK_METIN.ilerlemeEtiketi, exact: true })).toHaveText(
    YEDEK_METIN.dosyalarAdimi,
    { timeout: 60_000 },
  );
  const basildi = Date.now();
  await betiktenTikla(sayfa, YEDEK_METIN.yedeklemedenKapat).catch(() => undefined);
  expect(await cikisiBekle(uygulama, 5_000), 'program 5 sn içinde kapandı').toBe(0);
  console.info(`YEDEKLEMEDEN_KAPAT_OLCUM ${JSON.stringify({ kapanisMs: Date.now() - basildi })}`);
  await kapat();

  expect(durumlar(kok, 'kapanis-yedegi')).toEqual(['basladi', 'atlandi']);
  expect(olaylar(kok, 'yedek-alinamadi').map((s) => s.a?.hata), gunlukOlaylari(kok)).toEqual(['iptal']);
  expect(yarimDosyalar(kok)).toEqual([]);
  expect(yerelYedekler(kok)).toEqual(once);
  surecKalmadi(kok, anaPid, postgrestPid);

  // Telafi: yeniden açılışta, kilit ekranı açıkken, ilk tur yedek alır.
  const { sayfa: ikinci } = await ac(kok, 'birak');
  await expect(kilitBasligi(ikinci)).toBeVisible({ timeout: 120_000 });
  expect(await ilkTur(kok, 2), gunlukOlaylari(kok)).toBe('yedek');
  await expect(kilitBasligi(ikinci)).toBeVisible();
  // Saklama aynı gün günlük havuzdan yalnız son yedeği tutar: şablonun "elle" yedeği yerini telafi yedeğine bırakır.
  const yeni = yerelYedekler(kok).filter((ad) => !once.includes(ad));
  expect(yeni).toHaveLength(1);
  expect(yeni[0]).toMatch(/-gunluk\.ilkyedek$/);
  gunlukTemizMi(kok);
});

test('YP-5 — klasör silinince yerel yedek alınır, sayfa "kopya bekliyor" der; klasör geri gelince "Şimdi yedekle" ikisine de yazar', async () => {
  test.setTimeout(300_000);
  const kok = await kokKur('tohumlu');
  const hedef = await geciciKlasor('ilkadim-e2e-yedekhedef-');
  const { uygulama, sayfa } = await ac(kok);
  await panelHazir(sayfa);
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1, klasorYolu: hedef });
  await gezin(sayfa, '/settings/okul/yedekleme');
  await icerik(sayfa).getByRole('button', { name: YEDEK_METIN.klasorSec, exact: true }).click();
  await expect(toast(sayfa, M.sonuc.secildi)).toBeVisible({ timeout: 30_000 });
  // Seçilince son yerel yedek klasöre kopyalanır.
  await expect.poll(() => yedekler(hedef), { timeout: 60_000 }).toEqual(yerelYedekler(kok));

  await fs.promises.rm(hedef, { recursive: true, force: true });
  const once = yerelYedekler(kok);
  await icerik(sayfa).getByRole('button', { name: M.sayfa.simdiYedekle, exact: true }).click();
  await expect(toast(sayfa, M.sonuc.kopyaOlmadi)).toBeVisible({ timeout: 120_000 });
  // Saklama aynı gün günlük havuzdan yalnız son yedeği tutar; sayı değil, gelen yeni dosya ölçülür.
  const ara = yerelYedekler(kok);
  expect(ara.filter((ad) => !once.includes(ad))).toHaveLength(1);
  expect(fs.existsSync(hedef), 'klasör yok').toBe(false);
  await expect(icerik(sayfa).getByText(M.sayfa.kopyaBekliyor, { exact: true })).toBeVisible({ timeout: 30_000 });
  expect((await yedekDurumu(sayfa))?.kopyaBekliyor).toBe(true);

  await fs.promises.mkdir(hedef);
  await icerik(sayfa).getByRole('button', { name: M.sayfa.simdiYedekle, exact: true }).click();
  await expect(toast(sayfa, M.sonuc.alindi)).toBeVisible({ timeout: 120_000 });
  const yeni = yerelYedekler(kok).filter((ad) => !ara.includes(ad));
  expect(yeni).toHaveLength(1);
  expect(yedekler(hedef)).toEqual(yeni);
  await expect(icerik(sayfa).getByText(M.sayfa.kopyaBekliyor, { exact: true })).toHaveCount(0, { timeout: 30_000 });
  expect((await yedekDurumu(sayfa))?.kopyaBekliyor).toBe(false);
  gunlukTemizMi(kok);
});

test('YP-6 — yerel yedek alınamazken: imha onayı hiçbir kaydı silmez ve nedenini söyler; kapanış ekranı hatayı ve iki düğmeyi gösterir', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur('tohumlu');
  await panelHazir((await ac(kok)).sayfa);
  const cocuk = await sql(`select id from public.children where first_name = 'Elif' and last_name = 'Demir';`);
  expect(cocuk).toMatch(/^[0-9a-f-]{36}$/);
  await sql(`insert into public.retention_policies (organization_id, data_category, retention_months)
      select id, 'ayrilan_cocuk', 12 from public.organizations
      on conflict (organization_id, data_category) do update set retention_months = excluded.retention_months;
    update public.children set deleted_at = now() - interval '13 months' where id = '${cocuk}';
    update cron.job_run_details set start_time = start_time - interval '3 days', end_time = end_time - interval '3 days';`);
  const { uygulama, sayfa } = await ac(kok);
  const serit = sayfa.getByRole('status', { name: M.imha.seritEtiketi, exact: true });
  await expect(serit).toBeVisible({ timeout: 120_000 });

  const engeliKaldir = await yedeklerEngelle(kok);
  try {
    await serit.getByRole('link', { name: M.imha.incele, exact: true }).click();
    const kart = icerik(sayfa).getByRole('region', { name: M.imha.kartBaslik, exact: true });
    await kart.getByRole('button', { name: M.imha.onayaGec, exact: true }).click();
    const pencere = sayfa.getByRole('dialog', { name: M.imha.pencereBaslik, exact: true });
    await pencere.getByRole('button', { name: M.imha.onayla, exact: true }).click();
    await expect(pencere.getByText(M.imha.yedekAlinamadi, { exact: true })).toBeVisible({ timeout: 120_000 });
    expect(await sql(`select count(*) from public.children where id = '${cocuk}';`)).toBe('1');
    expect(await sql(`select count(*) from public.audit_log where action = 'retention.purge_approved';`)).toBe('0');

    await sql(SINIF_EKLE);
    await pencereyiKapat(uygulama);
    await expect(kapiBasligi(sayfa, YEDEK_METIN.kapanisHataBaslik)).toBeVisible({ timeout: 120_000 });
    await expect(sayfa.getByRole('alert').filter({ hasText: M.hataBilinmeyen })).toBeVisible();
    await expect(sayfa.getByRole('button', { name: YEDEK_METIN.yenidenDene, exact: true })).toBeVisible();
    await expect(sayfa.getByRole('button', { name: YEDEK_METIN.yedeklemedenKapat, exact: true })).toBeVisible();
    // Kapanış ekranındayken çarpı hiçbir şey yapmaz.
    await pencereyiKapat(uygulama);
    expect(await cikisiBekle(uygulama, 3_000)).toBeNull();
    await expect(kapiBasligi(sayfa, YEDEK_METIN.kapanisHataBaslik)).toBeVisible();

    await betiktenTikla(sayfa, YEDEK_METIN.yedeklemedenKapat).catch(() => undefined);
    expect(await cikisiBekle(uygulama, 30_000)).toBe(0);
    await kapat();
    expect(durumlar(kok, 'kapanis-yedegi')).toEqual(['basladi', 'hata', 'atlandi']);
  } finally {
    await kapat();
    await engeliKaldir();
  }
  gunlukTemizMi(kok);
});

test('YP-7 — bekleyen migration varken yedek alınamazsa açılış hata ekranı "yedek" der; engel kalkınca program açılır, göç yedeği vardır', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur('tohumlu');
  const { sayfa } = await ac(kok);
  await panelHazir(sayfa);
  await sql(`delete from supabase_migrations.schema_migrations where version = '${YENIDEN_KOSAN_GOC}';`);
  await kapat();

  const engeliKaldir = await yedeklerEngelle(kok);
  try {
    const { sayfa: hata } = await ac(kok, 'birak');
    await expect(kapiBasligi(hata, M.acilisHatasi.baslik)).toBeVisible({ timeout: 180_000 });
    await expect(hata.getByText(M.acilisHatasi.yedek, { exact: true })).toBeVisible();
    expect(await acilisDurumu(hata)).toEqual({ asama: 'hata', neden: 'yedek', geriYuklenebilir: false, oncekiVeri: false });
    await kapat();
  } finally {
    await kapat();
    await engeliKaldir();
  }
  expect(yerelYedekler(kok).filter((ad) => ad.endsWith('-goc.ilkyedek'))).toEqual([]);

  const { sayfa: acilan } = await ac(kok);
  await panelHazir(acilan);
  const goc = yerelYedekler(kok).filter((ad) => ad.endsWith('-goc.ilkyedek'));
  expect(goc).toHaveLength(1);
  expect(durumlar(kok, 'goc-yedegi')).toEqual(['alindi']);
  expect(await sql(`select count(*) from supabase_migrations.schema_migrations where version = '${YENIDEN_KOSAN_GOC}';`)).toBe('1');
  await expect
    .poll(() => sql(`select count(*) from public.audit_log where action = 'backup.created' and diff ->> 'neden' = 'goc';`), {
      timeout: 60_000,
    })
    .toBe('1');
  gunlukTemizMi(kok);
});

test('YP-8 — kurtarma anahtarı yenilenir: yeni yedek yeni anahtarla açılır, eskisiyle açılmaz; eski yedek eski anahtarla açılır', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur('bos');
  const { sayfa } = await ac(kok);
  const { kurtarmaAnahtari: eskiAnahtar } = await sihirbaziDoldur(sayfa);
  expect(await yedekAl(sayfa)).toEqual({ tamam: true, kopya: 'klasor-secilmedi' });
  const eski = yerelYedekler(kok);
  expect(eski).toHaveLength(1);
  // Saklama aynı gün günlük havuzdan yalnız son yedeği tutar; eski yedek yenilemeden önce testin klasörüne alınır.
  const eskiDosya = path.join(await geciciKlasor('ilkadim-e2e-eskiyedek-'), eski[0]);
  await fs.promises.copyFile(path.join(kok, 'yedekler', eski[0]), eskiDosya);

  await gezin(sayfa, '/settings/hesabim');
  await icerik(sayfa).getByRole('button', { name: M.yenileme.dugme, exact: true }).click();
  const pencere = sayfa.getByRole('dialog');
  await pencere.getByLabel(M.yenileme.parola, { exact: true }).fill(TEST_PAROLASI);
  await pencere.getByRole('button', { name: M.yenileme.olustur, exact: true }).click();
  const kutu = pencere.getByTestId('kurtarma-anahtari');
  await expect(kutu).toBeVisible({ timeout: 60_000 });
  const yeniAnahtar = ((await kutu.textContent()) ?? '').trim();
  expect(yeniAnahtar !== eskiAnahtar, 'yeni anahtar farklı').toBe(true);
  await pencere.getByRole('checkbox', { name: KILIT_METIN.anahtarOnay }).click();
  await pencere.getByRole('button', { name: KILIT_METIN.devam, exact: true }).click();
  await expect(toast(sayfa, M.yenileme.yenilendi)).toBeVisible({ timeout: 60_000 });

  // Onaydan sonra beklemeden yeni yedek alınır.
  await expect.poll(() => yerelYedekler(kok).filter((ad) => !eski.includes(ad)).length, { timeout: 120_000 }).toBe(1);
  await expect.poll(() => yedekDurumu(sayfa).then((d) => d?.suren ?? null), { timeout: 60_000 }).toBeNull();
  const yeni = yerelYedekler(kok).filter((ad) => !eski.includes(ad));
  expect(yeni).toHaveLength(1);
  const yeniDosya = path.join(kok, 'yedekler', yeni[0]);
  expect(await anahtarlaAcilir(yeniDosya, yeniAnahtar), 'yeni yedek yeni anahtarla').toBe(true);
  expect(await anahtarlaAcilir(yeniDosya, eskiAnahtar), 'yeni yedek eski anahtarla').toBe(false);
  expect(await anahtarlaAcilir(eskiDosya, eskiAnahtar), 'eski yedek eski anahtarla').toBe(true);
  expect(await sql(`select count(*) from public.audit_log where action = 'backup.recovery_key_renewed';`)).toBe('1');
  gunlukTemizMi(kok, [eskiAnahtar, yeniAnahtar]);
});

test('YP-9 — kapanış ekranındayken oturum sonu: program bekletmeden kapanır, sonraki açılış temiz', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur('tohumlu');
  const { uygulama, sayfa } = await ac(kok);
  await panelHazir(sayfa);
  const engeliKaldir = await yedeklerEngelle(kok);
  try {
    await sql(SINIF_EKLE);
    await pencereyiKapat(uygulama);
    await expect(kapiBasligi(sayfa, YEDEK_METIN.kapanisHataBaslik)).toBeVisible({ timeout: 120_000 });

    const once = Date.now();
    await uygulama
      .evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.emit('query-session-end', { reasons: ['logoff'], preventDefault: () => undefined });
      })
      .catch(() => undefined);
    expect(await cikisiBekle(uygulama, 5_000), 'oturum sonunda bekletmeden çıkış').toBe(0);
    console.info(`OTURUM_SONU_OLCUM ${JSON.stringify({ kapanisMs: Date.now() - once })}`);
    await kapat();
    expect(olaylar(kok, 'oturum-sonu').map((s) => s.a?.olay)).toEqual(['sorgu']);
  } finally {
    await kapat();
    await engeliKaldir();
  }

  // Sonraki açılış: önceki oturumdan kalan sunucular toplanır, tek küme kalır, panel açılır.
  const { sayfa: ikinci } = await ac(kok);
  await panelHazir(ikinci);
  expect(kumeSurecleri(kok)).toHaveLength(1);
  expect(olaylar(kok, 'arka-uc-hazir').map((s) => s.a?.kurulum)).toEqual(['mevcut', 'mevcut']);
  await expect(icerik(ikinci).locator('[role="alert"]')).toHaveCount(0);
  gunlukTemizMi(kok);
});
