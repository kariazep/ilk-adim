// packages/shared/src/children-sabitler.ts — G68 Dalga F1. Bu modül HİÇBİR
// ŞEY ithal etmez (özellikle zod YOK): YAPRAK sabit modülüdür.
// @shared/children bu tanımları AYNEN yeniden dışa açar (dış API DEĞİŞMEZ).

// G1 SQL sözleşmesi (upsert_child_with_guardians) — relation/status kümeleri; DB CHECK
// constraint'leriyle bire bir aynı tutulmalı.
// G22 Faz 2/4 — 'babaanne' eklendi (anneanne'nin yanına, RPC'nin beyaz
// listesiyle BİREBİR: 20260814130000_g22_vasi_rpc.sql:188).
export const RELATIONS = ['anne', 'baba', 'anneanne', 'babaanne', 'dede', 'vasi', 'diger'] as const;
export const CHILD_STATUSES = ['active', 'on_leave', 'graduated', 'left'] as const;

export type Relation = (typeof RELATIONS)[number];
export type ChildStatus = (typeof CHILD_STATUSES)[number];

// Kardeş tekilleştirme (§11.2 #8) + telefon doğrulaması ortak normalize — rakam-dışı
// karakterleri atar. SQL tarafında aynı kural regexp_replace(phone,'\D','','g') ile
// uygulanır (upsert_child_with_guardians veli eşleştirmesi) — burada değiştirilirse orada
// da değiştirilmeli.
export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, '');
}

// G68 Dalga F1 — yalnız GÖRÜNTÜLEME biçimi (`0XXX XXX XX XX`); doğrulama/
// eşleştirme normalizePhone ile yapılır, bu fonksiyon veri YAZMAZ. Girdi
// normalize sonrası 11 haneli ve '0' ile başlıyorsa (ya da '90' önekli 12
// haneliyse, önek '0'a çevrilerek) biçimlenir; aksi hâlde (10 haneli, boş,
// harf içeren…) ham değer AYNEN (yalnız trim'lenerek) döner.
export function formatPhoneTR(raw: string): string {
  let digits = normalizePhone(raw);
  if (digits.length === 12 && digits.startsWith('90')) {
    digits = `0${digits.slice(2)}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7, 9)} ${digits.slice(9, 11)}`;
  }
  return raw.trim();
}

// G65 Dalga B (T6) — tek kaynak: öğrenci fotoğrafı boyut tavanı. Önceden
// `features/children/api.ts` ve `features/reports/api.ts`te AYRI AYRI
// tanımlanmış aynı sabitin (2 MB) tekilleştirilmiş hâli — `features/children/
// api.ts` bu değeri re-export eder (mevcut tüketiciler kırılmaz),
// `features/reports/api.ts`in `REPORT_PHOTO_MAX_BYTES`i BURADAN türer,
// `features/children/messages.ts`teki "en fazla N MB" cümlesi de BURADAN
// hesaplanır (sabit değişirse cümle otomatik güncellenir).
export const CHILD_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
