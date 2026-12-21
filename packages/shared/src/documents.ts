import { z } from 'zod';

// G45 E13 — Belge etiketleri artık document_catalog tablosunda yaşar.
// Buradaki liste yalnız VARSAYILAN SİSTEM TÜRLERİNİN tohumudur: yeni org'da
// trigger'ın ürettiği dokuz satırın slug'ları. Gösterimdeki etiket/açıklama
// DAİMA katalogdan gelir — okul kendi adlandırmasını yazabildiği için koddaki
// bir sözlük ikinci ve çelişkili bir doğruluk kaynağı olurdu.
export const DOCUMENT_TYPE_SLUGS = [
  'acil-durum-formu',
  'veli-sozlesmesi',
  'ogrenci-bilgi-formu',
  'asi-karti',
  'ram-heyet-raporu',
  'kvkk-onayi',
  'anne-foto',
  'baba-foto',
  'ucuncu-kisi-teslim',
] as const;

// G46 — sistemden üretilebilen üç kayıt belgesi (spec §1; K-G46-4). Katalogdaki
// slug'ların ALT kümesi; features/documents (giriş noktaları) ve
// features/registration-forms (RPC türü) AYNI listeyi okur — ikisi birbirini import ETMEZ.
export const KAYIT_FORMU_SLUGLARI = ['acil-durum-formu', 'ogrenci-bilgi-formu', 'veli-sozlesmesi'] as const;
export type KayitFormuSlug = (typeof KAYIT_FORMU_SLUGLARI)[number];
export function kayitFormuSluguMu(slug: string): slug is KayitFormuSlug {
  return (KAYIT_FORMU_SLUGLARI as readonly string[]).includes(slug);
}

// G89-C (K6/K7) — yeni `document-pdf` Edge Function'ının üretip `generated_
// documents` tablosuna kaydettiği belge türleri: G46'nın üç kayıt formu
// (KAYIT_FORMU_SLUGLARI, AYNEN) + tahsilat makbuzu (yalnız sunucu PDF'inde
// var, `document_catalog`ta YOK — muhasebe kaydı, veli evrak akışının bir
// PARÇASI değil). Bu liste G89-A'da yalnız TİP/etiket için tanımlanır;
// `generated_documents` tablosu ve onu tüketen ekranlar G89-C/D'de gelir.
export const URETILEN_BELGE_TURLERI = [...KAYIT_FORMU_SLUGLARI, 'tahsilat-makbuzu'] as const;
export type UretilenBelgeTuru = (typeof URETILEN_BELGE_TURLERI)[number];

export const URETILEN_BELGE_ETIKET: Record<UretilenBelgeTuru, string> = {
  'acil-durum-formu': 'Acil Durumlarda Başvuru Formu',
  'ogrenci-bilgi-formu': 'Öğrenci Bilgi Formu',
  'veli-sozlesmesi': 'Okul Öncesi Veli Sözleşmesi',
  'tahsilat-makbuzu': 'Tahsilat Makbuzu',
};

// Katalog org düzeyinde genişletilebildiği için tip kapalı bir birlik DEĞİL.
export type DocumentTypeSlug = string;

export const DOCUMENT_DURUMLARI = ['bekleniyor', 'teslim_edildi', 'onaylandi', 'duzeltme_istendi'] as const;
export type DocumentDurum = (typeof DOCUMENT_DURUMLARI)[number];

export const DOCUMENT_ZORUNLULUK = ['zorunlu', 'kosullu', 'istege_bagli'] as const;
export type DocumentZorunluluk = (typeof DOCUMENT_ZORUNLULUK)[number];

export const DOCUMENT_YENILEME = ['tek_seferlik', 'yillik'] as const;
export type DocumentYenileme = (typeof DOCUMENT_YENILEME)[number];

const slugSemasi = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]{3,40}$/, 'Geçerli bir belge türü seçin');

export const belgeDurumSchema = z
  .object({
    docType: slugSemasi,
    durum: z.enum(DOCUMENT_DURUMLARI, 'Geçerli bir durum seçin'),
    notMetni: z.string().trim().max(500, 'Not en fazla 500 karakter olabilir').optional(),
  })
  .refine((v) => v.durum !== 'duzeltme_istendi' || (v.notMetni?.length ?? 0) > 0, {
    message: 'Düzeltme istenirken gerekçe yazılmalıdır',
    path: ['notMetni'],
  });

export type BelgeDurumInput = z.infer<typeof belgeDurumSchema>;

export const katalogSchema = z.object({
  docType: slugSemasi.optional(),
  etiket: z.string().trim().min(2, 'Belge adı en az 2 karakter olmalı').max(80),
  kisaEtiket: z.string().trim().min(2, 'Kısa ad en az 2 karakter olmalı').max(20),
  aciklama: z.string().trim().max(300).optional(),
  zorunluluk: z.enum(DOCUMENT_ZORUNLULUK, 'Zorunluluk seçin'),
  kosul: z.literal('ozel_egitim').nullable().optional(),
  yenileme: z.enum(DOCUMENT_YENILEME, 'Yenilenme sıklığı seçin'),
  sonTarihGun: z.number().int().min(0).max(365),
  dosyaIzinli: z.boolean(),
  aktif: z.boolean(),
  sira: z.number().int().min(0).max(9999),
});

export type KatalogInput = z.infer<typeof katalogSchema>;
