// Playwright `_electron` test yardımcısı (Y6-3 kartı A7; Y6-4 kartı A11). Spec kuralları: her spec dosyası kendi
// uygulamasını ve veri kökünü açar · gerçek `window.print()` ASLA çağrılmaz · gezintiyi ya da yeni pencereyi
// tetikleyen tıklama sayfa betiğinden yapılır (`sayfa.evaluate(() => el.click())`) · `afterEach` içinde `kapat()` ·
// sabit bekleme en çok 2 sn · e-posta adresi gibi kişisel değer test çıktısına yazılmaz.
//
// Y6-4: uygulama gerçek arka uçla (gömülü PostgreSQL + PostgREST + ağ geçidi) açılır. Veri kökü verilmezse
// `globalSetup`ın (sablon.ts) kurduğu şablon kök (varsayılan `bos`: sahip yok → ilk açılış sihirbazı; `tohumlu`:
// tohumlu geliştirme kökü → panel) uygulama kapalıyken yeni bir geçici köke kopyalanır: küme, `sirlar.bin` ve
// şifreleme anahtarını taşıyan `Local State` birlikte gelir. Kapanış arka ucu durdurduğu için 30 sn beklenir.
// Y6-5 kartı A9: ilk pencere kapı sayfasıyla (`acilis.html`) açılır; `sihirbaziDoldur` sihirbazı panele dek götürür,
// `kokIzinleri` kökün sahip + izin listesini SDDL olarak okur.
//
// İletişim kutuları ve dış bağlantı açma `taklitKur` ile testin kendi `evaluate` çağrısında taklit edilir; ürün
// kodunda test kapısı yoktur (Y6-3 G6). Eksik derlemede yardımcı testi ATLAMAZ, açık mesajla düşer.
// Y6-6 kartı A12, G18: uygulama kilidi. `uygulamayiAc` varsayılan olarak (`kilit: 'ac'`) kökte kilit dosyası varsa
// ilk ekranı bekler ve ilk ekran kilit ekranıysa `TEST_PAROLASI`nı GERÇEK arayüzden girip ana uygulamayı bekler;
// `kilit: 'birak'` kilit ekranında bırakır. `sihirbaziDoldur` "Okulu Kur"dan sonra parola belirleme ve kurtarma anahtarı
// adımlarını da geçer ve ekrandan okunan anahtarı döndürür. Parola ve anahtar DEĞERLERİ test çıktısına yazılmaz.
// Y6-7 kartı G4, G10: her açılış disk şifrelemesinin test kipini verir; `diskSifreleme` verilmezse `acik` (var olan
// spec'ler değişmeden geçer).
// Y8-5 kartı P4: `guncellemeAdresi` verilirse güncellemenin test kipi (`ILKADIM_GUNCELLEME_ADRESI`) açılır ve
// `LOCALAPPDATA` kökün `yerel-uygulama-verisi` alt klasörüne çevrilir; verilmezse ortamda o değişken hiç bulunmaz.
import { _electron as electron, expect, type ElectronApplication, type Locator, type Page } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { temizOrtam } from '../../../arac/electron-kos.ts';
import { sddlCoz } from '../../../src/cekirdek/veri-koku.ts';

export const MASAUSTU_KOKU = path.resolve(import.meta.dirname, '..', '..', '..');
export const WEB_KOKU = path.resolve(MASAUSTU_KOKU, '..', 'web');
const ELECTRON_EXE = path.join(MASAUSTU_KOKU, 'node_modules', 'electron', 'dist', 'electron.exe');
const ANA_GIRIS = path.join(MASAUSTU_KOKU, 'dist', 'ana', 'giris.js');
const WEB_GIRIS = path.join(WEB_KOKU, 'dist', 'index.html');
const PG_CTL = path.join(MASAUSTU_KOKU, '.bin', 'postgresql', 'bin', 'pg_ctl.exe');
const SISTEM = process.env.SystemRoot ?? 'C:\\Windows';

const KAPANMA_SURESI_MS = 30_000;
const ILK_PENCERE_SURESI_MS = 300_000; // şablon kurulurken ilk açılış tam göçü bekler
const IKINCI_ORNEK_SURESI_MS = 15_000;
const KOS_SURESI_MS = 300_000;

export type SablonAdi = 'bos' | 'tohumlu';
/** `globalSetup` şablon köklerin yolunu bu ortam değişkenlerinde verir (yalnız test sürecinin ortamı). */
export const SABLON_DEGISKENLERI: Record<SablonAdi, string> = {
  bos: 'E2E_SABLON_BOS',
  tohumlu: 'E2E_SABLON_TOHUMLU',
};

export interface AcikUygulama {
  uygulama: ElectronApplication;
  sayfa: Page; // ilk pencere
  veriKoku: string;
  /** 30 sn içinde kapanmazsa süreci öldürür ve kökte kalan sunucuları durdurur; kendi açtığı veri kökünü siler. */
  kapat(): Promise<void>;
}

export interface TaklitKaydi {
  disAcilan: string[];
  mesajKutulari: Array<{ message: string; detail: string; buttons: string[] }>;
  kaydetPencereleri: Array<{ title: string; defaultPath: string }>;
  /** Y7-1 kartı P4: `shell.openPath` çağrıları (dosya açıcının geçici kopya yolu); program açılmaz. */
  acilanYollar: string[];
}

function bekle(ms: number): Promise<void> {
  return new Promise((coz) => setTimeout(coz, ms));
}

function asciiMi(metin: string): boolean {
  return /^[\x20-\x7e]*$/.test(metin);
}

function onKosullariDenetle(): void {
  for (const [yol, cozum] of [
    [ELECTRON_EXE, 'apps/desktop içinde "npm ci" koşulmalı'],
    [ANA_GIRIS, 'apps/desktop içinde "npm run derle" koşulmalı'],
    [WEB_GIRIS, 'apps/web içinde "npm run build" koşulmalı'],
  ] as const) {
    if (!fs.existsSync(yol)) throw new Error(`${yol} yok; ${cozum} (test atlanmaz)`);
  }
}

/** Disk şifrelemesinin test kipi (Y6-7 kartı G4): paketlenmemiş uygulama okumayı bu ortam değişkeninden alır. */
export type DiskSifrelemeKipi = 'acik' | 'kapali' | 'okunamiyor';

/**
 * Y8-5 kartı P4: güncelleme adresi verilen koşuda `LOCALAPPDATA` veri kökünün bu alt klasörüne çevrilir; kütüphane
 * indirdiği dosyayı `%LOCALAPPDATA%\<önbellek adı>\pending\` altına koyar, gerçek `%LOCALAPPDATA%`a hiçbir şey düşmez.
 */
export const YEREL_UYGULAMA_VERISI = 'yerel-uygulama-verisi';

/** Test kipinin önbellek klasörü adı (`src/ana/guncelleyici.ts` `TEST_ONBELLEK_ADI` ile birebir). */
export const GUNCELLEME_TEST_ONBELLEGI = 'ilkadim-guncelleme-test';

/** Güncelleme adresiyle açılan kökte kütüphanenin indirdiği dosyaların klasörü. */
export function guncellemeBekleyenKlasoru(veriKoku: string): string {
  return path.join(veriKoku, YEREL_UYGULAMA_VERISI, GUNCELLEME_TEST_ONBELLEGI, 'pending');
}

function ortam(veriKoku: string, disk: DiskSifrelemeKipi = 'acik', guncellemeAdresi?: string): NodeJS.ProcessEnv {
  const kopya = temizOrtam(process.env);
  for (const ad of Object.values(SABLON_DEGISKENLERI)) delete kopya[ad];
  delete kopya.ILKADIM_GUNCELLEME_ADRESI;
  const temel = { ...kopya, ILKADIM_VERI: veriKoku, ILKADIM_DISK_SIFRELEME: disk };
  if (guncellemeAdresi === undefined) return temel;
  return {
    ...temel,
    ILKADIM_GUNCELLEME_ADRESI: guncellemeAdresi,
    LOCALAPPDATA: path.join(veriKoku, YEREL_UYGULAMA_VERISI),
  };
}

function bittiMi(surec: { exitCode: number | null; signalCode: NodeJS.Signals | null }): boolean {
  return surec.exitCode !== null || surec.signalCode !== null;
}

/** Süreci ve çocuklarını (çizim, GPU, PostgREST) zorla sonlandırır; süreç zaten bitmişse sessizce geçer. */
export function agaciOldur(pid: number | undefined): void {
  if (pid === undefined) return;
  try {
    execFileSync(path.join(SISTEM, 'System32', 'taskkill.exe'), ['/PID', String(pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    });
  } catch {
    // süreç zaten bitmiş olabilir
  }
}

/** Süreç numarası canlı mı (işletim sistemine sorulur). */
export function surecCanliMi(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (hata) {
    return (hata as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** `tasklist`te verilen numarada, verilen adla bir süreç var mı. */
export function tasklistteVarMi(pid: number, ad: string): boolean {
  const cikti = execFileSync(
    path.join(SISTEM, 'System32', 'tasklist.exe'),
    ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'],
    { encoding: 'utf8', windowsHide: true },
  );
  return cikti.toLowerCase().includes(`"${ad.toLowerCase()}","${pid}"`);
}

function pidDosyasi(dosya: string): number | null {
  try {
    const pid = Number(fs.readFileSync(dosya, 'utf8').split(/\r?\n/)[0]?.trim());
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

/** Kökün sunucu süreçleri: `postmaster.pid` ve `calisma\postgrest.pid` dosyalarındaki numaralar (dosya yoksa null). */
export function kokSurecleri(veriKoku: string): { postgres: number | null; postgrest: number | null } {
  return {
    postgres: pidDosyasi(path.join(veriKoku, 'pg', 'postmaster.pid')),
    postgrest: pidDosyasi(path.join(veriKoku, 'calisma', 'postgrest.pid')),
  };
}

/** Komut satırı bu kökün kümesini (`-D <kök>\pg`) gösteren postgres.exe ana süreçleri (PowerShell CIM sorgusu). */
export function kumeSurecleri(veriKoku: string): number[] {
  // pg_ctl yolu ileri bölüye çevirebilir: iki taraf da aynı biçime getirilir.
  const bicimle = (metin: string): string => metin.replaceAll('\\', '/').toLowerCase();
  const kume = bicimle(path.join(veriKoku, 'pg'));
  const betik =
    "Get-CimInstance Win32_Process -Filter \"Name='postgres.exe'\" | ForEach-Object { \"$($_.ProcessId)`t$($_.CommandLine)\" }";
  const cikti = execFileSync(path.join(SISTEM, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-Command', betik], {
    encoding: 'utf8',
    windowsHide: true,
  });
  return cikti
    .split(/\r?\n/)
    .map((satir) => satir.split('\t'))
    .filter(([, komut]) => komut !== undefined && bicimle(komut).includes(kume) && /\s-D\s/.test(komut))
    .map(([pid]) => Number(pid));
}

/**
 * Kökte kalmış sunucuları durdurur (yalnız uygulama zorla öldürüldükten sonra gerekir): küme `pg_ctl stop -m
 * immediate` ile, PostgREST ise numarası `postgrest.pid`te ve adı postgrest.exe ise öldürülür.
 */
export function kokuTemizle(veriKoku: string): void {
  const { postgres, postgrest } = kokSurecleri(veriKoku);
  if (postgrest !== null && tasklistteVarMi(postgrest, 'postgrest.exe')) agaciOldur(postgrest);
  if (postgres !== null && fs.existsSync(PG_CTL)) {
    try {
      execFileSync(PG_CTL, ['-D', path.join(veriKoku, 'pg'), '-m', 'immediate', '-w', '-t', '30', 'stop'], {
        stdio: 'ignore',
        windowsHide: true,
        env: { SystemRoot: SISTEM, PATH: path.join(SISTEM, 'System32') },
      });
    } catch {
      // küme zaten durmuş olabilir
    }
  }
}

/** `globalSetup`ın kurduğu şablon kökün yolu; kurulmamışsa açık mesajla düşer. */
export function sablonYolu(sablon: SablonAdi): string {
  const yol = process.env[SABLON_DEGISKENLERI[sablon]];
  if (yol === undefined || !fs.existsSync(yol)) {
    throw new Error(`"${sablon}" şablon kökü yok; e2e "npm run e2e" (playwright.config globalSetup) ile koşulmalı`);
  }
  return yol;
}

/** Şablon kökü (uygulama kapalıyken kurulmuş) verilen boş klasöre kopyalar. */
export async function sablonuKopyala(hedef: string, sablon: SablonAdi = 'bos'): Promise<void> {
  await fs.promises.cp(sablonYolu(sablon), hedef, { recursive: true, errorOnExist: true, force: false });
}

function cikisiBekle(surec: { exitCode: number | null; signalCode: NodeJS.Signals | null; once(olay: 'exit', dinleyici: () => void): unknown }, ms: number): Promise<boolean> {
  if (bittiMi(surec)) return Promise.resolve(true);
  return Promise.race([new Promise<boolean>((coz) => surec.once('exit', () => coz(true))), bekle(ms).then(() => bittiMi(surec))]);
}

async function kokuSil(veriKoku: string): Promise<void> {
  await fs.promises.rm(veriKoku, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

export async function uygulamayiAc(
  secenek: {
    sablon?: SablonAdi;
    veriKoku?: string;
    argumanlar?: string[];
    kilit?: 'ac' | 'birak';
    diskSifreleme?: DiskSifrelemeKipi;
    /** Y8-5: sahte beslemenin adresi (`http://127.0.0.1:<kapı>/…`); verilince `LOCALAPPDATA` kökün altına çevrilir. */
    guncellemeAdresi?: string;
  } = {},
): Promise<AcikUygulama> {
  onKosullariDenetle();
  const kendiActi = secenek.veriKoku === undefined;
  if (kendiActi && !asciiMi(os.tmpdir())) throw new Error(`Geçici klasör ASCII değil (${os.tmpdir()}); veri kökü ASCII olmalı`);
  const veriKoku = secenek.veriKoku ?? (await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ilkadim-e2e-')));
  if (!asciiMi(veriKoku)) throw new Error(`Veri kökü ASCII değil (${veriKoku})`);
  if (kendiActi) {
    try {
      await fs.promises.rm(veriKoku, { recursive: true, force: true });
      await sablonuKopyala(veriKoku, secenek.sablon ?? 'bos');
    } catch (hata) {
      await kokuSil(veriKoku);
      throw hata;
    }
  }
  if (secenek.guncellemeAdresi !== undefined) {
    await fs.promises.mkdir(path.join(veriKoku, YEREL_UYGULAMA_VERISI), { recursive: true });
  }

  const uygulama = await electron.launch({
    executablePath: ELECTRON_EXE,
    args: [MASAUSTU_KOKU, ...(secenek.argumanlar ?? [])],
    cwd: MASAUSTU_KOKU,
    env: ortam(veriKoku, secenek.diskSifreleme, secenek.guncellemeAdresi) as Record<string, string>,
    timeout: ILK_PENCERE_SURESI_MS,
  });
  const surec = uygulama.process();
  let sayfa: Page;
  try {
    sayfa = await uygulama.firstWindow({ timeout: ILK_PENCERE_SURESI_MS });
  } catch (hata) {
    agaciOldur(surec.pid);
    await cikisiBekle(surec, 5000);
    kokuTemizle(veriKoku);
    if (kendiActi) await kokuSil(veriKoku);
    throw hata;
  }

  let kapatildi = false;
  const acik: AcikUygulama = {
    uygulama,
    sayfa,
    veriKoku,
    async kapat() {
      if (kapatildi) return;
      kapatildi = true;
      const kapandi = await Promise.race([
        uygulama.close().then(
          () => true,
          () => false,
        ),
        bekle(KAPANMA_SURESI_MS).then(() => false),
      ]);
      if (!kapandi || !bittiMi(surec)) {
        agaciOldur(surec.pid);
        kokuTemizle(veriKoku);
      }
      if (!(await cikisiBekle(surec, 5000))) throw new Error(`Electron süreci (${surec.pid}) sonlandırılamadı`);
      if (kendiActi) await kokuSil(veriKoku);
    },
  };
  if ((secenek.kilit ?? 'ac') === 'ac' && fs.existsSync(path.join(veriKoku, 'kilit.json'))) {
    try {
      await ilkEkranKilitliyseAc(sayfa);
    } catch (hata) {
      await acik.kapat();
      throw hata;
    }
  }
  return acik;
}

// Uygulama kilidi metinleri apps/web `MASAUSTU_METIN` (features/masaustu/messages.ts) ve `ONBOARDING_METIN` ile birebir.
export const KILIT_METIN = {
  parolaBaslik: 'Uygulama parolası belirleyin', // parola.baslik
  parola: 'Parola', // parola.parola
  parolaTekrar: 'Parola (tekrar)', // parola.parolaTekrar
  parolaKaydet: 'Parolayı kaydet', // parola.kaydet
  anahtarBaslik: 'Kurtarma anahtarınız', // kurtarmaAnahtari.baslik
  anahtarOnay: 'Kurtarma anahtarını yazdım ve güvenli bir yere koydum.', // kurtarmaAnahtari.onay
  kopyala: 'Kopyala', // kurtarmaAnahtari.kopyala
  kopyalandi: 'Anahtar kopyalandı', // kurtarmaAnahtari.kopyalandi
  devam: 'Devam', // kurtarmaAnahtari.devam
  basari: 'Okulunuz hazır.', // basari başlığı (SuccessStep)
  kilitBaslik: 'İLK ADIM kilitli', // kilit.baslik
  kilidiAc: 'Kilidi aç', // kilit.ac
  yanlis: (kalan: number) => `Parola yanlış. ${kalan} deneme hakkınız kaldı.`, // kilit.yanlis
  yanlisBekle: 'Parola yanlış.', // kilit.yanlisBekle
  bekleOnek: 'Çok fazla yanlış deneme yapıldı.', // kilit.bekle (başı)
  unuttum: 'Parolamı unuttum', // kilit.unuttum
  kurtarmaBaslik: 'Parolayı kurtarma anahtarıyla yenileyin', // kurtarma.baslik
  anahtar: 'Kurtarma anahtarı', // kurtarma.anahtar
  yeniParola: 'Yeni parola', // kurtarma.yeniParola
  yeniParolaTekrar: 'Yeni parola (tekrar)', // kurtarma.yeniParolaTekrar
  parolayiYenile: 'Parolayı yenile', // kurtarma.kaydet
  anahtarYanlis: 'Kurtarma anahtarı yanlış.', // kurtarma.yanlis
  sirKurtarmaBaslik: 'Güvenlik anahtarları okunamadı', // sirKurtarma.baslik
  sirKurtarmaDevam: 'Devam', // sirKurtarma.kaydet
  kilitBozukBaslik: 'Uygulama kilidi okunamadı', // kilitBozuk.baslik
  ayarBaslik: 'Uygulama kilidi', // ayar.baslik
  eskiParola: 'Geçerli parola', // ayar.eskiParola
  parolaDegistir: 'Parolayı değiştir', // ayar.parolaDegistir
  parolaDegisti: 'Parola değiştirildi', // ayar.parolaDegisti
  bostaEtiket: 'Kullanılmadığında kilitle', // ayar.bostaEtiket
  bostaKaydedildi: 'Kilit süresi kaydedildi', // ayar.bostaKaydedildi
  simdiKilitle: 'Şimdi kilitle', // ayar.simdiKilitle
} as const;

// Yedek metinleri apps/web `MASAUSTU_METIN.yedek` (features/masaustu/messages.ts) ile birebir (Y8-3 kartı P4).
export const YEDEK_METIN = {
  klasorBaslik: 'Yedekler nereye kopyalansın?', // yedek.adim.baslik
  klasorSec: 'Klasör seç', // yedek.adim.klasorSec
  simdilikGec: 'Şimdilik geç', // yedek.adim.simdilikGec
  devam: 'Devam', // yedek.adim.devam
  kapanisBaslik: 'Yedek alınıyor', // yedek.kapanis.baslik
  kapanisHataBaslik: 'Yedek alınamadı', // yedek.kapanis.hataBaslik
  ilerlemeEtiketi: 'Yedek adımı', // yedek.kapanis.ilerlemeEtiketi
  dosyalarAdimi: 'Belgeler ve fotoğraflar ekleniyor', // yedek.adimlar.dosyalar
  yenidenDene: 'Yeniden dene', // yedek.kapanis.yenidenDene
  yedeklemedenKapat: 'Yedeklemeden kapat', // yedek.kapanis.yedeklemedenKapat
} as const;

/** Atılabilir test parolası (şablonlar ve yardımcılar bununla kurar); değeri test çıktısına yazılmaz. */
export const TEST_PAROLASI = 'e2e-Atilabilir-Parola-7';

/** Kurtarma anahtarı biçimi (kart A2). */
export const ANAHTAR_KALIBI = /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){5}$/;

/** Gezinti başlatabilecek düğmeye sayfa betiğinden tıklar (yardımcı kuralı). */
export async function betiktenTikla(sayfa: Page, ad: string): Promise<void> {
  await sayfa.getByRole('button', { name: ad, exact: true }).evaluate((dugme) => (dugme as HTMLButtonElement).click());
}

export function kilitBasligi(sayfa: Page) {
  return sayfa.getByRole('heading', { level: 1, name: KILIT_METIN.kilitBaslik, exact: true });
}

/** Kapı sayfası yerleşene dek bekler; ilk ekran kilit ekranıysa parolayı girer ve ana uygulamayı bekler. */
async function ilkEkranKilitliyseAc(sayfa: Page): Promise<void> {
  const kilit = kilitBasligi(sayfa);
  const baska = sayfa
    .getByRole('heading', { level: 1, name: KILIT_METIN.sirKurtarmaBaslik, exact: true })
    .or(sayfa.getByRole('heading', { level: 1, name: KILIT_METIN.kilitBozukBaslik, exact: true }))
    .or(sayfa.getByRole('heading', { level: 1, name: KILIT_METIN.parolaBaslik, exact: true }))
    .or(sayfa.locator('main#icerik'));
  await kilit.or(baska).first().waitFor({ timeout: ILK_PENCERE_SURESI_MS });
  if (await kilit.isVisible()) await kilidiAc(sayfa);
}

/** Kilit ekranında parolayı arayüzden girer ve ana uygulamanın yüklenmesini bekler. */
export async function kilidiAc(sayfa: Page, parola: string = TEST_PAROLASI): Promise<void> {
  await expect(kilitBasligi(sayfa)).toBeVisible({ timeout: 120_000 });
  await sayfa.getByLabel(KILIT_METIN.parola, { exact: true }).fill(parola);
  await betiktenTikla(sayfa, KILIT_METIN.kilidiAc);
  await expect(sayfa.locator('main#icerik h1').first()).toBeVisible({ timeout: 60_000 });
}

/**
 * Parola belirleme ekranında parolayı iki kez girer, kurtarma anahtarını ekrandan okur, onay kutusunu işaretleyip
 * "Devam"a basar (tıklama sayfa betiğinden: sihirbazsız kökte gezinti başlatır). Okunan anahtarı döndürür.
 */
export async function parolaBelirle(sayfa: Page, parola: string = TEST_PAROLASI): Promise<string> {
  await expect(sayfa.getByRole('heading', { level: 1, name: KILIT_METIN.parolaBaslik, exact: true })).toBeVisible({
    timeout: 120_000,
  });
  await sayfa.getByLabel(KILIT_METIN.parola, { exact: true }).fill(parola);
  await sayfa.getByLabel(KILIT_METIN.parolaTekrar, { exact: true }).fill(parola);
  await sayfa.getByRole('button', { name: KILIT_METIN.parolaKaydet, exact: true }).click();
  const kutu = sayfa.getByTestId('kurtarma-anahtari');
  await expect(kutu).toBeVisible({ timeout: 30_000 });
  const anahtar = ((await kutu.textContent()) ?? '').trim();
  if (!ANAHTAR_KALIBI.test(anahtar)) throw new Error('Kurtarma anahtarı beklenen biçimde değil (değer yazılmadı)');
  await sayfa.getByRole('checkbox', { name: KILIT_METIN.anahtarOnay }).click();
  await betiktenTikla(sayfa, KILIT_METIN.devam);
  return anahtar;
}

/**
 * Y8-3: kapı sayfasındaki yedek klasörü adımında "Şimdilik geç"e basar (tıklama sayfa betiğinden: sihirbazsız kökte
 * gezinti başlatır). Klasör sorulmayan kökte (karar verilmiş, `yedek.json`) çağrılmaz.
 */
export async function klasorAdiminiGec(sayfa: Page): Promise<void> {
  await expect(sayfa.getByRole('heading', { level: 1, name: YEDEK_METIN.klasorBaslik, exact: true })).toBeVisible({
    timeout: 60_000,
  });
  await betiktenTikla(sayfa, YEDEK_METIN.simdilikGec);
}

/**
 * Uygulamayı Playwright'sız başlatır ve çıkmasını bekler (en çok 300 sn; aşılırsa süreç ağacı öldürülür ve
 * `cikisKodu` null). stdout ve stderr toplanır.
 */
export async function kosVeBekle(
  veriKoku: string,
  argumanlar: string[],
): Promise<{ cikisKodu: number | null; stdout: string; stderr: string }> {
  onKosullariDenetle();
  const cocuk = spawn(ELECTRON_EXE, [MASAUSTU_KOKU, ...argumanlar], {
    cwd: MASAUSTU_KOKU,
    env: ortam(veriKoku),
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let stdout = '';
  let stderr = '';
  cocuk.stdout.setEncoding('utf8');
  cocuk.stdout.on('data', (parca: string) => {
    stdout += parca;
  });
  cocuk.stderr.setEncoding('utf8');
  cocuk.stderr.on('data', (parca: string) => {
    stderr += parca;
  });
  const cikisKodu = await new Promise<number | null>((coz, reddet) => {
    const zaman = setTimeout(() => coz(null), KOS_SURESI_MS);
    cocuk.once('error', (hata) => {
      clearTimeout(zaman);
      reddet(hata);
    });
    cocuk.once('exit', (kod) => {
      clearTimeout(zaman);
      coz(kod);
    });
  });
  if (cikisKodu === null) {
    agaciOldur(cocuk.pid);
    await cikisiBekle(cocuk, 5000);
    kokuTemizle(veriKoku);
  }
  return { cikisKodu, stdout, stderr };
}

/** Aynı veri köküyle ikinci bir uygulama örneği başlatır; en çok 15 sn bekler, bitmezse öldürür ve `null` döndürür. */
export async function ikinciOrnegiBaslat(veriKoku: string): Promise<{ cikisKodu: number | null }> {
  onKosullariDenetle();
  const cocuk = spawn(ELECTRON_EXE, [MASAUSTU_KOKU], {
    cwd: MASAUSTU_KOKU,
    env: ortam(veriKoku),
    stdio: 'ignore',
    windowsHide: true,
  });
  const sonuc = await new Promise<number | null>((coz, reddet) => {
    const zaman = setTimeout(() => coz(null), IKINCI_ORNEK_SURESI_MS);
    cocuk.once('error', (hata) => {
      clearTimeout(zaman);
      reddet(hata);
    });
    cocuk.once('exit', (kod) => {
      clearTimeout(zaman);
      coz(kod);
    });
  });
  if (sonuc === null) {
    agaciOldur(cocuk.pid);
    if (!(await cikisiBekle(cocuk, 5000))) throw new Error(`İkinci örnek (${cocuk.pid}) sonlandırılamadı`);
  }
  return { cikisKodu: sonuc };
}

// Sihirbaz metinleri apps/web `ONBOARDING_METIN` (features/onboarding/messages.ts) ile birebir.
export const SIHIRBAZ_BASLIGI = 'Okulunu Kur'; // ONBOARDING_METIN.baslik
const SIHIRBAZ = {
  okulAdi: 'Okul Adı', // organizasyon.alanlar.name.etiket
  sehir: 'Şehir', // organizasyon.alanlar.city.etiket
  egitimYili: 'Eğitim Yılı', // siniflar.alanlar.academicYear.etiket
  sinifAdi: 'Sınıf Adı', // siniflar.alanlar.sinifAdi.etiket
  sinifEkle: 'Sınıf Ekle', // siniflar.sinifEkle
  devam: 'Devam', // eylemler.devam
  okuluKur: 'Okulu Kur', // eylemler.okuluKur
  paneleGit: 'Genel Durum’a git', // basari.panelegit
};

export interface SihirbazGirdisi {
  okulAdi: string;
  sehir: string;
  egitimYili: string;
  siniflar: string[];
}

export const VARSAYILAN_SIHIRBAZ: SihirbazGirdisi = {
  okulAdi: 'Deneme Anaokulu',
  sehir: 'Ankara',
  egitimYili: '2026-2027',
  siniflar: ['Kelebekler', 'Arılar'],
};

/**
 * Kapı sayfasındaki ilk açılış sihirbazını doldurur: okul bilgileri → eğitim yılı ve sınıflar → "Okulu Kur" →
 * parola belirleme → kurtarma anahtarı (Y6-6) → yedek klasörü "Şimdilik geç" (Y8-3) → başarı ekranının düğmesiyle
 * panele geçer ve panel başlığını bekler. Kullanılan girdiyi ve ekrandan okunan kurtarma anahtarını döndürür.
 */
export async function sihirbaziDoldur(
  sayfa: Page,
  girdi: Partial<SihirbazGirdisi> = {},
): Promise<SihirbazGirdisi & { kurtarmaAnahtari: string }> {
  const g = await sihirbaziGonder(sayfa, girdi);

  // Y6-6: "Okulu Kur"dan sonra parola belirlenir, kurtarma anahtarı okunur ve onaylanır; Y8-3: klasör adımı geçilir.
  const kurtarmaAnahtari = await parolaBelirle(sayfa);
  await klasorAdiminiGec(sayfa);
  await expect(sayfa.getByRole('heading', { level: 2, name: KILIT_METIN.basari, exact: true })).toBeVisible({
    timeout: 60_000,
  });

  // Başarı ekranının düğmesi ana uygulamaya geçirir (gezinti): tıklama sayfa betiğinden yapılır.
  const panele = sayfa.getByRole('button', { name: SIHIRBAZ.paneleGit, exact: true });
  await expect(panele).toBeVisible({ timeout: 60_000 });
  await panele.evaluate((dugme) => (dugme as HTMLButtonElement).click());
  await expect(sayfa.locator('main#icerik h1').first()).toBeVisible({ timeout: 60_000 });
  return { ...g, kurtarmaAnahtari };
}

/** Sihirbazın iki adımını doldurup "Okulu Kur"a basar (parola adımına girmez); kullanılan girdiyi döndürür. */
export async function sihirbaziGonder(sayfa: Page, girdi: Partial<SihirbazGirdisi> = {}): Promise<SihirbazGirdisi> {
  const g: SihirbazGirdisi = { ...VARSAYILAN_SIHIRBAZ, ...girdi };
  await expect(sayfa.getByRole('heading', { level: 1, name: SIHIRBAZ_BASLIGI })).toBeVisible({ timeout: 120_000 });
  await sayfa.getByLabel(SIHIRBAZ.okulAdi).fill(g.okulAdi);
  await sayfa.getByLabel(SIHIRBAZ.sehir).fill(g.sehir);
  await sayfa.getByRole('button', { name: SIHIRBAZ.devam, exact: true }).click();

  await sayfa.getByLabel(SIHIRBAZ.egitimYili).fill(g.egitimYili);
  for (const [sira, ad] of g.siniflar.entries()) {
    await sayfa.getByRole('button', { name: SIHIRBAZ.sinifEkle, exact: true }).click();
    await sayfa.getByLabel(SIHIRBAZ.sinifAdi).nth(sira).fill(ad);
  }
  await sayfa.getByRole('button', { name: SIHIRBAZ.okuluKur, exact: true }).click();
  return g;
}

/** Kökün sahip + izin listesi SDDL metni (`Owner, Access`; yol komut metnine değil ortam değişkenine konur). */
export function kokIzinleri(veriKoku: string): string {
  const betik = [
    "$ErrorActionPreference = 'Stop'",
    '$d = New-Object System.IO.DirectoryInfo -ArgumentList $env:E2E_IZIN_YOLU',
    "$b = [System.Security.AccessControl.AccessControlSections]'Owner, Access'",
    '[Console]::Out.Write($d.GetAccessControl($b).GetSecurityDescriptorSddlForm($b))',
  ].join('\n');
  return execFileSync(
    path.join(SISTEM, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(betik, 'utf16le').toString('base64')],
    { encoding: 'utf8', windowsHide: true, env: { ...process.env, E2E_IZIN_YOLU: veriKoku } },
  ).trim();
}

/**
 * Kök izinleri veri-koku.ts'in hedef biçiminde mi: devralma kapalı ve tam üç satır — Administrators, SYSTEM ve bir
 * kullanıcı; hepsi izin türünde, tam denetim, alt klasör ve dosyalara geçer.
 */
export function izinHedefBicimdeMi(sddl: string): boolean {
  const tanim = sddlCoz(sddl);
  const kimlikler = new Set(tanim.satirlar.map((s) => s.kimlik));
  return (
    tanim.devralmaKapali &&
    tanim.satirlar.length === 3 &&
    kimlikler.size === 3 &&
    kimlikler.has('S-1-5-32-544') &&
    kimlikler.has('S-1-5-18') &&
    tanim.satirlar.every(
      (s) =>
        s.tur === 'A' &&
        (s.haklar === 'FA' || s.haklar.toLowerCase() === '0x1f01ff') &&
        (s.bayraklar.match(/../g) ?? []).sort().join('') === 'CIOI',
    )
  );
}

/**
 * Ana süreçte iletişim kutularını ve dış bağlantı açmayı taklit eder; her çağrı `globalThis` üstündeki test kaydına
 * yazılır (kayıt ürün kodunda değil, burada kurulur). Her çağrı kaydı sıfırlar. Kayıt penceresinden vazgeçme
 * (`kaydetYolu: null`) gerçek Electron gibi boş dize döndürür. Y8-3: Windows'un klasör penceresi (`showOpenDialog`)
 * de taklit edilir; `klasorYolu` verilmezse ya da null ise pencereden vazgeçilmiş sayılır (gerçek pencere açılmaz).
 */
export async function taklitKur(
  uygulama: ElectronApplication,
  ayar: { kaydetYolu: string | null; mesajKutusuSecimi: number; klasorYolu?: string | null },
): Promise<void> {
  await uygulama.evaluate(({ dialog, shell }, a) => {
    const kayit: TaklitKaydi = { disAcilan: [], mesajKutulari: [], kaydetPencereleri: [], acilanYollar: [] };
    (globalThis as unknown as { __ilkadimTaklit?: TaklitKaydi }).__ilkadimTaklit = kayit;
    const secenekler = (argumanlar: unknown[]): Record<string, unknown> => {
      const son = argumanlar[argumanlar.length - 1];
      return son !== null && typeof son === 'object' ? (son as Record<string, unknown>) : {};
    };
    const kutuyaYaz = (s: Record<string, unknown>): void => {
      kayit.mesajKutulari.push({
        message: String(s.message ?? ''),
        detail: String(s.detail ?? ''),
        buttons: Array.isArray(s.buttons) ? s.buttons.map(String) : [],
      });
    };
    const d = dialog as unknown as Record<string, unknown>;
    d.showSaveDialogSync = (...argumanlar: unknown[]): string => {
      const s = secenekler(argumanlar);
      kayit.kaydetPencereleri.push({ title: String(s.title ?? ''), defaultPath: String(s.defaultPath ?? '') });
      return a.kaydetYolu ?? '';
    };
    d.showMessageBoxSync = (...argumanlar: unknown[]): number => {
      kutuyaYaz(secenekler(argumanlar));
      return a.mesajKutusuSecimi;
    };
    d.showMessageBox = (...argumanlar: unknown[]): Promise<{ response: number; checkboxChecked: boolean }> => {
      kutuyaYaz(secenekler(argumanlar));
      return Promise.resolve({ response: a.mesajKutusuSecimi, checkboxChecked: false });
    };
    d.showOpenDialog = (): Promise<{ canceled: boolean; filePaths: string[] }> => {
      const yol = a.klasorYolu ?? null;
      return Promise.resolve(yol === null ? { canceled: true, filePaths: [] } : { canceled: false, filePaths: [yol] });
    };
    d.showErrorBox = (baslik: unknown, icerik: unknown): void => {
      kayit.mesajKutulari.push({ message: String(baslik), detail: String(icerik), buttons: [] });
    };
    (shell as unknown as Record<string, unknown>).openExternal = (url: unknown): Promise<void> => {
      kayit.disAcilan.push(String(url));
      return Promise.resolve();
    };
    // Gerçek Electron gibi başarıda boş dize döner; dosya açılmaz.
    (shell as unknown as Record<string, unknown>).openPath = (yol: unknown): Promise<string> => {
      kayit.acilanYollar.push(String(yol));
      return Promise.resolve('');
    };
  }, ayar);
}

/** Y7-1 kartı P4: seçilecek dosya (baytlar testte üretilir; depoya ikili fikstür girmez). */
export interface SecilenDosya {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/**
 * `FileTrigger` (components/ui) düğmesine bağlı gizli dosya alanına dosyayı verir: alan düğmenin hemen önündeki
 * kardeş `<input type="file">`dır; seçim iletişim kutusu açılmaz.
 */
export async function dosyaSec(dugme: Locator, dosya: SecilenDosya): Promise<void> {
  await dugme.locator('xpath=preceding-sibling::input[@type="file"][1]').setInputFiles(dosya);
}

function pngParcasi(tur: string, veri: Buffer): Buffer {
  const uzunluk = Buffer.alloc(4);
  uzunluk.writeUInt32BE(veri.length);
  const turVeri = Buffer.concat([Buffer.from(tur, 'ascii'), veri]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(turVeri));
  return Buffer.concat([uzunluk, turVeri, crc]);
}

/** Tek renkli, 8 bit RGB PNG (geçerli, çözülebilir); bellekte üretilir. */
export function pngUret(genislik: number, yukseklik: number, renk: [number, number, number]): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(genislik, 0);
  ihdr.writeUInt32BE(yukseklik, 4);
  ihdr[8] = 8; // bit derinliği
  ihdr[9] = 2; // RGB
  const satir = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: genislik }, () => renk).flat())]);
  const ham = Buffer.concat(Array.from({ length: yukseklik }, () => satir));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngParcasi('IHDR', ihdr),
    pngParcasi('IDAT', zlib.deflateSync(ham)),
    pngParcasi('IEND', Buffer.alloc(0)),
  ]);
}

/** En küçük geçerli PDF (tek boş sayfa); bellekte üretilir. */
export function pdfUret(): Buffer {
  const nesneler = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>',
  ];
  let govde = '%PDF-1.4\n';
  const konumlar: number[] = [];
  nesneler.forEach((n, i) => {
    konumlar.push(govde.length);
    govde += `${i + 1} 0 obj\n${n}\nendobj\n`;
  });
  const xref = govde.length;
  govde += `xref\n0 ${nesneler.length + 1}\n0000000000 65535 f \n`;
  for (const k of konumlar) govde += `${String(k).padStart(10, '0')} 00000 n \n`;
  govde += `trailer\n<< /Size ${nesneler.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(govde, 'latin1');
}

/** `taklitKur`un tuttuğu kaydın kopyası; taklit kurulmamışsa hata. */
export async function taklitKaydi(uygulama: ElectronApplication): Promise<TaklitKaydi> {
  const kayit = await uygulama.evaluate(() => (globalThis as unknown as { __ilkadimTaklit?: TaklitKaydi }).__ilkadimTaklit ?? null);
  if (kayit === null) throw new Error('taklitKur çağrılmadan taklitKaydi istendi');
  return kayit;
}
