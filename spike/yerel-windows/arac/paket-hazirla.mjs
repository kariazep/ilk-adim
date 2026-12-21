// Kurulabilir deneme uygulamasının paket kaynağı ve NSIS kurulum derlemesi (D5a-B; VC++ çalışma zamanı adımı D5b-1; PostgREST
// klasörüne de DLL ve klasör bazlı PE taraması D5b-2).
//
//   node arac/paket-hazirla.mjs                            paket kaynağını (dist-kaynak/) baştan üretir
//   node arac/paket-hazirla.mjs vcruntime                  var olan dist-kaynak/ üzerinde YALNIZ VC++ DLL adımı + PE taraması (yinelenebilir)
//   node arac/paket-hazirla.mjs tarama                     var olan dist-kaynak/ üzerinde YALNIZ klasör bazlı PE taraması (kopya YOK, ölçüm YAZMAZ)
//   node arac/paket-hazirla.mjs derle                      electron-builder ile İMZASIZ NSIS kurucusunu (makine başına) üretir
//   node arac/paket-hazirla.mjs derle --kullanici-basina   aynısını KULLANICI BAŞINA kurucu için üretir (electron-builder.kullanici.yml)
//   node arac/paket-hazirla.mjs derle --dizin              yalnız win-unpacked üretir (--dir); ölçüm yazmaz, geliştirme yinelemesi içindir
//                                                          (--dizin ile --kullanici-basina birleşebilir; sıra serbesttir, başka bayrak kullanım hatasıdır)
//
// Varsayılan kip: dist-kaynak/ silinip yeniden kurulur:
//   pg/            .bin/postgresql, arac/kirpma-olc.mjs kurallarının BİREBİR kopyasıyla gruplanır (ilk eşleşen kazanır) ve
//                  YALNIZ koru grupları (cekirdek, uzantilar, share, lisans) kopyalanır. Sonuç olcum/d4-kirpma.json
//                  asgari bayt ve dosya sayısıyla karşılaştırılır (pg.esit).
//   postgrest/     .bin/postgrest-asgari (postgrest.exe + 3 DLL); vcruntime140.dll da buraya kopyalanır (K-YW-39, aşağıda)
//   sql/taklit/    00, 01, 03, 03b, 04, 05 (yer tutuculu, doldurulmamış); 02 (pg_cron taklidi) pg/share/extension içindedir
//   sql/migrations/ ve sql/seed.sql   supabase/ klasöründen olduğu gibi (satır sonlarına dokunulmaz)
//   web/           apps/web/dist kopyası (yeniden ÜRETİLMEZ; yoksa hata)
//   lisans/        PostgreSQL lisans dosyaları + PostgREST notu
//   olcum-kipi.json  dashboard metinlerinden panel başlıkları (ölçüm kipinde panel tespiti)
//   pg/bin + postgrest + pg/VCRUNTIME-NOT.txt   VC++ çalışma zamanı (K-YW-37, K-YW-39): vcruntime140.dll, vcruntime140_1.dll ve msvcp140.dll
//                  pg/bin klasörüne, vcruntime140.dll ayrıca postgrest klasörüne (toplam 4 dosya, 2 klasör; VCRUNTIME_HEDEFLERI sırası
//                  kuraldır), Visual Studio Build Tools yeniden dağıtım (Redist) klasöründen uygulamanın yanına (app-local) kopyalanır;
//                  temiz bir Windows'ta VC++ kurulu olmadan da postgres.exe ve PostgREST açılsın diye. PostgREST kendi klasöründen (çalışma
//                  klasörü o klasör) kısıtlı PATH ile başlar; o klasördeki libpq.dll, libssl-3-x64.dll ve libcrypto-3-x64.dll VCRUNTIME140
//                  ister ve Windows'un DLL arama sırası pg/bin klasörünü görmez; bu yüzden DLL postgrest klasörüne de girer (uygulama kodu
//                  değişmez, PATH çözümü yok). Kaynak klasör ILKADIM_VCREDIST_DIZINI ortam değişkeniyle verilir
//                  (varsayılan: Build Tools 14.51.36231, x64, Microsoft.VC145.CRT klasörü). Windows'un sistem klasörü (System32)
//                  ASLA kaynak değildir; vc_redist çalıştırılmaz. Dosya sürümü PE sürüm kaynağından ÖLÇÜLÜR (klasör adından türetilmez).
//                  VCRUNTIME-NOT.txt iki klasörü ve dört dosyayı (klasör/ad ve bayt), kaynak klasörü, sürümü ve dağıtım notunu taşır;
//                  her koşuda yeniden yazılır.
//   PE taraması    KLASÖR BAZLIDIR (K-YW-39): pg/bin (exe + dll), pg/lib (dll), postgrest/postgrest.exe ve postgrest/*.dll dosyalarının içe
//                  aktarma (ve gecikmeli içe aktarma) tablolarındaki DLL adları okunur. Her ad, dosyanın KENDİ klasörünün çözüm kümesiyle ya
//                  da Windows kutu içi DLL'iyle çözülür: pg/bin dosyası yalnız pg/bin adlarını, pg/lib dosyası pg/lib ile pg/bin adlarını
//                  (uzantı DLL'leri postgres.exe ve pg/bin kitaplıklarını ister), postgrest dosyası YALNIZ postgrest klasörünün adlarını
//                  görür; paket geneli ad kümesi YOKTUR (ana makinede System32 DLL'leri kurulu olduğundan uygulama sınaması bu eksiği
//                  göstermez, ad tabanlı tarama da göstermezdi). Çözülmeyen her ad disBagimliliklar dizisine (küçük harf, sıralı) girer ve
//                  isteyen dosyalar disBagimlilikKimden nesnesine { ad: ['klasor/dosya', ...] } yazılır (dizi sıralı, dosya adı diskteki
//                  yazımla). Beklenen: ikisi de boş. Çözülmeyen her ad için son satırdan ÖNCE
//                  TARAMA_DIS <ad> <- <klasor/dosya>, <klasor/dosya>, ...  satırı yazılır (varsayılan kip, vcruntime ve tarama aynı satırı yazar).
// Çıktı olcum/d5-paket.json (pg, postgrest, sql, web, vcRuntime { kaynak, surum, dosyalar [{ ad, klasor, bayt }], bayt }, disBagimliliklar,
// disBagimlilikKimden, toplamBayt, sureMs) ve stdout'ta son satır
//   PAKET_OK pgMB=<n> postgrestMB=<n> sql=<taklit>/<migration>/<seed> webDosya=<n> vcRuntime=<n> disBagimlilik=<n>
// Çıkış kodu 0: tümü var, pg.esit, dört VC++ DLL dosyası pakette (iki klasör) ve disBagimlilik 0. MB = bayt / 1048576, bir ondalık,
// ondalık ayırıcı nokta. pg ve postgrest ölçümü (pg.esit dahil; postgrest.dosya 4 kalır) VC++ DLL adımından ÖNCE alınır; toplamBayt
// DLL'leri ve notu içerir.
//
// vcruntime kipi: dist-kaynak/ SİLİNMEZ; yalnız VC++ DLL adımı ve PE taraması koşar, olcum/d5-paket.json içinde yalnız vcRuntime,
// disBagimliliklar, disBagimlilikKimden ve toplamBayt güncellenir (pg, postgrest, sql, web, sureMs ve tarih dokunulmaz; olcumYaz düz
// nesneleri derin birleştirir, bu yüzden disBagimlilikKimden önce null yazılır ki dosyadaki eski anahtarlar kalmasın). Son satır
//   VCRUNTIME_OK dosya=<n> bayt=<n> disBagimlilik=<n>
// Çıkış kodu 0 ⇔ dosya=4 (VCRUNTIME_HEDEFLERI toplamı) ve disBagimlilik=0, aksi 1. Hata (kaynak klasör ya da DLL yok,
// dist-kaynak/pg/bin/postgres.exe ya da dist-kaynak/postgrest/postgrest.exe yok) PAKET_HATA ile çıkış 1; bayrak verilirse kullanım
// hatası (çıkış 2).
//
// tarama kipi: dist-kaynak/ üzerinde YALNIZ klasör bazlı PE taraması; kopya YAPMAZ, olcum/d5-paket.json dosyasına ve dist-kaynak/ içine
// YAZMAZ (kırmızı-önce ölçümü ve tanı için). Son satır
//   TARAMA_OK taranan=<n> disBagimlilik=<n>
// Çıkış kodu 0 ⇔ disBagimlilik=0, aksi 1. Ön koşul eksikse (klasör ya da postgrest.exe yok) PAKET_HATA ile çıkış 1; bayrak verilirse
// kullanım hatası (çıkış 2).
//
// derle kipi: spawn(process.execPath, [node_modules/electron-builder/cli.js, '--win', 'nsis', '--x64', '--publish', 'never'])
// (npx KULLANILMAZ); CSC_IDENTITY_AUTO_DISCOVERY=false (imza yok); çıktı <kök>/derleme-<sürüm>.log dosyasına gider.
// İki derleme hedefi vardır; kök, kurucu adı ve ölçüm alanı hedefe göre seçilir:
//   makine başına (varsayılan)   kök dist-kurulum/            IlkAdim-Kurulum-<sürüm>.exe                  ölçüm: derleme.*
//   --kullanici-basina           kök dist-kurulum-kullanici/  IlkAdim-Kurulum-KullaniciBasina-<sürüm>.exe  ölçüm: derleme.kullaniciBasina.*
//                                (electron-builder'a ayrıca --config electron-builder.kullanici.yml verilir)
//   sürüm 0.1.0: kurucu + .blockmap + latest.yml -> <kök>/v0.1.0/ ; olcum/d5-uygulama.json içinde hedefin alanı YENİDEN başlar
//                (makine başına 0.1.0 derlemesi 'derleme'nin TAMAMINI sıfırlar; kullanıcı başına olan yalnız kullaniciBasina'yı)
//   sürüm 0.1.1: latest.yml + kurucu + .blockmap + v0.1.0/ içindeki 0.1.0 .blockmap -> <kök>/guncelleme/
//                (electron-updater ayrımsal indirmede eski blockmap'i aynı adresten ister); hedefin alanı birleştirilir
// Her kurucunun ve IlkAdim.exe'nin manifest requestedExecutionLevel değeri PE kaynak dizininden (RT_MANIFEST, tip 24, ad 1)
// okunur; okunamazsa bayt araması denenir; ikisi de olmazsa null yazılır (değer uydurulmaz). latest.yml'deki
// isAdminRightsRequired değeri (true | false | null) iki latestYml alanına da yazılır: electron-builder bu anahtarı en
// üst düzeye değil files girdisinin altına GİRİNTİLİ yazar ve yalnız makine başına kurucuda; anahtar yoksa null kaydedilir.
// Besleme adresi iki yapılandırmada da kurucuya gömülüdür (127.0.0.1, port 54490). Son satır
//   DERLEME_OK surum=<x.y.z> kurucuBayt=<n> sureMs=<n>        (sureMs hedefin toplamıdır)
// Ana makineye KURULUM yapılmaz: kurucu çalıştırılmaz, yalnız baytları okunur.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { olcumOku, olcumYaz } from './olcum.mjs';

const KOK = path.join(import.meta.dirname, '..');
const DEPO = path.resolve(KOK, '..', '..');
const KAYNAK = path.join(KOK, 'dist-kaynak');
const KURULUM = path.join(KOK, 'dist-kurulum');
const KURULUM_KULLANICI = path.join(KOK, 'dist-kurulum-kullanici');
const PG_KOKU = path.join(KOK, '.bin', 'postgresql');
const POSTGREST_ASGARI = path.join(KOK, '.bin', 'postgrest-asgari');
const TAKLIT_DIZINI = path.join(KOK, 'taklit');
const MIGRATION_DIZINI = path.join(DEPO, 'supabase', 'migrations');
const TOHUM_DOSYASI = path.join(DEPO, 'supabase', 'seed.sql');
const WEB_DIST = path.join(DEPO, 'apps', 'web', 'dist');
const DASHBOARD_MESAJLARI = path.join(DEPO, 'apps', 'web', 'src', 'features', 'dashboard', 'messages.ts');
const ELECTRON_BUILDER_CLI = path.join(KOK, 'node_modules', 'electron-builder', 'cli.js');

const KIRPMA_OLCUMU = 'd4-kirpma.json';
const PAKET_OLCUMU = 'd5-paket.json';
const UYGULAMA_OLCUMU = 'd5-uygulama.json';
const PAKET_OLCUM_YOLU = path.join(KOK, 'olcum', PAKET_OLCUMU);

const POSTGREST_DOSYALARI = ['postgrest.exe', 'libpq.dll', 'libssl-3-x64.dll', 'libcrypto-3-x64.dll'];
const TAKLIT_DOSYALARI = ['00-roller.sql', '01-semalar.sql', '03-auth-storage.sql', '03b-realtime.sql', '04-sahiplik.sql', '05-acl.sql'];
const MIGRATION_AD_DESENI = /^\d{14}_.+\.sql$/;
const KURUCU_ADI = (surum) => `IlkAdim-Kurulum-${surum}.exe`;
const KURUCU_ADI_KULLANICI = (surum) => `IlkAdim-Kurulum-KullaniciBasina-${surum}.exe`;
const KULLANICI_YAPILANDIRMASI = 'electron-builder.kullanici.yml';
const DERLE_BAYRAKLARI = new Set(['--dizin', '--kullanici-basina']);
const DERLEME_ZAMAN_ASIMI_MS = 20 * 60 * 1000;
const IZINLI_SURUMLER = ['0.1.0', '0.1.1'];

// VC++ çalışma zamanı (K-YW-37, K-YW-39). Kaynak klasör ÇAĞRI ANINDA process.env.ILKADIM_VCREDIST_DIZINI değişkeninden, yoksa varsayılandan
// alınır (vcRedistKaynagi). Windows'un sistem klasörü kaynak OLARAK KULLANILMAZ; DLL'ler yalnız bu Redist klasöründen okunur.
const VCREDIST_VARSAYILAN =
  'C:\\Program Files (x86)\\Microsoft Visual Studio\\18\\BuildTools\\VC\\Redist\\MSVC\\14.51.36231\\x64\\Microsoft.VC145.CRT';
// Hedef klasörler (dist-kaynak'a göre, '/' ayırıcılı) ve her birine kopyalanacak dosyalar. SIRA kuraldır: olcum/d5-paket.json
// vcRuntime.dosyalar bu sırayı izler. pg/bin: postgres.exe ve PostgreSQL kitaplıkları (K-YW-37). postgrest: PostgREST kendi klasöründen
// ve kısıtlı PATH ile başlar, o klasördeki libpq.dll, libssl-3-x64.dll ve libcrypto-3-x64.dll VCRUNTIME140 ister; Windows'un DLL arama
// sırası pg/bin klasörünü görmez (K-YW-39).
const VCRUNTIME_HEDEFLERI = [
  { klasor: 'pg/bin', dosyalar: ['vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll'] },
  { klasor: 'postgrest', dosyalar: ['vcruntime140.dll'] },
];
// Redist klasöründe bulunması gereken kaynak dosyalar: VCRUNTIME_HEDEFLERI'nin benzersiz dosya adları (vcRedistKaynagi hepsini denetler).
const VCRUNTIME_DOSYALARI = [...new Set(VCRUNTIME_HEDEFLERI.flatMap((hedef) => hedef.dosyalar))];
// Beklenen toplam dosya sayısı (4): her hedef klasöre kopyalanan dosyaların toplamı.
const VCRUNTIME_DOSYA_SAYISI = VCRUNTIME_HEDEFLERI.reduce((toplam, hedef) => toplam + hedef.dosyalar.length, 0);
const VCRUNTIME_NOT_ADI = 'VCRUNTIME-NOT.txt';

// PE taraması klasör bazlıdır (K-YW-39). Her satır: taranacak klasör (dist-kaynak'a göre), o klasörde taranacak dosya deseni ve o klasördeki
// dosyaların içe aktardığı adların çözüleceği klasörler (Windows'un DLL arama sırasının görebildiği paket klasörleri). pg/bin ikilisi
// yalnız pg/bin adlarını, pg/lib ikilisi pg/lib ile pg/bin adlarını (uzantı DLL'leri postgres.exe ve pg/bin kitaplıklarını ister),
// postgrest ikilisi YALNIZ postgrest klasörünün adlarını görür; paket geneli ad kümesi yoktur.
const TARAMA_KLASORLERI = [
  { klasor: 'pg/bin', taranan: /\.(exe|dll)$/i, cozum: ['pg/bin'] },
  { klasor: 'pg/lib', taranan: /\.dll$/i, cozum: ['pg/lib', 'pg/bin'] },
  { klasor: 'postgrest', taranan: /\.(exe|dll)$/i, cozum: ['postgrest'] },
];
// Çözüm kümelerini oluşturan paket içi ikililer: bir klasördeki her .exe ve .dll adı.
const IKILI_DESENI = /\.(exe|dll)$/i;

// Windows 11'in kendi sağladığı (kutu içi) sistem DLL'leri: pakete konmaz. Ad gövdeleri küçük harfle ve '.dll' uzantısız yazılır;
// api-ms-win-crt-* ve api-ms-win-core-* ön ekleri ile winspool.drv ayrıca denetlenir (windowsKutuIciMi).
const WINDOWS_KUTU_ICI_DLL = new Set([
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

// --- arac/kirpma-olc.mjs kurallarının BİREBİR kopyası (o dosya dışa aktarım yapmaz ve import.meta.main korumalıdır) ------

const ISTEMCI_EXE = new Set([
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

const CEKIRDEK_EXE = new Set([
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

const GELISTIRME_KOK_DOSYALARI = new Set(['build-manifest.json', 'source-input.json', 'target-validation.json']);
const LISANS_KOK_DOSYALARI = new Set(['LICENSE', 'COPYRIGHT', 'README.md', 'runtime-dependencies.json']);

function exeAdi(yol) {
  const eslesme = /^bin\/([^/]+)\.exe$/i.exec(yol);
  return eslesme ? eslesme[1].toLowerCase() : null;
}

// Eşleşme sırası kuraldır: ilk eşleşen kazanır.
const KURALLAR = [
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
  { ad: 'istemci-araclari', uyar: (y) => ISTEMCI_EXE.has(exeAdi(y) ?? '') },
  {
    ad: 'cekirdek',
    uyar: (y) => CEKIRDEK_EXE.has(exeAdi(y) ?? '') || /^bin\/[^/]+\.dll$/i.test(y),
  },
  { ad: 'uzantilar', uyar: (y) => /^lib\/[^/]+\.dll$/i.test(y) || y.startsWith('share/extension/') },
  { ad: 'lisans', uyar: (y) => y.startsWith('dependency-notices/') || LISANS_KOK_DOSYALARI.has(y) },
  { ad: 'share', uyar: (y) => y.startsWith('share/') },
];

const KORU_GRUPLARI = new Set(['cekirdek', 'uzantilar', 'share', 'lisans']);

// --- yardımcılar ------------------------------------------------------------------------------------------------------

const mb = (bayt) => (bayt / 1048576).toFixed(1);

// Klasördeki HER dosya (göreli yol, '/' ayırıcı, ada göre sıralı).
function dosyalariYuru(kok) {
  const sonuc = [];
  const gez = (dizin) => {
    for (const girdi of fs.readdirSync(dizin, { withFileTypes: true })) {
      const tam = path.join(dizin, girdi.name);
      if (girdi.isDirectory()) gez(tam);
      else sonuc.push({ goreli: path.relative(kok, tam).split(path.sep).join('/'), bayt: fs.statSync(tam).size });
    }
  };
  gez(kok);
  sonuc.sort((a, b) => (a.goreli < b.goreli ? -1 : a.goreli > b.goreli ? 1 : 0));
  return sonuc;
}

function klasorOlc(kok) {
  const dosyalar = dosyalariYuru(kok);
  return { bayt: dosyalar.reduce((toplam, d) => toplam + d.bayt, 0), dosya: dosyalar.length };
}

function kopyala(kaynak, hedef) {
  fs.mkdirSync(path.dirname(hedef), { recursive: true });
  fs.copyFileSync(kaynak, hedef);
}

function klasoruSil(klasor) {
  fs.rmSync(klasor, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}

function surumOku() {
  return JSON.parse(fs.readFileSync(path.join(KOK, 'package.json'), 'utf8')).version;
}

// --- paket kaynağı ----------------------------------------------------------------------------------------------------

function onKosullariDenetle() {
  const gerekli = [
    [PG_KOKU, '.bin/postgresql yok; önce "npm run indir"'],
    [POSTGREST_ASGARI, '.bin/postgrest-asgari yok; önce "npm run api:postgrest -- asgari-dll"'],
    [TAKLIT_DIZINI, 'taklit/ yok'],
    [MIGRATION_DIZINI, 'supabase/migrations yok'],
    [TOHUM_DOSYASI, 'supabase/seed.sql yok'],
    [path.join(WEB_DIST, 'index.html'), 'apps/web/dist/index.html yok (dist bu koşuda yeniden ÜRETİLMEZ)'],
    [DASHBOARD_MESAJLARI, 'apps/web dashboard messages.ts yok'],
    [path.join(KOK, 'olcum', KIRPMA_OLCUMU), `olcum/${KIRPMA_OLCUMU} yok (pg.esit karşılaştırması için gerekli)`],
  ];
  const eksik = gerekli.filter(([yol]) => !fs.existsSync(yol)).map(([, ileti]) => ileti);
  if (eksik.length > 0) throw new Error(`Ön koşul eksik:\n- ${eksik.join('\n- ')}`);
  // VC++ çalışma zamanı kaynağı (K-YW-37): dist-kaynak/ silinmeden ÖNCE bilinmeli; eksikse paket hiç bozulmaz.
  vcRedistKaynagi();
}

function pgKopyala() {
  const kaynakDosyalar = dosyalariYuru(PG_KOKU);
  const korunan = [];
  const eslesmeyen = [];
  for (const d of kaynakDosyalar) {
    const kural = KURALLAR.find((k) => k.uyar(d.goreli));
    if (kural === undefined) eslesmeyen.push(d.goreli);
    else if (KORU_GRUPLARI.has(kural.ad)) korunan.push(d);
  }
  if (eslesmeyen.length > 0) {
    throw new Error(`Bölümleme tam değil; eşleşmeyen dosyalar (ilk 5): ${eslesmeyen.slice(0, 5).join(', ')}`);
  }
  const hedefKok = path.join(KAYNAK, 'pg');
  for (const d of korunan) kopyala(path.join(PG_KOKU, ...d.goreli.split('/')), path.join(hedefKok, ...d.goreli.split('/')));
  // pg_cron taklidinin dosyaları (goc.mjs taklit kopyalar) pakete share/extension ile birlikte girmiş olmalı.
  for (const ad of ['pg_cron.control', 'pg_cron--1.6.4.sql']) {
    if (!fs.existsSync(path.join(hedefKok, 'share', 'extension', ad))) {
      throw new Error(`pg/share/extension/${ad} yok; önce "node arac/goc.mjs taklit" koşulmuş olmalıydı`);
    }
  }
  const olculen = klasorOlc(hedefKok);
  const referans = olcumOku(KIRPMA_OLCUMU)?.asgari;
  if (typeof referans?.bayt !== 'number' || typeof referans?.dosya !== 'number') {
    throw new Error(`olcum/${KIRPMA_OLCUMU} asgari bayt / dosya alanları yok`);
  }
  return {
    bayt: olculen.bayt,
    dosya: olculen.dosya,
    esit: olculen.bayt === referans.bayt && olculen.dosya === referans.dosya,
    referans: { bayt: referans.bayt, dosya: referans.dosya },
  };
}

function postgrestKopyala() {
  const hedefKok = path.join(KAYNAK, 'postgrest');
  for (const ad of POSTGREST_DOSYALARI) {
    const kaynak = path.join(POSTGREST_ASGARI, ad);
    if (!fs.existsSync(kaynak)) throw new Error(`.bin/postgrest-asgari/${ad} yok`);
    kopyala(kaynak, path.join(hedefKok, ad));
  }
  return klasorOlc(hedefKok);
}

// Taklit (6 dosya), migration'lar ve tohum olduğu gibi kopyalanır: baytlar değişmez (99 migration CRLF'lidir).
function sqlKopyala() {
  const hedefKok = path.join(KAYNAK, 'sql');
  for (const ad of TAKLIT_DOSYALARI) {
    const kaynak = path.join(TAKLIT_DIZINI, ad);
    if (!fs.existsSync(kaynak)) throw new Error(`taklit/${ad} yok`);
    kopyala(kaynak, path.join(hedefKok, 'taklit', ad));
  }
  const migrationlar = fs
    .readdirSync(MIGRATION_DIZINI)
    .filter((ad) => ad.endsWith('.sql'))
    .sort();
  for (const ad of migrationlar) {
    if (!MIGRATION_AD_DESENI.test(ad)) throw new Error(`Migration dosya adı <14 haneli sürüm>_<ad>.sql biçiminde değil: ${ad}`);
    kopyala(path.join(MIGRATION_DIZINI, ad), path.join(hedefKok, 'migrations', ad));
  }
  kopyala(TOHUM_DOSYASI, path.join(hedefKok, 'seed.sql'));
  return { taklit: TAKLIT_DOSYALARI.length, migration: migrationlar.length, seed: 1 };
}

function webKopyala() {
  const hedefKok = path.join(KAYNAK, 'web');
  fs.cpSync(WEB_DIST, hedefKok, { recursive: true });
  if (!fs.existsSync(path.join(hedefKok, 'index.html'))) throw new Error('web/index.html kopyalanamadı');
  return klasorOlc(hedefKok);
}

const POSTGREST_NOTU = [
  'PostgREST 16.5 - üçüncü taraf bileşen bildirimi (atılabilir deneme)',
  '',
  'Bileşen : postgrest.exe (PostgREST 16.5, Windows x86-64)',
  'Lisans  : MIT',
  'Kaynak  : https://github.com/PostgREST/postgrest',
  'İndirme : https://github.com/PostgREST/postgrest/releases/download/v16.5/postgrest-v16.5-windows-x86-64.zip',
  '',
  'İndirilen arşivde ve çıkarılan klasörde lisans dosyası YOKTUR; lisans metni bu pakete ezberden YAZILMADI.',
  'Lisans metni için yukarıdaki kaynak depodaki lisans dosyasına bakılmalıdır.',
  'postgrest.exe ile birlikte kopyalanan libpq.dll, libssl-3-x64.dll ve libcrypto-3-x64.dll aynı arşivden gelir.',
  '',
].join('\n');

function lisansYaz() {
  const hedefKok = path.join(KAYNAK, 'lisans');
  const pgHedef = path.join(hedefKok, 'postgresql');
  for (const ad of ['LICENSE', 'COPYRIGHT']) {
    const kaynak = path.join(PG_KOKU, ad);
    if (!fs.existsSync(kaynak)) throw new Error(`.bin/postgresql/${ad} yok`);
    kopyala(kaynak, path.join(pgHedef, ad));
  }
  const bildirimler = path.join(PG_KOKU, 'dependency-notices');
  if (!fs.existsSync(bildirimler)) throw new Error('.bin/postgresql/dependency-notices yok');
  fs.cpSync(bildirimler, path.join(pgHedef, 'dependency-notices'), { recursive: true });
  fs.mkdirSync(path.join(hedefKok, 'postgrest'), { recursive: true });
  fs.writeFileSync(path.join(hedefKok, 'postgrest', 'NOT.txt'), POSTGREST_NOTU, 'utf8');
}

// Panel başlıkları kaynak koddan okunur (arac/masaustu-test.mjs ile aynı desenler); okunamazsa hata verilir, sabit değer UYDURULMAZ.
function olcumKipiYaz() {
  const metin = fs.readFileSync(DASHBOARD_MESAJLARI, 'utf8');
  const baslik = /export const DASHBOARD_METIN\s*=\s*\{[^]*?\bbaslik:\s*'([^']+)'/.exec(metin)?.[1];
  const hataBasligi = /\bhata:\s*\{\s*baslik:\s*'([^']+)'/.exec(metin)?.[1];
  if (!baslik || !hataBasligi || !hataBasligi.startsWith(baslik)) {
    throw new Error('DASHBOARD_METIN panel başlıkları ayrıştırılamadı (apps/web messages.ts biçimi değişmiş olabilir)');
  }
  const icerik = { panelBasligi: baslik, panelHataBasligi: hataBasligi };
  fs.writeFileSync(path.join(KAYNAK, 'olcum-kipi.json'), `${JSON.stringify(icerik, null, 2)}\n`, 'utf8');
}

// --- VC++ çalışma zamanı DLL'leri (K-YW-37, K-YW-39) ------------------------------------------------------------------

// Redist kaynak klasörünü ve kaynak dosyaların (VCRUNTIME_DOSYALARI: üç benzersiz ad) varlığını denetler; eksikte açık hata fırlatır.
// Klasör ÇAĞRI ANINDA belirlenir.
function vcRedistKaynagi() {
  const klasor = path.resolve(process.env.ILKADIM_VCREDIST_DIZINI || VCREDIST_VARSAYILAN);
  if (!fs.existsSync(klasor) || !fs.statSync(klasor).isDirectory()) throw new Error(`vcruntime kaynak yok: ${klasor}`);
  for (const ad of VCRUNTIME_DOSYALARI) {
    const yol = path.join(klasor, ad);
    if (!fs.existsSync(yol) || !fs.statSync(yol).isFile()) throw new Error(`vcruntime dosya yok: ${ad}`);
  }
  return klasor;
}

// dist-kaynak/pg/VCRUNTIME-NOT.txt içeriği: zaman damgası ve satır numarası YOK, her koşuda aynı baytlar (yinelenebilir). İki klasörü ve
// her dosyayı '<klasor>/<ad> (<bayt> bayt)' biçiminde listeler; her ':' karakterinden sonra boşluk gelir (':' ardından rakam YOK).
function vcRuntimeNotu(vcRuntime) {
  return [
    "Visual C++ çalışma zamanı DLL'leri - üçüncü taraf bileşen bildirimi (atılabilir deneme)",
    '',
    'Bileşenler   : vcruntime140.dll, vcruntime140_1.dll, msvcp140.dll (Visual C++ çalışma zamanı, Windows x64)',
    `Kaynak       : ${vcRuntime.kaynak}`,
    `Dosya sürümü : ${vcRuntime.surum}`,
    'Dosyalar     : (yollar dist-kaynak klasörüne göredir; bayt, hedef dosyanın boyutudur)',
    ...vcRuntime.dosyalar.map((d) => `  ${d.klasor}/${d.ad} (${d.bayt} bayt)`),
    `Toplam       : ${vcRuntime.bayt} bayt`,
    '',
    'Dağıtım      : Microsoft Visual Studio dağıtılabilir kodu (Visual C++ çalışma zamanı); uygulama yanı (app-local) dağıtım; K-YW-37 ve K-YW-39.',
    '               Dosyalar Visual Studio Build Tools yeniden dağıtım (Redist) klasöründen olduğu gibi kopyalanmıştır (içerik değiştirilmedi).',
    'Kaynak dışı  : Windows sistem klasörü (System32) kaynak olarak KULLANILMADI; vc_redist kurucusu ÇALIŞTIRILMADI.',
    'Amaç         : postgres.exe ve PostgreSQL kitaplıkları VCRUNTIME140 ister (icuuc78.dll ve icuin78.dll ayrıca MSVCP140 ve VCRUNTIME140_1);',
    "               temiz bir Windows kurulumunda bu DLL'ler yoktur ve uygulama açılamaz. Üç dosya pg/bin klasörüne konur (K-YW-37).",
    '               postgrest.exe kendi klasöründen (çalışma klasörü o klasör) kısıtlı PATH ile başlar; o klasördeki libpq.dll, libssl-3-x64.dll',
    '               ve libcrypto-3-x64.dll VCRUNTIME140 ister ve Windows DLL arama sırası pg/bin klasörünü görmez; bu yüzden vcruntime140.dll',
    '               postgrest klasörüne de konur (K-YW-39).',
    '',
  ].join('\n');
}

// VCRUNTIME_HEDEFLERI'ndeki her hedef klasöre kendi dosya listesini kopyalar (pg/bin'e üç, postgrest'e bir dosya; toplam 4) ve
// dist-kaynak/pg/VCRUNTIME-NOT.txt dosyasını yazar. Önce dist-kaynak/pg/bin/postgres.exe VE dist-kaynak/postgrest/postgrest.exe denetlenir
// (biri yoksa açık hata). Yinelenebilir: var olan kopyalar silinip yeniden yazılır. Dosya sürümü KAYNAK DLL'lerin PE sürüm kaynağından,
// benzersiz ad başına ÖLÇÜLÜR (klasör adından türetilmez); farklı çıkarsa değerler ' / ' ile birleştirilir.
// Döner: { kaynak, surum, dosyalar: [{ ad, klasor, bayt }] (VCRUNTIME_HEDEFLERI sırasıyla; bayt hedef dosyadan), bayt (toplam) }.
function vcRuntimeKopyala() {
  if (!fs.existsSync(path.join(KAYNAK, 'pg', 'bin', 'postgres.exe'))) {
    throw new Error('dist-kaynak/pg/bin/postgres.exe yok; önce "node arac/paket-hazirla.mjs" koşulmalı');
  }
  if (!fs.existsSync(path.join(KAYNAK, 'postgrest', 'postgrest.exe'))) {
    throw new Error('dist-kaynak/postgrest/postgrest.exe yok; önce "node arac/paket-hazirla.mjs" koşulmalı');
  }
  const kaynakKlasor = vcRedistKaynagi();
  const surumler = [];
  for (const ad of VCRUNTIME_DOSYALARI) {
    const surum = peDosyaSurumu(path.join(kaynakKlasor, ad));
    if (surum === null) throw new Error(`vcruntime dosya sürümü okunamadı: ${ad}`);
    if (!surumler.includes(surum)) surumler.push(surum);
  }
  const dosyalar = [];
  for (const { klasor, dosyalar: adlar } of VCRUNTIME_HEDEFLERI) {
    const hedefKlasor = path.join(KAYNAK, ...klasor.split('/'));
    for (const ad of adlar) {
      const hedef = path.join(hedefKlasor, ad);
      fs.rmSync(hedef, { force: true });
      kopyala(path.join(kaynakKlasor, ad), hedef);
      dosyalar.push({ ad, klasor, bayt: fs.statSync(hedef).size });
    }
  }
  const vcRuntime = {
    kaynak: kaynakKlasor,
    surum: surumler.join(' / '),
    dosyalar,
    bayt: dosyalar.reduce((toplam, d) => toplam + d.bayt, 0),
  };
  fs.writeFileSync(path.join(KAYNAK, 'pg', VCRUNTIME_NOT_ADI), vcRuntimeNotu(vcRuntime), 'utf8');
  return vcRuntime;
}

// Küçük harfli bir DLL adının Windows 11'in kutu içi (pakete girmeyen) sistem DLL'lerinden biri olup olmadığı.
function windowsKutuIciMi(ad) {
  if (ad === 'winspool.drv') return true;
  if (!ad.endsWith('.dll')) return false;
  const govde = ad.slice(0, -4);
  return WINDOWS_KUTU_ICI_DLL.has(govde) || govde.startsWith('api-ms-win-crt-') || govde.startsWith('api-ms-win-core-');
}

// dist-kaynak içindeki her PE'nin içe aktarma tablolarını KLASÖR BAZLI tarar (K-YW-39; TARAMA_KLASORLERI). Taranan: pg/bin (exe + dll),
// pg/lib (dll), postgrest/postgrest.exe ve postgrest/*.dll. Her ikilinin içe aktardığı ad (küçük harf), o ikilinin KENDİ klasörünün çözüm
// kümesindeki bir .dll / .exe adıyla ya da Windows kutu içi DLL'iyle çözülür: pg/bin dosyası pg/bin adlarıyla, pg/lib dosyası pg/lib ile
// pg/bin adlarıyla (uzantı DLL'leri postgres.exe ve pg/bin kitaplıklarını ister), postgrest dosyası YALNIZ postgrest adlarıyla; paket geneli
// ad kümesi yoktur. Çözülmeyen ad paket dışı bağımlılıktır. Döner: { taranan (PE sayısı), adlar (çözülmeyen adlar; küçük harf, sıralı),
// kimden (düz nesne: ad -> isteyen 'klasor/dosya' dizisi; dizi sıralı, dosya adı diskteki yazımla) }. adlar boşsa paket kendine yeter.
function disBagimlilikTara() {
  // Klasördeki (alt klasörler hariç) dosya adları: diskteki yazımla ve sıralı. Klasör yoksa açık hata fırlatılır.
  const klasordekiler = (goreli, desen) => {
    const klasor = path.join(KAYNAK, ...goreli.split('/'));
    if (!fs.existsSync(klasor)) throw new Error(`dist-kaynak/${goreli} yok; önce "node arac/paket-hazirla.mjs" koşulmalı`);
    return fs
      .readdirSync(klasor, { withFileTypes: true })
      .filter((girdi) => girdi.isFile() && desen.test(girdi.name))
      .map((girdi) => girdi.name)
      .sort();
  };
  if (!fs.existsSync(path.join(KAYNAK, 'postgrest', 'postgrest.exe'))) {
    throw new Error('dist-kaynak/postgrest/postgrest.exe yok; önce "node arac/paket-hazirla.mjs" koşulmalı');
  }
  // Çözüm kümelerinin yapı taşı: her klasörün paket içi .exe / .dll adları (küçük harf).
  const klasorAdlari = new Map(
    [...new Set(TARAMA_KLASORLERI.flatMap((tanim) => tanim.cozum))].map((goreli) => [
      goreli,
      new Set(klasordekiler(goreli, IKILI_DESENI).map((ad) => ad.toLowerCase())),
    ]),
  );
  const isteyenler = new Map();
  let taranan = 0;
  for (const tanim of TARAMA_KLASORLERI) {
    const cozum = new Set(tanim.cozum.flatMap((goreli) => [...klasorAdlari.get(goreli)]));
    for (const dosyaAdi of klasordekiler(tanim.klasor, tanim.taranan)) {
      taranan += 1;
      for (const ad of peIceAktarmalar(path.join(KAYNAK, ...tanim.klasor.split('/'), dosyaAdi))) {
        const kucuk = ad.toLowerCase();
        if (cozum.has(kucuk) || windowsKutuIciMi(kucuk)) continue;
        if (!isteyenler.has(kucuk)) isteyenler.set(kucuk, new Set());
        isteyenler.get(kucuk).add(`${tanim.klasor}/${dosyaAdi}`);
      }
    }
  }
  const adlar = [...isteyenler.keys()].sort();
  const kimden = Object.fromEntries(adlar.map((ad) => [ad, [...isteyenler.get(ad)].sort()]));
  return { taranan, adlar, kimden };
}

// Çözülmeyen her ad için hangi dosyaların istediğini (ilk 5) 'TARAMA_DIS <ad> <- <klasor/dosya>, ...' satırıyla son satırdan ÖNCE
// yazar; ad yoksa hiçbir şey yazmaz. Varsayılan kip, vcruntime ve tarama kipleri aynı satırı yazar.
function disBagimlilikYaz(tarama) {
  for (const ad of tarama.adlar) {
    const dosyalar = tarama.kimden[ad];
    const fazla = dosyalar.length > 5 ? ` ... (${dosyalar.length} dosya)` : '';
    console.log(`TARAMA_DIS ${ad} <- ${dosyalar.slice(0, 5).join(', ')}${fazla}`);
  }
}

// 'vcruntime' alt komutu: var olan dist-kaynak/ üzerinde YALNIZ VC++ DLL adımı ve klasör bazlı PE taraması. olcum/d5-paket.json içinde
// yalnız vcRuntime, disBagimliliklar, disBagimlilikKimden ve toplamBayt güncellenir (pg, postgrest, sql, web, sureMs ve tarih kalır).
// olcumYaz düz nesneleri DERİN birleştirir: disBagimlilikKimden için boş nesne dosyadaki eski anahtarları silmezdi; null düz nesne
// olmadığından eskisinin yerine geçer, bu yüzden önce null, sonra asıl değer yazılır.
function vcRuntimeAdimi() {
  const vcRuntime = vcRuntimeKopyala();
  const tarama = disBagimlilikTara();
  const toplam = klasorOlc(KAYNAK);
  olcumYaz({ disBagimlilikKimden: null }, PAKET_OLCUMU);
  olcumYaz(
    { vcRuntime, disBagimliliklar: tarama.adlar, disBagimlilikKimden: tarama.kimden, toplamBayt: toplam.bayt },
    PAKET_OLCUMU,
  );
  console.log(`VCRUNTIME_ADIM kaynak=${vcRuntime.kaynak} surum=${vcRuntime.surum} tarananPe=${tarama.taranan}`);
  disBagimlilikYaz(tarama);
  console.log(`VCRUNTIME_OK dosya=${vcRuntime.dosyalar.length} bayt=${vcRuntime.bayt} disBagimlilik=${tarama.adlar.length}`);
  return vcRuntime.dosyalar.length === VCRUNTIME_DOSYA_SAYISI && tarama.adlar.length === 0 ? 0 : 1;
}

// 'tarama' alt komutu: var olan dist-kaynak/ üzerinde YALNIZ klasör bazlı PE taraması. Kopya YAPMAZ, olcum/d5-paket.json dosyasına ve
// dist-kaynak/ içine YAZMAZ. Her çözülmeyen ad için TARAMA_DIS satırı, ardından son satır 'TARAMA_OK taranan=<n> disBagimlilik=<n>';
// çıkış kodu 0 ⇔ disBagimlilik=0, aksi 1. Ön koşul eksikse (klasör ya da postgrest.exe yok) disBagimlilikTara hata fırlatır (PAKET_HATA).
function taramaAdimi() {
  const tarama = disBagimlilikTara();
  disBagimlilikYaz(tarama);
  console.log(`TARAMA_OK taranan=${tarama.taranan} disBagimlilik=${tarama.adlar.length}`);
  return tarama.adlar.length === 0 ? 0 : 1;
}

function paketHazirla() {
  const bas = Date.now();
  onKosullariDenetle();
  fs.rmSync(PAKET_OLCUM_YOLU, { force: true });
  klasoruSil(KAYNAK);
  fs.mkdirSync(KAYNAK, { recursive: true });

  const pg = pgKopyala();
  const postgrest = postgrestKopyala();
  const sql = sqlKopyala();
  const web = webKopyala();
  lisansYaz();
  olcumKipiYaz();
  const vcRuntime = vcRuntimeKopyala();
  const tarama = disBagimlilikTara();
  disBagimlilikYaz(tarama);
  const toplam = klasorOlc(KAYNAK);

  // Ölçüm dosyası bu koşunun başında silindi: disBagimlilikKimden eski anahtar taşımaz (vcruntime kipindeki null adımı gerekmez).
  olcumYaz(
    {
      pg,
      postgrest,
      sql,
      web,
      vcRuntime,
      disBagimliliklar: tarama.adlar,
      disBagimlilikKimden: tarama.kimden,
      toplamBayt: toplam.bayt,
      sureMs: Date.now() - bas,
    },
    PAKET_OLCUMU,
  );
  console.log(
    `PAKET_OK pgMB=${mb(pg.bayt)} postgrestMB=${mb(postgrest.bayt)} sql=${sql.taklit}/${sql.migration}/${sql.seed} webDosya=${web.dosya} vcRuntime=${vcRuntime.dosyalar.length} disBagimlilik=${tarama.adlar.length}`,
  );
  const tamam =
    pg.esit &&
    sql.taklit === TAKLIT_DOSYALARI.length &&
    sql.migration > 0 &&
    sql.seed === 1 &&
    web.dosya > 0 &&
    vcRuntime.dosyalar.length === VCRUNTIME_DOSYA_SAYISI &&
    tarama.adlar.length === 0;
  return tamam ? 0 : 1;
}

// --- PE manifest okuma ------------------------------------------------------------------------------------------------

// PE kaynak dizininden RT_MANIFEST (tip 24, ad 1) XML'ini okur ve requestedExecutionLevel level değerini döndürür.
// Hem PE32 (NSIS kurucusu) hem PE32+ (IlkAdim.exe) çözülür. Bulunamazsa null; biçim bozuksa hata fırlatır.
function peKaynakManifest(dosya) {
  const fd = fs.openSync(dosya, 'r');
  try {
    const oku = (konum, uzunluk) => {
      const tampon = Buffer.alloc(uzunluk);
      const okunan = fs.readSync(fd, tampon, 0, uzunluk, konum);
      return tampon.subarray(0, okunan);
    };
    const dos = oku(0, 64);
    if (dos.length < 64 || dos.readUInt16LE(0) !== 0x5a4d) throw new Error('MZ imzası yok');
    const peKonumu = dos.readUInt32LE(0x3c);
    const baslik = oku(peKonumu, 24 + 240);
    if (baslik.length < 24 + 112 || baslik.readUInt32LE(0) !== 0x00004550) throw new Error('PE imzası yok');
    const bolumSayisi = baslik.readUInt16LE(6);
    const secenekBoyutu = baslik.readUInt16LE(20);
    const sihir = baslik.readUInt16LE(24);
    // Veri dizini 2 numaralı girdi: kaynak tablosu (RVA, boyut).
    const dizinKonumu = 24 + (sihir === 0x20b ? 112 : 96) + 2 * 8;
    const kaynakRva = baslik.readUInt32LE(dizinKonumu);
    if (kaynakRva === 0) return null;

    const bolumler = oku(peKonumu + 24 + secenekBoyutu, bolumSayisi * 40);
    let bolum = null;
    for (let i = 0; i < bolumSayisi; i += 1) {
      const sanalBoyut = bolumler.readUInt32LE(i * 40 + 8);
      const sanalAdres = bolumler.readUInt32LE(i * 40 + 12);
      const hamBoyut = bolumler.readUInt32LE(i * 40 + 16);
      const hamKonum = bolumler.readUInt32LE(i * 40 + 20);
      if (kaynakRva >= sanalAdres && kaynakRva < sanalAdres + Math.max(sanalBoyut, hamBoyut)) {
        bolum = { sanalAdres, hamBoyut, hamKonum };
        break;
      }
    }
    if (bolum === null || bolum.hamBoyut === 0 || bolum.hamBoyut > 256 * 1024 * 1024) {
      throw new Error('kaynak bölümü bulunamadı ya da boyutu geçersiz');
    }
    const tampon = oku(bolum.hamKonum, bolum.hamBoyut);
    const kok = kaynakRva - bolum.sanalAdres;

    const girdiler = (konum) => {
      const adli = tampon.readUInt16LE(konum + 12);
      const kimlikli = tampon.readUInt16LE(konum + 14);
      const sonuc = [];
      for (let i = 0; i < adli + kimlikli; i += 1) {
        const g = konum + 16 + i * 8;
        const ad = tampon.readUInt32LE(g);
        const hedef = tampon.readUInt32LE(g + 4);
        sonuc.push({ kimlik: i < adli ? null : ad, altDizin: (hedef & 0x80000000) !== 0, konum: hedef & 0x7fffffff });
      }
      return sonuc;
    };
    const manifestTipi = girdiler(kok).find((g) => g.kimlik === 24 && g.altDizin);
    if (manifestTipi === undefined) return null;
    const adlar = girdiler(kok + manifestTipi.konum).filter((g) => g.kimlik !== null);
    const manifestAdi = adlar.find((g) => g.kimlik === 1) ?? adlar[0];
    if (manifestAdi === undefined) return null;
    let veriGirdisi = manifestAdi;
    if (manifestAdi.altDizin) {
      const diller = girdiler(kok + manifestAdi.konum);
      if (diller.length === 0 || diller[0].altDizin) return null;
      veriGirdisi = diller[0];
    }
    const veriKonumu = kok + veriGirdisi.konum;
    const veriRva = tampon.readUInt32LE(veriKonumu);
    const boyut = tampon.readUInt32LE(veriKonumu + 4);
    const baslangic = veriRva - bolum.sanalAdres;
    if (baslangic < 0 || baslangic + boyut > tampon.length) throw new Error('manifest verisi kaynak bölümü dışında');
    const xml = tampon.toString('utf8', baslangic, baslangic + boyut);
    return /<requestedExecutionLevel\b[^>]*\blevel\s*=\s*["']([^"']+)["']/i.exec(xml)?.[1] ?? null;
  } finally {
    fs.closeSync(fd);
  }
}

// Yedek: dosyada '<requestedExecutionLevel' bayt dizisini arar (kaynak dizini çözülemezse).
function baytAramasiManifest(dosya) {
  const fd = fs.openSync(dosya, 'r');
  try {
    const kalip = Buffer.from('<requestedExecutionLevel', 'latin1');
    const PARCA = 4 * 1024 * 1024;
    const ORTUSME = 512;
    const tampon = Buffer.alloc(PARCA + ORTUSME);
    let konum = 0;
    let tasan = 0;
    for (;;) {
      const okunan = fs.readSync(fd, tampon, tasan, PARCA, konum);
      if (okunan === 0) return null;
      const toplam = tasan + okunan;
      const bulunan = tampon.subarray(0, toplam).indexOf(kalip);
      if (bulunan !== -1) {
        const parca = tampon.subarray(bulunan, Math.min(toplam, bulunan + 300)).toString('latin1');
        return /\blevel\s*=\s*["']([^"']+)["']/i.exec(parca)?.[1] ?? null;
      }
      // Eşleşme iki parçaya bölünmesin diye son ORTUSME bayt sonraki parçanın başına taşınır.
      const kuyruk = Math.min(ORTUSME, toplam);
      tampon.copy(tampon, 0, toplam - kuyruk, toplam);
      konum += okunan;
      tasan = kuyruk;
    }
  } finally {
    fs.closeSync(fd);
  }
}

// { seviye, yontem }: seviye okunamazsa null (yontem de null).
function manifestOku(dosya) {
  try {
    const seviye = peKaynakManifest(dosya);
    if (seviye !== null) return { seviye, yontem: 'pe-kaynak-dizini' };
  } catch {
    // kaynak dizini çözülemedi: bayt aramasına düşülür
  }
  try {
    const seviye = baytAramasiManifest(dosya);
    if (seviye !== null) return { seviye, yontem: 'bayt-arama' };
  } catch {
    // okunamadı
  }
  return { seviye: null, yontem: null };
}

// --- PE sürüm ve içe aktarma okuma (VC++ adımı) -----------------------------------------------------------------------

// Buffer okuması sınırı aşarsa (RangeError) hata dosya adıyla yeniden kurulur; öbür hatalar olduğu gibi geçer.
const peHatasi = (ad, hata) => (hata instanceof RangeError ? new Error(`PE biçimi bozuk (${ad}): ${hata.message}`) : hata);

// PE başlıklarını ve bölüm tablosunu çözer (PE32 ve PE32+). Döner: dizin(sira) -> { rva, boyut } (veri dizini girdisi; yoksa 0) ve
// ofset(rva) -> dosya ofseti (RVA bölüm tablosuyla çevrilir; dosyada karşılığı yoksa null). Biçim bozuksa dosya adıyla hata fırlatır.
function peYapisiOku(tampon, ad) {
  const bozuk = (neden) => new Error(`PE biçimi bozuk (${ad}): ${neden}`);
  if (tampon.length < 64 || tampon.readUInt16LE(0) !== 0x5a4d) throw bozuk('MZ imzası yok');
  const peKonumu = tampon.readUInt32LE(0x3c);
  if (peKonumu + 24 > tampon.length || tampon.readUInt32LE(peKonumu) !== 0x00004550) throw bozuk('PE imzası yok');
  const bolumSayisi = tampon.readUInt16LE(peKonumu + 6);
  const secenekBoyutu = tampon.readUInt16LE(peKonumu + 20);
  const secenek = peKonumu + 24;
  if (secenek + secenekBoyutu > tampon.length) throw bozuk('isteğe bağlı başlık dosya dışında');
  const sihir = tampon.readUInt16LE(secenek);
  if (sihir !== 0x10b && sihir !== 0x20b) throw bozuk('isteğe bağlı başlık sihri tanınmadı');
  const pe32Arti = sihir === 0x20b;
  const dizinKonumu = secenek + (pe32Arti ? 112 : 96);
  const dizinSayisi = tampon.readUInt32LE(secenek + (pe32Arti ? 108 : 92));
  const bolumKonumu = secenek + secenekBoyutu;
  if (bolumKonumu + bolumSayisi * 40 > tampon.length) throw bozuk('bölüm tablosu dosya dışında');
  const bolumler = [];
  for (let i = 0; i < bolumSayisi; i += 1) {
    const o = bolumKonumu + i * 40;
    bolumler.push({
      sanalBoyut: tampon.readUInt32LE(o + 8),
      sanalAdres: tampon.readUInt32LE(o + 12),
      hamBoyut: tampon.readUInt32LE(o + 16),
      hamKonum: tampon.readUInt32LE(o + 20),
    });
  }
  return {
    dizin(sira) {
      const konum = dizinKonumu + sira * 8;
      if (sira >= dizinSayisi || konum + 8 > secenek + secenekBoyutu) return { rva: 0, boyut: 0 };
      return { rva: tampon.readUInt32LE(konum), boyut: tampon.readUInt32LE(konum + 4) };
    },
    ofset(rva) {
      for (const b of bolumler) {
        const fark = rva - b.sanalAdres;
        if (fark >= 0 && fark < Math.max(b.sanalBoyut, b.hamBoyut)) {
          return fark < b.hamBoyut && b.hamKonum + fark < tampon.length ? b.hamKonum + fark : null;
        }
      }
      return null;
    },
  };
}

// Bir PE dosyasının içe aktarma (veri dizini 1, IMAGE_DIRECTORY_ENTRY_IMPORT) ve gecikmeli içe aktarma (veri dizini 13) tablolarındaki
// DLL adlarını (dosyadaki yazımla) döndürür. İçe aktarma tanımlayıcıları 20 baytlıktır (Name alanı 12. bayttan), gecikmeli olanlar 32
// baytlıktır (Name alanı 4. bayttan); ikisi de Name RVA'sı 0 olan girdiye dek okunur. Tablo yoksa boş dizi; biçim bozuksa hata fırlatır.
function peIceAktarmalar(dosya) {
  const ad = path.basename(dosya);
  const tampon = fs.readFileSync(dosya);
  try {
    const yapi = peYapisiOku(tampon, ad);
    const adlar = [];
    const adOku = (rva) => {
      const konum = yapi.ofset(rva);
      if (konum === null) throw new Error(`PE biçimi bozuk (${ad}): DLL adı dosya dışında`);
      let son = konum;
      while (son < tampon.length && tampon[son] !== 0 && son - konum < 256) son += 1;
      if (son >= tampon.length || tampon[son] !== 0) throw new Error(`PE biçimi bozuk (${ad}): DLL adı sonlanmıyor`);
      return tampon.toString('ascii', konum, son);
    };
    for (const [sira, boyut, adAlani] of [
      [1, 20, 12],
      [13, 32, 4],
    ]) {
      const { rva } = yapi.dizin(sira);
      if (rva === 0) continue;
      let konum = yapi.ofset(rva);
      if (konum === null) throw new Error(`PE biçimi bozuk (${ad}): içe aktarma tablosu dosya dışında`);
      for (;;) {
        if (konum + boyut > tampon.length) throw new Error(`PE biçimi bozuk (${ad}): içe aktarma tablosu sonlanmıyor`);
        const adRva = tampon.readUInt32LE(konum + adAlani);
        if (adRva === 0) break;
        adlar.push(adOku(adRva));
        konum += boyut;
      }
    }
    return adlar;
  } catch (hata) {
    throw peHatasi(ad, hata);
  }
}

// Bir PE dosyasının sürüm kaynağından (RT_VERSION, kaynak tipi 16) VS_FIXEDFILEINFO dosya sürümünü 'a.b.c.d' olarak okur. Sürüm
// kaynağı yoksa ya da çözülemezse null (değer uydurulmaz; klasör adından sürüm türetilmez).
function peDosyaSurumu(dosya) {
  const ad = path.basename(dosya);
  const tampon = fs.readFileSync(dosya);
  try {
    const yapi = peYapisiOku(tampon, ad);
    const kaynakRva = yapi.dizin(2).rva;
    const kok = kaynakRva === 0 ? null : yapi.ofset(kaynakRva);
    if (kok === null) return null;
    // Kaynak dizini: 16 baytlık başlık (adlı ve kimlikli girdi sayıları 12. ve 14. baytta) + 8 baytlık girdiler; yüksek bit alt dizindir.
    const girdiler = (konum) => {
      const adli = tampon.readUInt16LE(konum + 12);
      const kimlikli = tampon.readUInt16LE(konum + 14);
      const sonuc = [];
      for (let i = 0; i < adli + kimlikli; i += 1) {
        const g = konum + 16 + i * 8;
        const kimlik = tampon.readUInt32LE(g);
        const hedef = tampon.readUInt32LE(g + 4);
        sonuc.push({ kimlik: i < adli ? null : kimlik, altDizin: (hedef & 0x80000000) !== 0, konum: kok + (hedef & 0x7fffffff) });
      }
      return sonuc;
    };
    const tip = girdiler(kok).find((g) => g.kimlik === 16 && g.altDizin);
    const adGirdisi = tip === undefined ? undefined : girdiler(tip.konum)[0];
    if (adGirdisi === undefined) return null;
    const dilGirdisi = adGirdisi.altDizin ? girdiler(adGirdisi.konum)[0] : adGirdisi;
    if (dilGirdisi === undefined || dilGirdisi.altDizin) return null;
    const veriBaslangici = yapi.ofset(tampon.readUInt32LE(dilGirdisi.konum));
    if (veriBaslangici === null) return null;
    const veriSonu = Math.min(veriBaslangici + Math.min(tampon.readUInt32LE(dilGirdisi.konum + 4), 128), tampon.length);
    // VS_VERSIONINFO başlığından sonra VS_FIXEDFILEINFO gelir (imza 0xFEEF04BD); dwFileVersionMS 8., dwFileVersionLS 12. bayttadır.
    for (let i = veriBaslangici; i + 16 <= veriSonu; i += 4) {
      if (tampon.readUInt32LE(i) === 0xfeef04bd) {
        const ms = tampon.readUInt32LE(i + 8);
        const ls = tampon.readUInt32LE(i + 12);
        return `${ms >>> 16}.${ms & 0xffff}.${ls >>> 16}.${ls & 0xffff}`;
      }
    }
    return null;
  } catch (hata) {
    throw peHatasi(ad, hata);
  }
}

// --- derleme ----------------------------------------------------------------------------------------------------------

function latestYmlOku(yol) {
  const metin = fs.readFileSync(yol, 'utf8');
  // Yalnız en üst düzey anahtarlar okunur (satır başında); files listesindeki girdiler girintilidir.
  const deger = (anahtar) => {
    const eslesme = new RegExp(`^${anahtar}:[ \\t]*(\\S+)`, 'm').exec(metin);
    return eslesme ? eslesme[1].replace(/^['"]|['"]$/g, '') : null;
  };
  // İSTİSNA: electron-builder 26.18.1 isAdminRightsRequired anahtarını en üst düzeye değil, files listesindeki girdinin
  // altına girintili yazar ('    isAdminRightsRequired: true'); bu anahtar girintili de okunur. Yoksa null (kullanıcı başına kurucu).
  const yonetici = /^[ \t]*(?:-[ \t]+)?isAdminRightsRequired:[ \t]*(\S+)/m.exec(metin)?.[1]?.replace(/^['"]|['"]$/g, '');
  const sha512 = deger('sha512') ?? '';
  // sha512 değeri JSON'a YAZILMAZ: yalnız varlığı (88 karakterlik base64) kaydedilir.
  return {
    version: deger('version'),
    path: deger('path'),
    sha512Var: sha512.length >= 80,
    isAdminRightsRequired: yonetici === 'true' ? true : yonetici === 'false' ? false : null,
  };
}

function electronBuilderKos(argumanlar, gunlukYolu) {
  return new Promise((coz, reddet) => {
    fs.mkdirSync(path.dirname(gunlukYolu), { recursive: true });
    const fd = fs.openSync(gunlukYolu, 'w');
    const ortam = { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' };
    for (const anahtar of Object.keys(ortam)) {
      if (anahtar.toUpperCase() === 'ELECTRON_RUN_AS_NODE') delete ortam[anahtar];
    }
    let cocuk;
    try {
      cocuk = spawn(process.execPath, [ELECTRON_BUILDER_CLI, ...argumanlar], {
        cwd: KOK,
        env: ortam,
        stdio: ['ignore', fd, fd],
        windowsHide: true,
      });
    } finally {
      fs.closeSync(fd);
    }
    let zamanAsimi = false;
    const zamanlayici = setTimeout(() => {
      zamanAsimi = true;
      try {
        cocuk.kill();
      } catch {
        // süreç zaten çıkmış
      }
    }, DERLEME_ZAMAN_ASIMI_MS);
    cocuk.once('error', (hata) => {
      clearTimeout(zamanlayici);
      reddet(new Error(`electron-builder başlatılamadı (${hata.code ?? hata.message})`));
    });
    cocuk.once('exit', (kod) => {
      clearTimeout(zamanlayici);
      if (zamanAsimi) reddet(new Error(`electron-builder ${DERLEME_ZAMAN_ASIMI_MS / 60000} dk içinde bitmedi`));
      else coz(kod);
    });
  });
}

function gunlukKuyrugu(gunlukYolu) {
  try {
    return fs.readFileSync(gunlukYolu, 'utf8').slice(-3000);
  } catch {
    return '(derleme günlüğü okunamadı)';
  }
}

// İki derleme hedefi. Makine başına: dist-kurulum + electron-builder.yml (electron-builder'a ek argüman yok). Kullanıcı
// başına: dist-kurulum-kullanici + electron-builder.kullanici.yml (--config ile verilir). olcumKapsami(parca) parçayı
// olcum/d5-uygulama.json içinde hedefin alanına sarar (null parça o alanı sıfırlar); oncekiSureMs hedefin o ana dek
// biriken derleme süresidir (0.1.1 derlemesi 0.1.0'ınkini üstüne ekler).
function hedefSec(kullaniciBasina) {
  if (kullaniciBasina) {
    return {
      ad: 'kullanici-basina',
      kok: KURULUM_KULLANICI,
      kurucuAdi: KURUCU_ADI_KULLANICI,
      ekArgumanlar: ['--config', KULLANICI_YAPILANDIRMASI],
      olcumKapsami: (parca) => ({ derleme: { kullaniciBasina: parca } }),
      oncekiSureMs: () => olcumOku(UYGULAMA_OLCUMU)?.derleme?.kullaniciBasina?.sureMs,
    };
  }
  return {
    ad: 'makine-basina',
    kok: KURULUM,
    kurucuAdi: KURUCU_ADI,
    ekArgumanlar: [],
    olcumKapsami: (parca) => ({ derleme: parca }),
    oncekiSureMs: () => olcumOku(UYGULAMA_OLCUMU)?.derleme?.sureMs,
  };
}

async function derle({ dizinKipi, kullaniciBasina }) {
  const bas = Date.now();
  const hedef = hedefSec(kullaniciBasina);
  if (!fs.existsSync(path.join(KAYNAK, 'pg', 'bin', 'postgres.exe'))) {
    throw new Error('dist-kaynak yok ya da eksik; önce "node arac/paket-hazirla.mjs" koşulmalı');
  }
  if (!fs.existsSync(ELECTRON_BUILDER_CLI)) throw new Error('node_modules/electron-builder/cli.js yok');
  if (kullaniciBasina && !fs.existsSync(path.join(KOK, KULLANICI_YAPILANDIRMASI))) {
    throw new Error(`${KULLANICI_YAPILANDIRMASI} yok`);
  }
  const surum = surumOku();
  if (!IZINLI_SURUMLER.includes(surum)) throw new Error(`package.json sürümü ${IZINLI_SURUMLER.join(' ya da ')} olmalı (bulunan: ${surum})`);

  const gunlukYolu = path.join(hedef.kok, `derleme-${surum}.log`);
  const argumanlar = [
    ...(dizinKipi ? ['--win', '--x64', '--dir', '--publish', 'never'] : ['--win', 'nsis', '--x64', '--publish', 'never']),
    ...hedef.ekArgumanlar,
  ];
  console.log(`DERLEME_ADIM electron-builder basliyor surum=${surum} kip=${dizinKipi ? 'dizin' : 'nsis'} hedef=${hedef.ad}`);
  const kod = await electronBuilderKos(argumanlar, gunlukYolu);
  if (kod !== 0) throw new Error(`electron-builder çıkış kodu ${kod}:\n${gunlukKuyrugu(gunlukYolu)}`);

  const winUnpacked = path.join(hedef.kok, 'win-unpacked');
  const uygulamaExe = path.join(winUnpacked, 'IlkAdim.exe');
  if (!fs.existsSync(uygulamaExe)) throw new Error(`${path.basename(hedef.kok)}/win-unpacked/IlkAdim.exe üretilmedi`);
  if (dizinKipi) {
    console.log(`DERLEME_DIZIN_OK surum=${surum} hedef=${hedef.ad} sureMs=${Date.now() - bas}`);
    return 0;
  }

  const kurucuAdi = hedef.kurucuAdi(surum);
  const kurucu = path.join(hedef.kok, kurucuAdi);
  const blockmap = `${kurucu}.blockmap`;
  const latestYml = path.join(hedef.kok, 'latest.yml');
  for (const yol of [kurucu, blockmap, latestYml]) {
    if (!fs.existsSync(yol)) throw new Error(`${path.relative(hedef.kok, yol)} üretilmedi`);
  }
  const kurucuBilgisi = () => {
    const manifest = manifestOku(kurucu);
    return { dosya: kurucuAdi, bayt: fs.statSync(kurucu).size, manifest: manifest.seviye, manifestYontemi: manifest.yontem };
  };
  const sureMs = () => Date.now() - bas;

  if (surum === '0.1.0') {
    const surumKlasoru = path.join(hedef.kok, 'v0.1.0');
    klasoruSil(surumKlasoru);
    for (const yol of [kurucu, blockmap, latestYml]) kopyala(yol, path.join(surumKlasoru, path.basename(yol)));
    // Hedefin ölçüm alanı YENİDEN başlatılır: önceki koşuların kurucu011, latestYml ve winUnpacked alanları kalmasın.
    // Makine başına hedefte bu 'derleme'nin TAMAMIDIR (kullaniciBasina dahil), kullanıcı başına hedefte yalnız kullaniciBasina'dır.
    olcumYaz(hedef.olcumKapsami(null), UYGULAMA_OLCUMU);
    const bilgi = kurucuBilgisi();
    olcumYaz(hedef.olcumKapsami({ kurucu010: bilgi, sureMs: sureMs() }), UYGULAMA_OLCUMU);
    console.log(`DERLEME_OK surum=${surum} kurucuBayt=${bilgi.bayt} sureMs=${sureMs()}`);
    return 0;
  }

  // 0.1.1: güncelleme sunucusunun kökü. Ayrımsal indirme için ESKİ sürümün blockmap'i de aynı adreste durur.
  const eskiBlockmap = path.join(hedef.kok, 'v0.1.0', `${hedef.kurucuAdi('0.1.0')}.blockmap`);
  if (!fs.existsSync(eskiBlockmap)) throw new Error('v0.1.0 blockmap yok; önce sürüm 0.1.0 derlenmeliydi');
  const guncellemeKlasoru = path.join(hedef.kok, 'guncelleme');
  klasoruSil(guncellemeKlasoru);
  for (const yol of [latestYml, kurucu, blockmap, eskiBlockmap]) kopyala(yol, path.join(guncellemeKlasoru, path.basename(yol)));

  const bilgi = kurucuBilgisi();
  const yml = latestYmlOku(path.join(guncellemeKlasoru, 'latest.yml'));
  const acik = klasorOlc(winUnpacked);
  const exeManifest = manifestOku(uygulamaExe);
  const onceki = hedef.oncekiSureMs();
  const toplamSure = (typeof onceki === 'number' ? onceki : 0) + sureMs();
  olcumYaz(
    hedef.olcumKapsami({
      kurucu011: bilgi,
      latestYml: yml,
      winUnpacked: { bayt: acik.bayt, dosya: acik.dosya, exeManifest: exeManifest.seviye, exeManifestYontemi: exeManifest.yontem },
      sureMs: toplamSure,
    }),
    UYGULAMA_OLCUMU,
  );
  console.log(`DERLEME_OK surum=${surum} kurucuBayt=${bilgi.bayt} sureMs=${toplamSure}`);
  return 0;
}

// --- komut satırı -----------------------------------------------------------------------------------------------------

function kullanimYaz() {
  console.error('Kullanım: node arac/paket-hazirla.mjs [derle [--dizin] [--kullanici-basina] | vcruntime | tarama]');
}

// derle kipinin izinli bayrakları DERLE_BAYRAKLARI'dır; birleşebilirler, sıra serbesttir. vcruntime ve tarama hiç bayrak almaz.
// Başka bayrak ya da komut kullanım hatasıdır (çıkış 2).
async function main(argumanlar) {
  const [komut, ...bayraklar] = argumanlar;
  if (komut === undefined) return paketHazirla();
  if (komut === 'derle' && bayraklar.every((b) => DERLE_BAYRAKLARI.has(b))) {
    return derle({ dizinKipi: bayraklar.includes('--dizin'), kullaniciBasina: bayraklar.includes('--kullanici-basina') });
  }
  if (komut === 'vcruntime' && bayraklar.length === 0) return vcRuntimeAdimi();
  if (komut === 'tarama' && bayraklar.length === 0) return taramaAdimi();
  kullanimYaz();
  return 2;
}

if (import.meta.main) {
  main(process.argv.slice(2)).then(
    (kod) => {
      process.exitCode = kod;
    },
    (hata) => {
      console.error(`PAKET_HATA ${hata.message}`);
      process.exitCode = 1;
    },
  );
}
