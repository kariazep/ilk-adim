import type { EventType } from '@shared/meb-calendar';

// features/calendar/messages.ts — Dalga 2 (iletişim) Görev 11: /calendar
// (Eğitim Takvimi) + veli portalı Etkinlikler kartının PAYLAŞTIĞI metinler +
// tip etiket/renk sözlüğü (brief "Interfaces" AYNEN: "tip etiket/renk
// sözlüğü messages.ts"). §10.7: kullanıcıya görünen TÜM metinler burada.
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

export const CALENDAR_METIN = {
  sayfa: {
    baslik: 'Takvim',
    // G93-D-1 Görev A1 — /calendar PageContainer description'ı.
    aciklama: 'Okul etkinlikleri ve MEB resmî takvimi.',
    yeniEtkinlik: 'Yeni Etkinlik',
  },
  istatistik: {
    // CalendarPanel klonu (4ff0a4c) `stats` nesnesiyle BİREBİR 5 metrik —
    // brief "5'li istatistik şeridi".
    toplam: 'Toplam Etkinlik',
    yaklasan: 'Yaklaşan',
    veliToplantisi: 'Veli Toplantısı',
    kayitYenileme: 'Kayıt Yenileme',
    okulEtkinligi: 'Okul Etkinliği',
  },
  arama: {
    etiket: 'Etkinlik ara',
    yerTutucu: 'Etkinlik ara...',
  },
  sekmeler: {
    tumu: 'Tümü',
  },
  kart: {
    konumYok: 'Konum belirtilmedi',
    mebRozeti: 'MEB',
    duzenle: 'Düzenle',
    sil: 'Sil',
  },
  bos: {
    baslik: 'Henüz etkinlik yok',
    aciklama: 'İlk etkinlik eklendiğinde burada görünür.',
    eylem: 'Etkinlik Ekle',
    aramaBaslik: 'Sonuç bulunamadı',
    aramaAciklama: 'Arama veya filtre kriterlerine uyan etkinlik yok.',
  },
  hata: {
    baslik: 'Etkinlikler yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  sil: {
    baslik: 'Etkinliği sil',
    aciklama: 'Bu etkinlik silinsin mi? Bu işlem geri alınamaz.',
    onayla: 'Sil',
    basarili: 'Etkinlik silindi.',
  },
  form: {
    baslikYeni: 'Yeni Etkinlik',
    baslikDuzenle: 'Etkinliği Düzenle',
    alanlar: {
      title: { etiket: 'Başlık' },
      eventDate: { etiket: 'Tarih' },
      type: { etiket: 'Tür' },
      location: { etiket: 'Konum' },
      description: { etiket: 'Açıklama' },
    },
    kaydet: 'Kaydet',
    basariliOlustur: 'Etkinlik oluşturuldu.',
    basariliGuncelle: 'Etkinlik güncellendi.',
  },
  meb: {
    baslik: 'MEB Resmi Takvimi',
    aciklama: '2026-2027 eğitim yılı resmi takvimi — tek tıkla okul takvimine aktar.',
    tumunuAktar: 'Tümünü Aktar',
    aktarilan: 'Takvimde',
    aktar: 'Aktar',
    hepsiAktarildi: 'Tüm MEB etkinlikleri zaten takvimde.',
  },
  hatirlatici: {
    baslik: 'Günün Hatırlatıcısı',
    tamam: 'Anladım',
    butonEtiketi: 'Hatırlatıcı',
  },
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    baglanti: 'İşlem şu anda yapılamıyor. Etkinlik kaydedilmedi — tekrar deneyin; sorun sürerse uygulamayı kapatıp yeniden açın.',
    bilinmeyen: HATA_GENEL,
  },
  // G109 T13 — "Dışa aktar" menüsünün (Excel / CSV / PDF raporu) etkinlik listesi tanımı
  // (features/calendar/disa-aktarim.ts tüketir). `kolonlar` anahtar sırası sütun sırasıdır.
  // `filtre.kampus` süzgeç özetinin kampüs parçasıdır.
  disaAktar: {
    belgeAdi: 'Etkinlik Listesi',
    dosyaAdiGovdesi: 'etkinlik-listesi',
    kolonlar: {
      tarih: 'Tarih',
      baslik: 'Başlık',
      tur: 'Tür',
      yer: 'Yer',
      aciklama: 'Açıklama',
      kaynak: 'Kaynak',
    },
    kaynak: { okul: 'Okul', meb: 'MEB' },
    filtre: { tur: 'Tür', arama: 'Arama', kampus: 'Kampüs' },
    ozet: { toplam: 'Toplam etkinlik' },
  },
} as const;

// §9.4 kuralı AYNEN (announcements/index.tsx:HEDEF_ROZET_SINIFLARI İLE AYNI
// gerekçe) — tip etiketi KATEGORİ/KİMLİK'tir, DURUM DEĞİL: Badge (semantic
// tone) YASAK, accent-pill (app.css @theme accent-* token çiftleri) ile
// hand-rolled span. Kaynak (CalendarPanel, 4ff0a4c) renk kodları — blue/
// amber/emerald/rose — semantic-warning/danger'la ÇAKIŞMASIN diye token
// ailelerine yeniden dağıtıldı (Görev 11 brief "Interfaces" AYNEN):
// veli_toplantisi→accent-sky, kayit_yenileme→accent-pink, okul_etkinligi→
// accent (marka yeşili, natural-accent — 'Herkes' hedef pili İLE AYNI aile),
// resmi_tatil→accent-amber, diger→nötr (natural-cream/text-secondary, HİÇBİR
// semantic-* token'ı KULLANILMAZ).
export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  veli_toplantisi: 'Veli Toplantısı',
  kayit_yenileme: 'Kayıt Yenileme',
  okul_etkinligi: 'Okul Etkinliği',
  resmi_tatil: 'Resmi Tatil',
  diger: 'Diğer',
};

export const EVENT_TYPE_ACCENT_CLASSES: Record<EventType, string> = {
  veli_toplantisi: 'bg-accent-sky-bg text-accent-sky',
  kayit_yenileme: 'bg-accent-pink-bg text-accent-pink',
  okul_etkinligi: 'bg-natural-accent/10 text-natural-accent',
  resmi_tatil: 'bg-accent-amber-bg text-accent-amber',
  diger: 'bg-natural-cream text-natural-text-secondary',
};

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// child-form.tsx:toPickerDate İLE AYNI "saat dilimi kayması YOK" gerekçesi —
// 'YYYY-AA-GG' elle bölünür, `new Date(iso)` (UTC parse) KULLANILMAZ.
function parseYerelTarih(value: string): Date | null {
  if (!ISO_DATE_PATTERN.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// "1 Eylül 2026 Salı" — reminder/kart alt-satırı için uzun biçim.
export function formatEtkinlikTarihUzun(value: string): string {
  const d = parseYerelTarih(value);
  if (!d) return value;
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }).format(
    d,
  );
}

export interface EtkinlikTarihRozeti {
  gun: string;
  ay: string;
  yil: string;
}

// Mini takvim rozeti (gün/ay-kısaltması/yıl) — CalendarPanel'in (4ff0a4c)
// takvim ikonu kartı klonu (aidat-karti.tsx:kisaAy İLE AYNI Intl.DateTimeFormat
// kalıbı).
export function formatEtkinlikRozet(value: string): EtkinlikTarihRozeti {
  const d = parseYerelTarih(value);
  if (!d) return { gun: '—', ay: '', yil: '' };
  return {
    gun: String(d.getDate()).padStart(2, '0'),
    ay: new Intl.DateTimeFormat('tr-TR', { month: 'short' }).format(d).toLocaleUpperCase('tr-TR'),
    yil: String(d.getFullYear()),
  };
}

// "Bugün" — yerel takvim günü, toISOString() (UTC) KULLANILMAZ (yukarıdaki
// AYNI saat-dilimi gerekçesi). /calendar sayfası (stats/filtre) VE
// hatırlatıcı sessionStorage anahtarı BUNU kullanır.
export function bugunIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// `gun` gün sonrasının yerel takvim tarihi — hatırlatıcının "önümüzdeki 14
// gün" penceresi (CalendarPanel'in `targetDate.setDate(+14)` AYNI mantığı).
export function gunSonraIso(gun: number): string {
  const d = new Date();
  d.setDate(d.getDate() + gun);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatHatirlaticiAciklama(sayi: number): string {
  return `Önümüzdeki 14 gün içinde ${sayi} etkinlik var.`;
}

// announcements/messages.ts:mapAnnouncementError İLE AYNI kalıp
// (`error.message.includes(literal)`, tam eşleşme DEĞİL).
export function mapEventError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return CALENDAR_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return CALENDAR_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('Failed to fetch')) return CALENDAR_METIN.hatalar.baglanti;
  }
  return CALENDAR_METIN.hatalar.bilinmeyen;
}
