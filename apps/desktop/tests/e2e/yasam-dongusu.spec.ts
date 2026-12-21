// Yaşam döngüsü testleri (Y6-4 kartı P4): kapanışta arka ucun durması, aynı kökle yeniden açılış, ana süreç
// çöktükten sonra yetim sunucuların toplanması, ikinci örnek ve sır dosyası hataları. Her test kendi geçici ASCII
// kökünü şablondan kopyalar ve sonunda siler; süreçler süreç numarasıyla (tasklist) denetlenir. Her testin sonunda
// günlük temizliği ölçülür.
import { test, expect, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ikinciOrnegiBaslat,
  kokSurecleri,
  kokuTemizle,
  kosVeBekle,
  kumeSurecleri,
  sablonuKopyala,
  tasklistteVarMi,
  uygulamayiAc,
  type AcikUygulama,
  type SablonAdi,
} from './yardimci/uygulama.ts';

const KAPANIS_SINIRI_MS = 30_000;
// Tohumdaki öğrenci adları (supabase/seed.sql `insert into children`): günlükte geçmemeli.
const TOHUM_OGRENCILERI = ['Elif Demir', 'Can Yılmaz', 'Zeynep Kaya'];
const KALICI_ANAHTAR = 'ilkadim-e2e-kalici';

type Kayit = { z: string; d: string; o: string; a?: Record<string, unknown> };

let acik: AcikUygulama | undefined;
let kok: string | undefined;

test.afterEach(async () => {
  await acik?.kapat();
  acik = undefined;
  if (kok !== undefined) {
    kokuTemizle(kok);
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
  kok = undefined;
});

async function kokHazirla(sablon: SablonAdi): Promise<string> {
  const yeni = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ilkadim-e2e-'));
  kok = yeni;
  await fs.promises.rm(yeni, { recursive: true, force: true });
  await sablonuKopyala(yeni, sablon);
  return yeni;
}

function gunlukMetni(veriKoku: string): string {
  const dosya = path.join(veriKoku, 'gunluk', 'ilkadim.log');
  return fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
}

function olaySatirlari(veriKoku: string, olay: string): Kayit[] {
  return gunlukMetni(veriKoku)
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit)
    .filter((s) => s.o === olay);
}

function gunlukTemizMi(veriKoku: string): void {
  const metin = gunlukMetni(veriKoku);
  expect(metin.length).toBeGreaterThan(0);
  for (const yasak of ['eyJ', '@', 'ilkadim-e2e-', ...TOHUM_OGRENCILERI]) expect(metin.includes(yasak), yasak).toBe(false);
}

async function panelHazir(acikUygulama: AcikUygulama): Promise<void> {
  await expect(acikUygulama.sayfa.locator('main#icerik h1').first()).toBeVisible({ timeout: 30_000 });
}

function cikisiBekle(uygulama: ElectronApplication, ms: number): Promise<boolean> {
  const surec = uygulama.process();
  if (surec.exitCode !== null || surec.signalCode !== null) return Promise.resolve(true);
  return Promise.race([
    new Promise<boolean>((coz) => surec.once('exit', () => coz(true))),
    new Promise<boolean>((coz) => setTimeout(() => coz(false), ms)),
  ]);
}

/** Kökün sunucu süreçleri hiçbir biçimde yaşamıyor: pid dosyaları, süreç numaraları ve küme komut satırı. */
function kokteSurecYok(veriKoku: string, numaralar: { postgres: number[]; postgrest: number[] }): void {
  expect(fs.existsSync(path.join(veriKoku, 'pg', 'postmaster.pid'))).toBe(false);
  const postgrestPid = kokSurecleri(veriKoku).postgrest;
  if (postgrestPid !== null) expect(tasklistteVarMi(postgrestPid, 'postgrest.exe')).toBe(false);
  for (const pid of numaralar.postgres) expect(tasklistteVarMi(pid, 'postgres.exe'), `postgres ${pid}`).toBe(false);
  for (const pid of numaralar.postgrest) expect(tasklistteVarMi(pid, 'postgrest.exe'), `postgrest ${pid}`).toBe(false);
  expect(kumeSurecleri(veriKoku)).toEqual([]);
}

/** Açık uygulamanın kökündeki sunucu numaraları (ikisi de çalışıyor olmalı). */
function canliSurecler(veriKoku: string): { postgres: number; postgrest: number } {
  const { postgres, postgrest } = kokSurecleri(veriKoku);
  expect(postgres).not.toBeNull();
  expect(postgrest).not.toBeNull();
  expect(tasklistteVarMi(postgres as number, 'postgres.exe')).toBe(true);
  expect(tasklistteVarMi(postgrest as number, 'postgrest.exe')).toBe(true);
  return { postgres: postgres as number, postgrest: postgrest as number };
}

test('kapanış ve yeniden açılış: pencere kapanınca arka uç durur; aynı kökle panel mevcut kurulumla açılır', async () => {
  const veriKoku = await kokHazirla('tohumlu');
  acik = await uygulamayiAc({ veriKoku });
  await panelHazir(acik);
  const ilk = canliSurecler(veriKoku);
  await acik.sayfa.evaluate((anahtar) => localStorage.setItem(anahtar, 'duruyor'), KALICI_ANAHTAR);

  // Kapanış: ana pencere kapatılır (Playwright `close()` değil; kullanıcının kapatması gibi).
  const baslangic = Date.now();
  await acik.uygulama
    .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
    .catch(() => undefined);
  expect(await cikisiBekle(acik.uygulama, KAPANIS_SINIRI_MS)).toBe(true);
  const kapanisMs = Date.now() - baslangic;
  expect(kapanisMs).toBeLessThan(KAPANIS_SINIRI_MS);
  kokteSurecYok(veriKoku, { postgres: [ilk.postgres], postgrest: [ilk.postgrest] });
  expect(olaySatirlari(veriKoku, 'arka-uc-durdu')).toHaveLength(1);
  console.info(`KAPANIS_OLCUM ${JSON.stringify({ kapanisMs })}`);
  await acik.kapat();
  acik = undefined;

  // Yeniden açılış: aynı kök, mevcut kurulum, localStorage değeri duruyor.
  acik = await uygulamayiAc({ veriKoku });
  await panelHazir(acik);
  expect(await acik.sayfa.evaluate((anahtar) => localStorage.getItem(anahtar), KALICI_ANAHTAR)).toBe('duruyor');
  const hazir = olaySatirlari(veriKoku, 'arka-uc-hazir');
  expect(hazir.at(-1)?.a?.kurulum).toBe('mevcut');
  await acik.kapat();
  acik = undefined;
  gunlukTemizMi(veriKoku);
});

test('çökme: yalnız ana süreç öldürülür; aynı kökle açılışta yetimler toplanır, tek küme kalır', async () => {
  const veriKoku = await kokHazirla('tohumlu');
  acik = await uygulamayiAc({ veriKoku });
  await panelHazir(acik);
  const yetim = canliSurecler(veriKoku);
  // Playwright'ın tuttuğu süreç (`uygulama.process()`) Windows'ta bir ara süreçtir; Electron ana süreci onun
  // çocuğudur. Ana sürecin numarası doğrudan ana süreçten okunur.
  const anaPid = await acik.uygulama.evaluate(() => process.pid);
  expect(tasklistteVarMi(anaPid, 'electron.exe')).toBe(true);

  // Yalnız ana süreç (ağaç DEĞİL): PostgreSQL ve PostgREST yetim kalır.
  process.kill(anaPid, 'SIGKILL');
  await expect.poll(() => tasklistteVarMi(anaPid, 'electron.exe'), { timeout: 10_000 }).toBe(false);
  expect(await cikisiBekle(acik.uygulama, 10_000)).toBe(true);
  // PostgreSQL (pg_ctl ile ayrık başlar) yetim kalır; PostgREST'in ana süreçle ölüp ölmediği ölçülür.
  expect(tasklistteVarMi(yetim.postgres, 'postgres.exe')).toBe(true);
  const postgrestYetimKaldi = tasklistteVarMi(yetim.postgrest, 'postgrest.exe');
  acik = undefined; // süreç öldü; `kapat()` çağrılmaz

  acik = await uygulamayiAc({ veriKoku });
  await panelHazir(acik);
  const yeni = canliSurecler(veriKoku);
  expect(kumeSurecleri(veriKoku)).toEqual([yeni.postgres]);
  expect(tasklistteVarMi(yetim.postgrest, 'postgrest.exe')).toBe(false);
  expect(tasklistteVarMi(yetim.postgres, 'postgres.exe')).toBe(false);
  console.info(`COKME_OLCUM ${JSON.stringify({ anaPid, yetim, postgrestYetimKaldi, yeni })}`);

  await acik.kapat();
  acik = undefined;
  kokteSurecYok(veriKoku, { postgres: [yetim.postgres, yeni.postgres], postgrest: [yetim.postgrest, yeni.postgrest] });
  gunlukTemizMi(veriKoku);
});

test('ikinci örnek: çıkış 0, pencere 1, ikinci PostgreSQL başlamaz; electron klasörüne eklenen adlar ölçülür', async () => {
  const veriKoku = await kokHazirla('tohumlu');
  acik = await uygulamayiAc({ veriKoku });
  await panelHazir(acik);
  const ilk = canliSurecler(veriKoku);
  const electronKlasoru = path.join(veriKoku, 'electron');
  const adlar = (): string[] => fs.readdirSync(electronKlasoru, { recursive: true }).map(String).sort();
  const once = adlar();

  expect(await ikinciOrnegiBaslat(veriKoku)).toEqual({ cikisKodu: 0 });
  expect(await acik.uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
  expect(kumeSurecleri(veriKoku)).toEqual([ilk.postgres]);
  expect(kokSurecleri(veriKoku)).toEqual(ilk);

  const sonra = adlar();
  console.info(
    `IKINCI_ORNEK_OLCUM ${JSON.stringify({
      eklenen: sonra.filter((ad) => !once.includes(ad)),
      silinen: once.filter((ad) => !sonra.includes(ad)),
    })}`,
  );
  await acik.kapat();
  acik = undefined;
  gunlukTemizMi(veriKoku);
});

test('sır hataları: bozuk sirlar.bin ile duman çıkış 5 verir, küme durur; kurulum işareti de yoksa baştan kurulur', async () => {
  test.setTimeout(600_000);
  const veriKoku = await kokHazirla('bos');
  const sirDosyasi = path.join(veriKoku, 'sirlar.bin');
  const isaret = path.join(veriKoku, 'pg', 'ilkadim-kurulum.json');
  fs.writeFileSync(sirDosyasi, Buffer.from('bozuk-sir-dosyasi', 'utf8'));

  const bozuk = await kosVeBekle(veriKoku, ['--duman']);
  expect(bozuk.cikisKodu).toBe(5);
  expect(bozuk.stderr).toContain('DUMAN_ARKA_UC_HATASI');
  kokteSurecYok(veriKoku, { postgres: [], postgrest: [] });
  expect(fs.existsSync(isaret)).toBe(true);
  expect(fs.readdirSync(path.join(veriKoku, 'pg')).length).toBeGreaterThan(1);
  expect(olaySatirlari(veriKoku, 'arka-uc-hatasi').map((s) => s.a)).toEqual([
    expect.objectContaining({ ad: 'SirHatasi', tur: 'cozulemedi' }),
  ]);

  // Kurulum işareti de silinince sırlar yeniden üretilir, küme baştan kurulur.
  fs.rmSync(isaret);
  const yeniden = await kosVeBekle(veriKoku, ['--duman']);
  expect(yeniden.cikisKodu, yeniden.stderr).toBe(0);
  expect(yeniden.stdout).toContain('DUMAN_OK');
  expect(yeniden.stderr.includes('DUMAN_ARKA_UC_HATASI')).toBe(false);
  expect(fs.existsSync(isaret)).toBe(true);
  expect(fs.readFileSync(sirDosyasi).toString('utf8')).not.toBe('bozuk-sir-dosyasi');
  expect(olaySatirlari(veriKoku, 'arka-uc-hazir').at(-1)?.a?.kurulum).toBe('yarimdan');
  kokteSurecYok(veriKoku, { postgres: [], postgrest: [] });
  gunlukTemizMi(veriKoku);
});
