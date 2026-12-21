// PDF pencere testleri (Y7-2 kartı P3, E-1 – E-4). Tek bir tohumlu kök `os.tmpdir()` altında açılır,
// testler sırayla koşar ve dosya sonunda kök silinir. Dosya açan program ve kayıt penceresi `taklitKur` ile taklit
// edilir; `window.print` sayfa betiğinde sayaca çevrilir. Nesne adı, yol ve imzalı adres test çıktısına yazılmaz.
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ANA_MESAJLAR } from '../../src/mesajlar/ana.ts';
import { pdfOzetle, TURKCE_HARFLER } from '../yardimci/pdf-denetim.ts';
import { kokuTemizle, sablonuKopyala, taklitKaydi, taklitKur, uygulamayiAc, type AcikUygulama } from './yardimci/uygulama.ts';

const KOKEN = 'app://ilkadim';
const KOK_ONEKI = 'ilkadim-e2e-pdf-';
const ELIF = { ad: 'Elif', soyad: 'Demir' };

// Metinler apps/web ile birebir: DOCUMENTS_METIN (cocuk, kayitFormu, uretilen), REGISTRATION_FORMS_METIN.modal,
// FEES_METIN.makbuz, CHILDREN_METIN.detay.sekmeler, UI_METIN.disaAktar (features/<x>/messages.ts).
const M = {
  evrakSekmesi: 'Evraklar',
  aidatSekmesi: 'Aidat',
  formuHazirla: 'Formu hazırla',
  pdfUret: 'PDF üret ve kaydet',
  pdfUretildi: 'PDF üretildi ve kaydedildi.',
  kapat: 'Kapat',
  indirAria: /belgesini indir$/,
  makbuzHazir: 'Makbuz hazır.',
  tetik: 'Dışa aktar',
  pdfKaydet: 'PDF raporu (kaydet)',
  pdfKaydedildi: 'PDF kaydedildi.',
} as const;

let kok = '';
let hedef = '';
let acik: AcikUygulama | undefined;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), KOK_ONEKI));
  await fs.promises.rm(kok, { recursive: true, force: true });
  await sablonuKopyala(kok, 'tohumlu');
  hedef = await fs.promises.mkdtemp(path.join(os.tmpdir(), `${KOK_ONEKI}hedef-`));
});

test.afterAll(async () => {
  if (acik !== undefined) {
    await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
    await acik.kapat();
    acik = undefined;
  }
  if (kok !== '') {
    kokuTemizle(kok);
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
  if (hedef !== '') await fs.promises.rm(hedef, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
});

/** Kök açık değilse açar; taklit, verilen kayıt yoluyla yeniden kurulur (kayıt sıfırlanır). */
async function ac(kaydetYolu: string | null = null): Promise<{ uygulama: ElectronApplication; sayfa: Page }> {
  if (acik === undefined) {
    acik = await uygulamayiAc({ veriKoku: kok });
    await expect(icerik(acik.sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });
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
}

/** Tohumdaki öğrencinin kimliği: pencerenin kendi oturumuyla PostgREST'ten okunur. */
async function elifKimligi(sayfa: Page): Promise<string> {
  const kimlikler = await sayfa.evaluate(async (elif) => {
    const kopru = (
      window as unknown as {
        ilkadim: {
          baglanti: { adres: string; anonAnahtar: string };
          oturumAl(): Promise<{ access_token: string }>;
        };
      }
    ).ilkadim;
    const suzgec = new URLSearchParams({ select: 'id', first_name: `eq.${elif.ad}`, last_name: `eq.${elif.soyad}` });
    const yanit = await fetch(`${kopru.baglanti.adres}/rest/v1/children?${suzgec.toString()}`, {
      headers: { apikey: kopru.baglanti.anonAnahtar, Authorization: `Bearer ${(await kopru.oturumAl()).access_token}` },
    });
    return ((await yanit.json()) as Array<{ id: string }>).map((s) => s.id);
  }, ELIF);
  expect(kimlikler).toHaveLength(1);
  return kimlikler[0];
}

/** Açılan tek dosyanın baytları; uzantısı `.pdf` olmalı. */
async function acilanPdf(uygulama: ElectronApplication): Promise<Buffer> {
  await expect.poll(async () => (await taklitKaydi(uygulama)).acilanYollar.length, { timeout: 30_000 }).toBe(1);
  const [yol] = (await taklitKaydi(uygulama)).acilanYollar;
  expect(path.extname(yol)).toBe('.pdf');
  return fs.readFileSync(yol);
}

/** Öğrenciler ekranını açar ve `window.print`i sayaca çevirir. */
async function ogrencilereGit(sayfa: Page): Promise<void> {
  await gezin(sayfa, '/children');
  await expect(icerik(sayfa).locator('table tbody tr').first()).toBeVisible({ timeout: 30_000 });
  await sayfa.evaluate(() => {
    const w = window as unknown as { __yazdir: number };
    w.__yazdir = 0;
    window.print = () => {
      w.__yazdir += 1;
    };
  });
}

function yazdirmaSayisi(sayfa: Page): Promise<number> {
  return sayfa.evaluate(() => (window as unknown as { __yazdir: number }).__yazdir);
}

async function pdfRaporuSec(sayfa: Page): Promise<void> {
  await sayfa.getByRole('button', { name: M.tetik, exact: true }).click();
  await sayfa.getByRole('menuitem', { name: M.pdfKaydet, exact: true }).click();
}

test('E-1 — kayıt belgesi: öğrenci sayfasından üretilir, üretilen belgeler listesinden açılır; Türkçe harfler yazı tipinde var', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await ac();
  await gezin(sayfa, `/children/${await elifKimligi(sayfa)}`);
  await icerik(sayfa).getByRole('tab', { name: M.evrakSekmesi, exact: true }).click();
  await icerik(sayfa).getByRole('button', { name: M.formuHazirla, exact: true }).first().click();
  const pencere = sayfa.getByRole('dialog');
  await pencere.getByRole('button', { name: M.pdfUret, exact: true }).click();
  await expect(toast(sayfa, M.pdfUretildi)).toBeVisible({ timeout: 30_000 });
  await pencere.getByRole('button', { name: M.kapat, exact: true }).first().click();
  await expect(pencere).toBeHidden();
  expect((await taklitKaydi(uygulama)).acilanYollar).toEqual([]);

  await icerik(sayfa).getByTestId('uretilen-belgeler').getByRole('button', { name: M.indirAria }).click();
  const ozet = await pdfOzetle(await acilanPdf(uygulama));
  expect(ozet.sayfa).toBeGreaterThanOrEqual(1);
  expect(ozet.turkce).toEqual(Object.fromEntries(TURKCE_HARFLER.map((harf) => [harf, 'var'])));
});

test('E-2 — makbuz: ödemenin "Makbuz PDF" düğmesi belgeyi üretir ve açar', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await ac();
  await gezin(sayfa, `/children/${await elifKimligi(sayfa)}`);
  await icerik(sayfa).getByRole('tab', { name: M.aidatSekmesi, exact: true }).click();
  await icerik(sayfa).getByTestId('makbuz-pdf').first().click();
  await expect(toast(sayfa, M.makbuzHazir)).toBeVisible({ timeout: 30_000 });
  expect((await acilanPdf(uygulama)).subarray(0, 5).toString('latin1')).toBe('%PDF-');
});

test('E-3 — PDF raporu: Öğrenciler listesi kayıt penceresinde seçilen yola A4 PDF olarak yazılır, yazdırma penceresi açılmaz', async () => {
  test.setTimeout(300_000);
  const yol = path.join(hedef, 'ogrenciler.pdf');
  const { sayfa, uygulama } = await ac(yol);
  await ogrencilereGit(sayfa);
  await pdfRaporuSec(sayfa);
  await expect(toast(sayfa, M.pdfKaydedildi)).toBeVisible({ timeout: 30_000 });

  const ozet = await pdfOzetle(fs.readFileSync(yol));
  expect(ozet.sayfa).toBeGreaterThanOrEqual(1);
  expect(Math.abs(ozet.genislik - 595)).toBeLessThanOrEqual(1);
  expect(Math.abs(ozet.yukseklik - 842)).toBeLessThanOrEqual(1);
  const { kaydetPencereleri } = await taklitKaydi(uygulama);
  expect(kaydetPencereleri.map((p) => p.title)).toEqual([ANA_MESAJLAR.kaydet.pdfBaslik]);
  expect(await yazdirmaSayisi(sayfa)).toBe(0);
});

test('E-4 — vazgeçme: kayıt penceresinden vazgeçilince dosya yazılmaz, bildirim çıkmaz, menü yeniden kullanılır', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await ac(null);
  const oncekiDosyalar = fs.readdirSync(hedef);
  await ogrencilereGit(sayfa);
  for (const beklenen of [1, 2]) {
    await pdfRaporuSec(sayfa);
    await expect.poll(async () => (await taklitKaydi(uygulama)).kaydetPencereleri.length).toBe(beklenen);
    await expect(sayfa.getByTestId('disa-aktar-yazdirma-alani')).toHaveCount(0);
    await expect(sayfa.getByRole('button', { name: M.tetik, exact: true })).toBeEnabled();
    expect(await sayfa.locator('[data-sonner-toast]').count()).toBe(0);
  }
  expect(fs.readdirSync(hedef)).toEqual(oncekiDosyalar);
  expect(await yazdirmaSayisi(sayfa)).toBe(0);
});
