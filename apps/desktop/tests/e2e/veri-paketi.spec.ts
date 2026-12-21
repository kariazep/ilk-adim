// Veri paketi pencere testleri (Y7-7 kartı P1, VP-1, VP-2; kaynak web spec'i `veri-disa-aktarma`). Tek tohumlu kök,
// testler sırayla koşar. Paket, kayıt penceresinden (taklit) seçilen yola iner ve exceljs ile okunur; denetim
// kanıtı `sqlKos` ile `audit_log`tan. Kişisel değer (kimlik numarası) teste ya da çıktıya yazılmaz: yalnız biçimi
// ölçülür.
import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { exceljsYukle, gezin, icerik, toast, tohumluKokKur, type ExcelKitabi, type TohumluKok } from './yardimci/ekran.ts';
import { sqlKos } from './yardimci/sql.ts';
import { taklitKaydi } from './yardimci/uygulama.ts';

// Metinler apps/web ile birebir: DATA_EXPORT_METIN (features/data-export/messages.ts).
const M = {
  okul: {
    baslik: 'Okul Veri Paketi',
    paketler: { ogrenciler: 'Öğrenciler', veliler: 'Veliler', personel: 'Personel' },
    tckn: 'TCKN (veli, şoför)',
    onay: 'Bu hassas verileri indirmek istediğimi onaylıyorum.',
    indir: 'Paketi indir',
    iptal: 'İptal',
    basari: 'Okul veri paketi indirildi.',
    kapak: 'Kapak',
    tarih: 'Tarih',
    veliSayfa: 'Veliler',
    tcknSutun: 'TCKN',
    adSutun: 'Ad Soyad',
  },
  personel: {
    eylem: 'Veri paketini indir',
    onayBaslik: 'Veri paketi indirilsin mi?',
    onayla: 'İndir',
    basari: 'Personel veri paketi indirildi.',
    sayfalar: ['Kapak', 'Kimlik & İletişim', 'Vardiya', 'İzinler', 'Sınıf Atamaları'],
  },
} as const;

let kok: TohumluKok;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await tohumluKokKur('ilkadim-e2e-veripaketi-');
});

test.afterAll(async () => {
  await kok?.kapat();
});

/** Günlükteki tamamlanmış indirme sayısı. */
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

async function kitapOku(yol: string): Promise<ExcelKitabi> {
  const kitap = new (exceljsYukle().Workbook)();
  await kitap.xlsx.readFile(yol);
  return kitap;
}

function okulBolumu(sayfa: Page) {
  return icerik(sayfa).locator('#ayar-okul-veri-paketi');
}

test('VP-1 — okul veri paketi: kimlik numarası onay kilidi, dosya okunur, denetim satırı; iptal dosya ve bildirim bırakmaz', async () => {
  test.setTimeout(300_000);
  const yol = path.join(kok.hedef(), 'okul-veri-paketi.xlsx');
  const { sayfa, uygulama, veriKoku } = await kok.ac(yol);
  const sql = (metin: string) => sqlKos(uygulama, veriKoku, metin);
  const orgDisaAktarimSayisi = async () =>
    Number(await sql("select count(*) from public.audit_log where action = 'data.exported' and entity_type = 'organization';"));
  const onceDenetim = await orgDisaAktarimSayisi();

  await gezin(sayfa, '/settings/kayit/kvkk');
  const bolum = okulBolumu(sayfa);
  await expect(bolum.getByRole('heading', { name: M.okul.baslik })).toBeVisible();
  const ac = bolum.getByRole('button', { name: M.okul.baslik });
  if ((await ac.getAttribute('aria-expanded')) !== 'true') await ac.click();

  await expect(bolum.getByRole('checkbox', { name: M.okul.paketler.ogrenciler })).toBeChecked();
  await expect(bolum.getByRole('checkbox', { name: M.okul.paketler.veliler })).toBeChecked();
  await expect(bolum.getByRole('checkbox', { name: M.okul.paketler.personel })).toBeChecked();
  const indir = bolum.getByRole('button', { name: M.okul.indir });
  await bolum.getByRole('checkbox', { name: M.okul.tckn }).check();
  await expect(bolum.getByRole('checkbox', { name: M.okul.onay })).toBeVisible();
  await expect(indir).toBeDisabled();
  await bolum.getByRole('checkbox', { name: M.okul.onay }).check();
  await expect(indir).toBeEnabled();

  // İndirme: kayıt penceresi önerdiği adı taşır, dosya seçilen yola yazılır.
  const onceIndirme = tamamlananIndirme(veriKoku);
  await indir.click();
  await expect.poll(() => tamamlananIndirme(veriKoku), { timeout: 60_000 }).toBe(onceIndirme + 1);
  await expect(toast(sayfa, M.okul.basari)).toBeVisible();
  const { kaydetPencereleri } = await taklitKaydi(uygulama);
  expect(kaydetPencereleri).toHaveLength(1);
  expect(path.basename(kaydetPencereleri[0].defaultPath)).toMatch(/^okul-veri-paketi_demo-anaokulu_\d{4}-\d{2}-\d{2}\.xlsx$/);

  const kitap = await kitapOku(yol);
  expect(kitap.worksheets[0].name).toBe(M.okul.kapak);
  expect(kitap.worksheets.length).toBeGreaterThanOrEqual(11);
  const tarihOneki = `${M.okul.tarih}: `;
  const tarihSatiri = Array.from({ length: 8 }, (_, i) => kitap.worksheets[0].getRow(i + 1).getCell(1).value).find(
    (deger): deger is string => typeof deger === 'string' && deger.startsWith(tarihOneki),
  );
  expect(tarihSatiri?.slice(tarihOneki.length)).toMatch(/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);

  const veliSayfa = kitap.getWorksheet(M.okul.veliSayfa);
  if (!veliSayfa) throw new Error('Veliler sayfası bulunamadı.');
  const basliklar = veliSayfa.getRow(5).values.slice(1);
  const tcknSutunu = basliklar.indexOf(M.okul.tcknSutun) + 1;
  const adSutunu = basliklar.indexOf(M.okul.adSutun) + 1;
  expect(tcknSutunu).toBeGreaterThan(0);
  expect(adSutunu).toBeGreaterThan(0);
  const demoVeliSatiri = Array.from({ length: veliSayfa.rowCount - 5 }, (_, i) => veliSayfa.getRow(i + 6)).find(
    (satir) => satir.getCell(adSutunu).value === 'Demo Veli',
  );
  if (!demoVeliSatiri) throw new Error('Veliler sayfasında Demo Veli satırı yok.');
  // Değer yazdırılmaz: yalnız 11 haneli biçimde dolu olduğu ölçülür.
  expect(/^\d{11}$/.test(String(demoVeliSatiri.getCell(tcknSutunu).value))).toBe(true);

  // Denetim: okul dışa aktarımı on paketle, kimlik numarası açık / sağlık kapalı; toplu kişisel veri görüntüleme.
  expect(await orgDisaAktarimSayisi()).toBe(onceDenetim + 1);
  expect(
    await sql(`select jsonb_array_length(diff->'paketler') || ':' || (diff->'hassas'->>'tckn') || ':' || (diff->'hassas'->>'saglik')
      from public.audit_log where action = 'data.exported' and entity_type = 'organization' order by created_at desc limit 1;`),
  ).toBe('10:true:false');
  expect(
    await sql(`select (diff->>'kapsam') || ':' || ((diff->>'guardians')::int >= 1)
      from public.audit_log where action = 'pii.viewed' and entity_type = 'organization' order by created_at desc limit 1;`),
  ).toBe('toplu:true');

  // İptal: öğrenci sorgusu geciktirilir, ilerleme görünür, İptal → dosya penceresi açılmaz, indirme ve bildirim yok;
  // denetim satırı başta yazıldığı için yine düşer.
  const oncekiBildirim = await toast(sayfa, M.okul.basari).count();
  await sayfa.route('**/rest/v1/children?*', async (istek) => {
    await new Promise((r) => setTimeout(r, 3000));
    await istek.continue();
  });
  await indir.click();
  await expect(bolum.getByRole('progressbar')).toBeVisible();
  await bolum.getByRole('button', { name: M.okul.iptal }).click();
  await expect(bolum.getByRole('progressbar')).toHaveCount(0);
  await expect(indir).toBeEnabled();
  await expect.poll(orgDisaAktarimSayisi).toBe(onceDenetim + 2);
  await sayfa.unroute('**/rest/v1/children?*');
  expect(tamamlananIndirme(veriKoku)).toBe(onceIndirme + 1);
  expect((await taklitKaydi(uygulama)).kaydetPencereleri).toHaveLength(1);
  expect(await toast(sayfa, M.okul.basari).count()).toBeLessThanOrEqual(oncekiBildirim);
});

test('VP-2 — personel veri paketi yönetici yolundan iner ve okunur; denetim satırı; profilde "Verilerim" kartı yok', async () => {
  test.setTimeout(300_000);
  const yol = path.join(kok.hedef(), 'personel-veri-paketi.xlsx');
  const { sayfa, uygulama, veriKoku } = await kok.ac(yol);
  const personel = 'Demo Öğretmen';

  await gezin(sayfa, '/staff');
  const satir = icerik(sayfa).getByRole('listitem').filter({ hasText: personel });
  const onceIndirme = tamamlananIndirme(veriKoku);
  await satir.getByRole('button', { name: M.personel.eylem }).click();
  const pencere = sayfa.getByRole('dialog', { name: M.personel.onayBaslik });
  await expect(pencere).toBeVisible();
  await pencere.getByRole('button', { name: M.personel.onayla }).click();
  await expect.poll(() => tamamlananIndirme(veriKoku), { timeout: 60_000 }).toBe(onceIndirme + 1);
  await expect(toast(sayfa, M.personel.basari)).toBeVisible();
  const { kaydetPencereleri } = await taklitKaydi(uygulama);
  expect(kaydetPencereleri).toHaveLength(1);
  expect(path.basename(kaydetPencereleri[0].defaultPath)).toMatch(/^personel-veri-paketi_demo-ogretmen_\d{4}-\d{2}-\d{2}\.xlsx$/);

  const kitap = await kitapOku(yol);
  expect(kitap.worksheets.map((s) => s.name)).toEqual(M.personel.sayfalar);
  expect(kitap.getWorksheet(M.personel.sayfalar[1])?.getRow(6).getCell(1).value).toBe(personel);

  expect(
    await sqlKos(
      uygulama,
      veriKoku,
      `select string_agg(diff->>'yol', ',') from public.audit_log
       where action = 'data.exported' and entity_type = 'staff'
         and entity_id::text = (select id::text from public.staff_members where name = '${personel}');`,
    ),
  ).toBe('yonetici');

  await gezin(sayfa, '/settings/hesabim');
  await expect(sayfa).toHaveURL(/\/settings\/hesabim$/);
  await expect(icerik(sayfa).locator('#ayar-kisisel-bilgiler')).toBeVisible();
  await expect(icerik(sayfa).locator('#ayar-verilerim')).toHaveCount(0);
});
