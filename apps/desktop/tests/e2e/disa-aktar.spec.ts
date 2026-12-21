// Dışa aktarma akışları (Y7-7 kartı P2, DA-1 – DA-4): web e2e'nin `disa-aktarim` akışı masaüstü penceresinde.
// İndirme `will-download` köprüsünden geçer: kayıt penceresi taklit edilir, dosya testin kendi klasörüne yazılır ve
// önerilen ad kayıt penceresinin varsayılan yolundan okunur. Yazdırma (`window.print`) sayfa içinde sayaçlı bir
// sondayla değiştirilir (`pdf.spec.ts` kalıbı). Düzen G13: dosya başına tek tohumlu kök, tek açılış, testler sırayla.
// Nesne yolu ve kişisel değer test çıktısına yazılmaz.
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { exceljsYukle, gezin, icerik, tohumluKokKur, type TohumluKok } from './yardimci/ekran.ts';
import { sqlKos } from './yardimci/sql.ts';
import { taklitKaydi } from './yardimci/uygulama.ts';

// Metinler apps/web ile birebir: UI_METIN.disaAktar (components/ui/messages.ts), FEES_METIN.disaAktar
// (features/fees/messages.ts), CHILDREN_METIN.liste (features/children/messages.ts), STAFF_MEMBERS_METIN.disaAktar
// (features/staff-members/messages.ts).
const M = {
  tetik: 'Dışa aktar',
  excel: 'Excel dosyası (.xlsx)',
  csv: 'CSV dosyası (.csv)',
  aidatBelgeAdi: 'Aidat Listesi',
  aidatSutunlari: ['Öğrenci', 'Sınıf', 'Plan', 'Vade Tarihi', 'Tutar', 'Ödenen', 'Kalan', 'Durum', 'Not'],
  acilListesi: 'Acil Durum Listesi (yazdır)',
  acilBaslik: /^Acil Durum İletişim Listesi — \d{2}\.\d{2}\.\d{4}$/,
  sinifFiltresi: 'Sınıf',
  personelSutunBasi: 'Ad Soyad;Görev;Varsayılan Vardiya;',
} as const;

// Aidat Excel'inde tablo başlığı altıncı satırdadır (belge adı, okul, tarih, özet, boşluk; web spec'i ile aynı).
const AIDAT_TABLO_BASLIK_SATIRI = 6;
const BOM = '﻿';

let kok: TohumluKok;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await tohumluKokKur('ilkadim-e2e-disa-aktar-');
});

test.afterAll(async () => {
  await kok?.kapat();
});

/** Kayıt penceresine verilen yola yazılan dosyanın tamamlanmasını bekler; önerilen dosya adını döndürür. */
async function indirileniBekle(uygulama: ElectronApplication, yol: string): Promise<string> {
  await expect.poll(async () => (await taklitKaydi(uygulama)).kaydetPencereleri.length, { timeout: 30_000 }).toBe(1);
  await expect.poll(() => (fs.existsSync(yol) ? fs.statSync(yol).size : 0), { timeout: 30_000 }).toBeGreaterThan(0);
  return path.basename((await taklitKaydi(uygulama)).kaydetPencereleri[0].defaultPath);
}

/** "Dışa aktar" menüsünden öğe seçer ve dosyanın inmesini bekler. */
async function menudenIndir(uygulama: ElectronApplication, sayfa: Page, oge: string, yol: string): Promise<string> {
  const tetik = icerik(sayfa).getByRole('button', { name: M.tetik, exact: true });
  await expect(tetik).toBeEnabled({ timeout: 20_000 });
  await tetik.click();
  await sayfa.getByRole('menuitem', { name: oge, exact: true }).click();
  return indirileniBekle(uygulama, yol);
}

/** Tamamı yazılana dek okur (dosya boyutu sıfırdan büyük olsa da yazım sürüyor olabilir). */
async function metinOku(yol: string): Promise<string> {
  let metin = '';
  await expect(async () => {
    metin = await fs.promises.readFile(yol, 'utf8');
    expect(metin.endsWith('\r\n')).toBe(true);
  }).toPass({ timeout: 15_000 });
  return metin;
}

test('DA-1 — Aidatlar: Excel başlık satırı, 9 sütun ve satır sayısı; CSV BOM\'lu ve aynı satırlarla', async () => {
  test.setTimeout(300_000);
  const excelYolu = path.join(kok.hedef(), 'aidat.xlsx');
  const acilis = await kok.ac(excelYolu);
  const { uygulama, veriKoku } = acilis;
  let { sayfa } = acilis;
  const faturaSayisi = Number(await sqlKos(uygulama, veriKoku, 'select count(*) from public.invoices'));
  expect(faturaSayisi).toBeGreaterThan(0);
  await gezin(sayfa, '/fees');

  const excelAdi = await menudenIndir(uygulama, sayfa, M.excel, excelYolu);
  expect(excelAdi).toMatch(/^aidat-listesi_\d{4}-\d{2}-\d{2}\.xlsx$/);
  const kitap = new (exceljsYukle().Workbook)();
  await expect(async () => {
    await kitap.xlsx.readFile(excelYolu);
  }).toPass({ timeout: 15_000 });
  const excelSayfasi = kitap.worksheets[0];
  expect(excelSayfasi.name).toBe(M.aidatBelgeAdi);
  expect(excelSayfasi.getRow(1).getCell(1).value).toBe(M.aidatBelgeAdi);
  expect(excelSayfasi.getRow(AIDAT_TABLO_BASLIK_SATIRI).values.slice(1)).toEqual(M.aidatSutunlari);
  expect(excelSayfasi.rowCount - AIDAT_TABLO_BASLIK_SATIRI).toBe(faturaSayisi);

  const csvYolu = path.join(kok.hedef(), 'aidat.csv');
  ({ sayfa } = await kok.ac(csvYolu));
  const csvAdi = await menudenIndir(uygulama, sayfa, M.csv, csvYolu);
  expect(csvAdi).toMatch(/^aidat-listesi_\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = await metinOku(csvYolu);
  expect(csv.startsWith(BOM)).toBe(true);
  const satirlar = csv.slice(BOM.length).split('\r\n');
  expect(satirlar[0]).toBe(M.aidatSutunlari.join(';'));
  // Başlık + fatura satırları + sondaki boş satır (dosya CRLF ile biter).
  expect(satirlar).toHaveLength(faturaSayisi + 2);
  expect(satirlar[satirlar.length - 1]).toBe('');
  for (const satir of satirlar.slice(1, -1)) expect(satir).toMatch(/;\d+,\d{2};\d+,\d{2};\d+,\d{2};/);
});

test('DA-2 — Öğrenciler: Acil Durum Listesi yazdırma alanı süzgeçteki sınıfın öğrencilerini taşır', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  await gezin(sayfa, '/children');
  // Sonda gezinmeden SONRA kurulur (sayfa yüklemesi pencere nesnesini sıfırlar): yazdırma anındaki belge
  // başlığını ve yazdırma alanındaki öğrenci adlarını kaydeder (öğrenci satırı en az üç hücre taşır).
  await sayfa.evaluate(() => {
    const w = window as unknown as { __acil: { sayac: number; baslik: string; adlar: string[] } };
    w.__acil = { sayac: 0, baslik: '', adlar: [] };
    window.print = () => {
      w.__acil.sayac += 1;
      w.__acil.baslik = document.title;
      w.__acil.adlar = [...document.querySelectorAll('[data-print-area] tbody tr')]
        .map((tr) => tr.querySelectorAll('td'))
        .filter((hucreler) => hucreler.length >= 3)
        .map((hucreler) => (hucreler[0].textContent ?? '').trim());
      // Gerçek yazdırma gibi `afterprint` olayı da üretilir: sekme başlığı onunla geri yüklenir (lib/print.ts).
      setTimeout(() => window.dispatchEvent(new Event('afterprint')), 0);
    };
  });
  const onceki = await sayfa.title();

  await icerik(sayfa).getByRole('combobox', { name: M.sinifFiltresi, exact: true }).click();
  await sayfa.getByRole('option', { name: 'Papatya', exact: true }).click();
  await expect(icerik(sayfa).getByRole('combobox', { name: M.sinifFiltresi, exact: true })).toHaveText('Papatya');

  const tetik = icerik(sayfa).getByRole('button', { name: M.tetik, exact: true });
  await expect(tetik).toBeEnabled({ timeout: 20_000 });
  await tetik.click();
  await sayfa.getByRole('menuitem', { name: M.acilListesi, exact: true }).click();

  await expect
    .poll(() => sayfa.evaluate(() => (window as unknown as { __acil: { sayac: number } }).__acil.sayac), { timeout: 20_000 })
    .toBe(1);
  const sonda = await sayfa.evaluate(() => (window as unknown as { __acil: { baslik: string; adlar: string[] } }).__acil);
  expect(sonda.baslik).toMatch(M.acilBaslik);
  const beklenen = (
    await sqlKos(
      uygulama,
      veriKoku,
      `select string_agg(c.first_name || ' ' || c.last_name, '|' order by c.first_name)
         from public.children c join public.classes k on k.id = c.class_id where k.name = 'Papatya'`,
    )
  ).split('|');
  expect(beklenen.length).toBeGreaterThan(0);
  expect([...sonda.adlar].sort()).toEqual([...beklenen].sort());
  await expect(sayfa).toHaveTitle(onceki);
  await expect(sayfa.locator('[data-print-area]')).toHaveCount(0);
});

test('DA-3 — Veliler: Excel indirmesi ve data.exported denetim kaydı', async () => {
  test.setTimeout(300_000);
  const yol = path.join(kok.hedef(), 'veliler.xlsx');
  const { uygulama, sayfa, veriKoku } = await kok.ac(yol);
  const sayim = async () =>
    Number(await sqlKos(uygulama, veriKoku, "select count(*) from public.audit_log where action = 'data.exported'"));
  const once = await sayim();
  await gezin(sayfa, '/guardians');

  const ad = await menudenIndir(uygulama, sayfa, M.excel, yol);
  expect(ad).toMatch(/^veli-listesi_\d{4}-\d{2}-\d{2}\.xlsx$/);
  const kitap = new (exceljsYukle().Workbook)();
  await expect(async () => {
    await kitap.xlsx.readFile(yol);
  }).toPass({ timeout: 15_000 });
  expect(kitap.worksheets.length).toBeGreaterThanOrEqual(1);

  // Denetim kaydı dosyadan önce yazılır; poll yalnız okuma gecikmesine karşı sigortadır.
  await expect.poll(sayim, { timeout: 15_000 }).toBe(once + 1);
  const enYeni = await sqlKos(
    uygulama,
    veriKoku,
    `select entity_type || '|' || (diff -> 'paketler')::text from public.audit_log
      where action = 'data.exported' order by created_at desc limit 1`,
  );
  expect(enYeni).toBe('organization|["veliler"]');
});

test('DA-4 — Personel: CSV dosyası, sütun başı ve personel sayısı kadar satır', async () => {
  test.setTimeout(300_000);
  const yol = path.join(kok.hedef(), 'personel.csv');
  const { uygulama, sayfa, veriKoku } = await kok.ac(yol);
  const personelSayisi = Number(await sqlKos(uygulama, veriKoku, 'select count(*) from public.staff_members'));
  expect(personelSayisi).toBeGreaterThan(0);
  await gezin(sayfa, '/staff');

  const ad = await menudenIndir(uygulama, sayfa, M.csv, yol);
  expect(ad).toMatch(/^personel-listesi_\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = await metinOku(yol);
  expect(csv.startsWith(BOM)).toBe(true);
  const satirlar = csv.slice(BOM.length).split('\r\n');
  expect(satirlar[0].startsWith(M.personelSutunBasi)).toBe(true);
  expect(satirlar).toHaveLength(personelSayisi + 2);
});
