export const LAYOUT_METIN = {
  tema: {
    etiketAcik: 'Gündüz',
    etiketKoyu: 'Gece',
    dugmeAria: 'Temayı değiştir',
  },
  // G96-D2 (Kabuk bağlantısı) — üst çubuktaki "Bu ekranda yardım" düğmesi
  // (topbar.tsx), `/help` dışındaki her yolda görünür, o anki ekranın konusunu Yardım
  // Merkezi'nde açar.
  yardim: {
    dugmeAria: 'Bu ekranda yardım',
  },
  // Y7-7 (G5) — üst çubuk kullanıcı menüsü (topbar.tsx); metin giriş ekranının metin dosyasından taşındı.
  kullaniciMenusu: {
    profil: 'Profilim',
  },
  menu: {
    ac: 'Menüyü aç',
    kapat: 'Menüyü kapat',
    anaMenu: 'Ana menü',
    // G93-E (Görev B1) — klavye/ekran okuyucu kullanıcısının Tab ile menüyü
    // baştan baştan geçmeden doğrudan sayfa içeriğine atlaması (WCAG 2.4.1).
    atla: 'İçeriğe atla',
  },
  // Aşama 16 Dalga 0.5 Görev 5 — üst panel (Sabah/Öğle sayaçları) + footer
  // telif bloğu. Eski `kabuk.sistemAltBaslik` anahtarı G13'te kullanıcı
  // onayıyla SİLİNDİ — sidebar header artık lib/brand.ts marka metinlerini
  // kullanır. `telif.portal` artık `URUN_ALT_BASLIK` ile AYNI adı taşır
  // (header'daki alt başlıkla bilerek örtüşür — üç farklı ürün adı sorunu
  // giderildi).
  // G19 Karar 1 (2026-08-11, kullanıcı kararı) — `meb: 'T.C. Millî Eğitim
  // Bakanlığı'` rozeti anahtarı SİLİNDİ: hiçbir kiracı okul gerçek MEB
  // kurumu değil; basılı tebligattan aynı gerekçeyle kaldırılan sahte kurum
  // kimliğinin (B3, commit cb9e4c1) ekrandaki ikiziydi.
  sayac: { sabah: 'Sabah:', ogle: 'Öğle:' },
  telif: {
    mudurluk: (ad: string) => `${ad} Müdürlüğü`,
    portal: 'Okul Yönetim Sistemi',
    yil: '© 2026',
  },
  rozet: {
    asimEtiketi: '99+',
  },
  // G58 C3 (2026-09-10, D4a) — çok-okullu kullanıcının aktif okulu üyelik
  // listesinden düşünce (askı/rol kaldırma) gösterilen tek seferlik bilgi
  // toast'ı (hooks/use-organization.tsx).
  okulDegisti: (eski: string, yeni: string) => `${eski} okuluna erişiminiz kapatıldı; ${yeni} okuluna geçildi.`,
  // G30 Faz 2 — topbar bildirim zili (notification-bell.tsx). Satır
  // etiketleri get_pending_counts RPC'sinin (20260825100000_g30_bildirim_
  // sayaclari.sql) rol-bazlı jsonb anahtarlarıyla BİREBİR eşlenir — anahtar
  // adları (mazeret/izin/uyari/gecikenFatura/bayatRiza) DB'nin döndürdüğü snake_case'in camelCase
  // karşılığıdır (features/notifications/satir-katalogu.ts eşleme tablosu). Y4-9a — veli satırlarının
  // etiketleri zilin veli dalıyla birlikte kalktı.
  bildirim: {
    zilAria: 'Bildirimler',
    // G113 Dalga 1 · T10 — bekleyen eylem sayısı varken zil düğmesinin erişilebilir adı sayıyı taşır
    // (notification-bell.tsx); sayı yokken `zilAria` kullanılır.
    zilAriaSayili: (n: number) => `Bildirimler, ${n} bekleyen`,
    baslik: 'Bildirimler',
    bos: 'Bekleyen bir bildirim yok.',
    // G113 Dalga 1 · T6 — zil panelinin yükleniyor ve hata durumları (notification-bell.tsx, T10 tüketir).
    yukleniyor: 'Bildirimler yükleniyor…',
    hata: 'Bildirimler yüklenemedi.',
    satir: {
      mazeret: 'Bekleyen mazeretler',
      izin: 'Bekleyen izin talepleri',
      uyari: 'Bekleyen devamsızlık uyarıları',
      gecikenFatura: 'Geciken faturalar',
      bayatRiza: 'Eksik/bayat rıza kayıtları',
      // G45 Faz 3 Görev 6 (spec §8, E28/E31) — get_pending_counts'un owner/
      // admin + teacher dallarına eklenen 'eksik_evrak' anahtarı (Faz 1,
      // 20260903180000). ⚠ Sayaç ÇOCUK sayar, belge DEĞİL — etiket bu yüzden
      // "olan çocuk" der, "eksik belge: N" DEMEZ (features/notifications/
      // api.ts:PendingCounts başlık yorumu AYNEN).
      eksikEvrak: 'Eksik evrakı olan çocuk',
      // Y4-2 — get_pending_counts'un owner/admin dalına eklenen 'gorusme_takip' anahtarı:
      // takip günü gelmiş / geçmiş, "Takip tamamlandı" işaretlenmemiş görüşme notu sayısı.
      gorusmeTakip: 'Takip bekleyen görüşme',
    },
  },
  // G30 Faz 2 — topbar "Yeni" hızlı eylem menüsü (quick-actions.tsx).
  // G93-A (D2) — eski değer "artı Yeni" idi: düğme zaten bir `Plus` ikonu
  // taşıyor, ikon+metin ikisi birlikte "çift artı" izlenimi veriyordu
  // (spec §1.1 R3) — etiket artık yalnız "Yeni".
  // G111 — menü ROL BAZLI kuruldu; Y4-9b'den beri yalnız yönetim dizisi kalır: 15 öğe (Y4-2 ile 7 → 8,
  // Y4-8 ile 8 → 15), dizi hizli-eylemler-katalog.ts'te (öğretmen, muhasebe ve veli için dizi yok). Etiket kuralı
  // (D4): ekranda o iş için zaten yazan eylem metni varsa AYNISI (Başvuru
  // Ekle, Etkinlik Ekle, Gider Ekle, Gelir Ekle, Fatura Üret, Günlük Akış);
  // yoksa nesne + fiil, en çok 3 kelime (Yoklama Al, İlaç Kaydı, Fotoğraf
  // Paylaş). `baslik` G93-A kararıyla DEĞİŞMEZ. G112 (K-G112-1) — ayrı ekran
  // okuyucu adı (eski `aria` anahtarı) KALDIRILDI: tetiğin erişilebilir adı
  // görünen metinle aynıdır (WCAG 2.5.3), tetik `baslik`ı `aria-label` olarak
  // taşır (quick-actions.tsx).
  hizliEylem: {
    baslik: 'Yeni',
    ogrenciEkle: 'Öğrenci Ekle',
    duyuruEkle: 'Duyuru Ekle',
    gunlukRaporEkle: 'Günlük Rapor',
    personelEkle: 'Personel Ekle',
    basvuruEkle: 'Başvuru Ekle',
    etkinlikEkle: 'Etkinlik Ekle',
    // Y4-2 — yönetici menüsünde "Etkinlik Ekle"den sonra (/meeting-notes?yeni=1).
    gorusmeNotuEkle: 'Görüşme Notu Ekle',
    giderEkle: 'Gider Ekle',
    gelirEkle: 'Gelir Ekle',
    faturaUret: 'Fatura Üret',
    yoklamaAl: 'Yoklama Al',
    gunlukAkis: 'Günlük Akış',
    fotografPaylas: 'Fotoğraf Paylaş',
    ilacKaydi: 'İlaç Kaydı',
    // Y4-8 (F5) — /attendance/excuses?ekle=1; ekrandaki "Mazeret Kaydı Ekle" düğmesiyle aynı metin.
    mazeretKaydiEkle: 'Mazeret Kaydı Ekle',
    // Y4-8 (F4) — eylem sayısı GORUNEN_EYLEM_SAYISI'nı aşınca menünün sonundaki, kalan eylemleri açan satır.
    dahaFazla: 'Daha fazla',
  },
  // G73-A — okul tarafı komut kutusu (⌘K/Ctrl+K, komut-kutusu.tsx); paketsiz
  // (Kilit karar 9 — `cmdk` EKLENMEZ).
  // G84-A (plan docs/superpowers/plans/2026-09-22-g84-komut-kutusu-
  // genisletme.md §0 K5) — "Son kullanılanlar" + "Hızlı eylemler" + "Sınıflar"
  // + "Duyurular" bölüm başlıkları ve alt etiket üreticileri eklendi;
  // `yerTutucu` yeni bölümleri kapsayacak şekilde güncellendi.
  arama: {
    dugmeAria: 'Ara (Ctrl+K)',
    kisayol: 'Ctrl K',
    yerTutucu: 'Sayfa, öğrenci, veli, personel, sınıf ya da duyuru arayın…',
    bolumSonKullanilanlar: 'Son kullanılanlar',
    bolumHizliEylemler: 'Hızlı eylemler',
    bolumSayfalar: 'Sayfalar',
    bolumOgrenciler: 'Öğrenciler',
    bolumVeliler: 'Veliler',
    bolumPersonel: 'Personel',
    bolumSiniflar: 'Sınıflar',
    bolumDuyurular: 'Duyurular',
    yukleniyor: 'Aranıyor…',
    bosSonuc: 'Sonuç bulunamadı.',
    bolumHata: 'Bu bölüm yüklenemedi.',
    baslik: 'Hızlı arama',
    aciklama: 'Yazmaya başlayın; ok tuşlarıyla gezinin, Enter ile açın.',
    // G113 T7 — girdi satırındaki kapat düğmesinin erişilebilir adı (Dialog'un sağ üst X'i kalktı).
    kapat: 'Aramayı kapat',
    cocukSayisi: (n: number) => `${n} çocuk`,
    sinifAlt: (yasGrubu: string | null, yil: string) => (yasGrubu ? `${yasGrubu} · ${yil}` : yil),
    duyuruAlt: (tarih: string) => `Yayın: ${tarih}`,
  },
} as const;

// G15 (bilgi mimarisi, Görev 1) — nav-items.ts'in TÜKETTİĞİ kategori başlığı
// + öğe etiketi kataloğu (§10.7: arayüz metni koda gömülmez). Aynı metin
// birden çok rota için geçerliyse TEK
// anahtar paylaşılır — nav-items.ts'teki farklı NavItem nesneleri aynı
// katalog değerine işaret eder (mükerrer METİN tanımı değil, mükerrer ÖĞE
// tanımı yasağı budur).
export const NAV_METIN = {
  kategori: {
    kayit: 'Kayıt',
    ogrenciTakibi: 'Öğrenci Takibi',
    iletisim: 'İletişim',
    muhasebe: 'Muhasebe',
    personelServis: 'Personel & Servis',
    // G16 — kategori artık tek öğe ("Ayarlar") taşıdığından başlık öğeyle
    // aynı adı tekrarlamasın diye 07 raporundaki üst kavram kullanıldı.
    okulYonetimi: 'Okul Yönetimi',
    // G30 Faz 6 — yönetici menüsünün SON kategorisi (K-E4). G87 Dalga B (spec
    // §0 K15) — "Rol Özetleri" → "Raporlar" (ANALITIK öğesi eklendiği için
    // kategori artık yalnız rol özetlerini değil, analitik raporları da
    // taşıyor); eski kategori anahtarı bu adla değiştirildi (nav-items.ts'in
    // tek tüketicisi güncellendi, başka hiçbir yerde kullanılmıyordu).
    raporlar: 'Raporlar',
    // G113 Dalga 1 · T6 (K-G113-11) — yönetici menüsünün yeni "Yönetim" kategorisi (nav-items.ts, T7 tüketir);
    // kategori başlıkları büyük harfle çizilir. Eski kategori anahtarları yerinde kalır (yardım içeriği
    // etiket geçerliliği ve tarihçe için; silinmez, değerleri değişmez).
    yonetim: 'Yönetim',
  },
  oge: {
    genelDurum: 'Genel Durum',
    // G96-D2 — eski "Asistan" (`/assistant`) menü öğesi Yardım Merkezi'ne
    // dönüştü (`/help`, beş rolün tamamına açık). H1 = menü etiketi
    // sözleşmesi (G15) — bu değer `features/help/messages.ts`teki
    // `YARDIM_METIN.baslik` ile AYNI literal olmak ZORUNDADIR
    // (nav-items-ozet.test.ts "Yardım Merkezi menü öğesi" describe'ı).
    yardimMerkezi: 'Yardım Merkezi',
    yoklama: 'Yoklama',
    gunlukRapor: 'Günlük Rapor',
    ogrenciler: 'Öğrenciler',
    siniflar: 'Sınıflar',
    saglik: 'Sağlık',
    evrak: 'Evrak',
    yoklamaGecmisi: 'Yoklama Geçmişi',
    // G24 Faz 5 (Görev 5) — /attendance/alerts (yalnız yönetici
    // ağacı). attendance/messages.ts:uyariEkrani.baslik
    // İLE AYNI literal — G15 sözleşmesi "H1 = menü etiketiyle BİREBİR"
    // (yoklamaGecmisi/gecmisSayfa.baslik İLE AYNI iki-sözlük kalıbı).
    devamsizlikUyarilari: 'Devamsızlık Uyarıları',
    // Menüde öğesi yok; masaüstü gerçek pencere testi `apps/desktop/tests/e2e/gezinme.spec.ts` menüde bu adın OLMADIĞINI sınar.
    mesajlar: 'Mesajlar',
    galeri: 'Galeri',
    // G23 Faz 6 — öğretmen/yönetici sekmesi + veli çıpası ortak etiketi.
    gunlukAkis: 'Günlük Akış',
    duyurular: 'Duyurular',
    // Y4-2 — /meeting-notes menü satırı (yalnız yönetici, org.admin).
    gorusmeNotlari: 'Görüşme Notları',
    takvim: 'Takvim',
    aidatlar: 'Aidatlar',
    hatirlatmalar: 'Hatırlatmalar',
    gelirGider: 'Gelir-Gider',
    aidatPlanlari: 'Aidat Planları',
    personel: 'Personel',
    izinler: 'İzinler',
    servis: 'Servis',
    basvurular: 'Başvurular',
    kura: 'Kura',
    // G66 Dalga B — /branches menü satırı (yalnız yönetici, class.manage).
    subeDagitimi: 'Şube Dağıtımı',
    // G68-C2 — /guardians menü satırı (yalnız yönetici, child.create).
    veliler: 'Veliler',
    // G16 — dört ayar öğesi tek "Ayarlar"a indirildi; grup etiketleri
    // artık features/settings/messages.ts'te (SETTINGS_METIN.gruplar).
    ayarlar: 'Ayarlar',
    // Y4-9a — veli menüsünün etiketleri (Devamsızlık & Mazeret, Ödemeler, Gelişim Raporları, Sağlık,
    // Belgelerim, Onaylar) veli portalıyla birlikte kalktı.
    // G30 Faz 6 — /ozet/ogretmen + /ozet/veli menü satırları. Y4-8 (F11) — adlar yenilendi, anahtar adları aynı.
    ogretmenOzeti: 'Personel ve Sınıf Özeti',
    veliOzeti: 'Veli ve Aidat Takibi',
    // G87 Dalga B — /reports/analytics menü satırı ("Raporlar" kategorisinin
    // İLK öğesi, `analytics.view`).
    analitik: 'Analitik',
    // G113 Dalga 1 · T6 — grup sayfası menü öğelerinin etiketleri (sekme-katalogu.ts grupEtiket değerleri, T7
    // tüketir): "Kayıt ve Kura" ve "Raporlar" tek öğedir, altındaki sayfalar `sekme` sözlüğündeki sekmelerdir.
    kayitVeKura: 'Kayıt ve Kura',
    raporlar: 'Raporlar',
  },
  // G113 Dalga 1 · T6 — grup sayfalarının 16 sekmesi (sekme-katalogu.ts, SEKME_GRUPLARI). Anahtar adı sekme
  // kimliğidir; etiketler cümle biçimindedir (menü etiketleri `oge` sözlüğünde kalır).
  sekme: {
    bugun: 'Bugün',
    gecmis: 'Geçmiş',
    devamsizlikUyarilari: 'Devamsızlık uyarıları',
    mazeretKayitlari: 'Mazeret Kayıtları',
    faturalar: 'Faturalar',
    planlar: 'Planlar',
    hatirlatmalar: 'Hatırlatmalar',
    personel: 'Personel',
    izinler: 'İzinler',
    basvurular: 'Başvurular',
    kura: 'Kura',
    sonuclar: 'Sonuçlar',
    subeDagitimi: 'Şube dağıtımı',
    analitik: 'Analitik',
    // Y4-8 (F11) — özet raporlarının yeni adları; anahtar adları (ve adresler) değişmedi.
    ogretmenOzeti: 'Personel ve sınıf özeti',
    veliOzeti: 'Veli ve aidat takibi',
  },
} as const;
