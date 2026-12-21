// apps/web/tests/shared/documents.test.ts
// G45 E13 (Görev 10) — @shared/documents artık ETİKET taşımaz (etiketler
// document_catalog'tan gelir); bu test dosyası yalnız VARSAYILAN sistem
// türlerinin tohum slug listesini (dokuz slug) + iki yeni zod şemasını
// (belgeDurumSchema/katalogSchema) sınar. Kalıp: tests/shared/health.test.ts.
import { describe, it, expect } from 'vitest';
import {
  DOCUMENT_TYPE_SLUGS,
  KAYIT_FORMU_SLUGLARI,
  URETILEN_BELGE_TURLERI,
  URETILEN_BELGE_ETIKET,
  belgeDurumSchema,
  katalogSchema,
} from '@shared/documents';

describe('@shared/documents — DOCUMENT_TYPE_SLUGS (varsayılan sistem türlerinin tohumu)', () => {
  it('tam DOKUZ slug (ram-heyet-raporu dâhil — G45 E1 katalog tohumu)', () => {
    expect(DOCUMENT_TYPE_SLUGS).toEqual([
      'acil-durum-formu',
      'veli-sozlesmesi',
      'ogrenci-bilgi-formu',
      'asi-karti',
      'ram-heyet-raporu',
      'kvkk-onayi',
      'anne-foto',
      'baba-foto',
      'ucuncu-kisi-teslim',
    ]);
  });
});

// G89-A — sunucu PDF'inin (document-pdf EF, Dalga C) üretebileceği belge
// türleri: G46'nın üç kayıt formu + tahsilat makbuzu.
describe('@shared/documents — URETILEN_BELGE_TURLERI / URETILEN_BELGE_ETIKET', () => {
  it('KAYIT_FORMU_SLUGLARI + tahsilat-makbuzu (bu SIRAYLA)', () => {
    expect(URETILEN_BELGE_TURLERI).toEqual([...KAYIT_FORMU_SLUGLARI, 'tahsilat-makbuzu']);
  });

  it('URETILEN_BELGE_ETIKET her türü kapsar, hiçbiri boş değil', () => {
    for (const tur of URETILEN_BELGE_TURLERI) {
      expect(URETILEN_BELGE_ETIKET[tur].trim().length).toBeGreaterThan(0);
    }
    expect(Object.keys(URETILEN_BELGE_ETIKET)).toHaveLength(URETILEN_BELGE_TURLERI.length);
  });
});

describe('@shared/documents — belgeDurumSchema', () => {
  it('geçerli {docType, durum: "teslim_edildi"} geçer (notMetni opsiyonel)', () => {
    const r = belgeDurumSchema.safeParse({ docType: 'asi-karti', durum: 'teslim_edildi' });
    expect(r.success).toBe(true);
  });

  it('geçerli {docType, durum: "duzeltme_istendi", notMetni} geçer', () => {
    const r = belgeDurumSchema.safeParse({
      docType: 'asi-karti',
      durum: 'duzeltme_istendi',
      notMetni: 'Fotokopi net değil, yeniden gönderilmeli',
    });
    expect(r.success).toBe(true);
  });

  it('durum "duzeltme_istendi" iken notMetni EKSİKSE reddedilir (gerekçe zorunlu)', () => {
    const r = belgeDurumSchema.safeParse({ docType: 'asi-karti', durum: 'duzeltme_istendi' });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.path[0] === 'notMetni')).toBe(true);
      expect(r.error.issues[0]?.message).toBe('Düzeltme istenirken gerekçe yazılmalıdır');
    }
  });

  it('durum "duzeltme_istendi" iken notMetni BOŞ STRING ise reddedilir', () => {
    const r = belgeDurumSchema.safeParse({ docType: 'asi-karti', durum: 'duzeltme_istendi', notMetni: '' });
    expect(r.success).toBe(false);
  });

  it('tanınmayan durum reddedilir', () => {
    const r = belgeDurumSchema.safeParse({ docType: 'asi-karti', durum: 'gecersiz-durum' });
    expect(r.success).toBe(false);
  });

  it('docType eksikse reddedilir', () => {
    const r = belgeDurumSchema.safeParse({ durum: 'teslim_edildi' });
    expect(r.success).toBe(false);
  });

  it('docType biçim-dışı (kısa/büyük harf) ise reddedilir', () => {
    const r = belgeDurumSchema.safeParse({ docType: 'AB', durum: 'teslim_edildi' });
    expect(r.success).toBe(false);
  });

  it('notMetni 500 karakteri AŞARSA reddedilir', () => {
    const r = belgeDurumSchema.safeParse({
      docType: 'asi-karti',
      durum: 'duzeltme_istendi',
      notMetni: 'a'.repeat(501),
    });
    expect(r.success).toBe(false);
  });
});

describe('@shared/documents — katalogSchema', () => {
  const gecerliOkulOzel = {
    etiket: 'Öğrenci Fotoğrafı',
    kisaEtiket: 'Fotoğraf',
    zorunluluk: 'zorunlu' as const,
    yenileme: 'tek_seferlik' as const,
    sonTarihGun: 30,
    dosyaIzinli: true,
    aktif: true,
    sira: 10,
  };

  it('okul-özel yeni tür (docType YOK) geçer', () => {
    const r = katalogSchema.safeParse(gecerliOkulOzel);
    expect(r.success).toBe(true);
  });

  it('mevcut türü düzenleme (docType VAR) geçer', () => {
    const r = katalogSchema.safeParse({ ...gecerliOkulOzel, docType: 'asi-karti' });
    expect(r.success).toBe(true);
  });

  it('zorunluluk "kosullu" + kosul "ozel_egitim" geçer', () => {
    const r = katalogSchema.safeParse({ ...gecerliOkulOzel, zorunluluk: 'kosullu', kosul: 'ozel_egitim' });
    expect(r.success).toBe(true);
  });

  it('kosul yalnız "ozel_egitim" literalini kabul eder — başka bir metin reddedilir', () => {
    const r = katalogSchema.safeParse({ ...gecerliOkulOzel, zorunluluk: 'kosullu', kosul: 'baska-bir-kosul' });
    expect(r.success).toBe(false);
  });

  it('etiket 2 karakterden kısaysa reddedilir', () => {
    const r = katalogSchema.safeParse({ ...gecerliOkulOzel, etiket: 'A' });
    expect(r.success).toBe(false);
  });

  it('kisaEtiket 20 karakteri aşarsa reddedilir', () => {
    const r = katalogSchema.safeParse({ ...gecerliOkulOzel, kisaEtiket: 'a'.repeat(21) });
    expect(r.success).toBe(false);
  });

  it('tanınmayan zorunluluk reddedilir', () => {
    const r = katalogSchema.safeParse({ ...gecerliOkulOzel, zorunluluk: 'gecersiz' });
    expect(r.success).toBe(false);
  });

  it('tanınmayan yenileme reddedilir', () => {
    const r = katalogSchema.safeParse({ ...gecerliOkulOzel, yenileme: 'aylik' });
    expect(r.success).toBe(false);
  });

  it('sonTarihGun negatifse reddedilir', () => {
    const r = katalogSchema.safeParse({ ...gecerliOkulOzel, sonTarihGun: -1 });
    expect(r.success).toBe(false);
  });

  it('sonTarihGun 365 üstüyse reddedilir', () => {
    const r = katalogSchema.safeParse({ ...gecerliOkulOzel, sonTarihGun: 366 });
    expect(r.success).toBe(false);
  });

  it('dosyaIzinli/aktif boolean-dışı tipte ise reddedilir', () => {
    const r = katalogSchema.safeParse({ ...gecerliOkulOzel, dosyaIzinli: 'evet' });
    expect(r.success).toBe(false);
  });
});
