// Disk şifrelemesi okuyucusu (Y6-7 kartı A1, G1; ölçüm Y6-0 "Y6-7 için girdiler"). Veri kökünün bulunduğu sürücü
// için Windows kabuğunun `System.Volume.BitLockerProtection` değerini ayrı bir powershell.exe süreciyle okur. Yalnız
// OKUR: hiçbir ayarı değiştirmez, yönetici yetkisi istemez, WMI yolunu denemez.
//
// Kurallar: powershell.exe tam yoluyla (PATH'e güvenilmez) ve `-NoProfile -NonInteractive -Command` ile; betik sabittir,
// içine yalnız /^[A-Z]$/ ile doğrulanmış sürücü harfi girer. Harf çıkarılamıyorsa (ağ yolu, uzun yol öneki, göreli
// yol) süreç HİÇ başlamaz. Çocuğun ortamı yalnız SystemRoot + PATH=System32'dir; penceresi gizlidir. Çıktı yalnız
// /^-?\d+$/ ise sayıdır. Zaman aşımında süreç öldürülür. Her hata dalı `ham: null` döner (eşleme "okunamadi" verir).
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';

export interface DiskOkuma {
  ham: number | null;
  sureMs: number;
  hata: 'zaman-asimi' | 'surec' | 'cikti' | 'surucu' | null;
}

/** Süreç başlatıcısı: varsayılanı node:child_process `spawn`; testler sahte çocuk süreç verir. */
export type SurecBaslatici = (
  exe: string,
  argumanlar: readonly string[],
  secenek: { env: NodeJS.ProcessEnv; windowsHide: true; stdio: ['ignore', 'pipe', 'ignore'] },
) => ChildProcess;

const VARSAYILAN_ZAMAN_ASIMI_MS = 10_000;
const HARF = /^[A-Z]$/;
const SAYI = /^-?\d+$/;

const gercekBaslatici: SurecBaslatici = (exe, argumanlar, secenek) => spawn(exe, [...argumanlar], secenek);

/** 'C:\\ProgramData\\IlkAdim' → 'C'. Sürücü harfiyle başlamayan her yol (ağ yolu, \\?\ öneki, göreli) → null. */
export function surucuHarfi(veriKoku: string): string | null {
  const eslesme = /^([A-Za-z]):[\\/]/.exec(veriKoku);
  if (eslesme === null) return null;
  const harf = eslesme[1].toUpperCase();
  return HARF.test(harf) ? harf : null;
}

function betik(harf: string): string {
  return (
    "$ErrorActionPreference = 'Stop'; " +
    "$v = (New-Object -ComObject Shell.Application).NameSpace('" +
    harf +
    ":').Self.ExtendedProperty('System.Volume.BitLockerProtection'); " +
    'if ($null -ne $v) { [Console]::Out.Write([string]$v) }'
  );
}

export function diskOkuyucu(
  girdi: { veriKoku: string; sistemKoku: string; zamanAsimiMs?: number },
  baslat: SurecBaslatici = gercekBaslatici,
): () => Promise<DiskOkuma> {
  const harf = surucuHarfi(girdi.veriKoku);
  const zamanAsimiMs = girdi.zamanAsimiMs ?? VARSAYILAN_ZAMAN_ASIMI_MS;
  const system32 = path.win32.join(girdi.sistemKoku, 'System32');
  const exe = path.win32.join(system32, 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const ortam: NodeJS.ProcessEnv = { SystemRoot: girdi.sistemKoku, PATH: system32 };

  return () => {
    if (harf === null) return Promise.resolve({ ham: null, sureMs: 0, hata: 'surucu' });
    const argumanlar = ['-NoProfile', '-NonInteractive', '-Command', betik(harf)];
    const bas = performance.now();
    return new Promise<DiskOkuma>((coz) => {
      const sonuc = (ham: number | null, hata: DiskOkuma['hata']): DiskOkuma => ({
        ham,
        sureMs: Math.round(performance.now() - bas),
        hata,
      });

      let cocuk: ChildProcess;
      try {
        cocuk = baslat(exe, argumanlar, { env: ortam, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      } catch {
        coz(sonuc(null, 'surec'));
        return;
      }
      let bitti = false;
      const zamanlayici = setTimeout(() => {
        cocuk.kill();
        bitir(null, 'zaman-asimi');
      }, zamanAsimiMs);
      const bitir = (ham: number | null, hata: DiskOkuma['hata']): void => {
        if (bitti) return;
        bitti = true;
        clearTimeout(zamanlayici);
        coz(sonuc(ham, hata));
      };

      const parcalar: Buffer[] = [];
      cocuk.stdout?.on('data', (parca: Buffer) => parcalar.push(Buffer.from(parca)));
      cocuk.once('error', () => bitir(null, 'surec'));
      cocuk.once('close', (kod: number | null) => {
        if (kod !== 0) {
          bitir(null, 'surec');
          return;
        }
        const cikti = Buffer.concat(parcalar).toString('utf8').trim();
        if (!SAYI.test(cikti)) {
          bitir(null, 'cikti');
          return;
        }
        bitir(Number(cikti), null);
      });
    });
  };
}
