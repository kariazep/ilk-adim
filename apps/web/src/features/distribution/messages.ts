// features/distribution/messages.ts — G66 Dalga B (Sonnet-B; spec §4). Şube
// dağıtımı sihirbazının (/branches, features/distribution/) TÜM ekran
// metinleri burada (§10.7: arayüz metni koda gömülmez). Bu görevde ekranlar
// YOK (Dalga C); yalnız o ekranların ve api.ts'in tüketeceği sözlük +
// hata eşleyici üretiliyor (classes/messages.ts İLE AYNI kalıp).

export const DISTRIBUTION_METIN = {
  baslik: 'Şube Dağıtımı',
  // G93-D-2 Görev 3 — /branches PageContainer description'ı (Dalga E'de
  // bağlanır; bu koşuda route dosyasına DOKUNULMAZ).
  aciklama: 'Öğrencilerin sınıflara dengeli dağıtımı için öneri ve uygulama.',
  adimlar: {
    kapsam: 'Kapsam ve kurallar',
    oneri: 'Öneri',
    sonuc: 'Sonuç',
  },
  // K3 (spec §1) — iki mod: mevcut atamalar sabit kalır / seçili sınıflar
  // yeniden dengelenir (mevcut atamalar DEĞİŞEBİLİR — bu yüzden uyarı).
  mod: {
    sinifsizlar: 'Yalnız sınıfsızlar',
    yenidenDengele: 'Seçili sınıfları yeniden dengele',
  },
  yenidenDengeleUyarisi:
    'Bu modda seçtiğiniz sınıflardaki öğrencilerin sınıfı da değişebilir.',
  // K4 (spec §1) — aç/kapa kural anahtarları + özel eğitim tavanı sayısal alanı.
  kural: {
    cinsiyet: 'Cinsiyet dengesi',
    yas: 'Yaş dengesi',
    kardes: 'Kardeşler aynı sınıfta',
    ozelEgitimTavan: {
      etiket: 'Sınıf başına en çok özel eğitim öğrencisi',
      placeholder: 'Sınır yok',
    },
  },
  // G66 Dalga C (Sonnet-A) — adım 1'in (kapsam ve kurallar) ekran metinleri:
  // eğitim yılı/kampüs seçimi, sınıf çoklu seçimi özeti, kural başlığı.
  kapsam: {
    yilEtiket: 'Eğitim yılı',
    kampusEtiket: 'Kampüs',
    kampusTumu: 'Tüm kampüsler',
    modBaslik: 'Dağıtım modu',
    siniflarBaslik: 'Dağıtıma girecek sınıflar',
    siniflarBos: 'Bu eğitim yılında sınıf bulunamadı.',
    sinifSecimGerekli: 'Öneri üretmek için en az bir sınıf seçin.',
    kurallarBaslik: 'Dengeleme kuralları',
    // classes/messages.ts formatDoluluk'a benzer ("X / Y"; kapasite yoksa
    // yalnız sayı) + yaş grubu eki — sınıf çoklu seçimindeki her satırın özeti.
    sinifOzet: (mevcut: number, kapasite: number | null, yasGrubu: string | null): string => {
      const doluluk = kapasite == null ? `${mevcut}` : `${mevcut} / ${kapasite}`;
      return yasGrubu ? `${doluluk} · ${yasGrubu}` : doluluk;
    },
  },
  // DagitimCocuk.cinsiyet (`Cinsiyet` — female/male/unspecified/null)
  // eşlemesi; satır görünümünde ve sınıf kartı özetinde kullanılır.
  cinsiyet: {
    female: 'Kız',
    male: 'Erkek',
    unspecified: 'Belirtilmemiş',
  },
  sinifKarti: {
    // classes/messages.ts formatDoluluk İLE AYNI biçim ("X / Y"; kapasite
    // yoksa yalnız sayı) — burada ayrı bir fonksiyon (feature'lar birbirinin
    // messages.ts'ini ithal etmez, features/classes/messages.ts formatDoluluk'un
    // yaprak-bağımsız eşdeğeri).
    doluluk: (mevcut: number, kapasite: number | null): string =>
      kapasite == null ? `${mevcut}` : `${mevcut} / ${kapasite}`,
    kiz: 'Kız',
    erkek: 'Erkek',
    kova: 'Yaş dağılımı',
    ozelEgitim: 'Özel eğitim',
    // Kova rozeti metni (accent pill — kategori/kimlik etiketi, SEMANTIC
    // tone ALMAZ; bkz. components/sinif-karti.tsx).
    kovaOgesi: (kova: string, sayi: number): string => `${kova}: ${sayi}`,
  },
  satir: {
    yas: 'Yaş',
    kardesRozeti: 'Kardeş',
    ozelEgitimRozeti: 'Özel eğitim',
    tasiSeciciEtiket: 'Sınıf',
    adSoyad: 'Ad Soyad',
    cinsiyetEtiket: 'Cinsiyet',
    // Elle taşıma Select'inin "sınıfsız" seçeneği (sentinel değer →
    // onTasi(childId, null); sinif-karti.tsx SENTINEL_SINIFSIZ AYNEN —
    // Radix Select value="" KABUL ETMEZ, düzeltme turu 1).
    sinifsiz: 'Sınıfsız',
  },
  // K2 (spec §1) — kapasite/yaş grubu SERT; elle taşımada ihlal eden
  // seçenek `disabled` + bu sebep metni (YerlesemeSebebi'nin `tasimaUygunMu`
  // alt kümesi: yalnız kapasite/yas_grubu — kardeş burada YOK, spec §2 madde 3).
  tasimaEngeli: {
    kapasite: 'Bu sınıfta yer yok.',
    yas_grubu: 'Bu sınıfın yaş grubuna uymuyor.',
  },
  // Öneri algoritmasının (dagitimOner) yerleştiremediği öğrenciler — üç sebep
  // (YerlesemeSebebi birebir, spec §2 madde 3).
  yerlesemedi: {
    baslik: 'Yerleşemedi',
    kapasite: 'Hiçbir sınıfta yer yok.',
    yas_grubu: 'Yaş grubuna uyan sınıfta yer yok.',
    kardes: 'Kardeşiyle birlikte sığdığı sınıf yok.',
    // Elle yerleştirme Select'i TÜM hedefler için kilitliyse (uygun hedef
    // yoksa) Select disabled olur + bu metin yanında gösterilir.
    uygunSinifYok: 'Uygun sınıf yok',
    // Elle yerleştirme Select'inin yer tutucu metni — bu Select hiçbir
    // zaman `value` almaz (aksiyon seçicidir: seçim yapılınca öğrenci
    // yerleşir ve satır listeden düşer), bu yüzden `SelectValue`'ya
    // `placeholder` verilmezse tetikleyici boş görünür (Radix
    // shouldShowPlaceholder(undefined) === true → children boş kalır).
    secPlaceholder: 'Sınıf seç',
  },
  taslakListesi: {
    baslik: 'Son taslaklar',
    bos: 'Henüz kaydedilmiş taslak yok.',
    ac: 'Aç',
    guncellendi: (tarih: string): string => `Son güncelleme: ${tarih}`,
    // G66 Dalga D-1 (T-5) — uygulanmış (status='applied') taslak satırında
    // rozet + düğme metni; açılınca KOPYA olarak açılır (taslakAc, use-dagitim.ts).
    uygulandi: 'Uygulandı',
    kopyaOlarakAc: 'Kopya olarak aç',
    // Kopya başlığı eki — taslakAc başlığa BİTİŞİK ekler (boşluk BURADA).
    kopyaEki: ' (kopya)',
    // Karşılaştırma seçimi (en çok 2 taslak) — `taslak-listesi.tsx` Checkbox
    // erişilebilir adı + "Karşılaştır" eylem düğmesi.
    karsilastirSec: 'Karşılaştırmak için seç',
    karsilastir: 'Karşılaştır',
    karsilastirSinir: 'En çok iki taslak seçebilirsiniz.',
  },
  // G88 Dalga C (Sonnet-B; görev kartı ADIM 4/5) — `taslak-karsilastir-
  // dialog.tsx`in TÜM ekran metinleri (§10.7: arayüzde görünen metin koda
  // gömülmez). `ozetTasinan` vb. fonksiyonlar sayaç değerini gömer.
  karsilastir: {
    baslik: 'Taslakları karşılaştır',
    ozetAyni: (n: number): string => `Aynı: ${n}`,
    ozetTasinan: (n: number): string => `Taşınan: ${n}`,
    ozetYalnizA: (n: number): string => `Yalnız A taslağında: ${n}`,
    ozetYalnizB: (n: number): string => `Yalnız B taslağında: ${n}`,
    tabloCocuk: 'Çocuk',
    tabloA: 'A taslağı',
    tabloB: 'B taslağı',
    bos: 'İki taslak arasında fark yok.',
    kapat: 'Kapat',
  },
  // Adım 2 eylem çubuğundaki taslak başlığı `Input`'u (oneri-adimi.tsx).
  taslakAlani: {
    etiket: 'Taslak adı',
    placeholder: 'Örn. 2026-2027 ilk dağıtım',
    // G66 Dalga D-1 (T-1) — taslagiKaydet başarısında toast.success metni.
    kaydedildi: 'Taslak kaydedildi.',
  },
  // G66 Dalga D-1 (T-2) — adım 2'den adım 1'e (kapsam) dönüş onayı; yalnız
  // `kirli` (kaydedilmemiş elle taşıma) varken gösterilir (oneri-adimi.tsx).
  kapsamaDonOnay: {
    baslik: 'Kapsama dönülsün mü?',
    aciklama: 'Elle yaptığınız kaydedilmemiş taşımalar kaybolur.',
    onayla: 'Dön',
  },
  uygulaOnay: {
    baslik: 'Dağıtım uygulansın mı?',
    aciklama: (yerlesecek: number, degisecek: number): string =>
      `${yerlesecek} öğrenci yerleşecek, ${degisecek} öğrencinin sınıfı değişecek.`,
    onayla: 'Uygula',
  },
  sonuc: (yerlesen: number, degisen: number): string =>
    `${yerlesen} öğrenci yerleşti, ${degisen} öğrencinin sınıfı değişti.`,
  // RPC'lerin (get_distribution_roster/save_distribution/apply_distribution)
  // fırlattığı 5 kod (spec §3 AYNEN) + ortak eşleyicinin genel yedek metni.
  hatalar: {
    kapasite_asimi: 'Bir sınıfın kapasitesi aşılıyor. Öneriyi yeniden üretin ya da elle düzeltin.',
    yas_grubu_uyumsuz: 'Bir öğrenci sınıfın yaş grubuna uymuyor. Öneriyi yeniden üretin ya da elle düzeltin.',
    gecersiz_durum: 'Bu taslak artık geçerli değil (uygulanmış olabilir).',
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    bilinmeyen: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
  },
  // Roster/taslak sorgusu `isError` olduğunda gösterilecek genel durum
  // metni (Dalga C bu grubu KULLANMAZ — sihirbaz kabuğu Sonnet-B'nin işi,
  // ileriki dalga için ayrılmıştır; görev kartı notu AYNEN).
  hataDurumu: {
    baslik: 'Bilgiler yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
  },
  bosDurum: {
    baslik: 'Dağıtılacak sınıf yok',
    aciklama: "Önce Sınıflar sayfasından en az bir sınıf ekleyin.",
  },
  dugmeler: {
    oneriUret: 'Öneri üret',
    yenidenUret: 'Yeniden üret',
    taslagiKaydet: 'Taslağı kaydet',
    uygula: 'Uygula',
    listeyeDon: 'Öğrenci listesine dön',
    yeniDagitim: 'Yeni dağıtım',
    // G66 Dalga D-1 (T-2) — adım 2'den adım 1'e (kapsam) dönüş düğmesi.
    kapsamaDon: 'Kapsama dön',
  },
  // G78 K3 (rapor 67 #4) — taslak açılıp KAYITLI tohumla otomatik öneri
  // yeniden üretildiğinde, üretilen sonuç kaydedilenden FARKLIYSA
  // (`oneri-adimi.tsx`'te UyariKutusu ile) gösterilen uyarı.
  oneri: {
    kayitliSonuctanFarkli: {
      baslik: 'Kadro değişmiş',
      aciklama: 'Yeniden üretilen sonuç kayıtlı taslaktan farklı. Kaydetmeden önce yerleşimi gözden geçirin.',
    },
  },
} as const;

// RPC hata kodu → metin eşlemesi (classes/messages.ts mapClassError
// kalıbı AYNEN: `Record<string, string>` + `error.message in KAYIT`, DEĞİL
// `.includes()` zinciri). DISTRIBUTION_METIN.hatalar İLE metni PAYLAŞIR
// (kopya YAZILMAZ) ama AYRI bir sabit olarak yaşar — DISTRIBUTION_METIN
// `as const` olduğundan alt nesnesi genel bir index imzası taşımaz;
// `error.message in obj` sonrası `obj[error.message]` indekslemesi için
// `Record<string, string>` (index imzalı) tip GEREKİR.
const DISTRIBUTION_HATA_MESAJLARI: Record<string, string> = {
  kapasite_asimi: DISTRIBUTION_METIN.hatalar.kapasite_asimi,
  yas_grubu_uyumsuz: DISTRIBUTION_METIN.hatalar.yas_grubu_uyumsuz,
  gecersiz_durum: DISTRIBUTION_METIN.hatalar.gecersiz_durum,
  yetkisiz: DISTRIBUTION_METIN.hatalar.yetkisiz,
  gecersiz_girdi: DISTRIBUTION_METIN.hatalar.gecersiz_girdi,
};

export function mapDistributionError(error: unknown): string {
  if (error instanceof Error && error.message in DISTRIBUTION_HATA_MESAJLARI) {
    return DISTRIBUTION_HATA_MESAJLARI[error.message];
  }
  return DISTRIBUTION_METIN.hatalar.bilinmeyen;
}
