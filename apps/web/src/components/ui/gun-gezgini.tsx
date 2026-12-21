import { addDays, differenceInCalendarDays, isSameDay, startOfDay, subDays } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';
import { DatePicker } from './date-picker';
import { UI_METIN } from './messages';

// components/ui/gun-gezgini.tsx — G113 T4. Günlük ekranlar (yoklama, günlük rapor) için tek gün seçici:
// önceki gün · tarih seçici · sonraki gün · bugün. Yoklama gibi ekranlar her gün birkaç kez gün
// değiştirir; takvimi açmadan bir gün ileri / geri gitmek ana akıştır.
// `disableFuture` DatePicker'ın aynı adlı prop'u gibidir: bugün DAHİL seçilebilir, yarından itibaren kapalıdır;
// bu durumda değer bugün (ya da sonrası) iken "Sonraki gün" kapanır.
export interface GunGezginiProps {
  value: Date;
  onChange: (tarih: Date) => void;
  disableFuture?: boolean;
  /** Tarih tetiğinin id'si — dışarıdaki bir Label'ın htmlFor'u buna bağlanır. */
  id?: string;
}

export function GunGezgini({ value, onChange, disableFuture = false, id }: GunGezginiProps) {
  const bugun = new Date();
  const sonrakiKapali = disableFuture && differenceInCalendarDays(value, bugun) >= 0;
  const bugunSecili = isSameDay(value, bugun);

  return (
    <div role="group" aria-label={UI_METIN.gunGezgini.aria} className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        aria-label={UI_METIN.gunGezgini.onceki}
        onClick={() => onChange(subDays(value, 1))}
      >
        <ChevronLeft aria-hidden className="size-4" />
      </Button>
      <DatePicker
        id={id}
        value={value}
        disableFuture={disableFuture}
        // Seçili güne yeniden tıklamak DatePicker'da seçimi temizler (undefined); gün gezgini her zaman
        // bir gün gösterir, bu yüzden temizleme bildirimi yok sayılır.
        onChange={(tarih) => {
          if (tarih) onChange(tarih);
        }}
        className="w-auto"
      />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        aria-label={UI_METIN.gunGezgini.sonraki}
        disabled={sonrakiKapali}
        onClick={() => onChange(addDays(value, 1))}
      >
        <ChevronRight aria-hidden className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={bugunSecili}
        onClick={() => onChange(startOfDay(new Date()))}
      >
        {UI_METIN.gunGezgini.bugun}
      </Button>
    </div>
  );
}
GunGezgini.displayName = 'GunGezgini';
