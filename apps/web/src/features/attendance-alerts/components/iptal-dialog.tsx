import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Label } from '../../../components/ui/label';
import { Textarea } from '../../../components/ui/textarea';
import { Button } from '../../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '../../../components/ui/dialog';
import { toast } from '../../../components/ui/toast';
import { cancelAttendanceAlert, type AttendanceAlertDetayRow } from '../api';
import { ATTENDANCE_ALERT_METIN, mapAttendanceAlertError, formatIptalDialogAciklama } from '../messages';

// features/attendance-alerts/components/iptal-dialog.tsx — G24 Faz 5
// (Görev 5): "İptal" akışı — `bekleyen-mazeretler.tsx`'in "red diyaloğu"
// emsali AYNEN: ham `Dialog` parçalarıyla kurulur, `ConfirmDialog`
// KULLANILMAZ (metin girişi barındırır); onay düğmesi not BOŞKEN disabled
// (gerçek kapı yine RPC'de — `cancel_attendance_alert` boş notu reddeder).
// D9 kalıcılık uyarısı diyalogda AÇIKÇA gösterilir.
const K = ATTENDANCE_ALERT_METIN.iptalDialog;

export interface IptalDialogProps {
  orgId: string;
  /** null = kapalı. */
  alert: AttendanceAlertDetayRow | null;
  onOpenChange: (open: boolean) => void;
}

export function IptalDialog({ orgId, alert, onOpenChange }: IptalDialogProps) {
  const queryClient = useQueryClient();
  const [not, setNot] = useState('');

  function kapat() {
    setNot('');
    onOpenChange(false);
  }

  const mutation = useMutation({
    mutationFn: (input: { alertId: string; iptalNotu: string }) =>
      cancelAttendanceAlert({ organizationId: orgId, alertId: input.alertId, iptalNotu: input.iptalNotu }),
    onSuccess: () => {
      // Uyarı hangi sekmeden geldiyse (bekliyor/hata) o sekme + Hatalı & İptal
      // sekmesi tazelenir — önek eşleşmesi ['org',orgId,'attendance-alerts',
      // 'detay'] TÜM `detay(...)` anahtarlarını (durumlar dizisi ne olursa
      // olsun) kapsar (bekleyen-mazeretler.tsx'teki "ham dizi" invalidate
      // kalıbının AYNISI).
      void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'attendance-alerts', 'detay'] });
      kapat();
    },
    onError: (error: unknown) => toast.error(mapAttendanceAlertError(error)),
  });

  return (
    <Dialog
      open={alert !== null}
      onOpenChange={(open) => {
        if (!open) kapat();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{K.baslik}</DialogTitle>
          <DialogDescription>{alert ? formatIptalDialogAciklama(`${alert.cocukAdi} ${alert.cocukSoyadi}`.trim()) : ''}</DialogDescription>
        </DialogHeader>

        <p className="text-caption text-semantic-danger">{K.kalicilikUyarisi}</p>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="uyari-iptal-notu" required>
            {K.notEtiketi}
          </Label>
          <Textarea id="uyari-iptal-notu" value={not} onChange={(e) => setNot(e.target.value)} rows={3} />
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{K.vazgec}</Button>
          </DialogClose>
          <Button
            variant="danger"
            disabled={not.trim() === ''}
            loading={mutation.isPending}
            onClick={() => {
              if (!alert) return;
              mutation.mutate({ alertId: alert.id, iptalNotu: not.trim() });
            }}
          >
            {K.onayla}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
