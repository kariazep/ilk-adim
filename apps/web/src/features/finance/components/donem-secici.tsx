import { format } from 'date-fns';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { DatePicker } from '../../../components/ui/date-picker';
import { Label } from '../../../components/ui/label';
import { DONEM_SECENEKLERI, type DonemSecimi, type FinansDonemi } from '../donem';
import { FINANCE_METIN } from '../messages';

// features/finance/components/donem-secici.tsx — G99 Koşu C (C5): Gelir-Gider
// ekranının başlıktaki dönem seçici — Bu ay · Geçen ay · Son 3 ay · Son 12 ay ·
// Eğitim yılı · Özel aralık. Kontrollü bileşendir: seçim ve özel aralık çağıranda
// (routes/finance/analytics.tsx) yaşar; aralığın hesabı saf `donemAraligi`dedir
// (donem.ts). "Özel aralık" seçilince iki tarih seçici görünür; ters aralık
// (başlangıç > bitiş) burada düzeltilmez, donemAraligi yer değiştirir. Gelecek
// tarih kapatılmaz (disableFuture YOK): peşin ödenen bir fatura ileri tarihli
// olabilir.
export interface DonemSeciciProps {
  secim: DonemSecimi;
  onSecim: (secim: DonemSecimi) => void;
  ozel: FinansDonemi;
  onOzel: (aralik: FinansDonemi) => void;
}

const ISO_TARIH = /^\d{4}-\d{2}-\d{2}$/;

// 'YYYY-MM-DD' ↔ Date yerel takvim bileşenleriyle çevrilir: UTC'ye çeviren bir
// tarih-metni dönüşümü günü bir geri kaydırabilirdi (donem.ts İLE AYNI ilke).
function secicideGoster(tarih: string): Date | undefined {
  if (!ISO_TARIH.test(tarih)) return undefined;
  const [yil, ay, gun] = tarih.split('-').map(Number);
  return new Date(yil, ay - 1, gun);
}

function donemSecimiMi(deger: string): deger is DonemSecimi {
  return (DONEM_SECENEKLERI as readonly string[]).includes(deger);
}

export function DonemSecici({ secim, onSecim, ozel, onOzel }: DonemSeciciProps) {
  const { donem } = FINANCE_METIN;

  return (
    <div data-testid="donem-secici" className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="finans-donem-secim">{donem.etiket}</Label>
        <Select
          value={secim}
          onValueChange={(deger) => {
            if (donemSecimiMi(deger)) onSecim(deger);
          }}
        >
          <SelectTrigger id="finans-donem-secim" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DONEM_SECENEKLERI.map((secenek) => (
              <SelectItem key={secenek} value={secenek}>
                {donem.secenekler[secenek]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {secim === 'ozel' ? (
        <>
          <div className="flex w-40 flex-col gap-1.5">
            <Label htmlFor="finans-donem-baslangic">{donem.baslangic}</Label>
            <DatePicker
              id="finans-donem-baslangic"
              value={secicideGoster(ozel.start)}
              onChange={(tarih) => {
                if (tarih) onOzel({ ...ozel, start: format(tarih, 'yyyy-MM-dd') });
              }}
            />
          </div>
          <div className="flex w-40 flex-col gap-1.5">
            <Label htmlFor="finans-donem-bitis">{donem.bitis}</Label>
            <DatePicker
              id="finans-donem-bitis"
              value={secicideGoster(ozel.end)}
              onChange={(tarih) => {
                if (tarih) onOzel({ ...ozel, end: format(tarih, 'yyyy-MM-dd') });
              }}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
