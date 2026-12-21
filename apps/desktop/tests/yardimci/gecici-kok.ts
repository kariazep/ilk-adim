// Bütünleşik testlerin tek kullanımlık veri kökü (Y6-2 kartı A9, G12) ve küçük ağ yardımcıları.
//
// geciciKok os.tmpdir() altında "ilkadim-test-" önekli boş bir klasör açar, yollariCoz'u paketsiz kipte çağırır,
// portları 0 yapar (işletim sistemi seçer; yan yana koşan test dosyaları çakışmaz) ve G3'e uyan rastgele sırlar
// üretir. Sırlar hiçbir yere yazılmaz. temizle klasörü siler; çalışan sunucuyu durdurmak testin işidir.
// Gerçek ikililer yoksa test ATLANMAZ: açık mesajla düşer.
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { surecCanliMi } from '../../src/cekirdek/surec/ortak.ts';
import { yollariCoz, type Yollar } from '../../src/cekirdek/yollar.ts';
import type { VeritabaniSirlari } from '../../src/cekirdek/vt-sirlari.ts';

export const MASAUSTU_KOKU = path.resolve(import.meta.dirname, '..', '..');

function rastgele(bayt: number): string {
  return crypto.randomBytes(bayt).toString('base64url');
}

export function ikilileriDenetle(yollar: Yollar): void {
  for (const yol of [path.join(yollar.pgKoku, 'bin', 'pg_ctl.exe'), yollar.postgrestExe]) {
    if (!fs.existsSync(yol)) throw new Error(`${yol} yok; önce "npm run indir" koşulmalı (test atlanmaz)`);
  }
}

export async function geciciKok(): Promise<{ yollar: Yollar; sirlar: VeritabaniSirlari; temizle(): Promise<void> }> {
  const tmp = os.tmpdir();
  if (!/^[\x20-\x7e]*$/.test(tmp)) throw new Error(`Geçici klasör ASCII değil (${tmp}); veri kökü ASCII olmalı`);
  const kok = await fs.promises.mkdtemp(path.join(tmp, 'ilkadim-test-'));
  const yollar: Yollar = {
    ...yollariCoz({ paketli: false, kaynakKoku: MASAUSTU_KOKU, ortam: { ILKADIM_VERI: kok } }),
    portlar: { pg: 0, postgrest: 0 },
  };
  ikilileriDenetle(yollar);
  const sirlar: VeritabaniSirlari = {
    postgresParolasi: rastgele(24),
    authenticatorParolasi: rastgele(24),
    jwtGizlisi: rastgele(36),
  };
  return {
    yollar,
    sirlar,
    temizle: () => fs.promises.rm(kok, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }),
  };
}

export function portAcikMi(port: number): Promise<boolean> {
  return new Promise((coz) => {
    const soket = net.connect({ host: '127.0.0.1', port });
    const bitir = (acik: boolean): void => {
      soket.destroy();
      coz(acik);
    };
    soket.setTimeout(1000, () => bitir(false));
    soket.once('connect', () => bitir(true));
    soket.once('error', () => bitir(false));
  });
}

export function dinle(port = 0): Promise<net.Server> {
  return new Promise((coz, reddet) => {
    const sunucu = net.createServer();
    sunucu.once('error', reddet);
    sunucu.listen({ host: '127.0.0.1', port }, () => coz(sunucu));
  });
}

export function kapat(sunucu: net.Server): Promise<void> {
  return new Promise((coz) => sunucu.close(() => coz()));
}

// `netstat -ano` çıktısında yerel adresi verilen portla biten bütün TCP satırlarının yerel adresleri.
// Durum sütunu yerelleşebileceği için okunmaz; dinleyen soket de bağlı soket de yerel adresi gösterir.
export function yerelAdresler(port: number): Promise<string[]> {
  const sistem = process.env.SystemRoot ?? 'C:\\Windows';
  return new Promise((coz, reddet) => {
    execFile(
      path.join(sistem, 'System32', 'NETSTAT.EXE'),
      ['-ano'],
      { timeout: 30000, windowsHide: true, encoding: 'latin1', maxBuffer: 16 * 1024 * 1024 },
      (hata, cikti) => {
        if (hata) {
          reddet(hata);
          return;
        }
        const adresler: string[] = [];
        for (const satir of String(cikti).split(/\r?\n/)) {
          const sutunlar = satir.trim().split(/\s+/);
          if (sutunlar[0] !== 'TCP' || sutunlar.length < 4) continue;
          if (sutunlar[1].endsWith(`:${port}`)) adresler.push(sutunlar[1]);
        }
        coz(adresler);
      },
    );
  });
}

// Süreç kimliği (Y7-6 kartı P2): numara + başlangıç anı. Windows çıkmış bir sürecin numarasını başka bir sürece
// yeniden verir (ölçüldü: yeni PostgreSQL sunucusunun çocuğu, PostgREST bağlantısı için açılan arka uç); "eski süreç
// öldü mü" sorusu çıplak numarayla sorulursa numaranın yeni sahibi "eski süreç yaşıyor" diye okunur.
export type SurecKimligi = { pid: number; baslangic: string };

// Başlangıç anı PowerShell ile okunur (UTC dosya zamanı); süreç yoksa ya da okunamazsa null.
function baslangicOku(pid: number): Promise<string | null> {
  const sistem = process.env.SystemRoot ?? 'C:\\Windows';
  return new Promise((coz) => {
    execFile(
      path.join(sistem, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-Command', `(Get-Process -Id ${pid} -ErrorAction Stop).StartTime.ToFileTimeUtc()`],
      { timeout: 30000, windowsHide: true },
      (hata, cikti) => {
        const deger = String(cikti).trim();
        coz(!hata && /^\d+$/.test(deger) ? deger : null);
      },
    );
  });
}

// Yaşayan sürecin kimliği; süreç yoksa ya da başlangıç anı okunamazsa hata.
export async function surecKimligi(pid: number): Promise<SurecKimligi> {
  const baslangic = await baslangicOku(pid);
  if (baslangic === null) throw new Error(`${pid} numaralı sürecin başlangıç anı okunamadı`);
  return { pid, baslangic };
}

// Kimliği alınmış süreç hâlâ yaşıyor mu: numara canlı VE numaranın sahibinin başlangıç anı aynı.
export async function kimlikCanliMi(kimlik: SurecKimligi): Promise<boolean> {
  if (!surecCanliMi(kimlik.pid)) return false;
  return (await baslangicOku(kimlik.pid)) === kimlik.baslangic;
}

// Klasör ağacındaki her dosyada verilen metinlerden biri geçiyor mu? Geçen dosyaların göreli adları.
export function metinGecenDosyalar(klasor: string, metinler: string[]): string[] {
  if (!fs.existsSync(klasor)) return [];
  const bulunan: string[] = [];
  for (const girdi of fs.readdirSync(klasor, { recursive: true, withFileTypes: true })) {
    if (!girdi.isFile()) continue;
    const tam = path.join(girdi.parentPath, girdi.name);
    const icerik = fs.readFileSync(tam);
    if (metinler.some((m) => icerik.includes(Buffer.from(m, 'utf8')) || icerik.includes(Buffer.from(m, 'utf16le')))) {
      bulunan.push(path.relative(klasor, tam));
    }
  }
  return bulunan;
}
