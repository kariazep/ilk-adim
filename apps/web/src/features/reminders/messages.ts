import { format } from 'date-fns';
import {
  COMMUNICATION_ACTION_OPTIONS,
  COMMUNICATION_LOG_TYPE_OPTIONS,
  type CommunicationAction,
  type CommunicationLogType,
} from '@shared/communication';

// features/reminders/messages.ts — §10.7: /reminders/manual ekranının
// tükettiği tüm metinler. Kaynak: git show 4ff0a4c:src/components/aidat/
// AidatReminderAssistant.tsx (`:34-177` akış; eski uygulama, silindi) — kısa mesaj / WhatsApp gönderim akışı
// (handleSendReminder, dispatchLogs/localStorage) BURADA YOK (Global Kısıt
// §19 "Sahte gönderim YASAĞI"; devre dışı "Gönderim Kanalı" düğme satırı da
// Y3-5b'de tümüyle kalktı). "Geçmiş" alt tablosu kaynağın localStorage dispatchLogs'unun
// YERİNE G11'in communication_logs'unu (log_type='hatirlatma' filtreli)
// tüketir — gerçek, kalıcı bir günlük.

// Kategori/kimlik etiketi haritaları — §9.4 (Badge bileşeninin başlık
// yorumundaki AYNI G13 örneği): "Geçmiş" tablosunun tür/eylem sütunları bir
// DURUM değil kategori/kimlik bilgisi taşır, Badge'in 5 semantic tone'u
// KULLANILMAZ — accent-pill (calendar/messages.ts:EVENT_TYPE_ACCENT_CLASSES
// İLE AYNI ilke).
export const REMINDER_LOG_TYPE_LABEL: Record<CommunicationLogType, string> = Object.fromEntries(
  COMMUNICATION_LOG_TYPE_OPTIONS.map((o) => [o.slug, o.etiket]),
) as Record<CommunicationLogType, string>;

export const REMINDER_LOG_ACTION_LABEL: Record<CommunicationAction, string> = Object.fromEntries(
  COMMUNICATION_ACTION_OPTIONS.map((o) => [o.slug, o.etiket]),
) as Record<CommunicationAction, string>;

export const REMINDER_LOG_TYPE_ACCENT: Record<CommunicationLogType, string> = {
  tebligat: 'bg-accent-orange-bg text-accent-orange',
  hatirlatma: 'bg-accent-pink-bg text-accent-pink',
  resmi_yazi: 'bg-accent-purple-bg text-accent-purple',
  // G46 Dalga A — communication_logs.log_type dördüncü değeri (kayıt belgesi
  // yazdırma günlüğü); mevcut üç satırla AYNI accent-pill kalıbı. accent-blue
  // seçildi: aynı "Geçmiş" tablosunun Eylem sütunu (REMINDER_LOG_ACTION_
  // ACCENT) sky/amber/purple kullanıyor — bu sütunda kullanılmayan bir renk
  // seçilerek aynı satırda iki sütunun aynı tona düşmesi önlendi.
  kayit_belgesi: 'bg-accent-blue-bg text-accent-blue',
};

export const REMINDER_LOG_ACTION_ACCENT: Record<CommunicationAction, string> = {
  uretildi: 'bg-accent-sky-bg text-accent-sky',
  kopyalandi: 'bg-accent-amber-bg text-accent-amber',
  yazdirildi: 'bg-accent-purple-bg text-accent-purple',
};

export const REMINDERS_METIN = {
  sayfa: {
    baslik: 'Hatırlatmalar',
    aciklama: 'Geciken aidatlar için hatırlatma metni hazırlama, kopyalama ve yazdırma.',
  },
  hata: {
    baslik: 'Hatırlatma verileri yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  liste: {
    baslik: 'Gecikmiş Ödemeler',
    sayacEtiket: (adet: number) => `${adet} öğrenci`,
    bos: {
      baslik: 'Gecikmiş ödeme yok',
      aciklama: 'Şu anda hatırlatma gönderilmesi gereken bir gecikmiş aidat kaydı yok.',
    },
    gecikmeGunu: (gun: number) => `${gun} gün gecikti`,
    faturaSayisi: (adet: number) => `${adet} fatura`,
    veliBelirtilmemis: 'Veli bilgisi yok',
    kartAria: (isim: string) => `${isim} için hatırlatma hazırla`,
    // features/fees/messages.ts:faturalar.cocukArsivli İLE AYNI gerekçe
    // (Görev 13 düzeltme turu 1, Minor-3) — faturanın `children` gömmesi boş
    // gelirse (ör. arşivlenmiş öğrencinin gecikmiş faturası) boş string YERİNE
    // bu yer tutucu gösterilir. Eski accounting_children_list yedeği Y5-3'te kalktı.
    cocukArsivli: 'Arşivli öğrenci',
  },
  taslak: {
    bosBaslik: 'Bir öğrenci seçilmedi',
    bosAciklama: 'Hatırlatma hazırlamak için listeden geciken ödemesi olan bir öğrenci seçin.',
    gecikmisToplamEtiket: 'Toplam Gecikmiş',
    veliEtiket: 'Veli',
    vadeOzeti: (tarih: string, faturaAdedi: number) => `İlk vade: ${tarih} · ${faturaAdedi} fatura`,
    editorEtiket: 'Hatırlatma metni',
    editorYerTutucu: 'Hatırlatma metnini buraya yazın…',
    kopyalaButon: 'Kopyala',
    kopyalandiBanner: 'Metin panoya kopyalandı.',
    kopyalanamadi: 'Metin kopyalanamadı. Lütfen tekrar deneyin.',
    yazdirButon: 'Yazdır / PDF',
    // G19 Görev 6 (A4/B7) — PDF olarak kaydet önerisi bu addan türer
    // (lib/print.ts:belgeAdiylaYazdir).
    belgeAdi: (isim: string) => `Ödeme Hatırlatması — ${isim}`,
    // G19 Görev 11 (A5) — announcements/messages.ts:belgeTarihi İLE AYNI
    // kalıp: yazdırma çıktısının (HatirlatmaYazdirmaAlani) üst bilgisine
    // basılan tarih satırı.
    belgeTarihi: (tarih: string) => `Tarih: ${tarih}`,
    logHata: 'Kayıt günlüğü tutulamadı ama işlemin gerçekleşti.',
    // Görev 11 kablosu (communication_logs) — hedef özeti KİŞİ ADI TAŞIMAZ
    // (brief AYNEN "1 veli — gecikmiş aidat"), N=1 (ekran her zaman TEK
    // öğrenci hedefler — tebligat-modal.tsx İLE AYNI ilke.
    logBaslik: 'Gecikmiş Aidat Hatırlatması',
    logHedefOzeti: '1 veli — gecikmiş aidat',
  },
  gecmis: {
    baslik: 'Geçmiş',
    aciklama: 'Bu ekrandan kopyalanan veya yazdırılan hatırlatmaların günlüğü.',
    bos: 'Henüz hatırlatma günlüğü yok.',
    kolonTarih: 'Tarih',
    kolonTur: 'Tür',
    kolonEylem: 'Eylem',
    kolonBaslik: 'Başlık',
    kolonHedef: 'Hedef',
    kolonKisi: 'Kişi Sayısı',
  },
} as const;

// 'YYYY-AA-GG' → 'GG.AA.YYYY' — leave/messages.ts:formatIzinTarihi İLE AYNI
// saf string dönüşümü (features NÖTR ilkesi, burada TEKRAR tanımlanır).
export function formatReminderTarih(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;
}

// G19 Görev 11 (A5) — HatirlatmaYazdirmaAlani üst bilgisindeki tarih satırı:
// YAZDIRMA ANININ bugünkü tarihi (formatReminderTarih'in AKSİNE — o 'YYYY-AA-
// GG' bir vade tarihini biçimlendirir, bu ise `new Date()`'ten üretir).
// documents/messages.ts:formatEvrakTarihi / health/messages.ts:
// formatSaglikRaporuTarihi İLE AYNI dd.MM.yyyy kalıbı.
export function formatHatirlatmaYazdirmaTarihi(date: Date = new Date()): string {
  return format(date, 'dd.MM.yyyy');
}

// "Geçmiş" tablosunun tarih+saat damgası — medication/messages.ts:
// formatIlacTarihSaat İLE AYNI "dd.MM.yyyy HH:mm" Europe/Istanbul-çıpalı
// kalıp (features NÖTR ilkesi, burada TEKRAR tanımlanır).
export function formatGecmisTarihSaat(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')} ${get('hour')}:${get('minute')}`;
}
