import { format } from 'date-fns';
import { HEALTH_ALLERGIES, HEALTH_ILLNESSES, type HealthAllergySlug, type HealthIllnessSlug } from '@shared/health';

// features/health/messages.ts — §10.7: kullanıcıya görünen tüm metinler
// burada, JSX'e gömülmez. Alan etiketlerini/hata sözlüğünü hem çocuk
// formunun "Sağlık" kartı (Görev 3) HEM G4'ün /health ekranı paylaşır.
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

export const HEALTH_METIN = {
  kart: {
    baslik: 'Sağlık Bilgileri',
  },
  alanlar: {
    bloodType: { etiket: 'Kan Grubu' },
    allergies: { etiket: 'Alerjiler' },
    allergyNotes: { etiket: 'Alerji Notu' },
    illnesses: { etiket: 'Kronik Hastalıklar' },
    dietNotes: { etiket: 'Beslenme Notu' },
    medicationNotes: { etiket: 'İlaç Notu' },
    emergencyNotes: { etiket: 'Acil Durum Notu' },
    specialCondition: { etiket: 'Özel Durum' },
  },
  // Global Constraints AYNEN — children/messages.ts'ten G1 göçünde KALDIRILAN
  // kanGrubuSecenekleri'nin BİREBİR aynısı (git show 8e1b9ce). bloodType
  // @shared/health'te serbest metin (saglikMetniSchema) olarak modellenir —
  // bu sabit yalnız Select'in görünen/gönderilen seçenek listesidir.
  kanGrubuSecenekleri: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', '0+', '0-'] as const,
  riza: {
    // "Sağlık Verisi" rıza kaleminin panel-etiketi (tam yasal metin —
    // `legal_texts` tablosunda, `/settings/kayit/kvkk`'dan yönetilir — bu
    // checkbox'ın yanında GÖSTERİLMEZ; brief AYNEN (dosya bugün kayit/kvkk.tsx) "privacy.tsx'teki çağrı
    // kalıbı": set_consent yalnız consent_type/text_version taşır, tam
    // metin ekranda ayrıca render edilmez).
    etiket: 'Sağlık verisi (alerji, kan grubu, ilaç, acil durum notu) işlenmesi için açık rıza veriyorum.',
    kapaliAciklama: 'Sağlık bilgilerini düzenlemek için önce yukarıdaki rıza kutusunu işaretleyin.',
    olusturulduktanSonra: 'Sağlık rızası, kayıt oluşturulduktan sonra alınabilir.',
    basariliVerildi: 'Sağlık verisi rızası kaydedildi.',
    basariliGeriCekildi: 'Sağlık verisi rızası geri çekildi.',
  },
  kaydet: 'Sağlık Bilgilerini Kaydet',
  basariliKaydet: 'Sağlık bilgileri kaydedildi.',
  hata: {
    baslik: 'Sağlık bilgileri yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    // save_health_profile'ın health_data rıza kapısı (spec karar 4,
    // fail-closed) — normalde form zaten fail-closed davranır (rıza yokken
    // alanlar disabled + Kaydet devre dışı), bu mesaj yalnız savunmacı bir
    // ikinci kat (ör. rıza tam kaydedilirken geri çekildiği bir yarış durumu).
    riza_yok: 'Sağlık verisi işlenmesi için veli rızası gerekli.',
    bilinmeyen: HATA_GENEL,
  },

  // ════════════════════════════════════════════════════════════════════
  // Görev 4 — /health ekranı (HealthPanel klonu, 4ff0a4c). Kullanıcı-görünür
  // metinlerde "Öğrenci" (Global Kısıtlar AYNEN) — kaynağın "çocuk" geçen
  // yerleri BURADA "öğrenci"ye çevrildi (veli-yüzü metin YOK, bu ekran
  // yalnız personele açık).
  // ════════════════════════════════════════════════════════════════════
  sayfa: {
    baslik: 'Sağlık',
    // G93-D-1 Görev A1 — /health PageContainer description'ı.
    aciklama: 'Öğrencilerin alerji, hastalık ve özel durum bilgileri.',
  },
  // Y4-1 — /health iki sekme (`?sekme=bilgiler` varsayılan, `?sekme=ilac`).
  sekmeler: {
    bilgiler: 'Sağlık Bilgileri',
    ilac: 'İlaç Kayıtları',
  },
  bos: {
    baslik: 'Henüz öğrenci kaydı yok',
    aciklama: 'Öğrenci ekledikçe sağlık envanteri burada listelenecek.',
  },
  istatistik: {
    toplamEtiket: 'TOPLAM BİLDİRİMLİ ÖĞRENCİ',
    toplamBirim: (count: number) => `/ ${count} öğrenci`,
    toplamAciklama: 'Özel hassasiyeti bulunan tüm öğrenciler',
    alerjiEtiket: 'GIDA ALERJİSİ OLANLAR',
    alerjiBirim: 'kayıtlı öğrenci',
    alerjiFooter: 'Mutfağa tebliğ edilmesi gerekenler',
    hastalikEtiket: 'KRONİK RAHATSIZLIKLI',
    hastalikBirim: 'tedbirli öğrenci',
    hastalikFooter: 'Nöbetçi öğretmen & revir takipli',
    yazdirEtiket: 'YEMEKHANE ÇIKTISI',
    yazdirAciklama: 'Mutfak personelinin asması için diyet listesi çıktısı alın.',
    // Kısa tutulur (canlı ekran doğrulaması — button.tsx'in `size="md"`
    // varyantı SABİT `h-11` kullanır, min-h DEĞİL: uzun etiket iki satıra
    // sarılınca ikinci satır butonun sabit yüksekliğini TAŞAR). "Yemekhane
    // & Diyet Listesini Yazdır" (kaynak metin) tek satıra SIĞMADIĞINDAN
    // kısaltıldı — anlam KAYBOLMAZ (kart başlığı zaten "YEMEKHANE ÇIKTISI"
    // bağlamını veriyor).
    yazdirButon: 'Listeyi Yazdır',
    // G19 Görev 6 (A4/B7) — PDF olarak kaydet önerisi bu addan türer
    // (lib/print.ts:belgeAdiylaYazdir), sabit ad (tek çocuğa özgü DEĞİL —
    // tüm okulun envanteri).
    // G114 T10 (Koşu E-3): Excel sayfa adı sınırı 31 karakter (excel.test M3) — kısa ad; basılı rapor başlığı
    // yazdirRapor.baslik, kart başlığı 'YEMEKHANE ÇIKTISI' bağlamı verir; revir verisi G114 T6 ile çıktıdan kalktı.
    belgeAdi: 'Alerji ve Diyet Listesi',
    // G19 Görev 16 — "Listeyi Yazdır"ın yanına eklenen ikinci buton, AYNI
    // filtreli kümeyi lib/excel.ts:xlsxIndir ile .xlsx olarak indirir.
    excelButon: 'Excel İndir',
    // Düzeltme turu 1 (I1) — xlsxIndir (exceljs dinamik import + Blob üretimi)
    // başarısız olursa (ör. ağ/CSP) kullanıcıya sessiz kalınmasın diye eklendi
    // (saglik-istatistik.tsx:excelIndir'in catch bloğu).
    excelHata: 'Excel dosyası indirilemedi. Lütfen tekrar deneyin.',
    // G114 T6 (E1) — mutfak çıktısı (yazdırma ve Excel) erişim kaydı olmadan VERİLMEZ: log_health_export
    // reddedilirse ya da ağ hatası verirse çıktı alınmaz ve bu metin gösterilir (saglik-istatistik.tsx).
    erisimKaydiHata: 'Erişim kaydı yazılamadı; çıktı alınmadı.',
  },
  sinifOzeti: {
    baslik: 'Şube Bazlı Sağlık Yoğunluk Özetleri',
    aciklama: 'Hangi şubede kaç öğrencinin özel sağlık veya beslenme hassasiyeti olduğunu tek bakışta gösterir.',
    oran: (total: number) => `/ ${total} öğrencide hassasiyet`,
    alerjenlerEtiket: 'Şube Alerjenleri:',
    bos: 'Şube listesi henüz tanımlanmamış.',
  },
  filtre: {
    aramaEtiket: 'Ara',
    aramaYerTutucu: 'Öğrenci adı veya şubesiyle ara...',
    subeEtiket: 'Sınıf',
    subeTumu: 'Tüm Şubeler',
    grupEtiket: 'Grup',
    grupTumu: 'Tümü',
    grupSabah: 'Sabah',
    grupOgle: 'Öğle',
    durumEtiket: 'Sağlık Bilgisi',
    durumTumu: 'Tüm Sağlık Bilgileri',
    durumAlerji: 'Gıda Alerjisi Olanlar',
    durumHastalik: 'Kronik Rahatsızlığı Olanlar',
    durumOzel: 'Özel Durumu / Notu Olanlar',
    durumYok: 'Hassasiyeti Olmayan Öğrenciler',
  },
  // G19 Görev 8 (B5, kullanıcı kararı) — yazdırma artık ekrandaki AKTİF
  // filtreleri izler; bu anahtarlar çıktının üst bilgisindeki filtre özeti
  // satırı için (saglik-paneli.tsx:buildFiltreOzeti). Filtrelerin KENDİ
  // etiketleri yukarıdaki `filtre` bloğundan AYNEN yeniden kullanılır — TEK
  // istisna `aramaEtiketUzun` (G19 Görev 11, katlanan minor Görev 8 M2):
  // `filtre.aramaEtiket` ("Ara") formun KISA input etiketi, çıktıda "Ara:
  // ayşe" belirsiz okunuyordu — özet satırı KENDİ ayrı, tam kelimeli
  // anahtarını kullanır (form etiketi DEĞİŞMEDİ).
  filtreOzeti: {
    onEk: 'Filtreler:',
    yok: 'Filtre yok — tam liste',
    aramaEtiketUzun: 'Arama',
  },
  tablo: {
    baslik: 'Acil Sağlık, Alerji ve Yemekhane Envanteri',
    aciklama: 'Satırdaki Düzenle simgesi gıda kısıtlamalarını günceller.',
    filtrelenen: (filtered: number, total: number) => `Filtrelenen: ${filtered} / ${total} Öğrenci`,
    kolonAd: 'Öğrenci Adı Soyadı',
    kolonGrup: 'Grup',
    kolonSinif: 'Sınıf',
    kolonAlerji: 'Gıda Alerjileri',
    kolonHastalik: 'Kronik Rahatsızlıklar',
    kolonDiyet: 'Yemekhane Menü Diyet',
    kolonIlac: 'Ek İlaç / Acil Koşul',
    kolonKart: 'Sağlık Kartı',
    sinifYok: 'Şubesi Atanmadı',
    alerjiYok: 'Alerji Yok/Bildirilmedi',
    hastalikYok: 'Kronik Rahatsızlık Yok',
    normalDiyet: 'Normal Beslenme',
    ilacOnEk: (medications: string) => `İlaç: ${medications}`,
    oncelikliKayit: (condition: string) => `Öncelikli Kayıt: ${condition}`,
    normalRutin: 'Normal Rutin',
    rizaYokRozeti: 'Rıza yok',
    duzenleTitle: (name: string) => `${name} sağlık dosyasını düzenle`,
    yazdirTitle: (name: string) => `${name} sağlık kartını yazdır`,
    // G19 Görev 6 (A4/B7) — PDF olarak kaydet önerisi bu addan türer
    // (lib/print.ts:belgeAdiylaYazdir).
    yazdirBelgeAdi: (name: string) => `Sağlık Kartı — ${name}`,
    kayitBulunamadi: 'Arama kriterlerine uyan sağlık kaydı bulunamadı.',
  },
  modal: {
    baslik: (name: string) => `${name} Sağlık & Diyet Bilgi Kartı`,
    iptal: 'İptal Et',
  },
  yazdirRapor: {
    baslik: 'Yemekhane Alerji ve Diyet Listesi',
    tarihEtiketi: (tarih: string) => `Rapor Tarihi: ${tarih}`,
    // G114 T10: mutfak çıktısı yalnız alerji + diyet taşır (G114 T6); toplam ve görevli satırı revir / özel durum anmaz.
    toplamEtiketi: (count: number) => `Toplam Alerjili / Diyetli Öğrenci Sayısı: ${count}`,
    gorevliEtiketi: 'Görevli: Yemekhane Sorumlusu',
    aciklama:
      '* Bu liste okul idaresince beyan edilen güncel veli kayıt bilgilerinden çekilmiştir. Alerjen ve diyet uyarısı bulunan öğrencilerin porsiyonlarına ve mutfak hijyenine azami dikkat gösterilmelidir.',
    thSira: 'Sıra',
    thAd: 'Öğrenci Adı Soyadı',
    thGrup: 'Grup',
    // G19 Karar 3 (2026-08-11, kullanıcı kararı) — "Şube Sorumlusu" →
    // "Şube": hücrede basılan veri yalnız çıplak sınıf adı (`row.className`),
    // bir sorumlu kişi adı DEĞİL — eski etiket yanıltıcıydı.
    thSube: 'Şube',
    thAlerji: 'Gıda Alerjileri',
    thDiyet: 'Yemekhane Diyet / Menü Notu',
    bosSatir: 'Sistemde kayıtlı herhangi bir gıda alerjisi veya diyet kısıtlaması olan öğrenci bulunmamaktadır.',
    altBilgi: (orgAdi: string) => `${orgAdi} Okul Müdürü / Komisyonu`,
    altBilgiNot: '* Islak imza ile yemekhane panosuna asılması önerilir.',
    belirtilmemis: 'Belirtilmemiş',
  },
  // G19 Görev 16 — Excel indirme kolon başlıkları (YemekhaneRaporu'nun basılı
  // tablosunu aynalar — bkz. saglik-istatistik.tsx:EXCEL_KOLONLARI; sayfa adı
  // için ayrı anahtar YOK, istatistik.belgeAdi ("Alerji ve Diyet Listesi")
  // aynen yeniden kullanılır — zaten aynı raporun görünen adı).
  // Düzeltme turu 1 (M2) — `kolonAd`/`kolonGrup`/`kolonAlerji`/`kolonHastalik`/
  // `kolonDiyet`/`kolonDiger` SİLİNDİ: metinleri `yazdirRapor.thAd`/`thGrup`/
  // `thAlerji`/`thDiyet` (ve o tarihte kronik rahatsızlık ile diğer özel koşul
  // başlık anahtarları) ile BİREBİR aynıydı (etiket ikizi) — saglik-istatistik.tsx
  // artık doğrudan o anahtarları kullanır. G114 T6 (E1) — mutfak çıktısı yalnız
  // alerji + diyet taşır: kronik rahatsızlık ve diğer özel koşul sütunları ile
  // onların başlık anahtarları KALDIRILDI (beş sütun: Ad, Grup, Şube, Alerji, Diyet).
  // G19 Karar 3 (2026-08-11) — `excelRapor.kolonSube` ("Şube") SİLİNDİ:
  // yukarıdaki `yazdirRapor.thSube` "Şube Sorumlusu"dan "Şube"ye
  // düzeltildiği için ayrı bir Excel-özel etiket artık GEREKSİZ İKİZ oldu —
  // saglik-istatistik.tsx da `thSube`yi doğrudan kullanır (tek kaynak).
  saglikKarti: {
    baslik: 'Öğrenci Sağlık Bilgi Kartı',
    ad: 'Ad Soyad:',
    sinif: 'Sınıf / Şube:',
    kanGrubu: 'Kan Grubu:',
    alerjiler: 'Gıda Alerjileri:',
    hastaliklar: 'Kronik Rahatsızlıklar:',
    diyet: 'Yemekhane Diyet Notu:',
    ilac: 'Düzenli İlaç:',
    acil: 'Acil Durum Protokolü:',
    ozelDurum: 'Özel Durum:',
    yokDegeri: '—',
  },
} as const;

// HEALTH_ALLERGIES/HEALTH_ILLNESSES (@shared/health) slug→görünen-etiket
// eşlemesi — hem tablo satırlarındaki pill'ler HEM şube özeti rozetleri
// (features/health/api.ts summarizeHealthByClass) bu iki fonksiyonu paylaşır.
export function allergyEtiket(slug: HealthAllergySlug): string {
  return HEALTH_ALLERGIES.find((item) => item.slug === slug)?.etiket ?? slug;
}

export function illnessEtiket(slug: HealthIllnessSlug): string {
  return HEALTH_ILLNESSES.find((item) => item.slug === slug)?.etiket ?? slug;
}

// announcements/messages.ts'teki formatDuyuruTarihi İLE AYNI dd.MM.yyyy
// kalıbı — yazdır raporunun tarih satırı için.
export function formatSaglikRaporuTarihi(date: Date = new Date()): string {
  return format(date, 'dd.MM.yyyy');
}

// save_health_profile/get_child_health_summary'nin fırlattığı düz Error(kod)
// literalleri — features/media/messages.ts'teki mapMediaError İLE AYNI
// "includes" kalıbı (tam eşleşme DEĞİL, Global Kısıtlar AYNEN).
export function mapHealthError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return HEALTH_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return HEALTH_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('riza_yok')) return HEALTH_METIN.hatalar.riza_yok;
  }
  return HEALTH_METIN.hatalar.bilinmeyen;
}
