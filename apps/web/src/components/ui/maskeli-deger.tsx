import { forwardRef, useState } from 'react';
import { Button } from './button';
import { cn } from '../../lib/cn';

// components/ui/maskeli-deger.tsx — G26 Bölüm 2 Görev S5: KVKK (Kişisel
// Verilerin Korunması Kanunu) maskeli alan gösterimi + kontrollü "Göster"/
// "Gizle" aksiyonu. SAF SUNUM bileşeni — `lib/supabase` veya herhangi bir
// feature dosyası İTHAL ETMEZ (unauthorized-state.tsx/consent-badge.tsx
// emsali AYNEN: metinler prop olarak gelir, veri erişimi/RPC çağrısı
// tamamen çağıranın işidir — bkz. features/privacy/reveal-api.ts).
//
// Fail-closed davranış: `onGoster` reddedilirse (ağ/yetki hatası) `acik`
// state'i FALSE KALIR — kullanıcı hiçbir zaman "açık gibi görünen ama
// aslında güncellenmemiş" bir duruma düşmez; `onHata` çağrılır, hatayı
// bildirmek (ör. toast) çağıranın işidir. Kapatma (Gizle) ASLA bir log
// üretmez — `onGoster` YALNIZ açarken çağrılır, kapatma saf yerel state
// sıfırlamasıdır.
//
// `onGoster` YOKSA buton HİÇ RENDER EDİLMEZ, değer maskeli KALIR (S5 Ö1
// düzeltmesi — eski davranış tıklamayı doğrudan açıyordu). Bu bileşen
// `components/ui/` içinde PAYLAŞIMLIDIR: `onGoster`'ı unutan (ya da
// atlayan) bir çağrı noktası izsiz bir PII (Kişisel Veri) ifşası
// ÜRETMEMELİDİR — "log'suz göster" hiçbir zaman bilinçli bir seçenek
// DEĞİLDİR, yalnızca fark edilmemiş bir kaçak yoldur. `onGoster` gerçekten
// gerekmiyorsa (ör. reveal'ın tamamen yasak olduğu bir dal) çağıran bu
// bileşeni HİÇ KULLANMAZ, kendi düz metnini basar.
//
// Tipografi çağırana bırakılır (S5 Ö2): iç `<span>` varsayılan olarak
// SINIFSIZDIR, `degerClassName` verilmezse ebeveynin tipografisini miras
// alır — bu bileşen kendi font/renk tercihini DAYATMAZ.
export interface MaskeliDegerProps {
  maskeli: string;
  tam: string;
  onGoster?: () => Promise<void>;
  onHata?: () => void;
  gosterEtiketi: string;
  gizleEtiketi: string;
  gosterAriaLabel: string;
  gizleAriaLabel: string;
  className?: string;
  degerClassName?: string;
}

export const MaskeliDeger = forwardRef<HTMLSpanElement, MaskeliDegerProps>(
  (
    {
      maskeli,
      tam,
      onGoster,
      onHata,
      gosterEtiketi,
      gizleEtiketi,
      gosterAriaLabel,
      gizleAriaLabel,
      className,
      degerClassName,
    },
    ref,
  ) => {
    const [acik, setAcik] = useState(false);
    const [yukleniyor, setYukleniyor] = useState(false);

    async function ac() {
      // Yalnız tip-güvenliği için savunma — `onGoster` yoksa buton zaten
      // render edilmiyor, bu fonksiyon o durumda hiç çağrılamaz.
      if (!onGoster) return;
      setYukleniyor(true);
      try {
        await onGoster();
        setAcik(true);
      } catch {
        // Fail-closed — `acik` FALSE kalır, ikinci bir log/iz BIRAKILMAZ.
        onHata?.();
      } finally {
        setYukleniyor(false);
      }
    }

    function kapat() {
      setAcik(false);
    }

    return (
      <span ref={ref} className={cn('inline-flex min-w-0 max-w-full flex-wrap items-center gap-x-2 gap-y-1', className)}>
        <span className={degerClassName}>{acik ? tam : maskeli}</span>
        {maskeli && onGoster ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            loading={yukleniyor}
            aria-label={acik ? gizleAriaLabel : gosterAriaLabel}
            onClick={() => (acik ? kapat() : void ac())}
            className="print:hidden"
          >
            {acik ? gizleEtiketi : gosterEtiketi}
          </Button>
        ) : null}
      </span>
    );
  },
);
MaskeliDeger.displayName = 'MaskeliDeger';
