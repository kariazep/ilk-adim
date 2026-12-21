import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import { childrenKeys } from '../../children/api';
import { useLocations } from '../../../hooks/use-locations';
import { locationKeys, fetchChildLocationId, transferChild } from '../api';
import { LOCATIONS_METIN, mapLocationError } from '../messages';

// features/locations/components/nakil-dialog.tsx — G20 Faz 4C: çocuk
// detayının "Nakil et" diyaloğu (transfer_child RPC'si). `ConfirmDialog`
// (yalnız sabit başlık/açıklama/onay taşır) KULLANILMAZ — hedef kampüs
// SEÇİMİ gerektiğinden kampus-form-dialog.tsx/class-form-dialog.tsx İLE AYNI
// kontrollü `Dialog` kompozisyonu kurulur (routes/children/detail.tsx'teki
// "state → buton → mutation → dialog" ZİNCİRİNİN yapısı AYNEN korunur —
// yalnız diyaloğun İÇERİĞİ, seçim gerektirdiğinden, sabit-metin
// ConfirmDialog'un DEĞİL bu bileşenin işidir).
//
// Hedef listesi: yalnız AKTİF kampüsler, çocuğun MEVCUT kampüsü HARİÇ.
// Mevcut kampüs features/children/api.ts'te YOK (kapsam dışı, dokunulmadı)
// — bu yüzden dar `fetchChildLocationId` (features/locations/api.ts) burada
// AYRICA sorgulanır.
export interface NakilDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  childId: string;
}

export function NakilDialog({ open, onOpenChange, orgId, childId }: NakilDialogProps) {
  const queryClient = useQueryClient();
  const { locations } = useLocations();
  const [targetId, setTargetId] = useState<string | undefined>(undefined);

  const currentLocationQuery = useQuery({
    queryKey: [...locationKeys.list(orgId), 'child', childId, 'current'],
    queryFn: () => fetchChildLocationId(orgId, childId),
    enabled: open,
  });

  const hedefler = locations.filter((l) => l.isActive && l.id !== currentLocationQuery.data);

  const mutation = useMutation({
    mutationFn: () => transferChild(childId, targetId as string),
    onSuccess: () => {
      toast.success(LOCATIONS_METIN.nakil.basarili);
      // Kart açık gereği — üç invalidation: çocuk detayı, children listesi
      // öneki, kampüs listesi.
      void queryClient.invalidateQueries({ queryKey: childrenKeys.detail(orgId, childId) });
      void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'children'] });
      void queryClient.invalidateQueries({ queryKey: locationKeys.list(orgId) });
      setTargetId(undefined);
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(mapLocationError(error));
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setTargetId(undefined);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{LOCATIONS_METIN.nakil.baslik}</DialogTitle>
          <DialogDescription>{LOCATIONS_METIN.nakil.uyari}</DialogDescription>
        </DialogHeader>
        {currentLocationQuery.isPending ? (
          <Skeleton className="h-11 w-full" />
        ) : (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nakil-hedef-kampus">{LOCATIONS_METIN.nakil.hedefEtiket}</Label>
            <Select value={targetId} onValueChange={setTargetId}>
              <SelectTrigger id="nakil-hedef-kampus" aria-label={LOCATIONS_METIN.nakil.hedefEtiket}>
                <SelectValue placeholder={LOCATIONS_METIN.nakil.hedefPlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {hedefler.map((location) => (
                  <SelectItem key={location.id} value={location.id}>
                    {location.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hedefler.length === 0 ? (
              <p className="text-caption text-natural-text-muted">{LOCATIONS_METIN.nakil.hedefYok}</p>
            ) : null}
          </div>
        )}
        <DialogFooter>
          <Button
            type="button"
            disabled={!targetId}
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {LOCATIONS_METIN.nakil.onayla}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
