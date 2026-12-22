// Sanal makine sürücüsünün adım listeleri (Y6-8 kartı P2, A6, G8, G10). Bağlantı, düğme, alan ve başlık adları uygulamanın
// kendi metin sabitlerinden okunur: web `messages` dosyaları, `nav-items.ts`, `ayar-rotalari.ts`, Yardım Merkezi konuları ve
// ana süreç mesajları. Web kaynakları uzantısız ithal ve `@shared` takma adı kullandığından düz Node ile ithal edilemez: her
// dosya TypeScript derleyicisiyle CommonJS'e çevrilip yalıtılmış bağlamda koşulur (dış paketler metin taşımaz, sahte nesne).
//
// Kullanım (apps/desktop içinde): node arac/vm/adim-uret.ts <çıkış klasörü> [beklenen yeni sürüm; yalnız K-24]
// Son satır: ADIM_OK dosya=<n>. Uygulama parolası her koşuda rastgeledir ve YALNIZ onu taşıyan adım dosyalarına yazılır;
// hiçbir çıktıya ve günlüğe yazılmaz (G10). Adım dosyalarını koşucu (vm-kabul.ps1) koşu sonunda siler.
//
// Y7-10 kartı P2: dosya, PDF, tanılama, saklama ve imha akışlarının adım dosyaları ile girdi dosyaları (`evrak.pdf`,
// `foto.png`). Takvimin ay / yıl listesi adı ve gün düğmesi adı uygulamanın kullandığı `react-day-picker` Türkçe dil
// setinden okunur (uygulama `labels` vermez; kitaplığın kendi metni ekrandaki addır).
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import zlib from 'node:zlib';
import ts from 'typescript';
import { ANA_MESAJLAR } from '../../src/mesajlar/ana.ts';

/**
 * Sürücünün tanıdığı adım türleri (`misafir-surucu.ps1` ana döngüsündeki `switch`; bekçi testi ikisini karşılaştırır).
 * Y8-6 kartı P2: `ileti` (ileti kutusu), `metin-oku` ve `kimlik-bas` kurucunun ve kaldırıcının kendi pencereleri içindir;
 * öğe adla değil denetim kimliğiyle bulunur (kart kararı L-10).
 */
export const ISLEMLER = [
  'bekle',
  'yaz',
  'bas',
  'git',
  'yok',
  'kapat',
  'sec',
  'pencere',
  'kucult',
  'geri',
  'dosya-ac',
  'dosya-kaydet',
  'saat',
  'ileti',
  'metin-oku',
  'kimlik-bas',
] as const;
export type Islem = (typeof ISLEMLER)[number];
/** `secenek` (Y8-10 kartı P2): adı `ad`ı içeren seçenek düğmesi (yedek listesinin satırı; ad tarih ve boyut da taşır). */
export type Tur = 'baslik' | 'alan' | 'dugme' | 'baglanti' | 'metin' | 'secenek';
/**
 * A6 adım biçimi; `sira` (1'den) aynı adlı öğeler arasında belge sırasıdır (ekran dışına kaymış öğe sayılır) (Y7-10 lider
 * kararı 3). `parcalar`: `ileti` ve `metin-oku` adımlarında okunan metnin (boşluklar teke indirilerek) içermesi gereken
 * dizgiler.
 */
export interface Adim {
  islem: Islem;
  ad: string;
  deger?: string;
  tur?: Tur;
  sureSn?: number;
  sira?: number;
  parcalar?: string[];
  /** Y8-6 P2: yalnız `ileti` ve `metin-oku`; ekran görüntüsünün dosya adı gövdesi (`[a-z0-9-]`). */
  ekran?: string;
}

/** Depo köküne göre yol alır, dosya metnini döndürür (test sahte kaynak verir). */
export type KaynakOkuyucu = (gorece: string) => string;

const DEPO_KOKU = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
export const diskOkuyucu: KaynakOkuyucu = (gorece) => fs.readFileSync(path.join(DEPO_KOKU, gorece), 'utf8');

const WEB = 'apps/web/src';
const KAYNAK = {
  nav: `${WEB}/components/layout/nav-items.ts`,
  ayarRotalari: `${WEB}/features/settings/ayar-rotalari.ts`,
  ayarMetni: `${WEB}/features/settings/messages.ts`,
  masaustu: `${WEB}/features/masaustu/messages.ts`,
  sihirbaz: `${WEB}/features/onboarding/messages.ts`,
  yardim: `${WEB}/features/help/messages.ts`,
  yardimKonulari: `${WEB}/features/help/icerik/konular-yonetici.ts`,
  ui: `${WEB}/components/ui/messages.ts`,
  cocuk: `${WEB}/features/children/messages.ts`,
  evrak: `${WEB}/features/documents/messages.ts`,
  kayitFormu: `${WEB}/features/registration-forms/messages.ts`,
  kvkk: `${WEB}/features/privacy/messages.ts`,
  sekme: `${WEB}/components/layout/messages.ts`,
  sinif: `${WEB}/features/classes/messages.ts`,
  kura: `${WEB}/features/lottery/messages.ts`,
  sahne: `${WEB}/features/lottery/sahne/messages.ts`,
  saglik: `${WEB}/features/health/messages.ts`,
  ilac: `${WEB}/features/medication/messages.ts`,
  lisans: 'apps/desktop/kurucu/lisans.txt',
  kaldirma: 'apps/desktop/kurucu/installer.nsh',
} as const;

/** Sihirbaza girilen test okulu (arayüz metni değil, test verisi). */
export const OKUL = { ad: 'Deneme Anaokulu', sehir: 'Ankara', sinif: 'Kelebekler' } as const;

/** Arayüzden eklenen test öğrencisi ve velisi (test verisi). Doğum tarihi yerel takvim günüdür. */
export const OGRENCI = {
  ad: 'Ada',
  soyad: 'Deneme',
  dogum: { yil: 2022, ay: 3, gun: 15 },
  veli: 'Ayla Deneme',
  telefon: '05550000001',
} as const;

/**
 * İkinci test öğrencisi (Y8-10 kartı P3): K-21'de evdeki kopyada, K-23'te yedekten sonra eklenir. Doğum günü, sınıfı ve
 * KVKK onayı `OGRENCI` ile aynıdır.
 */
export const IKINCI_OGRENCI = { ad: 'Efe', soyad: 'Deneme', veli: 'Elif Deneme', telefon: '05550000003' } as const;

/** K-22'de girilip okunan sağlık kaydı (beslenme notu; test verisi). */
export const SAGLIK_NOTU = 'Deneme beslenme notu';

/**
 * Kura akışının test verisi: kuranın sınıfı, başlığı, tek kura adayı ve velisi, salon girişinin sayısı. Tören, saat
 * alanına yazıldığı andan `torenDk` dakika sonradır: kilitleme en az 10 dakika sonrasını ister, K-12 saati 12 dakika
 * ileri alır.
 */
export const KURA = {
  sinif: 'Kura Sınıfı',
  baslik: 'Deneme Kurası',
  aday: 'Can',
  soyad: 'Deneme',
  veli: 'Cem Deneme',
  telefon: '05550000002',
  salonSayisi: '416253',
  torenDk: 11,
} as const;

/** Koşucunun misafire taşıdığı adım dosyaları. */
export const ADIM_DOSYALARI = {
  ilkAcilis: 'ilk-acilis.json',
  tur: 'tur.json',
  kilitAc: 'kilit-ac.json',
  kilitAcYerinde: 'kilit-ac-yerinde.json',
  kilitPanel: 'kilit-panel.json',
  panelDenetim: 'panel-denetim.json',
  kapat: 'kapat.json',
  parolaBekle: 'parola-bekle.json',
  ogrenciKur: 'ogrenci-kur.json',
  dosyaYukle: 'dosya-yukle.json',
  dosyaAc: 'dosya-ac.json',
  pdfUret: 'pdf-uret.json',
  pdfKaydet: 'pdf-kaydet.json',
  dosyaSil: 'dosya-sil.json',
  tanilama: 'tanilama.json',
  saklamaKur: 'saklama-kur.json',
  imhaOnay: 'imha-onay.json',
  kuraKur: 'kura-kur.json',
  sahneAc: 'sahne-ac.json',
  torenCevrimici: 'toren-cevrimici.json',
  torenCevrimdisi: 'toren-cevrimdisi.json',
  torenSalon: 'toren-salon.json',
  tutanak: 'tutanak.json',
  ogrenciDenetim: 'ogrenci-denetim.json',
  lisans: 'lisans.json',
  kaldirAcik: 'kaldir-acik.json',
  kaldirVeriKalsin: 'kaldir-veri-kalsin.json',
  kaldirVeriSil: 'kaldir-veri-sil.json',
  kaldirVazgec: 'kaldir-vazgec.json',
  hataEkrani: 'hata-ekrani.json',
  hataTanilama: 'hata-tanilama.json',
  geriYukle: 'geri-yukle.json',
  yedekAl: 'yedek-al.json',
  elimdeYedek: 'elimde-yedek.json',
  elimdeYedekKur: 'elimde-yedek-kur.json',
  elimdeYedekKilit: 'elimde-yedek-kilit.json',
  evKilitKlasor: 'ev-kilit-klasor.json',
  ikinciOgrenciKur: 'ikinci-ogrenci-kur.json',
  ikiOgrenciDenetim: 'iki-ogrenci-denetim.json',
  tekOgrenciDenetim: 'tek-ogrenci-denetim.json',
  kopyaKapat: 'kopya-kapat.json',
  kopyaKapali: 'kopya-kapali.json',
  evYedegiYukle: 'ev-yedegi-yukle.json',
  saglikGir: 'saglik-gir.json',
  saglikGez: 'saglik-gez.json',
  elleYedekYukle: 'elle-yedek-yukle.json',
  oncekiVeriyeDon: 'onceki-veriye-don.json',
  kilitAcilir: 'kilit-acilir.json',
  yedekSorusu: 'yedek-sorusu.json',
  panelBekle: 'panel-bekle.json',
  guncellemeGuncel: 'guncelleme-guncel.json',
  guncellemeKur: 'guncelleme-kur.json',
} as const;

/** `uret`in adım dosyalarının yanına yazdığı girdi dosyaları. */
export const GIRDI_DOSYALARI = { evrak: 'evrak.pdf', foto: 'foto.png' } as const;
/** Kaydetme penceresine verilen çıktı dosyaları. */
export const CIKTI_DOSYALARI = { liste: 'liste.pdf', tutanak: 'tutanak.pdf', tanilama: 'tanilama.txt' } as const;
/** Misafirdeki varsayılan klasörler: girdiler (adım dosyaları dahil) ve çıktılar. */
export const MISAFIR_KLASORLERI = { girdi: 'C:\\IlkAdimDeneme\\adim', cikti: 'C:\\IlkAdimDeneme\\durum' } as const;
/**
 * K-20 (Y8-10 kartı P2): ilk makinede seçilen yedek klasörü ve ikinci makinede "Başka dosya seç" ile gösterilen yedek
 * (koşucu dosyayı bu adla koyar; `vm-kabul.ps1` `$MisafirYedek`, `$ElimdekiYedek`).
 */
export const MISAFIR_YEDEK = { klasor: 'C:\\IlkAdimDeneme\\yedek', dosya: 'C:\\IlkAdimDeneme\\yedek\\elimdeki.ilkyedek' } as const;

/**
 * Disk şifrelemesi şeridinin nedeni (`MASAUSTU_METIN.diskSifreleme.serit` anahtarı). Sanal makinede BitLocker hiç
 * etkinleştirilmemiştir (ürün günlüğü `disk-sifreleme` `neden: etkin-degil`); ana makine testi uygulamayı disk kipi
 * `kapali` ile açar.
 */
export type SeritNedeni = 'etkin-degil' | 'kapali';

// Bekleme süreleri (sn). İlk açılış sanal makinede 291 migration uygular (dakikalar sürer).
// `toren`: K-11'de tören saatine dek gerçek bekleme (tören, kilitlemeden en çok `KURA.torenDk` + 1 dakika sonradır).
// `kurucu`: kurucunun lisans sayfasının açılması; `ileti`: kaldırıcının ileti kutusu (veri silme sonrası son ileti dahil).
// Y8-10 kartı P2: `yedek`: yedek alma (elle ve pencere kapanırken); `hataEkrani`: göç öncesi yedek ile düşen göç bu
// beklemenin içindedir; `geriYukleme`: sihirbazın yeni veri kümesini kurması.
// Y8-10 kartı P3: `indirme`: yeni sürümün internetten inmesi (K-24).
// Y8-10 kartı P5: `yedekSorusu`: kilit ekranı kalktıktan sonra gelmeyebilen soru (K-23); gelmediğinde bekleme bu kadar uzar.
const SURE = {
  adim: 30,
  ilkAcilis: 900,
  kilit: 180,
  panel: 60,
  seritSn: 60,
  toren: 900,
  kurucu: 180,
  ileti: 300,
  yedek: 180,
  hataEkrani: 300,
  geriYukleme: 900,
  indirme: 600,
  yedekSorusu: 10,
} as const;

// ---- Kaynak yükleyici ----

type Modul = Record<string, unknown>;

// Dış paketlerden (lucide-react gibi) yalnız simge bileşenleri gelir; metin taşımazlar.
const SAHTE_PAKET: unknown = new Proxy({}, { get: () => function sahte() {} });

function modulYukle(gorece: string, oku: KaynakOkuyucu, onbellek: Map<string, Modul>): Modul {
  const onceki = onbellek.get(gorece);
  if (onceki !== undefined) return onceki;
  const js = ts.transpileModule(oku(gorece), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const disari: Modul = {};
  onbellek.set(gorece, disari);
  const gerekli = (ad: string): unknown => {
    if (!ad.startsWith('.')) return SAHTE_PAKET;
    return modulYukle(uzantiBul(path.posix.join(path.posix.dirname(gorece), ad), oku), oku, onbellek);
  };
  vm.runInNewContext(js, { exports: disari, module: { exports: disari }, require: gerekli }, { filename: gorece });
  return disari;
}

function uzantiBul(aday: string, oku: KaynakOkuyucu): string {
  for (const yol of [`${aday}.ts`, `${aday}/index.ts`]) {
    try {
      oku(yol);
      return yol;
    } catch {
      // sıradaki aday
    }
  }
  throw new Error(`adim-uret: ${aday} çözülemedi`);
}

// ---- Metinler ----

interface MenuOgesi {
  ad: string;
  adres: string;
}
interface AyarSayfasi {
  grup: string;
  grupAdi: string;
  ad: string;
  adres: string;
  cokKampus: boolean;
}
export interface Metinler {
  menu: MenuOgesi[];
  ayarlar: AyarSayfasi[];
  yardimMenuAdi: string;
  /** Tek kampüste listelenmeyen sayfalar için Yardım Merkezi konusu: adres → { konu başlığı, bağlantı adı }. */
  yardimKonusu: Record<string, { baslik: string; baglanti: string }>;
  sihirbaz: {
    baslik: string;
    okulAdi: string;
    sehir: string;
    devam: string;
    sinifEkle: string;
    sinifAdi: string;
    okuluKur: string;
    basari: string;
    paneleGit: string;
  };
  parola: { baslik: string; parola: string; parolaTekrar: string; kaydet: string };
  anahtar: { baslik: string; onay: string; devam: string };
  yedekKlasoru: { baslik: string; simdilikGec: string };
  kilit: { baslik: string; parola: string; ac: string };
  serit: Record<SeritNedeni, string>;
  panelBasligi: string;
}

function al(modul: Modul, ad: string): unknown {
  if (!(ad in modul)) throw new Error(`adim-uret: dışa aktarım yok: ${ad}`);
  return modul[ad];
}

/** Metin sabitlerini kaynaktan okur (varsayılan: depodaki dosyalar). */
export function metinleriOku(oku: KaynakOkuyucu = diskOkuyucu): Metinler {
  const onbellek = new Map<string, Modul>();
  const yukle = (gorece: string): Modul => modulYukle(gorece, oku, onbellek);

  type NavOge = { label: string; to: string };
  const nav = yukle(KAYNAK.nav);
  const portal = al(nav, 'YONETICI_PORTAL_OGELERI') as NavOge[];
  const kategoriler = al(nav, 'YONETICI_KATEGORILER') as { items: NavOge[] }[];
  const menu = [...portal, ...kategoriler.flatMap((k) => k.items)].map((o) => ({ ad: o.label, adres: o.to }));

  type Rota = { grup: string; sayfa: string; rota: string; cokKampus?: boolean };
  type AyarMetni = { gruplar: Record<string, { ad: string; sayfalar: Record<string, { ad: string }> }> };
  const rotalar = al(yukle(KAYNAK.ayarRotalari), 'AYAR_ROTALARI') as Rota[];
  const ayarMetni = al(yukle(KAYNAK.ayarMetni), 'SETTINGS_METIN') as AyarMetni;
  const ayarlar = rotalar.map((r) => ({
    grup: r.grup,
    grupAdi: ayarMetni.gruplar[r.grup].ad,
    ad: ayarMetni.gruplar[r.grup].sayfalar[r.sayfa].ad,
    adres: r.rota,
    cokKampus: r.cokKampus === true,
  }));

  type YardimMetni = { konular: { ekraniAc: (etiket: string) => string } };
  type Konu = { baslik: string; ekran: { etiket: string; yol: string } };
  const yardim = al(yukle(KAYNAK.yardim), 'YARDIM_METIN') as YardimMetni;
  const konular = al(yukle(KAYNAK.yardimKonulari), 'KONULAR_YONETICI') as Konu[];
  const yardimKonusu: Metinler['yardimKonusu'] = {};
  for (const sayfa of ayarlar.filter((s) => s.cokKampus)) {
    const konu = konular.find((k) => k.ekran.yol === sayfa.adres);
    if (konu === undefined) throw new Error(`adim-uret: ${sayfa.adres} için Yardım Merkezi konusu yok`);
    yardimKonusu[sayfa.adres] = { baslik: konu.baslik, baglanti: yardim.konular.ekraniAc(konu.ekran.etiket) };
  }
  const yardimMenu = menu.find((o) => o.adres === '/help');
  if (yardimMenu === undefined) throw new Error('adim-uret: menüde Yardım Merkezi yok');

  type SihirbazMetni = {
    baslik: string;
    organizasyon: { alanlar: { name: { etiket: string }; city: { etiket: string } } };
    siniflar: { alanlar: { sinifAdi: { etiket: string } }; sinifEkle: string };
    eylemler: { devam: string; okuluKur: string };
    basari: { baslik: string; panelegit: string };
  };
  const s = al(yukle(KAYNAK.sihirbaz), 'ONBOARDING_METIN') as SihirbazMetni;
  type MasaustuMetni = {
    parola: { baslik: string; parola: string; parolaTekrar: string; kaydet: string };
    kurtarmaAnahtari: { baslik: string; onay: string; devam: string };
    kilit: { baslik: string; ac: string };
    diskSifreleme: { serit: Record<SeritNedeni, string> };
    yedek: { adim: { baslik: string; simdilikGec: string } };
  };
  const m = al(yukle(KAYNAK.masaustu), 'MASAUSTU_METIN') as MasaustuMetni;

  // Sonuç düz veriye çevrilir: yalıtılmış bağlamın nesneleri test karşılaştırmasına karışmasın.
  return JSON.parse(
    JSON.stringify({
      menu,
      ayarlar,
      yardimMenuAdi: yardimMenu.ad,
      yardimKonusu,
      sihirbaz: {
        baslik: s.baslik,
        okulAdi: s.organizasyon.alanlar.name.etiket,
        sehir: s.organizasyon.alanlar.city.etiket,
        devam: s.eylemler.devam,
        sinifEkle: s.siniflar.sinifEkle,
        sinifAdi: s.siniflar.alanlar.sinifAdi.etiket,
        okuluKur: s.eylemler.okuluKur,
        basari: s.basari.baslik,
        paneleGit: s.basari.panelegit,
      },
      parola: m.parola,
      anahtar: m.kurtarmaAnahtari,
      yedekKlasoru: { baslik: m.yedek.adim.baslik, simdilikGec: m.yedek.adim.simdilikGec },
      kilit: { baslik: m.kilit.baslik, parola: m.parola.parola, ac: m.kilit.ac },
      serit: { 'etkin-degil': m.diskSifreleme.serit['etkin-degil'], kapali: m.diskSifreleme.serit.kapali },
      panelBasligi: menu[0].ad,
    } satisfies Metinler),
  ) as Metinler;
}

/** Y7-10 akışlarının metinleri (fonksiyon metinleri test öğrencisiyle çözülmüş). */
export interface IsMetinleri {
  menu: { ogrenciler: string; evrak: string; ayarlar: string; siniflar: string; kayitKura: string; saglik: string };
  ayar: { kvkk: string; profil: string; yedekleme: string; guncelleme: string };
  /** Y8-10 kartı P2: açılış hatası ekranı (göç düştü). `guncellemeNotu` "önceki sürümü" yeniden kurmayı anlatır. */
  acilisHatasi: { baslik: string; neden: string; guncellemeNotu: string; kaydet: string };
  yedek: { klasorSec: string; klasorSecildi: string; simdiYedekle: string; alindi: string };
  /** Y8-10 kartı P3: kilitten sonraki "Yedekler nereye kopyalansın?" kapısı (K-21, evdeki kopya). */
  klasorKapisi: { klasorSec: string; secilen: string; devam: string };
  /** Y8-10 kartı P3: "Bu kopyayı kapat" kartı, onayı ve kapatılmış kopyanın ekranı (K-21). */
  kopya: { dugme: string; onayBasligi: string; onayla: string; kapandi: string };
  /** Y8-10 kartı P3: geri yüklenen veri açılamayınca hata ekranındaki dönüş (K-23). */
  oncekiVeri: { dugme: string; onayBasligi: string; onayla: string };
  /** Y8-10 kartı P3: Ayarlar'daki güncelleme sayfası (K-24). `hazir`: "Yeni sürüm hazır: <sürüm>". */
  guncelleme: { denetle: string; guncel: string; hazir: string; guncelle: string; onayBasligi: string };
  /** Y8-10 kartı P3: sağlık bilgisi gösteren sayfalar (K-22). `kilitli`: disk şifrelemesi kapalıyken çizilen başlık. */
  saglik: {
    kilitli: string;
    duzenle: string;
    beslenmeNotu: string;
    riza: string;
    rizaVerildi: string;
    kaydet: string;
    kaydedildi: string;
    tabloBasligi: string;
    ilacSekmesi: string;
    ilacBasligi: string;
    notlarSekmesi: string;
    notlarBos: string;
  };
  geriYukleme: {
    dugme: string;
    kurulumDugmesi: string;
    gocNedeni: string;
    elleNedeni: string;
    kopyaKapatNedeni: string;
    secBasligi: string;
    secBasligiKurulum: string;
    listeBos: string;
    secDevam: string;
    baskaDosya: string;
    parolaBasligi: string;
    parola: string;
    yedegiAc: string;
    ozetBasligi: string;
    ozetBasligiKurulum: string;
    geriYukle: string;
    kur: string;
    tamam: string;
    devam: string;
  };
  ogrenci: {
    yeni: string;
    baslik: string;
    ad: string;
    soyad: string;
    dogum: string;
    sinif: string;
    kvkkOnay: string;
    veliAdSoyad: string;
    veliTelefon: string;
    yasalTemsilci: string;
    kaydet: string;
    olusturuldu: string;
    tamAd: string;
    ikinciTamAd: string;
    fotoYukle: string;
    fotoYuklendi: string;
    fotoBaslik: string;
    fotoKaldir: string;
    fotoKaldirildi: string;
    arsivle: string;
    arsivOnay: string;
    arsivlendi: string;
  };
  takvim: { yil: string; ay: string; ayAdi: string; gun: string };
  evrak: {
    detayAc: string;
    yukle: string;
    yuklendi: string;
    goruntule: string;
    sekme: string;
    formuHazirla: string;
    pdfUret: string;
    pdfUretildi: string;
    kapat: string;
    indir: string;
  };
  disaAktar: { tetik: string; pdfKaydet: string; pdfKaydedildi: string };
  tanilama: { kaydet: string; kaydedildi: string };
  saklama: { bolum: string; sure: string; kaydet: string; onayla: string; basari: string };
  imha: { serit: string; incele: string; onayaGec: string; onayla: string; basari: string };
  /** Kura dönemi (okulun eğitim yılından sonraki yıl) ve dönemin sınıfı. */
  donem: string;
  sinif: { ekle: string; ad: string; egitimYili: string; kaydet: string; olusturuldu: string };
  sekme: { kura: string };
  basvuru: {
    ekle: string;
    adimlar: [string, string, string, string];
    ad: string;
    soyad: string;
    dogum: string;
    veliAd: string;
    veliTelefon: string;
    ileri: string;
    kaydet: string;
    olusturuldu: string;
  };
  /** Kura adayının doğum tarihi (5 yaş grubunun ortası) ve takvimin "bugün" düğmesinin sabit öneki. */
  kuraTakvimi: { yil: string; ayAdi: string; gun: string; bugun: string };
  kura: {
    olustur: string;
    sablon: string;
    grupSil: string;
    baslik: string;
    torenTarihi: string;
    torenSaati: string;
    kaydet: string;
    olusturuldu: string;
    dogrula: string;
    hazir: string;
    kapat: string;
    kilitle: string;
    evetKilitle: string;
    kilitlendi: string;
    sahneModu: string;
    toreniBaslat: string;
    kalanSure: string;
    evetBaslat: string;
    cekimTamam: string;
    erisilemedi: string;
    vazgec: string;
    sonuclaraGit: string;
    salonBaslik: string;
    salonSayisi: string;
    yontem: string;
    zar: string;
    devamEt: string;
    onayla: string;
    onaylandi: string;
    tutanagiIndir: string;
  };
  sahne: { kurallar: string; tamamlandi: string; sonuclar: string };
}

/** `react-day-picker` Türkçe dil seti ve `date-fns` (uygulamanın paketleri, apps/web bağımlılıkları). */
function takvimMetinleri(tarih: Date): IsMetinleri['takvim'] & { bugun: string } {
  const gerekli = createRequire(path.join(DEPO_KOKU, 'apps', 'web', 'package.json'));
  type Etiketler = {
    labelMonthDropdown: string;
    labelYearDropdown: string;
    labelDayButton: (gun: Date, durum: Record<string, boolean>, secenek: { locale: unknown }) => string;
  };
  const { tr } = gerekli('react-day-picker/locale') as { tr: { labels: Etiketler } };
  const { format } = gerekli('date-fns') as { format: (gun: Date, kalip: string, secenek: { locale: unknown }) => string };
  const gun = tr.labels.labelDayButton(tarih, {}, { locale: tr });
  // Bugünün düğmesi "<önek> <tarih>" adını taşır; önek tarihten bağımsızdır, sürücü adın başıyla eşler.
  const bugunluk = tr.labels.labelDayButton(tarih, { today: true }, { locale: tr });
  if (!bugunluk.endsWith(gun) || bugunluk === gun) throw new Error('adim-uret: takvimde bugün öneki bulunamadı');
  return {
    yil: tr.labels.labelYearDropdown,
    ay: tr.labels.labelMonthDropdown,
    ayAdi: format(tarih, 'LLLL', { locale: tr }),
    gun,
    bugun: bugunluk.slice(0, -gun.length).trim(),
  };
}

/** Okulun eğitim yılı Ağustos'ta döner (`@shared/onboarding` `defaultAcademicYear`); kura dönemi bir sonraki yıldır. */
export function kuraDonemi(bugun: Date): string {
  const ilkYil = (bugun.getMonth() >= 7 ? bugun.getFullYear() : bugun.getFullYear() - 1) + 1;
  return `${ilkYil}-${ilkYil + 1}`;
}

/** Kura adayının doğum günü: dönemin ilk yılından 5,5 yıl önce (5 yaş grubu 57 – 71 ay). */
export function kuraAdayiDogumu(donem: string): Date {
  return new Date(Number(donem.slice(0, 4)) - 5, 2, 15);
}

/**
 * Y7-10 akışlarının metinlerini kaynaktan okur (varsayılan: depodaki dosyalar). `hedefSurum` (K-24): beklenen yeni sürüm;
 * verilmezse iletinin sürümden önceki kısmı aranır.
 */
export function isMetinleriniOku(oku: KaynakOkuyucu = diskOkuyucu, bugun: Date = new Date(), hedefSurum = ''): IsMetinleri {
  const onbellek = new Map<string, Modul>();
  const yukle = (gorece: string): Modul => modulYukle(gorece, oku, onbellek);
  const m = metinleriOku(oku);
  const menuAdi = (adres: string): string => {
    const oge = m.menu.find((o) => o.adres === adres);
    if (oge === undefined) throw new Error(`adim-uret: menüde ${adres} yok`);
    return oge.ad;
  };
  const ayarAdi = (adres: string): string => {
    const sayfa = m.ayarlar.find((s) => s.adres === adres);
    if (sayfa === undefined) throw new Error(`adim-uret: ayarlarda ${adres} yok`);
    return sayfa.ad;
  };

  type UiMetni = {
    label: { zorunlu: string };
    disaAktar: { tetik: string; pdfKaydet: string; pdfKaydedildi: string };
    kilitli: { baslik: string };
  };
  const ui = al(yukle(KAYNAK.ui), 'UI_METIN') as UiMetni;
  const zorunlu = (etiket: string): string => `${etiket} ${ui.label.zorunlu}`;
  type CocukMetni = {
    liste: { yeniCocuk: string };
    form: {
      baslikYeni: string;
      alanlar: Record<'firstName' | 'lastName' | 'birthDate' | 'classId' | 'photoConsent', { etiket: string }>;
      kaydet: string;
      basariliOlustur: string;
    };
    veliler: { alanlar: Record<'fullName' | 'phone' | 'isLegalRepresentative', { etiket: string }> };
    foto: { baslik: string; yukle: string; kaldir: string; basariliYukleme: string; basariliKaldirma: string };
    detay: { sil: string; duzenle: string; sekmeler: { notlar: string }; notlarBos: { baslik: string } };
    silOnay: { onayla: string; basarili: string };
  };
  const c = al(yukle(KAYNAK.cocuk), 'CHILDREN_METIN') as CocukMetni;
  type EvrakMetni = {
    tablo: { genisletAc: (ad: string) => string };
    yukleme: { yukleButon: string; basarili: string; goruntule: string };
    kayitFormu: { formuHazirla: string };
    cocuk: { sekmeBasligi: string };
    uretilen: { indirAria: (etiket: string) => string };
  };
  const e = al(yukle(KAYNAK.evrak), 'DOCUMENTS_METIN') as EvrakMetni;
  type KayitFormuMetni = { modal: { kapat: string; pdf: { dugme: string; basarili: string } } };
  const k = al(yukle(KAYNAK.kayitFormu), 'REGISTRATION_FORMS_METIN') as KayitFormuMetni;
  type KvkkMetni = { saklama: { baslik: string; sureEtiketi: string; kaydet: string; basari: string; onayDialog: { onaylaAc: string } } };
  const kv = al(yukle(KAYNAK.kvkk), 'PRIVACY_METIN') as KvkkMetni;
  type MasaustuMetni = {
    tanilama: { kaydet: string; kaydedildi: string };
    imha: { seritEtiketi: string; incele: string; onayaGec: string; onayla: string; basari: (n: number) => string };
    acilisHatasi: { baslik: string; nedenler: { veritabani: string }; kaydet: string };
    yedek: {
      klasorSec: string;
      klasorSonuc: { secildi: string };
      sayfa: { simdiYedekle: string; alindi: string };
      adim: { klasorSec: string; secilen: string; devam: string };
    };
    kopyaKapatma: { kart: { dugme: string; onayBaslik: string; onayla: string }; kapali: { baslik: string } };
    guncelleme: {
      guncelle: string;
      onay: { baslik: string };
      sayfa: { denetle: string; durumlar: { guncel: string; hazir: (surum: string) => string } };
    };
    geriYukleme: {
      dugme: string;
      kurulumDugmesi: string;
      guncellemeNotu: string;
      onceki: { dugme: string; onayBaslik: string; onayla: string };
      nedenler: { goc: string; elle: string; 'kopya-kapat': string };
      sec: { baslik: string; baslikKurulum: string; bosBaslik: string; devam: string; baskaDosya: string };
      anahtar: { baslik: string; parolaAlani: string; devam: string };
      ozet: { baslik: string; baslikKurulum: string; geriYukle: string; kur: string };
      sonuc: { tamamBaslik: string; devam: string };
    };
  };
  const ms = al(yukle(KAYNAK.masaustu), 'MASAUSTU_METIN') as MasaustuMetni;
  const tamAd = `${OGRENCI.ad} ${OGRENCI.soyad}`;
  type SaglikMetni = {
    alanlar: { dietNotes: { etiket: string } };
    riza: { etiket: string; basariliVerildi: string };
    kaydet: string;
    basariliKaydet: string;
    sekmeler: { ilac: string };
    tablo: { baslik: string };
  };
  const sg = al(yukle(KAYNAK.saglik), 'HEALTH_METIN') as SaglikMetni;
  type IlacMetni = { ogrenciListesi: { baslik: string } };
  const il = al(yukle(KAYNAK.ilac), 'MEDICATION_METIN') as IlacMetni;
  type SekmeMetni = { sekme: { kura: string } };
  const sk = al(yukle(KAYNAK.sekme), 'NAV_METIN') as SekmeMetni;
  type SinifMetni = {
    liste: { yeniSinif: string };
    form: { alanlar: Record<'name' | 'academicYear', { etiket: string }>; kaydet: string; basariliOlustur: string };
  };
  const sn = al(yukle(KAYNAK.sinif), 'CLASSES_METIN') as SinifMetni;
  type KuraMetni = {
    ortak: { vazgec: string };
    basvurular: {
      yeniBasvuru: string;
      form: {
        alanlar: Record<'childFirstName' | 'childLastName' | 'birthDate' | 'guardianName' | 'guardianPhone', { etiket: string }>;
        kaydet: string;
        basariliOlustur: string;
      };
      sihirbaz: { adimlar: Record<'cocuk' | 'veli' | 'kuraOncelik' | 'onaylarOzet', string>; ileri: string };
    };
    cekim: {
      kuraOlustur: string;
      sonuclaraGit: string;
      form: {
        sablon: { secenekler: { ozel: string } };
        alanlar: Record<'title' | 'ceremonyDate' | 'ceremonyTime', { etiket: string }>;
        gruplar: { grupSil: string };
        kaydet: string;
        basarili: string;
      };
      dogrula: { buton: string; gecerli: string; kapat: string };
      kilitle: { buton: string; onayla: string; basarili: string };
      kilit: {
        sahneModu: string;
        toreniBaslat: {
          buton: string;
          kalanSure: (metin: string) => string;
          onayla: string;
          basarili: string;
          salonPaneli: {
            baslik: string;
            entropi: { etiket: string };
            yontem: { etiket: string };
            yontemSecenekleri: { zar: string };
            devamEt: string;
          };
        };
      };
    };
    sonuclar: { onayla: string; onaylaBasarili: string; tutanagiIndir: string };
    hatalar: { beacon_erisilemedi: string };
  };
  const ku = al(yukle(KAYNAK.kura), 'LOTTERY_METIN') as KuraMetni;
  type SahneMetni = {
    duyuru: { kurallarBaslik: string };
    toren: { finalOzet: { baslik: string } };
    sonuc: { baslik: string };
  };
  const sa = al(yukle(KAYNAK.sahne), 'KURA_PUBLIC_METIN') as SahneMetni;
  const donem = kuraDonemi(bugun);
  const kuraTakvim = takvimMetinleri(kuraAdayiDogumu(donem));
  const ot = takvimMetinleri(new Date(OGRENCI.dogum.yil, OGRENCI.dogum.ay - 1, OGRENCI.dogum.gun));
  const bf = ku.basvurular.form.alanlar;
  const tb = ku.cekim.kilit.toreniBaslat;

  return JSON.parse(
    JSON.stringify({
      menu: {
        ogrenciler: menuAdi('/children'),
        evrak: menuAdi('/documents'),
        ayarlar: menuAdi('/settings'),
        siniflar: menuAdi('/classes'),
        kayitKura: menuAdi('/lottery/applications'),
        saglik: menuAdi('/health'),
      },
      ayar: {
        kvkk: ayarAdi('/settings/kayit/kvkk'),
        profil: ayarAdi('/settings/hesabim'),
        yedekleme: ayarAdi('/settings/okul/yedekleme'),
        guncelleme: ayarAdi('/settings/okul/guncelleme'),
      },
      acilisHatasi: {
        baslik: ms.acilisHatasi.baslik,
        neden: ms.acilisHatasi.nedenler.veritabani,
        guncellemeNotu: ms.geriYukleme.guncellemeNotu,
        kaydet: ms.acilisHatasi.kaydet,
      },
      yedek: {
        klasorSec: ms.yedek.klasorSec,
        klasorSecildi: ms.yedek.klasorSonuc.secildi,
        simdiYedekle: ms.yedek.sayfa.simdiYedekle,
        alindi: ms.yedek.sayfa.alindi,
      },
      klasorKapisi: { klasorSec: ms.yedek.adim.klasorSec, secilen: ms.yedek.adim.secilen, devam: ms.yedek.adim.devam },
      kopya: {
        dugme: ms.kopyaKapatma.kart.dugme,
        onayBasligi: ms.kopyaKapatma.kart.onayBaslik,
        onayla: ms.kopyaKapatma.kart.onayla,
        kapandi: ms.kopyaKapatma.kapali.baslik,
      },
      oncekiVeri: {
        dugme: ms.geriYukleme.onceki.dugme,
        onayBasligi: ms.geriYukleme.onceki.onayBaslik,
        onayla: ms.geriYukleme.onceki.onayla,
      },
      guncelleme: {
        denetle: ms.guncelleme.sayfa.denetle,
        guncel: ms.guncelleme.sayfa.durumlar.guncel,
        hazir: ms.guncelleme.sayfa.durumlar.hazir(hedefSurum).trim(),
        guncelle: ms.guncelleme.guncelle,
        onayBasligi: ms.guncelleme.onay.baslik,
      },
      saglik: {
        kilitli: ui.kilitli.baslik,
        duzenle: c.detay.duzenle,
        beslenmeNotu: sg.alanlar.dietNotes.etiket,
        riza: sg.riza.etiket,
        rizaVerildi: sg.riza.basariliVerildi,
        kaydet: sg.kaydet,
        kaydedildi: sg.basariliKaydet,
        tabloBasligi: sg.tablo.baslik,
        ilacSekmesi: sg.sekmeler.ilac,
        ilacBasligi: il.ogrenciListesi.baslik,
        notlarSekmesi: c.detay.sekmeler.notlar,
        notlarBos: c.detay.notlarBos.baslik,
      },
      geriYukleme: {
        dugme: ms.geriYukleme.dugme,
        kurulumDugmesi: ms.geriYukleme.kurulumDugmesi,
        gocNedeni: ms.geriYukleme.nedenler.goc,
        elleNedeni: ms.geriYukleme.nedenler.elle,
        kopyaKapatNedeni: ms.geriYukleme.nedenler['kopya-kapat'],
        secBasligi: ms.geriYukleme.sec.baslik,
        secBasligiKurulum: ms.geriYukleme.sec.baslikKurulum,
        listeBos: ms.geriYukleme.sec.bosBaslik,
        secDevam: ms.geriYukleme.sec.devam,
        baskaDosya: ms.geriYukleme.sec.baskaDosya,
        parolaBasligi: ms.geriYukleme.anahtar.baslik,
        parola: ms.geriYukleme.anahtar.parolaAlani,
        yedegiAc: ms.geriYukleme.anahtar.devam,
        ozetBasligi: ms.geriYukleme.ozet.baslik,
        ozetBasligiKurulum: ms.geriYukleme.ozet.baslikKurulum,
        geriYukle: ms.geriYukleme.ozet.geriYukle,
        kur: ms.geriYukleme.ozet.kur,
        tamam: ms.geriYukleme.sonuc.tamamBaslik,
        devam: ms.geriYukleme.sonuc.devam,
      },
      ogrenci: {
        yeni: c.liste.yeniCocuk,
        baslik: c.form.baslikYeni,
        ad: zorunlu(c.form.alanlar.firstName.etiket),
        soyad: zorunlu(c.form.alanlar.lastName.etiket),
        dogum: zorunlu(c.form.alanlar.birthDate.etiket),
        sinif: c.form.alanlar.classId.etiket,
        kvkkOnay: c.form.alanlar.photoConsent.etiket,
        veliAdSoyad: zorunlu(c.veliler.alanlar.fullName.etiket),
        veliTelefon: zorunlu(c.veliler.alanlar.phone.etiket),
        yasalTemsilci: c.veliler.alanlar.isLegalRepresentative.etiket,
        kaydet: c.form.kaydet,
        olusturuldu: c.form.basariliOlustur,
        tamAd,
        ikinciTamAd: `${IKINCI_OGRENCI.ad} ${IKINCI_OGRENCI.soyad}`,
        fotoYukle: c.foto.yukle,
        fotoYuklendi: c.foto.basariliYukleme,
        fotoBaslik: c.foto.baslik,
        fotoKaldir: c.foto.kaldir,
        fotoKaldirildi: c.foto.basariliKaldirma,
        arsivle: c.detay.sil,
        arsivOnay: c.silOnay.onayla,
        arsivlendi: c.silOnay.basarili,
      },
      takvim: { yil: ot.yil, ay: ot.ay, ayAdi: ot.ayAdi, gun: ot.gun },
      evrak: {
        detayAc: e.tablo.genisletAc(tamAd),
        yukle: e.yukleme.yukleButon,
        yuklendi: e.yukleme.basarili,
        goruntule: e.yukleme.goruntule,
        sekme: e.cocuk.sekmeBasligi,
        formuHazirla: e.kayitFormu.formuHazirla,
        pdfUret: k.modal.pdf.dugme,
        pdfUretildi: k.modal.pdf.basarili,
        kapat: k.modal.kapat,
        // Düğmenin adı "<belge türü> belgesini indir"; tür adı veritabanından gelir, sabit kısım `metin` ile aranır.
        indir: e.uretilen.indirAria('').trim(),
      },
      disaAktar: { tetik: ui.disaAktar.tetik, pdfKaydet: ui.disaAktar.pdfKaydet, pdfKaydedildi: ui.disaAktar.pdfKaydedildi },
      tanilama: { kaydet: ms.tanilama.kaydet, kaydedildi: ms.tanilama.kaydedildi },
      saklama: { bolum: kv.saklama.baslik, sure: kv.saklama.sureEtiketi, kaydet: kv.saklama.kaydet, onayla: kv.saklama.onayDialog.onaylaAc, basari: kv.saklama.basari },
      imha: {
        serit: ms.imha.seritEtiketi,
        incele: ms.imha.incele,
        onayaGec: ms.imha.onayaGec,
        onayla: ms.imha.onayla,
        basari: ms.imha.basari(1),
      },
      donem,
      sinif: {
        ekle: sn.liste.yeniSinif,
        ad: sn.form.alanlar.name.etiket,
        egitimYili: sn.form.alanlar.academicYear.etiket,
        kaydet: sn.form.kaydet,
        olusturuldu: sn.form.basariliOlustur,
      },
      sekme: { kura: sk.sekme.kura },
      basvuru: {
        ekle: ku.basvurular.yeniBasvuru,
        adimlar: [
          ku.basvurular.sihirbaz.adimlar.cocuk,
          ku.basvurular.sihirbaz.adimlar.veli,
          ku.basvurular.sihirbaz.adimlar.kuraOncelik,
          ku.basvurular.sihirbaz.adimlar.onaylarOzet,
        ],
        ad: bf.childFirstName.etiket,
        soyad: bf.childLastName.etiket,
        dogum: bf.birthDate.etiket,
        veliAd: bf.guardianName.etiket,
        veliTelefon: bf.guardianPhone.etiket,
        ileri: ku.basvurular.sihirbaz.ileri,
        kaydet: ku.basvurular.form.kaydet,
        olusturuldu: ku.basvurular.form.basariliOlustur,
      },
      kuraTakvimi: {
        yil: String(kuraAdayiDogumu(donem).getFullYear()),
        ayAdi: kuraTakvim.ayAdi,
        gun: kuraTakvim.gun,
        bugun: kuraTakvim.bugun,
      },
      kura: {
        olustur: ku.cekim.kuraOlustur,
        sablon: ku.cekim.form.sablon.secenekler.ozel,
        grupSil: ku.cekim.form.gruplar.grupSil,
        baslik: ku.cekim.form.alanlar.title.etiket,
        torenTarihi: ku.cekim.form.alanlar.ceremonyDate.etiket,
        torenSaati: zorunlu(ku.cekim.form.alanlar.ceremonyTime.etiket),
        kaydet: ku.cekim.form.kaydet,
        olusturuldu: ku.cekim.form.basarili,
        dogrula: ku.cekim.dogrula.buton,
        hazir: ku.cekim.dogrula.gecerli,
        kapat: ku.cekim.dogrula.kapat,
        kilitle: ku.cekim.kilitle.buton,
        evetKilitle: ku.cekim.kilitle.onayla,
        kilitlendi: ku.cekim.kilitle.basarili,
        sahneModu: ku.cekim.kilit.sahneModu,
        toreniBaslat: tb.buton,
        // "<sabit kısım> — <kalan süre> kaldı."; süre değişir, sabit kısım `metin` ile aranır.
        kalanSure: tb.kalanSure('').split('—')[0].trim(),
        evetBaslat: tb.onayla,
        cekimTamam: tb.basarili,
        erisilemedi: ku.hatalar.beacon_erisilemedi,
        vazgec: ku.ortak.vazgec,
        sonuclaraGit: ku.cekim.sonuclaraGit,
        salonBaslik: tb.salonPaneli.baslik,
        salonSayisi: tb.salonPaneli.entropi.etiket,
        yontem: tb.salonPaneli.yontem.etiket,
        zar: tb.salonPaneli.yontemSecenekleri.zar,
        devamEt: tb.salonPaneli.devamEt,
        onayla: ku.sonuclar.onayla,
        onaylandi: ku.sonuclar.onaylaBasarili,
        tutanagiIndir: ku.sonuclar.tutanagiIndir,
      },
      sahne: {
        kurallar: sa.duyuru.kurallarBaslik,
        tamamlandi: sa.toren.finalOzet.baslik,
        sonuclar: sa.sonuc.baslik,
      },
    } satisfies IsMetinleri),
  ) as IsMetinleri;
}

// ---- Adım listeleri ----

/** Ekran turunun 31 adresi: menü öğeleri, ardından ayar sayfaları. */
export function turAdresleri(m: Metinler): string[] {
  return [...m.menu.map((o) => o.adres), ...m.ayarlar.map((s) => s.adres)];
}

const adim = (islem: Islem, ad: string, tur?: Tur, sureSn: number = SURE.adim): Adim => ({
  islem,
  ad,
  ...(tur === undefined ? {} : { tur }),
  sureSn,
});

const seritAdimi = (m: Metinler, neden: SeritNedeni): Adim => adim('bekle', m.serit[neden], 'metin', SURE.seritSn);

/**
 * Tur: her tur adresi tam bir `git` adımıdır (sürücü her `git`te adres, başlık ve hata durumu yazar, A7). Ayarların ilk
 * sayfası Ayarlar kökündeki listeden; bir grubun ilk görünür sayfası grup şeridinden (grup adı); grubun öbür sayfaları sayfa
 * şeridinden; tek kampüste listelenmeyen sayfa Yardım Merkezi konusunun "… ekranını aç" bağlantısından açılır (ara geçişler
 * `bas`). Menünün son öğesi Ayarlar köküdür (/settings), ayar sayfaları oradan başlar.
 */
export function turAdimlari(m: Metinler, neden: SeritNedeni = 'etkin-degil'): Adim[] {
  const adimlar: Adim[] = [seritAdimi(m, neden)];
  for (const oge of m.menu) adimlar.push(adim('git', oge.ad, 'baglanti'));
  const gorunurIlk = new Map<string, string>();
  for (const s of m.ayarlar) if (!s.cokKampus && !gorunurIlk.has(s.grup)) gorunurIlk.set(s.grup, s.adres);
  m.ayarlar.forEach((s, sira) => {
    const konu = m.yardimKonusu[s.adres];
    if (konu !== undefined) {
      adimlar.push(adim('bas', m.yardimMenuAdi, 'baglanti'), adim('bas', konu.baslik, 'dugme'));
      adimlar.push(adim('git', konu.baglanti, 'baglanti'));
    } else if (sira === 0) {
      adimlar.push(adim('git', s.ad, 'baglanti'));
    } else if (gorunurIlk.get(s.grup) === s.adres) {
      adimlar.push(adim('git', s.grupAdi, 'baglanti'));
    } else {
      adimlar.push(adim('git', s.ad, 'baglanti'));
    }
  });
  return adimlar;
}

const yaz = (ad: string, deger: string): Adim => ({ islem: 'yaz', ad, tur: 'alan', deger, sureSn: SURE.adim });

/** İlk açılış (boş kök): sihirbaz → parola → kurtarma anahtarı → yedek klasörü ("Şimdilik geç") → başarı → panel. */
export function ilkAcilisAdimlari(m: Metinler, parola: string): Adim[] {
  return [...parolaBekleAdimlari(m), ...parolaSonrasi(m, parola)];
}

/** K-8: sihirbazı doldurup parola sayfasının açıldığını bekler (parola girilmez). */
export function parolaBekleAdimlari(m: Metinler): Adim[] {
  const s = m.sihirbaz;
  return [
    adim('bekle', s.baslik, 'baslik', SURE.ilkAcilis),
    yaz(s.okulAdi, OKUL.ad),
    yaz(s.sehir, OKUL.sehir),
    adim('bas', s.devam, 'dugme'),
    adim('bas', s.sinifEkle, 'dugme'),
    yaz(s.sinifAdi, OKUL.sinif),
    adim('bas', s.okuluKur, 'dugme'),
    adim('bekle', m.parola.baslik, 'baslik', SURE.kilit),
  ];
}

function parolaSonrasi(m: Metinler, parola: string): Adim[] {
  return [
    yaz(m.parola.parola, parola),
    yaz(m.parola.parolaTekrar, parola),
    adim('bas', m.parola.kaydet, 'dugme'),
    adim('bekle', m.anahtar.baslik, 'baslik', SURE.panel),
    adim('bas', m.anahtar.onay, 'dugme'),
    adim('bas', m.anahtar.devam, 'dugme'),
    adim('bekle', m.yedekKlasoru.baslik, 'baslik', SURE.panel),
    adim('bas', m.yedekKlasoru.simdilikGec, 'dugme'),
    adim('bekle', m.sihirbaz.basari, 'baslik', SURE.panel),
    adim('bas', m.sihirbaz.paneleGit, 'dugme'),
    adim('bekle', m.panelBasligi, 'baslik', SURE.panel),
  ];
}

/**
 * Yeniden açılışın panele kadar olan kısmı: kilit ekranı (sihirbaz yok) → parola → panel başlığı. K-4'ün açılış süresi
 * bu listenin bitişinde durur.
 */
export function kilitPanelAdimlari(m: Metinler, parola: string): Adim[] {
  return [
    adim('bekle', m.kilit.baslik, 'baslik', SURE.kilit),
    adim('yok', m.sihirbaz.baslik, 'baslik'),
    yaz(m.kilit.parola, parola),
    adim('bas', m.kilit.ac, 'dugme'),
    adim('bekle', m.panelBasligi, 'baslik', SURE.panel),
  ];
}

/** Panel açıkken disk şifrelemesi şeridi ve okul adı görünür. */
export function panelDenetimAdimlari(m: Metinler, neden: SeritNedeni = 'etkin-degil'): Adim[] {
  return [seritAdimi(m, neden), adim('bekle', OKUL.ad, 'metin')];
}

/** Yeniden açılışın tamamı (K-5, K-6, K-7): kilit → panel, ardından şerit ve okul adı. */
export function kilitAcmaAdimlari(m: Metinler, parola: string, neden: SeritNedeni = 'etkin-degil'): Adim[] {
  return [...kilitPanelAdimlari(m, parola), ...panelDenetimAdimlari(m, neden)];
}

/**
 * Açık uygulamada kilit (boşta ya da elle): kilit açılınca kilitlenmeden önceki sayfaya dönülür, panele gidilmez.
 * Kilit ekranının kalktığı, ardından şerit ve okul adı görülür.
 */
export function yerindeKilitAcmaAdimlari(m: Metinler, parola: string, neden: SeritNedeni = 'etkin-degil'): Adim[] {
  return [
    adim('bekle', m.kilit.baslik, 'baslik', SURE.kilit),
    yaz(m.kilit.parola, parola),
    adim('bas', m.kilit.ac, 'dugme'),
    adim('yok', m.kilit.baslik, 'baslik', SURE.panel),
    ...panelDenetimAdimlari(m, neden),
  ];
}

/**
 * Pencereyi kapatır; kapatma onayı çıkarsa "Kaydetmeden çık"a basar (ana süreç metni). Pencere kapanış yedeği bitene dek
 * açık kalır: süre onu da kapsar (Y8-10 kartı P2).
 */
export function kapatmaAdimlari(): Adim[] {
  return [{ islem: 'kapat', ad: ANA_MESAJLAR.kapatmaOnayi.cik, sureSn: SURE.yedek }];
}

// ---- Y7-10 akışları ----
// Her dosya kendi başına koşar: ilk adımı menüden bir sayfaya gider (`git`), önceki dosyanın bıraktığı ekrana dayanmaz.
// Sonucu ekrandan görülen bildirim ya da öğeyle biter; dosya ve veritabanı denetimi ana makine testindedir.

/** Klasör yolları: misafirde varsayılanlar, ana makine testinde testin geçici klasörleri. */
export interface IsKlasorleri {
  girdi: string;
  cikti: string;
}

const winYolu = (klasor: string, dosya: string): string => path.win32.join(klasor, dosya);
const sec = (ad: string, deger: string): Adim => ({ islem: 'sec', ad, tur: 'alan', deger, sureSn: SURE.adim });
const dosya = (islem: 'dosya-ac' | 'dosya-kaydet', yol: string): Adim => ({ islem, ad: '', deger: yol, sureSn: SURE.panel });
const sirali = (a: Adim, sira: number): Adim => ({ ...a, sira });

/** Menüden öğrencinin sayfasına. */
function ogrenciSayfasi(i: IsMetinleri): Adim[] {
  return [adim('git', i.menu.ogrenciler, 'baglanti'), adim('git', i.ogrenci.tamAd, 'baglanti')];
}

/** Öğrenci ve velisi "Öğrenci Ekle" formundan; kayıt sonrası öğrencinin sayfası açılır. */
export function ogrenciKurAdimlari(
  i: IsMetinleri,
  kisi: { ad: string; soyad: string; veli: string; telefon: string } = OGRENCI,
): Adim[] {
  const o = i.ogrenci;
  const t = i.takvim;
  return [
    adim('git', i.menu.ogrenciler, 'baglanti'),
    adim('bas', o.yeni, 'dugme'),
    adim('bekle', o.baslik, 'baslik'),
    yaz(o.ad, kisi.ad),
    yaz(o.soyad, kisi.soyad),
    adim('bas', o.dogum, 'dugme'),
    sec(t.yil, String(OGRENCI.dogum.yil)),
    sec(t.ay, t.ayAdi),
    adim('bas', t.gun, 'dugme'),
    sec(o.sinif, OKUL.sinif),
    adim('bas', o.kvkkOnay, 'dugme'),
    yaz(o.veliAdSoyad, kisi.veli),
    yaz(o.veliTelefon, kisi.telefon),
    adim('bas', o.yasalTemsilci, 'dugme'),
    adim('bas', o.kaydet, 'dugme'),
    adim('bekle', o.olusturuldu, 'metin'),
    adim('bekle', o.fotoYukle, 'dugme'),
  ];
}

/** Öğrenci fotoğrafı (öğrenci sayfası) ve ilk yüklenebilir evrakın taranmış kopyası (Evrak sayfası). */
export function dosyaYukleAdimlari(i: IsMetinleri, k: IsKlasorleri): Adim[] {
  const o = i.ogrenci;
  return [
    ...ogrenciSayfasi(i),
    adim('bas', o.fotoYukle, 'dugme'),
    dosya('dosya-ac', winYolu(k.girdi, GIRDI_DOSYALARI.foto)),
    adim('bekle', o.fotoYuklendi, 'metin'),
    adim('bekle', o.fotoKaldir, 'dugme'),
    adim('git', i.menu.evrak, 'baglanti'),
    adim('bas', i.evrak.detayAc, 'dugme'),
    // Ayrıntıda her yüklenebilir evrakın kendi "Yükle" düğmesi var: katalog sırasında ilki.
    sirali(adim('bas', i.evrak.yukle, 'dugme'), 1),
    dosya('dosya-ac', winYolu(k.girdi, GIRDI_DOSYALARI.evrak)),
    adim('bekle', i.evrak.yuklendi, 'metin'),
    adim('bekle', i.evrak.goruntule, 'dugme'),
  ];
}

/**
 * Evrak ayrıntısında "Görüntüle": yüklenen kopya varsayılan görüntüleyicide açılır. Önce başka bir sayfaya gidilir: açık
 * satır sayfanın kendi durumudur, Evrak sayfasındayken Evrak bağlantısı onu kapatmaz.
 */
export function dosyaAcAdimlari(i: IsMetinleri): Adim[] {
  return [
    adim('git', i.menu.ogrenciler, 'baglanti'),
    adim('git', i.menu.evrak, 'baglanti'),
    adim('bas', i.evrak.detayAc, 'dugme'),
    adim('bas', i.evrak.goruntule, 'dugme'),
  ];
}

/** Öğrencinin Evraklar sekmesinden ilk kayıt formu PDF olarak üretilir, Üretilen Belgeler listesinden açılır. */
export function pdfUretAdimlari(i: IsMetinleri): Adim[] {
  const e = i.evrak;
  return [
    ...ogrenciSayfasi(i),
    adim('bas', e.sekme, 'metin'),
    sirali(adim('bas', e.formuHazirla, 'dugme'), 1),
    adim('bas', e.pdfUret, 'dugme', SURE.panel),
    adim('bekle', e.pdfUretildi, 'metin', SURE.panel),
    sirali(adim('bas', e.kapat, 'dugme'), 1),
    adim('bas', e.indir, 'metin'),
  ];
}

/** Öğrenciler listesi "Dışa aktar" → "PDF raporu (kaydet)" → kaydetme penceresi. */
export function pdfKaydetAdimlari(i: IsMetinleri, k: IsKlasorleri): Adim[] {
  return [
    adim('git', i.menu.ogrenciler, 'baglanti'),
    adim('bas', i.disaAktar.tetik, 'dugme'),
    adim('bas', i.disaAktar.pdfKaydet, 'dugme'),
    dosya('dosya-kaydet', winYolu(k.cikti, CIKTI_DOSYALARI.liste)),
    adim('bekle', i.disaAktar.pdfKaydedildi, 'metin'),
  ];
}

/**
 * Öğrencinin fotoğrafı kaldırılır (onaylı kart değişikliği 2026-12-16: üretilen belgeyi ya da evrak kopyasını silen bir
 * düğme yok). Onay penceresi yok; "Fotoğrafı Kaldır" yalnız fotoğraf varken çizilir, ekrandan kalkması beklenir.
 */
export function dosyaSilAdimlari(i: IsMetinleri): Adim[] {
  const o = i.ogrenci;
  return [
    ...ogrenciSayfasi(i),
    adim('bas', o.fotoKaldir, 'dugme'),
    adim('bekle', o.fotoKaldirildi, 'metin'),
    adim('yok', o.fotoKaldir, 'dugme'),
  ];
}

/** Hesabım → Profilim → "Tanılama dosyası oluştur" → kaydetme penceresi. */
export function tanilamaAdimlari(i: IsMetinleri, k: IsKlasorleri): Adim[] {
  return [
    adim('git', i.menu.ayarlar, 'baglanti'),
    adim('git', i.ayar.profil, 'baglanti'),
    adim('bas', i.tanilama.kaydet, 'dugme'),
    dosya('dosya-kaydet', winYolu(k.cikti, CIKTI_DOSYALARI.tanilama)),
    adim('bekle', i.tanilama.kaydedildi, 'metin'),
  ];
}

/**
 * Ayrılan öğrenci kaydının saklama süresi ekranın kabul ettiği en kısa süreye (1 ay) alınır, öğrenci arşivlenir. Saklama
 * bölümü katlı açılır: sayfanın "Bu sayfada" bağlantısı onu açar (başlık düğmesi gibi kapatmaz).
 */
export function saklamaKurAdimlari(i: IsMetinleri): Adim[] {
  const s = i.saklama;
  const o = i.ogrenci;
  return [
    adim('git', i.menu.ayarlar, 'baglanti'),
    adim('git', i.ayar.kvkk, 'baglanti'),
    adim('bas', s.bolum, 'baglanti'),
    yaz(s.sure, '1'),
    sirali(adim('bas', s.kaydet, 'dugme'), 1),
    adim('bas', s.onayla, 'dugme'),
    adim('bekle', s.basari, 'metin'),
    ...ogrenciSayfasi(i),
    adim('bas', o.arsivle, 'dugme'),
    adim('bas', o.arsivOnay, 'dugme'),
    adim('bekle', o.arsivlendi, 'metin'),
  ];
}

/** Süre dolduktan sonraki açılışta: bekleyen imha şeridi → İncele → Gözden geçir ve onayla → Onayla ve sil. */
export function imhaOnayAdimlari(i: IsMetinleri): Adim[] {
  const h = i.imha;
  return [
    adim('bekle', h.serit, 'metin', SURE.panel),
    adim('bas', h.incele, 'baglanti'),
    adim('bas', h.onayaGec, 'dugme'),
    adim('bas', h.onayla, 'dugme'),
    adim('bekle', h.basari, 'metin', SURE.panel),
    adim('yok', h.serit, 'metin'),
  ];
}

// ---- Kura ----

/**
 * Kuranın sınıfı (kura dönemine), tek kura başvurusu (dört adımlı sihirbaz), kura ("Özel Anaokulu" şablonunun yalnız 5
 * yaş grubu, kuranın sınıfıyla), doğrulama ve kilitleme. Tören tarihi takvimin bugün düğmesi, saati `{saat+N}`: saat
 * kilitlemeden hemen önce yazılır (kilitleme tören saatinin en az 10 dakika sonrasını ister).
 */
export function kuraKurAdimlari(i: IsMetinleri): Adim[] {
  const b = i.basvuru;
  const k = i.kura;
  const t = i.kuraTakvimi;
  return [
    adim('git', i.menu.siniflar, 'baglanti'),
    adim('bas', i.sinif.ekle, 'dugme'),
    yaz(i.sinif.ad, KURA.sinif),
    yaz(i.sinif.egitimYili, i.donem),
    adim('bas', i.sinif.kaydet, 'dugme'),
    adim('bekle', i.sinif.olusturuldu, 'metin'),
    adim('git', i.menu.kayitKura, 'baglanti'),
    sirali(adim('git', b.ekle, 'baglanti'), 1),
    adim('bekle', b.adimlar[0], 'baslik'),
    yaz(b.ad, KURA.aday),
    yaz(b.soyad, KURA.soyad),
    adim('bas', b.dogum, 'dugme'),
    sec(i.takvim.yil, t.yil),
    sec(i.takvim.ay, t.ayAdi),
    adim('bas', t.gun, 'dugme'),
    adim('bas', b.ileri, 'dugme'),
    adim('bekle', b.adimlar[1], 'baslik'),
    yaz(b.veliAd, KURA.veli),
    yaz(b.veliTelefon, KURA.telefon),
    adim('bas', b.ileri, 'dugme'),
    adim('bekle', b.adimlar[2], 'baslik'),
    adim('bas', b.ileri, 'dugme'),
    adim('bekle', b.adimlar[3], 'baslik'),
    adim('bas', b.kaydet, 'dugme'),
    adim('bekle', b.olusturuldu, 'metin'),
    adim('git', i.sekme.kura, 'baglanti'),
    sirali(adim('bas', k.olustur, 'dugme'), 1),
    adim('bas', k.sablon, 'dugme'),
    // Şablonun dört grubu (5, 4, 3, 2 yaş): sondan başa üçü silinir, 5 yaş kalır. Her basış ayrı sıradadır: ekran
    // bir silmeden sonra geç yenilense de iki basış aynı grubu hedeflemez.
    sirali(adim('bas', k.grupSil, 'dugme'), 4),
    sirali(adim('bas', k.grupSil, 'dugme'), 3),
    sirali(adim('bas', k.grupSil, 'dugme'), 2),
    yaz(k.baslik, KURA.baslik),
    adim('bas', KURA.sinif, 'dugme'),
    adim('bas', k.torenTarihi, 'dugme'),
    adim('bas', t.bugun, 'dugme'),
    { islem: 'saat', ad: k.torenSaati, deger: `{saat+${KURA.torenDk}}`, sureSn: SURE.adim },
    adim('bas', k.kaydet, 'dugme'),
    adim('bekle', k.olusturuldu, 'metin', SURE.panel),
    adim('bas', k.dogrula, 'dugme'),
    adim('bekle', k.hazir, 'metin', SURE.panel),
    adim('bas', k.kapat, 'dugme'),
    adim('yok', k.hazir, 'metin'),
    adim('bas', k.kilitle, 'dugme'),
    adim('bas', k.evetKilitle, 'dugme'),
    adim('bekle', k.kilitlendi, 'metin', SURE.panel),
  ];
}

/**
 * Menüden Kura sekmesine gidilir (dosya kendi başına koşar: kilit açıldıktan sonra da), Sahne Modu bağlantısı ikinci
 * pencereyi açar; kuranın adı orada görünür, sonra ana pencereye dönülür.
 */
export function sahneAcAdimlari(i: IsMetinleri): Adim[] {
  return [
    adim('git', i.menu.kayitKura, 'baglanti'),
    adim('git', i.sekme.kura, 'baglanti'),
    adim('bas', i.kura.sahneModu, 'baglanti'),
    adim('pencere', i.sahne.kurallar, 'metin', SURE.panel),
    adim('bekle', KURA.baslik, 'baslik'),
    adim('pencere', i.kura.toreniBaslat, 'dugme'),
  ];
}

/** Ana pencerede Kura sekmesi yeniden açılır (tören saati yeniden okunur), "Töreni Başlat" penceresi açılır; tören saatinin geri sayımı ekrandan kalkana dek beklenir (`sureSn`). */
function torenPenceresi(i: IsMetinleri, bekleSn: number): Adim[] {
  return [
    // Her sürücü koşusu ilk bulduğu pencereyle başlar: Sahne Modu açıksa o olabilir, ana pencere menüsünden seçilir.
    adim('pencere', i.menu.kayitKura, 'baglanti'),
    adim('git', i.menu.kayitKura, 'baglanti'),
    adim('git', i.sekme.kura, 'baglanti'),
    adim('bas', i.kura.toreniBaslat, 'dugme'),
    adim('yok', i.kura.kalanSure, 'metin', bekleSn),
    adim('bas', i.kura.evetBaslat, 'dugme'),
  ];
}

/**
 * Gerçek tören (K-11): saatine dek beklenir, çekim tamamlanır. Sahne töreni kendisi oynatır (Sahne Modu'nda düğme yok,
 * yalnız klavye; tören en çok 10 dakika sürer): sonunda "Tören tamamlandı" ve sonuç başlığı beklenir.
 * Tören boyunca ana pencere küçültülür (`kucult`), sonra geri alınır (`geri`): örtülü pencere sanal makinede yenilenmiyor,
 * Playwright ise uygulamayı örtülmeyi kapatan anahtarlarla açıyor, yani bu durum yalnız sanal makinede ölçülür.
 */
export function torenCevrimiciAdimlari(i: IsMetinleri): Adim[] {
  const s = i.sahne;
  return [
    ...torenPenceresi(i, SURE.toren),
    adim('bekle', i.kura.cekimTamam, 'metin', SURE.panel),
    { islem: 'kucult', ad: '', sureSn: SURE.adim },
    adim('pencere', s.tamamlandi, 'metin', SURE.toren),
    adim('bekle', s.sonuclar, 'baslik'),
    { islem: 'geri', ad: '', sureSn: SURE.adim },
    adim('pencere', i.kura.sonuclaraGit, 'baglanti'),
  ];
}

/** İnternet yokken (K-12): dış kaynağa ulaşılamadı iletisi çıkar, pencere kapatılır; kura kilitli kalır. */
export function torenCevrimdisiAdimlari(i: IsMetinleri): Adim[] {
  return [
    ...torenPenceresi(i, SURE.adim),
    adim('bekle', i.kura.erisilemedi, 'metin', SURE.panel),
    adim('bas', i.kura.vazgec, 'dugme'),
    adim('yok', i.kura.evetBaslat, 'dugme'),
  ];
}

/** Tören saatinden 10 dakika sonra dış kaynak yine yoksa salon girişi açılır: sayı ve yöntemle çekim tamamlanır. */
export function torenSalonAdimlari(i: IsMetinleri): Adim[] {
  const k = i.kura;
  return [
    ...torenPenceresi(i, SURE.adim),
    adim('bekle', k.salonBaslik, 'metin', SURE.panel),
    yaz(k.salonSayisi, KURA.salonSayisi),
    sec(k.yontem, k.zar),
    adim('bas', k.devamEt, 'dugme'),
    adim('bekle', k.cekimTamam, 'metin', SURE.panel),
  ];
}

/** Çekimden sonra (tören penceresi açık): Sonuçlar → Onayla → Tutanağı İndir → çıktı klasöründe tutanak.pdf. */
export function tutanakAdimlari(i: IsMetinleri, k: IsKlasorleri): Adim[] {
  const ku = i.kura;
  return [
    adim('pencere', ku.sonuclaraGit, 'baglanti'),
    adim('git', ku.sonuclaraGit, 'baglanti'),
    adim('bas', ku.onayla, 'dugme'),
    adim('bekle', ku.onaylandi, 'metin', SURE.panel),
    adim('bas', ku.tutanagiIndir, 'dugme', SURE.panel),
    dosya('dosya-kaydet', winYolu(k.cikti, CIKTI_DOSYALARI.tutanak)),
  ];
}

/** K-15, K-16, K-17: eklenen öğrenci Öğrenciler sayfasında duruyor ("kayıt yerinde"). */
export function ogrenciDenetimAdimlari(i: IsMetinleri): Adim[] {
  return [adim('git', i.menu.ogrenciler, 'baglanti'), adim('bekle', i.ogrenci.tamAd, 'baglanti')];
}

// ---- Y8-10 kartı P2: bozuk güncellemeden dönüş (K-19), yedekten temiz makineye (K-20) ----

/** K-19: göç düştüğünde açılan hata ekranı; ekran kurulu sürümden bağımsız aynıdır. */
export function hataEkraniAdimlari(i: IsMetinleri): Adim[] {
  const h = i.acilisHatasi;
  return [
    adim('bekle', h.baslik, 'baslik', SURE.hataEkrani),
    adim('bekle', h.neden, 'metin'),
    adim('bekle', h.guncellemeNotu, 'metin'),
    adim('bekle', h.kaydet, 'dugme'),
    adim('bekle', i.geriYukleme.dugme, 'dugme'),
  ];
}

/** K-19: hata ekranı açıkken tanılama dosyası kaydedilir. */
export function hataTanilamaAdimlari(i: IsMetinleri, k: IsKlasorleri): Adim[] {
  return [
    adim('bas', i.acilisHatasi.kaydet, 'dugme'),
    dosya('dosya-kaydet', winYolu(k.cikti, CIKTI_DOSYALARI.tanilama)),
    adim('bekle', i.tanilama.kaydedildi, 'metin', SURE.panel),
  ];
}

/**
 * K-19: hata ekranından göç öncesi yedeğe dönüş. Bu yolda bu nedenli tek yedek vardır (koşucu sayar). Yedek bu
 * bilgisayarda alındığı için sihirbaz parola sormaz; parola sonraki kilit ekranında girilir (`kilitPanelAdimlari`).
 */
export function geriYukleAdimlari(i: IsMetinleri): Adim[] {
  const g = i.geriYukleme;
  return [
    adim('bas', g.dugme, 'dugme'),
    adim('bekle', g.secBasligi, 'baslik', SURE.panel),
    adim('bas', g.gocNedeni, 'secenek', SURE.panel),
    adim('bas', g.secDevam, 'dugme'),
    adim('bekle', g.ozetBasligi, 'baslik', SURE.yedek),
    adim('bas', g.geriYukle, 'dugme'),
    adim('bekle', g.tamam, 'baslik', SURE.geriYukleme),
    adim('bas', g.devam, 'dugme'),
  ];
}

/** K-20, ilk makine: yedek klasörü seçilir, yedek alınır; bildirim kopyanın klasöre konduğunu söyler. */
export function yedekAlAdimlari(i: IsMetinleri): Adim[] {
  return [
    adim('git', i.menu.ayarlar, 'baglanti'),
    adim('git', i.ayar.yedekleme, 'baglanti'),
    adim('bas', i.yedek.klasorSec, 'dugme'),
    dosya('dosya-ac', MISAFIR_YEDEK.klasor),
    adim('bekle', i.yedek.klasorSecildi, 'metin'),
    // Klasör seçilince program kendiliğinden yedek alabilir; düğme o sürede kapalıdır.
    adim('bas', i.yedek.simdiYedekle, 'dugme', SURE.yedek),
    adim('bekle', i.yedek.alindi, 'metin', SURE.yedek),
  ];
}

/** K-20, ikinci makine: dosya seçilince sihirbaz ayrı bir "Devam" istemeden parola ekranına geçer (listede "Devam" adımı yok). */
export function elimdeYedekAdimlari(m: Metinler, i: IsMetinleri): Adim[] {
  const g = i.geriYukleme;
  return [
    adim('bekle', m.sihirbaz.baslik, 'baslik', SURE.ilkAcilis),
    adim('bas', g.kurulumDugmesi, 'dugme'),
    adim('bekle', g.secBasligiKurulum, 'baslik', SURE.panel),
    adim('bekle', g.listeBos, 'metin'),
    adim('bas', g.baskaDosya, 'dugme'),
    dosya('dosya-ac', MISAFIR_YEDEK.dosya),
    adim('bekle', g.parolaBasligi, 'baslik', SURE.panel),
  ];
}

/** K-20, ikinci makine: yedek ilk makinenin parolasıyla açılır ve kurulur. */
export function elimdeYedekKurAdimlari(i: IsMetinleri, parola: string): Adim[] {
  const g = i.geriYukleme;
  return [
    yaz(g.parola, parola),
    adim('bas', g.yedegiAc, 'dugme'),
    adim('bekle', g.ozetBasligiKurulum, 'baslik', SURE.yedek),
    adim('bas', g.kur, 'dugme'),
    adim('bekle', g.tamam, 'baslik', SURE.geriYukleme),
    adim('bas', g.devam, 'dugme'),
  ];
}

/** K-20, ikinci makine: kilit ilk makinenin parolasıyla açılır; yeni kurulumda yedek klasörü sorulur, ardından panel. */
export function elimdeYedekKilitAdimlari(m: Metinler, parola: string): Adim[] {
  return [
    adim('bekle', m.kilit.baslik, 'baslik', SURE.kilit),
    yaz(m.kilit.parola, parola),
    adim('bas', m.kilit.ac, 'dugme'),
    adim('bekle', m.yedekKlasoru.baslik, 'baslik', SURE.panel),
    adim('bas', m.yedekKlasoru.simdilikGec, 'dugme'),
    adim('bekle', m.panelBasligi, 'baslik', SURE.panel),
  ];
}

// ---- Y8-10 kartı P3: acil durum zinciri (K-21), sağlık sayfaları (K-22), elektrik kesintisi (K-23), güncelleme (K-24) ----

/** Ayarlar → Okul → Yedekleme. */
function yedeklemeSayfasi(i: IsMetinleri): Adim[] {
  return [adim('git', i.menu.ayarlar, 'baglanti'), adim('git', i.ayar.yedekleme, 'baglanti')];
}

/** Ayarlar'dan başlayan geri yükleme, özet sayfasındaki "Geri yükle"ye dek. Yedek bu kopyada açılabildiği için parola sorulmaz. */
function ayarlardanGeriYukle(i: IsMetinleri, neden: string): Adim[] {
  const g = i.geriYukleme;
  return [
    ...yedeklemeSayfasi(i),
    adim('bas', g.dugme, 'dugme'),
    adim('bekle', g.secBasligi, 'baslik', SURE.panel),
    // Aynı yedek hem bilgisayarda hem klasörde listelenebilir (içerik aynıdır): ilki seçilir.
    adim('bas', neden, 'secenek', SURE.panel),
    adim('bas', g.secDevam, 'dugme'),
    adim('bekle', g.ozetBasligi, 'baslik', SURE.yedek),
    adim('bas', g.geriYukle, 'dugme'),
  ];
}

/**
 * K-21, ev: okul yedeğiyle kurulan kopyada kilit açılır, yedek klasörü sorulur ve seçilir. Klasör seçilmeden "Yedek al ve
 * bu kopyayı kapat" düğmesi kapalıdır.
 */
export function evKilitKlasorAdimlari(m: Metinler, i: IsMetinleri, parola: string): Adim[] {
  const k = i.klasorKapisi;
  return [
    adim('bekle', m.kilit.baslik, 'baslik', SURE.kilit),
    yaz(m.kilit.parola, parola),
    adim('bas', m.kilit.ac, 'dugme'),
    adim('bekle', m.yedekKlasoru.baslik, 'baslik', SURE.panel),
    adim('bas', k.klasorSec, 'dugme'),
    dosya('dosya-ac', MISAFIR_YEDEK.klasor),
    adim('bekle', k.secilen, 'metin'),
    adim('bas', k.devam, 'dugme'),
    adim('bekle', m.panelBasligi, 'baslik', SURE.panel),
  ];
}

/** K-21, K-23: iki öğrenci de Öğrenciler sayfasında. */
export function ikiOgrenciDenetimAdimlari(i: IsMetinleri): Adim[] {
  return [...ogrenciDenetimAdimlari(i), adim('bekle', i.ogrenci.ikinciTamAd, 'baglanti')];
}

/** K-23: birinci öğrenci var, ikincisi yok (yedeğin alındığı andaki veri). */
export function tekOgrenciDenetimAdimlari(i: IsMetinleri): Adim[] {
  return [...ogrenciDenetimAdimlari(i), adim('yok', i.ogrenci.ikinciTamAd, 'baglanti')];
}

/** K-21, ev: "Yedek al ve bu kopyayı kapat" → "Yedek al ve kapat" → kapatılmış kopyanın ekranı. */
export function kopyaKapatAdimlari(i: IsMetinleri): Adim[] {
  const k = i.kopya;
  return [
    ...yedeklemeSayfasi(i),
    adim('bas', k.dugme, 'dugme', SURE.yedek),
    adim('bekle', k.onayBasligi, 'baslik'),
    adim('bas', k.onayla, 'dugme'),
    adim('bekle', k.kapandi, 'baslik', SURE.yedek),
  ];
}

/** K-21, ev: program yeniden açılınca yalnız kapatılmış kopyanın ekranı gelir; kilit ve panel yoktur. */
export function kopyaKapaliAdimlari(m: Metinler, i: IsMetinleri): Adim[] {
  return [
    adim('bekle', i.kopya.kapandi, 'baslik', SURE.kilit),
    adim('yok', m.kilit.baslik, 'baslik'),
    adim('yok', m.panelBasligi, 'baslik'),
    adim('yok', i.menu.ogrenciler, 'baglanti'),
  ];
}

/** K-21, okul: evden gelen yedek ("Kopya kapatılırken alındı") Ayarlar'dan geri yüklenir. */
export function evYedegiYukleAdimlari(i: IsMetinleri): Adim[] {
  const g = i.geriYukleme;
  return [
    ...ayarlardanGeriYukle(i, g.kopyaKapatNedeni),
    adim('bekle', g.tamam, 'baslik', SURE.geriYukleme),
    adim('bas', g.devam, 'dugme'),
  ];
}

/** K-23: elle alınan yedeğin geri yüklenmesi başlatılır; liste "Geri yükle"ye basınca biter, makineyi koşucu keser. */
export function elleYedekYukleAdimlari(i: IsMetinleri): Adim[] {
  return ayarlardanGeriYukle(i, i.geriYukleme.elleNedeni);
}

/** K-23: geri yüklenen veri açılamadıysa hata ekranından önceki veriye dönülür. */
export function oncekiVeriyeDonAdimlari(i: IsMetinleri): Adim[] {
  const o = i.oncekiVeri;
  return [
    adim('bekle', i.acilisHatasi.baslik, 'baslik', SURE.panel),
    adim('bas', o.dugme, 'dugme'),
    adim('bekle', o.onayBasligi, 'baslik'),
    // Onay penceresi açıkken arkadaki aynı adlı düğme erişilebilirlik ağacında yoktur.
    adim('bas', o.onayla, 'dugme'),
    adim('yok', i.acilisHatasi.baslik, 'baslik', SURE.panel),
  ];
}

/**
 * K-23, kesintiden sonra: kilit açılır ve kilit ekranı kalkar. Kesinti yedek ayarı dosyasını bozduysa kapı aynı sayfada
 * yedek klasörünü sorar (`yedekSorusuAdimlari`), bozmadıysa panele geçer (`panelBekleAdimlari`).
 */
export function kilitAcilirAdimlari(m: Metinler, parola: string): Adim[] {
  return [...kilitPanelAdimlari(m, parola).slice(0, -1), adim('yok', m.kilit.baslik, 'baslik', SURE.panel)];
}

/** K-23: soru geldiyse "Şimdilik geç". Koşucu, ilk adımın "bulunamadi" ile düşmesini "soru gelmedi" sayar. */
export function yedekSorusuAdimlari(m: Metinler): Adim[] {
  return [
    adim('bekle', m.yedekKlasoru.baslik, 'baslik', SURE.yedekSorusu),
    adim('bas', m.yedekKlasoru.simdilikGec, 'dugme'),
  ];
}

/** K-23: soru geçildikten (ya da gelmediği görüldükten) sonra panel. */
export function panelBekleAdimlari(m: Metinler): Adim[] {
  return [adim('bekle', m.panelBasligi, 'baslik', SURE.panel)];
}

/**
 * K-22'de "kilitli" durumunun yokluğu: önce yalnız kilitsizken çizilen öğe beklenir, sonra kilitli başlığın bulunmadığı
 * görülür (yüklenmekte olan sayfada başlık henüz çizilmemiş olabilir).
 */
const kilitsiz = (i: IsMetinleri, ad: string, tur: Tur): Adim[] => [
  adim('bekle', ad, tur, SURE.panel),
  adim('yok', i.saglik.kilitli, 'metin'),
];

/** K-22: öğrencinin sağlık kaydı düzenleme formundan girilir (rıza alanları açar, kendisi hemen kaydedilir). */
export function saglikGirAdimlari(i: IsMetinleri): Adim[] {
  const s = i.saglik;
  return [
    ...ogrenciSayfasi(i),
    ...kilitsiz(i, s.beslenmeNotu, 'metin'),
    adim('bas', s.duzenle, 'dugme'),
    adim('bas', s.riza, 'dugme'),
    adim('bekle', s.rizaVerildi, 'metin'),
    yaz(s.beslenmeNotu, SAGLIK_NOTU),
    adim('bas', s.kaydet, 'dugme'),
    adim('bekle', s.kaydedildi, 'metin'),
  ];
}

/** K-22: girilen kayıt Sağlık sayfasında ve öğrenci sayfasında okunur; gezilen hiçbir yerde kilitli durumu yoktur. */
export function saglikGezAdimlari(i: IsMetinleri): Adim[] {
  const s = i.saglik;
  return [
    adim('git', i.menu.saglik, 'baglanti'),
    ...kilitsiz(i, s.tabloBasligi, 'metin'),
    adim('bekle', SAGLIK_NOTU, 'metin'),
    adim('bas', s.ilacSekmesi, 'metin'),
    ...kilitsiz(i, s.ilacBasligi, 'metin'),
    ...ogrenciSayfasi(i),
    ...kilitsiz(i, SAGLIK_NOTU, 'metin'),
    adim('bas', i.evrak.sekme, 'metin'),
    ...kilitsiz(i, i.evrak.formuHazirla, 'dugme'),
    adim('bas', s.notlarSekmesi, 'metin'),
    ...kilitsiz(i, s.notlarBos, 'metin'),
  ];
}

/** K-24: Ayarlar → güncelleme sayfası → "Denetle". Kendiliğinden denetim ya da indirme sürerken düğme kapalıdır. */
function guncellemeDenetle(i: IsMetinleri): Adim[] {
  return [
    adim('git', i.menu.ayarlar, 'baglanti'),
    adim('git', i.ayar.guncelleme, 'baglanti'),
    adim('bas', i.guncelleme.denetle, 'dugme', SURE.indirme),
  ];
}

/** K-24: yeni sürüm yok. Metin denetimden önce de görünür: denetimin sonucunu koşucu günlükten okur. */
export function guncellemeGuncelAdimlari(i: IsMetinleri): Adim[] {
  return [...guncellemeDenetle(i), adim('bekle', i.guncelleme.guncel, 'metin', SURE.panel)];
}

/** K-24: yeni sürüm iner, "Güncelle ve yeniden başlat" → onay penceresinde aynı adlı düğme → program kapanır. */
export function guncellemeKurAdimlari(i: IsMetinleri): Adim[] {
  const g = i.guncelleme;
  return [
    ...guncellemeDenetle(i),
    adim('bekle', g.hazir, 'metin', SURE.indirme),
    adim('bas', g.guncelle, 'dugme'),
    adim('bekle', g.onayBasligi, 'baslik'),
    adim('bas', g.guncelle, 'dugme'),
  ];
}

// ---- Y8-6 kartı P2: kurucu ve kaldırıcı (K-14 … K-17) ----
// Beklenen metinler kurucunun kendi dosyalarından okunur: lisans sayfası `kurucu/lisans.txt`, kaldırma iletileri
// `kurucu/installer.nsh` içindeki Türkçe `LangString`ler (M2). Düğmeler ve lisans metni adla değil denetim kimliğiyle
// bulunur (kart kararı L-10: düğme adları Windows'un diline bağlıdır).

/**
 * Kart kararı L-10 (düzeltmesiyle): ileti kutusu düğmeleri ve lisans sayfasının kabul düğmesi ile metin kutusu. İki düğmeli
 * kutuda (MB_OKCANCEL) Tamam 1, tek düğmeli kutuda (MB_OK) Tamam 2'dir (lider ölçümü, `GetDlgCtrlID`).
 */
export const KIMLIK = { tamam: '1', tekTamam: '2', iptal: '2', evet: '6', hayir: '7', lisansKabul: '1', lisansMetni: '1000' } as const;

/** K-14 geçme koşulundaki dizgi (kart, "Sanal makine senaryoları"); `lisans.txt`te bulunmazsa üretici düşer. */
export const LISANS_KVKK = "Kişisel Verilerin Korunması Kanunu'ndan";

/** A1: kaldırma iletilerinin `LangString` adları (M2-1 … M2-6). */
export const ILETI_ADLARI = {
  programAcik: 'ilkadimProgramAcik',
  veriSorusu: 'ilkadimVeriSorusu',
  veriOnayi: 'ilkadimVeriOnayi',
  veriKaldi: 'ilkadimVeriKaldi',
  veriSilindi: 'ilkadimVeriSilindi',
  veriSilinemedi: 'ilkadimVeriSilinemedi',
} as const;

export interface KurucuMetinleri {
  lisansIlkSatir: string;
  /** İletinin sabit parçaları: çalışırken dolan değişkenler (klasör yolu) metni parçalara böler. */
  ileti: Record<keyof typeof ILETI_ADLARI, string[]>;
}

/** Türkçe dil kimliği: sayıyla ya da NSIS'in kendi sabitiyle. */
const TURKCE = new Set(['1055', '${LANG_TURKISH}']);

const bosluklariIndir = (metin: string): string => metin.replace(/\s+/g, ' ').trim();

/**
 * NSIS dizgisinin sabit parçaları. `$\n` `$\r` `$\t` boşluk, `$\"` `$\'` `` $\` `` tırnak, `$$` dolar işaretidir;
 * `${AD}` dosyadaki `!define AD` değeriyle yer değiştirir (tanımsızsa değişkendir); `$AD`, `$0`, `$R0` ve `$(AD)` çalışırken
 * dolan değişkendir: metni orada böler. Parçalarda boşluklar teke indirilir; boş parça atılır.
 */
export function nsisParcalari(ham: string, tanimlar: ReadonlyMap<string, string>): string[] {
  const parcalar: string[] = [];
  let simdiki = '';
  const bol = (): void => {
    parcalar.push(simdiki);
    simdiki = '';
  };
  let i = 0;
  while (i < ham.length) {
    const c = ham[i];
    if (c !== '$') {
      simdiki += c;
      i += 1;
      continue;
    }
    const sonraki = ham[i + 1] ?? '';
    if (sonraki === '$') {
      simdiki += '$';
      i += 2;
    } else if (sonraki === '\\') {
      const kacis = ham[i + 2] ?? '';
      simdiki += kacis === 'n' || kacis === 'r' || kacis === 't' ? ' ' : kacis;
      i += 3;
    } else if (sonraki === '{' || sonraki === '(') {
      const kapanis = ham.indexOf(sonraki === '{' ? '}' : ')', i + 2);
      if (kapanis < 0) throw new Error('nsis-dizgi-bozuk');
      const ad = ham.slice(i + 2, kapanis);
      const deger = sonraki === '{' ? tanimlar.get(ad) : undefined;
      if (deger === undefined) bol();
      else simdiki += deger;
      i = kapanis + 1;
    } else {
      const ad = /^[A-Za-z0-9_]+/.exec(ham.slice(i + 1));
      if (ad === null) throw new Error('nsis-dizgi-bozuk');
      bol();
      i += 1 + ad[0].length;
    }
  }
  bol();
  return parcalar.map(bosluklariIndir).filter((p) => p !== '');
}

/** `installer.nsh`teki Türkçe `LangString`in sabit parçaları; ad yoksa (ya da yalnız başka dilde varsa) düşer. */
function langStringParcalari(nsh: string, ad: string, tanimlar: ReadonlyMap<string, string>): string[] {
  for (const satir of nsh.split(/\r?\n/)) {
    const m = /^\s*LangString\s+(\S+)\s+(\S+)\s+(["'`])(.*)\3\s*$/.exec(satir);
    if (m !== null && m[1] === ad && TURKCE.has(m[2])) return nsisParcalari(m[4], tanimlar);
  }
  throw new Error(`langstring-yok ${ad}`);
}

/** Adım kimlikleri kutunun türüne bağlıdır: iki soru Evet / Hayır (MB_YESNO), öbür dört ileti tek düğmeli (MB_OK). */
const SORU_ILETILERI: ReadonlySet<string> = new Set([ILETI_ADLARI.veriSorusu, ILETI_ADLARI.veriOnayi]);

/** `installer.nsh`te iletiyi gösteren `MessageBox` satırının bayrağı beklenen türde değilse ya da satır yoksa düşer. */
function iletiKutusunuDenetle(nsh: string, ad: string): void {
  const beklenen = SORU_ILETILERI.has(ad) ? 'MB_YESNO' : 'MB_OK';
  for (const satir of nsh.split(/\r?\n/)) {
    const m = /^\s*MessageBox\s+(\S+)\s+"\$\(([A-Za-z0-9_]+)\)"/.exec(satir);
    if (m !== null && m[2] === ad && m[1].split('|').includes(beklenen)) return;
  }
  throw new Error(`ileti-dugme ${ad}`);
}

/** Lisans sayfasının ilk satırı ve altı kaldırma iletisinin sabit parçaları (kurucunun kendi dosyalarından). */
export function kurucuMetinleriniOku(oku: KaynakOkuyucu = diskOkuyucu): KurucuMetinleri {
  const lisans = oku(KAYNAK.lisans).replace(/^\uFEFF/, '');
  const lisansIlkSatir = (lisans.split(/\r?\n/)[0] ?? '').trim();
  if (lisansIlkSatir === '') throw new Error('lisans-bos');
  if (!lisans.includes(LISANS_KVKK)) throw new Error('lisans-kvkk-yok');
  const nsh = oku(KAYNAK.kaldirma);
  const tanimlar = new Map<string, string>();
  for (const m of nsh.matchAll(/^\s*!define\s+(\S+)\s+(["'`])(.*)\2\s*$/gm)) tanimlar.set(m[1], m[3]);
  const iletiler = {} as Record<keyof typeof ILETI_ADLARI, string[]>;
  for (const [anahtar, ad] of Object.entries(ILETI_ADLARI)) {
    iletiler[anahtar as keyof typeof ILETI_ADLARI] = langStringParcalari(nsh, ad, tanimlar);
    iletiKutusunuDenetle(nsh, ad);
  }
  return { lisansIlkSatir, ileti: iletiler };
}

/**
 * Ekran görüntüsü (kullanıcı onayı 2026-12-18): sürücü metni doğruladıktan sonra, düğmeye basmadan önce ekranı kaydeder.
 * Yalnız kurucu ve kaldırıcı penceresinin göründüğü adımlara konur; parola ya da kurtarma anahtarı gösterebilen adıma konmaz.
 */
const ileti = (kimlik: string, ekran: string, parcalar?: string[]): Adim =>
  parcalar === undefined
    ? { islem: 'ileti', ad: kimlik, ekran, sureSn: SURE.ileti }
    : { islem: 'ileti', ad: kimlik, parcalar, ekran, sureSn: SURE.ileti };

/** M2 iletisinin görüntü adı `LangString` anahtarından: `ilkadimVeriKaldi` → `veri-kaldi`. */
const ekranAdi = (anahtar: keyof typeof ILETI_ADLARI): string =>
  ILETI_ADLARI[anahtar].replace(/^ilkadim/, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

const m2 = (kimlik: string, k: KurucuMetinleri, anahtar: keyof typeof ILETI_ADLARI): Adim => ileti(kimlik, ekranAdi(anahtar), k.ileti[anahtar]);

/** Kurucu şablonunun kendi kaldırma sorusu (Tamam / İptal): metni electron-builder'ındır, denetlenmez. */
const sablonSorusu = (): Adim => ileti(KIMLIK.tamam, 'sablon-sorusu');

/** K-14: lisans sayfasının metni okunur (ilk satır ve KVKK dizgisi), kabul düğmesine basılır. */
export function lisansAdimlari(k: KurucuMetinleri): Adim[] {
  return [
    { islem: 'metin-oku', ad: KIMLIK.lisansMetni, parcalar: [k.lisansIlkSatir, LISANS_KVKK], ekran: 'lisans', sureSn: SURE.kurucu },
    { islem: 'kimlik-bas', ad: KIMLIK.lisansKabul, sureSn: SURE.adim },
  ];
}

/** K-15, program açıkken: şablon sorusu → M2-1. */
export function kaldirAcikAdimlari(k: KurucuMetinleri): Adim[] {
  return [sablonSorusu(), m2(KIMLIK.tekTamam, k, 'programAcik')];
}

/** K-15: şablon sorusu → M2-2 Hayır → M2-4. */
export function kaldirVeriKalsinAdimlari(k: KurucuMetinleri): Adim[] {
  return [sablonSorusu(), m2(KIMLIK.hayir, k, 'veriSorusu'), m2(KIMLIK.tekTamam, k, 'veriKaldi')];
}

/** K-16: şablon sorusu → M2-2 Evet → M2-3 Evet → M2-5. */
export function kaldirVeriSilAdimlari(k: KurucuMetinleri): Adim[] {
  return [sablonSorusu(), m2(KIMLIK.evet, k, 'veriSorusu'), m2(KIMLIK.evet, k, 'veriOnayi'), m2(KIMLIK.tekTamam, k, 'veriSilindi')];
}

/** K-16 ek tur: şablon sorusu → M2-2 Evet → M2-3 Hayır → M2-4. */
export function kaldirVazgecAdimlari(k: KurucuMetinleri): Adim[] {
  return [sablonSorusu(), m2(KIMLIK.evet, k, 'veriSorusu'), m2(KIMLIK.hayir, k, 'veriOnayi'), m2(KIMLIK.tekTamam, k, 'veriKaldi')];
}

// ---- Parola ve çıktı ----

const HARFLER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** 20 karakterlik rastgele uygulama parolası (yalnız harf ve rakam: JSON'da ve PowerShell'de kaçış gerektirmez). */
export function rastgeleParola(): string {
  let parola = '';
  while (parola.length < 20) {
    const bayt = crypto.randomBytes(1)[0];
    // 248 = 62 * 4: sapmasız örnekleme
    if (bayt < 248) parola += HARFLER[bayt % 62];
  }
  return parola;
}

/** Adımın günlük satırı: `deger` hiçbir zaman yazılmaz (A6). */
export function adimSatiri(a: Adim): string {
  return JSON.stringify(a.deger === undefined ? a : { ...a, deger: '***' });
}

// ---- Girdi dosyaları (tests/e2e/yardimci içindeki küçük PNG / PDF yaklaşımı) ----

function pngParcasi(tur: string, veri: Buffer): Buffer {
  const uzunluk = Buffer.alloc(4);
  uzunluk.writeUInt32BE(veri.length);
  const turVeri = Buffer.concat([Buffer.from(tur, 'ascii'), veri]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(turVeri));
  return Buffer.concat([uzunluk, turVeri, crc]);
}

/** Tek renkli 40 x 40, 8 bit RGB PNG. */
export function fotoUret(): Buffer {
  const kenar = 40;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(kenar, 0);
  ihdr.writeUInt32BE(kenar, 4);
  ihdr[8] = 8; // bit derinliği
  ihdr[9] = 2; // RGB
  const satir = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: kenar }, () => [40, 120, 200]).flat())]);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngParcasi('IHDR', ihdr),
    pngParcasi('IDAT', zlib.deflateSync(Buffer.concat(Array.from({ length: kenar }, () => satir)))),
    pngParcasi('IEND', Buffer.alloc(0)),
  ]);
}

/** En küçük geçerli PDF (tek boş sayfa). */
export function evrakUret(): Buffer {
  const nesneler = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>',
  ];
  let govde = '%PDF-1.4\n';
  const konumlar: number[] = [];
  nesneler.forEach((n, i) => {
    konumlar.push(govde.length);
    govde += `${i + 1} 0 obj\n${n}\nendobj\n`;
  });
  const xref = govde.length;
  govde += `xref\n0 ${nesneler.length + 1}\n0000000000 65535 f \n`;
  for (const k of konumlar) govde += `${String(k).padStart(10, '0')} 00000 n \n`;
  govde += `trailer\n<< /Size ${nesneler.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(govde, 'latin1');
}

/**
 * Adım dosyalarını ve girdi dosyalarını klasöre yazar; özet satırını döndürür. Parola dışarıdan verilmezse rastgele
 * üretilir; şerit nedeni verilmezse sanal makinenin nedeni (`etkin-degil`) kullanılır. Adımlardaki dosya yolları
 * verilmezse misafirin klasörleridir (`MISAFIR_KLASORLERI`). `hedefSurum`: K-24'te beklenen yeni sürüm.
 */
export function uret(
  klasor: string,
  secenek: {
    parola?: string;
    oku?: KaynakOkuyucu;
    seritNedeni?: SeritNedeni;
    klasorler?: IsKlasorleri;
    bugun?: Date;
    hedefSurum?: string;
  } = {},
): string {
  const m = metinleriOku(secenek.oku);
  const i = isMetinleriniOku(secenek.oku, secenek.bugun, secenek.hedefSurum);
  const kurucu = kurucuMetinleriniOku(secenek.oku);
  const k = secenek.klasorler ?? MISAFIR_KLASORLERI;
  const parola = secenek.parola ?? rastgeleParola();
  const neden = secenek.seritNedeni ?? 'etkin-degil';
  const listeler: Record<keyof typeof ADIM_DOSYALARI, Adim[]> = {
    ilkAcilis: ilkAcilisAdimlari(m, parola),
    tur: turAdimlari(m, neden),
    kilitAc: kilitAcmaAdimlari(m, parola, neden),
    kilitAcYerinde: yerindeKilitAcmaAdimlari(m, parola, neden),
    kilitPanel: kilitPanelAdimlari(m, parola),
    panelDenetim: panelDenetimAdimlari(m, neden),
    kapat: kapatmaAdimlari(),
    parolaBekle: parolaBekleAdimlari(m),
    ogrenciKur: ogrenciKurAdimlari(i),
    dosyaYukle: dosyaYukleAdimlari(i, k),
    dosyaAc: dosyaAcAdimlari(i),
    pdfUret: pdfUretAdimlari(i),
    pdfKaydet: pdfKaydetAdimlari(i, k),
    dosyaSil: dosyaSilAdimlari(i),
    tanilama: tanilamaAdimlari(i, k),
    saklamaKur: saklamaKurAdimlari(i),
    imhaOnay: imhaOnayAdimlari(i),
    kuraKur: kuraKurAdimlari(i),
    sahneAc: sahneAcAdimlari(i),
    torenCevrimici: torenCevrimiciAdimlari(i),
    torenCevrimdisi: torenCevrimdisiAdimlari(i),
    torenSalon: torenSalonAdimlari(i),
    tutanak: tutanakAdimlari(i, k),
    ogrenciDenetim: ogrenciDenetimAdimlari(i),
    hataEkrani: hataEkraniAdimlari(i),
    hataTanilama: hataTanilamaAdimlari(i, k),
    geriYukle: geriYukleAdimlari(i),
    yedekAl: yedekAlAdimlari(i),
    elimdeYedek: elimdeYedekAdimlari(m, i),
    elimdeYedekKur: elimdeYedekKurAdimlari(i, parola),
    elimdeYedekKilit: elimdeYedekKilitAdimlari(m, parola),
    evKilitKlasor: evKilitKlasorAdimlari(m, i, parola),
    ikinciOgrenciKur: ogrenciKurAdimlari(i, IKINCI_OGRENCI),
    ikiOgrenciDenetim: ikiOgrenciDenetimAdimlari(i),
    tekOgrenciDenetim: tekOgrenciDenetimAdimlari(i),
    kopyaKapat: kopyaKapatAdimlari(i),
    kopyaKapali: kopyaKapaliAdimlari(m, i),
    evYedegiYukle: evYedegiYukleAdimlari(i),
    saglikGir: saglikGirAdimlari(i),
    saglikGez: saglikGezAdimlari(i),
    elleYedekYukle: elleYedekYukleAdimlari(i),
    oncekiVeriyeDon: oncekiVeriyeDonAdimlari(i),
    kilitAcilir: kilitAcilirAdimlari(m, parola),
    yedekSorusu: yedekSorusuAdimlari(m),
    panelBekle: panelBekleAdimlari(m),
    guncellemeGuncel: guncellemeGuncelAdimlari(i),
    guncellemeKur: guncellemeKurAdimlari(i),
    lisans: lisansAdimlari(kurucu),
    kaldirAcik: kaldirAcikAdimlari(kurucu),
    kaldirVeriKalsin: kaldirVeriKalsinAdimlari(kurucu),
    kaldirVeriSil: kaldirVeriSilAdimlari(kurucu),
    kaldirVazgec: kaldirVazgecAdimlari(kurucu),
  };
  fs.mkdirSync(klasor, { recursive: true });
  for (const [anahtar, dosya] of Object.entries(ADIM_DOSYALARI)) {
    const liste = listeler[anahtar as keyof typeof ADIM_DOSYALARI];
    fs.writeFileSync(path.join(klasor, dosya), `${JSON.stringify(liste, null, 2)}\n`, 'utf8');
    console.log(`adim-uret: ${dosya} adim=${liste.length}`);
  }
  fs.writeFileSync(path.join(klasor, GIRDI_DOSYALARI.evrak), evrakUret());
  fs.writeFileSync(path.join(klasor, GIRDI_DOSYALARI.foto), fotoUret());
  return `ADIM_OK dosya=${Object.keys(ADIM_DOSYALARI).length}`;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const klasor = process.argv[2];
  if (klasor === undefined || klasor === '') {
    console.log('ADIM_HATA cikis-klasoru-yok');
    process.exit(1);
  }
  try {
    console.log(uret(path.resolve(klasor), { hedefSurum: process.argv[3] }));
  } catch (hata) {
    console.log(`ADIM_HATA ${hata instanceof Error ? hata.message : 'bilinmeyen'}`);
    process.exit(1);
  }
}
