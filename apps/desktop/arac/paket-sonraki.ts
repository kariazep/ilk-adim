// Sonraki sürüm kurucusu (npm run paket-sonraki; Y8-6 kartı L8, A1). Yalnız sanal makinedeki güncelleme senaryosu
// içindir (K-17): eski sürüm kurulur, sonra bu kurucu güncelleyicinin bayraklarıyla çalıştırılır. Yayımlanmaz.
//
// package.json sürümünün yama sayısı bir artırılır (sonrakiSurum: `0.9.0` → `0.9.1`) ve electron-builder aynı ayarla,
// yalnız pakete giren sürüm ve çıktı klasörü değiştirilerek çağrılır. package.json DEĞİŞMEZ. Paket kaynağı
// (.bin/kaynak, .bin/lisans) ve derlenmiş program (dist) `npm run paket` ile aynıdır; önce `npm run paket-hazirla`.
// Çıktı: .bin/paket-sonraki/IlkAdim-Kurulum-<sonraki>.exe ve latest.yml. Araç üretilen hiçbir programı çalıştırmaz.
//
// Son satır: `PAKET_SONRAKI_OK surum=<sonraki>` (çıkış 0) ya da `PAKET_SONRAKI_HATA <neden>` (çıkış 1).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { sonrakiSurum } from './paket-kurallari.ts';

const KOK = path.resolve(import.meta.dirname, '..');
const CLI = path.join(KOK, 'node_modules', 'electron-builder', 'cli.js');

export function paketSonrakiArgumanlari(surum: string): string[] {
  return [
    '--win',
    '--publish',
    'never',
    `-c.extraMetadata.version=${sonrakiSurum(surum)}`,
    '-c.directories.output=.bin/paket-sonraki',
  ];
}

if (import.meta.main) {
  try {
    const { version } = JSON.parse(fs.readFileSync(path.join(KOK, 'package.json'), 'utf8')) as { version: string };
    const argumanlar = paketSonrakiArgumanlari(version);
    const sonuc = spawnSync(process.execPath, [CLI, ...argumanlar], { cwd: KOK, stdio: 'inherit' });
    if (sonuc.status !== 0) throw new Error(`electron-builder cikis=${sonuc.status ?? 'yok'}`);
    console.log(`PAKET_SONRAKI_OK surum=${sonrakiSurum(version)}`);
  } catch (hata) {
    console.log(`PAKET_SONRAKI_HATA ${(hata instanceof Error ? hata.message : String(hata)).replace(/\s+/g, ' ').slice(0, 300)}`);
    process.exitCode = 1;
  }
}
