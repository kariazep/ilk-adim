// Türkçe İ/ı arama kurtarması (G10 bulgusu, Aşama 12 Görev 14a final triyaj
// #2): Postgres'in varsayılan (tr_TR OLMAYAN) locale'inde `ilike` yalnız ASCII
// büyük/küçük harf katlar — ASCII "irem" araması sunucu tarafında "İrem"
// (büyük NOKTALI İ) satırını HİÇ DÖNDÜRMEYEBİLİR; alttaki istemci ikincil
// filtresi (`toLocaleLowerCase('tr')`) yalnız sunucunun DÖNDÜRDÜĞÜ sayfayı
// daraltabilir, sunucunun hiç göndermediği bir satırı GERİ KAZANAMAZ. Kurtarma
// SUNUCU sorgusunun kendisinde: arama teriminin Türkçe'nin iki eşdeğerlik
// çiftini (noktalı i↔İ, noktasız ı↔I) kapsayan TÜM varyantları üretilir, HER
// varyant için AYRI bir ilike deseni kurulup or() ile birleştirilir. Bu işe
// yarar çünkü varyant deseni "İrem" iken hedef sütun da "İrem" İSE, Postgres'in
// `lower()`'ı o karaktere HANGİ sonucu üretirse üretsin İKİ TARAF DA AYNI
// dönüşümden geçtiğinden eşleşme garantilidir (locale'in KENDİSİ bilinmek
// ZORUNDA değil). Kapsam BİLİNÇLİ DAR: yalnız i-ailesi — ç/ğ/ö/ş/ü ASCII-dışı
// olsa da TEK YÖNLÜ bir klavye karışıklığı YARATMIYOR, kapsam dışı bırakıldı.
// Kalıcı/genel çözüm (`tr-TR-x-icu` collation, i-ailesi DIŞINDAKİ tüm Türkçe
// harfleri de kapsar) arama hacmi büyüyünce teknik-mimari.md §19 AÇIK KARAR
// satırıyla hâlâ değerlendirilebilir.
//
// (Aşama 13 Görev 10) TEK KAYNAK: bu fonksiyon önceden apps/web/src/features/
// children/api.ts VE apps/web/src/features/lottery/api.ts'te AYNEN kopyaydı
// (escapeOrFilterValue'nun "tek tüketicili küçük yardımcı paylaşılan modüle
// taşınmaz" emsalinin İSTİSNASI olarak — bu fonksiyon büyüdükçe/üçüncü bir
// tüketici eklendikçe kopya bakımı riskli hale geldi, bu yüzden BURAYA
// taşındı). İki tüketici de artık `@shared/turkish-search`'ten import eder.
//
// (G113 Dalga 1 · T10) İSTEMCİ tarafı alt-dize eşleşmesi (liste ve pano arama kutuları) için
// `trIcerir` aynı varyantları kullanır ve iki yanı da `toLocaleLowerCase('tr')` ile küçültür; kayıt
// metnini ve sorguyu düz küçültüp karşılaştırmak İ/ı çiftinde yanılır (turkce-yerel-guard bekçisi
// src genelinde o kalıbı yasaklar).
const TURKISH_I_PAIRS: readonly (readonly [string, string])[] = [
  ['i', 'İ'],
  ['I', 'ı'],
];

export function turkishSearchVariants(term: string): string[] {
  let variants = [term];
  for (const [a, b] of TURKISH_I_PAIRS) {
    const next = new Set(variants);
    for (const variant of variants) {
      if (variant.includes(a)) next.add(variant.split(a).join(b));
      if (variant.includes(b)) next.add(variant.split(b).join(a));
    }
    variants = Array.from(next);
  }
  return variants;
}

// (G113 Dalga 1 · T10) `metin`in İÇİNDE `sorgu`nun (i/İ ve ı/I varyantlarından) HERHANGİ biri geçiyor
// mu? Sorgu kırpılır ve boşsa (yalnız boşluk dahil) eşleşir. Hedef metin ve her varyant
// `toLocaleLowerCase('tr')` ile küçültülür: "İpek" ⇔ "ipek", "Irmak" ⇔ "ırmak", "Işıl" ⇔ "ışıl" iki
// yönde de bulunur. Arama sorgusu ve ad önceden düz küçültülmez; normalleştirme yalnız burada yapılır
// (features/announcements/messages.ts'teki pano araması aynı mantığı kullanır).
export function trIcerir(metin: string, sorgu: string): boolean {
  const q = sorgu.trim();
  if (q === '') return true;
  const hedef = metin.toLocaleLowerCase('tr');
  return turkishSearchVariants(q).some((varyant) => hedef.includes(varyant.toLocaleLowerCase('tr')));
}
