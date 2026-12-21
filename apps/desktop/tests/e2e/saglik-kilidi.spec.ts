// Disk şifrelemesi sağlık kilidi testleri (Y6-7 kartı P3, S-1 – S-12): tek bir tohumlu kök dört kez açılır — `acik`
// (S-1: sağlık verisi yazılır), `kapali` (S-2 – S-10: şerit, kilitli ekranlar, ağ geçidi kapısı, tur), `okunamiyor`
// (S-11) ve yeniden `acik` (S-12: veri yerinde, istekler açık). Kip, yardımcının `diskSifreleme` seçeneğiyle verilen
// test kipi değişkeninden gelir (kart G4); aynı kipteki testler tek açılışı paylaşır. Disk şifrelemesinin gerçek
// durumu okunmaz ve değiştirilmez. Kök ve indirme klasörü `os.tmpdir()` altında `ilkadim-e2e-saglik-` önekiyle açılır
// ve dosya sonunda silinir. Pencerenin sağlık isteği yapmadığı, ana süreçteki istek dinleyicisiyle ve ağ geçidinin
// kendi `saglikIstegiMi` tanımıyla ölçülür.
//
// Y7-1 kartı P4, D-8 (dosyanın sonunda, S-12'den sonra): `acik` kipte aşı kartı ve sağlık dışı bir evrak yüklenir,
// kök `kapali` ve yeniden `acik` açılır; evrak satırının kilidi, aşı kartının imzalı adres isteği ve kimlik türü
// evrakın etkilenmediği ölçülür.
//
// Sıra notu: S-10 (tur) S-9'dan ÖNCE koşar — S-9'un `document-pdf` çağrısı sunucu programında 5xx'e düşerse ağ geçidi
// `gecit-hata` yazar ve turun "günlükte gecit-hata yok" iddiası bu satırı görürdü.
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { saglikIstegiMi } from '../../src/cekirdek/gecit/saglik-kapisi.ts';
import { turuKos, TUR_ADRESLERI } from './yardimci/tur.ts';
import {
  dosyaSec,
  kokuTemizle,
  pdfUret,
  pngUret,
  sablonuKopyala,
  taklitKur,
  uygulamayiAc,
  type AcikUygulama,
  type DiskSifrelemeKipi,
} from './yardimci/uygulama.ts';

const KOKEN = 'app://ilkadim';
const KOK_ONEKI = 'ilkadim-e2e-saglik-';
const ELIF = { ad: 'Elif', soyad: 'Demir' };
const CAN = { ad: 'Can', soyad: 'Yılmaz' };

// Metinler apps/web ile birebir: MASAUSTU_METIN.diskSifreleme (features/masaustu/messages.ts), UI_METIN.kilitli
// (components/ui/messages.ts), HEALTH_METIN, MEDICATION_METIN, OFFICIAL_LETTER_METIN, REGISTRATION_FORMS_METIN,
// DATA_EXPORT_METIN, CHILDREN_METIN, DOCUMENTS_METIN.
const M = {
  seritEtiketi: 'Disk şifrelemesi uyarısı',
  seritKapali: 'Bu bilgisayarda disk şifrelemesi kapalı. Sağlık bilgileri kilitli.',
  seritOkunamadi: 'Disk şifrelemesinin durumu doğrulanamadı. Sağlık bilgileri kilitli.',
  nasilAcilir: 'Nasıl açılır?',
  rehberBaslik: 'Disk şifrelemesi nasıl açılır?',
  yenidenDenetle: 'Yeniden denetle',
  kapat: 'Kapat',
  halaKapali: 'Disk şifrelemesi hâlâ açık görünmüyor.',
  secenekKilitli: 'Disk şifrelemesi açılana dek kilitli.',
  saglikEklenmedi: 'Disk şifrelemesi kapalı olduğu için pakete sağlık bölümü eklenmedi.',
  kilitliBaslik: 'Bu bölüm kilitli',
  saglikSayfasi: 'Sağlık',
  saglikKarti: 'Sağlık Bilgileri',
  ilacSekmesi: 'İlaç Kayıtları',
  duzenle: (ad: string) => `${ad} sağlık dosyasını düzenle`,
  beslenmeNotu: 'Beslenme Notu',
  saglikKaydet: 'Sağlık Bilgilerini Kaydet',
  saglikKaydedildi: 'Sağlık bilgileri kaydedildi.',
  ilacDoz: 'İlaç / doz',
  ilacKaydiOlustur: (ad: string) => `${ad} için ilaç kaydı oluştur`,
  ilacKaydedildi: 'İlaç kaydı oluşturuldu.',
  sekme: { genel: 'Genel', veliler: 'Veliler', devam: 'Devam', notlar: 'Notlar', evrak: 'Evraklar' },
  tohumVeli: 'Demo Veli',
  ad: 'Ad (zorunlu)', // zorunlu alanın erişilebilir adı (etiket + ekran okuyucu eki)
  kaydet: 'Kaydet',
  resmiYazi: 'Resmî Yazı',
  belgeTuru: 'Belge Türü',
  ogrenciKayitFormu: 'Öğrenci Kayıt Formu',
  saglikBilgiFormu: 'Sağlık Bilgi Formu',
  formuHazirla: 'Formu hazırla',
  formTuru: 'Form türü',
  ogrenciBilgiFormu: 'ÖBF', // turKisa: Öğrenci Bilgi Formu
  acilDurumFormu: 'EK-1', // turKisa: Acil Durumlarda Başvuru Formu
  veriPaketi: 'Veri paketi (KVKK)',
  veriPaketiIndir: 'İndir',
  saglikSecenegi: 'Sağlık bilgileri',
  sayfaSaglik: 'Sağlık',
  sayfaIlac: 'İlaç Kayıtları',
  sayfaOgrenci: 'Öğrenci',
  ilacKaydiEylemi: 'İlaç Kaydı',
  evrakAc: (isim: string) => `${isim} için evrak ayrıntılarını aç`, // DOCUMENTS_METIN.tablo.genisletAc
  evrakYuklendi: 'Dosya yüklendi.', // DOCUMENTS_METIN.yukleme.basarili
  goruntule: 'Görüntüle', // DOCUMENTS_METIN.yukleme.goruntule
} as const;

type Kayit = { z: string; d: string; o: string; a?: Record<string, unknown> };
type Baglanti = { adres: string; anonAnahtar: string };
type Yanit = { durum: number; kod: string | null };

let kok = '';
let indirmeKlasoru = '';
let acik: AcikUygulama | undefined;
let acikKip: DiskSifrelemeKipi | undefined;
/** Açık pencerenin yaptığı, ağ geçidi tanımına göre sağlık sayılan istekler (yöntem + yol). */
const saglikIstekleri: string[] = [];
const kimlik: { org: string; elif: string; can: string } = { org: '', elif: '', can: '' };
// S-1'in yazdığı ve S-12'nin aradığı, rastgele ve atılabilir değerler.
const izler = {
  diyet: `e2e-diyet-${crypto.randomBytes(4).toString('hex')}`,
  ilac: `e2e-ilac-${crypto.randomBytes(4).toString('hex')}`,
};

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), KOK_ONEKI));
  await fs.promises.rm(kok, { recursive: true, force: true });
  await sablonuKopyala(kok, 'tohumlu');
  indirmeKlasoru = await fs.promises.mkdtemp(path.join(os.tmpdir(), `${KOK_ONEKI}indir-`));
});

test.afterAll(async () => {
  await kapat();
  if (kok !== '') {
    kokuTemizle(kok);
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
  if (indirmeKlasoru !== '') await fs.promises.rm(indirmeKlasoru, { recursive: true, force: true });
});

async function kapat(): Promise<void> {
  if (acik === undefined) return;
  // Sayfada kaydedilmemiş değişiklik kalmışsa kapanış onayı "çık" ile geçilir.
  await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
  await acik.kapat();
  acik = undefined;
  acikKip = undefined;
}

function istekDinle(uygulama: ElectronApplication): void {
  uygulama.context().on('request', (istek) => {
    const url = new URL(istek.url());
    const onek = url.pathname.indexOf('/rest/v1');
    if (onek < 0) return;
    const yol = url.pathname.slice(onek + '/rest/v1'.length);
    if (saglikIstegiMi({ yol, sorgu: url.search, govde: istek.postDataBuffer() })) {
      saglikIstekleri.push(`${istek.method()} ${yol}`);
    }
  });
}

/** Kök verilen kipte açık değilse kapatıp o kiple açar; ana pencereyi döndürür. */
async function ac(kip: DiskSifrelemeKipi): Promise<{ uygulama: ElectronApplication; sayfa: Page }> {
  if (acik !== undefined && acikKip === kip) return { uygulama: acik.uygulama, sayfa: acik.sayfa };
  await kapat();
  acik = await uygulamayiAc({ veriKoku: kok, diskSifreleme: kip });
  acikKip = kip;
  saglikIstekleri.splice(0);
  istekDinle(acik.uygulama);
  await expect(icerik(acik.sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });
  if (kimlik.org === '') await kimlikleriOku(acik.sayfa);
  return { uygulama: acik.uygulama, sayfa: acik.sayfa };
}

function icerik(sayfa: Page) {
  return sayfa.locator('main#icerik');
}

function serit(sayfa: Page) {
  return sayfa.getByRole('status', { name: M.seritEtiketi, exact: true });
}

function kilitliDurum(sayfa: Page) {
  return icerik(sayfa).getByText(M.kilitliBaslik, { exact: true });
}

/**
 * "Sağlık Bilgileri" başlıklı kart: başlığı ve kilit metnini birlikte taşıyan en içteki kutu (belge sırasında ata
 * kutular önce geldiği için sonuncusu karttır). Kilit metni kartın dışındaysa eşleşme olmaz ve iddia düşer.
 */
function saglikKarti(sayfa: Page) {
  return icerik(sayfa)
    .locator('div')
    .filter({ has: sayfa.getByRole('heading', { name: M.saglikKarti, exact: true }) })
    .filter({ has: sayfa.getByText(M.kilitliBaslik, { exact: true }) })
    .last();
}

function toast(sayfa: Page, metin: string) {
  return sayfa.locator('[data-sonner-toast]').filter({ hasText: metin });
}

async function gezin(sayfa: Page, yol: string): Promise<void> {
  await sayfa.goto(`${KOKEN}${yol}`);
  await expect(icerik(sayfa).locator('h1').first()).toBeVisible({ timeout: 30_000 });
  await sayfa.waitForLoadState('networkidle');
}

function gunlukSatirlari(olay: string): Kayit[] {
  const dosya = path.join(kok, 'gunluk', 'ilkadim.log');
  const metin = fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
  return metin
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit)
    .filter((s) => s.o === olay);
}

async function baglanti(sayfa: Page): Promise<Baglanti> {
  const b = await sayfa.evaluate(
    () => (window as unknown as { ilkadim?: { baglanti: Baglanti | null } }).ilkadim?.baglanti ?? null,
  );
  if (b === null) throw new Error('köprü bağlantı vermedi');
  return b;
}

async function belirtec(sayfa: Page): Promise<string> {
  const oturum = await sayfa.evaluate(() =>
    (window as unknown as { ilkadim: { oturumAl(): Promise<{ access_token: string } | null> } }).ilkadim.oturumAl(),
  );
  if (oturum === null) throw new Error('köprü oturum vermedi');
  return oturum.access_token;
}

/** Pencereden (Origin: app://ilkadim), geçerli oturumla ağ geçidine istek; yanıtın durumu ve `code` alanı. */
async function penceredenIste(
  sayfa: Page,
  istek: { yontem: 'GET' | 'POST'; yol: string; govde?: unknown },
): Promise<Yanit> {
  const b = await baglanti(sayfa);
  const jeton = await belirtec(sayfa);
  return sayfa.evaluate(
    async (i) => {
      const basliklar: Record<string, string> = { apikey: i.anon, Authorization: `Bearer ${i.jeton}` };
      if (i.govde !== undefined) basliklar['Content-Type'] = 'application/json';
      const yanit = await fetch(`${i.adres}${i.yol}`, {
        method: i.yontem,
        headers: basliklar,
        body: i.govde === undefined ? undefined : JSON.stringify(i.govde),
      });
      const metin = await yanit.text();
      let kod: string | null = null;
      try {
        const json = JSON.parse(metin) as unknown;
        if (json !== null && typeof json === 'object' && 'code' in json) kod = String((json as { code: unknown }).code);
      } catch {
        // gövde JSON değil
      }
      return { durum: yanit.status, kod };
    },
    { adres: b.adres, anon: b.anonAnahtar, jeton, yontem: istek.yontem, yol: istek.yol, govde: istek.govde },
  );
}

async function kimlikleriOku(sayfa: Page): Promise<void> {
  const b = await baglanti(sayfa);
  const jeton = await belirtec(sayfa);
  const satirlar = await sayfa.evaluate(
    async (i) => {
      const yanit = await fetch(`${i.adres}/rest/v1/children?select=id,first_name,last_name,organization_id`, {
        headers: { apikey: i.anon, Authorization: `Bearer ${i.jeton}` },
      });
      return (await yanit.json()) as Array<{ id: string; first_name: string; last_name: string; organization_id: string }>;
    },
    { adres: b.adres, anon: b.anonAnahtar, jeton },
  );
  const bul = (k: { ad: string; soyad: string }) => {
    const satir = satirlar.find((s) => s.first_name === k.ad && s.last_name === k.soyad);
    if (satir === undefined) throw new Error('tohum öğrencisi bulunamadı');
    return satir;
  };
  kimlik.org = bul(ELIF).organization_id;
  kimlik.elif = bul(ELIF).id;
  kimlik.can = bul(CAN).id;
}

/** S-9 / S-11 / S-12'nin sağlık istekleri (iki tablo, beş işlev, iki gömme, sağlıklı form verisi). */
function saglikIstekListesi(): Array<{ ad: string; yontem: 'GET' | 'POST'; yol: string; govde?: unknown; okuma: boolean }> {
  const p = { p_org: kimlik.org, p_child: kimlik.elif };
  return [
    { ad: 'child_health_profiles', yontem: 'GET', yol: '/rest/v1/child_health_profiles?select=child_id', okuma: true },
    { ad: 'medication_logs', yontem: 'GET', yol: '/rest/v1/medication_logs?select=id', okuma: true },
    { ad: 'get_child_health_summary', yontem: 'POST', yol: '/rest/v1/rpc/get_child_health_summary', govde: p, okuma: true },
    {
      ad: 'get_org_health_roster',
      yontem: 'POST',
      yol: '/rest/v1/rpc/get_org_health_roster',
      govde: { p_org: kimlik.org, p_location: null },
      okuma: true,
    },
    { ad: 'save_health_profile', yontem: 'POST', yol: '/rest/v1/rpc/save_health_profile', govde: {}, okuma: false },
    { ad: 'log_medication', yontem: 'POST', yol: '/rest/v1/rpc/log_medication', govde: {}, okuma: false },
    { ad: 'log_health_export', yontem: 'POST', yol: '/rest/v1/rpc/log_health_export', govde: {}, okuma: false },
    { ad: 'gömme', yontem: 'GET', yol: '/rest/v1/children?select=id,child_health_profiles(*)', okuma: true },
    {
      ad: 'kısıt adıyla gömme',
      yontem: 'GET',
      yol: '/rest/v1/children?select=*,child_health_profiles_child_id_fkey(*)',
      okuma: true,
    },
    {
      ad: 'ogrenci-bilgi-formu verisi',
      yontem: 'POST',
      yol: '/rest/v1/rpc/get_registration_form_data',
      govde: { p: { organization_id: kimlik.org, form: 'ogrenci-bilgi-formu', child_ids: [kimlik.elif] } },
      okuma: true,
    },
  ];
}

/** Bütün sağlık istekleri 403 `gecit-saglik-kilitli`; `children` 200. */
async function istekleriKilitliDenetle(sayfa: Page): Promise<void> {
  const sonuc: Record<string, Yanit> = {};
  for (const istek of saglikIstekListesi()) sonuc[istek.ad] = await penceredenIste(sayfa, istek);
  for (const [ad, yanit] of Object.entries(sonuc)) {
    expect(yanit, ad).toEqual({ durum: 403, kod: 'gecit-saglik-kilitli' });
  }
  expect((await penceredenIste(sayfa, { yontem: 'GET', yol: '/rest/v1/children?select=id' })).durum).toBe(200);
}

/** xlsx dosyasındaki sayfa adları: zip merkez dizininden `xl/workbook.xml` okunur. */
function xlsxSayfaAdlari(dosya: string): string[] {
  const zip = fs.readFileSync(dosya);
  let son = -1;
  for (let i = zip.length - 22; i >= 0; i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) {
      son = i;
      break;
    }
  }
  if (son < 0) throw new Error('dosya zip değil');
  const adet = zip.readUInt16LE(son + 10);
  let p = zip.readUInt32LE(son + 16);
  for (let n = 0; n < adet; n++) {
    const yontem = zip.readUInt16LE(p + 10);
    const sikisik = zip.readUInt32LE(p + 20);
    const adUz = zip.readUInt16LE(p + 28);
    const ekUz = zip.readUInt16LE(p + 30);
    const yorumUz = zip.readUInt16LE(p + 32);
    const yerel = zip.readUInt32LE(p + 42);
    const ad = zip.toString('utf8', p + 46, p + 46 + adUz);
    if (ad === 'xl/workbook.xml') {
      const bas = yerel + 30 + zip.readUInt16LE(yerel + 26) + zip.readUInt16LE(yerel + 28);
      const veri = zip.subarray(bas, bas + sikisik);
      const xml = (yontem === 0 ? veri : zlib.inflateRawSync(veri)).toString('utf8');
      return [...xml.matchAll(/<sheet\b[^>]*\bname="([^"]*)"/g)].map((m) =>
        m[1].replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'),
      );
    }
    p += 46 + adUz + ekUz + yorumUz;
  }
  throw new Error('xl/workbook.xml yok');
}

test('S-1 — disk şifrelemesi açık: şerit yok, Sağlık açık; sağlık bilgisi ve ilaç kaydı arayüzden yazılır', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac('acik');
  await gezin(sayfa, '/health');
  await expect(serit(sayfa)).toHaveCount(0);
  await expect(kilitliDurum(sayfa)).toHaveCount(0);
  await expect(icerik(sayfa).getByRole('tab', { name: M.saglikKarti, exact: true })).toBeVisible();

  // Sağlık bilgisi: Elif'in (tohumda sağlık rızası var) beslenme notu.
  await icerik(sayfa).getByRole('button', { name: M.duzenle(ELIF.ad), exact: true }).click();
  const pencere = sayfa.getByRole('dialog');
  await expect(pencere).toBeVisible();
  await pencere.getByLabel(M.beslenmeNotu, { exact: true }).fill(izler.diyet);
  await pencere.getByRole('button', { name: M.saglikKaydet, exact: true }).click();
  await expect(toast(sayfa, M.saglikKaydedildi)).toBeVisible({ timeout: 30_000 });
  await expect(pencere).toBeHidden();
  await expect(icerik(sayfa).getByTitle(izler.diyet, { exact: true })).toBeVisible({ timeout: 30_000 });

  // İlaç kaydı.
  await gezin(sayfa, '/health?sekme=ilac');
  await icerik(sayfa).getByRole('button', { name: `${ELIF.ad} ${ELIF.soyad}` }).first().click();
  await icerik(sayfa).getByLabel(M.ilacDoz, { exact: true }).fill(izler.ilac);
  await icerik(sayfa).getByRole('button', { name: M.ilacKaydiOlustur(`${ELIF.ad} ${ELIF.soyad}`), exact: true }).click();
  await expect(sayfa.getByText(M.ilacKaydedildi, { exact: true }).first()).toBeVisible({ timeout: 30_000 });
  await expect(icerik(sayfa).getByText(izler.ilac).first()).toBeVisible({ timeout: 30_000 });

  const disk = gunlukSatirlari('disk-sifreleme');
  expect(disk.length).toBeGreaterThan(0);
  expect(disk[disk.length - 1].a).toEqual({ durum: 'acik', neden: null, ham: 1, sureMs: expect.any(Number), kaynak: 'test-kipi' });
});

test('S-2 — kapalı: her ekranda şerit; "Nasıl açılır?" rehberi açılır; "Yeniden denetle" hâlâ kapalı der; günlük satırı', async () => {
  test.setTimeout(400_000);
  const { sayfa } = await ac('kapali');

  // Günlük (P3-5): kip değişince tek `disk-sifreleme` satırı, G11 alanları; yol, okul bilgisi ve belirteç yok.
  const disk = gunlukSatirlari('disk-sifreleme');
  const sonSatir = disk[disk.length - 1];
  expect(sonSatir.a).toEqual({ durum: 'kilitli', neden: 'kapali', ham: 2, sureMs: expect.any(Number), kaynak: 'test-kipi' });
  expect(Object.keys(sonSatir.a ?? {}).sort()).toEqual(['durum', 'ham', 'kaynak', 'neden', 'sureMs']);
  const metin = JSON.stringify(disk);
  for (const yasak of [KOK_ONEKI, os.tmpdir(), 'eyJ', '@', ELIF.ad, CAN.ad]) expect(metin.includes(yasak), yasak).toBe(false);
  console.info(`DISK_GUNLUK ${JSON.stringify(disk.map((s) => s.a))}`);

  // Her ekranda şerit; "kilitli" durumu yalnız /health'te.
  const kilitliEkranlar: string[] = [];
  for (const yol of TUR_ADRESLERI) {
    await gezin(sayfa, yol);
    await expect(serit(sayfa), yol).toBeVisible();
    await expect(serit(sayfa), yol).toContainText(M.seritKapali);
    if ((await kilitliDurum(sayfa).count()) > 0) kilitliEkranlar.push(yol);
  }
  expect(kilitliEkranlar).toEqual(['/health']);

  await gezin(sayfa, '/');
  await serit(sayfa).getByRole('button', { name: M.nasilAcilir, exact: true }).click();
  const rehber = sayfa.getByRole('dialog', { name: M.rehberBaslik });
  await expect(rehber).toBeVisible();
  await rehber.getByRole('button', { name: M.yenidenDenetle, exact: true }).click();
  await expect(rehber.getByText(M.halaKapali, { exact: true })).toBeVisible({ timeout: 30_000 });
  await rehber.getByRole('button', { name: M.kapat, exact: true }).first().click();
  await expect(rehber).toBeHidden();
  expect(saglikIstekleri).toEqual([]);
});

test('S-3 — kapalı: /health ve /health?sekme=ilac doğrudan açılınca "Bu bölüm kilitli"; S-1 verisi yok; sağlık isteği yok', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac('kapali');
  for (const yol of ['/health', '/health?sekme=ilac']) {
    await gezin(sayfa, yol);
    await expect(kilitliDurum(sayfa), yol).toBeVisible();
    await expect(icerik(sayfa).getByRole('tab'), yol).toHaveCount(0);
    const html = await sayfa.content();
    expect(html.includes(izler.diyet), `${yol} diyet`).toBe(false);
    expect(html.includes(izler.ilac), `${yol} ilaç`).toBe(false);
  }
  expect(saglikIstekleri).toEqual([]);
});

test('S-4 — kapalı: öğrenci dosyasında Genel sağlık kartı ve Notlar kilitli; Veliler ve Devam çalışır', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac('kapali');
  await gezin(sayfa, `/children/${kimlik.elif}`);
  await expect(saglikKarti(sayfa).getByText(M.kilitliBaslik, { exact: true })).toBeVisible();

  await icerik(sayfa).getByRole('tab', { name: M.sekme.notlar, exact: true }).click();
  await expect(icerik(sayfa).getByRole('tabpanel').getByText(M.kilitliBaslik, { exact: true })).toBeVisible();

  await icerik(sayfa).getByRole('tab', { name: M.sekme.veliler, exact: true }).click();
  await expect(icerik(sayfa).getByRole('tabpanel').getByText(M.tohumVeli).first()).toBeVisible({ timeout: 30_000 });
  await expect(kilitliDurum(sayfa)).toHaveCount(0);

  await icerik(sayfa).getByRole('tab', { name: M.sekme.devam, exact: true }).click();
  await sayfa.waitForLoadState('networkidle');
  await expect(icerik(sayfa).getByRole('tabpanel')).toBeVisible();
  await expect(kilitliDurum(sayfa)).toHaveCount(0);
  await expect(icerik(sayfa).locator('[role="alert"]:has(> svg.text-semantic-danger)')).toHaveCount(0);
  expect(saglikIstekleri).toEqual([]);
});

test('S-5 — kapalı: düzenleme formunda sağlık bölümü kilitli; ad değişikliği kaydedilir', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac('kapali');
  await gezin(sayfa, `/children/${kimlik.can}/edit`);
  await expect(saglikKarti(sayfa).getByText(M.kilitliBaslik, { exact: true })).toBeVisible();

  const yeniAd = `${CAN.ad}berk`;
  await icerik(sayfa).getByRole('textbox', { name: M.ad, exact: true }).fill(yeniAd);
  await icerik(sayfa).locator('form button[type="submit"]').last().click();
  await expect(sayfa).toHaveURL(`${KOKEN}/children/${kimlik.can}`, { timeout: 30_000 });
  await expect(icerik(sayfa).locator('h1').first()).toContainText(`${yeniAd} ${CAN.soyad}`);
  expect(saglikIstekleri).toEqual([]);
});

test('S-6 — kapalı: Resmî Yazı\'da sağlık formu seçilemez, öğrenci kayıt formu açılır; kayıt formlarında ÖBF kilitli, EK-1 açılır', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac('kapali');
  await gezin(sayfa, `/children/${kimlik.elif}`);

  await icerik(sayfa).getByRole('button', { name: M.resmiYazi, exact: true }).click();
  const yazi = sayfa.getByRole('dialog');
  const turler = yazi.getByRole('group', { name: M.belgeTuru, exact: true });
  const saglikTuru = turler.getByRole('button', { name: new RegExp(M.saglikBilgiFormu) });
  await expect(saglikTuru).toBeDisabled();
  await expect(saglikTuru).toContainText(M.secenekKilitli);
  await turler.getByRole('button', { name: new RegExp(M.ogrenciKayitFormu) }).click();
  await expect(turler.getByRole('button', { name: new RegExp(M.ogrenciKayitFormu) })).toHaveAttribute('aria-pressed', 'true');
  const onizleme = yazi.getByTestId('belge-onizleme');
  await expect(onizleme.getByText(ELIF.ad).first()).toBeVisible({ timeout: 30_000 });
  await expect(onizleme.getByText(M.kilitliBaslik, { exact: true })).toHaveCount(0);
  await sayfa.keyboard.press('Escape');
  await expect(yazi).toBeHidden();

  await icerik(sayfa).getByRole('tab', { name: M.sekme.evrak, exact: true }).click();
  await icerik(sayfa).getByRole('button', { name: M.formuHazirla, exact: true }).first().click();
  const form = sayfa.getByRole('dialog');
  await expect(form).toBeVisible({ timeout: 30_000 });
  const formOnizleme = form.getByTestId('kayit-formu-onizleme');
  await form.getByRole('tab', { name: M.ogrenciBilgiFormu, exact: true }).click();
  await expect(formOnizleme.getByText(M.kilitliBaslik, { exact: true })).toBeVisible();
  await form.getByRole('tab', { name: M.acilDurumFormu, exact: true }).click();
  await expect(formOnizleme.getByText(M.kilitliBaslik, { exact: true })).toHaveCount(0);
  await expect(formOnizleme.getByText(ELIF.ad).first()).toBeVisible({ timeout: 30_000 });
  await sayfa.keyboard.press('Escape');
  await expect(form).toBeHidden();
  expect(saglikIstekleri).toEqual([]);
});

test('S-7 — kapalı: okul paketinde sağlık seçeneği kapalı; öğrenci paketi Sağlık ve İlaç sayfaları olmadan iner, bildirim görünür', async () => {
  test.setTimeout(300_000);
  const { uygulama, sayfa } = await ac('kapali');
  await gezin(sayfa, '/settings/kayit/kvkk');
  await expect(icerik(sayfa).locator('#okul-veri-paketi-hassas-saglik')).toBeDisabled();
  await expect(
    icerik(sayfa).locator('div').filter({ has: sayfa.locator('#okul-veri-paketi-hassas-saglik') }).last(),
  ).toContainText(M.secenekKilitli);

  const hedef = path.join(indirmeKlasoru, 'cocuk-paketi.xlsx');
  await taklitKur(uygulama, { kaydetYolu: hedef, mesajKutusuSecimi: 0 });
  await gezin(sayfa, `/children/${kimlik.elif}`);
  const onceki = gunlukSatirlari('indirme').length;
  await icerik(sayfa).getByRole('button', { name: M.veriPaketi, exact: true }).click();
  const onay = sayfa.getByRole('alertdialog').or(sayfa.getByRole('dialog')).first();
  await expect(onay).toContainText(M.saglikEklenmedi);
  await onay.getByRole('button', { name: M.veriPaketiIndir, exact: true }).evaluate((d) => (d as HTMLButtonElement).click());
  await expect.poll(() => gunlukSatirlari('indirme').slice(onceki).map((s) => s.a?.durum), { timeout: 60_000 }).toEqual([
    'completed',
  ]);
  await expect(toast(sayfa, M.saglikEklenmedi)).toBeVisible({ timeout: 30_000 });
  const sayfalar = xlsxSayfaAdlari(hedef);
  console.info(`PAKET_SAYFALARI ${JSON.stringify(sayfalar)}`);
  expect(sayfalar).toContain(M.sayfaOgrenci);
  expect(sayfalar).not.toContain(M.sayfaSaglik);
  expect(sayfalar).not.toContain(M.sayfaIlac);
  expect(saglikIstekleri).toEqual([]);
});

test('S-8 — kapalı: komut kutusunda "Sağlık" araması ve "İlaç Kaydı" hızlı eylemi kilitli ekrana götürür', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac('kapali');
  const kutudanSec = async (arama: string, etiket: string, hedef: string) => {
    await gezin(sayfa, '/');
    await sayfa.keyboard.press('Control+k');
    const kutu = sayfa.getByRole('combobox');
    await expect(kutu).toBeVisible();
    await kutu.fill(arama);
    const satir = sayfa
      .getByRole('listbox')
      .getByRole('option')
      .filter({ has: sayfa.getByText(etiket, { exact: true }) })
      .first();
    await expect(satir).toBeVisible({ timeout: 30_000 });
    await satir.getByRole('button').evaluate((d) => (d as HTMLButtonElement).click());
    await expect(sayfa).toHaveURL(`${KOKEN}${hedef}`);
    await expect(kilitliDurum(sayfa)).toBeVisible({ timeout: 30_000 });
  };
  await kutudanSec(M.sayfaSaglik, M.saglikSayfasi, '/health');
  await kutudanSec('İlaç', M.ilacKaydiEylemi, '/health?sekme=ilac');
  expect(saglikIstekleri).toEqual([]);
});

test('S-10 — kapalı: ekran turu hatasız; /health dışında hiçbir ekranda "kilitli" yok', async () => {
  test.setTimeout(400_000);
  const { sayfa } = await ac('kapali');
  await turuKos(sayfa, kok);
  // "kilitli" durumu S-2 turunda adres adres sayıldı; burada turun hata, konsol ve günlük iddiaları ölçülür.
  expect(saglikIstekleri).toEqual([]);
});

test('S-9 — kapalı: pencereden geçerli oturumla sağlık istekleri 403 gecit-saglik-kilitli; ÖBF PDF üretilemez; children 200', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac('kapali');
  await istekleriKilitliDenetle(sayfa);
  const pdf = await penceredenIste(sayfa, {
    yontem: 'POST',
    yol: '/functions/v1/document-pdf',
    govde: { action: 'generate', organization_id: kimlik.org, child_id: kimlik.elif, form: 'ogrenci-bilgi-formu' },
  });
  console.info(`OBF_PDF ${JSON.stringify(pdf)}`);
  expect(pdf.durum).toBeGreaterThanOrEqual(400);
  saglikIstekleri.splice(0); // bu testin kendi bilinçli istekleri
});

test('S-11 — okunamıyor: şerit "doğrulanamadı" der; /health kilitli; sağlık tablosu isteği 403', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac('okunamiyor');
  const disk = gunlukSatirlari('disk-sifreleme');
  expect(disk[disk.length - 1].a).toEqual({
    durum: 'kilitli',
    neden: 'okunamadi',
    ham: null,
    sureMs: expect.any(Number),
    kaynak: 'test-kipi',
  });
  await gezin(sayfa, '/health');
  await expect(serit(sayfa)).toContainText(M.seritOkunamadi);
  await expect(kilitliDurum(sayfa)).toBeVisible();
  expect(saglikIstekleri).toEqual([]);
  expect(
    await penceredenIste(sayfa, { yontem: 'GET', yol: '/rest/v1/child_health_profiles?select=child_id' }),
  ).toEqual({ durum: 403, kod: 'gecit-saglik-kilitli' });
});

test('S-12 — yeniden açık: S-1 verisi yerinde; sağlık istekleri kilitsiz', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac('acik');
  await gezin(sayfa, '/health');
  await expect(serit(sayfa)).toHaveCount(0);
  await expect(icerik(sayfa).getByTitle(izler.diyet, { exact: true })).toBeVisible({ timeout: 30_000 });
  await gezin(sayfa, '/health?sekme=ilac');
  await expect(icerik(sayfa).getByText(izler.ilac).first()).toBeVisible({ timeout: 30_000 });

  // Okuma istekleri 200; yazma işlevleri boş gövdeyle kapıdan geçer (PostgREST kendi hatasını verir, kapı kodu yok).
  for (const istek of saglikIstekListesi()) {
    const yanit = await penceredenIste(sayfa, istek);
    if (istek.okuma) expect(yanit.durum, istek.ad).toBe(200);
    else expect(yanit.kod, istek.ad).not.toBe('gecit-saglik-kilitli');
  }
  // Şablon kurulurken yazılmış satırlar kökle birlikte kopyalanır: bu dosyanın dört açılışı son dört satırdır.
  const disk = gunlukSatirlari('disk-sifreleme');
  expect(disk.slice(-4).map((s) => (s.a?.durum === 'acik' ? 'acik' : s.a?.neden))).toEqual([
    'acik',
    'kapali',
    'okunamadi',
    'acik',
  ]);
});

/** Pencereden, geçerli oturumla bir /rest/v1 okuması; 200 değilse düşer. */
async function restOku<T>(sayfa: Page, yol: string): Promise<T> {
  const b = await baglanti(sayfa);
  const jeton = await belirtec(sayfa);
  const { durum, json } = await sayfa.evaluate(
    async (i) => {
      const yanit = await fetch(`${i.adres}${i.yol}`, { headers: { apikey: i.anon, Authorization: `Bearer ${i.jeton}` } });
      return { durum: yanit.status, json: (await yanit.json()) as unknown };
    },
    { adres: b.adres, anon: b.anonAnahtar, jeton, yol },
  );
  if (durum !== 200) throw new Error(`okuma ${durum} döndü`);
  return json as T;
}

/** Elif'in evrak satırını açar (tablo ya da kart düzeninden görünen düğme). */
async function evrakSatiriniAc(sayfa: Page): Promise<void> {
  await gezin(sayfa, '/documents');
  await icerik(sayfa)
    .getByRole('button', { name: M.evrakAc(`${ELIF.ad} ${ELIF.soyad}`), exact: true })
    .filter({ visible: true })
    .first()
    .click();
}

/**
 * Evrak satır detayında türün kartı: etiket rozetini (title) ve verilen öğeyi taşıyan en içteki kutu. `icindeki`
 * sayfa kökünden kurulur (`has` dış öğeye göre çözülür; `main#icerik` önekli konumlayıcı içeride eşleşmez).
 */
function evrakKarti(sayfa: Page, etiket: string, icindeki: ReturnType<Page['locator']>) {
  return icerik(sayfa).locator('div').filter({ has: sayfa.getByTitle(etiket, { exact: true }) }).filter({ has: icindeki }).last();
}

test('D-8 — evrak: kapalıyken aşı kartı satırında yükleme ve "Görüntüle" yok, kilit durumu var; imzalı adres 403; kimlik türü etkilenmez; açıkken geri gelir', async () => {
  test.setTimeout(400_000);
  let { sayfa } = await ac('acik');
  type KatalogSatiri = Record<string, unknown> & { doc_type: string; etiket: string; dosya_izinli: boolean; aktif: boolean };
  const katalog = await restOku<KatalogSatiri[]>(
    sayfa,
    '/rest/v1/document_catalog?select=organization_id,doc_type,etiket,kisa_etiket,aciklama,zorunluluk,kosul,yenileme,son_tarih_gun,dosya_izinli,aktif,sira&order=sira',
  );
  const asi = katalog.find((s) => s.doc_type === 'asi-karti' && s.aktif);
  const diger = katalog.find((s) => s.aktif && s.dosya_izinli && !['asi-karti', 'ram-heyet-raporu'].includes(s.doc_type));
  if (asi === undefined || diger === undefined) throw new Error('evrak katalogunda beklenen türler yok');
  // Varsayılan katalogda aşı kartına dosya yüklenmez; Ayarlar'daki katalog düzenlemesinin çağırdığı işlevle açılır.
  if (!asi.dosya_izinli) {
    const p = Object.fromEntries(Object.entries({ ...asi, dosya_izinli: true }).filter(([, deger]) => deger !== null));
    const kayit = await penceredenIste(sayfa, { yontem: 'POST', yol: '/rest/v1/rpc/save_document_catalog', govde: { p } });
    expect(kayit.durum).toBe(200);
  }

  // Açık kipte iki evrak arayüzden yüklenir.
  await evrakSatiriniAc(sayfa);
  for (const [tur, dosya] of [
    [asi, { name: 'asi.png', mimeType: 'image/png', buffer: pngUret(24, 24, [200, 40, 40]) }],
    [diger, { name: 'evrak.pdf', mimeType: 'application/pdf', buffer: pdfUret() }],
  ] as const) {
    const widget = icerik(sayfa).getByTestId(`evrak-widget-${tur.doc_type}`);
    await expect(widget).toBeVisible({ timeout: 30_000 });
    await dosyaSec(widget.getByRole('button'), dosya);
    await expect(toast(sayfa, M.evrakYuklendi).first()).toBeVisible({ timeout: 30_000 });
    const goruntule = evrakKarti(sayfa, tur.etiket, sayfa.getByTestId(`evrak-widget-${tur.doc_type}`)).getByRole('button', { name: M.goruntule, exact: true });
    await expect(goruntule).toBeVisible({ timeout: 30_000 });
  }
  const satir = await restOku<Array<{ file_path: string | null }>>(
    sayfa,
    `/rest/v1/child_documents?select=file_path&child_id=eq.${kimlik.elif}&doc_type=eq.${asi.doc_type}`,
  );
  const asiYolu = satir[0]?.file_path ?? null;
  if (asiYolu === null) throw new Error('aşı kartı dosyası kaydedilmedi');

  // Kapalı kip: aşı kartı kilitli, kimlik türü evrak açık; aşı kartının imzalı adres isteği kapıda durur.
  ({ sayfa } = await ac('kapali'));
  await evrakSatiriniAc(sayfa);
  const asiKarti = evrakKarti(sayfa, asi.etiket, sayfa.getByText(M.kilitliBaslik, { exact: true }));
  await expect(asiKarti).toBeVisible({ timeout: 30_000 });
  await expect(asiKarti.getByTestId(`evrak-widget-${asi.doc_type}`)).toHaveCount(0);
  await expect(asiKarti.getByRole('button', { name: M.goruntule, exact: true })).toHaveCount(0);
  const digerWidget = icerik(sayfa).getByTestId(`evrak-widget-${diger.doc_type}`);
  await expect(digerWidget).toBeVisible();
  await expect(evrakKarti(sayfa, diger.etiket, sayfa.getByTestId(`evrak-widget-${diger.doc_type}`)).getByRole('button', { name: M.goruntule, exact: true })).toBeVisible();
  expect(
    await penceredenIste(sayfa, { yontem: 'POST', yol: `/storage/v1/object/sign/documents/${asiYolu}`, govde: { expiresIn: 60 } }),
  ).toEqual({ durum: 403, kod: 'gecit-saglik-kilitli' });

  // Yeniden açık kip: aşı kartının denetimleri geri gelir.
  ({ sayfa } = await ac('acik'));
  await evrakSatiriniAc(sayfa);
  const asiWidget = icerik(sayfa).getByTestId(`evrak-widget-${asi.doc_type}`);
  await expect(asiWidget).toBeVisible({ timeout: 30_000 });
  await expect(evrakKarti(sayfa, asi.etiket, sayfa.getByTestId(`evrak-widget-${asi.doc_type}`)).getByRole('button', { name: M.goruntule, exact: true })).toBeVisible();
});
