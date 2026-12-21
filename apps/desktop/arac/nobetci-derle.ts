// Oturum sonu yardımcısını derleme aracı (npm run nobetci-derle; Y7-6 kartı Evre B, A6, G8, G9).
//
// Kaynak nobetci/ilkadim-nobetci.cs, Windows'un kendi C# 5 derleyicisiyle (.NET Framework 4, Framework64\v4.0.30319\
// csc.exe) pencere alt sistemli ve 64 bit derlenir. Yeni araç, indirme ya da npm paketi gerekmez; `npm run indir`
// gibi bir ön hazırlık adımıdır. paket-hazirla derleme yapmaz.
//
// nobetciDerle(hedefExe) yalnız verilen yola derler (testler geçici klasöre derler). Araç doğrudan çalıştırılınca
// .bin/nobetci klasörünü silip yeniden üretir; içinde yalnız ilkadim-nobetci.exe olur.
// Son satır: `NOBETCI_OK bayt=<n>` (çıkış 0) ya da `NOBETCI_HATA <neden>` (çıkış 1; derleyici-yok, derleme-hatasi).
// Derleme hatasında derleyicinin çıktısı son satırdan önce yazılır.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const KOK = path.resolve(import.meta.dirname, '..');
const KAYNAK = path.join(KOK, 'nobetci', 'ilkadim-nobetci.cs');
const HEDEF_DIZINI = path.join(KOK, '.bin', 'nobetci');
const SECENEKLER = ['/nologo', '/target:winexe', '/platform:x64', '/optimize+', '/debug-', '/warnaserror+'];
const DERLEME_SURESI_MS = 120_000;

class NobetciHatasi extends Error {
  ayrinti: string;
  constructor(neden: string, ayrinti = '') {
    super(neden);
    this.ayrinti = ayrinti;
  }
}

function derleyiciYolu(): string {
  const sistem = process.env.SystemRoot ?? 'C:\\Windows';
  return path.join(sistem, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
}

export function nobetciDerle(hedefExe: string): { bayt: number } {
  const csc = derleyiciYolu();
  if (!fs.existsSync(csc)) throw new NobetciHatasi('derleyici-yok');
  fs.mkdirSync(path.dirname(hedefExe), { recursive: true });
  fs.rmSync(hedefExe, { force: true });
  // Kaynak klasöründen göreli adla verilir: derleyici yolu kendi kod sayfasıyla okumasın.
  const sonuc = spawnSync(csc, [...SECENEKLER, `/out:${hedefExe}`, path.basename(KAYNAK)], {
    cwd: path.dirname(KAYNAK),
    encoding: 'latin1',
    timeout: DERLEME_SURESI_MS,
    windowsHide: true,
  });
  if (sonuc.error !== undefined || sonuc.status !== 0 || !fs.existsSync(hedefExe)) {
    const ayrinti = [sonuc.error?.message ?? '', sonuc.stdout ?? '', sonuc.stderr ?? ''].join('\n').trim();
    throw new NobetciHatasi('derleme-hatasi', ayrinti);
  }
  return { bayt: fs.statSync(hedefExe).size };
}

if (import.meta.main) {
  try {
    fs.rmSync(HEDEF_DIZINI, { recursive: true, force: true });
    const { bayt } = nobetciDerle(path.join(HEDEF_DIZINI, 'ilkadim-nobetci.exe'));
    const icerik = fs.readdirSync(HEDEF_DIZINI);
    if (icerik.join(',') !== 'ilkadim-nobetci.exe') throw new NobetciHatasi(`fazla-dosya ${icerik.join(',')}`);
    console.log(`NOBETCI_OK bayt=${bayt}`);
  } catch (hata) {
    if (hata instanceof NobetciHatasi && hata.ayrinti !== '') console.log(hata.ayrinti);
    const neden = hata instanceof NobetciHatasi ? hata.message : `beklenmeyen ${hata instanceof Error ? hata.message : String(hata)}`;
    console.log(`NOBETCI_HATA ${neden.replace(/\s+/g, ' ').slice(0, 300)}`);
    process.exitCode = 1;
  }
}
