import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import type { SaveDailyReportsInput } from '@shared/reports';
import { PageContainer } from '../../components/layout/page-container';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Label } from '../../components/ui/label';
import { DatePicker } from '../../components/ui/date-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { toast } from '../../components/ui/toast';
import { classKeys, fetchClasses } from '../../features/classes/api';
import { reportKeys, fetchReportSheet, saveDailyReports, type ReportSheetRow } from '../../features/reports/api';
import { REPORTS_METIN, mapReportError, formatKaydetBasarili } from '../../features/reports/messages';
import { ReportChildCard, type ReportEntryValue } from '../../features/reports/components/report-child-card';
import { useOrganization } from '../../hooks/use-organization';

// routes/reports/new.tsx — Görev 7: /reports/new, aşamanın kalbi ("Sınıf
// raporu 10 dakikada"). Üç durum (attendance/index.tsx kontrol şeridi
// kalıbı AYNEN, task-7-brief §1): yükleniyor (sınıf listesi iskeleti) / hata (+ Tekrar
// dene) / içerik (Sınıf Select + DatePicker + çocuk başına kart listesi).
// Kartların state'i RHF DEĞİL, düz `useState` map'i (childId →
// ReportEntryValue) — brief kararı: çok-kart senaryosunda RHF'in tek büyük
// form nesnesi yerine düz state daha yalın.
function toEntryValue(row: ReportSheetRow): ReportEntryValue {
  return {
    mood: row.mood,
    meals: row.meals,
    napStart: row.napStart,
    napEnd: row.napEnd,
    toiletCount: row.toiletCount,
    toiletNotes: row.toiletNotes,
    activities: row.activities,
    teacherNote: row.teacherNote,
    photoUrls: row.photoUrls,
  };
}

export default function ReportsNewPage() {
  const { organization } = useOrganization();
  const queryClient = useQueryClient();

  const orgId = organization?.organizationId;

  const [classId, setClassId] = useState<string | null>(null);
  const [date, setDate] = useState<Date>(() => new Date());
  const [entries, setEntries] = useState<Record<string, ReportEntryValue>>({});

  const classesQuery = useQuery({
    queryKey: classKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchClasses(orgId as string),
    enabled: Boolean(orgId),
  });

  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);

  // Tek sınıf varsa otomatik seçili (brief §1) — attendance/index.tsx'teki
  // AYNI kalıp.
  useEffect(() => {
    if (classId === null && classes.length === 1) {
      setClassId(classes[0].id);
    }
  }, [classes, classId]);

  const dateStr = format(date, 'yyyy-MM-dd');

  const sheetQuery = useQuery({
    queryKey: reportKeys.sheet(orgId ?? 'yok', classId ?? 'yok', dateStr),
    queryFn: () => fetchReportSheet(orgId as string, classId as string, dateStr),
    enabled: Boolean(orgId) && Boolean(classId),
  });

  const rows = sheetQuery.data ?? [];

  // Sınıf/tarih değiştiğinde YA DA kaydetme-sonrası invalidation ile taze
  // veri geldiğinde kartların YEREL state'i bu satırlardan yeniden kurulur —
  // attendance-detail-sheet.tsx'teki `useEffect(..., [row])` senkron
  // kalıbının çoklu-kart hâli. lib/query.ts: staleTime 30sn +
  // refetchOnWindowFocus kapalı — bu efekt yalnız BEKLENEN anlarda çalışır
  // (ilk yükleme, sınıf/tarih değişimi, kaydet-sonrası invalidation),
  // kullanıcının yazmakta olduğu taslağı arka planda ÇALMAZ.
  useEffect(() => {
    if (!sheetQuery.data) return;
    const next: Record<string, ReportEntryValue> = {};
    for (const row of sheetQuery.data) {
      next[row.childId] = toEntryValue(row);
    }
    setEntries(next);
  }, [sheetQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (input: SaveDailyReportsInput) => saveDailyReports(input),
    onError: (error: unknown) => {
      toast.error(mapReportError(error));
    },
  });

  // "Bu Değerleri Tüm Sınıfa Uygula" (brief §3, ZORUNLU özellik) — kaynak
  // kartın (sourceChildId) PAYLAŞILAN alanlarını (meals/nap/toiletCount/
  // activities) TÜM DİĞER kartlara kopyalar. mood/toiletNotes/teacherNote/
  // photoUrls KİŞİSELDİR — kopyalanmaz (toiletNotes de dahil: "Kızardı,
  // krem sürüldü" gibi bir not başka bir çocuğa YANLIŞ bilgi taşır).
  // Yalnız istemci state'i değişir, KAYDETMEZ (RPC hiç çağrılmaz).
  function handleApplyToAll(sourceChildId: string) {
    const source = entries[sourceChildId];
    if (!source) return;
    setEntries((prev) => {
      const next = { ...prev };
      for (const id of Object.keys(next)) {
        if (id === sourceChildId) continue;
        next[id] = {
          ...next[id],
          meals: source.meals,
          napStart: source.napStart,
          napEnd: source.napEnd,
          toiletCount: source.toiletCount,
          activities: source.activities,
        };
      }
      return next;
    });
    toast.success(REPORTS_METIN.basari.uygulandi);
  }

  // TÜM kartların değerleri TEK saveDailyReports çağrısında (brief §4) —
  // publish butonun kendisinden gelir (Taslak Kaydet=false / Kaydet ve
  // Yayınla=true), entry başına AYRI bir publish state YOK.
  function handleSave(publish: boolean) {
    if (!orgId || !classId) return;
    const input: SaveDailyReportsInput = {
      organizationId: orgId,
      classId,
      date: dateStr,
      entries: rows.map((row) => {
        const entry = entries[row.childId] ?? toEntryValue(row);
        return {
          childId: row.childId,
          mood: entry.mood,
          meals: entry.meals,
          napStart: entry.napStart,
          napEnd: entry.napEnd,
          toiletCount: entry.toiletCount,
          toiletNotes: entry.toiletNotes,
          activities: entry.activities,
          teacherNote: entry.teacherNote,
          photoUrls: entry.photoUrls,
          publish,
        };
      }),
    };
    saveMutation.mutate(input, {
      onSuccess: (count) => {
        toast.success(formatKaydetBasarili(count, publish));
        void queryClient.invalidateQueries({ queryKey: reportKeys.sheet(orgId, classId, dateStr) });
      },
    });
  }

  if (classesQuery.isPending) {
    return (
      <PageContainer title={REPORTS_METIN.baslik}>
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
      <PageContainer title={REPORTS_METIN.baslik}>
        <EmptyState
          title={REPORTS_METIN.hata.baslik}
          description={REPORTS_METIN.hata.aciklama}
          action={<Button onClick={() => void classesQuery.refetch()}>{REPORTS_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  if (classes.length === 0) {
    return (
      <PageContainer title={REPORTS_METIN.baslik}>
        <EmptyState
          title={REPORTS_METIN.bos.sinifAtanmamis.baslik}
          description={REPORTS_METIN.bos.sinifAtanmamis.aciklama}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title={REPORTS_METIN.baslik}
      description={REPORTS_METIN.aciklama}
      actions={
        classId && sheetQuery.isSuccess && rows.length > 0 ? (
          <>
            <Button variant="secondary" loading={saveMutation.isPending} onClick={() => handleSave(false)}>
              {REPORTS_METIN.aksiyonlar.taslakKaydet}
            </Button>
            <Button loading={saveMutation.isPending} onClick={() => handleSave(true)}>
              {REPORTS_METIN.aksiyonlar.yayinla}
            </Button>
          </>
        ) : null
      }
    >
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="rapor-sinif">{REPORTS_METIN.kontroller.sinif}</Label>
          {/* value hep TANIMLI — attendance/index.tsx'teki AYNI '' sentinel
              gerekçesi (controlled/uncontrolled geçişini önler). */}
          <Select value={classId ?? ''} onValueChange={setClassId}>
            <SelectTrigger id="rapor-sinif" aria-label={REPORTS_METIN.kontroller.sinif} className="w-56">
              <SelectValue placeholder={REPORTS_METIN.kontroller.sinifSecEtiket} />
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
          <Label htmlFor="rapor-tarih">{REPORTS_METIN.kontroller.tarih}</Label>
          <DatePicker
            id="rapor-tarih"
            value={date}
            onChange={(next) => {
              if (next) setDate(next);
            }}
            disableFuture
          />
        </div>
      </div>

      {!classId ? (
        <EmptyState title={REPORTS_METIN.bos.sinifYok.baslik} description={REPORTS_METIN.bos.sinifYok.aciklama} />
      ) : sheetQuery.isPending ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : sheetQuery.isError ? (
        <EmptyState
          title={REPORTS_METIN.hata.baslik}
          description={REPORTS_METIN.hata.aciklama}
          action={<Button onClick={() => void sheetQuery.refetch()}>{REPORTS_METIN.hata.tekrarDene}</Button>}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={REPORTS_METIN.bos.cocukYok.baslik} description={REPORTS_METIN.bos.cocukYok.aciklama} />
      ) : (
        // Kartlar tablette de TEK sütun geniş (brief §5) — responsive
        // çok-sütunlu bir kart ızgarası YOK, yalnız dikey liste.
        <ul className="flex flex-col gap-4">
          {rows.map((row) => (
            <li key={row.childId}>
              <ReportChildCard
                orgId={orgId as string}
                childId={row.childId}
                fullName={`${row.firstName} ${row.lastName}`}
                publishedAt={row.publishedAt}
                value={entries[row.childId] ?? toEntryValue(row)}
                onChange={(next) => setEntries((prev) => ({ ...prev, [row.childId]: next }))}
                onApplyToAll={() => handleApplyToAll(row.childId)}
              />
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
