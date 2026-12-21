// apps/web/tests/features/finance-disa-aktarim.test.ts
// G109 T17 — Gelir-Gider defterinin "Dışa aktar" tanımı (features/finance/disa-aktarim.ts):
// gelir ve gider kümesinin tek tabloda birleşimi (tarih artan, aynı günde gelir önce), 12
// sütun (Tür + mevcut 11 defter sütunu; Tutar para tipinde), gelir / gider / net özeti ve
// Excel öğesinin mevcut iki sayfalı defteri (finansDefteriIndir) TAM dokuz alanla (süzgeç özeti
// dahil) çağırması.
// Tutar başlığı menü tablosunda (CSV + PDF) ₺ işaretsizdir (Koşu E T17b): işareti para
// biçimli hücre taşır; Excel defterinin kendi başlığı (excel.kolonlar.tutar) değişmez.
// Saf `.test.ts` olduğundan `node` ortamında koşar (jsdom ve jest-dom eşleştiricileri yok).
// Yalnız finansDefteriIndir taklit edilir; satır çözümü (defterSatirlari) ve sütunlar
// (defterKolonlari) GERÇEKTİR.
// K-G109-10 — süzgeç özeti: tanım, dönem özetinin ardına DOLU gelir ve gider defter süzgeçlerini
// yazar (`defterFiltreOzeti`); ham süzgeç durumları Excel çağrısına sızmaz, Excel defterine
// dönemsiz süzgeç özeti (`defterSuzgecOzeti`) geçer (K-G109-15).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FinanceItem } from '@shared/finance';
import type { ExpenseRow, IncomeRow } from '../../src/features/finance/api';

vi.mock('../../src/features/finance/finans-excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/finance/finans-excel')>()),
  finansDefteriIndir: vi.fn(),
}));

import { defterKolonlari, finansDefteriIndir } from '../../src/features/finance/finans-excel';
import { BOS_FILTRE } from '../../src/features/finance/filtre';
import { FINANCE_METIN } from '../../src/features/finance/messages';
import { parayiBicimle } from '../../src/lib/disa-aktarim';
import {
  defterFiltreOzeti,
  defterMenuKolonlari,
  defterMenuSatirlari,
  defterOzeti,
  defterSuzgecOzeti,
  defterTanimiOlustur,
  type DefterTanimArgs,
} from '../../src/features/finance/disa-aktarim';

const mockedFinansDefteriIndir = vi.mocked(finansDefteriIndir);

beforeEach(() => {
  mockedFinansDefteriIndir.mockReset();
});

// ── Fikstürler ───────────────────────────────────────────────────────────────
function kalem(yama: Partial<FinanceItem> & Pick<FinanceItem, 'slug' | 'tur' | 'grup' | 'etiket'>): FinanceItem {
  return {
    aciklama: null,
    varsayilanBelgeTuru: 'fatura',
    thpKodu: null,
    sistemTuru: true,
    aktif: true,
    sira: 10,
    ...yama,
  };
}

const KATALOG: FinanceItem[] = [
  kalem({ slug: 'gida-alimi', tur: 'gider', grup: 'mutfak-gida', etiket: 'Gıda ve mutfak malzemesi', thpKodu: '790' }),
  kalem({
    slug: 'nakdi-bagis',
    tur: 'gelir',
    grup: 'bagis',
    etiket: 'Nakdi bağış',
    varsayilanBelgeTuru: 'makbuz',
    thpKodu: '679',
  }),
];

function gelir(yama: Partial<IncomeRow> & Pick<IncomeRow, 'id' | 'incomeDate'>): IncomeRow {
  return {
    description: 'Gelir açıklaması',
    amount: 100,
    category: 'bagis',
    documentType: 'makbuz',
    documentNo: 'M-1',
    ...yama,
  };
}

function gider(yama: Partial<ExpenseRow> & Pick<ExpenseRow, 'id' | 'expenseDate'>): ExpenseRow {
  return { description: 'Gider açıklaması', amount: 100, category: 'mutfak-gida', ...yama };
}

function tanimArgs(ek: Partial<DefterTanimArgs> = {}): DefterTanimArgs {
  return {
    okulAdi: 'Yıldız Anaokulu',
    logoUrl: 'https://cdn.example/logo.png',
    donemOzeti: '2025-11-01 – 2026-10-14',
    kampusAdi: 'Merkez',
    start: '2025-11-01',
    end: '2026-10-14',
    incomes: [gelir({ id: 'g1', incomeDate: '2026-10-05', amount: 1000, kalem: 'nakdi-bagis' })],
    expenses: [gider({ id: 'e1', expenseDate: '2026-10-03', amount: 250, kalem: 'gida-alimi' })],
    items: KATALOG,
    gelirFiltre: BOS_FILTRE,
    giderFiltre: BOS_FILTRE,
    ...ek,
  };
}

// ── defterMenuSatirlari ──────────────────────────────────────────────────────
describe('defterMenuSatirlari — gelir ve gider tek tabloda', () => {
  it('iki kümeyi tarih ARTAN birleştirir; aynı günde gelir gidere göre öne gelir; her satır türünü taşır', () => {
    const satirlar = defterMenuSatirlari(
      [gelir({ id: 'g1', incomeDate: '2026-10-05' })],
      [gider({ id: 'e1', expenseDate: '2026-10-03' }), gider({ id: 'e2', expenseDate: '2026-10-05' })],
      [],
    );

    expect(satirlar.map((satir) => [satir.tarih.toISOString().slice(0, 10), satir.tur])).toEqual([
      ['2026-10-03', 'gider'],
      ['2026-10-05', 'gelir'],
      ['2026-10-05', 'gider'],
    ]);
  });

  it('kalem etiketi ve THP kodu her türün kendi kataloğundan çözülür (gelir ve gider aynı katalogla)', () => {
    const satirlar = defterMenuSatirlari(
      [gelir({ id: 'g1', incomeDate: '2026-10-01', kalem: 'nakdi-bagis' })],
      [gider({ id: 'e1', expenseDate: '2026-10-02', kalem: 'gida-alimi' })],
      KATALOG,
    );

    expect(satirlar.map((satir) => [satir.tur, satir.kalem, satir.thp])).toEqual([
      ['gelir', 'Nakdi bağış', '679'],
      ['gider', 'Gıda ve mutfak malzemesi', '790'],
    ]);
  });

  it('her iki küme de boşsa boş dizi döner', () => {
    expect(defterMenuSatirlari([], [], KATALOG)).toEqual([]);
  });
});

// ── defterMenuKolonlari ──────────────────────────────────────────────────────
describe('defterMenuKolonlari — 12 sütun (Tür + defter sütunları)', () => {
  it('başlıklar Tür + defterin 11 sütunu sırasıyladır; Tutar başlığı ₺ işaretsizdir (12 sütun)', () => {
    const kolonlar = defterMenuKolonlari();

    expect(kolonlar).toHaveLength(12);
    expect(kolonlar.map((kolon) => kolon.baslik)).toEqual([
      'Tür',
      ...Object.values(FINANCE_METIN.excel.kolonlar).map((baslik) =>
        baslik === FINANCE_METIN.excel.kolonlar.tutar ? FINANCE_METIN.disaAktar.kolonlar.tutar : baslik,
      ),
    ]);
  });

  it('tipler: Tür metin, Tarih tarih, aradaki dokuzu metin, Tutar para (başlık ₺ işaretsiz)', () => {
    const kolonlar = defterMenuKolonlari();

    expect(kolonlar.map((kolon) => kolon.tip)).toEqual([
      'metin',
      'tarih',
      'metin',
      'metin',
      'metin',
      'metin',
      'metin',
      'metin',
      'metin',
      'metin',
      'metin',
      'para',
    ]);
    expect(kolonlar[kolonlar.length - 1].baslik).toBe(FINANCE_METIN.disaAktar.kolonlar.tutar);
    expect(FINANCE_METIN.disaAktar.kolonlar.tutar).toBe('Tutar');
  });

  it('Tür hücresi gelir satırında "Gelir", gider satırında "Gider" yazar', () => {
    const [gelirSatiri, giderSatiri] = defterMenuSatirlari(
      [gelir({ id: 'g1', incomeDate: '2026-10-01' })],
      [gider({ id: 'e1', expenseDate: '2026-10-02' })],
      KATALOG,
    );
    const [turKolonu] = defterMenuKolonlari();

    expect(turKolonu.deger(gelirSatiri)).toBe('Gelir');
    expect(turKolonu.deger(giderSatiri)).toBe('Gider');
  });

  it('Tür sütunundan sonraki 11 sütun defterin kendi sütunlarını AYNEN taşır (hücre değerleri eşit)', () => {
    const [satir] = defterMenuSatirlari(
      [],
      [gider({ id: 'e1', expenseDate: '2026-10-02', amount: 1250.5, kalem: 'gida-alimi', counterparty: 'Demo Market' })],
      KATALOG,
    );

    expect(
      defterMenuKolonlari()
        .slice(1)
        .map((kolon) => kolon.deger(satir)),
    ).toEqual(defterKolonlari().map((kolon) => kolon.deger(satir)));
  });

  it('paylaşılan sütun tanımı ezilmez: menü sütunları kurulduktan sonra defterKolonlari() Tutar sütunu HÂLÂ "sayi" tipindedir', () => {
    defterMenuKolonlari();

    const kolonlar = defterKolonlari();
    expect(kolonlar).toHaveLength(11);
    expect(kolonlar[kolonlar.length - 1].baslik).toBe(FINANCE_METIN.excel.kolonlar.tutar);
    expect(kolonlar[kolonlar.length - 1].tip).toBe('sayi');
  });
});

// ── defterOzeti ──────────────────────────────────────────────────────────────
describe('defterOzeti — gelir / gider / net', () => {
  it('gelir 1000 + 500, gider 250 → Gelir toplamı, Gider toplamı ve Net 1.250,00 ₺', () => {
    const satirlar = defterMenuSatirlari(
      [
        gelir({ id: 'g1', incomeDate: '2026-10-01', amount: 1000 }),
        gelir({ id: 'g2', incomeDate: '2026-10-02', amount: 500 }),
      ],
      [gider({ id: 'e1', expenseDate: '2026-10-03', amount: 250 })],
      KATALOG,
    );

    expect(defterOzeti(satirlar)).toEqual([
      { etiket: 'Gelir toplamı', deger: parayiBicimle(1500) },
      { etiket: 'Gider toplamı', deger: parayiBicimle(250) },
      { etiket: 'Net', deger: '1.250,00 ₺' },
    ]);
  });

  it('kuruş yuvarlaması: gelir 0,1 + 0,2 → toplam 0,30 ₺ (kayan nokta artığı yazılmaz)', () => {
    const satirlar = defterMenuSatirlari(
      [
        gelir({ id: 'g1', incomeDate: '2026-10-01', amount: 0.1 }),
        gelir({ id: 'g2', incomeDate: '2026-10-02', amount: 0.2 }),
      ],
      [],
      KATALOG,
    );

    expect(defterOzeti(satirlar)[0]).toEqual({ etiket: 'Gelir toplamı', deger: parayiBicimle(0.3) });
  });

  it('eşit toplamlarda Net "0,00 ₺" yazılır, negatif sıfır ("-0,00 ₺") yazılmaz: gelir 0,3 — gider 0,1 + 0,2', () => {
    const satirlar = defterMenuSatirlari(
      [gelir({ id: 'g1', incomeDate: '2026-10-01', amount: 0.3 })],
      [
        gider({ id: 'e1', expenseDate: '2026-10-02', amount: 0.1 }),
        gider({ id: 'e2', expenseDate: '2026-10-03', amount: 0.2 }),
      ],
      KATALOG,
    );

    expect(defterOzeti(satirlar)[2]).toEqual({ etiket: 'Net', deger: '0,00 ₺' });
  });

  it('boş küme: üç satır da 0,00 ₺', () => {
    expect(defterOzeti([])).toEqual([
      { etiket: 'Gelir toplamı', deger: '0,00 ₺' },
      { etiket: 'Gider toplamı', deger: '0,00 ₺' },
      { etiket: 'Net', deger: '0,00 ₺' },
    ]);
  });
});

// ── defterTanimiOlustur ──────────────────────────────────────────────────────
describe('defterTanimiOlustur — Excel öğesi mevcut iki sayfalı defteri indirir', () => {
  it('excelIndir finansDefteriIndir\'i BİR KEZ çağırır; argüman TAM dokuz alandır (süzgeç özeti dahil; logoUrl sızmaz)', async () => {
    mockedFinansDefteriIndir.mockResolvedValue(undefined);
    const args = tanimArgs();
    const tanim = defterTanimiOlustur(args);

    await tanim.excelIndir?.();

    expect(mockedFinansDefteriIndir).toHaveBeenCalledTimes(1);
    const gonderilen = mockedFinansDefteriIndir.mock.calls[0][0];
    expect(Object.keys(gonderilen).sort()).toEqual([
      'donemOzeti',
      'end',
      'expenses',
      'incomes',
      'items',
      'kampusAdi',
      'okulAdi',
      'start',
      'suzgecOzeti',
    ]);
    expect(gonderilen).toEqual({
      okulAdi: args.okulAdi,
      donemOzeti: args.donemOzeti,
      kampusAdi: args.kampusAdi,
      start: args.start,
      end: args.end,
      incomes: args.incomes,
      expenses: args.expenses,
      items: args.items,
      suzgecOzeti: '',
    });
  });

  it('finansDefteriIndir reddedilirse excelIndir da reddedilir (hata menüye ulaşır, yutulmaz)', async () => {
    mockedFinansDefteriIndir.mockRejectedValue(new Error('exceljs yüklenemedi'));
    const tanim = defterTanimiOlustur(tanimArgs());

    await expect(tanim.excelIndir?.()).rejects.toThrow('exceljs yüklenemedi');
  });

  it('tanım alanları: belge adı, dosya adı gövdesi, okul, logo, filtre özeti = dönem özeti, kampüs etiketi, 12 sütun; oncesi ve hataMetni yok', () => {
    const args = tanimArgs();
    const tanim = defterTanimiOlustur(args);

    expect(tanim.belgeAdi).toBe('Gelir-Gider Defteri');
    expect(tanim.dosyaAdiGovdesi).toBe('gelir-gider-defteri');
    expect(tanim.okulAdi).toBe(args.okulAdi);
    expect(tanim.logoUrl).toBe(args.logoUrl);
    expect(tanim.filtreOzeti).toBe(args.donemOzeti);
    expect(tanim.kampusEtiketi).toBe(args.kampusAdi);
    expect(tanim.kolonlar).toHaveLength(12);
    expect(tanim.oncesi).toBeUndefined();
    expect(tanim.hataMetni).toBeUndefined();
  });

  it('satirlariGetir birleşik defter satırlarını verir ve Excel yolunu (finansDefteriIndir) çağırmaz', async () => {
    const args = tanimArgs();
    const tanim = defterTanimiOlustur(args);

    const sonuc = await tanim.satirlariGetir();

    expect(sonuc).toEqual({ satirlar: defterMenuSatirlari(args.incomes, args.expenses, args.items) });
    expect(sonuc.satirlar.map((satir) => satir.tur)).toEqual(['gider', 'gelir']);
    expect(mockedFinansDefteriIndir).not.toHaveBeenCalled();
  });

  it('ozetOlustur defterOzeti ile aynı sonucu verir', async () => {
    const tanim = defterTanimiOlustur(tanimArgs());
    const { satirlar } = await tanim.satirlariGetir();

    expect(tanim.ozetOlustur?.(satirlar)).toEqual(defterOzeti(satirlar));
    expect(tanim.ozetOlustur?.(satirlar)?.map((satir) => satir.etiket)).toEqual([
      FINANCE_METIN.disaAktar.ozet.gelir,
      FINANCE_METIN.disaAktar.ozet.gider,
      FINANCE_METIN.disaAktar.ozet.net,
    ]);
  });
});

// ── defterFiltreOzeti ────────────────────────────────────────────────────────
describe('defterFiltreOzeti — dönem özeti + dolu defter süzgeçleri', () => {
  it('defter süzgeçleri boşken süzgeç özeti yalnız dönem özetidir (K-G109-10)', () => {
    const { donemOzeti } = tanimArgs();

    expect(defterFiltreOzeti({ donemOzeti, gelirFiltre: BOS_FILTRE, giderFiltre: BOS_FILTRE, items: KATALOG })).toBe(
      donemOzeti,
    );
    // Yalnız boşluktan oluşan arama boş sayılır (defterFiltrele ile aynı kırpma kuralı).
    expect(
      defterFiltreOzeti({
        donemOzeti,
        gelirFiltre: { ...BOS_FILTRE, arama: '   ' },
        giderFiltre: { ...BOS_FILTRE, arama: '   ' },
        items: KATALOG,
      }),
    ).toBe(donemOzeti);
  });

  it('dolu defter süzgeçleri dönemden sonra Gelir süzgeci / Gider süzgeci olarak yazılır; grup ve kalem etiketle, arama tırnakla (K-G109-10)', async () => {
    mockedFinansDefteriIndir.mockResolvedValue(undefined);
    const args = tanimArgs({
      gelirFiltre: { grup: 'bagis', kalem: 'nakdi-bagis', arama: ' kermes ' },
      giderFiltre: { grup: '', kalem: '', arama: 'kırtasiye' },
    });
    const tanim = defterTanimiOlustur(args);

    expect(tanim.filtreOzeti).toBe(
      `${args.donemOzeti} · Gelir süzgeci: Grup: Bağış, Kalem: Nakdi bağış, Arama: 'kermes' · Gider süzgeci: Arama: 'kırtasiye'`,
    );

    // Grup etiketi türün kendi katalogundan gelir (gider → Mutfak/Gıda); çözülemeyen grup ve kalem
    // slug'ı olduğu gibi yazılır.
    expect(
      defterFiltreOzeti({
        donemOzeti: args.donemOzeti,
        gelirFiltre: { grup: 'bilinmeyen-grup', kalem: 'bilinmeyen-kalem', arama: '' },
        giderFiltre: { grup: 'mutfak-gida', kalem: 'gida-alimi', arama: '' },
        items: KATALOG,
      }),
    ).toBe(
      `${args.donemOzeti} · Gelir süzgeci: Grup: bilinmeyen-grup, Kalem: bilinmeyen-kalem · Gider süzgeci: Grup: Mutfak/Gıda, Kalem: Gıda ve mutfak malzemesi`,
    );

    // Süzgeç özeti Excel defterine dönemsiz dize olarak GEÇER (K-G109-15): finansDefteriIndir TAM
    // dokuz alanla çağrılır; ham süzgeç durumları sızmaz.
    await tanim.excelIndir?.();
    expect(mockedFinansDefteriIndir).toHaveBeenCalledTimes(1);
    expect(Object.keys(mockedFinansDefteriIndir.mock.calls[0][0]).sort()).toEqual([
      'donemOzeti',
      'end',
      'expenses',
      'incomes',
      'items',
      'kampusAdi',
      'okulAdi',
      'start',
      'suzgecOzeti',
    ]);
    expect(mockedFinansDefteriIndir.mock.calls[0][0].suzgecOzeti).toBe(
      "Gelir süzgeci: Grup: Bağış, Kalem: Nakdi bağış, Arama: 'kermes' · Gider süzgeci: Arama: 'kırtasiye'",
    );
  });

  it('defterSuzgecOzeti dönemsiz süzgeç parçalarını verir; boş süzgeçte boş dize; defterFiltreOzeti = dönem · defterSuzgecOzeti (K-G109-15)', () => {
    const { donemOzeti } = tanimArgs();

    // İki süzgeç boşken ve yalnız boşluktan oluşan aramada özet boş dizedir.
    expect(defterSuzgecOzeti({ gelirFiltre: BOS_FILTRE, giderFiltre: BOS_FILTRE, items: KATALOG })).toBe('');
    expect(
      defterSuzgecOzeti({
        gelirFiltre: { ...BOS_FILTRE, arama: '   ' },
        giderFiltre: { ...BOS_FILTRE, arama: '   ' },
        items: KATALOG,
      }),
    ).toBe('');

    // Dolu süzgeçler: özet dönem özetini İÇERMEZ; önce gelir sonra gider, " · " ile.
    const dolu = {
      gelirFiltre: { grup: 'bagis', kalem: 'nakdi-bagis', arama: ' kermes ' },
      giderFiltre: { grup: '', kalem: '', arama: 'kırtasiye' },
      items: KATALOG,
    };
    const ozet = defterSuzgecOzeti(dolu);
    expect(ozet).toBe(
      "Gelir süzgeci: Grup: Bağış, Kalem: Nakdi bağış, Arama: 'kermes' · Gider süzgeci: Arama: 'kırtasiye'",
    );
    expect(ozet).not.toContain(donemOzeti);
    expect(defterFiltreOzeti({ donemOzeti, ...dolu })).toBe(`${donemOzeti} · ${defterSuzgecOzeti(dolu)}`);

    // Yalnız gider doluyken özet Gider süzgeci ile başlar (gelir parçası hiç yazılmaz).
    const yalnizGider = defterSuzgecOzeti({
      gelirFiltre: BOS_FILTRE,
      giderFiltre: { grup: '', kalem: '', arama: 'kırtasiye' },
      items: KATALOG,
    });
    expect(yalnizGider.startsWith('Gider süzgeci: ')).toBe(true);
    expect(yalnizGider).not.toContain('Gelir süzgeci');
  });
});
