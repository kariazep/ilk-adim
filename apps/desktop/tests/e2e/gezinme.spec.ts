// Gezinme akışları (Y7-7 kartı P2, GZ-1 – GZ-8): web e2e'nin `tek-kabuk`, `komut-kutusu`, `yeni-menusu` ve
// `yardim-merkezi` akışları masaüstü penceresinde. Düzen G13: dosya başına tek tohumlu kök, tek açılış, testler
// sırayla; her test tek başına da geçer (`--grep`). Arama ve seçim tohumdaki kayıtlarla (supabase/seed.sql) ya da
// testin kendi eklediğiyle yapılır. Pencere en az 1024 × 640 olduğundan web spec'inin telefon ve tablet görünüm
// adımları taşınmaz.
import { test, expect, type Page } from '@playwright/test';
import { gezin, icerik, tohumluKokKur, type TohumluKok } from './yardimci/ekran.ts';
import { sqlKos } from './yardimci/sql.ts';

// Metinler apps/web ile birebir: NAV_METIN, LAYOUT_METIN (components/layout/messages.ts), GUARDIANS_METIN.detay
// (features/guardians/messages.ts), ANNOUNCEMENTS_METIN (features/announcements/messages.ts), YARDIM_METIN
// (features/help/messages.ts).
const M = {
  anaMenu: 'Ana menü',
  menu: [
    'Genel Durum',
    'Yardım Merkezi',
    'Yoklama',
    'Günlük Rapor',
    'Öğrenciler',
    'Veliler',
    'Sınıflar',
    'Sağlık',
    'Evrak',
    'Duyurular',
    'Günlük Akış',
    'Görüşme Notları',
    'Galeri',
    'Takvim',
    'Aidatlar',
    'Gelir-Gider',
    'Personel',
    'Servis',
    'Kayıt ve Kura',
    'Raporlar',
    'Ayarlar',
  ],
  mesajlar: 'Mesajlar',
  raporlar: 'Raporlar',
  ogretmenOzeti: 'Personel ve sınıf özeti',
  veliOzeti: 'Veli ve aidat takibi',
  okulBilgileri: 'Okul Bilgileri',
  kampusler: 'Kampüsler',
  kampusEkle: 'Kampüs ekle',
  iletisim: 'İletişim',
  ogrenciEkle: 'Öğrenci Ekle',
  sonKullanilanlar: 'Son kullanılanlar',
  duyurular: 'Duyurular',
  duyuruOlustur: 'Oluştur',
  duyuruBaslik: 'Başlık',
  duyuruIcerik: 'İçerik',
  kaydet: 'Kaydet',
  yeni: 'Yeni',
  dahaFazla: 'Daha fazla',
  etkinlikEkle: 'Etkinlik Ekle',
  mazeretKaydiEkle: 'Mazeret Kaydı Ekle',
  yeniEtkinlik: 'Yeni Etkinlik',
  yardimMerkezi: 'Yardım Merkezi',
  sss: 'Sık sorulanlar',
  konular: 'Konular',
  konulardaAra: 'Konularda ara',
  yardimDugmesi: 'Bu ekranda yardım',
} as const;

const PANO_SIRASI = ['selamlama', 'yoklama-karti', 'sayaclar', 'finans', 'duyurular'];
const PERSONEL = 'Personel Deneme';
const VELI = 'Veli Deneme';
const SINIF = 'E2E Yıldız';

let kok: TohumluKok;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await tohumluKokKur('ilkadim-e2e-gezinme-');
});

test.afterAll(async () => {
  await kok?.kapat();
});

function menu(sayfa: Page) {
  return sayfa.getByRole('navigation', { name: M.anaMenu });
}

function yol(sayfa: Page): string {
  const adres = new URL(sayfa.url());
  return `${adres.pathname}${adres.search}`;
}

/** Ctrl+K ile komut kutusunu açar; arama kutusunu döndürür. */
async function komutKutusu(sayfa: Page) {
  await sayfa.keyboard.press('Control+k');
  const kutu = sayfa.getByRole('dialog').getByRole('combobox');
  await expect(kutu).toBeVisible();
  return kutu;
}

test('GZ-1 — tek kabuk: 21 öğeli menü, özet sekme adları, tek kampüste Kampüsler gizli, pano blok sırası', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await kok.ac();
  await gezin(sayfa, '/');

  const baglantilar = menu(sayfa).getByRole('link');
  await expect(baglantilar).toHaveCount(M.menu.length);
  // Rozet sayısı (ör. bekleyen işler) bağlantı metnine eklenebilir: sondaki sayı atılır.
  const adlar = (await baglantilar.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').replace(/ \d+$/, '').trim());
  expect(adlar).toEqual(M.menu);
  expect(adlar).not.toContain(M.mesajlar);

  await menu(sayfa).getByRole('link', { name: M.raporlar, exact: true }).click();
  await sayfa.waitForURL(/\/reports\/analytics$/);
  const sekmeler = icerik(sayfa).getByRole('navigation', { name: `${M.raporlar} sekmeleri` });
  await sekmeler.getByRole('link', { name: M.ogretmenOzeti, exact: true }).click();
  await sayfa.waitForURL(/\/ozet\/ogretmen$/);
  await expect(sekmeler.getByRole('link', { name: M.ogretmenOzeti, exact: true })).toHaveAttribute('aria-current', 'page');
  await sekmeler.getByRole('link', { name: M.veliOzeti, exact: true }).click();
  await sayfa.waitForURL(/\/ozet\/veli$/);
  await expect(sekmeler.getByRole('link', { name: M.veliOzeti, exact: true })).toHaveAttribute('aria-current', 'page');

  await gezin(sayfa, '/settings');
  await expect(icerik(sayfa).getByRole('link', { name: new RegExp(`^${M.okulBilgileri}`) })).toBeVisible({ timeout: 20_000 });
  await expect(icerik(sayfa).getByRole('link', { name: new RegExp(`^${M.kampusler}`) })).toHaveCount(0);
  await gezin(sayfa, '/settings/okul/kampusler');
  await expect(icerik(sayfa).getByRole('heading', { name: M.kampusler, exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(icerik(sayfa).getByRole('button', { name: M.kampusEkle, exact: true })).toBeVisible();

  await gezin(sayfa, '/');
  for (const kimlik of PANO_SIRASI) {
    await expect(icerik(sayfa).locator(`[data-pano-blok="${kimlik}"]`)).toHaveCount(1, { timeout: 20_000 });
  }
  const sira = await icerik(sayfa)
    .locator('[data-pano-blok]')
    .evaluateAll((ogeler) => ogeler.map((o) => o.getAttribute('data-pano-blok') ?? ''));
  expect(sira.filter((k) => PANO_SIRASI.includes(k))).toEqual(PANO_SIRASI);
});

test('GZ-2 — komut kutusu: Ctrl+K ile öğrenciye, personele ve veliye gider', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  // Personel ve veli test içinde kurulur (web spec'i de kendi kayıtlarını kurar): tohumun sabit kimlikleri sürüm
  // hanesi taşımadığından arama yanıtı istemcinin UUID denetiminden geçmez ve bölümler "yüklenemedi" der.
  await sqlKos(
    uygulama,
    veriKoku,
    `insert into public.staff_members (organization_id, name, role, default_shift, active)
       select id, '${PERSONEL}', 'ogretmen', 'sabah', true from public.organizations
        where not exists (select 1 from public.staff_members where name = '${PERSONEL}');
     insert into public.guardians (organization_id, full_name, phone)
       select id, '${VELI}', '0532 111 22 33' from public.organizations
        where not exists (select 1 from public.guardians where full_name = '${VELI}');
     insert into public.child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative)
       select c.organization_id, c.id, g.id, 'baba', false, false
         from public.children c, public.guardians g
        where c.first_name = 'Zeynep' and g.full_name = '${VELI}'
          and not exists (select 1 from public.child_guardians x where x.guardian_id = g.id);`,
  );
  await gezin(sayfa, '/');

  let kutu = await komutKutusu(sayfa);
  await kutu.fill('zeynep');
  await sayfa.getByRole('dialog').getByRole('option', { name: /Zeynep Kaya/ }).click();
  await sayfa.waitForURL(/\/children\/[0-9a-f-]{36}$/);

  kutu = await komutKutusu(sayfa);
  await kutu.fill('personel deneme');
  await sayfa.getByRole('dialog').getByRole('option', { name: new RegExp(PERSONEL) }).click();
  await sayfa.waitForURL(/\/staff/);
  const vurgulu = icerik(sayfa).locator('[aria-current="true"]');
  await expect(vurgulu).toBeVisible();
  await expect(vurgulu).toContainText(PERSONEL);

  // Vurgu söndükten sonra aynı personel yeniden seçilince vurgu yeniden yanar.
  await expect(vurgulu).toHaveCount(0, { timeout: 10_000 });
  kutu = await komutKutusu(sayfa);
  await kutu.fill('personel deneme');
  await sayfa.getByRole('dialog').getByRole('option', { name: new RegExp(PERSONEL) }).click();
  await expect(vurgulu).toBeVisible();
  await expect(vurgulu).toContainText(PERSONEL);

  kutu = await komutKutusu(sayfa);
  await kutu.fill('veli deneme');
  await sayfa.getByRole('dialog').getByRole('option', { name: new RegExp(VELI) }).click();
  await sayfa.waitForURL(/\/guardians/);
  const veliPaneli = sayfa.getByRole('dialog', { name: VELI });
  await expect(veliPaneli).toBeVisible();
  await expect(veliPaneli.getByRole('heading', { name: M.iletisim, level: 3 })).toBeVisible();
  await sayfa.keyboard.press('Escape');
  await expect(veliPaneli).toHaveCount(0);

  // Boş sorguda hızlı eylemler ve gezinme seçenekleri listelenir; Escape kapatır.
  await gezin(sayfa, '/children');
  await komutKutusu(sayfa);
  expect(await sayfa.getByRole('dialog').getByRole('option').count()).toBeGreaterThan(5);
  await sayfa.keyboard.press('Escape');
  await expect(sayfa.getByRole('dialog')).toHaveCount(0);
});

test('GZ-3 — komut kutusu: hızlı eylem, sınıf, duyuru; son kullanılanlar sınıfı gösterir', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  // Sınıf test içinde kurulur (tohumdaki sınıfların sabit kimliği UUID denetiminden geçmez; GZ-2 açıklaması).
  const sinifId = await sqlKos(
    uygulama,
    veriKoku,
    `insert into public.classes (organization_id, name, age_group, capacity, academic_year, shift)
       select id, '${SINIF}', '4-5 yaş', 15, '2026-2027', 'sabah' from public.organizations
        where not exists (select 1 from public.classes where name = '${SINIF}');
     select id from public.classes where name = '${SINIF}';`,
  );
  await gezin(sayfa, '/');

  await komutKutusu(sayfa);
  const kk = sayfa.getByRole('dialog');
  await expect(kk.getByRole('option', { name: M.ogrenciEkle })).toBeVisible();
  await kk.getByRole('option', { name: M.ogrenciEkle }).click();
  await sayfa.waitForURL(/\/children\/new$/);

  let kutu = await komutKutusu(sayfa);
  await kutu.fill(SINIF);
  await kk.getByRole('option', { name: new RegExp(SINIF) }).click();
  await sayfa.waitForURL(new RegExp(`/classes/${sinifId}$`));

  await komutKutusu(sayfa);
  await expect(kk.getByText(M.sonKullanilanlar, { exact: true })).toBeVisible();
  await expect(kk.getByRole('option', { name: new RegExp(SINIF) })).toBeVisible();
  await sayfa.keyboard.press('Escape');
  await expect(kk).toHaveCount(0);

  const duyuru = `E2E Duyuru ${Date.now()}`;
  await gezin(sayfa, '/announcements');
  await expect(icerik(sayfa).getByRole('heading', { name: M.duyurular, level: 1 })).toBeVisible();
  await icerik(sayfa).getByRole('tab', { name: M.duyuruOlustur }).click();
  await icerik(sayfa).getByLabel(M.duyuruBaslik, { exact: false }).fill(duyuru);
  await icerik(sayfa).getByLabel(M.duyuruIcerik, { exact: false }).fill('E2E komut kutusu duyuru içeriği.');
  await icerik(sayfa).getByRole('button', { name: M.kaydet, exact: true }).click();
  await expect(icerik(sayfa).getByText(duyuru)).toBeVisible({ timeout: 15_000 });

  kutu = await komutKutusu(sayfa);
  await kutu.fill(duyuru);
  await kk.getByRole('option', { name: new RegExp(duyuru) }).click();
  await sayfa.waitForURL(/\/announcements$/);
  const vurgulu = icerik(sayfa).locator('[aria-current="true"]');
  await expect(vurgulu).toBeVisible();
  await expect(vurgulu).toContainText(duyuru);
});

test('GZ-4 — Yeni menüsü: 8 eylem + "Daha fazla" → 15; iki form açılır, adres ?ekle taşımaz', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await kok.ac();
  await gezin(sayfa, '/');
  const tetik = sayfa.getByRole('button', { name: M.yeni, exact: true });
  const acilirMenu = sayfa.getByRole('menu');

  await tetik.click();
  await expect(acilirMenu.getByRole('menuitem')).toHaveCount(9);
  await expect(acilirMenu.getByRole('menuitem').last()).toHaveText(M.dahaFazla);
  await expect(acilirMenu.getByRole('menuitem', { name: M.etkinlikEkle, exact: true })).toHaveCount(0);
  await acilirMenu.getByRole('menuitem', { name: M.dahaFazla, exact: true }).click();
  await expect(acilirMenu).toBeVisible();
  await expect(acilirMenu.getByRole('menuitem')).toHaveCount(15);
  await expect(acilirMenu.getByRole('menuitem', { name: M.dahaFazla, exact: true })).toHaveCount(0);

  await acilirMenu.getByRole('menuitem', { name: M.etkinlikEkle, exact: true }).click();
  await sayfa.waitForURL(/\/calendar$/);
  const diyalog = sayfa.getByRole('dialog');
  await expect(diyalog.getByText(M.yeniEtkinlik, { exact: true })).toBeVisible({ timeout: 20_000 });
  expect(yol(sayfa)).toBe('/calendar');
  await sayfa.keyboard.press('Escape');
  await expect(diyalog).toBeHidden();

  await tetik.click();
  await expect(acilirMenu.getByRole('menuitem')).toHaveCount(9);
  await acilirMenu.getByRole('menuitem', { name: M.mazeretKaydiEkle, exact: true }).click();
  await sayfa.waitForURL(/\/attendance\/excuses$/);
  await expect(sayfa.getByRole('dialog').getByRole('heading', { name: M.mazeretKaydiEkle, exact: true })).toBeVisible({
    timeout: 20_000,
  });
  expect(yol(sayfa)).toBe('/attendance/excuses');
});

test('GZ-5 — Yardım Merkezi menüden açılır: sekme çubuğu yok, arama ve sık sorulanlar görünür', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await kok.ac();
  await gezin(sayfa, '/');
  await menu(sayfa).getByRole('link', { name: M.yardimMerkezi, exact: true }).click();
  await expect(icerik(sayfa).getByRole('heading', { level: 1, name: M.yardimMerkezi })).toBeVisible();
  await expect(icerik(sayfa).getByRole('tablist')).toHaveCount(0);
  await expect(icerik(sayfa).getByRole('searchbox', { name: M.konulardaAra })).toBeVisible();
  await expect(icerik(sayfa).getByRole('heading', { name: M.sss })).toBeVisible();
});

test('GZ-6 — sık sorulan soru ilgili konuyu açar; sunucu programına istek gitmez', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await kok.ac();
  await gezin(sayfa, '/');
  const sunucuIstekleri: string[] = [];
  const dinleyici = (istek: { url(): string }) => {
    if (istek.url().includes('/functions/v1/')) sunucuIstekleri.push(istek.url());
  };
  sayfa.on('request', dinleyici);
  try {
    await gezin(sayfa, '/help');
    await icerik(sayfa).getByRole('region', { name: M.sss }).getByRole('button').first().click();
    const konuBolgesi = icerik(sayfa).getByRole('region', { name: M.konular });
    await expect(konuBolgesi.locator('[aria-expanded="true"]').first()).toBeVisible();
    await expect(sayfa).toHaveURL(/[?&]konu=/);
    expect(sunucuIstekleri).toHaveLength(0);
  } finally {
    sayfa.off('request', dinleyici);
  }
});

test('GZ-7 — konu içindeki ekran bağlantısı gerçek adrese gider', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await kok.ac();
  await gezin(sayfa, '/help');
  const ilkGrup = icerik(sayfa).getByRole('region', { name: M.konular }).locator('section').first();
  const ilkKonu = ilkGrup.getByRole('button').first();
  await ilkKonu.click();
  await expect(ilkKonu).toHaveAttribute('aria-expanded', 'true');
  const baglanti = ilkGrup.getByRole('link', { name: /ekranını aç$/ });
  const href = await baglanti.getAttribute('href');
  expect(href).toMatch(/^\//);
  await baglanti.click();
  await expect.poll(() => yol(sayfa)).toBe(href);
  await expect(icerik(sayfa).locator('h1').first()).toBeVisible();
});

test('GZ-8 — üst çubuktaki yardım düğmesi o ekranın konusunu açık getirir', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await kok.ac();
  await gezin(sayfa, '/children');
  await sayfa.getByRole('banner').getByRole('link', { name: M.yardimDugmesi }).click();
  await expect.poll(() => yol(sayfa)).toBe('/help?ekran=%2Fchildren');
  await expect(icerik(sayfa).getByRole('heading', { level: 1, name: M.yardimMerkezi })).toBeVisible();
  await expect(
    icerik(sayfa).getByRole('region', { name: M.konular }).locator('[aria-expanded="true"]').first(),
  ).toBeVisible();
});
