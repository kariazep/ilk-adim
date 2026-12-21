import { z } from 'zod';

// Aşama 16 Dalga 2 (İletişim) Görev 10 — MEB 2026-27 resmi eğitim takvimi
// statik sabiti + `events.type` CHECK sluglarının tek kaynağı. Kaynak: git
// show 4ff0a4c:src/components/CalendarPanel.tsx (satır 30+ — eski uygulama, silindi —,
// `MEB_OFFICIAL_CALENDAR`) — İlkadım'ın canlı yayın commit'i, HARFİYEN çeviri
// kaynağı. Başlık/tarih alanları oradan BİREBİR alındı; İlkadım'ın Türkçe
// uzun tip adları ('Okul Etkinliği' | 'Resmi Tatil') bizim `events.type`
// CHECK sluglarına eşlendi ('okul_etkinligi' | 'resmi_tatil' — bu listede
// yalnız bu ikisi geçiyor, 'veli_toplantisi'/'kayit_yenileme'/'diger' okul
// tarafından `events` tablosuna doğrudan RLS insert'iyle eklenir, MEB
// listesinde YOK).
//
// NOT (öz-inceleme bulgusu — kaynak/brief uyuşmazlığı): gorev-10-brief.md ve
// tasarım spec'i (docs/superpowers/specs/2026-08-05-dalga-2-iletisim-
// design.md §4) bu listeyi "13 kayıt" olarak anıyor; kaynak commit'te
// GERÇEKTE 14 kayıt var (`git show 4ff0a4c:src/components/CalendarPanel.tsx
// | sed -n '30,129p'` içinde 14 açılış parantezi/başlık (eski uygulama, silindi) —
// satır 31/38/45/52/59/66/73/80/87/94/101/108/115/122 — eski uygulama, silindi). Görev talimatı "satır 30+
// listesinden HARFİYEN çevir" dediğinden ve gerçek MEB takvim verisini keyfi
// biçimde 13'e indirmek (bir okul günü/tatili SESSİZCE kaybolur) veri
// bütünlüğünü brief'in sayım notundan daha fazla riske attığından, kaynaktaki
// 14 kaydın TAMAMI aşağıda yer alıyor; sayım farkı görev raporunda ayrıca
// belirtildi.
//
// `key`: tarih + başlık slug'ı (ör. "2026-09-01-sene-basi-ogretmen-
// seminerleri") — `import_meb_event` RPC'sinin `unique(organization_id,
// meb_key)` kısıtına karşılık gelen aday değer; elle yıllık bakım (İlkadım'ın
// statik listesi — dış MEB API senkronu MVP kapsamı dışı, spec §4 "Sınırlar").

export const EVENT_TYPES = [
  'veli_toplantisi',
  'kayit_yenileme',
  'okul_etkinligi',
  'resmi_tatil',
  'diger',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export interface MebCalendarEntry {
  key: string;
  title: string;
  date: string;
  type: EventType;
}

export const MEB_TAKVIMI_2026_2027: MebCalendarEntry[] = [
  {
    key: '2026-09-01-sene-basi-ogretmen-seminerleri',
    title: 'MEB Sene Başı Öğretmen Seminerleri',
    date: '2026-09-01',
    type: 'okul_etkinligi',
  },
  {
    key: '2026-09-07-uyum-haftasi',
    title: 'Okul Öncesi ve 1. Sınıf Uyum Haftası',
    date: '2026-09-07',
    type: 'okul_etkinligi',
  },
  {
    key: '2026-09-14-okullarin-acilmasi',
    title: '2026-2027 MEB Okulların Açılması (1. Dönem)',
    date: '2026-09-14',
    type: 'okul_etkinligi',
  },
  {
    key: '2026-10-29-cumhuriyet-bayrami',
    title: '29 Ekim Cumhuriyet Bayramı',
    date: '2026-10-29',
    type: 'resmi_tatil',
  },
  {
    key: '2026-11-16-1-donem-ara-tatili',
    title: '1. Dönem Ara Tatili (MEB)',
    date: '2026-11-16',
    type: 'resmi_tatil',
  },
  {
    key: '2027-01-01-yilbasi-tatili',
    title: '1 Ocak Yılbaşı Tatili',
    date: '2027-01-01',
    type: 'resmi_tatil',
  },
  {
    key: '2027-01-22-1-donem-karneleri',
    title: '1. Dönem Karneleri ve Sömestr Başlangıcı',
    date: '2027-01-22',
    type: 'okul_etkinligi',
  },
  {
    key: '2027-01-25-yariyil-tatili',
    title: 'MEB Yarıyıl Tatili (Sömestr)',
    date: '2027-01-25',
    type: 'resmi_tatil',
  },
  {
    key: '2027-02-08-2-donem-baslangici',
    title: '2. Dönem Başlangıcı',
    date: '2027-02-08',
    type: 'okul_etkinligi',
  },
  {
    key: '2027-04-12-2-donem-ara-tatili',
    title: '2. Dönem Ara Tatili (MEB)',
    date: '2027-04-12',
    type: 'resmi_tatil',
  },
  {
    key: '2027-04-23-23-nisan-cocuk-bayrami',
    title: '23 Nisan Ulusal Egemenlik ve Çocuk Bayramı',
    date: '2027-04-23',
    type: 'resmi_tatil',
  },
  {
    key: '2027-05-01-1-mayis-emek-dayanisma',
    title: '1 Mayıs Emek ve Dayanışma Günü',
    date: '2027-05-01',
    type: 'resmi_tatil',
  },
  {
    key: '2027-05-19-19-mayis-genclik-spor-bayrami',
    title: "19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı",
    date: '2027-05-19',
    type: 'resmi_tatil',
  },
  {
    key: '2027-06-25-yil-sonu-karneleri',
    title: 'Yıl Sonu Karneleri ve Okulların Kapanışı',
    date: '2027-06-25',
    type: 'okul_etkinligi',
  },
];

// Görev 11 — /calendar (owner/admin/teacher) etkinlik oluşturma/düzenleme
// modalının zod şeması. classFormSchema/announcementSchema İLE AYNI kalıp:
// zod şeması her zaman @shared'de yaşar (apps/web/src'te BAĞIMSIZ bir zod
// şeması YOK — design-guard incelemesinde doğrulandı). Başlık ≤120 (brief
// AYNEN — announcementSchema'nın title sınırıyla AYNI sayı, tesadüf değil:
// ikisi de "tek satır başlık" alanı); events tablosunun kendi CHECK'i
// (title 1..200, 20260805130000_takvim_sema.sql:20) BURADAKİNDEN daha gevşek — istemci
// doğrulaması DB kısıtından SIKI olabilir, TERSİ olamaz.
export const eventFormSchema = z.object({
  title: z.string().trim().min(1, 'Başlık gerekli').max(120, 'Başlık en fazla 120 karakter olabilir'),
  // 'YYYY-AA-GG' — DatePicker'ın (components/ui/date-picker.tsx) Date↔string
  // dönüşümü ÇAĞIRAN tarafta (features/calendar/components/etkinlik-modal.tsx)
  // yapılır, children.ts:birthDateSchema İLE AYNI sözleşme.
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarih gerekli'),
  type: z.enum(EVENT_TYPES, 'Geçerli bir tür seçin'),
  description: z.string().trim().optional(),
  location: z.string().trim().optional(),
});

export type EventFormInput = z.infer<typeof eventFormSchema>;
