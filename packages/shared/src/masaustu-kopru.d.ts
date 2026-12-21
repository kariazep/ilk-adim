// Masaüstü köprü sözleşmesi (Y6-3 kartı A6, G4): preload'un sayfaya açtığı `window.ilkadim` nesnesinin tipi.
// Yalnız tip taşır (`.d.ts`): masaüstü derlemesi `rootDir: src` dışındaki bir `.ts` dosyasını ithal edince TS6059
// verir. Sonraki kartlar (Y6-4 … Y6-7) bu sözleşmeye alan ekler.

export interface PdfKaydetIstegi {
  onerilenAd: string;
}

export type KaydetSonucu = { durum: 'kaydedildi' } | { durum: 'vazgecildi' } | { durum: 'hata' };

// Y6-4 kartı A7: arayüzün bağlanacağı yerel ağ geçidi. Preload yüklenirken eşzamanlı alınır; köprü varken arayüz
// ortam değişkenini değil bunu kullanır. Uygun olmayan gönderende `null`.
export interface MasaustuBaglantisi {
  adres: string;
  anonAnahtar: string;
}

// Y6-4 kartı A7: ana sürecin ürettiği oturum. Alanlar masaüstü ağ geçidinin `Oturum` arayüzüyle (A5) AYNIDIR;
// supabase-js bu nesneyi depodan JSON olarak okur.
export interface MasaustuOturumu {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
  expires_at: number;
  user: {
    id: string;
    aud: 'authenticated';
    role: 'authenticated';
    email: string;
    app_metadata: Record<string, unknown>;
    user_metadata: Record<string, unknown>;
    created_at: string;
  };
}

// Y6-5 kartı A6: kapı sayfasının (`acilis.html`) yokladığı açılış durumu. `yuzde` 0 – 100 tam sayıdır.
// Y6-6 kartı A6: uygulama kilidinin dört aşaması eklendi; `hazir`ın `donus` alanı kilit açılınca gidilecek uygulama
// içi yoldur (yoksa `null`). `beklemeSn` yanlış deneme beklemesinin kalan saniyesidir (0 = bekleme yok).
// Y8-1 kartı A1: `hata` — arka uç açılamadı; kapı sayfası açılış hata ekranını çizer ve yoklamayı durdurur.
// Y8-3 kartı A1: `yedek-klasoru` — parola var, yedek klasörü kararı verilmemiş; `kapaniyor` — program kapanırken
// yedek alınıyor (`hata` doluysa yedek durmuştur, ekran "Yeniden dene" ve "Yedeklemeden kapat" gösterir).
// Y8-4 kartı A1: `hata` iki bayrak kazandı (`geriYuklenebilir`: "Yedekten geri yükle" çizilir; `oncekiVeri`: "Önceki
// verilere dön" çizilir). `geri-yukleme` — sihirbaz; `geri-yukleniyor` — geri yükleme sürüyor (kapı yoklar);
// `geri-yukleme-bitti` — sonuç ekranı; `kopya-kapatiliyor` — "Yedek al ve bu kopyayı kapat" sürüyor (kapı yoklar;
// `hata` doluysa durmuştur, ekran "Yeniden dene" ve "Vazgeç" gösterir); `kopya-kapali` — bu kopya kapatılmış.
// Y8-5 kartı A1: `guncelleniyor` — güncelleme kuruluyor; program kapanacak ve yeni sürümle açılacak (düğmesiz ekran).
export type AcilisDurumu =
  | { asama: 'aciliyor'; ilkKurulum: boolean; yuzde: number }
  | { asama: 'sir-kurtarma'; beklemeSn: number }
  | { asama: 'hata'; neden: AcilisHataNedeni; geriYuklenebilir: boolean; oncekiVeri: boolean }
  | { asama: 'kurulum-gerekli' }
  | { asama: 'parola-belirle' }
  | { asama: 'yedek-klasoru' }
  | { asama: 'kilitli'; beklemeSn: number }
  | { asama: 'kilit-bozuk' }
  | { asama: 'kapaniyor'; adim: YedekAdimi | null; hata: YedekAlmaHatasi | null }
  | { asama: 'hazir'; donus: string | null }
  | { asama: 'geri-yukleme'; giris: GeriYuklemeGirisi }
  | { asama: 'geri-yukleniyor'; adim: GeriYuklemeAdimi }
  | {
      asama: 'geri-yukleme-bitti';
      sonuc: { tamam: true; yedekTarihi: string; parolaDegisti: boolean } | { tamam: false; hata: GeriYuklemeHataNedeni };
    }
  | { asama: 'kopya-kapatiliyor'; adim: YedekAdimi | null; hata: YedekAlmaHatasi | null }
  | { asama: 'kopya-kapali'; tarih: string | null }
  | { asama: 'guncelleniyor' };

/**
 * Y8-1: arka uç açılamadı. `veritabani`: aşağıdakiler dışındaki her hata.
 * Y8-3: `yedek` — bekleyen migration'dan önce alınması gereken yedek alınamadı.
 * Y8-5: `kume-surumu` — veri, programın başka bir PostgreSQL ana sürümüyle oluşturulmuş.
 */
export type AcilisHataNedeni = 'veritabani' | 'sirlar' | 'veri-koku-kullanimda' | 'yedek' | 'kume-surumu';

// Y8-5 kartı A1: güncelleme. İndirmeyi ve denetimi ana süreçteki güncelleme yöneticisi yapar; köprü yalnız durumu
// verir ve isteği iletir.
export type GuncellemeAsamasi = 'bos' | 'denetleniyor' | 'indiriliyor' | 'hazir';
export type GuncellemeHatasi = 'baglanti' | 'dogrulama' | 'bilinmeyen';
export type GuncellemeEngeli = 'toren' | 'yedek-suruyor';
export interface GuncellemeDurumu {
  /** Kurulu sürüm. */
  surum: string;
  /** Güncelleme bu çalıştırmada kullanılabiliyor mu (paketli program ya da test kipi). */
  etkin: boolean;
  asama: GuncellemeAsamasi;
  /** İndirilmekte olan ya da kurulmaya hazır sürüm. */
  yeniSurum: string | null;
  /** Yeni sürümün notları, düz metin. */
  notlar: string | null;
  /** İndirme yüzdesi 0 – 100; `indiriliyor` dışında null. */
  yuzde: number | null;
  /** Son başarılı denetimin zamanı (ISO). */
  sonDenetim: string | null;
  /** Yalnız ELLE denetimin hatası. */
  sonHata: GuncellemeHatasi | null;
  /** `hazir` iken kurulumu şu an engelleyen neden. */
  engel: GuncellemeEngeli | null;
}
export type GuncellemeKurSonucu =
  | { durum: 'hazir-degil' }
  | { durum: 'engelli'; neden: GuncellemeEngeli }
  | { durum: 'yedek-alinamadi'; hata: YedekAlmaHatasi }
  | { durum: 'kurulamadi' };

// Y8-3 kartı A1: yedeğin günlük kullanımı. Yedeği alan, saklayan ve uyaran çekirdekteki yedek yöneticisidir; köprü
// yalnız durumu verir ve isteği iletir.
export type YedekAdimi = 'dokum' | 'dosyalar' | 'dogrulama' | 'kopya';
export type YedekAlmaHatasi = 'yer-yok' | 'klasor-yok' | 'dogrulama' | 'iptal' | 'bilinmeyen';
export type YedekUyarisi = 'yedek-alinamadi' | 'klasore-yazilamiyor' | 'klasor-yok';
export interface YedekDurumu {
  /** Seçilen klasörün yolu (yalnız Yedekleme sayfasında görünür). */
  hedef: string | null;
  /** Günlük havuzun son yedeği; `tarih` ISO biçimindedir. */
  sonYedek: { tarih: string; bayt: number } | null;
  /** Klasöre son başarılı kopyanın tarihi. */
  sonKopya: string | null;
  /** Klasör seçili ama son yedek orada değil. */
  kopyaBekliyor: boolean;
  suren: YedekAdimi | null;
  uyari: YedekUyarisi | null;
  sonHata: YedekAlmaHatasi | null;
}
export type YedekAlmaSonucu =
  | { tamam: true; kopya: 'tamam' | 'olmadi' | 'klasor-secilmedi' }
  | { tamam: false; hata: YedekAlmaHatasi };
/** `uygun-degil`: veri kökünün içi ya da üstü. */
export type YedekKlasoruSonucu =
  | { durum: 'secildi' }
  | { durum: 'vazgecildi' }
  | { durum: 'hata'; neden: 'yazilamiyor' | 'uygun-degil' | 'bilinmeyen' };

// Y8-4 kartı A1: geri yükleme sihirbazı. Dosyanın yolu ve adı arayüze gitmez, arayüzden gelmez: arayüz yedeği yalnız
// ana sürecin verdiği rastgele kimlikle tanır.
/** Sihirbazın açıldığı yer. `sir-kurtarma` ve `kilit-bozuk` ekranlarından açılan sihirbazın girişi `hata`dır. */
export type GeriYuklemeGirisi = 'ayar' | 'kurulum' | 'hata' | 'kopya-kapali';
export type GeriYuklemeAdimi = 'guvenlik-yedegi' | 'denetim' | 'kurulum' | 'dosyalar' | 'tamamlama';
export type GeriYuklemeHataNedeni =
  | 'guvenlik-yedegi'
  | 'anahtar-yanlis'
  | 'bozuk'
  | 'surum-yeni'
  | 'okunamadi'
  | 'yer-yok'
  | 'kurulamadi';
export type YedekDosyasiNedeni =
  | 'gunluk'
  | 'kapanis'
  | 'elle'
  | 'kopya-kapat'
  | 'guncelleme'
  | 'goc'
  | 'imha'
  | 'geri-yukleme';
export interface GeriYuklenebilirYedek {
  /** Ana sürecin verdiği rastgele kimlik; yol DEĞİL. */
  kimlik: string;
  /** ISO biçiminde. */
  tarih: string;
  neden: YedekDosyasiNedeni;
  bayt: number;
  yer: 'bilgisayar' | 'klasor' | 'secilen';
}
/** Yedekler yeniden eskiye sıralıdır. */
export interface GeriYuklemeListesi {
  yedekler: GeriYuklenebilirYedek[];
  klasorOkunamadi: boolean;
}
export type GeriYuklemeDosyaSecimi =
  | { durum: 'secildi'; yedek: GeriYuklenebilirYedek }
  | { durum: 'vazgecildi' }
  | { durum: 'hata'; neden: 'bozuk' | 'surum-yeni' | 'okunamadi' };
export interface GeriYuklemeOzeti {
  yedekTarihi: string;
  /** Bu bilgisayardaki son değişiklik; `null`: okul yok ya da okunamadı. */
  sonDegisiklik: string | null;
  /** Bu bilgisayarda alınan son yedeğin tarihi. */
  sonYedek: string | null;
  /** `false`: "Yedekten kur", kaybolacak veri yok. */
  okulVar: boolean;
  /** Yedek bu kopyanın kurulumlarından birinde alınmamış. */
  baskaKurulum: boolean;
  /** Yedeğin alındığı günkü parola ve kurtarma anahtarı geçerli olacak. */
  parolaDegisir: boolean;
  /** Geri yüklemeden önce güvenlik yedeği alınacak. */
  guvenlikYedegi: boolean;
}
export type GeriYuklemeSinamasi =
  | { tamam: true; ozet: GeriYuklemeOzeti }
  | { tamam: false; hata: 'anahtar-gerekli' | 'anahtar-yanlis' | 'bozuk' | 'surum-yeni' | 'okunamadi' };
export interface GeriYuklemeSinamaGirdisi {
  kimlik: string;
  /** `null`: bu bilgisayarın anahtarı denenir. */
  anahtar: { tur: 'parola' | 'kurtarma'; sir: string } | null;
}
export type KopyaKapatmaBaslangici =
  | { basladi: true }
  | { basladi: false; neden: 'klasor-yok' | 'vazgecildi' | 'bilinmeyen' };

// Y6-6 kartı A6: kilit köprülerinin sonucu. `kalanDeneme`: beklemeye kaç yanlış kaldı (0 = bekleme başladı).
export type KilitHatasi =
  | { tamam: false; hata: 'yanlis'; kalanDeneme: number; beklemeSn: number }
  | { tamam: false; hata: 'bekle'; beklemeSn: number }
  | { tamam: false; hata: 'gecersiz-parola' }
  | { tamam: false; hata: 'bilinmeyen' };
export type KilitSonucu = { tamam: true } | KilitHatasi;
export type ParolaHazirlamaSonucu = { tamam: true; kurtarmaAnahtari: string } | KilitHatasi;
export interface KilitAyari {
  bostaDakika: 5 | 10 | 15 | 30;
}

// Y6-5 kartı A6: ilk kurulum sihirbazının ana sürece verdiği girdi ve aldığı sonuç. Alanlar masaüstü arka ucunun
// `IlkKurulumGirdisi` / `IlkKurulumSonucu` tipleriyle (A4) yapısal olarak AYNIDIR.
export interface IlkKurulumGirdisi {
  organization: { name: string; city: string; phone?: string; address?: string };
  academicYear: string;
  classes: Array<{ name: string; ageGroup?: string; capacity?: number }>;
}

export type IlkKurulumSonucu =
  | { tamam: true }
  | { tamam: false; hata: 'gecersiz-girdi' | 'zaten-kurulu' | 'bilinmeyen' };

// Y6-7 kartı A4: disk şifrelemesinin (BitLocker / Cihaz Şifrelemesi) durumu. Yalnız `acik` sağlık bilgilerini açar;
// başka her sonuç kilitlidir (kapalı devre). Kilit açık değilken ya da arka uç yokken ana süreç
// `{ durum: 'kilitli', neden: 'okunamadi' }` döner.
export type DiskSifrelemeDurumu =
  | { durum: 'acik' }
  | { durum: 'kilitli'; neden: 'kapali' | 'sifreleniyor' | 'cozuluyor' | 'askida' | 'etkin-degil' | 'okunamadi' };

// Y7-3 kartı A3: bekleyen imha. `sayilar` silme işlevlerinin kuru koşusundan gelir; `hatirlat` son onay ya da
// ertelemenin üzerinden hatırlatma süresi geçtiğini söyler (toplamın 0'dan büyük olması koşulunu arayüz ekler).
// `imhaOnayla` ekranda görülen üç sayıyı taşır; sayılar tutmazsa hiçbir kayıt silinmez (`degisti`).
export interface ImhaSayilari {
  ayrilanCocuk: number;
  islemKaydi: number;
  kuraBasvurusu: number;
}
export type ImhaDurumu = { tamam: true; sayilar: ImhaSayilari; hatirlat: boolean } | { tamam: false };
export type ImhaOnaySonucu =
  | { tamam: true; silinen: ImhaSayilari }
  | { tamam: false; hata: 'degisti' | 'yedek-alinamadi' | 'bilinmeyen' };

export interface IlkadimKoprusu {
  readonly surum: string;
  readonly baglanti: MasaustuBaglantisi | null;
  oturumAl(): Promise<MasaustuOturumu | null>;
  pdfKaydet(istek: PdfKaydetIstegi): Promise<KaydetSonucu>;
  acilisDurumu(): Promise<AcilisDurumu>;
  ilkKurulum(girdi: IlkKurulumGirdisi): Promise<IlkKurulumSonucu>;
  // Y6-6 kartı A6: uygulama kilidi.
  parolaHazirla(parola: string): Promise<ParolaHazirlamaSonucu>;
  parolaOnayla(): Promise<boolean>;
  kilidiAc(parola: string): Promise<KilitSonucu>;
  kurtarmaIleYenile(girdi: { anahtar: string; yeniParola: string }): Promise<KilitSonucu>;
  sirlariKurtar(anahtar: string): Promise<KilitSonucu>;
  kilitle(): Promise<void>;
  parolaDegistir(girdi: { eski: string; yeni: string }): Promise<KilitSonucu>;
  kilitAyari(): Promise<KilitAyari | null>;
  kilitAyariYaz(ayar: KilitAyari): Promise<boolean>;
  // Y6-7 kartı A4: disk şifrelemesi. `diskSifreleme` son bilinen durumu, `diskSifrelemeYenile` şimdi okunan durumu
  // verir (rehberdeki "Yeniden denetle").
  diskSifreleme(): Promise<DiskSifrelemeDurumu>;
  diskSifrelemeYenile(): Promise<DiskSifrelemeDurumu>;
  // Y7-3 kartı A3: bekleyen imha (kalıcı silme yalnız yöneticinin onayıyla).
  imhaDurumu(): Promise<ImhaDurumu>;
  imhaOnayla(beklenen: ImhaSayilari): Promise<ImhaOnaySonucu>;
  imhaErtele(): Promise<boolean>;
  // Y7-5 kartı A1: tanılama dosyası.
  /** Tanılama dosyasını kullanıcının seçtiği yere kaydeder. Hata fırlatmaz. */
  tanilamaKaydet(): Promise<KaydetSonucu>;
  // Y8-3 kartı A1: yedeğin günlük kullanımı.
  /** Kilit açık değilken `null`. */
  yedekDurumu(): Promise<YedekDurumu | null>;
  /** "Şimdi yedekle" (neden: elle). */
  yedekAl(): Promise<YedekAlmaSonucu>;
  yedekKlasoruSec(): Promise<YedekKlasoruSonucu>;
  /** "Şimdilik geç" ve "30 gün sonra hatırlat". */
  yedekKlasorunuErtele(): Promise<boolean>;
  /** Yalnız `kapaniyor` aşamasında. */
  yedeklemedenKapat(): Promise<void>;
  /** Yalnız `kapaniyor` aşamasında, hata varken. */
  kapanisYedeginiYenile(): Promise<void>;
  kurtarmaYenilemeHazirla(parola: string): Promise<ParolaHazirlamaSonucu>;
  kurtarmaYenilemeOnayla(): Promise<boolean>;
  // Y8-4 kartı A1: geri yükleme sihirbazı ve kopyayı kapatma.
  /** Girişi ana süreç bulunulan aşamadan çıkarır. `false`: sihirbaz açılmadı. */
  geriYuklemeyeGec(): Promise<boolean>;
  /** Bundan sonraki dördü yalnız `geri-yukleme` aşamasında. */
  geriYuklemeListesi(): Promise<GeriYuklemeListesi | null>;
  geriYuklemeDosyasiSec(): Promise<GeriYuklemeDosyaSecimi>;
  geriYuklemeSina(girdi: GeriYuklemeSinamaGirdisi): Promise<GeriYuklemeSinamasi>;
  /** Son başarılı sınamayı kullanır; yoksa `false`. */
  geriYuklemeBaslat(): Promise<boolean>;
  /** Sihirbazda "Vazgeç", sonuç ekranında "Devam". */
  geriYuklemedenCik(): Promise<void>;
  /** Yalnız `hata` aşamasında ve `oncekiVeri` iken. */
  oncekiVeriyeDon(): Promise<boolean>;
  kopyayiKapat(): Promise<KopyaKapatmaBaslangici>;
  /** Yalnız `kopya-kapatiliyor` aşamasında, hata varken. */
  kopyaKapatmaYaniti(yanit: 'yinele' | 'vazgec'): Promise<void>;
  // Y8-5 kartı A1: güncelleme.
  /** Kilit açık değilken `null`. */
  guncellemeDurumu(): Promise<GuncellemeDurumu | null>;
  /** Elle denetim; denetim bitince döner, indirme arkada sürer. Kilit açık değilken `null`. */
  guncellemeDenetle(): Promise<GuncellemeDurumu | null>;
  /** Kurulum başlarsa söz çözülmez: pencere kapı sayfasına geçer. */
  guncellemeKur(): Promise<GuncellemeKurSonucu>;
}

declare global {
  interface Window {
    ilkadim?: IlkadimKoprusu;
  }
}
