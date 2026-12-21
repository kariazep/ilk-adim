// pgTAP koşucusu (deneme kapısı DK-2): supabase/tests/database altındaki TÜM .sql
// dosyalarını gömülü kümeye karşı koşar, TAP çıktısını ayrıştırır ve ölçümü
// olcum/d3-pgtap.json dosyasına yazar. Eşik (geçen iddia oranı) bu aracın değil Fable'ın
// kararıdır: araç ÖLÇER; testleri ve migration'ları düzeltmez, onlara dokunmaz.
//
//   node arac/pgtap-kos.mjs [--dosya <ad>]
//
//   (argümansız)  dosyaların hepsi; ölçüm olcum/d3-pgtap.json dosyasına yazılır. Ölçüm
//                 dosyası tam koşu başında silinir (olcumYaz derin birleştirir, eski
//                 koşunun sınıf anahtarları kalırdı): dosya yalnız son tam koşuyu yansıtır.
//   --dosya <ad>  tek dosya (.sql eki yazılmasa da olur); ölçüm dosyasına YAZMAZ,
//                 başarısız iddiaların ayrıntısını stdout'a basar (tanı içindir).
//
// Nasıl koşar: her dosya psql'e STDIN'den verilir (psqlKos, -X -At -q -v ON_ERROR_STOP=1
// -f -; pg_prove'un --no-psqlrc --no-align --quiet --pset tuples_only=true --set
// ON_ERROR_STOP=1 bayraklarının karşılığı). Dosyalar sırayla koşar, paralel değil
// (fikstür kimlikleri çakışır) ve --single-transaction KULLANILMAZ: her dosya kendi
// begin ... rollback kalıbını taşır, kümede kalıcı bir şey bırakmaz. Koşucu kümeyi
// BAŞLATMAZ ve DURDURMAZ, pg_ctl çağırmaz; erişimi bir "select 1" ile denetler.
//
// Bir dosya "kırıldı" sayılır (pg_prove'un Dubious / Bad plan karşılığı) eğer psql çıkış
// kodu 0 değilse YA DA plan satırı yoksa YA DA plan satırı varken ok + not ok sayısı
// plana eşit değilse. Kırık dosyada da çıkan TAP satırları sayılır; zaman aşımı gibi
// psqlKos'un fırlattığı hatalar da o dosyayı kırık yapar ve koşu sürer.
//
// Gizli değerler: veri/.parola, veri/.parola-authenticator ve veri/.jwt-gizli yalnız
// bellekte okunur; JSON'a ve stdout'a giden her metinde değeri geçerse '***' olur. Aynı
// metinlerden "dosya adı + iki nokta (ya da 'satır') + sayı" biçimindeki atıflar
// kırpılır (satır numaralı atıf taraması olcum/*.json dosyalarını da kapsar).
//
// Çıkış kodu: 0 = bütün dosyalar işlendi (başarısız iddia ya da kırık dosya olsa da);
// 2 = koşucunun kendi hatası (küme erişilemiyor, test klasörü yok / boş, kötü argüman,
// yakalanmayan istisna). stdout'un EN SON satırı PGTAP ... özetidir; ondan sonra stdout'a
// hiçbir şey basılmaz (uyarılar stderr'e gider).
import fs from 'node:fs';
import path from 'node:path';
import { olcumYaz } from './olcum.mjs';
import { KOK, PAROLA_DOSYASI, VERI, psqlKos } from './pg-ortak.mjs';

const TEST_DIZINI = path.join(KOK, '..', '..', 'supabase', 'tests', 'database');
const OLCUM = 'd3-pgtap.json';
const OLCUM_YOLU = path.join(KOK, 'olcum', OLCUM);

const DOSYA_ZAMAN_ASIMI_MS = 600000;
const KUME_ZAMAN_ASIMI_MS = 30000;
const BASARISIZ_SINIRI = 20; // dosya başına saklanan başarısız iddia sayısı
const ACIKLAMA_SINIRI = 300;
const TANI_SINIRI = 500;
const HATA_SINIRI = 2000;
const SATIR_HATA_SINIRI = 200; // stdout'taki KIRILDI satırında hatanın ilk satırı

// Veri değişmezliği: koşudan önce ve sonra bu dört tablonun satır sayısı okunur.
const SAYIM_SQL =
  "select (select count(*) from public.children)||' '||(select count(*) from public.invoices)||' '||(select count(*) from public.classes)||' '||(select count(*) from auth.users)";

// TAP satırları, satır başından. Plan sayısı ikinci sayıdır (1..N).
const PLAN_DESENI = /^(\d+)\.\.(\d+)$/;
const OK_DESENI = /^ok (\d+)(?: - (.*))?$/;
const NOT_OK_DESENI = /^not ok (\d+)(?: - (.*))?$/;
const OZET_TANISI_DESENI = /^#\s*Looks like you\b/;

// psql NOTICE'inin devam satırları (DETAIL, HINT ...) NOTICE ile birlikte atılır.
const BILDIRIM_DEVAM_DESENI = /^(DETAIL|HINT|CONTEXT|QUERY|LOCATION):/;

// "dosya adı + iki nokta (ya da ' satır ') + sayı" atıfı (electron/kopru-test.mjs ile aynı kalıp).
const ATIF_DESENI = /\.(mjs|cjs|js|ts|tsx|sql|md|json|html)(?::| satır )\d+/g;

// Başarısız ya da kırılan dosyanın sınıfı: ilk eşleşen kazanır; eşleşme yoksa 'diger'.
// Metin küçük harfe bakılmadan aranır (hata iletileri büyük harf de taşıyabilir).
const SINIF_DESENLERI = [
  ['pg_net', /pg_net|\bnet\./i],
  ['vault', /vault|pgsodium/i],
  ['cron', /cron/i],
  ['realtime', /realtime/i],
  ['preload', /pgaudit|shared_preload|supautils/i],
  ['postgres-super', /superuser|rolsuper|set local role postgres/i],
  ['storage', /storage/i],
  ['auth', /auth\./i],
];
const SINIF_SIRASI = [...SINIF_DESENLERI.map(([sinif]) => sinif), 'diger'];

// ---------------------------------------------------------------------------
// Gizli değerler ve metin süzgeçleri
// ---------------------------------------------------------------------------

let gizliOnbellek = null;

function gizliDegerler() {
  if (gizliOnbellek) return gizliOnbellek;
  gizliOnbellek = [];
  for (const dosya of [PAROLA_DOSYASI, path.join(VERI, '.parola-authenticator'), path.join(VERI, '.jwt-gizli')]) {
    if (!fs.existsSync(dosya)) continue;
    const deger = fs.readFileSync(dosya, 'utf8').trim();
    if (deger !== '') gizliOnbellek.push(deger);
  }
  return gizliOnbellek;
}

function maskele(metin) {
  let sonuc = metin;
  for (const gizli of gizliDegerler()) sonuc = sonuc.split(gizli).join('***');
  return sonuc;
}

// Her değiştirme metni kısaltır, bu yüzden döngü biter. Döngü şart: iki sayı taşıyan
// bir atıf (dosya adı, iki nokta, sayı, iki nokta, sayı) ilk turda tek sayılı bir
// atıfa iner ve ikinci turda kalan da gider.
function atifKirp(metin) {
  let sonuc = metin;
  let onceki;
  do {
    onceki = sonuc;
    sonuc = sonuc.replace(ATIF_DESENI, '.$1');
  } while (sonuc !== onceki);
  return sonuc;
}

// JSON'a ve stdout'a giden her metin buradan geçer. Sıra önemli: önce maskele (kesme
// bir gizli değeri yarım bırakıp maskeden kaçıramasın), sonra kes, en son atıfı kırp
// (kesme, sayısının yalnız ilk hanesi kalmış yarım bir atıf bırakmış olabilir).
export function temizle(metin, sinir) {
  const duz = String(metin ?? '').replace(/\r\n/g, '\n');
  return atifKirp(maskele(duz).slice(0, sinir));
}

// psql stderr'i: NOTICE satırları (ve DETAIL / HINT / CONTEXT devam satırları) ile boş
// satırlar atılır. Her dosya 'extension "pgtap" already exists' bildirimini basar; asıl
// hatayı itmesin diye kalan satırlar özgün sırasıyla döner.
export function hataSatirlariniSuz(stderr) {
  const kalan = [];
  let bildirimIcinde = false;
  for (const ham of String(stderr ?? '').split('\n')) {
    const satir = ham.endsWith('\r') ? ham.slice(0, -1) : ham;
    if (satir.includes('NOTICE:')) {
      bildirimIcinde = true;
      continue;
    }
    if (bildirimIcinde && BILDIRIM_DEVAM_DESENI.test(satir)) continue;
    if (satir.trim() === '') continue;
    bildirimIcinde = false;
    kalan.push(satir);
  }
  return kalan.join('\n');
}

// ---------------------------------------------------------------------------
// TAP ayrıştırma ve dosya kaydı
// ---------------------------------------------------------------------------

// plan: ikinci sayı (plan satırı yoksa null). Tanı satırları (#) yalnız hemen önceki
// TAP satırı bir "not ok" ise o başarısızlığa eklenir; "# Looks like you ..." özet
// satırları tanıya girmez. Tanımsız satırlar (set_config dönüşleri vb.) yok sayılır.
export function tapAyristir(metin) {
  let plan = null;
  let ok = 0;
  let notOk = 0;
  const basarisizlar = [];
  let sonBasarisiz = null;
  for (const ham of String(metin ?? '').split('\n')) {
    const satir = ham.endsWith('\r') ? ham.slice(0, -1) : ham;
    let es = PLAN_DESENI.exec(satir);
    if (es) {
      if (plan === null) plan = Number(es[2]);
      sonBasarisiz = null;
      continue;
    }
    es = OK_DESENI.exec(satir);
    if (es) {
      ok += 1;
      sonBasarisiz = null;
      continue;
    }
    es = NOT_OK_DESENI.exec(satir);
    if (es) {
      notOk += 1;
      sonBasarisiz = null;
      if (basarisizlar.length < BASARISIZ_SINIRI) {
        sonBasarisiz = { no: Number(es[1]), aciklama: es[2] ?? '', tani: [] };
        basarisizlar.push(sonBasarisiz);
      }
      continue;
    }
    if (sonBasarisiz && satir.startsWith('#') && !OZET_TANISI_DESENI.test(satir)) {
      sonBasarisiz.tani.push(satir.replace(/^#\s?/, ''));
    }
  }
  return { plan, ok, notOk, basarisizlar };
}

function kirilmaNedeni(status, tap) {
  if (status === null) return 'psql çıkış kodu vermeden sonlandı';
  if (status !== 0) return `psql çıkış kodu ${status}`;
  if (tap.plan === null) return 'plan satırı yok';
  return `plan ${tap.plan} iddia, çalışan ${tap.ok + tap.notOk}`;
}

// sonuc: psqlKos dönüşü { status, stdout, stderr, ms }.
export function dosyaKaydi(ad, sonuc) {
  const tap = tapAyristir(sonuc.stdout);
  const kirildi = sonuc.status !== 0 || tap.plan === null || tap.ok + tap.notOk !== tap.plan;
  let hata = null;
  if (kirildi) {
    const suzulmus = hataSatirlariniSuz(sonuc.stderr);
    hata = temizle(suzulmus !== '' ? suzulmus : kirilmaNedeni(sonuc.status, tap), HATA_SINIRI);
  }
  return {
    ad,
    plan: tap.plan,
    ok: tap.ok,
    notOk: tap.notOk,
    kirildi,
    ms: sonuc.ms,
    basarisizlar: tap.basarisizlar.map((b) => ({
      no: b.no,
      aciklama: temizle(b.aciklama, ACIKLAMA_SINIRI),
      tani: temizle(b.tani.join('\n'), TANI_SINIRI),
    })),
    hata,
  };
}

// psql'i bir dosya için koşturur. psqlKos zaman aşımında ya da exe bulunamazsa dönüş
// nesnesi vermez, Error fırlatır: dosya kırık sayılır ve koşu sürer.
export function dosyaKos(ad, psql = psqlKos, dizin = TEST_DIZINI) {
  const baslangic = performance.now();
  let sonuc;
  try {
    sonuc = psql({ dosya: path.join(dizin, ad), sessiz: true, zamanAsimiMs: DOSYA_ZAMAN_ASIMI_MS });
  } catch (hata) {
    return {
      ad,
      plan: null,
      ok: 0,
      notOk: 0,
      kirildi: true,
      ms: Math.round(performance.now() - baslangic),
      basarisizlar: [],
      hata: temizle(hata instanceof Error ? hata.message : hata, HATA_SINIRI),
    };
  }
  return dosyaKaydi(ad, sonuc);
}

// ---------------------------------------------------------------------------
// Sınıflandırma ve toplamlar
// ---------------------------------------------------------------------------

// Metin = dosya adı + başarısız açıklamalar + tanılar + (kırıldıysa) hata.
export function siniflandir(kayit) {
  const metin = [
    kayit.ad,
    ...kayit.basarisizlar.flatMap((b) => [b.aciklama, b.tani]),
    kayit.hata ?? '',
  ].join('\n');
  for (const [sinif, desen] of SINIF_DESENLERI) {
    if (desen.test(metin)) return sinif;
  }
  return 'diger';
}

export function ozetle(dosyalar) {
  let toplamIddia = 0;
  let gecenIddia = 0;
  let basarisizIddia = 0;
  let planToplami = 0;
  let calismayanIddia = 0;
  const kirilanDosya = [];
  const sinifDosyalari = {};
  for (const d of dosyalar) {
    toplamIddia += d.ok + d.notOk;
    gecenIddia += d.ok;
    basarisizIddia += d.notOk;
    planToplami += d.plan ?? 0;
    calismayanIddia += Math.max(0, (d.plan ?? 0) - (d.ok + d.notOk));
    if (d.kirildi) kirilanDosya.push(d.ad);
    if (d.kirildi || d.notOk > 0) (sinifDosyalari[siniflandir(d)] ??= []).push(d.ad);
  }
  const siniflar = {};
  for (const sinif of SINIF_SIRASI) {
    if (sinifDosyalari[sinif]) siniflar[sinif] = sinifDosyalari[sinif];
  }
  return {
    toplamDosya: dosyalar.length,
    kirilanDosya,
    toplamIddia,
    gecenIddia,
    basarisizIddia,
    oran: Number((toplamIddia > 0 ? gecenIddia / toplamIddia : 0).toFixed(3)),
    planToplami,
    calismayanIddia,
    siniflar,
  };
}

// ---------------------------------------------------------------------------
// Küme denetimi, dosya listesi, çıktı
// ---------------------------------------------------------------------------

// pg_ctl ÇAĞRILMAZ: erişim tek bir "select 1" ile denetlenir.
export function kumeyiDenetle(psql = psqlKos) {
  let sonuc;
  try {
    sonuc = psql({ sql: 'select 1', zamanAsimiMs: KUME_ZAMAN_ASIMI_MS });
  } catch (hata) {
    throw new Error(`küme erişilemiyor (${hata instanceof Error ? hata.message : hata})`);
  }
  if (sonuc.status !== 0) {
    throw new Error(`küme erişilemiyor (psql çıkış ${sonuc.status}): ${temizle(sonuc.stderr, 300)}`);
  }
}

export function sayimOku(psql = psqlKos) {
  let sonuc;
  try {
    sonuc = psql({ sql: SAYIM_SQL, zamanAsimiMs: KUME_ZAMAN_ASIMI_MS });
  } catch (hata) {
    throw new Error(`veri sayımı okunamadı (${hata instanceof Error ? hata.message : hata})`);
  }
  if (sonuc.status !== 0) {
    throw new Error(`veri sayımı okunamadı (psql çıkış ${sonuc.status}): ${temizle(sonuc.stderr, 300)}`);
  }
  return sonuc.stdout.trim();
}

// Varsayılan .sort(): ad sırası (UTF-16 kod birimi), pg_prove'un dosya sırasıyla aynı.
export function testDosyalariniBul(dizin = TEST_DIZINI) {
  if (!fs.existsSync(dizin) || !fs.statSync(dizin).isDirectory()) {
    throw new Error(`test klasörü yok: ${dizin}`);
  }
  const adlar = fs.readdirSync(dizin).filter((ad) => ad.endsWith('.sql')).sort();
  if (adlar.length === 0) throw new Error(`test klasöründe .sql dosyası yok: ${dizin}`);
  return adlar;
}

function dosyaAdiniCoz(istenen, adlar) {
  const taban = path.basename(istenen);
  const ad = taban.endsWith('.sql') ? taban : `${taban}.sql`;
  if (!adlar.includes(ad)) throw new Error(`test dosyası bulunamadı: ${ad}`);
  return ad;
}

// Dosya başına TEK satır. ok: plana eşit ve başarısızsız; BASARISIZ: kırık değil ama
// not ok var; KIRILDI: kırık (plan yoksa '?'), sonuna hatanın süzülmüş ilk satırı eklenir.
export function dosyaSatiri(d) {
  const plan = d.plan ?? '?';
  if (d.kirildi) {
    const ilkSatir = (d.hata ?? '').split('\n')[0].slice(0, SATIR_HATA_SINIRI);
    return `KIRILDI ${d.ok}/${plan} ${d.ad} ${d.ms} ms ${ilkSatir}`.trimEnd();
  }
  if (d.notOk > 0) return `BASARISIZ ${d.ok}/${plan} ${d.ad} ${d.ms} ms`;
  return `ok ${d.ok}/${plan} ${d.ad} ${d.ms} ms`;
}

// Yalnız --dosya kipinde: başarısız iddiaların ve hatanın ayrıntısı.
function ayrintiYaz(kayit) {
  for (const b of kayit.basarisizlar) {
    console.log(`  BASARISIZ_IDDIA ${b.no} ${b.aciklama}`);
    for (const satir of b.tani.split('\n')) {
      if (satir !== '') console.log(`    ${satir}`);
    }
  }
  if (kayit.hata) {
    for (const satir of kayit.hata.split('\n')) console.log(`  HATA ${satir}`);
  }
}

function kullanimYaz() {
  console.error('Kullanım: node arac/pgtap-kos.mjs [--dosya <ad>]');
}

// Geçerli argüman: hiç yok ya da "--dosya <ad>". Geçersizse null.
function argumanlariCoz(argumanlar) {
  if (argumanlar.length === 0) return { dosya: null };
  if (argumanlar.length === 2 && argumanlar[0] === '--dosya' && argumanlar[1] !== '') {
    return { dosya: argumanlar[1] };
  }
  return null;
}

// Çıkış kodunu döndürür.
function main(argumanlar) {
  const secenek = argumanlariCoz(argumanlar);
  if (!secenek) {
    kullanimYaz();
    return 2;
  }
  const tamKosu = secenek.dosya === null;
  const baslangic = performance.now();

  const tumAdlar = testDosyalariniBul();
  const kosulacak = tamKosu ? tumAdlar : [dosyaAdiniCoz(secenek.dosya, tumAdlar)];
  kumeyiDenetle();
  const onceki = sayimOku();
  if (tamKosu) fs.rmSync(OLCUM_YOLU, { force: true });

  const dosyalar = [];
  for (const ad of kosulacak) {
    const kayit = dosyaKos(ad);
    dosyalar.push(kayit);
    console.log(dosyaSatiri(kayit));
    if (!tamKosu) ayrintiYaz(kayit);
  }

  const sonraki = sayimOku();
  const veriDegisti = onceki !== sonraki;
  if (veriDegisti) {
    console.error(`UYARI: tablo sayımı koşu sırasında değişti (public.children, public.invoices, public.classes, auth.users): "${onceki}" -> "${sonraki}"`);
  }

  const ozet = ozetle(dosyalar);
  if (tamKosu) {
    olcumYaz({ ...ozet, dosyalar, veriDegisti, sureMs: Math.round(performance.now() - baslangic) }, OLCUM);
  }
  const oran = (ozet.toplamIddia > 0 ? ozet.gecenIddia / ozet.toplamIddia : 0).toFixed(3);
  // EN SON stdout satırı: bundan sonra hiçbir şey basılmaz.
  console.log(
    `PGTAP dosya=${ozet.toplamDosya} kirilan=${ozet.kirilanDosya.length} toplam=${ozet.toplamIddia} gecen=${ozet.gecenIddia} basarisiz=${ozet.basarisizIddia} oran=${oran}`,
  );
  return 0;
}

if (import.meta.main) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (hata) {
    console.error(`HATA: ${maskele(String(hata instanceof Error ? hata.message : hata))}`);
    process.exitCode = 2;
  }
}
