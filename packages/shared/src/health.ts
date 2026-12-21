import { z } from 'zod';

// Dalga 3 (sağlık & kayıt) Görev 1 — child_health_profiles SQL sözleşmesi
// (supabase/migrations/20260805160000_saglik_sema.sql) ile bire bir tutulmalı:
// allergies/illnesses CHECK'leri BURADAKİ slug listeleriyle AYNI kalmalı.
//
// Kaynak (Global Constraints — "Kaynak sayımı spec'i yener", D2 MEB dersi
// AYNEN): canlı yayın commit'i 4ff0a4c, src/components/HealthPanel.tsx
// (COMMON_ALLERGIES/COMMON_ILLNESSES çoklu-seçim listeleri, satır ~97-110 — eski uygulama, silindi) +
// src/lib/i18n/translations/health.ts (görünen etiketler, health.allergy*/
// health.illness*Label anahtarları, satır ~98-119 — eski uygulama, silindi). Kaynakta `value` alanı
// (persist edilen ESKİ serbest metin) İLE `label` (t(...) çevirisi, GÖRÜNEN
// metin) AYRI kavramlardı — health.ts'teki yorum bunu açıkça ayırıyordu
// ("görünen etiketler — saklanan veri değeri değil"). Buradaki `etiket` alanı
// KAYNAKTAKİ `label` (görünen Türkçe metin) ile birebir aynıdır; `slug` YENİ
// bir ASCII kimliktir (brief örneği: sut/yumurta/fistik) — eski serbest metin
// `value` alanı hiç taşınmadı (yeni şema slug-enum'a geçiyor).
//
// Sayım doğrulaması: kaynakta TAM 8 alerji (COMMON_ALLERGIES) + TAM 6 kronik
// hastalık (COMMON_ILLNESSES) vardı — brief'teki "8 alerji/6 hastalık" sayısı
// KAYNAKLA uyuşuyor (fark YOK, bu yüzden rapora ayrıca not düşülecek bir
// sayım çelişkisi bulunmuyor).

export const HEALTH_ALLERGY_SLUGS = [
  'fistik',
  'gluten',
  'sut',
  'yumurta',
  'kakao',
  'cilek',
  'bal',
  'deniz_urunleri',
] as const;

export type HealthAllergySlug = (typeof HEALTH_ALLERGY_SLUGS)[number];

// Kaynak (4ff0a4c health.ts): health.allergyNuts/Gluten/Dairy/Egg/Cocoa/Fruit/
// Honey/Seafood — Record tam kapsama zorunlu tutar (bir slug eksik kalırsa
// tsc hatası verir, ATTENDANCE_STATUSES/CHILD_STATUSES kalıbındaki "sabit
// liste + tip güvenli eşleme" ilkesiyle AYNI).
const HEALTH_ALLERGY_ETIKETLERI: Record<HealthAllergySlug, string> = {
  fistik: 'Kuruyemiş / Fıstık',
  gluten: 'Gluten / Çölyak',
  sut: 'Süt / Laktoz',
  yumurta: 'Yumurta',
  kakao: 'Kakao / Çikolata',
  cilek: 'Çilek / Meyve',
  bal: 'Bal',
  deniz_urunleri: 'Deniz Ürünleri',
};

export const HEALTH_ALLERGIES: { slug: HealthAllergySlug; etiket: string }[] = HEALTH_ALLERGY_SLUGS.map(
  (slug) => ({ slug, etiket: HEALTH_ALLERGY_ETIKETLERI[slug] }),
);

export const HEALTH_ILLNESS_SLUGS = ['astim', 'diyabet', 'epilepsi', 'kalp', 'g6pd', 'gelisim'] as const;

export type HealthIllnessSlug = (typeof HEALTH_ILLNESS_SLUGS)[number];

// Kaynak (4ff0a4c health.ts): health.illnessAsthma/Diabetes/Epilepsy/Heart/
// G6pd/DevLabel — COMMON_ILLNESSES'teki `label` alanı (desc AYRI bir alan,
// buraya taşınmadı — spec yalnız {slug, etiket}[] istiyor).
const HEALTH_ILLNESS_ETIKETLERI: Record<HealthIllnessSlug, string> = {
  astim: 'Astım',
  diyabet: 'Diyabet / Şeker',
  epilepsi: 'Epilepsi / Sara',
  kalp: 'Kalp Rahatsızlığı',
  g6pd: 'Favizm / G6PD',
  gelisim: 'Özel Öğrenme / Gelişim',
};

export const HEALTH_ILLNESSES: { slug: HealthIllnessSlug; etiket: string }[] = HEALTH_ILLNESS_SLUGS.map(
  (slug) => ({ slug, etiket: HEALTH_ILLNESS_ETIKETLERI[slug] }),
);

// Metin alanları — brief AYNEN: "≤2000". Tüm alanlar opsiyonel/nullable —
// save_health_profile (G2) hem CREATE hem UPDATE'te aynı şemayı kullanacak,
// hiçbir alan zorunlu değildir (rıza kapısı SQL tarafında, bkz. brief "health_
// data rıza kapısı").
const saglikMetniSchema = z
  .string()
  .trim()
  .max(2000, 'En fazla 2000 karakter olabilir')
  .nullable()
  .optional();

export const saglikProfiliSchema = z.object({
  bloodType: saglikMetniSchema,
  allergies: z
    .array(z.enum(HEALTH_ALLERGY_SLUGS, 'Geçerli bir alerji seçin'))
    .nullable()
    .optional(),
  allergyNotes: saglikMetniSchema,
  illnesses: z
    .array(z.enum(HEALTH_ILLNESS_SLUGS, 'Geçerli bir kronik hastalık seçin'))
    .nullable()
    .optional(),
  dietNotes: saglikMetniSchema,
  medicationNotes: saglikMetniSchema,
  emergencyNotes: saglikMetniSchema,
  specialCondition: saglikMetniSchema,
});

export type SaglikProfili = z.infer<typeof saglikProfiliSchema>;
