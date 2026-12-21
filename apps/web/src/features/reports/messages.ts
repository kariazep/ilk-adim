// features/reports/messages.ts
// §10.7: kullanıcıya görünen tüm metinler burada, JSX'e gömülmez.
// Günlük rapor yazma sayfası (Görev 6, `/reports/new`), görüntüleme ekranı
// (Görev 7, `/reports/:childId/:date`) ve çocuk detayındaki "Günlük Raporlar"
// sekmesinin (Görev 8) tükettiği sözlük — bu görevde (Görev 5) ekranlar YOK,
// ATTENDANCE_METIN/CHILDREN_METIN'in kendi Görev 4'lerinde ekransız
// üretilmesiyle AYNI kalıp.
import type { BadgeTone } from '../../components/ui/badge';
import type { Mood, MealKey, MealLevel } from '@shared/reports';

// hata.genel / hatalar.bilinmeyen İKİ AYRI yerde AYNI metni gösterir — tek
// doğru kaynak (attendance/messages.ts'teki HATA_GENEL kalıbının AYNISI: bir
// obje literalinin İÇİNDEKİ iki alan birbirine doğrudan referans veremediği
// için ortak metin önce modül-seviyesi bir sabitte tutulur).
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

export const REPORTS_METIN = {
  // /reports/new (Görev 6) sayfa başlığı — teknik-mimari.md §11.2 #14
  // ("Günlük rapor yazma").
  baslik: 'Günlük Rapor',
  // G93-D-1 Görev A1 — /reports/new PageContainer description'ı (Dalga E'de
  // bağlanır; bu koşuda route dosyasına DOKUNULMAZ).
  aciklama: 'Sınıf için günlük rapor; taslak ya da hazır olarak kaydedilir.',
  // Sınıf seçili rapor formunun kontrol şeridi — attendance/messages.ts'teki
  // ATTENDANCE_METIN.kontroller İLE AYNI kalıp (Select etiketi/tetik
  // erişilebilir adı + DatePicker'ın Label'ı).
  kontroller: {
    sinif: 'Sınıf',
    sinifSecEtiket: 'Sınıf seç',
    tarih: 'Tarih',
  },
  // teknik-mimari.md §11.2 #14: "'Bu değerleri tüm sınıfa uygula' ZORUNLU
  // özellik" — sınıftaki tek bir çocuğa girilen ruh hali/öğün/uyku/vb.
  // değerlerini sınıftaki TÜM çocuklara kopyalayan toplu aksiyon
  // (attendance/messages.ts'teki tumunuGeldi'nin toplu-aksiyon kalıbının
  // AYNISI, ama o TEK bir alanı (status) değiştirirken bu TÜM alanları
  // kopyalar).
  uygula: 'Bu Değerleri Tüm Sınıfa Uygula',
  // save_daily_reports RPC'sinin `publish` bayrağına karşılık gelen İKİ
  // kaydetme aksiyonu — RPC'nin "yayın tek yönlü, taslağa geri dönüş yok"
  // kuralıyla (Görev 2 SQL yorumu) tutarlı: taslak olarak kaydetmek HER ZAMAN
  // mümkün, yayınlamak ise geri alınamaz bir ileri adım.
  aksiyonlar: {
    // "Taslak Kaydet" HER ZAMAN mümkün; "Hazır Olarak Kaydet" RPC'nin
    // tek-yönlü kuralına (taslağa geri dönüş yok) bağlıdır. Y4-5a: "Yayınla"
    // dili "Taslak / Hazır" oldu (anahtar adı ve `publish` bayrağı aynen).
    taslakKaydet: 'Taslak Kaydet',
    yayinla: 'Hazır Olarak Kaydet',
  },
  // Rapor satırının/görüntüleme ekranının taslak-veya-yayın durumunu gösteren
  // Badge metni — ReportSheetRow.publishedAt (null → taslak) üzerinden
  // türetilir. Tone karşılığı REPORT_DURUM_TONE'da (aşağıda).
  rozet: {
    taslak: 'Taslak',
    yayinlandi: 'Hazır',
  },
  // Rapor formunun/görüntüleme ekranının alan etiketleri — teknik-mimari.md
  // §11.2 #14 sırasıyla: ruh hali · öğünler · uyku · tuvalet · etkinlik ·
  // (öğretmen) not · fotoğraf. MoodPicker (Global Kısıtlar HAZIR bileşeni)
  // kendi `Mood` etiketlerini (OPTIONS dizisi) dosya-yerel hardcoded tutar —
  // BURADAN OKUMAZ (ui/ katmanı feature'dan import EDEMEZ); bu alt sözlük bu
  // ekranların (form + görüntüleme) MoodPicker'ın DIŞINDA gösterdiği metin/
  // emoji içindir — ruhHaliEmoji'deki not (aşağıda) doğru kaynak: mood-picker.
  // tsx'teki OPTIONS değişirse burası ELLE senkron edilmeli.
  alanlar: {
    ruhHali: 'Ruh Hali',
    ruhHaliSecenekleri: {
      happy: 'Mutlu',
      normal: 'Normal',
      sad: 'Üzgün',
      sick: 'Hasta',
    } satisfies Record<Mood, string>,
    // Görüntüleme ekranının (Görev 8, `/reports/:childId/:date`) + çocuk
    // detayındaki "Günlük Raporlar" sekmesinin mood emoji'si —
    // `components/ui/mood-picker.tsx`'in OPTIONS dizisindeki emoji'lerle
    // AYNEN eşleşmeli (task-8-brief context notu: "MoodPicker hardcoded —
    // görüntüleme ekranında AYNI etiketleri kullan"). MoodPicker kendi
    // emoji'sini export ETMİYOR (bileşene DOKUNULMADI) — bu yüzden tek
    // görüntüleme kaynağı burada AYRICA tutulur; mood-picker.tsx'teki OPTIONS
    // değişirse burası da ELLE güncellenmeli.
    ruhHaliEmoji: {
      happy: '😊',
      normal: '🙂',
      sad: '😢',
      sick: '🤒',
    } satisfies Record<Mood, string>,
    ogunler: {
      baslik: 'Öğünler',
      etiketler: {
        breakfast: 'Kahvaltı',
        lunch: 'Öğle Yemeği',
        snack: 'İkindi Kahvaltısı',
      } satisfies Record<MealKey, string>,
      seviyeler: {
        all: 'Hepsini yedi',
        some: 'Biraz yedi',
        none: 'Yemedi',
      } satisfies Record<MealLevel, string>,
      // Görev 7 brief §2: "'—' boş seçenek" — mealsSchema'nın opsiyonel
      // (anahtar hiç yok) durumuna karşılık gelen Select seçeneği. `seviyeler`
      // (kapalı MealLevel union'ı) İÇİNE KONMAZ — bu bir MealLevel DEĞİL, "hiç
      // seçim yok" sentinel'inin GÖRÜNEN metni (routes/reports/new.tsx'teki
      // MEAL_BOS sentinel'iyle eşlenir).
      secilmedi: '—',
    },
    uyku: {
      baslik: 'Uyku',
      baslangic: 'Uyku Başlangıcı',
      bitis: 'Uyku Bitişi',
    },
    tuvalet: {
      baslik: 'Tuvalet',
      sayi: 'Tuvalet Sayısı',
      not: 'Tuvalet Notu',
    },
    etkinlik: 'Etkinlik',
    ogretmenNotu: 'Öğretmen Notu',
    fotograflar: 'Fotoğraflar',
  },
  // Görev 7 (/reports/new) kart-başına foto bölümü — children/messages.ts'teki
  // CHILDREN_METIN.foto İLE AYNI kalıp (ekle/kaldır/limit), ama BURADA çoklu
  // fotoğraf (≤3) olduğundan "yukle" tekil DEĞİL "ekle" (yeni bir tanesini
  // dizinin sonuna ekler) — tekil "değiştir" semantiği YOK.
  foto: {
    ekle: 'Fotoğraf Ekle',
    kaldir: 'Kaldır',
    maksimum: 'En fazla 3 fotoğraf eklenebilir.',
    // G15 metin envanteri §3.1 — rapor fotoğrafı henüz yüklenmemişken/
    // signed URL gelmeden avatar'ın gösterdiği yedek harf; report-photos.tsx
    // (form) VE routes/reports/view.tsx (görüntüleme) AYNI anahtarı paylaşır.
    yukleniyorYedek: '?',
  },
  // Rapor formu ekranının (Görev 6) 4-durum kalıbındaki "boş" durumları —
  // attendance/messages.ts'teki (A9 incelemesi SONRASI, Aşama 10 Görev 1
  // devri) ATTENDANCE_METIN.bos İLE AYNI ÜÇLÜ ayrım: sinifAtanmamis (sınıf
  // sorgusu BOŞ — okulda hiç sınıf yok) sinifYok'tan
  // (sınıf listesi DOLU ama henüz SEÇİLMEDİ) AYRI — Görev 7 brief'i "kontrol
  // şeridi kalıbı AYNEN" dediğinden bu ayrım da AYNEN taşınır.
  bos: {
    sinifAtanmamis: {
      baslik: 'Henüz sınıf yok',
      aciklama: 'Rapor yazabilmek için önce Sınıflar sayfasından bir sınıf ekleyin.',
    },
    sinifYok: {
      baslik: 'Sınıf seçilmedi',
      aciklama: 'Rapor yazmak için önce bir sınıf seçin.',
    },
    cocukYok: {
      baslik: 'Bu sınıfta öğrenci yok',
      aciklama: 'Rapor yazılacak aktif öğrenci bulunmuyor.',
    },
  },
  basari: {
    fotoYuklendi: 'Fotoğraf yüklendi.',
    // teknik-mimari.md §11.2 #14 "Bu Değerleri Tüm Sınıfa Uygula" toast'ı —
    // brief AYNEN: kopyalama YALNIZ istemci state'idir (kaydetmez), bu yüzden
    // toast kullanıcıyı KAYDETMEYE hatırlatır.
    uygulandi: 'Değerler tüm sınıfa uygulandı — kaydetmeyi unutmayın',
  },
  // `/reports/:childId/:date` görüntüleme ekranının (Görev 7) metinleri —
  // §11.2 #15 ("Günlük rapor görüntüleme").
  gorutuleme: {
    baslik: 'Günlük Rapor',
    taslakUyarisi: 'Bu rapor henüz taslak.',
    bos: {
      baslik: 'Bu tarihte rapor yok',
      aciklama: 'Seçilen gün için günlük rapor bulunmuyor.',
    },
    // G30 Faz 4a BÖLÜM B — Opus kararı: rapor ARŞİVİ yeni bir rota AÇMADAN
    // bu görüntüleme ekranının İÇİNE eklenir ("aynı çocuğun diğer tarihleri"
    // listesi). Veri KAYNAĞI mevcut fetchChildReportList (features/reports/
    // api.ts, çocuk detayının "Günlük Raporlar" sekmesiyle AYNI sorgu/
    // queryKey — reportKeys.childList, cache PAYLAŞILIR) — yeni API/izin YOK.
    arsiv: {
      baslik: 'Diğer Tarihler',
      bos: {
        baslik: 'Başka günlük rapor yok',
        aciklama: 'Bu öğrenci için son 30 gün içinde başka günlük rapor bulunmuyor.',
      },
    },
    // Y4-5b (F1, F4) — günlük raporun çıktısı: "Yazdır / PDF" ve "Metni kopyala".
    // Düğme adları ve kopyalama iletisi öbür çıktılarla birebir aynı (F1).
    cikti: {
      yazdirButon: 'Yazdır / PDF',
      kopyalaButon: 'Metni kopyala',
      kopyalandi: 'Metin panoya kopyalandı.',
      kopyalanamadi: 'Metin kopyalanamadı. Lütfen tekrar deneyin.',
      belgeAdi: 'Günlük Rapor',
      cocuk: 'Öğrenci',
      sinif: 'Sınıf',
      tarih: 'Tarih',
    },
  },
  // Çocuk detayındaki "Günlük Raporlar" sekmesi (Görev 8, §11.2 #9 sekme
  // sırası: genel · veliler · devam · günlük raporlar · notlar) —
  // fetchChildReportList'in "son 30 GÜN" penceresiyle (kayıt limiti DEĞİL)
  // TUTARLI boş metin; attendance/messages.ts'teki devam.bos'un AYNI
  // gerekçesi (30 günden eski kaydı olan çocukta "hiç yok" YANLIŞ bilgi
  // vermesin diye pencere AÇIKÇA belirtilir).
  cocukSekme: {
    baslik: 'Günlük Raporlar',
    bos: {
      baslik: 'Son 30 günde günlük rapor yok',
      aciklama: 'Bu öğrenci için son 30 gün içinde günlük rapor bulunmuyor.',
    },
  },
  // Ekran-seviyesi sorgu hatası (durumlar: yükleniyor/boş/hata) —
  // ATTENDANCE_METIN.hata/CHILDREN_METIN.hata İLE AYNI kalıp.
  hata: {
    baslik: 'Rapor yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
    genel: HATA_GENEL,
  },
  // save_daily_reports RPC'sinin (P0001) fırlattığı literaller + istemci-
  // taraflı ağ hatası + uploadReportPhoto'nun (Storage doğrulaması, RPC'ye
  // HİÇ gitmez) fırlattığı düz kodlar — children/messages.ts'teki foto
  // bölümünün CHILDREN_HATA_MESAJLARI'na eklenme kalıbının AYNISı, burada
  // TEK obje içinde (attendance/messages.ts'teki hatalar şekliyle TUTARLI).
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    baglanti: 'İşlem şu anda yapılamıyor. Rapor kaydedilmedi — tekrar deneyin; sorun sürerse uygulamayı kapatıp yeniden açın.',
    bilinmeyen: HATA_GENEL,
    gecersiz_tip: 'PNG, JPEG veya WebP seçin.',
    boyut_asimi: 'Fotoğraf en fazla 2 MB olabilir.',
  },
} as const;

// REPORTS_METIN.rozet'in (yalnız METİN) Badge `tone` karşılığı —
// ATTENDANCE_DURUM_TONE/CHILD_STATUS_TONE İLE AYNI kalıp: ekranlar BURADAN
// okur, kendi ternary'sini KURMAZ. taslak: NEUTRAL (Görev 7 brief §2 AYNEN —
// taslak henüz bir "uyarı" durumu değil, sıradan varsayılan durum; warning
// tonu ilk yazımda ekransız tahmin edilmişti, ekranın kendi brief'i bunu
// düzeltir).
export const REPORT_DURUM_TONE: Record<'taslak' | 'yayinlandi', BadgeTone> = {
  taslak: 'neutral',
  yayinlandi: 'success',
};

// save_daily_reports RPC'sinin (supabase/migrations/
// 20260731100000_daily_reports.sql) fırlattığı P0001 literalleri +
// uploadReportPhoto'nun düz `Error(kod)` nesneleri + istemci-taraflı ağ hatası
// — attendance/messages.ts'teki mapAttendanceError İLE AYNI kalıp
// (`error.message.includes(literal)`, tam eşleşme DEĞİL — Global Kısıtlar
// AYNEN).
export function mapReportError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return REPORTS_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return REPORTS_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('gecersiz_tip')) return REPORTS_METIN.hatalar.gecersiz_tip;
    if (error.message.includes('boyut_asimi')) return REPORTS_METIN.hatalar.boyut_asimi;
    if (error.message.includes('Failed to fetch')) return REPORTS_METIN.hatalar.baglanti;
  }
  return REPORTS_METIN.hatalar.bilinmeyen;
}

// Görev 7 (/reports/new) "Taslak Kaydet"/"Hazır Olarak Kaydet" başarı toast'ı —
// ATTENDANCE_METIN'deki formatTumunuGeldiBasarili İLE AYNI kalıp (sayı +
// düz metin, nokta YOK). `sayi` saveDailyReports'un (RPC `returns integer`)
// döndürdüğü kaydedilen satır sayısı; `publish` o an tıklanan butonun
// bayrağı (RPC "yayın tek yönlü" kuralı zaten önceden yayınlanmış satırları
// taslağa DÖNDÜRMEZ — bu metin yalnız BU çağrının niyetini yansıtır).
export function formatKaydetBasarili(sayi: number, publish: boolean): string {
  return `${sayi} rapor ${publish ? 'hazır olarak kaydedildi' : 'taslak kaydedildi'}`;
}
