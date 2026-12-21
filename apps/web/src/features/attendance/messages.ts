// features/attendance/messages.ts
// §10.7: kullanıcıya görünen tüm metinler burada, JSX'e gömülmez.
// Günlük yoklama sayfası (Görev 5), çocuk-seçim detay diyaloğu (Görev 6) ve
// çocuk detayındaki "Devam" sekmesinin (Görev 7/8) tükettiği sözlük — bu
// görevde (Görev 4) ekranlar YOK, CHILDREN_METIN/STAFF_METIN'in Görev 4'te
// ekransız üretilmesiyle AYNI kalıp.
import type { AttendanceStatus, AttendanceSummary } from '@shared/attendance';
import type { BadgeTone } from '../../components/ui/badge';

// hata.genel / hatalar.bilinmeyen İKİ AYRI yerde AYNI metni gösterir — tek
// doğru kaynak (children/messages.ts'teki kvkk_onayi_yok:
// CHILDREN_METIN.foto.kvkkMetni cross-reference kalıbının AYNISI, ama o
// örnekte CHILDREN_HATA_MESAJLARI ayrı bir modül-seviyesi const olduğu için
// CHILDREN_METIN tamamlandıktan SONRA ona referans verebiliyordu — burada
// "hatalar" ATTENDANCE_METIN'in İÇİNDE, aynı obje literalinde olduğundan
// (bir obje literali içindeki bir alan başka bir alana doğrudan referans
// veremez) ortak metin önce modül-seviyesi bir sabitte tutulur.
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

export const ATTENDANCE_METIN = {
  baslik: 'Yoklama',
  // G93-D-1 Görev A1 — /attendance PageContainer description'ı (Dalga E'de
  // bağlanır; bu koşuda route dosyasına DOKUNULMAZ).
  aciklama: 'Seçilen sınıfın günlük yoklaması; mazeret onayları üstte.',
  // Sınıf seçili günlük yoklama listesinde toplu "hepsi geldi" aksiyonu.
  tumunuGeldi: 'Tümünü Geldi İşaretle',
  // /attendance kontrol şeridi (Görev 5) — sınıf Select'in etiketi/tetik
  // erişilebilir adı + DatePicker'ın Label'ı (children/index.tsx'teki
  // filtre şeridi kalıbıyla AYNI: Label htmlFor + SelectTrigger aria-label).
  kontroller: {
    sinif: 'Sınıf',
    sinifSecEtiket: 'Sınıf seç',
    tarih: 'Tarih',
  },
  // /attendance/history (Görev 6) ekranına ÖZEL metinler. Bu ekran sınıf+gün
  // bazlı salt-okunur geçmiş.
  gecmisSayfa: {
    baslik: 'Yoklama Geçmişi',
    // G93-D-1 Görev A1 — /attendance/history PageContainer description'ı.
    aciklama: 'Geçmiş günlerin yoklama kayıtları, sınıf ve tarihe göre.',
    // bos.sinifYok'un aksine ("Yoklama ALMAK için…") burası salt-okunur
    // görüntüleme bağlamında doğru fiil çekimini taşır.
    sinifSecilmedi: {
      baslik: 'Sınıf seçilmedi',
      aciklama: 'Geçmiş yoklama kayıtlarını görmek için önce bir sınıf seçin.',
    },
  },
  // Her satırın "Detay" ghost butonu (Görev 5) — detay ObjECT'i (aşağıda)
  // Sheet'in ALAN etiketlerini taşıdığından (gelisSaati/cikisSaati/…) satırın
  // kendi buton metni ÇAKIŞMASIN diye ayrı bir üst-seviye anahtarda tutulur.
  satir: {
    detay: 'Detay',
    // G113 T4 — AttendanceToggle (radiogroup) erişilebilir adı: seçenekler hangi çocuğa ait.
    yoklamaAria: (ad: string) => `${ad} yoklaması`,
  },
  // Global Kısıtlar AYNEN: present/absent/late/excused + işaretsiz (status
  // null) için 5. etiket — api.ts'teki DailySheetRow.status (AttendanceStatus
  // | null) render edilirken `ATTENDANCE_METIN.durum[row.status ?? 'isaretsiz']`
  // ile okunur.
  durum: {
    present: 'Geldi',
    absent: 'Gelmedi',
    late: 'Geç geldi',
    excused: 'İzinli',
    isaretsiz: 'İşaretlenmedi',
  },
  // Her çocuk satırının açılan detay panelinin alan etiketleri (Görev 5/6).
  detay: {
    gelisSaati: 'Geliş Saati',
    cikisSaati: 'Çıkış Saati',
    teslimVeli: 'Teslim Alan Veli',
    veliSecilmedi: 'Seçilmedi',
    not: 'Not',
    kaydet: 'Kaydet',
    basarili: 'Yoklama kaydedildi.',
    // G22 Faz 4 — "Teslim Alan Veli" seçicisinin (Faz 5) iki gruplu hale
    // gelmesi: fetchPickupGuardians (veliler) + fetchPickupContacts (onaylı
    // acil kişiler) iki AYRI kaynaktan gelir, seçici bu iki grubu başlıkla
    // ayırır. Hata metni AYRICA gerekmiyor — save_attendance'ın contact
    // guard'ı (karşılıklı-dışlama + onay/teslim-yetkisi kontrolü) zaten
    // `gecersiz_girdi` fırlatıyor, mapAttendanceError bunu HALİHAZIRDA
    // `hatalar.gecersiz_girdi`ye eşliyor (aşağıda, YENİ literal GEREKMEDİ).
    teslimGrubu: {
      veliler: 'Veliler',
      kisiler: 'Onaylı Kişiler',
    },
  },
  // Günlük sınıf özeti (Görev 5) — kesin şekli o ekranın brief'inde
  // netleşecek, burada yalnız asgari bölüm başlığı var (children/staff'taki
  // "bos" bölümlerinin ekransız üretilmesiyle AYNI ihtiyat).
  ozet: {
    baslik: 'Bugünün Özeti',
  },
  // "Devam" sekmesindeki tablo kolon başlıkları — ChildAttendanceRow
  // (api.ts: date/status/checkInAt/note) alanlarıyla BİREBİR eşlenir.
  devam: {
    kolonlar: {
      tarih: 'Tarih',
      durum: 'Durum',
      gelisSaati: 'Geliş Saati',
      not: 'Not',
    },
    // İnceleme düzeltmesi (Important, Görev 7) — ÖNCEDEN `bos.kayitYok`
    // ("Henüz yoklama kaydı yok" / "…geçmiş dönemde…") kullanılıyordu; bu
    // metin YANLIŞ BİLGİ verir çünkü sekme yalnız SON 30 GÜNÜ gösterir —
    // 30 günden eski kaydı olan bir çocukta "henüz yok / geçmiş dönemde
    // bulunmuyor" ifadesi doğru değildir (kayıt VAR, yalnız pencerenin
    // dışında). Metin 30-günlük pencereyi AÇIKÇA belirtir; devam-sekmesine
    // özgü olduğundan `bos` (genel /attendance ekranı için) yerine BURADA.
    bos: {
      baslik: 'Son 30 günde yoklama kaydı yok',
      aciklama: 'Bu öğrenci için son 30 gün içinde yoklama kaydı bulunmuyor.',
    },
  },
  bos: {
    // A9 incelemesinin Minor bulgusu (Aşama 10 Görev 1 devri): bu iki metin
    // İKİ FARKLI anlamsal durumu ayırır — sinifAtanmamis: sınıf sorgusu BOŞ
    // döndü (okulda hiç sınıf yok, classes.length
    // === 0); sinifYok: sınıf listesi DOLU ama kullanıcı HENÜZ seçim yapmadı
    // (classId === null, >1 sınıf ilk render). routes/attendance/index.tsx bu
    // iki dalı AYIRIR — ÖNCEDEN ikisi de sinifYok'u paylaşıyordu ("henüz
    // sınıf yok" ile "bir sınıf seç" farklı durumlar olduğu halde aynı metni
    // gösteriyordu).
    sinifAtanmamis: {
      baslik: 'Henüz sınıf yok',
      aciklama: 'Yoklama alabilmek için önce Sınıflar sayfasından bir sınıf ekleyin.',
    },
    sinifYok: {
      baslik: 'Sınıf seçilmedi',
      aciklama: 'Yoklama için önce bir sınıf seçin.',
    },
    cocukYok: {
      baslik: 'Bu sınıfta öğrenci yok',
      aciklama: 'Yoklama alınacak aktif öğrenci bulunmuyor.',
    },
  },
  // Ekran-seviyesi sorgu hatası (durumlar: yükleniyor/boş/hata) —
  // CHILDREN_METIN.hata/STAFF_METIN.hata İLE AYNI kalıp.
  hata: {
    baslik: 'Yoklama yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
    genel: HATA_GENEL,
  },
  // save_attendance RPC'sinin (P0001) fırlattığı literaller + istemci-taraflı
  // ağ hatası — Global Kısıtlar AYNEN: "error.message.includes(literal)".
  // `baglanti` metni §11.2 #12 (çevrimdışı MVP kuralı) AYNEN.
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    baglanti: 'İşlem şu anda yapılamıyor. Yoklama kaydedilmedi — tekrar deneyin; sorun sürerse uygulamayı kapatıp yeniden açın.',
    bilinmeyen: HATA_GENEL,
  },
  // G109 T7 — /attendance/history "Dışa aktar" menüsü (Excel / CSV / PDF raporu): rapor adı, dosya
  // adı gövdesi, sütun başlıkları ve sınıf seçilmeden menünün pasif nedeni. Durum etiketleri
  // `durum`dan, süzgeç özeti etiketleri `kontroller`den gelir (burada TEKRAR TANIMLANMAZ).
  disaAktar: {
    belgeAdi: 'Yoklama Çizelgesi',
    dosyaAdiGovdesi: 'yoklama-cizelgesi',
    kolonlar: {
      ogrenci: 'Öğrenci',
      durum: 'Durum',
      giris: 'Giriş',
      cikis: 'Çıkış',
      teslimAlan: 'Teslim Alan',
      not: 'Not',
    },
    sinifSecilmedi: 'Önce bir sınıf seçin',
  },
} as const;

// Özet çipi metni ("Geldi: 12") — CLASSES_METIN.formatDoluluk İLE AYNI kalıp:
// sayı biçimlendirmesi çeviri GEREKTİRMEZ, JSX'e gömülü şablon yerine burada
// tek doğru kaynak. `ATTENDANCE_METIN.durum[status]` etiketiyle birlikte
// kullanılır (routes/attendance/index.tsx).
export function formatOzetEtiketi(etiket: string, sayi: number): string {
  return `${etiket}: ${sayi}`;
}

// routes/attendance/history.tsx'teki (Görev 6) dosya-yerel DURUM_TONE'un
// AYNI kalıbı — ATTENDANCE_METIN.durum'un (yalnız METİN) Badge `tone`
// karşılığı, children/messages.ts'teki CHILD_STATUS_TONE'un birebir emsali.
// Görev 7 (çocuk detayı "Devam" sekmesi) İKİNCİ tüketici olduğundan burada
// ortak, dışa açık kaynağa taşınır; history.tsx kendi kopyasını tutmak
// yerine BURADAN import eder (tek doğru kaynak, iki yerde aynı eşleme
// sürüklenmesin diye).
export const ATTENDANCE_DURUM_TONE: Record<AttendanceStatus, BadgeTone> = {
  present: 'success',
  absent: 'danger',
  late: 'warning',
  excused: 'info',
};

// "Devam" sekmesinin (Görev 7) özet satırı — task-7-brief AYNEN: "Son 30
// gün: X geldi · Y gelmedi · Z geç · W izinli". `AttendanceSummary.unmarked`
// BİLİNÇLİ KULLANILMAZ: bu ekranda hiç yoklama alınmamış bir gün satır
// ÜRETMEZ (fetchChildHistory yalnız var olan attendance kayıtlarını döner),
// bu yüzden "kayıtsız gün" kavramı burada YOK — /attendance'taki "işaretsiz"
// (bir sınıfın o GÜNKÜ listesinde henüz durumu girilmemiş çocuk) ile
// KARIŞTIRILMAZ (brief'in ayrım gerekçesi).
export function formatDevamOzeti(summary: AttendanceSummary): string {
  return (
    `Son 30 gün: ${summary.present} geldi · ${summary.absent} gelmedi · ` +
    `${summary.late} geç · ${summary.excused} izinli`
  );
}

// "Tümünü Geldi İşaretle" başarı toast'ı (Global Kısıtlar #4: "N çocuk
// işaretlendi") — yalnız o anda İŞARETSİZ olup `present` yapılan satır
// sayısını alır (zaten işaretli satırlar sayılmaz).
export function formatTumunuGeldiBasarili(sayi: number): string {
  return `${sayi} öğrenci işaretlendi`;
}

// save_attendance RPC'sinin (supabase/migrations/20260730200000_attendance.sql)
// fırlattığı P0001 literalleri + istemci-taraflı ağ hatası (fetch tamamen
// başarısız olduğunda supabase-js'in ürettiği ham TypeError, `.rpc()`
// çağrısını reddedip saveAttendance'ın kendi try/catch'i OLMADAN doğrudan
// çağırana sızar) — features/children/messages.ts'teki mapChildError
// kalıbından TEK farkı: orada `error.message in HARİTA` (tam eşleşme),
// burada Global Kısıtlar'ın AÇIKÇA istediği `error.message.includes(literal)`
// (P0001 mesajı SQL literal'iyle bire bir aynı olsa da sözleşme böyle
// yazıldığı için birebir izlenir).
export function mapAttendanceError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return ATTENDANCE_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return ATTENDANCE_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('Failed to fetch')) return ATTENDANCE_METIN.hatalar.baglanti;
  }
  return ATTENDANCE_METIN.hatalar.bilinmeyen;
}
