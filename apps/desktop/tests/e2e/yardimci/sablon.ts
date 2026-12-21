// e2e şablon kökleri (Y6-4 kartı A11, G14): Playwright `globalSetup`. Dönen işlev `globalTeardown`dur (Playwright
// sözleşmesi).
//
// Önce derlemeler denetlenir: `apps/web/dist`, `apps/web/src` altındaki en yeni dosyadan eskiyse ya da `dist/ef`
// altında 15 sunucu programı yoksa koşu açık mesajla düşer (bayat derlemeyle sahte yeşil olmasın; Y7-4 (2026-12-14):
// `lottery-verify` silindi, 16 → 15). Sonra iki şablon
// kök `os.tmpdir()` altında kurulur: `bos` (tohumsuz, kurulu ama sahipsiz; ilk ekran kapı sayfasındaki ilk açılış
// sihirbazı — Y6-5 kartı A9, G14) ve `tohumlu` (`--tohum`; panel). Her biri uygulama gerçekten açılıp ilk ekran
// göründükten sonra DÜZGÜN kapatılarak üretilir (şifreleme anahtarı `Local State` dosyasına ancak düzgün kapanışta
// yazılır — kart Kanıt). Kurulan kökün izinleri hedef biçimde olmalıdır (devralma kapalı, üç güvenilir satır).
// Önbellek YOKTUR: her koşuda yeniden kurulur. Şablonun kendi günlüğü silinir ki kopyalanan köklerin günlüğü boş
// başlasın.
// Y6-6 kartı A12, G18: `tohumlu` şablonun parolası kapı sayfasının gerçek parola belirleme ekranından `TEST_PAROLASI`
// ile belirlenir; kökte `kilit.json` olmalı ve `sirlar.bin` "parola kuruldu" işaretini taşımalıdır (işaret ana süreçte
// uygulamanın kendi koruma deposuyla okunur; sırlar test çıktısına yazılmaz). Eksikse şablon kurulumu düşer.
// Y8-3 kartı P4: `tohumlu` şablonda parola onayından sonraki yedek klasörü adımı "Şimdilik geç" ile geçilir ve şablon
// kapanmadan önce köprüden bir "elle" yedek alınır (klasör seçilmediği için kopya `klasor-secilmedi`). Böylece kopyalanan
// köklerde açılışın ilk yedek turu yedek almaz; öbür testlerin süresi ve işlem kaydı sayıları değişmez (şablonda tek
// `backup.created` kaydı vardır).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { yerelDurumdaAnahtarVarMi } from '../../../src/ana/kurallar/baslatma.ts';
import {
  MASAUSTU_KOKU,
  SABLON_DEGISKENLERI,
  SIHIRBAZ_BASLIGI,
  WEB_KOKU,
  izinHedefBicimdeMi,
  klasorAdiminiGec,
  kokIzinleri,
  parolaBelirle,
  uygulamayiAc,
  type SablonAdi,
} from './uygulama.ts';

const BEKLENEN_PROGRAM = 15;

function enYeniDosya(klasor: string): { yol: string; zaman: number } {
  let enYeni = { yol: '', zaman: 0 };
  for (const girdi of fs.readdirSync(klasor, { recursive: true, withFileTypes: true })) {
    if (!girdi.isFile()) continue;
    const yol = path.join(girdi.parentPath, girdi.name);
    const zaman = fs.statSync(yol).mtimeMs;
    if (zaman > enYeni.zaman) enYeni = { yol, zaman };
  }
  return enYeni;
}

function derlemeleriDenetle(): void {
  const webGiris = path.join(WEB_KOKU, 'dist', 'index.html');
  if (!fs.existsSync(webGiris)) throw new Error('apps/web/dist yok; apps/web içinde "npm run build" koşulmalı');
  const kaynak = enYeniDosya(path.join(WEB_KOKU, 'src'));
  if (fs.statSync(webGiris).mtimeMs < kaynak.zaman) {
    throw new Error(
      `apps/web/dist bayat (${path.relative(WEB_KOKU, kaynak.yol)} derlemeden yeni); apps/web içinde "npm run build" koşulmalı`,
    );
  }
  const efDizini = path.join(MASAUSTU_KOKU, 'dist', 'ef');
  const programlar = fs.existsSync(efDizini)
    ? fs
        .readdirSync(efDizini, { withFileTypes: true })
        .filter((g) => g.isDirectory() && !g.name.startsWith('_') && fs.existsSync(path.join(efDizini, g.name, 'index.js')))
    : [];
  if (programlar.length !== BEKLENEN_PROGRAM) {
    throw new Error(
      `dist/ef altında ${programlar.length} sunucu programı var (beklenen ${BEKLENEN_PROGRAM}); apps/desktop içinde "npm run derle" koşulmalı`,
    );
  }
}

async function sablonKur(sablon: SablonAdi): Promise<string> {
  const kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), `ilkadim-sablon-${sablon}-`));
  const acik = await uygulamayiAc({ veriKoku: kok, argumanlar: sablon === 'tohumlu' ? ['--tohum'] : [] });
  let isaretli = sablon === 'bos';
  let yedek: unknown = null;
  try {
    const { sayfa } = acik;
    await sayfa.waitForLoadState('load');
    if (sablon === 'bos') {
      await sayfa.waitForURL('app://ilkadim/acilis.html', { timeout: 60_000 });
      await sayfa.getByRole('heading', { level: 1, name: SIHIRBAZ_BASLIGI }).waitFor({ timeout: 300_000 });
    } else {
      await sayfa.waitForURL('app://ilkadim/acilis.html', { timeout: 60_000 });
      await parolaBelirle(sayfa);
      await klasorAdiminiGec(sayfa);
      await sayfa.waitForURL(
        (adres) => adres.protocol === 'app:' && adres.pathname !== '/acilis.html',
        { timeout: 300_000 },
      );
      await sayfa.locator('main').first().waitFor({ timeout: 60_000 });
      isaretli = await acik.uygulama.evaluate(async ({ safeStorage }, dosya) => {
        const fsm = process.getBuiltinModule('node:fs');
        const { result } = await safeStorage.decryptStringAsync(fsm.readFileSync(dosya));
        return (JSON.parse(result) as { kilit?: unknown }).kilit === true;
      }, path.join(kok, 'sirlar.bin'));
      // Y8-3: kapanmadan önce bir yedek; kopyalanan köklerde açılışın ilk turu yedek almaz.
      yedek = await sayfa.evaluate(() =>
        (window as unknown as { ilkadim: { yedekAl(): Promise<unknown> } }).ilkadim.yedekAl(),
      );
    }
  } finally {
    await acik.kapat();
  }
  const yerelDurum = path.join(kok, 'electron', 'Local State');
  const eksikler = [
    !yerelDurumdaAnahtarVarMi(fs.existsSync(yerelDurum) ? fs.readFileSync(yerelDurum, 'utf8') : null) && 'şifreleme anahtarı',
    !fs.existsSync(path.join(kok, 'sirlar.bin')) && 'sirlar.bin',
    !fs.existsSync(path.join(kok, 'pg', 'ilkadim-kurulum.json')) && 'kurulum işareti',
    fs.existsSync(path.join(kok, 'pg', 'postmaster.pid')) && 'küme durmadı (postmaster.pid)',
    !izinHedefBicimdeMi(kokIzinleri(kok)) && 'kök izinleri hedef biçimde değil',
    sablon === 'tohumlu' && !fs.existsSync(path.join(kok, 'kilit.json')) && 'kilit.json',
    !isaretli && 'sirlar.bin parola işareti',
    sablon === 'tohumlu' &&
      JSON.stringify(yedek) !== JSON.stringify({ tamam: true, kopya: 'klasor-secilmedi' }) &&
      `yedek alınamadı (${JSON.stringify(yedek)})`,
    sablon === 'tohumlu' && !fs.existsSync(path.join(kok, 'yedek.json')) && 'yedek.json',
  ].filter((e): e is string => e !== false);
  if (eksikler.length > 0) throw new Error(`"${sablon}" şablonu düzgün kurulamadı: ${eksikler.join(', ')}`);
  await fs.promises.rm(path.join(kok, 'gunluk'), { recursive: true, force: true });
  return kok;
}

async function sil(kokler: readonly string[]): Promise<void> {
  for (const kok of kokler) await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

export default async function sablonlariKur(): Promise<() => Promise<void>> {
  derlemeleriDenetle();
  const kokler: string[] = [];
  try {
    for (const sablon of ['bos', 'tohumlu'] as const) {
      const kok = await sablonKur(sablon);
      kokler.push(kok);
      process.env[SABLON_DEGISKENLERI[sablon]] = kok;
    }
  } catch (hata) {
    await sil(kokler);
    throw hata;
  }
  return () => sil(kokler);
}
