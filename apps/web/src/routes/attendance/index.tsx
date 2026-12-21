import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { summarizeAttendance } from '@shared/attendance';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Label } from '../../components/ui/label';
import { DatePicker } from '../../components/ui/date-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { toast } from '../../components/ui/toast';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { classKeys, fetchClasses } from '../../features/classes/api';
import { attendanceKeys, fetchDailySheet, saveAttendance, type DailySheetRow } from '../../features/attendance/api';
import {
  ATTENDANCE_METIN,
  formatOzetEtiketi,
  formatTumunuGeldiBasarili,
  mapAttendanceError,
} from '../../features/attendance/messages';
import { AttendanceRow } from '../../features/attendance/components/attendance-row';
import { AttendanceDetailSheet } from '../../features/attendance/components/attendance-detail-sheet';
import { BekleyenMazeretler } from '../../features/attendance/components/bekleyen-mazeretler';
import { useOrganization } from '../../hooks/use-organization';

// routes/attendance/index.tsx — Görev 5: /attendance, tablet öncelikli günlük
// yoklama ("Tablette 20 çocuk 1 dakikada"). Üç durum (§10.3): yükleniyor
// (sınıf listesi iskeleti) / hata (+ Tekrar dene) / içerik
// (Sınıf Select + DatePicker + özet çipleri + satır listesi). Sınıf listesi
// BOŞ (okulda hiç sınıf yok) ayrı bir üst-seviye
// boş-durum: `bos.sinifAtanmamis` (A9 incelemesinin Minor bulgusu — Aşama 10
// Görev 1 devri: bu metin artık aşağıdaki "henüz seçilmedi" durumuyla
// PAYLAŞILMAZ, iki farklı anlamsal durum ayrıldı). Sınıf listesi doluyken
// henüz SEÇİLMEMİŞ olması (>1 sınıf, ilk render) AYRI metni (`bos.sinifYok`)
// kontrollerin ALTINDA gösterir — DailySheetRow listesi bu ikinci durumda hiç
// sorgulanmaz.
export default function AttendancePage() {
  const { organization } = useOrganization();
  const queryClient = useQueryClient();

  const orgId = organization?.organizationId;

  const [classId, setClassId] = useState<string | null>(null);
  const [date, setDate] = useState<Date>(() => new Date());
  const [detailRow, setDetailRow] = useState<DailySheetRow | null>(null);

  const classesQuery = useQuery({
    queryKey: classKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchClasses(orgId as string),
    enabled: Boolean(orgId),
  });

  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);

  // Tek sınıf varsa otomatik seçili (brief §2) — birden fazla sınıfta
  // kullanıcı Select'ten SEÇMELİ.
  useEffect(() => {
    if (classId === null && classes.length === 1) {
      setClassId(classes[0].id);
    }
  }, [classes, classId]);

  const dateStr = format(date, 'yyyy-MM-dd');

  const dailyQuery = useQuery({
    queryKey: attendanceKeys.daily(orgId ?? 'yok', classId ?? 'yok', dateStr),
    queryFn: () => fetchDailySheet(orgId as string, classId as string, dateStr),
    enabled: Boolean(orgId) && Boolean(classId),
  });

  const rows = dailyQuery.data ?? [];
  const summary = summarizeAttendance(rows.map((row) => row.status));
  const unmarked = rows.filter((row) => row.status === null);

  const tumunuGeldiMutation = useMutation({
    mutationFn: () =>
      saveAttendance({
        organizationId: orgId as string,
        classId: classId as string,
        date: dateStr,
        entries: unmarked.map((row) => ({
          childId: row.childId,
          status: 'present' as const,
          checkInAt: row.checkInAt,
          checkOutAt: row.checkOutAt,
          pickedUpBy: row.pickedUpBy,
          // G22 Faz 5 fix turu 1 (Opus incelemesi CRITICAL 1) —
          // attendance-row.tsx'teki AYNI gerekçe: eklenmezse RPC bir
          // contact seçimini sessizce null'a çekerdi.
          pickedUpByContact: row.pickedUpByContact,
          note: row.note,
        })),
      }),
    onSuccess: () => {
      toast.success(formatTumunuGeldiBasarili(unmarked.length));
      void queryClient.invalidateQueries({ queryKey: attendanceKeys.daily(orgId as string, classId as string, dateStr) });
    },
    onError: (error) => {
      toast.error(mapAttendanceError(error));
    },
  });

  // G113 T8 — grup sayfası: H1 grup adıdır, sekme satırı hemen altında. Satır kancalardan SONRA,
  // ilk erken dönüşten ÖNCE bir kez kurulur.
  const grupEtiketi = SEKME_GRUPLARI.yoklama.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('yoklama')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  if (classesQuery.isPending) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (classesQuery.isError) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={ATTENDANCE_METIN.hata.baslik}
          description={ATTENDANCE_METIN.hata.aciklama}
          action={<Button onClick={() => void classesQuery.refetch()}>{ATTENDANCE_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  if (classes.length === 0) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={ATTENDANCE_METIN.bos.sinifAtanmamis.baslik}
          description={ATTENDANCE_METIN.bos.sinifAtanmamis.aciklama}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title={grupEtiketi}
      description={ATTENDANCE_METIN.aciklama}
      sekmeler={grupSekmeSatiri}
      actions={
        classId && dailyQuery.isSuccess ? (
          <Button
            onClick={() => tumunuGeldiMutation.mutate()}
            disabled={unmarked.length === 0}
            loading={tumunuGeldiMutation.isPending}
          >
            {ATTENDANCE_METIN.tumunuGeldi}
          </Button>
        ) : undefined
      }
    >
      {orgId ? <BekleyenMazeretler orgId={orgId} /> : null}

      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="yoklama-sinif">{ATTENDANCE_METIN.kontroller.sinif}</Label>
          {/* value hep TANIMLI (asla undefined) — boş sentinel '' ile
              controlled/uncontrolled geçişi ÖNLENİR (Radix
              shouldShowPlaceholder '' değerinde de placeholder gösterir;
              attendance-row.tsx'teki AttendanceToggle bulgusuyla AYNI sınıf
              hata — DEĞİŞTİRME yasağı olmayan bu bileşende kaynağında çözülür). */}
          <Select value={classId ?? ''} onValueChange={setClassId}>
            <SelectTrigger id="yoklama-sinif" aria-label={ATTENDANCE_METIN.kontroller.sinif} className="w-56">
              <SelectValue placeholder={ATTENDANCE_METIN.kontroller.sinifSecEtiket} />
            </SelectTrigger>
            <SelectContent>
              {classes.map((sinif) => (
                <SelectItem key={sinif.id} value={sinif.id}>
                  {sinif.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="yoklama-tarih">{ATTENDANCE_METIN.kontroller.tarih}</Label>
          <DatePicker
            id="yoklama-tarih"
            value={date}
            onChange={(next) => {
              if (next) setDate(next);
            }}
            disableFuture
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="success">{formatOzetEtiketi(ATTENDANCE_METIN.durum.present, summary.present)}</Badge>
          <Badge tone="danger">{formatOzetEtiketi(ATTENDANCE_METIN.durum.absent, summary.absent)}</Badge>
          <Badge tone="warning">{formatOzetEtiketi(ATTENDANCE_METIN.durum.late, summary.late)}</Badge>
          <Badge tone="info">{formatOzetEtiketi(ATTENDANCE_METIN.durum.excused, summary.excused)}</Badge>
          <Badge tone="neutral">{formatOzetEtiketi(ATTENDANCE_METIN.durum.isaretsiz, summary.unmarked)}</Badge>
        </div>
      </div>

      {!classId ? (
        <EmptyState title={ATTENDANCE_METIN.bos.sinifYok.baslik} description={ATTENDANCE_METIN.bos.sinifYok.aciklama} />
      ) : dailyQuery.isPending ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : dailyQuery.isError ? (
        <EmptyState
          title={ATTENDANCE_METIN.hata.baslik}
          description={ATTENDANCE_METIN.hata.aciklama}
          action={<Button onClick={() => void dailyQuery.refetch()}>{ATTENDANCE_METIN.hata.tekrarDene}</Button>}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={ATTENDANCE_METIN.bos.cocukYok.baslik} description={ATTENDANCE_METIN.bos.cocukYok.aciklama} />
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <AttendanceRow
              key={row.childId}
              orgId={orgId as string}
              classId={classId}
              date={dateStr}
              row={row}
              onDetay={setDetailRow}
            />
          ))}
        </ul>
      )}

      {orgId && classId ? (
        <AttendanceDetailSheet
          open={detailRow !== null}
          onOpenChange={(open) => {
            if (!open) setDetailRow(null);
          }}
          orgId={orgId}
          classId={classId}
          date={dateStr}
          row={detailRow}
        />
      ) : null}
    </PageContainer>
  );
}
