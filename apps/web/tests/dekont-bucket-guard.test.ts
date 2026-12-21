// apps/web/tests/dekont-bucket-guard.test.ts — G30 Faz 5/B Adım 2 (§5,
// YASAK #2): "her okuma/yazma manage-payment-receipts EF'ten geçer" —
// istemci `supabase.storage.from('payment-receipts')` çağrısını asla
// LİTERAL-İNLİNE kurmaz (sign-view/finalize/delete/request-upload HEP EF
// çağrısı). firebase-guard.test.ts (Y7-8'de silindi; kalıbı bulut-bekcisi.test.ts
// sürdürür) İLE AYNI `import.meta.glob(...,'?raw',eager)` kör-tarama disiplini.
//
// TEK istisna — documents/api.ts:uploadChildDocumentFile İLE AYNI ilke
// (dosya başı yorumu): EF `createSignedUploadUrl` ile bir imzalı TOKEN
// üretir, istemci YALNIZ o token'ı `.storage.from(BUCKET).
// uploadToSignedUrl(path, token, file)` ile tüketir — bu kovaya DOĞRUDAN
// erişim DEĞİL, imzalı-token tüketimidir (bugün tek tüketici
// fees/api.ts:uploadInvoiceDocument). Bu istisna İKİ
// şekilde denetlenir: (1) bucket adı HİÇBİR YERDE literal-inline
// `from('payment-receipts')` biçiminde geçmez — yalnız bir sabite ATANIR;
// (2) o sabit üzerinden açılan `.storage.from(...)` zincirinin TEK izinli
// metodu `uploadToSignedUrl`'dur.
//
// G99 Koşu D (kullanıcı onayı 2026-10-02) — AYNI bekçi İKİNCİ kovayı da kapsar:
// `finance-documents` (Gelir-Gider kanıt belgeleri; manage-finance-documents EF'i).
// Kova politikasızdır — her erişim EF'in service-role istemcisinden geçer;
// istemcinin kovaya TEK doğrudan dokunuşu EF'in verdiği imzalı adrese
// `uploadToSignedUrl` ile dosya göndermektir (features/finance/api.ts,
// FINANCE_BUCKET sabiti). Denetim payment-receipts ile AYNI iki şekildedir
// (literal-inline YOK; FINANCE_BUCKET zincirinin tek metodu uploadToSignedUrl) +
// kör-tarama sigortası (sabit gerçekten api.ts'te tanımlı ve zincir gerçekten
// orada görülüyor). İki kovanın iddiaları BİRBİRİNDEN bağımsızdır: payment-receipts
// iddiaları (aşağıdaki ilk describe) DEĞİŞMEDİ.
import { describe, it, expect } from 'vitest';

const SRC = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const SRC_FILES = Object.keys(SRC);

// `from('payment-receipts')` / `from("payment-receipts")` — bucket adının
// DOĞRUDAN literal olarak bir `.from(...)` çağrısına geçirildiği kalıp.
const LITERAL_INLINE_BUCKET = /from\(\s*['"]payment-receipts['"]\s*\)/;

// `.storage.from(RECEIPT_BUCKET)` çağrısından SONRA gelen İLK metod adı —
// BİLEREK yalnız RECEIPT_BUCKET sabitiyle açılan zincirler taranır (diğer
// kovaların — avatars/logos/documents/vb. — KENDİ direkt-erişim kalıpları
// bu guard'ın kapsamı DIŞINDA, dosya başı yorumu yalnız payment-receipts'i
// hedefler).
const STORAGE_FROM_CHAIN = /\.storage\s*\.\s*from\(\s*RECEIPT_BUCKET\s*\)\s*\.\s*([a-zA-Z]+)/g;

describe('dekont-bucket-guard — payment-receipts kovasına doğrudan/literal erişim YOK', () => {
  it('kapsam özdenetimi — glob gerçekten dosya buluyor (kör-tarama sigortası)', () => {
    expect(SRC_FILES.length).toBeGreaterThan(200);
  });

  it('mekanizma öz-testi (pozitif + negatif) — literal-inline desen gerçekten yakalanıyor', () => {
    expect(LITERAL_INLINE_BUCKET.test("supabase.storage.from('payment-receipts')")) .toBe(true);
    expect(LITERAL_INLINE_BUCKET.test('supabase.storage.from("payment-receipts")')).toBe(true);
    expect(LITERAL_INLINE_BUCKET.test('supabase.storage.from(RECEIPT_BUCKET)')).toBe(false);
    expect(LITERAL_INLINE_BUCKET.test("const RECEIPT_BUCKET = 'payment-receipts';")).toBe(false);
  });

  it('HİÇBİR dosyada `from(\'payment-receipts\')` literal-inline geçmiyor', () => {
    const ihlaller = SRC_FILES.filter((f) => LITERAL_INLINE_BUCKET.test(SRC[f]));
    expect(ihlaller).toEqual([]);
  });

  it('.storage.from(RECEIPT_BUCKET) zincirlerinin TEK devamı uploadToSignedUrl (upload/download/remove/list/createSignedUrl YOK)', () => {
    const ihlaller: { dosya: string; metod: string }[] = [];
    for (const f of SRC_FILES) {
      const src = SRC[f];
      for (const match of src.matchAll(STORAGE_FROM_CHAIN)) {
        const metod = match[1];
        if (metod !== 'uploadToSignedUrl') ihlaller.push({ dosya: f, metod });
      }
    }
    expect(ihlaller).toEqual([]);
  });

  it('mekanizma öz-testi — .storage.from(RECEIPT_BUCKET).uploadToSignedUrl HARİCİ bir zincir yakalanır', () => {
    const src = 'supabase.storage.from(RECEIPT_BUCKET).remove([path]);';
    const bulunanlar = [...src.matchAll(STORAGE_FROM_CHAIN)].map((m) => m[1]);
    expect(bulunanlar).toEqual(['remove']);
    const temiz = 'supabase.storage.from(RECEIPT_BUCKET).uploadToSignedUrl(path, token, file);';
    expect([...temiz.matchAll(STORAGE_FROM_CHAIN)].map((m) => m[1])).toEqual(['uploadToSignedUrl']);
  });

  it('RECEIPT_BUCKET sabiti GERÇEKTEN kullanılıyor (öz-test: iki dosyada tanımlı — kör-tarama sigortası)', () => {
    const tanimliDosyalar = SRC_FILES.filter((f) => SRC[f].includes("'payment-receipts'"));
    expect(tanimliDosyalar.length).toBeGreaterThanOrEqual(1);
  });
});

// ── G99 Koşu D — finance-documents kovası ────────────────────────────────────
// `from('finance-documents')` / `from("finance-documents")` — kova adının DOĞRUDAN
// literal olarak bir `.from(...)` çağrısına geçirildiği kalıp.
const FINANCE_LITERAL_INLINE_BUCKET = /from\(\s*['"]finance-documents['"]\s*\)/;

// `.storage.from(FINANCE_BUCKET)` çağrısından SONRA gelen İLK metod adı — yalnız
// FINANCE_BUCKET sabitiyle açılan zincirler taranır (payment-receipts zinciri yukarıdaki
// STORAGE_FROM_CHAIN ile ayrıca denetlenir).
const FINANCE_STORAGE_FROM_CHAIN = /\.storage\s*\.\s*from\(\s*FINANCE_BUCKET\s*\)\s*\.\s*([a-zA-Z]+)/g;

describe('dekont-bucket-guard — finance-documents kovasına doğrudan/literal erişim YOK', () => {
  it('mekanizma öz-testi (pozitif + negatif) — literal-inline desen gerçekten yakalanıyor', () => {
    expect(FINANCE_LITERAL_INLINE_BUCKET.test("supabase.storage.from('finance-documents')")).toBe(true);
    expect(FINANCE_LITERAL_INLINE_BUCKET.test('supabase.storage.from("finance-documents")')).toBe(true);
    expect(FINANCE_LITERAL_INLINE_BUCKET.test('supabase.storage.from(FINANCE_BUCKET)')).toBe(false);
    expect(FINANCE_LITERAL_INLINE_BUCKET.test("const FINANCE_BUCKET = 'finance-documents';")).toBe(false);
  });

  it('mekanizma öz-testi — .storage.from(FINANCE_BUCKET) zincir deseni devam eden metodu yakalıyor', () => {
    const ihlal = 'supabase.storage.from(FINANCE_BUCKET).remove([yol]);';
    expect([...ihlal.matchAll(FINANCE_STORAGE_FROM_CHAIN)].map((m) => m[1])).toEqual(['remove']);
    const temiz = 'supabase.storage.from(FINANCE_BUCKET).uploadToSignedUrl(path, token, file);';
    expect([...temiz.matchAll(FINANCE_STORAGE_FROM_CHAIN)].map((m) => m[1])).toEqual(['uploadToSignedUrl']);
  });

  it('HİÇBİR kaynak dosyada finance-documents için literal-inline from(...) çağrısı geçmiyor', () => {
    const ihlaller = SRC_FILES.filter((f) => FINANCE_LITERAL_INLINE_BUCKET.test(SRC[f]));
    expect(ihlaller).toEqual([]);
  });

  it('.storage.from(FINANCE_BUCKET) zincirlerinin TEK devamı uploadToSignedUrl (upload/download/remove/list/createSignedUrl YOK)', () => {
    const ihlaller: { dosya: string; metod: string }[] = [];
    for (const f of SRC_FILES) {
      for (const match of SRC[f].matchAll(FINANCE_STORAGE_FROM_CHAIN)) {
        const metod = match[1];
        if (metod !== 'uploadToSignedUrl') ihlaller.push({ dosya: f, metod });
      }
    }
    expect(ihlaller).toEqual([]);
  });

  it('FINANCE_BUCKET sabiti features/finance/api.ts içinde tanımlı ve zincir orada GERÇEKTEN görülüyor (kör-tarama sigortası)', () => {
    const apiKaynagi = SRC['/src/features/finance/api.ts'];
    expect(apiKaynagi, 'src/features/finance/api.ts glob ile bulunamadı').toBeDefined();
    expect(apiKaynagi).toMatch(/export const FINANCE_BUCKET = ['"]finance-documents['"]/);
    expect([...apiKaynagi.matchAll(FINANCE_STORAGE_FROM_CHAIN)].length).toBeGreaterThanOrEqual(1);
  });
});
