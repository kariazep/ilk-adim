import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Check, X } from 'lucide-react';
import { STAFF_LEAVE_STATUSES, type StaffLeaveStatus } from '@shared/leave';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Label } from '../../../components/ui/label';
import { Textarea } from '../../../components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '../../../components/ui/tabs';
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
import { leaveKeys, resolveStaffLeave, leaveSureGunSayisi, type StaffLeaveRow } from '../api';
import { LEAVE_METIN, LEAVE_STATUS_TONE, mapLeaveError, izinTuruEtiket, formatIzinTarihAraligi } from '../messages';

const TUMU = 'all' as const;
type FiltreDegeri = StaffLeaveStatus | typeof TUMU;

// features/leave/components/izin-listesi.tsx — Dalga 4 (operasyon) Görev 5
// Adım 1: "İzin Talepleri" dökümü (LeaveSection.tsx :288-404 klonu; eski uygulama, silindi). Durum
// filtre pill'leri calendar/index.tsx'in "tip sekmesi filtreler" segment
// kalıbı (Tabs + TabsList/TabsTrigger, TabsContent YOK — TEK paylaşılan
// listeye karşılık gelir; o liste kapsayıcısı G98 A4'ten beri `useId` ile
// bağlanan tek sekme paneli). Red akışı bekleyen-mazeretler.tsx/kisiler-bolumu.tsx
// İLE AYNI: `ConfirmDialog` KULLANILMAZ (metin girişi barındırır, o komponent
// yalnız title/description/onConfirm alır) — ham `Dialog` parçalarıyla
// kurulur, onay butonu red notu BOŞKEN disabled (gerçek kapı yine RPC'de,
// resolve_staff_leave redde boş notu `gecersiz_girdi` ile reddeder).
// "Sil" YOK — G4'ün RPC yüzeyinde bir delete_staff_leave YOK (kaynak sayımı
// spec'i yener, staff-members/messages.ts'teki hard-delete→arşivleme
// dönüşümüyle AYNI ilke, rapora bkz.).
export interface IzinListesiProps {
  orgId: string;
  leaves: StaffLeaveRow[];
}

export function IzinListesi({ orgId, leaves }: IzinListesiProps) {
  const queryClient = useQueryClient();
  const [filtre, setFiltre] = useState<FiltreDegeri>(TUMU);
  const [redDialog, setRedDialog] = useState<StaffLeaveRow | null>(null);
  const [redNotu, setRedNotu] = useState('');
  // G98 A4 — süzülen liste kapsayıcısının (durum sekmelerinin tek paneli) kimliği.
  const listeId = useId();

  function invalidateListe() {
    void queryClient.invalidateQueries({ queryKey: leaveKeys.list(orgId) });
  }

  // gecersiz_durum = talep başka bir pencerede zaten çözülmüş (yarış) — D3
  // final-fix kalıbı AYNEN: metin "liste güncellendi" DİYORSA gerçekten
  // güncellenmeli.
  function handleError(error: unknown) {
    toast.error(mapLeaveError(error));
    if (error instanceof Error && error.message.includes('gecersiz_durum')) {
      invalidateListe();
    }
  }

  const resolveMutation = useMutation({
    mutationFn: (input: { leaveId: string; approve: boolean; note: string | null }) =>
      resolveStaffLeave({ organizationId: orgId, leaveId: input.leaveId, approve: input.approve, note: input.note }),
    onSuccess: (_data, variables) => {
      toast.success(variables.approve ? LEAVE_METIN.liste.basari.onaylandi : LEAVE_METIN.liste.basari.reddedildi);
      setRedDialog(null);
      setRedNotu('');
      invalidateListe();
    },
    onError: handleError,
  });

  const filtered = filtre === TUMU ? leaves : leaves.filter((leave) => leave.status === filtre);
  const { liste } = LEAVE_METIN;

  return (
    <Card data-testid="izin-listesi-karti">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        {/* G30 Faz 4c (§0.B) — kart başlığı v2 diline geçti. */}
        <CardTitle className="flex items-center gap-2 font-display font-bold">
          <CalendarClock size={16} aria-hidden className="text-natural-sage" />
          {liste.baslik}
        </CardTitle>
        <span className="text-caption font-semibold text-natural-text-secondary">{liste.sayacEtiket(filtered.length)}</span>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Tabs value={filtre} onValueChange={(value) => setFiltre(value as FiltreDegeri)}>
          <TabsList className="flex-wrap">
            <TabsTrigger value={TUMU} aria-controls={listeId}>{liste.filtre.tumu}</TabsTrigger>
            {STAFF_LEAVE_STATUSES.map((status) => (
              <TabsTrigger key={status} value={status} aria-controls={listeId}>
                {LEAVE_METIN.durum[status]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div id={listeId} role="tabpanel">
          {leaves.length === 0 ? (
            <EmptyState icon={<CalendarClock size={28} aria-hidden />} title={liste.bos.baslik} />
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-body text-natural-text-secondary">{liste.aramaSonucuYok}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {filtered.map((leave) => (
                <li
                  key={leave.id}
                  data-testid="izin-satiri"
                  data-status={leave.status}
                  className="flex flex-col gap-2 rounded-2xl border border-natural-border-subtle p-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-body font-semibold text-natural-text">
                      <span className="truncate">
                        {leave.staffName} · {izinTuruEtiket(leave.type)}
                      </span>
                      <Badge tone={LEAVE_STATUS_TONE[leave.status]}>{LEAVE_METIN.durum[leave.status]}</Badge>
                    </p>
                    <p className="text-caption text-natural-text-secondary">
                      {formatIzinTarihAraligi(leave.startDate, leave.endDate)} ·{' '}
                      {liste.sureEtiket(leaveSureGunSayisi(leave.startDate, leave.endDate))}
                    </p>
                    {leave.note ? <p className="mt-1 text-caption text-natural-text-secondary">{leave.note}</p> : null}
                    {leave.status === 'rejected' && leave.resolutionNote ? (
                      <p className="mt-1 text-caption text-semantic-danger">
                        {liste.redNotuEtiketi}: {leave.resolutionNote}
                      </p>
                    ) : null}
                  </div>

                  {leave.status === 'pending' ? (
                    <div className="flex shrink-0 gap-2">
                      {/* G93-B-2 C2 — satır başına tek primary: "Onayla" variant'sız
                          (primary). "Reddet" yalnız onay diyaloğunu AÇAR (mutasyonu
                          doğrudan çalıştırmaz) → dangerSecondary; gerçek red
                          mutasyonu aşağıdaki DialogFooter'da dolu danger'da kalır. */}
                      <Button
                        type="button"
                        size="md"
                        aria-label={liste.onaylaAria(leave.staffName)}
                        loading={
                          resolveMutation.isPending &&
                          resolveMutation.variables?.leaveId === leave.id &&
                          resolveMutation.variables?.approve
                        }
                        onClick={() => resolveMutation.mutate({ leaveId: leave.id, approve: true, note: null })}
                      >
                        <Check size={12} aria-hidden /> {liste.onayla}
                      </Button>
                      <Button
                        type="button"
                        variant="dangerSecondary"
                        size="md"
                        aria-label={liste.reddetAria(leave.staffName)}
                        onClick={() => {
                          setRedNotu('');
                          setRedDialog(leave);
                        }}
                      >
                        <X size={12} aria-hidden /> {liste.reddet}
                      </Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>

      <Dialog
        open={redDialog !== null}
        onOpenChange={(open) => {
          if (!open) setRedDialog(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{liste.redDialog.baslik}</DialogTitle>
            <DialogDescription>{redDialog ? liste.redDialog.aciklama(redDialog.staffName) : ''}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="izin-red-notu" required>
              {liste.redDialog.notEtiketi}
            </Label>
            <Textarea id="izin-red-notu" value={redNotu} onChange={(e) => setRedNotu(e.target.value)} rows={3} />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                {liste.redDialog.iptal}
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="danger"
              disabled={redNotu.trim() === ''}
              loading={resolveMutation.isPending && resolveMutation.variables?.approve === false}
              onClick={() => {
                if (!redDialog) return;
                resolveMutation.mutate({ leaveId: redDialog.id, approve: false, note: redNotu.trim() });
              }}
            >
              {liste.redDialog.onaylaButonu}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
