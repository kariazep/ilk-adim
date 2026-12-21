// supabase/functions/document-pdf/sozlesme-metin.ts — G89 Dalga C (Sonnet-B).
// Sözleşme (EK-2) mevzuat maddeleri + madde birleştirme yardımcıları. BU
// DOSYADA İMPORT SATIRI YOKTUR (`_shared/rol-mantik.ts` /
// `lottery-report/sozlesme.ts` kalıbı AYNEN — importsuz EF ikizi disiplini).
// ⚠ Bilinçli sapma: kart (B11) bu dosyanın `./metin.ts`ten import etmesini
// öngörüyordu, ama Deno'nun zorunlu `.ts` uzantılı yerel import'u
// `apps/web/tsconfig.json`da (`moduleResolution: bundler`, kapsam dışı bir
// dosya) `allowImportingTsExtensions` AÇIK OLMADIĞI için `document-pdf-metin-
// paritesi.test.ts` bu dosyayı ithal ettiğinde `tsc --noEmit`i TS5097 ile
// kırıyordu (kanıt: rapor). `BOS_ALAN` ve `formatTutarSade` bu yüzden
// `./metin.ts`teki AYNI değerlerle burada YEREL olarak yinelenir — ikisi de
// parite testinde (`sozlesmeMaddeleri` çıktısı üzerinden, BOS_ALAN'ı tetikleyen
// boş `il`/`aylik` girdisiyle) `./metin.ts`in kendi değerlerine karşı ayrıca
// ölçülür, drift sessiz kalamaz. Web karşılığı: `apps/web/src/features/
// registration-forms/sozlesme-metin.ts` + aynı dizindeki `messages.ts`
// (`SOZLESME_MADDELER`). Mevzuat metni (19 madde) BİREBİR kopyadır —
// kısaltılmaz/yeniden yazılmaz (E11/E13 disiplini, CLAUDE.md). Parite
// bekçisi: `apps/web/tests/functions/document-pdf-metin-paritesi.test.ts`.

// `./metin.ts`teki `BOS_ALAN` İLE BİREBİR AYNI değer (yukarıdaki yorumdaki
// gerekçeyle YEREL yinelenir).
const BOS_ALAN = '……………………………';

// `./metin.ts`teki `formatTutarSade` İLE BİREBİR AYNI gövde.
function formatTutarSade(deger: string | number): string {
  return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(deger));
}

// Web `registration-forms/messages.ts`teki `SOZLESME_MADDELER` İLE BİREBİR AYNI (19
// madde; yer tutucular {il}/{egitimYili}/{aylikKatkiPayi}).
export const SOZLESME_MADDELER: readonly string[] = [
  '1-{il} İl Millî Eğitim Müdürlüğü Tespit Komisyonu tarafından {egitimYili} eğitim-öğretim yılı için belirlenen aylık katkı payı {aylikKatkiPayi} TL dir.',
  '2-Veli belirlenen katkı payını her ayın 15 ini takip eden ilk üç iş günü içinde öder.',
  '3- Veli, okul yönetimince belirlenen eğitim şekline uymak zorundadır.',
  '4- Eylül ayı ile yarıyıl tatilinde aylık katkı payı tam olarak tahsil edilir.',
  '5-Haziran ayı ile 15 günden fazla rapora dayalı devamsızlık durumunda ise katkı payı alınmaz.',
  '6-Yönetmeliğin 7 nci maddesinde belirtilen durumlara istinaden bir seferde 15 günden fazla süre ile eğitim-öğretime ara verilmesi durumlarında, alınan katkı payı bir sonraki ayın katkı payına sayılır.',
  '7- Çocuğu okula kayıt yaptırdığı halde hiçbir hizmet almadan kayıttan vazgeçilmesi halinde alınan katkı payı iade edilir.',
  '8-Çocukların devamsızlığından okul yönetimi haberdar edilir. Bulaşıcı bir hastalık nedeniyle okula gelmeyen çocuklar, hastalık sonrasında "okula devamında sakınca olmadığına dair sağlık kuruluşlarından alınan tabip raporu getirmek zorundadır. Çocukların kullandıkları ilaçların takibi veli tarafından yapılmak zorundadır. Bu konuda okul yönetiminden ve öğretmenden talepte bulunulamaz.',
  '9- Devamsızlık yapan çocukla ilgili olarak bu Yönetmeliğin 18 inci maddesinin ikinci fıkrasının (b) bendi gereği işlem yapılır. Hizmet aldığı halde katkı payı ödemeyen veliler için, alacağın tahsiline yönelik genel hükümler çerçevesinde işlem yapılır.',
  '10-Okul Öncesi Eğitim Programı gereğince yapılması gereken ve okulun bulunduğu belediye hudutları içerisinde gerçekleştirilecek müze ziyareti, tiyatro ve benzeri sosyal etkinlikler ilgili mevzuatına göre yapılır.',
  '11-Okul yönetimince gerekli görülerek yakın çevre inceleme gezisi, tiyatro ve benzeri eğitim etkinliklerinin ücreti veli tarafından ayrıca karşılanır.',
  '12-Çocuklara maddi değeri yüksek olan kolye, küpe ve benzeri süs eşyaları takılmaz. Üzerinde isim yazılmayan çocuğa ait eşyanın ve izinsiz takılan süs eşyalarının kaybolması durumunda, öğretmen ya da okul yönetimi sorumlu değildir.',
  '13- Veli, okul yönetimi ve öğretmenin izni olmadan etkinlik sınıflarına giremez. Ancak, istekli olması durumunda önceden belirlenecek bir program doğrultusunda eğitim etkinliklerine katılabilir.',
  '14-Veli okul yönetimi ve grup öğretmenlerinin düzenlediği toplantılara katılmak zorundadır.',
  '15-Veli çocuğunu zamanında okula getirmek ve eğitim bitiminde okuldan almakla yükümlüdür.',
  '16-Okul yönetimi çocukları, sadece Yönetmeliğin ekinde yer alan EK-1 Acil Durumlarda Başvuru Formunda belirtilen kişilere teslim eder. Zorunlu hâllerde çocukların, EK-1 de belirtilen kişiler dışındaki şahıslar tarafından teslim alınması istenmesi durumunda, velinin okul yönetimine yazılı beyanda bulunması zorunludur.',
  '17-Veli, okul yönetiminin gerekli gördüğü durumlarda, çocuğunun sağlık taramasını, gerekirse tedavisini yaptırmak zorundadır.',
  '18-Bu sözleşmede belirtilmeyen hususlarda yönetmelik hükümleri uygulanır.',
  '19-Sözleşmede belirtilen hususlarla ilgili yaşanacak uyuşmazlık halinde {il} ilindeki mahkemeler yetkilidir.',
];

// Web `sozlesme-metin.ts`teki `ekMaddeler` İLE BİREBİR AYNI davranış.
export function ekMaddeler(icerik: string | null | undefined): string[] {
  return (icerik ?? '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

// Web `sozlesme-metin.ts`teki `maddeSayisi` İLE BİREBİR AYNI.
export function maddeSayisi(ekMaddeSayisi: number): number {
  return SOZLESME_MADDELER.length + ekMaddeSayisi;
}

// Web `sozlesme-metin.ts`teki `sozlesmeMaddeleri` İLE BİREBİR AYNI.
export function sozlesmeMaddeleri(girdi: {
  il: string | null;
  egitimYili: string;
  aylik: string | null;
  ekMaddeler: string[];
}): string[] {
  const il = girdi.il?.trim() ? girdi.il.trim() : BOS_ALAN;
  const yil = girdi.egitimYili.replace('-', '/');
  const aylik = girdi.aylik ? formatTutarSade(girdi.aylik) : BOS_ALAN;
  const resmi = SOZLESME_MADDELER.map((m) =>
    m.replaceAll('{il}', il).replaceAll('{egitimYili}', yil).replaceAll('{aylikKatkiPayi}', aylik),
  );
  const ek = girdi.ekMaddeler.map((m, i) => `${SOZLESME_MADDELER.length + i + 1}-${m}`);
  return [...resmi, ...ek];
}
