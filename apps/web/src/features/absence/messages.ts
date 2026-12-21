import { ABSENCE_REASON_TYPES, type AbsenceReasonType } from '@shared/absence';
import type { BadgeTone } from '../../components/ui/badge';
import type { AbsenceStatus } from './api';

// features/absence/messages.ts — §10.7: kullanıcıya görünen tüm metinler
// burada. Mazeret akışının personel tarafı (bekleyen-mazeretler.tsx,
// /attendance/excuses); veli tarafı Y4-9a'da kalktı.
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

export const ABSENCE_METIN = {
  hata: {
    baslik: 'Mazeret bilgileri yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  // create_absence_notice/resolve_absence_notice'ın fırlattığı düz
  // Error(kod) literalleri — documents/messages.ts:mapDocumentsError İLE
  // AYNI "includes" kalıbı. `sube_atanmadi` metni G15 devir notu AYNEN:
  // mazeret bağlamına uyarlanmış Türkçe karşılık (messages/messages.ts:
  // MESSAGES_METIN.hatalar.sube_atanmadi İLE AYNI anahtar, FARKLI cümle —
  // o ekran mesajlaşmanın açılmasından bahseder, bu ekran onay akışından).
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    gecersiz_durum: 'Bu talep zaten işlenmiş — liste güncellendi.',
    sube_atanmadi:
      'Öğrenci şu an bir sınıfa atanmadığından mazeret onaylanamıyor; önce sınıf ataması yapın.',
    bilinmeyen: HATA_GENEL,
  },
  durum: {
    pending: 'Bekliyor',
    approved: 'Onaylandı',
    rejected: 'Reddedildi',
  } satisfies Record<AbsenceStatus, string>,
  panel: {
    baslik: 'Bekleyen Mazeretler',
    acAria: 'Bekleyen Mazeretler panelini aç',
    kapatAria: 'Bekleyen Mazeretler panelini kapat',
    bos: {
      baslik: 'Bekleyen mazeret talebi yok',
    },
    onayla: 'Onayla',
    reddet: 'Reddet',
    basari: {
      onaylandi: 'Mazeret talebi onaylandı.',
      reddedildi: 'Mazeret talebi reddedildi.',
    },
    redDialog: {
      baslik: 'Mazeret Talebini Reddet',
      aciklama: (childName: string) =>
        `${childName} için mazeret talebini reddetmek üzeresiniz. Red notu kayıtta saklanır.`,
      notEtiketi: 'Red Notu',
      onaylaButonu: 'Reddet',
      vazgec: 'Vazgeç',
    },
  },
} as const;

// Y4-3 — durum rozetinin tonu (bekliyor → warning, onaylandı → success, reddedildi → danger).
export const ABSENCE_DURUM_TONU: Record<AbsenceStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

// Y4-3 — /attendance/excuses "Mazeret Kayıtları" ekranı ve "Mazeret Kaydı Ekle" penceresi (kart F1 / F2).
// Yönetici kaydı tek adımda onaylanır; o günlerin yoklaması "İzinli" olur ("Geldi" günleri değişmez).
export const MAZERET_KAYIT_METIN = {
  sayfa: {
    baslik: 'Mazeret Kayıtları',
    aciklama: 'Velilerin bildirdiği devamsızlık mazeretleri. Eklediğiniz kayıt hemen onaylanır.',
    ekle: 'Mazeret Kaydı Ekle',
  },
  hata: {
    baslik: 'Mazeret kayıtları yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
  },
  bos: {
    baslik: 'Henüz mazeret kaydı yok',
    aciklama: 'Bir veli çocuğunun gelemeyeceğini bildirdiğinde mazereti buraya ekleyin.',
  },
  suzgec: {
    aramaEtiketi: 'Mazeretlerde ara',
    aramaYerTutucu: 'Çocuk adı ya da açıklama',
    durumEtiketi: 'Durum',
    tumDurumlar: 'Tüm durumlar',
    sayac: (adet: number) => `${adet} kayıt`,
    sonucYok: 'Bu süzgeçlere uyan mazeret kaydı yok.',
  },
  tablo: {
    etiket: 'Mazeret kayıtları',
    kolonlar: {
      tarih: 'Tarih',
      cocuk: 'Çocuk',
      neden: 'Neden',
      aciklama: 'Açıklama',
      durum: 'Durum',
    },
    aciklamaYok: '—',
  },
  form: {
    baslik: 'Mazeret Kaydı Ekle',
    aciklama: 'Kayıt hemen onaylanır ve bu günlerin yoklamasına "İzinli" yazılır. "Geldi" işaretli günler değişmez.',
    cocukAra: 'Çocuk ara',
    cocukAraYerTutucu: 'Ad ya da soyad yazın',
    cocuk: 'Çocuk',
    cocukSecin: 'Bir çocuk seçin',
    cocukYok: 'Aramaya uyan çocuk bulunamadı.',
    baslangic: 'Başlangıç günü',
    bitis: 'Bitiş günü',
    neden: 'Neden',
    aciklamaEtiket: 'Açıklama (isteğe bağlı)',
    kurallar: 'En çok 30 gün geriye, en çok 30 günlük aralık girilebilir.',
    vazgec: 'Vazgeç',
    kaydet: 'Kaydet',
  },
  hatalar: {
    sube_atanmadi: 'Bu çocuk henüz bir sınıfa atanmadığı için mazeret kaydı açılamıyor.',
  },
  basari: {
    kaydedildi: 'Mazeret kaydedildi ve onaylandı.',
  },
  // "Dışa aktar" menüsünün tanımı (disa-aktarim.ts tüketir). `kolonlar` anahtar sırası sütun sırasıdır.
  disaAktar: {
    belgeAdi: 'Mazeret Kayıtları',
    dosyaAdiGovdesi: 'mazeret-kayitlari',
    kolonlar: {
      baslangic: 'Başlangıç',
      bitis: 'Bitiş',
      cocuk: 'Çocuk',
      neden: 'Neden',
      aciklama: 'Açıklama',
      durum: 'Durum',
    },
    ozet: {
      toplam: 'Toplam kayıt',
      bekleyen: 'Bekleyen',
    },
    filtre: {
      durum: 'Durum',
      arama: 'Arama',
    },
  },
} as const;

// Mazeret Kaydı Ekle penceresinin hata eşlemesi: `sube_atanmadi` kayıt bağlamındaki cümleyle (kart
// "Paketler arası arayüz"), öbür kodlar ortak `mapAbsenceError` ile.
export function mapMazeretKaydiError(error: unknown): string {
  if (error instanceof Error && error.message.includes('sube_atanmadi')) {
    return MAZERET_KAYIT_METIN.hatalar.sube_atanmadi;
  }
  return mapAbsenceError(error);
}

// documents/messages.ts:mapDocumentsError İLE AYNI "includes" kalıbı — tam
// eşleşme DEĞİL (Error(error.message) düz kod literalidir, ama gelecekte
// EF'in edgeErrorCode'u da AYNI kanonik kodları döndüğünden tek eşleme
// yeterli).
export function mapAbsenceError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('sube_atanmadi')) return ABSENCE_METIN.hatalar.sube_atanmadi;
    if (error.message.includes('yetkisiz')) return ABSENCE_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return ABSENCE_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('gecersiz_durum')) return ABSENCE_METIN.hatalar.gecersiz_durum;
  }
  return ABSENCE_METIN.hatalar.bilinmeyen;
}

// @shared/absence:ABSENCE_REASON_TYPES (slug+etiket çifti, RPC CHECK
// sözleşmesinin bir parçası) üzerinden O(1)'e yakın arama — bu sözlük
// TEKRARLANMAZ (absence.ts başlık yorumu: "burada çevrilecek bir kaynak
// sabiti YOK, slug+etiket çifti bu görevde YENİ tanımlanır" — yani zaten TEK
// doğru kaynak orası).
const ABSENCE_REASON_LABELS: Record<AbsenceReasonType, string> = Object.fromEntries(
  ABSENCE_REASON_TYPES.map((r) => [r.slug, r.etiket]),
) as Record<AbsenceReasonType, string>;

export function absenceReasonEtiket(slug: AbsenceReasonType): string {
  return ABSENCE_REASON_LABELS[slug];
}

// 'YYYY-AA-GG' → 'GG.AA.YYYY' — saf string dönüşümü (saat dilimsiz takvim
// günleri, Date nesnesi hiç devreye girmez).
function formatMazeretTarih(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

// Tek günlük mazeret (dateFrom === dateTo) TEK tarih gösterir — aralık
// notasyonu ("5.8.2026 – 5.8.2026") gereksiz tekrar OLURDU.
export function formatMazeretTarihAraligi(dateFrom: string, dateTo: string): string {
  const baslangic = formatMazeretTarih(dateFrom);
  if (dateFrom === dateTo) return baslangic;
  return `${baslangic} – ${formatMazeretTarih(dateTo)}`;
}
