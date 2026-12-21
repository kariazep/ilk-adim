// Electron başlatıcısı (Y6-1 kartı Arayüz 4, G6): `node arac/electron-kos.ts <electron argümanları…>`.
// Paket kökündeki node_modules/electron/dist/electron.exe'yi ELECTRON_RUN_AS_NODE silinmiş ortamla açar
// (değişken tanımlıyken Electron pencere yerine düz Node olarak çalışır) ve çocuğun çıkış kodunu döndürür.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const KOK = path.resolve(import.meta.dirname, '..');
const ELECTRON_EXE = path.join(KOK, 'node_modules', 'electron', 'dist', 'electron.exe');

/** Ortamın kopyasını döndürür; Windows'ta ortam adları harf duyarsız olduğundan her yazımı silinir. */
export function temizOrtam(ortam: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const kopya = { ...ortam };
  for (const anahtar of Object.keys(kopya)) {
    if (anahtar.toUpperCase() === 'ELECTRON_RUN_AS_NODE') delete kopya[anahtar];
  }
  return kopya;
}

if (import.meta.main) {
  if (!fs.existsSync(ELECTRON_EXE)) {
    console.error('ELECTRON_YOK');
    process.exit(1);
  }
  const cocuk = spawn(ELECTRON_EXE, process.argv.slice(2), { cwd: KOK, stdio: 'inherit', env: temizOrtam(process.env) });
  cocuk.on('error', (hata) => {
    console.error(`ELECTRON_YOK ${hata.message}`);
    process.exit(1);
  });
  cocuk.on('exit', (kod) => process.exit(kod ?? 1));
}
