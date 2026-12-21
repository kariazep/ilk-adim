// Oturumsuz açılış testi (Y7-7 kartı P4, OT-1): giriş ekranı söküldü; ürün yalnız köprü ve kapı sayfasıyla oturum
// açar. Kurulmamış (sahipsiz) kökte uygulama içi bir adrese gidilirse kapı tam sayfa "Oturum açılamadı" ekranını
// çizer ve kendiliğinden yönlendirmez (G1); "Tekrar dene" kapı sayfasına, oradan kurulum sihirbazına götürür. Eski
// giriş adresi artık bir rota değildir: "Sayfa bulunamadı". Ekrandaki metinler web arayüzünün ileti dosyalarından
// (`ROTA_METIN`) birebir alınmıştır.
import { test, expect } from '@playwright/test';
import { SIHIRBAZ_BASLIGI, uygulamayiAc, type AcikUygulama } from './yardimci/uygulama.ts';

const OTURUM_HATASI = 'Oturum açılamadı'; // ROTA_METIN.oturumHatasi.baslik
const TEKRAR_DENE = 'Tekrar dene'; // ROTA_METIN.oturumHatasi.tekrarDene
const SAYFA_YOK = 'Sayfa bulunamadı'; // ROTA_METIN.bulunamadi.baslik

let acik: AcikUygulama | undefined;

test.afterEach(async () => {
  await acik?.kapat();
  acik = undefined;
});

test('OT-1 — kurulmamış kökte oturumsuz açılış: "Oturum açılamadı", Tekrar dene sihirbaza, eski giriş adresi bulunamaz', async () => {
  test.setTimeout(180_000);
  acik = await uygulamayiAc({ sablon: 'bos' });
  const { sayfa } = acik;
  const sihirbaz = sayfa.getByRole('heading', { level: 1, name: SIHIRBAZ_BASLIGI });
  await expect(sihirbaz).toBeVisible({ timeout: 60_000 });

  await test.step('uygulama kökü: tam sayfa oturum hatası, yönlendirme yok', async () => {
    await sayfa.goto('app://ilkadim/');
    await expect(sayfa.getByRole('heading', { level: 1, name: OTURUM_HATASI })).toBeVisible({ timeout: 30_000 });
    await expect(sayfa).toHaveURL('app://ilkadim/');
  });

  await test.step('Tekrar dene: kapı sayfası kurulum sihirbazını açar', async () => {
    await sayfa.getByRole('link', { name: TEKRAR_DENE }).click();
    await expect(sihirbaz).toBeVisible({ timeout: 60_000 });
    await expect(sayfa).toHaveURL('app://ilkadim/acilis.html');
  });

  await test.step('eski giriş adresi: "Sayfa bulunamadı"', async () => {
    await sayfa.goto('app://ilkadim/login');
    await expect(sayfa.getByRole('heading', { level: 1, name: SAYFA_YOK })).toBeVisible({ timeout: 30_000 });
  });
});
