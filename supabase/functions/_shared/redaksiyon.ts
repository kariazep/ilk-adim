// supabase/functions/_shared/redaksiyon.ts — hata günlüğüne yazılan hata
// iletisinin kişisel veri maskelemesi (kimlik no, telefon, IBAN, e-posta).
//
// Tüketiciler: `_shared/hata-gunlugu.ts` (günlüğe giden iletiyi bu işlevden
// geçirir) ve davranış testi `apps/web/tests/functions/redaksiyon.test.ts`.
// Modül SAF TS'tir (içe aktarma satırı yok): hem Deno edge-runtime'da hem
// vitest'te doğrudan çalışır.
//
// Desenler bilinçli GENİŞ tutulmuştur (fail-closed): fazla maskelemek kişisel
// veri sızdırmaktan evlâdır. Ad/soyad ve serbest anlatı desenle YAKALANAMAZ —
// bu modülün BİLİNÇLİ sınırıdır.
//
// ⚠ `TELEFON_REGEX` lookbehind kullanır; bu modül BUGÜN yalnız testlerden ve
// EF'ten (Deno/V8) kullanılır. Tarayıcı paketine import edilecekse önce
// Safari<16.4 desteği değerlendirilmelidir (parse-time SyntaxError riski).

// ════════════════════════════════════════════════════════════════════
// redakteEt — sıra ZORUNLU: IBAN → TCKN → telefon → e-posta.
//   1) IBAN ÖNCE: aksi hâlde telefon deseni IBAN'ın 24 art arda haneli
//      rakam dizisini PARÇALAR, IBAN hiç bütün yakalanmaz.
//   2) TCKN, telefondan ÖNCE: tam-11-hane deseni telefonun geniş (önek
//      YOK/10-11 hane) deseninden DAHA DAR/kesin bir eşleşmedir — ayraçsız
//      tam 11 haneli bir dizi (ör. "05551111111") bu sırada ÖNCE TCKN'ye
//      düşer. Bu YANLIŞ-KATEGORİ üretir ama YİNE DE MASKELENİR (yalnız
//      etiket değişir — fail-closed sonucu bozulmaz, üç telefon yazımından
//      yalnız ayraçsız olanı bu şekilde [TCKN] çıkar).
//   3) E-posta EN SON: `@` biçimi diğer üç desenle ÇAKIŞMAZ, sıradaki
//      konumu keyfîdir (yalnız listenin sonunda tutuldu).
// ════════════════════════════════════════════════════════════════════

// IBAN — TR + 24 hane (aralarda TEK boşluk serbest) ÖNCE (Türkiye'nin somut
// biçimi, örn. "TR33 0006 1005 1978 6457 8413 26"); GENEL desen (herhangi
// 2 harfli ülke kodu + 2 kontrol hanesi + 11-30 alfasayısal, boşluksuz)
// SONRA — yabancı IBAN'lar için kaba bir yakalayıcı.
const IBAN_TR_REGEX = /\bTR(?:[ ]?\d){24}\b/g;
const IBAN_GENEL_REGEX = /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g;

// TCKN — tam 11 hane, kelime sınırlarıyla (`\b`): 10 ya da 12 haneli bitişik
// bir sayı BU DESENLE HİÇ eşleşmez (fazladan/eksik bir hane sınırdaki `\b`
// koşulunu bozar, ör. 12 hanelik bir dizide ilk 11 hane denense bile 12.
// hane bitişik olduğundan sınır oluşmaz) — yıl gibi kısa sayılar (2026) da
// AYNI nedenle dokunulmadan kalır.
const TCKN_REGEX = /\b\d{11}\b/g;

// Telefon — (+90 ya da 0 öneki OPSİYONEL) + 3-3-2-2 hane grupları (toplam 10
// hane; önek "0" ise fiilen 11 haneye çıkar) — aradaki boşluk/tire/parantez
// SERBEST. Baştaki `(?<![\d+])`/sondaki `(?!\d)` bilerek `\b` YERİNE
// kullanılır: `\b`, `+` niteliğindeki karakterin İKİ YANINDA DA "kelime
// dışı" sayıldığından "+90" önekinin başındaki `+`'yı asla bir eşleşmenin
// içine ALAMAZ (denendi, `\b` ile "+90 555 111 11 11" öneki KAÇIRIYORDU) —
// lookaround, komşu karakterin sadece rakam/`+` OLUP OLMADIĞINA bakar.
const TELEFON_REGEX = /(?<![\d+])(?:\+90[-\s]?|0[-\s]?)?\(?\d{3}\)?[-\s]?\d{3}[-\s]?\d{2}[-\s]?\d{2}(?!\d)/g;

// E-posta — basit/geniş desen (RFC tam doğrulama DEĞİL — KASITLI geniş,
// fail-closed ilkesiyle tutarlı). BİLİNEN KENAR DURUMU: sondaki `\S+` boşluk
// dışında HER karakteri yutar — e-postadan HEMEN SONRA (araya boşluk
// KOYMADAN) gelen bir noktalama işareti (ör. "ali@ornek.com,") de maskeye
// dahil olur. Bu, kişisel veri sızdırmamak için kabul edilen fail-closed
// bir yan etkidir (birkaç fazla karakter kaybı, e-posta sızıntısından
// EVLADIR) — desen bilerek geniştir.
const EPOSTA_REGEX = /\S+@\S+\.\S+/g;

export function redakteEt(metin: string): string {
  let sonuc = metin;
  sonuc = sonuc.replace(IBAN_TR_REGEX, '[IBAN]');
  sonuc = sonuc.replace(IBAN_GENEL_REGEX, '[IBAN]');
  sonuc = sonuc.replace(TCKN_REGEX, '[TCKN]');
  sonuc = sonuc.replace(TELEFON_REGEX, '[TELEFON]');
  sonuc = sonuc.replace(EPOSTA_REGEX, '[EPOSTA]');
  return sonuc;
}
