// packages/shared/src/csv.ts — G85-A (İstemci + shared, Sonnet-B). Saf,
// bağımlılıksız YAPRAK modül (hiçbir şey ithal ETMEZ). Tek görevi: CSV (RFC 4180'e
// yakın) metnini `string[][]`'e çevirmek — I/O yok, throw yok, her girdi
// için BİR çıktı üretir. Dosya okuma (File → text) ve kodlama/boyut
// kontrolleri ÇAĞIRANDA (features/children/import/ayristir.ts) yapılır.
//
// Ayraç seçimi (K2): İLK SATIRDAN, tırnak DIŞINDA en çok geçen aday
// (`;` | `,` | `\t`); eşitlikte öncelik `;` > `,` > sekme (Türkiye'de Excel
// yerelinin ondalık ayıracı virgül olduğundan CSV dışa aktarımı genelde
// noktalı virgül kullanır — bu yüzden ilk öncelik `;`). Tek sütunlu bir
// dosyada (hiçbir aday YOK) varsayılan `;` seçilir — sonuç değişmez (ayraç
// hiç görünmüyorsa satır zaten tek alan olarak kalır).
const ADAY_AYRAÇLAR = [';', ',', '\t'] as const;

/** Tırnak DIŞINDAKİ ilk satır sonunu (`\r` ya da `\n`) bulur; yoksa metnin tamamı. */
function ilkSatiriBul(metin: string): string {
  let tirnakIcinde = false;
  for (let i = 0; i < metin.length; i += 1) {
    const ch = metin[i];
    if (ch === '"') {
      if (tirnakIcinde && metin[i + 1] === '"') {
        i += 1; // kaçışlı `""` — tırnak durumunu DEĞİŞTİRMEZ
        continue;
      }
      tirnakIcinde = !tirnakIcinde;
      continue;
    }
    if (!tirnakIcinde && (ch === '\n' || ch === '\r')) {
      return metin.slice(0, i);
    }
  }
  return metin;
}

function ayracSec(metin: string): string {
  const ilkSatir = ilkSatiriBul(metin);
  const sayilar = new Map<string, number>();
  let tirnakIcinde = false;
  for (let i = 0; i < ilkSatir.length; i += 1) {
    const ch = ilkSatir[i];
    if (ch === '"') {
      if (tirnakIcinde && ilkSatir[i + 1] === '"') {
        i += 1;
        continue;
      }
      tirnakIcinde = !tirnakIcinde;
      continue;
    }
    if (tirnakIcinde) continue;
    if ((ADAY_AYRAÇLAR as readonly string[]).includes(ch)) {
      sayilar.set(ch, (sayilar.get(ch) ?? 0) + 1);
    }
  }

  let secilen: string = ADAY_AYRAÇLAR[0];
  let enYuksek = -1;
  for (const aday of ADAY_AYRAÇLAR) {
    const sayi = sayilar.get(aday) ?? 0;
    // `>` (kesin büyük) — eşitlikte İLK bulunan (öncelik sırasındaki) aday
    // korunur, ADAY_AYRAÇLAR dizisinin sırası ZATEN `;` > `,` > sekme.
    if (sayi > enYuksek) {
      enYuksek = sayi;
      secilen = aday;
    }
  }
  return secilen;
}

/**
 * CSV metnini `string[][]`'e çevirir: BOM (U+FEFF baytı) atılır; ayraç ilk
 * satırdan otomatik seçilir; RFC 4180 tırnak kuralları uygulanır (`"..."` ile
 * sarılı alan içinde ayraç/satır sonu VERİ sayılır, `""` kaçışlı tırnak
 * LİTERAL tırnağa çözülür); CRLF ve LF ikisi de satır sonu sayılır; tamamen
 * boş satırlar (araya serpiştirilmiş dahil) ATLANIR.
 */
export function csvAyristir(metin: string): string[][] {
  const temiz = metin.charCodeAt(0) === 0xfeff ? metin.slice(1) : metin;
  const ayrac = ayracSec(temiz);

  const satirlar: string[][] = [];
  let satir: string[] = [];
  let alan = '';
  let tirnakIcinde = false;
  let alanBasladi = false; // bu alanda en az bir karakter/tırnak İŞLENDİ mi

  function alaniBitir(): void {
    satir.push(alan);
    alan = '';
    alanBasladi = false;
  }
  function satiriBitir(): void {
    alaniBitir();
    satirlar.push(satir);
    satir = [];
  }

  const n = temiz.length;
  let i = 0;
  while (i < n) {
    const ch = temiz[i];
    if (tirnakIcinde) {
      if (ch === '"') {
        if (temiz[i + 1] === '"') {
          alan += '"';
          i += 2;
          continue;
        }
        tirnakIcinde = false;
        i += 1;
        continue;
      }
      alan += ch;
      i += 1;
      continue;
    }
    if (ch === '"' && !alanBasladi) {
      tirnakIcinde = true;
      alanBasladi = true;
      i += 1;
      continue;
    }
    if (ch === ayrac) {
      alaniBitir();
      i += 1;
      continue;
    }
    if (ch === '\r') {
      if (temiz[i + 1] === '\n') i += 1;
      satiriBitir();
      i += 1;
      continue;
    }
    if (ch === '\n') {
      satiriBitir();
      i += 1;
      continue;
    }
    alan += ch;
    alanBasladi = true;
    i += 1;
  }
  // Son satır — sondaki satır sonundan SONRA hiçbir karakter kalmadıysa
  // (dosya `\n` ile bitiyorsa) burada ekstra boş satır EKLENMEZ.
  if (alan.length > 0 || satir.length > 0) {
    satiriBitir();
  }

  // Tamamen boş satırlar (hiç ayraç yok, tek alan '') atlanır — hem araya
  // serpiştirilmiş hem sondaki boş satır bu yolla elenir.
  return satirlar.filter((s) => !(s.length === 1 && s[0] === ''));
}
