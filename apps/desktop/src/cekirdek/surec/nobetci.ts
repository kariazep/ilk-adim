// Oturum sonu yardımcısının (ilkadim-nobetci.exe) sarmalayıcısı (Y7-6 kartı A7, G10, G11).
//
// Yardımcı `<yollar.nobetciExe> <ustPid> <pgKumesi> <gunlukDizini>\nobetci.log <postgrestPidDosyasi(yollar)>` ile gizli
// pencereyle ve boru açmadan başlar; Windows oturumu kapanırken önce PostgREST'i durdurur (Y9-1c kartı P2), sonra
// PostgreSQL'e hızlı kapanış işaretini yollayıp kümenin durmasını bekler (A5).
// G10: dosya yoksa ya da süreç başlatılamazsa yalnız uyarı yazılır ve `pid` null döner; açılış ve kapanış hiçbir
// durumda engellenmez, bu işlev hata fırlatmaz. G11: sarmalayıcı veritabanına dokunmaz. Yardımcı kendiliğinden çıkarsa
// uyarı yazılır, yeniden başlatılmaz.
// Günlük olayları: nobetci-yok (uyarı) · nobetci-baslatilamadi (uyarı) · nobetci-basladi { pid } (bilgi) ·
// nobetci-cikti { kod } (uyarı; `durdur` çağrılmadan çıktıysa).
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Gunluk } from '../gunluk.ts';
import type { Yollar } from '../yollar.ts';
import { postgrestPidDosyasi } from './postgrest.ts';

export interface Nobetci {
  readonly pid: number | null;
  durdur(): Promise<void>; // süreci sonlandırır, çıkışını en çok 5 sn bekler; hata fırlatmaz, yinelenebilir
}

const CIKIS_BEKLEME_MS = 5_000;
const BOS: Nobetci = { pid: null, durdur: async () => undefined };

export function nobetciBaslat(girdi: { yollar: Yollar; gunluk: Gunluk; ustPid?: number }): Nobetci {
  const { yollar, gunluk } = girdi;
  if (!fs.existsSync(yollar.nobetciExe)) {
    gunluk.uyari('nobetci-yok');
    return BOS;
  }

  let cocuk: ChildProcess;
  try {
    // Yardımcı günlük klasörünü kendisi açmaz (A5).
    fs.mkdirSync(yollar.gunlukDizini, { recursive: true });
    cocuk = spawn(
      yollar.nobetciExe,
      [
        String(girdi.ustPid ?? process.pid),
        yollar.pgKumesi,
        path.join(yollar.gunlukDizini, 'nobetci.log'),
        postgrestPidDosyasi(yollar),
      ],
      { windowsHide: true, stdio: 'ignore' },
    );
  } catch (hata) {
    gunluk.uyari('nobetci-baslatilamadi', { ad: hata instanceof Error ? hata.name : typeof hata });
    return BOS;
  }
  // Başlatma hatası ve sonlandırma hatası 'error' olayıyla gelir; dinlenmezse süreci düşürür.
  cocuk.on('error', () => undefined);
  const pid = cocuk.pid;
  if (pid === undefined) {
    gunluk.uyari('nobetci-baslatilamadi');
    return BOS;
  }
  gunluk.bilgi('nobetci-basladi', { pid });

  let durduruluyor = false;
  const cikis = new Promise<void>((coz) => {
    cocuk.once('exit', (kod) => {
      if (!durduruluyor) gunluk.uyari('nobetci-cikti', { kod });
      coz();
    });
  });

  return {
    pid,
    async durdur() {
      durduruluyor = true;
      if (cocuk.exitCode === null && cocuk.signalCode === null) cocuk.kill();
      let zaman: NodeJS.Timeout | undefined;
      await Promise.race([cikis, new Promise<void>((coz) => (zaman = setTimeout(coz, CIKIS_BEKLEME_MS)))]);
      clearTimeout(zaman);
    },
  };
}
