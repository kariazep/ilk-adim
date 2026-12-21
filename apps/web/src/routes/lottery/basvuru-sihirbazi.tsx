import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import type { ApplicationV2Input } from '@shared/lottery';
import { PRIORITY_FLAG_KEYS } from '@shared/lottery';
import { PageContainer } from '../../components/layout/page-container';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Button } from '../../components/ui/button';
import { toast } from '../../components/ui/toast';
import {
  fetchApplication,
  fetchPeriodLockStatus,
  lotteryKeys,
  defaultApplicationPeriod,
  type ApplicationRow,
} from '../../features/lottery/api';
import { useCariYil } from '../../features/academic-year/use-cari-yil';
import { LOTTERY_METIN } from '../../features/lottery/messages';
import { BasvuruSihirbazi } from '../../features/lottery/components/basvuru-sihirbazi';
import { useOrganization } from '../../hooks/use-organization';

// routes/lottery/basvuru-sihirbazi.tsx — G45 Faz 3 Görev 8. İki rota TEK
// bileşende: `/lottery/applications/yeni` (create) + `/lottery/applications/
// :applicationId/duzenle` (edit) — routes/children/form.tsx'teki `ChildFormPage` kalıbı
// AYNEN (`isEdit = Boolean(id)`, edit'te detay sorgusu, dört durum, `navigate`
// YERİNE burada Görev 11'e kadar sihirbaz kendi içinde kalır — başarılı
// gönderim Görev 10'un işi).
//
// Kapı routes/lottery/applications.tsx İLE AYNI: dönem kilidi
// (fetchPeriodLockStatus). TEK FARK:
// **kilit kontrolünün SIRASI.** Create modunda `?period=` varsa `period`
// HEMEN bilinir — lock sorgusu ilk render'dan itibaren çalışabilir. URL'de
// dönem YOKSA varsayılan okulun cari yılından türer (`useCariYil`) ve ayar
// gelene kadar (`cariYil.isPending`) iskelet gösterilir: türetilmiş (takvim)
// dönem, `BasvuruSihirbazi`nin ilk render'da yakaladığı forma GÖMÜLMEZ (G111
// D15). Edit modunda `period` başvurunun KENDİ dönemidir, yalnız
// `fetchApplication` çözüldükten SONRA bilinir — bu yüzden lock sorgusu edit
// modunda `detailQuery.data` gelene KADAR `enabled:false` kalır (aşağıda
// `periodBilinir`); o ana kadar kullanıcı yükleniyor durumunu görür, kilitli
// bir döneme ait bir başvuru asla "kilitsiz" yanılsamasıyla açılmaz.
//
// E30 — `?period=` TAŞINIR: routes/lottery/applications.tsx İLE AYNI
// `normalizePeriod`/`PERIOD_PATTERN` (o dosya bunu dışa AÇMIYOR — küçük
// tek-tüketicili yardımcı, api.ts'teki escapeOrFilterValue kopyalama emsali
// AYNEN). Sihirbaz dönemi kullanıcıya SORMAZ, yalnız TAŞIR.
const PERIOD_PATTERN = /^\d{4}-\d{4}$/;
function normalizePeriod(value: string | null): string | null {
  return value && PERIOD_PATTERN.test(value) ? value : null;
}

// o tarihte applications.tsx:292-324 `dialogDefaultValues` eşlemesiyle BİREBİR AYNI
// alan listesi — E20'nin `fetchApplication`'ı aynı `ApplicationRow` şeklini
// döndürür, dialog silinene kadar (Görev 11) iki yerde AYNI eşleme yaşar
// (dialog'un kendi bloğu export edilmiyor, kopyalanamaz).
function toWizardValues(row: ApplicationRow): ApplicationV2Input {
  return {
    period: row.period,
    childFirstName: row.childFirstName,
    childLastName: row.childLastName,
    birthDate: row.birthDate,
    gender: (row.gender ?? undefined) as ApplicationV2Input['gender'],
    guardianName: row.guardianName,
    guardianPhone: row.guardianPhone,
    guardianEmail: row.guardianEmail ?? '',
    priorityFlags: Object.fromEntries(
      PRIORITY_FLAG_KEYS.map((key) => [key, row.priorityFlags[key] === true]),
    ) as ApplicationV2Input['priorityFlags'],
    note: row.note ?? '',
    consentKvkkAydinlatma: row.consentKvkkAydinlatma ?? false,
    consentPhoto: row.consentPhoto ?? false,
    consentHealthData: row.consentHealthData ?? false,
    consentChannel: row.consentChannel ?? 'panel',
    lotteryPosition: row.lotteryPosition ?? 'havuz',
    positionReasonCode: row.positionReasonCode ?? null,
    positionNote: row.positionNote ?? null,
    ageGroupKeyOverride: row.ageGroupKeyOverride ?? null,
    specialEducation: row.specialEducation ?? false,
    preferredClassIds: row.preferredClassIds ?? [],
  };
}

export default function BasvuruSihirbaziPage() {
  const { organization } = useOrganization();
  const { applicationId } = useParams<{ applicationId?: string }>();
  const [searchParams] = useSearchParams();

  const orgId = organization?.organizationId;
  const cariYil = useCariYil(orgId);
  const isEdit = Boolean(applicationId);

  const detailQuery = useQuery({
    // G45 Faz 3 Görev 8 düzeltme turu 1 (Bulgu 4) — elle kurulmuş dizi
    // literali YERİNE `lotteryKeys.application` fabrikası (api.ts); dosyadaki
    // diğer 18 anahtarın tamamı zaten fabrikadan geliyordu.
    queryKey: lotteryKeys.application(orgId ?? 'yok', applicationId ?? 'yok'),
    queryFn: () => fetchApplication(orgId as string, applicationId as string),
    enabled: Boolean(orgId) && isEdit,
  });

  // Create modunda URL'de `?period=` varsa dönem hemen bilinir; yoksa okulun cari
  // yıl ayarı gelene kadar (`cariYil.isPending`) bilinmez sayılır — iskelet
  // gösterilir, türetilmiş dönem forma GÖMÜLMEZ (G111 D15). Edit modunda başvuru
  // gelene kadar `null` (yukarıdaki dosya başı yorumu).
  const urlDonem = normalizePeriod(searchParams.get('period'));
  const donemUrlden = urlDonem ?? defaultApplicationPeriod(new Date(), cariYil.yil);
  const period = isEdit ? (detailQuery.data?.period ?? null) : donemUrlden;
  const periodBilinir = isEdit
    ? detailQuery.data !== undefined && detailQuery.data !== null
    : urlDonem !== null || !cariYil.isPending;

  const lockQuery = useQuery({
    queryKey: lotteryKeys.lock(orgId ?? 'yok', period ?? 'yok'),
    queryFn: () => fetchPeriodLockStatus(orgId as string, period as string),
    enabled: Boolean(orgId) && periodBilinir && period !== null,
  });
  const locked = lockQuery.data === true;

  // Kilitli dönemde sihirbaz hiç açılmaz — listeye döner, aynı Türkçe metni
  // (LOTTERY_METIN.hatalar.kura_kilitli) toast ile gösterir. ⚠ SPEC HATASI
  // (task-8-brief) — spec §6.5 "gecersiz_durum" der, YANLIŞ: save_application
  // RPC'si kilitli dönemde `kura_kilitli` fırlatır (20260829140000_g41_tanim_rpc.sql:1114-1119
  // update dalı / 20260829140000_g41_tanim_rpc.sql:1135-1141 create dalı);
  // `gecersiz_durum` yalnız `status<>'pending'` iken atılır. Bu route zaten
  // RPC'ye hiç gitmeden PROAKTİF olarak aynı metni gösterir — Görev 10'un
  // gerçek submit'i kilitliyse sunucu yine `kura_kilitli` döner (son güvenlik
  // ağı, mapLotteryError zaten ayırt ediyor).
  useEffect(() => {
    if (locked) {
      toast.error(LOTTERY_METIN.hatalar.kura_kilitli);
    }
  }, [locked]);

  const pageTitle = isEdit ? LOTTERY_METIN.basvurular.form.baslikDuzenle : LOTTERY_METIN.basvurular.form.baslikYeni;

  if (isEdit && detailQuery.isPending) {
    return (
      <PageContainer title={pageTitle}>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (isEdit && detailQuery.isError) {
    return (
      <PageContainer title={pageTitle}>
        <EmptyState
          title={LOTTERY_METIN.hata.baslik}
          description={LOTTERY_METIN.hata.aciklama}
          action={<Button onClick={() => void detailQuery.refetch()}>{LOTTERY_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  if (isEdit && detailQuery.data === null) {
    return (
      <PageContainer title={pageTitle}>
        <EmptyState
          title={LOTTERY_METIN.basvurular.sihirbaz.bulunamadi.baslik}
          description={LOTTERY_METIN.basvurular.sihirbaz.bulunamadi.aciklama}
          action={
            // Bulgu 5 (E30) — edit modunda bulunamayan başvurunun KENDİ
            // dönemi yok; `donemUrlden` (URL'deki ya da hesaplanan varsayılan)
            // en iyi tahmin. G111 D15 — ayar beklenirken ve URL'de dönem yokken
            // bu tahmin takvimden türeyen geçici yıldır: bağlantı dönem taşımaz,
            // liste ekranı kendi D15 kapısıyla bekleyip dönemi ayardan kurar.
            <Button asChild>
              <Link
                to={
                  cariYil.isPending && urlDonem === null
                    ? '/lottery/applications'
                    : `/lottery/applications?period=${encodeURIComponent(donemUrlden)}`
                }
              >
                {LOTTERY_METIN.basvurular.sihirbaz.listeyeDon}
              </Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  // Buradan itibaren `period` ARTIK `string | null` DEĞİL — bu guard TS'e
  // de bunu kanıtlar (aşağıdaki lockQuery/Navigate/BasvuruSihirbazi hepsi
  // narrow edilmiş `period`u kullanır).
  if (!periodBilinir || period === null) {
    return (
      <PageContainer title={pageTitle}>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (lockQuery.isPending) {
    return (
      <PageContainer title={pageTitle}>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </PageContainer>
    );
  }

  // Bulgu 3 (Minor, fail-open) — ÖNCEDEN kilit sorgusu hata alırsa
  // `isPending=false` + `data=undefined` → `locked=false` → sihirbaz kilitli
  // dönemde bile SESSİZCE açılırdı (dört durum sözleşmesinin "hata" dalı
  // eksikti). detailQuery.isError İLE AYNI dal.
  if (lockQuery.isError) {
    return (
      <PageContainer title={pageTitle}>
        <EmptyState
          title={LOTTERY_METIN.hata.baslik}
          description={LOTTERY_METIN.hata.aciklama}
          action={<Button onClick={() => void lockQuery.refetch()}>{LOTTERY_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  if (locked) {
    // Bulgu 5 (E30) — kilitli-dönem yönlendirmesi de dönemi TAŞIR.
    return <Navigate to={`/lottery/applications?period=${encodeURIComponent(period)}`} replace />;
  }

  return (
    <PageContainer title={pageTitle}>
      <BasvuruSihirbazi
        period={period}
        ariaLabel={pageTitle}
        baslangicDegerleri={isEdit && detailQuery.data ? toWizardValues(detailQuery.data) : undefined}
      />
    </PageContainer>
  );
}
