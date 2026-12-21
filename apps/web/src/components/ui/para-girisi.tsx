import { forwardRef } from 'react';
import { cn } from '../../lib/cn';
import { Input, type InputProps } from './input';
import { UI_METIN } from './messages';

// G113 Dalga 1 · T5 — tutar ve miktar alanları: kit Input'un sarmalayıcıları. Alan
// `type="text"` + `inputMode="decimal"`dir (mobil klavyede ondalık tuş takımı açılır;
// `type="number"` Türkçe virgüllü yazımı bozduğundan KULLANILMAZ). `pattern` özniteliği
// YOK: biçim doğrulaması sunucu ile ortak zod şeması `trSayi`dedir (packages/shared,
// @shared/sayi) — tarayıcı doğrulaması ikinci bir kural olmasın. Birim eki sağ
// kenarda, tıklamayı geçiren, ekran okuyucudan gizli bir `span`dır; alan sağ dolgu
// alır (`pr-9`). `className` kök sarmalayıcıya gider (genişlik sarmalayıcıdan gelir,
// Input `w-full`dır); `ref` input öğesine ulaşır.
export interface ParaGirisiProps extends InputProps {
  /** Alanın sağındaki birim eki (ör. ₺, kg); ekran okuyucudan gizlenir. */
  birim?: string;
}

const BirimliAlan = forwardRef<HTMLInputElement, ParaGirisiProps>(({ birim, className, ...props }, ref) => (
  <div className={cn('relative', className)}>
    <Input ref={ref} {...props} type="text" inputMode="decimal" className={birim ? 'pr-9' : undefined} />
    {birim ? (
      <span
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-body text-natural-text-secondary"
      >
        {birim}
      </span>
    ) : null}
  </div>
));
BirimliAlan.displayName = 'BirimliAlan';

// Sayı alanı: birim yalnız verilirse çizilir, varsayılan yer tutucu yoktur.
export const SayiGirisi = forwardRef<HTMLInputElement, ParaGirisiProps>(({ birim, ...props }, ref) => (
  <BirimliAlan ref={ref} birim={birim} {...props} />
));
SayiGirisi.displayName = 'SayiGirisi';

// Para alanı: birim varsayılanı ₺ eki, yer tutucu varsayılanı örnek tutardır
// (ikisi de UI_METIN.para'dan); `birim=""` eki kapatır.
export const ParaGirisi = forwardRef<HTMLInputElement, ParaGirisiProps>(
  ({ birim, placeholder, ...props }, ref) => (
    <BirimliAlan
      ref={ref}
      birim={birim ?? UI_METIN.para.birim}
      placeholder={placeholder ?? UI_METIN.para.ornek}
      {...props}
    />
  ),
);
ParaGirisi.displayName = 'ParaGirisi';
