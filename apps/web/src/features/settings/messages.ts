// features/settings/messages.ts
// §10.7: kullanıcıya görünen tüm metinler burada, JSX'e gömülmez.
// G16 (sistem ayarları yeniden yapılandırma — docs/audit/07-sistem-ayarlari.md
// §3-4 onaylı): beş /settings/* sayfası tek "Ayarlar" merkezinde toplandı.
// H1 tek ve menü adıyla aynı (`baslik` — G15 "H1 = menü adı" kuralı), sekme
// etiketleri rapor §3'ün beş başlığı, alan-altı açıklamalar rapor §4'ün
// onaylı tek-cümlelik metinleridir. Arama + kaydedilmemiş-değişiklik metinleri
// de G16'da eklendi (görev kartı Adım 5-6).
export const SETTINGS_METIN = {
  baslik: 'Ayarlar',
  // G55 Dalga 0 (spec §3, KARAR-016) — dört grup + dokuz sayfa (Destek grubu ve sayfası
  // Y3-2b'de, Ön Kayıt sayfası Y3-3'te, Hesaplar ve Davetler sayfası Y4-9c'de söküldü; Yedekleme Y8-3'te
  // eklendi). Grup adı alt
  // sayfanın H1'idir (KARAR-018); sayfa adı grup içi şeritte ve hub satırında,
  // açıklama yalnız hub satırında görünür. Anahtarlar ayar-rotalari.ts'teki
  // `grup`/`sayfa` slug'larıyla BİREBİR (ayar-gruplari.ts bunları birleştirir;
  // eksik anahtar modül yüklenirken fırlatır, bekçi testi yakalar).
  gruplar: {
    okul: {
      ad: 'Okul',
      aciklama: 'Okulun kimliği, kampüsleri, eğitim yılı ve yedekleri.',
      sayfalar: {
        bilgiler: { ad: 'Okul Bilgileri', aciklama: 'Ad, şehir, adres, telefon ve logo.' },
        kampusler: { ad: 'Kampüsler', aciklama: 'Şubelerin adı, adresi, iletişim bilgisi ve kapasitesi.' },
        // G67-C Görev 2 (Sonnet-B) — anahtar SLUG'la birebir aynı ('egitim-yili'),
        // ayar-gruplari.ts:sayfaMetni bunu `r.sayfa` ile arar.
        'egitim-yili': { ad: 'Eğitim Yılı', aciklama: 'Cari eğitim yılı ve yıl devri sihirbazı.' },
        // Y8-3 (G16) — anahtar SLUG'la birebir aynı.
        yedekleme: { ad: 'Yedekleme', aciklama: 'Son yedek, yedek klasörü ve elle yedek alma.' },
        guncelleme: { ad: 'Güncelleme', aciklama: 'Kurulu sürüm, yeni sürümü denetleme ve güncellemeyi kurma.' },
      },
    },
    kayit: {
      ad: 'Kayıt ve Onaylar',
      aciklama: 'Başvurudan veli onayına kadar öğrenci alım süreci.',
      sayfalar: {
        evrak: { ad: 'Evrak', aciklama: 'Kayıtta istenen belgeler ve zorunluluk düzeyleri.' },
        kvkk: { ad: 'KVKK ve Onaylar', aciklama: 'Rızalar, hukuki metinler, saklama süreleri ve veli talepleri.' },
      },
    },
    isleyis: {
      ad: 'Günlük İşleyiş',
      aciklama: 'Modüllerin günlük işleyiş ayarları.',
      sayfalar: {
        'gunluk-akis': { ad: 'Günlük Akış', aciklama: 'Günlük bültende hangi bölümlerin yer alacağı.' },
        devamsizlik: { ad: 'Devamsızlık', aciklama: 'Devamsızlık uyarı kuralları ve resmî yazı şablonu.' },
      },
    },
    hesabim: {
      ad: 'Hesabım',
      aciklama: 'Kişisel bilgileriniz, uygulama parolanız ve sistemdeki verileriniz.',
      sayfalar: {
        profil: { ad: 'Profilim', aciklama: 'Ad, tema, uygulama kilidi ve sistemdeki verileriniz.' },
      },
    },
  },
  // G55 Dalga 0 — kabuk metinleri (breadcrumb + iki şerit + bölüm listesi).
  kabuk: {
    konum: 'Konum',
    grupSeridi: 'Ayar grupları',
    sayfaSeridi: 'Bu gruptaki sayfalar',
    buSayfada: 'Bu sayfada',
  },
  arama: {
    etiket: 'Ayarlarda ara',
    placeholder: 'Ayar adı ya da açıklaması yaz',
    konumAyraci: '›',
    sonucYok: {
      baslik: 'Eşleşen ayar yok',
      aciklama: 'Farklı bir kelimeyle yeniden deneyin.',
    },
  },
  kaydedilmemis: {
    baslik: 'Kaydedilmemiş değişiklikler var',
    aciklama: 'Bu sayfadan ayrılırsanız yazdıklarınız kaybolur.',
    onayla: 'Yine de ayrıl',
  },
  organizasyon: {
    alanlar: {
      name: {
        etiket: 'Okul Adı',
        aciklama: 'Bu ad menüde ve resmî belgelerde görünür.',
      },
      city: {
        etiket: 'Şehir',
        aciklama: 'Okulun bulunduğu şehir.',
      },
      phone: {
        etiket: 'Telefon',
        aciklama: 'Okulun iletişim numarası.',
      },
      address: {
        etiket: 'Adres',
        aciklama: 'Okulun açık adresi.',
      },
      // Y5-6 (K-Y5-18 (a)) — isteğe bağlı serbest metin.
      principalName: {
        etiket: 'Okul müdürü',
        aciklama:
          'Resmî yazıların ve devamsızlık yazısının imza alanında görünür. Boş bırakırsanız ad yazılmaz.',
      },
    },
    kaydet: 'Kaydet',
    basarili: 'Okul bilgileri güncellendi.',
    // Görev 10 — logo yükleme (org-logos bucket). Hata eşlemesi
    // uploadOrganizationLogo'nun fırlattığı 'gecersiz_tip'/'boyut_asimi'
    // koduna karşılık gelir; diğer hatalar hata.genel'e düşer.
    // G19 Karar 2 — WebP izinli tiplerden çıkarıldı (kura tutanağı PDF'i
    // webp gömemiyor, bkz. features/settings/api.ts:LOGO_TYPES yorumu).
    logo: {
      yukle: 'Logo Yükle',
      aciklama: 'PNG veya JPG; en fazla 2 MB. Menüde ve belge başlıklarında görünür.',
      basarili: 'Logo güncellendi.',
      gecersizTip: 'PNG veya JPEG seçin.',
      boyutAsimi: 'Logo en fazla 2 MB olabilir.',
    },
  },
  // Profilim: oturum açan her hesap erişir (kendi profili), yetkisiz durumu YOK.
  // Telefon alanı G16'da kaldırıldı (07 raporu S2 kararı — kolon ve mevcut
  // veri durur, yalnız form alanı söküldü). Tema G16'da eklendi (rapor §3
  // grup 4 — sidebar footer'daki anahtarla AYNI localStorage deposu).
  profil: {
    // G55 Dalga 3 (spec §5.4) — ad-soyad/tema tek Card içinde; kart başlığı.
    // Y7-7 (G6) — giriş adresi alanı kalktı.
    kisiselBilgiler: 'Kişisel bilgiler',
    alanlar: {
      fullName: {
        etiket: 'Ad Soyad',
        aciklama: 'Adınız menüde ve hazırladığınız belgelerin imza alanında görünür.',
      },
    },
    tema: {
      etiket: 'Tema',
      aciklama: 'Yalnız sizin ekranınızı etkiler; açık ve koyu arasında geçiş yapar.',
      acik: 'Açık',
      koyu: 'Koyu',
    },
    kaydet: 'Kaydet',
    basarili: 'Profilin güncellendi.',
  },
  // G45 Faz 2 Görev 9 — Ayarlar > Evrak (org.settings). Okulun kendi belge
  // kataloğunu (document_catalog, Faz 1) düzenlediği ekranın metinleri.
  // Zorunluluk seviyesi etiketleri BURADA TEKRARLANMAZ —
  // features/documents/messages.ts:BELGE_ZORUNLULUK_ETIKETLERI TEK
  // kaynaktır (brief "KESİN imzalar" listesi); yalnız bu ekrana özgü
  // metinler burada yaşar.
  evrak: {
    baslik: 'Belge Kataloğu',
    aciklama:
      'Kayıt evraklarının adı, zorunluluk düzeyi, yenilenme sıklığı ve son teslim günü okulun ihtiyacına göre düzenlenir.',
    hata: {
      baslik: 'Belge kataloğu yüklenemedi',
      aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
      tekrarDene: 'Tekrar dene',
    },
    bos: {
      baslik: 'Henüz belge türü yok',
      aciklama: 'İlk belge türü "Belge Ekle" ile oluşturulduğunda burada listelenir.',
    },
    ekleButonu: 'Belge Ekle',
    // G55 Dalga 3 (spec §5.4, D-3) — liste başlığının altındaki iki satırlık
    // açıklama listesi (arama çıpaları `ayar-belge-zorunluluk` /
    // `ayar-belge-tarama-izni` — bkz. ayar-dizini.ts). "Tarama yükleme
    // izni" satırının metni `saglikRizasiUyarisi` cümlesiyle BİTER (aşağıda,
    // aynı bilgi kartların İÇİNDE de tekrarlanır — burada yalnız genel
    // açıklama, kapı sunucudadır).
    aciklamalar: {
      zorunluluk: {
        baslik: 'Belge zorunluluğu',
        metin: 'Bir belgenin zorunlu, koşullu ya da isteğe bağlı olduğu her satırda ayrı ayrı belirlenir.',
      },
      taramaIzni: {
        baslik: 'Tarama yükleme izni',
        // Bu metin BİLEREK sağlık rızası cümlesini TEKRARLAMAZ — o cümle
        // (S.saglikRizasiUyarisi) JSX'te bu metnin SONUNA eklenir (tek
        // kaynak, evrak-katalog-listesi.tsx'in satır kartlarındaki AYNI
        // uyarıyla).
        metin: 'Bir belge türü için taranmış kopya yüklenip yüklenemeyeceği her satırda ayrı ayrı açılır ya da kapatılır.',
      },
    },
    // Satır alanlarının ERİŞİLEBİLİR ADI (aria-label) belgenin GÜNCEL (son
    // kaydedilmiş) etiketine göre üretilir — aynı sayfada dokuz+ satır aynı
    // anda var, "Zorunluluk" etiketi tek başına belirsiz olurdu (ekran
    // okuyucu HANGİ belgenin alanı olduğunu ayırt edemezdi).
    //
    // Düzeltme turu 1 Minor #4 — bu fonksiyonlar artık GÖRÜNÜR `<Label>`
    // metnini DEĞİL, kontrolün `aria-label` özniteliğini üretir (ARIA
    // spesifikasyonunda `aria-label` var olan `<label for>` ilişkisini
    // erişilebilir ad hesaplamasında EZER — testing-library `getByRole`
    // bunu doğru okur). Görünür metin kısa ve SABİT kalır (aşağıdaki
    // `alanlar` bloğundaki *KisaEtiket / dialog.alanlar kopyaları) — uzun
    // sistem adlarında ("RAM Özel Eğitim Değerlendirme Kurulu Raporu — son
    // teslim günü") kart içi metin gürültüsü ORTADAN KALKAR, erişilebilirlik
    // kaybı OLMAZ (aria-label hâlâ belge adını taşır).
    satirEtiket: {
      belgeAdi: (etiket: string) => `${etiket} — belge adı`,
      kisaAd: (etiket: string) => `${etiket} — kısa ad`,
      zorunluluk: (etiket: string) => `${etiket} — zorunluluk`,
      kosul: (etiket: string) => `${etiket} — koşul`,
      yenileme: (etiket: string) => `${etiket} — yenileme`,
      sonTeslimGunu: (etiket: string) => `${etiket} — son teslim günü`,
      taramaIzni: (etiket: string) => `${etiket} — tarama yüklenebilir`,
      aktif: (etiket: string) => `${etiket} — aktif`,
      yukariTasi: (etiket: string) => `${etiket} — yukarı taşı`,
      asagiTasi: (etiket: string) => `${etiket} — aşağı taşı`,
      sil: (etiket: string) => `${etiket} — sil`,
      // G55 Dalga 3 (spec §5.4, D-3) — satır varsayılan kapalı; bu tek
      // düğme açıkken "Kapat", kapalıyken "Düzenle" GÖRÜNÜR metnini taşır
      // (`duzenleButonu` altında), erişilebilir adı belge adına bağlar.
      duzenle: (etiket: string) => `${etiket} — düzenle`,
    },
    // G55 Dalga 3 (spec §5.4, D-3) — satırın kapalıyken/açıkken GÖRÜNÜR
    // düğme metni (aria-label DEĞİL — `satirEtiket.duzenle` odur).
    duzenleButonu: {
      ac: 'Düzenle',
      kapat: 'Kapat',
    },
    // G55 Dalga 3 (spec §5.4, D-3) — satır kapalıyken görünen özet satırı:
    // yenileme etiketi · son teslim günü · tarama açık/kapalı.
    ozet: {
      sonTeslim: (gun: number) => `${gun} gün içinde teslim`,
      taramaAcik: 'Tarama: açık',
      taramaKapali: 'Tarama: kapalı',
    },
    alanlar: {
      sonTeslimGunuYardim: 'Kayıt tarihinden itibaren kaç gün içinde teslim edilmeli',
      kisaAdYardim: 'En fazla 20 karakter; evrak tablosunda kolon başlığı olarak görünür.',
      // Düzeltme turu 1 Minor #4 — satır listesinin GÖRÜNÜR (kısa, sabit)
      // Label metinleri. Etiket/Kısa ad/Zorunluluk/Yenileme/Son teslim
      // günü/Tarama yüklenebilir için `dialog.alanlar` AYNEN yeniden
      // kullanılır (aynı alan adı, iki farklı bağlamda — tek kaynak); Koşul
      // ve Aktif yalnız satır listesinde var, bu yüzden burada.
      kosulKisaEtiket: 'Koşul',
      aktifKisaEtiket: 'Aktif',
    },
    kosulSecenek: 'Özel eğitim ihtiyacı',
    // DB enum değeri değişmez (CLAUDE.md) — yalnız gösterim etiketi burada.
    // Yenileme sıklığının başka bir ekranda etiketlenmiş hâli YOK, bu ekran
    // TEK kaynaktır.
    yenilemeEtiketleri: {
      tek_seferlik: 'Tek seferlik',
      yillik: 'Yıllık',
    },
    sistemTuruEtiketi: 'Sistem türü',
    // Görev 4B'nin sürüm-duyarlı rıza kapısına (riza_bayat) atıf — bu ekran
    // yalnız BİLGİLENDİRİR, kapı sunucudadır (manage-child-documents EF).
    saglikRizasiUyarisi: 'Tarama yüklenirse sağlık verisi açık rızası aranır.',
    silOnay: {
      baslik: (etiket: string) => `"${etiket}" silinsin mi?`,
      aciklama: 'Bu belge türü katalogdan kaldırılır. Bu türe ait geçmiş yüklemeler etkilenmez.',
      onayla: 'Sil',
    },
    dialog: {
      baslik: 'Yeni belge türü',
      aciklama: 'Okulunuza özel bir belge türü eklenir. Belge kodu otomatik oluşturulur, sonradan değiştirilemez.',
      alanlar: {
        etiket: 'Belge adı',
        kisaAd: 'Kısa ad',
        aciklama: 'Açıklama',
        zorunluluk: 'Zorunluluk',
        yenileme: 'Yenileme',
        sonTeslimGunu: 'Son teslim günü',
        taramaIzni: 'Tarama yüklenebilir',
      },
      kaydet: 'Kaydet',
      vazgec: 'Vazgeç',
      basarili: 'Belge türü eklendi.',
    },
  },
  hata: {
    baslik: 'Bilgiler yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
    genel: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
  },
} as const;
