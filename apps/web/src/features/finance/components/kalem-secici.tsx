import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  grupListesi,
  type FinanceItem,
  type FinanceItemTur,
} from '@shared/finance';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select';
import { FINANCE_METIN } from '../messages';

// features/finance/components/kalem-secici.tsx — G99 Koşu C (C2): gider ve gelir
// formlarının gruplu kalem seçicisi (spec §6.2). Radix Select + SelectGroup/
// SelectLabel: en üstte "Sık kullanılanlar" (görünen defterde en çok geçen
// kalemler), altında türün grup listesi sırasıyla grup başlıkları ve aktif
// kalemler. Grup başlıkları @shared/finance etiketleridir (kodda yeniden
// yazılmaz); kalem adları katalogdan (finance_items) gelir.
//
// Her kalem listede TEK kez bulunur: sık kullanılanlar bölümündeki kalem kendi
// grubunda YİNELENMEZ. Radix Select aynı değere sahip iki SelectItem'de seçili
// metni tetiğe iki kez basar ve erişilebilir ad sorguları çift eşleşir.
//
// Pasif kalem: yeni seçime kapalıdır, YALNIZ kaydın mevcut kalemi pasifleşmişse
// (düzenleme) o kalem kendi grubunda "(pasif)" ekiyle görünür — başka pasif
// kalem gösterilmez. save_expense/save_income pasif kalemi yalnız kalem
// DEĞİŞMİYORSA kabul eder.
export interface KalemSeciciProps {
  tur: FinanceItemTur;
  items: ReadonlyArray<FinanceItem>;
  sikKullanilanlar: ReadonlyArray<string>;
  value: string;
  onChange: (slug: string) => void;
  onBlur?: () => void;
  id?: string;
  error?: boolean;
  'aria-describedby'?: string;
  disabled?: boolean;
}

export interface KalemGrubu {
  baslik: string;
  kalemler: FinanceItem[];
}

function kalemMetinleri(tur: FinanceItemTur) {
  return tur === 'gider' ? FINANCE_METIN.ekle.alanlar.kalem : FINANCE_METIN.gelirEkle.alanlar.kalem;
}

// Grubun kullanıcıya gösterilen adı (EXPENSE_CATEGORIES / INCOME_CATEGORIES).
// Formlardaki salt-okunur grup pili de bu etiketi kullanır.
export function grupEtiketi(tur: FinanceItemTur, grup: string): string {
  const liste: ReadonlyArray<{ slug: string; etiket: string }> =
    tur === 'gider' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  return liste.find((g) => g.slug === grup)?.etiket ?? grup;
}

function kalemSirala(a: FinanceItem, b: FinanceItem): number {
  return a.sira - b.sira || a.etiket.localeCompare(b.etiket, 'tr');
}

// SAF grup kurucusu (birim testlenir). Sıra: (1) varsa "Sık kullanılanlar"
// (verilen sırayla; yalnız türü eşleşen AKTİF kalemler, tekrarsız), (2) türün
// grup listesi sırasıyla her grup — aktif kalemler + seçili slug pasifse o
// kalem, `sira` artan, eşitlikte etiket Türkçe sıralı; boş grup atlanır.
// Grubu türün grup listesinde olmayan kalem yok sayılır.
export function kalemGruplari(
  tur: FinanceItemTur,
  items: ReadonlyArray<FinanceItem>,
  sikKullanilanlar: ReadonlyArray<string>,
  secili: string,
): KalemGrubu[] {
  const adaylar = items.filter((item) => item.tur === tur);
  const gruplar: KalemGrubu[] = [];

  const sik: FinanceItem[] = [];
  const sikSlug = new Set<string>();
  for (const slug of sikKullanilanlar) {
    if (sikSlug.has(slug)) continue;
    const kalem = adaylar.find((item) => item.slug === slug);
    if (kalem?.aktif) {
      sik.push(kalem);
      sikSlug.add(slug);
    }
  }
  if (sik.length > 0) gruplar.push({ baslik: kalemMetinleri(tur).sikKullanilanlar, kalemler: sik });

  for (const grup of grupListesi(tur)) {
    const kalemler = adaylar
      .filter((item) => item.grup === grup && !sikSlug.has(item.slug) && (item.aktif || item.slug === secili))
      .sort(kalemSirala);
    if (kalemler.length > 0) gruplar.push({ baslik: grupEtiketi(tur, grup), kalemler });
  }
  return gruplar;
}

export function KalemSecici({
  tur,
  items,
  sikKullanilanlar,
  value,
  onChange,
  onBlur,
  id,
  error,
  'aria-describedby': ariaDescribedBy,
  disabled,
}: KalemSeciciProps) {
  const metin = kalemMetinleri(tur);
  const gruplar = kalemGruplari(tur, items, sikKullanilanlar, value);

  // value '' → Radix yer tutucuyu gösterir (kök boş dizeyi kabul eder); SelectItem'e
  // ASLA '' verilmez (G66 dersi).
  //
  // G99 C-D1 — dar ekranda (320 px) uzun kalem etiketi listeyi taşırmasın: seçenekler
  // satır kaydırır (`h-auto min-h-11` sabit yüksekliği ezer; SelectContent genişliği
  // görünüm alanıyla sınırlıdır) ve tetikteki seçili etiket tek satırda kesilir.
  // SelectValue `className` almaz (Radix yok sayar), bu yüzden kesme sarmalayıcı span'dadır.
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger
        id={id}
        error={error}
        aria-describedby={ariaDescribedBy}
        onBlur={onBlur}
        data-testid="kalem-secici"
      >
        <span className="min-w-0 truncate">
          <SelectValue placeholder={metin.yerTutucu} />
        </span>
      </SelectTrigger>
      <SelectContent>
        {gruplar.map((grup) => (
          <SelectGroup key={grup.baslik}>
            <SelectLabel>{grup.baslik}</SelectLabel>
            {grup.kalemler.map((kalem) => (
              <SelectItem key={kalem.slug} value={kalem.slug} className="h-auto min-h-11 whitespace-normal py-2">
                {kalem.aktif ? kalem.etiket : `${kalem.etiket} ${metin.pasif}`}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
