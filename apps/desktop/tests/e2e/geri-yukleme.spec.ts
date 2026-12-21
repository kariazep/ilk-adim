// Geri yükleme sihirbazı pencere testleri (Y8-4 kartı P4, GP-1 – GP-11). Her test kendi geçici ASCII kökünü şablondan
// kopyalar; yedek klasörü de testin kendi geçici klasörüdür (gerçek Google Drive klasörüne yazılmaz). Yalnız GP-1'in iki
// kökünü GP-2, GP-1 ile GP-8'in köklerini GP-11 sürdürür. Kökler dosyanın sonunda silinir.
//
// Şablon (yardimci/sablon.ts): `tohumlu` kökün parolası `TEST_PAROLASI`dır, klasör adımı geçilmiştir ve bir "elle" yedeği
// vardır; `bos` kökte okul yoktur. İki şablonun kurulum kimliği farklıdır ("başka kurulum" uyarısı bununla ölçülür).
// Windows'un dosya ve klasör pencereleri `taklitKur` ile yanıtlanır (`klasorYolu`); gerçek pencere açılmaz.
//
// Takas (GP-5, GP-7): ana sürecin `fs.promises.rename`i testin kendi `evaluate` çağrısında, yalnız verilen öğenin
// `geri-yukleme\yeni`den köke taşınması için sarılır (`takasiSar`); ürün kodunda bunun için bir yüzey yoktur. Sarmalın
// araya girdiği `takasIzi` ile ölçülür, girmediyse test düşer.
//
// Engel (GP-4): `<kök>\yedekler` klasörü kenara adlandırılır ve yerine aynı adda bir dosya konur; `finally`de kaldırılır.
//
// Kurtarma anahtarı, parola, klasör ve dosya yolları test çıktısına yazılmaz; günlükte olmadıkları ölçülür.
import { test, expect, type ElectronApplication, type Page } from '@playwright/test';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ANA_MESAJLAR } from '../../src/mesajlar/ana.ts';
import { gezin, icerik, restOku, toast } from './yardimci/ekran.ts';
import { sqlKos } from './yardimci/sql.ts';
import {
  KILIT_METIN,
  SIHIRBAZ_BASLIGI,
  TEST_PAROLASI,
  YEDEK_METIN,
  betiktenTikla,
  dosyaSec,
  kilidiAc,
  kilitBasligi,
  klasorAdiminiGec,
  kokSurecleri,
  kokuTemizle,
  kumeSurecleri,
  parolaBelirle,
  pdfUret,
  sablonYolu,
  sablonuKopyala,
  sihirbaziDoldur,
  taklitKaydi,
  taklitKur,
  uygulamayiAc,
  type AcikUygulama,
  type SablonAdi,
} from './yardimci/uygulama.ts';

const KAPI_ADRESI = 'app://ilkadim/acilis.html';
const YEDEK_SAYFASI = '/settings/okul/yedekleme';
const YEDEK_KALIBI = /^ILKADIM-\d{4}-\d{2}-\d{2}-\d{6}-[a-z-]+\.ilkyedek$/;
const KENAR_KALIBI = /^\d{4}-\d{2}-\d{2}-\d{6}$/;
const YENI_PAROLA = 'e2e-Yeni-Parola-8';
const GERI_YUKLEME_SURESI_MS = 240_000;
// supabase/seed.sql `insert into children` satır sayısı (tohumlu şablon).
const TOHUM_OGRENCI_SAYISI = 3;
const SAGLIK_TURLERI = ['asi-karti', 'ram-heyet-raporu'];
const ILK_OGRENCI = { ad: 'Deniz', soyad: 'Arslan' };
const ACIL_OGRENCI = { ad: 'Ece', soyad: 'Toprak' };

// Metinler apps/web ile birebir: MASAUSTU_METIN.geriYukleme, .kopyaKapatma, .acilisHatasi, .kurtarmaYenileme
// (features/masaustu/messages.ts) ve DOCUMENTS_METIN (features/documents/messages.ts).
const M = {
  dugme: 'Yedekten geri yükle', // geriYukleme.dugme
  kurulumDugmesi: 'Elimde yedek var', // geriYukleme.kurulumDugmesi
  nedenler: {
    elle: 'Elle alındı',
    kopyaKapat: 'Kopya kapatılırken alındı',
    geriYukleme: 'Geri yüklemeden önce alındı',
  }, // geriYukleme.nedenler
  hatalar: {
    guvenlikYedegi: 'Önce bu bilgisayardaki verilerin yedeği alınmalıydı ama alınamadı. Bu yüzden geri yükleme başlatılmadı.',
    anahtarYanlis: 'Parola ya da kurtarma anahtarı yanlış. Yedeğin alındığı gün geçerli olanı girin.',
    bozuk: 'Bu dosya bozuk ya da bir İLK ADIM yedeği değil. Başka bir yedek seçin.',
  }, // geriYukleme.hatalar
  sec: {
    baslik: 'Yedekten geri yükle',
    baslikKurulum: 'Yedekten kur',
    listeEtiketi: 'Yedekler',
    bosBaslik: 'Bu bilgisayarda yedek yok',
    devam: 'Devam',
    baskaDosya: 'Başka dosya seç',
  }, // geriYukleme.sec
  anahtar: {
    baslik: 'Yedeğin parolasını girin',
    kurtarma: 'Kurtarma anahtarı',
    parolaAlani: 'Yedeğin alındığı günkü parola',
    kurtarmaAlani: 'Yedeğin alındığı günkü kurtarma anahtarı',
    devam: 'Yedeği aç',
  }, // geriYukleme.anahtar
  ozet: {
    baslik: 'Geri yüklemeden önce okuyun',
    baslikKurulum: 'Kurmadan önce okuyun',
    silinecek:
      /^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2} ile \d{2}\.\d{2}\.\d{4} \d{2}:\d{2} arasında girilen kayıtlar \(1 saatten az\) silinecek\.$/,
    okunamadi:
      'Bu bilgisayardaki son değişikliğin ne zaman yapıldığı okunamadı. Yedeğin tarihinden sonra girilen kayıtlar varsa silinecek.',
    okulYok: 'Bu bilgisayarda henüz okul kaydı yok. Silinecek bir şey yok.',
    baskaKurulum:
      'Bu yedek başka bir kurulumda alınmış. O kopya kullanılırken bu bilgisayarda yaptığınız değişiklikler yedekte yoktur.',
    parolaAyni: 'Uygulama parolanız ve kurtarma anahtarınız değişmez.',
    parolaDegisir: 'Yedeğin alındığı günkü uygulama parolası ve kurtarma anahtarı geçerli olur.',
    geriYukle: 'Geri yükle',
    kur: 'Kur',
  }, // geriYukleme.ozet
  ilerlemeBasligi: 'Yedek geri yükleniyor', // geriYukleme.ilerleme.baslik
  sonuc: {
    tamam: 'Geri yükleme tamamlandı',
    parolaAyni: 'Uygulama parolanız ve kurtarma anahtarınız değişmedi.',
    parolaDegisti: 'Artık yedeğin alındığı günkü uygulama parolası ve kurtarma anahtarı geçerli.',
    hata: 'Yedek geri yüklenemedi',
    devam: 'Devam',
  }, // geriYukleme.sonuc
  onceki: { dugme: 'Önceki verilere dön', onayBaslik: 'Önceki verilere dönülsün mü?' }, // geriYukleme.onceki
  kopya: {
    dugme: 'Yedek al ve bu kopyayı kapat', // kopyaKapatma.kart.dugme
    onayBaslik: 'Bu kopya kapatılsın mı?', // kopyaKapatma.kart.onayBaslik
    onayla: 'Yedek al ve kapat', // kopyaKapatma.kart.onayla
    kapaliBaslik: 'Bu kopya kapatıldı', // kopyaKapatma.kapali.baslik
  },
  simdiYedekle: 'Şimdi yedekle', // yedek.sayfa.simdiYedekle
  alindi: 'Yedek alındı ve yedek klasörüne kopyalandı.', // yedek.sayfa.alindi
  klasorSecildi: 'Yedek klasörü seçildi.', // yedek.klasorSonuc.secildi
  acilisHatasi: {
    baslik: 'İLK ADIM açılamadı', // acilisHatasi.baslik
    veritabani: 'Veritabanı başlatılamadı. Bilgisayarı yeniden başlatıp uygulamayı tekrar açın.', // acilisHatasi.nedenler.veritabani
    sirlar:
      'Uygulamanın güvenlik anahtarları okunamadı. Uygulama bu bilgisayarda başka bir Windows kullanıcısıyla kurulmuş olabilir.', // acilisHatasi.nedenler.sirlar
  },
  yenileme: {
    dugme: 'Kurtarma anahtarını yenile', // kurtarmaYenileme.dugme
    parola: 'Uygulama parolası', // kurtarmaYenileme.parola
    olustur: 'Yeni anahtar oluştur', // kurtarmaYenileme.olustur
    yenilendi: 'Kurtarma anahtarı yenilendi.', // kurtarmaYenileme.yenilendi
  },
  evrak: {
    ac: (isim: string) => `${isim} için evrak ayrıntılarını aç`,
    yuklendi: 'Dosya yüklendi.',
    goruntule: 'Görüntüle',
  },
} as const;

type Kayit = { z: string; d: string; o: string; a?: Record<string, unknown> };
type TakasKuresel = { __ilkadimTakas?: string[] };

const kokler: string[] = [];
let acik: AcikUygulama | undefined;

// GP-1'in kökleri (A okul bilgisayarı, B acil durum bilgisayarı) GP-2 ve GP-11'de, GP-8'in kökü GP-11'de sürer.
const tur = { a: '', b: '' };
const eskiYedek = { kok: '', anahtarlar: [] as string[] };

test.describe.configure({ mode: 'serial' });

test.afterEach(async () => {
  await kapat();
});

test.afterAll(async () => {
  for (const kok of kokler) {
    // Zorla sonlandırılan geri yüklemenin kurduğu küme yan köktedir.
    kokuTemizle(path.join(kok, 'geri-yukleme', 'yeni'));
    kokuTemizle(kok);
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
});

// --- kök, klasör ve süreç -----------------------------------------------------------------------------------------

async function geciciKlasor(onek: string): Promise<string> {
  const yol = await fs.promises.mkdtemp(path.join(os.tmpdir(), onek));
  kokler.push(yol);
  return yol;
}

async function kokKur(sablon: SablonAdi): Promise<string> {
  const kok = await geciciKlasor('ilkadim-e2e-geri-');
  await fs.promises.rm(kok, { recursive: true, force: true });
  await sablonuKopyala(kok, sablon);
  return kok;
}

async function kapat(): Promise<void> {
  if (acik === undefined) return;
  const a = acik;
  acik = undefined;
  await taklitKur(a.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
  await a.kapat();
}

async function ac(kok: string, kilit: 'ac' | 'birak' = 'ac'): Promise<{ uygulama: ElectronApplication; sayfa: Page }> {
  await kapat();
  acik = await uygulamayiAc({ veriKoku: kok, kilit });
  await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  return { uygulama: acik.uygulama, sayfa: acik.sayfa };
}

function sql(metin: string): Promise<string> {
  if (acik === undefined) throw new Error('uygulama açık değil');
  return sqlKos(acik.uygulama, acik.veriKoku, metin);
}

/** Yedekten sonra eklenen kayıt: tohumdaki ilk sınıfın eşi. */
const SINIF_EKLE = `insert into public.classes (organization_id, name, academic_year, location_id)
  select organization_id, 'Sonraki Sınıf', academic_year, location_id from public.classes order by created_at limit 1;`;
const sonrakiSinif = (): Promise<string> => sql(`select count(*) from public.classes where name = 'Sonraki Sınıf';`);
const ogrenciSayisi = (): Promise<string> => sql('select count(*) from public.children;');
const geriYuklemeKayitlari = (): Promise<string> =>
  sql(`select count(*) from public.audit_log where action = 'backup.restored';`);

async function ogrenciEkle(o: { ad: string; soyad: string }): Promise<void> {
  await sql(`insert into public.children (organization_id, class_id, first_name, last_name, birth_date, gender)
    select organization_id, class_id, '${o.ad}', '${o.soyad}', '2022-05-10', 'female'
    from public.children where first_name = 'Elif' and last_name = 'Demir';`);
}

const ogrenciVarMi = (o: { ad: string; soyad: string }): Promise<string> =>
  sql(`select count(*) from public.children where first_name = '${o.ad}' and last_name = '${o.soyad}';`);

async function cikisiBekle(uygulama: ElectronApplication, ms: number): Promise<number | null> {
  const surec = uygulama.process();
  if (surec.exitCode !== null) return surec.exitCode;
  const cikis = new Promise<number | null>((coz) => surec.once('exit', (kod) => coz(kod)));
  return Promise.race([cikis, new Promise<null>((coz) => setTimeout(() => coz(null), ms))]);
}

/** Ana pencere kullanıcının çarpıya basması gibi kapatılır (Playwright `close()` değil). */
async function pencereyiKapat(uygulama: ElectronApplication): Promise<void> {
  await uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close()).catch(() => undefined);
}

/**
 * Electron ana sürecini zorla sonlandırır (elektrik kesintisi gibi: kapanış işleri koşmaz). Yalnız ana süreç öldürülür;
 * başlattığı sunucular kalabilir, onları sonraki açılış toplar.
 */
async function zorlaSonlandir(uygulama: ElectronApplication): Promise<void> {
  const surec = uygulama.process();
  const pid = await uygulama.evaluate(() => process.pid);
  const bitti = new Promise<void>((coz) => surec.once('exit', () => coz()));
  process.kill(pid, 'SIGKILL');
  await bitti;
  await kapat();
}

// --- günlük -------------------------------------------------------------------------------------------------------

function gunlukMetni(kok: string): string {
  const dosya = path.join(kok, 'gunluk', 'ilkadim.log');
  return fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
}

function olaylar(kok: string, olay: string): Kayit[] {
  return gunlukMetni(kok)
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit)
    .filter((s) => s.o === olay);
}

const durumlar = (kok: string, olay: string): unknown[] => olaylar(kok, olay).map((s) => s.a?.durum);

/** Kurtarma anahtarının yazılabileceği biçimler. */
const anahtarBicimleri = (anahtar: string): string[] => {
  const duz = anahtar.replaceAll('-', '');
  return [anahtar, duz, anahtar.toLowerCase(), duz.toLowerCase()];
};

/** Metinde kök ya da klasör adı, Windows yolu, yedek dosyası adı, parola, belirteç ve kurtarma anahtarı geçmez. */
function metinTemizMi(yer: string, metin: string, anahtarlar: readonly string[] = []): void {
  const yasaklar = ['ilkadim-e2e-', 'ILKADIM-', '.ilkyedek', 'eyJ', TEST_PAROLASI, YENI_PAROLA];
  for (const yasak of [...yasaklar, ...anahtarlar.flatMap(anahtarBicimleri)]) {
    expect(metin.includes(yasak), `${yer}: yasak değer`).toBe(false);
  }
  expect(/\b[A-Za-z]:\\\\?[A-Za-z]/.test(metin), `${yer}: Windows yolu`).toBe(false);
}

const gunlukTemizMi = (kok: string, anahtarlar: readonly string[] = []): void =>
  metinTemizMi('günlük', gunlukMetni(kok), anahtarlar);

// --- disk ---------------------------------------------------------------------------------------------------------

function yedekler(dizin: string): string[] {
  if (!fs.existsSync(dizin) || !fs.statSync(dizin).isDirectory()) return [];
  return fs.readdirSync(dizin).filter((ad) => YEDEK_KALIBI.test(ad)).sort();
}

const yerelYedekler = (kok: string, neden?: string): string[] =>
  yedekler(path.join(kok, 'yedekler')).filter((ad) => neden === undefined || ad.endsWith(`-${neden}.ilkyedek`));

const yanKok = (kok: string): string => path.join(kok, 'geri-yukleme', 'yeni');
const hazirIsareti = (kok: string): string => path.join(kok, 'geri-yukleme', 'hazir.json');

/** Geri yükleme klasörü (yeni, eski ve işaret) açılıştan sonra bütünüyle kalkar. */
async function geriYuklemeKlasoruKalkti(kok: string): Promise<void> {
  expect(fs.existsSync(yanKok(kok)), 'yeni klasörü').toBe(false);
  await expect.poll(() => fs.existsSync(path.join(kok, 'geri-yukleme')), { timeout: 60_000 }).toBe(false);
}

function kenaraAlinanlar(kok: string): string[] {
  const dizin = path.join(kok, 'kenara-alinan');
  return fs.existsSync(dizin) ? fs.readdirSync(dizin) : [];
}

/** `<kök>\yedekler` kenara alınır, yerine aynı adda dosya konur; dönen işlev engeli kaldırır. */
async function yedeklerEngelle(kok: string): Promise<() => Promise<void>> {
  const dizin = path.join(kok, 'yedekler');
  const kenar = path.join(kok, 'yedekler-kenar');
  await fs.promises.rename(dizin, kenar);
  await fs.promises.writeFile(dizin, 'engel');
  return async () => {
    await fs.promises.rm(dizin, { force: true });
    await fs.promises.rename(kenar, dizin);
  };
}

/** Dosya deposuna kaydı olmayan büyük dosyalar (güvenlik yedeğini yavaşlatır). */
async function buyukDosyalarKoy(kok: string, adet: number, bayt: number): Promise<void> {
  for (let i = 0; i < adet; i += 1) {
    const kimlik = crypto.randomUUID();
    const dizin = path.join(kok, 'dosyalar', 'documents', kimlik.slice(0, 2));
    await fs.promises.mkdir(dizin, { recursive: true });
    await fs.promises.writeFile(path.join(dizin, kimlik), crypto.randomBytes(bayt));
  }
}

/**
 * Verilen öğenin `geri-yukleme\yeni`den köke taşınmasını sarar: `as` taşımayı hiç bitirmez (takas ortada kalır), `boz`
 * taşır ve taşınan dosyanın içeriğini bozar. Öbür yeniden adlandırmalar olduğu gibi geçer.
 */
async function takasiSar(uygulama: ElectronApplication, kok: string, oge: string, kip: 'as' | 'boz'): Promise<void> {
  await uygulama.evaluate(
    (_electron, g) => {
      const dosyaSistemi = process.getBuiltinModule('node:fs').promises as {
        rename: (eski: string, yeni: string) => Promise<void>;
        writeFile: (dosya: string, veri: string) => Promise<void>;
      };
      const iz: string[] = [];
      (globalThis as unknown as TakasKuresel).__ilkadimTakas = iz;
      const gercek = dosyaSistemi.rename;
      dosyaSistemi.rename = async (eski, yeni) => {
        if (eski !== g.kaynak || yeni !== g.hedef) return gercek(eski, yeni);
        iz.push('girdi');
        if (g.kip === 'as') return new Promise<void>(() => undefined);
        await gercek(eski, yeni);
        await dosyaSistemi.writeFile(g.hedef, 'bozuk-sir-dosyasi');
        iz.push('bozuldu');
      };
    },
    { kaynak: path.join(yanKok(kok), oge), hedef: path.join(kok, oge), kip },
  );
}

const takasIzi = (uygulama: ElectronApplication): Promise<string[]> =>
  uygulama.evaluate(() => (globalThis as unknown as TakasKuresel).__ilkadimTakas ?? []);

// --- köprü --------------------------------------------------------------------------------------------------------

/** Sayfadaki `window.ilkadim` köprüsünün bir yöntemini çağırır. */
async function kopru<T>(sayfa: Page, ad: string, arguman?: unknown): Promise<T> {
  return sayfa.evaluate(
    (i) => (window as unknown as { ilkadim: Record<string, (a?: unknown) => Promise<unknown>> }).ilkadim[i.ad](i.arguman),
    { ad, arguman },
  ) as Promise<T>;
}

const acilisDurumu = (sayfa: Page): Promise<{ asama: string }> => kopru(sayfa, 'acilisDurumu');

async function elleYedekAl(sayfa: Page): Promise<void> {
  expect(await kopru(sayfa, 'yedekAl')).toEqual({ tamam: true, kopya: 'klasor-secilmedi' });
}

async function parolaYanlis(sayfa: Page, parola: string): Promise<void> {
  expect(await kopru(sayfa, 'kilidiAc', parola)).toMatchObject({ tamam: false, hata: 'yanlis' });
}

// --- ekran --------------------------------------------------------------------------------------------------------

function kapiBasligi(sayfa: Page, ad: string) {
  return sayfa.getByRole('heading', { level: 1, name: ad, exact: true });
}

const uyari = (sayfa: Page, metin: string) => sayfa.getByRole('alert').filter({ hasText: metin });
const dugme = (sayfa: Page, ad: string) => sayfa.getByRole('button', { name: ad, exact: true });
/** Yedek listesinde nedeni verilen yedek (en yenisi üsttedir). */
const yedekSecenegi = (sayfa: Page, neden: string) =>
  sayfa.getByRole('radiogroup', { name: M.sec.listeEtiketi, exact: true }).getByRole('radio', { name: neden }).first();

/** Ayarlar → Okul → Yedekleme'deki karttan sihirbaz açılır. */
async function ayardanSihirbaza(sayfa: Page): Promise<void> {
  await gezin(sayfa, YEDEK_SAYFASI);
  const kart = icerik(sayfa).locator('#ayar-geri-yukleme').getByRole('button', { name: M.dugme, exact: true });
  await expect(kart).toBeVisible({ timeout: 30_000 });
  await kart.evaluate((d) => (d as HTMLButtonElement).click());
  await expect(kapiBasligi(sayfa, M.sec.baslik)).toBeVisible({ timeout: 60_000 });
}

/** Listeden yedek seçilir ve sınanır. */
async function listedenSec(sayfa: Page, neden: string): Promise<void> {
  const secenek = yedekSecenegi(sayfa, neden);
  await secenek.click({ timeout: 30_000 });
  await expect(secenek).toBeChecked();
  await dugme(sayfa, M.sec.devam).click();
}

/** "Başka dosya seç": Windows'un penceresi verilen dosyayla yanıtlanır; seçilen dosya hemen sınanır. */
async function dosyadanSec(uygulama: ElectronApplication, sayfa: Page, dosya: string): Promise<void> {
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1, klasorYolu: dosya });
  await dugme(sayfa, M.sec.baskaDosya).click();
}

async function parolaylaAc(sayfa: Page, parola: string): Promise<void> {
  await expect(kapiBasligi(sayfa, M.anahtar.baslik)).toBeVisible({ timeout: 60_000 });
  await sayfa.getByLabel(M.anahtar.parolaAlani, { exact: true }).fill(parola);
  await dugme(sayfa, M.anahtar.devam).click();
}

async function ozetBekle(sayfa: Page, baslik: string = M.ozet.baslik): Promise<void> {
  await expect(kapiBasligi(sayfa, baslik)).toBeVisible({ timeout: 60_000 });
}

/** Özet ekranından geri yükler, sonuç ekranını bekler; "Devam"dan sonra program kilitlidir. */
async function geriYukle(sayfa: Page, parolaMetni: string, dugmeAdi: string = M.ozet.geriYukle): Promise<void> {
  await dugme(sayfa, dugmeAdi).click();
  await expect(kapiBasligi(sayfa, M.sonuc.tamam)).toBeVisible({ timeout: GERI_YUKLEME_SURESI_MS });
  await expect(sayfa.getByText(parolaMetni, { exact: true })).toBeVisible();
  await dugme(sayfa, M.sonuc.devam).click();
  await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 60_000 });
}

/** Öğrenciye dosyası yüklenebilen ilk evrak türünün adı ve kimliği (sağlık türleri dışında). */
async function evrakTuru(sayfa: Page): Promise<{ doc_type: string; etiket: string }> {
  const turler = await restOku<{ doc_type: string; etiket: string; dosya_izinli: boolean; aktif: boolean }>(
    sayfa,
    'document_catalog?select=doc_type,etiket,dosya_izinli,aktif,sira&order=sira',
  );
  const bulunan = turler.find((t) => t.aktif && t.dosya_izinli && !SAGLIK_TURLERI.includes(t.doc_type));
  if (bulunan === undefined) throw new Error('dosya yüklenebilen evrak türü yok');
  return bulunan;
}

async function evrakAyrintisi(sayfa: Page, o: { ad: string; soyad: string }): Promise<{ doc_type: string; etiket: string }> {
  const evrak = await evrakTuru(sayfa);
  await gezin(sayfa, '/documents');
  await icerik(sayfa)
    .getByRole('button', { name: M.evrak.ac(`${o.ad} ${o.soyad}`), exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await expect(icerik(sayfa).getByTestId(`evrak-widget-${evrak.doc_type}`)).toBeVisible({ timeout: 30_000 });
  return evrak;
}

/** Öğrenciye arayüzden bir PDF belgesi yüklenir. */
async function belgeYukle(sayfa: Page, o: { ad: string; soyad: string }, pdf: Buffer): Promise<void> {
  const { doc_type } = await evrakAyrintisi(sayfa, o);
  await dosyaSec(icerik(sayfa).getByTestId(`evrak-widget-${doc_type}`).getByRole('button'), {
    name: 'evrak.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  });
  await expect(toast(sayfa, M.evrak.yuklendi)).toBeVisible({ timeout: 30_000 });
}

/** Öğrencinin belgesi "Görüntüle" ile açılır; açılan kopyanın baytları yüklenenle aynıdır. */
async function belgeAcilir(
  uygulama: ElectronApplication,
  sayfa: Page,
  o: { ad: string; soyad: string },
  pdf: Buffer,
): Promise<void> {
  const { doc_type, etiket } = await evrakAyrintisi(sayfa, o);
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  const kart = icerik(sayfa)
    .locator('div')
    .filter({ has: sayfa.getByTitle(etiket, { exact: true }) })
    .filter({ has: sayfa.getByTestId(`evrak-widget-${doc_type}`) })
    .last();
  const goruntule = kart.getByRole('button', { name: M.evrak.goruntule, exact: true });
  await expect(goruntule).toBeVisible({ timeout: 30_000 });
  await goruntule.evaluate((d) => (d as HTMLButtonElement).click());
  await expect.poll(async () => (await taklitKaydi(uygulama)).acilanYollar.length, { timeout: 30_000 }).toBe(1);
  const kayit = await taklitKaydi(uygulama);
  expect(fs.readFileSync(kayit.acilanYollar[0]).equals(pdf), 'açılan belgenin baytları').toBe(true);
  expect(kayit.mesajKutulari).toEqual([]);
}

/** Baytları birbirinden farklı iki PDF (sonuna açıklama satırı eklenir). */
const pdf = (ad: string): Buffer => Buffer.concat([pdfUret(), Buffer.from(`% ${ad}\n`, 'latin1')]);

/** Kilit ekranında parola girilir; panel beklenmez (sırada yedek klasörü adımı var). */
async function kilitParolasiGir(sayfa: Page, parola: string): Promise<void> {
  await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 60_000 });
  await sayfa.getByLabel(KILIT_METIN.parola, { exact: true }).fill(parola);
  await betiktenTikla(sayfa, KILIT_METIN.kilidiAc);
}

/** Hesabım → Uygulama kilidi: parola değiştirilir. */
async function parolaDegistir(sayfa: Page, eski: string, yeni: string): Promise<void> {
  await gezin(sayfa, '/settings/hesabim');
  await sayfa.getByLabel(KILIT_METIN.eskiParola, { exact: true }).fill(eski);
  await sayfa.getByLabel(KILIT_METIN.yeniParola, { exact: true }).fill(yeni);
  await sayfa.getByLabel(KILIT_METIN.yeniParolaTekrar, { exact: true }).fill(yeni);
  await dugme(sayfa, KILIT_METIN.parolaDegistir).click();
  await expect(toast(sayfa, KILIT_METIN.parolaDegisti)).toBeVisible({ timeout: 30_000 });
}

// --- testler ------------------------------------------------------------------------------------------------------

test('GP-1 — acil durum turu: okulun yedeği boş bilgisayarda parolayla kurulur, orada eklenen kayıt ve belge kopya kapatılınca okul bilgisayarına parola sorulmadan döner', async () => {
  test.setTimeout(900_000);
  const klasor = await geciciKlasor('ilkadim-e2e-gerihedef-');
  const ilkBelge = pdf('okul');
  const acilBelge = pdf('acil-durum');

  await test.step('A (okul bilgisayarı): öğrenci ve belge eklenir, yedek klasöre gider', async () => {
    tur.a = await kokKur('tohumlu');
    const { uygulama, sayfa } = await ac(tur.a);
    await ogrenciEkle(ILK_OGRENCI);
    await belgeYukle(sayfa, ILK_OGRENCI, ilkBelge);
    await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1, klasorYolu: klasor });
    await gezin(sayfa, YEDEK_SAYFASI);
    await icerik(sayfa).getByRole('button', { name: YEDEK_METIN.klasorSec, exact: true }).click();
    await expect(toast(sayfa, M.klasorSecildi)).toBeVisible({ timeout: 30_000 });
    await icerik(sayfa).getByRole('button', { name: M.simdiYedekle, exact: true }).click();
    await expect(toast(sayfa, M.alindi)).toBeVisible({ timeout: 120_000 });
    await kapat();
  });
  const okulYedegi = yerelYedekler(tur.a, 'elle');
  expect(okulYedegi).toHaveLength(1);
  expect(yedekler(klasor)).toEqual(expect.arrayContaining(okulYedegi));

  await test.step('B (boş bilgisayar): "Elimde yedek var" → parola → kurulur; klasör yeniden sorulur', async () => {
    tur.b = await kokKur('bos');
    const { uygulama, sayfa } = await ac(tur.b, 'birak');
    await expect(kapiBasligi(sayfa, SIHIRBAZ_BASLIGI)).toBeVisible({ timeout: 120_000 });
    await dugme(sayfa, M.kurulumDugmesi).click();
    await expect(kapiBasligi(sayfa, M.sec.baslikKurulum)).toBeVisible({ timeout: 30_000 });
    await expect(sayfa.getByText(M.sec.bosBaslik, { exact: true })).toBeVisible({ timeout: 30_000 });
    await dosyadanSec(uygulama, sayfa, path.join(klasor, okulYedegi[0]));
    await parolaylaAc(sayfa, TEST_PAROLASI);
    await ozetBekle(sayfa, M.ozet.baslikKurulum);
    await expect(sayfa.getByText(M.ozet.okulYok, { exact: true })).toBeVisible();
    await expect(sayfa.getByText(M.ozet.parolaDegisir, { exact: true })).toBeVisible();
    await geriYukle(sayfa, M.sonuc.parolaDegisti, M.ozet.kur);

    await kilitParolasiGir(sayfa, TEST_PAROLASI);
    await expect(kapiBasligi(sayfa, YEDEK_METIN.klasorBaslik)).toBeVisible({ timeout: 60_000 });
    await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1, klasorYolu: klasor });
    await dugme(sayfa, YEDEK_METIN.klasorSec).click();
    await expect(sayfa.getByText(path.basename(klasor), { exact: true })).toBeVisible({ timeout: 30_000 });
    await betiktenTikla(sayfa, YEDEK_METIN.devam);
    await expect(icerik(sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });

    expect(await ogrenciVarMi(ILK_OGRENCI)).toBe('1');
    expect(await ogrenciSayisi()).toBe(String(TOHUM_OGRENCI_SAYISI + 1));
    expect(await geriYuklemeKayitlari()).toBe('1');
    await belgeAcilir(uygulama, sayfa, ILK_OGRENCI, ilkBelge);
  });

  await test.step('B: kayıt ve belge eklenir, parola değişir, kopya kapatılır', async () => {
    if (acik === undefined) throw new Error('uygulama açık değil');
    const { sayfa } = acik;
    await ogrenciEkle(ACIL_OGRENCI);
    await belgeYukle(sayfa, ACIL_OGRENCI, acilBelge);
    // A'nın parolası değişmemeli: B'ninki bu yüzden farklılaştırılır.
    await parolaDegistir(sayfa, TEST_PAROLASI, YENI_PAROLA);
    await gezin(sayfa, YEDEK_SAYFASI);
    await icerik(sayfa).locator('#ayar-kopya-kapat').getByRole('button', { name: M.kopya.dugme, exact: true }).click();
    const onay = sayfa.getByRole('dialog', { name: M.kopya.onayBaslik, exact: true });
    await expect(onay).toBeVisible();
    await onay
      .getByRole('button', { name: M.kopya.onayla, exact: true })
      .evaluate((d) => (d as HTMLButtonElement).click());
    await expect(kapiBasligi(sayfa, M.kopya.kapaliBaslik)).toBeVisible({ timeout: 180_000 });
    expect(kumeSurecleri(tur.b)).toEqual([]);
    expect(durumlar(tur.b, 'kopya-kapatma')).toEqual(['tamam']);
    await kapat();
  });
  const donusYedegi = yerelYedekler(tur.b, 'kopya-kapat');
  expect(donusYedegi).toHaveLength(1);
  expect(yedekler(klasor)).toEqual(expect.arrayContaining(donusYedegi));

  await test.step('A: Ayarlar\'dan B\'nin yedeği; parola sorulmaz, "başka kurulum" uyarısı çıkar', async () => {
    const { uygulama, sayfa } = await ac(tur.a);
    expect(await ogrenciVarMi(ACIL_OGRENCI)).toBe('0');
    await ayardanSihirbaza(sayfa);
    await listedenSec(sayfa, M.nedenler.kopyaKapat);
    await ozetBekle(sayfa); // anahtar adımı çıkmadan
    await expect(sayfa.getByText(M.ozet.baskaKurulum, { exact: true })).toBeVisible();
    await expect(sayfa.getByText(M.ozet.parolaAyni, { exact: true })).toBeVisible();
    await geriYukle(sayfa, M.sonuc.parolaAyni);

    await parolaYanlis(sayfa, YENI_PAROLA);
    await kilidiAc(sayfa);
    expect(await ogrenciVarMi(ACIL_OGRENCI)).toBe('1');
    expect(await ogrenciSayisi()).toBe(String(TOHUM_OGRENCI_SAYISI + 2));
    await belgeAcilir(uygulama, sayfa, ACIL_OGRENCI, acilBelge);
    await belgeAcilir(uygulama, sayfa, ILK_OGRENCI, ilkBelge);
    await geriYuklemeKlasoruKalkti(tur.a);
  });
  gunlukTemizMi(tur.a);
  gunlukTemizMi(tur.b);
});

test('GP-2 — kapatılan kopya yeniden açılınca yalnız kapalı ekranı çıkar, veritabanı başlamaz; oradan geri yüklenince yeniden çalışır', async () => {
  test.setTimeout(500_000);
  const { sayfa } = await ac(tur.b, 'birak');
  await expect(kapiBasligi(sayfa, M.kopya.kapaliBaslik)).toBeVisible({ timeout: 120_000 });
  await expect.poll(() => olaylar(tur.b, 'kopya-kapali').length, { timeout: 30_000 }).toBe(1);
  // Arka uç gecikmeyle de başlamıyor.
  await new Promise((coz) => setTimeout(coz, 2_000));
  expect(kumeSurecleri(tur.b)).toEqual([]);
  expect(kokSurecleri(tur.b)).toMatchObject({ postgres: null });
  expect((await acilisDurumu(sayfa)).asama).toBe('kopya-kapali');
  // Kapı sayfasının her ekranında duran tema düğmesi dışında tek düğme.
  await expect(dugme(sayfa, 'Temayı değiştir')).toBeVisible();
  await expect(dugme(sayfa, M.dugme)).toBeVisible();
  await expect(sayfa.getByRole('button')).toHaveCount(2);

  await dugme(sayfa, M.dugme).click();
  await expect(kapiBasligi(sayfa, M.sec.baslik)).toBeVisible({ timeout: 30_000 });
  await listedenSec(sayfa, M.nedenler.kopyaKapat);
  await ozetBekle(sayfa);
  await geriYukle(sayfa, M.sonuc.parolaAyni);
  await kilidiAc(sayfa, YENI_PAROLA);
  expect(kumeSurecleri(tur.b)).toHaveLength(1);
  expect(await ogrenciVarMi(ACIL_OGRENCI)).toBe('1');
  expect(fs.existsSync(path.join(tur.b, 'kopya-kapali.json')), 'kapalı işareti').toBe(false);
  await kapat();

  // Sonraki açılış da olağandır.
  await ac(tur.b, 'birak');
  if (acik === undefined) throw new Error('uygulama açık değil');
  await expect(kilitBasligi(acik.sayfa)).toBeVisible({ timeout: 120_000 });
  gunlukTemizMi(tur.b);
});

test('GP-3 — yerinde geri yükleme: sonradan eklenen kayıt silinir, özet önceden söyler; "geri yüklemeden önce" yedeği kaydı geri getirir', async () => {
  test.setTimeout(500_000);
  const kok = await kokKur('tohumlu');
  const { sayfa } = await ac(kok);
  await elleYedekAl(sayfa);
  await sql(SINIF_EKLE);
  expect(yerelYedekler(kok, 'geri-yukleme')).toEqual([]);

  await ayardanSihirbaza(sayfa);
  await listedenSec(sayfa, M.nedenler.elle);
  await ozetBekle(sayfa);
  await expect(sayfa.getByText(M.ozet.silinecek)).toBeVisible();
  await expect(sayfa.getByText(M.ozet.baskaKurulum, { exact: true })).toHaveCount(0);
  await geriYukle(sayfa, M.sonuc.parolaAyni);
  await kilidiAc(sayfa);
  expect(await sonrakiSinif()).toBe('0');
  expect(await ogrenciSayisi()).toBe(String(TOHUM_OGRENCI_SAYISI));
  const guvenlik = yerelYedekler(kok, 'geri-yukleme');
  expect(guvenlik).toHaveLength(1);
  await expect.poll(geriYuklemeKayitlari, { timeout: 60_000 }).toBe('1');
  await geriYuklemeKlasoruKalkti(kok);
  expect(kenaraAlinanlar(kok)).toEqual([]);

  await ayardanSihirbaza(sayfa);
  await listedenSec(sayfa, M.nedenler.geriYukleme);
  await ozetBekle(sayfa);
  await geriYukle(sayfa, M.sonuc.parolaAyni);
  await kilidiAc(sayfa);
  expect(await sonrakiSinif()).toBe('1');
  expect(yerelYedekler(kok, 'geri-yukleme')).toEqual(expect.arrayContaining(guvenlik));
  expect(durumlar(kok, 'geri-yukleme-akisi')).toEqual(['basladi', 'tamam', 'basladi', 'tamam']);
  gunlukTemizMi(kok);
});

test('GP-4 — güvenlik yedeği alınamazsa geri yükleme başlamaz; "Devam"dan sonra program aynı veriyle açılır', async () => {
  test.setTimeout(400_000);
  const kok = await kokKur('tohumlu');
  const { sayfa } = await ac(kok);
  await sql(SINIF_EKLE);
  const postgres = kokSurecleri(kok).postgres;
  expect(postgres).not.toBeNull();
  const once = yerelYedekler(kok);

  await ayardanSihirbaza(sayfa);
  await listedenSec(sayfa, M.nedenler.elle);
  await ozetBekle(sayfa);
  const engeliKaldir = await yedeklerEngelle(kok);
  try {
    await dugme(sayfa, M.ozet.geriYukle).click();
    await expect(kapiBasligi(sayfa, M.sonuc.hata)).toBeVisible({ timeout: 120_000 });
    await expect(uyari(sayfa, M.hatalar.guvenlikYedegi)).toBeVisible();
    expect(await acilisDurumu(sayfa)).toEqual({
      asama: 'geri-yukleme-bitti',
      sonuc: { tamam: false, hata: 'guvenlik-yedegi' },
    });
    expect(olaylar(kok, 'geri-yukleme-basliyor')).toEqual([]);
    expect(fs.existsSync(path.join(kok, 'geri-yukleme'))).toBe(false);
    await dugme(sayfa, M.sonuc.devam).click();
    await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 60_000 });
  } finally {
    await engeliKaldir();
  }
  await kilidiAc(sayfa);
  // Arka uç hiç durmadı; sonradan eklenen kayıt da yerinde.
  expect(kokSurecleri(kok).postgres).toBe(postgres);
  expect(await sonrakiSinif()).toBe('1');
  expect(await ogrenciSayisi()).toBe(String(TOHUM_OGRENCI_SAYISI));
  expect(yerelYedekler(kok)).toEqual(expect.arrayContaining(once));
  expect(durumlar(kok, 'geri-yukleme-akisi')).toEqual(['basladi', 'olmadi']);
  gunlukTemizMi(kok);
});

test('GP-5 — küme kurulurken program zorla sonlandırılır: sonraki açılış tam eski veriyledir, yarım klasör kalmaz', async () => {
  test.setTimeout(500_000);
  const kok = await kokKur('tohumlu');
  const { uygulama, sayfa } = await ac(kok);
  await sql(SINIF_EKLE);
  await ayardanSihirbaza(sayfa);
  await listedenSec(sayfa, M.nedenler.elle);
  await ozetBekle(sayfa);
  await dugme(sayfa, M.ozet.geriYukle).click();
  // Yan kökte yeni küme ayaktayken (kayıtlar yükleniyor).
  await expect
    .poll(() => fs.existsSync(path.join(yanKok(kok), 'pg', 'postmaster.pid')), { timeout: 120_000, intervals: [50] })
    .toBe(true);
  await zorlaSonlandir(uygulama);
  expect(fs.existsSync(yanKok(kok)), 'kesinti sırasında yarım kurulum vardı').toBe(true);
  expect(fs.existsSync(hazirIsareti(kok)), 'geri yükleme kesinleşmemişti').toBe(false);

  await ac(kok);
  expect(await sonrakiSinif()).toBe('1');
  expect(await ogrenciSayisi()).toBe(String(TOHUM_OGRENCI_SAYISI));
  expect(await geriYuklemeKayitlari()).toBe('0');
  expect(olaylar(kok, 'geri-yukleme-artigi-silindi')).toHaveLength(1);
  await geriYuklemeKlasoruKalkti(kok);
  expect(kumeSurecleri(kok)).toHaveLength(1);
  gunlukTemizMi(kok);
});

test('GP-5 — takasın ortasında program zorla sonlandırılır: sonraki açılış tam yeni veriyledir, yarım klasör kalmaz', async () => {
  test.setTimeout(500_000);
  const kok = await kokKur('tohumlu');
  const { uygulama, sayfa } = await ac(kok);
  await sql(SINIF_EKLE);
  await takasiSar(uygulama, kok, 'pg', 'as');
  await ayardanSihirbaza(sayfa);
  await listedenSec(sayfa, M.nedenler.elle);
  await ozetBekle(sayfa);
  await dugme(sayfa, M.ozet.geriYukle).click();
  await expect.poll(() => takasIzi(uygulama), { timeout: GERI_YUKLEME_SURESI_MS }).toEqual(['girdi']);
  // Eski küme alınmış, yenisi henüz konmamış.
  expect(fs.existsSync(path.join(kok, 'pg')), 'kökte küme').toBe(false);
  expect(fs.existsSync(path.join(kok, 'geri-yukleme', 'eski', 'pg')), 'eski küme').toBe(true);
  expect(fs.existsSync(path.join(yanKok(kok), 'pg')), 'yeni küme').toBe(true);
  expect(fs.existsSync(hazirIsareti(kok)), 'hazır işareti').toBe(true);
  await zorlaSonlandir(uygulama);

  await ac(kok);
  expect(await sonrakiSinif()).toBe('0');
  expect(await ogrenciSayisi()).toBe(String(TOHUM_OGRENCI_SAYISI));
  await expect.poll(geriYuklemeKayitlari, { timeout: 60_000 }).toBe('1');
  expect(olaylar(kok, 'geri-yukleme-tamamlandi')).toHaveLength(1);
  await geriYuklemeKlasoruKalkti(kok);
  expect(kumeSurecleri(kok)).toHaveLength(1);
  gunlukTemizMi(kok);
});

test('GP-6 — bozuk veritabanı: açılış hatası ekranından geri yüklenir, program açılır; eski küme kenara alınır', async () => {
  test.setTimeout(500_000);
  const kok = await kokKur('tohumlu');
  const kontrol = path.join('pg', 'global', 'pg_control');
  const bozuk = crypto.randomBytes(fs.statSync(path.join(kok, kontrol)).size);
  fs.writeFileSync(path.join(kok, kontrol), bozuk);

  const { sayfa } = await ac(kok, 'birak');
  await expect(kapiBasligi(sayfa, M.acilisHatasi.baslik)).toBeVisible({ timeout: 180_000 });
  await expect(sayfa.getByText(M.acilisHatasi.veritabani, { exact: true })).toBeVisible();
  expect(await acilisDurumu(sayfa)).toEqual({
    asama: 'hata',
    neden: 'veritabani',
    geriYuklenebilir: true,
    oncekiVeri: false,
  });
  await dugme(sayfa, M.dugme).click();
  await expect(kapiBasligi(sayfa, M.sec.baslik)).toBeVisible({ timeout: 30_000 });
  await listedenSec(sayfa, M.nedenler.elle);
  await ozetBekle(sayfa);
  await expect(sayfa.getByText(M.ozet.okunamadi, { exact: true })).toBeVisible();
  await geriYukle(sayfa, M.sonuc.parolaAyni);
  await kilidiAc(sayfa);
  expect(await ogrenciSayisi()).toBe(String(TOHUM_OGRENCI_SAYISI));

  await geriYuklemeKlasoruKalkti(kok);
  const kenar = kenaraAlinanlar(kok);
  expect(kenar).toHaveLength(1);
  expect(kenar[0]).toMatch(KENAR_KALIBI);
  expect(fs.readFileSync(path.join(kok, 'kenara-alinan', kenar[0], kontrol)).equals(bozuk), 'kenara alınan eski küme').toBe(true);
  gunlukTemizMi(kok);
});

test('GP-7 — geri yüklenen veri açılmazsa "Önceki verilere dön" önceki veriyi açar; düğme program yeniden başlatılınca da görünür', async () => {
  test.setTimeout(600_000);
  const oncekiOkul = 'Önceki Anaokulu';
  const kok = await kokKur('bos');
  const ilk = await ac(kok, 'birak');
  const { uygulama } = ilk;
  let { sayfa } = ilk;
  await expect(kapiBasligi(sayfa, SIHIRBAZ_BASLIGI)).toBeVisible({ timeout: 120_000 });

  // İlk kurulum koşarken geri yükleme sihirbazına geçilmez.
  const [kurulum, gecti] = await sayfa.evaluate(
    (g) => {
      const k = (window as unknown as { ilkadim: Record<string, (a?: unknown) => Promise<unknown>> }).ilkadim;
      return Promise.all([k.ilkKurulum(g), k.geriYuklemeyeGec()]);
    },
    { organization: { name: oncekiOkul, city: 'Ankara' }, academicYear: '2026-2027', classes: [{ name: 'Kelebekler' }] },
  );
  expect(kurulum).toEqual({ tamam: true });
  expect(gecti).toBe(false);
  expect((await acilisDurumu(sayfa)).asama).toBe('parola-belirle');
  await sayfa.goto(KAPI_ADRESI);
  await parolaBelirle(sayfa);
  await klasorAdiminiGec(sayfa);
  await expect(icerik(sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });

  // Başka kurulumun yedeği parolayla açılır: takas `sirlar.bin` ve `kilit.json` dosyalarını da kapsar.
  const sablonYedekleri = path.join(sablonYolu('tohumlu'), 'yedekler');
  const baskaYedek = path.join(await geciciKlasor('ilkadim-e2e-geridosya-'), 'baska.ilkyedek');
  await fs.promises.copyFile(path.join(sablonYedekleri, yedekler(sablonYedekleri)[0]), baskaYedek);
  await takasiSar(uygulama, kok, 'sirlar.bin', 'boz');
  await ayardanSihirbaza(sayfa);
  await dosyadanSec(uygulama, sayfa, baskaYedek);
  await parolaylaAc(sayfa, TEST_PAROLASI);
  await ozetBekle(sayfa);
  await dugme(sayfa, M.ozet.geriYukle).click();

  const oncekiGorunur = async (s: Page): Promise<void> => {
    await expect(kapiBasligi(s, M.acilisHatasi.baslik)).toBeVisible({ timeout: GERI_YUKLEME_SURESI_MS });
    await expect(s.getByText(M.acilisHatasi.sirlar, { exact: true })).toBeVisible();
    await expect(dugme(s, M.onceki.dugme)).toBeVisible();
    expect(await acilisDurumu(s)).toEqual({ asama: 'hata', neden: 'sirlar', geriYuklenebilir: true, oncekiVeri: true });
  };
  await oncekiGorunur(sayfa);
  expect(await takasIzi(uygulama)).toEqual(['girdi', 'bozuldu']);

  ({ sayfa } = await ac(kok, 'birak'));
  await oncekiGorunur(sayfa);
  await dugme(sayfa, M.onceki.dugme).click();
  const onay = sayfa.getByRole('dialog', { name: M.onceki.onayBaslik, exact: true });
  await onay.getByRole('button', { name: M.onceki.dugme, exact: true }).click();
  await kilidiAc(sayfa);
  expect(await sql('select name from public.organizations;')).toBe(oncekiOkul);
  expect(await ogrenciSayisi()).toBe('0');
  expect(await geriYuklemeKayitlari()).toBe('0');
  expect(olaylar(kok, 'geri-yukleme-donuldu')).toHaveLength(1);
  await geriYuklemeKlasoruKalkti(kok);
  gunlukTemizMi(kok);
});

test('GP-8 — kurtarma anahtarı yenilendikten sonra eski yedek: parola sorulur, yanlış parola ve bozuk dosya ayrı söylenir; eski kurtarma anahtarı (küçük harf, tiresiz) açar, sonra eski parola ve eski anahtar geçerlidir', async () => {
  test.setTimeout(700_000);
  const kok = await kokKur('bos');
  eskiYedek.kok = kok;
  const { uygulama, sayfa } = await ac(kok);
  const { kurtarmaAnahtari: eskiAnahtar } = await sihirbaziDoldur(sayfa);
  await elleYedekAl(sayfa);
  // Saklama aynı gün günlük havuzdan yalnız son yedeği tutar; eski yedek testin klasörüne alınır.
  const dizin = await geciciKlasor('ilkadim-e2e-geridosya-');
  const eskiDosya = path.join(dizin, 'eski.ilkyedek');
  const [eskiAd] = yerelYedekler(kok, 'elle');
  await fs.promises.copyFile(path.join(kok, 'yedekler', eskiAd), eskiDosya);
  const bozukDosya = path.join(dizin, 'bozuk.ilkyedek');
  const baytlar = fs.readFileSync(eskiDosya);
  baytlar[40] ^= 0xff; // başlığın içi: başlık özeti tutmaz
  fs.writeFileSync(bozukDosya, baytlar);

  await gezin(sayfa, '/settings/hesabim');
  await icerik(sayfa).getByRole('button', { name: M.yenileme.dugme, exact: true }).click();
  const pencere = sayfa.getByRole('dialog');
  await pencere.getByLabel(M.yenileme.parola, { exact: true }).fill(TEST_PAROLASI);
  await pencere.getByRole('button', { name: M.yenileme.olustur, exact: true }).click();
  const kutu = pencere.getByTestId('kurtarma-anahtari');
  await expect(kutu).toBeVisible({ timeout: 60_000 });
  const yeniAnahtar = ((await kutu.textContent()) ?? '').trim();
  expect(yeniAnahtar !== eskiAnahtar, 'yeni anahtar farklı').toBe(true);
  eskiYedek.anahtarlar = [eskiAnahtar, yeniAnahtar];
  await pencere.getByRole('checkbox', { name: KILIT_METIN.anahtarOnay }).click();
  await pencere.getByRole('button', { name: KILIT_METIN.devam, exact: true }).click();
  await expect(toast(sayfa, M.yenileme.yenilendi)).toBeVisible({ timeout: 60_000 });
  // Yenilemenin kendi yedeği bitsin; sonra parola da değişir.
  await expect
    .poll(() => yerelYedekler(kok).some((ad) => ad !== eskiAd), { timeout: 120_000 })
    .toBe(true);
  await parolaDegistir(sayfa, TEST_PAROLASI, YENI_PAROLA);

  await ayardanSihirbaza(sayfa);
  await dosyadanSec(uygulama, sayfa, bozukDosya);
  await expect(uyari(sayfa, M.hatalar.bozuk)).toBeVisible({ timeout: 30_000 });
  await expect(kapiBasligi(sayfa, M.sec.baslik)).toBeVisible();

  await dosyadanSec(uygulama, sayfa, eskiDosya);
  await parolaylaAc(sayfa, YENI_PAROLA); // bugünkü parola eski yedeği açmaz
  await expect(uyari(sayfa, M.hatalar.anahtarYanlis)).toBeVisible({ timeout: 60_000 });
  await expect(uyari(sayfa, M.hatalar.bozuk)).toHaveCount(0);

  await sayfa.getByRole('radio', { name: M.anahtar.kurtarma, exact: true }).click();
  await sayfa.getByLabel(M.anahtar.kurtarmaAlani, { exact: true }).fill(eskiAnahtar.replaceAll('-', '').toLowerCase());
  await dugme(sayfa, M.anahtar.devam).click();
  await ozetBekle(sayfa);
  await expect(sayfa.getByText(M.ozet.parolaDegisir, { exact: true })).toBeVisible();
  await geriYukle(sayfa, M.sonuc.parolaDegisti);

  await parolaYanlis(sayfa, YENI_PAROLA);
  await kilidiAc(sayfa);

  // Eski kurtarma anahtarı da geçerli, yenisi değil ("Parolamı unuttum").
  await sayfa.evaluate(() => {
    void (window as unknown as { ilkadim: { kilitle(): Promise<void> } }).ilkadim.kilitle();
  });
  await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 60_000 });
  await dugme(sayfa, KILIT_METIN.unuttum).click();
  const yenile = async (anahtar: string): Promise<void> => {
    await sayfa.getByLabel(KILIT_METIN.anahtar, { exact: true }).fill(anahtar);
    await sayfa.getByLabel(KILIT_METIN.yeniParola, { exact: true }).fill(YENI_PAROLA);
    await sayfa.getByLabel(KILIT_METIN.yeniParolaTekrar, { exact: true }).fill(YENI_PAROLA);
    await betiktenTikla(sayfa, KILIT_METIN.parolayiYenile);
  };
  await yenile(yeniAnahtar);
  await expect(uyari(sayfa, KILIT_METIN.anahtarYanlis)).toBeVisible({ timeout: 30_000 });
  await yenile(eskiAnahtar);
  await expect(icerik(sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });
  gunlukTemizMi(kok, eskiYedek.anahtarlar);
});

test('GP-9 — kilit dosyası silinmiş: "kilidi okunamadı" ekranından parolayla geri yüklenir, kilit ekranı gelir, parola açar', async () => {
  test.setTimeout(500_000);
  const kok = await kokKur('tohumlu');
  await fs.promises.rm(path.join(kok, 'kilit.json'));
  const { sayfa } = await ac(kok, 'birak');
  await expect(kapiBasligi(sayfa, KILIT_METIN.kilitBozukBaslik)).toBeVisible({ timeout: 120_000 });
  await dugme(sayfa, M.dugme).click();
  await expect(kapiBasligi(sayfa, M.sec.baslik)).toBeVisible({ timeout: 30_000 });
  await listedenSec(sayfa, M.nedenler.elle);
  await parolaylaAc(sayfa, TEST_PAROLASI);
  await ozetBekle(sayfa);
  await geriYukle(sayfa, M.sonuc.parolaDegisti);
  await kilidiAc(sayfa);
  expect(await ogrenciSayisi()).toBe(String(TOHUM_OGRENCI_SAYISI));
  await geriYuklemeKlasoruKalkti(kok);
  expect(kenaraAlinanlar(kok)).toHaveLength(1);
  gunlukTemizMi(kok);
});

test('GP-10 — "Sayfada kal" sihirbaza girişi iptal eder; sihirbaz açıkken kilitlenince kilit ekranı gelir; geri yükleme sürerken çarpı işlemez, oturum sonu kapatır', async () => {
  test.setTimeout(600_000);
  const kok = await kokKur('tohumlu');
  const { uygulama, sayfa } = await ac(kok);

  await test.step('kaydedilmemiş form: "Sayfada kal"', async () => {
    await gezin(sayfa, '/settings/hesabim');
    const alan = sayfa.locator('#ayar-ad-soyad input');
    await expect(alan).toBeVisible();
    await alan.fill('Deneme Değişiklik');
    await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 0 }); // 0 = "Sayfada kal"
    expect(await kopru(sayfa, 'geriYuklemeyeGec')).toBe(false);
    expect((await taklitKaydi(uygulama)).mesajKutulari.map((k) => k.message)).toEqual([ANA_MESAJLAR.kapatmaOnayi.mesaj]);
    await expect(alan).toHaveValue('Deneme Değişiklik');
    expect(new URL(sayfa.url()).pathname).toBe('/settings/hesabim');
    expect(await acilisDurumu(sayfa)).toEqual({ asama: 'hazir', donus: null });
    await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  });

  await test.step('sihirbaz açıkken Windows kilitlenir: kilit ekranı gelir, sihirbaz kapanır', async () => {
    await ayardanSihirbaza(sayfa);
    await uygulama.evaluate(({ powerMonitor }) => {
      powerMonitor.emit('lock-screen');
    });
    await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 60_000 });
    expect((await acilisDurumu(sayfa)).asama).toBe('kilitli');
    expect(await kopru(sayfa, 'geriYuklemeListesi')).toBeNull();
    expect(durumlar(kok, 'geri-yukleme-sihirbazi')).toEqual(['acildi', 'kilitlendi']);
    await kilidiAc(sayfa);
  });

  await test.step('sürerken çarpı hiçbir şey yapmaz, oturum sonu bekletmeden kapatır', async () => {
    await sql(SINIF_EKLE);
    await buyukDosyalarKoy(kok, 16, 64 * 1024 * 1024);
    await ayardanSihirbaza(sayfa);
    await listedenSec(sayfa, M.nedenler.elle);
    await ozetBekle(sayfa);
    await dugme(sayfa, M.ozet.geriYukle).click();
    await expect(kapiBasligi(sayfa, M.ilerlemeBasligi)).toBeVisible({ timeout: 30_000 });
    await pencereyiKapat(uygulama);
    expect(await cikisiBekle(uygulama, 3_000), 'çarpı programı kapatmadı').toBeNull();
    await expect(kapiBasligi(sayfa, M.ilerlemeBasligi)).toBeVisible();
    expect((await acilisDurumu(sayfa)).asama).toBe('geri-yukleniyor');

    const basladi = Date.now();
    await uygulama
      .evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.emit('query-session-end', { reasons: ['logoff'], preventDefault: () => undefined });
      })
      .catch(() => undefined);
    expect(await cikisiBekle(uygulama, 5_000), 'oturum sonunda bekletmeden çıkış').toBe(0);
    console.info(`GERI_YUKLEME_OTURUM_SONU_OLCUM ${JSON.stringify({ kapanisMs: Date.now() - basladi })}`);
    await kapat();
  });

  // Kesilen geri yüklemeden sonra program eski veriyle açılır.
  await ac(kok);
  expect(await sonrakiSinif()).toBe('1');
  expect(await geriYuklemeKayitlari()).toBe('0');
  await geriYuklemeKlasoruKalkti(kok);
  gunlukTemizMi(kok);
});

test('GP-11 — günlükte, işlem kaydında ve tanılama dosyasında yol, dosya adı, parola ve kurtarma anahtarı yok', async () => {
  test.setTimeout(400_000);
  const hedef = await geciciKlasor('ilkadim-e2e-geritani-');
  for (const { kok, parola, anahtarlar } of [
    { kok: tur.a, parola: TEST_PAROLASI, anahtarlar: [] },
    { kok: eskiYedek.kok, parola: YENI_PAROLA, anahtarlar: eskiYedek.anahtarlar },
  ]) {
    const { uygulama, sayfa } = await ac(kok, 'birak');
    await kilidiAc(sayfa, parola);
    const yol = path.join(hedef, `${crypto.randomUUID()}.txt`);
    await taklitKur(uygulama, { kaydetYolu: yol, mesajKutusuSecimi: 1 });
    expect(await kopru(sayfa, 'tanilamaKaydet')).toEqual({ durum: 'kaydedildi' });
    const tanilama = fs.readFileSync(yol, 'utf8');
    for (const olay of ['geri-yukleme-sihirbazi', 'geri-yukleme-akisi', 'geri-yukleme-tamam']) {
      expect(tanilama.includes(olay), `tanılamada ${olay}`).toBe(true);
    }
    metinTemizMi('tanılama', tanilama, anahtarlar);

    const islem = await sql(`select string_agg(to_jsonb(k)::text, E'\\n') from public.audit_log k;`);
    for (const eylem of ['backup.created', 'backup.restored']) {
      expect(islem.includes(eylem), `işlem kaydında ${eylem}`).toBe(true);
    }
    metinTemizMi('işlem kaydı', islem, anahtarlar);
    // Geri yükleme kaydının farkı yalnız yedeğin tarihidir.
    expect(await sql(`select distinct string_agg(a, ',') over (partition by k.id) from public.audit_log k,
      lateral jsonb_object_keys(k.diff) a where k.action = 'backup.restored';`)).toBe('tarih');
    await kapat();
    expect(olaylar(kok, 'geri-yukleme-akisi').length).toBeGreaterThan(0);
    gunlukTemizMi(kok, anahtarlar);
  }
  // Kapatılan kopyanın günlüğü.
  gunlukTemizMi(tur.b);
});
