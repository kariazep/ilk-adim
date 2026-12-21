// Açılış hata ekranı pencere testleri (Y8-1 kartı P2, AH-5 – AH-6). Arka uç açılamayınca program Windows hata kutusuyla
// kapanmaz: kapı sayfası nedenini söyleyen ekranı çizer, tanılama dosyası oradan kaydedilir, "Kapat" ya da pencerenin
// çarpısı programı olağan yoldan kapatır (çıkış 0) ve kökte sunucu süreci kalmaz. Her test kendi geçici ASCII kökünü
// şablondan kopyalar ve sonunda siler. Kayıt penceresi `taklitKur` ile taklit edilir: seçilen yol testin geçici hedef
// klasörüdür. Kök yolu test çıktısına yazılmaz (karşılaştırmalar `includes` ile).
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { restOku } from './yardimci/ekran.ts';
import {
  kokSurecleri,
  kokuTemizle,
  kumeSurecleri,
  sablonuKopyala,
  taklitKur,
  tasklistteVarMi,
  uygulamayiAc,
  type AcikUygulama,
  type SablonAdi,
} from './yardimci/uygulama.ts';

// Metinler apps/web `MASAUSTU_METIN.acilisHatasi` ve `.tanilama` (features/masaustu/messages.ts) ile birebir.
const M = {
  baslik: 'İLK ADIM açılamadı',
  veritabani: 'Veritabanı başlatılamadı. Bilgisayarı yeniden başlatıp uygulamayı tekrar açın.',
  sirlar:
    'Uygulamanın güvenlik anahtarları okunamadı. Uygulama bu bilgisayarda başka bir Windows kullanıcısıyla kurulmuş olabilir.',
  kaydet: 'Tanılama dosyası kaydet',
  kapat: 'Kapat',
  kaydedildi: 'Tanılama dosyası kaydedildi.',
} as const;

const HATA_EKRANI_SURESI_MS = 120_000;
const CIKIS_SURESI_MS = 30_000;
// supabase/seed.sql `insert into children` satır sayısı (tohumlu şablon).
const TOHUM_OGRENCI_SAYISI = 3;

let acik: AcikUygulama | undefined;
let kok: string | undefined;
let hedef: string | undefined;

test.afterEach(async () => {
  await acik?.kapat();
  acik = undefined;
  if (kok !== undefined) {
    kokuTemizle(kok);
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
  if (hedef !== undefined) await fs.promises.rm(hedef, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  kok = undefined;
  hedef = undefined;
});

async function kokHazirla(sablon: SablonAdi): Promise<string> {
  const yeni = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ilkadim-e2e-'));
  kok = yeni;
  await fs.promises.rm(yeni, { recursive: true, force: true });
  await sablonuKopyala(yeni, sablon);
  return yeni;
}

// Süreç nesnesi uygulama kapanmadan ÖNCE alınır: kapandıktan sonra `uygulama.process()` fırlatır.
type Surec = ReturnType<ElectronApplication['process']>;

function cikisiBekle(surec: Surec, ms: number): Promise<boolean> {
  const bitti = (): boolean => surec.exitCode !== null || surec.signalCode !== null;
  if (bitti()) return Promise.resolve(true);
  return Promise.race([
    new Promise<boolean>((coz) => surec.once('exit', () => coz(true))),
    new Promise<boolean>((coz) => setTimeout(() => coz(bitti()), ms)),
  ]);
}

async function hataEkrani(sayfa: Page, neden: string): Promise<void> {
  await expect(sayfa.getByRole('heading', { level: 1, name: M.baslik })).toBeVisible({ timeout: HATA_EKRANI_SURESI_MS });
  await expect(sayfa.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(sayfa.getByText(neden, { exact: true })).toBeVisible();
}

/** Kökte bu kümeye ait postgres ve kökün PostgREST'i çalışmıyor. */
function kokteSurecYok(veriKoku: string): void {
  expect(kumeSurecleri(veriKoku)).toEqual([]);
  const postgrest = kokSurecleri(veriKoku).postgrest;
  if (postgrest !== null) expect(tasklistteVarMi(postgrest, 'postgrest.exe')).toBe(false);
}

test('AH-5 — bozuk küme: veritabanı hata ekranı, tanılama dosyası kaydedilir, "Kapat" 0 ile çıkar; dosya geri konunca kök olağan açılır', async () => {
  test.setTimeout(600_000);
  const veriKoku = await kokHazirla('tohumlu');
  hedef = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ilkadim-e2e-acilis-hedef-'));
  const pgDizini = path.join(veriKoku, 'pg');
  const kurulumIsareti = path.join(pgDizini, 'ilkadim-kurulum.json');
  const kontrolDosyasi = path.join(pgDizini, 'global', 'pg_control');
  const kenar = path.join(veriKoku, 'pg_control.kenar');
  fs.renameSync(kontrolDosyasi, kenar);

  acik = await uygulamayiAc({ veriKoku, kilit: 'birak' });
  const { uygulama, sayfa } = acik;
  const surec = uygulama.process();
  await hataEkrani(sayfa, M.veritabani);
  // "Yeniden dene" yoktur (G4); "Uygulama durumu okunamadı" ekranının "Tekrar dene"si de görünmez.
  await expect(sayfa.getByRole('button', { name: /dene/i })).toHaveCount(0);

  // Tanılama dosyası hata ekranından kaydedilir.
  const yol = path.join(hedef, 'tanilama-ah5.txt');
  await taklitKur(uygulama, { kaydetYolu: yol, mesajKutusuSecimi: 1 });
  await sayfa.getByRole('button', { name: M.kaydet, exact: true }).click();
  await expect(sayfa.getByRole('status').filter({ hasText: M.kaydedildi })).toBeVisible({ timeout: 30_000 });
  const metin = fs.readFileSync(yol, 'utf8');
  expect(metin.includes('arka-uc-hatasi')).toBe(true);
  for (const bicim of [veriKoku, veriKoku.replaceAll('\\', '/'), veriKoku.toLowerCase()]) {
    expect(metin.includes(bicim), 'veri kökü yolu dosyada').toBe(false);
  }
  // Ayıklanmış satır (yol yok; yukarıda denetlendi) ölçüm olarak yazılır.
  console.info(`AH5_SATIR ${metin.split(/\r?\n/).find((s) => s.includes('arka-uc-hatasi')) ?? ''}`);

  // "Kapat": süreç 30 sn içinde 0 ile çıkar, kökte sunucu kalmaz.
  await sayfa.getByRole('button', { name: M.kapat, exact: true }).click();
  expect(await cikisiBekle(surec, CIKIS_SURESI_MS)).toBe(true);
  expect(surec.exitCode).toBe(0);
  console.info(`AH5_CIKIS ${JSON.stringify({ kod: surec.exitCode })}`);
  await acik.kapat();
  acik = undefined;
  kokteSurecYok(veriKoku);
  expect(fs.existsSync(pgDizini)).toBe(true);
  expect(fs.existsSync(kurulumIsareti)).toBe(true);

  // Taşınan dosya geri konunca aynı kök olağan açılır, öğrenciler yerindedir.
  fs.renameSync(kenar, kontrolDosyasi);
  acik = await uygulamayiAc({ veriKoku });
  await expect(acik.sayfa.locator('main#icerik h1').first()).toBeVisible({ timeout: 60_000 });
  const ogrenciler = await restOku<{ id: string }>(acik.sayfa, 'children?select=id');
  expect(ogrenciler).toHaveLength(TOHUM_OGRENCI_SAYISI);
});

test('AH-6 — boş şablonda bozuk sirlar.bin (kurtarma yok): güvenlik anahtarı hata ekranı; pencere çarpıyla kapanınca program kapanır', async () => {
  test.setTimeout(600_000);
  const veriKoku = await kokHazirla('bos');
  expect(fs.existsSync(path.join(veriKoku, 'kilit.json'))).toBe(false);
  fs.writeFileSync(path.join(veriKoku, 'sirlar.bin'), Buffer.from('bozuk-sir-dosyasi', 'utf8'));

  acik = await uygulamayiAc({ veriKoku, kilit: 'birak' });
  const { uygulama, sayfa } = acik;
  const surec = uygulama.process();
  await hataEkrani(sayfa, M.sirlar);

  // Pencerenin çarpısı: kullanıcının kapatmasıyla aynı yol (`BrowserWindow.close`).
  await uygulama.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.close();
  });
  expect(await cikisiBekle(surec, CIKIS_SURESI_MS)).toBe(true);
  expect(surec.exitCode).toBe(0);
  console.info(`AH6_CIKIS ${JSON.stringify({ kod: surec.exitCode })}`);
  await acik.kapat();
  acik = undefined;
  kokteSurecYok(veriKoku);
});
