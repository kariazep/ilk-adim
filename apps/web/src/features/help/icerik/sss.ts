// apps/web/src/features/help/icerik/sss.ts — G96-B (Koşu B).
// Sık sorulanlar: beş hazır soru, her biri bir konuya bağlı. Tıklanınca
// ilgili konu açılır; konu rehberi uygulamaya gömülüdür, ağ çağrısı yapılmaz.
// Sorular Kurucu ve Yöneticinindir (tek katalog) ve YALNIZ konular-yonetici.ts'teki
// beş kimliğe bağlanır:
// 'yonetici-yoklama', 'yonetici-ogrenciler', 'yonetici-duyurular',
// 'yonetici-aidatlar', 'yonetici-basvurular'
// (veli soruları Y4-9a'da, öğretmen ve muhasebe soruları Y4-9b'de, personel
// hesabı sorusu Y4-9c'de kalktı; kalan kimlikler yeniden numaralanmaz).
import type { SikSorulan } from './tipler';

export const SIK_SORULANLAR: readonly SikSorulan[] = [
  // ─── Kurucu / Yönetici (owner + admin) ─────────────────────────────
  {
    id: 'sss-yonetici-1',
    soru: 'Yoklamayı nasıl alırım?',
    konuId: 'yonetici-yoklama',
  },
  {
    id: 'sss-yonetici-2',
    soru: 'Yeni öğrenci nasıl eklerim?',
    konuId: 'yonetici-ogrenciler',
  },
  {
    id: 'sss-yonetici-3',
    soru: 'Duyuru nasıl eklerim?',
    konuId: 'yonetici-duyurular',
  },
  {
    id: 'sss-yonetici-4',
    soru: 'Aidat faturası nasıl oluştururum?',
    konuId: 'yonetici-aidatlar',
  },
  {
    id: 'sss-yonetici-6',
    soru: 'Kura başvurularını nerede görürüm?',
    konuId: 'yonetici-basvurular',
  },
];
