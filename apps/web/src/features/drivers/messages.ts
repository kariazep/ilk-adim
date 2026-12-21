import type { DriverStatus } from '@shared/drivers';
import type { BelgeDurum } from './api';

// features/drivers/messages.ts — G21 Faz 4: şoför yönetiminde kullanıcıya
// görünen TÜM Türkçe metinler burada yaşar (§Kod: arayüzde görünen hiçbir
// metin api.ts'e gömülmez). Belge türü etiketleri (altı slug) BURADA
// TEKRARLANMAZ — @shared/drivers:DRIVER_DOC_TYPES tek kaynaktır.
export const DRIVERS_METIN = {
  // G21 Faz 5-A — /transport sayfasının iki sekmeli seçicisi
  // (features/transport/components/servis-sekme-cubugu.tsx). Etiketler burada
  // yaşar (transport/messages.ts'e DOKUNULMADI — o dosya kendi TRANSPORT_METIN
  // sözlüğünü taşımaya devam eder, sekme etiketleri BURADAN okunur).
  // G100 (2026-10-02) — anahtar sırası çubuktaki görünür sırayla hizalı (önce
  // Şoförler, sonra Güzergahlar); görünür sırayı servis-sekme-cubugu.tsx'teki
  // SEKMELER dizisi belirler, bu nesnenin anahtar sırası davranışı etkilemez.
  sekmeler: {
    soforler: 'Şoförler',
    guzergahlar: 'Güzergahlar',
  },
  // belgeDurumu — @shared/drivers'ın DEĞİL, features/drivers/api.ts'in
  // türettiği BelgeDurum tipiyle BİREBİR (gecerli/yaklasiyor/suresi_dolmus).
  belgeDurumu: {
    gecerli: 'Geçerli',
    yaklasiyor: 'Yaklaşıyor',
    suresi_dolmus: 'Süresi Dolmuş',
  },
  // Excel dışa aktarma — evrak-ozet.tsx:EXCEL_KOLONLARI kalıbı AYNEN: tablo
  // kolonlarıyla ÖRTÜŞEN başlıklar (Ad/Telefon/TC/Durum/Rotalar) burada
  // TEKRARLANMAZ, aşağıdaki liste.kolonlar.* TEK KAYNAK olarak yeniden
  // kullanılır — tabloda gösterilmeyen (ehliyet/SRC/psikoteknik geçerlilik,
  // firma, sözleşme bitişi) kolonlar kendi anahtarını taşır. G21 Devir
  // kapanışı C — rozet hesabı (`soforBelgeOzeti`) artık BEŞ tarih alanını
  // kapsıyor (bu üçü + türetilmiş sağlık raporu/adli sicil geçerliliği,
  // aşağıdaki `belge` bloğuna bkz.); Excel'in kendisi BİLİNÇLİ OLARAK
  // yalnız bu üçünü kolonlaştırmaya devam eder — sağlık raporu/adli sicil
  // kolonu eklemek bu kartın kapsamı DIŞI (`lib/excel.ts`e dokunulmadı).
  excel: {
    raporAdi: 'Şoför Listesi Raporu',
    butonEtiketi: 'Excel İndir',
    kolonEhliyet: 'Ehliyet Geçerlilik Tarihi',
    kolonSrc: 'SRC Geçerlilik Tarihi',
    kolonPsikoteknik: 'Psikoteknik Geçerlilik Tarihi',
    kolonFirma: 'Firma',
    kolonSozlesmeBitis: 'Sözleşme Bitişi',
  },
  // Şoförü pasife alma/aktif yapma (sofor-listesi.tsx) — settings/okul/kampusler.tsx
  // DurumPill/pasifeAl-aktifEt kalıbının SADELEŞTİRİLMİŞ hâli (tek yönlü değil,
  // aynı buton iki yöne de gider — "Pasife al" ↔ "Aktif yap").
  durumDegistir: {
    pasifeAl: 'Pasife al',
    aktifYap: 'Aktif yap',
    onayBaslik: 'Şoförün durumunu değiştir',
    onayAciklama: (name: string) => `${name} isimli şoförün durumu değiştirilecek.`,
    basarili: 'Şoförün durumu güncellendi.',
  },
  liste: {
    baslik: 'Şoförler',
    kolonlar: {
      ad: 'Ad Soyad',
      telefon: 'Telefon',
      // G21 Faz 5-A eki — tabloda + Excel'de TEK kaynak.
      tc: 'TC Kimlik No',
      durum: 'Durum',
      belgeler: 'Belgeler',
      rotalar: 'Rotalar',
      // G21 Faz 5-A eki — yalnız kampusKolonuGorunur(...) true iken gösterilir
      // (locations/filter.ts §10.7 kuralı).
      kampus: 'Kampüs',
      islemler: 'İşlemler',
    },
    // G21 Faz 5-A eki — boş hücre gösterimi (settings/okul/kampusler.tsx'teki AYNI
    // '—' kalıbı, TEK KAYNAK burada).
    bosHucre: '—',
    duzenle: 'Düzenle',
    ekle: 'Şoför Ekle',
    // G21 Faz 5-B eki — sofor-listesi.tsx İşlemler hücresine eklenen üçüncü
    // buton (Düzenle/Detay/Pasife al-Aktif yap).
    detay: 'Detay',
  },
  form: {
    baslikEkle: 'Şoför Ekle',
    baslikDuzenle: 'Şoförü Düzenle',
    fieldsetler: {
      kimlik: 'Kimlik Bilgileri',
      belgeler: 'Ehliyet ve Belgeler',
      sozlesme: 'Sözleşme Bilgileri',
    },
    alanlar: {
      name: { etiket: 'Ad Soyad', placeholder: 'Ad Soyad girin' },
      // G21 Faz 5-A — TC kimlik no api.ts'ten yalnız MASKELİ döner
      // (nationalIdMasked); revealDriverNationalId bu kartta ÇAĞRILMAZ, bu
      // yüzden düzenleme formu ham değeri ÖN DOLDURAMAZ. save_driver TAM-
      // DEĞİŞTİRME (PUT) olduğundan boş bırakılırsa mevcut kayıt SİLİNİR —
      // düzenleme modunda alanın altında bu uyarı gösterilir.
      nationalId: { etiket: 'TC Kimlik No', placeholder: '11 haneli TC kimlik no' },
      phone: { etiket: 'Telefon', placeholder: '05XX XXX XX XX' },
      address: { etiket: 'Adres', placeholder: 'Açık adres (isteğe bağlı)' },
      status: { etiket: 'Durum' },
      // G21 Faz 5-A eki — soforSchema/DriverRow'un sekiz tarih alanından
      // biri; Faz 4'te sehven atlanmış (form.tsx bu alanı DatePicker ile
      // toplar, TEK kaynak burada).
      birthDate: { etiket: 'Doğum Tarihi' },
      licenseClass: { etiket: 'Ehliyet Sınıfı', placeholder: 'Örn. B, D1, D' },
      licenseNo: { etiket: 'Ehliyet No', placeholder: 'Ehliyet numarası' },
      licenseExpiresAt: { etiket: 'Ehliyet Geçerlilik Tarihi' },
      srcNo: { etiket: 'SRC Belge No', placeholder: 'SRC belge numarası' },
      srcExpiresAt: { etiket: 'SRC Geçerlilik Tarihi' },
      psychoExpiresAt: { etiket: 'Psikoteknik Geçerlilik Tarihi' },
      healthReportDate: { etiket: 'Sağlık Raporu Tarihi' },
      criminalRecordDate: { etiket: 'Adli Sicil Kaydı Tarihi' },
      company: { etiket: 'Firma', placeholder: 'Bağlı olduğu firma (isteğe bağlı)' },
      contractStart: { etiket: 'Sözleşme Başlangıcı' },
      contractEnd: { etiket: 'Sözleşme Bitişi' },
      notes: { etiket: 'Notlar', placeholder: 'Ek notlar (isteğe bağlı)' },
      staffId: { etiket: 'Bağlı Personel Kaydı', belirtilmedi: 'Yok' },
      // G21 Faz 5-A eki — yalnız çok-kampüslü okulda gösterilir. Opus
      // incelemesi MİNÖR-1 düzeltmesi: "belirtilmedi" sentinel etiketi
      // (eski: 'Otomatik') KALDIRILDI — sofor-form-dialog.tsx artık bu Select'e
      // sentinel seçenek EKLEMİYOR (bkz. o dosyanın başlık yorumu).
      locationId: { etiket: 'Kampüs' },
    },
    // G21 Faz 5-B EK (Opus TC KORUMA KARARI) yeniden yazımı — eskisi ("Boş
    // bırakırsan...") HER düzenleme açılışında görünüyordu (form alanı boştu,
    // öyle görünüyordu); yeni akışta alan varsayılan olarak SALT-OKUNUR
    // maskeli metin gösterir (`tcDegistir` butonuna basılana kadar), bu
    // uyarı YALNIZ buton basılıp boş Input açıldıktan SONRA görünür — metin
    // artık "kaydet"e özel: boş Input + kaydet = silme.
    tcDuzenlemeUyarisi: 'Boş bırakıp kaydederseniz TC kaydı silinir.',
    // G21 Faz 5-B EK — düzenleme modunda TC alanının varsayılan salt-okunur
    // görünümünden (maskeli değer) çıkıp boş bir Input açan buton.
    tcDegistir: 'TC’yi değiştir',
    kaydet: 'Kaydet',
    iptal: 'İptal',
    basariliEkle: 'Şoför eklendi.',
    basariliGuncelle: 'Şoför güncellendi.',
  },
  detay: {
    baslik: 'Şoför Detayı',
    tcGoster: 'TC’yi Göster',
    tcGizle: 'TC’yi Gizle',
    atamaGecmisi: 'Atama Geçmişi',
    atamaGecmisiBos: 'Bu şoförün atama geçmişi yok.',
    // G21 Devir kapanışı A eki — TAM atama geçmişi artık açık+kapanmış
    // satırları BİRLİKTE listeler (bkz. sofor-detay-dialog.tsx); kapanmış
    // bir satırın yanında kapanış tarihini gösteren ek metin.
    atamaKapandi: (tarih: string) => `${tarih} tarihinde kapandı`,
  },
  belge: {
    yukle: 'Yükle',
    goruntule: 'Görüntüle',
    kaldir: 'Kaldır',
    fotoYukle: 'Fotoğraf Yükle',
    fotoKaldir: 'Fotoğrafı Kaldır',
    yuklendi: 'Belge yüklendi.',
    kaldirildi: 'Belge kaldırıldı.',
    // G21 Faz 5-B eki — evrak-matrisi.tsx'in "teslim edildi" işaret
    // butonunun (dosya yüklemeden BAĞIMSIZ, checkbox-dosya bağımsızlığı
    // ilkesi AYNEN) erişilebilir adı.
    teslimEdildi: 'Teslim edildi',
    teslimEdilmedi: 'Teslim edilmedi',
    toggleAria: (belgeAdi: string) => `${belgeAdi} teslim durumunu değiştir`,
    // G21 Devir kapanışı C — sağlık raporu/adli sicil VERİLİŞ tarihi olarak
    // tutuluyor; sofor-detay-dialog.tsx bu ipuçlarını `biryilSonrasi()`den
    // türetilmiş son-geçerlilik günüyle birlikte gösterir. İkisi AYRI metin
    // taşır çünkü dayanakları FARKLI (bkz. api.ts:soforBelgeOzeti yorumu).
    saglikGecerlilikIpucu: (tarih: string) => `Geçerlilik: ${tarih} tarihine kadar (veriliş + 1 yıl — mevzuat).`,
    adliSicilGecerlilikIpucu: (tarih: string) =>
      `Geçerlilik: ${tarih} tarihine kadar (veriliş + 1 yıl — okul politikası, mevzuat periyot vermiyor).`,
  },
  atama: {
    rotaSec: 'Rota Seç',
    rolSec: 'Rol Seç',
    asil: 'Asıl',
    yedek: 'Yedek',
    ata: 'Ata',
    kaldir: 'Atamayı Kaldır',
    pasifUyari: 'Bu şoför pasif veya izinli — rota ataması için önce durumunu aktif yapın.',
    basariliAta: 'Şoför rotaya atandı.',
    basariliKaldir: 'Şoför ataması kaldırıldı.',
    // G21 Faz 5-B eki — atama-dialog.tsx (Adım 2) yeni alanlar.
    baslikDialog: 'Şoförü Rotaya Ata',
    rotaYerTutucu: 'Rota seç',
    acikAtamalar: 'Açık Atamalar',
    acikAtamaYok: 'Bu şoförün açık ataması yok.',
    // Amber "uyar ama engelleme" bandı (guzergah-listesi.tsx guzergah-kapasite-uyarisi bandının sınıf
    // dizisi AYNEN kullanılır) — hem atama-dialog.tsx hem guzergah-formu.tsx
    // BU AYNI metni kullanır (cross-feature messages İTHALİ — servis-sekme-
    // cubugu.tsx'in DRIVERS_METIN'i AYNEN ithal etmesiyle AYNI emsal; transport/
    // messages.ts bu fazda DEĞİŞMEZ, metin TEK KAYNAK burada yaşar). G21 Devir
    // kapanışı C — `belgeler` artık BEŞ türü kapsayabilir (ehliyet/SRC/
    // psikoteknik + türetilmiş sağlık raporu/adli sicil); metnin kendisi
    // GENERİK (virgülle ayrılmış ad listesi), değişiklik gerekmedi.
    belgeUyarisi: (belgeler: string) => `Süresi dolmuş belge: ${belgeler}. Şoför yine de atanabilir.`,
  },
  // G21 Devir kapanışı C — yaş UYARISI (ENGEL DEĞİL, kapasite/belge emsali
  // AYNEN): mevzuat 26-66 aralığını öngörür; 2026 düzenlemesi mevcut
  // sürücülere güncel sağlık + psikoteknik raporuyla 69'a kadar esneme
  // tanır — bu yüzden "yasli" metni engelleyici DİL KULLANMAZ, kararın
  // okulda olduğunu söyler.
  yas: {
    genc: 'Servis şoförleri için mevzuat asgari yaşı 26 — bu şoför henüz bu yaşa ulaşmamış.',
    yasli:
      '66 yaşını doldurmuş. Güncel sağlık ve psikoteknik raporuyla 69 yaşına kadar görev sürebilir — karar okul yönetimindedir.',
  },
  ozet: {
    toplam: 'Toplam Şoför',
    suresiDolmus: 'Belgesi Süresi Dolmuş',
    yaklasan: 'Belgesi Yaklaşan',
  },
  hata: {
    genel: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
  },
  bos: {
    baslik: 'Henüz şoför eklenmemiş',
    aciklama: 'Servis güzergahlarına şoför atamak için önce bir şoför ekleyin.',
    eylem: 'Şoför Ekle',
  },
} as const;

// api.ts'in fırlattığı düz `Error(kod)` nesneleri → Türkçe mesaj. Kalıp:
// locations/messages.ts:mapLocationError (Record + `in`, includes() zinciri
// DEĞİL).
const DRIVERS_HATA_MESAJLARI: Record<string, string> = {
  yetkisiz: 'Bu işlem için yetkiniz yok.',
  gecersiz_girdi: 'Girdiğiniz bilgilerde bir sorun var. Lütfen kontrol edin.',
  gecersiz_durum: 'Bu işlem şu anda yapılamaz.',
  nesne_bulunamadi: 'Aranan kayıt bulunamadı.',
  bilinmeyen: DRIVERS_METIN.hata.genel,
};

export function mapDriversError(error: unknown): string {
  if (error instanceof Error && error.message in DRIVERS_HATA_MESAJLARI) {
    return DRIVERS_HATA_MESAJLARI[error.message];
  }
  return DRIVERS_METIN.hata.genel;
}

// Tone haritaları (Badge 5 tone; durum ve belge-durumu birer DURUM'dur →
// semantic tone MEŞRU — kategori/kimlik etiketi DEĞİL).
export const DRIVER_STATUS_TONE: Record<DriverStatus, 'success' | 'warning' | 'neutral'> = {
  active: 'success',
  on_leave: 'warning',
  inactive: 'neutral',
};

export const BELGE_DURUM_TONE: Record<BelgeDurum, 'danger' | 'warning' | 'success'> = {
  suresi_dolmus: 'danger',
  yaklasiyor: 'warning',
  gecerli: 'success',
};
