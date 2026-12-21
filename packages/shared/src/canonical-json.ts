// packages/shared/src/canonical-json.ts — G41 Kura v2 (Görev 3). Spec
// docs/superpowers/specs/2026-08-27-kura-v2-design.md §5.0 "Bayt/metin
// sözleşmesi" — RFC 8785 (JCS) ALT KÜMESİ:
//   - yalnız int/bool/string/dizi/nesne (başka hiçbir tip DESTEKLENMEZ —
//     ondalık sayı, null, undefined [dizi içi/üst düzey], Date/Map/Set/
//     fonksiyon/bigint/symbol hepsi HATA fırlatır);
//   - nesne anahtarları BAYT sırasına göre dizilir (UTF-8 kod birimi
//     karşılaştırması — SQL tarafının `collate "C"`'iyle AYNI; JS'in yerleşik
//     `<` karşılaştırması ya da `localeCompare` KULLANILMAZ, ikisi de
//     Türkçe/BMP-dışı karakterlerde bayt sırasından SAPABİLİR);
//   - çıktı boşluksuz (ayraç yok, `: ` değil `:`, `, ` değil `,`);
//   - bir nesne alanının değeri `undefined` ise o ANAHTAR hiç YAZILMAZ
//     (`JSON.stringify` ile AYNI davranış); `null` ise HATA fırlatılır
//     (JCS'in "null" temsili spec'te BİLEREK YOK — kanonik imza hesaplarında
//     "alan yok" ile "alan null" ayrımı belirsizleşmesin diye);
//   - string kaçışı ASGARİ JSON: yalnız `"`, `\` ve U+0000-001F kaçar
//     (`\uXXXX`, küçük harf hex, 4 hane); U+007F dahil diğer TÜM karakterler
//     (Türkçe harfler dahil) HAM UTF-8 olarak yazılır.
//
// Bu fonksiyonun SQL ikizi (özyinelemeli immutable fonksiyon, spec §5.0) ile
// BAĞIMSIZ üretilir; sabit vektörler (canonical-json.test.ts) Görev 4'te
// pgTAP'a AYNEN kopyalanacağından buradaki literaller TEK KAYNAKTIR — bu
// dosyanın davranışı değişirse o vektörler de (her iki tarafta) güncellenmeli.

const UTF8_ENCODER = new TextEncoder();

/**
 * İki anahtarı UTF-8 KOD BİRİMİ (bayt) sırasına göre karşılaştırır — JS'in
 * yerleşik string `<`'i UTF-16 kod birimlerini karşılaştırır ve tamamlayıcı
 * düzlem (surrogate-pair) karakterlerde bayt sırasından SAPAR;
 * `String.prototype.localeCompare` ise dil kurallarına göre (Türkçe 'ı'/'İ'
 * gibi) TAMAMEN FARKLI bir sıra üretir — ikisi de BURADA YASAK (spec §5.0).
 */
function utf8BaytSirasiKarsilastir(a: string, b: string): number {
  const baytA = UTF8_ENCODER.encode(a);
  const baytB = UTF8_ENCODER.encode(b);
  const uzunluk = Math.min(baytA.length, baytB.length);
  for (let i = 0; i < uzunluk; i += 1) {
    if (baytA[i] !== baytB[i]) {
      return baytA[i] - baytB[i];
    }
  }
  return baytA.length - baytB.length;
}

/** JSON string kaçışı — yalnız `"`, `\`, U+0000-001F kaçar (spec §5.0 asgari kural). */
function stringKodla(deger: string): string {
  let sonuc = '"';
  for (const karakter of deger) {
    if (karakter === '"') {
      sonuc += '\\"';
      continue;
    }
    if (karakter === '\\') {
      sonuc += '\\\\';
      continue;
    }
    const kodNoktasi = karakter.codePointAt(0) ?? 0;
    if (kodNoktasi <= 0x1f) {
      sonuc += `\\u${kodNoktasi.toString(16).padStart(4, '0')}`;
      continue;
    }
    sonuc += karakter;
  }
  return `${sonuc}"`;
}

function sayiKodla(deger: number): string {
  if (!Number.isFinite(deger)) {
    throw new Error('canonicalJson: sayı sonlu (finite) olmalı');
  }
  // Düzeltme turu 1 — `Number.isInteger` YERİNE `Number.isSafeInteger`:
  // `Number.isInteger(1e21)` `true` döner (double hâlâ tam sayı DEĞERİNDE)
  // ama `String(1e21)` `"1e+21"` üretir — üstel gösterim GEÇERSİZ bir JSON
  // sayı görünümü DEĞİL (JSON grameri teknik olarak izin verse de) VE SQL
  // ikizinin (Görev 4, `numeric`/`bigint` tabanlı) üreteceği düz ondalık
  // metinle EŞLEŞMEZ — imza/hash paritesi kırılır. `Number.isSafeInteger`
  // hem ondalık (`1.5`) hem ±2^53 üstü büyüklüğü (ör. `1e21`) TEK kapıda
  // reddeder (`|n| > Number.MAX_SAFE_INTEGER` için `false`).
  if (!Number.isSafeInteger(deger)) {
    throw new Error(
      'canonicalJson: yalnız güvenli tam sayı desteklenir (ondalık ya da ±2^53 üstü değer reddedildi — üstel gösterim SQL paritesini kırar)',
    );
  }
  // `-0 === 0` — `String(-0)` "0" verir, ayrıca güvenlik için açıkça normalize edilir.
  return deger === 0 ? '0' : String(deger);
}

function diziElemaniKodla(eleman: unknown): string {
  if (eleman === undefined) {
    throw new Error('canonicalJson: dizi elemanı undefined olamaz (yalnız nesne ALANLARI atlanabilir)');
  }
  return degerKodla(eleman);
}

function nesneKodla(nesne: Record<string, unknown>): string {
  const prototip = Object.getPrototypeOf(nesne);
  if (prototip !== Object.prototype && prototip !== null) {
    throw new Error('canonicalJson: yalnız düz (plain) nesne desteklenir');
  }
  // `undefined` değerli alanlar YAZILMAZ (JSON.stringify ile aynı davranış);
  // sıralama BURADAN SONRA, kalan anahtarlar üzerinde yapılır.
  const anahtarlar = Object.keys(nesne)
    .filter((k) => nesne[k] !== undefined)
    .sort(utf8BaytSirasiKarsilastir);
  const parcalar = anahtarlar.map((k) => `${stringKodla(k)}:${degerKodla(nesne[k])}`);
  return `{${parcalar.join(',')}}`;
}

function degerKodla(deger: unknown): string {
  if (deger === null) {
    throw new Error('canonicalJson: null desteklenmiyor (alan ya YAZILMAZ ya da gerçek bir değer taşır)');
  }
  if (deger === undefined) {
    throw new Error('canonicalJson: undefined yalnız nesne ALANI değeri olarak (örtük biçimde) atlanabilir');
  }
  if (typeof deger === 'boolean') {
    return deger ? 'true' : 'false';
  }
  if (typeof deger === 'number') {
    return sayiKodla(deger);
  }
  if (typeof deger === 'string') {
    return stringKodla(deger);
  }
  if (Array.isArray(deger)) {
    return `[${deger.map(diziElemaniKodla).join(',')}]`;
  }
  if (typeof deger === 'object') {
    return nesneKodla(deger as Record<string, unknown>);
  }
  throw new Error(`canonicalJson: desteklenmeyen değer tipi (${typeof deger})`);
}

/**
 * `deger`i RFC 8785 (JCS) alt kümesine göre kanonik, boşluksuz bir JSON
 * metnine dönüştürür (spec §5.0). Nesne anahtarları UTF-8 bayt sırasına göre
 * dizilir; `undefined` alanlar atlanır; `null`, ondalık sayı, `NaN`/`Infinity`
 * ve düz-nesne/dizi/string/bool/int DIŞINDAKİ her tip `Error` fırlatır. Aynı
 * girdi HER ZAMAN bit-bit aynı çıktıyı üretir (determinizm — imza/hash
 * hesaplarının ön-koşulu).
 */
export function canonicalJson(deger: unknown): string {
  return degerKodla(deger);
}
