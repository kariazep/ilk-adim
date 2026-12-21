// features/media/messages.ts — Galeri sayfasının (routes/gallery) ve
// bileşenlerinin (components/{galeri-sekmesi,medya-yukleme-karti}.tsx)
// metinleri: sayfa başlığı `galeriSayfasi`, sınıf seçimi /
// yükleme kartı / sınıf fotoğraf ve videoları `galeri` grubundadır; rozet, genel hata
// ve sunucu programı hata metinleri kendi gruplarında durur.
//
// Rozet etiketleri kaynak: git show 4ff0a4c:src/lib/i18n/translations/
// media.ts (kvkkMaskedBadge/privateShareBadge/videoBadge) BİREBİR TR
// literalleri: yalnız stil sınıfları çevrildi, metin İÇERİĞİ DEĞİŞMEDİ.
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

// Y4-5b F7 — sayının okunuşuna göre iyelik eki ("2'si", "3'ü", "6'sı", "10'u").
// Son sıfırdan farklı basamağın okunuşu belirler: birler, onlar, yüz, bin, milyon.
const BIRLER_EKI = ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'];
const ONLAR_EKI = ['', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'];

function sayiIyelikEki(sayi: number): string {
  if (sayi === 0) return 'ı';
  if (sayi % 10 !== 0) return BIRLER_EKI[sayi % 10];
  if (Math.floor(sayi / 10) % 10 !== 0) return ONLAR_EKI[Math.floor(sayi / 10) % 10];
  if (Math.floor(sayi / 100) % 10 !== 0) return 'ü';
  if (Math.floor(sayi / 1000) % 1000 !== 0) return 'i';
  return 'u';
}

export const MEDIA_METIN = {
  // Y4-6 (F1) — Galeri sayfası (routes/gallery).
  galeriSayfasi: {
    baslik: 'Galeri',
    aciklama: 'Sınıf fotoğraf ve videoları: ekleme ve klasöre kaydetme.',
  },
  // Galeri bileşenlerinin ekran metinleri. Yükleme kartının başlık, hedef,
  // düğme, bildirim ve KVKK notu metinleri Y4-11b'de yenilendi; kalanlar kaynak:
  // git show 4ff0a4c:src/lib/i18n/translations/media.ts BİREBİR TR literalleri.
  galeri: {
    sinif: {
      secEtiket: 'Sınıf',
      // attendance/messages.ts:bos.sinifAtanmamis İLE AYNI ton/kalıp (o
      // ekranın "sınıf listesi BOŞ" durumunun galeri karşılığı).
      sinifYok: {
        baslik: 'Henüz sınıf yok',
        aciklama: 'Galeriyi kullanabilmek için önce Sınıflar sayfasından bir sınıf ekleyin.',
      },
    },
    yukleme: {
      baslik: 'Yeni Fotoğraf veya Video',
      dosyaEtiketi: 'Fotoğraf veya video seçin',
      dosyaSecili: (isim: string) => `Seçilen dosya: ${isim}`,
      baslikEtiketi: 'Başlık',
      baslikYerTutucu: 'Örn: Bahçe etkinliğimiz',
      aciklamaEtiketi: 'Açıklama (isteğe bağlı)',
      hedefEtiketi: 'Kime ait?',
      hedefTumSinif: 'Tüm sınıf',
      hedefTekOgrenci: 'Yalnızca bir öğrenci',
      ogrenciSecEtiket: 'Öğrenci seçin',
      // manage-media EF'inin (Görev 7) `declaration` kapısı — sınıf-geneli
      // eklemede ZORUNLU (beyan işaretsizken Ekle DISABLED, brief AYNEN),
      // tek-öğrenci hedefte EF rıza (`consents` tablosu) ile gater; checkbox
      // durumu HER İKİ target'ta da `kvkk_masked` rozet metadata'sı olarak
      // AYNEN gönderilir (kaynak TeacherMediaGallery'nin tek-checkbox
      // davranışıyla BİREBİR: `kvkkMasked: kvkkChecked`).
      kvkkBeyan: 'Görseldeki diğer öğrencilerin yüzleri maskelendi ya da görünmüyor (KVKK)',
      paylas: 'Ekle',
      basarili: 'Eklendi.',
      kvkkNotu: 'Fotoğraf ve videolar okul kayıtlarında tutulur ve KVKK kapsamındadır.',
    },
    liste: {
      baslik: 'Sınıf Fotoğraf ve Videoları',
      silButonu: 'Sil',
      silOnay: {
        baslik: 'Kaydı sil',
        aciklama: 'Bu kayıt silinsin mi? Bu işlem geri alınamaz.',
        onayla: 'Sil',
      },
    },
  },
  // Y4-5b F7 — galeri "Klasöre kaydet".
  klasoreKaydet: {
    dugme: 'Klasöre kaydet',
    suruyor: (tamamlanan: number, toplam: number) => `${tamamlanan} / ${toplam} kaydediliyor…`,
    sonuc: (kaydedilen: number, toplam: number) =>
      `${toplam} dosyadan ${kaydedilen}'${sayiIyelikEki(kaydedilen)} kaydedildi.`,
    // Başlığı boş (ya da yalnız dosya adına girmeyen karakterlerden oluşan) öğenin dosya adı.
    yedekAd: 'galeri',
  },
  rozetler: {
    video: 'Video',
    kvkkMaskeli: 'KVKK Maskeli',
    ozel: 'Tek öğrenciye ait',
  },
  bos: {
    baslik: 'Henüz fotoğraf ya da video yok.',
  },
  hata: {
    baslik: 'Galeri yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  // manage-media Edge Function'ının (supabase/functions/manage-media/index.ts
  // ERROR_STATUS) fırlattığı düz `Error(kod)` nesneleri — fees/messages.ts:
  // mapFeeError İLE AYNI `includes` kalıbı (tam eşleşme DEĞİL). riza_yok/
  // beyan_gerekli metinleri Görev 8 brief'inin "Hata sözlüğü" bloğu AYNEN.
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    riza_yok: 'Bu öğrenci için fotoğraf rızası verilmemiş.',
    beyan_gerekli: 'KVKK beyanını işaretleyin.',
    sinif_bulunamadi: 'Sınıf bulunamadı.',
    nesne_bulunamadi: 'Dosya bulunamadı, tekrar deneyin.',
    bulunamadi: 'Kayıt bulunamadı.',
    baglanti: 'İşlem şu anda yapılamıyor. Yükleme tamamlanmadı — tekrar deneyin; sorun sürerse uygulamayı kapatıp yeniden açın.',
    bilinmeyen: HATA_GENEL,
  },
} as const;

// DİKKAT — sıra ÖNEMLİ: 'sinif_bulunamadi' ve 'nesne_bulunamadi' kodlarının
// İKİSİ DE 'bulunamadi' alt dizesini TAŞIR; bu yüzden ikisi genel 'bulunamadi'
// kontrolünden ÖNCE denenir (aksi halde delete'in 'bulunamadi' hatası asla
// kendi metnine ulaşamaz, hep daha genel bir dala düşerdi — burada TERSİ
// olur: spesifik kodlar önce, genel kod en sonda).
export function mapMediaError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return MEDIA_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return MEDIA_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('riza_yok')) return MEDIA_METIN.hatalar.riza_yok;
    if (error.message.includes('beyan_gerekli')) return MEDIA_METIN.hatalar.beyan_gerekli;
    if (error.message.includes('sinif_bulunamadi')) return MEDIA_METIN.hatalar.sinif_bulunamadi;
    if (error.message.includes('nesne_bulunamadi')) return MEDIA_METIN.hatalar.nesne_bulunamadi;
    if (error.message.includes('bulunamadi')) return MEDIA_METIN.hatalar.bulunamadi;
    if (error.message.includes('Failed to fetch')) return MEDIA_METIN.hatalar.baglanti;
  }
  return MEDIA_METIN.hatalar.bilinmeyen;
}
