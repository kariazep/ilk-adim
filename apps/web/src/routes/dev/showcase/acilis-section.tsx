// apps/web/src/routes/dev/showcase/acilis-section.tsx
// Y6-5 kartı A7 — masaüstü kapı sayfası vitrini: ilerleme ekranı (ilk kurulum ve olağan açılış; 0 / 42 / 100),
// ilk kurulum sihirbazı ve "durum okunamadı" hata durumu. Y6-6 kartı A7, A8 — uygulama kilidi ekranları: parola
// belirleme, kurtarma anahtarı, kilit ekranı (boş / yanlış / bekleme), kurtarma formu (iki kip), kilit bozuk ve
// Hesabım → Profil'deki "Uygulama kilidi" kartı. Sahte köprü ve sahte gönderim kullanılır; ağ isteği yok. Vitrindeki
// kurtarma anahtarı ürün değeri değildir (biçimi gösteren sabit örnek). Y6-7 kartı — disk şifrelemesi şeridinin altı
// durumu, rehber penceresi ve sağlık bilgisinin kilitli durumu. Y7-3 kartı — bekleyen imha şeridi ve kartın dört durumu
// (yükleniyor / boş / dolu / okunamadı; dolu durumda onay penceresi). Y8-1 kartı — açılış hata ekranının üç nedeni.
// Y8-3 kartı P3-6 — yedek uyarı şeridinin üç durumu, yedek klasörü adımı, kapanış ekranı (sürerken / hata) ve
// açılış hata ekranının `yedek` nedeni; "Kurtarma anahtarını yenile" Uygulama kilidi kartının içindedir.
// Y8-4 kartı P3-6 — geri yükleme sihirbazı (dolu / boş / okunamadı; özetin beş durumu yedeğe göre değişir), ilerleme ve
// sonuç ekranları, kopyayı kapatma ve kapalı kopya ekranları, ayar sayfasının iki kartı. Sahte köprü hiçbir veriye
// dokunmaz; anahtar sorulan yedekte her değer kabul edilir.
// Y8-5 kartı P3-4 — güncelleme şeridi (hazır / engelli), Güncelleme sayfasının kartları (yedi durum), kapının
// `guncelleniyor` ekranı ve açılış hata ekranının `kume-surumu` nedeni. Sahte köprü hiçbir şey indirmez ve kurmaz.
import type { ReactNode } from 'react';
import type {
  AcilisDurumu,
  AcilisHataNedeni,
  DiskSifrelemeDurumu,
  GeriYuklemeListesi,
  GeriYuklemeOzeti,
  GeriYuklemeSinamasi,
  GuncellemeDurumu,
  IlkadimKoprusu,
  IlkKurulumSonucu,
  ImhaDurumu,
  KaydetSonucu,
  KilitSonucu,
  YedekAdimi,
  YedekUyarisi,
} from '@shared/masaustu-kopru';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { AcilisHatasi } from '../../../features/masaustu/acilis-hatasi';
import { AcilisKapisi } from '../../../features/masaustu/acilis-kapisi';
import { DiskSifrelemeSeridi, SaglikKilitliDurum } from '../../../features/masaustu/disk-sifreleme-bildirimi';
import { GeriYuklemeIlerleme } from '../../../features/masaustu/geri-yukleme-ilerleme';
import { GeriYuklemeKarti, KopyaKapatmaKarti } from '../../../features/masaustu/geri-yukleme-karti';
import { GeriYuklemeSihirbazi } from '../../../features/masaustu/geri-yukleme-sihirbazi';
import { GeriYuklemeSonucu } from '../../../features/masaustu/geri-yukleme-sonucu';
import { GuncellemeSeridi } from '../../../features/masaustu/guncelleme-bildirimi';
import { GuncellemeKartlari } from '../../../features/masaustu/guncelleme-karti';
import { IlerlemeEkrani } from '../../../features/masaustu/ilerleme-ekrani';
import { ImhaSeridi } from '../../../features/masaustu/imha-bildirimi';
import { ImhaKartiGorunumu } from '../../../features/masaustu/imha-karti';
import { KilitAyarlariBolumu } from '../../../features/masaustu/kilit-ayarlari-bolumu';
import { KilitEkrani } from '../../../features/masaustu/kilit-ekrani';
import { KopyaKapaliEkrani } from '../../../features/masaustu/kopya-kapali-ekrani';
import { KopyaKapatmaEkrani } from '../../../features/masaustu/kopya-kapatma-ekrani';
import { KurtarmaFormu } from '../../../features/masaustu/kurtarma-formu';
import { KurulumSihirbazi } from '../../../features/masaustu/kurulum-sihirbazi';
import { MASAUSTU_METIN } from '../../../features/masaustu/messages';
import { KapanisEkrani } from '../../../features/masaustu/kapanis-ekrani';
import { KurtarmaAnahtari, ParolaBelirleme } from '../../../features/masaustu/parola-belirleme';
import type { KilitNedeni } from '../../../features/masaustu/saglik-kilidi';
import { YedekSeridi } from '../../../features/masaustu/yedek-bildirimi';
import { YedekKlasoruAdimi } from '../../../features/masaustu/yedek-klasoru-adimi';

function ExampleCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-natural-border-subtle bg-natural-surface p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}

const YUZDELER = [0, 42, 100];
const ORNEK_ANAHTAR = 'K7QM-2XRD-9VTB-HN4P-W6CF-3JZA';

function bekle<T>(deger: T, ms = 800): Promise<T> {
  return new Promise((coz) => setTimeout(() => coz(deger), ms));
}

// Tam köprü sözleşmesini taşıyan sahte köprü; yalnız açılış durumu değişir.
function vitrinKoprusu(acilisDurumu: () => Promise<AcilisDurumu>): IlkadimKoprusu {
  return {
    surum: '0.0.0',
    baglanti: null,
    oturumAl: async () => null,
    pdfKaydet: async () => ({ durum: 'vazgecildi' }),
    acilisDurumu,
    ilkKurulum: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    parolaHazirla: () => bekle({ tamam: true, kurtarmaAnahtari: ORNEK_ANAHTAR }),
    parolaOnayla: () => bekle(true),
    kilidiAc: () => bekle<KilitSonucu>({ tamam: false, hata: 'yanlis', kalanDeneme: 3, beklemeSn: 0 }),
    kurtarmaIleYenile: () => bekle<KilitSonucu>({ tamam: false, hata: 'yanlis', kalanDeneme: 2, beklemeSn: 0 }),
    sirlariKurtar: () => bekle<KilitSonucu>({ tamam: false, hata: 'yanlis', kalanDeneme: 0, beklemeSn: 60 }),
    kilitle: async () => undefined,
    parolaDegistir: () => bekle<KilitSonucu>({ tamam: false, hata: 'yanlis', kalanDeneme: 4, beklemeSn: 0 }),
    kilitAyari: () => bekle({ bostaDakika: 10 } as const),
    kilitAyariYaz: () => bekle(true),
    diskSifreleme: async () => ({ durum: 'kilitli', neden: 'kapali' }),
    diskSifrelemeYenile: () => bekle<DiskSifrelemeDurumu>({ durum: 'kilitli', neden: 'kapali' }),
    imhaDurumu: async () => ({ tamam: false }),
    imhaOnayla: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    imhaErtele: async () => false,
    tanilamaKaydet: async () => ({ durum: 'vazgecildi' }),
    yedekDurumu: async () => null,
    yedekAl: () => bekle({ tamam: false, hata: 'bilinmeyen' } as const),
    // Vitrin klasör seçmez: seçim penceresi yerine "yazılamıyor" sonucu döner.
    yedekKlasoruSec: () => bekle({ durum: 'hata', neden: 'yazilamiyor' } as const),
    yedekKlasorunuErtele: () => bekle(true),
    yedeklemedenKapat: () => bekle(undefined),
    kapanisYedeginiYenile: () => bekle(undefined),
    // Sahte: parola her zaman doğru sayılır, örnek anahtar gösterilir; onay hata döner (anahtar geçerli olmaz).
    kurtarmaYenilemeHazirla: () => bekle({ tamam: true, kurtarmaAnahtari: ORNEK_ANAHTAR } as const),
    kurtarmaYenilemeOnayla: () => bekle(false),
    geriYuklemeyeGec: () => bekle(false),
    geriYuklemeListesi: () => bekle(ORNEK_YEDEKLER),
    // Vitrin dosya seçmez: seçim penceresi yerine "bozuk" sonucu döner.
    geriYuklemeDosyasiSec: () => bekle({ durum: 'hata', neden: 'bozuk' } as const),
    geriYuklemeSina: ({ kimlik, anahtar }) => bekle(ornekSinama(kimlik, anahtar !== null)),
    geriYuklemeBaslat: () => bekle(false),
    geriYuklemedenCik: () => bekle(undefined),
    oncekiVeriyeDon: () => bekle(false),
    kopyayiKapat: () => bekle({ basladi: false, neden: 'bilinmeyen' } as const),
    kopyaKapatmaYaniti: () => bekle(undefined),
    // Y8-5: vitrin güncelleme indirmez ve kurmaz; denetim "ulaşılamadı", kurulum "yedek alınamadı" döner.
    guncellemeDurumu: async () => null,
    guncellemeDenetle: () => bekle(null),
    guncellemeKur: () => bekle({ durum: 'yedek-alinamadi', hata: 'yer-yok' } as const),
  };
}

// Y8-4 — altı örnek yedek: ilk beşi özetin beş durumunu, altıncısı anahtar adımını (sonra yedek eski) gösterir.
const ORNEK_YEDEKLER: GeriYuklemeListesi = {
  klasorOkunamadi: false,
  yedekler: [
    { kimlik: 'eski', tarih: '2026-12-13T09:00:00.000Z', bayt: 48_300_000, neden: 'gunluk', yer: 'bilgisayar' },
    { kimlik: 'ayni', tarih: '2026-12-12T15:05:00.000Z', bayt: 48_100_000, neden: 'kapanis', yer: 'bilgisayar' },
    { kimlik: 'yeni', tarih: '2026-12-11T15:05:00.000Z', bayt: 47_900_000, neden: 'kopya-kapat', yer: 'klasor' },
    { kimlik: 'okunamadi', tarih: '2026-12-10T15:05:00.000Z', bayt: 47_200_000, neden: 'guncelleme', yer: 'bilgisayar' },
    { kimlik: 'okul-yok', tarih: '2026-12-09T15:05:00.000Z', bayt: 46_800_000, neden: 'elle', yer: 'klasor' },
    { kimlik: 'anahtarli', tarih: '2026-12-08T15:05:00.000Z', bayt: 46_500_000, neden: 'imha', yer: 'klasor' },
  ],
};

function ornekSinama(kimlik: string, anahtarVar: boolean): GeriYuklemeSinamasi {
  if (kimlik === 'anahtarli' && !anahtarVar) return { tamam: false, hata: 'anahtar-gerekli' };
  const yedekTarihi = ORNEK_YEDEKLER.yedekler.find((y) => y.kimlik === kimlik)?.tarih ?? '2026-12-13T09:00:00.000Z';
  const ozet: GeriYuklemeOzeti = {
    yedekTarihi,
    sonDegisiklik: '2026-12-16T15:05:00.000Z',
    sonYedek: '2026-12-16T15:06:00.000Z',
    baskaKurulum: false,
    okulVar: true,
    guvenlikYedegi: true,
    parolaDegisir: anahtarVar,
  };
  if (kimlik === 'ayni') return { tamam: true, ozet: { ...ozet, sonDegisiklik: yedekTarihi } };
  if (kimlik === 'yeni') {
    return { tamam: true, ozet: { ...ozet, sonDegisiklik: '2026-12-01T08:00:00.000Z', baskaKurulum: true } };
  }
  if (kimlik === 'okunamadi') return { tamam: true, ozet: { ...ozet, sonDegisiklik: null, guvenlikYedegi: false } };
  if (kimlik === 'okul-yok') {
    return {
      tamam: true,
      ozet: { ...ozet, sonDegisiklik: null, sonYedek: null, okulVar: false, guvenlikYedegi: false },
    };
  }
  return { tamam: true, ozet };
}

// Y8-3 — yedek uyarı şeridinin üç durumu ve kapanış ekranının dört adımı.
const YEDEK_UYARILARI: readonly YedekUyarisi[] = ['yedek-alinamadi', 'klasore-yazilamiyor', 'klasor-yok'];
const KAPANIS_ADIMLARI: readonly YedekAdimi[] = ['dokum', 'kopya'];

// Y7-3 — bekleyen imha kartının dört durumu.
const IMHA_DURUMLARI: readonly { baslik: string; durum: ImhaDurumu | null }[] = [
  { baslik: 'durum={null} (yükleniyor)', durum: null },
  {
    baslik: 'boş',
    durum: { tamam: true, sayilar: { ayrilanCocuk: 0, islemKaydi: 0, kuraBasvurusu: 0 }, hatirlat: false },
  },
  {
    baslik: 'dolu (onay penceresinde “Onayla ve sil”: sahte, hata yazar)',
    durum: { tamam: true, sayilar: { ayrilanCocuk: 3, islemKaydi: 120, kuraBasvurusu: 18 }, hatirlat: true },
  },
  { baslik: 'tamam: false (okunamadı)', durum: { tamam: false } },
];

// Y6-7 — şeridin altı durumu (kartın şerit tablosu sırası).
const KILIT_NEDENLERI: readonly KilitNedeni[] = ['kapali', 'etkin-degil', 'sifreleniyor', 'cozuluyor', 'askida', 'okunamadi'];

// Y8-1 — açılış hata ekranının üç nedeni. Her örnekte "Tanılama dosyası kaydet" başka bir sonuç verir (1 sn sonra);
// "Kapat" vitrinde pencereyi kapatmaz.
const ACILIS_HATALARI: readonly { neden: AcilisHataNedeni; sonuc: KaydetSonucu }[] = [
  { neden: 'veritabani', sonuc: { durum: 'kaydedildi' } },
  { neden: 'sirlar', sonuc: { durum: 'hata' } },
  { neden: 'veri-koku-kullanimda', sonuc: { durum: 'vazgecildi' } },
  { neden: 'yedek', sonuc: { durum: 'kaydedildi' } },
  { neden: 'kume-surumu', sonuc: { durum: 'hata' } },
];

// Y8-5 — güncelleme şeridi, sayfa kartları ve kapı ekranı. Sahte kurulum "yedek alınamadı" döner (pencerede hata).
const GUNCELLEME_HAZIR: GuncellemeDurumu = {
  surum: '0.9.0',
  etkin: true,
  asama: 'hazir',
  yeniSurum: '0.9.1',
  notlar: 'Kura töreni ekranı daha büyük yazıyla açılır.\nYoklama listesinde arama hızlandı.\n<b>Bu satır etiket olarak değil, yazı olarak görünür.</b>',
  yuzde: null,
  sonDenetim: '2026-12-18T09:00:00.000Z',
  sonHata: null,
  engel: null,
};
const GUNCELLEME_ORNEKLERI: readonly { baslik: string; durum: GuncellemeDurumu }[] = [
  { baslik: 'güncel', durum: { ...GUNCELLEME_HAZIR, asama: 'bos', yeniSurum: null, notlar: null } },
  { baslik: 'hiç denetlenmedi, etkin: false', durum: { ...GUNCELLEME_HAZIR, asama: 'bos', yeniSurum: null, notlar: null, sonDenetim: null, etkin: false } },
  { baslik: 'denetleniyor', durum: { ...GUNCELLEME_HAZIR, asama: 'denetleniyor', yeniSurum: null, notlar: null } },
  { baslik: 'indiriliyor %42', durum: { ...GUNCELLEME_HAZIR, asama: 'indiriliyor', yuzde: 42 } },
  { baslik: 'hazır', durum: GUNCELLEME_HAZIR },
  { baslik: 'hazır, engel: toren', durum: { ...GUNCELLEME_HAZIR, engel: 'toren' } },
  { baslik: 'elle denetim hatası: baglanti', durum: { ...GUNCELLEME_HAZIR, asama: 'bos', yeniSurum: null, notlar: null, sonHata: 'baglanti' } },
];

// Durum okunamayan köprü: kapı hata ekranını gösterir ("Tekrar dene" yeniden dener, yine hata alır).
const HATALI_KOPRU = vitrinKoprusu(() => Promise.reject(new Error('vitrin')));
const BOZUK_KOPRU = vitrinKoprusu(async () => ({ asama: 'kilit-bozuk' }));
const AYARI_OKUNAMAYAN_KOPRU: IlkadimKoprusu = { ...vitrinKoprusu(async () => ({ asama: 'kilit-bozuk' })), kilitAyari: async () => null };
const VITRIN_KOPRUSU = vitrinKoprusu(async () => ({ asama: 'kilitli', beklemeSn: 0 }));
const GUNCELLENIYOR_KOPRUSU = vitrinKoprusu(async () => ({ asama: 'guncelleniyor' }));
const YEDEKSIZ_KOPRU: IlkadimKoprusu = {
  ...VITRIN_KOPRUSU,
  geriYuklemeListesi: () => bekle({ yedekler: [], klasorOkunamadi: true }),
};
// Geri yükleme girişi: sahte köprü sihirbazı açmaz, uyarı metni görünür.
const VITRIN_GECISI = { gec: VITRIN_KOPRUSU.geriYuklemeyeGec, onGecildi: () => undefined };
const LISTESI_OKUNAMAYAN_KOPRU:IlkadimKoprusu = { ...VITRIN_KOPRUSU, geriYuklemeListesi: () => bekle(null) };

// Sahte gönderim: düğme kilidi görünsün diye bir saniye bekler, sonra başarı döner.
function sahteGonder(): Promise<IlkKurulumSonucu> {
  return bekle({ tamam: true }, 1000);
}

// Her denemeyi yanlış sayan kilit: "yanlış" durumunu görmek için herhangi bir parola yazıp "Kilidi aç".
const yanlisAc = () => bekle<KilitSonucu>({ tamam: false, hata: 'yanlis', kalanDeneme: 3, beklemeSn: 0 });
const kurtarYanlis = () => bekle<KilitSonucu>({ tamam: false, hata: 'yanlis', kalanDeneme: 2, beklemeSn: 0 });

function UygulamaKilidiKarti({ kopru }: { kopru: IlkadimKoprusu }) {
  return (
    <Card className="max-w-lg">
      <CardHeader>
        <CardTitle className="font-display font-bold">{MASAUSTU_METIN.ayar.baslik}</CardTitle>
      </CardHeader>
      <CardContent>
        <KilitAyarlariBolumu kopru={kopru} />
      </CardContent>
    </Card>
  );
}

export default function AcilisSection() {
  return (
    <div>
      <ControlGroup title="IlerlemeEkrani — ilk kurulum ve olağan açılış, yüzde 0 / 42 / 100">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[true, false].map((ilkKurulum) => (
            <ExampleCard key={String(ilkKurulum)} title={`ilkKurulum={${String(ilkKurulum)}}`}>
              <div className="flex flex-col gap-4">
                {YUZDELER.map((yuzde) => (
                  <IlerlemeEkrani key={yuzde} yuzde={yuzde} ilkKurulum={ilkKurulum} />
                ))}
              </div>
            </ExampleCard>
          ))}
        </div>
      </ControlGroup>
      <ControlGroup title="KurulumSihirbazi — sahte gönderim (1 sn sonra başarı; kapı durumu yeniden okur)">
        <ExampleCard title="iki adım">
          <KurulumSihirbazi onGonder={sahteGonder} onBitti={() => undefined} geriYukleme={VITRIN_GECISI} />
        </ExampleCard>
      </ControlGroup>
      <ControlGroup title="ParolaBelirleme ve KurtarmaAnahtari — Y6-6 (parola-belirle aşaması)">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ExampleCard title="parola belirleme (sahte: geçerli parolada anahtar ekranına geçer)">
            <ParolaBelirleme
              hazirla={VITRIN_KOPRUSU.parolaHazirla}
              onayla={VITRIN_KOPRUSU.parolaOnayla}
              onOnaylandi={() => undefined}
            />
          </ExampleCard>
          <ExampleCard title="kurtarma anahtarı gösterimi (örnek anahtar)">
            <KurtarmaAnahtari anahtar={ORNEK_ANAHTAR} onDevam={() => bekle(false)} />
          </ExampleCard>
        </div>
      </ControlGroup>
      <ControlGroup title="KilitEkrani — boş / yanlış (bir parola yazıp gönderin) / bekleme">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <ExampleCard title="boş">
            <KilitEkrani ac={yanlisAc} kurtar={kurtarYanlis} onAcildi={() => undefined} />
          </ExampleCard>
          <ExampleCard title="yanlış (her deneme yanlış; 3 hak)">
            <KilitEkrani ac={yanlisAc} kurtar={kurtarYanlis} onAcildi={() => undefined} />
          </ExampleCard>
          <ExampleCard title="bekleme (beklemeSn=75)">
            <KilitEkrani ac={yanlisAc} kurtar={kurtarYanlis} onAcildi={() => undefined} beklemeSn={75} />
          </ExampleCard>
        </div>
      </ControlGroup>
      <ControlGroup title="KurtarmaFormu — parola yenileme kipi / sır kurtarma kipi">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ExampleCard title={'kip="parola" (sahte: anahtar yanlış)'}>
            <KurtarmaFormu kip="parola" gonder={kurtarYanlis} onTamam={() => undefined} onGeri={() => undefined} />
          </ExampleCard>
          <ExampleCard title={'kip="sir" (sahte: anahtar yanlış, 1 dk bekleme)'}>
            <KurtarmaFormu
              kip="sir"
              gonder={VITRIN_KOPRUSU.sirlariKurtar}
              onTamam={() => undefined}
              geriYukleme={VITRIN_GECISI}
            />
          </ExampleCard>
        </div>
      </ControlGroup>
      <ControlGroup title="AcilisKapisi — kilit bozuk ve durum okunamadı (sayfa kabuğuyla)">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ExampleCard title="asama: kilit-bozuk">
            <AcilisKapisi kopru={BOZUK_KOPRU} hazirOlunca={() => undefined} />
          </ExampleCard>
          <ExampleCard title="acilisDurumu() reddeder">
            <AcilisKapisi kopru={HATALI_KOPRU} hazirOlunca={() => undefined} />
          </ExampleCard>
        </div>
      </ControlGroup>
      <ControlGroup title="AcilisHatasi — Y8-1, arka uç açılamadı (asama: hata); Y8-3 yedek nedeni">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {ACILIS_HATALARI.map(({ neden, sonuc }) => (
            <ExampleCard key={neden} title={`neden="${neden}" (kaydet → ${sonuc.durum})`}>
              <AcilisHatasi
                neden={neden}
                geriYuklenebilir={neden === 'veritabani' || neden === 'sirlar'}
                oncekiVeri={neden === 'veritabani'}
                kopru={{ ...VITRIN_KOPRUSU, tanilamaKaydet: () => bekle(sonuc, 1000) }}
                kapat={() => undefined}
              />
            </ExampleCard>
          ))}
        </div>
      </ControlGroup>
      <ControlGroup title="GeriYuklemeSihirbazi — Y8-4, geri-yukleme aşaması (sahte: başlatma başarısız)">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ExampleCard title={'giris="ayar" (altı yedek: özetin beş durumu ve anahtar adımı)'}>
            <GeriYuklemeSihirbazi giris="ayar" kopru={VITRIN_KOPRUSU} onBitti={() => undefined} />
          </ExampleCard>
          <ExampleCard title={'giris="kurulum" (“Yedekten kur”; yedek yok, yedek klasörü okunamadı)'}>
            <GeriYuklemeSihirbazi giris="kurulum" kopru={YEDEKSIZ_KOPRU} onBitti={() => undefined} />
          </ExampleCard>
          <ExampleCard title="geriYuklemeListesi() null (okunamadı)">
            <GeriYuklemeSihirbazi giris="hata" kopru={LISTESI_OKUNAMAYAN_KOPRU} onBitti={() => undefined} />
          </ExampleCard>
        </div>
      </ControlGroup>
      <ControlGroup title="GeriYuklemeIlerleme ve GeriYuklemeSonucu — Y8-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ExampleCard title={'adim="kurulum"'}>
            <GeriYuklemeIlerleme adim="kurulum" />
          </ExampleCard>
          <ExampleCard title="başarı (parola değişti)">
            <GeriYuklemeSonucu
              sonuc={{ tamam: true, yedekTarihi: '2026-12-13T09:00:00.000Z', parolaDegisti: true }}
              kopru={VITRIN_KOPRUSU}
              onBitti={() => undefined}
            />
          </ExampleCard>
          <ExampleCard title={'hata="yer-yok"'}>
            <GeriYuklemeSonucu
              sonuc={{ tamam: false, hata: 'yer-yok' }}
              kopru={VITRIN_KOPRUSU}
              onBitti={() => undefined}
            />
          </ExampleCard>
        </div>
      </ControlGroup>
      <ControlGroup title="KopyaKapatmaEkrani ve KopyaKapaliEkrani — Y8-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ExampleCard title={'adim="dosyalar"'}>
            <KopyaKapatmaEkrani adim="dosyalar" hata={null} kopru={VITRIN_KOPRUSU} />
          </ExampleCard>
          <ExampleCard title={'hata="yer-yok"'}>
            <KopyaKapatmaEkrani adim={null} hata="yer-yok" kopru={VITRIN_KOPRUSU} />
          </ExampleCard>
          <ExampleCard title="kapalı kopya (dört adım; sahte: sihirbaz açılmaz)">
            <KopyaKapaliEkrani
              tarih="2026-12-16T15:05:00.000Z"
              gec={VITRIN_KOPRUSU.geriYuklemeyeGec}
              onGecildi={() => undefined}
            />
          </ExampleCard>
        </div>
      </ControlGroup>
      <ControlGroup title="GeriYuklemeKarti ve KopyaKapatmaKarti — Y8-4, Ayarlar → Okul → Yedekleme">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ExampleCard title="yedekten geri yükle (sahte: sayfada kalındı)">
            <GeriYuklemeKarti kopru={VITRIN_KOPRUSU} />
          </ExampleCard>
          <ExampleCard title="bu kopyayı kapat (klasör seçili değil)">
            <KopyaKapatmaKarti kopru={VITRIN_KOPRUSU} klasorVar={false} />
          </ExampleCard>
        </div>
      </ControlGroup>
      <ControlGroup title="YedekKlasoruAdimi — Y8-3, yedek-klasoru aşaması (sahte: seçilen klasöre yazılamıyor)">
        <ExampleCard title="boş">
          <YedekKlasoruAdimi kopru={VITRIN_KOPRUSU} onBitti={() => undefined} />
        </ExampleCard>
      </ControlGroup>
      <ControlGroup title="KapanisEkrani — Y8-3, kapaniyor aşaması (sürerken / hata)">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {KAPANIS_ADIMLARI.map((adim) => (
            <ExampleCard key={adim} title={`adim="${adim}"`}>
              <KapanisEkrani adim={adim} hata={null} kopru={VITRIN_KOPRUSU} />
            </ExampleCard>
          ))}
          <ExampleCard title={'hata="yer-yok"'}>
            <KapanisEkrani adim={null} hata="yer-yok" kopru={VITRIN_KOPRUSU} />
          </ExampleCard>
        </div>
      </ControlGroup>
      <ControlGroup title="GuncellemeSeridi — Y8-5, yalnız hazır iken (sahte kurulum: yedek alınamadı)">
        <div className="flex flex-col gap-4">
          <ExampleCard title="hazır">
            <GuncellemeSeridi durum={GUNCELLEME_HAZIR} kur={VITRIN_KOPRUSU.guncellemeKur} yenile={() => bekle(undefined)} />
          </ExampleCard>
          <ExampleCard title="hazır, engel: yedek-suruyor">
            <GuncellemeSeridi
              durum={{ ...GUNCELLEME_HAZIR, engel: 'yedek-suruyor' }}
              kur={VITRIN_KOPRUSU.guncellemeKur}
              yenile={() => bekle(undefined)}
            />
          </ExampleCard>
        </div>
      </ControlGroup>
      <ControlGroup title="GuncellemeKartlari — Y8-5, Ayarlar → Okul → Güncelleme (sahte “Denetle”: durum değişmez)">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {GUNCELLEME_ORNEKLERI.map(({ baslik, durum }) => (
            <ExampleCard key={baslik} title={baslik}>
              <GuncellemeKartlari durum={durum} kopru={VITRIN_KOPRUSU} yenile={() => bekle(undefined)} />
            </ExampleCard>
          ))}
        </div>
      </ControlGroup>
      <ControlGroup title="Kapı — Y8-5, guncelleniyor aşaması (düğmesiz)">
        <ExampleCard title={'asama="guncelleniyor"'}>
          <AcilisKapisi kopru={GUNCELLENIYOR_KOPRUSU} hazirOlunca={() => undefined} yoklamaAraligiMs={60_000} />
        </ExampleCard>
      </ControlGroup>
      <ControlGroup title="YedekSeridi — Y8-3, yedek uyarısı (sahte: düğmeler bir saniye bekler, hatırlatma başarısız)">
        <div className="flex flex-col gap-4">
          {YEDEK_UYARILARI.map((uyari) => (
            <ExampleCard key={uyari} title={`uyari="${uyari}"`}>
              <YedekSeridi
                uyari={uyari}
                onYenidenDene={() => bekle(undefined)}
                onKlasorSec={() => bekle(undefined)}
                onHatirlat={() => bekle(false)}
              />
            </ExampleCard>
          ))}
        </div>
      </ControlGroup>
      <ControlGroup title="KilitAyarlariBolumu — Hesabım → Profil, “Uygulama kilidi” kartı (masaüstü; Y8-3 kurtarma anahtarını yenile: sahte onay başarısız)">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ExampleCard title="hazır (sahte: geçerli parola yanlış)">
            <UygulamaKilidiKarti kopru={VITRIN_KOPRUSU} />
          </ExampleCard>
          <ExampleCard title="kilitAyari() null (hata durumu)">
            <UygulamaKilidiKarti kopru={AYARI_OKUNAMAYAN_KOPRU} />
          </ExampleCard>
        </div>
      </ControlGroup>
      <ControlGroup title="DiskSifrelemeSeridi — Y6-7, altı neden (kapatılamaz; “Nasıl açılır?” rehberi açar)">
        <div className="flex flex-col gap-4">
          {KILIT_NEDENLERI.map((neden) => (
            <ExampleCard key={neden} title={`neden="${neden}"`}>
              <DiskSifrelemeSeridi neden={neden} />
            </ExampleCard>
          ))}
        </div>
      </ControlGroup>
      <ControlGroup title="SaglikKilitliDurum — sağlık bilgisinin yerinde (rehberde “Yeniden denetle”: köprü yok, hâlâ kapalı)">
        <ExampleCard title={'UnauthorizedState tur="kilitli" + “Nasıl açılır?”'}>
          <SaglikKilitliDurum />
        </ExampleCard>
      </ControlGroup>
      <ControlGroup title="ImhaSeridi — Y7-3, onay bekleyen imha (sahte: erteleme başarısız)">
        <ExampleCard title="sayi={141}">
          <ImhaSeridi sayi={141} onErtele={() => bekle(false)} />
        </ExampleCard>
      </ControlGroup>
      <ControlGroup title="ImhaKartiGorunumu — KVKK ayarları, “Saklama ve İmha” bölümü">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {IMHA_DURUMLARI.map(({ baslik, durum }) => (
            <ExampleCard key={baslik} title={baslik}>
              <ImhaKartiGorunumu
                durum={durum}
                onTekrarDene={() => bekle(undefined)}
                onOnayla={() => bekle('hata' as const)}
              />
            </ExampleCard>
          ))}
          <ExampleCard title="dolu (onay penceresinde “Onayla ve sil”: sahte, yedek alınamadı — Y8-3)">
            <ImhaKartiGorunumu
              durum={{ tamam: true, sayilar: { ayrilanCocuk: 1, islemKaydi: 4, kuraBasvurusu: 0 }, hatirlat: false }}
              onTekrarDene={() => bekle(undefined)}
              onOnayla={() => bekle('yedek-alinamadi' as const)}
            />
          </ExampleCard>
        </div>
      </ControlGroup>
    </div>
  );
}
