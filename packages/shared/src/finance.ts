import { z } from 'zod';
import { isValidCalendarDate } from './date-utils';
import { PAYMENT_METHODS } from './fees';
import { TUTAR_HATA, trSayi } from './sayi';

// Dalga 4 (operasyon) Görev 9 — expenses (gerçek gider) tablosunun
// (supabase/migrations/20260806180000_gider_sema.sql) girdi sözleşmesi +
// get_finance_summary RPC'sinin dönüş sözleşmesi (G10 /finance/analytics
// ekranı BU dosyaya bağlanır). Kaynak: git show 4ff0a4c:src/components/
// AidatPanel.tsx:1275-1281 (eski uygulama, silindi; ilk 7 kategori seçeneği; G99'da 14'e genişledi,
// aşağıdaki G99 notuna bakın) + :1342-1350 (eski uygulama, silindi; kategori renkleri — BU dosyada
// tüketilmez, G10 recharts renklerini CSS token'larından okuyacak, brief
// Global Kısıtlar). Gider verisi kaynakta localStorage'DAYDI (:118-141, eski uygulama, silindi) —
// bizde gerçek tablo (migration başlığı TASARIM KARARI 1).
//
// G99 Koşu A — gider grup listesi 7 → 14: eski 7 slug ve etiketi AYNEN kalır;
// yeni 7 grup (ulasim-servis, saglik-guvenlik, vergi-harc-sigorta,
// finansman-banka, demirbas-yatirim, tanitim-danismanlik, etkinlik) eklendi.
// Liste finance_items_grup_check ve expenses_category_check ile AYNI kümedir
// (supabase/migrations/20261001100000_g99_finans_kalem_katalogu.sql); ayrıntı
// düzeyi (elektrik, su, bina onarımı …) kodda değil `finance_items` katalog
// tablosundadır.
export const EXPENSE_CATEGORY_SLUGS = [
  'mutfak-gida',
  'kirtasiye-egitim',
  'fatura-kira',
  'personel-maas',
  'temizlik-hijyen',
  'bakim-onarim',
  'ulasim-servis',
  'saglik-guvenlik',
  'vergi-harc-sigorta',
  'finansman-banka',
  'demirbas-yatirim',
  'tanitim-danismanlik',
  'etkinlik',
  'diger',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORY_SLUGS)[number];

const EXPENSE_CATEGORY_ETIKETLERI: Record<ExpenseCategory, string> = {
  'mutfak-gida': 'Mutfak/Gıda',
  'kirtasiye-egitim': 'Kırtasiye/Eğitim',
  'fatura-kira': 'Fatura/Kira',
  'personel-maas': 'Personel/Maaş',
  'temizlik-hijyen': 'Temizlik/Hijyen',
  'bakim-onarim': 'Bakım/Onarım',
  'ulasim-servis': 'Servis/Ulaşım',
  'saglik-guvenlik': 'Sağlık/Güvenlik',
  'vergi-harc-sigorta': 'Vergi/Harç/Sigorta',
  'finansman-banka': 'Finansman/Banka',
  'demirbas-yatirim': 'Demirbaş/Yatırım',
  'tanitim-danismanlik': 'Tanıtım/Danışmanlık/Abonelik',
  etkinlik: 'Etkinlik',
  diger: 'Diğer',
};

export const EXPENSE_CATEGORIES: { slug: ExpenseCategory; etiket: string }[] = EXPENSE_CATEGORY_SLUGS.map(
  (slug) => ({ slug, etiket: EXPENSE_CATEGORY_ETIKETLERI[slug] }),
);

// G30 Faz 5/A — belge türleri (documentType), save_expense/save_income
// RPC'lerinin İKİSİNDE de ORTAK sözleşme (K-A2: gider'de kolonlar NULLABLE
// ama RPC kapısında zorunlu, gelir'de baştan NOT NULL — sözlük AYNI).
export const DOCUMENT_TYPE_SLUGS = ['fatura', 'makbuz', 'dekont'] as const;

export type DocumentType = (typeof DOCUMENT_TYPE_SLUGS)[number];

const DOCUMENT_TYPE_ETIKETLERI: Record<DocumentType, string> = {
  fatura: 'Fatura',
  makbuz: 'Makbuz',
  dekont: 'Dekont',
};

export const DOCUMENT_TYPES: { slug: DocumentType; etiket: string }[] = DOCUMENT_TYPE_SLUGS.map((slug) => ({
  slug,
  etiket: DOCUMENT_TYPE_ETIKETLERI[slug],
}));

// G99 Koşu A — kalem kataloğu sözleşmesi (`finance_items` tablosu,
// supabase/migrations/20261001100000_g99_finans_kalem_katalogu.sql). Grup
// listeleri bu dosyada SABİT kalır (CHECK + grafik renkleri bunlara bağlı);
// kalem ise okulun genişlettiği ayrıntı düzeyidir. Desen sabitleri
// giderSchema/gelirSchema'dan ÖNCE tanımlanmalıdır — şemalar modül
// yüklenirken bu sabitleri okur (sonra tanımlanırsa TDZ hatası).
export const FINANCE_ITEM_TURLERI = ['gelir', 'gider'] as const;

export type FinanceItemTur = (typeof FINANCE_ITEM_TURLERI)[number];

// finance_items_slug_check ile AYNI desen.
export const FINANCE_ITEM_SLUG_PATTERN = /^[a-z0-9-]{3,40}$/;

// finance_items_thp_check ve save_finance_item kapısı ile AYNI desen
// (Tekdüzen Hesap Planı kodu: 3 rakam, isteğe bağlı alt hesap — 793 / 793.01).
export const THP_KODU_PATTERN = /^[0-9]{3}(\.[0-9]{1,3})?$/;

// Okul başına tür başına en fazla okul-özel kalem (save_finance_item,
// gecersiz_durum).
export const OZEL_KALEM_TAVANI = 100;

// Kalem seçicide "sık kullanılanlar" bölümünün uzunluğu.
export const SIK_KULLANILAN_KALEM_SAYISI = 5;

export interface FinanceItem {
  slug: string;
  tur: FinanceItemTur;
  grup: string;
  etiket: string;
  aciklama: string | null;
  varsayilanBelgeTuru: DocumentType;
  thpKodu: string | null;
  sistemTuru: boolean;
  aktif: boolean;
  sira: number;
}

// save_expense RPC'sinin p_data jsonb sözleşmesiyle BİREBİR (camelCase:
// description/amount/kalem/expenseDate/documentType/documentNo + isteğe bağlı
// paymentMethod/counterparty). Sınırlar SQL kapısıyla AYNI:
// description trim sonrası boş OLAMAZ (en fazla 200 karakter); amount 0'dan
// büyük, en fazla 999999.99 (brief AYNEN — fee_plans'ın 1.000.000 tavanından
// BİLİNÇLİ FARKLI, ayrı bir iş kuralı); expenseDate isValidCalendarDate
// (@shared/date-utils, fees.ts/children.ts İLE AYNI yardımcı).
// G30 Faz 5/A Adım 2 — documentType/documentNo EKLENDİ (K-A2: kolonlar
// tabloda nullable ama RPC kapısında zorunlu — save_expense'in kapı sırası
// DEĞİŞTİ [Adım 1 D1], form şeması bu sırayı YANSITMAZ — zod nesne şeması
// alan SIRASI GÜVENCESİ VERMEZ, yalnız hepsinin VARLIĞINI/sınırını doğrular).
// G99 Koşu C — girdideki GRUP alanı kalktı: p_data'da kalem ZORUNLU (finance_
// items.slug deseni), grup RPC'de kalemin katalog satırından TÜRER; RPC kapı
// sırası artık açıklama → kalem → tutar → tarih → belge → ödeme yöntemi →
// karşı taraf → lokasyondur.
export const giderSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, 'Açıklama gerekli')
    .max(200, 'Açıklama en fazla 200 karakter olabilir'),
  amount: trSayi(
    z
      .number({ error: TUTAR_HATA })
      .positive('Tutar sıfırdan büyük olmalı')
      .max(999_999.99, 'Tutar en fazla 999.999,99 olabilir'),
  ),
  kalem: z.string().regex(FINANCE_ITEM_SLUG_PATTERN, 'Kalem seçin'),
  expenseDate: z.string().refine(isValidCalendarDate, 'Geçerli bir tarih girin'),
  documentType: z.enum(DOCUMENT_TYPE_SLUGS, 'Geçerli bir belge türü seçin'),
  documentNo: z
    .string()
    .trim()
    .min(1, 'Belge numarası gerekli')
    .max(50, 'Belge numarası en fazla 50 karakter olabilir'),
  paymentMethod: z.enum(PAYMENT_METHODS, 'Geçerli bir ödeme yöntemi seçin').optional(),
  counterparty: z.string().trim().max(120, 'Karşı taraf en fazla 120 karakter olabilir').optional(),
});

export type GiderInput = z.infer<typeof giderSchema>;

// G30 Faz 5/A — gelir (incomes) kategorileri. K-A1 AYNEN: 'aidat' BURADA YOK
// — aidat payments/invoices'tan türer, ayrı bir yazma yolu YOKTUR;
// save_income'a ASLA 'aidat' gönderilmez.
//
// G99 Koşu A — gelir grup listesi 4 → 9: eski 4 slug ve etiketi AYNEN kalır;
// yeni 5 grup (meb-destek, kira-geliri, sponsorluk, finansal-gelir,
// tazminat-iade-satis) eklendi. Liste finance_items_grup_check ve
// incomes_category_check ile AYNI kümedir (20261001100000_g99_finans_kalem_
// katalogu.sql).
export const INCOME_CATEGORY_SLUGS = [
  'bagis',
  'kermes-oab',
  'etkinlik',
  'meb-destek',
  'kira-geliri',
  'sponsorluk',
  'finansal-gelir',
  'tazminat-iade-satis',
  'diger',
] as const;

export type IncomeCategory = (typeof INCOME_CATEGORY_SLUGS)[number];

const INCOME_CATEGORY_ETIKETLERI: Record<IncomeCategory, string> = {
  bagis: 'Bağış',
  'kermes-oab': 'Kermes/OAB',
  etkinlik: 'Etkinlik',
  'meb-destek': 'MEB Eğitim-Öğretim Desteği',
  'kira-geliri': 'Kira Geliri',
  sponsorluk: 'Sponsorluk',
  'finansal-gelir': 'Finansal Gelir',
  'tazminat-iade-satis': 'Tazminat/İade/Satış',
  diger: 'Diğer',
};

// Yazma listesi (kategori SEÇİCİSİ bunu kullanır — 'aidat' bu dizide YOK,
// TypeScript düzeyinde seçilemez).
export const INCOME_CATEGORIES: { slug: IncomeCategory; etiket: string }[] = INCOME_CATEGORY_SLUGS.map((slug) => ({
  slug,
  etiket: INCOME_CATEGORY_ETIKETLERI[slug],
}));

// Okuma listesi: yazılabilir 9 + türetilmiş 'aidat' (get_finance_summary'nin
// gelir_kategori_dagilimi'nde payments'tan türeyerek görünür, K-A1). AYRI
// bir tip/Record OLMASI kasıtlı — ÇİFT SAYIMIN TİP DÜZEYİNDEKİ SİGORTASI:
// kategori seçicisi (yazma) YALNIZ INCOME_CATEGORY_SLUGS'ı (9 anahtar)
// kullanır, 'aidat' o tipte YOKTUR. Tek bir birleşik liste/Record olsaydı
// seçiciye 'aidat'ı yanlışlıkla eklemek yalnız bir dizi filtrelemesine
// kalırdı (çalışma-anı hatası); burada derleme-anı hatasıdır.
export const GELIR_DAGILIM_SLUGS = [...INCOME_CATEGORY_SLUGS, 'aidat'] as const;

export type GelirDagilimKategori = (typeof GELIR_DAGILIM_SLUGS)[number];

const GELIR_DAGILIM_ETIKETLERI: Record<GelirDagilimKategori, string> = {
  ...INCOME_CATEGORY_ETIKETLERI,
  aidat: 'Aidat (otomatik)',
};

export const GELIR_DAGILIM_KATEGORILERI: { slug: GelirDagilimKategori; etiket: string }[] = GELIR_DAGILIM_SLUGS.map(
  (slug) => ({ slug, etiket: GELIR_DAGILIM_ETIKETLERI[slug] }),
);

// save_income RPC'sinin p_data jsonb sözleşmesiyle BİREBİR (camelCase:
// description/amount/kalem/incomeDate/documentType/documentNo + isteğe bağlı
// paymentMethod/counterparty). Sınırlar SQL kapısıyla AYNI — giderSchema'nın
// gelir ikizi (K-A2: gelirde belge kolonları tabloda BAŞTAN NOT NULL, gider'in
// "eski satır" geriye-uyumluluk sorunu burada YOK, ama RPC girdi sözleşmesi/
// sınırları BİREBİR AYNI). G99 Koşu C — grup girdide YOK: save_income grubu
// kalemin katalog satırından türetir; K-A1 "aidat yazılamaz" kuralı da artık
// katalogdadır (finance_items'ta aidat kalemi yok).
export const gelirSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, 'Açıklama gerekli')
    .max(200, 'Açıklama en fazla 200 karakter olabilir'),
  amount: trSayi(
    z
      .number({ error: TUTAR_HATA })
      .positive('Tutar sıfırdan büyük olmalı')
      .max(999_999.99, 'Tutar en fazla 999.999,99 olabilir'),
  ),
  kalem: z.string().regex(FINANCE_ITEM_SLUG_PATTERN, 'Kalem seçin'),
  incomeDate: z.string().refine(isValidCalendarDate, 'Geçerli bir tarih girin'),
  documentType: z.enum(DOCUMENT_TYPE_SLUGS, 'Geçerli bir belge türü seçin'),
  documentNo: z
    .string()
    .trim()
    .min(1, 'Belge numarası gerekli')
    .max(50, 'Belge numarası en fazla 50 karakter olabilir'),
  paymentMethod: z.enum(PAYMENT_METHODS, 'Geçerli bir ödeme yöntemi seçin').optional(),
  counterparty: z.string().trim().max(120, 'Karşı taraf en fazla 120 karakter olabilir').optional(),
});

export type GelirInput = z.infer<typeof gelirSchema>;

// G99 Koşu A — bir türün (gelir/gider) geçerli grup slug listesi: gider →
// EXPENSE_CATEGORY_SLUGS, gelir → INCOME_CATEGORY_SLUGS ('aidat' gelir yazma
// listesinde YOK). finance_items_grup_check ile AYNI küme.
export function grupListesi(tur: FinanceItemTur): readonly string[] {
  return tur === 'gider' ? EXPENSE_CATEGORY_SLUGS : INCOME_CATEGORY_SLUGS;
}

// save_finance_item RPC'sinin p jsonb sözleşmesiyle BİREBİR (camelCase):
// sınırlar SQL kapısıyla AYNI (etiket 2–80, açıklama ≤ 300, THP deseni, sıra
// 0–9999, grup tur'un listesinden). `slug` yalnız güncellemede gönderilir —
// oluşturmada sunucu `ozel-N` üretir.
export const financeItemSchema = z
  .object({
    slug: z.string().regex(FINANCE_ITEM_SLUG_PATTERN).optional(),
    tur: z.enum(FINANCE_ITEM_TURLERI, 'Geçerli bir tür seçin'),
    grup: z.string().min(1, 'Grup seçin'),
    etiket: z
      .string()
      .trim()
      .min(2, 'Kalem adı en az 2 karakter olmalı')
      .max(80, 'Kalem adı en fazla 80 karakter olabilir'),
    aciklama: z.string().trim().max(300, 'Açıklama en fazla 300 karakter olabilir').optional(),
    varsayilanBelgeTuru: z.enum(DOCUMENT_TYPE_SLUGS, 'Geçerli bir belge türü seçin'),
    thpKodu: z
      .string()
      .trim()
      .regex(THP_KODU_PATTERN, 'Hesap kodu 3 rakam olmalı (örn. 793 ya da 793.01)')
      .optional()
      .or(z.literal('')),
    aktif: z.boolean().optional(),
    sira: z.number().int().min(0).max(9999).optional(),
  })
  .refine((v) => grupListesi(v.tur).includes(v.grup), { message: 'Geçerli bir grup seçin', path: ['grup'] });

export type FinanceItemInput = z.infer<typeof financeItemSchema>;

// get_finance_summary(p_org, p_start, p_end) dönüş sözleşmesi (brief AYNEN
// şekil) — G10 ekranı BUNA bağlanır. `tahsilat_orani` — 0-100 yüzde puanı
// (RPC ORAN KURALI, teknik-mimari §19, v1.1 G2 — attendance_rate emsali,
// 0-1 kesir dönemi kapandı, migration 20260807110000_oran_format.sql).
export interface AylikFinansSatiri {
  ay: string; // 'YYYY-MM'
  gelir: number;
  gider: number;
}

export interface KategoriDagilimSatiri {
  category: ExpenseCategory;
  toplam: number;
}

// G30 Faz 5/A Adım 1 — get_finance_summary'nin YENİ dönüş anahtarı.
// `kategori_dagilimi` (GİDER) adı/şekli DEĞİŞMEDİ; bu tamamen AYRI bir alan.
export interface GelirKategoriDagilimSatiri {
  category: GelirDagilimKategori;
  toplam: number;
}

export interface FinanceSummary {
  aylik: AylikFinansSatiri[];
  kategori_dagilimi: KategoriDagilimSatiri[];
  // G30 Faz 5/A — yalnız tutarı OLAN kategoriler, sıra `toplam desc, category`
  // (Adım 1 KEŞİF/DB sözleşmesi AYNEN).
  gelir_kategori_dagilimi: GelirKategoriDagilimSatiri[];
  // K-A3: artık aidat(payments)+diğer(incomes) TOPLAMI — alan adı DEĞİŞMEDİ.
  toplam_gelir: number;
  toplam_gider: number;
  net: number;
  // K-A3: DEĞİŞMEDİ — hâlâ yalnız fatura bazlı tahsilat oranı (incomes'tan
  // ETKİLENMEZ).
  tahsilat_orani: number;
}
