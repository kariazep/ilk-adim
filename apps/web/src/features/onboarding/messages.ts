// features/onboarding/messages.ts
// §10.7: kullanıcıya görünen tüm metinler burada, JSX'e gömülmez.
// Okul kurulum sihirbazı (Görev 5-9'da ekranlar bu metinleri kullanacak):
// iki adım (Okul Bilgileri / İlk Sınıflar) + başarı ekranı.

export const ONBOARDING_METIN = {
  baslik: 'Okulunu Kur',
  adimlar: {
    organizasyon: 'Okul Bilgileri',
    siniflar: 'İlk Sınıflar',
  },
  organizasyon: {
    baslik: 'Okul Bilgileri',
    aciklama: 'Okulunuzun temel bilgilerini girin; bunları daha sonra ayarlardan değiştirebilirsiniz.',
    alanlar: {
      name: { etiket: 'Okul Adı', aciklama: 'Panelde ve belgelerde görünecek ad.' },
      city: { etiket: 'Şehir', aciklama: 'Okulun bulunduğu şehir.' },
      phone: { etiket: 'Telefon', aciklama: 'İsteğe bağlı — veliler için iletişim numarası.' },
      address: { etiket: 'Adres', aciklama: 'İsteğe bağlı — açık adres.' },
    },
  },
  siniflar: {
    baslik: 'İlk Sınıflar',
    aciklama: 'İsterseniz şimdi birkaç sınıf ekleyin; bu adımı atlayıp daha sonra da ekleyebilirsiniz.',
    alanlar: {
      academicYear: { etiket: 'Eğitim Yılı', aciklama: 'Örn. 2026-2027.' },
      sinifAdi: { etiket: 'Sınıf Adı', aciklama: 'Örn. Kelebekler.' },
      yasGrubu: { etiket: 'Yaş Grubu', aciklama: 'İsteğe bağlı — örn. 3-4 yaş.' },
      kapasite: { etiket: 'Kapasite', aciklama: 'İsteğe bağlı — sınıfın azami öğrenci sayısı.' },
    },
    sinifEkle: 'Sınıf Ekle',
    sinifSil: 'Sınıfı Kaldır',
  },
  eylemler: {
    geri: 'Geri',
    devam: 'Devam',
    okuluKur: 'Okulu Kur',
  },
  basari: {
    baslik: 'Okulunuz hazır.',
    panelegit: 'Genel Durum’a git',
  },
  // Y7-7 — web kurulum sayfası ve onun sunucu programı çağrısı kalktı; üyelik
  // ekranı metinleri ve sunucu hata kodu eşlemesi onlarla birlikte silindi.
  // Masaüstü kurulum sihirbazı (`features/masaustu/kurulum-sihirbazi.tsx`)
  // yalnız geçersiz girdi metnini kullanır.
  hata: {
    gecersizGirdi: 'Girilen bilgileri kontrol edin.',
  },
} as const;
