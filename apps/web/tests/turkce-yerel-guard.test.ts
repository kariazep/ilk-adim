// apps/web/tests/turkce-yerel-guard.test.ts — G30 Faz 7 (A8, YENİ bekçi).
// Kalıcı regresyon kapısı: Türkçe yerelleştirme — el yordamıyla değil, ikinci
// bir "İ/ı sorunu" veya "İngilizce tarih/sayı biçimi kullanıcıya sızdı"
// hatası bir daha SESSİZCE girmesin. design-guard/kart-basligi-paritesi İLE
// AYNI `import.meta.glob(...,'?raw',eager)` kaynak-taramalı kalıp.
//
// ÜÇ kural:
//   (1) `toUpperCase()` — TOPTAN yasaklanmaz (kart §3/8 AYNEN: mevcut 9
//       kullanımın hepsi tek-karakter baş-harf/UUID-kod üretimi, Türkçe İ
//       sorunu DOĞURMUYOR). Yerine ÇOK-KARAKTERLİ metin büyütme deseni
//       hedeflenir: `.toUpperCase()`'DEN HEMEN ÖNCEKİ anlamlı karakter `)`
//       veya `]` DEĞİLSE (yani bir `.charAt(N)`/`.slice(...)`/`[N]` KISALTMA
//       ZİNCİRİNİN SONUCU üzerinde ÇAĞRILMIYORSA) şüpheli sayılır. Bu bir
//       SEZGİSEL (heuristik) kontroldür — ör. `getFullName().toUpperCase()`
//       de `)` ile biter ve YANLIŞLIKLA güvenli sayılabilir; kart §4'ün
//       "karar veremediğin sınır durumda DUR ve sor" ilkesi BU yüzden var,
//       bekçi mükemmel bir statik çözümleyici OLMAYA ÇALIŞMAZ.
//   (2) `Intl.*Format('en-...')` / `toLocaleDateString('en-...')` — kullanıcı
//       arayüzüne İngilizce tarih/sayı biçimi SIZMASIN. G30 Faz 7 kapanış
//       rötuşu (Opus M1, teknik inceleme sonrası): kural yalnız GÖSTERİM
//       çağrılarını hedefleyecek şekilde DARALTILDI — `.format(`,
//       `toLocaleDateString(`, `toLocaleString(`, `toLocaleTimeString(`
//       yasak; `.formatToParts(` MUAF. Gerekçe: `.formatToParts(` çağrısı
//       part.type ('year'/'month'/'day') okuyup değerleri KENDİ dizer —
//       locale'in etkilediği sıra/ayraç ATILIR ve 2-digit alanlar her
//       Gregoryen locale'de AYNI ASCII rakamları verir. Sabit locale
//       pinlemesinin AMACI budur: kullanıcı locale'i ar-SA (Hicri) ya da
//       fa-IR (Farsça rakam) olsaydı YYYY-MM-DD anahtarı bozulurdu. Yasak
//       GÖSTERİM yollarına aittir — ekrana en-GB tarih yazmak gerçek bir
//       kusurdur. `Intl.DateTimeFormat`/`Intl.NumberFormat` için hangi
//       metodun çağrıldığı, kurucu çağrısından sonraki ~400 karakterlik
//       pencerede aranır (zincirli VEYA birkaç satır sonra değişken
//       üzerinden — bkz. `sonrakiCagriFormatToPartsMi`); `toLocaleDateString`
//       ailesi için formatToParts eşdeğeri YOK, doğrudan yasaktır.
//
//       Faz 7 A8 keşfi (21 aday) bu daraltılmış kuralla YENİDEN ölçüldü:
//       20/21 `.formatToParts(` — MUAF. Kalan 1: o tarihte `lottery/api.ts:616-617`
//       `Intl.DateTimeFormat('en-US', { year: 'numeric' }).format(date)` →
//       `Number(...)`. Bu M1'in yazılı kuralına göre HÂLÂ İHLAL sayılır
//       (`.format(` sözdizimi) — tek alanlı ('year') sayısal çıktı olduğu
//       için muhtemelen AYNI güvenli desenin bir varyantı, ama M1'in metni
//       yalnız `.formatToParts(`'ı muaf tutuyor, uygulama kaynağına
//       (kapsam dışı, yalnız bu test dosyası + rapor değişir) dokunulmadı.
//       K-F4 AYNEN: eşik/istisna listesi YAZILMAZ — bu TEK kalan assertion
//       `it.skip` ile AÇIKÇA bekletilir, dosya:satır + gerekçe raporda
//       (docs/audit/30-tema-v2.md §4), karar kullanıcıya/koordinatöre.
//   (3) `.toLowerCase().includes(` — Türkçe arama yasağı (G113 Dalga 1 · T10). Bir arama kutusu
//       sorgusunu ve kayıt metnini düz küçültüp `includes` ile karşılaştırmak Türkçe İ/ı çiftinde
//       yanılır: büyük noktalı İ düz küçültülünce birleşik nokta bırakır, "ipek" araması "İpek"
//       kaydını bulamaz. src genelinde bu kalıp YASAKTIR (dört ekranda yedi satır bulunup
//       düzeltildi); yerine `trIcerir(metin, sorgu)` (`@shared/turkish-search`) ya da
//       `toLocaleLowerCase('tr')` kullanılır. Kalıp ham kaynak metinde, YORUM satırları DAHİL
//       aranır (yorum ayrıştırması yoktur): yasak kalıbı anlatan bir yorum bile bekçiyi kırar,
//       bu yüzden yorumlar kalıbı yazmadan anlatır. komut-kutusu-mantik.ts ve
//       hizli-eylemler-katalog.ts zaten `toLocaleLowerCase('tr')` kullanır, dokunulmaz.
import { describe, it, expect } from 'vitest';

const KAYNAKLAR = import.meta.glob(['/src/**/*.ts', '/src/**/*.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const DOSYALAR = Object.keys(KAYNAKLAR);

// ── Kural (1) — çok-karakterli toUpperCase() ─────────────────────────────
const TOUPPERCASE_DESENI = /\.toUpperCase\(\)/g;
const GUVENLI_ONCUL_DESENLERI = [
  /charAt\(\d+\)\)*\??$/, // .charAt(0).toUpperCase() / (…charAt(0)).toUpperCase()
  /\[\d+\]\)*\??$/, // part[0]?.toUpperCase()
  /\.slice\([^)]*\)\)*$/, // .slice(-6).toUpperCase() / .slice(0, 8).toUpperCase()
  /\|\|\s*['"].['"]\)\)*$/, // (…charAt(0) || 'K').toUpperCase() — tek karakterlik yedek değer
];

// Her eşleşme için `.toUpperCase()`'den HEMEN ÖNCEKİ ~40 karakterlik pencere
// GÜVENLİ_ONCUL_DESENLERI'nden birine uyuyor mu diye bakar; uymuyorsa
// eşleşmenin (dosya-içi) konumunu döner (şüpheli).
function supheliToUpperCaseKonumlari(kaynak: string): number[] {
  const sonuc: number[] = [];
  let m: RegExpExecArray | null;
  TOUPPERCASE_DESENI.lastIndex = 0;
  while ((m = TOUPPERCASE_DESENI.exec(kaynak))) {
    const oncul = kaynak.slice(Math.max(0, m.index - 40), m.index);
    const guvenli = GUVENLI_ONCUL_DESENLERI.some((d) => d.test(oncul));
    if (!guvenli) sonuc.push(m.index);
  }
  return sonuc;
}

// ── Kural (2) — İngilizce locale kodlu Intl/toLocale*Format (yalnız GÖSTERİM) ──
const LOCALE_DESENI = /(Intl\.(?:DateTimeFormat|NumberFormat)|toLocaleDateString|toLocaleString|toLocaleTimeString)\(\s*['"]en-/g;
// toLocaleDateString/toLocaleString/toLocaleTimeString: locale argümanı
// ÇAĞRININ KENDİSİNDE — formatToParts eşdeğeri yok, her zaman gösterim.
const DOGRUDAN_GOSTERIM_METODLARI = new Set(['toLocaleDateString', 'toLocaleString', 'toLocaleTimeString']);
// Intl.DateTimeFormat/Intl.NumberFormat kurucusundan sonraki ilk `.format(`
// veya `.formatToParts(` çağrısını arar (zincirli ya da birkaç satır sonra
// bir değişken üzerinden). `.formatToParts(` bulunursa MUAF; `.format(`
// bulunursa İHLAL; pencere içinde ikisi de yoksa ihtiyatlı davranılır —
// İHLAL sayılır (bekçi "bilmiyorum" durumunda sessizce affetmez).
const SONRAKI_CAGRI_PENCERESI = 400;
const SONRAKI_CAGRI_DESENI = /\.format(ToParts)?\(/;

function sonrakiCagriFormatToPartsMi(kaynak: string, kuruculuKonum: number): boolean | null {
  const pencere = kaynak.slice(kuruculuKonum, kuruculuKonum + SONRAKI_CAGRI_PENCERESI);
  const m = SONRAKI_CAGRI_DESENI.exec(pencere);
  if (!m) return null; // pencere içinde ne .format( ne .formatToParts( bulundu
  return m[1] === 'ToParts';
}

function localeIhlalKonumlari(kaynak: string): number[] {
  const sonuc: number[] = [];
  let m: RegExpExecArray | null;
  LOCALE_DESENI.lastIndex = 0;
  while ((m = LOCALE_DESENI.exec(kaynak))) {
    const cagriBasi = m[1];
    if (DOGRUDAN_GOSTERIM_METODLARI.has(cagriBasi)) {
      sonuc.push(m.index);
      continue;
    }
    const formatToPartsMi = sonrakiCagriFormatToPartsMi(kaynak, m.index);
    if (formatToPartsMi !== true) sonuc.push(m.index);
  }
  return sonuc;
}

// ── Kural (3) — .toLowerCase().includes( (Türkçe arama) ──────────────────
// Ham metinde, YORUMLAR DAHİL aranır. `toLocaleLowerCase('tr')` ve `trIcerir(` bu kalıba UYMAZ:
// desen noktadan hemen sonra `toLowerCase()` ve `includes(` bitişikliğini ister.
const KUCUK_INCLUDES_DESENI = /\.toLowerCase\(\)\.includes\(/g;

function kucukIncludesKonumlari(kaynak: string): number[] {
  const sonuc: number[] = [];
  let m: RegExpExecArray | null;
  KUCUK_INCLUDES_DESENI.lastIndex = 0;
  while ((m = KUCUK_INCLUDES_DESENI.exec(kaynak))) sonuc.push(m.index);
  return sonuc;
}

function satirNumarasi(kaynak: string, konum: number): number {
  return kaynak.slice(0, konum).split('\n').length;
}

describe('Türkçe yerelleştirme bekçisi — kör-tarama sigortası', () => {
  it('glob en az 300 kaynak dosyası buluyor (boş-glob sahte-yeşili yok)', () => {
    expect(DOSYALAR.length).toBeGreaterThanOrEqual(300);
  });
});

describe('Türkçe yerelleştirme bekçisi — öz-testler (K4: bekçinin KENDİ yüklemi çağrılır)', () => {
  it('öz-test: ÇOK-KARAKTERLİ metin üzerinde çağrılan toUpperCase() KIRMIZI olur', () => {
    const ornek = 'const x = fullName.toUpperCase();';
    expect(supheliToUpperCaseKonumlari(ornek)).toHaveLength(1);
  });

  it('öz-test: charAt(0) SONUCU üzerindeki toUpperCase() YEŞİL kalır (tek karakter)', () => {
    const ornek = "const x = name.charAt(0).toUpperCase();";
    expect(supheliToUpperCaseKonumlari(ornek)).toHaveLength(0);
  });

  it('öz-test: [0] SONUCU üzerindeki toUpperCase() YEŞİL kalır (tek karakter)', () => {
    const ornek = "const x = parts[0]?.toUpperCase();";
    expect(supheliToUpperCaseKonumlari(ornek)).toHaveLength(0);
  });

  it('öz-test: slice(...) SONUCU üzerindeki toUpperCase() YEŞİL kalır (kod üretimi)', () => {
    const ornek = "const x = id.slice(-6).toUpperCase();";
    expect(supheliToUpperCaseKonumlari(ornek)).toHaveLength(0);
  });

  it('öz-test: (…charAt(0) || \'K\') tek-karakter yedekli toUpperCase() YEŞİL kalır', () => {
    const ornek = "const x = (name.trim().charAt(0) || 'K').toUpperCase();";
    expect(supheliToUpperCaseKonumlari(ornek)).toHaveLength(0);
  });

  it("öz-test (pozitif): Intl.DateTimeFormat('en-GB',…).format(x) KIRMIZI olur (gösterim çağrısı)", () => {
    const ornek = "new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul' }).format(tarih)";
    expect(localeIhlalKonumlari(ornek)).toHaveLength(1);
  });

  it("öz-test (negatif): Intl.DateTimeFormat('en-GB',…).formatToParts(x) YEŞİL kalır (ayrıştırma, gösterim değil)", () => {
    const ornek = "new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul' }).formatToParts(tarih)";
    expect(localeIhlalKonumlari(ornek)).toHaveLength(0);
  });

  it('öz-test: kurucu değişkene atanıp birkaç satır sonra .format( çağrılırsa yine KIRMIZI olur (lottery/api.ts deseni)', () => {
    const ornek = "const f = new Intl.DateTimeFormat('en-US', { year: 'numeric' });\nreturn Number(f.format(tarih));";
    expect(localeIhlalKonumlari(ornek)).toHaveLength(1);
  });

  it('öz-test: kurucu değişkene atanıp birkaç satır sonra .formatToParts( çağrılırsa YEŞİL kalır', () => {
    const ornek = "const f = new Intl.DateTimeFormat('en-GB', { day: '2-digit' });\nconst parts = f.formatToParts(tarih);";
    expect(localeIhlalKonumlari(ornek)).toHaveLength(0);
  });

  it("öz-test: toLocaleDateString('en-GB',…) HER ZAMAN KIRMIZI olur (formatToParts eşdeğeri yok)", () => {
    const ornek = "tarih.toLocaleDateString('en-GB', { day: '2-digit' })";
    expect(localeIhlalKonumlari(ornek)).toHaveLength(1);
  });

  it("öz-test: Intl.DateTimeFormat('tr-TR',…) YEŞİL kalır (Türkçe locale)", () => {
    const ornek = "new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul' }).format(tarih)";
    expect(localeIhlalKonumlari(ornek)).toHaveLength(0);
  });

  it('öz-test (kural 3): düz küçültüp includes ile karşılaştırma KIRMIZI olur', () => {
    const ornek = 'const eslesir = ad.toLowerCase().includes(sorgu);';
    expect(kucukIncludesKonumlari(ornek)).toHaveLength(1);
  });

  it('öz-test (kural 3): aynı kaynakta iki kullanım iki konum verir, yorum satırındaki kalıp da sayılır', () => {
    const ornek = [
      '// eski kalıp: ad.toLowerCase().includes(sorgu)',
      'return a.toLowerCase().includes(q) || b.toLowerCase().includes(q);',
    ].join('\n');
    expect(kucukIncludesKonumlari(ornek)).toHaveLength(3);
  });

  it('öz-test (kural 3): trIcerir(x, q) YEŞİL kalır', () => {
    const ornek = 'const eslesir = trIcerir(ad, sorgu);';
    expect(kucukIncludesKonumlari(ornek)).toHaveLength(0);
  });

  it("öz-test (kural 3): x.toLocaleLowerCase('tr').includes(q) YEŞİL kalır (Türkçe küçültme)", () => {
    const ornek = "const eslesir = ad.toLocaleLowerCase('tr').includes(sorgu);";
    expect(kucukIncludesKonumlari(ornek)).toHaveLength(0);
  });
});

describe('Türkçe yerelleştirme bekçisi — gerçek denetim (1) toUpperCase', () => {
  // K-F4 protokolü: bu denetim GERÇEKTEN çalıştı — 9 kullanımın TAMAMI
  // güvenli sınıflandırıldı (Faz 7 keşfi), sıfır ihlal. Eşik/istisna
  // GEVŞETİLMEDİ; kapı zaten kendi gücüyle yeşil.
  it('src genelinde ÇOK-KARAKTERLİ toUpperCase() kullanımı yok', () => {
    const ihlaller: { dosya: string; satirlar: number[] }[] = [];
    for (const f of DOSYALAR) {
      const konumlar = supheliToUpperCaseKonumlari(KAYNAKLAR[f]);
      if (konumlar.length > 0) {
        ihlaller.push({ dosya: f, satirlar: konumlar.map((k) => satirNumarasi(KAYNAKLAR[f], k)) });
      }
    }
    expect(ihlaller).toEqual([]);
  });
});

// Faz 7 kapanış rötuşu (Opus M1→N1-N2) — kural daraltıldıktan sonra 21
// adaydan 20'si `.formatToParts(` (ayrıştırma, gösterim DEĞİL) olduğu için
// baştan MUAF oldu. Kalan TEK nokta `apps/web/src/features/lottery/api.ts`
// `istanbulYear()` içinde `.format()` kullanıyordu; N1'de AYNI güvenli
// `formatToParts` kalıbına çevrildi (davranış değişmedi — bkz.
// `tests/features/lottery-api.test.ts`'in istanbulYear/
// defaultApplicationPeriod testleri). Artık gerçek denetim TAM AKTİF ve
// 0 ihlal — `it.skip` KALKTI. Ayrıntı: docs/audit/30-tema-v2.md §4.
describe('Türkçe yerelleştirme bekçisi — gerçek denetim (2) locale kodu', () => {
  it("src genelinde İngilizce locale kodlu GÖSTERİM çağrısı yok (.format(/toLocale*String( — .formatToParts( muaf)", () => {
    const ihlaller: { dosya: string; satirlar: number[] }[] = [];
    for (const f of DOSYALAR) {
      const konumlar = localeIhlalKonumlari(KAYNAKLAR[f]);
      if (konumlar.length > 0) {
        ihlaller.push({ dosya: f, satirlar: konumlar.map((k) => satirNumarasi(KAYNAKLAR[f], k)) });
      }
    }
    expect(ihlaller).toEqual([]);
  });
});

// G113 Dalga 1 · T10 — kural (3). Taban: dört dosyada yedi satır (documents/api.ts, health/api.ts,
// medication/components/ilac-kayitlari.tsx (o tarihte teacher-portal altındaydı), routes/calendar/index.tsx; biri health/api.ts başlık
// yorumu) düz `.toLowerCase().includes(` kullanıyordu; hepsi `trIcerir`e geçti. Eşik/istisna listesi
// YAZILMAZ (K-F4 AYNEN): kapı baştan sıfır ihlalle tam aktif.
describe('Türkçe yerelleştirme bekçisi — gerçek denetim (3) .toLowerCase().includes(', () => {
  it('src genelinde .toLowerCase().includes( kalıbı yok (yorum satırları dahil; trIcerir ya da toLocaleLowerCase(tr) kullanılır)', () => {
    const ihlaller: { dosya: string; satirlar: number[] }[] = [];
    for (const f of DOSYALAR) {
      const konumlar = kucukIncludesKonumlari(KAYNAKLAR[f]);
      if (konumlar.length > 0) {
        ihlaller.push({ dosya: f, satirlar: konumlar.map((k) => satirNumarasi(KAYNAKLAR[f], k)) });
      }
    }
    expect(ihlaller).toEqual([]);
  });
});
