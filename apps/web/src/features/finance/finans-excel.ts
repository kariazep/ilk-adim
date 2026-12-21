import { DOCUMENT_TYPES, EXPENSE_CATEGORIES, INCOME_CATEGORIES, type FinanceItem, type FinanceItemTur } from '@shared/finance';
import { PAYMENT_METHOD_LABEL } from '@shared/fees';
import { bosWorkbook, sayfaEkle, workbookIndir, type ExcelKolon } from '../../lib/excel';
import { FINANCE_METIN } from './messages';
import type { ExpenseRow, IncomeRow } from './api';

// features/finance/finans-excel.ts — G99 Koşu D (D2): Gelir-Gider defterinin Excel
// kurucusu (spec §7). SAF modül: React ve veri tabanı istemcisi yoktur; './api'
// yalnız satır TİPLERİ için anılır (çalışma zamanında silinir), böylece bu modül
// supabase istemcisini yüklemez ve `node` ortamında birim testlenir. Kalem etiketi
// katalogdan satır başına `items.find` ile çözülür (api.ts:kalemEtiketi ile AYNI
// davranış). exceljs doğrudan ithal EDİLMEZ: workbook oluşturma ve indirme
// '../../lib/excel' yardımcılarındandır (dinamik yükleme; ana bundle büyümez).
//
// Çıktı: tek workbook, iki sayfa ("Gelir" ve "Gider"); her sayfa üç başlık satırı
// (okul, dönem, kampüs) — dolu defter süzgeci varsa dördüncüsü süzgeç özeti
// (`suzgecOzeti`, K-G109-15) —, 11 kolonlu tablo ve son satırda TOPLAM. Aidat sayfası YOK
// (aidatın kendi dışa aktarması vardır). Rota, ekranda görünen (dönem sunucuda,
// süzgeç istemcide daraltılmış) kümeyi verir; burada ek süzme yapılmaz.
//
// Tarihler UTC gece yarısı olarak kurulur (Date.UTC). exceljs tarih hücresini UTC'den
// yazar (25569 + getTime / 86400000): yerel gece yarısı kurulsaydı UTC+3'te seri sayı
// bir önceki güne düşer ve Excel'de her tarih bir gün geri görünürdü. 'YYYY-MM-DD'
// metni ISO tarih dizesine çevrilmez; yıl, ay ve gün doğrudan ayrıştırılır.
export interface DefterSatiri {
  tarih: Date;
  kalem: string;
  grup: string;
  thp: string;
  aciklama: string;
  karsiTaraf: string;
  odemeYontemi: string;
  belgeTuru: string;
  belgeNo: string;
  dosya: string;
  tutar: number;
}

export interface FinansDefteriOpts {
  okulAdi: string;
  donemOzeti: string;
  kampusAdi: string;
  start: string;
  end: string;
  incomes: ReadonlyArray<IncomeRow>;
  expenses: ReadonlyArray<ExpenseRow>;
  items: ReadonlyArray<FinanceItem>;
  // Dolu defter süzgeçlerinin dönemsiz özetidir; `undefined` ya da '' ise dördüncü başlık
  // satırı yoktur (K-G109-15).
  suzgecOzeti?: string;
}

const METIN = FINANCE_METIN.excel;

// 'YYYY-MM-DD' (tablonun date kolonu) -> UTC gece yarısı.
function takvimGunuUtc(tarih: string): Date {
  const [yil, ay, gun] = tarih.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(yil, ay - 1, gun));
}

// Bugünün YEREL takvim günü, UTC gece yarısı olarak (toplam satırı boş küme için).
function bugunUtc(): Date {
  const simdi = new Date();
  return new Date(Date.UTC(simdi.getFullYear(), simdi.getMonth(), simdi.getDate()));
}

// Gider satırı `expenseDate`, gelir satırı `incomeDate` taşır.
function kayitTarihi(row: ExpenseRow | IncomeRow): string {
  return 'expenseDate' in row ? row.expenseDate : row.incomeDate;
}

// Tarih ARTAN (kararlı: aynı gündeki kayıtlar girdi sırasını korur). `map` yeni bir dizi
// üretir, sıralama girdiyi DEĞİŞTİRMEZ. Kalemsiz G99-öncesi satırda kalem sütunu grup
// etiketini gösterir; THP, ödeme yöntemi, belge türü, belge no ve karşı taraf boş kalır.
export function defterSatirlari(
  rows: ReadonlyArray<ExpenseRow | IncomeRow>,
  items: ReadonlyArray<FinanceItem>,
  tur: FinanceItemTur,
): DefterSatiri[] {
  const gruplar: ReadonlyArray<{ slug: string; etiket: string }> =
    tur === 'gider' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  return rows
    .map((row): DefterSatiri => {
      const katalogKalemi = items.find((oge) => oge.slug === row.kalem);
      const grup = gruplar.find((oge) => oge.slug === row.category)?.etiket ?? row.category;
      return {
        tarih: takvimGunuUtc(kayitTarihi(row)),
        kalem: katalogKalemi?.etiket ?? grup,
        grup,
        thp: katalogKalemi?.thpKodu ?? '',
        aciklama: row.description,
        karsiTaraf: row.counterparty ?? '',
        odemeYontemi: row.paymentMethod ? PAYMENT_METHOD_LABEL[row.paymentMethod] : '',
        belgeTuru: DOCUMENT_TYPES.find((oge) => oge.slug === row.documentType)?.etiket ?? '',
        belgeNo: row.documentNo ?? '',
        dosya: row.filePath ? METIN.dosyaVar : METIN.dosyaYok,
        tutar: row.amount,
      };
    })
    .sort((a, b) => a.tarih.getTime() - b.tarih.getTime());
}

export function defterKolonlari(): ExcelKolon<DefterSatiri>[] {
  const kolon = METIN.kolonlar;
  return [
    { baslik: kolon.tarih, tip: 'tarih', deger: (satir) => satir.tarih },
    { baslik: kolon.kalem, tip: 'metin', deger: (satir) => satir.kalem },
    { baslik: kolon.grup, tip: 'metin', deger: (satir) => satir.grup },
    { baslik: kolon.thp, tip: 'metin', deger: (satir) => satir.thp },
    { baslik: kolon.aciklama, tip: 'metin', deger: (satir) => satir.aciklama },
    { baslik: kolon.karsiTaraf, tip: 'metin', deger: (satir) => satir.karsiTaraf },
    { baslik: kolon.odemeYontemi, tip: 'metin', deger: (satir) => satir.odemeYontemi },
    { baslik: kolon.belgeTuru, tip: 'metin', deger: (satir) => satir.belgeTuru },
    { baslik: kolon.belgeNo, tip: 'metin', deger: (satir) => satir.belgeNo },
    { baslik: kolon.dosya, tip: 'metin', deger: (satir) => satir.dosya },
    { baslik: kolon.tutar, tip: 'sayi', deger: (satir) => satir.tutar },
  ];
}

// Son satır: kalem sütununda TOPLAM, tutar sütununda kuruşa yuvarlanmış toplam (0,1 + 0,2
// = 0,30000000000000004 olmasın). Tarih sütunu son kaydın tarihini taşır; kayıt yoksa
// bugünü. Diğer metin alanları boştur.
export function toplamSatiri(rows: readonly DefterSatiri[]): DefterSatiri {
  const toplam = rows.reduce((acc, satir) => acc + satir.tutar, 0);
  const sonSatir = rows[rows.length - 1];
  return {
    tarih: sonSatir ? sonSatir.tarih : bugunUtc(),
    kalem: METIN.toplam,
    grup: '',
    thp: '',
    aciklama: '',
    karsiTaraf: '',
    odemeYontemi: '',
    belgeTuru: '',
    belgeNo: '',
    dosya: '',
    tutar: Math.round(toplam * 100) / 100,
  };
}

// Sayfa ekleme çağrıları bilerek döngüsüz iki ayrı çağrıdır: sayfa adı, tür ve küme her
// sayfada farklıdır; sıra gelir -> gider -> indirme sabittir.
export async function finansDefteriIndir(opts: FinansDefteriOpts): Promise<void> {
  const workbook = await bosWorkbook();
  const baslikSatirlari = [
    ...METIN.baslikSatirlari(opts.okulAdi, opts.donemOzeti, opts.kampusAdi, opts.suzgecOzeti ?? ''),
  ];

  const gelirSatirlari = defterSatirlari(opts.incomes, opts.items, 'gelir');
  sayfaEkle(workbook, {
    sayfaAdi: METIN.sayfa.gelir,
    baslikSatirlari,
    kolonlar: defterKolonlari(),
    satirlar: [...gelirSatirlari, toplamSatiri(gelirSatirlari)],
  });

  const giderSatirlari = defterSatirlari(opts.expenses, opts.items, 'gider');
  sayfaEkle(workbook, {
    sayfaAdi: METIN.sayfa.gider,
    baslikSatirlari: [...baslikSatirlari],
    kolonlar: defterKolonlari(),
    satirlar: [...giderSatirlari, toplamSatiri(giderSatirlari)],
  });

  await workbookIndir(workbook, `gelir-gider-defteri_${opts.start}_${opts.end}`);
}
