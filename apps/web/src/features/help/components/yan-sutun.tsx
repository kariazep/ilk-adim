import { useId } from 'react';
import { Button } from '../../../components/ui/button';
import { Card, CardTitle } from '../../../components/ui/card';
import type { YardimSss } from '../api';
import { YARDIM_METIN } from '../messages';

// features/help/components/yan-sutun.tsx — Yardım Merkezi'nin sağ sütunu:
// "Sık sorulanlar" kartı (adlı bölge; bir soruya tıklayınca sayfa ilgili konuyu
// açar). "Çözülmedi mi?" kartı Y4-9b'de kalktı (Kurucu/Yönetici onu Y3-2b'den beri
// görmüyordu; uygulamaya artık yalnız onlar girer).
export interface YanSutunProps {
  sss: YardimSss[];
  onSoruSec: (konuId: string) => void;
}

export function YanSutun({ sss, onSoruSec }: YanSutunProps) {
  const baslikId = useId();

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {sss.length > 0 ? (
        <Card role="region" aria-labelledby={baslikId} className="flex flex-col gap-1 p-4">
          {/* CardTitle varsayılanı h2 (card.tsx G93-B) — sayfa h1'inden sonraki
              İLK başlık kademesini burada doldurur; `as="h3"` seviye atlardı. */}
          <CardTitle id={baslikId} className="pb-2">
            {YARDIM_METIN.sss.baslik}
          </CardTitle>
          <ul className="flex flex-col">
            {sss.map((soru) => (
              <li key={soru.id} className="border-t border-natural-border-subtle first:border-t-0">
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto min-h-touch w-full justify-start whitespace-normal py-2 text-left"
                  onClick={() => onSoruSec(soru.konuId)}
                >
                  {soru.soru}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
