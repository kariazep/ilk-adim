// apps/web/tests/features/finance-excel.test.ts — G99 Koşu D (D2/D4, Sonnet-B).
// Gelir-Gider defterinin Excel kurucusu (features/finance/finans-excel.ts) SAF bir
// modül: React ve veri tabanı istemcisi yok, bu yüzden `node` ortamında koşar (DOM
// API'si KULLANILMAZ). Dışa aktarma `lib/excel` yardımcılarını (dinamik exceljs +
// tarayıcı indirmesi) kullanır; burada o modül taklit edilir ve sözleşme ölçülür:
// satır çözümü (kalem/grup/THP/ödeme yöntemi/belge/dosya etiketleri), tarih artan
// sıra, TOPLAM satırı, 11 kolon ve `finansDefteriIndir`in iki sayfa + tek indirme
// çağrısı. Gerçek xlsx üretimi lib/excel testlerinde ve e2e kapısında ölçülür.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOCUMENT_TYPES, EXPENSE_CATEGORIES, INCOME_CATEGORIES, type FinanceItem } from '@shared/finance';
import { PAYMENT_METHOD_LABEL } from '@shared/fees';
import type { ExpenseRow, IncomeRow } from '../../src/features/finance/api';
import { bosWorkbook, sayfaEkle, workbookIndir } from '../../src/lib/excel';
import {
  defterKolonlari,
  defterSatirlari,
  finansDefteriIndir,
  toplamSatiri,
  type DefterSatiri,
  type FinansDefteriOpts,
} from '../../src/features/finance/finans-excel';
import { FINANCE_METIN } from '../../src/features/finance/messages';

vi.mock('../../src/lib/excel', () => ({
  bosWorkbook: vi.fn(),
  sayfaEkle: vi.fn(),
  workbookIndir: vi.fn(),
}));

const M = FINANCE_METIN.excel;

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

// Dört kalem: iki THP kodlu gider, THP kodu OLMAYAN okul-özel gider, bir gelir.
const KATALOG: FinanceItem[] = [
  kalem({ slug: 'gida-alimi', tur: 'gider', grup: 'mutfak-gida', etiket: 'Gıda ve mutfak malzemesi', thpKodu: '790' }),
  kalem({ slug: 'elektrik', tur: 'gider', grup: 'fatura-kira', etiket: 'Elektrik', thpKodu: '793' }),
  kalem({ slug: 'ozel-1', tur: 'gider', grup: 'diger', etiket: 'Okul pikniği', sistemTuru: false, thpKodu: null }),
  kalem({
    slug: 'nakdi-bagis',
    tur: 'gelir',
    grup: 'bagis',
    etiket: 'Nakdi bağış',
    varsayilanBelgeTuru: 'makbuz',
    thpKodu: '679',
  }),
];

function gider(yama: Partial<ExpenseRow> & Pick<ExpenseRow, 'id' | 'expenseDate'>): ExpenseRow {
  return { description: 'Gider açıklaması', amount: 100, category: 'mutfak-gida', ...yama };
}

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

// Etiket kaynağı paylaşılan sabitlerdir; bulunamazsa test AÇIKÇA düşer (undefined ===
// undefined ile sessizce geçmesin).
function etiketBul(liste: ReadonlyArray<{ slug: string; etiket: string }>, slug: string): string {
  const etiket = liste.find((oge) => oge.slug === slug)?.etiket;
  if (etiket === undefined) throw new Error(`fikstür etiketi bulunamadı: ${slug}`);
  return etiket;
}

function satirFiksturu(yama: Partial<DefterSatiri> = {}): DefterSatiri {
  return {
    tarih: new Date(Date.UTC(2026, 9, 5)),
    kalem: 'Elektrik',
    grup: 'Fatura/Kira',
    thp: '793',
    aciklama: 'Ekim faturası',
    karsiTaraf: 'Demo Enerji',
    odemeYontemi: 'Havale',
    belgeTuru: 'Fatura',
    belgeNo: 'F-77',
    dosya: 'Var',
    tutar: 5400,
    ...yama,
  };
}

// ── defterSatirlari ──────────────────────────────────────────────────────────
describe('defterSatirlari — gider satırı çözümü', () => {
  it('kalemli satır: kalem etiketi, grup etiketi, THP kodu, ödeme yöntemi, belge türü, belge no, karşı taraf, Dosya=Var ve tutar', () => {
    const satirlar = defterSatirlari(
      [
        gider({
          id: 'g1',
          expenseDate: '2026-10-05',
          description: 'Haftalık alışveriş',
          amount: 1250.5,
          category: 'mutfak-gida',
          kalem: 'gida-alimi',
          paymentMethod: 'transfer',
          counterparty: 'Demo Market',
          documentType: 'fatura',
          documentNo: 'F-001',
          filePath: 'org/expense/g1/belge.pdf',
          fileName: 'belge.pdf',
        }),
      ],
      KATALOG,
      'gider',
    );

    expect(satirlar).toHaveLength(1);
    const [satir] = satirlar;
    expect(satir.kalem).toBe('Gıda ve mutfak malzemesi');
    expect(satir.grup).toBe(etiketBul(EXPENSE_CATEGORIES, 'mutfak-gida'));
    expect(satir.thp).toBe('790');
    expect(satir.aciklama).toBe('Haftalık alışveriş');
    expect(satir.karsiTaraf).toBe('Demo Market');
    expect(satir.odemeYontemi).toBe(PAYMENT_METHOD_LABEL.transfer);
    expect(satir.odemeYontemi).not.toBe('transfer');
    expect(satir.belgeTuru).toBe(etiketBul(DOCUMENT_TYPES, 'fatura'));
    expect(satir.belgeNo).toBe('F-001');
    expect(satir.dosya).toBe(M.dosyaVar);
    expect(satir.tutar).toBe(1250.5);
  });

  it('kalemsiz eski satır: kalem = grup etiketi; THP, ödeme yöntemi, belge türü, belge no, karşı taraf boş; Dosya=Yok', () => {
    const [satir] = defterSatirlari(
      [gider({ id: 'g2', expenseDate: '2026-09-12', category: 'fatura-kira', amount: 800 })],
      KATALOG,
      'gider',
    );

    const grupEtiketi = etiketBul(EXPENSE_CATEGORIES, 'fatura-kira');
    expect(satir.kalem).toBe(grupEtiketi);
    expect(satir.grup).toBe(grupEtiketi);
    expect(satir.thp).toBe('');
    expect(satir.odemeYontemi).toBe('');
    expect(satir.belgeTuru).toBe('');
    expect(satir.belgeNo).toBe('');
    expect(satir.karsiTaraf).toBe('');
    expect(satir.dosya).toBe(M.dosyaYok);
    expect(satir.tutar).toBe(800);
  });

  it('katalogda olmayan kalem kodu: kalem = grup etiketi ve THP boş (ham kod asla görünmez)', () => {
    const [satir] = defterSatirlari(
      [gider({ id: 'g3', expenseDate: '2026-10-01', category: 'mutfak-gida', kalem: 'silinmis-kalem' })],
      KATALOG,
      'gider',
    );

    expect(satir.kalem).toBe(etiketBul(EXPENSE_CATEGORIES, 'mutfak-gida'));
    expect(satir.kalem).not.toBe('silinmis-kalem');
    expect(satir.thp).toBe('');
  });

  it('THP kodu olmayan kalem (thpKodu null): thp boş dize', () => {
    const [satir] = defterSatirlari(
      [gider({ id: 'g4', expenseDate: '2026-10-02', category: 'diger', kalem: 'ozel-1' })],
      KATALOG,
      'gider',
    );

    expect(satir.kalem).toBe('Okul pikniği');
    expect(satir.thp).toBe('');
  });

  it('dosya sütunu yalnız `filePath` alanına bakar (fileName tek başına Var yapmaz)', () => {
    const [yalnizAd, yolVar] = defterSatirlari(
      [
        gider({ id: 'g5', expenseDate: '2026-10-03', fileName: 'tarama.jpg' }),
        gider({ id: 'g6', expenseDate: '2026-10-04', filePath: 'org/expense/g6/tarama.jpg', fileName: 'tarama.jpg' }),
      ],
      KATALOG,
      'gider',
    );

    expect(yalnizAd.dosya).toBe(M.dosyaYok);
    expect(yolVar.dosya).toBe(M.dosyaVar);
  });
});

describe('defterSatirlari — gelir satırı çözümü', () => {
  it('tarih `incomeDate`ten, grup gelir grup etiketinden, THP ve belge türü katalog/enum etiketinden gelir', () => {
    const [satir] = defterSatirlari(
      [
        gelir({
          id: 'i1',
          incomeDate: '2026-10-06',
          description: 'Veli derneği bağışı',
          amount: 2500,
          category: 'bagis',
          kalem: 'nakdi-bagis',
          paymentMethod: 'cash',
          counterparty: 'Demo Veli Derneği',
          documentType: 'makbuz',
          documentNo: 'DEMO-B-001',
        }),
      ],
      KATALOG,
      'gelir',
    );

    expect(satir.tarih.getTime()).toBe(Date.UTC(2026, 9, 6));
    expect(satir.kalem).toBe('Nakdi bağış');
    expect(satir.grup).toBe(etiketBul(INCOME_CATEGORIES, 'bagis'));
    expect(satir.thp).toBe('679');
    expect(satir.odemeYontemi).toBe(PAYMENT_METHOD_LABEL.cash);
    expect(satir.belgeTuru).toBe(etiketBul(DOCUMENT_TYPES, 'makbuz'));
    expect(satir.belgeNo).toBe('DEMO-B-001');
    expect(satir.karsiTaraf).toBe('Demo Veli Derneği');
    expect(satir.dosya).toBe(M.dosyaYok);
    expect(satir.tutar).toBe(2500);
  });

  it('kalemsiz gelir: kalem = gelir grup etiketi (gider grup listesine bakılmaz)', () => {
    // `kermes-oab` yalnız gelir listesinde var; gider listesine bakılsaydı ham kod görünürdü.
    const [satir] = defterSatirlari(
      [gelir({ id: 'i2', incomeDate: '2026-09-20', category: 'kermes-oab' })],
      KATALOG,
      'gelir',
    );

    expect(satir.kalem).toBe(etiketBul(INCOME_CATEGORIES, 'kermes-oab'));
    expect(satir.grup).toBe(etiketBul(INCOME_CATEGORIES, 'kermes-oab'));
    expect(satir.grup).not.toBe('kermes-oab');
  });
});

describe('defterSatirlari — tarih ve sıralama', () => {
  it('azalan gelen girdi tarih ARTAN döner; tarih UTC gece yarısıdır (Date.UTC) ve yıl/ay/gün kaymaz', () => {
    const girdi = [
      gider({ id: 'a', expenseDate: '2026-10-20', description: 'A' }),
      gider({ id: 'b', expenseDate: '2026-10-05', description: 'B' }),
      gider({ id: 'd', expenseDate: '2025-12-31', description: 'D' }),
      gider({ id: 'e', expenseDate: '2026-01-01', description: 'E' }),
    ];
    const satirlar = defterSatirlari(girdi, KATALOG, 'gider');

    expect(satirlar.map((s) => s.aciklama)).toEqual(['D', 'E', 'B', 'A']);
    const beklenen: [number, number, number][] = [
      [2025, 12, 31],
      [2026, 1, 1],
      [2026, 10, 5],
      [2026, 10, 20],
    ];
    satirlar.forEach((satir, i) => {
      const [y, m, d] = beklenen[i];
      // exceljs tarihi UTC'den yazar (dateToExcel = 25569 + getTime / 86400000):
      // yerel gece yarısı UTC+3'te Excel'de bir gün geri görünürdü.
      expect(satir.tarih.getTime()).toBe(Date.UTC(y, m - 1, d));
      const ay = String(m).padStart(2, '0');
      const gun = String(d).padStart(2, '0');
      expect(satir.tarih.toISOString().slice(0, 10)).toBe(`${y}-${ay}-${gun}`);
    });
  });

  it('aynı gündeki satırlar girdi sırasını korur (kararlı sıralama)', () => {
    const satirlar = defterSatirlari(
      [
        gider({ id: 'x1', expenseDate: '2026-10-05', description: 'ilk' }),
        gider({ id: 'x2', expenseDate: '2026-10-05', description: 'ikinci' }),
        gider({ id: 'x3', expenseDate: '2026-10-05', description: 'üçüncü' }),
      ],
      KATALOG,
      'gider',
    );

    expect(satirlar.map((s) => s.aciklama)).toEqual(['ilk', 'ikinci', 'üçüncü']);
  });

  it('girdi dizisini DEĞİŞTİRMEZ (sıralama kopya üzerinde)', () => {
    const girdi = [gider({ id: 'a', expenseDate: '2026-10-20' }), gider({ id: 'b', expenseDate: '2026-10-05' })];
    const once = girdi.map((g) => g.id);

    defterSatirlari(girdi, KATALOG, 'gider');

    expect(girdi.map((g) => g.id)).toEqual(once);
  });

  it('boş girdi boş dizi döner', () => {
    expect(defterSatirlari([], KATALOG, 'gelir')).toEqual([]);
  });
});

// ── toplamSatiri ─────────────────────────────────────────────────────────────
describe('toplamSatiri', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('kalem = TOPLAM, tutar kuruşa yuvarlanmış toplam (0,1 + 0,2 = 0,3), metin alanları boş, tarih son satırın tarihi', () => {
    const satirlar = [
      satirFiksturu({ tarih: new Date(Date.UTC(2026, 9, 5)), tutar: 0.1 }),
      satirFiksturu({ tarih: new Date(Date.UTC(2026, 9, 20)), tutar: 0.2 }),
    ];
    const toplam = toplamSatiri(satirlar);

    expect(toplam.kalem).toBe(M.toplam);
    expect(toplam.tutar).toBe(0.3);
    expect(toplam.tarih.getTime()).toBe(Date.UTC(2026, 9, 20));
    for (const alan of ['grup', 'thp', 'aciklama', 'karsiTaraf', 'odemeYontemi', 'belgeTuru', 'belgeNo', 'dosya'] as const) {
      expect(toplam[alan], `alan boş olmalı: ${alan}`).toBe('');
    }
  });

  it('boş dizide tutar 0 ve tarih geçerli bir Date (bugünün takvim günü, UTC gece yarısı)', () => {
    vi.useFakeTimers();
    // Yerel 2 Ekim 2026 23:30 — UTC'ye çevrilen bir "bugün" ertesi/önceki güne kayabilirdi.
    vi.setSystemTime(new Date(2026, 9, 2, 23, 30));

    const toplam = toplamSatiri([]);

    expect(toplam.kalem).toBe(M.toplam);
    expect(toplam.tutar).toBe(0);
    expect(toplam.tarih).toBeInstanceOf(Date);
    expect(toplam.tarih.getTime()).toBe(Date.UTC(2026, 9, 2));
  });
});

// ── defterKolonlari ──────────────────────────────────────────────────────────
describe('defterKolonlari', () => {
  it('11 kolon; başlıklar FINANCE_METIN.excel.kolonlar sırasıyla; tarih -> tarih, tutar -> sayi, diğer dokuzu metin', () => {
    const kolonlar = defterKolonlari();

    expect(kolonlar).toHaveLength(11);
    expect(kolonlar.map((k) => k.baslik)).toEqual(Object.values(M.kolonlar));
    expect(kolonlar.map((k) => k.tip)).toEqual([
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
      'sayi',
    ]);
  });

  it('her kolonun `deger` işlevi kendi alanını döndürür', () => {
    const satir = satirFiksturu();
    const degerler = defterKolonlari().map((k) => k.deger(satir));

    expect(degerler).toEqual([
      satir.tarih,
      satir.kalem,
      satir.grup,
      satir.thp,
      satir.aciklama,
      satir.karsiTaraf,
      satir.odemeYontemi,
      satir.belgeTuru,
      satir.belgeNo,
      satir.dosya,
      satir.tutar,
    ]);
  });
});

// ── finansDefteriIndir ───────────────────────────────────────────────────────
describe('finansDefteriIndir', () => {
  const sahteWorkbook = { sahte: 'workbook' };

  const GELIRLER: IncomeRow[] = [
    gelir({ id: 'i1', incomeDate: '2026-10-08', amount: 4200, category: 'kermes-oab', description: 'Bahar kermesi' }),
    gelir({ id: 'i2', incomeDate: '2026-10-06', amount: 2500, category: 'bagis', kalem: 'nakdi-bagis' }),
  ];
  const GIDERLER: ExpenseRow[] = [
    gider({ id: 'g1', expenseDate: '2026-10-17', amount: 5400, category: 'fatura-kira', kalem: 'elektrik' }),
    gider({ id: 'g2', expenseDate: '2026-10-04', amount: 3200.25, category: 'mutfak-gida', kalem: 'gida-alimi' }),
  ];

  function opts(yama: Partial<FinansDefteriOpts> = {}): FinansDefteriOpts {
    return {
      okulAdi: 'Demo Anaokulu',
      donemOzeti: '01.10.2026 – 31.10.2026',
      kampusAdi: M.tumKampusler,
      start: '2026-10-01',
      end: '2026-10-31',
      incomes: GELIRLER,
      expenses: GIDERLER,
      items: KATALOG,
      ...yama,
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(bosWorkbook).mockResolvedValue(sahteWorkbook as never);
    vi.mocked(workbookIndir).mockResolvedValue(undefined);
  });

  it('bir workbook açar, Gelir ve Gider sayfalarını ekler, tek indirme yapar (dosya adı dönem başı ve sonunu taşır)', async () => {
    await finansDefteriIndir(opts());

    expect(bosWorkbook).toHaveBeenCalledTimes(1);
    expect(sayfaEkle).toHaveBeenCalledTimes(2);
    expect(workbookIndir).toHaveBeenCalledTimes(1);
    expect(workbookIndir).toHaveBeenCalledWith(sahteWorkbook, 'gelir-gider-defteri_2026-10-01_2026-10-31');

    const beklenenBaslik = M.baslikSatirlari('Demo Anaokulu', '01.10.2026 – 31.10.2026', 'Tüm kampüsler');

    const [gelirWb, gelirSayfa] = vi.mocked(sayfaEkle).mock.calls[0];
    expect(gelirWb).toBe(sahteWorkbook);
    expect(gelirSayfa.sayfaAdi).toBe(M.sayfa.gelir);
    expect(gelirSayfa.baslikSatirlari).toEqual(beklenenBaslik);
    expect(gelirSayfa.kolonlar).toHaveLength(11);
    const gelirSatirlari = defterSatirlari(GELIRLER, KATALOG, 'gelir');
    expect(gelirSayfa.satirlar).toEqual([...gelirSatirlari, toplamSatiri(gelirSatirlari)]);

    const [giderWb, giderSayfa] = vi.mocked(sayfaEkle).mock.calls[1];
    expect(giderWb).toBe(sahteWorkbook);
    expect(giderSayfa.sayfaAdi).toBe(M.sayfa.gider);
    expect(giderSayfa.baslikSatirlari).toEqual(beklenenBaslik);
    expect(giderSayfa.kolonlar).toHaveLength(11);
    const giderSatirlari = defterSatirlari(GIDERLER, KATALOG, 'gider');
    expect(giderSayfa.satirlar).toEqual([...giderSatirlari, toplamSatiri(giderSatirlari)]);
  });

  it('sayfalar doğru kümeyi alır: gelir sayfasında YALNIZ gelirler, gider sayfasında YALNIZ giderler; TOPLAM son satırdır', async () => {
    await finansDefteriIndir(opts());

    const gelirSatirlari = vi.mocked(sayfaEkle).mock.calls[0][1].satirlar as DefterSatiri[];
    const giderSatirlari = vi.mocked(sayfaEkle).mock.calls[1][1].satirlar as DefterSatiri[];

    // 2 kayıt + TOPLAM; tarih artan (azalan gelen girdi sıralanmıştır).
    expect(gelirSatirlari.map((s) => s.tutar)).toEqual([2500, 4200, 6700]);
    expect(giderSatirlari.map((s) => s.tutar)).toEqual([3200.25, 5400, 8600.25]);
    expect(gelirSatirlari[gelirSatirlari.length - 1].kalem).toBe(M.toplam);
    expect(giderSatirlari[giderSatirlari.length - 1].kalem).toBe(M.toplam);
  });

  it('çağrı sırası: workbook -> Gelir sayfası -> Gider sayfası -> indirme', async () => {
    await finansDefteriIndir(opts());

    const acma = vi.mocked(bosWorkbook).mock.invocationCallOrder[0];
    const gelirSayfasi = vi.mocked(sayfaEkle).mock.invocationCallOrder[0];
    const giderSayfasi = vi.mocked(sayfaEkle).mock.invocationCallOrder[1];
    const indirme = vi.mocked(workbookIndir).mock.invocationCallOrder[0];

    expect(acma).toBeLessThan(gelirSayfasi);
    expect(gelirSayfasi).toBeLessThan(giderSayfasi);
    expect(giderSayfasi).toBeLessThan(indirme);
    expect(vi.mocked(sayfaEkle).mock.calls[0][1].sayfaAdi).toBe(M.sayfa.gelir);
    expect(vi.mocked(sayfaEkle).mock.calls[1][1].sayfaAdi).toBe(M.sayfa.gider);
  });

  it('seçili kampüs adı başlık satırlarına yazılır', async () => {
    await finansDefteriIndir(opts({ kampusAdi: 'Merkez Kampüs' }));

    // Döngü boş çağrı listesinde sessizce geçmesin: önce iki sayfa eklendiği doğrulanır.
    expect(sayfaEkle).toHaveBeenCalledTimes(2);
    for (const cagri of vi.mocked(sayfaEkle).mock.calls) {
      expect(cagri[1].baslikSatirlari).toEqual(
        M.baslikSatirlari('Demo Anaokulu', '01.10.2026 – 31.10.2026', 'Merkez Kampüs'),
      );
    }
  });

  it('boş gelir ve gider kümesinde her iki sayfa YALNIZ TOPLAM satırını taşır (tutar 0)', async () => {
    await finansDefteriIndir(opts({ incomes: [], expenses: [] }));

    expect(sayfaEkle).toHaveBeenCalledTimes(2);
    for (const cagri of vi.mocked(sayfaEkle).mock.calls) {
      const satirlar = cagri[1].satirlar as DefterSatiri[];
      expect(satirlar).toHaveLength(1);
      expect(satirlar[0].kalem).toBe(M.toplam);
      expect(satirlar[0].tutar).toBe(0);
    }
    expect(workbookIndir).toHaveBeenCalledTimes(1);
  });

  it('indirme reddedilirse hata YUTULMAZ (düğme yakalar ve hata metnini gösterir)', async () => {
    vi.mocked(workbookIndir).mockRejectedValueOnce(new Error('indirme-patladi'));

    await expect(finansDefteriIndir(opts())).rejects.toThrow('indirme-patladi');
  });

  it('süzgeç özeti verilirse iki sayfanın başlığına dördüncü satır olarak yazılır; boş dize satır eklemez (K-G109-15)', async () => {
    const ozet = "Gelir süzgeci: Grup: Bağış · Gider süzgeci: Arama: 'kırtasiye'";
    const uc = M.baslikSatirlari('Demo Anaokulu', '01.10.2026 – 31.10.2026', 'Tüm kampüsler');

    await finansDefteriIndir(opts({ suzgecOzeti: ozet }));

    // Döngü boş çağrı listesinde sessizce geçmesin: önce iki sayfa eklendiği doğrulanır.
    expect(sayfaEkle).toHaveBeenCalledTimes(2);
    for (const cagri of vi.mocked(sayfaEkle).mock.calls) {
      expect(cagri[1].baslikSatirlari).toHaveLength(4);
      expect(cagri[1].baslikSatirlari).toEqual([...uc, ozet]);
    }

    // Boş dize dördüncü satırı eklemez: başlık yine yalnız okul, dönem ve kampüs.
    vi.mocked(sayfaEkle).mockClear();
    await finansDefteriIndir(opts({ suzgecOzeti: '' }));

    expect(sayfaEkle).toHaveBeenCalledTimes(2);
    for (const cagri of vi.mocked(sayfaEkle).mock.calls) {
      expect(cagri[1].baslikSatirlari).toHaveLength(3);
      expect(cagri[1].baslikSatirlari).toEqual(uc);
    }
  });
});
