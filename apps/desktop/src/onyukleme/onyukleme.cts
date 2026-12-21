// Preload (Y6-3 kartı A6, G5; Y6-4 kartı A7): kum havuzlu pencerede sayfaya yalnız `window.ilkadim` köprüsünü açar.
// Tek dosyalık CommonJS'tir: kum havuzundaki preload başka dosya yükleyemez, tek yüklemesi electron'dur. Kanal adları
// burada düz metin yazılır; `KANALLAR` (src/ana/kopru-kanallari.ts) ile eşitliğini ana-bekcisi (B4) ölçer.
// `ipcRenderer` sayfaya açılmaz; sayfa yalnız aşağıdaki `kopru` nesnesinin üyelerini görür.
// Bağlantı yüklenirken eşzamanlı alınır (anahtar komut satırına konmaz); ana süreç uygun olmayan gönderene `null` verir.
// Y6-5 kartı A6: `acilisDurumu` ve `ilkKurulum` kapı sayfası içindir; ilk kurulum girdisini ana süreç kendisi
// doğrular (G16), preload yalnız iletir.
// Y6-6 kartı A6, A11, G12: uygulama kilidinin dokuz üyesi girdiyi olduğu gibi iletir (doğrulama ana süreçtedir).
// Uygulamanın kullanımı (tuş, işaretçi, tekerlek) preload'un kendi dinleyicisiyle izlenir ve en çok 5 sn'de bir
// `ilkadim:etkinlik` ile ana sürece bildirilir (boşta kilidi); bu kanal köprü nesnesine üye olarak AÇILMAZ.
// Y6-7 kartı A4: disk şifrelemesinin iki üyesi girdisizdir; kapalı devre ana süreçtedir.
// Y7-3 kartı A3: bekleyen imhanın üç üyesi; onayın taşıdığı sayıları ana süreç doğrular, preload yalnız iletir.
// Y7-4 kartı A3, K-Y7-22 (a): kura töreni oynarken Sahne sayfasının yolladığı etkinlik olayı da kullanım sayılır;
// aynı dinleyiciden, aynı seyreltmeyle geçer.
// Y7-5 kartı A1: `tanilamaKaydet` yüksüzdür; paketi ana süreç üretir ve kaydeder.
// Y8-3 kartı A1: yedeğin altı üyesi yüksüzdür (klasör yolu sayfadan GİTMEZ; klasörü ana süreç kendi penceresiyle
// sorar); kurtarma anahtarını yenilemenin iki üyesi kilit üyeleri gibi girdiyi olduğu gibi iletir.
// Y8-4 kartı A1: geri yüklemenin ve kopyayı kapatmanın dokuz üyesi; dosya yolu iki yönde de GEÇMEZ. Sınamanın girdisi
// ve kapatma yanıtı olduğu gibi iletilir (doğrulama ana süreçtedir), öbürleri yüksüzdür.
// Y8-5 kartı A1: güncellemenin üç üyesi yüksüzdür; kilit ve ön koşul denetimi ana süreçtedir.
import type {
  AcilisDurumu,
  DiskSifrelemeDurumu,
  GeriYuklemeDosyaSecimi,
  GeriYuklemeListesi,
  GeriYuklemeSinamaGirdisi,
  GeriYuklemeSinamasi,
  GuncellemeDurumu,
  GuncellemeKurSonucu,
  IlkadimKoprusu,
  IlkKurulumGirdisi,
  IlkKurulumSonucu,
  ImhaDurumu,
  ImhaOnaySonucu,
  ImhaSayilari,
  KaydetSonucu,
  KilitAyari,
  KilitSonucu,
  KopyaKapatmaBaslangici,
  MasaustuBaglantisi,
  MasaustuOturumu,
  ParolaHazirlamaSonucu,
  PdfKaydetIstegi,
  YedekAlmaSonucu,
  YedekDurumu,
  YedekKlasoruSonucu,
} from '../../../../packages/shared/src/masaustu-kopru.js';

const electron = require('electron') as typeof import('electron');

const SURUM_ONEKI = '--ilkadim-surum=';
const surumArgumani = process.argv.find((arguman) => arguman.startsWith(SURUM_ONEKI));

function baglantiyiAl(): MasaustuBaglantisi | null {
  const yanit: unknown = electron.ipcRenderer.sendSync('ilkadim:baglanti');
  if (yanit === null || typeof yanit !== 'object') return null;
  const { adres, anonAnahtar } = yanit as { adres?: unknown; anonAnahtar?: unknown };
  if (typeof adres !== 'string' || typeof anonAnahtar !== 'string') return null;
  return Object.freeze({ adres, anonAnahtar });
}

const kopru: IlkadimKoprusu = {
  surum: surumArgumani === undefined ? '' : surumArgumani.slice(SURUM_ONEKI.length),
  baglanti: baglantiyiAl(),
  oturumAl: (): Promise<MasaustuOturumu | null> => electron.ipcRenderer.invoke('ilkadim:oturum-al'),
  pdfKaydet: (istek: PdfKaydetIstegi): Promise<KaydetSonucu> =>
    electron.ipcRenderer.invoke('ilkadim:pdf-kaydet', { onerilenAd: String(istek?.onerilenAd) }),
  acilisDurumu: (): Promise<AcilisDurumu> => electron.ipcRenderer.invoke('ilkadim:acilis-durumu'),
  ilkKurulum: (girdi: IlkKurulumGirdisi): Promise<IlkKurulumSonucu> =>
    electron.ipcRenderer.invoke('ilkadim:ilk-kurulum', girdi),
  parolaHazirla: (parola: string): Promise<ParolaHazirlamaSonucu> =>
    electron.ipcRenderer.invoke('ilkadim:parola-hazirla', parola),
  parolaOnayla: (): Promise<boolean> => electron.ipcRenderer.invoke('ilkadim:parola-onayla'),
  kilidiAc: (parola: string): Promise<KilitSonucu> => electron.ipcRenderer.invoke('ilkadim:kilidi-ac', parola),
  kurtarmaIleYenile: (girdi: { anahtar: string; yeniParola: string }): Promise<KilitSonucu> =>
    electron.ipcRenderer.invoke('ilkadim:kurtarma-ile-yenile', girdi),
  sirlariKurtar: (anahtar: string): Promise<KilitSonucu> => electron.ipcRenderer.invoke('ilkadim:sirlari-kurtar', anahtar),
  kilitle: async (): Promise<void> => {
    await electron.ipcRenderer.invoke('ilkadim:kilitle');
  },
  parolaDegistir: (girdi: { eski: string; yeni: string }): Promise<KilitSonucu> =>
    electron.ipcRenderer.invoke('ilkadim:parola-degistir', girdi),
  kilitAyari: (): Promise<KilitAyari | null> => electron.ipcRenderer.invoke('ilkadim:kilit-ayari'),
  kilitAyariYaz: (ayar: KilitAyari): Promise<boolean> => electron.ipcRenderer.invoke('ilkadim:kilit-ayari-yaz', ayar),
  diskSifreleme: (): Promise<DiskSifrelemeDurumu> => electron.ipcRenderer.invoke('ilkadim:disk-sifreleme'),
  diskSifrelemeYenile: (): Promise<DiskSifrelemeDurumu> => electron.ipcRenderer.invoke('ilkadim:disk-sifreleme-yenile'),
  imhaDurumu: (): Promise<ImhaDurumu> => electron.ipcRenderer.invoke('ilkadim:imha-durumu'),
  imhaOnayla: (beklenen: ImhaSayilari): Promise<ImhaOnaySonucu> =>
    electron.ipcRenderer.invoke('ilkadim:imha-onayla', beklenen),
  imhaErtele: (): Promise<boolean> => electron.ipcRenderer.invoke('ilkadim:imha-ertele'),
  tanilamaKaydet: (): Promise<KaydetSonucu> => electron.ipcRenderer.invoke('ilkadim:tanilama-kaydet'),
  yedekDurumu: (): Promise<YedekDurumu | null> => electron.ipcRenderer.invoke('ilkadim:yedek-durumu'),
  yedekAl: (): Promise<YedekAlmaSonucu> => electron.ipcRenderer.invoke('ilkadim:yedek-al'),
  yedekKlasoruSec: (): Promise<YedekKlasoruSonucu> => electron.ipcRenderer.invoke('ilkadim:yedek-klasoru-sec'),
  yedekKlasorunuErtele: (): Promise<boolean> => electron.ipcRenderer.invoke('ilkadim:yedek-klasorunu-ertele'),
  yedeklemedenKapat: async (): Promise<void> => {
    await electron.ipcRenderer.invoke('ilkadim:yedeklemeden-kapat');
  },
  kapanisYedeginiYenile: async (): Promise<void> => {
    await electron.ipcRenderer.invoke('ilkadim:kapanis-yedegini-yenile');
  },
  kurtarmaYenilemeHazirla: (parola: string): Promise<ParolaHazirlamaSonucu> =>
    electron.ipcRenderer.invoke('ilkadim:kurtarma-yenileme-hazirla', parola),
  kurtarmaYenilemeOnayla: (): Promise<boolean> => electron.ipcRenderer.invoke('ilkadim:kurtarma-yenileme-onayla'),
  geriYuklemeyeGec: (): Promise<boolean> => electron.ipcRenderer.invoke('ilkadim:geri-yuklemeye-gec'),
  geriYuklemeListesi: (): Promise<GeriYuklemeListesi | null> =>
    electron.ipcRenderer.invoke('ilkadim:geri-yukleme-listesi'),
  geriYuklemeDosyasiSec: (): Promise<GeriYuklemeDosyaSecimi> =>
    electron.ipcRenderer.invoke('ilkadim:geri-yukleme-dosyasi-sec'),
  geriYuklemeSina: (girdi: GeriYuklemeSinamaGirdisi): Promise<GeriYuklemeSinamasi> =>
    electron.ipcRenderer.invoke('ilkadim:geri-yukleme-sina', girdi),
  geriYuklemeBaslat: (): Promise<boolean> => electron.ipcRenderer.invoke('ilkadim:geri-yukleme-baslat'),
  geriYuklemedenCik: async (): Promise<void> => {
    await electron.ipcRenderer.invoke('ilkadim:geri-yuklemeden-cik');
  },
  oncekiVeriyeDon: (): Promise<boolean> => electron.ipcRenderer.invoke('ilkadim:onceki-veriye-don'),
  kopyayiKapat: (): Promise<KopyaKapatmaBaslangici> => electron.ipcRenderer.invoke('ilkadim:kopyayi-kapat'),
  kopyaKapatmaYaniti: async (yanit: 'yinele' | 'vazgec'): Promise<void> => {
    await electron.ipcRenderer.invoke('ilkadim:kopya-kapatma-yaniti', yanit);
  },
  guncellemeDurumu: (): Promise<GuncellemeDurumu | null> => electron.ipcRenderer.invoke('ilkadim:guncelleme-durumu'),
  guncellemeDenetle: (): Promise<GuncellemeDurumu | null> => electron.ipcRenderer.invoke('ilkadim:guncelleme-denetle'),
  guncellemeKur: (): Promise<GuncellemeKurSonucu> => electron.ipcRenderer.invoke('ilkadim:guncelleme-kur'),
};

electron.contextBridge.exposeInMainWorld('ilkadim', kopru);

const ETKINLIK_ARALIGI_MS = 5_000;
let sonEtkinlik = 0;
function etkinlikBildir(): void {
  const an = Date.now();
  if (an - sonEtkinlik < ETKINLIK_ARALIGI_MS && an >= sonEtkinlik) return;
  sonEtkinlik = an;
  electron.ipcRenderer.send('ilkadim:etkinlik');
}
// Derleme DOM türlerini taşımaz: pencerenin olay dinleyicisi yalnız gereken biçimiyle tanımlanır.
const pencere = globalThis as unknown as {
  addEventListener(tur: string, dinleyici: () => void, secenek: { capture: boolean; passive: boolean }): void;
};
for (const tur of ['keydown', 'pointerdown', 'pointermove', 'wheel', 'ilkadim-etkinlik']) {
  pencere.addEventListener(tur, etkinlikBildir, { capture: true, passive: true });
}
