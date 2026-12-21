// Paket kaynağı hazırlama aracı (npm run paket-hazirla; Y6-8 kartı A1, G4, G5). Deneme aracından uyarlandı
// (spike/yerel-windows/arac/paket-hazirla.mjs); kurallar arac/paket-kurallari.ts içindedir.
//
// .bin/kaynak/ her koşuda silinip baştan üretilir; içinde tam altı klasör olur (adları yollariCoz'un paketli dalından,
// yerlesimTablosu):
//   postgresql  .bin/postgresql, kırpma kuralına göre (pgKorunurMu); + pg_cron taklidinin iki dosyası share\extension
//               içine (goc.ts kurulu üründe bu klasöre yazamayabilir; dosya aynıysa dokunmaz) + üç VC++ DLL'i bin içine
//   postgrest   .bin/postgrest içinden postgrest.exe ve klasördeki DLL'lerden geçişli olarak istedikleri (dllKapanisi)
//               + vcruntime140.dll
//   taklit      apps/desktop/taklit olduğu gibi
//   goc         supabase/migrations olduğu gibi (satır sonlarına dokunulmaz)
//   web         apps/web/dist olduğu gibi. Bu araç web'i DERLEMEZ (dist hazır olmalı).
//   nobetci     .bin/nobetci içinden yalnız ilkadim-nobetci.exe (Y7-6 kartı G9). Bu araç yardımcıyı DERLEMEZ: dosya
//               yoksa hiçbir şey kopyalanmadan `PAKET_HATA nobetci-yok (npm run nobetci-derle)` ile durur.
// VC++ DLL'leri Visual Studio yeniden dağıtım klasöründen alınır (System32 kaynak DEĞİLDİR). Klasör sabit yol değildir
// (Y8-6 kartı L7): `%ProgramFiles(x86)%` ve `%ProgramFiles%` altındaki `Microsoft Visual Studio\*\*\VC\Redist\MSVC\
// <sürüm>\x64\Microsoft.VC*.CRT` adaylarından en yüksek sürüm seçilir (vcRedistSec); seçilen sürüm
// `VCREDIST surum=<sürüm>` satırıyla yazılır. `vswhere` çalıştırılmaz.
// Sonra klasör bazlı PE taraması (TARAMA_KLASORLERI): her .exe / .dll'in istediği DLL kendi klasörünün çözüm
// kümesinde ya da Windows'ta olmalı; olmayan her ad için `TARAMA_DIS <ad> <- <dosyalar>` satırı yazılır.
// Üçüncü taraf lisans notu (Y8-6 kartı L6): iki kilit dosyasından lisansNotuUret ile üretilir ve
// .bin/lisans/UCUNCU-TARAF-LISANSLARI.txt dosyasına yazılır (electron-builder.yml `extraFiles` kurulum klasörünün köküne
// koyar); `LISANS_NOTU paket=<n> uyari=<n>` satırı ve her uyarı için `LISANS_UYARI <uyarı>` satırı yazılır.
//
// Son satır: `PAKET_OK dosya=<n> mb=<n> disBagimlilik=0` (çıkış 0) ya da `PAKET_HATA <neden>` (çıkış 1).
// MB = bayt / 1048576, bir ondalık. Araç hiçbir programı çalıştırmaz; yalnız dosya kopyalar, okur ve lisans notunu yazar.
import fs from 'node:fs';
import path from 'node:path';
import { UZANTI_DOSYALARI } from '../src/cekirdek/taklit.ts';
import { lisansNotuUret } from './lisans-notu.ts';
import {
  TARAMA_KLASORLERI,
  VCRUNTIME_HEDEFLERI,
  disBagimliliklar,
  dllKapanisi,
  peIceAktarmalari,
  pgKorunurMu,
  vcRedistSec,
  yerlesimTablosu,
} from './paket-kurallari.ts';

const KOK = path.resolve(import.meta.dirname, '..');
const HEDEF = path.join(KOK, '.bin', 'kaynak');
const LISANS_NOTU = path.join(KOK, '.bin', 'lisans', 'UCUNCU-TARAF-LISANSLARI.txt');
const NOBETCI_EXE = 'ilkadim-nobetci.exe';

class PaketHatasi extends Error {}

/** Alt klasör adları (klasör yoksa boş). */
function altKlasorler(dizin: string): string[] {
  if (!fs.existsSync(dizin)) return [];
  return fs
    .readdirSync(dizin, { withFileTypes: true })
    .filter((girdi) => girdi.isDirectory())
    .map((girdi) => girdi.name);
}

/** L7 kalıbındaki aday klasörler: `<kök>\Microsoft Visual Studio\*\*\VC\Redist\MSVC\*\x64\Microsoft.VC*.CRT`. */
function vcRedistAdaylari(): string[] {
  const kokler = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]
    .filter((kok): kok is string => typeof kok === 'string' && kok !== '')
    .map((kok) => path.join(kok, 'Microsoft Visual Studio'));
  const adaylar: string[] = [];
  for (const kok of new Set(kokler)) {
    for (const surum of altKlasorler(kok)) {
      for (const urun of altKlasorler(path.join(kok, surum))) {
        const msvc = path.join(kok, surum, urun, 'VC', 'Redist', 'MSVC');
        for (const vc of altKlasorler(msvc)) {
          const x64 = path.join(msvc, vc, 'x64');
          for (const crt of altKlasorler(x64)) {
            if (/^Microsoft\.VC.*\.CRT$/i.test(crt)) adaylar.push(path.join(x64, crt));
          }
        }
      }
    }
  }
  return adaylar;
}

/** Kural işlevinin hatası (`vcredist-yok`, `lisans-izinsiz <ad>` …) PAKET_HATA nedenine çevrilir. */
function kural<T>(is: () => T): T {
  try {
    return is();
  } catch (hata) {
    throw new PaketHatasi(hata instanceof Error ? hata.message : String(hata));
  }
}

function goreliYol(kok: string, yol: string): string {
  return path.relative(kok, yol).split(path.sep).join('/');
}

/** Klasördeki her dosyanın köke göre `/` ayırıcılı yolu, sıralı. */
function dosyalar(kok: string): string[] {
  return fs
    .readdirSync(kok, { recursive: true, withFileTypes: true })
    .filter((girdi) => girdi.isFile())
    .map((girdi) => goreliYol(kok, path.join(girdi.parentPath, girdi.name)))
    .sort();
}

function kopyala(kaynak: string, hedef: string): void {
  fs.mkdirSync(path.dirname(hedef), { recursive: true });
  fs.copyFileSync(kaynak, hedef);
}

function gerekli(yol: string, neden: string): void {
  if (!fs.existsSync(yol)) throw new PaketHatasi(neden);
}

function postgresqlTopla(kaynak: string, hedef: string): void {
  const eslesmeyen: string[] = [];
  for (const goreli of dosyalar(kaynak)) {
    const karar = pgKorunurMu(goreli);
    if (karar === null) eslesmeyen.push(goreli);
    else if (karar) kopyala(path.join(kaynak, goreli), path.join(hedef, goreli));
  }
  if (eslesmeyen.length > 0) throw new PaketHatasi(`kirpma-kurali-eksik ${eslesmeyen.slice(0, 5).join(',')}`);
  for (const goreli of UZANTI_DOSYALARI) {
    kopyala(path.join(KOK, 'taklit', goreli), path.join(hedef, 'share', 'extension', path.basename(goreli)));
  }
}

function postgrestTopla(kaynak: string, hedef: string): void {
  const adlar = fs.readdirSync(kaynak).filter((ad) => fs.statSync(path.join(kaynak, ad)).isFile());
  const gercekAd = new Map(adlar.map((ad) => [ad.toLowerCase(), ad]));
  const secilen = dllKapanisi({
    baslangic: 'postgrest.exe',
    klasordekiler: new Set(gercekAd.keys()),
    iceAktarmalar: (ad) => peIceAktarmalari(fs.readFileSync(path.join(kaynak, gercekAd.get(ad) ?? ad)), ad),
  });
  for (const ad of secilen) {
    const dosya = gercekAd.get(ad) ?? ad;
    kopyala(path.join(kaynak, dosya), path.join(hedef, dosya));
  }
}

function klasorKopyala(kaynak: string, hedef: string): void {
  for (const goreli of dosyalar(kaynak)) kopyala(path.join(kaynak, goreli), path.join(hedef, goreli));
}

function vcRuntimeKoy(vcDizini: string): void {
  for (const { klasor, dosyalar: adlar } of VCRUNTIME_HEDEFLERI) {
    for (const ad of adlar) kopyala(path.join(vcDizini, ad), path.join(HEDEF, ...klasor.split('/'), ad));
  }
}

/** Klasör bazlı PE taraması; çözülmeyen ad → isteyen dosyalar. */
function tara(): Record<string, string[]> {
  const klasordekiIkililer = (klasor: string): string[] =>
    fs
      .readdirSync(path.join(HEDEF, ...klasor.split('/')), { withFileTypes: true })
      .filter((girdi) => girdi.isFile() && /\.(exe|dll)$/i.test(girdi.name))
      .map((girdi) => girdi.name);
  const istekler = TARAMA_KLASORLERI.flatMap(({ klasor, taranan, cozum }) => {
    const kume = new Set(cozum.flatMap((k) => klasordekiIkililer(k).map((ad) => ad.toLowerCase())));
    return klasordekiIkililer(klasor)
      .filter((ad) => taranan.test(ad))
      .map((ad) => ({
        dosya: `${klasor}/${ad}`,
        adlar: peIceAktarmalari(fs.readFileSync(path.join(HEDEF, ...klasor.split('/'), ad)), ad),
        cozum: kume,
      }));
  });
  return disBagimliliklar(istekler);
}

function paketHazirla(): { dosya: number; bayt: number } {
  const tablo = yerlesimTablosu(KOK);
  const kaynak = Object.fromEntries(tablo.map((satir) => [satir.ad, satir.kaynak]));
  gerekli(path.join(kaynak.postgresql, 'bin', 'postgres.exe'), 'postgresql-yok (npm run indir)');
  gerekli(path.join(kaynak.postgrest, 'postgrest.exe'), 'postgrest-yok (npm run indir)');
  gerekli(path.join(kaynak.nobetci, NOBETCI_EXE), 'nobetci-yok (npm run nobetci-derle)');
  for (const goreli of UZANTI_DOSYALARI) gerekli(path.join(KOK, 'taklit', goreli), `taklit-yok ${goreli}`);
  gerekli(kaynak.goc, 'migration-klasoru-yok');
  for (const ad of ['index.html', 'acilis.html']) gerekli(path.join(kaynak.web, ad), `web-yok ${ad} (apps/web: npm run build)`);
  const vc = kural(() => vcRedistSec(vcRedistAdaylari()));
  for (const ad of new Set(VCRUNTIME_HEDEFLERI.flatMap((h) => h.dosyalar))) {
    gerekli(path.join(vc.dizin, ad), `vcruntime-yok ${ad}`);
  }
  console.log(`VCREDIST surum=${vc.surum}`);

  const kilitler = [path.join(KOK, 'package-lock.json'), path.join(KOK, '..', 'web', 'package-lock.json')];
  const not = kural(() => lisansNotuUret({ kilitler, vcSurumu: vc.surum, ekler: path.join(KOK, 'kurucu', 'lisans-ekleri') }));
  fs.mkdirSync(path.dirname(LISANS_NOTU), { recursive: true });
  fs.writeFileSync(LISANS_NOTU, not.metin);
  for (const uyari of not.uyarilar) console.log(`LISANS_UYARI ${uyari}`);
  console.log(`LISANS_NOTU paket=${(not.metin.match(/^Paket: /gm) ?? []).length} uyari=${not.uyarilar.length}`);

  fs.rmSync(HEDEF, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  fs.mkdirSync(HEDEF, { recursive: true });
  for (const { ad, kaynak: kaynakKlasor } of tablo) {
    const hedef = path.join(HEDEF, ad);
    if (ad === 'postgresql') postgresqlTopla(kaynakKlasor, hedef);
    else if (ad === 'postgrest') postgrestTopla(kaynakKlasor, hedef);
    else if (ad === 'nobetci') kopyala(path.join(kaynakKlasor, NOBETCI_EXE), path.join(hedef, NOBETCI_EXE));
    else klasorKopyala(kaynakKlasor, hedef);
  }
  vcRuntimeKoy(vc.dizin);

  const dis = tara();
  for (const [ad, isteyen] of Object.entries(dis)) {
    const fazla = isteyen.length > 5 ? ` ... (${isteyen.length} dosya)` : '';
    console.log(`TARAMA_DIS ${ad} <- ${isteyen.slice(0, 5).join(', ')}${fazla}`);
  }
  const disSayisi = Object.keys(dis).length;
  if (disSayisi > 0) throw new PaketHatasi(`dis-bagimlilik=${disSayisi}`);

  const ustKlasorler = fs.readdirSync(HEDEF).sort();
  const beklenen = tablo.map((satir) => satir.ad);
  if (ustKlasorler.join(',') !== beklenen.join(',')) throw new PaketHatasi(`yerlesim ${ustKlasorler.join(',')}`);

  const tum = dosyalar(HEDEF);
  return { dosya: tum.length, bayt: tum.reduce((toplam, goreli) => toplam + fs.statSync(path.join(HEDEF, goreli)).size, 0) };
}

if (import.meta.main) {
  try {
    const { dosya, bayt } = paketHazirla();
    console.log(`PAKET_OK dosya=${dosya} mb=${(bayt / 1048576).toFixed(1)} disBagimlilik=0`);
  } catch (hata) {
    const neden = hata instanceof PaketHatasi ? hata.message : `beklenmeyen ${hata instanceof Error ? hata.message : String(hata)}`;
    console.log(`PAKET_HATA ${neden.replace(/\s+/g, ' ').slice(0, 300)}`);
    process.exitCode = 1;
  }
}
