// Paket kuralları (Y6-8 kartı P1, G4, G5). Saf işlevlerdir: diske dokunmaz, electron'ı ithal etmez; okuma ve kopyayı
// arac/paket-hazirla.ts yapar.
//
//   pgDosyaGrubu / pgKorunurMu  PostgreSQL ikili klasöründeki bir dosyanın kırpma grubu ve korunup korunmadığı. Kurallar
//                               denemeden taşındı (spike/yerel-windows/arac/kirpma-olc.mjs, KURALLAR; ilk eşleşen
//                               kazanır); tek ek `pgtap` grubudur: geliştirme aracı (arac/pgtap-kur.ts) pgTAP uzantı
//                               dosyalarını share\extension altına koyar, pgTAP pakete girmez (G4).
//   yerlesimTablosu             paket kaynağındaki altı klasörün adı ve geliştirme bilgisayarındaki kaynağı. Adlar ELLE
//                               yazılmaz: yollariCoz'un paketli dalının kaynak köküne göre çıktısından türetilir;
//                               kaynaklar aynı işlevin paketsiz dalından gelir (Review Focus RF-2).
//   peIceAktarmalari            bir PE dosyasının içe aktarma ve gecikmeli içe aktarma tablolarındaki DLL adları.
//   windowsKutuIciMi            DLL Windows 11'in kendisinde var mı (pakete konmaz, dış bağımlılık sayılmaz).
//   dllKapanisi                 bir ikilinin aynı klasördeki DLL'lerden geçişli olarak istediği küme (PostgREST).
//   disBagimliliklar            klasör bazlı tarama sonucu: kendi klasörünün çözüm kümesinde ya da Windows'ta olmayan
//                               her ad, isteyen dosyalarla (G5; deneme K-YW-39).
//   vcRedistSec                 Visual C++ çalışma dosyalarının klasörü: aday yollardan en yüksek sürüm (Y8-6 kartı L7).
//   sonrakiSurum                `a.b.c` → `a.b.(c+1)`; sanal makinenin güncelleme kurucusu için (Y8-6 kartı L8).
//   denemeSurumu, DENEME_GOCLERI, denemeYollari, denemeAyari
//                               deneme kurucularının (arac/paket-deneme.ts) sürümü, ek migration'ları, yolları ve
//                               electron-builder ayarı (Y8-10 kartı A1 – A3).
import path from 'node:path';
import { yollariCoz, type Yollar } from '../src/cekirdek/yollar.ts';

// --- PostgreSQL kırpma kuralı -----------------------------------------------------------------------------------------

export type PgGrubu = 'pgtap' | 'python' | 'gelistirme' | 'istemci-araclari' | 'cekirdek' | 'uzantilar' | 'lisans' | 'share';

const KORUNAN_GRUPLAR: ReadonlySet<PgGrubu> = new Set(['cekirdek', 'uzantilar', 'lisans', 'share']);
export const PG_SILINEN_GRUPLAR: readonly PgGrubu[] = Object.freeze(['pgtap', 'python', 'gelistirme', 'istemci-araclari']);

const ISTEMCI_EXE: ReadonlySet<string> = new Set([
  'clusterdb',
  'createdb',
  'createuser',
  'dropdb',
  'dropuser',
  'ecpg',
  'oid2name',
  'pgbench',
  'pg_archivecleanup',
  'pg_basebackup',
  'pg_combinebackup',
  'pg_config',
  'pg_createsubscriber',
  'pg_dumpall',
  'pg_receivewal',
  'pg_recvlogical',
  'pg_rewind',
  'pg_test_fsync',
  'pg_test_timing',
  'pg_upgrade',
  'pg_verifybackup',
  'pg_waldump',
  'pg_walsummary',
  'reindexdb',
  'test_cloexec',
  'vacuumdb',
  'vacuumlo',
]);

const CEKIRDEK_EXE: ReadonlySet<string> = new Set([
  'postgres',
  'pg_ctl',
  'initdb',
  'pg_isready',
  'psql',
  'pg_dump',
  'pg_restore',
  'pg_amcheck',
  'pg_resetwal',
  'pg_controldata',
  'pg_checksums',
]);

// `.surum`: arac/indir.ts'nin açılmış klasöre koyduğu sürüm işareti (denemede yoktu).
const GELISTIRME_KOK_DOSYALARI: ReadonlySet<string> = new Set([
  'build-manifest.json',
  'source-input.json',
  'target-validation.json',
  '.surum',
]);
const LISANS_KOK_DOSYALARI: ReadonlySet<string> = new Set(['LICENSE', 'COPYRIGHT', 'README.md', 'runtime-dependencies.json']);

function exeAdi(yol: string): string {
  return /^bin\/([^/]+)\.exe$/i.exec(yol)?.[1]?.toLowerCase() ?? '';
}

// Sıra kuraldır: ilk eşleşen kazanır.
const KURALLAR: ReadonlyArray<{ ad: PgGrubu; uyar: (yol: string) => boolean }> = [
  { ad: 'pgtap', uyar: (y) => /^share\/extension\/pgtap[^/]*$/i.test(y) },
  {
    ad: 'python',
    uyar: (y) =>
      /^bin\/(Lib|DLLs)\//.test(y) ||
      /^bin\/python[^/]*\.(dll|exe)$/i.test(y) ||
      /^lib\/[^/]*plpython[^/]*$/i.test(y) ||
      /^share\/extension\/[^/]*plpython[^/]*$/i.test(y),
  },
  {
    ad: 'gelistirme',
    uyar: (y) =>
      y.startsWith('include/') ||
      /^lib\/[^/]+\.(a|lib)$/i.test(y) ||
      /^lib\/(pgxs|pkgconfig)\//.test(y) ||
      GELISTIRME_KOK_DOSYALARI.has(y),
  },
  { ad: 'istemci-araclari', uyar: (y) => ISTEMCI_EXE.has(exeAdi(y)) },
  { ad: 'cekirdek', uyar: (y) => CEKIRDEK_EXE.has(exeAdi(y)) || /^bin\/[^/]+\.dll$/i.test(y) },
  { ad: 'uzantilar', uyar: (y) => /^lib\/[^/]+\.dll$/i.test(y) || y.startsWith('share/extension/') },
  { ad: 'lisans', uyar: (y) => y.startsWith('dependency-notices/') || LISANS_KOK_DOSYALARI.has(y) },
  { ad: 'share', uyar: (y) => y.startsWith('share/') },
];

/** `goreli`: PostgreSQL köküne göre, `/` ayırıcılı yol. Hiçbir kurala uymuyorsa null. */
export function pgDosyaGrubu(goreli: string): PgGrubu | null {
  return KURALLAR.find((kural) => kural.uyar(goreli))?.ad ?? null;
}

/** Dosya pakete girer mi; hiçbir kurala uymuyorsa null (bölümleme eksik: araç durur). */
export function pgKorunurMu(goreli: string): boolean | null {
  const grup = pgDosyaGrubu(goreli);
  return grup === null ? null : KORUNAN_GRUPLAR.has(grup);
}

// --- VC++ -------------------------------------------------------------------------------------------------------------

/**
 * Visual C++ çalışma zamanı DLL'lerinin paket kaynağındaki hedefleri (deneme K-YW-37, K-YW-39): PostgreSQL ikilileri
 * üçünü de ister; PostgREST kendi klasöründen başlar ve Windows'un DLL arama sırası postgresql\bin'i görmez.
 */
export const VCRUNTIME_HEDEFLERI: ReadonlyArray<{ klasor: string; dosyalar: readonly string[] }> = Object.freeze([
  { klasor: 'postgresql/bin', dosyalar: ['vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll'] },
  { klasor: 'postgrest', dosyalar: ['vcruntime140.dll'] },
]);

// Y8-6 kartı L7: aday yolu `<kök>\*\*\VC\Redist\MSVC\<sürüm>\x64\Microsoft.VC*.CRT`; sürüm üç sayılıdır (`v145` gibi
// adlar aday değildir). 14.51 ve sonrası kabul edilir.
const VC_ADAY_KALIBI = /[\\/]VC[\\/]Redist[\\/]MSVC[\\/](\d+)\.(\d+)\.(\d+)[\\/]x64[\\/]Microsoft\.VC[^\\/]*\.CRT[\\/]?$/i;
const VC_EN_ESKI: readonly number[] = [14, 51, 0];

function surumKarsilastir(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

/** Aday klasörlerden en yüksek Visual C++ sürümü (sayısal). Aday yoksa `vcredist-yok`, en yükseği eskiyse `vcredist-eski`. */
export function vcRedistSec(adaylar: readonly string[]): { surum: string; dizin: string } {
  let secilen: { sayilar: number[]; surum: string; dizin: string } | null = null;
  for (const dizin of adaylar) {
    const m = VC_ADAY_KALIBI.exec(dizin);
    if (!m) continue;
    const sayilar = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (secilen === null || surumKarsilastir(sayilar, secilen.sayilar) > 0) {
      secilen = { sayilar, surum: `${m[1]}.${m[2]}.${m[3]}`, dizin };
    }
  }
  if (secilen === null) throw new Error('vcredist-yok');
  if (surumKarsilastir(secilen.sayilar, VC_EN_ESKI) < 0) throw new Error(`vcredist-eski ${secilen.surum}`);
  return { surum: secilen.surum, dizin: secilen.dizin };
}

// --- sürüm ------------------------------------------------------------------------------------------------------------

function yamaArtir(surum: string, artis: number): string {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(surum);
  if (!m) throw new Error('surum-gecersiz');
  return `${m[1]}.${m[2]}.${Number(m[3]) + artis}`;
}

/** `a.b.c` → `a.b.(c+1)` (Y8-6 kartı L8: sanal makinedeki güncelleme senaryosunun ikinci kurucusu). */
export function sonrakiSurum(surum: string): string {
  return yamaArtir(surum, 1);
}

// --- deneme kurucuları (Y8-10 kartı A1 – A3; yalnız sanal makine senaryoları içindir) -----------------------------------

export type DenemeTuru = 'goclu' | 'bozuk' | 'yavas';
export const DENEME_TURLERI: readonly DenemeTuru[] = Object.freeze(['goclu', 'bozuk', 'yavas']);

const DENEME_YAMA_ARTISI: Readonly<Record<DenemeTuru, number>> = Object.freeze({ goclu: 3, bozuk: 2, yavas: 1 });

/** Türün kurucusuna eklenen migration'lar (arac/deneme-goc/ içindeki adlar, damga sırasıyla). */
export const DENEME_GOCLERI: Readonly<Record<DenemeTuru, readonly string[]>> = Object.freeze({
  goclu: ['99990101000001_deneme_bir.sql', '99990101000002_deneme_iki.sql', '99990101000003_deneme_uc.sql'],
  bozuk: ['99990101000001_deneme_bir.sql', '99990101000004_deneme_bozuk.sql'],
  yavas: ['99990101000005_deneme_yavas.sql'],
});

/** Yama sayısına goclu 3, bozuk 2, yavas 1 ekler. */
export function denemeSurumu(surum: string, tur: DenemeTuru): string {
  return yamaArtir(surum, DENEME_YAMA_ARTISI[tur]);
}

/** Türün yazdığı yollar, apps/desktop'a göre. `.bin/kaynak/` altında DEĞİLDİR (L-3): `npm run paket` orayı paketler. */
export function denemeYollari(tur: DenemeTuru): { goc: string; ayar: string; cikti: string } {
  const kaynak = `.bin/kaynak-deneme/${tur}`;
  return { goc: `${kaynak}/goc`, ayar: `${kaynak}/electron-builder.yml`, cikti: `.bin/paket-${tur}` };
}

const AYAR_GOC_SATIRI = /^([ \t]*- from: )\.bin\/kaynak\/goc[ \t]*$/gm;

/** electron-builder.yml metni; yalnız göç klasörünün kaynağı türün klasörüne çevrilir. */
export function denemeAyari(yml: string, tur: DenemeTuru): string {
  if ((yml.match(AYAR_GOC_SATIRI) ?? []).length !== 1) throw new Error('ayar-goc-satiri');
  return yml.replace(AYAR_GOC_SATIRI, `$1${denemeYollari(tur).goc}`);
}

/**
 * Klasör bazlı PE taraması (G5): taranan klasör, taranan dosya deseni ve içe aktarılan adların çözüleceği klasörler.
 * postgresql\lib altındaki uzantı DLL'leri postgres.exe'yi ve bin altındaki kitaplıkları ister.
 */
export const TARAMA_KLASORLERI: ReadonlyArray<{ klasor: string; taranan: RegExp; cozum: readonly string[] }> = Object.freeze([
  { klasor: 'postgresql/bin', taranan: /\.(exe|dll)$/i, cozum: ['postgresql/bin'] },
  { klasor: 'postgresql/lib', taranan: /\.dll$/i, cozum: ['postgresql/lib', 'postgresql/bin'] },
  { klasor: 'postgrest', taranan: /\.(exe|dll)$/i, cozum: ['postgrest'] },
  { klasor: 'nobetci', taranan: /\.exe$/i, cozum: ['nobetci'] },
]);

// --- yerleşim ---------------------------------------------------------------------------------------------------------

export interface YerlesimSatiri {
  ad: string; // paket kaynağındaki (ve kurulu üründe resources altındaki) klasör adı
  kaynak: string; // geliştirme bilgisayarındaki kaynak klasör
}

// yollariCoz yalnız hesap yapar; bu iki ortam yalnız onun zorunlu girdisidir, diske dokunulmaz.
const SAHTE_PAKET_KOKU = path.win32.join('C:\\', 'paket-koku', 'resources');
const SAHTE_ORTAM_PAKETLI: NodeJS.ProcessEnv = { ProgramData: 'C:\\ProgramData' };
const SAHTE_ORTAM_PAKETSIZ: NodeJS.ProcessEnv = { ILKADIM_VERI: 'C:\\yerlesim-hesabi' };

const KAYNAK_ALANLARI: ReadonlyArray<(y: Yollar) => string> = [
  (y) => y.pgKoku,
  (y) => path.dirname(y.postgrestExe),
  (y) => y.taklitDizini,
  (y) => y.gocDizini,
  (y) => y.webDizini,
  (y) => path.dirname(y.nobetciExe),
];

function kokaGoreAd(kok: string, yol: string): string {
  const goreli = path.relative(kok, yol);
  if (goreli === '' || goreli.startsWith('..') || path.isAbsolute(goreli) || goreli.includes(path.sep)) {
    throw new Error(`paketli yerleşimde kaynak kökünün doğrudan altında olmayan yol: ${goreli}`);
  }
  return goreli;
}

/** Paket kaynağının altı klasörü, ada göre sıralı. `masaustuKoku`: apps/desktop klasörü. */
export function yerlesimTablosu(masaustuKoku: string): YerlesimSatiri[] {
  const paketli = yollariCoz({ paketli: true, kaynakKoku: SAHTE_PAKET_KOKU, ortam: SAHTE_ORTAM_PAKETLI });
  const paketsiz = yollariCoz({ paketli: false, kaynakKoku: masaustuKoku, ortam: SAHTE_ORTAM_PAKETSIZ });
  return KAYNAK_ALANLARI.map((alan) => ({ ad: kokaGoreAd(SAHTE_PAKET_KOKU, alan(paketli)), kaynak: alan(paketsiz) })).sort(
    (a, b) => (a.ad < b.ad ? -1 : a.ad > b.ad ? 1 : 0),
  );
}

// --- PE ---------------------------------------------------------------------------------------------------------------

function bozuk(ad: string, neden: string): Error {
  return new Error(`PE biçimi bozuk (${ad}): ${neden}`);
}

/** PE32 ve PE32+ içe aktarma (veri dizini 1) ve gecikmeli içe aktarma (veri dizini 13) DLL adları, dosyadaki yazımla. */
export function peIceAktarmalari(tampon: Buffer, ad: string): string[] {
  try {
    if (tampon.length < 64 || tampon.readUInt16LE(0) !== 0x5a4d) throw bozuk(ad, 'MZ imzası yok');
    const pe = tampon.readUInt32LE(0x3c);
    if (pe + 24 > tampon.length || tampon.readUInt32LE(pe) !== 0x00004550) throw bozuk(ad, 'PE imzası yok');
    const bolumSayisi = tampon.readUInt16LE(pe + 6);
    const secenekBoyutu = tampon.readUInt16LE(pe + 20);
    const secenek = pe + 24;
    if (secenek + secenekBoyutu > tampon.length) throw bozuk(ad, 'isteğe bağlı başlık dosya dışında');
    const sihir = tampon.readUInt16LE(secenek);
    if (sihir !== 0x10b && sihir !== 0x20b) throw bozuk(ad, 'isteğe bağlı başlık tanınmadı');
    const arti = sihir === 0x20b;
    const dizinSayisi = tampon.readUInt32LE(secenek + (arti ? 108 : 92));
    const dizinKonumu = secenek + (arti ? 112 : 96);
    const bolumKonumu = secenek + secenekBoyutu;
    if (bolumKonumu + bolumSayisi * 40 > tampon.length) throw bozuk(ad, 'bölüm tablosu dosya dışında');
    const bolumler = Array.from({ length: bolumSayisi }, (_, i) => {
      const o = bolumKonumu + i * 40;
      return {
        sanalBoyut: tampon.readUInt32LE(o + 8),
        sanalAdres: tampon.readUInt32LE(o + 12),
        hamBoyut: tampon.readUInt32LE(o + 16),
        hamKonum: tampon.readUInt32LE(o + 20),
      };
    });
    const ofset = (rva: number): number | null => {
      for (const b of bolumler) {
        const fark = rva - b.sanalAdres;
        if (fark >= 0 && fark < Math.max(b.sanalBoyut, b.hamBoyut)) {
          return fark < b.hamBoyut && b.hamKonum + fark < tampon.length ? b.hamKonum + fark : null;
        }
      }
      return null;
    };
    const adOku = (rva: number): string => {
      const bas = ofset(rva);
      if (bas === null) throw bozuk(ad, 'DLL adı dosya dışında');
      let son = bas;
      while (son < tampon.length && tampon[son] !== 0 && son - bas < 256) son += 1;
      if (son >= tampon.length || tampon[son] !== 0) throw bozuk(ad, 'DLL adı sonlanmıyor');
      return tampon.toString('latin1', bas, son);
    };
    const adlar: string[] = [];
    // [veri dizini, tanımlayıcı boyutu, ad alanının tanımlayıcı içindeki yeri]
    for (const [sira, boyut, adAlani] of [
      [1, 20, 12],
      [13, 32, 4],
    ] as const) {
      if (sira >= dizinSayisi) continue;
      const rva = tampon.readUInt32LE(dizinKonumu + sira * 8);
      if (rva === 0) continue;
      let konum = ofset(rva);
      if (konum === null) throw bozuk(ad, 'içe aktarma tablosu dosya dışında');
      for (;;) {
        if (konum + boyut > tampon.length) throw bozuk(ad, 'içe aktarma tablosu sonlanmıyor');
        const adRva = tampon.readUInt32LE(konum + adAlani);
        if (adRva === 0) break;
        adlar.push(adOku(adRva));
        konum += boyut;
      }
    }
    return adlar;
  } catch (hata) {
    if (hata instanceof RangeError) throw bozuk(ad, hata.message);
    throw hata;
  }
}

// Windows 11'in kendi sağladığı DLL'ler (gövde, küçük harf); api-ms-win-crt-* ve api-ms-win-core-* ön ekleri ile
// winspool.drv ayrıca kabul edilir. Liste denemeden taşındı (paket-hazirla.mjs, WINDOWS_KUTU_ICI_DLL).
const WINDOWS_DLL: ReadonlySet<string> = new Set([
  'kernel32',
  'kernelbase',
  'user32',
  'gdi32',
  'advapi32',
  'ws2_32',
  'shell32',
  'ole32',
  'oleaut32',
  'secur32',
  'crypt32',
  'wldap32',
  'netapi32',
  'userenv',
  'bcrypt',
  'ncrypt',
  'iphlpapi',
  'dbghelp',
  'version',
  'shlwapi',
  'rpcrt4',
  'winmm',
  'psapi',
  'imm32',
  'dnsapi',
  'wsock32',
  'mswsock',
  'ntdll',
  'msvcrt',
  'ucrtbase',
  'setupapi',
  'cfgmgr32',
  'wintrust',
  'comctl32',
  'powrprof',
  'pdh',
  'mpr',
  'cabinet',
  'normaliz',
  'wtsapi32',
  'winhttp',
  'wininet',
  'urlmon',
  'dwmapi',
  'uxtheme',
  'comdlg32',
  'oleacc',
  'propsys',
]);

export function windowsKutuIciMi(ad: string): boolean {
  const kucuk = ad.toLowerCase();
  if (kucuk === 'winspool.drv') return true;
  if (!kucuk.endsWith('.dll')) return false;
  const govde = kucuk.slice(0, -4);
  return WINDOWS_DLL.has(govde) || govde.startsWith('api-ms-win-crt-') || govde.startsWith('api-ms-win-core-');
}

/**
 * `baslangic` ikilisinin `klasordekiler` (küçük harf adlar) içinden geçişli olarak istediği dosyalar, başlangıç dahil,
 * küçük harfle ve sıralı. Klasörde olmayan adlar izlenmez (onları disBagimliliklar yakalar).
 */
export function dllKapanisi(girdi: {
  baslangic: string;
  klasordekiler: ReadonlySet<string>;
  iceAktarmalar: (ad: string) => readonly string[];
}): string[] {
  const bulunan = new Set<string>([girdi.baslangic.toLowerCase()]);
  const kuyruk = [...bulunan];
  while (kuyruk.length > 0) {
    const ad = kuyruk.shift() as string;
    for (const istenen of girdi.iceAktarmalar(ad)) {
      const kucuk = istenen.toLowerCase();
      if (girdi.klasordekiler.has(kucuk) && !bulunan.has(kucuk)) {
        bulunan.add(kucuk);
        kuyruk.push(kucuk);
      }
    }
  }
  return [...bulunan].sort();
}

/**
 * Her isteğin adlarından kendi çözüm kümesinde (küçük harf) ya da Windows'ta olmayanlar: ad (küçük harf) → isteyen
 * dosyalar (sıralı). Hepsi çözülürse boş nesne.
 */
export function disBagimliliklar(
  istekler: ReadonlyArray<{ dosya: string; adlar: readonly string[]; cozum: ReadonlySet<string> }>,
): Record<string, string[]> {
  const isteyen = new Map<string, Set<string>>();
  for (const { dosya, adlar, cozum } of istekler) {
    for (const ad of adlar) {
      const kucuk = ad.toLowerCase();
      if (cozum.has(kucuk) || windowsKutuIciMi(kucuk)) continue;
      const kume = isteyen.get(kucuk) ?? new Set<string>();
      kume.add(dosya);
      isteyen.set(kucuk, kume);
    }
  }
  return Object.fromEntries([...isteyen.keys()].sort().map((ad) => [ad, [...(isteyen.get(ad) ?? [])].sort()]));
}
