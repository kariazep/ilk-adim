// packages/shared/src/komut-arama.ts — G86-A (görev kartı G86-A/Sonnet-B;
// plan docs/superpowers/plans/2026-09-22-g86-kucuk-supurme.md §0 K1/K2,
// "Arayüzler" A-A ↔ A-B sözleşmesi — plandaki A ataması bu koşuda Sonnet-B'ye
// alındı, bkz. görev kartı "arayüzler" notu). Komut kutusunun (⌘K) TEK
// birleşik arama RPC'sinin (`public.search_komut_kutusu`) dönüş sözleşmesi.
//
// `status`/`role` BİLEREK `z.string()`dir (z.enum DEĞİL): DB'de beklenmeyen
// bir değer (ör. yeni bir personel rolü, henüz istemci katalogda olmayan)
// z.enum ile TÜM aramayı `.parse()` aşamasında çökertirdi — daraltma
// (`CHILDREN_METIN.durum[...]`/`personelRolEtiket(...)`) tüketici tarafta
// (`komut-kutusu-mantik.ts`) `as` ile yapılır. Bu dosya YALNIZ `zod` ithal
// eder (`komut-kutusu-mantik.ts` bu modülü `import
// type` ile alır, DEĞER olarak yalnız `komut-arama-api.ts` içinde kullanılır).
import { z } from 'zod';

export const KOMUT_ARAMA_BOLUMLERI = ['ogrenci', 'veli', 'personel', 'sinif', 'duyuru'] as const;
export type KomutAramaBolumu = (typeof KOMUT_ARAMA_BOLUMLERI)[number];

// = BOLUM_TAVANI (komut-kutusu-mantik.ts bu sabiti — değer ithali
// yapılamadığından — yerinde ayrıca `= 5` olarak tutar, eşitliği
// tests/components/komut-kutusu-mantik.test.ts sınar).
export const KOMUT_ARAMA_TAVAN = 5;
// = EN_KISA_SORGU (aynı gerekçe).
export const KOMUT_ARAMA_EN_KISA = 2;

export const komutAramaSonucuSchema = z.object({
  ogrenciler: z.array(
    z.object({
      id: z.string().uuid(),
      first_name: z.string(),
      last_name: z.string(),
      status: z.string(),
    }),
  ),
  veliler: z.array(
    z.object({
      id: z.string().uuid(),
      full_name: z.string(),
      cocuk_sayisi: z.number().int().nonnegative(),
    }),
  ),
  personel: z.array(
    z.object({
      id: z.string().uuid(),
      name: z.string(),
      role: z.string(),
    }),
  ),
  siniflar: z.array(
    z.object({
      id: z.string().uuid(),
      name: z.string(),
      age_group: z.string().nullable(),
      academic_year: z.string().nullable(),
    }),
  ),
  duyurular: z.array(
    z.object({
      id: z.string().uuid(),
      title: z.string(),
      published_at: z.string().nullable(),
    }),
  ),
});
export type KomutAramaSonucu = z.infer<typeof komutAramaSonucuSchema>;

// Beş bölümün satır tipleri — komut-kutusu-mantik.ts'in `bolumleriBirlestir`
// girdisi (`import type` ile, bkz. dosya başı yorumu).
export type KomutAramaOgrenci = KomutAramaSonucu['ogrenciler'][number];
export type KomutAramaVeli = KomutAramaSonucu['veliler'][number];
export type KomutAramaPersonel = KomutAramaSonucu['personel'][number];
export type KomutAramaSinif = KomutAramaSonucu['siniflar'][number];
export type KomutAramaDuyuru = KomutAramaSonucu['duyurular'][number];

export const BOS_KOMUT_ARAMA: KomutAramaSonucu = {
  ogrenciler: [],
  veliler: [],
  personel: [],
  siniflar: [],
  duyurular: [],
};
