// Finans akışları (Y7-7 kartı P2, FN-1 – FN-5): web e2e'nin `aidat-kalemler`, `gelir-gider`, `operasyon` (gider
// adımı) ve `analitik` akışları masaüstü penceresinde. Düzen `pdf.spec.ts` ile aynı (G13): dosya başına tek tohumlu
// kök, tek açılış, testler sırayla; her test tek başına da geçer (`--grep`). Veri tohumdan (supabase/seed.sql) ya da
// testin kendi eklediğinden gelir; veritabanı kanıtı `sqlKos` ile okunur. İndirmeler `taklitKur`un kayıt yoluna
// yazılır; Excel dosyası `exceljsYukle` ile okunur. Nesne yolu ve kişisel değer test çıktısına yazılmaz.
import { test, expect, type ElectronApplication, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { exceljsYukle, gezin, icerik, restOku, tohumluKokKur, toast, type ExcelSayfasi, type TohumluKok } from './yardimci/ekran.ts';
import { sqlKos } from './yardimci/sql.ts';
import { taklitKaydi } from './yardimci/uygulama.ts';

// Metinler apps/web ile birebir: FEES_METIN (features/fees/messages.ts), FINANCE_METIN (features/finance/messages.ts),
// ANALYTICS_METIN (features/analytics/messages.ts), UI_METIN.disaAktar (components/ui/messages.ts),
// CHILDREN_METIN.detay.sekmeler (features/children/messages.ts).
const M = {
  aidatSekmesi: 'Aidat',
  duzeltmeBaslik: 'İndirim / Ek Kalem',
  ekle: 'Ekle',
  kaydet: 'Kaydet',
  herYil: 'Her yıl',
  ekKalem: 'Ek kalem',
  faturaUret: 'Fatura Üret',
  aidatPlani: /Aidat Planı/,
  vadeTarihi: 'Vade Tarihi',
  sinif: 'Sınıf',
  onizle: 'Önizle',
  uret: 'Üret',
  kalemli: 'Kalemli',
  kalemleriDuzenle: (ad: string) => `${ad} faturasının kalemlerini düzenle`,
  kalemAdi2: '2. kalemin adı',
  kalemSil2: '2. kalemi sil',
  toplam: 'Toplam',
  giderEkle: 'Gider Ekle',
  giderFormBaslik: 'Yeni Okul Gideri Tanımla',
  giderKaydet: 'Gider Kaydını Ekle',
  giderEklendi: 'Gider kaydı eklendi.',
  giderGuncellendi: 'Gider kaydı güncellendi.',
  giderDuzenleBaslik: 'Gider Kaydını Düzenle',
  giderKopyaBaslik: 'Gider Kaydını Kopyala',
  degisiklikleriKaydet: 'Değişiklikleri Kaydet',
  giderAciklamasi: 'Gider açıklaması',
  tutar: 'Tutar (₺)',
  belgeNo: 'Belge numarası',
  belgeTuru: /^Belge türü/,
  odemeYontemi: 'Ödeme yöntemi',
  havale: 'Havale',
  karsiTaraf: 'Karşı taraf',
  belgeyiGoruntule: 'Belgeyi görüntüle',
  eylemler: (aciklama: string) => `${aciklama} kaydı için eylemler`,
  duzenle: 'Düzenle',
  kopyala: 'Kopyala',
  donem: 'Dönem',
  buAy: 'Bu ay',
  giderStat: 'Toplam okul giderleri',
  kayitToplami: /^\d+ kayıt · /,
  elektrik: 'Elektrik',
  elektrikAnahtari: 'Elektrik kalemini aktif tut',
  gidaKalemi: 'Gıda ve mutfak malzemesi',
  giderKalemleri: 'Gider kalemleri',
  yeniKalem: 'Yeni kalem',
  grup: /^Grup/,
  diger: 'Diğer',
  kalemAdi: 'Kalem adı',
  varsayilanBelgeTuru: /^Varsayılan belge türü/,
  makbuz: 'Makbuz',
  thpKodu: 'Tekdüzen hesap kodu',
  kalemKaydedildi: 'Kalem kaydedildi.',
  suzgeciTemizle: 'Süzgeci temizle',
  gelirEkle: 'Gelir Ekle',
  gelirFormBaslik: 'Yeni Gelir Kaydı Ekle',
  gelirAciklamasi: 'Gelir açıklaması',
  gelirKaydet: 'Gelir Kaydını Ekle',
  gelirEklendi: 'Gelir kaydı eklendi.',
  nakdiBagis: 'Nakdi bağış',
  bagis: 'Bağış',
  disaAktar: 'Dışa aktar',
  excelOgesi: 'Excel dosyası (.xlsx)',
  excelSayfaGelir: 'Gelir',
  excelSayfaGider: 'Gider',
  excelToplam: 'TOPLAM',
  analitikBaslik: 'Analitik Raporlar',
  yoklamaBlok: 'Yoklama',
  ogrenciBlok: 'Öğrenci hareketi',
  finansBlok: 'Finans ve kura',
  bosDonem: 'Bu dönemde veri yok',
  gecenAy: 'Geçen ay',
  excelAktar: "Excel'e aktar",
} as const;

const FN1_COCUK = { ad: 'Can', soyad: 'Yılmaz' };
const FN1_PLAN = 'E2E Tam Gün';

let kok: TohumluKok;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await tohumluKokKur('ilkadim-e2e-finans-');
});

test.afterAll(async () => {
  await kok?.kapat();
});

/** "₺5.000,00" biçimli metni sayıya çevirir (para birimi ve boşluk karakteri ICU sürümüne göre değişebilir). */
function turkceTutarSayisi(metin: string): number {
  const rakamsal = metin.replace(/[^\d,.-]/g, '');
  return Number(rakamsal.replace(/\./g, '').replace(',', '.'));
}

/** Defter kartının başlığındaki "N kayıt · ₺T" özetini okur. */
async function defterOzeti(kart: Locator): Promise<{ adet: number; tutar: number }> {
  const metin = await kart.getByText(M.kayitToplami).innerText();
  const [adet, tutar] = metin.split('·');
  return { adet: Number(adet.replace(/\D/g, '')), tutar: turkceTutarSayisi(tutar) };
}

async function cocukKimligi(sayfa: Page, cocuk: { ad: string; soyad: string }): Promise<string> {
  const suzgec = new URLSearchParams({ select: 'id', first_name: `eq.${cocuk.ad}`, last_name: `eq.${cocuk.soyad}` });
  const satirlar = await restOku<{ id: string }>(sayfa, `children?${suzgec.toString()}`);
  expect(satirlar).toHaveLength(1);
  return satirlar[0].id;
}

async function gelirGideriAc(sayfa: Page): Promise<void> {
  await gezin(sayfa, '/finance/analytics');
  await expect(sayfa.getByTestId('gider-listesi-karti')).toBeVisible({ timeout: 30_000 });
}

async function kalemlerPaneliniAc(sayfa: Page): Promise<Locator> {
  await sayfa.getByTestId('kalemler-tetik').click();
  const panel = sayfa.getByTestId('kalem-katalog-sheet');
  await expect(panel).toBeVisible();
  await panel.getByRole('tab', { name: M.giderKalemleri }).click();
  return panel;
}

/** Kayıt penceresine verilen yola yazılan dosyanın tamamlanmasını bekler; önerilen dosya adını döndürür. */
async function indirileniBekle(uygulama: ElectronApplication, yol: string): Promise<string> {
  await expect.poll(async () => (await taklitKaydi(uygulama)).kaydetPencereleri.length, { timeout: 30_000 }).toBe(1);
  await expect.poll(() => (fs.existsSync(yol) ? fs.statSync(yol).size : 0), { timeout: 30_000 }).toBeGreaterThan(0);
  return path.basename((await taklitKaydi(uygulama)).kaydetPencereleri[0].defaultPath);
}

async function excelOku(yol: string) {
  const kitap = new (exceljsYukle().Workbook)();
  await expect(async () => {
    await kitap.xlsx.readFile(yol);
  }).toPass({ timeout: 15_000 });
  return kitap;
}

/** Defter sayfasının veri satırı sayısı ve TOPLAM satırındaki tutar (tablo başlığı: üç başlık satırı + boşluk). */
function defterSayfasiOzeti(sayfa: ExcelSayfasi): { adet: number; toplam: number } {
  const tabloBaslikSatiri = 5;
  const son = sayfa.getRow(sayfa.rowCount);
  expect(son.getCell(2).value).toBe(M.excelToplam);
  return { adet: sayfa.rowCount - tabloBaslikSatiri - 1, toplam: Number(son.getCell(11).value) };
}

test('FN-1 — aidat kalemleri: indirim ve ek kalem tanımı → önizleme → üretim → kalem silme; tutarlar ekranda ve SQL\'de aynı', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  const adSoyad = `${FN1_COCUK.ad} ${FN1_COCUK.soyad}`;
  const cocukId = await cocukKimligi(sayfa, FN1_COCUK);
  // Aidat planı test içinde açılır (web spec'i de kendi planını kurar): tohumun sabit plan kimliği sürüm ve
  // değişke hanesi taşımadığından fatura üretme formunun UUID denetiminden geçmez.
  await sqlKos(
    uygulama,
    veriKoku,
    `insert into public.fee_plans (organization_id, name, amount, period, academic_year, is_active)
     select id, '${FN1_PLAN}', 5000, 'monthly', null, true from public.organizations`,
  );

  await test.step('Aidat sekmesi: %10 indirim ve 500 TL ek kalem ("Her yıl")', async () => {
    await gezin(sayfa, `/children/${cocukId}`);
    await icerik(sayfa).getByRole('tab', { name: M.aidatSekmesi, exact: true }).click();
    const panel = icerik(sayfa).getByRole('tabpanel');
    await expect(panel.getByRole('heading', { name: M.duzeltmeBaslik, exact: true })).toBeVisible();

    await panel.getByRole('button', { name: M.ekle, exact: true }).click();
    let pencere = sayfa.getByRole('dialog');
    await pencere.getByRole('textbox', { name: /^Ad/ }).fill('Kardeş İndirimi');
    await pencere.getByRole('textbox', { name: /^Değer/ }).fill('10');
    await pencere.getByRole('combobox', { name: /Eğitim Yılı/ }).click();
    await sayfa.getByRole('option', { name: M.herYil, exact: true }).click();
    await pencere.getByRole('button', { name: M.kaydet, exact: true }).click();
    await expect(pencere).toBeHidden();
    await expect(panel.getByText('Kardeş İndirimi', { exact: true })).toBeVisible();

    await panel.getByRole('button', { name: M.ekle, exact: true }).click();
    pencere = sayfa.getByRole('dialog');
    await pencere.getByRole('combobox', { name: /^Tür/ }).click();
    await sayfa.getByRole('option', { name: M.ekKalem, exact: true }).click();
    await pencere.getByRole('textbox', { name: /^Ad/ }).fill('Servis');
    await pencere.getByRole('textbox', { name: /^Değer/ }).fill('500');
    await pencere.getByRole('combobox', { name: /Eğitim Yılı/ }).click();
    await sayfa.getByRole('option', { name: M.herYil, exact: true }).click();
    await pencere.getByRole('button', { name: M.kaydet, exact: true }).click();
    await expect(pencere).toBeHidden();
    await expect(panel.getByText('Servis', { exact: true })).toBeVisible();
  });

  await test.step('Fatura Üret: plan, vade (bugün), sınıf, öğrenci → önizleme toplamı 5.000 → üret', async () => {
    await gezin(sayfa, '/fees');
    await icerik(sayfa).getByRole('button', { name: M.faturaUret, exact: true }).click();
    const pencere = sayfa.getByRole('dialog');
    await pencere.getByRole('combobox', { name: M.aidatPlani }).click();
    await sayfa.getByRole('option', { name: FN1_PLAN, exact: true }).click();
    await pencere.getByLabel(M.vadeTarihi, { exact: false }).click();
    await sayfa.getByRole('button', { name: /^Bugün,/ }).click();
    await pencere.getByRole('combobox', { name: M.sinif, exact: true }).click();
    await sayfa.getByRole('option', { name: 'Papatya', exact: true }).click();
    await pencere.getByRole('checkbox', { name: adSoyad, exact: true }).click();
    await pencere.getByRole('button', { name: M.onizle, exact: true }).click();

    const hucreler = pencere.getByRole('table').getByRole('row', { name: new RegExp(adSoyad) }).locator('td');
    // Sütunlar: Öğrenci · Taban · İndirim · Ek Kalem · Toplam · Durum. 5000 − %10 × 5000 + 500 = 5000.
    await expect(async () => {
      expect(turkceTutarSayisi(await hucreler.nth(1).innerText())).toBe(5000);
      expect(turkceTutarSayisi(await hucreler.nth(2).innerText())).toBe(500);
      expect(turkceTutarSayisi(await hucreler.nth(3).innerText())).toBe(500);
      expect(turkceTutarSayisi(await hucreler.nth(4).innerText())).toBe(5000);
    }).toPass({ timeout: 15_000 });
    await pencere.getByRole('button', { name: M.uret, exact: true }).click();
    await expect(pencere).toBeHidden();
  });

  await test.step('"Kalemli" fatura: ek kalem silinir, canlı toplam ve satır 4.500', async () => {
    const satir = icerik(sayfa).getByRole('table').getByRole('row', { name: new RegExp(adSoyad) });
    await expect(satir).toHaveCount(1);
    await expect(satir.getByText(M.kalemli, { exact: true })).toBeVisible();
    await satir.getByRole('button', { name: M.kalemleriDuzenle(adSoyad), exact: true }).click();
    const pencere = sayfa.getByRole('dialog');
    await expect(pencere.getByRole('textbox', { name: M.kalemAdi2, exact: true })).toHaveValue('Servis');
    await pencere.getByRole('button', { name: M.kalemSil2, exact: true }).click();
    const canliToplam = pencere.getByText(M.toplam, { exact: true }).locator('xpath=..');
    await expect(async () => {
      expect(turkceTutarSayisi(await canliToplam.innerText())).toBe(4500);
    }).toPass({ timeout: 15_000 });
    await pencere.getByRole('button', { name: M.kaydet, exact: true }).click();
    await expect(pencere).toBeHidden();
    // Ana tablo: Öğrenci · Plan · Vade Tarihi · Tutar · …
    await expect(async () => {
      expect(turkceTutarSayisi(await satir.locator('td').nth(3).innerText())).toBe(4500);
    }).toPass({ timeout: 15_000 });
  });

  await test.step('SQL: tek fatura 4500; kalemler aidat 5000 + indirim 500', async () => {
    const fatura = await sqlKos(
      uygulama,
      veriKoku,
      `select i.amount::numeric(12,2) || '|' || (select string_agg(it.tur || ':' || it.tutar::numeric(12,2), ',' order by it.sira)
         from public.invoice_items it where it.invoice_id = i.id)
       from public.invoices i where i.child_id = '${cocukId}'`,
    );
    expect(fatura).toBe('4500.00|aidat:5000.00,indirim:500.00');
  });
});

test('FN-2 — gider: kayıt → belge → düzenle → kopyala; özet kartı ve defter toplamı aynı tutarla artar', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await kok.ac();
  await gelirGideriAc(sayfa);
  const giderListesi = sayfa.getByTestId('gider-listesi-karti');
  const giderSatirlari = giderListesi.getByTestId('gider-satiri');
  const kirtasiye = giderSatirlari.filter({ hasText: 'Eğitim materyalleri ve kırtasiye alımı' });
  const statDegeri = icerik(sayfa).getByText(M.giderStat, { exact: true }).locator('xpath=following-sibling::p[1]');

  // Dönem "Bu ay": tohumun kırtasiye gideri (her zaman geçen ay) listeden çıkınca yeni dönemin verisi gelmiştir.
  await expect(kirtasiye).toHaveCount(1);
  const donemTetigi = sayfa.getByTestId('donem-secici').getByRole('combobox', { name: M.donem });
  await donemTetigi.click();
  await sayfa.getByRole('option', { name: M.buAy, exact: true }).click();
  await expect(donemTetigi).toHaveText(M.buAy);
  await expect(kirtasiye).toHaveCount(0, { timeout: 15_000 });
  const once = await defterOzeti(giderListesi);
  expect(once.adet).toBe(await giderSatirlari.count());
  await expect.poll(async () => turkceTutarSayisi(await statDegeri.innerText()), { timeout: 15_000 }).toBeCloseTo(once.tutar, 2);

  const aciklama = `E2E elektrik ${Date.now()}`;
  await icerik(sayfa).getByRole('button', { name: M.giderEkle, exact: true }).click();
  const form = sayfa.getByRole('dialog', { name: M.giderFormBaslik }).getByTestId('gider-formu-karti');
  await expect(form).toBeVisible();
  await form.getByTestId('kalem-secici').click();
  await sayfa.getByRole('option', { name: M.elektrik, exact: true }).click();
  await expect(form.getByTestId('grup-pili')).toHaveText('Fatura/Kira');
  await expect(form.getByRole('combobox', { name: M.belgeTuru })).toHaveText('Fatura');
  await form.getByLabel(M.giderAciklamasi).fill(aciklama);
  await form.getByLabel(M.tutar).fill('640.25');
  await form.getByLabel(M.belgeNo).fill(`E2E-${Date.now()}`);
  await form.getByRole('combobox', { name: M.odemeYontemi }).click();
  await sayfa.getByRole('option', { name: M.havale, exact: true }).click();
  await form.getByLabel(M.karsiTaraf).fill('E2E Enerji');
  const belgeAlani = form.getByTestId('belge-dosyasi-alani');
  await belgeAlani.locator('input[type="file"]').setInputFiles({
    name: 'fatura.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n%e2e\n'),
  });
  await expect(belgeAlani.getByText('fatura.pdf', { exact: true })).toBeVisible();
  await form.getByRole('button', { name: M.giderKaydet }).click();
  await expect(toast(sayfa, M.giderEklendi)).toBeVisible({ timeout: 30_000 });
  await expect(sayfa.getByRole('dialog')).toBeHidden();
  await expect(giderSatirlari).toHaveCount(once.adet + 1, { timeout: 15_000 });

  const satir = giderSatirlari.filter({ hasText: aciklama });
  await expect(satir).toContainText('640,25');
  await expect(satir.getByText('E2E Enerji', { exact: true })).toBeVisible();
  // Özet kartı ve defter başlığı aynı tutarla artar.
  await expect.poll(async () => (await defterOzeti(giderListesi)).tutar, { timeout: 15_000 }).toBeCloseTo(once.tutar + 640.25, 2);
  await expect.poll(async () => turkceTutarSayisi(await statDegeri.innerText()), { timeout: 15_000 }).toBeCloseTo(once.tutar + 640.25, 2);

  // Belge kayda bağlıdır ve masaüstünde açılır (dosya açan program taklit edilir).
  await satir.getByRole('button', { name: M.belgeyiGoruntule }).click();
  await expect.poll(async () => (await taklitKaydi(uygulama)).acilanYollar.length, { timeout: 30_000 }).toBe(1);
  expect(path.extname((await taklitKaydi(uygulama)).acilanYollar[0])).toBe('.pdf');

  // Düzenle: belge kayda bağlı görünür, tutar güncellenir.
  await satir.getByRole('button', { name: M.eylemler(aciklama) }).click();
  await sayfa.getByRole('menuitem', { name: M.duzenle, exact: true }).click();
  const duzenle = sayfa.getByRole('dialog', { name: M.giderDuzenleBaslik });
  const duzenleBelge = duzenle.getByTestId('belge-dosyasi-alani');
  await expect(duzenleBelge.getByText('fatura.pdf', { exact: true })).toBeVisible();
  await expect(duzenleBelge.getByRole('button', { name: M.belgeyiGoruntule })).toBeVisible();
  await expect(duzenle.getByRole('combobox', { name: M.odemeYontemi })).toHaveText(M.havale);
  await duzenle.getByLabel(M.tutar).fill('700');
  await duzenle.getByRole('button', { name: M.degisiklikleriKaydet }).click();
  await expect(toast(sayfa, M.giderGuncellendi)).toBeVisible({ timeout: 15_000 });
  await expect(sayfa.getByRole('dialog')).toBeHidden();
  await expect(satir).toContainText('700,00', { timeout: 15_000 });

  // Kopyala: belge numarası boş gelir; kopya aynı açıklamayla ikinci kayıt olur.
  await satir.getByRole('button', { name: M.eylemler(aciklama) }).click();
  await sayfa.getByRole('menuitem', { name: M.kopyala, exact: true }).click();
  const kopya = sayfa.getByRole('dialog', { name: M.giderKopyaBaslik });
  await expect(kopya.getByLabel(M.belgeNo)).toHaveValue('');
  await kopya.getByLabel(M.belgeNo).fill(`E2E-${Date.now()}`);
  await expect(toast(sayfa, M.giderEklendi)).toBeHidden({ timeout: 15_000 });
  await kopya.getByRole('button', { name: M.giderKaydet }).click();
  await expect(toast(sayfa, M.giderEklendi)).toBeVisible({ timeout: 30_000 });
  await expect(sayfa.getByRole('dialog')).toBeHidden();
  await expect(giderSatirlari).toHaveCount(once.adet + 2, { timeout: 15_000 });
  await expect(giderSatirlari.filter({ hasText: aciklama })).toHaveCount(2);
});

test('FN-3 — süzgeç, pasif kalem, özel kalem', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await kok.ac();
  await gelirGideriAc(sayfa);
  const giderSatirlari = sayfa.getByTestId('gider-listesi-karti').getByTestId('gider-satiri');

  // Pasif kalem: "Elektrik" kapatılınca yeni gider formunun kalem listesinde görünmez; sonra yeniden açılır.
  const panel = await kalemlerPaneliniAc(sayfa);
  const elektrik = panel.getByRole('switch', { name: M.elektrikAnahtari, exact: true });
  await expect(elektrik).toBeChecked();
  await elektrik.click();
  await expect(elektrik).not.toBeChecked();
  await sayfa.keyboard.press('Escape');
  await expect(panel).toBeHidden();

  await icerik(sayfa).getByRole('button', { name: M.giderEkle, exact: true }).click();
  const giderPenceresi = sayfa.getByRole('dialog', { name: M.giderFormBaslik });
  await giderPenceresi.getByTestId('kalem-secici').click();
  await expect(sayfa.getByRole('listbox')).toBeVisible();
  await expect(sayfa.getByRole('option', { name: M.gidaKalemi, exact: true })).toBeVisible();
  await expect(sayfa.getByRole('option', { name: M.elektrik, exact: true })).toHaveCount(0);
  await sayfa.keyboard.press('Escape');
  await expect(sayfa.getByRole('listbox')).toBeHidden();
  await sayfa.keyboard.press('Escape');
  await expect(giderPenceresi).toBeHidden();

  await kalemlerPaneliniAc(sayfa);
  await elektrik.click();
  await expect(elektrik).toBeChecked();

  // Özel kalem: "Diğer" grubunda, varsayılan belge türü "Makbuz".
  const ozelSatir = panel.getByTestId('kalem-satiri').filter({ hasText: 'E2E özel kalem' });
  await expect(ozelSatir).toHaveCount(0);
  await panel.getByRole('button', { name: M.yeniKalem, exact: true }).click();
  const kalemFormu = panel.getByTestId('kalem-formu');
  await expect(kalemFormu).toBeVisible();
  await kalemFormu.getByRole('combobox', { name: M.grup }).click();
  await sayfa.getByRole('option', { name: M.diger, exact: true }).click();
  await kalemFormu.getByLabel(M.kalemAdi).fill('E2E özel kalem');
  await kalemFormu.getByRole('combobox', { name: M.varsayilanBelgeTuru }).click();
  await sayfa.getByRole('option', { name: M.makbuz, exact: true }).click();
  await kalemFormu.getByLabel(M.thpKodu).fill('794');
  await kalemFormu.getByRole('button', { name: M.kaydet, exact: true }).click();
  await expect(toast(sayfa, M.kalemKaydedildi)).toBeVisible({ timeout: 15_000 });
  await expect(kalemFormu).toBeHidden();
  await expect(ozelSatir).toHaveCount(1);
  await sayfa.keyboard.press('Escape');
  await expect(panel).toBeHidden();

  // Özel kalemli gider: belge türü kalemin varsayılanıyla ("Makbuz") ön-dolu gelir.
  await icerik(sayfa).getByRole('button', { name: M.giderEkle, exact: true }).click();
  const form = sayfa.getByRole('dialog', { name: M.giderFormBaslik }).getByTestId('gider-formu-karti');
  await form.getByTestId('kalem-secici').click();
  await sayfa.getByRole('option', { name: 'E2E özel kalem', exact: true }).click();
  await expect(form.getByTestId('grup-pili')).toHaveText(M.diger);
  await expect(form.getByRole('combobox', { name: M.belgeTuru })).toHaveText(M.makbuz);
  const ozelAciklama = `E2E özel ${Date.now()}`;
  await form.getByLabel(M.giderAciklamasi).fill(ozelAciklama);
  await form.getByLabel(M.tutar).fill('10');
  await form.getByLabel(M.belgeNo).fill(`E2E-${Date.now()}`);
  await form.getByRole('button', { name: M.giderKaydet }).click();
  await expect(toast(sayfa, M.giderEklendi)).toBeVisible({ timeout: 30_000 });
  await expect(sayfa.getByRole('dialog')).toBeHidden();
  const ozelGiderSatiri = giderSatirlari.filter({ hasText: ozelAciklama });
  await expect(ozelGiderSatiri).toHaveCount(1, { timeout: 15_000 });
  const toplam = await giderSatirlari.count();

  // Defter süzgeci: "Diğer" grubunda yalnız o grubun satırları kalır; temizleyince hepsi döner.
  const filtre = sayfa.getByTestId('defter-filtre-gider');
  const grupTetigi = filtre.getByRole('combobox', { name: 'Grup' });
  await grupTetigi.click();
  await sayfa.getByRole('option', { name: M.diger, exact: true }).focus();
  await sayfa.keyboard.press('Enter');
  await expect(grupTetigi).toHaveText(M.diger);
  await expect.poll(() => giderSatirlari.count()).toBeLessThan(toplam);
  const suzulmus = await giderSatirlari.all();
  expect(suzulmus.length).toBeGreaterThanOrEqual(1);
  for (const s of suzulmus) await expect(s).toContainText(M.diger);
  await expect(ozelGiderSatiri.getByText('E2E özel kalem', { exact: true })).toBeVisible();

  await filtre.getByRole('button', { name: M.suzgeciTemizle }).click();
  await expect(giderSatirlari).toHaveCount(toplam);
});

test('FN-4 — gelir kaydı ve iki sayfalı Excel defteri: satır sayısı ve toplamlar dosyada ve ekranda aynı', async () => {
  test.setTimeout(300_000);
  const yol = path.join(kok.hedef(), 'gelir-gider.xlsx');
  const { sayfa, uygulama } = await kok.ac(yol);
  await gelirGideriAc(sayfa);
  const gelirListesi = sayfa.getByTestId('gelir-listesi-karti');
  const giderListesi = sayfa.getByTestId('gider-listesi-karti');
  const gelirSatirlari = gelirListesi.getByTestId('gelir-satiri');
  await expect(gelirSatirlari.first()).toBeVisible({ timeout: 15_000 });
  const once = await gelirSatirlari.count();

  const gelirAciklama = `E2E bağış ${Date.now()}`;
  await icerik(sayfa).getByRole('button', { name: M.gelirEkle, exact: true }).click();
  const form = sayfa.getByRole('dialog', { name: M.gelirFormBaslik }).getByTestId('gelir-formu-karti');
  await expect(form).toBeVisible();
  await form.getByTestId('kalem-secici').click();
  await sayfa.getByRole('option', { name: M.nakdiBagis, exact: true }).click();
  await expect(form.getByTestId('grup-pili')).toHaveText(M.bagis);
  await expect(form.getByRole('combobox', { name: M.belgeTuru })).toHaveText(M.makbuz);
  await form.getByLabel(M.gelirAciklamasi).fill(gelirAciklama);
  await form.getByLabel(M.tutar).fill('1000');
  await form.getByLabel(M.belgeNo).fill(`E2E-B-${Date.now()}`);
  await form.getByRole('button', { name: M.gelirKaydet }).click();
  await expect(toast(sayfa, M.gelirEklendi)).toBeVisible({ timeout: 15_000 });
  await expect(sayfa.getByRole('dialog')).toBeHidden();
  await expect(gelirSatirlari).toHaveCount(once + 1, { timeout: 15_000 });
  await expect(gelirSatirlari.filter({ hasText: gelirAciklama })).toBeVisible();

  const ekranGelir = await defterOzeti(gelirListesi);
  const ekranGider = await defterOzeti(giderListesi);
  expect(ekranGelir.adet).toBe(once + 1);

  const disaAktar = icerik(sayfa).getByRole('button', { name: M.disaAktar, exact: true });
  await expect(disaAktar).toBeEnabled();
  await disaAktar.click();
  await sayfa.getByRole('menuitem', { name: M.excelOgesi, exact: true }).click();
  const ad = await indirileniBekle(uygulama, yol);
  expect(ad).toMatch(/^gelir-gider-defteri_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.xlsx$/);

  const kitap = await excelOku(yol);
  expect(kitap.worksheets.map((s) => s.name)).toEqual([M.excelSayfaGelir, M.excelSayfaGider]);
  const dosyaGelir = defterSayfasiOzeti(kitap.worksheets[0]);
  const dosyaGider = defterSayfasiOzeti(kitap.worksheets[1]);
  expect(dosyaGelir.adet).toBe(ekranGelir.adet);
  expect(dosyaGelir.toplam).toBeCloseTo(ekranGelir.tutar, 2);
  expect(dosyaGider.adet).toBe(ekranGider.adet);
  expect(dosyaGider.toplam).toBeCloseTo(ekranGider.tutar, 2);
});

test('FN-5 — analitik rapor: üç blok dolu, verisiz dönemde boş durum, blok Excel dosyası', async () => {
  test.setTimeout(300_000);
  const yol = path.join(kok.hedef(), 'analitik.xlsx');
  const { sayfa, uygulama } = await kok.ac(yol);
  await gezin(sayfa, '/reports/analytics');
  const blok = (ad: string) => icerik(sayfa).getByRole('region', { name: ad, exact: true });

  for (const ad of [M.yoklamaBlok, M.ogrenciBlok, M.finansBlok]) {
    await expect(blok(ad).getByRole('heading', { name: ad, exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(blok(ad).getByRole('button', { name: M.excelAktar })).toBeVisible({ timeout: 30_000 });
    await expect(blok(ad).getByText(M.bosDonem, { exact: true })).toHaveCount(0);
  }
  // Tohumun bugünkü yoklaması katılım oranını yüzdeyle gösterir.
  await expect(blok(M.yoklamaBlok).getByText(/%/).first()).toBeVisible();

  // "Geçen ay": bugünkü yoklama aralık dışında kalır, yoklama bloğu boş durumu gösterir.
  await icerik(sayfa).getByRole('combobox', { name: M.donem }).click();
  await sayfa.getByRole('option', { name: M.gecenAy, exact: true }).click();
  await expect(blok(M.yoklamaBlok).getByText(M.bosDonem, { exact: true })).toBeVisible({ timeout: 15_000 });

  // Öğrenci bloğu dönemden bağımsız anlık değer taşır: Excel düğmesi kalır ve dosya iner.
  await blok(M.ogrenciBlok).getByRole('button', { name: M.excelAktar }).click();
  const ad = await indirileniBekle(uygulama, yol);
  expect(ad).toMatch(/\.xlsx$/);
  const kitap = await excelOku(yol);
  expect(kitap.worksheets.length).toBeGreaterThanOrEqual(1);
  expect(kitap.worksheets[0].actualRowCount).toBeGreaterThan(1);
});
