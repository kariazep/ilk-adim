import { forwardRef } from 'react';
import type * as React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib/cn';
import { rozetIkonu, type BadgeTone } from './badge';

// components/ui/muhur-rozet.tsx — G28 Adım 2 Cephe 2, Kompozisyon yönü A
// "Mühürlü Defter"in imza öğesi (docs/audit/10-tasarim-denetimi.md §4 Yön 1
// "İmza öğesi": ödeme/onay durumları düz badge yerine hafif döndürülmüş,
// çift-çizgili çerçeveli "damga" görünümü). Badge'in 5-tone SÖZLEŞMESİ AYNEN
// geçerli — `tone` ZORUNLU prop, `BadgeTone` TEK kaynaktan (./badge) import
// edilir, burada YENİDEN TANIMLANMAZ (§9.4). AYRI dosya (bundle gerekçesi —
// kullanılmadıkça entry'ye girmez). Ekran bağlaması Adım 4'te; bu adımda
// yalnız showcase'te sergilenir.
//
// TONE ÇİFTİ (bağlayıcı — apps/web/tests/kontrast.test.ts'te ölçülü
// doğrulanır): Damga `danger` tonu düz `semantic-danger-bg` zeminle başladı:
// 4.52:1 (AA). G28 Adım 4 Tur 2 C5a'da Badge de aynı çifte geçti; iki
// bileşen artık AYNI `danger-bg` zeminini kullanır (eski `/10` kompoziti
// 4.28:1 taşıyordu, AA-altıydı — terk edildi). Diğer dört tone (success/
// warning/info/neutral) Badge ile BİREBİR AYNI çift. Koyu temada beşi de AA
// (8.55/6.62/6.57/8.15/9.96).
//
// G113 Dalga 1 · T3 (D18) — durum ikonu: Badge ile AYNI `ikon` prop'u ve AYNI
// ton → ikon eşlemesi (`rozetIkonu`, ./badge — tek yer): danger ve warning
// varsayılanda ikon taşır. Kök yalnız `gap-1` kazanır; Badge'in `rozet-kenarlik`
// sınıfı BİLEREK YOK — zorlu renk kipindeki katmansız kural mührün
// `border-4 border-double border-current` çerçevesini 1 px düz çizgiyle ezerdi
// (mühür zaten kenarlıklıdır).
export interface MuhurRozetProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone: BadgeTone;
  /** Durum ikonu: `true` (varsayılan) ton varsayılanı, `false` / `null` kapalı, başka düğüm olduğu gibi. */
  ikon?: boolean | React.ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: 'bg-semantic-success-bg text-semantic-success',
  warning: 'bg-semantic-warning-bg text-semantic-warning',
  // Badge'in `bg-semantic-danger/10`'undan BİLİNÇLİ ayrılır — yukarıdaki yorum.
  danger: 'bg-semantic-danger-bg text-semantic-danger',
  info: 'bg-semantic-info-bg text-semantic-info-text',
  neutral: 'bg-semantic-neutral-bg text-semantic-neutral',
};

// Çift-çizgili çerçeve: `border-4 border-double` (3 piksellik keyfi (arbitrary)
// bir kalınlık değeri design-guard'ın ARBITRARY_PX kuralına takılırdı;
// `border-double` 3px'in altında düz görünür — `border-4` tek token-güvenli
// yol). `border-current`: çerçeve
// rengi = metin rengi = tone rengi. `-rotate-1`: SABİT hafif dönme (Tailwind
// yerleşiği, arbitrary `rotate-[-1.5deg]` DEĞİL) — statik transform,
// ANİMASYON DEĞİL, `prefers-reduced-motion`'dan ETKİLENMEZ. `tracking-
// wide(r)` KULLANILMAZ (design-guard yasaklı); "damga" hissi çerçeveden
// gelir — `⟨ ⟩` karakteri KULLANILMAZ. `<html lang="tr">` ayarlı olduğundan
// `uppercase` Türkçe büyütme kurallarını (i→İ) uygular; etiketi TÜKETİCİ
// verir (children), bileşen metin gömmez.
const muhurRozetVariants = cva(
  'inline-flex items-center gap-1 rounded-lg border-4 border-double border-current px-3 py-1 ' +
    '-rotate-1 text-caption font-semibold uppercase',
  { variants: { tone: TONE_CLASSES } },
);

export const MuhurRozet = forwardRef<HTMLSpanElement, MuhurRozetProps>(
  ({ className, tone, ikon = true, children, ...props }, ref) => (
    <span ref={ref} className={cn(muhurRozetVariants({ tone }), className)} {...props}>
      {rozetIkonu(tone, ikon)}
      {children}
    </span>
  ),
);
MuhurRozet.displayName = 'MuhurRozet';
