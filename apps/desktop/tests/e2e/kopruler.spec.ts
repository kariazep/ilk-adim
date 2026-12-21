// Köprü testleri (Y6-3 kartı P4, kabul tablosunun 12 satırı; her satır ayrı test). Gerçek web derlemesinin herkese
// açık hukuki metin sayfasında (Y7-7 kartı P1: taşıyıcı `/hukuki/aydinlatma`, hazır ölçütü birinci düzey başlık),
// testin sayfaya eklediği tetikleyicilerle sınanır (K1 (a)): `beforeunload` dinleyicisi, `lib/indir.ts`
// kalıbıyla blob indirmesi, `window.ilkadim.pdfKaydet`. İletişim kutuları `taklitKur` ile taklit edilir (G6).
// İndirme ve PDF hedefleri testin kendi açtığı geçici ASCII klasörüne yazılır ve test sonunda silinir; gerçek
// `window.print()` çağrılmaz.
import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { ANA_MESAJLAR } from '../../src/mesajlar/ana.ts';
import { SIHIRBAZ_BASLIGI, taklitKaydi, taklitKur, uygulamayiAc, type AcikUygulama } from './yardimci/uygulama.ts';

const TASIYICI_ADRES = 'app://ilkadim/hukuki/aydinlatma';
const TASIYICI_BASLIK = 'Platform Aydınlatma Metni'; // LEGAL_METIN.baslik.platform_aydinlatma
const KAPI_ADRESI = 'app://ilkadim/acilis.html';
const INDIRME_ADI = 'Öğrenci Listesi.txt';
const INDIRME_ICERIGI = 'Öğrenci Listesi\nAda Yılmaz;3/A\nCan Şahin;3/B\n';
// Güvenli depo deneme dizesi: sır DEĞİLDİR, yalnız gidiş-dönüşü ölçmek için sabit bir metindir.
const DENEME_METNI = 'ilk-adim-guvenli-depo-deneme';

type Kayit = { z: string; d: string; o: string; a?: Record<string, unknown> };
type KopruluSayfa = { ilkadim?: { pdfKaydet(istek: { onerilenAd: string }): Promise<{ durum: string }> } };

let acik: AcikUygulama | undefined;
let hedef: string | undefined;

test.afterEach(async () => {
  await acik?.kapat();
  acik = undefined;
  if (hedef !== undefined) await fs.promises.rm(hedef, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  hedef = undefined;
});

/** İndirme / PDF hedefi için testin kendi geçici ASCII klasörü (adı günlükte geçmemeli: kabul 12). */
function hedefKlasoruAc(): string {
  hedef = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-e2e-hedef-'));
  return hedef;
}

async function tasiyiciHazir(sayfa: Page): Promise<void> {
  await expect(sayfa).toHaveURL(TASIYICI_ADRES);
  await expect(sayfa.getByRole('heading', { level: 1, name: TASIYICI_BASLIK })).toBeVisible();
}

/**
 * Y6-5 kartı G14: `bos` kökün ilk ekranı kapı sayfasındaki ilk açılış sihirbazıdır; bu testler taşıyıcı sayfaya
 * dayandığı için oraya AÇIKÇA gidilir.
 */
async function tasiyiciyaGit(sayfa: Page): Promise<void> {
  await expect(sayfa).toHaveURL(KAPI_ADRESI);
  await expect(sayfa.getByRole('heading', { level: 1, name: SIHIRBAZ_BASLIGI })).toBeVisible({ timeout: 60_000 });
  await sayfa.goto(TASIYICI_ADRES);
  await tasiyiciHazir(sayfa);
}

function gunlukMetni(veriKoku: string): string {
  const dosya = path.join(veriKoku, 'gunluk', 'ilkadim.log');
  return fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
}

function gunlukSatirlari(veriKoku: string): Kayit[] {
  return gunlukMetni(veriKoku)
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit);
}

function olaySatirlari(veriKoku: string, olay: string): Kayit[] {
  return gunlukSatirlari(veriKoku).filter((s) => s.o === olay);
}

/** Sayfaya `beforeunload` dinleyicisi ve bir işaret değişkeni ekler; dinleyici bir kullanıcı hareketi ister. */
async function dinleyiciEkle(sayfa: Page): Promise<void> {
  await sayfa.evaluate(() => {
    (window as unknown as { __isaret?: number }).__isaret = 1;
    window.addEventListener('beforeunload', (olay) => {
      olay.preventDefault();
      olay.returnValue = '';
    });
  });
  await sayfa.mouse.click(8, 8);
}

async function isaret(sayfa: Page): Promise<number | null> {
  return sayfa.evaluate(() => (window as unknown as { __isaret?: number }).__isaret ?? null);
}

/** Ana süreçten yeniden yükleme (Playwright `sayfa.reload()` engellenen boşaltmada askıda kalabilir). */
async function anaSurectenYenile(acikUygulama: AcikUygulama, pencereNo: number): Promise<void> {
  await acikUygulama.uygulama.evaluate(({ BrowserWindow }, id) => BrowserWindow.fromId(id)?.webContents.reload(), pencereNo);
}

async function ilkPencereNo(acikUygulama: AcikUygulama): Promise<number> {
  return acikUygulama.uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].id);
}

async function pencereAcikMi(acikUygulama: AcikUygulama, pencereNo: number): Promise<boolean> {
  return acikUygulama.uygulama.evaluate(({ BrowserWindow }, id) => {
    const pencere = BrowserWindow.fromId(id);
    return pencere !== null && !pencere.isDestroyed();
  }, pencereNo);
}

async function pencereyiKapat(acikUygulama: AcikUygulama, pencereNo: number): Promise<void> {
  await acikUygulama.uygulama.evaluate(({ BrowserWindow }, id) => BrowserWindow.fromId(id)?.close(), pencereNo);
}

async function pencereSayisi(acikUygulama: AcikUygulama): Promise<number> {
  return acikUygulama.uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
}

/**
 * Ana süreçte bağımsız, gizli bir ikinci pencere açar: ilk pencere kapatılınca uygulama kapanmasın ve taklit kaydı
 * okunabilsin diye. Sayfadan `target="_blank"` ile açılan pencere işe yaramaz: açan pencereyle birlikte kapanır.
 */
async function ikinciPencereAc(acikUygulama: AcikUygulama): Promise<void> {
  await acikUygulama.uygulama.evaluate(({ BrowserWindow }) => {
    new BrowserWindow({ show: false });
  });
  expect(await pencereSayisi(acikUygulama)).toBe(2);
}

/** `lib/indir.ts` kalıbı: blob adresi + `download` özniteliği + hemen `revokeObjectURL`. */
async function blobIndir(sayfa: Page): Promise<void> {
  await sayfa.evaluate(
    ({ ad, icerik }) => {
      const adres = URL.createObjectURL(new Blob([icerik], { type: 'text/plain;charset=utf-8' }));
      const baglanti = document.createElement('a');
      baglanti.href = adres;
      baglanti.download = ad;
      document.body.appendChild(baglanti);
      baglanti.click();
      document.body.removeChild(baglanti);
      URL.revokeObjectURL(adres);
    },
    { ad: INDIRME_ADI, icerik: INDIRME_ICERIGI },
  );
}

async function pdfKaydet(sayfa: Page, onerilenAd: string): Promise<{ durum: string } | null> {
  return sayfa.evaluate(
    (ad) => (window as unknown as KopruluSayfa).ilkadim?.pdfKaydet({ onerilenAd: ad }) ?? null,
    onerilenAd,
  );
}

async function sayfaYanitVerir(sayfa: Page): Promise<void> {
  expect(await sayfa.evaluate(() => 1 + 1)).toBe(2);
}

const KAPATMA_KUTUSU = {
  message: ANA_MESAJLAR.kapatmaOnayi.mesaj,
  detail: ANA_MESAJLAR.kapatmaOnayi.ayrinti,
  buttons: [ANA_MESAJLAR.kapatmaOnayi.kal, ANA_MESAJLAR.kapatmaOnayi.cik],
};

test('kapatma onayı — kal: yeniden yükleme durur, sayfadaki durum korunur', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 0 });
  await dinleyiciEkle(sayfa);

  await anaSurectenYenile(acik, await ilkPencereNo(acik));
  await expect.poll(async () => (await taklitKaydi(uygulama)).mesajKutulari).toEqual([KAPATMA_KUTUSU]);
  expect(await isaret(sayfa)).toBe(1);
  expect(sayfa.url()).toBe(TASIYICI_ADRES);
  await expect.poll(() => olaySatirlari(veriKoku, 'kapatma-onayi').map((s) => s.a)).toEqual([{ secim: 'kal' }]);
  // Dinleyici sayfada durduğu için `kapat()` yine onay sorar: "çık" seçilir ki pencere kapanmayı reddetmesin.
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
});

test('kapatma onayı — çık: yeniden yükleme sürer, işaret değişkeni gider', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  await dinleyiciEkle(sayfa);

  await anaSurectenYenile(acik, await ilkPencereNo(acik));
  await expect.poll(() => isaret(sayfa).catch(() => 'yukleniyor')).toBeNull();
  await tasiyiciHazir(sayfa);
  expect((await taklitKaydi(uygulama)).mesajKutulari).toEqual([KAPATMA_KUTUSU]);
  await expect.poll(() => olaySatirlari(veriKoku, 'kapatma-onayi').map((s) => s.a)).toEqual([{ secim: 'cik' }]);
});

test('pencereyi kapatma: dinleyici varken "kal" pencereyi açık tutar, "çık" kapatır', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  const ilk = await ilkPencereNo(acik);
  await ikinciPencereAc(acik);
  await dinleyiciEkle(sayfa);

  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 0 });
  await pencereyiKapat(acik, ilk);
  await expect.poll(async () => (await taklitKaydi(uygulama)).mesajKutulari).toEqual([KAPATMA_KUTUSU]);
  expect(await pencereAcikMi(acik, ilk)).toBe(true);
  expect(await isaret(sayfa)).toBe(1);
  expect(await pencereSayisi(acik)).toBe(2);

  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  await pencereyiKapat(acik, ilk);
  await expect.poll(() => pencereAcikMi(acik!, ilk)).toBe(false);
  expect((await taklitKaydi(uygulama)).mesajKutulari).toEqual([KAPATMA_KUTUSU]);
  expect(await pencereSayisi(acik)).toBe(1);
  expect(olaySatirlari(veriKoku, 'kapatma-onayi').map((s) => s.a)).toEqual([{ secim: 'kal' }, { secim: 'cik' }]);
});

test('dinleyici yokken: yeniden yükleme ve kapatma onay kutusu göstermez', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  const ilk = await ilkPencereNo(acik);
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 0 });
  await sayfa.evaluate(() => {
    (window as unknown as { __isaret?: number }).__isaret = 1;
  });
  await sayfa.mouse.click(8, 8);

  await anaSurectenYenile(acik, ilk);
  await expect.poll(() => isaret(sayfa).catch(() => 'yukleniyor')).toBeNull();
  await tasiyiciHazir(sayfa);

  await ikinciPencereAc(acik);
  await sayfa.mouse.click(8, 8);
  await pencereyiKapat(acik, ilk);
  await expect.poll(() => pencereAcikMi(acik!, ilk)).toBe(false);
  expect(await pencereSayisi(acik)).toBe(1);
  expect((await taklitKaydi(uygulama)).mesajKutulari).toEqual([]);
  expect(olaySatirlari(veriKoku, 'kapatma-onayi')).toEqual([]);
});

test('indirme: kayıt penceresi açılır, dosya seçilen yola birebir yazılır', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  const yol = path.join(hedefKlasoruAc(), 'indirilen.txt');
  await taklitKur(uygulama, { kaydetYolu: yol, mesajKutusuSecimi: 0 });

  await blobIndir(sayfa);
  await expect
    .poll(() => olaySatirlari(veriKoku, 'indirme').map((s) => s.a?.durum))
    .toEqual(['completed']);
  expect(fs.readFileSync(yol).equals(Buffer.from(INDIRME_ICERIGI, 'utf8'))).toBe(true);
  const kayit = await taklitKaydi(uygulama);
  expect(kayit.kaydetPencereleri).toHaveLength(1);
  expect(kayit.kaydetPencereleri[0].title).toBe(ANA_MESAJLAR.kaydet.baslik);
  expect(kayit.kaydetPencereleri[0].defaultPath.endsWith(`${path.sep}${INDIRME_ADI}`)).toBe(true);
  expect(kayit.mesajKutulari).toEqual([]);
  expect(olaySatirlari(veriKoku, 'indirme')[0].a).toEqual({
    uzanti: '.txt',
    bayt: Buffer.byteLength(INDIRME_ICERIGI, 'utf8'),
    durum: 'completed',
  });
});

test('indirmeden vazgeçme: dosya oluşmaz, kutu gösterilmez, sayfa yanıt verir', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  const klasor = hedefKlasoruAc();
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 0 });

  await blobIndir(sayfa);
  await expect.poll(async () => (await taklitKaydi(uygulama)).kaydetPencereleri).toHaveLength(1);
  await expect.poll(() => olaySatirlari(veriKoku, 'indirme').map((s) => s.a?.durum)).toEqual(['vazgecildi']);
  expect(fs.readdirSync(klasor)).toEqual([]);
  expect((await taklitKaydi(uygulama)).mesajKutulari).toEqual([]);
  await sayfaYanitVerir(sayfa);
});

test('indirme başarısız: yazılamayan hedefte Türkçe hata kutusu, günlükte interrupted', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  // Kayıt yolu olarak VAR OLAN bir klasör verilir: dosya oraya yazılamaz.
  const klasor = hedefKlasoruAc();
  await taklitKur(uygulama, { kaydetYolu: klasor, mesajKutusuSecimi: 0 });

  await blobIndir(sayfa);
  await expect.poll(async () => (await taklitKaydi(uygulama)).mesajKutulari).toEqual([
    {
      message: ANA_MESAJLAR.kaydet.basarisiz,
      detail: ANA_MESAJLAR.kaydet.basarisizAyrinti,
      buttons: [ANA_MESAJLAR.tamam],
    },
  ]);
  await expect.poll(() => olaySatirlari(veriKoku, 'indirme').map((s) => s.a?.durum)).toEqual(['interrupted']);
  expect(fs.readdirSync(klasor)).toEqual([]);
  await sayfaYanitVerir(sayfa);
});

test('PDF: A4 sayfalı PDF seçilen yola kaydedilir, önerilen ad temizlenir', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  const yol = path.join(hedefKlasoruAc(), 'cikti.pdf');
  await taklitKur(uygulama, { kaydetYolu: yol, mesajKutusuSecimi: 0 });

  expect(await pdfKaydet(sayfa, 'Sınıf Listesi 3/A')).toEqual({ durum: 'kaydedildi' });
  const veri = fs.readFileSync(yol);
  expect(veri.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  const belge = await PDFDocument.load(veri);
  const { width, height } = belge.getPage(0).getSize();
  expect(Math.abs(width - 595)).toBeLessThanOrEqual(1);
  expect(Math.abs(height - 842)).toBeLessThanOrEqual(1);

  const kayit = await taklitKaydi(uygulama);
  expect(kayit.kaydetPencereleri).toHaveLength(1);
  expect(kayit.kaydetPencereleri[0].title).toBe(ANA_MESAJLAR.kaydet.pdfBaslik);
  expect(kayit.kaydetPencereleri[0].defaultPath.endsWith(`${path.sep}Sınıf Listesi 3-A.pdf`)).toBe(true);
  expect(olaySatirlari(veriKoku, 'pdf-kaydet').map((s) => s.a)).toEqual([{ durum: 'kaydedildi', bayt: veri.length }]);
});

test("PDF'ten vazgeçme: vazgecildi döner, dosya yazılmaz", async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  const klasor = hedefKlasoruAc();
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 0 });

  expect(await pdfKaydet(sayfa, 'Sınıf Listesi 3/A')).toEqual({ durum: 'vazgecildi' });
  expect(fs.readdirSync(klasor)).toEqual([]);
  expect((await taklitKaydi(uygulama)).kaydetPencereleri).toHaveLength(1);
  expect(olaySatirlari(veriKoku, 'pdf-kaydet').map((s) => s.a)).toEqual([{ durum: 'vazgecildi' }]);
});

test('PDF yazılamıyor: hata döner, günlükte hata satırı, uygulama açık kalır', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  const klasor = hedefKlasoruAc();
  await taklitKur(uygulama, { kaydetYolu: klasor, mesajKutusuSecimi: 0 });

  expect(await pdfKaydet(sayfa, 'Sınıf Listesi 3/A')).toEqual({ durum: 'hata' });
  const satirlar = olaySatirlari(veriKoku, 'pdf-kaydet');
  expect(satirlar).toHaveLength(1);
  expect(satirlar[0].d).toBe('hata');
  expect(satirlar[0].a).toMatchObject({ durum: 'hata' });
  expect(typeof satirlar[0].a?.kod).toBe('string');
  expect(fs.readdirSync(klasor)).toEqual([]);
  expect(await pencereSayisi(acik)).toBe(1);
  await sayfaYanitVerir(sayfa);
});

test('güvenli depo sözleşmesi: gerçek safeStorage async gidiş-dönüşü', async () => {
  acik = await uygulamayiAc();
  await tasiyiciyaGit(acik.sayfa);
  const sonuc = await acik.uygulama.evaluate(async ({ safeStorage }, metin) => {
    const kullanilabilir = await safeStorage.isAsyncEncryptionAvailable();
    const sifreli = await safeStorage.encryptStringAsync(metin);
    const cozulen = await safeStorage.decryptStringAsync(sifreli);
    return {
      kullanilabilir,
      buffer: Buffer.isBuffer(sifreli),
      bos: sifreli.length === 0,
      acikMetinVar:
        sifreli.includes(Buffer.from(metin, 'utf8')) || sifreli.includes(Buffer.from(metin, 'utf16le')),
      alanlar: Object.keys(cozulen).sort(),
      result: cozulen.result,
      shouldReEncrypt: typeof cozulen.shouldReEncrypt,
    };
  }, DENEME_METNI);
  expect(sonuc).toEqual({
    kullanilabilir: true,
    buffer: true,
    bos: false,
    acikMetinVar: false,
    alanlar: ['result', 'shouldReEncrypt'],
    result: DENEME_METNI,
    shouldReEncrypt: 'boolean',
  });
});

test('günlük temizliği: köprü olayları dosya adı, klasör yolu ve kişisel değer yazmaz', async () => {
  acik = await uygulamayiAc();
  const { sayfa, uygulama, veriKoku } = acik;
  await tasiyiciyaGit(sayfa);
  const klasor = hedefKlasoruAc();

  // Başarılı ve başarısız indirme, başarılı ve başarısız PDF, kapatma onayı: her köprü olayı günlüğe düşer.
  await taklitKur(uygulama, { kaydetYolu: path.join(klasor, 'indirilen.txt'), mesajKutusuSecimi: 0 });
  await blobIndir(sayfa);
  await expect.poll(() => olaySatirlari(veriKoku, 'indirme')).toHaveLength(1);
  await taklitKur(uygulama, { kaydetYolu: klasor, mesajKutusuSecimi: 0 });
  await blobIndir(sayfa);
  await expect.poll(() => olaySatirlari(veriKoku, 'indirme')).toHaveLength(2);

  await taklitKur(uygulama, { kaydetYolu: path.join(klasor, 'cikti.pdf'), mesajKutusuSecimi: 0 });
  expect(await pdfKaydet(sayfa, 'Sınıf Listesi 3/A')).toEqual({ durum: 'kaydedildi' });
  await taklitKur(uygulama, { kaydetYolu: klasor, mesajKutusuSecimi: 0 });
  expect(await pdfKaydet(sayfa, 'Sınıf Listesi 3/A')).toEqual({ durum: 'hata' });

  await dinleyiciEkle(sayfa);
  await anaSurectenYenile(acik, await ilkPencereNo(acik));
  await expect.poll(() => olaySatirlari(veriKoku, 'kapatma-onayi')).toHaveLength(1);

  const metin = gunlukMetni(veriKoku);
  expect(olaySatirlari(veriKoku, 'pdf-kaydet')).toHaveLength(2);
  for (const yasak of ['Öğrenci', 'Sınıf Listesi', 'ilkadim-e2e-', '@']) expect(metin.includes(yasak), yasak).toBe(false);
  // Dinleyici sayfada durduğu için `kapat()` yine onay sorar: "çık" seçilir ki pencere kapanmayı reddetmesin.
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
});
