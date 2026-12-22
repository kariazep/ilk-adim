// apps/web/tests/satir-atif-bekcisi.test.ts — G107 satır numaralı atıf bekçisi (ratchet).
//
// Yorumlarda satır numaralı dosya atfı yazılmaz: hedef dosya değiştikçe numara sessizce
// bayatlar ve okuyanı yanlış yere götürür. Yerine simge / çıpa adı yazılır
// (`dosya.ts'teki 'simge'`). Bu bekçi `apps/web/src`, `packages/shared`, `apps/desktop/src`,
// `apps/desktop/arac`, `supabase/functions`, `apps/web/tests` ve
// `apps/desktop/tests` (masaüstü dizinleri Y6-1'den, sunucu programları Y7-2'den beri;
// tarayıcı e2e ağacı `apps/web/e2e` Y7-7'de, web betikleri klasörü `apps/web/scripts` Y7-8'de silindi)
// altındaki `.ts` / `.tsx` / `.mjs` dosyalarının (`KAYNAK_UZANTISI`) YORUM satırlarını tarar. Yorum kuralı:
// satır başı `//`, `*`, `/* … */`, `{/* … */}` ya da `--`; satır içi `//` sonrası; VE blok
// yorumun ön eksiz devam satırları. Blok durumu satır satır izlenir: bir satırdaki SON blok
// açılışı SON blok kapanışından sonra geliyorsa blok açılır, tersi kapanır; satır başındaki
// durum o satırı yorum yapar. Şunlar SAYILIR:
//   - dosyalı biçimler: `dosya.ts:NN`, `dosya.tsx:NN-MM`, `dosya.tsx ~:NN`, `dosya.ts satır NN`,
//     `dosya.ts satır ~NN`; ad ters tırnaklı ya da virgüllü olabilir; uzantılar ts tsx sql js
//     mjs cjs md json css yml yaml toml html txt; takma adlı modül yolu `@shared/yol:NN`;
//     damga-only migration adı `YYYYMMDDHHMMSS:NN`;
//   - satıra bölünmüş dosyalı atıf: yorum satırı `dosya.ts:` ya da `dosya.ts satır` ile biter,
//     SONRAKİ yorum satırı `NN-MM` ya da `NN` ile başlar; noktada bölünmüş ad: `dosya.` ⏎
//     `tsx:NN`. İki satır TEK kayıt sayılır ve kaydın satırı ilk satırdır;
//   - dosyasız biçimler (hedef dosya çözülemez; satırda kanonik işaret yoksa sayılır): `(:NN`,
//     `~:NN`, ters tırnak + `:NN`, çift ya da tek tırnak + `:NN` (`":NN` / `':NN`, araç v8.4;
//     tırnağın önünde kimlik karakteri yoksa — JSON anahtarındaki `"anahtar":NN` eşleşmez),
//     boşluk ya da satır başı + `:NN` (en az iki hane), `(satır NN`, `satır NN-MM`,
//     `satır ~NN`, tek başına `satır NN`, `LNNN` ve satıra bölünmüş `satır` ⏎
//     `NN`;
//   - kalici-kismi: hedefi `supabase/migrations/` altına çözülen ama adı kısmi atıf (sonek ya
//     da damga-only) migration'a çözülse de SAYILIR; 14 haneli TAM ada tamamlanır;
//   - aralık aşımı (araç v8.2, `asiyor`): hedefi `supabase/migrations/` altına TAM adla çözülen
//     atıfta aralığın sonu (`MM`, aralık yoksa `NN`) hedef migration'ın SATIR SAYISINI aşıyorsa
//     atıf kalıcı sayılmaz, SAYILIR: tam ad tek başına yetmez, anılan satır dosyada bulunmalıdır.
// Şunlar SAYILMAZ:
//   - tarihçe: aynı satırda (satıra bölünmüş atıfta iki satırdan birinde) KANONİK işaret
//     (o tarihte / o sürümde / eski uygulama, silindi — planın satır kuralı, b maddesi) varsa;
//     araç v6'dan beri rastlantısal ESKİ / eski / önceden / bugün / REVİZYON ve `G55` işaret DEĞİLDİR;
//   - kalıcı: hedefi `supabase/migrations/` altına TAM adla çözülen atıf (yol sonu eşleşmesi
//     ya da çıplak ad) VE aralığın sonu migration'ın satır sayısını aşmıyorsa. Migration
//     dosyaları değişmez, numara sürüklenmez;
//   - kod dışı "satır" anlamları: sıra numaralı `N. satır`, eşitlikli `= satır N` ve ölçü
//     birimli `satır N sn` / `sütun` / `saniye` / `dk` / `ms` (Excel satırı, süre gibi).
// Kalan sayı `ESIK`i AŞAMAZ. `ESIK` bir tavandır ve yalnız aşağı iner: G107'nin her dalgası
// kendi sonunda ölçülen sayıya indirir; son dalgada 0 olur ve eşitsizlik `toBe(0)`a çevrilir.
// Dalga sonlarındaki değerler ve taban değişiklikleri plan §5'tedir
// (`docs/superpowers/plans/2026-10-07-g107-satir-numarali-atiflar-tam-supurme.md`); bu dosyada
// yalnız güncel `ESIK` yaşar.
//
// Sayım kuralları `.claude/araclar/satir-atif-tara.js` ile BİREBİR AYNIDIR (on iki desen,
// kanonik işaretler, yorum + blok durumu kuralı, `COZUM_DIZINLERI` + `COZUM_TEPE` +
// `COZUM_DOSYALARI` çözümü, `cozTakma` / `cozDamga`, `kalici-kismi` kuralı, aralık / satır
// sayısı kuralı, çakışma kuralı, satıra / noktada bölünmüş kayıt); iki ölçüm aynı sayıyı verir,
// sapma bulgudur. Aralık kuralı (araç v8.2) işaret denetiminden SONRA, kalıcı sınıflandırmadan
// ÖNCE gelir: aralığın sonu `(n2 || n1)` (`??` değil — sonu sıfır olan aralıkta başlangıç
// numarası kullanılır) hedefin satır sayısını aşarsa atıf sayılır; satır sayısı bilinmiyorsa
// aşma yoktur. Çakışma kuralı: aynı yer hem dosyalı hem dosyasız desene uyuyorsa TEK sayılır —
// dosyasız eşleşmenin başlangıcı bir dosyalı eşleşmenin aralığındaysa atlanır. Araç v8.4
// (G112-B) `DOSYASIZ` deseninin ön ek grubuna tırnaklı biçimi (`":NN` / `':NN`) ekledi;
// bekçinin literali aracınkiyle aynı satırdır (parite komutu), desen sayısı on iki kalır.
// Tarama build-time modül taraması YERİNE `node:fs` ile yürür (dizinler yürünür, `node_modules`,
// `dist` ve `.git` her derinlikte atlanır). Çözüm indeksi yalnız dosya ADLARINDAN kurulur (içerik
// okunmaz): `COZUM_DIZINLERI` özyinelemelidir, `COZUM_TEPE` yalnız o dizinlerin DOĞRUDAN
// dosyalarını alır, `COZUM_DOSYALARI` tek dosyalardır; her göreli yol indekse TEK kez girer.
// Tek istisna `supabase/migrations/` dosyalarıdır: aralık denetimi için satır sayıları aracın
// formülüyle okunur (`satirSayisiHesapla`, `satirSayilari` haritası). Migration dışı hedefte
// aşma da çözülmüş durum da işaretsiz sayıldığından o dosyaların satır sayısı sonucu değiştirmez
// ve okunmaz (araç her dosyanın satır sayısını tutar, sayılar aynıdır).
// `apps/web/tests/node-globals.d.ts` BİLEREK dar bir yüzey bildirir (`readdirSync` ve yol
// birleştirme / ad ayıklama yardımcıları yok) ve bu görevin kapsamı DIŞINDA kaldığından
// `readdirSync` aşağıda YEREL bir tip daraltmasıyla çağrılır, yol işlemleri dize işlemleriyle
// yapılır.
//
// Başlık modu (aracın `--basliklar` taramasının karşılığı): kod satırındaki `it` / `describe` / `test`
// çağrısının (`.each`, `.skip`, `.only`, `.todo`, `.concurrent`, `.fails`, `.sequential` dahil) İLK dizge
// argümanı taranır; başlık tek satırdadır, tırnak tek / çift / ters tırnaktır, kapanış tırnağı aynı satırda
// yoksa satır sonuna kadar alınır. Dizge gövdesine yorum taramasındaki dört desen (dosyalı, takma adlı,
// damga-only, dosyasız) ve kanonik işaretler AYNEN uygulanır; çakışma, tarihçe, kalıcı, kalıcı-kısmi
// ve aralık aşımı kuralları yorum sayımıyla aynıdır. Yorum denetimi ve satıra bölünmüş biçimler başlıkta YOKTUR; ilk
// argümanı dizge olmayan çağrı (`it.each(tablo)`) başlık sayılmaz. Başlık sayımı yorum sayımından AYRIDIR:
// `ESIK_BASLIK` aynı biçimde bir tavandır, yalnız aşağı iner (bugün 0, `toBe(0)`); kaydın satırı başlığın
// satırıdır. Koşunun kaydı plan §6'dadır.
//
// Belge modu (aracın `--belgeler` taramasının karşılığı): depo kökündeki ve `docs`, `legal`, `.github` altındaki
// `.md`, `.yml` ve `.yaml` dosyaları taranır (`TARAMA_BELGE_DIZINLERI`, `BELGE_UZANTISI`; G108-E3, 2026-10-14 —
// `.github/workflows/*.yml` canlı belgedir, YAML'da da her satır yorum sayılır ve `#` ile başlayan yorum satırı bölüm
// etiketi olur). Belgede HER satır yorum
// sayılır: yorum sayımındaki dört desen, kanonik işaretler, kalıcı / kalıcı-kısmi / aralık aşımı kuralı, çakışma kuralı ve satıra /
// noktada bölünmüş biçimler (sonraki satır da yorum sayılır) AYNEN uygulanır. Fark yalnız `atiflariBul`un `belge`
// bayrağıdır (yorum denetimi ve "sonraki satır da yorum" koşulu kalkar); sayım mantığının ikinci bir kopyası yoktur.
// Tarihli belgeler o günün kaydıdır — numara kalır, işaret gerekmez, SAYILMAZ: `TARIHLI_GRUPLAR` (`docs/audit`,
// `docs/superpowers/plans`, `docs/superpowers/specs`, `docs/superpowers/checklists`, `docs/plans`, `docs/arsiv`,
// `docs/gorev-kartlari`; grup adı `grupAdi` ile bulunur) hiç taranmaz; `teknik-mimari.md` içinde `TARIHLI_BOLUMLER`
// kuralına uyan Karar Kaydı bölümünün (`## 19.` başlığı altı) kayıtları düşer. Kaydın bölümü, kaydın satırında ya da
// öncesinde yer alan EN YAKIN `#` başlığıdır (metin ilk 70 karakter). Belge sayımı yorum ve başlık sayımlarından
// AYRIDIR: `ESIK_BELGE` aynı biçimde bir tavandır, yalnız aşağı iner (bugün 0, `toBe(0)`); kaydın satırı ilk satırdır.
// `TARAMA_BELGE_DIZINLERI`, `TARIHLI_GRUPLAR`, `TARIHLI_BOLUMLER`, başlık deseni, `.md` / `.yml` / `.yaml` süzgeci (`BELGE_UZANTISI`) ve `grupAdi` aracın
// aynı adlı sabit / işlevleriyle BİREBİR AYNIDIR: `--belgeler --ozet` ile bu bekçi aynı sayıyı verir, sapma bulgudur.
// Koşunun kaydı plan §7'dedir.
//
// Öz-testlerin fikstürleri kaynakta atıf deseni OLUŞTURMAZ ya da desenden ÖNCE `//` taşımaz:
// dosyalı biçimler birleştirmeyle kurulur, yorum işareti AYRI bir sabitten gelir, çok satırlı blok
// fikstürleri TEK kaynak satırında yazılır ve blok açan her kaynak satırı aynı satırda kapanır.
// Aksi halde aracın satır içi `//` kuralı ya da blok durumu kaynak satırlarını yorum sayar ve genel
// sayıyı şişirirdi. `it` başlıkları kod satırıdır: yorum sayımı onları saymaz, başlık modu SAYAR; bu
// yüzden öz-test başlıklarına atıf biçimi yazılmaz ve başlık fikstürleri yardımcı fonksiyonla kurulur,
// kaynak satırı `it(` / `describe(` / `test(` ile BAŞLAMAZ. Bu dosya da taranır: yorumlarda bu
// biçimlerin rakamlı örneği yazılmaz (yalnız NN / MM / N). Başlıkta `/* … */` ya da `{/* … */}`
// anılan her satır aynı satırda kapanır.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** `readdirSync` node-globals.d.ts'te bildirilmemiş; yalnız bu testin kullandığı imza yerel olarak daraltılır. */
interface DizinGirdisi {
  name: string;
  isDirectory(): boolean;
  isFile(): boolean;
}
const dizinFs = fs as unknown as {
  readdirSync(yol: string, secenek: { withFileTypes: true }): DizinGirdisi[];
};

const ESIK = 0;
const ESIK_BASLIK = 0;
const ESIK_BELGE = 0;

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const TARAMA_DIZINLERI = ['apps/web/src', 'packages/shared', 'apps/desktop/src', 'apps/desktop/arac', 'supabase/functions', 'apps/web/tests', 'apps/desktop/tests'];
/** Taranan kaynak uzantıları (aracın aynı adlı sabitiyle KARAKTER KARAKTER aynıdır). */
const KAYNAK_UZANTISI = /\.(tsx?|mjs)$/;
/** Çözüm indeksine ÖZYİNELEMELİ girenler (`node_modules`, `dist` ve `.git` her derinlikte atlanır). */
const COZUM_DIZINLERI = [...TARAMA_DIZINLERI, 'supabase/migrations', 'supabase/tests', 'docs', '.github'];
/** Yalnız DOĞRUDAN dosyaları indekse girenler (alt dizinlere inilmez): CLAUDE.md, tsconfig.json, supabase/.gitignore. */
// Y8-7 (2026-12-21): örnek `config.toml` silindi; yerine `supabase/.gitignore` anıldı (liste değişmedi).
const COZUM_TEPE = ['.', 'apps/web', 'supabase'];
/** Dizin dışı tek dosyalar: çözüm indeksine girer, TARANMAZ (aracın `COZUM_DOSYALARI`yla aynı). */
const COZUM_DOSYALARI = ['supabase/seed.sql'];
const MIGRATION_ONEKI = 'supabase/migrations/';
// Aşağıdaki on iki literal aracın aynı adlı sabitleriyle KARAKTER KARAKTER aynıdır (parite komutu).
const ISARET = /o tarihte|o sürümde|eski uygulama, silindi/;
const ATIF = /((?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.(?:tsx?|sql|mjs|cjs|js|md|json|css|yml|yaml|toml|html|txt))[`'"]?,?(?:\s*~?:|\s+satır\s+~?)(\d+)(?:\s*[-–]\s*(\d+))?/g;
const TAKMA = /(@[A-Za-z0-9_-]+\/[A-Za-z0-9_./-]+)(?:\s*~?:|\s+satır\s+~?)(\d+)(?:\s*[-–]\s*(\d+))?/g;
const DAMGA = /(?<![A-Za-z0-9_.])(\d{14}(?:_[A-Za-z0-9_-]*)?)(?:\s*~?:|\s+satır\s+~?)(\d+)(?:\s*[-–]\s*(\d+))?/g;
const BOLUNMUS_BAS = /((?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.(?:tsx?|sql|mjs|cjs|js|md|json|css|yml|yaml|toml|html|txt))[`'"]?,?(?:\s*~?:|\s+satır\s*~?)\s*$/;
const BOLUNMUS_SON = /^~?(\d+)(?:\s*[-–]\s*(\d+))?(?![A-Za-z0-9])/;
const NOKTA_BAS = /((?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_-]+\.)\s*$/;
const NOKTA_SON = /^(tsx?|sql|mjs|cjs|js|md|json|css|yml|yaml|toml|html|txt)[`'"]?,?(?:\s*~?:|\s+satır\s+~?)(\d+)(?:\s*[-–]\s*(\d+))?/;
const SATIR_BAS = /(?:^|[^A-Za-z0-9_.])satır\s*$/;
const YORUM_ONEKI = /^\s*(\/\/|\/\*|\{\/\*|\*|--)\s*/;
// eslint-disable-next-line no-useless-escape -- literal aracın DOSYASIZ satırıyla KARAKTER KARAKTER aynı kalmalı (parite komutu)
const DOSYASIZ = /(?:^|[^A-Za-z0-9_.\/-])(?:~:|\(:|`:|":|':)(\d+)(?:\s*[-–]\s*(\d+))?|(?:^|\s):(\d{2,})(?:\s*[-–]\s*(\d+))?(?![A-Za-z0-9])|(?:\(|(?:^|[^A-Za-zçğıöşüÇĞİÖŞÜ]))satır\s+~?(\d+)(?:\s*[-–]\s*(\d+))(?![A-Za-z0-9])|\(satır\s+~?(\d+)(?![A-Za-z0-9\-–])|(?:^|[^A-Za-zçğıöşüÇĞİÖŞÜ])satır\s+~(\d+)(?![A-Za-z0-9\-–])|(?<!\d\.\s{0,3})(?<!=\s{0,3})(?:^|[^A-Za-zçğıöşüÇĞİÖŞÜ])satır\s+(\d+)(?!\s*(?:sn|sütun|saniye|dk|ms)\b)(?![A-Za-z0-9\-–])|(?:^|[^A-Za-z0-9_])L(\d{2,4})(?=$|[\s"':,)\]])/g;
const BASLIK = /^\s*(?:it|describe|test)(?:\.(?:each|skip|only|todo|concurrent|fails|sequential))?\s*\(\s*(['"`])((?:\\.|(?!\1).)*)\1?/;

// Belge modu sabitleri: aşağıdaki literaller aracın aynı adlı sabitleriyle KARAKTER KARAKTER aynıdır (parite komutu); başlık
// deseni ve .md / .yml / .yaml süzgeci aracın satır içi ifadeleriyle, `grupAdi` aracın aynı adlı işlevinin dallarıyla aynıdır.
const TARAMA_BELGE_DIZINLERI = ['docs', 'legal', '.github'];
const TARIHLI_GRUPLAR = new Set(['docs/audit', 'docs/superpowers/plans', 'docs/superpowers/specs', 'docs/superpowers/checklists', 'docs/plans', 'docs/arsiv', 'docs/gorev-kartlari']);
const TARIHLI_BOLUMLER: Array<[string, RegExp]> = [['teknik-mimari.md', /^## 19\./]];
const BELGE_BASLIK = /^#{1,6}\s/;
const BELGE_UZANTISI = /\.(md|ya?ml)$/;

/** Taban adı → o adı taşıyan göreli yollar (çözüm indeksi). */
type Indeks = Map<string, string[]>;

/** Göreli migration yolu → satır sayısı (aracın v8.2 aralık denetimi). Haritada olmayan hedefte aşma denetimi yapılmaz. */
type SatirSayilari = Map<string, number>;

/** Varsayılan harita: hiçbir hedefin satır sayısı bilinmiyor, aşma yok (aracın tanımsızla karşılaştırması da yanlış döner). */
const BOS_SATIR_SAYILARI: SatirSayilari = new Map();

interface AtifKaydi {
  dosya: string;
  satir: number;
  atif: string;
}

/** Atfın çözülen hedefi: göreli yol; `kismi` ad tam değilse (sonek eşleşmesi ya da damga-only) doğrudur. */
interface Cozum {
  hedef: string;
  kismi: boolean;
}

/** Son `/` sonrası; göreli yollar her zaman `/` ayraçlıdır. */
function tabanAd(yol: string): string {
  const i = yol.lastIndexOf('/');
  return i >= 0 ? yol.slice(i + 1) : yol;
}

/** Son `/` öncesi; `/` yoksa `.`. */
function ustDizin(yol: string): string {
  const i = yol.lastIndexOf('/');
  return i >= 0 ? yol.slice(0, i) : '.';
}

/** Depo köküne göre `/` ayraçlı göreli yol. */
function goreli(mutlak: string): string {
  return mutlak.slice(KOK.length + 1).split(/[\\/]/).join('/');
}

/** Dizini yürür (`node_modules`, `dist` ve `.git` her derinlikte atlanır); olmayan dizin sessizce atlanır. */
function yuru(dizin: string, cikti: string[]): void {
  if (!fs.existsSync(dizin)) return;
  for (const girdi of dizinFs.readdirSync(dizin, { withFileTypes: true })) {
    const yol = path.resolve(dizin, girdi.name);
    if (girdi.isDirectory()) {
      if (girdi.name === 'node_modules' || girdi.name === 'dist' || girdi.name === '.git') continue;
      yuru(yol, cikti);
    } else {
      cikti.push(yol);
    }
  }
}

/**
 * Aracın satır sayısı formülü: `\r?\n` ile bölünür, sondaki boş parça (dosya sonu satır sonu) satır sayılmaz; boş metin sıfır
 * satırdır. Ayırıcı LF da CRLF de olabilir.
 */
function satirSayisiHesapla(metin: string): number {
  const parcalar = metin.split(/\r?\n/);
  return parcalar.length - (parcalar[parcalar.length - 1] === '' ? 1 : 0);
}

interface TaramaVerisi {
  indeks: Indeks;
  kaynaklar: string[];
  /** İndekse giren `supabase/migrations/` dosyalarının satır sayıları (aralık denetimi, araç v8.2). */
  satirSayilari: SatirSayilari;
}

/**
 * Çözüm indeksini (her uzantı, içerik okunmaz) ve taranacak `.ts` / `.tsx` / `.mjs` kaynaklarını kurar:
 * `COZUM_DIZINLERI` özyinelemeli, `COZUM_TEPE` yalnız doğrudan dosyalar, var olan `COZUM_DOSYALARI`
 * tek dosyalar; her göreli yol indekse TEK kez girer. Yalnız `TARAMA_DIZINLERI` altındakiler taranır.
 * Tek içerik okuması: indekse giren `supabase/migrations/` dosyalarının satır sayısı (`satirSayilari`).
 */
function taramaVerisiKur(): TaramaVerisi {
  const indeks: Indeks = new Map();
  const gorulen = new Set<string>();
  const kaynaklar: string[] = [];
  const ekle = (yol: string): void => {
    if (gorulen.has(yol)) return;
    gorulen.add(yol);
    const ad = tabanAd(yol);
    const liste = indeks.get(ad);
    if (liste) liste.push(yol);
    else indeks.set(ad, [yol]);
  };
  for (const dizin of COZUM_DIZINLERI) {
    const mutlaklar: string[] = [];
    yuru(path.resolve(KOK, dizin), mutlaklar);
    for (const mutlak of mutlaklar) {
      const yol = goreli(mutlak);
      ekle(yol);
      if (TARAMA_DIZINLERI.includes(dizin) && KAYNAK_UZANTISI.test(yol)) kaynaklar.push(yol);
    }
  }
  for (const dizin of COZUM_TEPE) {
    const mutlakDizin = path.resolve(KOK, dizin);
    if (!fs.existsSync(mutlakDizin)) continue;
    for (const girdi of dizinFs.readdirSync(mutlakDizin, { withFileTypes: true })) {
      if (girdi.isFile()) ekle(goreli(path.resolve(mutlakDizin, girdi.name)));
    }
  }
  for (const yol of COZUM_DOSYALARI) {
    if (fs.existsSync(path.resolve(KOK, yol))) ekle(yol);
  }
  kaynaklar.sort();
  const satirSayilari: SatirSayilari = new Map();
  for (const yol of gorulen) {
    if (yol.startsWith(MIGRATION_ONEKI)) satirSayilari.set(yol, satirSayisiHesapla(fs.readFileSync(path.resolve(KOK, yol), 'utf8')));
  }
  return { indeks, kaynaklar, satirSayilari };
}

/** Satır, `ilk` konumundaki eşleşmeden önce yorum mu: yorum işaretiyle başlar ya da önünde `//` vardır. */
function yorumMu(satir: string, ilk: number): boolean {
  const kirpik = satir.trim();
  if (/^(\/\/|\*|\/\*|\{\/\*|--)/.test(kirpik)) return true;
  const i = satir.indexOf('//');
  return i >= 0 && i < ilk;
}

/**
 * Aracın `coz` fonksiyonunun YALNIZ 'cozuldu' sonucunu taklit eder; çözülemeyen, belirsiz ya da
 * dosyası olmayan atıf için `undefined`. Dallar: taban ad indekste yoksa sonek eşleşmesi (TEK aday,
 * `kismi: true`); atıf yolunda `/` varsa yol sonu eşleşmesi (TEK aday); çıplak adda önce atıfı yazan
 * dosyanın dizini, sonra TEK aday.
 */
function hedefCoz(atifYolu: string, kaynakYolu: string, indeks: Indeks): Cozum | undefined {
  const taban = tabanAd(atifYolu);
  const adaylar = indeks.get(taban) ?? [];
  if (adaylar.length === 0) {
    // Kısmi ad (satıra bölünmüş uzun migration adı gibi): sonek eşleşmesi.
    const sonekAdaylari: string[] = [];
    for (const [anahtar, yollar] of indeks) {
      if (anahtar.endsWith(taban) && anahtar !== taban) sonekAdaylari.push(...yollar);
    }
    return sonekAdaylari.length === 1 ? { hedef: sonekAdaylari[0], kismi: true } : undefined;
  }
  if (atifYolu.includes('/')) {
    const tam = adaylar.filter((a) => a.endsWith('/' + atifYolu) || a === atifYolu);
    return tam.length === 1 ? { hedef: tam[0], kismi: false } : undefined;
  }
  const dizin = ustDizin(kaynakYolu);
  const ayniDizin = dizin === '.' ? taban : dizin + '/' + taban;
  if (adaylar.includes(ayniDizin)) return { hedef: ayniDizin, kismi: false };
  return adaylar.length === 1 ? { hedef: adaylar[0], kismi: false } : undefined;
}

/** Aracın `cozTakma`sı: `@shared/yol` → `packages/shared/src/` altında `.ts`, `.tsx` ya da `/index.ts` (indekste olan ilki). */
function cozTakma(ad: string, indeks: Indeks): Cozum | undefined {
  const eslesme = /^@shared\/(.+)$/.exec(ad);
  if (!eslesme) return undefined;
  const yol = eslesme[1];
  const adaylar = ['packages/shared/src/' + yol + '.ts', 'packages/shared/src/' + yol + '.tsx', 'packages/shared/src/' + yol + '/index.ts'];
  for (const aday of adaylar) {
    if ((indeks.get(tabanAd(aday)) ?? []).includes(aday)) return { hedef: aday, kismi: false };
  }
  return undefined;
}

/** Aracın `cozDamga`sı: ilk on dört hane damga; damgayla başlayan TEK migration varsa kısmi çözüm. */
function cozDamga(ad: string, indeks: Indeks): Cozum | undefined {
  const damga = ad.slice(0, 14);
  const adaylar: string[] = [];
  for (const yollar of indeks.values()) {
    for (const yol of yollar) {
      if (yol.startsWith(MIGRATION_ONEKI) && tabanAd(yol).startsWith(damga)) adaylar.push(yol);
    }
  }
  return adaylar.length === 1 ? { hedef: adaylar[0], kismi: true } : undefined;
}

/** Kalıcı: hedef `supabase/migrations/` altında ve ad TAM (kısmi değil); numara sürüklenmez, ölçülmez. */
function kaliciMi(atifYolu: string, c: Cozum | undefined): boolean {
  return c !== undefined && c.hedef.startsWith(MIGRATION_ONEKI) && !c.kismi && tabanAd(atifYolu) === tabanAd(c.hedef);
}

/**
 * Dosyalı bir atıf ÖLÇÜLÜR mü (true = sayılır) — yorum, başlık ve belge sayımlarının ORTAK kararı (aracın `dosyaliKayit`i).
 * Sıra aracınkiyle aynıdır: (1) işaretliyse (tarihçe) ölçülmez, çözüm bile denenmez; (2) çözülen hedef `supabase/migrations/`
 * altındaysa ve aralığın sonu hedefin satır sayısını AŞIYORSA ölçülür (v8.2 `asiyor`: tam ad kalıcı sayılmayı tek başına
 * sağlamaz); (3) değilse yalnız kalıcı olmayan atıf ölçülür. Aralığın sonu `(n2 || n1)`: aralık yoksa `n1`; `n2` sıfırsa da
 * `n1` kullanılır (araçtaki ifade, `??` DEĞİL). Hedefin satır sayısı haritada yoksa aşma yoktur.
 */
function dosyaliOlculurMu(
  atifYolu: string,
  n1: number,
  n2: number | null,
  isaretli: boolean,
  cozucu: (yol: string) => Cozum | undefined,
  satirSayilari: SatirSayilari,
): boolean {
  if (isaretli) return false;
  const c = cozucu(atifYolu);
  if (c !== undefined && c.hedef.startsWith(MIGRATION_ONEKI)) {
    const n = satirSayilari.get(c.hedef);
    if (n !== undefined && (n2 || n1) > n) return true;
  }
  return !kaliciMi(atifYolu, c);
}

/**
 * Bir kaynak metnindeki ÖLÇÜLEN (işaretsiz ve kalıcı olmayan) satır numaralı atıfları döner. `belge` true iken (Markdown
 * belge modu, aracın `--belgeler` taraması) her satır yorum sayılır: yorum denetimi ve "sonraki satır da yorum" koşulu
 * kalkar; geri kalan her kural (gövde ayıklama, blok durumu, kapli dizisi, dosyasız başlangıç kırpması, işaret, kalıcı)
 * AYNEN uygulanır. `belge` false iken davranış bit bit aynıdır. `satirSayilari` migration satır sayılarıdır (aralık
 * denetimi, araç v8.2); verilmezse boş haritadır: hiçbir hedefte aşma denetimi yapılmaz.
 */
function atiflariBul(
  metin: string,
  kaynakYolu: string,
  indeks: Indeks,
  belge = false,
  satirSayilari: SatirSayilari = BOS_SATIR_SAYILARI,
): AtifKaydi[] {
  const kayitlar: AtifKaydi[] = [];
  const satirlar = metin.split(/\r?\n/);
  const dosyaCozucu = (yol: string): Cozum | undefined => hedefCoz(yol, kaynakYolu, indeks);
  const takmaCozucu = (yol: string): Cozum | undefined => cozTakma(yol, indeks);
  const damgaCozucu = (yol: string): Cozum | undefined => cozDamga(yol, indeks);
  /**
   * Dosyalı kayıt: işaretliyse (tarihçe) ya da kalıcıysa (tam ad ve aralık dosya içinde) ölçülmez; kısmi ad ile dosya
   * sonunu aşan aralık dahil gerisi sayılır. `n1` aralığın başı, `n2` sonu (yoksa null).
   */
  const dosyali = (
    satirNo: number,
    atifMetni: string,
    atifYolu: string,
    n1: number,
    n2: number | null,
    isaretli: boolean,
    cozucu: (yol: string) => Cozum | undefined,
  ): void => {
    if (!dosyaliOlculurMu(atifYolu, n1, n2, isaretli, cozucu, satirSayilari)) return; // tarihçe ya da kalıcı: ölçülmez
    kayitlar.push({ dosya: kaynakYolu, satir: satirNo, atif: atifMetni });
  };
  let blokIcinde = false; // blok yorumun ön eksiz devam satırları da yorumdur
  satirlar.forEach((s, i) => {
    const blokBas = blokIcinde;
    const ac = s.lastIndexOf('/*'), kapa = s.lastIndexOf('*/');
    if (ac >= 0 && ac > kapa) blokIcinde = true;
    else if (kapa >= 0 && kapa > ac) blokIcinde = false;
    const yorum = (ilk: number): boolean => belge || blokBas || yorumMu(s, ilk);
    // Dosyalı eşleşmelerin [baş, son) aralıkları: dosyasız desen aynı yeri ikinci kez saymasın.
    const kapli: Array<[number, number]> = [];
    const kapliMi = (bas: number): boolean => kapli.some(([a, b]) => bas >= a && bas < b);
    for (const esleme of s.matchAll(ATIF)) {
      const bas = esleme.index ?? 0;
      kapli.push([bas, bas + esleme[0].length]);
    }
    for (const esleme of s.matchAll(TAKMA)) {
      const bas = esleme.index ?? 0;
      if (!kapliMi(bas)) kapli.push([bas, bas + esleme[0].length]);
    }
    for (const esleme of s.matchAll(DAMGA)) {
      const bas = esleme.index ?? 0;
      if (!kapliMi(bas)) kapli.push([bas, bas + esleme[0].length]);
    }
    for (const esleme of s.matchAll(DOSYASIZ)) {
      // Eşleşme, öncesindeki ayraç karakteriyle başlayabilir; asıl atıf `~`, `(`, `s`, `L`, `:` ya da ters tırnaktan başlar.
      const bas = (esleme.index ?? 0) + (esleme[0].length - esleme[0].replace(/^[^~(sL:`]*/, '').length);
      if (kapliMi(bas)) continue; // aynı yer dosyalı desene de uyuyor: TEK sayılır
      if (!yorum(bas)) continue;
      if (ISARET.test(s)) continue; // tarihçe: ölçülmez
      kayitlar.push({ dosya: kaynakYolu, satir: i + 1, atif: esleme[0].trim() });
    }
    for (const esleme of s.matchAll(ATIF)) {
      if (!yorum(esleme.index ?? 0)) continue;
      dosyali(i + 1, esleme[0], esleme[1], Number(esleme[2]), esleme[3] ? Number(esleme[3]) : null, ISARET.test(s), dosyaCozucu);
    }
    for (const esleme of s.matchAll(TAKMA)) {
      if (!yorum(esleme.index ?? 0)) continue;
      dosyali(i + 1, esleme[0], esleme[1], Number(esleme[2]), esleme[3] ? Number(esleme[3]) : null, ISARET.test(s), takmaCozucu);
    }
    for (const esleme of s.matchAll(DAMGA)) {
      const bas = esleme.index ?? 0;
      if (!yorum(bas)) continue;
      // ATIF ya da TAKMA aralığının İÇİNDE (kendi aralığı değil) kalan damga atlanır.
      if (kapli.some(([a, b]) => bas >= a && bas < b && !(a === bas && b === bas + esleme[0].length))) continue;
      dosyali(i + 1, esleme[0], esleme[1], Number(esleme[2]), esleme[3] ? Number(esleme[3]) : null, ISARET.test(s), damgaCozucu);
    }
    // Satıra bölünmüş biçimler: bu satır yorum, sonraki satır da yorum (ön ekli ya da blok devamı).
    if (i + 1 < satirlar.length) {
      const sonraki = satirlar[i + 1];
      const sonrakiYorum = belge || blokIcinde || YORUM_ONEKI.test(sonraki);
      const govde = sonraki.replace(YORUM_ONEKI, '').replace(/^\s*/, '');
      const isaretli = ISARET.test(s) || ISARET.test(sonraki); // tarihçe: iki satırdan biri yeter
      const bb = sonrakiYorum ? BOLUNMUS_BAS.exec(s) : null;
      if (bb && yorum(bb.index)) {
        const bs = BOLUNMUS_SON.exec(govde);
        // İki satır TEK kayıttır; kaydın satırı İLK satırdır.
        if (bs) dosyali(i + 1, bb[1] + ':' + bs[0].replace(/^~/, '') + ' (satıra bölünmüş)', bb[1], Number(bs[1]), bs[2] ? Number(bs[2]) : null, isaretli, dosyaCozucu);
      } else if (sonrakiYorum) {
        const nb = NOKTA_BAS.exec(s);
        const ns = nb && yorum(nb.index) ? NOKTA_SON.exec(govde) : null;
        if (nb && ns) {
          const ad = nb[1] + ns[1];
          dosyali(i + 1, ad + ':' + ns[2] + (ns[3] ? '-' + ns[3] : '') + ' (noktada bölünmüş)', ad, Number(ns[2]), ns[3] ? Number(ns[3]) : null, isaretli, dosyaCozucu);
        } else {
          const sb = SATIR_BAS.exec(s);
          if (sb && yorum(sb.index)) {
            const ss = BOLUNMUS_SON.exec(govde);
            if (ss && !isaretli) kayitlar.push({ dosya: kaynakYolu, satir: i + 1, atif: 'satır ⏎ ' + ss[0] + ' (satıra bölünmüş)' });
          }
        }
      }
    }
  });
  return kayitlar;
}

/**
 * Bir kaynak metnindeki ÖLÇÜLEN (işaretsiz ve kalıcı olmayan) başlık atıflarını döner. Yalnız `BASLIK`a uyan
 * satırların dizge gövdesi taranır; gövdeye dört desen ve `ISARET` yorum taramasındaki gibi uygulanır (kapli
 * dizisi, dosyasız eşleşmenin başlangıç kırpması ve dosyalı aralığın içine düşen damga atlaması dahil).
 * Yorum denetimi ve satıra bölünmüş biçimler yoktur. Kaydın satırı başlığın satırıdır. `satirSayilari` migration satır
 * sayılarıdır (aralık denetimi, araç v8.2); verilmezse boş haritadır: hiçbir hedefte aşma denetimi yapılmaz.
 */
function basliklariBul(metin: string, kaynakYolu: string, indeks: Indeks, satirSayilari: SatirSayilari = BOS_SATIR_SAYILARI): AtifKaydi[] {
  const kayitlar: AtifKaydi[] = [];
  const satirlar = metin.split(/\r?\n/);
  const dosyaCozucu = (yol: string): Cozum | undefined => hedefCoz(yol, kaynakYolu, indeks);
  const takmaCozucu = (yol: string): Cozum | undefined => cozTakma(yol, indeks);
  const damgaCozucu = (yol: string): Cozum | undefined => cozDamga(yol, indeks);
  /**
   * Dosyalı kayıt: işaretliyse (tarihçe) ya da kalıcıysa (tam ad ve aralık dosya içinde) ölçülmez; kısmi ad ile dosya
   * sonunu aşan aralık dahil gerisi sayılır. `n1` aralığın başı, `n2` sonu (yoksa null).
   */
  const dosyali = (
    satirNo: number,
    atifMetni: string,
    atifYolu: string,
    n1: number,
    n2: number | null,
    isaretli: boolean,
    cozucu: (yol: string) => Cozum | undefined,
  ): void => {
    // Tarihçe ve kalıcı atıf ölçülmez; karar yorum ve belge sayımlarıyla ORTAKTIR.
    if (!dosyaliOlculurMu(atifYolu, n1, n2, isaretli, cozucu, satirSayilari)) return;
    kayitlar.push({ dosya: kaynakYolu, satir: satirNo, atif: atifMetni });
  };
  satirlar.forEach((s, i) => {
    const b = BASLIK.exec(s);
    if (!b) return;
    // Başlık gövdesi: bundan sonraki her ölçüm bunun üzerindedir.
    const t = b[2];
    const isaretli = ISARET.test(t);
    // Dosyalı eşleşmelerin [baş, son) aralıkları: dosyasız desen aynı yeri ikinci kez saymasın.
    const kapli: Array<[number, number]> = [];
    const kapliMi = (bas: number): boolean => kapli.some(([a, c]) => bas >= a && bas < c);
    for (const esleme of t.matchAll(ATIF)) {
      const bas = esleme.index ?? 0;
      kapli.push([bas, bas + esleme[0].length]);
    }
    for (const esleme of t.matchAll(TAKMA)) {
      const bas = esleme.index ?? 0;
      if (!kapliMi(bas)) kapli.push([bas, bas + esleme[0].length]);
    }
    for (const esleme of t.matchAll(DAMGA)) {
      const bas = esleme.index ?? 0;
      if (!kapliMi(bas)) kapli.push([bas, bas + esleme[0].length]);
    }
    for (const esleme of t.matchAll(DOSYASIZ)) {
      // Eşleşme, öncesindeki ayraç karakteriyle başlayabilir; asıl atıf `~`, `(`, `s`, `L`, `:` ya da ters tırnaktan başlar.
      const bas = (esleme.index ?? 0) + (esleme[0].length - esleme[0].replace(/^[^~(sL:`]*/, '').length);
      // Aynı yer dosyalı desene de uyuyorsa TEK sayılır; tarihçe ölçülmez.
      if (kapliMi(bas)) continue;
      if (isaretli) continue;
      kayitlar.push({ dosya: kaynakYolu, satir: i + 1, atif: esleme[0].trim() });
    }
    for (const esleme of t.matchAll(ATIF)) {
      dosyali(i + 1, esleme[0], esleme[1], Number(esleme[2]), esleme[3] ? Number(esleme[3]) : null, isaretli, dosyaCozucu);
    }
    for (const esleme of t.matchAll(TAKMA)) {
      dosyali(i + 1, esleme[0], esleme[1], Number(esleme[2]), esleme[3] ? Number(esleme[3]) : null, isaretli, takmaCozucu);
    }
    for (const esleme of t.matchAll(DAMGA)) {
      const bas = esleme.index ?? 0;
      // ATIF ya da TAKMA aralığının İÇİNDE (kendi aralığı değil) kalan damga atlanır.
      if (kapli.some(([a, c]) => bas >= a && bas < c && !(a === bas && c === bas + esleme[0].length))) continue;
      dosyali(i + 1, esleme[0], esleme[1], Number(esleme[2]), esleme[3] ? Number(esleme[3]) : null, isaretli, damgaCozucu);
    }
  });
  return kayitlar;
}

/** Belge grubu (aracın `grupAdi`si): kök dosyalar `kök`; `docs/superpowers/<alt>` üç parça; diğerleri ilk iki parça. */
function grupAdi(r: string): string {
  const p = r.split('/');
  if (p.length === 1) return 'kök';
  if (p[0] === 'docs' && p[1] === 'superpowers' && p.length > 3) return p.slice(0, 3).join('/');
  return p.length > 2 ? p.slice(0, 2).join('/') : p[0];
}

/**
 * Bir belge metnindeki ÖLÇÜLEN (işaretsiz ve kalıcı olmayan) satır numaralı atıfları döner (aracın `--belgeler` modu). `.md` / `.yml` / `.yaml`
 * olmayan ya da tarihli gruba (`TARIHLI_GRUPLAR`) giren yol taranmaz. Sayım `atiflariBul`un belge bayrağıyla yapılır (her
 * satır yorum); kaydın bölümü, kaydın satırında ya da öncesinde yer alan EN YAKIN başlıktır (başlık yoksa boş) ve
 * `TARIHLI_BOLUMLER` kuralına uyan kayıtlar (Karar Kaydı) o günün kaydı olduğundan düşer. `satirSayilari` (aralık denetimi,
 * araç v8.2) `atiflariBul`a aynen geçer; verilmezse boş haritadır.
 */
function belgeAtiflariBul(metin: string, kaynakYolu: string, indeks: Indeks, satirSayilari: SatirSayilari = BOS_SATIR_SAYILARI): AtifKaydi[] {
  if (!BELGE_UZANTISI.test(kaynakYolu) || TARIHLI_GRUPLAR.has(grupAdi(kaynakYolu))) return [];
  const basliklar: Array<[number, string]> = [];
  metin.split(/\r?\n/).forEach((s, i) => {
    if (BELGE_BASLIK.test(s)) basliklar.push([i + 1, s.trim().slice(0, 70)]);
  });
  return atiflariBul(metin, kaynakYolu, indeks, true, satirSayilari).filter((k) => {
    let bolum = '';
    for (const [n, baslik] of basliklar) {
      if (n <= k.satir) bolum = baslik;
      else break;
    }
    return !TARIHLI_BOLUMLER.some(([dosya, desen]) => k.dosya === dosya && desen.test(bolum));
  });
}

interface TaramaSonucu {
  kayitlar: AtifKaydi[];
  dosyaSayisi: number;
  migrasyonSayisi: number;
  indeks: Indeks;
  /** Aralık denetiminin migration satır sayıları (kör-tarama sigortası ve gerçek indeksli öz-test için). */
  satirSayilari: SatirSayilari;
}

let onbellek: TaramaSonucu | undefined;

/** Kaynakların yorum kayıtları (ratchet'in sayımı); `satirSayilari` aralık denetimine geçer. */
function yorumKayitlari(kaynaklar: string[], indeks: Indeks, satirSayilari: SatirSayilari): AtifKaydi[] {
  const kayitlar: AtifKaydi[] = [];
  for (const yol of kaynaklar) {
    kayitlar.push(...atiflariBul(fs.readFileSync(path.resolve(KOK, yol), 'utf8'), yol, indeks, false, satirSayilari));
  }
  return kayitlar;
}

/** Gerçek dosya sistemini bir kez tarar; sonucu testler arasında paylaşır. */
function gercekTarama(): TaramaSonucu {
  if (onbellek) return onbellek;
  const { indeks, kaynaklar, satirSayilari } = taramaVerisiKur();
  const kayitlar = yorumKayitlari(kaynaklar, indeks, satirSayilari);
  let migrasyonSayisi = 0;
  for (const yollar of indeks.values()) {
    migrasyonSayisi += yollar.filter((y) => y.startsWith(MIGRATION_ONEKI)).length;
  }
  onbellek = { kayitlar, dosyaSayisi: kaynaklar.length, migrasyonSayisi, indeks, satirSayilari };
  return onbellek;
}

interface BaslikTaramaSonucu {
  kayitlar: AtifKaydi[];
  dosyaSayisi: number;
  /** `BASLIK`a uyan satır sayısı (kör-tarama sigortası için). */
  baslikSayisi: number;
}

let baslikOnbellek: BaslikTaramaSonucu | undefined;

/** Kaynakların başlık kayıtları ve `BASLIK`a uyan satır sayısı; `satirSayilari` aralık denetimine geçer. */
function baslikKayitlari(
  kaynaklar: string[],
  indeks: Indeks,
  satirSayilari: SatirSayilari,
): { kayitlar: AtifKaydi[]; baslikSayisi: number } {
  const kayitlar: AtifKaydi[] = [];
  let baslikSayisi = 0;
  for (const yol of kaynaklar) {
    const metin = fs.readFileSync(path.resolve(KOK, yol), 'utf8');
    kayitlar.push(...basliklariBul(metin, yol, indeks, satirSayilari));
    baslikSayisi += metin.split(/\r?\n/).filter((satir) => BASLIK.test(satir)).length;
  }
  return { kayitlar, baslikSayisi };
}

/** Gerçek dosya sistemini başlık modunda bir kez tarar; sonucu testler arasında paylaşır. */
function gercekBaslikTaramasi(): BaslikTaramaSonucu {
  if (baslikOnbellek) return baslikOnbellek;
  const { indeks, kaynaklar, satirSayilari } = taramaVerisiKur();
  const { kayitlar, baslikSayisi } = baslikKayitlari(kaynaklar, indeks, satirSayilari);
  baslikOnbellek = { kayitlar, dosyaSayisi: kaynaklar.length, baslikSayisi };
  return baslikOnbellek;
}

/**
 * Taranacak belgeler (aracın `--belgeler` kümesi): depo kökünün DOĞRUDAN dosyaları ile `TARAMA_BELGE_DIZINLERI` altındaki dosyalardan
 * `BELGE_UZANTISI` (`.md`, `.yml`, `.yaml`) süzgecinden geçenler; `TARIHLI_GRUPLAR` grupları hariç. Göreli, `/` ayraçlı ve sıralıdır.
 */
function belgeKaynaklariniBul(): string[] {
  const mutlaklar: string[] = [];
  for (const dizin of TARAMA_BELGE_DIZINLERI) yuru(path.resolve(KOK, dizin), mutlaklar);
  for (const girdi of dizinFs.readdirSync(KOK, { withFileTypes: true })) {
    if (girdi.isFile()) mutlaklar.push(path.resolve(KOK, girdi.name));
  }
  return mutlaklar
    .map((mutlak) => goreli(mutlak))
    .filter((yol) => BELGE_UZANTISI.test(yol) && !TARIHLI_GRUPLAR.has(grupAdi(yol)))
    .sort();
}

interface BelgeTaramaSonucu {
  kayitlar: AtifKaydi[];
  /** Taranan belgelerin göreli yolları (sıralı). */
  dosyalar: string[];
  indeks: Indeks;
}

let belgeOnbellek: BelgeTaramaSonucu | undefined;

/** Belgelerin kayıtları (ratchet'in sayımı); `satirSayilari` aralık denetimine geçer. */
function belgeKayitlari(dosyalar: string[], indeks: Indeks, satirSayilari: SatirSayilari): AtifKaydi[] {
  const kayitlar: AtifKaydi[] = [];
  for (const yol of dosyalar) {
    kayitlar.push(...belgeAtiflariBul(fs.readFileSync(path.resolve(KOK, yol), 'utf8'), yol, indeks, satirSayilari));
  }
  return kayitlar;
}

/** Gerçek dosya sistemini belge modunda bir kez tarar; sonucu testler arasında paylaşır. */
function gercekBelgeTaramasi(): BelgeTaramaSonucu {
  if (belgeOnbellek) return belgeOnbellek;
  const { indeks, satirSayilari } = taramaVerisiKur();
  const dosyalar = belgeKaynaklariniBul();
  const kayitlar = belgeKayitlari(dosyalar, indeks, satirSayilari);
  belgeOnbellek = { kayitlar, dosyalar, indeks };
  return belgeOnbellek;
}

describe('satir-atif-bekcisi — ratchet (gerçek tarama)', () => {
  it('işaretsiz satır numaralı atıf sayısı ESIK değerini aşmaz', () => {
    const { kayitlar, dosyaSayisi } = gercekTarama();
    const sayi = kayitlar.length;
    console.log('[satir-atif-bekcisi] isaretsiz=' + sayi + ' ESIK=' + ESIK + ' taranan=' + dosyaSayisi);
    const kalan = kayitlar
      .slice(0, 20)
      .map((k) => `${k.dosya}:${k.satir} | ${k.atif}`)
      .join('\n');
    expect(sayi, `kalan atıflar (ilk 20, toplam ${sayi}):\n${kalan}`).toBe(0);
  });
});

describe('satir-atif-bekcisi — başlık taraması (gerçek tarama)', () => {
  it('işaretsiz satır numaralı başlık atfı sayısı ESIK_BASLIK değerini aşmaz', () => {
    const { kayitlar, dosyaSayisi } = gercekBaslikTaramasi();
    const basliklar = kayitlar.length;
    console.log('[satir-atif-bekcisi] basliklar=' + basliklar + ' ESIK_BASLIK=' + ESIK_BASLIK + ' taranan=' + dosyaSayisi);
    const kalan = kayitlar
      .slice(0, 20)
      .map((k) => `${k.dosya}:${k.satir} | ${k.atif}`)
      .join('\n');
    const ileti = `kalan başlık atıfları (ilk 20, toplam ${basliklar}):\n${kalan}`;
    expect(basliklar, ileti).toBe(0);
  });

  it('başlık taraması gerçek depoda en az beş bin test başlığı satırı görüyor (kör-tarama sigortası)', () => {
    expect(gercekBaslikTaramasi().baslikSayisi).toBeGreaterThanOrEqual(5000);
  });
});

describe('satir-atif-bekcisi — belge taraması (gerçek tarama)', () => {
  it('işaretsiz satır numaralı belge atfı sayısı ESIK_BELGE değerini aşmaz', () => {
    const { kayitlar, dosyalar } = gercekBelgeTaramasi();
    const belgeler = kayitlar.length;
    console.log('[satir-atif-bekcisi] belgeler=' + belgeler + ' ESIK_BELGE=' + ESIK_BELGE + ' taranan=' + dosyalar.length);
    const kalan = kayitlar
      .slice(0, 20)
      .map((k) => `${k.dosya}:${k.satir} | ${k.atif}`)
      .join('\n');
    const ileti = `kalan belge atıfları (ilk 20, toplam ${belgeler}):\n${kalan}`;
    expect(belgeler, ileti).toBe(0);
  });

  it('belge taraması en az on iki belge görüyor; ana mimari belgesi, yedek rehberi ve CI workflow dosyası dahil, tarihli grup dosyası yok (kör-tarama sigortası)', () => {
    const { dosyalar } = gercekBelgeTaramasi();
    // Y7-7 (2026-12-15): `emails/README.md` ve `.github/workflows/saas-e2e.yml` silindi, 15 → 13 (ölçülen değer).
    // Y8-7 (2026-12-21): `.github/workflows/saas-deploy.yml` silindi, 13 → 12 (ölçülen değer).
    expect(dosyalar.length).toBeGreaterThanOrEqual(12);
    expect(dosyalar).toContain('teknik-mimari.md');
    expect(dosyalar).toContain('docs/runbooks/yedek-ve-geri-yukleme.md');
    expect(dosyalar).toContain('.github/workflows/saas-ci.yml');
    expect(dosyalar.filter((yol) => TARIHLI_GRUPLAR.has(grupAdi(yol)))).toEqual([]);
  });

  it('Karar Kaydı süzgeci kör değil: aynı mimari metni canlı gruptan sahte yolla sayılınca en az on kayıt fazla çıkar', () => {
    const { indeks } = gercekBelgeTaramasi();
    const metin = fs.readFileSync(path.resolve(KOK, 'teknik-mimari.md'), 'utf8');
    const gercek = belgeAtiflariBul(metin, 'teknik-mimari.md', indeks).length;
    const sahte = belgeAtiflariBul(metin, 'docs/runbooks/sahte.md', indeks).length;
    expect(sahte - gercek).toBeGreaterThanOrEqual(10);
  });
});

describe('satir-atif-bekcisi — kör tarama sigortası', () => {
  it('en az 1245 .ts / .tsx / .mjs dosyası taranıyor', () => {
    // Y3-3 (2026-11-14): ön kayıt / kura takip / eski doğrulama yüzeyi söküldü; 13 src + 14 test = 27
    // .ts / .tsx dosyası silindi ve taranan sayı 1217 → 1190 oldu. Y3-4a (2026-11-14): e-posta doğrulama
    // kapısıyla birlikte pgtap-fikstur-eposta-bekcisi silindi, 1190 → 1189. Y3-4b (2026-11-16): kimlik
    // sayfaları söküldü; 43 dosya silindi, 1 e2e dosyası eklendi, 1189 → 1147. Y3-5a (2026-11-16): yazı
    // taslağı ve soru yanıtlama katmanı söküldü, konu rehberi istemciye taşındı; 11 dosya silindi, 7 içerik
    // dosyası eklendi, 1147 → 1143. Y3-5b (2026-11-16): hata gönderimi başlatıcısı ile dört
    // bekçisi, kısa mesaj bekçisi ve maskeleme ikizi silindi (yedi dosya); iki test dosyası
    // eklendi, 1143 → 1138. Y3-6 (2026-11-16): hız sınırlayıcı söküldü; iki kaynak ile üç test dosyası
    // silindi, 1138 → 1133. Y4-9a (2026-11-24): veli portalı, Mesajlar ve Gelişim Raporu ekranları
    // söküldü (kaynak, test ve iki e2e dosyası), 1133 → 1084. Y4-9b (2026-11-24): rol dalları söküldü (beş
    // kaynak, iki test dosyası; bir e2e dosyası silindi, bir e2e dosyası eklendi), 1084 → 1077. Y4-9c (2026-11-29):
    // davet ve giriş rol kartları söküldü (sekiz kaynak, altı test, bir e2e dosyası silindi; bir kaynak eklendi),
    // 1077 → 1063. Y4-10 (2026-11-30): üç ortak modül ve bir test dosyası silindi, 1063 → 1059. Y5-3b (2026-12-07): profil Verilerim kartı ve testi
    // silindi, 1059 → 1058. Y5-4 (2026-12-07): kampüs personel ataması bileşeni, üyelik sorgusu modülü ile testi ve
    // kapalı hesap e2e dosyası silindi, 1058 → 1054. Y5-5b (2026-12-08): izin kancası ve izin testi silindi,
    // 1054 → 1052. Y6-1 (2026-12-08): üç masaüstü dizini taramaya girdi (altı dosya); ölçülen değer 1059
    // (masaüstü öncesi gerçek sayı 1053 idi). Y7-2 (2026-12-14): sunucu programları (37 `.ts`) ve web betikleri (altı `.mjs`)
    // taramaya girdi; ölçülen değer 1235 → 1278. Eşik ölçülen
    // değerde (1278): bu gevşetme değil, dizin yürüyüşünün boş dönmediğini kanıtlayan sigortanın yeni taban değeridir.
    // Y7-7 (2026-12-15): giriş ekranı ve giriş sonrası sayfalar söküldü (20 kaynak, 20 test, dört web betiği `.mjs`
    // silindi; iki web test dosyası ve bir masaüstü pencere testi eklendi), aynı koşuda masaüstü pencere testleri
    // ve yardımcıları eklendi; ölçülen değer 1249.
    // Y7-8 (2026-12-16): web betikleri klasörü silindi (son iki `.mjs`) ve tarama listesinden çıktı; üç dar bekçi
    // bulut bekçisine taşınıp silindi, bulut bekçisi eklendi; 1249 − 2 − 3 + 1, ölçülen değer 1245.
    expect(gercekTarama().dosyaSayisi).toBeGreaterThanOrEqual(1245);
  });

  it('gerçek tarama apps/desktop altında en az üç kaynak dosyası görüyor (kör-tarama sigortası)', () => {
    const masaustu = taramaVerisiKur().kaynaklar.filter((yol) => yol.startsWith('apps/desktop/'));
    expect(masaustu.length).toBeGreaterThanOrEqual(3);
  });

  it('gerçek tarama supabase/functions altındaki .ts dosyalarını görüyor; aynı ağaçtaki .txt ile supabase kökü, migrations ve tests dosyaları taranmaz', () => {
    const { kaynaklar } = taramaVerisiKur();
    const supabase = kaynaklar.filter((yol) => yol.startsWith('supabase/'));
    expect(supabase).toContain('supabase/functions/_shared/rol-mantik.ts');
    expect(supabase).toContain('supabase/functions/manage-lottery/index.ts');
    expect(supabase).not.toContain('supabase/functions/_shared/Inter-OFL.txt');
    expect(supabase.filter((yol) => !yol.startsWith('supabase/functions/') || !yol.endsWith('.ts'))).toEqual([]);
  });

  it('gerçek tarama apps/web kökündeki dosyaları taramaz, her kaynak TEK kez girer', () => {
    // Y7-8 (2026-12-16): web betikleri klasörü silindi; onu görmeyi isteyen iddia kalktı.
    const { kaynaklar } = taramaVerisiKur();
    expect(kaynaklar).not.toContain('apps/web/vite.config.ts');
    expect(new Set(kaynaklar).size).toBe(kaynaklar.length);
  });

  it('KAYNAK_UZANTISI: ts, tsx ve mjs taranır; js, cjs, json, md, sql ve txt taranmaz', () => {
    for (const uzanti of ['ts', 'tsx', 'mjs']) expect(KAYNAK_UZANTISI.test('dizin/ornek.' + uzanti), uzanti).toBe(true);
    for (const uzanti of ['js', 'cjs', 'json', 'md', 'sql', 'txt']) expect(KAYNAK_UZANTISI.test('dizin/ornek.' + uzanti), uzanti).toBe(false);
  });

  it('çözüm indeksi supabase/migrations/ altında en az 200 dosya içeriyor', () => {
    expect(gercekTarama().migrasyonSayisi).toBeGreaterThanOrEqual(200);
  });

  it('çözüm indeksinde seed.sql anahtarı supabase/seed.sql dosyasını içeriyor (COZUM_DOSYALARI)', () => {
    expect(gercekTarama().indeks.get('seed.sql') ?? []).toContain('supabase/seed.sql');
  });

  it('COZUM_TEPE: depo kökü, apps/web ve supabase dizinlerinin doğrudan dosyaları indekste', () => {
    const { indeks } = gercekTarama();
    expect(indeks.get('CLAUDE.md') ?? []).toContain('CLAUDE.md');
    expect(indeks.get('tsconfig.json') ?? []).toContain('apps/web/tsconfig.json');
    // Y8-7 (2026-12-21): `supabase/config.toml` silindi; supabase dizininin doğrudan dosyası olarak `.gitignore` ölçülür.
    expect(indeks.get('.gitignore') ?? []).toContain('supabase/.gitignore');
  });

  it('docs ve .github özyinelemeli indekste (README.md, saas-ci.yml)', () => {
    const { indeks } = gercekTarama();
    expect(indeks.get('README.md') ?? []).toContain('docs/README.md');
    expect(indeks.get('saas-ci.yml') ?? []).toContain('.github/workflows/saas-ci.yml');
  });

  it('indeks tekil: seed.sql hem COZUM_TEPE hem COZUM_DOSYALARI kapsamında ama TEK yol olarak girer', () => {
    expect(gercekTarama().indeks.get('seed.sql')).toEqual(['supabase/seed.sql']);
  });
});

// Fikstür kurucuları: kaynakta `ad.uzanti:NN` ya da `ad.uzanti satır NN` kalıbı GEÇMEZ.
const NOKTA = '.';
const atif = (ad: string, uzanti: string, satir: string): string => ad + NOKTA + uzanti + ':' + satir;
const atifSatir = (ad: string, uzanti: string, aralik: string): string => ad + NOKTA + uzanti + ' satır ' + aralik;
/** Dosya adı ile "satır" arasına bir ayraç (ters tırnak, virgül…) koyan dosyalı atıf kurucusu. */
const atifAyracli = (ad: string, uzanti: string, ayrac: string, aralik: string): string =>
  ad + NOKTA + uzanti + ayrac + ' satır ' + aralik;

const BOS_INDEKS: Indeks = new Map();
const SAHTE_KAYNAK = 'apps/web/tests/sahte.test.ts';
const say = (metin: string, indeks: Indeks = BOS_INDEKS): number => atiflariBul(metin, SAHTE_KAYNAK, indeks).length;

const SAHTE_MIGRASYON = MIGRATION_ONEKI + '20260101000000_ornek_sema.sql';
const SAHTE_TEST_DOSYASI = 'supabase/tests/database/9_baska_ornek_sema.sql';
const MIGRASYON_INDEKSI: Indeks = new Map([['20260101000000_ornek_sema.sql', [SAHTE_MIGRASYON]]]);
const PAYLASIM_INDEKSI: Indeks = new Map([['permissions.ts', ['packages/shared/src/permissions.ts']]]);
const ISARET_ORNEKLERI = ['o tarihte', 'o sürümde', 'eski uygulama, silindi'];

describe('satir-atif-bekcisi — öz-testler (sayım kuralı)', () => {
  it('düz yorum satırındaki atıf sayılır', () => {
    expect(say('// ' + atif('foo', 'ts', '12'))).toBe(1);
  });

  it('JSDoc yıldız satırındaki "satır NN-MM" atfı sayılır', () => {
    expect(say(' * ' + atifSatir('foo', 'tsx', '3-5'))).toBe(1);
  });

  it('kod satırının sonundaki // yorumundaki atıf sayılır', () => {
    expect(say('const a = 1; // ' + atif('bar', 'ts', '7'))).toBe(1);
  });

  it('SQL tarzı -- yorum satırındaki atıf sayılır', () => {
    expect(say('-- ' + atif('foo', 'sql', '12'))).toBe(1);
  });

  it('yorum OLMAYAN kod satırındaki dize atıf sayılmaz', () => {
    expect(say("const a = '" + atif('x', 'ts', '3') + "';")).toBe(0);
  });

  it('sunucu programı (.ts) ve web betiği (.mjs) kaynağında yorumdaki atıf sayılır, koddaki dize sayılmaz', () => {
    for (const kaynak of ['supabase/functions/ornek/index.ts', 'apps/web/scripts/ornek.mjs']) {
      const bul = (metin: string): number => atiflariBul(metin, kaynak, BOS_INDEKS).length;
      expect(bul('// ' + atif('foo', 'mjs', '12')), kaynak).toBe(1);
      expect(bul("const a = '" + atif('foo', 'mjs', '12') + "';"), kaynak).toBe(0);
    }
  });

  it('kanonik işaret (o tarihte / o sürümde / eski uygulama, silindi) taşıyan satırdaki atıf sayılmaz (tarihçe)', () => {
    for (const isaret of ISARET_ORNEKLERI) {
      expect(say('// ' + isaret + ' ' + atif('foo', 'ts', '12')), isaret).toBe(0);
    }
  });

  it('14 haneli damgalı TAM migration adı indekste supabase/migrations/ altındaysa sayılmaz (kalıcı)', () => {
    const indeks: Indeks = new Map([['20260812100000_x.sql', [MIGRATION_ONEKI + '20260812100000_x.sql']]]);
    expect(say('// ' + atif('20260812100000_x', 'sql', '12'), indeks)).toBe(0);
  });

  it('14 haneli ad indekste YOKSA damga kısayolu uygulanmaz: sayılır', () => {
    expect(say('// ' + atif('20260812100000_x', 'sql', '12'))).toBe(1);
  });

  it('kısmi migration adı: tek sonek adayı kalıcı-kısmi, ikinci aday gelince belirsiz — ikisi de sayılır', () => {
    const tekAday: Indeks = new Map([['20260101000000_ornek_sema.sql', [SAHTE_MIGRASYON]]]);
    const ikiAday: Indeks = new Map([
      ['20260101000000_ornek_sema.sql', [SAHTE_MIGRASYON]],
      ['9_baska_ornek_sema.sql', [SAHTE_TEST_DOSYASI]],
    ]);
    const metin = '// ' + atif('ornek_sema', 'sql', '5');
    expect(say(metin, tekAday)).toBe(1);
    expect(say(metin, ikiAday)).toBe(1);
  });

  it('satırdaki her atıf ayrı sayılır; "NN-MM" aralığı TEK atıftır', () => {
    expect(say('// ' + atif('a', 'ts', '1') + ' ve ' + atif('b', 'ts', '2'))).toBe(2);
    expect(say('// ' + atif('foo', 'ts', '12-15'))).toBe(1);
  });

  it('CRLF satır sonları satır numarasını bozmaz', () => {
    const kayitlar = atiflariBul('const a = 1;\r\n// ' + atif('foo', 'ts', '12') + '\r\nconst b = 2;\r\n', SAHTE_KAYNAK, BOS_INDEKS);
    expect(kayitlar.map((k) => k.satir)).toEqual([2]);
  });
});

// Dosyasız biçimlerin fikstürleri: yorum işareti AYRI sabitten gelir, böylece kaynak satırında
// desenden önce `//` bulunmaz (aksi halde aracın satır içi `//` kuralı o kaynak satırını sayardı).
const YORUM = '// ';

describe('satir-atif-bekcisi — öz-testler (genişletilmiş desen)', () => {
  it('"dosya.tsx ~:NN" dosyalı atıftır: dosyasız eşleşme çakışma kuralıyla düşer, TEK sayılır', () => {
    expect(say(YORUM + 'x.tsx ~:255')).toBe(1);
  });

  it('dosyasız "(:NN" biçimi sayılır', () => {
    expect(say(YORUM + '(:294 civarı)')).toBe(1);
  });

  it('dosyasız "~:NN" biçimi (dosya adı yok) sayılır', () => {
    expect(say(YORUM + '(~:346')).toBe(1);
  });

  it('dosyasız parantezli "(satır NN-MM" aralığı sayılır', () => {
    expect(say(YORUM + "(satır 27-38'deki")).toBe(1);
  });

  it('dosyasız aralıklı "satır NN-MM" (parantezsiz) sayılır', () => {
    expect(say(YORUM + 'satır 320-322)')).toBe(1);
  });

  it('dosyasız tek numaralı "(satır NN" sayılır', () => {
    expect(say(YORUM + '(satır 1919:')).toBe(1);
  });

  it('eşitlikli "= satır N" biçimi (tek başına satır, parantezsiz, aralıksız) sayılmaz', () => {
    expect(say(YORUM + 'başlık = satır 1, ilk veri')).toBe(0);
  });

  it('belge bölümüne "satır NN-MM" aralığı atfı sayılır (hedef çözülemez)', () => {
    expect(say(YORUM + 'spec §2 satır 11-15):')).toBe(1);
  });

  it('çakışma: dosyalı "satır NN" ve "satır NN-MM" TEK sayılır (dosyasız eşleşme düşer)', () => {
    expect(say(YORUM + 'guards.tsx satır 73')).toBe(1);
    expect(say(YORUM + 'guards.tsx satır 73-80')).toBe(1);
  });

  it('ayrı dosyasız atıf, yanındaki dosyalı atıfın çakışma kuralıyla düşmez', () => {
    expect(say(YORUM + 'x.tsx:12 (:13)')).toBe(2);
  });

  it('"o sürümde" işaretli satırdaki dosyasız ve "~:" atıflar sayılmaz (tarihçe)', () => {
    expect(say(YORUM + 'o sürümde (:294')).toBe(0);
    expect(say(YORUM + 'o sürümde x.tsx ~:255')).toBe(0);
  });

  it('yorum OLMAYAN kod satırındaki dosyasız biçim sayılmaz', () => {
    expect(say("const a = '(:12)';")).toBe(0);
  });

  it('kod satırının sonundaki // yorumundaki dosyasız biçim sayılır', () => {
    expect(say('const a = 1; ' + YORUM + '(satır 3-5)')).toBe(1);
  });
});

describe('satir-atif-bekcisi — öz-testler (aracın v4 biçimleri)', () => {
  it('"dosya.tsx satır ~NN" yaklaşık biçimi dosyalı atıftır: dosyasız eşleşme çakışma kuralıyla düşer, TEK sayılır', () => {
    expect(say(YORUM + atifSatir('x', 'tsx', '~130'))).toBe(1);
  });

  it('dosyasız parantezli "(satır ~NN" yaklaşık biçimi sayılır', () => {
    expect(say(YORUM + '(satır ~90)')).toBe(1);
  });

  it('dosyasız aralıklı "satır ~NN-MM" yaklaşık biçimi sayılır', () => {
    expect(say(YORUM + 'satır ~183-186)')).toBe(1);
  });

  it('"LNNN" biçimi sayılır (öncesinde harf, rakam ya da alt çizgi yok)', () => {
    expect(say(YORUM + 'L108')).toBe(1);
    expect(say(YORUM + '← L118')).toBe(1);
  });

  it('ters tırnaklı dosya adı + "satır NN" sayılır', () => {
    expect(say(YORUM + '`' + atifAyracli('donem', 'ts', '`', '47'))).toBe(1);
  });

  it('virgüllü "dosya.tsx, satır NN" sayılır', () => {
    expect(say(YORUM + atifAyracli('Panel', 'tsx', ',', '37+'))).toBe(1);
  });

  it('ters tırnaklı, virgüllü ve yaklaşık "satır ~NN" biçimler dosyalı atıftır: hedef migration ise kalıcı sayılır', () => {
    const migrasyon = '20260101000000_ornek_sema';
    expect(say(YORUM + '`' + atifAyracli(migrasyon, 'sql', '`', '47'), MIGRASYON_INDEKSI)).toBe(0);
    expect(say(YORUM + atifAyracli(migrasyon, 'sql', ',', '47'), MIGRASYON_INDEKSI)).toBe(0);
    expect(say(YORUM + atifSatir(migrasyon, 'sql', '~47'), MIGRASYON_INDEKSI)).toBe(0);
  });

  it('tek başına "satır NN" (parantezsiz, aralıksız) sayılır', () => {
    expect(say(YORUM + "satır 128'deki")).toBe(1);
    expect(say(YORUM + 'çağıranda satır 288/299)')).toBe(1);
  });

  it('kod dışı anlamlar sayılmaz: sıra numaralı ve ölçü birimli "satır"', () => {
    expect(say(YORUM + '1. satır 18 sütun')).toBe(0);
    expect(say(YORUM + 'ilgili satır 3 sn')).toBe(0);
  });

  it('yorum OLMAYAN kod satırındaki tek başına "satır NN" sayılmaz', () => {
    expect(say("const a = 'satır 12';")).toBe(0);
  });
});

// Satıra bölünmüş fikstürler: ilk yorum satırı dosya adıyla biter, ikincisi numarayla başlar.
const bolunmus = (ilk: string, ikinci: string, satirSonu = '\n'): string => YORUM + ilk + satirSonu + YORUM + ikinci;

describe('satir-atif-bekcisi — öz-testler (satıra bölünmüş atıf)', () => {
  it('"dosya.tsx:" ile biten satır + sonraki yorum satırında "NN-MM": TEK kayıt, satır = ilk satır', () => {
    const ilk = atif('ornek-kabuk', 'tsx', '');
    const lf = atiflariBul(bolunmus(ilk, '207-218 kalıbı'), SAHTE_KAYNAK, BOS_INDEKS);
    expect(lf.map((k) => k.satir)).toEqual([1]);
    const crlf = atiflariBul(bolunmus(ilk, '207-218 kalıbı', '\r\n'), SAHTE_KAYNAK, BOS_INDEKS);
    expect(crlf.map((k) => k.satir)).toEqual([1]);
  });

  it('"dosya.tsx satır" ile biten satır + sonraki yorum satırında "NN-MM)": TEK kayıt sayılır', () => {
    expect(say(bolunmus(atifSatir('date-picker', 'tsx', ''), '73-77)'))).toBe(1);
  });

  it('satıra bölünmüş migration atfı (hedef migration) sayılmaz (kalıcı)', () => {
    expect(say(bolunmus(atif('20260101000000_ornek_sema', 'sql', ''), '61-65'), MIGRASYON_INDEKSI)).toBe(0);
  });

  it('kanonik işaret iki satırdan birindeyse satıra bölünmüş atıf sayılmaz (tarihçe)', () => {
    expect(say(bolunmus('o sürümde ' + atif('foo', 'ts', ''), '12-15'))).toBe(0);
    expect(say(bolunmus(atif('foo', 'ts', ''), '12-15 o tarihte'))).toBe(0);
  });

  it('ikinci satır yorum değilse satıra bölünmüş atıf sayılmaz', () => {
    expect(say(YORUM + atif('foo', 'ts', '') + '\n' + '61-65')).toBe(0);
  });
});

describe('satir-atif-bekcisi — öz-testler (hedef çözümü)', () => {
  it('COZUM_DOSYALARI: seed.sql atfı supabase/seed.sql dosyasına çözülür (migration değil, sayılır)', () => {
    const indeks: Indeks = new Map([['seed.sql', ['supabase/seed.sql']]]);
    expect(hedefCoz('seed.sql', SAHTE_KAYNAK, indeks)).toEqual({ hedef: 'supabase/seed.sql', kismi: false });
    expect(say(YORUM + atif('seed', 'sql', '12'), indeks)).toBe(1);
  });

  it('yalnız migration olarak bulunan seed.sql atfı tek sonek adayıyla migration çözülür (kalıcı-kısmi: sayılır)', () => {
    const migrasyon = MIGRATION_ONEKI + '20260101000000_ornek_seed.sql';
    const indeks: Indeks = new Map([['20260101000000_ornek_seed.sql', [migrasyon]]]);
    expect(hedefCoz('seed.sql', SAHTE_KAYNAK, indeks)).toEqual({ hedef: migrasyon, kismi: true });
    expect(say(YORUM + atif('seed', 'sql', '12'), indeks)).toBe(1);
  });
});

// Aracın v5 biçimlerinin öz-testleri. Çok satırlı blok fikstürleri SATIR_SONU ile TEK kaynak
// satırında kurulur: blok açan her kaynak satırı aynı satırda kapanır, aracın blok durumu açık kalmaz.
const SATIR_SONU = '\n';

describe('satir-atif-bekcisi — öz-testler (aracın v5 biçimleri: blok yorum)', () => {
  it('blok yorumun ön eksiz devam satırındaki dosyalı atıf sayılır', () => {
    expect(say('/*' + SATIR_SONU + ' ' + atif('x', 'tsx', '12') + SATIR_SONU + '*/')).toBe(1);
  });

  it('JSX blok yorumunun gövde satırındaki dosyalı atıf sayılır', () => {
    const jsx = '{/* G35 —' + SATIR_SONU + '    KORUNUR (' + atif('x', 'tsx', '151-154') + ' İLE AYNI kalıp)' + SATIR_SONU + '*/}';
    expect(say(jsx)).toBe(1);
  });

  it('blok yorum kapandıktan sonraki kod satırındaki dize atıf sayılmaz', () => {
    const kod = SATIR_SONU + "const a = '" + atif('x', 'tsx', '12') + "';";
    expect(say('/*' + SATIR_SONU + ' govde' + SATIR_SONU + '*/' + kod)).toBe(0);
    expect(say('/* not */' + kod)).toBe(0);
  });

  it('blok yorum içinde satıra bölünmüş atıf: ilk satır ad ve iki nokta ile biter, devam satırı numarayla başlar', () => {
    expect(say('/* bkz. ' + atif('ornek-kabuk', 'tsx', '') + SATIR_SONU + '   207-218 kalıbı */')).toBe(1);
  });
});

describe('satir-atif-bekcisi — öz-testler (aracın v5 biçimleri: takma ad, damga, uzantılar)', () => {
  it('takma adlı "@shared/yol:NN" atfı sayılır; hedef packages/shared/src altına çözülür', () => {
    const metin = YORUM + '(@shared/permissions:170)';
    expect(say(metin, PAYLASIM_INDEKSI)).toBe(1);
    expect(say(metin, BOS_INDEKS)).toBe(1);
    expect(cozTakma('@shared/permissions', PAYLASIM_INDEKSI)?.hedef).toBe('packages/shared/src/permissions.ts');
    expect(cozTakma('@shared/olmayan', PAYLASIM_INDEKSI)).toBe(undefined);
  });

  it('damga-only migration adı kalıcı-kısmi: migration hedefine çözülse de sayılır', () => {
    expect(say(YORUM + 'migration 20260101000000:216', MIGRASYON_INDEKSI)).toBe(1);
    expect(say(YORUM + '(20260101000000:240-249)', MIGRASYON_INDEKSI)).toBe(1);
    expect(cozDamga('20260101000000', MIGRASYON_INDEKSI)).toEqual({ hedef: SAHTE_MIGRASYON, kismi: true });
    expect(cozDamga('20260202000000', MIGRASYON_INDEKSI)).toBe(undefined);
  });

  it('uzantısı md / css / json olan dosyalı atıflar sayılır', () => {
    expect(say(YORUM + atif('docs/x', 'md', '12'))).toBe(1);
    expect(say(YORUM + atif('app', 'css', '75-76'))).toBe(1);
    expect(say(YORUM + atif('apps/web/tsconfig', 'json', '4'))).toBe(1);
  });

  it('karar etiketi G55 işaret DEĞİLDİR: etiketli satırdaki atıf sayılır', () => {
    expect(say(YORUM + 'G55 KARAR-018: H1 = grup adı (' + atif('settings-shell', 'tsx', '88') + ',')).toBe(1);
  });

  it('rastlantısal sözcük işaret DEĞİLDİR (araç v6): ESKİ / eski / önceden / bugün / REVİZYON taşıyan satırdaki atıf sayılır', () => {
    for (const sozcuk of ['ESKİ', 'eski', 'önceden', 'bugün', 'REVİZYON', 'eskiden', 'bugünkü']) {
      expect(say(YORUM + sozcuk + ' ' + atif('foo', 'ts', '12')), sozcuk).toBe(1);
      expect(say(bolunmus(atif('foo', 'ts', ''), '12-15 ' + sozcuk)), sozcuk).toBe(1);
    }
  });
});

describe('satir-atif-bekcisi — öz-testler (aracın v5 biçimleri: dosyasız ve bölünmüş)', () => {
  it('ters tırnak + ":NN" biçimi sayılır', () => {
    expect(say(YORUM + 'bkz. `:149 civarı`')).toBe(1);
  });

  it('tırnak + ":NN" biçimi (çift ya da tek tırnak, araç v8.4) sayılır', () => {
    expect(say(YORUM + 'bkz. ":149 civarı"')).toBe(1);
    expect(say(YORUM + "bkz. ':149'")).toBe(1);
  });

  it('JSON anahtarındaki tırnak + iki nokta sayılmaz: tırnağın önünde kimlik karakteri var (araç v8.4)', () => {
    expect(say(YORUM + '{"toplam":8823,"isaretsiz":0}')).toBe(0);
  });

  it('boşluk ya da satır başı + ":NN" (en az iki hane) sayılır; tek haneli madde numarası sayılmaz', () => {
    expect(say(YORUM + 'emsal :371-378 — orada')).toBe(1);
    expect(say('/*' + SATIR_SONU + ':371-378 — orada' + SATIR_SONU + '*/')).toBe(1);
    expect(say(YORUM + 'madde :3) ve :4)')).toBe(0);
  });

  it('noktada bölünmüş ad ("dosya." ⏎ "tsx:NN") TEK kayıt sayılır; kaydın satırı ilk satırdır', () => {
    const kayitlar = atiflariBul(bolunmus('saglik-tablosu' + NOKTA, 'tsx:257 kalıbı'), SAHTE_KAYNAK, BOS_INDEKS);
    expect(kayitlar.map((k) => k.satir)).toEqual([1]);
  });

  it('dosyasız bölünmüş "satır" ⏎ "NN" sayılır (yorum satırları ve blok yorum)', () => {
    expect(say(bolunmus('CalendarPanel klonu, 4ff0a4c satır', '834+ — kaynak'))).toBe(1);
    expect(say('/* klon, 4ff0a4c satır' + SATIR_SONU + '   834+ — kaynak */')).toBe(1);
  });

  it('işaretli satıra bölünmüş atıflar sayılmaz (noktada bölünmüş, dosyasız bölünmüş)', () => {
    expect(say(bolunmus('o tarihte saglik-tablosu' + NOKTA, 'tsx:257'))).toBe(0);
    expect(say(bolunmus('eski uygulama, silindi — 4ff0a4c satır', '834+'))).toBe(0);
  });

  it('migration tam adı (noktada bölünmüş ya da tek satırda) kalıcıdır, sayılmaz', () => {
    expect(say(bolunmus('(20260101000000_ornek_sema' + NOKTA, 'sql:61-65)'), MIGRASYON_INDEKSI)).toBe(0);
    expect(say(YORUM + atif('20260101000000_ornek_sema', 'sql', '12'), MIGRASYON_INDEKSI)).toBe(0);
  });
});

// Başlık modu fikstürleri: başlık satırı yardımcıyla kurulur; fikstür satırı `expect(` ya da `const` ile başlar,
// hiçbir kaynak satırı `it(` / `describe(` / `test(` ile BAŞLAMAZ (aksi halde bu dosyanın başlık taraması
// fikstürü gerçek başlık sayardı). Örnek metinler yalnız test gövdesinde, atif / atifSatir ile kurulur.
const baslikSatiri = (cagri: string, tirnak: string, govde: string): string =>
  cagri + '(' + tirnak + govde + tirnak + ', () => {';
const sayBaslik = (metin: string, indeks: Indeks = BOS_INDEKS): number => basliklariBul(metin, SAHTE_KAYNAK, indeks).length;

describe('satir-atif-bekcisi — öz-testler (başlık modu)', () => {
  it('dosyalı atıf taşıyan it başlığı sayılır (girintili biçimi de)', () => {
    const satir = baslikSatiri('it', "'", 'kaynak ' + atif('foo', 'ts', '12'));
    expect(sayBaslik(satir)).toBe(1);
    expect(sayBaslik('    ' + satir)).toBe(1);
  });

  it('describe başlığındaki dosyasız "satır NN-MM" aralığı sayılır', () => {
    expect(sayBaslik(baslikSatiri('describe', "'", 'kaynak 4ff0a4c satır 573-640'))).toBe(1);
  });

  it('test başlığındaki dosyasız "(:NN" biçimi sayılır', () => {
    expect(sayBaslik(baslikSatiri('test', "'", 'bkz (:294)'))).toBe(1);
  });

  it('çift tırnaklı ve ters tırnaklı başlıklar sayılır', () => {
    const govde = 'kaynak ' + atif('foo', 'ts', '12');
    expect(sayBaslik(baslikSatiri('it', '"', govde))).toBe(1);
    expect(sayBaslik(baslikSatiri('it', '`', govde))).toBe(1);
  });

  it('it.only başlığı sayılır', () => {
    expect(sayBaslik(baslikSatiri('it.only', "'", 'kaynak ' + atif('foo', 'ts', '12')))).toBe(1);
  });

  it('çakışma: dosyalı "satır NN" taşıyan başlık TEK sayılır (dosyasız eşleşme düşer)', () => {
    expect(sayBaslik(baslikSatiri('it', "'", 'kaynak ' + atifSatir('guards', 'tsx', '73')))).toBe(1);
  });

  it('takma adlı "@shared/yol:NN" atfı başlıkta sayılır (indeksli ve indekssiz)', () => {
    const satir = baslikSatiri('it', "'", 'bkz @shared/permissions:170');
    expect(sayBaslik(satir, PAYLASIM_INDEKSI)).toBe(1);
    expect(sayBaslik(satir, BOS_INDEKS)).toBe(1);
  });

  it('damga-only migration adı başlıkta kalıcı-kısmi: sayılır', () => {
    expect(sayBaslik(baslikSatiri('it', "'", 'migration 20260101000000:216'), MIGRASYON_INDEKSI)).toBe(1);
  });

  it('kapanış tırnağı aynı satırda yoksa başlık satır sonuna kadar alınır', () => {
    expect(sayBaslik("it('" + atif('foo', 'ts', '12') + ' devamı alt satırda')).toBe(1);
  });

  it('kaydın satırı başlığın satırıdır (LF ve CRLF)', () => {
    const baslik = baslikSatiri('it', "'", atif('foo', 'ts', '12'));
    for (const ayrac of [SATIR_SONU, '\r\n']) {
      const kayitlar = basliklariBul('const a = 1;' + ayrac + baslik, SAHTE_KAYNAK, BOS_INDEKS);
      expect(kayitlar.map((k) => k.satir)).toEqual([2]);
    }
  });

  it('kanonik işaretli başlık sayılmaz (tarihçe): dosyalı ve dosyasız biçim', () => {
    for (const isaret of ISARET_ORNEKLERI) {
      const dosyaliBaslik = baslikSatiri('it', "'", 'kaynak ' + atif('foo', 'ts', '12') + ' — ' + isaret);
      const dosyasizBaslik = baslikSatiri('it', "'", 'kaynak 4ff0a4c satır 573-640 — ' + isaret);
      expect(sayBaslik(dosyaliBaslik), isaret).toBe(0);
      expect(sayBaslik(dosyasizBaslik), isaret).toBe(0);
    }
  });

  it('tam adlı migration başlığı sayılmaz (kalıcı)', () => {
    const govde = '(' + atif('20260101000000_ornek_sema', 'sql', '393') + ' — not)';
    expect(sayBaslik(baslikSatiri('it', '"', govde), MIGRASYON_INDEKSI)).toBe(0);
  });

  it('çift eğik çizgiyle yorumlanmış it satırı başlık sayılmaz (yorum sayımına aittir)', () => {
    const yorumlu = YORUM + baslikSatiri('it', "'", atif('foo', 'ts', '12'));
    expect(sayBaslik(yorumlu)).toBe(0);
    expect(say(yorumlu)).toBe(1);
  });

  it('ilk argümanı dizge olmayan it.each(tablo) çağrısı başlık sayılmaz', () => {
    expect(sayBaslik('it.each(tablo)(' + "'" + atif('foo', 'ts', '12') + "', () => {")).toBe(0);
  });

  it('sıra numaralı "N. satır" başlıkta sayılmaz', () => {
    expect(sayBaslik(baslikSatiri('it', "'", '1. satır 18 sütun'))).toBe(0);
  });

  it('başlık olmayan kod satırındaki dize sayılmaz', () => {
    expect(sayBaslik("const a = '" + atif('x', 'ts', '3') + "';")).toBe(0);
  });
});

// Belge modu fikstürleri: düz metin belge sayılır (belgede her satır yorumdur), bu yüzden yorum işareti gerekmez; yine de
// hiçbir fikstür kaynak satırı desenden önce çift eğik çizgi taşımaz ve hiçbir kaynak satırı it / describe / test ile başlamaz.
const SAHTE_BELGE = 'docs/runbooks/sahte.md';
const sayBelge = (metin: string, kaynakYolu: string = SAHTE_BELGE, indeks: Indeks = BOS_INDEKS): number =>
  belgeAtiflariBul(metin, kaynakYolu, indeks).length;

describe('satir-atif-bekcisi — öz-testler (belge modu)', () => {
  it('düz metin satırındaki dosyalı atıf sayılır (belgede her satır yorumdur; yorum modunda sayılmaz)', () => {
    const metin = 'bkz. ' + atif('foo', 'ts', '12');
    expect(sayBelge(metin)).toBe(1);
    expect(say(metin)).toBe(0);
  });

  it('tablo hücresindeki dosyalı atıf sayılır', () => {
    expect(sayBelge('| a | ' + atif('foo', 'ts', '12') + ' | b |')).toBe(1);
  });

  it('satıra bölünmüş dosyalı atıf TEK kayıt sayılır, satır = ilk satır; aynı metin yorum modunda sayılmaz', () => {
    const metin = atif('x', 'ts', '') + SATIR_SONU + '12-15 kalıbı';
    expect(belgeAtiflariBul(metin, SAHTE_BELGE, BOS_INDEKS).map((k) => k.satir)).toEqual([1]);
    expect(say(metin)).toBe(0);
  });

  it('dosyasız parantezli "(satır NN" biçimi sayılır', () => {
    expect(sayBelge('(satır 52, ilk kayıt)')).toBe(1);
  });

  it('damga-only migration adı kalıcı-kısmi: belgede de sayılır', () => {
    expect(sayBelge('migration 20260101000000:5', SAHTE_BELGE, MIGRASYON_INDEKSI)).toBe(1);
  });

  it('tek başına "LNNN" biçimi sayılır', () => {
    expect(sayBelge('açıklık L29 düşer')).toBe(1);
  });

  it('tam adlı migration atfı sayılmaz (kalıcı)', () => {
    expect(sayBelge(atif('20260101000000_ornek_sema', 'sql', '12'), SAHTE_BELGE, MIGRASYON_INDEKSI)).toBe(0);
  });

  it('kanonik işaretli satırdaki atıf sayılmaz (tarihçe): dosyalı ve dosyasız biçim', () => {
    for (const isaret of ISARET_ORNEKLERI) {
      expect(sayBelge(isaret + ' ' + atif('foo', 'ts', '12')), isaret).toBe(0);
      expect(sayBelge(isaret + ' (satır 52)'), isaret).toBe(0);
    }
  });

  it('tarihli belge gruplarındaki dosyalar taranmaz; canlı gruplardaki aynı metin sayılır', () => {
    const metin = atif('foo', 'ts', '12');
    for (const grup of TARIHLI_GRUPLAR) expect(sayBelge(metin, grup + '/sahte.md'), grup).toBe(0);
    expect(sayBelge(metin, 'docs/audit/sahte.md')).toBe(0);
    expect(sayBelge(metin, 'docs/runbooks/sahte.md')).toBe(1);
    expect(sayBelge(metin, 'docs/superpowers/plans/sahte.md')).toBe(0);
    expect(sayBelge(metin, 'docs/superpowers/sahte.md')).toBe(1);
  });

  it('mimari belgesinde Karar Kaydı başlığı altındaki kayıt düşer; öncesi ve sonrası sayılır; aynı metin canlı yolda üçü de sayılır', () => {
    const metin = ['## 18. Bir', atif('foo', 'ts', '12'), '## 19. Karar Kaydı', atif('foo', 'ts', '13'), '## 20. Son', atif('foo', 'ts', '14')].join(SATIR_SONU);
    expect(sayBelge(metin, 'teknik-mimari.md')).toBe(2);
    expect(sayBelge(metin)).toBe(3);
  });

  it('kod dışı anlamlar sayılmaz: sıra numaralı ve ölçü birimli "satır"', () => {
    expect(sayBelge('1. satır 3')).toBe(0);
    expect(sayBelge('ilgili satır 3 sn')).toBe(0);
  });

  it('Markdown ya da YAML olmayan dosya belge modunda taranmaz; yml ve yaml dosyaları taranır', () => {
    expect(sayBelge(atif('foo', 'ts', '12'), 'docs/runbooks/sahte.ts')).toBe(0);
    expect(sayBelge(atif('foo', 'ts', '12'), '.github/workflows/sahte.yml')).toBe(1);
    expect(sayBelge(atif('foo', 'ts', '12'), 'docs/sahte.yaml')).toBe(1);
  });

  it('grupAdi: kök dosya "kök", docs/superpowers altı üç parça, diğerleri ilk iki parça', () => {
    expect(grupAdi('teknik-mimari.md')).toBe('kök');
    expect(grupAdi('docs/README.md')).toBe('docs');
    expect(grupAdi('docs/runbooks/x.md')).toBe('docs/runbooks');
    expect(grupAdi('docs/superpowers/README.md')).toBe('docs/superpowers');
    expect(grupAdi('docs/superpowers/plans/x.md')).toBe('docs/superpowers/plans');
    expect(grupAdi('docs/superpowers/plans/alt/x.md')).toBe('docs/superpowers/plans');
    expect(grupAdi('legal/x.md')).toBe('legal');
  });
});

// Aralık denetimi (araç v8.2) fikstürleri: sahte indekste TEK migration, sahte haritada onun satır sayısı. Metinler atif /
// baslikSatiri / bolunmus ile kurulur; kaynak satırında desenden ÖNCE çift eğik çizgi, it / describe / test ile başlayan
// fikstür satırı ve rakamlı atıf örneği YOKTUR (bu dosya da taranır). Gerçek depo (indeks, harita, taramalar) yalnız son beş
// öz-testte kullanılır.
const TAM_AD = '20260101000000_ornek_sema';
const SAHTE_SATIR_SAYISI = 40;
const SAHTE_SATIR_SAYILARI: SatirSayilari = new Map([[SAHTE_MIGRASYON, SAHTE_SATIR_SAYISI]]);
const sayAralik = (metin: string): number => atiflariBul(metin, SAHTE_KAYNAK, MIGRASYON_INDEKSI, false, SAHTE_SATIR_SAYILARI).length;
const sayBaslikAralik = (metin: string): number => basliklariBul(metin, SAHTE_KAYNAK, MIGRASYON_INDEKSI, SAHTE_SATIR_SAYILARI).length;
const sayBelgeAralik = (metin: string): number => belgeAtiflariBul(metin, SAHTE_BELGE, MIGRASYON_INDEKSI, SAHTE_SATIR_SAYILARI).length;
/**
 * Gerçek indeksteki her migration için satır sayısı SIFIR: depodaki her işaretsiz tam adlı migration atfı "aşan" olur. Gerçek
 * taramaların haritayı gerçekten kullandığının kanıtıdır (depoda aşan atıf kalmadığından ratchet tek başına bunu ölçmez).
 */
const sifirHarita = (): SatirSayilari => new Map([...gercekTarama().satirSayilari.keys()].map((yol): [string, number] => [yol, 0]));

describe('satir-atif-bekcisi — öz-testler (aralık denetimi, araç v8.2)', () => {
  it('yorum modu: tam adlı migration atfında aralığın sonu dosya sonunu aşarsa sayılır (aralıklı, tek numaralı, yol sonu eşleşmeli)', () => {
    expect(sayAralik(YORUM + atif(TAM_AD, 'sql', '30-41'))).toBe(1);
    expect(sayAralik(YORUM + atif(TAM_AD, 'sql', '41'))).toBe(1);
    expect(sayAralik(YORUM + atif(MIGRATION_ONEKI + TAM_AD, 'sql', '30-41'))).toBe(1);
  });

  it('başlık modu: aynı aşan atıf başlık dizesinde de sayılır', () => {
    expect(sayBaslikAralik(baslikSatiri('it', "'", 'kaynak ' + atif(TAM_AD, 'sql', '30-41')))).toBe(1);
    expect(sayBaslikAralik(baslikSatiri('describe', '"', 'kaynak ' + atif(TAM_AD, 'sql', '41')))).toBe(1);
  });

  it('belge modu: aynı aşan atıf belge satırında da sayılır', () => {
    expect(sayBelgeAralik('bkz. ' + atif(TAM_AD, 'sql', '30-41'))).toBe(1);
    expect(sayBelgeAralik('| a | ' + atif(TAM_AD, 'sql', '41') + ' | b |')).toBe(1);
  });

  it('damga-only migration adı aralık dosya içinde kalsa da aşsa da sayılır (kalıcı-kısmi, üç mod)', () => {
    for (const aralik of ['30-41', '30-39']) {
      const damga = 'migration 20260101000000:' + aralik;
      expect(sayAralik(YORUM + damga), aralik).toBe(1);
      expect(sayBaslikAralik(baslikSatiri('it', "'", damga)), aralik).toBe(1);
      expect(sayBelgeAralik(damga), aralik).toBe(1);
    }
  });

  it('aralığı dosya içinde kalan tam adlı migration atfı üç modda da sayılmaz (kalıcı)', () => {
    const icinde = atif(TAM_AD, 'sql', '30-39');
    expect(sayAralik(YORUM + icinde)).toBe(0);
    expect(sayBaslikAralik(baslikSatiri('it', "'", 'kaynak ' + icinde))).toBe(0);
    expect(sayBelgeAralik('bkz. ' + icinde)).toBe(0);
  });

  it('sınır: aralığın sonu satır sayısına eşitse sayılmaz, bir fazlasıysa sayılır (aralıklı ve tek numaralı, üç mod)', () => {
    const esit = [atif(TAM_AD, 'sql', '30-' + SAHTE_SATIR_SAYISI), atif(TAM_AD, 'sql', String(SAHTE_SATIR_SAYISI))];
    const fazla = [atif(TAM_AD, 'sql', '30-' + (SAHTE_SATIR_SAYISI + 1)), atif(TAM_AD, 'sql', String(SAHTE_SATIR_SAYISI + 1))];
    for (const a of esit) {
      expect(sayAralik(YORUM + a), a).toBe(0);
      expect(sayBaslikAralik(baslikSatiri('it', "'", 'kaynak ' + a)), a).toBe(0);
      expect(sayBelgeAralik('bkz. ' + a), a).toBe(0);
    }
    for (const a of fazla) {
      expect(sayAralik(YORUM + a), a).toBe(1);
      expect(sayBaslikAralik(baslikSatiri('it', "'", 'kaynak ' + a)), a).toBe(1);
      expect(sayBelgeAralik('bkz. ' + a), a).toBe(1);
    }
  });

  it('aralığın sonu sıfırsa başlangıç numarası kullanılır (araçtaki n2 veya n1 ifadesi, ?? değil)', () => {
    expect(sayAralik(YORUM + atif(TAM_AD, 'sql', '41-0'))).toBe(1);
    expect(sayAralik(YORUM + atif(TAM_AD, 'sql', '40-0'))).toBe(0);
  });

  it('satıra bölünmüş migration atfı: aşan sayılır, dosya içinde kalan ve sonu satır sayısına eşit olan sayılmaz', () => {
    const ad = atif(TAM_AD, 'sql', '');
    expect(sayAralik(bolunmus(ad, '30-41'))).toBe(1);
    expect(sayAralik(bolunmus(ad, '41'))).toBe(1);
    expect(sayAralik(bolunmus(ad, '41', '\r\n'))).toBe(1);
    expect(sayAralik(bolunmus(ad, '30-40'))).toBe(0);
    expect(sayAralik(bolunmus(ad, '30-39'))).toBe(0);
  });

  it('noktada bölünmüş migration atfı: aşan sayılır, dosya içinde kalan ve sonu satır sayısına eşit olan sayılmaz', () => {
    const bas = '(' + TAM_AD + NOKTA;
    expect(sayAralik(bolunmus(bas, 'sql:30-41)'))).toBe(1);
    expect(sayAralik(bolunmus(bas, 'sql:41)'))).toBe(1);
    expect(sayAralik(bolunmus(bas, 'sql:30-40)'))).toBe(0);
    expect(sayAralik(bolunmus(bas, 'sql:30-39)'))).toBe(0);
  });

  it('kanonik işaretli satırdaki aşan atıf sayılmaz: işaret aralık denetiminden ÖNCE değerlendirilir (üç mod ve bölünmüş biçim)', () => {
    const asan = atif(TAM_AD, 'sql', '30-41');
    for (const isaret of ISARET_ORNEKLERI) {
      expect(sayAralik(YORUM + isaret + ' ' + asan), isaret).toBe(0);
      expect(sayBaslikAralik(baslikSatiri('it', "'", 'kaynak ' + asan + ' — ' + isaret)), isaret).toBe(0);
      expect(sayBelgeAralik(isaret + ' ' + asan), isaret).toBe(0);
      expect(sayAralik(bolunmus(isaret + ' ' + atif(TAM_AD, 'sql', ''), '30-41')), isaret).toBe(0);
    }
  });

  it('satır sayısı haritada olmayan migration için aşma denetimi uygulanmaz: tam adlı atıf kalıcı kalır', () => {
    const metin = YORUM + atif(TAM_AD, 'sql', '999');
    expect(atiflariBul(metin, SAHTE_KAYNAK, MIGRASYON_INDEKSI).length).toBe(0);
    expect(atiflariBul(metin, SAHTE_KAYNAK, MIGRASYON_INDEKSI, false, new Map<string, number>()).length).toBe(0);
    expect(sayAralik(metin)).toBe(1);
  });

  it('satirSayisiHesapla: LF ve CRLF, sonda satır sonu olan ve olmayan metin, boş metin', () => {
    expect(satirSayisiHesapla('a\nb\nc')).toBe(3);
    expect(satirSayisiHesapla('a\nb\nc\n')).toBe(3);
    expect(satirSayisiHesapla('a\r\nb\r\nc')).toBe(3);
    expect(satirSayisiHesapla('a\r\nb\r\nc\r\n')).toBe(3);
    expect(satirSayisiHesapla('a\n\n')).toBe(2);
    expect(satirSayisiHesapla('')).toBe(0);
  });

  it('gerçek tarama: satır sayıları haritası indeksteki her migration dosyasını kapsıyor ve her değer en az bir (kör-tarama sigortası)', () => {
    const { indeks, satirSayilari } = gercekTarama();
    const migrasyonlar: string[] = [];
    for (const yollar of indeks.values()) {
      for (const yol of yollar) {
        if (yol.startsWith(MIGRATION_ONEKI)) migrasyonlar.push(yol);
      }
    }
    expect(migrasyonlar.length).toBeGreaterThanOrEqual(200);
    expect(migrasyonlar.filter((yol) => (satirSayilari.get(yol) ?? 0) < 1)).toEqual([]);
    expect(satirSayilari.size).toBe(migrasyonlar.length);
  });

  it('gerçek indeks ve gerçek harita: dosya sonunu aşan aralık sayılır, dosya içinde kalan sayılmaz (G107-3 kaydının biçimi)', () => {
    const { indeks, satirSayilari } = gercekTarama();
    const ad = '20260812150000_g20_lokasyon_nakil';
    expect(satirSayilari.get(MIGRATION_ONEKI + ad + NOKTA + 'sql')).toBe(182);
    expect(atiflariBul(YORUM + atif(ad, 'sql', '170-184'), SAHTE_KAYNAK, indeks, false, satirSayilari).length).toBe(1);
    expect(atiflariBul(YORUM + atif(ad, 'sql', '173-182'), SAHTE_KAYNAK, indeks, false, satirSayilari).length).toBe(0);
  });

  it('gerçek yorum taraması haritayı kullanır: satır sayıları sıfırlanınca depodaki kalıcı migration atıfları sayılır', () => {
    const { indeks, kaynaklar } = taramaVerisiKur();
    expect(yorumKayitlari(kaynaklar, indeks, sifirHarita()).length).toBeGreaterThan(0);
  });

  it('gerçek başlık taraması haritayı kullanır: satır sayıları sıfırlanınca depodaki kalıcı migration başlık atıfları sayılır', () => {
    const { indeks, kaynaklar } = taramaVerisiKur();
    expect(baslikKayitlari(kaynaklar, indeks, sifirHarita()).kayitlar.length).toBeGreaterThan(0);
  });

  it('gerçek belge taraması haritayı kullanır: satır sayıları sıfırlanınca depodaki kalıcı migration belge atıfları sayılır', () => {
    const { indeks } = taramaVerisiKur();
    expect(belgeKayitlari(belgeKaynaklariniBul(), indeks, sifirHarita()).length).toBeGreaterThan(0);
  });
});
