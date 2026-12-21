// Ana süreçten kullanıcıya giden bütün metinler (Y6-3 kartı A3). İletişim kutusunda ya da pencere başlığında görünen
// her metin buradan gelir; ana süreç kodunda tırnaklı düz metin yazılmaz (P2 bekçisi B3).
export const ANA_MESAJLAR = {
  uygulamaAdi: 'İLK ADIM',
  tamam: 'Tamam',
  kapatmaOnayi: {
    mesaj: 'Kaydedilmemiş değişiklikler var',
    ayrinti: 'Bu sayfadan çıkarsanız yaptığınız değişiklikler kaybolur.',
    kal: 'Sayfada kal',
    cik: 'Kaydetmeden çık',
  },
  kaydet: {
    baslik: 'Dosyayı kaydet',
    pdfBaslik: 'PDF olarak kaydet',
    pdfSuzgeci: 'PDF belgesi',
    varsayilanPdfAdi: 'belge',
    basarisiz: 'Dosya kaydedilemedi',
    basarisizAyrinti: 'Seçtiğiniz klasöre yazılamadı. Başka bir klasör seçip yeniden deneyin.',
  },
  hata: {
    baslik: 'İLK ADIM açılamadı',
    arayuzYok: 'Uygulama dosyaları bulunamadı. Uygulamayı yeniden kurmanız gerekebilir.',
    beklenmeyen: 'Beklenmeyen bir hata oluştu. Uygulamayı kapatıp yeniden açın.',
    // Y8-1 kartı A3: arka ucun açılış hataları kutuda değil, kapı sayfasındaki ekranda yazılır
    // (`MASAUSTU_METIN.acilisHatasi`).
    // Y6-5 kartı A8: veri kökü güvenlik hataları (`guvenilmez` → veriKokuGuvenilmez, gerisi veriKokuIzin).
    veriKokuGuvenilmez:
      'Uygulamanın veri klasörüne bu bilgisayardaki başka kullanıcılar da erişebiliyor. Verilerinizi korumak için uygulama açılmadı.',
    veriKokuIzin: 'Veri klasörünün erişim izinleri ayarlanamadı. Bilgisayarı yeniden başlatıp uygulamayı tekrar açın.',
  },
  // Y6-5 kartı A8, G4: ilk kurulumda yaratılan tek kullanıcının adı (üst çubukta görünür).
  yoneticiAdi: 'Yönetici',
  // Y7-1 kartı G15: "Görüntüle" ile açılan belge bilgisayarın programında açılamadığında (`kopruler/dosya-ac.ts`).
  dosyaAc: {
    basarisiz: 'Belge açılamadı',
    okunamadi: 'Belge okunamadı. Lütfen yeniden deneyin.',
    turDesteklenmiyor: 'Bu tür belgeler bilgisayarda açılamıyor.',
    programYok: 'Bu bilgisayarda belgeyi açacak bir program bulunamadı.',
  },
  // Y7-5 kartı A4: tanılama dosyasının kayıt penceresi (`kopruler/tanilama.ts`).
  tanilama: {
    baslik: 'Tanılama dosyasını kaydet',
    suzgec: 'Metin dosyası',
  },
  // Y8-3 kartı G12: yedek klasörünü seçme penceresi (`kopruler/yedek.ts`).
  yedek: {
    klasorBaslik: 'Yedek klasörünü seçin',
    klasorDugme: 'Bu klasörü seç',
  },
  // Y8-4 kartı G3: geri yüklenecek yedek dosyasını seçme penceresi (`kopruler/geri-yukleme.ts`).
  geriYukleme: {
    dosyaBaslik: 'Yedek dosyasını seçin',
    dosyaDugme: 'Bu yedeği seç',
    dosyaSuzgeci: 'İLK ADIM yedeği',
  },
} as const;
