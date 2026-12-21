import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, CalendarOff, Check, X } from 'lucide-react';
import { Card } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { Label } from '../../../components/ui/label';
import { Textarea } from '../../../components/ui/textarea';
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
import {
  absenceKeys,
  fetchPendingAbsenceNotices,
  resolveAbsenceNotice,
  type PendingAbsenceNotice,
} from '../../absence/api';
import { ABSENCE_METIN, mapAbsenceError, absenceReasonEtiket, formatMazeretTarihAraligi } from '../../absence/messages';
import { useLocations } from '../../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari } from '../../locations/filter';

// features/attendance/components/bekleyen-mazeretler.tsx — Dalga 3 (sağlık &
// kayıt) Görev 16 Adım 2: /attendance sayfasının ÜSTÜNDE, daraltılabilir
// "Bekleyen Mazeretler" paneli. Daraltma widget'ı evrak-matrisi.tsx'in
// satır-genişlet düğmesiyle AYNI kalıp (Button+aria-expanded+Chevron ikon
// çifti) — ham `<button>` YOK. Reddet akışı settings/kayit/kvkk.tsx'in "Veli
// Talepleri" İşle/Reddet diyaloğuyla AYNI: ConfirmDialog KULLANILMAZ (metin
// girişi barındırır), ham Dialog parçalarıyla kurulur; onay butonu red notu
// BOŞKEN disabled (gerçek kapı yine RPC'de — resolve_absence_notice redde
// boş notu `gecersiz_girdi` ile reddeder, G15 migration'ı).
//
// Onayla notu İSTEMEZ (RPC'nin p_note default null'ı) — bu yüzden Onayla
// AYRI bir diyalog AÇMADAN doğrudan mutasyonu tetikler (brief AYNEN: "red →
// zorunlu not AlertDialog", Onayla'nın böyle bir gereksinimi YOK).
export interface BekleyenMazeretlerProps {
  orgId: string;
}

export function BekleyenMazeretler({ orgId }: BekleyenMazeretlerProps) {
  const queryClient = useQueryClient();
  const { activeLocationId } = useLocations();
  const [acik, setAcik] = useState(true);
  const [redDialog, setRedDialog] = useState<PendingAbsenceNotice | null>(null);
  const [redNotu, setRedNotu] = useState('');

  const query = useQuery({
    queryKey: absenceKeys.pending(orgId, kampusAnahtari(activeLocationId)),
    queryFn: () => fetchPendingAbsenceNotices(orgId, kampusFiltresi(activeLocationId)),
  });

  const notices = query.data ?? [];
  const { panel } = ABSENCE_METIN;

  // Onay sonrası attendance ekranı excused'ı HEMEN görmeli (brief AYNEN) —
  // resolve_absence_notice hangi tarih/sınıf satırlarını yazdığını istemciye
  // BİLDİRMEZ (returns void), bu yüzden attendanceKeys ailesinin TAMAMI
  // (attendance/api.ts:attendanceKeys'in ÖNEK'i — daily/childHistory hepsi
  // `['org', orgId, 'attendance', ...]` ile başlar) prefix-eşleşmeyle
  // invalidate edilir; attendance/api.ts BURAYA import EDİLMEZ (cross-
  // feature bağımlılığı YOK, settings/kayit/kvkk.tsx:invalidateAfterChange'in
  // "ham dizi" kalıbının AYNISI).
  function invalidateSonrasi() {
    void queryClient.invalidateQueries({ queryKey: absenceKeys.pending(orgId) });
    void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'attendance'] });
  }

  const resolveMutation = useMutation({
    mutationFn: (input: { noticeId: string; approve: boolean; note: string | null }) =>
      resolveAbsenceNotice({ organizationId: orgId, noticeId: input.noticeId, approve: input.approve, note: input.note }),
    onSuccess: (_data, variables) => {
      toast.success(variables.approve ? panel.basari.onaylandi : panel.basari.reddedildi);
      setRedDialog(null);
      setRedNotu('');
      invalidateSonrasi();
    },
    // FİX TURU (Dalga 3 final inceleme, (b)-kategorisi bulgu): gecersiz_durum
    // = talep başka bir pencerede zaten çözülmüş (yarış) — metin "liste
    // güncellendi" DİYORSA gerçekten güncellenmeli; panel LİSTESİ (attendance
    // GEREKMEZ, kullanıcı yalnız BU paneli görüyor) yeniden çekilir ki
    // bayat satır ORTADAN kalksın.
    onError: (error: unknown) => {
      toast.error(mapAbsenceError(error));
      if (error instanceof Error && error.message.includes('gecersiz_durum')) {
        void queryClient.invalidateQueries({ queryKey: absenceKeys.pending(orgId) });
      }
    },
  });

  return (
    <Card className="flex flex-col gap-0 overflow-hidden" data-testid="bekleyen-mazeretler">
      <Button
        type="button"
        variant="ghost"
        onClick={() => setAcik((v) => !v)}
        aria-expanded={acik}
        aria-label={acik ? panel.kapatAria : panel.acAria}
        className="h-auto w-full justify-between rounded-none px-5 py-4"
      >
        <span className="flex items-center gap-2 text-body font-semibold text-natural-text">
          <CalendarOff size={16} aria-hidden />
          {panel.baslik}
          {notices.length > 0 ? <Badge tone="warning">{notices.length}</Badge> : null}
        </span>
        {acik ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
      </Button>

      {acik ? (
        <div className="border-t border-natural-border-subtle p-5">
          {query.isPending ? (
            <div className="flex flex-col gap-2" data-testid="mazeret-panel-iskelet">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : query.isError ? (
            <EmptyState
              title={ABSENCE_METIN.hata.baslik}
              description={ABSENCE_METIN.hata.aciklama}
              action={<Button onClick={() => query.refetch()}>{ABSENCE_METIN.hata.tekrarDene}</Button>}
            />
          ) : notices.length === 0 ? (
            <EmptyState icon={<CalendarOff size={28} aria-hidden />} title={panel.bos.baslik} />
          ) : (
            <ul className="flex flex-col gap-2">
              {notices.map((notice) => (
                <li
                  key={notice.id}
                  data-testid="mazeret-panel-satiri"
                  className="flex flex-col gap-2 rounded-xl border border-natural-border-subtle p-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-body font-semibold text-natural-text">
                      {notice.childFirstName} {notice.childLastName} — {formatMazeretTarihAraligi(notice.dateFrom, notice.dateTo)}
                    </p>
                    <p className="text-caption text-natural-text-muted">{absenceReasonEtiket(notice.reasonType)}</p>
                    {notice.description ? (
                      <p className="mt-1 text-caption text-natural-text-secondary">{notice.description}</p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 gap-2">
                    <Button
                      type="button"
                      size="md"
                      loading={resolveMutation.isPending && resolveMutation.variables?.noticeId === notice.id && resolveMutation.variables?.approve}
                      onClick={() => resolveMutation.mutate({ noticeId: notice.id, approve: true, note: null })}
                    >
                      <Check size={12} aria-hidden /> {panel.onayla}
                    </Button>
                    <Button
                      type="button"
                      variant="dangerSecondary"
                      size="md"
                      onClick={() => {
                        setRedNotu('');
                        setRedDialog(notice);
                      }}
                    >
                      <X size={12} aria-hidden /> {panel.reddet}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      <Dialog
        open={redDialog !== null}
        onOpenChange={(open) => {
          if (!open) setRedDialog(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{panel.redDialog.baslik}</DialogTitle>
            <DialogDescription>
              {redDialog ? panel.redDialog.aciklama(`${redDialog.childFirstName} ${redDialog.childLastName}`) : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="mazeret-red-notu" required>
              {panel.redDialog.notEtiketi}
            </Label>
            <Textarea id="mazeret-red-notu" value={redNotu} onChange={(e) => setRedNotu(e.target.value)} rows={3} />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">{panel.redDialog.vazgec}</Button>
            </DialogClose>
            <Button
              variant="danger"
              disabled={redNotu.trim() === ''}
              loading={resolveMutation.isPending && !resolveMutation.variables?.approve}
              onClick={() => {
                if (!redDialog) return;
                resolveMutation.mutate({ noticeId: redDialog.id, approve: false, note: redNotu.trim() });
              }}
            >
              {panel.redDialog.onaylaButonu}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
