// features/dashboard/messages.ts
// §10.7: kullanıcıya görünen tüm metinler burada, JSX'e gömülmez. Aşama 10
// Görev 10 (routes/dashboard.tsx) — Genel Durum paneli; bu dosya panelin
// TEK metin kaynağı (attendance/announcements messages.ts'lerdeki metinlerle
// kelime düzeyinde örtüşse de BİLEREK burada AYRI tutulur — brief AYNEN:
// "tüm panel metinleri buraya").
export const DASHBOARD_METIN = {
  baslik: 'Genel Durum',
  // G93-D-1 Görev A1 — /` PageContainer description'ı (Dalga E'de bağlanır;
  // bu koşuda route dosyasına DOKUNULMAZ, yalnız sözlük anahtarı eklenir).
  aciklama: 'Bugünün özeti: dikkat gerektiren işler, yoklama ve aidat durumu.',
  // Bugünkü yoklama özeti — 4 küçük çip (DashboardStats.todayPresent/Absent/
  // Late/Excused, AYRIŞTIRMADAN DEĞİL — task-10-brief AYNEN).
  bugun: {
    baslik: 'Bugün',
    present: 'Geldi',
    absent: 'Gelmedi',
    late: 'Geç geldi',
    excused: 'İzinli',
  },
  // Stat bileşenli sayı kartları (Aktif Öğrenci / Sınıf / Personel).
  istatistik: {
    aktifCocuk: 'Aktif Öğrenci',
    sinif: 'Sınıf',
    personel: 'Personel',
  },
  // Uyarı kartı (classesWithoutReportToday > 0 iken
  // görünür, N=0'da kart HİÇ render edilmez) — /reports/new'e Link.
  raporsuzSinif: {
    aciklama: 'Bugün için henüz rapor girilmemiş sınıflar var.',
    aksiyon: 'Rapor Yaz',
  },
  // Yoklama eylem kartı (Y4-1'den beri kurucu / yönetici panosunda; anahtar adı
  // öğretmen döneminden kalır).
  ogretmen: {
    // G28 Adım 4 Tur 3 · C1 — yoklama-eylem-karti.tsx'in TEK metin kaynağı.
    // "eylem" fiil + gerçeği söyler (buton "Yoklamaya Git" yazar, "Tümünü
    // İşaretle" gibi henüz yapılmamış bir eylemi VAAT ETMEZ). "ozet" durum
    // özetinin KENDİSİ — kartın büyük/tabular-mono rakamı budur, canlı sayaç
    // DEĞİL (bileşen yorumuna bkz.). REVİZYON 2026-08-18, G28 Adım 4 Tur 4 ·
    // C2 (kullanıcı kararı, Tur 3 onayı ekiyle) — "12 / 30" çıplak oranı
    // bağlamsız görünüyordu; "işaretlendi" fiili eklendi, sayı NE olduğunu
    // kendi başına söylüyor artık.
    yoklamaKarti: {
      baslik: 'Yoklama al',
      aciklama: 'Sınıflarınızın bugünkü yoklamasını buradan işaretleyin.',
      ozet: (isaretlenen: number, toplam: number) => `${isaretlenen} / ${toplam} işaretlendi`,
      eylem: 'Yoklamaya Git',
    },
  },
  // Son 5 duyuru — fetchAnnouncements varsayılan 20 çeker, burada yalnız
  // başlık+tarih listesi (YAGNI, task-10-brief AYNEN: announcements/
  // index.tsx'in sadeleştirilmiş hali) + /announcements Link'i.
  duyurular: {
    baslik: 'Son Duyurular',
    tumunuGor: 'Tümünü Gör',
    bos: {
      baslik: 'Henüz duyuru yok',
      aciklama: 'Yeni duyurular burada görünecek.',
    },
  },
  // Ekran-seviyesi sorgu hatası (durumlar: yükleniyor/boş/hata).
  hata: {
    baslik: 'Genel Durum yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  // Aidat kartları (Aşama 11 Görev 11) — `fees.manage` iznine bağlı
  // görünür. Değerler (overdueInvoices/monthCollected) EK
  // SORGU GEREKTİRMEZ — zaten `stats`'ta (v_dashboard_stats, Görev 5)
  // hazır. Geciken Fatura N>0 iken /fees'e Link taşır — /fees durum
  // filtresini URL'DEN OKUMADIĞI için (routes/fees/index.tsx `useState`,
  // `useSearchParams` YOK) `?status=overdue` YERİNE düz `/fees` + açıklayıcı
  // not (Stat'ın `hint` alanı).
  aidat: {
    gecikenFatura: 'Geciken Fatura',
    gecikenIncele: 'Faturaları görüntülemek için tıkla',
    buAyTahsilat: 'Bu Ay Tahsilat',
  },
  // Y4-1 F3 — kurucu / yönetici panosundaki katlanabilir "Finans" bölümü
  // (gelir-gider grafiği + tahsilat özeti + gider kategori kırılımı).
  finansBolumu: {
    baslik: 'Finans',
    aciklama: 'Son 12 ayın gelir, gider ve tahsilat özeti.',
  },
  // G20 Faz 5B (B3) — çok kampüslü org + "Tüm kampüsler" seçiliyken manşetin
  // ALTINDAKİ kampüs kırılım tablosu (mevcut Card/tablo, DataTable/yeni
  // grafik YOK).
  kirilim: {
    baslik: 'Kampüs Bazlı Durum',
    aciklama: 'Her kampüsün bugünkü ve bu ayki durumu ayrı ayrı.',
    kolonlar: {
      kampus: 'Kampüs',
      aktifCocuk: 'Aktif Öğrenci',
      sinif: 'Sınıf',
      bugunGeldi: 'Bugün Geldi',
      bugunGelmedi: 'Bugün Gelmedi',
      gecikenFatura: 'Geciken Fatura',
      buAyTahsilat: 'Bu Ay Tahsilat',
    },
  },

  // ══════════════════════════════════════════════════════════════════
  // G30 Faz 3 — pano blokları. Aşağıdaki bloklar mevcut
  // anahtarları YENİDEN ADLANDIRMAZ, yalnız EKLER (kart §5 AYNEN).
  // ══════════════════════════════════════════════════════════════════

  // Rol banner'ı (§4) — "Hoş geldin" + açıklama.
  // Y4-8 F8 — kurucu ve yönetici aynı nötr selamlamayı görür (`yonetici` metni ikisine ortak).
  // Y4-9b — muhasebe ve öğretmen açıklamaları panoyla birlikte kalktı (o tarihteki rol kapısıyla; kapı Y5-5b'de kalktı).
  banner: {
    selamlama: (isim: string) => `Hoş geldiniz, ${isim}.`,
    varsayilanIsim: 'Kullanıcı',
    aciklama: {
      yonetici: 'Okulun bugünkü durumu ve bekleyen işler aşağıda.',
    },
  },

  // "Dikkat Gerektirenler" (kurucu / yönetici) —
  // get_pending_counts RPC'sinin anahtarlarıyla BİREBİR (features/
  // notifications/api.ts:PendingCounts) — notification-bell.tsx'in
  // LAYOUT_METIN.bildirim.satir sözlüğüyle KELİME düzeyinde örtüşür ama
  // BİLEREK AYRI tutulur (dashboard kendi metin dosyasında AYRI kopya —
  // dosya başı ilkesi AYNEN, components/layout Faz 2'nin dondurulmuş
  // kabuk dosyası, oradan import EDİLEMEZ).
  dikkat: {
    baslik: 'Dikkat Gerektirenler',
    satir: {
      mazeret: 'Bekleyen mazeretler',
      izin: 'Bekleyen izin talepleri',
      uyari: 'Bekleyen devamsızlık uyarıları',
      gecikenFatura: 'Geciken faturalar',
      bayatRiza: 'Eksik/bayat rıza kayıtları',
      // G45 Faz 3 Görev 6 (spec §8, E28) — KURUCU_SATIRLARI satırı.
      // ⚠ Sayaç ÇOCUK sayar, belge DEĞİL (features/notifications/api.ts:
      // PendingCounts başlık yorumu AYNEN) — "eksik belge: N" YAZILMAZ.
      eksikEvrak: 'Eksik evrakı olan çocuk',
      // Y4-2 — KURUCU_SATIRLARI: takip günü gelmiş, tamamlanmamış görüşme notu.
      gorusmeTakip: 'Takip bekleyen görüşme',
    },
    // G112 K-G112-4 — eğitim yılı ayarı bayatlayınca (yıl devri yapılmamış) kurucu/
    // yönetici panosunda sayaç satırlarının SONUNA eklenen hatırlatma satırı. Bir
    // sayaç DEĞİLDİR (get_pending_counts'ta karşılığı yok): rozet sayı değil metindir.
    yilDevri: {
      etiket: 'Eğitim yılını devredin',
      rozet: 'Bekliyor',
    },
  },

  // Kurucu — "tıklanır stat" ihtiyacı AYRI bir kopya kart AÇMADAN karşılanır
  // (routes/dashboard.tsx'in mevcut Aktif Öğrenci/Sınıf/Personel Stat'ları
  // Link'e sarılır, metin İSTATİSTİK sözlüğünden AYNEN gelir — bu
  // yüzden burada AYRI bir `istatistik` alt-sözlüğü YOK, ikinci bir kopya
  // metin çift-eşleşme test kırılmasına yol açardı, dosya başı yorumuna
  // bkz.). Kura kartı + genişleyen başvuru satırı + mini finans grafiği.
  // Y4-8 F9 — kurucu ve yönetici tek "Kura" kartını görür; hazırlık maddeleri
  // (`yonetici.kuraHazirlik`) kartın "Hazırlık" alt başlığı altındadır.
  kurucu: {
    kura: {
      baslik: 'Kura',
      donem: (donem: string) => `${donem} dönemi`,
      goruntule: 'Kuraya Git',
      hazirlikBaslik: 'Hazırlık',
      basvurulariGoster: 'Son başvuruları göster',
      basvurulariGizle: 'Son başvuruları gizle',
      basvuruYok: 'Bu dönem için henüz başvuru yok.',
      // G30 Faz 5/D — gerçek geri sayım (kura.status='draft' + planned_date
      // DOLU iken gösterilir; drawn/approved'ta veya planned_date NULL'ken
      // BU SATIR hiç render edilmez — Faz 3'ün "gerçek geri sayım kurulamaz"
      // gerekçesi artık YALNIZ planned_date NULL olan kuralar için geçerli).
      sayac: {
        kalanGun: (gun: number) => `${gun.toLocaleString('tr-TR')} gün kaldı`,
        bugun: 'Bugün',
        tarihGecti: 'Tarih geçti',
      },
      // G41 Kura v2 Görev 15 (§6.1 son madde) — `locked` durumundaki SAAT
      // hassasiyetli tören geri sayımı (draft'ın gün-hassasiyetli `sayac`
      // ailesinden AYRI — `geriSayimBicimle`nin biçimlediği metin DOĞRUDAN
      // buraya geçer, ikinci bir sayı biçimlendirmesi YAPILMAZ).
      torenGeriSayimi: (metin: string) => `Törene kalan: ${metin}`,
    },
    finans: {
      baslik: 'Gelir-Gider (Son 12 Ay)',
      gelir: 'Gelir',
      gider: 'Gider',
      // G93-A Görev A4 — tüm aylar sıfırken (yeni org, hiç işlem yok) çubuk
      // yerine gösterilen açıklayıcı boş-durum metni.
      bos: 'Son 12 ayda gelir ya da gider kaydı yok.',
    },
  },

  // Yönetici — Bugünkü Görevler + Günün Akışı + Kura hazırlık maddeleri + Servis.
  yonetici: {
    gorevler: {
      baslik: 'Bugünkü Görevler',
      hepsiTamam: 'Bugün için bekleyen görev yok.',
      // G93-E (Görev B1d) — beş madde eskiden emir kipiyle ("…incele",
      // "…takip et") yazılmıştı; `raporsuzSinif` (aşağıda, DEĞİŞMEDİ) ise
      // hitapsız bir DURUM bildirimiydi ("…bekliyor"). Altı madde artık AYNI
      // tonda (hitapsız durum bildirimi); fonksiyon imzaları DEĞİŞMEDİ.
      madde: {
        mazeret: (n: number) => `${n} mazeret talebi onay bekliyor`,
        izin: (n: number) => `${n} izin talebi onay bekliyor`,
        uyari: (n: number) => `${n} devamsızlık uyarısı onay bekliyor`,
        gecikenFatura: (n: number) => `${n} fatura gecikmiş`,
        bayatRiza: (n: number) => `${n} rıza kaydı güncellenmeli`,
        raporsuzSinif: (n: number) => `${n} sınıfın bugünkü raporu bekliyor`,
      },
    },
    akis: {
      baslik: 'Günün Akışı',
      simdiEtiketi: 'ŞİMDİ',
      // Ders/gün programı tablosu repoda YOK (devir maddesi) — sabit,
      // tipik bir anaokulu günü. Saatler İstanbul yerel saatidir.
      dilimler: [
        { baslik: 'Karşılama', baslangic: '08:00', bitis: '09:00' },
        { baslik: 'Kahvaltı', baslangic: '09:00', bitis: '09:30' },
        { baslik: 'Etkinlik', baslangic: '09:30', bitis: '11:30' },
        { baslik: 'Öğle Yemeği', baslangic: '11:30', bitis: '12:30' },
        { baslik: 'Uyku/Dinlenme', baslangic: '13:00', bitis: '14:30' },
        { baslik: 'İkindi Kahvaltısı', baslangic: '15:00', bitis: '15:30' },
        { baslik: 'Veli Teslimi', baslangic: '16:00', bitis: '18:00' },
      ] as const,
    },
    // G41 Kura v2 Görev 15 (§6.1 son madde AYNEN — "checklist v2: maddeler
    // kurallar/gruplar tanımlı, sınıf eşleşmesi, tören saati, kilit, tören")
    // — v1'in havuz/kontenjan/kriterler/kilitli DÖRTLÜSÜ bu BEŞLİYLE
    // DEĞİŞTİRİLDİ (criteria v2'de kontenjan artık GRUP BAŞINA taşınıyor,
    // "havuz" ölçütü BEŞ maddenin hiçbirinde tekrarlanmaz — dashboard'ın
    // KENDİ havuz önizlemesi zaten AYRI bir yerde gösteriliyor).
    kuraHazirlik: {
      kurallarTanimli: 'Yaş grupları tanımlı',
      kurallarTanimliDegil: 'Yaş grupları tanımlanmamış',
      siniflarEslesti: 'Tüm gruplara sınıf atanmış',
      siniflarEslesmedi: 'Bazı gruplara sınıf atanmamış',
      torenSaatiVar: 'Tören saati belirlendi',
      torenSaatiYok: 'Tören saati belirlenmedi',
      kilitli: 'Kura kilitlendi',
      kilitliDegil: 'Kura henüz kilitlenmedi',
      toren: 'Tören yapıldı',
      torenYapilmadi: 'Tören henüz yapılmadı',
    },
    servis: {
      baslik: 'Servis Güzergahları',
      ogrenciSayisi: (n: number) => `${n} öğrenci`,
      bos: {
        baslik: 'Henüz servis güzergahı yok',
        aciklama: 'Servis & Taşıma ekranından ilk güzergah eklendiğinde burada listelenir.',
      },
    },
  },

  // Tahsilat özeti + kategori kırılımı (finans-bloklari.tsx; kurucu / yönetici
  // "Finans" bölümü — anahtar adı muhasebe panosu döneminden kalır).
  muhasebeci: {
    tahsilat: {
      baslik: 'Tahsilat Özeti (Son 12 Ay)',
      toplamGelir: 'Toplam Gelir',
      toplamGider: 'Toplam Gider',
      net: 'Net',
      tahsilatOrani: 'Tahsilat Oranı',
    },
    kategori: {
      baslik: 'Gider Kategori Kırılımı',
      bos: {
        baslik: 'Henüz gider kaydı yok',
        aciklama: 'Gelir-Gider ekranından ilk gider kaydı girildiğinde burada listelenir.',
      },
    },
  },
} as const;

// "Etiket: N" — attendance/messages.ts'teki formatOzetEtiketi İLE AYNI kalıp
// (dashboard kendi metin dosyasında AYRI kopyasını tutar, dosya başı notu).
export function formatBugunEtiketi(etiket: string, sayi: number): string {
  return `${etiket}: ${sayi}`;
}

// Uyarı kartının başlığı — sayı DEĞER olarak gömülü, bu yüzden
// sabit metin DEĞİL fonksiyon (children/messages.ts'teki benzer sayaç
// metinleriyle AYNI gerekçe).
export function formatRaporsuzSinifBaslik(sayi: number): string {
  return `Raporu yazılmamış sınıf: ${sayi}`;
}
