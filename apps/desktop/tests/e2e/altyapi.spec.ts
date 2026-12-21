// Test altyapısının kendi sınaması (Y6-3 kartı P2, kabul 5): uygulamayı açma / kapatma, ikinci örnek, taklit kaydı.
// Ürün kabuğundan bağımsız yazılır: Evre A'daki geçici giris.ts ile de, P3'ün kabuğuyla da geçer.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ikinciOrnegiBaslat,
  sablonuKopyala,
  taklitKaydi,
  taklitKur,
  uygulamayiAc,
  type AcikUygulama,
} from './yardimci/uygulama.ts';

let acik: AcikUygulama | undefined;

test.afterEach(async () => {
  await acik?.kapat();
  acik = undefined;
});

test('uygulama açılır, 1 pencere vardır; kapat() süreci bitirir ve geçici veri kökünü siler', async () => {
  acik = await uygulamayiAc();
  const { veriKoku } = acik;
  const surec = acik.uygulama.process();
  expect(path.basename(veriKoku)).toMatch(/^ilkadim-e2e-/);
  expect(fs.existsSync(veriKoku)).toBe(true);
  expect(acik.uygulama.windows()).toHaveLength(1);

  await acik.kapat();
  acik = undefined;
  expect(surec.exitCode !== null || surec.signalCode !== null).toBe(true);
  expect(fs.existsSync(veriKoku)).toBe(false);
});

test('kapanmayı reddeden süreç 30 sn sonra öldürülür; koşucu askıda kalmaz', async () => {
  acik = await uygulamayiAc();
  const surec = acik.uygulama.process();
  await acik.uygulama.evaluate(({ app }) => {
    app.on('before-quit', (olay) => olay.preventDefault());
    app.on('will-quit', (olay) => olay.preventDefault());
  });
  const baslangic = Date.now();
  await acik.kapat();
  acik = undefined;
  const sure = Date.now() - baslangic;
  expect(surec.exitCode !== null || surec.signalCode !== null).toBe(true);
  expect(sure).toBeGreaterThanOrEqual(29500);
  expect(sure).toBeLessThan(45000);
});

test('verilen veri kökü kapat() ile silinmez', async () => {
  const kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ilkadim-e2e-verilen-'));
  try {
    await fs.promises.rm(kok, { recursive: true });
    await sablonuKopyala(kok);
    acik = await uygulamayiAc({ veriKoku: kok });
    expect(acik.veriKoku).toBe(kok);
    await acik.kapat();
    acik = undefined;
    expect(fs.existsSync(kok)).toBe(true);
  } finally {
    await fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
});

test('ikinciOrnegiBaslat bir çıkış kodu döndürür', async () => {
  // Boş veri kökü: ana süreç ILKADIM_VERI olmadan 3 koduyla çıkar (geçici giris.ts ve P3 kabuğu aynı sözleşme).
  expect(await ikinciOrnegiBaslat('')).toEqual({ cikisKodu: 3 });

  // Açık bir uygulamanın veri köküyle: sonuç en geç 15 sn içinde gelir (kabuk tek örnek kilidini kurunca 0).
  acik = await uygulamayiAc();
  const { cikisKodu } = await ikinciOrnegiBaslat(acik.veriKoku);
  expect(cikisKodu === null || Number.isInteger(cikisKodu)).toBe(true);
});

test('taklitKur: dış bağlantı, kayıt penceresi ve mesaj kutuları kayda düşer; gerçek pencere ve tarayıcı açılmaz', async () => {
  acik = await uygulamayiAc();
  await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 });
  await acik.uygulama.evaluate(async ({ shell }) => {
    await shell.openExternal('https://ornek.invalid/');
  });
  const donus = await acik.uygulama.evaluate(({ dialog, BrowserWindow }) => {
    const pencere = BrowserWindow.getAllWindows()[0];
    return {
      kaydet: dialog.showSaveDialogSync(pencere, { title: 'Baslik', defaultPath: 'C:\\Deneme\\a.txt' }),
      secim: dialog.showMessageBoxSync(pencere, { message: 'Mesaj', detail: 'Ayrinti', buttons: ['Bir', 'Iki'] }),
      hata: dialog.showErrorBox('HataBaslik', 'HataIcerik'),
    };
  });
  expect(donus).toEqual({ kaydet: '', secim: 1 });
  const asenkron = await acik.uygulama.evaluate(({ dialog }) => dialog.showMessageBox({ message: 'Asenkron', buttons: [] }));
  expect(asenkron.response).toBe(1);

  expect(await taklitKaydi(acik.uygulama)).toEqual({
    disAcilan: ['https://ornek.invalid/'],
    kaydetPencereleri: [{ title: 'Baslik', defaultPath: 'C:\\Deneme\\a.txt' }],
    mesajKutulari: [
      { message: 'Mesaj', detail: 'Ayrinti', buttons: ['Bir', 'Iki'] },
      { message: 'HataBaslik', detail: 'HataIcerik', buttons: [] },
      { message: 'Asenkron', detail: '', buttons: [] },
    ],
    acilanYollar: [],
  });
  expect(acik.uygulama.windows()).toHaveLength(1);

  // Yeniden kurulum kaydı sıfırlar ve yeni ayarı uygular.
  await taklitKur(acik.uygulama, { kaydetYolu: 'C:\\Deneme\\secilen.txt', mesajKutusuSecimi: 0 });
  expect(await acik.uygulama.evaluate(({ dialog }) => dialog.showSaveDialogSync({ title: 'x' }))).toBe('C:\\Deneme\\secilen.txt');
  expect((await taklitKaydi(acik.uygulama)).kaydetPencereleri).toHaveLength(1);
});
