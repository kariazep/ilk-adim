import type { ReactElement } from 'react';
import { taslaklariKarsilastir } from '@shared/class-distribution';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '../../../components/ui/dialog';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { DISTRIBUTION_METIN } from '../messages';
import type { DistributionDraftResult } from '../api';

// features/distribution/components/taslak-karsilastir-dialog.tsx — G88
// Dalga C (Sonnet-B; görev kartı ADIM 5). SAF/sunum bileşeni — hook/context
// YOK (yalnız prop'lardan türetim, `sinif-karti.tsx` İLE AYNI ilke): iki
// taslağın `result.yerlesen` alanlarını `@shared/class-distribution`ın
// `taslaklariKarsilastir` (Sonnet-A — union-find aile birimleriyle AYNI
// dosyada, ama BAĞIMSIZ bir saf fonksiyon) yardımcısıyla karşılaştırır; özet
// sayıları (aynı/taşınan/yalnız A/yalnız B) + taşınan öğrencilerin tablosu.
// Ad çözümü (`cocukAdlari`/`sinifAdlari`) ÇAĞIRANDAN gelir — haritada
// olmayan bir id HAM (ör. uuid) gösterilir (sorgu pending/error iken `{}`
// geçilir, ÇÖKMEZ — çağıran `taslak-listesi.tsx` bu düşüşü garanti eder).
export interface TaslakKarsilastirDialogProps {
  a: DistributionDraftResult;
  b: DistributionDraftResult;
  cocukAdlari: Record<string, string>;
  sinifAdlari: Record<string, string>;
  open: boolean;
  onOpenChange: (acik: boolean) => void;
}

export function TaslakKarsilastirDialog({
  a,
  b,
  cocukAdlari,
  sinifAdlari,
  open,
  onOpenChange,
}: TaslakKarsilastirDialogProps): ReactElement {
  const M = DISTRIBUTION_METIN.karsilastir;
  const sonuc = taslaklariKarsilastir({ yerlesen: a.yerlesen }, { yerlesen: b.yerlesen });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{M.baslik}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Badge tone="neutral">{M.ozetAyni(sonuc.ayni)}</Badge>
            <Badge tone="info">{M.ozetTasinan(sonuc.tasinan.length)}</Badge>
            <Badge tone="warning">{M.ozetYalnizA(sonuc.yalnizA.length)}</Badge>
            <Badge tone="warning">{M.ozetYalnizB(sonuc.yalnizB.length)}</Badge>
          </div>

          {sonuc.tasinan.length === 0 ? (
            <p className="text-body text-natural-text-secondary">{M.bos}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="border-b border-natural-border-subtle text-left text-caption text-natural-text-muted">
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {M.tabloCocuk}
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {M.tabloA}
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      {M.tabloB}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sonuc.tasinan.map((satir) => (
                    <tr key={satir.childId} className="border-b border-natural-border-subtle last:border-0">
                      <td className="py-2 pr-3 text-natural-text">{cocukAdlari[satir.childId] ?? satir.childId}</td>
                      <td className="py-2 pr-3 text-natural-text-secondary">{sinifAdlari[satir.aSinif] ?? satir.aSinif}</td>
                      <td className="py-2 text-natural-text-secondary">{sinifAdlari[satir.bSinif] ?? satir.bSinif}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {M.kapat}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
