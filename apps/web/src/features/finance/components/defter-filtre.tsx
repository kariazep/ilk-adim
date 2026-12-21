import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, grupListesi, type FinanceItem, type FinanceItemTur } from '@shared/finance';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { BOS_FILTRE, type DefterFiltresi } from '../filtre';
import { FINANCE_METIN } from '../messages';

// features/finance/components/defter-filtre.tsx — G99 Koşu C (C5): Gelir ve Gider
// defterlerinin süzgeç çubuğu — Grup, Kalem ve Arama. Kontrollü bileşendir: süzgeç
// durumu çağıranda (liste ya da rota) yaşar, burada yalnız gösterilir ve
// `onChange` ile bildirilir; süzme işi saf `defterFiltrele`dedir (filtre.ts).
//
// Radix Select boş dize değerini KABUL ETMEZ (G66 dersi): "tümü" seçeneği bu
// sentinel değerle gösterilir ve süzgeç durumuna '' olarak yazılır.
const TUMU = '__tumu__';

// G99 C-D1 — uzun etiketli seçenekler (kırk karakteri bulan kalem adları) dar ekranda
// (320 px) listeyi taşırmasın diye satır kaydırır: `h-auto min-h-11` sabit yüksekliği
// ezer, `py-2` çok satırlı seçeneğe dikey boşluk verir. Tetikteki seçili etiket tek
// satırda kesilir; SelectValue `className` almaz (Radix yok sayar), bu yüzden kesme
// sarmalayıcı span'dadır.
const SECENEK_SINIFI = 'h-auto min-h-11 whitespace-normal py-2';

const GRUP_ETIKETLERI: Record<FinanceItemTur, ReadonlyMap<string, string>> = {
  gider: new Map<string, string>(EXPENSE_CATEGORIES.map((grup) => [grup.slug, grup.etiket])),
  gelir: new Map<string, string>(INCOME_CATEGORIES.map((grup) => [grup.slug, grup.etiket])),
};

// Kalem seçeneklerinin sırası: türün grup listesi sırası → grup içi sıra → ad.
const GRUP_SIRASI: Record<FinanceItemTur, ReadonlyMap<string, number>> = {
  gider: new Map<string, number>(grupListesi('gider').map((slug, sira) => [slug, sira])),
  gelir: new Map<string, number>(grupListesi('gelir').map((slug, sira) => [slug, sira])),
};

export interface DefterFiltreProps {
  tur: FinanceItemTur;
  items: ReadonlyArray<FinanceItem>;
  filtre: DefterFiltresi;
  onChange: (filtre: DefterFiltresi) => void;
  /** Kimliklerin ve kök `data-testid`in öneki: 'gider' | 'gelir'. */
  idOneki: string;
}

export function DefterFiltre({ tur, items, filtre, onChange, idOneki }: DefterFiltreProps) {
  const metin = tur === 'gider' ? FINANCE_METIN.liste.filtre : FINANCE_METIN.gelirListe.filtre;
  const pasifEtiketi =
    tur === 'gider' ? FINANCE_METIN.ekle.alanlar.kalem.pasif : FINANCE_METIN.gelirEkle.alanlar.kalem.pasif;
  const grupEtiketleri = GRUP_ETIKETLERI[tur];
  const grupSirasi = GRUP_SIRASI[tur];

  // Kalem seçenekleri: türün AKTİF kalemleri; bir grup seçiliyse yalnız o grubun
  // kalemleri. Süzgeçte seçili kalem sonradan pasifleşmişse seçili değer boş
  // görünmesin diye (pasif) etiketiyle listede KALIR.
  const kalemler = items
    .filter(
      (item) =>
        item.tur === tur &&
        (item.aktif || item.slug === filtre.kalem) &&
        (filtre.grup === '' || item.grup === filtre.grup),
    )
    .sort(
      (a, b) =>
        (grupSirasi.get(a.grup) ?? grupSirasi.size) - (grupSirasi.get(b.grup) ?? grupSirasi.size) ||
        a.sira - b.sira ||
        a.etiket.localeCompare(b.etiket, 'tr'),
    );

  const filtreDolu = filtre.grup !== '' || filtre.kalem !== '' || filtre.arama !== '';

  function grupDegisti(deger: string) {
    const grup = deger === TUMU ? '' : deger;
    // Seçili kalem yeni grubun dışında kalıyorsa kalem süzgeci sıfırlanır; tüm
    // gruplara dönüşte kalem korunur.
    const kalemKapsamda =
      grup === '' || filtre.kalem === '' || items.some((item) => item.slug === filtre.kalem && item.grup === grup);
    onChange({ ...filtre, grup, kalem: kalemKapsamda ? filtre.kalem : '' });
  }

  return (
    <div data-testid={`defter-filtre-${idOneki}`} className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor={`${idOneki}-filtre-grup`}>{metin.grup}</Label>
        <Select value={filtre.grup === '' ? TUMU : filtre.grup} onValueChange={grupDegisti}>
          <SelectTrigger id={`${idOneki}-filtre-grup`}>
            <span className="min-w-0 truncate">
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TUMU} className={SECENEK_SINIFI}>
              {metin.tumGruplar}
            </SelectItem>
            {grupListesi(tur).map((slug) => (
              <SelectItem key={slug} value={slug} className={SECENEK_SINIFI}>
                {grupEtiketleri.get(slug) ?? slug}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor={`${idOneki}-filtre-kalem`}>{metin.kalem}</Label>
        <Select
          value={filtre.kalem === '' ? TUMU : filtre.kalem}
          onValueChange={(deger) => onChange({ ...filtre, kalem: deger === TUMU ? '' : deger })}
        >
          <SelectTrigger id={`${idOneki}-filtre-kalem`}>
            <span className="min-w-0 truncate">
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TUMU} className={SECENEK_SINIFI}>
              {metin.tumKalemler}
            </SelectItem>
            {kalemler.map((item) => (
              <SelectItem key={item.slug} value={item.slug} className={SECENEK_SINIFI}>
                {item.aktif ? item.etiket : `${item.etiket} ${pasifEtiketi}`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor={`${idOneki}-filtre-arama`}>{metin.arama}</Label>
        <Input
          id={`${idOneki}-filtre-arama`}
          value={filtre.arama}
          onChange={(olay) => onChange({ ...filtre, arama: olay.target.value })}
          placeholder={metin.aramaYerTutucu}
        />
      </div>

      {filtreDolu ? (
        <div className="flex justify-end sm:col-span-3">
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(BOS_FILTRE)}>
            {metin.temizle}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
