// Çevrimdışı pencere testleri (Y7-10 kartı P1, CV-1 – CV-2). Veritabanı aynı bilgisayardadır: bilgisayarın ağ
// bağlantısı kopsa da ekranlar açılmalı, kayıtlar tamamlanmalıdır. Pencereye tarayıcının `offline` olayı gönderilir
// (bilgisayarın ağına dokunulmaz). Olaydan sonra sayfa YENİDEN YÜKLENMEZ ve `gezin` kullanılmaz: yeniden yüklenen
// sayfada sorgu kütüphanesi "çevrimiçi" durumdan başlar ve kusur görünmez; ekranlar yalnız menü bağlantılarıyla
// açılır. Her ekranda yalnız başlığa bakılmaz (kusurluyken de başlık doğruydu): tohumun içeriği görünmeli ve içerik
// alanında yükleniyor iskeleti kalmamalıdır. Düzen G13: dosya başına tek tohumlu kök, testler sırayla; her test tek
// başına da geçer (`--grep`). Veri tohumdan (supabase/seed.sql) ya da testin kendi eklediğinden gelir.
import { test, expect, type Page } from '@playwright/test';
import { icerik, toast, tohumluKokKur, type TohumluKok } from './yardimci/ekran.ts';
import { sqlKos } from './yardimci/sql.ts';

// Metinler apps/web ile birebir: NAV_METIN.oge (components/layout/messages.ts), ANNOUNCEMENTS_METIN
// (features/announcements/messages.ts).
const M = {
  anaMenu: 'Ana menü',
  duyurular: 'Duyurular',
  duyuruOlustur: 'Oluştur',
  duyuruBaslik: 'Başlık',
  duyuruIcerik: 'İçerik',
  kaydet: 'Kaydet',
  duyuruKaydedildi: 'Duyuru kaydedildi.',
} as const;

// Menü öğesi → adres öneki → tohumda o ekranda görünmesi gereken kayıt.
const EKRANLAR = [
  { menu: 'Öğrenciler', adres: /\/children/, icerik: 'Zeynep' },
  { menu: 'Veliler', adres: /\/guardians/, icerik: 'Murat Demir' },
  { menu: 'Sınıflar', adres: /\/classes/, icerik: 'Lale' },
  { menu: 'Aidatlar', adres: /\/fees/, icerik: 'Elif Demir' },
  { menu: 'Yoklama', adres: /\/attendance/, icerik: 'Elif' },
  { menu: 'Evrak', adres: /\/documents/, icerik: 'Elif Demir' },
  { menu: 'Personel', adres: /\/staff/, icerik: 'Fatma Şahin' },
] as const;

const ISKELET = '.animate-pulse';

let kok: TohumluKok;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await tohumluKokKur('ilkadim-e2e-cevrimdisi-');
});

test.afterAll(async () => {
  await kok?.kapat();
});

function menuBaglantisi(sayfa: Page, ad: string) {
  // Rozet sayısı bağlantı adına eklenebilir (ör. "Yoklama 2").
  return sayfa.getByRole('navigation', { name: M.anaMenu }).getByRole('link', { name: new RegExp(`^${ad}( \\d+)?$`) });
}

async function agOlayi(sayfa: Page, olay: 'offline' | 'online'): Promise<void> {
  await sayfa.evaluate((ad) => window.dispatchEvent(new Event(ad)), olay);
}

test('CV-1 — çevrimdışıyken menüden açılan yedi veri ekranı tohumun içeriğiyle dolar, yükleniyor iskeleti kalmaz', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await kok.ac();
  await agOlayi(sayfa, 'offline');
  try {
    for (const ekran of EKRANLAR) {
      await test.step(`${ekran.menu} (çevrimdışı)`, async () => {
        await menuBaglantisi(sayfa, ekran.menu).click();
        await sayfa.waitForURL(ekran.adres);
        await expect.soft(icerik(sayfa).getByText(ekran.icerik).first(), `${ekran.menu}: tohum içeriği`).toBeVisible({
          timeout: 15_000,
        });
        await expect.soft(icerik(sayfa).locator(ISKELET), `${ekran.menu}: yükleniyor iskeleti`).toHaveCount(0);
      });
    }
  } finally {
    await agOlayi(sayfa, 'online');
  }
});

test('CV-2 — çevrimdışıyken arayüzden kaydedilen duyuru başarı bildirimi verir ve veritabanına yazılır', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  const duyuru = `E2E Cevrimdisi Duyuru ${Date.now()}`;
  // Form çevrimiçiyken açılır: ölçülen yalnız kaydetme işlemidir.
  await menuBaglantisi(sayfa, M.duyurular).click();
  await sayfa.waitForURL(/\/announcements/);
  await expect(icerik(sayfa).getByRole('heading', { name: M.duyurular, level: 1 })).toBeVisible({ timeout: 30_000 });
  await icerik(sayfa).getByRole('tab', { name: M.duyuruOlustur }).click();
  await expect(icerik(sayfa).getByLabel(M.duyuruBaslik, { exact: false })).toBeVisible();

  await agOlayi(sayfa, 'offline');
  try {
    await icerik(sayfa).getByLabel(M.duyuruBaslik, { exact: false }).fill(duyuru);
    await icerik(sayfa).getByLabel(M.duyuruIcerik, { exact: false }).fill('E2E çevrimdışı duyuru içeriği.');
    await icerik(sayfa).getByRole('button', { name: M.kaydet, exact: true }).click();
    await expect(toast(sayfa, M.duyuruKaydedildi)).toBeVisible({ timeout: 15_000 });
    const sayi = await sqlKos(uygulama, veriKoku, `select count(*) from public.announcements where title = '${duyuru}';`);
    expect(sayi).toBe('1');
  } finally {
    await agOlayi(sayfa, 'online');
  }
});
