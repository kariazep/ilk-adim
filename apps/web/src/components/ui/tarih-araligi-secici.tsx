import { useId } from 'react';
import { isBefore, startOfDay, startOfMonth } from 'date-fns';
import { DatePicker } from './date-picker';
import { Label } from './label';
import { UI_METIN } from './messages';

// components/ui/tarih-araligi-secici.tsx — G113 T4. İki DatePicker + iki Label: başlangıç ve bitiş.
// Ters aralık hiç oluşmaz: bitiş takvimi başlangıç ayında başlar ve başlangıçtan önceki günler kapalıdır;
// başlangıç mevcut bitişten sonraya alınırsa bitiş sıfırlanır (üst bileşen yeniden seçtirir).
//
// `disabled`: DatePicker'ın `disabled` prop'u bir gün eşleyicisidir (anlamı değişmez), tetiği kapatan bir
// boolean DEĞİLDİR. Bileşenin tamamını kapatmak için kök `fieldset`in yerel `disabled` davranışı
// kullanılır: içindeki iki tetik düğmesi de kapanır.
export interface TarihAraligiSeciciProps {
  baslangic: Date | undefined;
  bitis: Date | undefined;
  onChange: (aralik: { baslangic?: Date; bitis?: Date }) => void;
  /** Varsayılan: UI_METIN.tarihAraligi (Başlangıç / Bitiş). */
  etiketler?: { baslangic: string; bitis: string };
  disabled?: boolean;
  error?: boolean;
}

export function TarihAraligiSecici({
  baslangic,
  bitis,
  onChange,
  etiketler = UI_METIN.tarihAraligi,
  disabled = false,
  error = false,
}: TarihAraligiSeciciProps) {
  const kimlik = useId();
  const baslangicId = `${kimlik}-baslangic`;
  const bitisId = `${kimlik}-bitis`;

  const baslangicSec = (tarih?: Date) => {
    const bitisKorunur = !tarih || !bitis || !isBefore(startOfDay(bitis), startOfDay(tarih));
    onChange({ baslangic: tarih, bitis: bitisKorunur ? bitis : undefined });
  };

  const bitisSec = (tarih?: Date) => {
    onChange({ baslangic, bitis: tarih });
  };

  return (
    <fieldset disabled={disabled} className="grid min-w-0 gap-3 sm:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor={baslangicId}>{etiketler.baslangic}</Label>
        <DatePicker id={baslangicId} value={baslangic} onChange={baslangicSec} error={error} />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor={bitisId}>{etiketler.bitis}</Label>
        <DatePicker
          id={bitisId}
          value={bitis}
          onChange={bitisSec}
          error={error}
          startMonth={baslangic ? startOfMonth(baslangic) : undefined}
          disabled={baslangic ? (gun) => isBefore(startOfDay(gun), startOfDay(baslangic)) : undefined}
        />
      </div>
    </fieldset>
  );
}
TarihAraligiSecici.displayName = 'TarihAraligiSecici';
