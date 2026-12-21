import { useEffect, useRef, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pill, Search, ChevronDown, CheckCircle2, Clock3, History } from 'lucide-react';
import { ilacKaydiSchema, type IlacKaydiInput } from '@shared/medication';
import { trIcerir } from '@shared/turkish-search';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { toast } from '../../../components/ui/toast';
import { cn } from '../../../lib/cn';
import { healthKeys, fetchHealthProfiles, type HealthProfileListRow } from '../../health/api';
import { medicationKeys, fetchMedicationLogs, logMedication, type MedicationLogRow } from '../api';
import { MEDICATION_METIN, mapMedicationError, formatIlacSaati, ilacBugunMu } from '../messages';
import { useLocations } from '../../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari } from '../../locations/filter';

// features/medication/components/ilac-kayitlari.tsx — Y4-1 (Taşınanlar, P2):
// Öğretmen Odası'nın "İlaç Takibi" sekmesinden (Dalga 3 Görev 6) buraya
// taşındı; iki yerde aynı bileşen yaşar: /health "İlaç Kayıtları" sekmesi ve
// (Y4-6'ya dek) /portal/teacher "İlaç Takibi" sekmesi. Kaynak (git show
// 4ff0a4c:src/components/medication/MedicationTracker.tsx :158-343; eski uygulama, silindi) BİREBİR
// üç kart sırası: (1) öğrenci listesi + arama + accordion form, (2) Bugünkü
// Kayıtlar, (3) Geçmiş Kayıtlar (son 30, bugün hariç).
//
// Veri kaynağı: öğrenci roster'ı + "İlaç planı var" rozeti + rıza durumu ÜÇÜ
// DE features/health/api.ts `fetchHealthProfiles`ten (org-listesi; RLS'in
// öğretmeni kendi sınıfına daraltan dalı Y5-3'te kalktı) TEK sorguda gelir; `rizaVar` alanı
// get_org_health_consent_status RPC'sini ZATEN gömüyor, burada AYRICA
// çağrılmaz. Kayıtlar features/medication/api.ts `fetchMedicationLogs`tan.
//
// Sapmalar (kaynak sayımı spec'i yener — D2 MEB dersi, farklar burada):
// 1) Kaynağın h2 (sekme üstü başlık) tekrarı KALDIRILDI — sekme çubuğu zaten
//    sekme adını gösteriyor.
// 2) Kaynağın per-öğrenci `medicationInputs`/`noteInputs` sözlükleri YERİNE
//    TEK expandedId + o satıra ait yerel form state (OgrenciSatiri bileşeni
//    `key={child.childId}` ile mount edilir) — aynı anda yalnız BİR satır
//    açık olabildiğinden görünür davranış AYNI, yalnız daraltılıp yeniden
//    açılınca taslak metin korunmaz.
// 3) Kaydet BAŞARISI toast DEĞİL inline `semantic-success` bandı (D2 Görev 8
//    hükmü) — medya-yukleme-karti.tsx'in AYNI kalıbı (4sn otomatik kaybolma,
//    unmount'ta zamanlayıcı temizlenir). Kaydet HATASI İSE toast.error.
// 4) Y4-1 (kart F5): rol kapısı log_medication'da `health.manage` izin
//    anahtarına bağlandı — bu ekrana ulaşan kurucu ve yönetici yazabilir; eski
//    `verebilir` özelliği ve salt-okunur dal kaldırıldı. Rıza-yok uyarısı ve
//    form kilidi AYNEN kalır.

const BASARI_BANDI_SURESI_MS = 4000;

function hasPlan(row: HealthProfileListRow): boolean {
  return Boolean(row.medicationNotes && row.medicationNotes.trim() !== '');
}

export function IlacKayitlari({ orgId }: { orgId: string }) {
  const queryClient = useQueryClient();
  const { activeLocationId } = useLocations();
  const [arama, setArama] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [basariGorunur, setBasariGorunur] = useState(false);
  const basariTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Unmount'ta bekleyen zamanlayıcı temizlenir — medya-yukleme-karti.tsx İLE
  // AYNI güvenlik önlemi (sekmeler arası geçişte hayalet zamanlayıcı kalmaz).
  useEffect(() => {
    return () => {
      if (basariTimeoutRef.current) clearTimeout(basariTimeoutRef.current);
    };
  }, []);

  const rosterQuery = useQuery({
    queryKey: healthKeys.list(orgId),
    queryFn: () => fetchHealthProfiles(orgId),
    enabled: Boolean(orgId),
  });
  const logsQuery = useQuery({
    queryKey: medicationKeys.today(orgId, kampusAnahtari(activeLocationId)),
    queryFn: () => fetchMedicationLogs(orgId, undefined, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });

  const mutation = useMutation({
    mutationFn: ({
      childId,
      medication,
      note,
      givenByName,
    }: {
      childId: string;
      medication: string;
      note: string | null;
      givenByName: string | null;
    }) => logMedication(orgId, childId, medication, note, givenByName),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: medicationKeys.today(orgId) });
      setBasariGorunur(true);
      if (basariTimeoutRef.current) clearTimeout(basariTimeoutRef.current);
      basariTimeoutRef.current = setTimeout(() => setBasariGorunur(false), BASARI_BANDI_SURESI_MS);
    },
    onError: (error: unknown) => {
      toast.error(mapMedicationError(error));
    },
  });

  if (rosterQuery.isPending || logsQuery.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (rosterQuery.isError || logsQuery.isError) {
    return (
      <EmptyState
        title={MEDICATION_METIN.hata.baslik}
        description={MEDICATION_METIN.hata.aciklama}
        action={
          <Button
            onClick={() => {
              void rosterQuery.refetch();
              void logsQuery.refetch();
            }}
          >
            {MEDICATION_METIN.hata.tekrarDene}
          </Button>
        }
      />
    );
  }

  const roster = rosterQuery.data ?? [];
  const logs = logsQuery.data ?? [];

  // G113 T10 — arama Türkçe İ/ı duyarlıdır: "ipek" araması "İpek" kaydını bulur; boş sorgu herkesi geçirir.
  const filtered = roster.filter((child) => trIcerir(`${child.firstName} ${child.lastName}`, arama));
  // İlaç planı olanlar üstte + isim sırası (kaynağın `sortedStudents` AYNEN).
  const sorted = [...filtered].sort((a, b) => {
    const aPlan = hasPlan(a);
    const bPlan = hasPlan(b);
    if (aPlan !== bPlan) return aPlan ? -1 : 1;
    return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'tr');
  });

  const childNameById = new Map(roster.map((child) => [child.childId, `${child.firstName} ${child.lastName}`]));
  const todayLogs = logs.filter((log) => ilacBugunMu(log.givenAt));
  const historyLogs = logs.filter((log) => !ilacBugunMu(log.givenAt)).slice(0, 30);

  return (
    <div className="flex flex-col gap-4">
      {basariGorunur ? (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-semantic-success/30 bg-semantic-success-bg px-4 py-2.5"
        >
          <span className="shrink-0 rounded-lg bg-semantic-success/10 p-1.5 text-semantic-success">
            <CheckCircle2 size={13} aria-hidden />
          </span>
          <p className="text-caption font-semibold text-semantic-success">{MEDICATION_METIN.ogrenciListesi.savedAlert}</p>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-display font-bold">
            <Pill size={16} aria-hidden />
            {MEDICATION_METIN.ogrenciListesi.baslik}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="relative">
            <Search aria-hidden size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-natural-text-muted" />
            <Input
              value={arama}
              onChange={(e) => setArama(e.target.value)}
              placeholder={MEDICATION_METIN.ogrenciListesi.aramaYerTutucu}
              aria-label={MEDICATION_METIN.ogrenciListesi.aramaYerTutucu}
              className="pl-9"
            />
          </div>

          {sorted.length === 0 ? (
            <EmptyState
              title={MEDICATION_METIN.ogrenciListesi.bos.baslik}
              description={MEDICATION_METIN.ogrenciListesi.bos.aciklama}
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              {sorted.map((child) => (
                <OgrenciSatiri
                  key={child.childId}
                  child={child}
                  expanded={expandedId === child.childId}
                  onToggle={() =>
                    setExpandedId((current) => (current === child.childId ? null : child.childId))
                  }
                  onSubmit={(medication, note, givenByName) =>
                    mutation.mutate({ childId: child.childId, medication, note, givenByName })
                  }
                  submitting={mutation.isPending && mutation.variables?.childId === child.childId}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 font-display font-bold">
            <Clock3 size={14} aria-hidden />
            {MEDICATION_METIN.bugun.baslik}
          </CardTitle>
          {todayLogs.length > 0 ? (
            <span className="rounded-md border border-natural-sage/20 bg-natural-sage/10 px-2.5 py-1 text-caption font-semibold text-natural-accent">
              {MEDICATION_METIN.bugun.kayitSayisi(todayLogs.length)}
            </span>
          ) : null}
        </CardHeader>
        <CardContent>
          {todayLogs.length === 0 ? (
            <p className="py-6 text-center text-caption text-natural-text-muted">{MEDICATION_METIN.bugun.bos}</p>
          ) : (
            <div className="flex flex-col gap-2">
              {todayLogs.map((log) => (
                <KayitSatiri key={log.id} log={log} childName={childNameById.get(log.childId) ?? ''} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-display font-bold">
            <History size={14} aria-hidden />
            {MEDICATION_METIN.gecmis.baslik}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {historyLogs.length === 0 ? (
            <p className="py-6 text-center text-caption text-natural-text-muted">{MEDICATION_METIN.gecmis.bos}</p>
          ) : (
            <div className="flex flex-col gap-2">
              {historyLogs.map((log) => (
                <KayitSatiri key={log.id} log={log} childName={childNameById.get(log.childId) ?? ''} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface OgrenciSatiriProps {
  child: HealthProfileListRow;
  expanded: boolean;
  onToggle: () => void;
  onSubmit: (medication: string, note: string | null, givenByName: string | null) => void;
  submitting: boolean;
}

// Accordion satırı — components/ui/button.tsx'in `ghost` varyantı tetikleyici
// olarak kullanılır (ham `<button>` YASAK, sidebar.tsx'in kategori-toggle'ının
// AYNI aria-expanded kalıbı). Rıza yoksa form alanları kilitli + uyarı.
function OgrenciSatiri({ child, expanded, onToggle, onSubmit, submitting }: OgrenciSatiriProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<IlacKaydiInput>({
    resolver: zodResolver(ilacKaydiSchema) as Resolver<IlacKaydiInput>,
    defaultValues: { medication: '', note: '', givenByName: '' },
  });
  const plan = hasPlan(child);
  const fullName = `${child.firstName} ${child.lastName}`;
  const girilebilir = child.rizaVar;

  // ⚠ GÖRÜNEN HATA METNİ zod'un kendi Türkçe mesajı DEĞİL — yalnız alanın
  // geçersiz OLUP OLMADIĞI (`errors.medication` varlığı) okunur, katalogdaki
  // `medicationRequired` AYNEN gösterilir (G33 P-4 md.3b davranış-koruma kararı).
  const onValid = handleSubmit((values) => {
    const note = values.note?.trim() ?? '';
    const givenByName = values.givenByName?.trim() ?? '';
    onSubmit(values.medication, note === '' ? null : note, givenByName === '' ? null : givenByName);
    reset({ medication: '', note: '', givenByName: '' });
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-natural-border-subtle">
      <Button
        type="button"
        variant="ghost"
        onClick={onToggle}
        aria-expanded={expanded}
        className="h-auto w-full justify-between rounded-none px-4 py-3 text-left"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-body font-semibold text-natural-text">{fullName}</span>
          {plan ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-accent-orange-bg px-2 py-0.5 text-caption font-semibold text-accent-orange">
              <Pill size={10} aria-hidden /> {MEDICATION_METIN.ogrenciListesi.withPlanBadge}
            </span>
          ) : null}
        </span>
        <ChevronDown
          aria-hidden
          size={14}
          className={cn('shrink-0 text-natural-text-muted transition-transform', expanded && 'rotate-180')}
        />
      </Button>

      {expanded ? (
        <div className="flex flex-col gap-3 border-t border-natural-border-subtle bg-natural-cream/40 p-4">
          <p className="text-caption text-natural-text-secondary">
            {plan
              ? MEDICATION_METIN.ogrenciListesi.planLabel(child.medicationNotes ?? '')
              : MEDICATION_METIN.ogrenciListesi.noPlan}
          </p>

          {!child.rizaVar ? (
            <p role="alert" className="rounded-lg bg-semantic-warning-bg p-3 text-caption text-semantic-warning">
              {MEDICATION_METIN.ogrenciListesi.rizaYokUyari}
            </p>
          ) : null}

          <p className="text-caption font-semibold text-natural-text-secondary">
            {MEDICATION_METIN.ogrenciListesi.giveTitle}
          </p>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`ilac-medication-${child.childId}`}>
              {MEDICATION_METIN.ogrenciListesi.medicationLabel}
            </Label>
            <Input
              id={`ilac-medication-${child.childId}`}
              {...register('medication')}
              disabled={!girilebilir}
              maxLength={200}
              error={Boolean(errors.medication)}
            />
            {errors.medication ? (
              <p className="text-caption font-semibold text-semantic-danger">
                {MEDICATION_METIN.ogrenciListesi.medicationRequired}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`ilac-note-${child.childId}`}>{MEDICATION_METIN.ogrenciListesi.noteLabel}</Label>
            <Textarea
              id={`ilac-note-${child.childId}`}
              {...register('note')}
              disabled={!girilebilir}
              maxLength={500}
              rows={2}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`ilac-given-by-${child.childId}`}>{MEDICATION_METIN.ogrenciListesi.givenByLabel}</Label>
            <Input
              id={`ilac-given-by-${child.childId}`}
              {...register('givenByName')}
              disabled={!girilebilir}
              maxLength={120}
              error={Boolean(errors.givenByName)}
            />
            {errors.givenByName ? (
              <p className="text-caption font-semibold text-semantic-danger">
                {MEDICATION_METIN.ogrenciListesi.givenByTooLong}
              </p>
            ) : null}
          </div>

          <div>
            <Button
              type="button"
              onClick={() => void onValid()}
              disabled={!girilebilir || submitting}
              loading={submitting}
              aria-label={MEDICATION_METIN.ogrenciListesi.giveAria(fullName)}
            >
              {MEDICATION_METIN.ogrenciListesi.giveButton}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function KayitSatiri({ log, childName }: { log: MedicationLogRow; childName: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-natural-border-subtle bg-natural-surface-raised p-3 sm:flex-row sm:items-center sm:gap-3">
      <span className="inline-flex shrink-0 items-center gap-1 tabular-nums text-caption font-semibold text-natural-text-muted">
        <Clock3 size={11} aria-hidden /> {formatIlacSaati(log.givenAt)}
      </span>
      <span className="truncate text-body font-semibold text-natural-text">{childName}</span>
      <span className="truncate text-caption font-semibold text-natural-sage">{log.medication}</span>
      {log.givenByName ? (
        <span className="shrink-0 text-caption text-natural-text-muted sm:ml-auto">
          {MEDICATION_METIN.satir.verenEtiket(log.givenByName)}
        </span>
      ) : null}
      {log.note ? <span className="truncate text-caption italic text-natural-text-muted">{log.note}</span> : null}
    </div>
  );
}
