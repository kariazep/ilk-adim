// apps/web/tests/shared/finance.test.ts
// Dalga 4 (operasyon) Görev 9 — @shared/finance (EXPENSE_CATEGORIES sabit
// listesi + giderSchema) için birim testi (AYNI GÖREVDE, brief devir kuralı —
// kalıcı). Kalıp: tests/shared/transport.test.ts (sınır değeri testleri) +
// tests/shared/staff.test.ts (sabit-liste sayım/etiket testleri).
import { describe, it, expect } from 'vitest';
import {
  EXPENSE_CATEGORY_SLUGS,
  EXPENSE_CATEGORIES,
  giderSchema,
  INCOME_CATEGORY_SLUGS,
  INCOME_CATEGORIES,
  GELIR_DAGILIM_SLUGS,
  GELIR_DAGILIM_KATEGORILERI,
  DOCUMENT_TYPE_SLUGS,
  DOCUMENT_TYPES,
  FINANCE_ITEM_SLUG_PATTERN,
  gelirSchema,
} from '@shared/finance';
import { TUTAR_HATA } from '@shared/sayi';

describe('@shared/finance — EXPENSE_CATEGORY_SLUGS/EXPENSE_CATEGORIES', () => {
  it('TAM 14 grup — eski altı grup başta, diger sonda, yeni yedi grup arada (G99 Koşu A)', () => {
    // G99: gider grup listesi 7'den 14'e çıktı (Koşu A kalem kataloğu); sayı iddiaları yeni değere çekildi.
    expect(EXPENSE_CATEGORY_SLUGS.length).toBe(14);
    expect(EXPENSE_CATEGORIES.length).toBe(14);
    // G99: geriye uyumluluk — eski altı grup (slug + etiket) aynı sırada başta kalır.
    expect(EXPENSE_CATEGORIES.slice(0, 6)).toEqual([
      { slug: 'mutfak-gida', etiket: 'Mutfak/Gıda' },
      { slug: 'kirtasiye-egitim', etiket: 'Kırtasiye/Eğitim' },
      { slug: 'fatura-kira', etiket: 'Fatura/Kira' },
      { slug: 'personel-maas', etiket: 'Personel/Maaş' },
      { slug: 'temizlik-hijyen', etiket: 'Temizlik/Hijyen' },
      { slug: 'bakim-onarim', etiket: 'Bakım/Onarım' },
    ]);
    // G99: 'diger' genişlemeden sonra da dizinin SON elemanıdır (slug ve etiketi aynı).
    expect(EXPENSE_CATEGORIES.at(-1)).toEqual({ slug: 'diger', etiket: 'Diğer' });
    // G99: yeni yedi grup eski altı ile 'diger' arasına bu sırayla girer.
    expect(EXPENSE_CATEGORY_SLUGS.slice(6, 13)).toEqual([
      'ulasim-servis',
      'saglik-guvenlik',
      'vergi-harc-sigorta',
      'finansman-banka',
      'demirbas-yatirim',
      'tanitim-danismanlik',
      'etkinlik',
    ]);
  });

  it('kategori sırası + etiketler (14 grup; eski yedi etiket AYNEN — G99 Koşu A)', () => {
    // G99: 14 elemanlı AÇIK liste gerçek diziyle birebir (kaynak dizilerden türetilmez); eski yedi etiket aynen, yeni yedi etiket eklendi.
    expect(EXPENSE_CATEGORIES).toEqual([
      { slug: 'mutfak-gida', etiket: 'Mutfak/Gıda' },
      { slug: 'kirtasiye-egitim', etiket: 'Kırtasiye/Eğitim' },
      { slug: 'fatura-kira', etiket: 'Fatura/Kira' },
      { slug: 'personel-maas', etiket: 'Personel/Maaş' },
      { slug: 'temizlik-hijyen', etiket: 'Temizlik/Hijyen' },
      { slug: 'bakim-onarim', etiket: 'Bakım/Onarım' },
      { slug: 'ulasim-servis', etiket: 'Servis/Ulaşım' },
      { slug: 'saglik-guvenlik', etiket: 'Sağlık/Güvenlik' },
      { slug: 'vergi-harc-sigorta', etiket: 'Vergi/Harç/Sigorta' },
      { slug: 'finansman-banka', etiket: 'Finansman/Banka' },
      { slug: 'demirbas-yatirim', etiket: 'Demirbaş/Yatırım' },
      { slug: 'tanitim-danismanlik', etiket: 'Tanıtım/Danışmanlık/Abonelik' },
      { slug: 'etkinlik', etiket: 'Etkinlik' },
      { slug: 'diger', etiket: 'Diğer' },
    ]);
  });

  it('slug listesi tekrarsız', () => {
    expect(new Set(EXPENSE_CATEGORY_SLUGS).size).toBe(EXPENSE_CATEGORY_SLUGS.length);
  });
});

describe('@shared/finance — giderSchema', () => {
  const valid = {
    description: 'Haftalık market alışverişi',
    amount: 850.5,
    // G99 Koşu C — kalem ZORUNLU (finance_items.slug deseni); grup şemada yoktur, RPC onu kalemden türetir.
    kalem: 'gida-alimi',
    expenseDate: '2026-08-05',
    // G30 Faz 5/A Adım 2 (K-A2) — belge alanları artık ZORUNLU.
    documentType: 'fatura' as const,
    documentNo: 'F-2026-00142',
  };

  it('geçerli girdi geçer', () => {
    const r = giderSchema.safeParse(valid);
    expect(r.success).toBe(true);
  });

  it('boş description reddedilir ("Açıklama gerekli")', () => {
    const r = giderSchema.safeParse({ ...valid, description: '   ' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Açıklama gerekli')).toBe(true);
  });

  it('description 201 karakter reddedilir ("Açıklama en fazla 200 karakter olabilir")', () => {
    const r = giderSchema.safeParse({ ...valid, description: 'a'.repeat(201) });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Açıklama en fazla 200 karakter olabilir')).toBe(true);
    }
  });

  it('description tam 200 karakter geçer — sınır değeri', () => {
    const r = giderSchema.safeParse({ ...valid, description: 'a'.repeat(200) });
    expect(r.success).toBe(true);
  });

  it('amount 0 reddedilir ("Tutar sıfırdan büyük olmalı")', () => {
    const r = giderSchema.safeParse({ ...valid, amount: 0 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Tutar sıfırdan büyük olmalı')).toBe(true);
  });

  it('negatif amount reddedilir', () => {
    const r = giderSchema.safeParse({ ...valid, amount: -10 });
    expect(r.success).toBe(false);
  });

  it('amount 999999.99 geçer — sınır değeri', () => {
    const r = giderSchema.safeParse({ ...valid, amount: 999999.99 });
    expect(r.success).toBe(true);
  });

  it('amount 1000000 reddedilir ("Tutar en fazla 999.999,99 olabilir")', () => {
    const r = giderSchema.safeParse({ ...valid, amount: 1_000_000 });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Tutar en fazla 999.999,99 olabilir')).toBe(true);
    }
  });

  it('string amount coerce edilir (form input değeri)', () => {
    const r = giderSchema.safeParse({ ...valid, amount: '850.50' });
    expect(r.success).toBe(true);
  });

  // G114 T1 — formlar tutarı HAM METİN geçirir; Türkçe yazım şemada ayrıştırılır.
  it("amount '1.250,50' (Türkçe binlik + ondalık) 1250.5 okunur", () => {
    const r = giderSchema.safeParse({ ...valid, amount: '1.250,50' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.amount).toBe(1250.5);
  });

  it("amount 'abc' Türkçe TUTAR_HATA mesajıyla reddedilir", () => {
    const r = giderSchema.safeParse({ ...valid, amount: 'abc' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe(TUTAR_HATA);
  });

  it('desen dışı kalem reddedilir ("Kalem seçin")', () => {
    // Büyük harf/boşluk, 3 karakterden kısa, 40 karakterden uzun ve boş değer kalem desenine uymaz.
    for (const kalem of ['Büyük Harf', 'ab', 'a'.repeat(41), '']) {
      const r = giderSchema.safeParse({ ...valid, kalem });
      expect(r.success).toBe(false);
      if (!r.success) expect(r.error.issues.some((i) => i.message === 'Kalem seçin')).toBe(true);
    }
  });

  it("FINANCE_ITEM_SLUG_PATTERN'e uyan kalem geçer (3 ve 40 karakter sınırı, rakam ve tire)", () => {
    for (const kalem of ['abc', 'a'.repeat(40), 'ozel-12', 'gida-alimi']) {
      expect(FINANCE_ITEM_SLUG_PATTERN.test(kalem)).toBe(true);
      expect(giderSchema.safeParse({ ...valid, kalem }).success).toBe(true);
    }
  });

  it('geçersiz tarih (30 Şubat) reddedilir ("Geçerli bir tarih girin")', () => {
    const r = giderSchema.safeParse({ ...valid, expenseDate: '2026-02-30' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Geçerli bir tarih girin')).toBe(true);
  });

  it('biçimsiz tarih reddedilir', () => {
    const r = giderSchema.safeParse({ ...valid, expenseDate: '05/08/2026' });
    expect(r.success).toBe(false);
  });

  it('eksik alan (kalem yok) reddedilir', () => {
    // YALNIZ kalem eksik; diğer tüm alanlar geçerli (nesne açıkça kurulur, rest-yıkımı kullanılmaz).
    const r = giderSchema.safeParse({
      description: valid.description,
      amount: valid.amount,
      expenseDate: valid.expenseDate,
      documentType: valid.documentType,
      documentNo: valid.documentNo,
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.path[0] === 'kalem')).toBe(true);
  });

  // G30 Faz 5/A Adım 2 (K-A2) — belge alanları.
  it('geçersiz documentType reddedilir', () => {
    const r = giderSchema.safeParse({ ...valid, documentType: 'senet' });
    expect(r.success).toBe(false);
  });

  it('boş documentNo reddedilir ("Belge numarası gerekli")', () => {
    const r = giderSchema.safeParse({ ...valid, documentNo: '   ' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Belge numarası gerekli')).toBe(true);
  });

  it('documentNo 51 karakter reddedilir ("Belge numarası en fazla 50 karakter olabilir")', () => {
    const r = giderSchema.safeParse({ ...valid, documentNo: 'a'.repeat(51) });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'Belge numarası en fazla 50 karakter olabilir')).toBe(true);
    }
  });

  it('documentNo tam 50 karakter geçer — sınır değeri', () => {
    const r = giderSchema.safeParse({ ...valid, documentNo: 'a'.repeat(50) });
    expect(r.success).toBe(true);
  });

  it('eksik alan (documentNo yok) reddedilir', () => {
    const r = giderSchema.safeParse({
      description: valid.description,
      amount: valid.amount,
      kalem: valid.kalem,
      expenseDate: valid.expenseDate,
      documentType: valid.documentType,
    });
    expect(r.success).toBe(false);
  });
});

describe('@shared/finance — INCOME_CATEGORY_SLUGS/INCOME_CATEGORIES (K-A1)', () => {
  it('TAM 9 kategori — aidat BU LİSTEDE YOK (K-A1 AYNEN)', () => {
    // G99: gelir yazma listesi 4'ten 9 gruba çıktı (Koşu A kalem kataloğu); sayı iddiaları yeni değere çekildi.
    expect(INCOME_CATEGORY_SLUGS.length).toBe(9);
    expect(INCOME_CATEGORIES.length).toBe(9);
    expect(INCOME_CATEGORY_SLUGS).not.toContain('aidat');
    // G99: kira geliri OAB md. 15/b'ye göre meşru, aidat dışı bir gelir kalemidir ve 'kira-geliri' grubundadır; çıplak 'kira' slug'ı hâlâ yoktur.
    expect(INCOME_CATEGORY_SLUGS).not.toContain('kira');
    // G99: geriye uyumluluk — eski üç grup (slug + etiket) aynı sırada başta kalır.
    expect(INCOME_CATEGORIES.slice(0, 3)).toEqual([
      { slug: 'bagis', etiket: 'Bağış' },
      { slug: 'kermes-oab', etiket: 'Kermes/OAB' },
      { slug: 'etkinlik', etiket: 'Etkinlik' },
    ]);
    // G99: 'diger' genişlemeden sonra da dizinin SON elemanıdır (slug ve etiketi aynı).
    expect(INCOME_CATEGORIES.at(-1)).toEqual({ slug: 'diger', etiket: 'Diğer' });
    // G99: yeni beş grup eski üç ile 'diger' arasına bu sırayla girer.
    expect(INCOME_CATEGORY_SLUGS.slice(3, 8)).toEqual([
      'meb-destek',
      'kira-geliri',
      'sponsorluk',
      'finansal-gelir',
      'tazminat-iade-satis',
    ]);
  });

  it('kategori sırası + etiketler', () => {
    // G99: 9 elemanlı AÇIK liste gerçek diziyle birebir (kaynak dizilerden türetilmez); eski dört etiket aynen, yeni beş etiket eklendi.
    expect(INCOME_CATEGORIES).toEqual([
      { slug: 'bagis', etiket: 'Bağış' },
      { slug: 'kermes-oab', etiket: 'Kermes/OAB' },
      { slug: 'etkinlik', etiket: 'Etkinlik' },
      { slug: 'meb-destek', etiket: 'MEB Eğitim-Öğretim Desteği' },
      { slug: 'kira-geliri', etiket: 'Kira Geliri' },
      { slug: 'sponsorluk', etiket: 'Sponsorluk' },
      { slug: 'finansal-gelir', etiket: 'Finansal Gelir' },
      { slug: 'tazminat-iade-satis', etiket: 'Tazminat/İade/Satış' },
      { slug: 'diger', etiket: 'Diğer' },
    ]);
  });

  it('slug listesi tekrarsız', () => {
    expect(new Set(INCOME_CATEGORY_SLUGS).size).toBe(INCOME_CATEGORY_SLUGS.length);
  });
});

describe('@shared/finance — GELIR_DAGILIM_SLUGS/GELIR_DAGILIM_KATEGORILERI (okuma listesi, K-A1)', () => {
  it('TAM 10 kategori — 9 yazılabilir + türetilmiş "aidat"', () => {
    // G99: okuma listesi 5'ten 10'a çıktı (9 yazılabilir grup + türetilmiş 'aidat'); sayı iddiaları yeni değere çekildi.
    expect(GELIR_DAGILIM_SLUGS.length).toBe(10);
    expect(GELIR_DAGILIM_KATEGORILERI.length).toBe(10);
    expect(GELIR_DAGILIM_SLUGS).toContain('aidat');
    // G99: geriye uyumluluk — eski üç grup başta aynı sırada; 'diger' sondan ikinci, türetilmiş 'aidat' dizinin SON elemanı.
    expect(GELIR_DAGILIM_SLUGS.slice(0, 3)).toEqual(['bagis', 'kermes-oab', 'etkinlik']);
    expect(GELIR_DAGILIM_SLUGS.at(-2)).toBe('diger');
    expect(GELIR_DAGILIM_KATEGORILERI.at(-1)).toEqual({ slug: 'aidat', etiket: 'Aidat (otomatik)' });
  });

  it('"aidat" etiketi "Aidat (otomatik)" — türetilmiş olduğu görsel açık', () => {
    const satir = GELIR_DAGILIM_KATEGORILERI.find((k) => k.slug === 'aidat');
    expect(satir?.etiket).toBe('Aidat (otomatik)');
  });

  it('9 yazılabilir kategorinin etiketleri INCOME_CATEGORIES İLE BİREBİR AYNI', () => {
    for (const { slug, etiket } of INCOME_CATEGORIES) {
      const satir = GELIR_DAGILIM_KATEGORILERI.find((k) => k.slug === slug);
      expect(satir?.etiket).toBe(etiket);
    }
  });
});

describe('@shared/finance — DOCUMENT_TYPE_SLUGS/DOCUMENT_TYPES', () => {
  it('TAM 3 belge türü — fatura/makbuz/dekont', () => {
    expect(DOCUMENT_TYPE_SLUGS.length).toBe(3);
    expect(DOCUMENT_TYPES).toEqual([
      { slug: 'fatura', etiket: 'Fatura' },
      { slug: 'makbuz', etiket: 'Makbuz' },
      { slug: 'dekont', etiket: 'Dekont' },
    ]);
  });
});

describe('@shared/finance — gelirSchema (SQL kapısıyla AYNI 6 sınır)', () => {
  const valid = {
    description: 'Bahar şenliği bağışları',
    amount: 4500,
    kalem: 'nakdi-bagis',
    incomeDate: '2026-04-10',
    documentType: 'makbuz' as const,
    documentNo: 'G-2026-00007',
  };

  it('geçerli girdi geçer', () => {
    const r = gelirSchema.safeParse(valid);
    expect(r.success).toBe(true);
  });

  it('boş description reddedilir ("Açıklama gerekli")', () => {
    const r = gelirSchema.safeParse({ ...valid, description: '   ' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Açıklama gerekli')).toBe(true);
  });

  it('description 201 karakter reddedilir', () => {
    const r = gelirSchema.safeParse({ ...valid, description: 'a'.repeat(201) });
    expect(r.success).toBe(false);
  });

  it('amount 0 reddedilir ("Tutar sıfırdan büyük olmalı")', () => {
    const r = gelirSchema.safeParse({ ...valid, amount: 0 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Tutar sıfırdan büyük olmalı')).toBe(true);
  });

  it('amount 999999.99 geçer — sınır değeri', () => {
    const r = gelirSchema.safeParse({ ...valid, amount: 999999.99 });
    expect(r.success).toBe(true);
  });

  it('amount 1000000 reddedilir', () => {
    const r = gelirSchema.safeParse({ ...valid, amount: 1_000_000 });
    expect(r.success).toBe(false);
  });

  // G114 T1 — giderSchema'nın gelir ikizi: Türkçe tutar yazımı şemada ayrıştırılır.
  it("amount '1.250,50' (Türkçe binlik + ondalık) 1250.5 okunur", () => {
    const r = gelirSchema.safeParse({ ...valid, amount: '1.250,50' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.amount).toBe(1250.5);
  });

  it("amount 'abc' Türkçe TUTAR_HATA mesajıyla reddedilir", () => {
    const r = gelirSchema.safeParse({ ...valid, amount: 'abc' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe(TUTAR_HATA);
  });

  // K-A1 "aidat yazılamaz" kuralı artık katalogda ve RPC'de yaşar (K-G99-5: finance_items'ta aidat
  // kalemi yok, save_income grubu kalemden türetir); şema yalnız kalem DESENİNİ ölçer.
  it('desen dışı kalem reddedilir ("Kalem seçin")', () => {
    for (const kalem of ['AİDAT', 'ab', 'a b', 'a'.repeat(41), '']) {
      const r = gelirSchema.safeParse({ ...valid, kalem });
      expect(r.success).toBe(false);
      if (!r.success) expect(r.error.issues.some((i) => i.message === 'Kalem seçin')).toBe(true);
    }
  });

  it("FINANCE_ITEM_SLUG_PATTERN'e uyan kalem geçer (3 ve 40 karakter sınırı, rakam ve tire)", () => {
    for (const kalem of ['abc', 'a'.repeat(40), 'ozel-12', 'nakdi-bagis']) {
      expect(FINANCE_ITEM_SLUG_PATTERN.test(kalem)).toBe(true);
      expect(gelirSchema.safeParse({ ...valid, kalem }).success).toBe(true);
    }
  });

  it('eksik alan (kalem yok) reddedilir', () => {
    // YALNIZ kalem eksik; diğer tüm alanlar geçerli (gider ikiziyle AYNI kalıp).
    const r = gelirSchema.safeParse({
      description: valid.description,
      amount: valid.amount,
      incomeDate: valid.incomeDate,
      documentType: valid.documentType,
      documentNo: valid.documentNo,
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.path[0] === 'kalem')).toBe(true);
  });

  it('geçersiz tarih (30 Şubat) reddedilir', () => {
    const r = gelirSchema.safeParse({ ...valid, incomeDate: '2026-02-30' });
    expect(r.success).toBe(false);
  });

  it('geçersiz documentType reddedilir', () => {
    const r = gelirSchema.safeParse({ ...valid, documentType: 'senet' });
    expect(r.success).toBe(false);
  });

  it('her 3 belge türü tek tek geçerli kabul edilir', () => {
    for (const { slug } of DOCUMENT_TYPES) {
      const r = gelirSchema.safeParse({ ...valid, documentType: slug });
      expect(r.success).toBe(true);
    }
  });

  it('boş documentNo reddedilir ("Belge numarası gerekli")', () => {
    const r = gelirSchema.safeParse({ ...valid, documentNo: '   ' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Belge numarası gerekli')).toBe(true);
  });

  it('documentNo 51 karakter reddedilir', () => {
    const r = gelirSchema.safeParse({ ...valid, documentNo: 'a'.repeat(51) });
    expect(r.success).toBe(false);
  });

  it('documentNo tam 50 karakter geçer — sınır değeri', () => {
    const r = gelirSchema.safeParse({ ...valid, documentNo: 'a'.repeat(50) });
    expect(r.success).toBe(true);
  });
});
