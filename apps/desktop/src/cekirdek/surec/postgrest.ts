// PostgREST süreç denetçisi (Y6-2 kartı A5, P2 "PostgREST ayrıntısı").
//
// Denemeden taşındı (spike/yerel-windows/uygulama/postgrest.mjs):
//   - Ayarların TAMAMI çocuk sürecin PGRST_* ortam değişkenleriyle verilir; parola ve JWT gizlisi içeren yapılandırma
//     dosyası diske YAZILMAZ. postgrest.exe argümansız çalışır, yalnız 127.0.0.1'de dinler.
//   - Çıktı <gunlukDizini>\postgrest.log dosyasına eklenir (boru yok).
//   - Süreç numarası <calismaDizini>\postgrest.pid dosyasındadır: uygulama beklenmedik biçimde ölürse sonraki
//     başlatmada kalan süreç bu dosyayla bulunur ve (adı postgrest.exe doğrulanırsa) sonlandırılır; numarayı yeniden
//     kullanan başka bir programa DOKUNULMAZ.
//   - PostgREST durumsuzdur: durdur çocuk süreci sonlandırır ve çıkışını bekler (taskkill yok).
//   - Y6-4 kartı A6: GET / 200 verdikten sonra portu dinleyen süreç çocuğun kendisi olmalıdır; değilse çocuk
//     durdurulur ve SurecHatasi.
// İçe aktarmak yan etki üretmez.
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { maskele, type VeritabaniSirlari } from '../vt-sirlari.ts';
import type { Yollar } from '../yollar.ts';
import {
  bosPortSec,
  cikisBekle,
  dinleyenSurec,
  HOST,
  kisitliOrtam,
  pidOku,
  surecAdi,
  surecCanliMi,
  SurecHatasi,
  uyku,
} from './ortak.ts';

export interface PostgrestDenetcisi {
  baslat(pgPort: number): Promise<number>; // dinlenen portu döner; GET / 20 sn içinde 200 vermezse durdurur ve SurecHatasi
  durdur(): Promise<void>;
  calisiyorMu(): Promise<boolean>; // GET / 200
}

const HAZIRLIK_SURESI_MS = 20_000;
const HAZIRLIK_ARALIGI_MS = 250;
const ISTEK_SURESI_MS = 2_000;
const CIKIS_SURESI_MS = 5_000;
const GUNLUK_KUYRUGU = 1500;

// GET / ; gövde okunmaz (OpenAPI belgesi büyük olabilir). Yanıt yoksa null.
async function kokDurumu(port: number): Promise<number | null> {
  try {
    const yanit = await fetch(`http://${HOST}:${port}/`, {
      signal: AbortSignal.timeout(ISTEK_SURESI_MS),
      redirect: 'manual',
    });
    await yanit.body?.cancel();
    return yanit.status;
  } catch {
    return null;
  }
}

// Oturum sonu yardımcısı da bu dosyayı okur (nobetci.ts); yol yalnız burada kurulur.
export function postgrestPidDosyasi(yollar: Yollar): string {
  return path.join(yollar.calismaDizini, 'postgrest.pid');
}

export function postgrestDenetcisi(girdi: {
  yollar: Yollar;
  sirlar: VeritabaniSirlari;
  dinleyenSurec?: typeof dinleyenSurec; // yalnız sınamada sahtesi verilir
}): PostgrestDenetcisi {
  const { yollar, sirlar } = girdi;
  const portSahibi = girdi.dinleyenSurec ?? dinleyenSurec;
  const pidDosyasi = postgrestPidDosyasi(yollar);
  const gunlukYolu = path.join(yollar.gunlukDizini, 'postgrest.log');

  let cocuk: ChildProcess | null = null;
  let calisanPort: number | null = null;

  // Önceki koşudan kalan süreç: pid dosyasındaki numara canlı VE adı postgrest.exe ise sonlandırılır.
  async function artikTemizle(): Promise<void> {
    const pid = pidOku(pidDosyasi);
    if (pid !== null && surecCanliMi(pid) && (await surecAdi(pid)) === 'postgrest.exe') {
      try {
        process.kill(pid);
      } catch {
        // süreç zaten çıkmış
      }
      await cikisBekle(pid, CIKIS_SURESI_MS);
    }
    fs.rmSync(pidDosyasi, { force: true });
  }

  function gunlukKuyrugu(baslangicBayt: number): string {
    try {
      const tampon = fs.readFileSync(gunlukYolu);
      const metin = tampon.subarray(Math.min(baslangicBayt, tampon.length)).toString('utf8');
      return maskele(metin.replace(/\r\n/g, '\n').slice(-GUNLUK_KUYRUGU), sirlar);
    } catch {
      return '';
    }
  }

  async function durdur(): Promise<void> {
    const elde = cocuk;
    cocuk = null;
    calisanPort = null;
    if (elde === null || elde.pid === undefined) return;
    if (elde.exitCode === null && elde.signalCode === null) {
      // Süreç numarasının "ölü" görünmesi yetmez (ölçüldü: dinleyen soket o anda yarı yarıya hâlâ açık); süreç
      // tutamacının 'exit' olayı beklenir.
      const cikti = new Promise<boolean>((coz) => {
        const zamanlayici = setTimeout(() => coz(false), CIKIS_SURESI_MS);
        elde.once('exit', () => {
          clearTimeout(zamanlayici);
          coz(true);
        });
      });
      elde.kill();
      if (!(await cikti)) {
        throw new SurecHatasi('postgrest', `postgrest.exe ${CIKIS_SURESI_MS} ms içinde kapanmadı`);
      }
    }
    // Dosyayı başka bir denetçi yeniden yazmışsa ona dokunulmaz.
    if (pidOku(pidDosyasi) === elde.pid) fs.rmSync(pidDosyasi, { force: true });
  }

  async function baslat(pgPort: number): Promise<number> {
    if (cocuk !== null && calisanPort !== null && cocuk.exitCode === null) return calisanPort;
    if (!fs.existsSync(yollar.postgrestExe)) {
      throw new SurecHatasi('postgrest', `PostgREST ikilisi yok: ${yollar.postgrestExe}`);
    }
    await artikTemizle();
    const port = await bosPortSec(yollar.portlar.postgrest);
    const ortam = kisitliOrtam({
      PGRST_DB_URI: `postgres://authenticator:${encodeURIComponent(sirlar.authenticatorParolasi)}@${HOST}:${pgPort}/postgres`,
      // Y7-1 kartı G1: storage şeması dosya kayıtları için açıktır (ağ geçidi yalnız kendi isteğinde profil başlığı
      // gönderir; pencerenin /rest/v1 isteğinde public dışı profil reddedilir — G2). Varsayılan şema ilk sıradaki public.
      PGRST_DB_SCHEMAS: 'public, storage',
      PGRST_DB_EXTRA_SEARCH_PATH: 'public, extensions',
      PGRST_DB_ANON_ROLE: 'anon',
      PGRST_DB_POOL: '10',
      PGRST_DB_MAX_ROWS: '1000',
      PGRST_JWT_SECRET: sirlar.jwtGizlisi,
      PGRST_JWT_SECRET_IS_BASE64: 'false',
      PGRST_SERVER_HOST: HOST,
      PGRST_SERVER_PORT: String(port),
      PGRST_LOG_LEVEL: 'warn',
    });

    fs.mkdirSync(yollar.gunlukDizini, { recursive: true });
    fs.mkdirSync(yollar.calismaDizini, { recursive: true });
    const baslangicBayt = fs.existsSync(gunlukYolu) ? fs.statSync(gunlukYolu).size : 0;
    const fd = fs.openSync(gunlukYolu, 'a');
    let yeni: ChildProcess;
    try {
      yeni = spawn(yollar.postgrestExe, [], {
        cwd: path.dirname(yollar.postgrestExe),
        env: ortam,
        stdio: ['ignore', fd, fd],
        windowsHide: true,
      });
    } catch (hata) {
      throw new SurecHatasi('postgrest', `postgrest.exe başlatılamadı (${(hata as NodeJS.ErrnoException).code ?? ''})`);
    } finally {
      // Tanıtıcı çocuğa devredildi; ebeveyndeki kopya hemen kapatılır.
      fs.closeSync(fd);
    }
    let baslatmaHatasi: NodeJS.ErrnoException | null = null;
    yeni.once('error', (hata: NodeJS.ErrnoException) => {
      baslatmaHatasi = hata;
    });
    cocuk = yeni;
    if (yeni.pid !== undefined) fs.writeFileSync(pidDosyasi, String(yeni.pid), 'utf8');

    // GET / 200 verene dek yoklanır (en çok 20 sn).
    const son = Date.now() + HAZIRLIK_SURESI_MS;
    let neden: string | null = null;
    for (;;) {
      if (baslatmaHatasi !== null) {
        neden = `postgrest.exe başlatılamadı (${(baslatmaHatasi as NodeJS.ErrnoException).code ?? ''})`;
        break;
      }
      if (yeni.exitCode !== null) {
        neden = `postgrest.exe erken çıktı (kod ${yeni.exitCode})`;
        break;
      }
      if ((await kokDurumu(port)) === 200) break;
      if (Date.now() >= son) {
        neden = `PostgREST ${HAZIRLIK_SURESI_MS / 1000} sn içinde hazır olmadı`;
        break;
      }
      await uyku(HAZIRLIK_ARALIGI_MS);
    }
    // Güvenlik girdisi 3 (A6): 200 veren süreç gerçekten bizim çocuğumuz mu? Portu önceden başka bir program
    // dinliyorsa çocuk dinleyemeden yanıt ondan gelmiş olabilir.
    if (neden === null) {
      const sahip = await portSahibi(port).catch(() => undefined);
      if (yeni.exitCode !== null) neden = `postgrest.exe erken çıktı (kod ${yeni.exitCode})`;
      else if (sahip !== yeni.pid) {
        neden = `port ${port} postgrest.exe tarafından dinlenmiyor (${sahip === undefined ? 'okunamadı' : String(sahip)})`;
      }
    }
    if (neden !== null) {
      await durdur();
      throw new SurecHatasi('postgrest', neden, { cikisKodu: yeni.exitCode, ayrinti: gunlukKuyrugu(baslangicBayt) });
    }
    calisanPort = port;
    return port;
  }

  return {
    baslat,
    durdur,
    async calisiyorMu() {
      if (calisanPort === null) return false;
      return (await kokDurumu(calisanPort)) === 200;
    },
  };
}
