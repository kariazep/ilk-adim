// Excel / CSV içe aktarma pencere testleri (Y7-7 kartı P1, IA-1 – IA-4; kaynak web spec'leri `ogrenci-ice-aktar`
// ve `personel-ice-aktar`). Tek tohumlu kök, testler sırayla koşar (G13). Şablon, kayıt penceresinden (taklit)
// seçilen yola iner ve exceljs ile okunur; yüklenen dosya testte üretilir. Veritabanı kanıtı `sqlKos` ile.
// Okul tek olduğu için veri, testin kendi eklediği adlarla ayrılır (soyadı testine özgü).
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { exceljsYukle, gezin, icerik, tohumluKokKur, type ExcelKitabi, type TohumluKok } from './yardimci/ekran.ts';
import { sqlKos } from './yardimci/sql.ts';
import { taklitKaydi } from './yardimci/uygulama.ts';

const XLSX_TURU = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const BUGUN_SQL = "(now() at time zone 'Europe/Istanbul')::date";

// Metinler apps/web ile birebir: CHILDREN_METIN.iceAktar, STAFF_MEMBERS_METIN.iceAktar (features/<x>/messages.ts).
const M = {
  cocuk: {
    dugme: "Excel'den içe aktar",
    baslik: "Excel'den Öğrenci Aktar",
    geri: 'Öğrenci listesine dön',
    sablonIndir: 'Şablonu indir (.xlsx)',
    sayfalar: ['Öğrenciler', 'Sınıflar', 'Kurallar'],
    // ICE_AKTAR_BASLIKLARI (16) + servis + aidatPlani
    sutunlar: [
      'Ad',
      'Soyad',
      'Doğum tarihi',
      'Cinsiyet',
      'Sınıf',
      'Veli 1 Ad Soyad',
      'Veli 1 Telefon',
      'Veli 1 E-posta',
      'Veli 1 Yakınlık',
      'Veli 1 Yasal temsilci',
      'Veli 2 Ad Soyad',
      'Veli 2 Telefon',
      'Veli 2 E-posta',
      'Veli 2 Yakınlık',
      'Veli 2 Yasal temsilci',
      'Birincil veli',
      'Servis',
      'Aidat Planı',
    ],
    rozet: { hazir: 'Hazır', zatenKayitli: 'Zaten kayıtlı', guncellenecek: 'Güncellenecek' },
    iceAktar: 'İçe aktar',
    kilitBos: 'Aktarılacak yeni satır yok.',
    guncelle: 'Zaten kayıtlı satırları güncelle',
    ozet: (eklenen: number, atlanan: number) => `${eklenen} öğrenci eklendi, ${atlanan} satır atlandı.`,
    ozetGuncelle: (eklenen: number, guncellenen: number, atlanan: number) =>
      `${eklenen} öğrenci eklendi, ${guncellenen} öğrenci güncellendi, ${atlanan} satır atlandı.`,
    faturaOzeti: (n: number) => `${n} öğrenci için fatura üretilecek.`,
    vadeEtiketi: 'İlk vade tarihi',
    faturaUretilen: (n: number) => `${n} fatura üretildi.`,
    servisAtanan: (n: number) => `${n} öğrenciye servis ataması yapıldı.`,
  },
  personel: {
    dugme: 'İçe aktar',
    baslik: "Excel'den Personel Aktar",
    geri: 'Personel listesine dön',
    sablonIndir: 'Şablonu indir (.xlsx)',
    sayfalar: ['Personel', 'Kurallar'],
    sutunlar: ['Ad Soyad', 'Görev', 'Telefon', 'E-posta', 'Vardiya'],
    rozetHazir: 'Hazır',
    iceAktar: 'İçe aktar',
    ozet: (eklenen: number, atlanan: number) => `${eklenen} personel eklendi, ${atlanan} satır atlandı.`,
  },
} as const;

/** 16 alanlı öğrenci satırı (ICE_AKTAR_BASLIKLARI sırası); Veli 2 boş, Veli 1 birincil. */
function ogrenciSatiri(ad: string, soyad: string, dogum: string, sinif: string, veli: string, telefon: string): string[] {
  return [ad, soyad, dogum, '', sinif, veli, telefon, '', 'Anne', 'Evet', '', '', '', '', '', ''];
}

let kok: TohumluKok;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await tohumluKokKur('ilkadim-e2e-iceaktar-');
});

test.afterAll(async () => {
  await kok?.kapat();
});

function sql(uygulama: ElectronApplication, veriKoku: string, metin: string): Promise<string> {
  return sqlKos(uygulama, veriKoku, metin);
}

/** Günlükteki tamamlanmış indirme sayısı (şablonun günlüğü boş başlar). */
function tamamlananIndirme(veriKoku: string): number {
  const dosya = path.join(veriKoku, 'gunluk', 'ilkadim.log');
  if (!fs.existsSync(dosya)) return 0;
  return fs
    .readFileSync(dosya, 'utf8')
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as { o: string; a?: { durum?: string } })
    .filter((s) => s.o === 'indirme' && s.a?.durum === 'completed').length;
}

/** Şablon düğmesine basar; kayıt penceresinin önerdiği ad kalıba uyar, dosya seçilen yoldan okunur. */
async function sablonuIndir(
  sayfa: Page,
  uygulama: ElectronApplication,
  veriKoku: string,
  yol: string,
  dugme: string,
  adKalibi: RegExp,
): Promise<ExcelKitabi> {
  const once = tamamlananIndirme(veriKoku);
  await icerik(sayfa).getByRole('button', { name: dugme, exact: true }).click();
  await expect.poll(() => tamamlananIndirme(veriKoku), { timeout: 30_000 }).toBe(once + 1);
  const { kaydetPencereleri } = await taklitKaydi(uygulama);
  expect(kaydetPencereleri).toHaveLength(1);
  expect(path.basename(kaydetPencereleri[0].defaultPath)).toMatch(adKalibi);
  const kitap = new (exceljsYukle().Workbook)();
  await kitap.xlsx.readFile(yol);
  return kitap;
}

function basliklar(kitap: ExcelKitabi, sayfaNo = 0): unknown[] {
  return kitap.worksheets[sayfaNo].getRow(1).values.slice(1);
}

async function dosyaYukle(sayfa: Page, ad: string, mimeType: string, buffer: Buffer): Promise<void> {
  await icerik(sayfa).locator('input[type=file]').setInputFiles({ name: ad, mimeType, buffer });
}

function rozetler(sayfa: Page, metin: string) {
  return icerik(sayfa).locator('table').getByText(metin, { exact: true });
}

async function ogrenciIceAktarSayfasi(sayfa: Page): Promise<void> {
  await gezin(sayfa, '/children/import');
  await expect(icerik(sayfa).getByRole('heading', { level: 1, name: M.cocuk.baslik })).toBeVisible();
}

test('IA-1 — öğrenci şablonu indirilir ve okunur; doldurulan şablon yüklenir, öğrenciler listede ve veritabanında; aynı dosya yeniden yüklenince "Zaten kayıtlı" ve yazma kilitli', async () => {
  test.setTimeout(300_000);
  const sablonYolu = path.join(kok.hedef(), 'ogrenci-sablonu.xlsx');
  const { sayfa, uygulama, veriKoku } = await kok.ac(sablonYolu);

  await gezin(sayfa, '/children');
  await icerik(sayfa).getByRole('button', { name: M.cocuk.dugme, exact: true }).click();
  await expect(sayfa).toHaveURL(/\/children\/import$/);
  await expect(icerik(sayfa).getByRole('heading', { level: 1, name: M.cocuk.baslik })).toBeVisible();

  const kitap = await sablonuIndir(sayfa, uygulama, veriKoku, sablonYolu, M.cocuk.sablonIndir, /^ogrenci-sablonu_\d{4}-\d{2}-\d{2}\.xlsx$/);
  expect(kitap.worksheets.map((s) => s.name)).toEqual([...M.cocuk.sayfalar]);
  expect(basliklar(kitap)).toEqual([...M.cocuk.sutunlar]);
  const siniflar = kitap.worksheets[1];
  const sinifAdlari = Array.from({ length: siniflar.rowCount }, (_, i) => siniflar.getRow(i + 1).getCell(1).value);
  expect(sinifAdlari).toEqual(expect.arrayContaining(['Papatya', 'Lale']));

  // Şablonun örnek satırı (2. satır) ilk öğrenciyle değiştirilir, ikinci öğrenci altına eklenir.
  const ogrenciler = kitap.worksheets[0];
  const ali = ogrenciSatiri('Ali', 'Aktarim', '06.05.2022', 'Papatya', 'Ayla Aktarim', '0500 000 10 01');
  ali.push('', '');
  ali.forEach((deger, i) => {
    ogrenciler.getRow(2).getCell(i + 1).value = deger;
  });
  ogrenciler.addRow(ogrenciSatiri('Ece', 'Aktarim', '03.02.2023', '', 'Deniz Aktarim', '0500 000 10 02'));
  const doldurulan = await kitap.xlsx.writeBuffer();

  await dosyaYukle(sayfa, 'ogrenciler.xlsx', XLSX_TURU, doldurulan);
  await expect(rozetler(sayfa, M.cocuk.rozet.hazir)).toHaveCount(2);
  const iceAktar = icerik(sayfa).getByRole('button', { name: M.cocuk.iceAktar, exact: true });
  await expect(iceAktar).toBeEnabled();
  await iceAktar.click();
  await expect(icerik(sayfa).getByText(M.cocuk.ozet(2, 0), { exact: true })).toBeVisible({ timeout: 60_000 });
  await icerik(sayfa).getByRole('link', { name: M.cocuk.geri }).click();
  await expect(sayfa).toHaveURL(/\/children$/);
  await expect(icerik(sayfa).getByText('Ali Aktarim')).toBeVisible();
  await expect(icerik(sayfa).getByText('Ece Aktarim')).toBeVisible();
  expect(
    await sql(
      uygulama,
      veriKoku,
      `select string_agg(c.first_name || ':' || coalesce(k.name, '-'), ',' order by c.first_name)
       from public.children c left join public.classes k on k.id = c.class_id where c.last_name = 'Aktarim';`,
    ),
  ).toBe('Ali:Papatya,Ece:-');

  await ogrenciIceAktarSayfasi(sayfa);
  await dosyaYukle(sayfa, 'ogrenciler.xlsx', XLSX_TURU, doldurulan);
  await expect(rozetler(sayfa, M.cocuk.rozet.zatenKayitli)).toHaveCount(2);
  await expect(icerik(sayfa).getByRole('button', { name: M.cocuk.iceAktar, exact: true })).toBeDisabled();
  await expect(icerik(sayfa).getByRole('status').filter({ hasText: M.cocuk.kilitBos })).toBeVisible();
  expect(await sql(uygulama, veriKoku, "select count(*) from public.children where last_name = 'Aktarim';")).toBe('2');
});

test('IA-2 — CSV yüklenir; "Zaten kayıtlı satırları güncelle" açıkken alan güncellenir, öğrenci sayısı artmaz', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  const csv = (sinif: string): Buffer =>
    Buffer.from(
      [
        M.cocuk.sutunlar.slice(0, 16).join(';'),
        ogrenciSatiri('Cem', 'Csvli', '11.11.2022', sinif, 'Bora Csvli', '0500 000 10 03').join(';'),
      ].join('\n'),
      'utf8',
    );

  await ogrenciIceAktarSayfasi(sayfa);
  await dosyaYukle(sayfa, 'ogrenciler.csv', 'text/csv', csv('Papatya'));
  await expect(rozetler(sayfa, M.cocuk.rozet.hazir)).toHaveCount(1);
  await icerik(sayfa).getByRole('button', { name: M.cocuk.iceAktar, exact: true }).click();
  await expect(icerik(sayfa).getByText(M.cocuk.ozet(1, 0), { exact: true })).toBeVisible({ timeout: 60_000 });
  await icerik(sayfa).getByRole('link', { name: M.cocuk.geri }).click();
  await expect(icerik(sayfa).getByText('Cem Csvli')).toBeVisible();

  await ogrenciIceAktarSayfasi(sayfa);
  await dosyaYukle(sayfa, 'ogrenciler.csv', 'text/csv', csv('Lale'));
  await expect(rozetler(sayfa, M.cocuk.rozet.zatenKayitli)).toHaveCount(1);
  await icerik(sayfa).getByRole('checkbox', { name: M.cocuk.guncelle }).click();
  await expect(rozetler(sayfa, M.cocuk.rozet.guncellenecek)).toHaveCount(1);
  await icerik(sayfa).getByRole('button', { name: M.cocuk.iceAktar, exact: true }).click();
  await expect(icerik(sayfa).getByText(M.cocuk.ozetGuncelle(0, 1, 0), { exact: true })).toBeVisible({ timeout: 60_000 });
  expect(
    await sql(
      uygulama,
      veriKoku,
      `select count(*) || ':' || string_agg(k.name, ',')
       from public.children c join public.classes k on k.id = c.class_id where c.last_name = 'Csvli';`,
    ),
  ).toBe('1:Lale');
});

test('IA-3 — servis ve aidat planı sütunları: fatura önizlemesi, ilk vade tarihi, yazma; servis ataması ve fatura veritabanında', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  // Testin kendi aidat planı (cari eğitim yılında); servis güzergâhı tohumdan ("Sabah Hattı 1").
  await sql(
    uygulama,
    veriKoku,
    `insert into public.fee_plans (organization_id, name, amount, currency, period, academic_year, is_active)
     select id, 'IA Aylık Aidat', 1000, 'TRY', 'monthly', public.egitim_yili(${BUGUN_SQL}), true from public.organizations;`,
  );
  const kitap = new (exceljsYukle().Workbook)();
  const ogrenciler = kitap.addWorksheet(M.cocuk.sayfalar[0]);
  ogrenciler.addRow([...M.cocuk.sutunlar]);
  ogrenciler.addRow([
    ...ogrenciSatiri('Fatma', 'Servisli', '10.04.2022', 'Papatya', 'Derya Servisli', '0500 000 10 04'),
    'Sabah Hattı 1',
    'IA Aylık Aidat',
  ]);

  await ogrenciIceAktarSayfasi(sayfa);
  await dosyaYukle(sayfa, 'servis-aidat.xlsx', XLSX_TURU, await kitap.xlsx.writeBuffer());
  await expect(rozetler(sayfa, M.cocuk.rozet.hazir)).toHaveCount(1);
  await expect(icerik(sayfa).getByText(M.cocuk.faturaOzeti(1), { exact: true })).toBeVisible();
  const iceAktar = icerik(sayfa).getByRole('button', { name: M.cocuk.iceAktar, exact: true });
  await expect(iceAktar).toBeDisabled(); // vade seçilmeden yazma kilitli

  await icerik(sayfa).getByLabel(M.cocuk.vadeEtiketi).click();
  // react-day-picker (tr) bugünün düğmesine "Bugün, " önekli tam tarih adı verir.
  await sayfa.getByRole('button', { name: /^Bugün, / }).click();
  await expect(iceAktar).toBeEnabled();
  await iceAktar.click();
  await expect(icerik(sayfa).getByText(M.cocuk.servisAtanan(1), { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(icerik(sayfa).getByText(M.cocuk.faturaUretilen(1), { exact: true })).toBeVisible();
  expect(
    await sql(
      uygulama,
      veriKoku,
      `select r.name || ':' || (select count(*) from public.invoices i join public.fee_plans p on p.id = i.fee_plan_id
                                  where i.child_id = c.id and p.name = 'IA Aylık Aidat' and i.due_date = ${BUGUN_SQL})
       from public.children c join public.service_routes r on r.id = c.service_route_id where c.last_name = 'Servisli';`,
    ),
  ).toBe('Sabah Hattı 1:1');
});

test('IA-4 — personel şablonu indirilir ve okunur; toplu yükleme listede ve veritabanında', async () => {
  test.setTimeout(300_000);
  const sablonYolu = path.join(kok.hedef(), 'personel-sablonu.xlsx');
  const { sayfa, uygulama, veriKoku } = await kok.ac(sablonYolu);

  await gezin(sayfa, '/staff');
  await icerik(sayfa).getByRole('button', { name: M.personel.dugme, exact: true }).click();
  await expect(sayfa).toHaveURL(/\/staff\/import$/);
  await expect(icerik(sayfa).getByRole('heading', { level: 1, name: M.personel.baslik })).toBeVisible();

  const sablon = await sablonuIndir(sayfa, uygulama, veriKoku, sablonYolu, M.personel.sablonIndir, /^personel-sablonu_\d{4}-\d{2}-\d{2}\.xlsx$/);
  expect(sablon.worksheets.map((s) => s.name)).toEqual([...M.personel.sayfalar]);
  expect(basliklar(sablon)).toEqual([...M.personel.sutunlar]);

  const kitap = new (exceljsYukle().Workbook)();
  const personel = kitap.addWorksheet(M.personel.sayfalar[0]);
  personel.addRow([...M.personel.sutunlar]);
  personel.addRow(['Ayşe Aktarimci', 'Öğretmen', '0500 000 20 01', '', 'Sabah']);
  personel.addRow(['Bora Aktarimci', 'Aşçı', '0500 000 20 02', '', '']);
  await dosyaYukle(sayfa, 'personel.xlsx', XLSX_TURU, await kitap.xlsx.writeBuffer());

  await expect(rozetler(sayfa, M.personel.rozetHazir)).toHaveCount(2);
  const iceAktar = icerik(sayfa).getByRole('button', { name: M.personel.iceAktar, exact: true });
  await expect(iceAktar).toBeEnabled();
  await iceAktar.click();
  await expect(icerik(sayfa).getByText(M.personel.ozet(2, 0), { exact: true })).toBeVisible({ timeout: 60_000 });
  await icerik(sayfa).getByRole('link', { name: M.personel.geri }).click();
  await expect(sayfa).toHaveURL(/\/staff$/);
  await expect(icerik(sayfa).getByText('Ayşe Aktarimci')).toBeVisible();
  await expect(icerik(sayfa).getByText('Bora Aktarimci')).toBeVisible();
  expect(
    await sql(
      uygulama,
      veriKoku,
      `select string_agg(name || ':' || role, ',' order by name) from public.staff_members
       where name like '% Aktarimci' and active;`,
    ),
  ).toBe('Ayşe Aktarimci:ogretmen,Bora Aktarimci:asci');
});
