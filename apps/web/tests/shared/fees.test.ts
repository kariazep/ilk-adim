import { describe, it, expect } from 'vitest';
import {
  FEE_PERIODS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
  FEE_STATUSES,
  FEE_ADJUSTMENT_TURLERI,
  FEE_ADJUSTMENT_HESAP,
  FEE_ADJUSTMENT_TUR_LABEL,
  INVOICE_ITEM_TURLERI,
  INVOICE_ITEM_TUR_LABEL,
  feePlanSchema,
  feeAdjustmentSchema,
  invoiceItemsSchema,
  generateInvoicesSchema,
  paymentSchema,
  formatTutar,
  kalemToplam,
  ortukKalemler,
} from '@shared/fees';
import { SAYI_HATA, TUTAR_HATA } from '@shared/sayi';

// ui/fee-status-badge.tsx'in FeeStatus'u BİLEREK import edilmedi (Global Kısıtlar:
// @shared bir feature'a bağımlı olamaz) — kendi değer listesi burada elle
// kopyalanır ve FEE_STATUSES'un onu KAPSADIĞI (superset) kilitlenir. Badge şu an
// 'cancelled'ı görselleştirmiyor (bkz. ui/fee-status-badge.tsx yorumu — Görev 13'e
// devredildi); bu yüzden tam küme eşitliği değil, içerme (subset) doğrulanır.
const UI_FEE_STATUS_VALUES = ['paid', 'overdue', 'pending', 'partial'];

const validFeePlan = {
  name: 'Aylık Aidat',
  amount: 1500,
  period: 'monthly' as const,
  academicYear: null,
  isActive: true,
};

const validChildId1 = '123e4567-e89b-12d3-a456-426614174000';
const validChildId2 = '223e4567-e89b-12d3-a456-426614174001';
const validFeePlanId = '323e4567-e89b-12d3-a456-426614174002';
const validInvoiceId = '423e4567-e89b-12d3-a456-426614174003';

function toDateInputValue(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

function addYearsAndDays(years: number, days: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

const validGenerateInvoices = {
  feePlanId: validFeePlanId,
  dueDate: addDays(0),
  childIds: [validChildId1],
};

const validPayment = {
  invoiceId: validInvoiceId,
  amount: 500,
  paidAt: addDays(0),
  method: 'cash' as const,
  note: null,
};

describe('@shared/fees — sabit kümeler', () => {
  it('FEE_PERIODS fee_plans.period CHECK kısıtındaki tam kümeyi içerir', () => {
    expect(FEE_PERIODS).toEqual(['monthly', 'term', 'yearly']);
  });

  it('PAYMENT_METHODS payments.method CHECK kısıtındaki tam kümeyi içerir', () => {
    expect(PAYMENT_METHODS).toEqual(['cash', 'transfer', 'card']);
  });

  it('FEE_STATUSES invoices.status CHECK kısıtındaki tam kümeyi içerir', () => {
    expect(FEE_STATUSES).toEqual(['pending', 'partial', 'paid', 'overdue', 'cancelled']);
  });

  it('ui/fee-status-badge.tsx FeeStatus değerlerinin tamamını kapsar', () => {
    for (const value of UI_FEE_STATUS_VALUES) {
      expect(FEE_STATUSES).toContain(value);
    }
  });
});

describe('@shared/fees — feePlanSchema', () => {
  it('geçerli plan kabul edilir', () => {
    const r = feePlanSchema.safeParse(validFeePlan);
    expect(r.success).toBe(true);
  });

  it('boş ad Türkçe mesajla düşer', () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, name: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Plan adı gerekli');
  });

  it('yalnız boşluktan oluşan ad (trim sonrası boş) Türkçe mesajla düşer', () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, name: '   ' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Plan adı gerekli');
  });

  it('ad tam 80 karakter olduğunda geçer', () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, name: 'a'.repeat(80) });
    expect(r.success).toBe(true);
  });

  it('ad 81 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, name: 'a'.repeat(81) });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Plan adı en fazla 80 karakter olabilir');
    }
  });

  it('tutar 0 olduğunda Türkçe mesajla düşer', () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, amount: 0 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Tutar sıfırdan büyük olmalı');
  });

  it('tutar negatif olduğunda Türkçe mesajla düşer', () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, amount: -5 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Tutar sıfırdan büyük olmalı');
  });

  it('tutar tam 1.000.000 olduğunda geçer', () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, amount: 1_000_000 });
    expect(r.success).toBe(true);
  });

  it('tutar 1.000.000 üzeri olduğunda Türkçe mesajla düşer', () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, amount: 1_000_001 });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Tutar en fazla 1.000.000 olabilir');
    }
  });

  it('tutar string girildiğinde sayıya çevrilir (PostgREST numeric→string uyumu)', () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, amount: '2500' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.amount).toBe(2500);
  });

  it("tutar Türkçe yazımla ('1.250,50') 1250.5 okunur", () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, amount: '1.250,50' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.amount).toBe(1250.5);
  });

  it("period 'weekly' gibi geçersiz bir değer Türkçe mesajla düşer", () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, period: 'weekly' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir dönem seçin');
  });

  it.each(['monthly', 'term', 'yearly'] as const)("period '%s' geçerlidir", (period) => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, period });
    expect(r.success).toBe(true);
  });

  it('academicYear null olduğunda geçer', () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, academicYear: null });
    expect(r.success).toBe(true);
  });

  it('academicYear dolu string olduğunda geçer', () => {
    const r = feePlanSchema.safeParse({ ...validFeePlan, academicYear: '2026-2027' });
    expect(r.success).toBe(true);
  });

  it('isActive eksik olduğunda düşer', () => {
    const withoutIsActive = {
      name: validFeePlan.name,
      amount: validFeePlan.amount,
      period: validFeePlan.period,
      academicYear: validFeePlan.academicYear,
    };
    const r = feePlanSchema.safeParse(withoutIsActive);
    expect(r.success).toBe(false);
  });
});

describe('@shared/fees — generateInvoicesSchema', () => {
  it('geçerli tek çocuklu istek kabul edilir', () => {
    const r = generateInvoicesSchema.safeParse(validGenerateInvoices);
    expect(r.success).toBe(true);
  });

  it('geçersiz feePlanId (uuid değil) düşer', () => {
    const r = generateInvoicesSchema.safeParse({ ...validGenerateInvoices, feePlanId: 'gecersiz' });
    expect(r.success).toBe(false);
  });

  it('geçersiz takvim tarihi (ör. 30 Şubat) Türkçe mesajla düşer', () => {
    const r = generateInvoicesSchema.safeParse({ ...validGenerateInvoices, dueDate: '2026-02-30' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir tarih girin');
  });

  it('dueDate biçimi yanlışsa (ör. gg-aa-yyyy) Türkçe mesajla düşer', () => {
    const r = generateInvoicesSchema.safeParse({ ...validGenerateInvoices, dueDate: '30-07-2026' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir tarih girin');
  });

  it('geçmiş bir dueDate kabul edilir (dönem başı gecikmiş üretim meşru)', () => {
    const r = generateInvoicesSchema.safeParse({ ...validGenerateInvoices, dueDate: '2020-01-01' });
    expect(r.success).toBe(true);
  });

  it('tam bugün+2 yıl dueDate kabul edilir (DB `>` kullanıyor, eşitlik geçer)', () => {
    const r = generateInvoicesSchema.safeParse({
      ...validGenerateInvoices,
      dueDate: addYearsAndDays(2, 0),
    });
    expect(r.success).toBe(true);
  });

  it('bugün+2 yıl+1 gün dueDate Türkçe mesajla düşer (DB üst sınırının dışında)', () => {
    const r = generateInvoicesSchema.safeParse({
      ...validGenerateInvoices,
      dueDate: addYearsAndDays(2, 1),
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Vade tarihi iki yıldan ileri olamaz');
    }
  });

  it('boş childIds listesi Türkçe mesajla düşer', () => {
    const r = generateInvoicesSchema.safeParse({ ...validGenerateInvoices, childIds: [] });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En az bir öğrenci seçilmeli');
  });

  it('mükerrer childId Türkçe mesajla düşer', () => {
    const r = generateInvoicesSchema.safeParse({
      ...validGenerateInvoices,
      childIds: [validChildId1, validChildId1],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.path).toEqual(['childIds']);
      expect(r.error.issues[0]?.message).toBe('Aynı öğrenci birden fazla kez seçilemez');
    }
  });

  it('farklı iki childId kabul edilir', () => {
    const r = generateInvoicesSchema.safeParse({
      ...validGenerateInvoices,
      childIds: [validChildId1, validChildId2],
    });
    expect(r.success).toBe(true);
  });
});

describe('@shared/fees — paymentSchema', () => {
  it('geçerli ödeme kabul edilir', () => {
    const r = paymentSchema.safeParse(validPayment);
    expect(r.success).toBe(true);
  });

  it('geçersiz invoiceId (uuid değil) düşer', () => {
    const r = paymentSchema.safeParse({ ...validPayment, invoiceId: 'gecersiz' });
    expect(r.success).toBe(false);
  });

  // Dalga 4 Görev 15 Fix Turu 2 (incelemeci bulgusu) — supabase/seed.sql
  // tarzı elle kurulmuş bir fatura id'si (ör. Ekim faturası) artık KABUL
  // edilir; "Tahsilat Gir" (aidat en kritik yüzeyi) demo org'da KESİN
  // kırıktı (@shared/uuid:UUID_BICIM_REGEX gerekçesi).
  it('seed.sql tarzı elle kurulmuş invoiceId (ör. Ekim faturası) artık kabul edilir', () => {
    const r = paymentSchema.safeParse({
      ...validPayment,
      invoiceId: '90000000-9999-0000-0000-000000000302',
    });
    expect(r.success).toBe(true);
  });

  it('tutar 0 olduğunda Türkçe mesajla düşer', () => {
    const r = paymentSchema.safeParse({ ...validPayment, amount: 0 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Tutar sıfırdan büyük olmalı');
  });

  // G114 T1 — formlar tutarı HAM METİN olarak geçirir; ayrıştırma şemada (tek kaynak).
  it("tutar '5.000' (Türkçe binlik noktası) 5000 okunur — sessizce 5 DEĞİL", () => {
    const r = paymentSchema.safeParse({ ...validPayment, amount: '5.000' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.amount).toBe(5000);
  });

  it("tutar '1.250,50' (binlik nokta + ondalık virgül) 1250.5 okunur", () => {
    const r = paymentSchema.safeParse({ ...validPayment, amount: '1.250,50' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.amount).toBe(1250.5);
  });

  it("tutar 'abc' Türkçe TUTAR_HATA mesajıyla düşer (İngilizce yerleşik mesaj sızmaz)", () => {
    const r = paymentSchema.safeParse({ ...validPayment, amount: 'abc' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe(TUTAR_HATA);
  });

  it('bugünün tarihi kabul edilir', () => {
    const r = paymentSchema.safeParse({ ...validPayment, paidAt: addDays(0) });
    expect(r.success).toBe(true);
  });

  it('yarın (+1 gün) tarihi kabul edilir (DB toleransıyla aynı sınır)', () => {
    const r = paymentSchema.safeParse({ ...validPayment, paidAt: addDays(1) });
    expect(r.success).toBe(true);
  });

  it('+2 gün tarih Türkçe mesajla düşer (DB toleransının dışında)', () => {
    const r = paymentSchema.safeParse({ ...validPayment, paidAt: addDays(2) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Ödeme tarihi yarından ileri olamaz');
  });

  it('geçersiz takvim tarihi (ör. 30 Şubat) Türkçe mesajla düşer', () => {
    const r = paymentSchema.safeParse({ ...validPayment, paidAt: '2026-02-30' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir tarih girin');
  });

  it("method 'iban' gibi geçersiz bir değer Türkçe mesajla düşer", () => {
    const r = paymentSchema.safeParse({ ...validPayment, method: 'iban' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir ödeme yöntemi seçin');
  });

  it.each(['cash', 'transfer', 'card'] as const)("method '%s' geçerlidir", (method) => {
    const r = paymentSchema.safeParse({ ...validPayment, method });
    expect(r.success).toBe(true);
  });

  it('note null olduğunda geçer', () => {
    const r = paymentSchema.safeParse({ ...validPayment, note: null });
    expect(r.success).toBe(true);
  });

  it('note 500 karakter olduğunda geçer', () => {
    const r = paymentSchema.safeParse({ ...validPayment, note: 'a'.repeat(500) });
    expect(r.success).toBe(true);
  });

  it('note 501 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = paymentSchema.safeParse({ ...validPayment, note: 'a'.repeat(501) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Not en fazla 500 karakter olabilir');
  });

  // Y5-6 (K-Y5-18 (a)) — "Tahsil eden" serbest metin alanı.
  it('receivedByName 120 karakter olduğunda geçer', () => {
    const r = paymentSchema.safeParse({ ...validPayment, receivedByName: 'a'.repeat(120) });
    expect(r.success).toBe(true);
  });

  it('receivedByName 121 karakter olduğunda K-Y5-18 (a) iletisiyle düşer', () => {
    const r = paymentSchema.safeParse({ ...validPayment, receivedByName: 'a'.repeat(121) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Ad en fazla 120 karakter olabilir');
  });

  it('receivedByName boş / yalnız boşluk kabul edilir; gönderilmezse null olur; değer kırpılır', () => {
    expect(paymentSchema.safeParse({ ...validPayment, receivedByName: '' }).success).toBe(true);
    expect(paymentSchema.safeParse({ ...validPayment, receivedByName: '   ' }).success).toBe(true);
    const yok = paymentSchema.safeParse(validPayment);
    expect(yok.success).toBe(true);
    if (yok.success) expect(yok.data.receivedByName).toBeNull();
    const dolu = paymentSchema.safeParse({ ...validPayment, receivedByName: '  Ayşe Yılmaz ' });
    if (dolu.success) expect(dolu.data.receivedByName).toBe('Ayşe Yılmaz');
    expect(dolu.success).toBe(true);
  });
});

describe('@shared/fees — formatTutar', () => {
  it('sayı girdisini tr-TR TRY biçiminde döner', () => {
    // Intl.NumberFormat sürüme göre ₺ ile rakam arasına NBSP koyabildiğinden tam
    // string yerine desen bazlı doğrulama (brief notu).
    expect(formatTutar(5000)).toMatch(/5\.000,00/);
    expect(formatTutar(5000)).toContain('₺');
  });

  it('string girdisini sayıya çevirip aynı biçimi döner (PostgREST numeric→string)', () => {
    expect(formatTutar('5000.00')).toMatch(/5\.000,00/);
    expect(formatTutar('5000.00')).toContain('₺');
  });

  it('ondalıklı tutarı doğru biçimlendirir', () => {
    expect(formatTutar(1234.5)).toMatch(/1\.234,50/);
  });

  it('sıfırı doğru biçimlendirir', () => {
    expect(formatTutar(0)).toMatch(/0,00/);
  });
});

// G89-A (spec K1) — çocuğa kalıcı indirim/ek kalem tanımı.
describe('@shared/fees — G89-A sabit kümeler', () => {
  it('FEE_ADJUSTMENT_TURLERI/FEE_ADJUSTMENT_HESAP save_fee_adjustment CHECK kısıtlarıyla aynı', () => {
    expect(FEE_ADJUSTMENT_TURLERI).toEqual(['indirim', 'ek_kalem']);
    expect(FEE_ADJUSTMENT_HESAP).toEqual(['yuzde', 'tutar']);
  });

  it('FEE_ADJUSTMENT_TUR_LABEL/INVOICE_ITEM_TUR_LABEL her türü kapsar, boş değil', () => {
    for (const tur of FEE_ADJUSTMENT_TURLERI) {
      expect(FEE_ADJUSTMENT_TUR_LABEL[tur].trim().length).toBeGreaterThan(0);
    }
    for (const tur of INVOICE_ITEM_TURLERI) {
      expect(INVOICE_ITEM_TUR_LABEL[tur].trim().length).toBeGreaterThan(0);
    }
  });

  it('INVOICE_ITEM_TURLERI aidat + FEE_ADJUSTMENT_TURLERI kümesini kapsar', () => {
    expect(INVOICE_ITEM_TURLERI).toEqual(['aidat', ...FEE_ADJUSTMENT_TURLERI]);
  });

  it('PAYMENT_METHOD_LABEL üç anahtar, mevcut FEES_METIN.faturalar.tahsilat.yontemSecenekleri değerleriyle AYNI', () => {
    expect(PAYMENT_METHOD_LABEL).toEqual({ cash: 'Nakit', transfer: 'Havale', card: 'Kart' });
  });
});

const validFeeAdjustment = {
  tur: 'indirim' as const,
  ad: 'Kardeş indirimi',
  hesap: 'yuzde' as const,
  deger: 10,
  academicYear: null,
  isActive: true,
  note: null,
};

describe('@shared/fees — feeAdjustmentSchema', () => {
  it('geçerli indirim (yüzde) kabul edilir', () => {
    const r = feeAdjustmentSchema.safeParse(validFeeAdjustment);
    expect(r.success).toBe(true);
  });

  it('geçerli ek kalem (tutar) kabul edilir', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, tur: 'ek_kalem', hesap: 'tutar', deger: 500 });
    expect(r.success).toBe(true);
  });

  it('boş ad Türkçe mesajla düşer', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, ad: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Ad gerekli');
  });

  it('ad 81 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, ad: 'a'.repeat(81) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Ad en fazla 80 karakter olabilir');
  });

  it('deger 0 olduğunda Türkçe mesajla düşer', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, deger: 0 });
    expect(r.success).toBe(false);
  });

  it('deger 1.000.000 üzeri olduğunda Türkçe mesajla düşer', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, deger: 1_000_001, hesap: 'tutar' });
    expect(r.success).toBe(false);
  });

  it("deger '12,5' (Türkçe ondalık virgül) 12.5 okunur", () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, deger: '12,5' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.deger).toBe(12.5);
  });

  it("deger 'abc' Türkçe SAYI_HATA mesajıyla düşer", () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, deger: 'abc' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe(SAYI_HATA);
  });

  // NEGATİF — B12 kabul ölçütü.
  it('hesap=yuzde iken deger 110 (>100) Türkçe mesajla düşer', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, hesap: 'yuzde', deger: 110 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Yüzde değeri en fazla 100 olabilir')).toBe(true);
  });

  it('hesap=yuzde iken deger tam 100 kabul edilir', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, hesap: 'yuzde', deger: 100 });
    expect(r.success).toBe(true);
  });

  it('tur=ek_kalem + hesap=yuzde Türkçe mesajla düşer (ek kalem yalnız tutar bazlı olabilir)', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, tur: 'ek_kalem', hesap: 'yuzde', deger: 10 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Ek kalem yalnız tutar bazlı olabilir')).toBe(true);
  });

  it('academicYear null olduğunda geçer', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, academicYear: null });
    expect(r.success).toBe(true);
  });

  it('academicYear "2026-2027" biçiminde geçer', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, academicYear: '2026-2027' });
    expect(r.success).toBe(true);
  });

  it('academicYear biçim-dışı ("2026") reddedilir', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, academicYear: '2026' });
    expect(r.success).toBe(false);
  });

  it('note 200 karakterde geçer, 201de düşer', () => {
    expect(feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, note: 'a'.repeat(200) }).success).toBe(true);
    expect(feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, note: 'a'.repeat(201) }).success).toBe(false);
  });

  it('note null olduğunda geçer', () => {
    const r = feeAdjustmentSchema.safeParse({ ...validFeeAdjustment, note: null });
    expect(r.success).toBe(true);
  });
});

const aidatKalemi = { tur: 'aidat' as const, ad: 'Tam Gün', tutar: 5000 };

describe('@shared/fees — invoiceItemsSchema', () => {
  it('tek aidat kalemi kabul edilir', () => {
    const r = invoiceItemsSchema.safeParse([aidatKalemi]);
    expect(r.success).toBe(true);
  });

  it('aidat + indirim + ek_kalem (3 kalem) kabul edilir', () => {
    const r = invoiceItemsSchema.safeParse([
      aidatKalemi,
      { tur: 'indirim', ad: 'Kardeş indirimi', tutar: 500 },
      { tur: 'ek_kalem', ad: 'Yemek', tutar: 300 },
    ]);
    expect(r.success).toBe(true);
  });

  it('boş dizi Türkçe mesajla düşer', () => {
    const r = invoiceItemsSchema.safeParse([]);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En az bir kalem olmalı');
  });

  // NEGATİF — B12 kabul ölçütü: 21 kalem red.
  it('21 kalem Türkçe mesajla düşer (≤20 sınırı)', () => {
    const kalemler = Array.from({ length: 21 }, (_, i) => (i === 0 ? aidatKalemi : { tur: 'ek_kalem' as const, ad: `Kalem ${i}`, tutar: 1 }));
    const r = invoiceItemsSchema.safeParse(kalemler);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'En fazla 20 kalem olabilir')).toBe(true);
  });

  it('tam 20 kalem kabul edilir (sınır dahil)', () => {
    const kalemler = Array.from({ length: 20 }, (_, i) => (i === 0 ? aidatKalemi : { tur: 'ek_kalem' as const, ad: `Kalem ${i}`, tutar: 1 }));
    const r = invoiceItemsSchema.safeParse(kalemler);
    expect(r.success).toBe(true);
  });

  // NEGATİF — B12 kabul ölçütü: aidat kalemsiz red.
  it('aidat kalemi OLMAYAN liste Türkçe mesajla düşer', () => {
    const r = invoiceItemsSchema.safeParse([{ tur: 'indirim', ad: 'Kardeş indirimi', tutar: 500 }]);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'En az bir aidat kalemi olmalı')).toBe(true);
  });

  it('tutar negatif olduğunda düşer (indirim de POZİTİF saklanır)', () => {
    const r = invoiceItemsSchema.safeParse([aidatKalemi, { tur: 'indirim', ad: 'X', tutar: -1 }]);
    expect(r.success).toBe(false);
  });

  it('tutar tam 0 kabul edilir (ör. serbest bırakılan bir ek kalem)', () => {
    const r = invoiceItemsSchema.safeParse([{ ...aidatKalemi, tutar: 0 }]);
    expect(r.success).toBe(true);
  });

  it("kalem tutarı '5.000' (Türkçe binlik noktası) 5000 okunur", () => {
    const r = invoiceItemsSchema.safeParse([{ ...aidatKalemi, tutar: '5.000' }]);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data[0]?.tutar).toBe(5000);
  });

  // T2 sözleşmesi (fatura kalemleri diyaloğu bu yola dayanır): boş/geçersiz tutar
  // sessizce 0 OLMAZ — kalem indeksi + 'tutar' yoluyla invalid_type ve TUTAR_HATA verir.
  it.each(['', 'abc'])("kalem tutarı %o → invalid_type, yol [indeks, 'tutar'], mesaj TUTAR_HATA", (tutar) => {
    const r = invoiceItemsSchema.safeParse([aidatKalemi, { tur: 'ek_kalem', ad: 'Yemek', tutar }]);
    expect(r.success).toBe(false);
    if (!r.success) {
      const sorun = r.error.issues[0];
      expect(sorun?.code).toBe('invalid_type');
      expect(sorun?.path).toEqual([1, 'tutar']);
      expect(sorun?.message).toBe(TUTAR_HATA);
    }
  });
});

describe('@shared/fees — kalemToplam', () => {
  it('aidat + ek_kalem toplanır, indirim çıkarılır', () => {
    expect(
      kalemToplam([
        { tur: 'aidat', tutar: 5000 },
        { tur: 'ek_kalem', tutar: 500 },
        { tur: 'indirim', tutar: 300 },
      ]),
    ).toBe(5200);
  });

  it('kuruşa (2 ondalık) yuvarlar', () => {
    expect(kalemToplam([{ tur: 'aidat', tutar: 1000.005 }])).toBeCloseTo(1000.01, 2);
  });

  it('boş kalem listesi 0 döner', () => {
    expect(kalemToplam([])).toBe(0);
  });

  // NEGATİF — B12 kabul ölçütü: YÜZDE HESABI YAPMAZ, yalnız tutar toplar/çıkarır.
  it('YÜZDE HESABI YAPMAZ — {tur:"indirim",tutar:10} girdisi TAM 10 düşer, taban %10u DEĞİL', () => {
    // "yüzde" hesabı (taban × deger/100) SQL/RPC tarafında zaten TUTARA
    // çevrilmiş olarak gelir (spec K3) — kalemToplam bunu BİLMEZ, yalnız
    // sayısal tutarı toplar. Taban 5000 olsa bile burada hiç görünmez.
    expect(
      kalemToplam([
        { tur: 'aidat', tutar: 5000 },
        { tur: 'indirim', tutar: 10 },
      ]),
    ).toBe(4990);
  });
});

describe('@shared/fees — ortukKalemler', () => {
  it('plan adı VARSA tek aidat kalemi o adı taşır', () => {
    expect(ortukKalemler('Tam Gün', 5000)).toEqual([{ sira: 1, tur: 'aidat', ad: 'Tam Gün', tutar: 5000 }]);
  });

  it('plan adı YOKSA (null) INVOICE_ITEM_TUR_LABEL.aidat yedek adı kullanılır', () => {
    expect(ortukKalemler(null, 3000)).toEqual([{ sira: 1, tur: 'aidat', ad: INVOICE_ITEM_TUR_LABEL.aidat, tutar: 3000 }]);
  });
});

describe('@shared/fees — generateInvoicesSchema.dryRun', () => {
  // Düzeltme Turu 1 bulgusu — `.default(false)` DEĞİL `.optional()`: alan
  // ham veride yoksa çıktı nesnesinde de HİÇ YER ALMAZ (`false` YAZILMAZ).
  // Aksi (`.default(false)`) kapsam dışı `generate-invoices-dialog.tsx`teki
  // zodResolver çıktısına 4. bir `dryRun: false` anahtarı ekleyip
  // `tests/routes/fees-index.test.tsx`'in TAM-OBJE payload bekçisini
  // kırıyordu (SQL zaten `coalesce(...,false)` uyguladığı için istemci
  // tarafında ikinci bir varsayılana GEREK YOK).
  it('dryRun verilmezse zod parse sonrası anahtar tanımsız (undefined) kalır — false YAZILMAZ', () => {
    const r = generateInvoicesSchema.safeParse(validGenerateInvoices);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.dryRun).toBeUndefined();
      expect(Object.prototype.hasOwnProperty.call(r.data, 'dryRun')).toBe(false);
    }
  });

  it('dryRun: true açıkça verilirse korunur', () => {
    const r = generateInvoicesSchema.safeParse({ ...validGenerateInvoices, dryRun: true });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.dryRun).toBe(true);
  });

  it('mevcut hata metinleri (childIds/dueDate/feePlanId) DEĞİŞMEDİ', () => {
    const r = generateInvoicesSchema.safeParse({ ...validGenerateInvoices, childIds: [] });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En az bir öğrenci seçilmeli');
  });
});
