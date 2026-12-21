// apps/web/src/features/finance/disa-aktarim.ts — G109 T17: Gelir-Gider defterinin "Dışa aktar" tanımı.
// SAF modül: React ve veri tabanı istemcisi yoktur; './api' yalnız satır TİPLERİ için anılır
// (çalışma zamanında silinir), böylece modül supabase istemcisini yüklemez ve `node` ortamında
// birim testlenir (tests/features/finance-disa-aktarim.test.ts).
//
// Tek tanım → üç çıktı (components/ui/disa-aktar-menusu.tsx):
//  - Excel öğesi mevcut iki sayfalı defteri indirir (`excelIndir` → finans-excel.ts'in
//    `finansDefteriIndir`i; spec D12): ayrı Gelir ve Gider sayfaları, üç başlık satırı (dolu
//    defter süzgeci varsa dördüncüsü süzgeç özeti, K-G109-15), TOPLAM satırı. Bu dosya
//    finans-excel.ts'i yeniden yazmaz, yalnız ithal eder; menü bu çıktıda `satirlariGetir`i
//    çağırmaz.
//  - CSV ve PDF raporu gelir ve gideri TEK tabloda verir: ilk sütun Tür (Gelir / Gider), ardından
//    defterin 11 sütunu; satırlar tarih artan, aynı günde gelir önce. Tutar sütunu 'para'
//    tipindedir (K-G109-7: CSV 1250,50 · PDF raporu 1.250,50 ₺) ve başlığı Tutar'dır: ₺ işareti
//    hücrede yazıldığından başlıkta tekrarlanmaz (Koşu E T17b; Excel defteri kendi 'Tutar (₺)'
//    başlığını korur). PDF raporunun özet bloğu Gelir toplamı · Gider toplamı · Net'i verir.
//
// Kapsam: rota, ekranda görünen (dönem sunucuda, defter süzgeci istemcide daraltılmış) gelir ve
// gider kümelerini verir; burada ek süzme ya da veri çekme yapılmaz. Başarı bildirimi yoktur
// (spec D8); hata metni menünün ortak metnidir (`oncesi` ve `hataMetni` tanımsız). Süzgeç özeti
// (rapor başlığındaki satır) dönemle birlikte DOLU defter süzgeçlerini de yazar, gelir ve gider
// ayrı ayrı (K-G109-10; `defterFiltreOzeti`). Aynı süzgeç parçaları dönemsiz olarak
// (`defterSuzgecOzeti`) Excel defterinin dördüncü başlık satırına da yazılır (K-G109-15; süzgeç
// yoksa o satır yoktur); dönem, defterin kendi 'Dönem:' satırındadır.
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type FinanceItem, type FinanceItemTur } from '@shared/finance';
import type { ExcelKolon } from '../../lib/excel';
import { parayiBicimle, type DisaAktarimOzetSatiri, type DisaAktarimTanimi } from '../../lib/disa-aktarim';
import type { ExpenseRow, IncomeRow } from './api';
import type { DefterFiltresi } from './filtre';
import {
  defterKolonlari,
  defterSatirlari,
  finansDefteriIndir,
  type DefterSatiri,
  type FinansDefteriOpts,
} from './finans-excel';
import { FINANCE_METIN } from './messages';

export interface DefterMenuSatiri extends DefterSatiri {
  tur: 'gelir' | 'gider';
}

// Birleşim sırası gelir → gider; sıralama kararlıdır (Array.prototype.sort), bu yüzden aynı
// günde gelir satırları gider satırlarından ÖNCE kalır.
export function defterMenuSatirlari(
  incomes: ReadonlyArray<IncomeRow>,
  expenses: ReadonlyArray<ExpenseRow>,
  items: ReadonlyArray<FinanceItem>,
): DefterMenuSatiri[] {
  const gelirSatirlari = defterSatirlari(incomes, items, 'gelir').map(
    (satir): DefterMenuSatiri => ({ ...satir, tur: 'gelir' }),
  );
  const giderSatirlari = defterSatirlari(expenses, items, 'gider').map(
    (satir): DefterMenuSatiri => ({ ...satir, tur: 'gider' }),
  );
  return [...gelirSatirlari, ...giderSatirlari].sort((a, b) => a.tarih.getTime() - b.tarih.getTime());
}

// Tür + defterin 11 sütunu. Tutar sütunu 'para' tipine çevrilir ve başlığı 'Tutar' olur (₺
// işareti para biçimli hücrede yazılır, başlıkta tekrarlanmaz; Excel defteri kendi başlığını
// korur); `defterKolonlari()` her çağrıda YENİ nesneler kurar ve burada kopyalanarak
// değiştirilir, bu yüzden Excel defterinin kendi sütunları (Tutar 'sayi', 'Tutar (₺)')
// etkilenmez.
export function defterMenuKolonlari(): ExcelKolon<DefterMenuSatiri>[] {
  const tutarBasligi = FINANCE_METIN.excel.kolonlar.tutar;
  const turKolonu: ExcelKolon<DefterMenuSatiri> = {
    baslik: FINANCE_METIN.disaAktar.kolonlar.tur,
    tip: 'metin',
    deger: (satir) => FINANCE_METIN.disaAktar.tur[satir.tur],
  };
  const defterSutunlari = defterKolonlari().map(
    (kolon): ExcelKolon<DefterMenuSatiri> =>
      kolon.baslik === tutarBasligi ? { ...kolon, baslik: FINANCE_METIN.disaAktar.kolonlar.tutar, tip: 'para' } : kolon,
  );
  return [turKolonu, ...defterSutunlari];
}

function kurusaYuvarla(sayi: number): number {
  return Math.round(sayi * 100) / 100;
}

// Toplamlar önce kuruşa yuvarlanır, net bu yuvarlanmış toplamların farkıdır: ham toplamların
// farkı eşit tutarlarda -5,5e-17 gibi bir artık bırakabilir ve para biçimi bunu "-0,00 ₺" yazar.
export function defterOzeti(satirlar: DefterMenuSatiri[]): DisaAktarimOzetSatiri[] {
  const M = FINANCE_METIN.disaAktar.ozet;
  let gelir = 0;
  let gider = 0;
  for (const satir of satirlar) {
    if (satir.tur === 'gelir') gelir += satir.tutar;
    else gider += satir.tutar;
  }
  const gelirToplami = kurusaYuvarla(gelir);
  const giderToplami = kurusaYuvarla(gider);
  const net = kurusaYuvarla(gelirToplami - giderToplami);
  return [
    { etiket: M.gelir, deger: parayiBicimle(gelirToplami) },
    { etiket: M.gider, deger: parayiBicimle(giderToplami) },
    { etiket: M.net, deger: parayiBicimle(net) },
  ];
}

// `gelirFiltre` ve `giderFiltre` rotadaki iki defterin süzgeç durumudur (features/finance/filtre.ts).
// `incomes` ve `expenses` ZATEN süzülmüş kümelerdir: süzgeç burada yeniden uygulanmaz, rapor
// başlığındaki süzgeç özetini (K-G109-10) ve Excel defterinin dördüncü başlık satırını (K-G109-15)
// besler. `suzgecOzeti` arayüzden çıkarılmıştır: çağıran onu VERMEZ, tanım onu süzgeç durumlarından
// kurar (kalıtımla gelen isteğe bağlı alan sessizce yok sayılmasın diye).
export interface DefterTanimArgs extends Omit<FinansDefteriOpts, 'suzgecOzeti'> {
  logoUrl: string | null;
  gelirFiltre: DefterFiltresi;
  giderFiltre: DefterFiltresi;
}

// Tek defterin süzgeci → "Grup: Bağış, Kalem: Nakdi bağış, Arama: 'kermes'": yalnız dolu parçalar,
// virgülle; hiçbiri doluysa boş dize. Grup etiketi türün kendi katalogundan çözülür (gelir →
// INCOME_CATEGORIES, gider → EXPENSE_CATEGORIES; finans-excel.ts defterSatirlari ile aynı çözüm),
// kalem etiketi kalem kataloğundan; çözülemeyen slug olduğu gibi yazılır. Yalnız boşluktan oluşan
// arama boş sayılır (defterFiltrele ile aynı kırpma kuralı); terim, çocuk, takvim ve veli
// tanımlarındaki gibi tırnak içinde yazılır.
function defterSuzgecAltOzeti(
  tur: FinanceItemTur,
  filtre: DefterFiltresi,
  items: ReadonlyArray<FinanceItem>,
): string {
  const F = FINANCE_METIN.disaAktar.filtre;
  const gruplar: ReadonlyArray<{ slug: string; etiket: string }> =
    tur === 'gider' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const parcalar: string[] = [];
  if (filtre.grup !== '') {
    parcalar.push(`${F.grup}: ${gruplar.find((grup) => grup.slug === filtre.grup)?.etiket ?? filtre.grup}`);
  }
  if (filtre.kalem !== '') {
    parcalar.push(`${F.kalem}: ${items.find((oge) => oge.slug === filtre.kalem)?.etiket ?? filtre.kalem}`);
  }
  const arama = filtre.arama.trim();
  if (arama !== '') parcalar.push(`${F.arama}: '${arama}'`);
  return parcalar.join(', ');
}

// Dönemsiz süzgeç özeti: yalnız DOLU defterlerin "Gelir süzgeci: …" / "Gider süzgeci: …" parçaları,
// önce gelir sonra gider, " · " ile; iki süzgeç de boşsa boş dize. Excel defterinin dördüncü başlık
// satırıdır ve `defterFiltreOzeti`nin kuyruğunu oluşturur (K-G109-15).
export function defterSuzgecOzeti(args: Pick<DefterTanimArgs, 'gelirFiltre' | 'giderFiltre' | 'items'>): string {
  const F = FINANCE_METIN.disaAktar.filtre;
  const parcalar: string[] = [];
  const gelirAlt = defterSuzgecAltOzeti('gelir', args.gelirFiltre, args.items);
  if (gelirAlt !== '') parcalar.push(`${F.gelir}: ${gelirAlt}`);
  const giderAlt = defterSuzgecAltOzeti('gider', args.giderFiltre, args.items);
  if (giderAlt !== '') parcalar.push(`${F.gider}: ${giderAlt}`);
  return parcalar.join(' · ');
}

// Rapor başlığındaki süzgeç özeti: dönem özeti her zaman başta; ardından yalnız DOLU süzgeci olan
// defter, önce gelir sonra gider, " · " ile ("<dönem> · Gelir süzgeci: Grup: Bağış · Gider süzgeci:
// Arama: 'kırtasiye'"). İki süzgeç de boşken sonuç dönem özetinin kendisidir.
export function defterFiltreOzeti(
  args: Pick<DefterTanimArgs, 'donemOzeti' | 'gelirFiltre' | 'giderFiltre' | 'items'>,
): string {
  const suzgec = defterSuzgecOzeti(args);
  return suzgec === '' ? args.donemOzeti : `${args.donemOzeti} · ${suzgec}`;
}

export function defterTanimiOlustur(args: DefterTanimArgs): DisaAktarimTanimi<DefterMenuSatiri> {
  const M = FINANCE_METIN.disaAktar;
  return {
    belgeAdi: M.belgeAdi,
    dosyaAdiGovdesi: M.dosyaAdiGovdesi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    kampusEtiketi: args.kampusAdi,
    filtreOzeti: defterFiltreOzeti(args),
    kolonlar: defterMenuKolonlari(),
    satirlariGetir: () => Promise.resolve({ satirlar: defterMenuSatirlari(args.incomes, args.expenses, args.items) }),
    ozetOlustur: defterOzeti,
    // `args` doğrudan geçirilmez: logoUrl ve ham süzgeç durumları (gelirFiltre,
    // giderFiltre) finansDefteriIndir'in kapsamı dışındadır; süzgeçler Excel defterine dönemsiz
    // özet dizesi olarak geçer (`suzgecOzeti`, K-G109-15).
    excelIndir: () =>
      finansDefteriIndir({
        okulAdi: args.okulAdi,
        donemOzeti: args.donemOzeti,
        kampusAdi: args.kampusAdi,
        start: args.start,
        end: args.end,
        incomes: args.incomes,
        expenses: args.expenses,
        items: args.items,
        suzgecOzeti: defterSuzgecOzeti(args),
      }),
  };
}
