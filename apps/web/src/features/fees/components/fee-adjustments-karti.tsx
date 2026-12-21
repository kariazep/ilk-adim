import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { formatTutar } from '@shared/fees';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import { feeKeys, fetchFeeAdjustments, deleteFeeAdjustment, type FeeAdjustment } from '../api';
import { FEES_METIN, mapFeeError } from '../messages';
import { FeeAdjustmentDialog } from './fee-adjustment-dialog';

// features/fees/components/fee-adjustments-karti.tsx — G89-B: çocuğa kalıcı
// indirim/ek kalem tanımlarının kartı (routes/children/detail.tsx "Aidat"
// sekmesi). Bu dosya İKİ export verir:
//
// - `FeeAdjustmentListesi` — SAF bileşen (hook YOK), showcase (routes/dev/
//   showcase/aidat-kalemler-section.tsx) DAHİL her yerde dosya-içi/sabit
//   fikstürle mount edilebilir.
// - `FeeAdjustmentsKarti` — kartın KENDİSİ (useQuery/useMutation),
//   çağıranı children/detail.tsx'in "Aidat" sekmesidir.
const KATEGORI_PILL_SINIF =
  'inline-flex h-6 items-center rounded-lg bg-natural-accent/10 px-2 text-caption font-semibold text-natural-accent';

export interface FeeAdjustmentListesiProps {
  tanimlar: FeeAdjustment[];
  onDuzenle: (tanim: FeeAdjustment) => void;
  onSil: (tanim: FeeAdjustment) => void;
}

export function FeeAdjustmentListesi({ tanimlar, onDuzenle, onSil }: FeeAdjustmentListesiProps) {
  const { duzeltme: metin } = FEES_METIN;

  return (
    <ul className="flex flex-col gap-2">
      {tanimlar.map((tanim) => (
        <li
          key={tanim.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-natural-border-subtle p-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            {/* Tür bir KATEGORİ etiketidir (§9.4) — Badge/semantic tone
                ALMAZ, accent pill kullanılır (routes/classes/index.tsx
                KampusRozeti kalıbı). */}
            <span className={KATEGORI_PILL_SINIF}>{metin.turEtiketleri[tanim.tur]}</span>
            <span className="text-body font-semibold text-natural-text">{tanim.ad}</span>
            <span className="text-body text-natural-text-secondary">
              {tanim.hesap === 'yuzde' ? metin.kart.yuzdeDeger(tanim.deger) : formatTutar(tanim.deger)}
            </span>
            <span className="text-caption text-natural-text-muted">{tanim.academicYear ?? metin.herYil}</span>
            {!tanim.isActive ? <Badge tone="neutral">{metin.kart.pasif}</Badge> : null}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              aria-label={metin.kart.duzenleAria(tanim.ad)}
              onClick={() => onDuzenle(tanim)}
            >
              {metin.duzenle}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={metin.kart.silAria(tanim.ad)}
              onClick={() => onSil(tanim)}
            >
              {metin.sil}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export interface FeeAdjustmentsKartiProps {
  orgId: string;
  childId: string;
}

export function FeeAdjustmentsKarti({ orgId, childId }: FeeAdjustmentsKartiProps) {
  const queryClient = useQueryClient();
  const { duzeltme: metin } = FEES_METIN;
  const [dialogAcik, setDialogAcik] = useState(false);
  const [duzenlenenTanim, setDuzenlenenTanim] = useState<FeeAdjustment | null>(null);
  const [silinecekTanim, setSilinecekTanim] = useState<FeeAdjustment | null>(null);

  const query = useQuery({
    queryKey: feeKeys.adjustments(orgId, childId),
    queryFn: () => fetchFeeAdjustments(orgId, childId),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: feeKeys.adjustments(orgId, childId) });
    void queryClient.invalidateQueries({ queryKey: feeKeys.childFees(orgId, childId) });
  };

  const deleteMutation = useMutation({
    mutationFn: (tanim: FeeAdjustment) => deleteFeeAdjustment(orgId, tanim.id),
    onSuccess: () => {
      toast.success(metin.basariliSil);
      invalidateAll();
      setSilinecekTanim(null);
    },
    onError: (error) => {
      toast.error(mapFeeError(error));
    },
  });

  function ekleTiklandi() {
    setDuzenlenenTanim(null);
    setDialogAcik(true);
  }

  function duzenleTiklandi(tanim: FeeAdjustment) {
    setDuzenlenenTanim(tanim);
    setDialogAcik(true);
  }

  const tanimlar = query.data ?? [];

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{metin.baslik}</CardTitle>
        <Button size="sm" onClick={ekleTiklandi}>{metin.ekle}</Button>
      </CardHeader>
      <CardContent>
        {query.isPending ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : query.isError ? (
          <EmptyState
            title={metin.kart.hata.baslik}
            description={metin.kart.hata.aciklama}
            action={<Button onClick={() => void query.refetch()}>{FEES_METIN.hata.tekrarDene}</Button>}
          />
        ) : tanimlar.length === 0 ? (
          <EmptyState title={metin.bos.baslik} description={metin.bos.aciklama} />
        ) : (
          <FeeAdjustmentListesi
            tanimlar={tanimlar}
            onDuzenle={duzenleTiklandi}
            onSil={setSilinecekTanim}
          />
        )}
      </CardContent>

      <FeeAdjustmentDialog
        key={duzenlenenTanim?.id ?? 'yeni'}
        open={dialogAcik}
        onOpenChange={setDialogAcik}
        orgId={orgId}
        childId={childId}
        tanim={duzenlenenTanim}
      />

      <ConfirmDialog
        open={silinecekTanim !== null}
        onOpenChange={(open) => {
          if (!open) setSilinecekTanim(null);
        }}
        title={metin.kart.silOnay.baslik}
        description={metin.kart.silOnay.aciklama}
        confirmLabel={metin.kart.silOnay.onayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (silinecekTanim) deleteMutation.mutate(silinecekTanim);
        }}
      />
    </Card>
  );
}
