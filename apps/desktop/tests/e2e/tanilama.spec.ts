// Tanılama dosyası pencere testleri (Y7-5 kartı P1-6, TN-1 – TN-2). Tohumlu bir kök `os.tmpdir()` altında açılır,
// testler sırayla koşar ve kök dosya sonunda silinir. Kayıt penceresi `taklitKur` ile taklit edilir: seçilen yol bu
// testin geçici hedef klasörüdür (İndirilenler'e hiçbir şey yazılmaz). Tıklamadan önce günlüğe teste özel uydurma
// "zehir" satırları eklenir; kaydedilen dosyada hiçbiri bulunmamalıdır. Yol ve zehir değerleri test çıktısına
// yazılmaz (karşılaştırmalar `includes` ile).
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ANA_MESAJLAR } from '../../src/mesajlar/ana.ts';
import { taklitKaydi, taklitKur, uygulamayiAc, type AcikUygulama } from './yardimci/uygulama.ts';

const KOKEN = 'app://ilkadim';
const PROFIL_YOLU = '/settings/hesabim';

// Metinler apps/web `MASAUSTU_METIN.tanilama` (features/masaustu/messages.ts) ile birebir.
const M = {
  kaydet: 'Tanılama dosyası oluştur',
  kaydedildi: 'Tanılama dosyası kaydedildi.',
  hata: 'Tanılama dosyası oluşturulamadı. Lütfen tekrar deneyin.',
} as const;

const AD_DESENI = /^IlkAdim-Tanilama-\d{4}-\d{2}-\d{2}\.txt$/;

let acik: AcikUygulama | undefined;
let hedef = '';

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  hedef = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ilkadim-e2e-tanilama-hedef-'));
  acik = await uygulamayiAc({ sablon: 'tohumlu' });
  await expect(icerik(acik.sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });
});

test.afterAll(async () => {
  if (acik !== undefined) {
    await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
    await acik.kapat();
    acik = undefined;
  }
  if (hedef !== '') await fs.promises.rm(hedef, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
});

function icerik(sayfa: Page) {
  return sayfa.locator('main#icerik');
}

function toast(sayfa: Page, metin: string) {
  return sayfa.locator('[data-sonner-toast]').filter({ hasText: metin });
}

function uygulama(): { uygulama: ElectronApplication; sayfa: Page; veriKoku: string } {
  if (acik === undefined) throw new Error('uygulama açılmadı');
  return acik;
}

function gunlukDosyasi(): string {
  return path.join(uygulama().veriKoku, 'gunluk', 'ilkadim.log');
}

/** Profilim sayfasını açar; tanılama düğmesi görünene dek bekler. */
async function profileGit(sayfa: Page): Promise<void> {
  await sayfa.goto(`${KOKEN}${PROFIL_YOLU}`);
  await expect(icerik(sayfa).getByRole('button', { name: M.kaydet, exact: true })).toBeVisible({ timeout: 30_000 });
}

/** Günlüğe teste özel zehirli satırlar ekler (serbest metin, izinli anahtarda serbest metin, düz satır). */
function zehirEkle(): string[] {
  const iz = randomUUID().slice(0, 8);
  const zehirler = [`Zehir Ornek Veli ${iz}`, `zehir.${iz}@ornek-posta.test`, `Zehir Ornek Okulu ${iz}`];
  const z = new Date().toISOString();
  const satirlar = [
    JSON.stringify({ z, d: 'uyari', o: 'ef-cikti', a: { program: 'lottery-report', satir: `${zehirler[0]} ${zehirler[1]}` } }),
    JSON.stringify({ z, d: 'hata', o: 'beklenmeyen-hata', a: { neden: zehirler[2], hata: { ad: 'Error', mesaj: zehirler[0] } } }),
    `${zehirler[2]} ${zehirler[1]}`,
  ];
  fs.appendFileSync(gunlukDosyasi(), `${satirlar.join('\n')}\n`);
  return zehirler;
}

test('TN-1: Profilim → "Tanılama dosyası oluştur" → tek kayıt penceresi, dosya diskte, zehir yok, bildirim görünür', async () => {
  const { uygulama: u, sayfa, veriKoku } = uygulama();
  await profileGit(sayfa);
  const yol = path.join(hedef, 'tanilama-tn1.txt');
  await taklitKur(u, { kaydetYolu: yol, mesajKutusuSecimi: 1 });
  const zehirler = zehirEkle();

  await icerik(sayfa).getByRole('button', { name: M.kaydet, exact: true }).click();
  await expect(toast(sayfa, M.kaydedildi)).toBeVisible({ timeout: 30_000 });

  const kayit = await taklitKaydi(u);
  expect(kayit.kaydetPencereleri).toHaveLength(1);
  expect(kayit.kaydetPencereleri[0].title).toBe(ANA_MESAJLAR.tanilama.baslik);
  expect(path.basename(kayit.kaydetPencereleri[0].defaultPath)).toMatch(AD_DESENI);

  expect(fs.existsSync(yol)).toBe(true);
  const bayt = fs.readFileSync(yol);
  expect(bayt[0]).not.toBe(0xef);
  const metin = bayt.toString('utf8');
  expect(metin.split('\n')[0]).toBe('İLK ADIM tanılama dosyası');
  expect(metin).toContain('--- günlük ---');
  expect(metin).toContain('ef-cikti program=lottery-report satir=[çıkarıldı]');
  for (const [i, zehir] of zehirler.entries()) expect(metin.includes(zehir), `zehir ${i + 1}`).toBe(false);
  expect(metin.includes(veriKoku), 'veri kökü').toBe(false);
  expect(metin.includes(os.hostname()), 'bilgisayar adı').toBe(false);
  expect(metin.includes(os.userInfo().username), 'Windows kullanıcı adı').toBe(false);
  await expect(toast(sayfa, M.hata)).toHaveCount(0);
});

test('TN-2: kayıt penceresinden vazgeçilirse dosya yok, bildirim yok', async () => {
  const { uygulama: u, sayfa } = uygulama();
  await profileGit(sayfa);
  await taklitKur(u, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  const onceki = fs.readdirSync(hedef);
  const gunlukBoyu = fs.readFileSync(gunlukDosyasi(), 'utf8').length;

  await icerik(sayfa).getByRole('button', { name: M.kaydet, exact: true }).click();
  await expect.poll(async () => (await taklitKaydi(u)).kaydetPencereleri.length, { timeout: 30_000 }).toBe(1);
  // İşleyici bitti: günlüğe `vazgecildi` satırı düştü.
  await expect
    .poll(() => fs.readFileSync(gunlukDosyasi(), 'utf8').slice(gunlukBoyu).includes('"o":"tanilama-kaydet","a":{"durum":"vazgecildi"}'), {
      timeout: 30_000,
    })
    .toBe(true);

  expect(fs.readdirSync(hedef)).toEqual(onceki);
  await expect(toast(sayfa, M.kaydedildi)).toHaveCount(0);
  await expect(toast(sayfa, M.hata)).toHaveCount(0);
});
