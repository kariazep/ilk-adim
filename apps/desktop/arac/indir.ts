// İkili indirme aracı (npm run indir; Y6-1 kartı Arayüz 3 — deneme aracından taşındı).
//
// 1. arac/surumler.json'daki her arşivi .bin/indirme/ altına indirir; önbellekteki arşivin özeti ve
//    boyutu tutuyorsa yeniden indirmez. Açılmış klasördeki .surum işareti eşleşiyorsa kaydı hiç ellemez
//    (veritabanı bu klasörden çalışırken silinmesin diye; kart G4).
// 2. SHA-256 + boyut + (varsa) resmî .sha256 dosyasıyla doğrular; uyuşmazlıkta arşivi siler ve durur.
// 3. Windows'un yerleşik bsdtar'ı (System32\tar.exe) ile açar; Git Bash'teki GNU tar zip açmaz.
// 4. theseus bin/ altındaki DLL'leri PostgREST klasörüne kopyalar; iki ikilinin dumanını koşar.
// 5. Electron ikilisi yoksa paketin install.js'ini .bin/electron-onbellek önbelleğiyle koşar (kart G5).
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as bekle } from 'node:timers/promises';

export interface IndirmeKaydi {
  ad: 'theseus-postgresql' | 'postgrest';
  surum: string;
  url: string;
  ozetUrl: string | null;
  beklenenSha256: string;
  boyutBayt: number;
  hedef: string;
}

const KOK = path.resolve(import.meta.dirname, '..');
const BIN_KLASORU = path.join(KOK, '.bin');
const INDIRME_KLASORU = path.join(BIN_KLASORU, 'indirme');
const ELECTRON_ONBELLEK = path.join(BIN_KLASORU, 'electron-onbellek');
const PG_KLASORU = path.join(BIN_KLASORU, 'postgresql');
const POSTGREST_KLASORU = path.join(BIN_KLASORU, 'postgrest');
const ELECTRON_PAKETI = path.join(KOK, 'node_modules', 'electron');

const ADLAR = ['theseus-postgresql', 'postgrest'] as const;
const HEDEFLER = ['.bin/postgresql', '.bin/postgrest'];
// Açma hedefinin asla olamayacağı .bin alt klasörleri.
const KORUNAN_KLASORLER = ['indirme', 'electron-onbellek'];
const OZET_DESENI = /^[0-9a-f]{64}$/;

// Arşivin nasıl açılacağı ve açılınca hangi dosyanın bulunması gerektiği.
const ACMA_KURALLARI: Record<IndirmeKaydi['ad'], { kokKlasoruAt: boolean; beklenenDosya: string }> = {
  'theseus-postgresql': { kokKlasoruAt: true, beklenenDosya: path.join('bin', 'postgres.exe') },
  postgrest: { kokKlasoruAt: false, beklenenDosya: 'postgrest.exe' },
};

const INDIRME_ZAMAN_ASIMI_MS = 20 * 60 * 1000;
const ACMA_ZAMAN_ASIMI_MS = 600000;
const DUMAN_ZAMAN_ASIMI_MS = 20000;
const EN_COK_YENIDEN_DENEME = 10;
const YENIDEN_DENEME_ARASI_MS = 500;
const TAR_CIKTI_SINIRI = 64 * 1024 * 1024;

/** surumler.json içeriğini denetler; kusurlu alanın adını taşıyan hata fırlatır. */
export function surumleriDogrula(veri: unknown): IndirmeKaydi[] {
  const liste = (veri as { indirmeler?: unknown } | null)?.indirmeler;
  if (!Array.isArray(liste)) throw new Error('surumler.json: indirmeler dizisi yok');
  const kayitlar = liste.map((ham: unknown, i: number): IndirmeKaydi => {
    const k = (ham ?? {}) as Record<string, unknown>;
    const yer = `surumler.json kayıt ${i + 1}`;
    if (!ADLAR.includes(k.ad as IndirmeKaydi['ad'])) throw new Error(`${yer}: ad geçersiz`);
    if (typeof k.surum !== 'string' || k.surum === '') throw new Error(`${yer}: surum geçersiz`);
    if (typeof k.url !== 'string' || !k.url.startsWith('https://github.com/')) {
      throw new Error(`${yer}: url https://github.com/ ile başlamalı`);
    }
    if (k.ozetUrl !== null && (typeof k.ozetUrl !== 'string' || !k.ozetUrl.startsWith('https://github.com/'))) {
      throw new Error(`${yer}: ozetUrl null ya da https://github.com/ ile başlamalı`);
    }
    if (typeof k.beklenenSha256 !== 'string' || !OZET_DESENI.test(k.beklenenSha256)) {
      throw new Error(`${yer}: beklenenSha256 64 haneli küçük harfli onaltılık olmalı`);
    }
    if (typeof k.boyutBayt !== 'number' || !Number.isInteger(k.boyutBayt) || k.boyutBayt <= 0) {
      throw new Error(`${yer}: boyutBayt pozitif tam sayı olmalı`);
    }
    if (typeof k.hedef !== 'string' || !HEDEFLER.includes(k.hedef)) {
      throw new Error(`${yer}: hedef ${HEDEFLER.join(' ya da ')} olmalı`);
    }
    return {
      ad: k.ad as IndirmeKaydi['ad'],
      surum: k.surum,
      url: k.url,
      ozetUrl: k.ozetUrl as string | null,
      beklenenSha256: k.beklenenSha256,
      boyutBayt: k.boyutBayt,
      hedef: k.hedef,
    };
  });
  const adlar = kayitlar.map((k) => k.ad).sort();
  if (adlar.length !== ADLAR.length || adlar.some((ad, i) => ad !== [...ADLAR].sort()[i])) {
    throw new Error(`surumler.json: her ad tam bir kez yer almalı (${ADLAR.join(', ')})`);
  }
  return kayitlar;
}

/** Resmî .sha256 dosyası: ilk sütun 64 haneli özet, ikinci sütun (isteğe bağlı `*` önekli) dosya adı. */
export function ozetDosyasiniOku(metin: string, zipAdi: string): string {
  const bomsuz = metin.charCodeAt(0) === 0xfeff ? metin.slice(1) : metin;
  const satir = bomsuz.split(/\r?\n/).find((s) => s.trim() !== '');
  if (!satir) throw new Error('Özet dosyası boş');
  const [ozet, dosyaAdi] = satir.trim().split(/\s+/);
  if (!/^[0-9a-f]{64}$/i.test(ozet)) throw new Error('Özet dosyasının ilk sütunu 64 haneli onaltılık özet değil');
  const ad = (dosyaAdi ?? '').replace(/^\*/, '');
  if (ad !== '' && ad !== zipAdi) throw new Error(`Özet dosyası başka bir dosyaya ait: ${ad} (beklenen ${zipAdi})`);
  return ozet.toLowerCase();
}

/** Ölçülen özet, resmî özet ve surumler.json değerleri arasındaki uyuşmazlıklar. */
export function dogrulamaSorunlari(
  kayit: IndirmeKaydi,
  olculen: { sha256: string; boyut: number },
  resmiOzet: string | null,
): string[] {
  const sorunlar: string[] = [];
  if (resmiOzet !== null && resmiOzet !== olculen.sha256) {
    sorunlar.push(`resmî .sha256 (${resmiOzet}) ölçülen özetle (${olculen.sha256}) uyuşmuyor`);
  }
  if (kayit.beklenenSha256 !== olculen.sha256) {
    sorunlar.push(`surumler.json'daki özet (${kayit.beklenenSha256}) ölçülen özetle (${olculen.sha256}) uyuşmuyor`);
  }
  if (kayit.boyutBayt !== olculen.boyut) {
    sorunlar.push(`boyut ${olculen.boyut} bayt, surumler.json'da ${kayit.boyutBayt} bayt`);
  }
  return sorunlar;
}

/** Açma hedefi .bin altında olmalı; .bin'in kendisi, indirme ve Electron önbelleği asla boşaltılmaz. */
export function hedefGuvenliMi(binKlasoru: string, hedef: string): void {
  const bagil = path.relative(binKlasoru, hedef);
  const ilkParca = bagil.split(path.sep)[0];
  if (bagil === '' || bagil.startsWith('..') || path.isAbsolute(bagil) || KORUNAN_KLASORLER.includes(ilkParca)) {
    throw new Error(`Güvenli olmayan açma hedefi: ${hedef}`);
  }
}

export function sha256Hesapla(dosya: string): Promise<string> {
  return new Promise((coz, reddet) => {
    const ozet = createHash('sha256');
    const akis = fs.createReadStream(dosya);
    akis.on('error', reddet);
    akis.on('data', (parca) => ozet.update(parca));
    akis.on('end', () => coz(ozet.digest('hex')));
  });
}

// Defender yeni inen dosyayı taramak için kısa süre kilitleyebilir (EBUSY, EPERM).
async function yenidenDene<T>(is: () => T | Promise<T>): Promise<T> {
  for (let yeniden = 0; ; yeniden += 1) {
    try {
      return await is();
    } catch (hata) {
      const kod = (hata as NodeJS.ErrnoException).code;
      if ((kod !== 'EBUSY' && kod !== 'EPERM') || yeniden >= EN_COK_YENIDEN_DENEME) throw hata;
      await bekle(YENIDEN_DENEME_ARASI_MS);
    }
  }
}

// İçeriği <hedef>.part dosyasına akıtır, bitince yeniden adlandırır.
async function dosyaIndir(url: string, hedef: string): Promise<void> {
  const gecici = `${hedef}.part`;
  fs.mkdirSync(path.dirname(hedef), { recursive: true });
  try {
    const yanit = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(INDIRME_ZAMAN_ASIMI_MS) });
    if (!yanit.ok || !yanit.body) throw new Error(`İndirme başarısız: HTTP ${yanit.status} (${url})`);
    await pipeline(Readable.fromWeb(yanit.body), fs.createWriteStream(gecici));
    await yenidenDene(() => fs.renameSync(gecici, hedef));
  } catch (hata) {
    fs.rmSync(gecici, { force: true });
    throw hata;
  }
}

// PATH'te sistemdeki başka PostgreSQL kurulumlarının DLL'lerini görmemek için yalnız Windows sistem
// klasörleri bırakılır. Git Bash 'PATH', cmd ve PowerShell 'Path' yazar; büyük harfe çevrilince PATH
// olan her anahtar silinir.
function kisitliOrtam(sistemKoku: string): NodeJS.ProcessEnv {
  const ortam = { ...process.env };
  for (const anahtar of Object.keys(ortam)) {
    if (anahtar.toUpperCase() === 'PATH') delete ortam[anahtar];
  }
  ortam.PATH = [path.join(sistemKoku, 'System32'), sistemKoku, path.join(sistemKoku, 'System32', 'Wbem')].join(';');
  return ortam;
}

function tarKos(tar: string, argumanlar: string[]): string {
  return execFileSync(tar, argumanlar, {
    encoding: 'utf8',
    timeout: ACMA_ZAMAN_ASIMI_MS,
    windowsHide: true,
    maxBuffer: TAR_CIKTI_SINIRI,
  });
}

// Kök klasörü atılacak arşivdeki tüm girdiler tek bir kök klasörün altında olmalı.
function tekKokuDogrula(tar: string, zip: string): void {
  const girdiler = tarKos(tar, ['-tf', zip]).split(/\r?\n/).filter((s) => s !== '');
  const kokler = new Set(girdiler.map((s) => (s.includes('/') ? s.slice(0, s.indexOf('/')) : null)));
  if (girdiler.length === 0 || kokler.size !== 1 || kokler.has(null)) {
    throw new Error(`Arşivdeki ${girdiler.length} girdi tek bir kök klasörü paylaşmıyor`);
  }
}

function arsivAc(tar: string, kayit: IndirmeKaydi, zip: string, hedef: string): void {
  const kural = ACMA_KURALLARI[kayit.ad];
  if (kural.kokKlasoruAt) tekKokuDogrula(tar, zip);
  fs.rmSync(hedef, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  fs.mkdirSync(hedef, { recursive: true });
  console.log(`  açılıyor: ${kayit.hedef}`);
  tarKos(tar, ['-x', ...(kural.kokKlasoruAt ? ['--strip-components=1'] : []), '-f', zip, '-C', hedef]);
  if (!fs.existsSync(path.join(hedef, kural.beklenenDosya))) {
    throw new Error(`Arşiv açıldı ama ${kural.beklenenDosya} yok (${kayit.hedef})`);
  }
}

/** Kaydı gerekirse indirir, doğrular ve açar. Bu koşuda açıldıysa true döner. */
async function kaydiIsle(tar: string, kayit: IndirmeKaydi): Promise<boolean> {
  const hedef = path.resolve(KOK, kayit.hedef);
  hedefGuvenliMi(BIN_KLASORU, hedef);
  const isaretDosyasi = path.join(hedef, '.surum');
  const isaret = `${kayit.surum} ${kayit.beklenenSha256}`;
  console.log(`[${kayit.ad}] ${kayit.surum}`);
  if (
    fs.existsSync(isaretDosyasi) &&
    fs.readFileSync(isaretDosyasi, 'utf8').trim() === isaret &&
    fs.existsSync(path.join(hedef, ACMA_KURALLARI[kayit.ad].beklenenDosya))
  ) {
    console.log('  işaret eşleşiyor; yeniden açılmadı');
    return false;
  }

  const zipAdi = kayit.url.split('/').pop() as string;
  const zip = path.join(INDIRME_KLASORU, zipAdi);
  let olculen: { sha256: string; boyut: number } | null = null;
  if (fs.existsSync(zip)) {
    const onbellek = { sha256: await yenidenDene(() => sha256Hesapla(zip)), boyut: fs.statSync(zip).size };
    if (onbellek.sha256 === kayit.beklenenSha256 && onbellek.boyut === kayit.boyutBayt) olculen = onbellek;
    else console.log('  önbellekteki arşiv tutmuyor; yeniden indirilecek');
  }
  if (olculen === null) {
    console.log(`  indiriliyor: ${kayit.url}`);
    await dosyaIndir(kayit.url, zip);
    olculen = { sha256: await yenidenDene(() => sha256Hesapla(zip)), boyut: fs.statSync(zip).size };
  }

  let resmiOzet: string | null = null;
  if (kayit.ozetUrl !== null) {
    const ozetDosyasi = path.join(INDIRME_KLASORU, kayit.ozetUrl.split('/').pop() as string);
    if (!fs.existsSync(ozetDosyasi)) await dosyaIndir(kayit.ozetUrl, ozetDosyasi);
    resmiOzet = ozetDosyasiniOku(fs.readFileSync(ozetDosyasi, 'utf8'), zipAdi);
  }

  const sorunlar = dogrulamaSorunlari(kayit, olculen, resmiOzet);
  if (sorunlar.length > 0) {
    fs.rmSync(zip, { force: true });
    throw new Error(`Doğrulama başarısız (${kayit.ad}); arşiv silindi: ${sorunlar.join('; ')}`);
  }
  console.log(`  doğrulandı: ${olculen.boyut} bayt, sha256=${olculen.sha256}`);

  arsivAc(tar, kayit, zip, hedef);
  fs.writeFileSync(isaretDosyasi, `${isaret}\n`, 'utf8');
  return true;
}

// theseus bin/ altındaki DOĞRUDAN *.dll dosyalarını PostgREST klasörüne kopyalar (bin/DLLs/ hariç).
async function dllKopyala(): Promise<number> {
  const kaynak = path.join(PG_KLASORU, 'bin');
  const adlar = fs
    .readdirSync(kaynak, { withFileTypes: true })
    .filter((girdi) => girdi.isFile() && girdi.name.toLowerCase().endsWith('.dll'))
    .map((girdi) => girdi.name);
  for (const ad of adlar) {
    await yenidenDene(() => fs.copyFileSync(path.join(kaynak, ad), path.join(POSTGREST_KLASORU, ad)));
  }
  return adlar.length;
}

// Eksik DLL hatası konsola değil iletişim kutusuna yazılır ve süreci askıda bırakır; zaman aşımı yakalar.
function dumanKos(sistemKoku: string, exe: string, argumanlar: string[]): string {
  const sonuc = spawnSync(exe, argumanlar, {
    cwd: path.dirname(exe),
    encoding: 'utf8',
    timeout: DUMAN_ZAMAN_ASIMI_MS,
    windowsHide: true,
    env: kisitliOrtam(sistemKoku),
  });
  if (sonuc.error || sonuc.status !== 0) {
    const neden = sonuc.error ? String((sonuc.error as NodeJS.ErrnoException).code ?? sonuc.error.message) : `çıkış ${sonuc.status}`;
    throw new Error(`${path.basename(exe)} ${argumanlar.join(' ')} başarısız: ${neden}`);
  }
  return `${sonuc.stdout ?? ''}${sonuc.stderr ?? ''}`;
}

// node_modules/electron/dist/electron.exe yoksa paketin install.js'i önbellekle koşar (kart G5).
function electronHazirla(): string {
  const surum = (JSON.parse(fs.readFileSync(path.join(ELECTRON_PAKETI, 'package.json'), 'utf8')) as { version: string })
    .version;
  const exe = path.join(ELECTRON_PAKETI, 'dist', 'electron.exe');
  if (!fs.existsSync(exe)) {
    console.log(`[electron] ${surum} ikilisi kuruluyor (önbellek .bin/electron-onbellek)`);
    const sonuc = spawnSync(process.execPath, [path.join(ELECTRON_PAKETI, 'install.js')], {
      cwd: ELECTRON_PAKETI,
      stdio: 'inherit',
      env: { ...process.env, electron_config_cache: ELECTRON_ONBELLEK },
    });
    if (sonuc.status !== 0 || !fs.existsSync(exe)) throw new Error(`Electron ikilisi kurulamadı (çıkış ${sonuc.status})`);
  }
  return surum;
}

async function main(): Promise<void> {
  const sistemKoku = process.env.SystemRoot;
  if (!sistemKoku) throw new Error('SystemRoot tanımsız: bu araç yalnız Windows için yazıldı');
  const tar = path.join(sistemKoku, 'System32', 'tar.exe');
  const kayitlar = surumleriDogrula(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'surumler.json'), 'utf8')));

  let acilan = false;
  for (const kayit of kayitlar) {
    if (await kaydiIsle(tar, kayit)) acilan = true;
  }
  if (acilan) console.log(`DLL kopyalandı: ${await dllKopyala()} dosya (.bin/postgresql/bin -> .bin/postgrest)`);

  const pg = kayitlar.find((k) => k.ad === 'theseus-postgresql') as IndirmeKaydi;
  const postgrest = kayitlar.find((k) => k.ad === 'postgrest') as IndirmeKaydi;
  const pgSurumu = dumanKos(sistemKoku, path.join(PG_KLASORU, 'bin', 'postgres.exe'), ['--version']).trim();
  const beklenen = pg.surum.split('.').slice(0, 2).join('.');
  if (!pgSurumu.includes(beklenen)) throw new Error(`postgres --version "${pgSurumu}" ${beklenen} taşımıyor`);
  console.log(`duman: ${pgSurumu}`);
  dumanKos(sistemKoku, path.join(POSTGREST_KLASORU, 'postgrest.exe'), ['--help']);
  console.log('duman: postgrest --help çıkış 0');

  const electronSurumu = electronHazirla();
  console.log(`INDIR_OK postgresql=${pg.surum} postgrest=${postgrest.surum} electron=${electronSurumu}`);
}

if (import.meta.main) {
  main().catch((hata: unknown) => {
    console.error(`INDIR_HATA ${hata instanceof Error ? hata.message : String(hata)}`);
    process.exitCode = 1;
  });
}
