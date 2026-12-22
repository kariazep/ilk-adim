// Deneme kurucuları (npm run paket-goclu | paket-bozuk | paket-yavas; Y8-10 kartı A1, L-3). Yalnız sanal makinedeki
// güncelleme senaryoları içindir; yayımlanmaz, dağıtılmaz. Emsal: arac/paket-sonraki.ts.
//
//   goclu  üç migration ekler (sürüm atlayan, migration'lı güncelleme), sürüm a.b.(c+3)
//   bozuk  ikincisi bilerek hata veren iki migration ekler, sürüm a.b.(c+2)
//   yavas  60 saniye süren bir migration ekler (işlem ortasında elektrik kesintisi), sürüm a.b.(c+1)
//
// Paket kaynağının göç klasörü (.bin/kaynak/goc) .bin/kaynak-deneme/<tur>/goc altına kopyalanır, türün dosyaları
// arac/deneme-goc/ içinden eklenir ve electron-builder, electron-builder.yml'den türetilen ayarla
// (.bin/kaynak-deneme/<tur>/electron-builder.yml) koşar: iki ayarın tek farkı göç klasörünün kaynağıdır. `.bin/kaynak`,
// electron-builder.yml ve package.json DEĞİŞMEZ; önce `npm run paket-hazirla`.
// Çıktı: .bin/paket-<tur>/IlkAdim-Kurulum-<surum>.exe. Araç üretilen hiçbir programı çalıştırmaz.
//
// Son satır: `PAKET_DENEME_OK tur=<tur> surum=<s> ekGoc=<n>` (çıkış 0; ekGoc paketlenen klasörden sayılır) ya da
// `PAKET_DENEME_HATA <neden>` (çıkış 1).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DENEME_GOCLERI, DENEME_TURLERI, denemeAyari, denemeSurumu, denemeYollari, type DenemeTuru } from './paket-kurallari.ts';

const KOK = path.resolve(import.meta.dirname, '..');
const CLI = path.join(KOK, 'node_modules', 'electron-builder', 'cli.js');

export function turOku(argv: readonly string[]): DenemeTuru {
  const tur = DENEME_TURLERI.find((aday) => aday === argv[1]);
  if (argv.length !== 2 || argv[0] !== '--tur' || tur === undefined) {
    throw new Error(`tur-gecersiz (--tur ${DENEME_TURLERI.join('|')})`);
  }
  return tur;
}

export function paketDenemeArgumanlari(surum: string, tur: DenemeTuru): string[] {
  const { ayar, cikti } = denemeYollari(tur);
  return [
    '--win',
    '--publish',
    'never',
    '--config',
    ayar,
    `-c.extraMetadata.version=${denemeSurumu(surum, tur)}`,
    `-c.directories.output=${cikti}`,
  ];
}

/** Türün göç klasörünü ve ayar dosyasını baştan yazar. `kok`: apps/desktop klasörü. */
export function denemeKaynagiHazirla(kok: string, tur: DenemeTuru): void {
  const kaynakGoc = path.join(kok, '.bin', 'kaynak', 'goc');
  if (!fs.existsSync(kaynakGoc)) throw new Error('kaynak-yok (npm run paket-hazirla)');
  const { goc, ayar } = denemeYollari(tur);
  const hedefGoc = path.join(kok, goc);
  fs.rmSync(path.dirname(hedefGoc), { recursive: true, force: true });
  fs.cpSync(kaynakGoc, hedefGoc, { recursive: true });
  for (const ad of DENEME_GOCLERI[tur]) fs.copyFileSync(path.join(kok, 'arac', 'deneme-goc', ad), path.join(hedefGoc, ad));
  fs.writeFileSync(path.join(kok, ayar), denemeAyari(fs.readFileSync(path.join(kok, 'electron-builder.yml'), 'utf8'), tur));
}

/** Paketlenen göç klasöründeki deneme migration'larının sayısı; türün listesinden farklıysa hata. */
function paketlenenGocSayisi(tur: DenemeTuru): number {
  const klasor = path.join(KOK, denemeYollari(tur).cikti, 'win-unpacked', 'resources', 'goc');
  const adlar = fs.readdirSync(klasor).filter((ad) => ad.startsWith('9999')).sort();
  if (adlar.join(',') !== DENEME_GOCLERI[tur].join(',')) throw new Error(`paketlenen-goc ${adlar.join(',') || 'yok'}`);
  return adlar.length;
}

if (import.meta.main) {
  try {
    const tur = turOku(process.argv.slice(2));
    const { version } = JSON.parse(fs.readFileSync(path.join(KOK, 'package.json'), 'utf8')) as { version: string };
    const argumanlar = paketDenemeArgumanlari(version, tur);
    denemeKaynagiHazirla(KOK, tur);
    const sonuc = spawnSync(process.execPath, [CLI, ...argumanlar], { cwd: KOK, stdio: 'inherit' });
    if (sonuc.status !== 0) throw new Error(`electron-builder cikis=${sonuc.status ?? 'yok'}`);
    console.log(`PAKET_DENEME_OK tur=${tur} surum=${denemeSurumu(version, tur)} ekGoc=${paketlenenGocSayisi(tur)}`);
  } catch (hata) {
    console.log(`PAKET_DENEME_HATA ${(hata instanceof Error ? hata.message : String(hata)).replace(/\s+/g, ' ').slice(0, 300)}`);
    process.exitCode = 1;
  }
}
