// Operasyon akışları (Y7-7 kartı P2, OP-1 – OP-3): web e2e'nin `operasyon` (izin, servis) ve `gorusme-notlari`
// akışları masaüstü penceresinde. Düzen G13: dosya başına tek tohumlu kök, tek açılış, testler sırayla; her test tek
// başına da geçer (`--grep`). Veri tohumdan (supabase/seed.sql) ya da testin kendi eklediğinden gelir; veritabanı
// kanıtı `sqlKos` ile okunur. Tek okul olduğundan web spec'inin ikinci okul yalıtım adımı taşınmaz (pgTAP ölçer).
import { test, expect, type Page } from '@playwright/test';
import { gezin, icerik, toast, tohumluKokKur, type TohumluKok } from './yardimci/ekran.ts';
import { sqlKos } from './yardimci/sql.ts';

// Metinler apps/web ile birebir: LEAVE / STAFF_MEMBERS / TRANSPORT sözlükleri (features/*/messages.ts),
// GORUSME_METIN, KANAL_ETIKETI, TAKIP_ETIKETI (features/meeting-notes/messages.ts), LAYOUT_METIN, NAV_METIN
// (components/layout/messages.ts).
const M = {
  personelBaslik: 'Personel',
  izinTalebiOlustur: 'İzin Talebi Oluştur',
  personelSecici: /^Personel/,
  izinNotu: 'Not (isteğe bağlı)',
  talepOlustur: 'Talep Oluştur',
  izinOlusturuldu: 'İzin talebi oluşturuldu.',
  izinOnaylandi: 'İzin talebi onaylandı.',
  beklemede: 'Beklemede',
  onaylandi: 'Onaylandı',
  izniOnayla: (ad: string) => `${ad} iznini onayla`,
  bugunIzinli: 'Bugün İzinli',
  servisBaslik: 'Servis',
  atamayiDuzenle: (rota: string) => `${rota} öğrenci atamasını düzenle`,
  guzergahtanCikar: (cocuk: string) => `${cocuk} öğrencisini güzergahtan çıkar`,
  cikarildi: 'Öğrenci güzergahtan çıkarıldı.',
  guzergahEkle: 'Güzergah Ekle',
  guzergahAdi: 'Güzergah adı',
  aracPlakasi: 'Araç plakası (isteğe bağlı)',
  sofor: 'Şoför',
  iletisimTelefonu: 'İletişim telefonu (isteğe bağlı)',
  guzergahEklendi: 'Güzergah eklendi.',
  ogrenciAtama: 'Öğrenci Atama',
  guzergahaAta: (cocuk: string) => `${cocuk} öğrencisini bu güzergaha ata`,
  atandi: 'Öğrenci güzergaha atandı.',
  gorusmeBaslik: 'Görüşme Notları',
  gorusmeEkle: 'Görüşme Notu Ekle',
  gorusmeBos: 'Henüz görüşme notu yok',
  cocukAra: 'Çocuk ara',
  ozet: 'Konuşulanlar',
  takipGunu: 'Takip günü (isteğe bağlı)',
  kaydet: 'Kaydet',
  telefonKanali: 'Telefon',
  takipBekliyor: 'Takip bekliyor',
  takipTamamlandiEtiketi: 'Tamamlandı',
  takipTamamla: 'Takip tamamlandı',
  sil: 'Sil',
  silOnayBaslik: 'Görüşme notu silinsin mi?',
  notuSil: 'Notu sil',
  eylemler: (cocuk: string) => `${cocuk} için eylemler`,
  tarihiYazarakGir: 'Tarihi yazarak gir',
  takipBekleyenGorusme: 'Takip bekleyen görüşme',
  anaMenu: 'Ana menü',
  zil: /^Bildirimler, \d+ bekleyen$/,
} as const;

const OGRETMEN = 'Demo Öğretmen';
const SOFOR = 'Hasan Koç';
const COCUK = 'Elif Demir';

let kok: TohumluKok;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await tohumluKokKur('ilkadim-e2e-operasyon-');
});

test.afterAll(async () => {
  await kok?.kapat();
});

/** Europe/Istanbul takvim gününe göre bugünden `gunOnce` gün önceki tarih, gg.aa.yyyy biçiminde. */
function istanbulGunuGgAaYyyy(gunOnce: number): string {
  const parcalar = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date());
  const al = (t: string) => Number(parcalar.find((p) => p.type === t)?.value ?? '0');
  const gun = new Date(Date.UTC(al('year'), al('month') - 1, al('day') - gunOnce));
  const iki = (n: number) => String(n).padStart(2, '0');
  return `${iki(gun.getUTCDate())}.${iki(gun.getUTCMonth() + 1)}.${gun.getUTCFullYear()}`;
}

function kacisla(metin: string): string {
  return metin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Panoyu açar ve `get_pending_counts` yanıtı gelene dek bekler (yanıttan önce satırın yokluğu anlamsızdır). */
async function panoyuAc(sayfa: Page) {
  const sayacYaniti = sayfa.waitForResponse(
    (yanit) => yanit.url().includes('/rpc/get_pending_counts') && yanit.status() === 200,
    { timeout: 30_000 },
  );
  await gezin(sayfa, '/');
  await sayacYaniti;
  return icerik(sayfa).getByRole('link', { name: new RegExp(M.takipBekleyenGorusme) });
}

test('OP-1 — izin talebi eklenir, listede ve SQL\'de görünür; onaylanınca personel bugün izinli', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  await gezin(sayfa, '/leave');
  await expect(icerik(sayfa).getByRole('heading', { name: M.personelBaslik, exact: true, level: 1 })).toBeVisible();

  await icerik(sayfa).getByRole('button', { name: M.izinTalebiOlustur, exact: true }).click();
  const form = sayfa.getByTestId('izin-formu-karti');
  await expect(form).toBeVisible();
  await form.getByRole('combobox', { name: M.personelSecici }).click();
  await sayfa.getByRole('option', { name: OGRETMEN, exact: true }).click();
  const not = `E2E bugünü kapsayan izin ${Date.now()}`;
  await form.getByLabel(M.izinNotu).fill(not);
  // Başlangıç ve bitiş tarihine dokunulmaz: form bugün – bugün ile açılır.
  await form.getByRole('button', { name: M.talepOlustur }).click();
  await expect(toast(sayfa, M.izinOlusturuldu)).toBeVisible({ timeout: 15_000 });

  const satir = sayfa.getByTestId('izin-listesi-karti').getByTestId('izin-satiri').filter({ hasText: not });
  await expect(satir).toBeVisible();
  await expect(satir.getByText(M.beklemede, { exact: true })).toBeVisible();
  expect(
    await sqlKos(
      uygulama,
      veriKoku,
      `select l.status || '|' || (l.start_date = (now() at time zone 'Europe/Istanbul')::date)::text || '|' || s.name
         from public.staff_leaves l join public.staff_members s on s.id = l.staff_id where l.note = '${not}'`,
    ),
  ).toBe(`pending|true|${OGRETMEN}`);

  await satir.getByRole('button', { name: M.izniOnayla(OGRETMEN) }).click();
  await expect(toast(sayfa, M.izinOnaylandi)).toBeVisible({ timeout: 15_000 });
  await expect(satir.getByText(M.onaylandi, { exact: true })).toBeVisible();
  expect(await sqlKos(uygulama, veriKoku, `select status from public.staff_leaves where note = '${not}'`)).toBe('approved');

  await gezin(sayfa, '/staff');
  const ogretmenSatiri = icerik(sayfa).locator('li[data-staff-id]', { hasText: OGRETMEN });
  await expect(ogretmenSatiri.getByText(M.bugunIzinli, { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(icerik(sayfa).getByTestId('bugun-izinli-karti').getByText(OGRETMEN, { exact: true })).toBeVisible();
});

test('OP-2 — servis: güzergah, şoför ve öğrenci ataması; yeniden yüklemede ve SQL\'de kalıcı', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  await gezin(sayfa, '/transport');
  await expect(icerik(sayfa).getByRole('heading', { name: M.servisBaslik, level: 1 })).toBeVisible();
  const liste = sayfa.getByTestId('guzergah-listesi-karti');

  // Atama araması yalnız güzergahsız öğrencileri döndürür: Elif önce tohumdaki güzergahtan çıkarılır.
  const eskiRota = (await sqlKos(
    uygulama,
    veriKoku,
    `select r.name from public.children c join public.service_routes r on r.id = c.service_route_id
      where c.first_name || ' ' || c.last_name = '${COCUK}'`,
  )) as string;
  expect(eskiRota.length).toBeGreaterThan(0);
  const eskiSatir = liste.getByTestId('guzergah-satiri').filter({ hasText: eskiRota });
  await eskiSatir.getByRole('button', { name: M.atamayiDuzenle(eskiRota) }).click();
  const eskiPanel = eskiSatir.getByTestId('guzergah-atama-paneli');
  await expect(eskiPanel.getByText(COCUK, { exact: true })).toBeVisible();
  await eskiPanel.getByRole('button', { name: M.guzergahtanCikar(COCUK) }).click();
  await expect(toast(sayfa, M.cikarildi)).toBeVisible({ timeout: 15_000 });

  const rota = `E2E Öğle Hattı ${Date.now()}`;
  const plaka = '34 E2E 01';
  await icerik(sayfa).getByRole('button', { name: M.guzergahEkle, exact: true }).click();
  const form = sayfa.getByTestId('guzergah-formu-karti');
  await expect(form).toBeVisible();
  await form.getByLabel(M.guzergahAdi).fill(rota);
  await form.getByLabel(M.aracPlakasi).fill(plaka);
  await form.getByRole('combobox', { name: M.sofor, exact: true }).click();
  await sayfa.getByRole('option', { name: SOFOR }).click();
  // Şoför seçilince iletişim telefonu şoförün kayıtlı telefonuyla dolar.
  const soforTelefonu = await sqlKos(uygulama, veriKoku, `select phone from public.drivers where name = '${SOFOR}'`);
  await expect(form.getByLabel(M.iletisimTelefonu)).toHaveValue(soforTelefonu);
  await form.getByRole('button', { name: M.guzergahEkle }).click();
  await expect(toast(sayfa, M.guzergahEklendi)).toBeVisible({ timeout: 15_000 });

  const yeniSatir = liste.getByTestId('guzergah-satiri').filter({ hasText: rota });
  await expect(yeniSatir).toBeVisible();
  await yeniSatir.getByRole('button', { name: M.atamayiDuzenle(rota) }).click();
  const panel = yeniSatir.getByTestId('guzergah-atama-paneli');
  await panel.getByLabel(M.ogrenciAtama).fill('Elif');
  const sonuc = panel.locator('li', { hasText: COCUK });
  await expect(sonuc).toBeVisible();
  await sonuc.getByRole('button', { name: M.guzergahaAta(COCUK) }).click();
  await expect(toast(sayfa, M.atandi)).toBeVisible({ timeout: 15_000 });
  await expect(panel.getByText(COCUK, { exact: true })).toHaveCount(1);

  // Kalıcılık: sayfa yeniden açılır, sunucudaki kayıt okunur.
  await gezin(sayfa, '/transport');
  const kayitli = sayfa.getByTestId('guzergah-listesi-karti').getByTestId('guzergah-satiri').filter({ hasText: rota });
  await expect(kayitli.getByText(`${rota} · ${plaka}`, { exact: true })).toBeVisible();
  await expect(kayitli.getByText(SOFOR, { exact: true })).toBeVisible();
  await kayitli.getByRole('button', { name: M.atamayiDuzenle(rota) }).click();
  await expect(kayitli.getByTestId('guzergah-atama-paneli').getByText(COCUK, { exact: true })).toHaveCount(1);

  expect(
    await sqlKos(
      uygulama,
      veriKoku,
      `select r.name || '|' || r.plate || '|' || d.name
         from public.children c join public.service_routes r on r.id = c.service_route_id
         join public.drivers d on d.id = r.driver_id
        where c.first_name || ' ' || c.last_name = '${COCUK}'`,
    ),
  ).toBe(`${rota}|${plaka}|${SOFOR}`);
});

test('OP-3 — görüşme notu: eklenir, pano takip satırı 1 gösterir, tamamlanınca kaybolur, not silinir', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  const tablo = sayfa.getByTestId('gorusme-notlari-tablosu');
  const ozet = `Veli servis saatini sordu ${Date.now()}`;
  const notSayisi = async () =>
    Number(await sqlKos(uygulama, veriKoku, `select count(*) from public.guardian_meeting_notes where summary = '${ozet}'`));

  await test.step('menüden Görüşme Notları', async () => {
    await gezin(sayfa, '/');
    await sayfa
      .getByRole('navigation', { name: M.anaMenu })
      .getByRole('link', { name: M.gorusmeBaslik, exact: true })
      .click();
    await expect(icerik(sayfa).getByRole('heading', { name: M.gorusmeBaslik, exact: true, level: 1 })).toBeVisible();
    await expect(icerik(sayfa).getByText(M.gorusmeBos, { exact: true })).toBeVisible({ timeout: 20_000 });
  });

  await test.step('dün tarihli takip günüyle not kaydedilir', async () => {
    await icerik(sayfa).getByRole('button', { name: M.gorusmeEkle, exact: true }).first().click();
    const pencere = sayfa.getByRole('dialog');
    await expect(pencere.getByRole('heading', { name: M.gorusmeEkle, exact: true })).toBeVisible();
    await pencere.getByLabel(M.cocukAra, { exact: true }).fill('Elif');
    await pencere.getByRole('radio', { name: new RegExp(`^${COCUK}`) }).click();
    await pencere.getByRole('radio', { name: M.telefonKanali, exact: true }).click();
    await pencere.getByRole('textbox', { name: new RegExp(`^${M.ozet}`) }).fill(ozet);
    await pencere.getByRole('button', { name: new RegExp(`^${kacisla(M.takipGunu)}`) }).click();
    const yazmaKutusu = sayfa.getByRole('textbox', { name: M.tarihiYazarakGir, exact: true });
    await yazmaKutusu.fill(istanbulGunuGgAaYyyy(1));
    await yazmaKutusu.press('Enter');
    await pencere.getByRole('button', { name: M.kaydet, exact: true }).click();
    await expect(pencere).toBeHidden();

    const satir = tablo.getByRole('row', { name: new RegExp(COCUK) });
    await expect(satir).toHaveCount(1);
    await expect(satir).toContainText(ozet);
    await expect(satir).toContainText(M.telefonKanali);
    await expect(satir).toContainText(M.takipBekliyor);
    expect(await notSayisi()).toBe(1);
  });

  await test.step('pano ve zil "Takip bekleyen görüşme" satırını gösterir', async () => {
    const panoSatiri = await panoyuAc(sayfa);
    await expect(panoSatiri).toHaveCount(1);
    await expect(panoSatiri).toHaveAttribute('href', '/meeting-notes?takip=bekleyen');
    await expect(panoSatiri).toContainText('1');
    await sayfa.getByRole('button', { name: M.zil }).click();
    const zil = sayfa.getByRole('menu');
    await expect(zil.getByRole('menuitem', { name: new RegExp(M.takipBekleyenGorusme) })).toBeVisible();
    await sayfa.keyboard.press('Escape');
    await expect(zil).toBeHidden();
  });

  await test.step('takip tamamlanınca pano satırı kaybolur', async () => {
    await gezin(sayfa, '/meeting-notes');
    const satir = tablo.getByRole('row', { name: new RegExp(COCUK) });
    await expect(satir).toHaveCount(1);
    await satir.getByRole('button', { name: M.eylemler(COCUK), exact: true }).click();
    await sayfa.getByRole('menuitem', { name: M.takipTamamla, exact: true }).click();
    await expect(satir).toContainText(M.takipTamamlandiEtiketi);
    const panoSatiri = await panoyuAc(sayfa);
    await expect(panoSatiri).toHaveCount(0);
  });

  await test.step('not onay penceresiyle silinir', async () => {
    await gezin(sayfa, '/meeting-notes');
    const satir = tablo.getByRole('row', { name: new RegExp(COCUK) });
    await expect(satir).toHaveCount(1);
    await satir.getByRole('button', { name: M.eylemler(COCUK), exact: true }).click();
    await sayfa.getByRole('menuitem', { name: M.sil, exact: true }).click();
    const onay = sayfa.getByRole('dialog');
    await expect(onay.getByRole('heading', { name: M.silOnayBaslik, exact: true })).toBeVisible();
    await onay.getByRole('button', { name: M.notuSil, exact: true }).click();
    await expect(onay).toBeHidden();
    await expect(icerik(sayfa).getByText(M.gorusmeBos, { exact: true })).toBeVisible();
    await expect.poll(notSayisi).toBe(0);
  });
});
