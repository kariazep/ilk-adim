import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../../../components/ui/dialog';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Textarea } from '../../../components/ui/textarea';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { classKeys, fetchClasses } from '../../classes/api';
import { enrollApplication, LotteryDetailError } from '../api';
import { LOTTERY_METIN, mapLotteryError } from '../messages';

// features/lottery/components/enroll-dialog.tsx — Görev 11: asil (placed)
// bir başvuruyu kesin kayda dönüştürme dialogu (§7.2b "Kayda dönüştür" —
// yalnız onaylı [approved] kuranın asil satırlarında). Sınıf seçimi ELLE
// (dengeli otomatik dağıtım v1.1) — classes/detail.tsx'teki öğretmen atama
// Select'i İLE AYNI kalıp: RHF GEREKMEZ (tek alanlı basit seçim), düz
// useState + Select. `fetchClasses` MEVCUT features/classes/api'den ithal
// edilir (kontrolör netleştirmesi #3 AYNEN) — bu dialog kendi sınıf sorgusunu
// İCAT ETMEZ.
//
// G41 Kura v2 Görev 16 (§5.9) — v2: sınıf seçiminin VARSAYILANI artık
// `assignedClassId` prop'udur (results.tsx'in kurada/terfide atanan sınıfı
// coalesce ederek beslediği değer — RPC'nin KENDİ `g41_atanan_sinif` zinciri
// İLE AYNI ilke, bkz. o dosyanın yorumu). Kullanıcı BAŞKA bir sınıf seçerse
// (ya da varsayılan HİÇ yoksa herhangi bir sınıf seçerse — RPC'nin O2
// kuralı) sapma notu ZORUNLU hâle gelir; `enrollApplication` bu notu
// `deviation_note` olarak taşır. `sinif_dolu` hatası artık (Görev 16
// düzeltme turu 1 B4 sonrası — bkz. api.ts:LotteryDetailError yorumu)
// `{bekleyen_atanmis}` detayını GERÇEKTEN taşır — doluysa sayısal, (savunma
// amaçlı) boşsa genel Türkçe metin gösterilir.
export interface EnrollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  applicationId: string;
  childName: string;
  // null — bilinen bir varsayılan YOK (v1 kura ya da veri eksik): herhangi
  // bir seçim RPC'nin O2 kuralına göre yine de SAPMA sayılır, not ZORUNLUDUR.
  assignedClassId: string | null;
  onEnrolled: () => void;
}

export function EnrollDialog({
  open,
  onOpenChange,
  orgId,
  applicationId,
  childName,
  assignedClassId,
  onEnrolled,
}: EnrollDialogProps) {
  const [classId, setClassId] = useState<string | undefined>(undefined);
  const [deviationNote, setDeviationNote] = useState('');

  // Dialog HER AÇILIŞTA (aynı bileşen örneği farklı satırlar için yeniden
  // kullanılır — results.tsx'in `enrollTarget` kalıbı) varsayılan sınıfa
  // sıfırlanır; kapanışta da (aşağıdaki onOpenChange) temizlenir.
  //
  // Düzeltme turu 1 (B13, kontrolör kararı) — bağımlılık dizisi BİLEREK
  // yalnız `open`: `assignedClassId` eskiden dizideydi, bu yüzden dialog
  // AÇIKKEN arka planda bir refetch (ör. placementEventsQuery) prop'u
  // değiştirirse efekt YENİDEN tetiklenip kullanıcının SEÇTİĞİ sınıfı VE
  // henüz kaydetmediği sapma notunu SESSİZCE siliyordu. Artık yalnız
  // open geçişinde (false→true) çalışır — `assignedClassId` her çalıştığında
  // closure'dan O ANKİ değeriyle okunur.
  useEffect(() => {
    if (open) {
      setClassId(assignedClassId ?? undefined);
      setDeviationNote('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- assignedClassId BİLEREK deps'te değil: yukarıdaki B13 notu — eklenirse arka plan refetch'i kullanıcının seçtiği sınıfı/sapma notunu sessizce siler (kanıtlanmış regresyon).
  }, [open]);

  const classesQuery = useQuery({
    queryKey: classKeys.list(orgId),
    queryFn: () => fetchClasses(orgId),
    enabled: open,
  });

  const isDeviation = classId !== undefined && classId !== (assignedClassId ?? undefined);
  const notaGerekVar = isDeviation && deviationNote.trim() === '';

  const mutation = useMutation({
    mutationFn: () => enrollApplication(orgId, applicationId, classId, isDeviation ? deviationNote.trim() : undefined),
    onSuccess: () => {
      toast.success(LOTTERY_METIN.sonuclar.enrollDialog.basarili);
      setClassId(undefined);
      setDeviationNote('');
      onEnrolled();
    },
    onError: (error) => {
      // `sinif_dolu` — Görev 16 düzeltme turu 1 (B4) sonrası detay GERÇEKTEN
      // dolu gelir (api.ts:LotteryDetailError yorumu); tip koruması (`typeof
      // === 'number'`) yine de savunma amaçlı kalır.
      if (
        error instanceof LotteryDetailError &&
        error.message === 'sinif_dolu' &&
        typeof error.detail?.bekleyen_atanmis === 'number'
      ) {
        toast.error(LOTTERY_METIN.sonuclar.enrollDialog.doluDetay(error.detail.bekleyen_atanmis));
        return;
      }
      toast.error(mapLotteryError(error));
    },
  });

  const classes = classesQuery.data ?? [];
  const { enrollDialog } = LOTTERY_METIN.sonuclar;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setClassId(undefined);
          setDeviationNote('');
        }
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{enrollDialog.baslik}</DialogTitle>
          <DialogDescription>{enrollDialog.aciklama(childName)}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kayda-donustur-sinif">{enrollDialog.sinifEtiket}</Label>
            <Select value={classId} onValueChange={setClassId}>
              <SelectTrigger
                id="kayda-donustur-sinif"
                aria-label={enrollDialog.sinifEtiket}
                disabled={classesQuery.isPending || classes.length === 0}
              >
                <SelectValue placeholder={enrollDialog.sinifSecPlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {classes.map((klas) => (
                  <SelectItem key={klas.id} value={klas.id}>
                    {klas.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!classesQuery.isPending && classes.length === 0 ? (
              <p className="text-caption text-semantic-danger">{enrollDialog.sinifYok}</p>
            ) : (
              <p className="text-caption text-natural-text-muted">{enrollDialog.varsayilanNotu}</p>
            )}
          </div>
          {isDeviation ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kayda-donustur-sapma-notu">{enrollDialog.sapmaNotu.etiket}</Label>
              <Textarea
                id="kayda-donustur-sapma-notu"
                value={deviationNote}
                onChange={(e) => setDeviationNote(e.target.value)}
                rows={3}
                maxLength={500}
                error={notaGerekVar}
              />
              {notaGerekVar ? (
                <p className="text-caption text-semantic-danger">{enrollDialog.sapmaNotuZorunlu}</p>
              ) : null}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button
            type="button"
            loading={mutation.isPending}
            disabled={!classId || notaGerekVar}
            onClick={() => mutation.mutate()}
          >
            {enrollDialog.kaydet}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
