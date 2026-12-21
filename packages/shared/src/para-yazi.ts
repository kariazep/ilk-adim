// Dalga 4 (operasyon) Görev 14 — Resmî Yazı modalının "Yalnızca (Yazıyla)"
// tutar satırı için Türkçe sayı→yazı çevirici. Kaynak: canlı yayın commit'i
// 4ff0a4c, src/components/OfficialDocumentPrintModal.tsx:247-291 (eski uygulama, silindi)
// (`amountToTurkishWords`) — yalnız "aidat_makbuzu" belge türünün makbuz
// tutarı için kullanılıyordu, tek parametre alıyordu (`amountStr: string`,
// `parseInt` ile tam sayıya kırpılıyordu — kuruş HİÇ desteklenmiyordu) ve
// yalnız "Bin" basamağına kadar doğru çalışıyordu (bkz. aşağıdaki SAPMA 2).
//
// SAPMA 1 (yazım hatası düzeltmesi — "kaynak sayımı spec'i yener" ilkesinin
// bir başka yüzü: kaynaktaki BARİZ bir hata brief'in istediği doğruluğu
// bozamaz): kaynağın `onlar` dizisinde 80 (seksen) için 'Eksen' yazılıydı —
// Türkçe'de böyle bir sözcük yok, resmi bir belgede yanlış/anlamsız bir
// kelime BASILAMAZ. Burada 'Seksen' olarak düzeltildi.
//
// SAPMA 2 (milyon desteği — brief AYNEN "binler/milyon" sınır testi ister):
// kaynağın algoritması yalnız binler basamağını (`Math.floor(num/1000)`)
// TEK bir üç-haneli çevirimden geçiriyordu — 1.000.000 gibi bir değerde
// `convertThreeDigits(1000)` çağrılır ve dizi sınırları dışına taşardı
// (yüzler[10]/onlar[10] `undefined` → çıktıya "undefined" sızardı). Burada
// GENELLEŞTİRİLMİŞ bir grup-bazlı çevirici (bin/milyon/milyar) yazıldı;
// binler basamağındaki "Bin" (kaynağın `binler === 1` özel-durumu — "Bir
// Bin" DEĞİL, yalın "Bin") tüm ölçeklere genelleştirilmedi (yalnız Bin için
// geçerli bir Türkçe kural — milyon/milyar için her zaman "Bir Milyon"/"Bir
// Milyar" söylenir, kaynakta zaten bu basamaklar YOKTU).
//
// SAPMA 3 (kuruş desteği — brief AYNEN "sınırlar: 0/kuruş/binler/milyon"):
// kaynak yalnız tam TL tutarı (kuruş hep '00') basıyordu (bkz. o dosyanın
// `formattedReceiptAmount` yorumu: "tarifeler tam TL"). `tutarYaziyla` genel
// bir `@shared` yardımcısı olduğundan kesirli (kuruşlu) tutarları da doğru
// çevirir — tam TL kısmı 0 ise yalnız kuruş kısmı yazılır ("Elli Kuruş"),
// ikisi de 0 ise 'Sıfır Türk Lirası' (kaynağın boş string dönüşünden FARKLI
// — brief'in "0" sınır testi boş bir sonuç değil, dürüst bir metin ister).

const BIRLER = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz'];
const ONLAR = ['', 'On', 'Yirmi', 'Otuz', 'Kırk', 'Elli', 'Altmış', 'Yetmiş', 'Seksen', 'Doksan'];
const YUZLER = [
  '',
  'Yüz',
  'İki Yüz',
  'Üç Yüz',
  'Dört Yüz',
  'Beş Yüz',
  'Altı Yüz',
  'Yedi Yüz',
  'Sekiz Yüz',
  'Dokuz Yüz',
];
// Grup ölçekleri (üç-haneli gruplar sağdan sola) — index 0 boş bırakılır
// (birler grubu ölçek adı almaz), kaynağın YALNIZ desteklediği 'Bin'
// basamağının ötesine (Milyon/Milyar) genişletildi (SAPMA 2).
const OLCEKLER = ['', 'Bin', 'Milyon', 'Milyar'];

function ucHaneCevir(n: number): string {
  const y = Math.floor(n / 100);
  const o = Math.floor((n % 100) / 10);
  const b = n % 10;
  const parcalar: string[] = [];
  if (y > 0) parcalar.push(YUZLER[y]);
  if (o > 0) parcalar.push(ONLAR[o]);
  if (b > 0) parcalar.push(BIRLER[b]);
  return parcalar.join(' ');
}

/** 0 veya pozitif bir TAM sayıyı Türkçe yazıya çevirir (para birimi EKLEMEZ). */
function sayiYaziyla(n: number): string {
  if (n === 0) return 'Sıfır';

  const gruplar: number[] = [];
  let kalan = n;
  while (kalan > 0) {
    gruplar.push(kalan % 1000);
    kalan = Math.floor(kalan / 1000);
  }

  const parcalar: string[] = [];
  for (let i = gruplar.length - 1; i >= 0; i--) {
    const grup = gruplar[i];
    if (grup === 0) continue;
    // Kaynağın "binler === 1" özel-durumu (AYNEN): "Bir Bin" DEĞİL, yalın
    // "Bin" — yalnız Bin basamağı için geçerli bir Türkçe kural (Milyon/
    // Milyar'da her zaman "Bir Milyon"/"Bir Milyar" söylenir).
    if (i === 1 && grup === 1) {
      parcalar.push('Bin');
    } else {
      const olcek = OLCEKLER[i];
      parcalar.push(olcek ? `${ucHaneCevir(grup)} ${olcek}` : ucHaneCevir(grup));
    }
  }
  return parcalar.join(' ');
}

/**
 * Bir TL tutarını resmi evrak standardında Türkçe yazıya çevirir (ör.
 * `1500` → "Bin Beş Yüz Türk Lirası", `1500.75` → "Bin Beş Yüz Türk Lirası
 * Yetmiş Beş Kuruş"). Negatif/sonlu-olmayan (`NaN`/`Infinity`) girdi
 * savunmacı biçimde `0` sayılır (SAPMA 3 yorumu — resmi bir belgede asla
 * boş/anlamsız bir metin BASILMAZ).
 */
export function tutarYaziyla(amount: number): string {
  const guvenli = Number.isFinite(amount) && amount > 0 ? amount : 0;
  // Kayan-nokta tozu sigortası — fees/api.ts:invoiceKalan İLE AYNI 2-hane
  // yuvarlama ilkesi, kuruş her zaman 0-99 arası TAM sayı olsun diye.
  const yuvarli = Math.round(guvenli * 100) / 100;
  const tl = Math.floor(yuvarli);
  const kurus = Math.round((yuvarli - tl) * 100);

  if (tl === 0 && kurus === 0) return 'Sıfır Türk Lirası';

  const parcalar: string[] = [];
  if (tl > 0) parcalar.push(`${sayiYaziyla(tl)} Türk Lirası`);
  if (kurus > 0) parcalar.push(`${sayiYaziyla(kurus)} Kuruş`);
  return parcalar.join(' ');
}
