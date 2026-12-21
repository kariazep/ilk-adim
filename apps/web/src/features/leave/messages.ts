import { LEAVE_TYPES, type LeaveTypeSlug, type StaffLeaveStatus } from '@shared/leave';
import type { BadgeTone } from '../../components/ui/badge';

// features/leave/messages.ts — §10.7: /leave ekranının tükettiği tüm metinler.
// Kaynak: git show 4ff0a4c:src/lib/i18n/translations/staff.ts ('leave.*'
// anahtarları — LeaveSection.tsx başlık yorumu "i18n 'leave.*' anahtar seti
// TAM; burada YENİ anahtar EKLENMEZ" ilkesinin bu porttaki karşılığı: anlamca
// BİREBİR aktarılır, yalnız "Sil" (leave.deleteButton/deleteConfirm) YOK —
// G4'ün RPC yüzeyinde bir delete_staff_leave YOK (yalnız create/resolve,
// izin_sema.sql), staff-members/messages.ts'teki hard-delete→arşivleme
// dönüşümüyle AYNI "kaynak sayımı spec'i yener" ilkesi (rapora bkz.).
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

const LEAVE_TYPE_ETIKETLERI = Object.fromEntries(LEAVE_TYPES.map((t) => [t.slug, t.etiket])) as Record<
  LeaveTypeSlug,
  string
>;

export function izinTuruEtiket(type: LeaveTypeSlug): string {
  return LEAVE_TYPE_ETIKETLERI[type];
}

// Badge tone haritası (brief Adım 1 AYNEN): pending=semantic-warning,
// approved=semantic-success, rejected=semantic-danger.
export const LEAVE_STATUS_TONE: Record<StaffLeaveStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export const LEAVE_METIN = {
  sayfa: {
    baslik: 'İzinler',
    aciklama: 'Personel izin talepleri ve onay durumu.',
  },
  hata: {
    baslik: 'İzin bilgileri yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  // create_staff_leave/resolve_staff_leave'in fırlattığı düz Error(kod)
  // literalleri — staff-members/messages.ts:mapPersonelError İLE AYNI
  // "includes" kalıbı.
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    // D3 final-fix kalıbı — metin dürüst: kayıt gerçekten güncellendi (liste
    // yeniden çekiliyor), yalnız kullanıcının istediği geçiş ARTIK geçerli değil.
    gecersiz_durum: 'Bu izin talebinin durumu değişmiş. Liste güncellendi.',
    bilinmeyen: HATA_GENEL,
  },
  durum: {
    pending: 'Beklemede',
    approved: 'Onaylandı',
    rejected: 'Reddedildi',
  } satisfies Record<StaffLeaveStatus, string>,

  form: {
    baslik: 'İzin Talebi Oluştur',
    alanlar: {
      staff: { etiket: 'Personel', yerTutucu: '—' },
      type: { etiket: 'İzin türü' },
      dateFrom: { etiket: 'Başlangıç' },
      dateTo: { etiket: 'Bitiş' },
      note: { etiket: 'Not (isteğe bağlı)' },
    },
    kaydet: 'Talep Oluştur',
    basarili: 'İzin talebi oluşturuldu.',
    // LeaveSection.tsx:leave-overlap-warning AYNEN — talep ENGELLENMEZ,
    // yalnız sarı bir uyarı (izin_sema.sql TASARIM KARARI 2).
    cakismaUyarisi: (name: string) => `Dikkat: ${name} için bu aralıkla çakışan bir izin kaydı zaten var.`,
    // Okulda aktif personel yok.
    personelYok: {
      baslik: 'İzin talebi açılamıyor',
      yonetici: 'Okulda aktif personel kaydı yok — önce Personel ekranından personel ekleyin.',
    },
  },

  liste: {
    baslik: 'İzin Talepleri',
    sayacEtiket: (count: number) => `${count} kayıt`,
    bos: { baslik: 'İzin kaydı yok. İlk talep oluşturulduğunda burada listelenir.' },
    aramaSonucuYok: 'Bu filtreye uyan izin kaydı yok.',
    filtre: {
      tumu: 'Tümü',
    },
    sureEtiket: (count: number) => `${count} gün`,
    redNotuEtiketi: 'Red notu',
    onayla: 'Onayla',
    reddet: 'Reddet',
    onaylaAria: (name: string) => `${name} iznini onayla`,
    reddetAria: (name: string) => `${name} iznini reddet`,
    basari: {
      onaylandi: 'İzin talebi onaylandı.',
      reddedildi: 'İzin talebi reddedildi.',
    },
    redDialog: {
      baslik: 'İzin Talebini Reddet',
      aciklama: (name: string) => `${name} personelinin izin talebi reddedilecek. Bu not personelin izin kaydında görünecek.`,
      notEtiketi: 'Red Notu',
      onaylaButonu: 'Reddet',
      iptal: 'Vazgeç',
    },
  },

  // G109 T12 — "Dışa aktar" menüsünün (Excel / CSV / PDF raporu) izin listesi tanımı
  // (features/leave/disa-aktarim.ts tüketir). `kolonlar` anahtar sırası sütun sırasıdır.
  // Telefon ve e-posta sütunu yok: liste yalnız izin kaydını (kim, ne zaman, hangi karar)
  // dışarı çıkarır.
  disaAktar: {
    belgeAdi: 'İzin Listesi',
    dosyaAdiGovdesi: 'izin-listesi',
    kolonlar: {
      personel: 'Personel',
      tur: 'İzin Türü',
      baslangic: 'Başlangıç',
      bitis: 'Bitiş',
      gun: 'Gün',
      durum: 'Durum',
      not: 'Not',
      kararNotu: 'Karar Notu',
      talepTarihi: 'Talep Tarihi',
    },
    ozet: {
      bekleyen: 'Bekleyen',
      onayli: 'Onaylı',
      reddedilen: 'Reddedilen',
    },
    filtre: {
      kampus: 'Kampüs',
    },
  },
} as const;

export function mapLeaveError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return LEAVE_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return LEAVE_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('gecersiz_durum')) return LEAVE_METIN.hatalar.gecersiz_durum;
  }
  return LEAVE_METIN.hatalar.bilinmeyen;
}

// 'YYYY-AA-GG' → 'GG.AA.YYYY' — absence/messages.ts:formatMazeretTarih İLE
// AYNI saf string dönüşümü (saat dilimsiz takvim günleri, Date nesnesi hiç
// devreye girmez — features NÖTR ilkesi, staff-members/messages.ts'teki AYNI
// isimli fonksiyondan İTHAL EDİLMEZ, burada TEKRAR tanımlanır).
function formatIzinTarihi(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;
}

// Tek günlük izin (dateFrom === dateTo) TEK tarih gösterir — aralık
// notasyonu gereksiz tekrar OLURDU (absence/messages.ts:formatMazeretTarihAraligi
// İLE AYNI ilke).
export function formatIzinTarihAraligi(startDate: string, endDate: string): string {
  const baslangic = formatIzinTarihi(startDate);
  if (startDate === endDate) return baslangic;
  return `${baslangic} – ${formatIzinTarihi(endDate)}`;
}
