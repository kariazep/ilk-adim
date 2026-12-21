// apps/web/tests/features/fees-disa-aktarim.test.ts
// G109 T6 — /fees "Dışa aktar" tanımı (features/fees/disa-aktarim.ts): sütunlar, süzgeç özeti,
// PDF özeti ve tembel sayfalı satır kaynağı. Saf TS; node ortamında koşar (jest-dom eşleştiricisi
// yok, yalnız toEqual / toBe / toHaveBeenNthCalledWith).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FEE_STATUS_LABEL } from '@shared/fees';

vi.mock('../../src/features/fees/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/fees/api')>()),
  fetchInvoicesPage: vi.fn(),
}));

import {
  fetchInvoicesPage,
  invoiceKalan,
  type InvoiceCursor,
  type InvoiceFilters,
  type InvoiceRow,
} from '../../src/features/fees/api';
import { FEES_METIN } from '../../src/features/fees/messages';
import { parayiBicimle } from '../../src/lib/disa-aktarim';
import {
  aidatFiltreOzeti,
  aidatKolonlari,
  aidatOzeti,
  aidatTanimiOlustur,
  type AidatTanimArgs,
} from '../../src/features/fees/disa-aktarim';

const K = FEES_METIN.disaAktar.kolonlar;
const KAMPUSSUZ_BASLIKLAR = [K.ogrenci, K.sinif, K.plan, K.vadeTarihi, K.tutar, K.odenen, K.kalan, K.durum, K.not];
const KAMPUSSUZ_TIPLER = ['metin', 'metin', 'metin', 'tarih', 'para', 'para', 'para', 'metin', 'metin'];
const BOS_FILTRE: InvoiceFilters = { status: null, classId: null, month: null };

function fatura(ek: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id: 'inv-1',
    childId: 'child-1',
    childFirstName: 'Elif',
    childLastName: 'Demir',
    classId: 'class-1',
    feePlanName: 'Tam Gün',
    dueDate: '2026-10-01',
    amount: 5000,
    paidTotal: 1500.5,
    status: 'partial',
    note: 'Eylül farkı',
    locationId: 'loc-1',
    ...ek,
  };
}

function tanimArgs(ek: Partial<AidatTanimArgs> = {}): AidatTanimArgs {
  return {
    orgId: 'org-1',
    okulAdi: 'Yıldız Anaokulu',
    logoUrl: null,
    filters: BOS_FILTRE,
    locationId: undefined,
    kampusEtiketi: undefined,
    kampusGorunur: false,
    kampusAdi: () => '',
    sinifAdi: () => null,
    ayEtiketi: () => null,
    ...ek,
  };
}

beforeEach(() => {
  vi.mocked(fetchInvoicesPage).mockReset();
});

describe('aidatKolonlari', () => {
  it('kampüs görünürken 10 sütun, kapalıyken ilk 9 sütun; tipler tarih / para / metin', () => {
    const acik = aidatKolonlari({ kampusGorunur: true, kampusAdi: () => 'Merkez', sinifAdi: () => null });
    const kapali = aidatKolonlari({ kampusGorunur: false, kampusAdi: () => 'Merkez', sinifAdi: () => null });

    expect(acik.map((k) => k.baslik)).toEqual([...KAMPUSSUZ_BASLIKLAR, K.kampus]);
    expect(kapali.map((k) => k.baslik)).toEqual(KAMPUSSUZ_BASLIKLAR);
    expect(kapali.map((k) => k.tip)).toEqual(KAMPUSSUZ_TIPLER);
    expect(acik.map((k) => k.tip)).toEqual([...KAMPUSSUZ_TIPLER, 'metin']);
  });

  it('bir fatura satırı için sütun değerleri: ad soyad, sınıf adı, plan, vade, tutarlar, kalan, durum, not, kampüs', () => {
    const satir = fatura();
    const kolonlar = aidatKolonlari({
      kampusGorunur: true,
      kampusAdi: (id) => (id === 'loc-1' ? 'Merkez' : ''),
      sinifAdi: (id) => (id === 'class-1' ? 'Papatya' : null),
    });
    const degerler = kolonlar.map((k) => k.deger(satir));

    expect(degerler).toEqual([
      'Elif Demir',
      'Papatya',
      'Tam Gün',
      new Date('2026-10-01'),
      5000,
      1500.5,
      invoiceKalan(satir),
      FEE_STATUS_LABEL[satir.status],
      'Eylül farkı',
      'Merkez',
    ]);
    expect(invoiceKalan(satir)).toBe(3499.5);
  });

  it('çözülemeyen sınıf "Sınıf yok", planı olmayan "—", notu olmayan boş metin olur', () => {
    const satir = fatura({ classId: null, feePlanName: null, note: null, locationId: undefined });
    const kolonlar = aidatKolonlari({ kampusGorunur: true, kampusAdi: () => '', sinifAdi: () => null });
    const [, sinif, plan, , , , , , not, kampus] = kolonlar.map((k) => k.deger(satir));

    expect(sinif).toBe(FEES_METIN.disaAktar.sinifYok);
    expect(sinif).toBe('Sınıf yok');
    expect(plan).toBe(FEES_METIN.disaAktar.planYok);
    expect(plan).toBe('—');
    expect(not).toBe('');
    expect(kampus).toBe('');
  });
});

describe('aidatFiltreOzeti', () => {
  it('hiçbir süzgeç ve kampüs etiketi yokken null döner', () => {
    expect(
      aidatFiltreOzeti({
        filters: BOS_FILTRE,
        sinifAdi: () => 'Papatya',
        ayEtiketi: () => 'Eki 2026',
        kampusEtiketi: undefined,
      }),
    ).toBeNull();
  });

  it('durum + sınıf + ay seçiliyken parçalar " · " ile birebir birleşir', () => {
    expect(
      aidatFiltreOzeti({
        filters: { status: 'overdue', classId: 'class-1', month: '2026-10' },
        sinifAdi: () => 'Papatya',
        ayEtiketi: () => 'Eki 2026',
        kampusEtiketi: undefined,
      }),
    ).toBe('Durum: Gecikmiş · Sınıf: Papatya · Ay: Eki 2026');
  });

  it('kampüs etiketi sona eklenir; çözülemeyen sınıf adı ve ay parçası atlanır, ham id basılmaz', () => {
    const ozet = aidatFiltreOzeti({
      filters: { status: 'overdue', classId: 'class-gizli-id', month: '2026-10' },
      sinifAdi: () => null,
      ayEtiketi: () => null,
      kampusEtiketi: 'Merkez',
    });

    expect(ozet).toBe('Durum: Gecikmiş · Kampüs: Merkez');
    expect(ozet).not.toContain('class-gizli-id');
  });
});

describe('aidatOzeti', () => {
  it('iptal olmayan satırların tutar / ödenen / kalan toplamlarını parayiBicimle ile üç satırda verir', () => {
    const satirlar = [
      fatura({ id: 'a', amount: 5000, paidTotal: 0 }),
      fatura({ id: 'b', amount: 3000, paidTotal: 1000 }),
      fatura({ id: 'c', amount: 2000, paidTotal: 0 }),
    ];

    expect(aidatOzeti(satirlar)).toEqual([
      { etiket: FEES_METIN.disaAktar.ozet.toplam, deger: parayiBicimle(10000) },
      { etiket: FEES_METIN.disaAktar.ozet.odenen, deger: parayiBicimle(1000) },
      { etiket: FEES_METIN.disaAktar.ozet.kalan, deger: parayiBicimle(9000) },
    ]);
  });

  it('iptal edilmiş fatura özete girmez (K-G109-8): Toplam / Ödenen / Kalan iptal olmayanlardan', () => {
    const a = fatura({ id: 'a', amount: 5000, paidTotal: 0 });
    const b = fatura({ id: 'b', amount: 3000, paidTotal: 1000 });
    const iptal = fatura({ id: 'c', amount: 1000, paidTotal: 0, status: 'cancelled' });
    const beklenen = [
      { etiket: FEES_METIN.disaAktar.ozet.toplam, deger: parayiBicimle(8000) },
      { etiket: FEES_METIN.disaAktar.ozet.odenen, deger: parayiBicimle(1000) },
      { etiket: FEES_METIN.disaAktar.ozet.kalan, deger: parayiBicimle(7000) },
    ];

    expect(aidatOzeti([a, b, iptal])).toEqual(beklenen);
    // İptal satırında ödeme kaydı kalmış olsa bile üç toplamın hiçbirine girmez (Ödenen yine 1000).
    expect(aidatOzeti([a, b, { ...iptal, paidTotal: 400 }])).toEqual(beklenen);
  });

  it('toplam iki ondalıklı para biçimiyle yazılır: 0,1 + 0,2 → 0,30 ₺', () => {
    const [toplam] = aidatOzeti([fatura({ id: 'a', amount: 0.1, paidTotal: 0 }), fatura({ id: 'b', amount: 0.2, paidTotal: 0 })]);

    expect(toplam.deger).toBe(parayiBicimle(0.3));
  });

  it('PDF özeti etiketleri iptal faturaların hariç tutulduğunu söyler; ödeme paneli özeti ve tablo başlıkları değişmez (K-G109-16)', () => {
    const etiketler = aidatOzeti([fatura({ id: 'a' }), fatura({ id: 'b', status: 'cancelled' })]).map((s) => s.etiket);

    expect(etiketler).toEqual(['Toplam tutar (iptal hariç)', 'Ödenen (iptal hariç)', 'Kalan (iptal hariç)']);
    // Ödeme panelinin özeti (payment-sheet.tsx) ve tablo / CSV / Excel sütun başlıkları aynen kalır.
    expect(FEES_METIN.faturalar.ozet).toEqual({ toplam: 'Toplam', odenen: 'Ödenen', kalan: 'Kalan' });
    expect([K.tutar, K.odenen, K.kalan]).toEqual(['Tutar', 'Ödenen', 'Kalan']);
  });
});

describe('aidatTanimiOlustur', () => {
  it('rapor adı, dosya adı, okul bilgileri, süzgeç özeti, sütunlar ve özet işlevi tanıma yazılır', () => {
    const tanim = aidatTanimiOlustur(
      tanimArgs({
        filters: { status: 'overdue', classId: null, month: null },
        kampusEtiketi: 'Merkez',
        kampusGorunur: true,
        kampusAdi: () => 'Merkez',
      }),
    );

    expect(tanim.dosyaAdiGovdesi).toBe('aidat-listesi');
    expect(tanim.belgeAdi).toBe('Aidat Listesi');
    expect(tanim.okulAdi).toBe('Yıldız Anaokulu');
    expect(tanim.logoUrl).toBeNull();
    expect(tanim.kampusEtiketi).toBe('Merkez');
    expect(tanim.filtreOzeti).toBe('Durum: Gecikmiş · Kampüs: Merkez');
    expect(tanim.kolonlar).toHaveLength(10);
    expect(tanim.ozetOlustur).toBe(aidatOzeti);
  });

  it('satirlariGetir fetchInvoicesPage\'i imleç zinciriyle sonuna kadar çağırır ve satırları birleştirir', async () => {
    const f1 = fatura({ id: 'inv-1' });
    const f2 = fatura({ id: 'inv-2' });
    const imlec: InvoiceCursor = { dueDate: '2026-10-01', id: 'inv-1' };
    vi.mocked(fetchInvoicesPage)
      .mockResolvedValueOnce({ rows: [f1], nextCursor: imlec })
      .mockResolvedValueOnce({ rows: [f2], nextCursor: null });
    const filters: InvoiceFilters = { status: 'overdue', classId: 'class-1', month: null };
    const tanim = aidatTanimiOlustur(tanimArgs({ filters, locationId: 'loc-1' }));

    const sonuc = await tanim.satirlariGetir();

    expect(fetchInvoicesPage).toHaveBeenCalledTimes(2);
    expect(fetchInvoicesPage).toHaveBeenNthCalledWith(1, 'org-1', filters, null, 'loc-1');
    expect(fetchInvoicesPage).toHaveBeenNthCalledWith(2, 'org-1', filters, imlec, 'loc-1');
    expect(sonuc).toEqual({ satirlar: [f1, f2], kirpildi: false });
  });

  it('tanım kurulurken hiçbir sayfa okunmaz (tembel)', async () => {
    vi.mocked(fetchInvoicesPage).mockResolvedValueOnce({ rows: [fatura()], nextCursor: null });
    const tanim = aidatTanimiOlustur(tanimArgs());

    expect(fetchInvoicesPage).not.toHaveBeenCalled();

    await tanim.satirlariGetir();

    expect(fetchInvoicesPage).toHaveBeenCalledWith('org-1', BOS_FILTRE, null, undefined);
  });
});
