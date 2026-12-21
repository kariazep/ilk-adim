// Köprü kanalları (Y6-3 kartı A6, G5): ana süreç ile preload arasındaki IPC kanal adlarının tek kaynağı.
// Kum havuzlu preload bu dosyayı `require` edemez; adlar orada düz metin yazılır ve ana-bekcisi (B4) iki tarafın
// birebir aynı kümeyi taşıdığını ölçer.
// Y6-4 kartı A7: `baglanti` eşzamanlıdır (preload yüklenirken `sendSync`), `oturumAl` `invoke` ile çağrılır.
// Y6-5 kartı A6: `acilisDurumu` ve `ilkKurulum` `invoke` ile çağrılır.
// Y6-6 kartı A11: uygulama kilidinin dokuz kanalı `invoke` ile çağrılır; `etkinlik` preload'un kendi dinleyicisinden
// `send` ile yollanır (köprü nesnesine üye olarak açılmaz).
// Y6-7 kartı A4: disk şifrelemesinin iki kanalı `invoke` ile çağrılır.
// Y7-3 kartı A3: bekleyen imhanın üç kanalı `invoke` ile çağrılır.
// Y7-5 kartı A1: tanılama dosyasının kanalı `invoke` ile, yüksüz çağrılır.
// Y8-3 kartı A1: yedeğin altı kanalı (`kopruler/yedek.ts`) ve kurtarma anahtarını yenilemenin iki kanalı
// (`kopruler/kilit.ts`) `invoke` ile çağrılır.
// Y8-4 kartı A1: geri yükleme sihirbazının ve kopyayı kapatmanın dokuz kanalı (`kopruler/geri-yukleme.ts`) `invoke`
// ile çağrılır.
// Y8-5 kartı A1: güncellemenin üç kanalı (`kopruler/guncelleme.ts`) `invoke` ile çağrılır.
export const KANALLAR = {
  pdfKaydet: 'ilkadim:pdf-kaydet',
  baglanti: 'ilkadim:baglanti',
  oturumAl: 'ilkadim:oturum-al',
  acilisDurumu: 'ilkadim:acilis-durumu',
  ilkKurulum: 'ilkadim:ilk-kurulum',
  parolaHazirla: 'ilkadim:parola-hazirla',
  parolaOnayla: 'ilkadim:parola-onayla',
  kilidiAc: 'ilkadim:kilidi-ac',
  kurtarmaIleYenile: 'ilkadim:kurtarma-ile-yenile',
  sirlariKurtar: 'ilkadim:sirlari-kurtar',
  kilitle: 'ilkadim:kilitle',
  parolaDegistir: 'ilkadim:parola-degistir',
  kilitAyari: 'ilkadim:kilit-ayari',
  kilitAyariYaz: 'ilkadim:kilit-ayari-yaz',
  etkinlik: 'ilkadim:etkinlik',
  diskSifreleme: 'ilkadim:disk-sifreleme',
  diskSifrelemeYenile: 'ilkadim:disk-sifreleme-yenile',
  imhaDurumu: 'ilkadim:imha-durumu',
  imhaOnayla: 'ilkadim:imha-onayla',
  imhaErtele: 'ilkadim:imha-ertele',
  tanilamaKaydet: 'ilkadim:tanilama-kaydet',
  yedekDurumu: 'ilkadim:yedek-durumu',
  yedekAl: 'ilkadim:yedek-al',
  yedekKlasoruSec: 'ilkadim:yedek-klasoru-sec',
  yedekKlasorunuErtele: 'ilkadim:yedek-klasorunu-ertele',
  yedeklemedenKapat: 'ilkadim:yedeklemeden-kapat',
  kapanisYedeginiYenile: 'ilkadim:kapanis-yedegini-yenile',
  kurtarmaYenilemeHazirla: 'ilkadim:kurtarma-yenileme-hazirla',
  kurtarmaYenilemeOnayla: 'ilkadim:kurtarma-yenileme-onayla',
  geriYuklemeyeGec: 'ilkadim:geri-yuklemeye-gec',
  geriYuklemeListesi: 'ilkadim:geri-yukleme-listesi',
  geriYuklemeDosyasiSec: 'ilkadim:geri-yukleme-dosyasi-sec',
  geriYuklemeSina: 'ilkadim:geri-yukleme-sina',
  geriYuklemeBaslat: 'ilkadim:geri-yukleme-baslat',
  geriYuklemedenCik: 'ilkadim:geri-yuklemeden-cik',
  oncekiVeriyeDon: 'ilkadim:onceki-veriye-don',
  kopyayiKapat: 'ilkadim:kopyayi-kapat',
  kopyaKapatmaYaniti: 'ilkadim:kopya-kapatma-yaniti',
  guncellemeDurumu: 'ilkadim:guncelleme-durumu',
  guncellemeDenetle: 'ilkadim:guncelleme-denetle',
  guncellemeKur: 'ilkadim:guncelleme-kur',
} as const;
