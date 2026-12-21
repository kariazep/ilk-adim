// Sanal makine sürücüsü (Y6-8 kartı P2, A6, A7, G7, G8, G10; kabul 3): `arac/vm/misafir-surucu.ps1` paketlenmemiş
// uygulamayı yalnız UI Automation desenleriyle yürütür, Playwright her aşamayı kendi gözüyle doğrular. Boş bir kökten
// (kurulumsuz) disk şifrelemesi `kapali` kipinde açılır: sürücü sihirbazı doldurur, parola sayfasını bekler (ölçüm 1),
// parola, kurtarma anahtarı ve yedek klasörü ("Şimdilik geç", Y8-3) adımlarını geçip panele varır (ölçüm 2), 31 adreslik
// turu yürütür (ölçüm 3), eklenen hata öğesini görür (ölçüm 4), pencereyi kapatır (veri değiştiği için kapanış yedeği
// alınır) ve yeniden açılışta kilidi açar (ölçüm 5). Adım listeleri
// `arac/vm/adim-uret.ts` ile üretilir; uygulama parolası her koşuda rastgeledir, adım dosyalarıyla birlikte silinir ve
// sürücü çıktısında geçmez. Tur kaydı `arac/vm/tur-beklenen.json` ile karşılaştırılır (sanal makine kabulünün beklenen
// turu); dosyayı yeniden yazmak için `ILKADIM_TUR_BEKLENEN_YAZ=1`.
import { test, expect, type Page } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ADIM_DOSYALARI,
  OKUL,
  ilkAcilisAdimlari,
  metinleriOku,
  parolaBekleAdimlari,
  rastgeleParola,
  uret,
  type Adim,
} from '../../arac/vm/adim-uret.ts';
import { TUR_ADRESLERI, TUR_ADRES_SAYISI } from './yardimci/tur.ts';
import { MASAUSTU_KOKU, kokuTemizle, uygulamayiAc, type AcikUygulama } from './yardimci/uygulama.ts';

const SURUCU = path.join(MASAUSTU_KOKU, 'arac', 'vm', 'misafir-surucu.ps1');
const TUR_BEKLENEN = path.join(MASAUSTU_KOKU, 'arac', 'vm', 'tur-beklenen.json');
const HATA_DURUMU = '[role="alert"]:has(> svg.text-semantic-danger)';
const KOKEN = 'app://ilkadim';

type TurKaydi = { adres: string; baslik: string; hataDurumu: boolean };
type SurucuSonucu = { kod: number | null; cikti: string; son: string };

let acik: AcikUygulama | undefined;
const silinecekler: string[] = [];

test.afterEach(async () => {
  await acik?.kapat().catch(() => undefined);
  acik = undefined;
  for (const klasor of silinecekler.splice(0)) {
    kokuTemizle(klasor);
    await fs.promises.rm(klasor, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
    expect(fs.existsSync(klasor), 'geçici klasör silindi').toBe(false);
  }
});

function geciciKlasor(onek: string): string {
  const klasor = fs.mkdtempSync(path.join(os.tmpdir(), onek));
  silinecekler.push(klasor);
  return klasor;
}

function surucuyuKos(adimDosyasi: string, surecNo: number, ek: string[] = []): Promise<SurucuSonucu> {
  return new Promise((coz, reddet) => {
    const surec = spawn(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SURUCU, '-AdimDosyasi', adimDosyasi, '-SurecNo', String(surecNo), ...ek],
      { windowsHide: true },
    );
    let cikti = '';
    surec.stdout.on('data', (parca: Buffer) => void (cikti += parca.toString('utf8')));
    surec.stderr.on('data', (parca: Buffer) => void (cikti += parca.toString('utf8')));
    surec.on('error', reddet);
    surec.on('close', (kod) => {
      const satirlar = cikti.split(/\r?\n/).filter((s) => s.trim() !== '');
      coz({ kod, cikti, son: satirlar.at(-1) ?? '' });
    });
  });
}

function adimYaz(klasor: string, ad: string, adimlar: Adim[]): string {
  const dosya = path.join(klasor, ad);
  fs.writeFileSync(dosya, JSON.stringify(adimlar), 'utf8');
  return dosya;
}

async function anaBaslik(sayfa: Page): Promise<string> {
  return ((await sayfa.locator('main#icerik h1').first().textContent()) ?? '').trim();
}

function surecNo(a: AcikUygulama): number {
  const pid = a.uygulama.process().pid;
  if (pid === undefined) throw new Error('Electron süreç numarası yok');
  return pid;
}

test('sürücü ilk açılışı, turu, hata durumunu, kapatmayı ve kilit açmayı UI Automation ile yürütür', async () => {
  test.setTimeout(25 * 60_000);
  const kok = geciciKlasor('ilkadim-e2e-surucu-');
  const adimKlasoru = geciciKlasor('ilkadim-e2e-adim-');
  const parola = rastgeleParola();
  const metinler = metinleriOku();
  // Uygulama disk kipi `kapali` ile açılır: şerit adımları o nedenin metnini bekler (sanal makine `etkin-degil`).
  expect(uret(adimKlasoru, { parola, seritNedeni: 'kapali' })).toBe(`ADIM_OK dosya=${Object.keys(ADIM_DOSYALARI).length}`);
  const ciktilar: string[] = [];
  const kos = async (dosya: string, pid: number, ek: string[] = []): Promise<SurucuSonucu> => {
    const sonuc = await surucuyuKos(dosya, pid, ek);
    ciktilar.push(sonuc.cikti);
    return sonuc;
  };

  acik = await uygulamayiAc({ veriKoku: kok, diskSifreleme: 'kapali' });
  const { sayfa } = acik;
  const pid = surecNo(acik);

  // Ölçüm 1: sihirbaz alanları ve düğmeleri (ValuePattern + InvokePattern) → parola sayfası.
  const bekle = parolaBekleAdimlari(metinler);
  const s1 = await kos(path.join(adimKlasoru, ADIM_DOSYALARI.parolaBekle), pid);
  expect(s1.son, s1.cikti).toBe(`SURUCU_OK adim=${bekle.length}`);
  await expect(sayfa.getByRole('heading', { level: 1, name: metinler.parola.baslik, exact: true })).toBeVisible();

  // Ölçüm 2: parola alanları, onay kutusu (TogglePattern), "Şimdilik geç" ve "Genel Durum’a git" → panel.
  const kalan = ilkAcilisAdimlari(metinler, parola).slice(bekle.length);
  const s2 = await kos(adimYaz(adimKlasoru, 'ilk-kalan.json', kalan), pid);
  expect(s2.son, s2.cikti).toBe(`SURUCU_OK adim=${kalan.length}`);
  await expect(sayfa.locator('main#icerik h1').first()).toHaveText(metinler.panelBasligi);
  await expect(sayfa.getByText(OKUL.ad, { exact: true }).first()).toBeAttached();
  expect(fs.existsSync(path.join(kok, 'kilit.json')), 'parola kaydedildi').toBe(true);

  // Ölçüm 3: 31 adreslik tur; her kaydı Playwright aynı adreste kendi ölçer.
  const turCikti = path.join(adimKlasoru, 'tur-cikti.json');
  const s3 = await kos(path.join(adimKlasoru, ADIM_DOSYALARI.tur), pid, ['-TurCikti', turCikti]);
  expect(s3.son, s3.cikti).toMatch(/^SURUCU_OK adim=\d+$/);
  const surucuTuru = JSON.parse(fs.readFileSync(turCikti, 'utf8')) as TurKaydi[];
  expect(surucuTuru.map((k) => k.adres)).toEqual(TUR_ADRESLERI);
  const olculen: TurKaydi[] = [];
  for (const adres of TUR_ADRESLERI) {
    await sayfa.goto(`${KOKEN}${adres}`);
    await expect(sayfa.locator('main#icerik h1').first()).toBeVisible({ timeout: 30_000 });
    await sayfa.waitForLoadState('networkidle');
    olculen.push({
      adres: new URL(sayfa.url()).pathname,
      baslik: await anaBaslik(sayfa),
      hataDurumu: (await sayfa.locator(HATA_DURUMU).count()) > 0,
    });
  }
  expect(olculen).toHaveLength(TUR_ADRES_SAYISI);
  expect(surucuTuru).toEqual(olculen);
  if (process.env.ILKADIM_TUR_BEKLENEN_YAZ === '1') {
    fs.writeFileSync(TUR_BEKLENEN, `${JSON.stringify(olculen, null, 2)}\n`, 'utf8');
  }
  expect(JSON.parse(fs.readFileSync(TUR_BEKLENEN, 'utf8'))).toEqual(olculen);

  // Ölçüm 4: React ağacının dışına eklenen hata öğesi (kök role="alert", doğrudan çocuğu tehlike ikonu) gezintide kalır.
  await sayfa.evaluate(() => {
    const kutu = document.createElement('div');
    kutu.setAttribute('role', 'alert');
    kutu.innerHTML = '<svg class="text-semantic-danger" aria-hidden="true"></svg><p>Deneme hatası</p>';
    document.body.appendChild(kutu);
  });
  expect(await sayfa.locator(HATA_DURUMU).count()).toBe(1);
  const s4cikti = path.join(adimKlasoru, 'hata-cikti.json');
  const s4adim = adimYaz(adimKlasoru, 'hata.json', [{ islem: 'git', ad: metinler.panelBasligi, tur: 'baglanti', sureSn: 30 }]);
  const s4 = await kos(s4adim, pid, ['-TurCikti', s4cikti]);
  expect(s4.son, s4.cikti).toBe('SURUCU_OK adim=1');
  expect(JSON.parse(fs.readFileSync(s4cikti, 'utf8'))).toEqual([
    { adres: '/', baslik: metinler.panelBasligi, hataDurumu: true },
  ]);

  // Ölçüm 5: pencereyi WindowPattern ile kapat; yeniden açılışta kilit ekranı, parola ve panel.
  const ilkSurec = acik.uygulama.process();
  const s5 = await kos(path.join(adimKlasoru, ADIM_DOSYALARI.kapat), pid);
  expect(s5.son, s5.cikti).toBe('SURUCU_OK adim=1');
  await expect.poll(() => ilkSurec.exitCode !== null, { timeout: 60_000 }).toBe(true);
  await acik.kapat();
  acik = undefined;
  const gunluk = fs.readFileSync(path.join(kok, 'gunluk', 'ilkadim.log'), 'utf8');
  expect(gunluk.split('\n').some((satir) => satir.includes('"o":"arka-uc-durdu"'))).toBe(true);

  acik = await uygulamayiAc({ veriKoku: kok, kilit: 'birak', diskSifreleme: 'kapali' });
  const ikinci = acik;
  await expect(ikinci.sayfa.getByRole('heading', { name: metinler.kilit.baslik, exact: true })).toBeVisible({ timeout: 180_000 });
  const s6 = await kos(path.join(adimKlasoru, ADIM_DOSYALARI.kilitAc), surecNo(ikinci));
  expect(s6.son, s6.cikti).toMatch(/^SURUCU_OK adim=\d+$/);
  await expect(ikinci.sayfa.locator('main#icerik h1').first()).toHaveText(metinler.panelBasligi);

  // G10: parola yalnız adım dosyalarında; sürücü çıktısında yok. G7: sürücüde tuş ya da fare benzetimi yok.
  for (const cikti of ciktilar) expect(cikti.includes(parola)).toBe(false);
  expect(fs.readFileSync(SURUCU, 'utf8')).not.toMatch(/SendKeys|mouse_event|SetCursorPos|keybd_event/);
});
