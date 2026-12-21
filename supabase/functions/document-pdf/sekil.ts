// supabase/functions/document-pdf/sekil.ts — G89 Dalga C (Sonnet-B). `document-
// pdf` EF'inin istek gövdesi ayrıştırıcısı. BU DOSYADA İMPORT SATIRI YOKTUR
// (`_shared/rol-mantik.ts` kalıbı AYNEN: Deno sözdizimi yok, vitest doğrudan
// import eder — `apps/web/tests/functions/document-pdf-sekil.test.ts`,
// Sonnet-A). Kaynak: docs/superpowers/specs/2026-09-23-g89-aidat-kalemler-
// sunucu-pdf-design.md K6/K7; plan "Dalga C" Arayüzler bölümü [B SAĞLAR →
// A TÜKETİR].
//
// Üç eylem: `generate` (kayıt formu üretimi), `receipt` (tahsilat makbuzu),
// `sign-view` (üretilmiş belgeye imzalı-URL). Her kapı fail-closed: `action`
// üç değerden biri değilse, ya da ilgili uuid alanı desene uymazsa istek
// `{hata:'gecersiz_girdi'}` ile reddedilir — hiçbir kapı atlanmaz.

export const KAYIT_FORMU_SLUGLARI = ['acil-durum-formu', 'ogrenci-bilgi-formu', 'veli-sozlesmesi'] as const;

export type KayitFormuTuru = (typeof KAYIT_FORMU_SLUGLARI)[number];

// G89-C (K6) — `generated_documents.tur` CHECK kısıtıyla AYNI dört değer
// (packages/shared/src/documents.ts `URETILEN_BELGE_TURLERI`nin EF ikizi —
// bu dosya importsuz olduğu için değeri BURADA AYRICA tanımlanır, tek
// doğru kaynak SQL CHECK'idir, ikisi parite testiyle senkron tutulur).
export const URETILEN_BELGE_TURLERI = [...KAYIT_FORMU_SLUGLARI, 'tahsilat-makbuzu'] as const;

export type UretilenBelgeTuru = (typeof URETILEN_BELGE_TURLERI)[number];

export type IstekSekli =
  | { action: 'generate'; organization_id: string; child_id: string; form: KayitFormuTuru }
  | { action: 'receipt'; organization_id: string; payment_id: string }
  | { action: 'sign-view'; organization_id: string; id: string }
  | { hata: 'gecersiz_girdi' };

const UUID_DESENI = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uuidGecerliMi(deger: unknown): deger is string {
  return typeof deger === 'string' && UUID_DESENI.test(deger);
}

function kayitFormuTuruMu(deger: unknown): deger is KayitFormuTuru {
  return typeof deger === 'string' && (KAYIT_FORMU_SLUGLARI as readonly string[]).includes(deger);
}

export function istekAyristir(body: unknown): IstekSekli {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { hata: 'gecersiz_girdi' };
  }

  const b = body as Record<string, unknown>;

  if (!uuidGecerliMi(b.organization_id)) {
    return { hata: 'gecersiz_girdi' };
  }

  if (b.action === 'generate') {
    if (!uuidGecerliMi(b.child_id) || !kayitFormuTuruMu(b.form)) {
      return { hata: 'gecersiz_girdi' };
    }
    return { action: 'generate', organization_id: b.organization_id, child_id: b.child_id, form: b.form };
  }

  if (b.action === 'receipt') {
    if (!uuidGecerliMi(b.payment_id)) {
      return { hata: 'gecersiz_girdi' };
    }
    return { action: 'receipt', organization_id: b.organization_id, payment_id: b.payment_id };
  }

  if (b.action === 'sign-view') {
    if (!uuidGecerliMi(b.id)) {
      return { hata: 'gecersiz_girdi' };
    }
    return { action: 'sign-view', organization_id: b.organization_id, id: b.id };
  }

  return { hata: 'gecersiz_girdi' };
}
