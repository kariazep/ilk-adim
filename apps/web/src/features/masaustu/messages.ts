// features/masaustu/messages.ts — Y6-5 kartı A7: masaüstü kapı sayfasının (`acilis.html`) metinleri.
// §10.7: kullanıcıya görünen metin JSX'e gömülmez. Metinler kartla BİREBİR; sihirbazın adım ve alan metinleri
// `ONBOARDING_METIN`den gelir (değişmez).

export const MASAUSTU_METIN = {
  acilis: {
    ilkKurulumBaslik: 'İlk kurulum yapılıyor',
    ilkKurulumAciklama:
      'Uygulama ilk kullanım için hazırlanıyor. Bu işlem bir iki dakika sürebilir ve yalnız ilk açılışta yapılır. Lütfen pencereyi kapatmayın.',
    aciliyorBaslik: 'Açılıyor',
    aciliyorAciklama: 'Verileriniz hazırlanıyor.',
    ilerlemeEtiketi: 'Açılış ilerlemesi',
    hataBaslik: 'Uygulama durumu okunamadı',
    hataAciklama: 'Uygulamayı kapatıp yeniden açın. Sorun sürerse bilgisayarı yeniden başlatın.',
    tekrarDene: 'Tekrar dene',
  },
  kurulum: {
    karsilama: 'Hoş geldiniz. Başlamak için okulunuzun bilgilerini girin.',
    hataBilinmeyen: 'Okul kurulamadı. Lütfen tekrar deneyin.',
  },
  // Y6-6 kartı A9 (BİREBİR): uygulama kilidi ekranları ve Hesabım → Profil'deki "Uygulama kilidi" kartı.
  parola: {
    baslik: 'Uygulama parolası belirleyin',
    aciklama: 'İLK ADIM her açılışta bu parolayı sorar. Parolayı yalnız yetkili kişilerle paylaşın.',
    parola: 'Parola',
    parolaAciklama: (enAz: number) => `En az ${enAz} karakter.`,
    parolaTekrar: 'Parola (tekrar)',
    goster: 'Parolayı göster',
    gizle: 'Parolayı gizle',
    kaydet: 'Parolayı kaydet',
    kisa: (enAz: number) => `Parola en az ${enAz} karakter olmalı.`,
    uzun: (enCok: number) => `Parola en çok ${enCok} karakter olabilir.`,
    eslesmiyor: 'Parolalar aynı değil.',
    hata: 'Parola kaydedilemedi. Lütfen tekrar deneyin.',
  },
  kurtarmaAnahtari: {
    baslik: 'Kurtarma anahtarınız',
    aciklama:
      'Parolanızı unutursanız uygulamayı yalnız bu anahtarla açabilirsiniz. Anahtarı kâğıda yazın ve okulda kilitli bir yerde saklayın.',
    uyari: 'Bu anahtar bir daha gösterilmez. Parola da anahtar da kaybolursa uygulama açılamaz.',
    kopyala: 'Kopyala',
    kopyalandi: 'Anahtar kopyalandı',
    onay: 'Kurtarma anahtarını yazdım ve güvenli bir yere koydum.',
    devam: 'Devam',
  },
  kilit: {
    baslik: 'İLK ADIM kilitli',
    aciklama: 'Devam etmek için uygulama parolasını girin.',
    ac: 'Kilidi aç',
    yanlis: (kalan: number) => `Parola yanlış. ${kalan} deneme hakkınız kaldı.`,
    yanlisBekle: 'Parola yanlış.',
    bekle: (sure: string) => `Çok fazla yanlış deneme yapıldı. ${sure} sonra yeniden deneyin.`,
    dakika: (n: number) => `${n} dakika`,
    saniye: (n: number) => `${n} saniye`,
    unuttum: 'Parolamı unuttum',
    hata: 'Kilit açılamadı. Lütfen tekrar deneyin.',
  },
  kurtarma: {
    baslik: 'Parolayı kurtarma anahtarıyla yenileyin',
    aciklama: 'İlk kurulumda size gösterilen kurtarma anahtarını ve yeni parolanızı girin.',
    anahtar: 'Kurtarma anahtarı',
    anahtarAciklama: '24 karakter. Tireleri yazmasanız da olur.',
    yeniParola: 'Yeni parola',
    yeniParolaTekrar: 'Yeni parola (tekrar)',
    kaydet: 'Parolayı yenile',
    geri: 'Parola girişine dön',
    yanlis: 'Kurtarma anahtarı yanlış.',
    yardim: 'Parola da kurtarma anahtarı da kaybolduysa uygulama açılamaz.',
  },
  sirKurtarma: {
    baslik: 'Güvenlik anahtarları okunamadı',
    aciklama:
      'Windows parolası sıfırlanmış ya da kullanıcı hesabı değişmiş olabilir. Verileriniz yerinde duruyor. Devam etmek için kurtarma anahtarını girin.',
    kaydet: 'Devam',
  },
  kilitBozuk: {
    baslik: 'Uygulama kilidi okunamadı',
    aciklama: 'Kilit dosyası bulunamadı ya da bozulmuş. Verileriniz silinmedi. Uygulamayı kapatın ve destek alın.',
  },
  // Y7-7 (G6) — `baslik` ve `aciklama`nın ayar aramasındaki YEREL kopyası `features/settings/ayar-dizini.ts`te
  // (`ayar-uygulama-kilidi`); `tanilama.baslik` da orada `ayar-tanilama` kaydının adıdır. Değişirse elle eşitlenir.
  ayar: {
    baslik: 'Uygulama kilidi',
    aciklama: 'İLK ADIM açılışta ve bir süre kullanılmadığında parola sorar.',
    eskiParola: 'Geçerli parola',
    yeniParola: 'Yeni parola',
    yeniParolaTekrar: 'Yeni parola (tekrar)',
    parolaDegistir: 'Parolayı değiştir',
    parolaDegisti: 'Parola değiştirildi',
    eskiYanlis: 'Geçerli parola yanlış.',
    bostaEtiket: 'Kullanılmadığında kilitle',
    bostaAciklama: 'Uygulama bu süre boyunca kullanılmazsa kendiliğinden kilitlenir.',
    bostaSecenek: (dakika: number) => `${dakika} dakika`,
    bostaKaydedildi: 'Kilit süresi kaydedildi',
    simdiKilitle: 'Şimdi kilitle',
    hata: 'İşlem tamamlanamadı. Lütfen tekrar deneyin.',
  },
  // Y6-7 kartı "Metin taslağı" (BİREBİR, K-Y6-23 a): disk şifrelemesi uyarı şeridi, "Nasıl açılır?" rehberi ve
  // sağlık kilidiyle ilgili bildirimler. Kilitli ekranın başlığı ve açıklaması `UnauthorizedState` `tur="kilitli"`
  // varsayılanıdır (`UI_METIN.kilitli`, kartta "bugünkü metin").
  diskSifreleme: {
    serit: {
      kapali: 'Bu bilgisayarda disk şifrelemesi kapalı. Sağlık bilgileri kilitli.',
      'etkin-degil': 'Bu bilgisayarda disk şifrelemesi etkinleştirilmemiş. Sağlık bilgileri kilitli.',
      sifreleniyor: 'Disk şifreleniyor. İşlem bitince sağlık bilgileri kendiliğinden açılır.',
      cozuluyor: 'Disk şifrelemesi kapatılıyor. Sağlık bilgileri kilitli.',
      askida:
        'Disk şifrelemesi geçici olarak durdurulmuş. Bilgisayarı yeniden başlatın; o zamana dek sağlık bilgileri kilitli.',
      okunamadi: 'Disk şifrelemesinin durumu doğrulanamadı. Sağlık bilgileri kilitli.',
    },
    seritEtiketi: 'Disk şifrelemesi uyarısı',
    nasilAcilir: 'Nasıl açılır?',
    rehber: {
      baslik: 'Disk şifrelemesi nasıl açılır?',
      giris:
        'Sağlık bilgileri özel korunması gereken bilgilerdir. Bilgisayar çalınır ya da kaybolursa bu bilgilerin okunamaması için disk şifrelemesi açık olmalıdır.',
      adimlar: [
        'Başlat menüsünü açın, "BitLocker" yazın ve "BitLocker\'ı yönet" seçeneğini açın.',
        '"C:" sürücüsünün yanındaki "BitLocker\'ı aç" bağlantısına tıklayın.',
        'Kurtarma anahtarını Microsoft hesabınıza kaydedin ya da yazdırıp okulda kilitli bir yerde saklayın. Anahtarı bu bilgisayarda saklamayın.',
        'Şifreleme bitene dek bekleyin; bu sırada bilgisayarı kullanabilirsiniz.',
        'Bu pencereye dönüp "Yeniden denetle" düğmesine basın.',
      ],
      bulamazsaniz:
        '"BitLocker" seçeneğini bulamıyorsanız: Ayarlar → Gizlilik ve güvenlik → Cihaz şifrelemesi → Aç.',
      yenidenDenetle: 'Yeniden denetle',
      kapat: 'Kapat',
      acildi: 'Disk şifrelemesi açık. Sağlık bilgileri açıldı.',
      halaKapali: 'Disk şifrelemesi hâlâ açık görünmüyor.',
    },
    // Envanter 6 (resmi yazı), 8 (okul veri paketi), 9 (öğrenci veri paketi): kilitliyken seçenek yanındaki not ve
    // paket indikten sonraki bildirim.
    secenekKilitli: 'Disk şifrelemesi açılana dek kilitli.',
    saglikEklenmedi: 'Disk şifrelemesi kapalı olduğu için pakete sağlık bölümü eklenmedi.',
  },
  // Y7-3 kartı A5 (BİREBİR): bekleyen imha uyarı şeridi, KVKK ayarlarındaki kart ve onay penceresi.
  imha: {
    seritEtiketi: 'Bekleyen imha uyarısı',
    serit: (n: number) => `Saklama süresi dolan ${n} kayıt var. Silinmeleri için onayınız gerekiyor.`,
    incele: 'İncele',
    ertele: '30 gün sonra hatırlat',
    ertelendi: '30 gün sonra yeniden hatırlatılacak.',
    kartBaslik: 'Bekleyen imha',
    kartAciklama: 'Süresi dolan kayıtlar kendiliğinden silinmez; siz onayladığınızda silinir.',
    bos: 'Süresi dolan kayıt yok.',
    ayrilanCocuk: 'Ayrılan öğrenci kaydı',
    islemKaydi: 'İşlem kaydı satırı',
    kuraBasvurusu: 'Kura başvurusu (kişisel bilgileri silinir)',
    onayaGec: 'Gözden geçir ve onayla',
    pencereBaslik: 'Bekleyen imha — onaylıyor musunuz?',
    pencereAciklama:
      'Aşağıdaki kayıtlar kalıcı olarak silinecek. Bu işlem geri alınamaz. Öğrencilerin fotoğraf ve belgeleri de silinir; fatura ve ödeme tutarları muhasebe için saklanır.',
    onayla: 'Onayla ve sil',
    vazgec: 'Vazgeç',
    basari: (n: number) => `${n} kayıt silindi.`,
    degisti:
      'Siz incelerken sayılar değişti. Hiçbir kayıt silinmedi; yeni sayıları kontrol edip yeniden onaylayın.',
    dosyaKaldi:
      'Kayıtlar silindi ama bazı dosyalar silinemedi. "Bekleyen dosyaları sil" düğmesini kullanın.',
    hata: 'İşlem tamamlanamadı. Lütfen tekrar deneyin.',
    // Y8-3 kartı P3-5 (G10): imhadan önce yedek alınamadı.
    yedekAlinamadi: 'Yedek alınamadığı için hiçbir kayıt silinmedi.',
    yedeklemeyeGit: 'Yedekleme sayfasını aç',
    okunamadi: 'Bekleyen kayıtlar okunamadı.',
    tekrarDene: 'Tekrar dene',
  },
  // Y7-5 kartı A4 (BİREBİR): Hesabım → Profilim'deki "Tanılama dosyası" kartı.
  tanilama: {
    baslik: 'Tanılama dosyası',
    aciklama:
      'Bir sorun yaşadığınızda destek için bu dosyayı oluşturup iletin. Dosyada öğrenci, veli ya da okul bilgisi bulunmaz; yalnız uygulamanın teknik kayıtları yer alır.',
    kaydet: 'Tanılama dosyası oluştur',
    kaydedildi: 'Tanılama dosyası kaydedildi.',
    hata: 'Tanılama dosyası oluşturulamadı. Lütfen tekrar deneyin.',
  },
  // Y8-1 kartı A3 (BİREBİR): arka uç açılamayınca kapı sayfasında çizilen hata ekranı. Kaydetmenin sonuç iletileri
  // `tanilama.kaydedildi` ve `tanilama.hata`dır.
  acilisHatasi: {
    baslik: 'İLK ADIM açılamadı',
    nedenler: {
      veritabani: 'Veritabanı başlatılamadı. Bilgisayarı yeniden başlatıp uygulamayı tekrar açın.',
      sirlar:
        'Uygulamanın güvenlik anahtarları okunamadı. Uygulama bu bilgisayarda başka bir Windows kullanıcısıyla kurulmuş olabilir.',
      'veri-koku-kullanimda':
        'İLK ADIM zaten çalışıyor ya da düzgün kapanmadı. Uygulamayı kapatın, birkaç saniye bekleyip yeniden açın.',
      // Y8-3 kartı P3-5 (BİREBİR).
      yedek: 'Program güncellenirken yedek alınamadı. Verilerinize dokunulmadı.',
      // Y8-5 kartı G17: veri programın başka bir sürümüyle oluşturulmuş.
      'kume-surumu':
        'Verileriniz İLK ADIM\'ın başka bir sürümüyle oluşturulmuş; bu sürüm onları açamaz. Verilerinize dokunulmadı. Önceki sürümü yeniden kurun ya da verilerinizi yedekten geri yükleyin.',
    },
    destek:
      'Sorun sürerse tanılama dosyasını kaydedip destek aldığınız kişiye iletin. Dosyada öğrenci, veli ya da okul bilgisi bulunmaz.',
    kaydet: 'Tanılama dosyası kaydet',
    kapat: 'Kapat',
  },
  // Y8-3 kartı P3 (G4, G12 – G17): yedeğin günlük kullanımı. G15 — program Google Drive'ın yüklemesini göremez:
  // hiçbir metin "yüklendi" demez, "klasöre kopyalandı" der. "Google Drive" yalnız klasör önerisinde (`oneri`) ve
  // bekleme uyarısında (`bekleme`, `kapanisBekleme`) geçer. Ayar aramasındaki YEREL kopyalar
  // `features/settings/ayar-dizini.ts`te (`ayar-yedek`, `ayar-yedek-klasoru`); değişirse elle eşitlenir.
  yedek: {
    adimlar: {
      dokum: 'Veriler okunuyor',
      dosyalar: 'Belgeler ve fotoğraflar ekleniyor',
      dogrulama: 'Yedek denetleniyor',
      kopya: 'Yedek klasörüne kopyalanıyor',
    },
    hatalar: {
      'yer-yok': 'Bilgisayarda yeterli boş yer yok. Yer açıp yeniden deneyin.',
      'klasor-yok': 'Yedek klasörüne ulaşılamadı.',
      dogrulama: 'Yedek denetlenirken bir sorun çıktı. Yeniden deneyin.',
      iptal: 'Yedek yarıda bırakıldı.',
      bilinmeyen: 'Yedek alınamadı. Lütfen yeniden deneyin.',
    },
    // Uyarı şeridi (G14): üç uyarı, her biri ayrı metin ve ayrı eylemle.
    seritEtiketi: 'Yedek uyarısı',
    serit: {
      'yedek-alinamadi': 'Son yedek alınamadı. Yeni değişiklikler henüz hiçbir yedekte yok.',
      'klasore-yazilamiyor':
        'Yedekler birkaç gündür yedek klasörüne kopyalanamıyor. Şimdilik yalnız bu bilgisayarda duruyorlar.',
      'klasor-yok':
        'Yedek klasörü seçilmedi. Yedekler yalnız bu bilgisayarda duruyor; bilgisayar bozulursa verilerle birlikte kaybolur.',
    },
    yenidenDene: 'Yeniden dene',
    klasoruAc: 'Yedekleme sayfasını aç',
    klasorSec: 'Klasör seç',
    klasorDegistir: 'Klasörü değiştir',
    hatirlat: '30 gün sonra hatırlat',
    hatirlatilacak: '30 gün sonra yeniden hatırlatılacak.',
    islemHatasi: 'İşlem tamamlanamadı. Lütfen tekrar deneyin.',
    // Ayarlar → Okul → Yedekleme (G16).
    sayfa: {
      sonYedekBaslik: 'Son yedek',
      sonYedekAciklama:
        'İLK ADIM, program kapanırken ve gün içinde veriler değiştiyse kendiliğinden yedek alır. Yedekler parolayla şifrelenir.',
      tarih: 'Tarih',
      boyut: 'Boyut',
      boyutDegeri: (mb: string) => `${mb} MB`,
      hicYokBaslik: 'Henüz yedek alınmadı',
      hicYokAciklama: 'İlk yedeği hemen almak için "Şimdi yedekle" düğmesine basın.',
      suruyor: (adim: string) => `Yedek alınıyor: ${adim}`,
      sonHata: (neden: string) => `Son deneme başarısız oldu. ${neden}`,
      simdiYedekle: 'Şimdi yedekle',
      alindi: 'Yedek alındı ve yedek klasörüne kopyalandı.',
      kopyaOlmadi: 'Yedek alındı ama yedek klasörüne kopyalanamadı. İLK ADIM kısa süre sonra yeniden dener.',
      klasorsuzAlindi: 'Yedek alındı. Yedek klasörü seçilmediği için yalnız bu bilgisayarda duruyor.',
      saklama:
        'Bu bilgisayarda son 7 günün yedeği saklanır. Yedek klasöründe son 3 günün ve önceki 4 haftanın birer yedeği durur; 35 günden eski yedekler silinir.',
      klasorBaslik: 'Yedek klasörü',
      klasorAciklama: 'Her yedeğin bir kopyası bu klasöre konur. Böylece bilgisayar bozulsa da yedekleriniz kaybolmaz.',
      klasor: 'Klasör',
      klasorSecilmedi: 'Yedek klasörü seçilmedi. Yedekler yalnız bu bilgisayarda duruyor.',
      sonKopya: 'Klasöre son kopya',
      kopyaYok: 'Henüz kopyalanmadı',
      kopyaBekliyor: 'Son yedek klasöre henüz kopyalanmadı. İLK ADIM birkaç dakikada bir yeniden dener.',
      bekleme:
        'Yedek klasörü Google Drive içindeyse kopyaları Google Drive kendi programıyla gönderir; İLK ADIM bu gönderimi göremez. Gönderim bitene dek bilgisayarı bir süre açık bırakın.',
      yukleniyor: 'Yedek durumu okunuyor',
      okunamadi: 'Yedek durumu okunamadı.',
    },
    // Klasör seçiminin sonuçları (kapı adımı ve sayfa ortak).
    klasorSonuc: {
      secildi: 'Yedek klasörü seçildi.',
      yazilamiyor: 'Bu klasöre yazılamıyor. Başka bir klasör seçin.',
      'uygun-degil': 'Bu klasör İLK ADIM\'ın kendi verilerinin bulunduğu yere çok yakın. Başka bir klasör seçin.',
      bilinmeyen: 'Klasör seçilemedi. Lütfen yeniden deneyin.',
    },
    // Kapı sayfası: ilk kurulumun son adımı (P3-1).
    adim: {
      baslik: 'Yedekler nereye kopyalansın?',
      aciklama:
        'İLK ADIM her gün bu bilgisayarda yedek alır. Bilgisayar bozulursa bu yedekler de kaybolur; bu yüzden her yedeğin bir kopyası başka bir yerde durmalı.',
      oneri:
        'Bu bilgisayarda Google Drive kuruluysa onun içinden bir klasör seçin. Böylece yedeklerin bir kopyası bilgisayarın dışında da saklanır.',
      klasorSec: 'Klasör seç',
      simdilikGec: 'Şimdilik geç',
      gecNotu: 'Geçerseniz yedekler yalnız bu bilgisayarda kalır. İLK ADIM 30 gün sonra yeniden hatırlatır.',
      secilen: 'Seçilen klasör',
      degistir: 'Başka klasör seç',
      devam: 'Devam',
    },
    // Kapanış ekranı (G4, P3-2).
    kapanis: {
      baslik: 'Yedek alınıyor',
      aciklama: 'İLK ADIM kapanmadan önce verilerinizi yedekliyor. Bitince program kendiliğinden kapanır.',
      hazirlaniyor: 'Hazırlanıyor',
      ilerlemeEtiketi: 'Yedek adımı',
      hataBaslik: 'Yedek alınamadı',
      yenidenDene: 'Yeniden dene',
      yedeklemedenKapat: 'Yedeklemeden kapat',
      yedeklemedenNotu: 'Yedeklemeden kapatırsanız İLK ADIM bir sonraki açılışta yedeği kendiliğinden alır.',
      bekleme:
        'Yedek klasörünüz Google Drive içindeyse program kapandıktan sonra bilgisayarı bir süre açık bırakın; kopyayı Google Drive kendi programıyla gönderir.',
    },
  },
  // Y8-3 kartı P3-4 (G17): Hesabım → Uygulama kilidi kartında kurtarma anahtarını yenileme.
  kurtarmaYenileme: {
    dugme: 'Kurtarma anahtarını yenile',
    aciklama: 'Kurtarma anahtarı kaybolduysa ya da başkasının eline geçtiyse yenisini oluşturun.',
    parolaOnerisi: 'Parolanız başkasının eline geçtiyse kurtarma anahtarını da yenileyin.',
    pencereBaslik: 'Kurtarma anahtarını yenile',
    pencereAciklama:
      'Devam etmek için uygulama parolasını girin. Yeni anahtar bir kez gösterilir; yazdığınızı onaylayınca geçerli olur.',
    eskiYedekler:
      'Bugüne dek alınan yedekler eski kurtarma anahtarıyla açılır. Eski anahtarı o yedekler durdukça saklayın.',
    parola: 'Uygulama parolası',
    olustur: 'Yeni anahtar oluştur',
    vazgec: 'Vazgeç',
    yenilendi: 'Kurtarma anahtarı yenilendi.',
    hata: 'Kurtarma anahtarı yenilenemedi. Lütfen tekrar deneyin.',
  },
  // Y8-4 kartı P3 (G15 – G18): geri yükleme sihirbazı, ilerleme ve sonuç ekranı, kopyayı kapatma. `yalnizKendi` ve
  // `ikisiDeYok` söylenmesi zorunlu iki cümledir (G17, BİREBİR). Ayar aramasındaki YEREL kopyalar
  // `features/settings/ayar-dizini.ts`te (`ayar-geri-yukleme`, `ayar-kopya-kapat`); değişirse elle eşitlenir.
  geriYukleme: {
    // Kapı ekranlarından ve Ayarlar'dan giriş.
    dugme: 'Yedekten geri yükle',
    acilamadi: 'Geri yükleme ekranı açılamadı. Lütfen yeniden deneyin.',
    acilmadi: 'Geri yükleme ekranı açılmadı. Hiçbir şey değişmedi.',
    kurulumGirisi: 'Okulunuzun kayıtları daha önce İLK ADIM ile tutulduysa baştan girmeniz gerekmez.',
    kurulumDugmesi: 'Elimde yedek var',
    kilitBozukNotu: 'Elinizde bir yedek ve o yedeğin parolası varsa kaldığınız yerden devam edebilirsiniz.',
    sirKurtarmaNotu: 'Kurtarma anahtarınız yanınızda değilse elinizdeki bir yedeği parolasıyla geri yükleyebilirsiniz.',
    vazgec: 'Vazgeç',
    nedenler: {
      gunluk: 'Günlük yedek',
      kapanis: 'Program kapanırken alındı',
      elle: 'Elle alındı',
      'kopya-kapat': 'Kopya kapatılırken alındı',
      guncelleme: 'Güncellemeden önce alındı',
      goc: 'Yeni sürüm açılmadan önce alındı',
      imha: 'Kayıtlar silinmeden önce alındı',
      'geri-yukleme': 'Geri yüklemeden önce alındı',
    },
    yerler: {
      bilgisayar: 'Bu bilgisayarda',
      klasor: 'Yedek klasöründe',
      secilen: 'Seçtiğiniz dosya',
    },
    boyut: (mb: string) => `${mb} MB`,
    // Sınama, dosya seçme ve geri yükleme ortak hata metinleri.
    hatalar: {
      'guvenlik-yedegi': 'Önce bu bilgisayardaki verilerin yedeği alınmalıydı ama alınamadı. Bu yüzden geri yükleme başlatılmadı.',
      'anahtar-yanlis': 'Parola ya da kurtarma anahtarı yanlış. Yedeğin alındığı gün geçerli olanı girin.',
      bozuk: 'Bu dosya bozuk ya da bir İLK ADIM yedeği değil. Başka bir yedek seçin.',
      'surum-yeni': 'Bu yedek İLK ADIM\'ın daha yeni bir sürümüyle alınmış. Önce programı güncelleyin.',
      okunamadi:
        'Yedek dosyası okunamadı. Dosya bilgisayara henüz inmemiş olabilir; inmesini bekleyip yeniden deneyin.',
      'yer-yok': 'Bilgisayarda yeterli boş yer yok. Yer açıp yeniden deneyin.',
      kurulamadi: 'Yedekteki veriler kurulurken bir sorun çıktı. Yeniden deneyin; olmazsa başka bir yedek seçin.',
    },
    sec: {
      baslik: 'Yedekten geri yükle',
      baslikKurulum: 'Yedekten kur',
      aciklama: 'Yüklemek istediğiniz yedeği seçin. En yeni yedek en üsttedir.',
      yalnizKendi: 'Yalnız kendi aldığınız yedeği seçin.',
      listeEtiketi: 'Yedekler',
      yukleniyor: 'Yedekler aranıyor',
      bosBaslik: 'Bu bilgisayarda yedek yok',
      bosAciklama: 'Yedeğiniz taşınabilir bellekte ya da başka bir klasördeyse "Başka dosya seç" düğmesiyle gösterin.',
      listeOkunamadi: 'Yedekler okunamadı.',
      tekrarDene: 'Yeniden dene',
      klasorOkunamadi: 'Yedek klasörüne ulaşılamadı. Yalnız bu bilgisayardaki yedekler gösteriliyor.',
      devam: 'Devam',
      baskaDosya: 'Başka dosya seç',
      baslatilamadi: 'Geri yükleme başlatılamadı. Yedeği yeniden seçip deneyin.',
    },
    anahtar: {
      baslik: 'Yedeğin parolasını girin',
      aciklama: 'Her yedek, alındığı gün geçerli olan uygulama parolasıyla ya da kurtarma anahtarıyla açılır.',
      turEtiketi: 'Yedeği neyle açacaksınız?',
      parola: 'Uygulama parolası',
      kurtarma: 'Kurtarma anahtarı',
      parolaAlani: 'Yedeğin alındığı günkü parola',
      kurtarmaAlani: 'Yedeğin alındığı günkü kurtarma anahtarı',
      ikisiDeYok:
        'Parolanızı da kurtarma anahtarınızı da bilmiyorsanız bu yedek açılamaz; destek de açamaz.',
      devam: 'Yedeği aç',
      baskaYedek: 'Başka yedek seç',
    },
    ozet: {
      baslik: 'Geri yüklemeden önce okuyun',
      baslikKurulum: 'Kurmadan önce okuyun',
      aciklama: 'Henüz hiçbir şey değişmedi.',
      yedek: 'Seçtiğiniz yedek',
      sonDegisiklik: 'Bu bilgisayardaki son değişiklik',
      okunamadi: 'Okunamadı',
      silinecek: (bas: string, son: string, sure: string) =>
        `${bas} ile ${son} arasında girilen kayıtlar (${sure}) silinecek.`,
      azSure: '1 saatten az',
      saat: (n: number) => `yaklaşık ${n} saat`,
      gun: (n: number) => `yaklaşık ${n} gün`,
      degisiklikYok: 'Bu yedekten sonra değişiklik yapılmamış.',
      yedekYeni: 'Seçtiğiniz yedek, bu bilgisayardaki son değişiklikten daha yeni tarihli.',
      degisiklikOkunamadi:
        'Bu bilgisayardaki son değişikliğin ne zaman yapıldığı okunamadı. Yedeğin tarihinden sonra girilen kayıtlar varsa silinecek.',
      sonYedek: (tarih: string) => `Bu bilgisayarda alınan son yedek: ${tarih}`,
      okulYok: 'Bu bilgisayarda henüz okul kaydı yok. Silinecek bir şey yok.',
      baskaKurulum:
        'Bu yedek başka bir kurulumda alınmış. O kopya kullanılırken bu bilgisayarda yaptığınız değişiklikler yedekte yoktur.',
      // Y8-5 kartı G19 (K-Y8-25 a): "Yedekten kur" yolunda yalnız ilk cümle (bu bilgisayarda henüz kayıt yok).
      baskaKurulumKisa: 'Bu yedek başka bir kurulumda alınmış.',
      neOlacak: 'Ne olacak?',
      yerineGecer: 'Bu bilgisayardaki bütün kayıtların, belgelerin ve fotoğrafların yerini yedektekiler alır.',
      yuklenir: 'Yedekteki bütün kayıtlar, belgeler ve fotoğraflar bu bilgisayara yüklenir.',
      guvenlikYedegi:
        'Başlamadan önce bu bilgisayardaki verilerin yedeği alınır. Yanlış yedek seçerseniz o yedeğe dönebilirsiniz.',
      kenaraAlinir:
        'Bu bilgisayardaki veriler açılamadığı için önceden yedeği alınamıyor. Veriler bir kenarda 30 gün saklanır, sonra kendiliğinden silinir.',
      kapatmaYedegi: 'Bu kopya kapatılırken yedeği alınmıştı; o yedek yerinde durur.',
      parolaAyni: 'Uygulama parolanız ve kurtarma anahtarınız değişmez.',
      parolaDegisir: 'Yedeğin alındığı günkü uygulama parolası ve kurtarma anahtarı geçerli olur.',
      geriYukle: 'Geri yükle',
      kur: 'Kur',
      baskaYedek: 'Başka yedek seç',
    },
    ilerleme: {
      baslik: 'Yedek geri yükleniyor',
      aciklama: 'Bu işlem birkaç dakika sürebilir. Bitince sonucu burada görürsünüz.',
      kapatmayin: 'Bilgisayarı kapatmayın.',
      etiket: 'Geri yükleme adımı',
      adimlar: {
        'guvenlik-yedegi': 'Bu bilgisayardaki verilerin yedeği alınıyor',
        denetim: 'Seçtiğiniz yedek denetleniyor',
        kurulum: 'Kayıtlar yükleniyor',
        dosyalar: 'Belgeler ve fotoğraflar yükleniyor',
        tamamlama: 'Son hazırlıklar yapılıyor',
      },
    },
    sonuc: {
      tamamBaslik: 'Geri yükleme tamamlandı',
      tamamAciklama: (tarih: string) => `Program artık ${tarih} tarihli yedekteki kayıtlarla çalışıyor.`,
      parolaAyni: 'Uygulama parolanız ve kurtarma anahtarınız değişmedi.',
      parolaDegisti: 'Artık yedeğin alındığı günkü uygulama parolası ve kurtarma anahtarı geçerli.',
      hataBaslik: 'Yedek geri yüklenemedi',
      hataAciklama: 'Bu bilgisayardaki verileriniz değişmedi.',
      devam: 'Devam',
    },
    // Açılış hata ekranı (G8, G18).
    guncellemeNotu:
      'Bu hata güncellemeden sonra başladıysa önceki sürümü yeniden kurun; verileriniz güncellemeden önceki hâlindedir. Yine açılmazsa güncellemeden önce alınan yedeği geri yükleyin.',
    onceki: {
      aciklama: 'Geri yüklediğiniz yedek açılamadı. Geri yüklemeden önceki verileriniz bu bilgisayarda duruyor.',
      dugme: 'Önceki verilere dön',
      onayBaslik: 'Önceki verilere dönülsün mü?',
      onayAciklama:
        'Program geri yüklemeden önceki kayıtlarla açılacak. Geri yüklediğiniz yedek dosyası silinmez; onu sonra yeniden yükleyebilirsiniz.',
      onayla: 'Önceki verilere dön',
      hata: 'Önceki verilere dönülemedi. Lütfen yeniden deneyin.',
    },
    // Ayarlar → Okul → Yedekleme'deki kart.
    kart: {
      baslik: 'Yedekten geri yükle',
      aciklama:
        'Seçtiğiniz yedekteki kayıtlar bu bilgisayardaki kayıtların yerine geçer. Silinecek kayıtlar size önceden gösterilir; siz onaylamadan hiçbir şey değişmez.',
    },
  },
  // Y8-5 kartı P3 (G14 – G18): güncelleme şeridi, onay penceresi, Ayarlar → Okul → Güncelleme sayfası ve kapı
  // sayfasının `guncelleniyor` ekranı. "İnternet" sözcüğü geçmez (`tests/yerel-anlatim-bekcisi.test.ts`). Ayar
  // aramasındaki YEREL kopyalar `features/settings/ayar-dizini.ts`te (`ayar-guncelleme`, `ayar-guncelleme-kur`);
  // değişirse elle eşitlenir.
  guncelleme: {
    seritEtiketi: 'Güncelleme bildirimi',
    serit: (surum: string) => `Yeni sürüm hazır: ${surum}`,
    guncelle: 'Güncelle ve yeniden başlat',
    engeller: {
      toren: 'Kura töreni ekranı açıkken güncelleme kurulamaz. Tören ekranı kapanınca güncelleyebilirsiniz.',
      'yedek-suruyor': 'Şu anda yedek alınıyor. Yedek bitince güncelleyebilirsiniz.',
    },
    onay: {
      baslik: 'Yeni sürüm kurulsun mu?',
      surum: (surum: string) => `Kurulacak sürüm: ${surum}`,
      notlarBaslik: 'Bu sürümde neler var?',
      bilgi: 'Önce yedek alınır, sonra program kapanır ve yeni sürümle yeniden açılır.',
      sonra: 'Sonra',
      yenidenDene: 'Yeniden dene',
      yedekAlinamadi: (neden: string) => `Yedek alınamadığı için güncelleme başlatılmadı. ${neden}`,
      kurulamadi:
        'Güncelleme başlatılamadı. Program şimdiki sürümüyle çalışmayı sürdürüyor; biraz sonra yeniden deneyin.',
      hata: 'İşlem tamamlanamadı. Lütfen tekrar deneyin.',
    },
    sayfa: {
      surumBaslik: 'Sürüm ve güncelleme',
      surumAciklama:
        'İLK ADIM yeni sürümü günde bir kez kendiliğinden arar ve indirir. Kurulum yalnız siz istediğinizde başlar.',
      kuruluSurum: 'Kurulu sürüm',
      sonDenetim: 'Son denetim',
      henuzDenetlenmedi: 'Henüz denetlenmedi',
      durumEtiketi: 'Güncelleme durumu',
      durumlar: {
        guncel: 'Program güncel.',
        denetleniyor: 'Yeni sürüm aranıyor.',
        indiriliyor: (surum: string, yuzde: number) => `${surum} sürümü indiriliyor: %${yuzde}`,
        hazir: (surum: string) => `Yeni sürüm hazır: ${surum}`,
      },
      denetle: 'Denetle',
      hatalar: {
        baglanti:
          'Yeni sürüm olup olmadığı öğrenilemedi. Bilgisayar ağa bağlı değilse bağlandıktan sonra yeniden deneyin.',
        dogrulama:
          'İndirilen güncelleme dosyası doğrulanamadığı için kurulmayacak. Yeniden denetleyin.',
        bilinmeyen: 'Yeni sürüm bulundu ama indirilemedi. Biraz sonra yeniden denetleyin.',
      },
      kapali: 'Güncelleme yalnız kurulum dosyasıyla yüklenen programda kullanılabilir.',
      kurBaslik: 'Güncellemeyi kur',
      kurAciklama:
        'Yeni sürüm indirilince burada ve ekranın üstünde görünür. Kurmadan önce verilerinizin yedeği alınır.',
      kurulacakYok: 'Kurulmayı bekleyen yeni sürüm yok.',
      yukleniyor: 'Güncelleme durumu okunuyor',
      okunamadi: 'Güncelleme durumu okunamadı.',
    },
    kuruluyor: {
      baslik: 'Güncelleme kuruluyor',
      aciklama: 'Program kapanacak ve yeniden açılacak; bilgisayarı kapatmayın.',
      etiket: 'Güncelleme kuruluyor',
    },
  },
  kopyaKapatma: {
    kart: {
      baslik: 'Bu kopyayı kapat',
      aciklama:
        'Okul bilgisayarı bozulduğu için İLK ADIM\'ı bir süre bu bilgisayarda kullandıysanız ya da okul bilgisayarını değiştiriyorsanız, işiniz bitince bu kopyayı kapatın. Böylece iki bilgisayara ayrı ayrı kayıt girilmez.',
      dugme: 'Yedek al ve bu kopyayı kapat',
      klasorGerekli: 'Önce yukarıdan bir yedek klasörü seçin. Kayıtlar öbür bilgisayara bu klasörle taşınır.',
      onayBaslik: 'Bu kopya kapatılsın mı?',
      onayAciklama:
        'Önce yedek alınır ve yedek klasörüne kopyalanır. Sonra bu bilgisayarda İLK ADIM kullanılamaz; yalnız bir yedek geri yüklenirse yeniden açılır.',
      onayla: 'Yedek al ve kapat',
      klasorYok: 'Yedek klasörü seçilmediği için kopya kapatılmadı.',
      hata: 'Kopya kapatılamadı. Lütfen yeniden deneyin.',
    },
    suruyor: {
      baslik: 'Bu kopya kapatılıyor',
      aciklama: 'Son yedek alınıp yedek klasörüne kopyalanıyor. Bilgisayarı kapatmayın.',
      hazirlaniyor: 'Hazırlanıyor',
      etiket: 'Kapatma adımı',
      hataBaslik: 'Kopya kapatılamadı',
      hataAciklama: 'Yedek, yedek klasörüne konamadığı için bu kopya açık kaldı. Kayıtlarınız yerinde duruyor.',
      yenidenDene: 'Yeniden dene',
      vazgec: 'Vazgeç',
    },
    kapali: {
      baslik: 'Bu kopya kapatıldı',
      aciklama: (tarih: string) => `İLK ADIM bu bilgisayarda ${tarih} tarihinde kapatıldı. Kayıtlarınız son yedekte.`,
      aciklamaTarihsiz: 'İLK ADIM bu bilgisayarda kapatıldı. Kayıtlarınız son yedekte.',
      sirada: 'Şimdi sırayla şunları yapın',
      adimlar: [
        'Yedek klasörünün eşitlenmesini bekleyin. Bitene dek bu bilgisayarı açık bırakın.',
        'Okul bilgisayarında Ayarlar → Yedekleme sayfasını açın, "Yedekten geri yükle" ile en yeni yedeği yükleyin.',
        'Okul bilgisayarında son girdiğiniz kayıtların yerinde olduğunu denetleyin.',
        'Bu bilgisayardan İLK ADIM\'ı "Verileri de sil" seçeneğiyle kaldırın.',
      ],
      yanlislikla: 'Kopyayı yanlışlıkla kapattıysanız en yeni yedeği geri yükleyin; kayıtlarınız kaybolmaz.',
    },
  },
} as const;
