// Kura akışı pencere testleri (Y7-4 kartı P4, KR-1 – KR-11). Tek bir tohumlu kök `os.tmpdir()` altında açılır, testler
// sırayla koşar ve dosya sonunda kök silinir. Çekim gerçek ağa çıkmaz: iki aktarıcı ana süreçte sahtelenir
// (`yardimci/aktarici.ts`). Tohumda kura yoktur; üç dönemin her birinde bir kura kurulur:
//   - varsayılan dönem: KR-1 ve KR-2 (dış rastgelelikle çekim ve tutanağı);
//   - bir sonraki dönem: KR-10 (taslak), KR-4 ve KR-5 (başarısız çekimler, kura kilitli kalır), KR-3 (salon yolu);
//   - bir önceki dönem: KR-8, KR-9, KR-6 ve KR-7 (çekilmiş, onaylanmamış kura: Sahne tören oynatır).
//
// Tören saati `sqlKos` ile geriye alınır; bilgisayarın saati değişmez. Sayfa saati sorgu önbelleğinden okuduğu için
// değişiklikten sonra Kura ekranı yeniden açılır. Sahne Modu bağlantısı yalnız kilitli kurada çizilir; bu yüzden KR-1'de
// Sahne çekimden önce açılır ve törene kendi yoklamasıyla geçer.
//
// KR-8 ve KR-9 gerçek süre ölçer: sabit bekleme sınırının dışındadır. Aday adları uydurmadır; ad, adres ve nesne yolu
// test çıktısına yazılmaz.
import { test, expect, type ElectronApplication, type Locator, type Page } from '@playwright/test';
import { decodePDFRawStream, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AKTARICI_ADLARI, aktariciKur, aktariciSayimi } from './yardimci/aktarici.ts';
import { sqlKos } from './yardimci/sql.ts';
import {
  kilitBasligi,
  kokuTemizle,
  sablonuKopyala,
  taklitKaydi,
  taklitKur,
  uygulamayiAc,
  type AcikUygulama,
} from './yardimci/uygulama.ts';

const KOKEN = 'app://ilkadim';
const KOK_ONEKI = 'ilkadim-e2e-kura-';
const SAHNE_YOLU = '/lottery/sahne/';
const UYDURMA_KIMLIK = '00000000-0000-4000-8000-000000000000';
const SALON_SAYISI = '416253';
const ONAYLAYAN_UNVANI = 'Okul Müdürü';

// Metinler apps/web ile birebir: LOTTERY_METIN (features/lottery/messages.ts), KURA_PUBLIC_METIN
// (features/lottery/sahne/messages.ts), UI_METIN.datePicker (components/ui/messages.ts). Tutanak metinleri
// supabase/functions/lottery-report ile birebir.
const M = {
  // basvurular.form, basvurular.sihirbaz
  adayAdi: 'Aday Adı',
  adaySoyadi: 'Aday Soyadı',
  dogumTarihi: 'Doğum Tarihi',
  veliAdi: 'Veli Adı',
  veliTelefonu: 'Veli Telefonu',
  ileri: 'İleri',
  kaydet: 'Kaydet',
  adimlar: ['Çocuk', 'Veli', 'Kura ve Öncelik', 'Onaylar ve Özet'],
  basvuruOlustu: 'Başvuru oluşturuldu.',
  tarihYaz: 'Tarihi yazarak gir',
  // cekim.form
  kuraOlustur: 'Kura Oluştur',
  sablon: 'Özel Anaokulu',
  grubuSil: 'Grubu Sil',
  baslik: 'Başlık',
  torenTarihi: 'Tören Tarihi',
  torenSaati: 'Tören Saati',
  kontenjan: 'Kontenjan',
  yedekSayisi: 'Yedek Sayısı',
  olustur: 'Oluştur',
  kuraOlustu: 'Kura oluşturuldu.',
  // cekim.dogrula, cekim.kilitle, cekim.kilit
  dogrula: 'Doğrula',
  kilitlemeyeHazir: 'Kura kilitlemeye hazır.',
  kapat: 'Kapat',
  kilitle: 'Kilitle',
  evetKilitle: 'Evet, Kilitle',
  kuraKilitlendi: 'Kura kilitlendi.',
  sahneModu: 'Sahne Modu (projeksiyon)',
  ertele: 'Ertele',
  erteleBaslik: 'Töreni Ertele',
  toreniBaslat: 'Töreni Başlat',
  evetBaslat: 'Evet, Töreni Başlat',
  yenidenDene: 'Yeniden Dene',
  vazgec: 'Vazgeç',
  cekimTamam: 'Çekim tamamlandı.',
  sonuclaraGit: 'Sonuçlara Git',
  salonBaslik: 'Yedek (Salon) Girişi',
  salonSayisi: '6 Haneli Sayı',
  salonYontemi: 'Yöntem',
  zar: 'Zar',
  devamEt: 'Devam Et',
  // hatalar
  erisilemedi: 'Dış rastgelelik kaynağına ulaşılamadı. Birazdan tekrar deneyin.',
  tutarsiz: 'Dış rastgelelik kaynağından tutarsız bir yanıt geldi. Birazdan tekrar deneyin.',
  // sonuclar
  asilListe: 'Asil Liste',
  yedekListe: 'Yedek Liste',
  onayla: 'Onayla',
  tutanagiIndir: 'Tutanağı İndir',
  metaDuzenle: 'Meta Düzenle',
  metaKaydedildi: 'Kura bilgileri güncellendi.',
  // cekim.form.torenNotlari
  onaylayanUnvani: 'Onaylayan Unvanı',
  cekilmedi: 'Bu kura henüz çekilmedi',
  sonucHatasi: 'Yüklenemedi',
  // KURA_PUBLIC_METIN
  bulunamadi: 'Kura bulunamadı',
  genelHata: 'Yüklenemedi',
  taahhut: 'Taahhüt',
  dogrulandi: 'Çekiliş sonucu bu pencerede bağımsız olarak yeniden üretildi ✅',
  torenBasliyor: 'Sonuç hesaplandı, tören başlıyor',
  torenTamam: 'Tören tamamlandı',
  sonuclar: 'Sonuçlar',
} as const;

type Donem = 'onceki' | 'varsayilan' | 'sonraki';
interface Kura {
  kimlik: string;
  donem: string;
  baslik: string;
}

let kok = '';
let hedef = '';
let acik: AcikUygulama | undefined;
let varsayilanDonem = '';
let drandTutanagi: string[] = [];
let sonrakiKura: Kura | undefined;
let oynayanKura: Kura | undefined;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), KOK_ONEKI));
  await fs.promises.rm(kok, { recursive: true, force: true });
  await sablonuKopyala(kok, 'tohumlu');
  hedef = await fs.promises.mkdtemp(path.join(os.tmpdir(), `${KOK_ONEKI}hedef-`));
});

test.afterAll(async () => {
  await kapat();
  if (kok !== '') {
    kokuTemizle(kok);
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
  if (hedef !== '') await fs.promises.rm(hedef, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
});

async function kapat(): Promise<void> {
  if (acik === undefined) return;
  await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
  await acik.kapat();
  acik = undefined;
}

/** Kök açık değilse açar; iletişim kutusu ve dosya açma taklidi yeniden kurulur (kayıt sıfırlanır). */
async function ac(): Promise<{ uygulama: ElectronApplication; sayfa: Page }> {
  if (acik === undefined) {
    acik = await uygulamayiAc({ veriKoku: kok });
    await expect(icerik(acik.sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });
  }
  await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  return { uygulama: acik.uygulama, sayfa: acik.sayfa };
}

function sql(metin: string): Promise<string> {
  if (acik === undefined) throw new Error('uygulama açık değil');
  return sqlKos(acik.uygulama, acik.veriKoku, metin);
}

function icerik(sayfa: Page): Locator {
  return sayfa.locator('main#icerik');
}

function toast(sayfa: Page, metin: string): Locator {
  return sayfa.locator('[data-sonner-toast]').filter({ hasText: metin });
}

async function gezin(sayfa: Page, yol: string): Promise<void> {
  await sayfa.goto(`${KOKEN}${yol}`);
  await expect(icerik(sayfa).locator('h1').first()).toBeVisible({ timeout: 30_000 });
}

function bekle(ms: number): Promise<void> {
  return new Promise((coz) => setTimeout(coz, ms));
}

function ikiHane(sayi: number): string {
  return String(sayi).padStart(2, '0');
}

function gunMetni(tarih: Date): string {
  return `${ikiHane(tarih.getDate())}.${ikiHane(tarih.getMonth() + 1)}.${tarih.getFullYear()}`;
}

/** Tarih alanını takvimin yazma kutusundan doldurur (açılan takvim alanın dışında, sayfanın sonunda çizilir). */
async function tarihYaz(sayfa: Page, alan: Locator, tarih: Date): Promise<void> {
  await alan.click();
  const kutu = sayfa.getByRole('textbox', { name: M.tarihYaz, exact: true });
  await kutu.fill(gunMetni(tarih));
  await kutu.press('Enter');
  await expect(kutu).toBeHidden();
}

// ── Veri ve kura kurulumu ────────────────────────────────────────────────

/** Dönemin ilk yılının eylülünden `ay` ay önceki ayın 15'i (yaş grupları 30 Eylül'e göre hesaplanır). */
function dogumTarihi(donem: string, ay: number): Date {
  return new Date(Number(donem.slice(0, 4)), 8 - ay, 15);
}

/** Üç dönemin metni: Kura ekranı seçilmemiş dönemi kendisi adrese yazar (okulun eğitim yılından sonraki yıl). */
async function donemMetni(sayfa: Page, donem: Donem): Promise<string> {
  if (varsayilanDonem === '') {
    await gezin(sayfa, '/lottery/draw');
    await expect.poll(() => new URL(sayfa.url()).searchParams.get('period')).toMatch(/^\d{4}-\d{4}$/);
    varsayilanDonem = new URL(sayfa.url()).searchParams.get('period') ?? '';
  }
  const ilkYil = Number(varsayilanDonem.slice(0, 4)) + { onceki: -1, varsayilan: 0, sonraki: 1 }[donem];
  return `${ilkYil}-${ilkYil + 1}`;
}

/** Dönemin iki sınıfı ve `adaylar` kadar (ay olarak yaş) kura başvurusu. */
async function donemVerisi(donem: string, adaylar: number[]): Promise<void> {
  const okul = '(select id from public.organizations)';
  const satirlar = adaylar.map((ay, sira) => {
    const tarih = dogumTarihi(donem, ay);
    const gun = `${tarih.getFullYear()}-${ikiHane(tarih.getMonth() + 1)}-15`;
    return `(${okul}, '${donem}', 'Deneme', 'Aday ${sira + 1}', '${gun}', 'Deneme Veli ${sira + 1}', '555000${1000 + sira}')`;
  });
  await sql(`insert into public.classes (organization_id, name, age_group, capacity, academic_year, shift) values
  (${okul}, 'Kura Bir', '5-6 yaş', 20, '${donem}', 'sabah'),
  (${okul}, 'Kura İki', '4-5 yaş', 20, '${donem}', 'sabah');
insert into public.applications
  (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ${satirlar.join(',\n  ')};`);
}

/** Başvuru sihirbazının dört adımı gerçek arayüzden. */
async function sihirbazdanBasvuru(sayfa: Page, donem: string, ay: number): Promise<void> {
  await gezin(sayfa, `/lottery/applications/yeni?period=${donem}`);
  const alan = icerik(sayfa);
  const adim = (sira: number): Promise<void> =>
    expect(alan.getByRole('heading', { level: 2, name: M.adimlar[sira], exact: true })).toBeVisible();
  const ileri = (): Promise<void> => alan.getByRole('button', { name: M.ileri, exact: true }).click();
  await adim(0);
  await alan.getByLabel(M.adayAdi).fill('Sihirbaz');
  await alan.getByLabel(M.adaySoyadi).fill('Adayı');
  await tarihYaz(sayfa, alan.getByLabel(M.dogumTarihi), dogumTarihi(donem, ay));
  await ileri();
  await adim(1);
  await alan.getByLabel(M.veliAdi).fill('Sihirbaz Velisi');
  await alan.getByLabel(M.veliTelefonu).fill('5550002000');
  await ileri();
  await adim(2);
  await ileri();
  await adim(3);
  await alan.getByRole('button', { name: M.kaydet, exact: true }).click();
  await expect(toast(sayfa, M.basvuruOlustu)).toBeVisible({ timeout: 30_000 });
}

/** Kurayı "Özel Anaokulu" şablonundan iki yaş grubuyla, taslak olarak kurar. */
async function kuraOlustur(sayfa: Page, donem: string): Promise<Kura> {
  const baslik = `${donem} Deneme Kurası`;
  await gezin(sayfa, `/lottery/draw?period=${donem}`);
  await icerik(sayfa).getByRole('button', { name: M.kuraOlustur, exact: true }).click();
  const pencere = sayfa.getByRole('dialog');
  await pencere.getByRole('button', { name: M.sablon }).click();
  const grup = (anahtar: string): Locator =>
    pencere
      .getByText(`Anahtar: ${anahtar}`, { exact: true })
      .locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]');
  for (const anahtar of ['uc_yas', 'iki_yas']) {
    await grup(anahtar).getByRole('button', { name: M.grubuSil, exact: true }).click();
  }
  await pencere.getByLabel(M.baslik).fill(baslik);
  // Kilit, tören saatinin en az 10 dakika sonrası olmasını ister; saat alanı saniye taşımaz, yukarı yuvarlanır.
  const toren = new Date(Math.ceil((Date.now() + 11 * 60_000) / 60_000) * 60_000);
  await tarihYaz(sayfa, pencere.getByLabel(M.torenTarihi), toren);
  await pencere.getByLabel(M.torenSaati).fill(`${ikiHane(toren.getHours())}:${ikiHane(toren.getMinutes())}`);
  for (const [anahtar, sinif] of [
    ['bes_yas', 'Kura Bir'],
    ['dort_yas', 'Kura İki'],
  ]) {
    await grup(anahtar).getByLabel(M.kontenjan).fill('2');
    await grup(anahtar).getByLabel(M.yedekSayisi).fill('1');
    await grup(anahtar).getByRole('checkbox', { name: sinif, exact: true }).check();
  }
  await pencere.getByRole('button', { name: M.olustur, exact: true }).click();
  await expect(toast(sayfa, M.kuraOlustu)).toBeVisible({ timeout: 30_000 });
  await expect(pencere).toBeHidden();
  const kimlik = await sql(`select id from public.lotteries where period = '${donem}';`);
  expect(kimlik).toMatch(/^[0-9a-f-]{36}$/);
  return { kimlik, donem, baslik };
}

/** Taslak kurayı arayüzden doğrular ve kilitler; Kura ekranı açık olmalıdır. */
async function kuraKilitle(sayfa: Page): Promise<void> {
  const pencere = sayfa.getByRole('dialog');
  await icerik(sayfa).getByRole('button', { name: M.dogrula, exact: true }).click();
  await expect(pencere.getByText(M.kilitlemeyeHazir, { exact: true })).toBeVisible({ timeout: 30_000 });
  await pencere.getByText(M.kapat, { exact: true }).click();
  await expect(pencere).toBeHidden();
  await icerik(sayfa).getByRole('button', { name: M.kilitle, exact: true }).click();
  await pencere.getByRole('button', { name: M.evetKilitle, exact: true }).click();
  await expect(toast(sayfa, M.kuraKilitlendi)).toBeVisible({ timeout: 30_000 });
}

/** Tören saatini `dakika` önceye alır ve Kura ekranını yeniden açar. */
async function torenSaatiGeriye(sayfa: Page, kura: Kura, dakika: number): Promise<void> {
  await sql(`update public.lotteries set ceremony_at = now() - interval '${dakika} minutes' where id = '${kura.kimlik}';`);
  await gezin(sayfa, `/lottery/draw?period=${kura.donem}`);
}

/** "Töreni Başlat" penceresini açıp çekimi ister; pencereyi döndürür. */
async function toreniBaslat(sayfa: Page): Promise<Locator> {
  await icerik(sayfa).getByRole('button', { name: M.toreniBaslat, exact: true }).click();
  const pencere = sayfa.getByRole('dialog');
  await pencere.getByRole('button', { name: M.evetBaslat, exact: true }).click();
  return pencere;
}

/** Kuranın `durum|çekim kipi` değeri. */
function kuraDurumu(kura: Kura): Promise<string> {
  return sql(`select status || '|' || coalesce(beacon_mode, '') from public.lotteries where id = '${kura.kimlik}';`);
}

// ── Sahne penceresi ──────────────────────────────────────────────────────

/** Sayfadan Sahne Modu penceresini ayrı pencerede açar (Kura ekranındaki bağlantının biçimiyle). */
async function sahneAc(uygulama: ElectronApplication, sayfa: Page, kura: Kura): Promise<Page> {
  const yeniPencere = uygulama.waitForEvent('window');
  await sayfa.evaluate((adres) => {
    const baglanti = document.createElement('a');
    baglanti.href = adres;
    baglanti.target = '_blank';
    baglanti.rel = 'noreferrer';
    document.body.append(baglanti);
    baglanti.click();
    baglanti.remove();
  }, `${SAHNE_YOLU}${kura.kimlik}`);
  const sahne = await yeniPencere;
  await expect(sahne.getByText(M.dogrulandi, { exact: true })).toBeVisible({ timeout: 30_000 });
  return sahne;
}

/** Törenin ekrandaki adımının başlığı. */
function adimBasligi(sahne: Page): Promise<string> {
  return sahne.locator('#toren p.font-display').first().innerText();
}

/** Töreni baştan oynatır. */
async function bastanOynat(sahne: Page): Promise<void> {
  await sahne.keyboard.press('r');
  await expect(sahne.getByText(M.torenBasliyor, { exact: true })).toBeVisible();
}

/**
 * Playwright her sayfada odak taklidini (`Emulation.setFocusEmulationEnabled`) açar ve sayfa gizlense de "visible"
 * kalır. Taklidi yalnız onu açan iç oturum kapatabilir; genel arayüzde karşılığı yoktur. Playwright yükseltmesinde bu
 * yol değişirse KR-9'un `hidden` beklentisi düşer.
 */
async function odakTaklidiniKapat(sayfa: Page): Promise<void> {
  type IcSayfa = {
    delegate: { _mainFrameSession: { _client: { send(yontem: string, girdi: { enabled: boolean }): Promise<unknown> } } };
  };
  const baglanti = (sayfa as unknown as { _connection: { toImpl(nesne: unknown): IcSayfa } })._connection;
  const { _client } = baglanti.toImpl(sayfa).delegate._mainFrameSession;
  await _client.send('Emulation.setFocusEmulationEnabled', { enabled: false });
}

function sonucBasligi(sahne: Page): Locator {
  return sahne.getByRole('heading', { level: 2, name: M.sonuclar, exact: true });
}

// ── Tutanak ──────────────────────────────────────────────────────────────

/**
 * PDF'in metin satırları. Programlar (`PdfYazici.text`) her satırı tek bir `<glif…> Tj` olarak ve tek yazı tipiyle
 * yazar; glifler yazı tipinin ToUnicode eşlemesiyle (`beginbfchar`) harfe çevrilir.
 */
async function pdfSatirlari(bayt: Uint8Array): Promise<string[]> {
  const belge = await PDFDocument.load(bayt, { updateMetadata: false });
  const harfler = new Map<string, string>();
  const glifSatirlari: string[] = [];
  for (const [, nesne] of belge.context.enumerateIndirectObjects()) {
    if (!(nesne instanceof PDFRawStream) || nesne.dict.get(PDFName.of('Subtype')) === PDFName.of('Image')) continue;
    const metin = Buffer.from(decodePDFRawStream(nesne).decode()).toString('latin1');
    for (const [, blok] of metin.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
      for (const [, glif, kod] of blok.matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) {
        harfler.set(glif.toUpperCase(), Buffer.from(kod, 'hex').swap16().toString('utf16le'));
      }
    }
    for (const [, glifler] of metin.matchAll(/<([0-9a-f]+)>\s*Tj/gi)) glifSatirlari.push(glifler.toUpperCase());
  }
  return glifSatirlari.map((satir) => (satir.match(/.{4}/g) ?? []).map((glif) => harfler.get(glif) ?? '�').join(''));
}

/**
 * Sonuçlar ekranında kurayı onaylar, tutanağı indirir ve metin satırlarını döndürür. Tutanak adresi indirme adı taşır:
 * belge açılmaz, kayıt penceresinde seçilen yola yazılır.
 */
async function onaylaVeTutanakAl(uygulama: ElectronApplication, sayfa: Page): Promise<string[]> {
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  await icerik(sayfa).getByRole('button', { name: M.onayla, exact: true }).click();
  return tutanakIndir(uygulama, sayfa);
}

/** Onaylı kurada "Tutanağı İndir"e basar ve indirilen belgenin metin satırlarını döndürür. */
async function tutanakIndir(uygulama: ElectronApplication, sayfa: Page): Promise<string[]> {
  const yol = path.join(hedef, `${randomUUID()}.pdf`);
  const indir = icerik(sayfa).getByRole('button', { name: M.tutanagiIndir, exact: true });
  await expect(indir).toBeVisible({ timeout: 60_000 });
  await taklitKur(uygulama, { kaydetYolu: yol, mesajKutusuSecimi: 1 });
  await indir.click();
  await expect
    .poll(() => (fs.existsSync(yol) ? fs.readFileSync(yol).subarray(-16).toString('latin1') : ''), { timeout: 30_000 })
    .toContain('%%EOF');
  const { kaydetPencereleri } = await taklitKaydi(uygulama);
  expect(kaydetPencereleri.map((p) => path.extname(p.defaultPath))).toEqual(['.pdf']);
  return pdfSatirlari(fs.readFileSync(yol));
}

function satirSayisi(satirlar: string[], aranan: string): number {
  return satirlar.filter((satir) => satir.includes(aranan)).length;
}

// ── Testler ──────────────────────────────────────────────────────────────

test('KR-11 — bilinmeyen kimlik: Sahne "Kura bulunamadı" çizer, genel hata çizmez', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac();
  await sayfa.goto(`${KOKEN}${SAHNE_YOLU}${UYDURMA_KIMLIK}`);
  await expect(sayfa.getByRole('heading', { level: 1, name: M.bulunamadi, exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(sayfa.getByText(M.genelHata, { exact: true })).toHaveCount(0);
});

test('KR-1 — dış rastgelelikle çekim: başvuru, kura, kilit, Sahne penceresi, tören, sonuç ve tutanak', async () => {
  test.setTimeout(600_000);
  const { sayfa, uygulama } = await ac();
  const donem = await donemMetni(sayfa, 'varsayilan');
  await donemVerisi(donem, [60, 64, 47, 50, 53]);
  await sihirbazdanBasvuru(sayfa, donem, 62);
  const kura = await kuraOlustur(sayfa, donem);
  await kuraKilitle(sayfa);
  await torenSaatiGeriye(sayfa, kura, 1);

  // İki pencerenin ağ istekleri: tarayıcı bağlamının olayı yeni pencereyi de kapsar.
  const istekAdlari: string[] = [];
  uygulama.context().on('request', (istek) => istekAdlari.push(new URL(istek.url()).hostname));

  const yeniPencere = uygulama.waitForEvent('window');
  await icerik(sayfa)
    .getByRole('link', { name: M.sahneModu, exact: true })
    .evaluate((baglanti) => (baglanti as HTMLAnchorElement).click());
  const sahne = await yeniPencere;
  await expect(sahne.getByRole('heading', { level: 1, name: kura.baslik, exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(sahne.getByText(M.taahhut, { exact: true })).toBeVisible();
  expect(new URL(sahne.url()).pathname).toBe(`${SAHNE_YOLU}${kura.kimlik}`);
  expect(uygulama.windows()).toHaveLength(2);
  const oturumVarMi = await sahne.evaluate(async () => {
    const { ilkadim } = window as unknown as { ilkadim: { oturumAl(): Promise<{ access_token?: string } | null> } };
    return Boolean((await ilkadim.oturumAl())?.access_token);
  });
  expect(oturumVarMi).toBe(true);

  await aktariciKur(uygulama, 'tutarli');
  const pencere = await toreniBaslat(sayfa);
  await expect(toast(sayfa, M.cekimTamam)).toBeVisible({ timeout: 30_000 });
  expect(await aktariciSayimi(uygulama)).toEqual(Object.fromEntries(AKTARICI_ADLARI.map((ad) => [ad, 1])));
  expect(await kuraDurumu(kura)).toBe('drawn|drand');

  // Sahne törene kendi yoklamasıyla geçer; tören sürerken sonuç bölümü çizilmez.
  await expect(sahne.getByText(M.dogrulandi, { exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(sahne.locator('#toren p.font-display').first()).toBeVisible();
  await expect(sonucBasligi(sahne)).toHaveCount(0);
  await sahne.keyboard.press('s');
  await expect(sahne.getByText(M.torenTamam, { exact: true })).toBeVisible();
  await expect(sonucBasligi(sahne)).toBeVisible();

  await pencere.getByRole('link', { name: M.sonuclaraGit, exact: true }).click();
  await expect(icerik(sayfa).getByRole('heading', { level: 3, name: M.asilListe, exact: true }).first()).toBeVisible({
    timeout: 30_000,
  });
  await expect(icerik(sayfa).getByRole('heading', { level: 3, name: M.yedekListe, exact: true }).first()).toBeVisible();
  drandTutanagi = await onaylaVeTutanakAl(uygulama, sayfa);

  expect(istekAdlari.length).toBeGreaterThan(0);
  expect(istekAdlari.filter((ad) => (AKTARICI_ADLARI as readonly string[]).includes(ad))).toEqual([]);
  await sahne.close();
});

test('KR-2 — tutanak metni: onaylı durum, yöntem ve aktarıcı imzası yazar, adres ve doğrulama kodu yazmaz', () => {
  // Onaydan sonra indirilen tutanak onaylı durumu yazar (Y7-10 P6: belge indirme anında yeniden üretilir).
  expect(satirSayisi(drandTutanagi, 'Durum: Onaylandı')).toBe(1);
  expect(satirSayisi(drandTutanagi, 'onay bekliyor')).toBe(0);
  expect(satirSayisi(drandTutanagi, 'Yöntem: Drand')).toBe(1);
  expect(satirSayisi(drandTutanagi, 'Beacon imzası')).toBe(1);
  // Uzun satırlar kelime içinden de bölünebilir: yasak metinler birleşik metinde de aranır.
  const birlesik = drandTutanagi.join('');
  for (const yasak of ['http', '/kura/', 'Doğrulama kodu']) {
    expect(satirSayisi(drandTutanagi, yasak), yasak).toBe(0);
    expect(birlesik.includes(yasak), yasak).toBe(false);
  }
});

test('KR-10 — Sonuçlar ekranı, taslak kura: "henüz çekilmedi" boş durumu çizilir, hata ekranı çizilmez', async () => {
  test.setTimeout(300_000);
  const { sayfa } = await ac();
  const donem = await donemMetni(sayfa, 'sonraki');
  await donemVerisi(donem, [60, 62, 64, 47, 50, 53]);
  sonrakiKura = await kuraOlustur(sayfa, donem);
  await gezin(sayfa, `/lottery/results?period=${donem}&kuraId=${sonrakiKura.kimlik}`);
  await expect(icerik(sayfa).getByText(M.cekilmedi, { exact: true })).toBeVisible();
  await expect(icerik(sayfa).getByText(M.sonucHatasi)).toHaveCount(0);
  expect(await kuraDurumu(sonrakiKura)).toBe('draft|');
});

test('KR-4 — tutarsız yanıt: ileti çizilir, çekim yapılmaz, kura kilitli kalır', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await ac();
  const kura = sonrakiKura as Kura;
  await gezin(sayfa, `/lottery/draw?period=${kura.donem}`);
  await kuraKilitle(sayfa);
  await torenSaatiGeriye(sayfa, kura, 1);
  await aktariciKur(uygulama, 'tutarsiz');
  const pencere = await toreniBaslat(sayfa);
  await expect(toast(sayfa, M.tutarsiz)).toBeVisible({ timeout: 10_000 });
  await expect(pencere.getByRole('button', { name: M.yenidenDene, exact: true })).toBeVisible();
  expect(await aktariciSayimi(uygulama)).toEqual(Object.fromEntries(AKTARICI_ADLARI.map((ad) => [ad, 1])));
  expect(await kuraDurumu(kura)).toBe('locked|');
});

test('KR-5 — yanıt vermeyen aktarıcı: 10 saniye içinde ileti çizilir, o sırada ana pencere kullanılabilir', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await ac();
  const kura = sonrakiKura as Kura;
  await gezin(sayfa, `/lottery/draw?period=${kura.donem}`);
  await aktariciKur(uygulama, 'asili');
  const baslangic = Date.now();
  const pencere = await toreniBaslat(sayfa);
  await expect.poll(() => aktariciSayimi(uygulama)).toEqual(Object.fromEntries(AKTARICI_ADLARI.map((ad) => [ad, 1])));
  await pencere.getByRole('button', { name: M.vazgec, exact: true }).click();
  await icerik(sayfa).getByRole('button', { name: M.ertele, exact: true }).click();
  await expect(sayfa.getByRole('dialog').getByRole('heading', { name: M.erteleBaslik, exact: true })).toBeVisible();
  expect(await toast(sayfa, M.erisilemedi).count()).toBe(0); // istek hâlâ sürüyor
  await expect(toast(sayfa, M.erisilemedi)).toBeVisible({ timeout: 10_000 });
  const sureMs = Date.now() - baslangic;
  console.info(`KR5_OLCUM ${JSON.stringify({ sureMs })}`);
  expect(sureMs).toBeLessThan(10_000);
  expect(await kuraDurumu(kura)).toBe('locked|');
});

test('KR-3 — salon yolu: aktarıcılar düşükken çekim reddedilir, 10 dakika sonra salon girişiyle tamamlanır; onaydan sonra yazılan onaylayan tutanağa girer', async () => {
  test.setTimeout(600_000);
  const { sayfa, uygulama } = await ac();
  const kura = sonrakiKura as Kura;
  await gezin(sayfa, `/lottery/draw?period=${kura.donem}`);
  await aktariciKur(uygulama, 'dusuk');
  const ret = await toreniBaslat(sayfa);
  await expect(toast(sayfa, M.erisilemedi)).toBeVisible({ timeout: 10_000 });
  await expect(ret.getByRole('button', { name: M.yenidenDene, exact: true })).toBeVisible();
  await expect(ret.getByText(M.salonBaslik, { exact: true })).toHaveCount(0);
  expect(await kuraDurumu(kura)).toBe('locked|');

  await torenSaatiGeriye(sayfa, kura, 11);
  const pencere = await toreniBaslat(sayfa);
  await expect(pencere.getByText(M.salonBaslik, { exact: true })).toBeVisible({ timeout: 10_000 });
  await pencere.getByLabel(M.salonSayisi, { exact: true }).fill(SALON_SAYISI);
  await pencere.getByRole('combobox', { name: M.salonYontemi, exact: true }).click();
  await sayfa.getByRole('option', { name: M.zar, exact: true }).click();
  await pencere.getByRole('button', { name: M.devamEt, exact: true }).click();
  await expect(toast(sayfa, M.cekimTamam)).toBeVisible({ timeout: 30_000 });
  expect(await kuraDurumu(kura)).toBe('drawn|salon');

  await pencere.getByRole('link', { name: M.sonuclaraGit, exact: true }).click();
  const tutanak = await onaylaVeTutanakAl(uygulama, sayfa);
  expect(satirSayisi(tutanak, 'Durum: Onaylandı')).toBe(1);
  expect(satirSayisi(tutanak, 'onay bekliyor')).toBe(0);
  expect(satirSayisi(tutanak, 'Yöntem: Salon')).toBe(1);
  expect(satirSayisi(tutanak, `Salon entropisi: ${SALON_SAYISI}`)).toBe(1);
  expect(satirSayisi(tutanak, 'Beacon imzası')).toBe(0);

  // Onaydan sonra "Meta Düzenle" ile yazılan onaylayan unvanı, yeniden indirilen tutanağa girer.
  await icerik(sayfa).getByRole('button', { name: M.metaDuzenle, exact: true }).click();
  const diyalog = sayfa.getByRole('dialog');
  await diyalog.getByLabel(M.onaylayanUnvani, { exact: true }).fill(ONAYLAYAN_UNVANI);
  await diyalog.getByRole('button', { name: M.kaydet, exact: true }).click();
  await expect(toast(sayfa, M.metaKaydedildi)).toBeVisible({ timeout: 30_000 });
  const sonTutanak = await tutanakIndir(uygulama, sayfa);
  expect(satirSayisi(sonTutanak, `Onaylayan (unvan): ${ONAYLAYAN_UNVANI}`)).toBe(1);
  expect(satirSayisi(sonTutanak, 'Durum: Onaylandı')).toBe(1);
});

test('KR-8 — tören sırasında etkinlik: oynarken ana sürece bildirilir, oynamazken bildirilmez', async () => {
  test.setTimeout(600_000);
  const { sayfa, uygulama } = await ac();
  const donem = await donemMetni(sayfa, 'onceki');
  await donemVerisi(donem, [60, 62, 64, 47, 50, 53]);
  oynayanKura = await kuraOlustur(sayfa, donem);
  await kuraKilitle(sayfa);
  await torenSaatiGeriye(sayfa, oynayanKura, 1);
  await aktariciKur(uygulama, 'tutarli');
  await toreniBaslat(sayfa);
  await expect(toast(sayfa, M.cekimTamam)).toBeVisible({ timeout: 30_000 });
  const sahne = await sahneAc(uygulama, sayfa, oynayanKura);

  // Bilgisayarın faresi pencerelerin üstünden geçerse sayımı bozar: pencereler fareyi almaz.
  await uygulama.evaluate(({ BrowserWindow, ipcMain }) => {
    for (const pencere of BrowserWindow.getAllWindows()) pencere.setIgnoreMouseEvents(true);
    const kuresel = globalThis as unknown as { __etkinlikSayisi: number };
    kuresel.__etkinlikSayisi = 0;
    ipcMain.on('ilkadim:etkinlik', () => {
      kuresel.__etkinlikSayisi += 1;
    });
  });
  /** Tuş basışı da etkinliktir ve 5 sn'de bir seyreltilir: sayaç tuştan 6 sn sonra sıfırlanır, 40 sn sayılır. */
  const girdisizSay = async (): Promise<number> => {
    await bekle(6_000);
    await uygulama.evaluate(() => {
      (globalThis as unknown as { __etkinlikSayisi: number }).__etkinlikSayisi = 0;
    });
    await bekle(40_000);
    return uygulama.evaluate(() => (globalThis as unknown as { __etkinlikSayisi: number }).__etkinlikSayisi);
  };

  await bastanOynat(sahne);
  const oynarken = await girdisizSay();
  await expect(sahne.getByText(M.torenTamam, { exact: true })).toHaveCount(0); // tören süre boyunca sürdü
  await sahne.keyboard.press('s');
  await expect(sahne.getByText(M.torenTamam, { exact: true })).toBeVisible();
  const oynamazken = await girdisizSay();
  console.info(`KR8_OLCUM ${JSON.stringify({ oynarken, oynamazken })}`);
  expect(oynarken).toBeGreaterThanOrEqual(1);
  expect(oynamazken).toBe(0);

  await uygulama.evaluate(({ BrowserWindow }) => {
    for (const pencere of BrowserWindow.getAllWindows()) pencere.setIgnoreMouseEvents(false);
  });
  await sahne.close();
});

test('KR-9 — görünürlük ölçümü (G12): gizlenip gösterilen Sahne yerinde kalır, tören sonuca ulaşır', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await ac();
  const sahne = await sahneAc(uygulama, sayfa, oynayanKura as Kura);
  const adres = sahne.url();
  const pencere = await uygulama.browserWindow(sahne);
  const olc = async (): Promise<{ gorunurluk: string; adim: string }> => ({
    gorunurluk: await sahne.evaluate(() => document.visibilityState),
    adim: await adimBasligi(sahne),
  });

  const baslangic = Date.now();
  await bastanOynat(sahne);
  await odakTaklidiniKapat(sahne);
  await bekle(18_500); // tören girişinin (20 sn) sonuna yakın: adım, pencere gizliyken değişir
  const once = await olc();
  await pencere.evaluate((p) => p.hide());
  await bekle(3_000);
  const gizliyken = await olc();
  await pencere.evaluate((p) => p.show());
  await bekle(500);
  const sonra = await olc();

  expect(sahne.url()).toBe(adres);
  await expect.poll(() => adimBasligi(sahne), { timeout: 10_000 }).not.toBe(sonra.adim); // tören ilerliyor
  await expect(sahne.getByText(M.torenTamam, { exact: true })).toBeVisible({ timeout: 180_000 });
  console.info(`GORUNURLUK_OLCUM ${JSON.stringify({ once, gizliyken, sonra, torenMs: Date.now() - baslangic })}`);
  expect([once, gizliyken, sonra].map((o) => o.gorunurluk)).toEqual(['visible', 'hidden', 'visible']);
  await expect(sonucBasligi(sahne)).toBeVisible();
  expect(sahne.url()).toBe(adres);
  await sahne.close();
});

test('KR-6 — F11: Sahne tam ekran olur, Esc çıkarır; ana pencerede F11 bir şey yapmaz', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await ac();
  const sahne = await sahneAc(uygulama, sayfa, oynayanKura as Kura);
  const sahnePenceresi = await uygulama.browserWindow(sahne);
  const anaPencere = await uygulama.browserWindow(sayfa);
  type Pencere = typeof anaPencere;
  const tamEkranMi = (pencere: Pencere): Promise<boolean> => pencere.evaluate((p) => p.isFullScreen());
  // Playwright'ın tuşu (`keyboard.press`) `before-input-event`e uğramaz; tuş ana süreçten basılır. Dönen değer, tuşun
  // pencerenin `before-input-event` olayına ulaştığıdır.
  const tusBas = (pencere: Pencere, keyCode: string): Promise<boolean> =>
    pencere.evaluate(
      (p, tus) =>
        new Promise<boolean>((coz) => {
          p.webContents.once('before-input-event', () => coz(true));
          setTimeout(() => coz(false), 2_000);
          p.webContents.sendInputEvent({ type: 'keyDown', keyCode: tus });
          p.webContents.sendInputEvent({ type: 'keyUp', keyCode: tus });
        }),
      keyCode,
    );

  expect(await tusBas(sahnePenceresi, 'F11')).toBe(true);
  await expect.poll(() => tamEkranMi(sahnePenceresi)).toBe(true);
  expect(await tusBas(sahnePenceresi, 'Escape')).toBe(true);
  await expect.poll(() => tamEkranMi(sahnePenceresi)).toBe(false);

  expect(await tusBas(anaPencere, 'F11')).toBe(true);
  await bekle(1_500);
  expect(await tamEkranMi(anaPencere)).toBe(false);
  await sahne.close();
});

test('KR-7 (a) — Sahne açıkken kilitlenince Sahne kapanır, ana pencere kilit ekranındadır', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama } = await ac();
  const sahne = await sahneAc(uygulama, sayfa, oynayanKura as Kura);
  const kapandi = sahne.waitForEvent('close', { timeout: 30_000 });
  await sayfa.evaluate(() => {
    void (window as unknown as { ilkadim: { kilitle(): Promise<void> } }).ilkadim.kilitle();
  });
  await kapandi;
  await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 30_000 });
  expect(await uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
  await kapat();
});

/** Uygulamayı boş günlükle açar, Sahne'yi açar; `islem`den sonra çıkış kodunu ve günlük sayımlarını döndürür. */
async function cikisiOlc(
  islem: (uygulama: ElectronApplication, sayfa: Page) => Promise<void>,
): Promise<{ cikisKodu: number | null; arkaUcDurdu: number; hata: number; yarimGezinti: number }> {
  await kapat();
  await fs.promises.rm(path.join(kok, 'gunluk'), { recursive: true, force: true });
  const { sayfa, uygulama } = await ac();
  await sahneAc(uygulama, sayfa, oynayanKura as Kura);
  const surec = uygulama.process();
  const cikis = new Promise<number | null>((coz) => surec.once('exit', (kod) => coz(kod)));
  await islem(uygulama, sayfa);
  const cikisKodu = await Promise.race([cikis, bekle(30_000).then(() => null)]);
  const olaylar = fs
    .readFileSync(path.join(kok, 'gunluk', 'ilkadim.log'), 'utf8')
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as { d: string; o: string });
  await kapat();
  return {
    cikisKodu,
    arkaUcDurdu: olaylar.filter((s) => s.o === 'arka-uc-durdu').length,
    hata: olaylar.filter((s) => s.d === 'hata').length,
    yarimGezinti: olaylar.filter((s) => s.o === 'kilit-gezinti').length,
  };
}

test('KR-7 (b) — ana pencere kapanınca Sahne de kapanır ve süreç çıkar', async () => {
  test.setTimeout(300_000);
  const olcum = await cikisiOlc(async (uygulama, sayfa) => {
    const anaPencere = await uygulama.browserWindow(sayfa);
    await anaPencere.evaluate((pencere) => pencere.close()).catch(() => undefined);
  });
  expect(olcum).toEqual({ cikisKodu: 0, arkaUcDurdu: 1, hata: 0, yarimGezinti: 0 });
});

// Kilit, kilit ekranına geçişi (`loadURL`) beklerken ana pencere kapanır. Kilit ana süreçte, Windows'un oturum
// kilidi olayıyla başlatılır. Kapanış ya `an` ms sonra ya da geçişin adı verilen olayında gelir: sabit süre yarışı ancak
// rastgele, olay hemen her koşuda yakalar. Yakalandığı ölçüm satırında `yarimGezinti: 1` ile görünür
// (`kilit-gezinti` uyarısı: geçiş yarıda kaldı); yükleme kapanıştan önce bitebildiği için iddia edilmez.
for (const an of [0, 5, 20, 'did-navigate', 'dom-ready'] as const) {
  const etiket = typeof an === 'number' ? `${an} ms` : an;
  test(`KR-7 (c) — kilit ile ana pencerenin kapanışı aynı ana denk gelir (${etiket}): süreç temiz çıkar`, async () => {
    test.setTimeout(300_000);
    const olcum = await cikisiOlc(async (uygulama, sayfa) => {
      const anaPencere = await uygulama.browserWindow(sayfa);
      const kimlik = await anaPencere.evaluate((pencere) => pencere.id);
      await uygulama
        .evaluate(
          ({ BrowserWindow, powerMonitor }, g) => {
            const pencere = BrowserWindow.fromId(g.kimlik);
            const { an } = g;
            if (an === 'did-navigate') pencere?.webContents.once(an, () => pencere.close());
            if (an === 'dom-ready') pencere?.webContents.once(an, () => pencere.close());
            powerMonitor.emit('lock-screen');
            if (an === 0) pencere?.close();
            else if (typeof an === 'number') setTimeout(() => pencere?.close(), an);
          },
          { kimlik, an },
        )
        .catch(() => undefined);
    });
    console.info(`KR7C_OLCUM ${JSON.stringify({ an, ...olcum })}`);
    expect(olcum).toMatchObject({ cikisKodu: 0, arkaUcDurdu: 1, hata: 0 });
  });
}
