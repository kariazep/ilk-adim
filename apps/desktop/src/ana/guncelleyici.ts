// Güncelleyici (Y8-5 kartı A3, G8, G9, L1, L4, L7, L-13): `electron-updater`a yalnız bu dosya dokunur. Ne zaman
// denetleneceğini ve durumu çekirdekteki güncelleme yöneticisi bilir; burası kütüphaneyi onun `Guncelleyici` arayüzüne
// çevirir.
//   - Etkin: paketli program ya da geçerli test adresi (K-Y8-24 (a); adresi `cekirdek/guncelleme/test-kipi.ts` verir).
//   - Kütüphane yalnız gerektiğinde, ilk denetimden hemen önce dinamik ithalle yüklenir (L-13): etkin değilse hiç.
//     CJS paketidir: varsayılan ithal kullanılır.
//   - Ayar sabittir (L1): indirmeyi yönetici başlatır, çıkışta kendiliğinden kurulmaz, eski sürüme düşülmez, ön sürüm
//     ve web kurucusu yok, kütüphanenin günlüğü kapalı (adres ve yol yazar; olayları yöneticinin günlüğü yazar).
//   - Kütüphanenin ağ istekleri kendi oturum bölümünden çıkar; o bölüme `oturum-kurallari.ts` süzgeç bağlar (G9, L4).
//   - Test kipinde ayar dosyası `userData` altına yazılır (generic sağlayıcı, verilen adres, paketli programınkinden
//     AYRI önbellek klasörü adı) ve kütüphaneye geliştirme ayarı zorlanarak verilir.
//   - Paketsiz çalıştırmada kurucu HİÇBİR koşulda başlatılmaz (L7): kurma işlevi çağrılmaz, sonuç `paketsiz`.
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { Gunluk } from '../cekirdek/gunluk.ts';
import { GuncellemeDogrulamaHatasi, type Guncelleyici } from '../cekirdek/guncelleme/yonetici.ts';
import { guncellemeOturumunuKur } from './oturum-kurallari.ts';

export type KurucuSonucu = 'basladi' | 'paketsiz' | 'baslamadi';

const TEST_AYAR_DOSYASI = 'guncelleme-test.yml';
const TEST_ONBELLEK_ADI = 'ilkadim-guncelleme-test';
const OZET_HATASI_KODU = 'ERR_CHECKSUM_MISMATCH';

/** Kütüphanenin burada kullanılan yüzü (`AppUpdater`). */
interface Kutuphane {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  allowDowngrade: boolean;
  allowPrerelease: boolean;
  disableWebInstaller: boolean;
  fullChangelog: boolean;
  logger: unknown;
  forceDevUpdateConfig: boolean;
  updateConfigPath: string | null;
  checkForUpdates(): Promise<{
    isUpdateAvailable: boolean;
    updateInfo: { version: string; releaseNotes?: unknown };
  } | null>;
  downloadUpdate(): Promise<unknown>;
  install(sessiz: boolean, sonraAc: boolean): boolean;
  on(olay: 'error', dinleyici: (hata: unknown) => void): unknown;
  on(olay: 'download-progress', dinleyici: (ilerleme: { percent: number }) => void): unknown;
  off(olay: 'download-progress', dinleyici: (ilerleme: { percent: number }) => void): unknown;
}

function kodu(hata: unknown): unknown {
  return typeof hata === 'object' && hata !== null ? (hata as { code?: unknown }).code : undefined;
}

export function guncelleyiciKur(girdi: { paketli: boolean; testAdresi: string | null; gunluk: Gunluk }): {
  etkin: boolean;
  guncelleyici: Guncelleyici;
  kurucuyuBaslat(): KurucuSonucu;
} {
  const { paketli, testAdresi, gunluk } = girdi;
  const etkin = paketli || testAdresi !== null;
  if (etkin) guncellemeOturumunuKur({ gunluk, testAdresi: paketli ? null : testAdresi });

  let yukleme: Promise<Kutuphane> | null = null;
  let yuklenen: Kutuphane | null = null;

  async function yukle(): Promise<Kutuphane> {
    // Windows'ta `autoUpdater` bir `NsisUpdater`dır; kurma işlevi (`install`) onun üst sınıfındadır, `AppUpdater` tipinde yok.
    const kutuphane = (await import('electron-updater')).default.autoUpdater as unknown as Kutuphane;
    kutuphane.autoDownload = false;
    kutuphane.autoInstallOnAppQuit = false;
    kutuphane.allowPrerelease = false;
    kutuphane.allowDowngrade = false;
    kutuphane.disableWebInstaller = true;
    kutuphane.fullChangelog = false;
    kutuphane.logger = null;
    // Dinleyicisiz `error` olayı süreci düşürürdü; hatayı çağıran söz zaten taşır.
    kutuphane.on('error', () => undefined);
    if (!paketli && testAdresi !== null) {
      const dosya = path.join(app.getPath('userData'), TEST_AYAR_DOSYASI);
      const ayar = ['provider: generic', `url: ${JSON.stringify(testAdresi)}`, `updaterCacheDirName: ${TEST_ONBELLEK_ADI}`];
      fs.writeFileSync(dosya, `${ayar.join('\n')}\n`, 'utf8');
      kutuphane.updateConfigPath = dosya;
      kutuphane.forceDevUpdateConfig = true;
    }
    yuklenen = kutuphane;
    return kutuphane;
  }

  function kutuphaneAl(): Promise<Kutuphane> {
    yukleme ??= yukle();
    return yukleme;
  }

  const guncelleyici: Guncelleyici = {
    async denetle() {
      if (!etkin) return null;
      const sonuc = await (await kutuphaneAl()).checkForUpdates();
      if (sonuc === null || !sonuc.isUpdateAvailable) return null;
      return { surum: sonuc.updateInfo.version, notlar: sonuc.updateInfo.releaseNotes ?? null };
    },
    async indir(ilerleme) {
      const kutuphane = await kutuphaneAl();
      const dinleyici = (o: { percent: number }): void => ilerleme(o.percent);
      kutuphane.on('download-progress', dinleyici);
      try {
        await kutuphane.downloadUpdate();
      } catch (hata) {
        if (kodu(hata) === OZET_HATASI_KODU) throw new GuncellemeDogrulamaHatasi();
        throw hata;
      } finally {
        kutuphane.off('download-progress', dinleyici);
      }
    },
  };

  function kurucuyuBaslat(): KurucuSonucu {
    if (!paketli) return 'paketsiz';
    const kutuphane = yuklenen;
    if (kutuphane === null) return 'baslamadi';
    try {
      if (kutuphane.install(true, true)) return 'basladi';
    } catch {
      // aşağıda: başlamadı
    }
    // Kütüphanenin kendi `quitAndInstall`ının yaptığı gibi: başarısız denemeden sonra yeniden kurma izni açılır.
    (kutuphane as unknown as { quitAndInstallCalled: boolean }).quitAndInstallCalled = false;
    return 'baslamadi';
  }

  return { etkin, guncelleyici, kurucuyuBaslat };
}
