// Diyalog boyutu (Y7-7 kartı P2, GZ-9 – GZ-11): web e2e'nin `diyalog-boyut` akışı masaüstü penceresinde. Pencerenin
// içerik alanı en küçük boyuta (1024 × 640) çekilir; uzun diyaloglarda başlık ve birincil düğme pencere içinde kalır ve
// diyalogda en çok bir kaydırma kabı bulunur. Telefon ve tablet görünümleri taşınmaz: masaüstü penceresi 1024 × 640'tan
// küçülmez. Düzen G13: dosya başına tek tohumlu kök, tek açılış, testler sırayla; her test tek başına da geçer.
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import { gezin, icerik, tohumluKokKur, type TohumluKok } from './yardimci/ekran.ts';
import { sqlKos } from './yardimci/sql.ts';

// Metinler apps/web ile birebir: SETTINGS_METIN (features/settings/messages.ts: evrak ekleme düğmesi ve formu),
// FEES_METIN (features/fees/messages.ts), DRIVERS_METIN (features/drivers/messages.ts).
const M = {
  belgeEkle: 'Belge Ekle',
  yeniBelgeTuru: 'Yeni belge türü',
  kaydet: 'Kaydet',
  faturaUret: 'Fatura Üret',
  sinif: 'Sınıf',
  uret: 'Üret',
  soforEkle: 'Şoför Ekle',
} as const;

const ICERIK = { genislik: 1024, yukseklik: 640 } as const;
const COCUK_SAYISI = 20;
const SINIF = 'E2E Kalabalık Sınıf';

let kok: TohumluKok;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await tohumluKokKur('ilkadim-e2e-diyalog-boyut-');
});

test.afterAll(async () => {
  await kok?.kapat();
});

/** Ana pencerenin içerik alanını 1024 × 640'a çeker; sayfanın gördüğü iç boyutu döndürür ve test kaydına yazar. */
async function pencereyiKucult(uygulama: ElectronApplication, sayfa: Page): Promise<{ en: number; boy: number }> {
  await uygulama.evaluate(({ BrowserWindow }, boyut) => {
    BrowserWindow.getAllWindows()[0].setContentSize(boyut.genislik, boyut.yukseklik);
  }, ICERIK);
  await expect
    .poll(() => sayfa.evaluate(() => `${window.innerWidth}x${window.innerHeight}`))
    .toBe(`${ICERIK.genislik}x${ICERIK.yukseklik}`);
  const boyut = await sayfa.evaluate(() => ({ en: window.innerWidth, boy: window.innerHeight }));
  test.info().annotations.push({ type: 'pencere', description: `innerWidth=${boyut.en} innerHeight=${boyut.boy}` });
  console.log(`[${test.info().title.split(' ')[0]}] innerWidth=${boyut.en} innerHeight=${boyut.boy}`);
  return boyut;
}

async function diyalogSigdiginiOlc(sayfa: Page, baslik: string, birincilDugme: string, boy: number): Promise<void> {
  const diyalog = sayfa.getByRole('dialog');
  const baslikOgesi = diyalog.getByRole('heading', { level: 2, name: baslik, exact: true });
  const dugme = diyalog.getByRole('button', { name: birincilDugme, exact: true });
  await expect(baslikOgesi).toBeVisible();
  await expect(dugme).toBeVisible();

  for (const [ad, oge] of [
    ['diyalog başlığı', baslikOgesi],
    ['birincil düğme', dugme],
  ] as const) {
    const kutu = await oge.boundingBox();
    if (!kutu) throw new Error(`${ad} için sınır kutusu alınamadı`);
    expect(kutu.y, `${ad}: üst kenar pencere içinde olmalı`).toBeGreaterThanOrEqual(0);
    expect(kutu.y + kutu.height, `${ad}: alt kenar pencere içinde olmalı (iç yükseklik ${boy})`).toBeLessThanOrEqual(boy);
  }

  const kaydirmaKabiSayisi = await diyalog.evaluate((kok) => {
    const ogeler: Element[] = [kok, ...Array.from(kok.querySelectorAll('*'))];
    return ogeler.filter((oge) => {
      const dikey = getComputedStyle(oge).overflowY;
      return (dikey === 'auto' || dikey === 'scroll') && oge.scrollHeight > oge.clientHeight;
    }).length;
  });
  expect(kaydirmaKabiSayisi, 'iç içe kaydırma olmamalı: en çok bir kaydırma kabı').toBeLessThanOrEqual(1);
}

test('GZ-9 — Belge Ekle diyaloğu 1024 × 640 içerikte: başlık ve Kaydet pencere içinde, tek kaydırma kabı', async () => {
  test.setTimeout(300_000);
  const { uygulama, sayfa } = await kok.ac();
  const { boy } = await pencereyiKucult(uygulama, sayfa);
  await gezin(sayfa, '/settings/kayit/evrak');
  await icerik(sayfa).getByRole('button', { name: M.belgeEkle, exact: true }).click();
  await diyalogSigdiginiOlc(sayfa, M.yeniBelgeTuru, M.kaydet, boy);
});

test('GZ-10 — Fatura Üret diyaloğu (20 öğrenci) 1024 × 640 içerikte: başlık ve Üret pencere içinde, tek kaydırma kabı', async () => {
  test.setTimeout(300_000);
  const { uygulama, sayfa, veriKoku } = await kok.ac();
  // Kalabalık sınıf test içinde kurulur (tohumdaki sınıflarda en çok iki öğrenci var); kayıt bir kez eklenir.
  await sqlKos(
    uygulama,
    veriKoku,
    `insert into public.classes (organization_id, name, age_group, capacity, academic_year, shift)
       select id, '${SINIF}', '4-5 yaş', 25, '2026-2027', 'sabah' from public.organizations
        where not exists (select 1 from public.classes where name = '${SINIF}');
     insert into public.children (organization_id, class_id, first_name, last_name, birth_date, gender)
       select k.organization_id, k.id, 'Deneme ' || chr(64 + g), 'Öğrenci', date '2021-05-10', 'female'
         from public.classes k cross join generate_series(1, ${COCUK_SAYISI}) g
        where k.name = '${SINIF}'
          and not exists (select 1 from public.children c where c.class_id = k.id);`,
  );
  const { boy } = await pencereyiKucult(uygulama, sayfa);
  await gezin(sayfa, '/fees');
  await icerik(sayfa).getByRole('button', { name: M.faturaUret, exact: true }).click();
  const diyalog = sayfa.getByRole('dialog');
  await diyalog.getByRole('combobox', { name: M.sinif, exact: true }).click();
  await sayfa.getByRole('option', { name: SINIF, exact: true }).click();
  await expect(diyalog.getByRole('checkbox')).toHaveCount(COCUK_SAYISI + 1);
  await diyalogSigdiginiOlc(sayfa, M.faturaUret, M.uret, boy);
});

test('GZ-11 — Şoför Ekle diyaloğu 1024 × 640 içerikte: başlık ve Kaydet pencere içinde, tek kaydırma kabı', async () => {
  test.setTimeout(300_000);
  const { uygulama, sayfa } = await kok.ac();
  const { boy } = await pencereyiKucult(uygulama, sayfa);
  await gezin(sayfa, '/transport?sekme=soforler');
  await icerik(sayfa).getByRole('button', { name: M.soforEkle, exact: true }).click();
  await diyalogSigdiginiOlc(sayfa, M.soforEkle, M.kaydet, boy);
});
