// İndirme, SHA-256 doğrulama, açma ve ölçüm aracı (npm run indir).
//
// 1. arac/surumler.json'daki her arşivi .bin/indirme/ altına indirir; dosya
//    zaten varsa ve özeti ile boyutu tutuyorsa yeniden indirmez.
// 2. SHA-256 ve boyutu doğrular. Uyuşmazlıkta arşivi siler, çıkış kodu 1 olur.
// 3. Windows'un yerleşik bsdtar'ı (System32\tar.exe) ile .bin/ altına açar.
//    Git Bash'teki GNU tar zip açmaz, bu yüzden tam yol kullanılır.
// 4. theseus bin/ klasöründeki DLL'leri .bin/postgrest/ içine kopyalar ve
//    postgrest.exe --help dumanını koşar.
// 5. Ölçümleri olcum/d1.json dosyasına yazar.
//
// Sunucu çalışırken koşulmaz: açmadan önce hedef klasörler boşaltılır.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as bekle } from 'node:timers/promises';
import { olcumYaz } from './olcum.mjs';

const KOK = path.join(import.meta.dirname, '..');
const SURUMLER_DOSYASI = path.join(import.meta.dirname, 'surumler.json');
const BIN_KLASORU = path.join(KOK, '.bin');
const INDIRME_KLASORU = path.join(BIN_KLASORU, 'indirme');
const PG_KLASORU = path.join(BIN_KLASORU, 'postgresql');
const POSTGREST_KLASORU = path.join(BIN_KLASORU, 'postgrest');

// Açmadan önce boşaltılan hedeflerin asla girmeyeceği .bin alt klasörleri.
const KORUNAN_KLASORLER = ['indirme', 'electron-onbellek'];

// PostgREST'in ilk indirmede ölçülen özetinin kaynağı. Değişmez bir dizedir,
// bugünün tarihinden hesaplanmaz.
const ILK_INDIRME_KAYNAGI = 'ilk indirme 2026-11-09';

const INDIRME_ZAMAN_ASIMI_MS = 20 * 60 * 1000;
const ACMA_ZAMAN_ASIMI_MS = 600000;
const EN_COK_YENIDEN_DENEME = 10;
const YENIDEN_DENEME_ARASI_MS = 500;
const TAR_CIKTI_SINIRI = 64 * 1024 * 1024;

// Arşivin nasıl açılacağı ve açılınca hangi dosyanın bulunması gerektiği.
const ACMA_KURALLARI = {
  'theseus-postgresql': { kokKlasoruAt: true, beklenenDosya: path.join('bin', 'postgres.exe') },
  postgrest: { kokKlasoruAt: false, beklenenDosya: 'postgrest.exe' },
};

const SISTEM_KOKU = process.env.SystemRoot;
const TAR = SISTEM_KOKU ? path.join(SISTEM_KOKU, 'System32', 'tar.exe') : null;

// PATH'te sistemdeki başka PostgreSQL kurulumlarının DLL'lerini görmemek için
// yalnız Windows sistem klasörleri bırakılır. Git Bash 'PATH', cmd ve PowerShell
// 'Path' yazar; ikisi birlikte kalırsa hangisinin geçerli olacağı belirsizdir,
// bu yüzden büyük harfe çevrilince PATH olan her anahtar silinir.
// SystemRoot, COMSPEC, TEMP gibi değişkenler korunur.
function kisitliOrtam() {
  const ortam = { ...process.env };
  for (const anahtar of Object.keys(ortam)) {
    if (anahtar.toUpperCase() === 'PATH') delete ortam[anahtar];
  }
  ortam.PATH = [
    path.join(SISTEM_KOKU, 'System32'),
    SISTEM_KOKU,
    path.join(SISTEM_KOKU, 'System32', 'Wbem'),
  ].join(';');
  return ortam;
}

// Defender yeni inen dosyayı taramak için kısa süre kilitleyebilir (EBUSY, EPERM).
async function yenidenDene(is) {
  for (let yeniden = 0; ; yeniden += 1) {
    try {
      return await is();
    } catch (hata) {
      const gecici = hata?.code === 'EBUSY' || hata?.code === 'EPERM';
      if (!gecici || yeniden >= EN_COK_YENIDEN_DENEME) throw hata;
      console.log(`  dosya kilitli (${hata.code}); ${yeniden + 1}. yeniden deneme`);
      await bekle(YENIDEN_DENEME_ARASI_MS);
    }
  }
}

function sha256Hesapla(dosya) {
  return new Promise((coz, reddet) => {
    const ozet = createHash('sha256');
    const akis = fs.createReadStream(dosya);
    akis.on('error', reddet);
    akis.on('data', (parca) => ozet.update(parca));
    akis.on('end', () => coz(ozet.digest('hex')));
  });
}

// İçeriği <hedef>.part dosyasına akıtır, bitince yeniden adlandırır.
async function dosyaIndir(url, hedef) {
  const gecici = `${hedef}.part`;
  fs.mkdirSync(path.dirname(hedef), { recursive: true });
  try {
    const yanit = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(INDIRME_ZAMAN_ASIMI_MS),
    });
    if (!yanit.ok) {
      throw new Error(`İndirme başarısız: HTTP ${yanit.status} ${yanit.statusText} (${url})`);
    }
    if (!yanit.body) throw new Error(`Yanıtta gövde yok (${url})`);
    const toplam = Number(yanit.headers.get('content-length')) || 0;
    let alinan = 0;
    let yazilanYuzde = -1;
    const sayac = new Transform({
      transform(parca, _kodlama, bitti) {
        alinan += parca.length;
        if (toplam > 0) {
          const yuzde = Math.floor((alinan / toplam) * 4) * 25;
          if (yuzde !== yazilanYuzde) {
            yazilanYuzde = yuzde;
            console.log(`  ... %${yuzde} (${alinan} / ${toplam} bayt)`);
          }
        }
        bitti(null, parca);
      },
    });
    await pipeline(Readable.fromWeb(yanit.body), sayac, fs.createWriteStream(gecici));
    await yenidenDene(() => fs.renameSync(gecici, hedef));
  } catch (hata) {
    fs.rmSync(gecici, { force: true });
    throw hata;
  }
}

// Resmî .sha256 dosyası: ilk sütun 64 haneli özet, ikinci sütun dosya adı.
function ozetDosyasiniOku(dosya, zipAdi) {
  const metin = fs.readFileSync(dosya, 'utf8').replace(/^﻿/, '');
  const satir = metin.split(/\r?\n/).find((s) => s.trim() !== '');
  if (!satir) throw new Error(`Özet dosyası boş: ${dosya}`);
  const [ozet, dosyaAdi] = satir.trim().split(/\s+/);
  if (!/^[0-9a-f]{64}$/i.test(ozet)) {
    throw new Error(`Özet dosyasının ilk sütunu 64 haneli onaltılık özet değil: ${dosya}`);
  }
  const ad = (dosyaAdi ?? '').replace(/^\*/, '');
  if (ad !== '' && ad !== zipAdi) {
    throw new Error(`Özet dosyası başka bir dosyaya ait: ${ad} (beklenen ${zipAdi})`);
  }
  return ozet.toLowerCase();
}

// surumler.json yalnız değiştiyse yazılır; anahtar sırası korunur.
function surumleriKaydet(surumler, durum) {
  if (!durum.degisti) return;
  fs.writeFileSync(SURUMLER_DOSYASI, `${JSON.stringify(surumler, null, 2)}\n`, 'utf8');
  durum.degisti = false;
  console.log('  arac/surumler.json güncellendi');
}

// Açma hedefi .bin altında olmalı; indirme ve Electron önbelleği asla boşaltılmaz.
function hedefGuvenliMi(hedef) {
  const bagil = path.relative(BIN_KLASORU, hedef);
  const ilkParca = bagil.split(path.sep)[0];
  if (
    bagil === '' ||
    bagil.startsWith('..') ||
    path.isAbsolute(bagil) ||
    KORUNAN_KLASORLER.includes(ilkParca)
  ) {
    throw new Error(`Güvenli olmayan açma hedefi: ${hedef}`);
  }
}

// Arşivdeki tüm girdiler tek bir kök klasörün altında olmalı.
function tekKokuDogrula(zip) {
  const cikti = execFileSync(TAR, ['-tf', zip], {
    encoding: 'utf8',
    timeout: ACMA_ZAMAN_ASIMI_MS,
    windowsHide: true,
    maxBuffer: TAR_CIKTI_SINIRI,
  });
  const girdiler = cikti.split(/\r?\n/).filter((s) => s !== '');
  const kokler = new Set(girdiler.map((s) => (s.includes('/') ? s.slice(0, s.indexOf('/')) : null)));
  if (girdiler.length === 0 || kokler.size !== 1 || kokler.has(null)) {
    const ornek = [...kokler].slice(0, 5).join(', ');
    throw new Error(`Arşivdeki ${girdiler.length} girdi tek bir kök klasörü paylaşmıyor (kökler: ${ornek})`);
  }
  console.log(`  ${girdiler.length} girdi, tek kök klasör: ${[...kokler][0]}`);
}

function arsivAc(kayit, zip) {
  const kural = ACMA_KURALLARI[kayit.ad];
  if (!kural) throw new Error(`Açma kuralı tanımsız kayıt: ${kayit.ad}`);
  const hedef = path.resolve(KOK, kayit.hedef);
  hedefGuvenliMi(hedef);
  if (kural.kokKlasoruAt) tekKokuDogrula(zip);
  fs.rmSync(hedef, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  fs.mkdirSync(hedef, { recursive: true });
  const argumanlar = [
    '-x',
    ...(kural.kokKlasoruAt ? ['--strip-components=1'] : []),
    '-f',
    zip,
    '-C',
    hedef,
  ];
  console.log(`  açılıyor: ${hedef}`);
  execFileSync(TAR, argumanlar, {
    encoding: 'utf8',
    timeout: ACMA_ZAMAN_ASIMI_MS,
    windowsHide: true,
    maxBuffer: TAR_CIKTI_SINIRI,
  });
  const beklenen = path.join(hedef, kural.beklenenDosya);
  if (!fs.existsSync(beklenen)) throw new Error(`Arşiv açıldı ama ${beklenen} yok`);
}

// Bir kaydı indirir, doğrular ve açar. Ölçülen özet ve boyutu döndürür.
async function kaydiIsle(kayit, durum) {
  const zipAdi = kayit.url.split('/').pop();
  const zip = path.join(INDIRME_KLASORU, zipAdi);
  console.log(`[${kayit.ad}] ${zipAdi}`);

  let olculen = null;
  // Beklenen özet null iken mevcut dosyaya güvenilmez, yeniden indirilir.
  if (fs.existsSync(zip) && kayit.beklenenSha256 !== null) {
    const boyut = fs.statSync(zip).size;
    const sha256 = await yenidenDene(() => sha256Hesapla(zip));
    const boyutTamam = kayit.boyutBayt === null || boyut === kayit.boyutBayt;
    if (sha256 === kayit.beklenenSha256 && boyutTamam) {
      console.log(`  onbellekte: ${zipAdi} (${boyut} bayt), yeniden indirilmedi`);
      olculen = { sha256, boyut };
    }
  }
  if (olculen === null) {
    console.log(`  indiriliyor: ${kayit.url}`);
    await dosyaIndir(kayit.url, zip);
    const sha256 = await yenidenDene(() => sha256Hesapla(zip));
    olculen = { sha256, boyut: fs.statSync(zip).size };
    console.log(`  indirildi: ${olculen.boyut} bayt`);
  }

  let resmiOzet = null;
  if (kayit.ozetUrl) {
    const ozetDosyasi = path.join(INDIRME_KLASORU, kayit.ozetUrl.split('/').pop());
    if (!fs.existsSync(ozetDosyasi)) {
      console.log(`  özet dosyası indiriliyor: ${kayit.ozetUrl}`);
      await dosyaIndir(kayit.ozetUrl, ozetDosyasi);
    }
    resmiOzet = ozetDosyasiniOku(ozetDosyasi, zipAdi);
  }

  // Ölçülen, resmî .sha256 ve surumler.json'daki değer eşit olmalı.
  const sorunlar = [];
  if (resmiOzet !== null && resmiOzet !== olculen.sha256) {
    sorunlar.push(`resmi .sha256 (${resmiOzet}) ölçülen özetle (${olculen.sha256}) uyuşmuyor`);
  }
  if (kayit.beklenenSha256 !== null && kayit.beklenenSha256 !== olculen.sha256) {
    sorunlar.push(`surumler.json'daki özet (${kayit.beklenenSha256}) ölçülen özetle (${olculen.sha256}) uyuşmuyor`);
  }
  if (kayit.boyutBayt !== null && kayit.boyutBayt !== olculen.boyut) {
    sorunlar.push(`boyut ${olculen.boyut} bayt, surumler.json'da ${kayit.boyutBayt} bayt`);
  }
  if (sorunlar.length > 0) {
    fs.rmSync(zip, { force: true });
    throw new Error(`Doğrulama başarısız (${kayit.ad}); arşiv silindi:\n  - ${sorunlar.join('\n  - ')}`);
  }
  console.log(`  doğrulandı: sha256=${olculen.sha256}`);

  arsivAc(kayit, zip);

  if (kayit.beklenenSha256 === null) {
    kayit.beklenenSha256 = olculen.sha256;
    kayit.kaynak = ILK_INDIRME_KAYNAGI;
    durum.degisti = true;
  }
  if (kayit.boyutBayt === null) {
    kayit.boyutBayt = olculen.boyut;
    durum.degisti = true;
  }
  return olculen;
}

function dosyalariListele(klasor) {
  const dosyalar = [];
  const gez = (dizin) => {
    for (const girdi of fs.readdirSync(dizin, { withFileTypes: true })) {
      const tam = path.join(dizin, girdi.name);
      if (girdi.isDirectory()) gez(tam);
      else if (girdi.isFile()) dosyalar.push(tam);
    }
  };
  gez(klasor);
  return dosyalar;
}

function klasorBoyutu(klasor) {
  return dosyalariListele(klasor).reduce((toplam, dosya) => toplam + fs.statSync(dosya).size, 0);
}

// theseus bin/ altındaki DOĞRUDAN *.dll dosyalarının tamamını postgrest
// klasörüne kopyalar. bin/DLLs/ alt klasörü (Python'a ait kopyalar) hariçtir.
async function dllKopyala() {
  const kaynak = path.join(PG_KLASORU, 'bin');
  const adlar = fs
    .readdirSync(kaynak, { withFileTypes: true })
    .filter((girdi) => girdi.isFile() && girdi.name.toLowerCase().endsWith('.dll'))
    .map((girdi) => girdi.name)
    .sort();
  for (const ad of adlar) {
    await yenidenDene(() => fs.copyFileSync(path.join(kaynak, ad), path.join(POSTGREST_KLASORU, ad)));
  }
  return adlar;
}

// postgrest.exe --help, ek kurulum olmadan açılmalı. Eksik DLL hatası konsola
// değil iletişim kutusuna yazılır ve süreci askıda bırakır; zaman aşımı bunu yakalar.
function postgrestDumani() {
  const sonuc = spawnSync(path.join(POSTGREST_KLASORU, 'postgrest.exe'), ['--help'], {
    cwd: POSTGREST_KLASORU,
    encoding: 'utf8',
    timeout: 20000,
    windowsHide: true,
    env: kisitliOrtam(),
  });
  const zamanAsimi = sonuc.error?.code === 'ETIMEDOUT';
  const stdout = sonuc.stdout ?? '';
  const metin = stdout.trim() !== '' ? stdout : (sonuc.stderr ?? '');
  const ilkSatir =
    metin
      .split('\n')
      .map((satir) => satir.replace(/\r/g, ''))
      .find((satir) => satir.trim() !== '') ?? null;
  const kayit = { cikisKodu: sonuc.status, ilkSatir, zamanAsimi };
  if (zamanAsimi) kayit.not = 'eksik DLL iletişim kutusu şüphesi';
  const baslatmaHatasi = sonuc.error && !zamanAsimi ? sonuc.error : null;
  return { kayit, baslatmaHatasi };
}

// Açılmış theseus klasörünün sayısal özeti.
function postgresqlOlcumleri() {
  const binAdlari = fs
    .readdirSync(path.join(PG_KLASORU, 'bin'), { withFileTypes: true })
    .filter((girdi) => girdi.isFile())
    .map((girdi) => girdi.name);
  const kalip = /python|tcl|perl/i;
  const pythonTclPerl = dosyalariListele(PG_KLASORU).filter((dosya) =>
    kalip.test(path.relative(PG_KLASORU, dosya).split(path.sep).join('/')),
  );
  return {
    postgresqlBayt: klasorBoyutu(PG_KLASORU),
    binExeSayisi: binAdlari.filter((ad) => /\.exe$/i.test(ad)).length,
    binDllSayisi: binAdlari.filter((ad) => /\.dll$/i.test(ad)).length,
    pythonTclPerlDosyaSayisi: pythonTclPerl.length,
    icuVar: binAdlari.some((ad) => /^icuuc.*\.dll$/i.test(ad)),
  };
}

// Kurulu paket sürümleri: önce npm ls --json, olmazsa node_modules'daki package.json.
function npmSurumleri() {
  const adlar = ['electron', 'electron-builder', 'electron-updater'];
  let liste = null;
  const npmBetigi = process.env.npm_execpath;
  if (npmBetigi) {
    const sonuc = spawnSync(process.execPath, [npmBetigi, 'ls', '--json', '--depth=0'], {
      cwd: KOK,
      encoding: 'utf8',
      timeout: 120000,
      windowsHide: true,
    });
    try {
      liste = JSON.parse(sonuc.stdout);
    } catch {
      liste = null;
    }
  }
  const surumler = {};
  for (const ad of adlar) {
    let surum = liste?.dependencies?.[ad]?.version ?? null;
    if (surum === null) {
      const dosya = path.join(KOK, 'node_modules', ad, 'package.json');
      if (fs.existsSync(dosya)) surum = JSON.parse(fs.readFileSync(dosya, 'utf8')).version;
    }
    surumler[ad] = surum;
  }
  return surumler;
}

async function main() {
  if (!SISTEM_KOKU) throw new Error('SystemRoot tanımsız: bu araç yalnız Windows için yazıldı');
  const surumler = JSON.parse(fs.readFileSync(SURUMLER_DOSYASI, 'utf8'));
  const durum = { degisti: false };

  const indirmeler = [];
  for (const kayit of surumler.indirmeler) {
    const olculen = await kaydiIsle(kayit, durum);
    surumleriKaydet(surumler, durum);
    indirmeler.push({
      ad: kayit.ad,
      url: kayit.url,
      boyutBayt: olculen.boyut,
      sha256: olculen.sha256,
      sha256Kaynak: kayit.kaynak,
    });
  }

  const kopyalananDll = await dllKopyala();
  console.log(`DLL kopyalandı: ${kopyalananDll.length} dosya (.bin/postgresql/bin -> .bin/postgrest)`);

  const acilmis = {
    ...postgresqlOlcumleri(),
    postgrestBayt: klasorBoyutu(POSTGREST_KLASORU),
  };
  console.log(
    `açılmış: postgresql ${acilmis.postgresqlBayt} bayt, postgrest ${acilmis.postgrestBayt} bayt, ` +
      `bin: ${acilmis.binExeSayisi} exe / ${acilmis.binDllSayisi} dll, ` +
      `python/tcl/perl dosyası ${acilmis.pythonTclPerlDosyaSayisi}, icu ${acilmis.icuVar ? 'var' : 'yok'}`,
  );

  const { kayit: duman, baslatmaHatasi } = postgrestDumani();
  const postgrest = { ...duman, kopyalananDll };
  console.log(
    `postgrest --help: çıkış kodu ${duman.cikisKodu}, zaman aşımı ${duman.zamanAsimi}, ilk satır: ${duman.ilkSatir}`,
  );

  const npm = npmSurumleri();
  console.log(`npm sürümleri: ${JSON.stringify(npm)}`);

  olcumYaz({ indirmeler, acilmis, postgrest, npm });
  console.log('ölçümler olcum/d1.json dosyasına yazıldı');

  if (baslatmaHatasi) {
    throw new Error(`postgrest.exe başlatılamadı: ${baslatmaHatasi.code ?? baslatmaHatasi.message}`);
  }
}

main().catch((hata) => {
  console.error(`HATA: ${hata.message}`);
  if (hata.cause) console.error(`Neden: ${hata.cause.message ?? hata.cause}`);
  if (hata.stderr) console.error(String(hata.stderr));
  process.exitCode = 1;
});
