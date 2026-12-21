import { forwardRef } from 'react';
import type * as React from 'react';
import { Link } from 'react-router';
import { Card } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { cn } from '../../../lib/cn';
import { DASHBOARD_METIN } from '../messages';

// features/dashboard/components/yoklama-eylem-karti.tsx — G28 Adım 4 Tur 3
// · C1: öğretmenin sabah rutinini görünür kılan Yön 3 "Avuç" dilinde büyük
// eylem kartı (docs/plans/28-adim4-ekranlar.md "Tur 3"). §9.3 gereği
// dashboard'a GÖMÜLMEZ — ayrı bir SUNUM bileşeni: dashboard büyük bir dosya,
// bu bileşen showcase'te (routes/dev/showcase/imza-section.tsx) AYNI JSX'le
// statik sergilenir, kopya/drift riski doğmaz.
//
// HOOK ÇAĞIRMAZ, SORGU AÇMAZ — tüm veri `isaretlenen`/`toplam` PROP'tan
// gelir (Türkçe prop dili, sekme-cubugu.tsx/adim-patikasi.tsx emsali).
// Çağıran taraf (routes/dashboard.tsx) bu sayıları ZATEN bastığı
// `gosterilenStats` alanlarından türetir — burada EK sorgu/hesap YOK.
//
// "Durum özeti" (`ozet(isaretlenen, toplam)`, "N / M" biçiminde) kartın
// büyük/tabular-nums rakamıdır — ANCAK bu bir CANLI SAYAÇ DEĞİLDİR: prop
// olarak geçirilen iki sayıdan türetilmiş TEK SEFERLİK, statik bir özettir
// (sayfa yenilenmeden değişmez). Gerçek zamanlı güncelleme/animasyonlu
// sayaç bu adımın kapsamı DIŞINDA (G29 adayı).
export interface YoklamaEylemKartiProps extends React.HTMLAttributes<HTMLDivElement> {
  isaretlenen: number;
  toplam: number;
}

export const YoklamaEylemKarti = forwardRef<HTMLDivElement, YoklamaEylemKartiProps>(
  ({ className, isaretlenen, toplam, ...props }, ref) => {
    const K = DASHBOARD_METIN.ogretmen.yoklamaKarti;
    return (
      <Card ref={ref} className={cn('flex flex-col gap-4 p-6', className)} {...props}>
        <div className="flex flex-col gap-1">
          <h2 className="text-subtitle font-semibold text-natural-text">{K.baslik}</h2>
          <p className="text-body text-natural-text-secondary">{K.aciklama}</p>
        </div>
        <p className="text-display tabular-nums font-bold text-natural-text">{K.ozet(isaretlenen, toplam)}</p>
        {/* self-start — Card'ın flex-col'u varsayılan align-items:stretch
            uygular; child-form.tsx İLE AYNI kalıp,
            tekil butonun tam-genişlik germesini önler. */}
        <Button asChild size="lg" className="self-start">
          <Link to="/attendance">{K.eylem}</Link>
        </Button>
      </Card>
    );
  },
);
YoklamaEylemKarti.displayName = 'YoklamaEylemKarti';
