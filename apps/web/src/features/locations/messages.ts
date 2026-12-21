// features/locations/messages.ts — §10.7: kullanıcıya görünen tüm kampüs
// metinleri burada (ürün dili kararı — KALICI, istisnasız: arayüzde daima
// "Kampüs/Kampüsler"; DB/kod adları `location(s)` DEĞİŞMEZ). Faz 4A topbar
// seçicisinin metinlerini taşıdı; Faz 4B Ayarlar > Kampüsler ekranını
// (liste/form/pasife-alma) + hata sözlüğünü ekler; Faz 4C
// mapLocationError'ı transfer_child kodlarıyla (yetkisiz/gecersiz_girdi)
// GENİŞLETİR — tek kaynak, cross-feature kopya YASAK.

export const LOCATIONS_METIN = {
  secici: {
    // cocuk-secici.tsx'teki AYNI <label>/aria-label erişilebilirlik ikilisi.
    etiket: 'Kampüs',
    tumKampusler: 'Tüm kampüsler',
    pasifRozeti: 'Pasif',
  },
  liste: {
    baslik: 'Kampüsler',
    aciklama: 'Okulunuzun kampüslerini ekleyin, düzenleyin ya da pasife alın.',
    kolonlar: {
      ad: 'Ad',
      kod: 'Kod',
      ilIlce: 'İl/İlçe',
      kapasite: 'Kapasite',
      durum: 'Durum',
      islemler: 'İşlemler',
    },
    durum: { aktif: 'Aktif', pasif: 'Pasif' },
    bos: {
      baslik: 'Tek kampüsünüz var',
      aciklama: 'Birden fazla binada eğitim veriyorsanız ikinci kampüsü ekleyin.',
      eylem: 'Kampüs ekle',
    },
    yeniKampus: 'Kampüs Ekle',
    duzenle: 'Düzenle',
  },
  form: {
    baslikEkle: 'Kampüs Ekle',
    baslikDuzenle: 'Kampüsü Düzenle',
    alanlar: {
      name: { etiket: 'Kampüs Adı', aciklama: 'Kampüs seçicide ve listede bu adla görünür.' },
      code: { etiket: 'Kod', aciklama: 'Kurum içi kısa kod (isteğe bağlı) — raporlarda kullanılabilir.' },
      city: { etiket: 'Şehir', aciklama: 'Kampüsün bulunduğu şehir.' },
      district: { etiket: 'İlçe', aciklama: 'Kampüsün bulunduğu ilçe.' },
      address: { etiket: 'Adres', aciklama: 'Açık adres (isteğe bağlı).' },
      phone: { etiket: 'Telefon', aciklama: 'Bu kampüsün iletişim numarası (isteğe bağlı).' },
      email: { etiket: 'E-posta', aciklama: 'Bu kampüsün iletişim adresi (isteğe bağlı).' },
      capacity: { etiket: 'Kapasite', aciklama: 'Toplam öğrenci kapasitesi (isteğe bağlı).' },
    },
    kaydet: 'Kaydet',
    basariliEkle: 'Kampüs eklendi.',
    basariliGuncelle: 'Kampüs güncellendi.',
  },
  pasifeAl: {
    baslik: 'Kampüsü pasife al',
    aciklama: 'Bu kampüs pasife alınacak. Geçmiş kayıtlar etkilenmez, yeni kayıt açılamaz.',
    onayla: 'Pasife Al',
    basarili: 'Kampüs pasife alındı.',
    // B2 (disabled buton yardım metni) + hata sözlüğü (son_aktif_kampus) AYNI
    // metni paylaşır — aşağıdaki LOCATION_HATA_MESAJLARI'nda referanslanır.
    sonAktifYardim: 'Son aktif kampüsü pasife alamazsınız. Önce başka bir kampüs ekleyin veya aktifleştirin.',
  },
  aktifEt: {
    buton: 'Aktif Et',
    baslik: 'Kampüsü aktifleştir',
    aciklama: 'Bu kampüs yeniden aktif olacak; yeni kayıt açılabilir.',
    basarili: 'Kampüs aktifleştirildi.',
  },
  hata: {
    baslik: 'Kampüsler yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
    genel: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
  },
  // G20 Faz 4C — çocuk detayının "Nakil et" diyaloğu (transfer_child).
  nakil: {
    buton: 'Nakil et',
    baslik: 'Öğrenciyi nakil et',
    hedefEtiket: 'Hedef kampüs',
    hedefPlaceholder: 'Kampüs seç',
    // Kart açık gereği — BİREBİR.
    uyari: 'Sınıf ve servis ataması sıfırlanır; geçmiş kayıtlar eski kampüste kalır.',
    onayla: 'Nakil et',
    basarili: 'Nakledildi',
    hedefYok: 'Nakledilebilecek başka aktif kampüs yok.',
  },
} as const;

// api.ts'in fırlattığı düz `Error(kod)` nesneleri → Türkçe mesaj. Kalıp:
// features/staff/messages.ts:mapStaffError (Record + `in`, includes() zinciri
// DEĞİL). Faz 4C — transfer_child'ın (20260812150000_g20_lokasyon_nakil.sql)
// yetkisiz/gecersiz_girdi kodları eklendi.
const LOCATION_HATA_MESAJLARI: Record<string, string> = {
  kampus_adi_kullanimda: 'Bu adda bir kampüs zaten var.',
  son_aktif_kampus: LOCATIONS_METIN.pasifeAl.sonAktifYardim,
  yetkisiz: 'Bu kampüs için yetkiniz yok.',
  gecersiz_girdi: 'Seçtiğiniz kampüs geçerli değil. Kampüsün aktif olduğundan emin olun.',
};

export function mapLocationError(error: unknown): string {
  if (error instanceof Error && error.message in LOCATION_HATA_MESAJLARI) {
    return LOCATION_HATA_MESAJLARI[error.message];
  }
  return LOCATIONS_METIN.hata.genel;
}
