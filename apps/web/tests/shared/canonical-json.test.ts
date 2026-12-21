import { describe, it, expect } from 'vitest';
import { canonicalJson } from '@shared/canonical-json';

// G41 Kura v2 (Görev 3) — @shared/canonical-json. Spec docs/superpowers/specs/
// 2026-08-27-kura-v2-design.md §5.0 "Bayt/metin sözleşmesi" — RFC 8785 (JCS)
// alt kümesi. SABİT VEKTÖRLER (V1-V6) BU DOSYADAKİ literallerle Görev 4'te
// pgTAP'a AYNEN kopyalanacak — TEK KAYNAK burasıdır (kaynak/gerekçe:
// canonical-json.ts başlık yorumu). V5'in sha256 hex'i node `crypto` ile
// (`createHash('sha256').update(Buffer.from(v5, 'utf8')).digest('hex')`)
// hesaplandı ve literal olarak BU DOSYAYA yazıldı — bu literal SQL ikizinin
// (Görev 4) BAĞIMSIZ üretip karşılaştıracağı sabit referans değerdir. Düzeltme
// turu 1 (kontrolör bulgusu): bir önceki yorum "vitest içinde TEKRAR
// HESAPLANMAZ" diyordu ama bu YANLIŞTI — V5 testinin kendisi `crypto.subtle.
// digest` (WebCrypto) ile digest'i RUNTIME'DA YENİDEN hesaplar ve literale
// karşı KARŞILAŞTIRIR; bu KASITLI bir çapraz-doğrulama (Node `crypto` ile
// yazma-anında üretilen değer, WebCrypto ile çalışma-anında üretilen değerle
// AYNI mı) — "tekrar hesaplanmaz" değil, "iki bağımsız uygulamayla iki kez
// hesaplanır, ikisi eşleşir" doğrusu budur.

describe('@shared/canonical-json — kanonik metin vektörleri', () => {
  it('V1: anahtar sıralaması BAYT sırasına göre (ASCII + Türkçe karışık — localeCompare/native < DEĞİL)', () => {
    const girdi = { z: 1, a: 2, ç: 3, A: 4, İ: 5, ı: 6, b: 7 };
    expect(canonicalJson(girdi)).toBe('{"A":4,"a":2,"b":7,"z":1,"ç":3,"İ":5,"ı":6}');
  });

  it('V2: iç içe nesne/dizi — her seviyede anahtarlar sıralanır, boşluk yok', () => {
    const girdi = { list: [1, 2, { x: true, y: [false, 'a'] }], obj: { nested: { deep: [1, 2, 3] } } };
    expect(canonicalJson(girdi)).toBe(
      '{"list":[1,2,{"x":true,"y":[false,"a"]}],"obj":{"nested":{"deep":[1,2,3]}}}',
    );
  });

  it('V3: kaçış — tırnak + ters eğik çizgi + kontrol karakteri (\\uXXXX küçük harf hex)', () => {
    const girdi = { s: 'a"b\\cd\ne' };
    expect(canonicalJson(girdi)).toBe('{"s":"a\\"b\\\\cd\\u000ae"}');
  });

  it('V4: tie_note\'suz criteria örneği — undefined alan HİÇ YAZILMAZ (null ile karıştırılmaz)', () => {
    const girdi = { version: 2, template: 'resmi', tie_note: undefined, family_unit: true };
    expect(canonicalJson(girdi)).toBe('{"family_unit":true,"template":"resmi","version":2}');
  });

  it('V5: tam şablon criteria kanonik çıktısı + sha256 hex (node crypto ile önceden hesaplandı, literal)', async () => {
    const UUID_1 = '00000000-0000-4000-8000-000000000001';
    const UUID_2 = '00000000-0000-4000-8000-000000000002';
    const UUID_3 = '00000000-0000-4000-8000-000000000003';
    const tamKriter = {
      version: 2,
      template: 'resmi',
      reference_date: '2027-09-30',
      show_initials: false,
      age_groups: [
        {
          key: 'bes_yas',
          label: '5 Yaş',
          min_months: 57,
          max_months: 71,
          quota: 20,
          reserve_count: 5,
          class_ids: [UUID_1],
        },
        {
          key: 'dort_yas',
          label: '4 Yaş',
          min_months: 45,
          max_months: 56,
          quota: 20,
          reserve_count: 5,
          class_ids: [UUID_2],
        },
        {
          key: 'uc_yas',
          label: '3 Yaş',
          min_months: 36,
          max_months: 44,
          quota: 20,
          reserve_count: 5,
          class_ids: [UUID_3],
        },
      ],
      priority_tiers: [['deferred_first_grade'], ['in_catchment']],
      family_unit: true,
      balance: { gender: true, age: false },
      inclusion_max_per_class: 2,
      class_capacity_max: 20,
    };

    const beklenen =
      '{"age_groups":[{"class_ids":["00000000-0000-4000-8000-000000000001"],"key":"bes_yas","label":"5 Yaş","max_months":71,"min_months":57,"quota":20,"reserve_count":5},{"class_ids":["00000000-0000-4000-8000-000000000002"],"key":"dort_yas","label":"4 Yaş","max_months":56,"min_months":45,"quota":20,"reserve_count":5},{"class_ids":["00000000-0000-4000-8000-000000000003"],"key":"uc_yas","label":"3 Yaş","max_months":44,"min_months":36,"quota":20,"reserve_count":5}],"balance":{"age":false,"gender":true},"class_capacity_max":20,"family_unit":true,"inclusion_max_per_class":2,"priority_tiers":[["deferred_first_grade"],["in_catchment"]],"reference_date":"2027-09-30","show_initials":false,"template":"resmi","version":2}';
    const sonuc = canonicalJson(tamKriter);
    expect(sonuc).toBe(beklenen);

    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sonuc));
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    expect(hex).toBe('7db17e6709650f500cbc256878a380fb8cc8b168bcccf9efb84d6c519aeec99e');
  });

  // Düzeltme turu 1 (kontrolör bulgusu) — BMP-DIŞI (tamamlayıcı düzlem)
  // karakter izole vektörü. 'ﬀ' = U+FB00 (Latin küçük bitişik ligatür FF,
  // BMP-İÇİ, tek UTF-16 kod birimi). '😀' = U+1F600 (BMP-DIŞI, JS'te İKİ
  // UTF-16 kod birimlik bir surrogate-pair — yüksek surrogate 0xD83D=55357).
  // Kod noktası (= UTF-8 bayt) sırasına göre U+FB00 (64256) < U+1F600
  // (128512) — yani 'ﬀ' BAYT sırasında 'ﬀ' ÖNCE, '😀' SONRA gelmeli. JS'in
  // yerleşik `<` karşılaştırması İSE TERSİNİ verir: '😀'nin İLK UTF-16 kod
  // birimi (0xD83D=55357) 'ﬀ'nin tek kod biriminden (0xFB00=64256) KÜÇÜK
  // olduğundan native `<` '😀'yi 'ﬀ'den ÖNCE sıralar — V1 (ASCII+Türkçe,
  // hepsi BMP-içi) bu sapmayı YAKALAYAMAZ, bu vektör AYRICA gerekli. Bu
  // literal Görev 4'te pgTAP'a AYNEN kopyalanacak.
  it("V6: BMP-dışı karakter (😀, surrogate-pair) anahtar sıralaması — native `<` bunun TERSİNİ verirdi", () => {
    const girdi = { 'ﬀ': 1, '😀': 2 };
    expect('ﬀ' < '😀').toBe(false); // native UTF-16 karşılaştırması YANLIŞ sırayı verir (öz-test)
    expect(canonicalJson(girdi)).toBe('{"ﬀ":1,"😀":2}');
  });
});

describe('@shared/canonical-json — determinizm', () => {
  it('aynı girdi (anahtar sırası FARKLI verilse bile) bit-bit AYNI çıktıyı üretir', () => {
    const a = { x: 1, y: 2, z: 3 };
    const b = { z: 3, x: 1, y: 2 };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
  });

  it('iki ayrı çağrı AYNI sonucu verir', () => {
    const girdi = { a: [1, 2, 3], b: 'x' };
    expect(canonicalJson(girdi)).toBe(canonicalJson(girdi));
  });
});

describe('@shared/canonical-json — hata halleri', () => {
  it('üst düzey null Error fırlatır', () => {
    expect(() => canonicalJson(null)).toThrow();
  });

  it('bir nesne alanının değeri null olduğunda Error fırlatır (undefined ile KARIŞTIRILMAZ)', () => {
    expect(() => canonicalJson({ a: null })).toThrow();
  });

  it('üst düzey undefined Error fırlatır', () => {
    expect(() => canonicalJson(undefined)).toThrow();
  });

  it('dizi içindeki undefined eleman Error fırlatır (nesne ALANI değil — atlanamaz)', () => {
    expect(() => canonicalJson([1, undefined, 3])).toThrow();
  });

  it('ondalıklı (tam olmayan) sayı Error fırlatır', () => {
    expect(() => canonicalJson({ a: 1.5 })).toThrow();
  });

  // Düzeltme turu 1 (kontrolör bulgusu) — `Number.isInteger` → `Number.
  // isSafeInteger`: |n| ≥ 1e21 gibi büyük "tam sayı DEĞERİNDE" double'lar
  // `Number.isInteger` testinden GEÇER ama `String()` onları üstel gösterime
  // (`"1e+21"`) çevirir — bu SQL ikizinin (Görev 4, numeric tabanlı) düz
  // ondalık metniyle EŞLEŞMEYEN, geçersiz bir kanonik çıktı üretirdi.
  it('1e21 (üstel gösterime düşen büyük "tam sayı") Error fırlatır — SQL paritesi kırılırdı', () => {
    expect(() => canonicalJson({ a: 1e21 })).toThrow();
  });

  it('negatif 1e21 de Error fırlatır', () => {
    expect(() => canonicalJson({ a: -1e21 })).toThrow();
  });

  it('Number.MAX_SAFE_INTEGER + 1 (güvenli tam sayı sınırı AŞILDI) Error fırlatır', () => {
    expect(() => canonicalJson({ a: Number.MAX_SAFE_INTEGER + 1 })).toThrow();
  });

  it('Number.MAX_SAFE_INTEGER (sınır DAHİL) hata FIRLATMAZ', () => {
    expect(canonicalJson({ a: Number.MAX_SAFE_INTEGER })).toBe('{"a":9007199254740991}');
  });

  it('NaN Error fırlatır', () => {
    expect(() => canonicalJson({ a: Number.NaN })).toThrow();
  });

  it('Infinity Error fırlatır', () => {
    expect(() => canonicalJson({ a: Number.POSITIVE_INFINITY })).toThrow();
  });

  it('Date örneği (düz nesne değil) Error fırlatır', () => {
    expect(() => canonicalJson({ a: new Date() })).toThrow();
  });

  it('fonksiyon değeri Error fırlatır', () => {
    expect(() => canonicalJson({ a: () => 1 })).toThrow();
  });

  it('bigint değeri Error fırlatır', () => {
    expect(() => canonicalJson({ a: 1n })).toThrow();
  });

  it('negatif tam sayı ve sıfır doğru kodlanır (hata FIRLATMAZ)', () => {
    expect(canonicalJson({ a: -5, b: 0, c: -0 })).toBe('{"a":-5,"b":0,"c":0}');
  });

  it('boş nesne/dizi doğru kodlanır', () => {
    expect(canonicalJson({})).toBe('{}');
    expect(canonicalJson([])).toBe('[]');
  });
});
