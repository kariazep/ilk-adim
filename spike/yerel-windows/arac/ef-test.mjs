// Edge Function Node kabuğu sınaması (deneme D4a; D4c'de dördüncü Edge Function eklendi):
// supabase/functions altındaki dört Edge Function'ı (health, manage-fees, manage-child-documents,
// document-pdf) Deno OLMADAN, Node 24'te kaynak koda tek satır dokunmadan koşturur ve ürünün
// kullandığı supabase-js `functions.invoke` ile gerçek PostgREST ve gömülü kümeye karşı çağırır.
//
//   node spike/yerel-windows/arac/ef-test.mjs      (depo kökünden; yollar dosyanın yerinden bulunur)
//
// Ön koşul: gömülü küme ve PostgREST (127.0.0.1:54402) çalışıyor olmalı; 54413 ile 54421-54424
// portları boş olmalı (değilse çıkış 1, hiçbir şey başlatılmaz). Bu araç PostgREST'i ve kümeyi
// BAŞLATMAZ ve DURDURMAZ (Fable'ındır); 54403'teki ağ geçidine de dokunmaz.
//
// Sıra: kendi ağ geçidi örneği 54413'te başlar (pid ve günlük veri/gecit-54413.*, 54403'ünkilere
// dokunulmaz) -> rate_limits taban sayımı -> dört Edge Function başlar (arac/ef-kos.mjs) -> çağrılar
// -> rate_limits temizliği -> finally: Edge Function'lar ve ağ geçidi kapanır, portlar ve pid
// dosyaları denetlenir. Edge Function'ların SUPABASE_URL değeri 54413'tür.
//
// Çağrılar (kaynak koddan okundu; yazma eylemleri KOŞULMAZ):
//   health               GET (Edge Function yalnız GET kabul eder; invoke varsayılanı POST olurdu).
//   manage-fees          salt-okuma eylemi yok; generate-invoices dry_run (RPC'nin dry_run dalı
//                        insert ve audit YAPMAZ). invoices sayımı önce / sonra aynı olmalı.
//   manage-child-documents  200 dönen her yol storage çağırır; ağ geçidinde /storage/v1 yok (404).
//                        En yakın okuma sign-view; gerçek durum yazılır, taklit EKLENMEZ.
//                        docsZincir bayrağı (kullanıcı kararı 2026-11-09, ölçüt A3'): EF yanıtı 404
//                        nesne_bulunamadi VE kimlik -> rol -> RLS zinciri storage çağrısına dek 200:
//                        ağ geçidi günlüğünde en az dört halka, ilk üçü 200 (auth/v1/user,
//                        ef_rol_baglami, children), dördüncüsü storage/v1/object/sign 404.
//   yetkisizVeli         bayrak: veli JWT'siyle manage-fees 401 VE Authorization başlığı olmayan manage-fees
//                        çağrısı 401 VE manage-child-documents anon 401. Seed'de veli `parent` rolüyle okulun
//                        ÜYESİDİR: manage-fees 401'ini EF'in rol kapısı verir (üye olmayan kullanıcı değil).
//   document-pdf (D4c)   generate (veli-sozlesmesi) ve receipt (payment ...0401) PDF'i Node'da ÜRETİR; yükleme
//                        adımında ağ geçidinde /storage/v1 yok (404) -> EF 500 `bilinmeyen` ve günlükte
//                        `document-pdf: uploadError`. generated_documents, audit_log ve log_communication satırı
//                        YAZILMAZ. sign-view okumadır (rastgele id -> 404 `bulunamadi`).
//                        pdfZincir bayrağı: generate 500 `bilinmeyen` VE zincirde kimlik 200 ve
//                        get_registration_form_data 200 VE SON halka storage/v1/object/documents/... 404 VE
//                        günlükte uploadError VE pdfUretimMs >= 1 VE receipt için aynı (get_receipt_data 200,
//                        son halka storage 404). pdfUretimMs = RPC yanıtının kapanışı ile depo isteğinin
//                        başlangıcı arasındaki fark (tembel import + font gömme + çizim + kaydetme).
//                        Zincirde depo yolu tam görünsün diye uzunYolSinifi kullanılır (UUID'ler :id olur).
//   pdfYetkisiz          bayrak: document-pdf generate veli JWT'siyle 401 (veli üyedir; 401'i
//                        get_registration_form_data RPC'sinin `org.admin` kapısı verir) VE Authorization
//                        başlığı olmayan çağrı 401 VE anon JWT'siyle 401 (ağ geçidi anon jetonuna
//                        GET /auth/v1/user için 403 döner, EF auth.getUser hatasında 401 verir) VE sign-view
//                        rastgele id 404 `bulunamadi`.
//
// manage-fees + anon çağrısı BAYRAK DEĞİLDİR; ölçülür ve efler['manage-fees'].yetkisiz alanında
// belgelenir (500 beklenir): anon rolünün generate_invoices(jsonb) üzerinde EXECUTE hakkı yoktur,
// PostgREST 42501 döner, EF errorResponse bunu eşleyemez ve 500 bilinmeyen verir (üründe de aynı).
//
// rate_limits: document-pdf anahtarlarının penceresi 3600 sn'dir (generate ve receipt için
// document-pdf:<okul> 60, sign-view için document-pdf-view:<kullanıcı> 300 istek; pencere SAAT başına
// yuvarlanır), health'inki 60 sn. Temizlik alt sınırı bu yüzden koşu başının SAAT başıdır (dakika başı
// olsaydı bu satırlar "üretilen" sayılmaz, silinmez ve temizlik başarısız olurdu).
//
// Çıktı: olcum/d4-ef.json (baştan yazılır) ve stdout'un SON satırı:
//   EF_OK health=<0|1> fees=<0|1> docsZincir=<0|1> yetkisizVeli=<0|1> pdfZincir=<0|1> pdfYetkisiz=<0|1> kaynakDegisti=<n>
// Çıkış kodu 0 = altı bayrak 1 VE kaynakDegisti 0 VE temizlik tamam; aksi 1. İlerleme stderr'e gider.
// JSON'a ve çıktıya tam jeton, gizli değer ya da yığın izi girmez; metinler tek satıra indirilir,
// maskelenir, satır numaralı atıflardan arındırılır ve en çok 300 karakter olur.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import * as efKos from './ef-kos.mjs';
import * as gecit from './gecit.mjs';
import * as jwt from './jwt.mjs';
import { olcumYaz } from './olcum.mjs';
import { KOK, PAROLA_DOSYASI, VERI } from './pg-ortak.mjs';
import * as postgrest from './postgrest.mjs';

const OLCUM_ADI = 'd4-ef.json';
const OLCUM_YOLU = path.join(KOK, 'olcum', OLCUM_ADI);
const DEPO = path.resolve(KOK, '..', '..');
// Ürün bağımlılığı: deneme package.json'una eklenmez, kurulu kopyadan yüklenir.
const SUPABASE_JS = path.join(DEPO, 'apps', 'web', 'node_modules', '@supabase', 'supabase-js');

const GECIT_PORTU = 54413;
const GECIT_ADRESI = `http://${postgrest.DINLEME_ADRESI}:${GECIT_PORTU}`;
const GECIT_PID = path.join(VERI, 'gecit-54413.pid');
const GECIT_GUNLUK = path.join(VERI, 'gecit-54413.log');
const FABLE_PID_DOSYALARI = [path.join(VERI, 'gecit.pid'), path.join(VERI, 'postgrest.pid')];
const EF_ADLARI = ['health', 'manage-fees', 'manage-child-documents', 'document-pdf'];
const ISTEK_ZAMAN_ASIMI_MS = 15000;
const YINELEME_BEKLEME_MS = 1000;
// rate_limits temizliğinin alt sınırı koşu başının SAAT başıdır: document-pdf anahtarları 3600 sn'lik
// pencereyle yazılır (pencere başlangıcı saat başına yuvarlanır), dakika başı kullanılsaydı o satırlar
// "üretilen" sayılmaz ve silinmezdi. Taban sayımda bulunmayan satırlar yine yalnız koşunun üretimidir.
const TEMIZLIK_PENCERE_SN = 3600;
const JETON_OMRU_SN = 3600;
const PDF_GUNLUGU = path.join(VERI, 'ef-document-pdf.log');
// document-pdf yükleme halkası: depo yolu uzunYolSinifi ile tam görünür, ağ geçidinde /storage/v1 yoktur (404).
const PDF_YUKLEME_HALKASI = /^POST storage\/v1\/object\/documents\/.+ 404$/;

// Seed sabitleri (supabase/seed.sql): tek okul ve dört kullanıcı.
const ORG_ID = '90000000-9999-0000-0000-000000000000';
const OWNER = { sub: '90000000-0000-0000-0000-000000000001', email: 'demo-mudur@ornek.local' };
const VELI = { sub: '90000000-0000-0000-0000-000000000003', email: 'demo-veli@ornek.local' };
// Tohumdaki tahsilat satırı (okul ORG_ID, fatura ...0302): document-pdf receipt çağrısının payment_id değeri.
const MAKBUZ_ODEME_ID = '90000000-9999-0000-0000-000000000401';

// electron/kopru-test.mjs ve arac/akis-test.mjs ile aynı süzgeç: dosya adı + iki nokta / satır + numara atfı.
const ATIF_DESENI = /\.(mjs|cjs|js|ts|tsx|sql|md|json|html)(?::| satır )\d+/g;
const JETON_DESENI = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const UUID_DESENI = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_ALT_DIZE_DESENI = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

let createClient = null;

// --- yardımcılar ----------------------------------------------------------------------------

// JSON'a ve stdout'a giden her metin buradan geçer: tek satır, gizli değerler ve jetonlar ***,
// atıflar kırpılmış (eşleşme kalmayana dek: iki sayılı bir atıf tek geçişte tek sayılıya iner,
// ikinci geçiş onu da siler), en çok 300 karakter. Sıra: maskele, kes, atıfı kırp.
function temiz(metin, sinir = 300) {
  let sonuc = String(metin ?? '').split('\n')[0];
  sonuc = postgrest.maskele(sonuc).replace(JETON_DESENI, '***').slice(0, sinir);
  let onceki;
  do {
    onceki = sonuc;
    sonuc = sonuc.replace(ATIF_DESENI, '.$1');
  } while (sonuc !== onceki);
  return sonuc;
}

function postgrestHatasi(hata) {
  return temiz([hata?.code, hata?.message].filter(Boolean).join(' '));
}

function yuvarla(deger) {
  return Math.round(deger * 100) / 100;
}

function dosyaBoyutu(yol) {
  try {
    return fs.statSync(yol).size;
  } catch {
    return 0;
  }
}

function dosyaMetni(yol) {
  try {
    return fs.readFileSync(yol, 'utf8').trim();
  } catch {
    return null;
  }
}

function zamanAsimliFetch(girdi, init = {}) {
  const zaman = AbortSignal.timeout(ISTEK_ZAMAN_ASIMI_MS);
  return fetch(girdi, { ...init, signal: init.signal ? AbortSignal.any([init.signal, zaman]) : zaman });
}

// anon istemcide Authorization verilmez (supabase-js apikey'i Bearer olarak kendisi ekler, rol yine
// anon); diğerlerinde verilen jeton Authorization olur. Hiçbirinde oturum saklanmaz.
function istemciKur(apikey, bearer) {
  const global = { fetch: zamanAsimliFetch };
  if (bearer !== null) global.headers = { Authorization: `Bearer ${bearer}` };
  return createClient(GECIT_ADRESI, apikey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global,
  });
}

// "Bugün" İstanbul takvim günü (YYYY-MM-DD): generate_invoices aynı saat dilimini kullanır.
function istanbulBugunu() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

// functions.invoke sonucu: durum kodu `response?.status ?? error?.context?.status`; HTTP hatasında gövde
// error.context.json() ile okunur. Ağ hatasında (durum yok) bir kez yinelenir. Dönen gövde HAM'dır:
// çağıran yalnız adlandırdığı alanları özetler.
async function cagir(istemci, ad, secenekler) {
  const bas = performance.now();
  for (let deneme = 1; ; deneme += 1) {
    const { data, error, response } = await istemci.functions.invoke(ad, secenekler);
    const durum = response?.status ?? error?.context?.status ?? null;
    let govde = data;
    if (error && typeof error.context?.json === 'function') {
      govde = await error.context.json().catch(() => null);
    }
    if (durum === null && deneme < 2) {
      console.error(`EF_YINELEME ${ad}: ağ hatası, ${YINELEME_BEKLEME_MS / 1000} sn sonra bir kez daha`);
      await postgrest.uyku(YINELEME_BEKLEME_MS);
      continue;
    }
    return { durum, govde, hata: error && durum === null ? temiz(error.message) : null, ms: performance.now() - bas };
  }
}

const hataGovdesi = (govde) => ({ error: typeof govde?.error === 'string' ? temiz(govde.error) : null });

async function satirSayisi(istemci, tablo) {
  const yanit = await istemci.from(tablo).select('*', { count: 'exact', head: true });
  if (yanit.error) throw new Error(`${tablo} sayımı: ${postgrestHatasi(yanit.error)}`);
  return yanit.count;
}

async function ilkId(istemci, tablo, suzgec) {
  let sorgu = istemci.from(tablo).select('id').eq('organization_id', ORG_ID);
  sorgu = suzgec(sorgu).order('id').limit(1);
  const yanit = await sorgu;
  if (yanit.error) throw new Error(`${tablo} okuması: ${postgrestHatasi(yanit.error)}`);
  const id = yanit.data?.[0]?.id;
  if (typeof id !== 'string') throw new Error(`${tablo}: seed satırı bulunamadı`);
  return id;
}

// --- ağ geçidi günlüğü (54413) --------------------------------------------------------------

// Satır biçimi `<ISO zaman> <YÖNTEM> <yol> <durum> <ms>`: ağ geçidi satırı yanıt KAPANINCA yazar, yani
// zaman yanıtın kapanış anıdır ve isteğin başlangıcı zaman - ms olur.
function gunlukSatirlari(baslangicBayt) {
  let tampon;
  try {
    tampon = fs.readFileSync(GECIT_GUNLUK);
  } catch {
    return [];
  }
  return tampon
    .subarray(Math.min(baslangicBayt, tampon.length))
    .toString('utf8')
    .split('\n')
    .filter((satir) => satir !== '' && !satir.startsWith('#'))
    .map((satir) => {
      const [zaman = '', yontem = '-', yol = '-', durum = '-', sure = ''] = satir.split(' ');
      return { zaman, yontem, yol, durum, ms: Number(sure) };
    });
}

// Yol sınıfı: ilk en çok dört parça, kimlik (UUID) görünce kesilir; başlık ve sorgu yok.
function yolSinifi(yol) {
  const sinif = [];
  for (const parca of yol.split('/').filter(Boolean)) {
    if (UUID_DESENI.test(parca) || sinif.length >= 4) break;
    sinif.push(parca);
  }
  return sinif.join('/');
}

// Uzun yol sınıfı (D4c, YALNIZ document-pdf zincirleri): tüm parçalar tutulur (kesme yok) ve her parçadaki
// UUID alt dizeleri :id olur. Gerekçe (ölçüldü): yolSinifi en çok dört parça tutar, depo yüklemesini
// `POST storage/v1/object/documents 404` yapar ve yükleme halkası deseni (PDF_YUKLEME_HALKASI) ona
// eşleşmez; uzun sınıfla halka `POST storage/v1/object/documents/:id/children/:id/uretilen/
// veli-sozlesmesi/:id.pdf 404` olur. JSON'a UUID yazılmaz.
function uzunYolSinifi(yol) {
  return yol
    .split('/')
    .filter(Boolean)
    .map((parca) => parca.replace(UUID_ALT_DIZE_DESENI, ':id'))
    .join('/');
}

// Dış çağrının günlük satırı (ağ geçidi yanıt kapanınca yazar) görünene dek en çok 1,5 sn bekler.
async function dissalCagriGunluguBekle(baslangicBayt) {
  for (let i = 0; i < 30; i += 1) {
    if (gunlukSatirlari(baslangicBayt).some((satir) => satir.yol.startsWith('/functions/v1/'))) return;
    await postgrest.uyku(50);
  }
}

// satirlar: zincire giren (süzgeçten geçen) ham günlük satırları; zincir: aynı satırların `<YÖNTEM> <sınıf> <durum>` hâli.
async function zincirli(is, { yolSinifi: siniflayici = yolSinifi } = {}) {
  const baslangicBayt = dosyaBoyutu(GECIT_GUNLUK);
  const sonuc = await is();
  await dissalCagriGunluguBekle(baslangicBayt);
  const satirlar = gunlukSatirlari(baslangicBayt).filter((satir) => !satir.yol.startsWith('/functions/v1/'));
  const zincir = satirlar.map((satir) => `${satir.yontem} ${siniflayici(satir.yol)} ${satir.durum}`);
  return { sonuc, zincir, satirlar };
}

// Bir dosyanın verilen bayttan sonraki metni (yoksa boş dize).
function gunlukMetni(yol, baslangicBayt) {
  try {
    const tampon = fs.readFileSync(yol);
    return tampon.subarray(Math.min(baslangicBayt, tampon.length)).toString('utf8');
  } catch {
    return '';
  }
}

// PDF üretim süresi: son get_registration_form_data RPC yanıtının kapanışından ilk depo isteğinin
// başlangıcına (zaman damgası zaten KAPANIŞ anıdır: başlangıç = zaman - ms) kadar geçen ms. Satır yoksa
// ya da zaman çözülemezse null.
function pdfUretimSuresi(satirlar) {
  const rpc = [...satirlar].reverse().find((satir) => satir.yol === '/rest/v1/rpc/get_registration_form_data');
  const yukleme = satirlar.find((satir) => satir.yol.startsWith('/storage/v1/object/documents/'));
  if (rpc === undefined || yukleme === undefined) return null;
  const sure = Math.round(Date.parse(yukleme.zaman) - yukleme.ms - Date.parse(rpc.zaman));
  return Number.isFinite(sure) ? sure : null;
}

// --- rate_limits temizliği ------------------------------------------------------------------

async function rateLimitSatirlari(servis) {
  const yanit = await servis.from('rate_limits').select('key, window_start, count');
  if (yanit.error) throw new Error(`rate_limits okuması: ${postgrestHatasi(yanit.error)}`);
  return yanit.data ?? [];
}

const satirKimligi = (satir) => `${satir.key}|${satir.window_start}`;

// Taban sayımda bulunmayan ve koşu başı pencere başlangıcından (saat başı) sonraki satırlar koşunun
// üretimidir (beklenen anahtarlar: health:unknown, çünkü Node istemcisi x-forwarded-for göndermez;
// document-pdf:<okul> ve document-pdf-view:<owner kullanıcısı>); servis rolüyle silinir.
async function rateLimitTemizle(servis, tabanSatirlari, pencereBasi, oncekiSayim) {
  const kimlikler = new Set(tabanSatirlari.map(satirKimligi));
  const simdiki = await rateLimitSatirlari(servis);
  // PostgREST zaman damgasını '+00:00' ile, pencereBasi '.000Z' ile yazar: dizge değil zaman karşılaştırılır.
  const pencereMs = Date.parse(pencereBasi);
  const uretilen = simdiki.filter(
    (satir) => !kimlikler.has(satirKimligi(satir)) && Date.parse(satir.window_start) >= pencereMs,
  );
  const artan = simdiki.filter((satir) => kimlikler.has(satirKimligi(satir)));
  const artanOnce = new Map(tabanSatirlari.map((satir) => [satirKimligi(satir), satir.count]));
  let silinen = 0;
  const anahtarlar = new Set();
  for (const satir of uretilen) {
    const yanit = await servis
      .from('rate_limits')
      .delete()
      .eq('key', satir.key)
      .eq('window_start', satir.window_start)
      .select('key');
    if (yanit.error) throw new Error(`rate_limits silme: ${postgrestHatasi(yanit.error)}`);
    silinen += yanit.data?.length ?? 0;
    anahtarlar.add(satir.key);
  }
  const sonrakiSayim = await satirSayisi(servis, 'rate_limits');
  return {
    tablo: 'rate_limits',
    silinen,
    // Anahtarlardaki UUID'ler (okul, kullanıcı) JSON'a yazılmaz: document-pdf:<id>, document-pdf-view:<id>.
    anahtarlar: [...anahtarlar].map((anahtar) => temiz(anahtar.replace(UUID_ALT_DIZE_DESENI, '<id>'), 60)).sort(),
    oncekiSayim,
    sonrakiSayim,
    // Tabandaki satırlar silinmez; sayaçları koşuyla artmışsa burada görünür.
    artanOncekiSatir: artan.filter((satir) => satir.count !== artanOnce.get(satirKimligi(satir))).length,
  };
}

// --- gizli değer taraması -------------------------------------------------------------------

// Üç gizli dosyanın ilk 12 karakteri ve service_role JWT'sinin imza parçası, EF ve ağ geçidi günlüklerinde
// aranır. YALNIZ SAYI döner: aranan değerler ve bulunan metin hiçbir yere yazılmaz.
function gizliSizintiSay(servisAnahtar) {
  const aranan = [
    ...['.jwt-gizli', '.parola-authenticator'].map((ad) => dosyaMetni(path.join(VERI, ad))),
    dosyaMetni(PAROLA_DOSYASI),
  ]
    .filter((deger) => typeof deger === 'string' && deger.length >= 12)
    .map((deger) => deger.slice(0, 12));
  const imza = servisAnahtar.split('.')[2];
  if (typeof imza === 'string' && imza.length >= 12) aranan.push(imza);
  const gunlukler = [...EF_ADLARI.map((ad) => path.join(VERI, `ef-${ad}.log`)), GECIT_GUNLUK];
  let sayi = 0;
  for (const yol of gunlukler) {
    const metin = dosyaMetni(yol) ?? '';
    for (const deger of aranan) sayi += metin.split(deger).length - 1;
  }
  return sayi;
}

// git SÜREÇ ortamıyla koşar (kisitliOrtam PATH'inde git yoktur); yalnız salt-okuma.
function kaynakDegisenSayisi() {
  const sonuc = spawnSync('git', ['--no-optional-locks', 'diff', '--name-only', 'HEAD', '--', 'supabase/functions'], {
    cwd: DEPO,
    encoding: 'utf8',
    timeout: 30000,
    windowsHide: true,
  });
  if (sonuc.error || sonuc.status !== 0) return null;
  return sonuc.stdout.split('\n').filter((satir) => satir.trim() !== '').length;
}

// --- ana akış -------------------------------------------------------------------------------

const YAZMA_GEREKCESI = {
  health: 'health yazma eylemi sunmaz: yalnız GET kabul eder',
  'manage-fees':
    'yazma eylemleri (save-plan, generate-invoices, record-payment, cancel-invoice, save-adjustment, delete-adjustment, update-invoice-items) deneme_ önekli OLMAYAN satır yazar (audit_log, invoices); deneme kuralı yazmayı yasaklar',
  'manage-child-documents':
    'yazma eylemleri (request-upload, finalize, delete) storage ister; ağ geçidinde /storage/v1 yok ve taklit eklenmez',
  'document-pdf':
    'generate ve receipt yazma eylemleridir ama depo yüklemesinde (ağ geçidinde /storage/v1 yok, 404) 500 ile düşer: generated_documents, audit_log ve log_communication satırı YAZILMAZ; sign-view okumadır',
};

async function calistir() {
  const baslangic = performance.now();
  fs.rmSync(OLCUM_YOLU, { force: true });

  const parca = {
    kabuk: {
      node: process.version,
      tsStrip: process.features.typescript,
      kanca: 'module.register (arac/ef-kanca.mjs, resolve)',
    },
    efler: Object.fromEntries(EF_ADLARI.map((ad) => [ad, { port: gecit.EF_PORTLARI[ad], yazma: null, yazmaGerekce: YAZMA_GEREKCESI[ad] }])),
  };
  const bayrak = { health: false, fees: false, docsZincir: false, yetkisizVeli: false, pdfZincir: false, pdfYetkisiz: false };
  const hatalar = [];
  let temizlikTamam = true;
  let gecitSurucusu = null;
  let calisan = null;
  let servis = null;
  let tabanSatirlari = [];
  let oncekiSayim = null;
  const fablePidOnce = FABLE_PID_DOSYALARI.map(dosyaMetni);
  const pencereBasi = new Date(Math.floor(Date.now() / 1000 / TEMIZLIK_PENCERE_SN) * TEMIZLIK_PENCERE_SN * 1000).toISOString();
  const anonAnahtar = jwt.anon(JETON_OMRU_SN);
  const servisAnahtar = jwt.servis(JETON_OMRU_SN);

  try {
    // Ön koşul: PostgREST açık; bizim portlarımız boş.
    if (!(await postgrest.portAcikMi(postgrest.POSTGREST_PORTU))) {
      throw new Error(`127.0.0.1:${postgrest.POSTGREST_PORTU} kapalı: PostgREST çalışmıyor (Fable başlatır)`);
    }
    for (const port of [GECIT_PORTU, ...Object.values(gecit.EF_PORTLARI)]) {
      if (await postgrest.portAcikMi(port)) throw new Error(`127.0.0.1:${port} dolu: önce kapatılmalı`);
    }
    ({ createClient } = createRequire(import.meta.url)(SUPABASE_JS));

    gecitSurucusu = await gecit.baslat({ port: GECIT_PORTU, pidDosyasi: GECIT_PID, gunlukDosyasi: GECIT_GUNLUK });
    console.error(`EF_ADIM gecit 127.0.0.1:${GECIT_PORTU} basladi`);

    const ownerJeton = jwt.kullanici(OWNER.sub, OWNER.email, JETON_OMRU_SN);
    const veliJeton = jwt.kullanici(VELI.sub, VELI.email, JETON_OMRU_SN);
    const istemciler = {
      anon: istemciKur(anonAnahtar, null),
      owner: istemciKur(anonAnahtar, ownerJeton),
      veli: istemciKur(anonAnahtar, veliJeton),
    };
    servis = istemciKur(servisAnahtar, servisAnahtar);

    // Taban: rate_limits satırları (EF'ler başlamadan), seed kimlikleri ve invoices sayımı.
    tabanSatirlari = await rateLimitSatirlari(servis);
    oncekiSayim = await satirSayisi(servis, 'rate_limits');
    const planId = await ilkId(servis, 'fee_plans', (sorgu) => sorgu.eq('is_active', true));
    const cocukId = await ilkId(servis, 'children', (sorgu) => sorgu.is('deleted_at', null));
    const faturaOnce = await satirSayisi(servis, 'invoices');

    calisan = await efKos.baslat(EF_ADLARI, { supabaseUrl: GECIT_ADRESI, anonAnahtar, servisAnahtar });
    for (const ad of EF_ADLARI) {
      parca.efler[ad].hazirlikMs = calisan.efler[ad].hazirlikMs;
      console.error(`EF_ADIM ${ad} hazir ${calisan.efler[ad].hazirlikMs} ms (port ${calisan.efler[ad].port})`);
    }

    // (1) health: herkese açık, GET.
    {
      const k = await cagir(istemciler.owner, 'health', { method: 'GET' });
      parca.efler.health.ilkIstekMs = yuvarla(k.ms);
      parca.efler.health.saltOkuma = {
        eylem: 'GET',
        status: k.durum,
        govdeOzeti: { ok: k.govde?.ok ?? null, sha: typeof k.govde?.sha === 'string' ? temiz(k.govde.sha, 60) : null },
      };
      if (k.hata) hatalar.push(`health: ${k.hata}`);
      bayrak.health = k.durum === 200 && k.govde?.ok === true;
      // health herkese açıktır (verify_jwt kapalı): anon çağrıda da 200 beklenir; bilgi için ölçülür.
      const anon = await cagir(istemciler.anon, 'health', { method: 'GET' });
      parca.efler.health.yetkisiz = {
        status: anon.durum,
        jeton: 'anon',
        govdeOzeti: { ok: anon.govde?.ok ?? null },
        not: 'herkese açık uç: 200 beklenir',
      };
      console.error(`EF_ADIM health ${bayrak.health ? 'tamam' : 'BAŞARISIZ'} durum ${k.durum}, anon ${anon.durum}`);
    }

    // (2) manage-fees: generate-invoices dry_run (salt-okuma karşılığı) + yetkisiz çağrılar.
    {
      const govde = {
        action: 'generate-invoices',
        payload: {
          organization_id: ORG_ID,
          fee_plan_id: planId,
          due_date: istanbulBugunu(),
          child_ids: [cocukId],
          dry_run: true,
        },
      };
      const k = await cagir(istemciler.owner, 'manage-fees', { body: govde });
      const faturaSonra = await satirSayisi(servis, 'invoices');
      const satirlar = k.govde?.data?.satirlar;
      parca.efler['manage-fees'].ilkIstekMs = yuvarla(k.ms);
      parca.efler['manage-fees'].saltOkuma = {
        eylem: 'generate-invoices (dry_run)',
        status: k.durum,
        govdeOzeti: { dry_run: k.govde?.data?.dry_run ?? null, satir: Array.isArray(satirlar) ? satirlar.length : null },
        faturaSayimi: { once: faturaOnce, sonra: faturaSonra },
      };
      if (k.hata) hatalar.push(`manage-fees: ${k.hata}`);
      bayrak.fees =
        k.durum === 200 && k.govde?.data?.dry_run === true && Array.isArray(satirlar) && satirlar.length === 1 && faturaOnce === faturaSonra;

      // anon + manage-fees BAYRAK DEĞİLDİR, belgelenen ölçümdür: anon rolünün generate_invoices(jsonb)
      // EXECUTE hakkı yok -> PostgREST 42501 -> EF errorResponse eşleyemez -> 500 bilinmeyen.
      const anon = await cagir(istemciler.anon, 'manage-fees', { body: govde });
      parca.efler['manage-fees'].yetkisiz = {
        status: anon.durum,
        jeton: 'anon',
        govdeOzeti: hataGovdesi(anon.govde),
        not: 'anon rolünün generate_invoices(jsonb) EXECUTE hakkı yok: PostgREST 42501, EF errorResponse eşleyemez, 500 bilinmeyen (belgelenen ölçüm; üründe de aynı)',
      };

      const veli = await cagir(istemciler.veli, 'manage-fees', { body: govde });
      parca.efler['manage-fees'].yetkisizVeli = { status: veli.durum, govdeOzeti: hataGovdesi(veli.govde) };

      // Authorization başlığı olmayan çağrı: supabase-js her zaman bir Authorization ekler, bu yüzden ham fetch.
      const basliksiz = await zamanAsimliFetch(`${GECIT_ADRESI}/functions/v1/manage-fees`, {
        method: 'POST',
        headers: { apikey: anonAnahtar, 'Content-Type': 'application/json' },
        body: JSON.stringify(govde),
      });
      const basliksizGovde = await basliksiz.json().catch(() => null);
      parca.efler['manage-fees'].yetkisizBasliksiz = { status: basliksiz.status, govdeOzeti: hataGovdesi(basliksizGovde) };
      console.error(
        `EF_ADIM manage-fees fees=${bayrak.fees ? 1 : 0} durum ${k.durum}; anon ${anon.durum}, veli ${veli.durum}, basliksiz ${basliksiz.status}`,
      );
    }

    // (3) manage-child-documents: sign-view (en yakın okuma); gerçek durum yazılır.
    {
      const yol = `${ORG_ID}/children/${cocukId}/veli-sozlesmesi/${crypto.randomUUID()}.pdf`;
      const { sonuc: k, zincir } = await zincirli(() =>
        cagir(istemciler.owner, 'manage-child-documents', { body: { action: 'sign-view', path: yol } }),
      );
      parca.efler['manage-child-documents'].ilkIstekMs = yuvarla(k.ms);
      parca.efler['manage-child-documents'].saltOkuma = {
        eylem: 'sign-view',
        status: k.durum,
        govdeOzeti: { ...hataGovdesi(k.govde), url: typeof k.govde?.url === 'string' ? 'var' : null },
      };
      parca.efler['manage-child-documents'].zincir = zincir;
      if (k.hata) hatalar.push(`manage-child-documents: ${k.hata}`);
      // docsZincir: EF 404 nesne_bulunamadi VE zincirin ilk üç halkası 200, dördüncüsü storage/v1/object/sign 404.
      bayrak.docsZincir =
        k.durum === 404 &&
        k.govde?.error === 'nesne_bulunamadi' &&
        zincir.length >= 4 &&
        zincir.slice(0, 3).every((halka) => / 200$/.test(halka)) &&
        zincir[3].includes('storage/v1/object/sign') &&
        / 404$/.test(zincir[3]);

      const anon = await cagir(istemciler.anon, 'manage-child-documents', { body: { action: 'sign-view', path: yol } });
      parca.efler['manage-child-documents'].yetkisiz = { status: anon.durum, jeton: 'anon', govdeOzeti: hataGovdesi(anon.govde) };
      console.error(`EF_ADIM manage-child-documents docsZincir=${bayrak.docsZincir ? 1 : 0} durum ${k.durum}; anon ${anon.durum}`);
    }

    // (4) document-pdf (D4c): generate ve receipt PDF'i Node'da üretir, depo yüklemesi ağ geçidinde 404 verir
    // (EF 500 bilinmeyen + günlükte uploadError); sign-view okumadır. Zincirler uzunYolSinifi ile ölçülür.
    {
      const uzun = { yolSinifi: uzunYolSinifi };
      const generateGovde = { action: 'generate', organization_id: ORG_ID, child_id: cocukId, form: 'veli-sozlesmesi' };
      const makbuzGovde = { action: 'receipt', organization_id: ORG_ID, payment_id: MAKBUZ_ODEME_ID };
      const pdf = parca.efler['document-pdf'];

      const gunlukOnce = dosyaBoyutu(PDF_GUNLUGU);
      const { sonuc: g, zincir: gZincir, satirlar: gSatirlar } = await zincirli(
        () => cagir(istemciler.owner, 'document-pdf', { body: generateGovde }),
        uzun,
      );
      pdf.ilkIstekMs = yuvarla(g.ms);
      pdf.generate = {
        status: g.durum,
        govdeOzeti: hataGovdesi(g.govde),
        zincir: gZincir,
        pdfUretimMs: pdfUretimSuresi(gSatirlar),
        gunlukUploadError: gunlukMetni(PDF_GUNLUGU, gunlukOnce).includes('document-pdf: uploadError'),
      };
      if (g.hata) hatalar.push(`document-pdf generate: ${g.hata}`);

      const { sonuc: r, zincir: rZincir } = await zincirli(
        () => cagir(istemciler.owner, 'document-pdf', { body: makbuzGovde }),
        uzun,
      );
      pdf.receipt = { status: r.durum, govdeOzeti: hataGovdesi(r.govde), zincir: rZincir };
      if (r.hata) hatalar.push(`document-pdf receipt: ${r.hata}`);

      const gorunum = await cagir(istemciler.owner, 'document-pdf', {
        body: { action: 'sign-view', organization_id: ORG_ID, id: crypto.randomUUID() },
      });
      pdf.signView = { status: gorunum.durum, govdeOzeti: hataGovdesi(gorunum.govde) };

      const veli = await cagir(istemciler.veli, 'document-pdf', { body: generateGovde });
      pdf.yetkisizVeli = { status: veli.durum, govdeOzeti: hataGovdesi(veli.govde) };

      // Authorization başlığı olmayan çağrı: supabase-js her zaman bir Authorization ekler, bu yüzden ham fetch.
      const basliksiz = await zamanAsimliFetch(`${GECIT_ADRESI}/functions/v1/document-pdf`, {
        method: 'POST',
        headers: { apikey: anonAnahtar, 'Content-Type': 'application/json' },
        body: JSON.stringify(generateGovde),
      });
      pdf.yetkisizBasliksiz = { status: basliksiz.status };

      // anon jetonu: not alanı ÖLÇÜLEN zincirden yazılır (beklenen neden ölçülmediyse gerçek zincir görünür).
      const { sonuc: anon, zincir: anonZincir } = await zincirli(
        () => cagir(istemciler.anon, 'document-pdf', { body: generateGovde }),
        uzun,
      );
      const kimlik403 = anonZincir.length === 1 && anonZincir[0] === 'GET auth/v1/user 403';
      pdf.yetkisiz = {
        status: anon.durum,
        jeton: 'anon',
        govdeOzeti: hataGovdesi(anon.govde),
        not: kimlik403
          ? 'ölçülen zincir: GET auth/v1/user 403 (ağ geçidi anon jetonunda sub iddiası olmadığı için 403 döner); EF auth.getUser hatasında 401 yetkisiz verir'
          : temiz(`beklenen neden (GET auth/v1/user 403) ölçülmedi; ölçülen zincir: ${anonZincir.join(' > ') || '(halka yok)'}`),
      };

      const sonHalka = (zincir) => PDF_YUKLEME_HALKASI.test(zincir[zincir.length - 1] ?? '');
      bayrak.pdfZincir =
        pdf.generate.status === 500 &&
        pdf.generate.govdeOzeti.error === 'bilinmeyen' &&
        gZincir.includes('GET auth/v1/user 200') &&
        gZincir.includes('POST rest/v1/rpc/get_registration_form_data 200') &&
        sonHalka(gZincir) &&
        pdf.generate.gunlukUploadError === true &&
        typeof pdf.generate.pdfUretimMs === 'number' &&
        pdf.generate.pdfUretimMs >= 1 &&
        pdf.receipt.status === 500 &&
        rZincir.includes('POST rest/v1/rpc/get_receipt_data 200') &&
        sonHalka(rZincir);
      bayrak.pdfYetkisiz =
        pdf.yetkisizVeli.status === 401 &&
        pdf.yetkisizBasliksiz.status === 401 &&
        pdf.yetkisiz.status === 401 &&
        pdf.signView.status === 404 &&
        pdf.signView.govdeOzeti.error === 'bulunamadi';
      console.error(
        `EF_ADIM document-pdf pdfZincir=${bayrak.pdfZincir ? 1 : 0} pdfYetkisiz=${bayrak.pdfYetkisiz ? 1 : 0}; generate ${g.durum} (PDF ${pdf.generate.pdfUretimMs} ms), receipt ${r.durum}, sign-view ${gorunum.durum}; veli ${veli.durum}, basliksiz ${basliksiz.status}, anon ${anon.durum}`,
      );
    }

    // yetkisizVeli: üç ölçüm de yapıldıktan sonra (manage-fees veli + başlıksız, manage-child-documents anon).
    bayrak.yetkisizVeli =
      parca.efler['manage-fees'].yetkisizVeli?.status === 401 &&
      parca.efler['manage-fees'].yetkisizBasliksiz?.status === 401 &&
      parca.efler['manage-child-documents'].yetkisiz?.status === 401;
    console.error(`EF_ADIM yetkisizVeli=${bayrak.yetkisizVeli ? 1 : 0}`);
  } catch (hata) {
    console.error(`EF_HATA ${temiz(hata?.message ?? hata)}`);
    hatalar.push(temiz(hata?.message ?? hata));
    temizlikTamam = false;
  } finally {
    // rate_limits artıkları: Edge Function'lar ve ağ geçidi hâlâ ayaktayken, servis rolüyle.
    if (servis !== null && oncekiSayim !== null) {
      try {
        parca.rateLimitTemizlik = await rateLimitTemizle(servis, tabanSatirlari, pencereBasi, oncekiSayim);
        if (parca.rateLimitTemizlik.sonrakiSayim !== oncekiSayim) temizlikTamam = false;
      } catch (hata) {
        console.error(`EF_HATA rate_limits temizliği: ${temiz(hata?.message ?? hata)}`);
        hatalar.push(`rate_limits temizliği: ${temiz(hata?.message ?? hata)}`);
        temizlikTamam = false;
      }
    }
    if (calisan !== null) {
      try {
        await calisan.durdur();
      } catch (hata) {
        console.error(`EF_HATA Edge Function'lar durdurulamadı: ${temiz(hata?.message ?? hata)}`);
        temizlikTamam = false;
      }
    }
    if (gecitSurucusu !== null) {
      try {
        await gecitSurucusu.durdur();
      } catch (hata) {
        console.error(`EF_HATA ağ geçidi durdurulamadı: ${temiz(hata?.message ?? hata)}`);
        temizlikTamam = false;
      }
    }
  }

  // Kapanış denetimleri: kendi portlarımız kapalı, pid dosyalarımız yok, Fable'ın pid dosyaları değişmedi.
  const portlar = [GECIT_PORTU, ...Object.values(gecit.EF_PORTLARI)];
  const portKapali = [];
  for (const port of portlar) portKapali.push(await postgrest.portKapanisiniBekle(port));
  const pidDosyalari = [GECIT_PID, ...EF_ADLARI.map((ad) => path.join(VERI, `ef-${ad}.pid`))];
  const pidKaldi = pidDosyalari.filter((yol) => fs.existsSync(yol)).length;
  const fablePidSonra = FABLE_PID_DOSYALARI.map(dosyaMetni);
  const fableAyni = fablePidOnce.every((deger, i) => deger === fablePidSonra[i]);
  if (!portKapali.every(Boolean) || pidKaldi !== 0 || !fableAyni) temizlikTamam = false;
  parca.kapanis = { portlarKapali: portKapali.every(Boolean), kalanPidDosyasi: pidKaldi, fablePidDosyalariAyni: fableAyni };

  const sizinti = gizliSizintiSay(servisAnahtar);
  parca.gizliTarama = { sizinti };
  if (sizinti !== 0) temizlikTamam = false;
  console.error(`EF_GIZLI_TARAMA sizinti=${sizinti}`);

  const kaynakDegisti = kaynakDegisenSayisi();
  parca.kaynakDegisti = kaynakDegisti;
  parca.bayraklar = bayrak;
  if (hatalar.length > 0) parca.hatalar = hatalar.slice(0, 10);
  parca.sureMs = Math.round(performance.now() - baslangic);
  try {
    olcumYaz(parca, OLCUM_ADI);
  } catch (hata) {
    console.error(`EF_HATA ölçüm yazılamadı: ${temiz(hata?.message ?? hata)}`);
    temizlikTamam = false;
  }

  const satir = `EF_OK health=${bayrak.health ? 1 : 0} fees=${bayrak.fees ? 1 : 0} docsZincir=${bayrak.docsZincir ? 1 : 0} yetkisizVeli=${bayrak.yetkisizVeli ? 1 : 0} pdfZincir=${bayrak.pdfZincir ? 1 : 0} pdfYetkisiz=${bayrak.pdfYetkisiz ? 1 : 0} kaynakDegisti=${kaynakDegisti ?? -1}`;
  const tamam = Object.values(bayrak).every(Boolean) && kaynakDegisti === 0 && temizlikTamam;
  return { satir, kod: tamam ? 0 : 1 };
}

if (import.meta.main) {
  calistir()
    .catch((hata) => {
      console.error(`EF_HATA ${temiz(hata?.message ?? hata)}`);
      return { satir: 'EF_OK health=0 fees=0 docsZincir=0 yetkisizVeli=0 pdfZincir=0 pdfYetkisiz=0 kaynakDegisti=-1', kod: 1 };
    })
    .then(({ satir, kod }) => {
      process.stdout.write(`${satir}\n`, () => process.exit(kod));
    });
}
