import { describe, expect, it } from 'vitest';
// EF aynası — apps/web dışından relative import. `sekil.ts` (Sonnet-B'nin
// dosyası) SAF TS'tir (import satırı SIFIR, Deno'ya özgü sözdizimi YOK), bu
// yüzden doğrudan import edilebilir — kaynak-tarama/`import.meta.glob`
// kalıbı (ör. `manage-child-riza-kapisi.test.ts`) DEĞİL, `rol-mantik.
// test.ts` İLE AYNI doğrudan-import kalıbı (emsal, G89-C görev kartı A0).
import { istekAyristir } from '../../../../supabase/functions/document-pdf/sekil';

// Kör-tarama sigortası — modül İTHAL EDİLEBİLDİ ama beklenen dışa verme
// yoksa (ör. yol kaymış, isim değişmiş) bu test hemen kırmızı olur, ileriki
// `it` blokları "geçti" gibi görünüp aslında hiçbir şeyi ÖLÇMEMİŞ olmaz.
if (typeof istekAyristir !== 'function') {
  throw new Error('document-pdf/sekil.ts istekAyristir dışa vermiyor — yol kaymış olabilir');
}

const ORG_ID = '11111111-1111-1111-1111-111111111111';
const CHILD_ID = '22222222-2222-2222-2222-222222222222';
const PAYMENT_ID = '33333333-3333-3333-3333-333333333333';
const DOC_ID = '44444444-4444-4444-4444-444444444444';

describe('document-pdf/sekil.ts — istekAyristir (kör-tarama sigortası)', () => {
  it('dışa verilen sembol bir fonksiyondur', () => {
    expect(typeof istekAyristir).toBe('function');
  });
});

describe('document-pdf/sekil.ts — istekAyristir POZİTİF', () => {
  it.each(['acil-durum-formu', 'ogrenci-bilgi-formu', 'veli-sozlesmesi'] as const)(
    "generate — form='%s' geçerli gövdeyi AYNEN ayrıştırır",
    (form) => {
      const sonuc = istekAyristir({
        action: 'generate',
        organization_id: ORG_ID,
        child_id: CHILD_ID,
        form,
      });
      expect(sonuc).toEqual({ action: 'generate', organization_id: ORG_ID, child_id: CHILD_ID, form });
    },
  );

  it('receipt — geçerli gövdeyi AYNEN ayrıştırır', () => {
    const sonuc = istekAyristir({ action: 'receipt', organization_id: ORG_ID, payment_id: PAYMENT_ID });
    expect(sonuc).toEqual({ action: 'receipt', organization_id: ORG_ID, payment_id: PAYMENT_ID });
  });

  it('sign-view — geçerli gövdeyi AYNEN ayrıştırır', () => {
    const sonuc = istekAyristir({ action: 'sign-view', organization_id: ORG_ID, id: DOC_ID });
    expect(sonuc).toEqual({ action: 'sign-view', organization_id: ORG_ID, id: DOC_ID });
  });

  it('uuid büyük/küçük harf duyarsız kabul edilir (case-insensitive desen)', () => {
    const sonuc = istekAyristir({
      action: 'sign-view',
      organization_id: ORG_ID.toUpperCase(),
      id: DOC_ID.toUpperCase(),
    });
    expect('hata' in sonuc).toBe(false);
  });
});

describe('document-pdf/sekil.ts — istekAyristir NEGATİF (hepsi gecersiz_girdi)', () => {
  it('action alanı yoksa reddedilir', () => {
    const sonuc = istekAyristir({ organization_id: ORG_ID, child_id: CHILD_ID, form: 'acil-durum-formu' });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it('bilinmeyen action reddedilir', () => {
    const sonuc = istekAyristir({
      action: 'kayit-formu',
      organization_id: ORG_ID,
      child_id: CHILD_ID,
      form: 'acil-durum-formu',
    });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it('bilinmeyen form slug reddedilir', () => {
    const sonuc = istekAyristir({
      action: 'generate',
      organization_id: ORG_ID,
      child_id: CHILD_ID,
      form: 'kayit-formu',
    });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it('generate — form eksikse reddedilir', () => {
    const sonuc = istekAyristir({ action: 'generate', organization_id: ORG_ID, child_id: CHILD_ID });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it('generate — child_id eksikse reddedilir', () => {
    const sonuc = istekAyristir({ action: 'generate', organization_id: ORG_ID, form: 'acil-durum-formu' });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it("generate — child_id uuid değilse ('abc') reddedilir", () => {
    const sonuc = istekAyristir({
      action: 'generate',
      organization_id: ORG_ID,
      child_id: 'abc',
      form: 'acil-durum-formu',
    });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it('generate — organization_id eksikse reddedilir', () => {
    const sonuc = istekAyristir({ action: 'generate', child_id: CHILD_ID, form: 'acil-durum-formu' });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it("generate — organization_id uuid değilse ('abc') reddedilir", () => {
    const sonuc = istekAyristir({
      action: 'generate',
      organization_id: 'abc',
      child_id: CHILD_ID,
      form: 'acil-durum-formu',
    });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it('receipt — payment_id yoksa reddedilir', () => {
    const sonuc = istekAyristir({ action: 'receipt', organization_id: ORG_ID });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it("receipt — payment_id uuid değilse ('abc') reddedilir", () => {
    const sonuc = istekAyristir({ action: 'receipt', organization_id: ORG_ID, payment_id: 'abc' });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it('sign-view — id yoksa reddedilir', () => {
    const sonuc = istekAyristir({ action: 'sign-view', organization_id: ORG_ID });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it("sign-view — id uuid değilse ('abc') reddedilir", () => {
    const sonuc = istekAyristir({ action: 'sign-view', organization_id: ORG_ID, id: 'abc' });
    expect(sonuc).toEqual({ hata: 'gecersiz_girdi' });
  });

  it('body null ise reddedilir', () => {
    expect(istekAyristir(null)).toEqual({ hata: 'gecersiz_girdi' });
  });

  it('body dizi ise reddedilir', () => {
    expect(istekAyristir([1, 2, 3])).toEqual({ hata: 'gecersiz_girdi' });
  });

  it('body dize ise reddedilir', () => {
    expect(istekAyristir('generate')).toEqual({ hata: 'gecersiz_girdi' });
  });

  it('body undefined ise reddedilir', () => {
    expect(istekAyristir(undefined)).toEqual({ hata: 'gecersiz_girdi' });
  });
});
