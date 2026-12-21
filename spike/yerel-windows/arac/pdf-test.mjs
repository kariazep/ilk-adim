// pdf-lib ve @pdf-lib/fontkit Node 24'te (deneme D4c, K-YW-23): ürünün PDF yazıcısını
// (supabase/functions/_shared/pdf-yazici.ts) DEĞİŞTİRMEDEN yükler, Inter fontunu gömerek Türkçe
// karakterli iki sayfalık bir örnek belge üretir ve ölçer.
//
//   node arac/pdf-test.mjs        (depo kökünden: node spike/yerel-windows/arac/pdf-test.mjs)
//
// Sunucu gerekmez: araç ana kümeye ve PostgREST'e BAĞLANMAZ, gizli dosya OKUMAZ. pdf-yazici.ts ve
// inter-base64.ts Node 24'te tür sıyırılarak yüklenir (kaynakta tek satır değişmez). `npm:`
// belirteçleri arac/ef-kanca.mjs ile çözülür: pdf-lib ve @pdf-lib/fontkit deneme klasöründe kuruludur
// (kancanın ikinci kökü). Kanca, `npm:` içeren her içe aktarmadan ÖNCE kaydedilir.
//
// İki belge üretilir, AYNI içerikle: `subset: false` (document-pdf Edge Function'ının kullandığı
// ayar) ve `subset: true` (Deno edge-runtime'da fontkit alt kümelemesi çöküyordu; Node'da ölçülür).
// Her belgede başlık, Türkçe metin, üç etiket-değer satırı, 3 sütunlu 4 satırlık tablo, imza satırı ve
// tam iki sayfaya yetecek kadar paragraf vardır; sayfa numaraları eklenir. PDF dosyaları
// veri/pdf-deneme/ altına yazılır ve KALIR (gözle doğrulama için).
//
// Doğrulama (her belge için): ilk 5 bayt `%PDF-`; belge pdf-lib ile yeniden yüklenir (sayfa sayısı);
// yüklenen belgenin `/Type /Font` sözlüklerinden birinin `BaseFont` değeri `Inter` içerir (ham baytta
// arama yapılmaz: pdf-lib nesne akışlarını sıkıştırır). `subset: true` düşerse bu bir ÖLÇÜMDÜR:
// `subsetTrue.ok` false olur, `hata` yazılır ve araç sürer.
//
// Çıktı: olcum/d4-pdf.json (baştan yazılır) ve stdout'un SON satırı:
//   PDF_OK subsetFalse=<0|1> subsetTrue=<0|1> sayfa=<n> bayt=<n> ms=<n>
// (sayfa ve bayt `subsetFalse` belgesinindir). Çıkış kodu 0 = subsetFalse başarılı VE tam 2 sayfa VE
// başlık `%PDF-`; aksi 1. İlerleme stderr'e gider. JSON'a giren hata metinleri tek satıra indirilir,
// atıflardan (dosya adı + iki nokta ya da `satır` + sayı) arındırılır ve en çok 300 karakter olur.
import fs from 'node:fs';
import { register } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { olcumYaz } from './olcum.mjs';

register('./ef-kanca.mjs', import.meta.url);

const KOK = path.join(import.meta.dirname, '..');
const DEPO = path.resolve(KOK, '..', '..');
const OLCUM_ADI = 'd4-pdf.json';
const OLCUM_YOLU = path.join(KOK, 'olcum', OLCUM_ADI);
const PDF_DIZINI = path.join(KOK, 'veri', 'pdf-deneme');
const PDF_YAZICI_YOLU = path.join(DEPO, 'supabase', 'functions', '_shared', 'pdf-yazici.ts');
const FONT_KAYNAGI = 'supabase/functions/_shared/inter-base64.ts (INTER_REGULAR_BASE64)';

// Edge Function'ların kullandığı belirteçler (arac/ef-kanca.mjs bunları deneme kökünden çözer).
const PDF_LIB_BELIRTECI = 'npm:pdf-lib@^1.17.1';
const FONTKIT_BELIRTECI = 'npm:@pdf-lib/fontkit@^1.1.1';

const ATIF_DESENI = /\.(mjs|cjs|js|ts|tsx|sql|md|json|html)(?::| satır )\d+/g;
const SAYFA_HEDEFI = 2;
const PARAGRAF_ENCOK = 60;

// Bitişik Türkçe harf dizisi (K4 deseni). Tek kaynaktan, kod noktalarından kurulur.
const TURKCE_HARFLER = String.fromCodePoint(
  0x11f, // ğ
  0xfc, // ü
  0x15f, // ş
  0x131, // ı
  0xf6, // ö
  0xe7, // ç
  0x130, // İ
  0x11e, // Ğ
  0xdc, // Ü
  0x15e, // Ş
  0xd6, // Ö
  0xc7, // Ç
);
const TURKCE_METIN =
  'Çocuğumuzun öğle yemeğinde şeker, süt ve ıspanak yoktur; üşüyen öğrencilere İstanbul yolundan gelen şal verilir. ' +
  `Bitişik harf denemesi: ${TURKCE_HARFLER}. ` +
  'Çalışkan ÖĞRENCİ, ŞÜKRÜ ve ÇAĞLA için ğ, ü, ş, ı, ö, ç, İ, Ğ, Ü, Ş, Ö ve Ç harflerinin hepsi çizilir.';
const UZUN_PARAGRAF =
  'Okul yönetimi, velilerin yazılı onayı olmadan hiçbir öğrenciyi okul dışına çıkarmaz. Gezi, spor etkinliği ve ' +
  'sağlık kontrolü gibi tüm çıkışlar önceden duyurulur; çocukların güvenliği için öğretmenler ve görevli ' +
  'personel birlikte hareket eder. Öğle yemeğinde şeker, süt ve yumurta içeren menüler için alerji bilgisi ' +
  'kayıt formundan okunur. Üşüyen ya da hasta olan çocuk için veli hemen aranır; ulaşılamazsa acil durum ' +
  'kişisi çağrılır. Şikâyet ve önerilerinizi müdürlüğe yazılı olarak iletebilirsiniz.';

// --- yardımcılar ----------------------------------------------------------------------------

// JSON'a ve stdout'a giden her hata metni: tek satır, atıfsız (eşleşme kalmayana dek), en çok 300 karakter.
function temiz(metin, sinir = 300) {
  let sonuc = String(metin ?? '').split('\n')[0].slice(0, sinir);
  let onceki;
  do {
    onceki = sonuc;
    sonuc = sonuc.replace(ATIF_DESENI, '.$1');
  } while (sonuc !== onceki);
  return sonuc;
}

const mb = (bayt) => Math.round((bayt / 1048576) * 10) / 10;
const ms = (deger) => Math.round(deger);
const depoYolu = (yol) => path.relative(DEPO, yol).split(path.sep).join('/');

function paketSurumu(ad) {
  try {
    return JSON.parse(fs.readFileSync(path.join(KOK, 'node_modules', ...ad.split('/'), 'package.json'), 'utf8')).version;
  } catch {
    return null;
  }
}

// Yüklenen belgede `/Type /Font` sözlüklerinden birinin BaseFont değeri Inter içeriyor mu?
function fontAdiInterMi(pl, yuklenen) {
  const tip = pl.PDFName.of('Type');
  const taban = pl.PDFName.of('BaseFont');
  for (const [, nesne] of yuklenen.context.enumerateIndirectObjects()) {
    if (!(nesne instanceof pl.PDFDict)) continue;
    if (String(nesne.get(tip)) !== '/Font') continue;
    if (String(nesne.get(taban)).includes('Inter')) return true;
  }
  return false;
}

// Her iki belgede AYNI içerik. Dönüş: belge nesnesi (çizim bittikten sonra sayfa numaraları dahil).
function icerigiCiz(y, doc) {
  y.heading('Deneme belgesi: Türkçe karakter ve Inter fontu');
  y.text(TURKCE_METIN, { gapAfter: 6 });
  y.keyValue('Veli', 'Şükrü Öztürk');
  y.keyValue('Öğrenci', 'Çağla Işık');
  y.keyValue('Sınıf', 'Gökkuşağı grubu');
  y.spacer(6);
  y.table(
    ['Kalem', 'Açıklama', 'Tutar'],
    [
      ['Aylık aidat', 'Kasım 2026 dönemi', '2.490,00 ₺'],
      ['Yemek bedeli', 'Öğle yemeği ve ikindi kahvaltısı', '620,00 ₺'],
      ['Servis', 'Şişli güzergâhı, gidiş dönüş', '480,00 ₺'],
      ['Etkinlik', 'Ağaç dikme şenliği', '150,00 ₺'],
    ],
  );
  y.spacer(8);
  y.signatureLine('Veli', 'Şükrü Öztürk');
  y.spacer(8);
  let tur = 0;
  while (doc.getPageCount() < SAYFA_HEDEFI) {
    if (tur >= PARAGRAF_ENCOK) throw new Error(`${SAYFA_HEDEFI}. sayfa ${PARAGRAF_ENCOK} paragrafta açılmadı`);
    y.paragraph(UZUN_PARAGRAF);
    tur += 1;
  }
  y.finishWithPageNumbers();
}

// Tek belge: oluştur, fontu göm, çiz, kaydet, yeniden yükle. Hata fırlatmaz; ölçüm nesnesi döner.
async function belgeUret({ kit, pl, yazici, fontBayt, subset, dosyaAdi, ilerleme }) {
  const sonuc = {
    ok: false,
    sayfa: 0,
    bayt: 0,
    embedMs: null,
    cizimMs: null,
    saveMs: null,
    baslik: null,
    fontAdiInter: false,
    hata: null,
  };
  let cizildi = false;
  let dosya = null;
  try {
    let t = performance.now();
    const doc = await kit.PDFDocument.create();
    doc.registerFontkit(kit.fontkit);
    const font = await doc.embedFont(fontBayt.slice(), { subset });
    sonuc.embedMs = ms(performance.now() - t);
    ilerleme(`subset=${subset} font gömüldü ${sonuc.embedMs} ms`);

    t = performance.now();
    const y = new yazici.PdfYazici(doc, font);
    icerigiCiz(y, doc);
    sonuc.cizimMs = ms(performance.now() - t);
    cizildi = true;
    ilerleme(`subset=${subset} çizildi ${sonuc.cizimMs} ms, ${doc.getPageCount()} sayfa`);

    t = performance.now();
    const bayt = await doc.save();
    sonuc.saveMs = ms(performance.now() - t);
    sonuc.bayt = bayt.length;
    sonuc.baslik = Buffer.from(bayt.subarray(0, 5)).toString('latin1');
    ilerleme(`subset=${subset} kaydedildi ${sonuc.saveMs} ms, ${sonuc.bayt} bayt`);

    fs.mkdirSync(PDF_DIZINI, { recursive: true });
    const yol = path.join(PDF_DIZINI, dosyaAdi);
    fs.writeFileSync(yol, bayt);
    dosya = depoYolu(yol);

    const yuklenen = await kit.PDFDocument.load(bayt);
    sonuc.sayfa = yuklenen.getPageCount();
    sonuc.fontAdiInter = fontAdiInterMi(pl, yuklenen);
    sonuc.ok = sonuc.baslik === '%PDF-' && sonuc.sayfa > 0;
  } catch (hata) {
    sonuc.hata = temiz(hata?.message ?? hata);
    ilerleme(`subset=${subset} HATA ${sonuc.hata}`);
  }
  return { sonuc, cizildi, dosya };
}

// Fontta Türkçe harflerin hepsi var mı? (Eksikse çizim hata vermeden .notdef kutusu basardı.)
function eksikGlifler(kit, fontBayt) {
  try {
    const font = kit.fontkit.create(fontBayt.slice());
    if (typeof font.hasGlyphForCodePoint !== 'function') return null;
    return [...TURKCE_HARFLER].filter((harf) => !font.hasGlyphForCodePoint(harf.codePointAt(0)));
  } catch {
    return null;
  }
}

// --- ana akış -------------------------------------------------------------------------------

async function calistir() {
  const baslangic = performance.now();
  const ilerleme = (metin) => console.error(`PDF_ADIM ${metin}`);
  const rssOnce = process.memoryUsage().rss;
  const parca = {
    surumler: { pdfLib: paketSurumu('pdf-lib'), fontkit: paketSurumu('@pdf-lib/fontkit'), node: process.version },
  };
  let subsetFalse = null;
  let subsetTrue = null;
  let hata = null;

  try {
    // İçe aktarma süresi: pdf-yazici.ts + ilk pdfYaziciYukle() (pdf-lib, fontkit ve 'inter-base64.ts' tembel yüklenir).
    const t0 = performance.now();
    const yazici = await import(pathToFileURL(PDF_YAZICI_YOLU).href);
    const kit = await yazici.pdfYaziciYukle();
    const iceAktarimMs = ms(performance.now() - t0);
    ilerleme(`pdf-yazici.ts ve ilk pdfYaziciYukle() ${iceAktarimMs} ms`);

    // Edge Function'ın belirteçleri, kanca üzerinden: ikinci kökün çalıştığının kanıtı.
    const pl = await import(PDF_LIB_BELIRTECI);
    const fk = await import(FONTKIT_BELIRTECI);
    parca.iceAktarim = {
      adliDisaAktarim: typeof pl.PDFDocument === 'function',
      fontkitDefault: typeof fk.default?.create === 'function',
      ms: iceAktarimMs,
    };

    const fontBayt = yazici.base64ToBytes(kit.INTER_REGULAR_BASE64);
    parca.font = { kaynak: FONT_KAYNAGI, bayt: fontBayt.length };

    const yanlis = await belgeUret({ kit, pl, yazici, fontBayt, subset: false, dosyaAdi: 'ornek-subset-false.pdf', ilerleme });
    const dogru = await belgeUret({ kit, pl, yazici, fontBayt, subset: true, dosyaAdi: 'ornek-subset-true.pdf', ilerleme });
    subsetFalse = yanlis.sonuc;
    subsetTrue = dogru.sonuc;
    parca.subsetFalse = subsetFalse;
    parca.subsetTrue = subsetTrue;
    parca.turkce = { metin: TURKCE_METIN, cizildi: yanlis.cizildi, glifEksik: eksikGlifler(kit, fontBayt) };
    parca.dosyalar = [yanlis.dosya, dogru.dosya].filter((yol) => yol !== null);
  } catch (h) {
    hata = temiz(h?.message ?? h);
    console.error(`PDF_HATA ${hata}`);
    parca.hata = hata;
  }

  parca.bellek = { rssOnceMB: mb(rssOnce), rssSonraMB: mb(process.memoryUsage().rss) };
  const sureMs = ms(performance.now() - baslangic);
  parca.sureMs = sureMs;
  fs.rmSync(OLCUM_YOLU, { force: true });
  olcumYaz(parca, OLCUM_ADI);

  const f = subsetFalse;
  const t = subsetTrue;
  const satir = `PDF_OK subsetFalse=${f?.ok ? 1 : 0} subsetTrue=${t?.ok ? 1 : 0} sayfa=${f?.sayfa ?? 0} bayt=${f?.bayt ?? 0} ms=${sureMs}`;
  const tamam = f !== null && f.ok === true && f.sayfa === SAYFA_HEDEFI && f.baslik === '%PDF-';
  return { satir, kod: tamam ? 0 : 1 };
}

if (import.meta.main) {
  calistir()
    .catch((hata) => {
      console.error(`PDF_HATA ${temiz(hata?.message ?? hata)}`);
      return { satir: 'PDF_OK subsetFalse=0 subsetTrue=0 sayfa=0 bayt=0 ms=0', kod: 1 };
    })
    .then(({ satir, kod }) => {
      process.stdout.write(`${satir}\n`, () => process.exit(kod));
    });
}
