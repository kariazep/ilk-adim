import { z } from 'zod';

// Dalga 4 (operasyon) Görev 11 — communication_logs (üretim-logu, APPEND-ONLY)
// tablosunun (supabase/migrations/20260806190000_iletisim_logu_sema.sql)
// girdi sözleşmesi. Kaynak: .superpowers/sdd/2026-08-06-dalga-4-operasyon/
// gorev-11-brief.md (Görev 11 Adım 1) + git show 4ff0a4c:src/types.ts:201-212 (eski uygulama, silindi)
// (CommunicationLog — İlkadım klonu, KANAL-tabanlı `type: 'SMS'|'Email'|
// 'Push'` alanı BURADA KULLANILMAZ — TASARIM KARARI 1).
//
// TASARIM KARARI 1 (log_type — KAYNAKTAN SAPMA, kaynak sayımı spec'i yener,
// migration başlığı İLE AYNI yorum): kaynağın `type` alanı gönderim
// KANALIYDI (SMS/Email/Push) — bizim ürünümüzde HİÇBİR kanal gerçekten
// göndermiyor (Global Kısıtlar §19 "Sahte gönderim YASAĞI"). `log_type`
// burada KANAL değil, logu ÜRETEN ekranı ifade eder — G11 (tebligat, Evrak
// Takibi eksik-belge tebligatı), G13 (hatirlatma, Manuel Hatırlatma)
// ve G14 (resmi_yazi, Resmi Yazı/Tebligat Kağıdı) üç üretici ekranın BİREBİR
// karşılığı. Brief'in istediği "3 tür" sayısı BUNDAN türetildi.
// G46 (2026-09-12) — 'kayit_belgesi': kayıt belgesi (EK-1/ÖBF/sözleşme) yazdırma logu; tür sayısı 3 -> 4 (CHECK + log_communication 20260912110000).
export const COMMUNICATION_LOG_TYPES = ['tebligat', 'hatirlatma', 'resmi_yazi', 'kayit_belgesi'] as const;

export type CommunicationLogType = (typeof COMMUNICATION_LOG_TYPES)[number];

const COMMUNICATION_LOG_TYPE_ETIKETLERI: Record<CommunicationLogType, string> = {
  tebligat: 'Tebligat',
  hatirlatma: 'Hatırlatma',
  resmi_yazi: 'Resmi Yazı',
  kayit_belgesi: 'Kayıt Belgesi',
};

export const COMMUNICATION_LOG_TYPE_OPTIONS: { slug: CommunicationLogType; etiket: string }[] =
  COMMUNICATION_LOG_TYPES.map((slug) => ({ slug, etiket: COMMUNICATION_LOG_TYPE_ETIKETLERI[slug] }));

// TASARIM KARARI 2 (action — 3 GENEL eylem, tüm log_type'lar PAYLAŞIR):
// 'kopyalandi'/'yazdirildi' Global Kısıtlar §19'un GERÇEK, sahte-olmayan tek
// eylemleri (panoya kopyalama, yazdırma/PDF) — G11 bu ikisini kullanır
// (tebligat-modal.tsx zaten hazır bir taslak gösteriyor, "üretim" ayrı bir
// kullanıcı eylemi değil). 'uretildi' — taslak/metin üretildiği an, G13'ün
// "Geçmiş" tablosunun HER hatırlatma denemesini (kopyalanmasa/yazdırılmasa
// bile) kaydedebilmesi için ayrılmış. FİX TURU 1: bu slug ilk turda
// 'olusturuldu' yazılmıştı — üst tasarım belgesinin §5'i + planın G13
// adımının kilitlediği isim 'uretildi' ("üretim-logu" terminolojisiyle
// BİREBİR); migration + bu dosya + pgTAP 41 + testler BİRLİKTE düzeltildi.
export const COMMUNICATION_ACTIONS = ['uretildi', 'kopyalandi', 'yazdirildi'] as const;

export type CommunicationAction = (typeof COMMUNICATION_ACTIONS)[number];

const COMMUNICATION_ACTION_ETIKETLERI: Record<CommunicationAction, string> = {
  uretildi: 'Üretildi',
  kopyalandi: 'Kopyalandı',
  yazdirildi: 'Yazdırıldı',
};

export const COMMUNICATION_ACTION_OPTIONS: { slug: CommunicationAction; etiket: string }[] =
  COMMUNICATION_ACTIONS.map((slug) => ({ slug, etiket: COMMUNICATION_ACTION_ETIKETLERI[slug] }));

export const COMMUNICATION_TITLE_MAX = 200;
// FİX TURU 1: 300 → 200 (üst tasarım belgesinin AÇIK sayısı — ilk turda
// brief bu sayıyı taşımadığından 300 yazılmıştı, design bağlayıcı).
export const COMMUNICATION_TARGET_MAX = 200;

// log_communication RPC'sinin girdi sözleşmesiyle BİREBİR (SQL kapısı AYNI
// sınırları uygular — bkz. migration Adım 3). `targetSummary` KİŞİ ADI
// BEKLEMEZ (brief AYNEN "target_summary'de kişi ADI beklenmez — UI
// sorumluluğu"): bu şema yalnız uzunluk/boşluk doğrular, çağıran ekranın
// (ör. "1 veli — Eksik Evrak Tebligatı" gibi) KVKK'ya duyarlı bir özet
// üretmesi UI katmanının sorumluluğudur, İÇERİK burada denetlenmez.
export const iletisimLogSchema = z.object({
  logType: z.enum(COMMUNICATION_LOG_TYPES, 'Geçerli bir iletişim türü seçin'),
  action: z.enum(COMMUNICATION_ACTIONS, 'Geçerli bir eylem seçin'),
  title: z
    .string()
    .trim()
    .min(1, 'Başlık gerekli')
    .max(COMMUNICATION_TITLE_MAX, `Başlık en fazla ${COMMUNICATION_TITLE_MAX} karakter olabilir`),
  targetSummary: z
    .string()
    .trim()
    .min(1, 'Hedef özeti gerekli')
    .max(COMMUNICATION_TARGET_MAX, `Hedef özeti en fazla ${COMMUNICATION_TARGET_MAX} karakter olabilir`),
  recipientCount: z.coerce.number().int('Alıcı sayısı tam sayı olmalı').min(0, 'Alıcı sayısı negatif olamaz'),
});

export type IletisimLogInput = z.infer<typeof iletisimLogSchema>;
