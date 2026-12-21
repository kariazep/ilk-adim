import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery, useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { Info, IdCard, Printer, Users, ArrowLeftRight } from 'lucide-react';
import {
  APPLICATION_STATUSES,
  PRIORITY_FLAG_KEYS,
  type ApplicationStatus,
  type PriorityFlagKey,
} from '@shared/lottery';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { Skeleton } from '../../components/ui/skeleton';
import { toast } from '../../components/ui/toast';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { VeriTablosu, VeriKarti } from '../../components/ui/veri-tablosu';
import {
  lotteryKeys,
  fetchApplicationsPage,
  fetchPeriodLockStatus,
  fetchActiveLottery,
  withdrawApplication,
  applicationPeriodOptions,
  defaultApplicationPeriod,
  type ApplicationCursor,
  type ApplicationFilters,
  type ApplicationRow,
} from '../../features/lottery/api';
import { useCariYil } from '../../features/academic-year/use-cari-yil';
import { LOTTERY_METIN, mapLotteryError, APPLICATION_STATUS_TONE, LOTTERY_POSITION_TONE } from '../../features/lottery/messages';
import { AileGrubuDialog, type AileGrubuDialogApplication } from '../../features/lottery/components/aile-grubu-dialog';
import { SinifTalebiDialog, type SinifTalebiDialogApplication } from '../../features/lottery/components/sinif-talebi-dialog';
import { AdayKartiDialog, type AdayKartiTarget } from '../../features/lottery/components/aday-karti';
import { BosBasvuruFormuModal } from '../../features/lottery/components/bos-basvuru-formu-modal';
import { formatTarih } from '../../features/children/messages';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari, kampusKolonuGorunur } from '../../features/locations/filter';
import { KampusRozeti } from '../classes';
import { cn } from '../../lib/cn';

// routes/lottery/applications.tsx — Görev 10: /lottery/applications.
// routes/fees/plans.tsx + routes/fees/index.tsx kalıbı AYNEN: başvuru sorgusu
// yükleniyor/hata / içerik (filtre şeridi +
// kilit bilgisi + liste + "Daha Fazla Yükle").
//
// (REVİZYON 2026-08-02, teknik-mimari §10.2) Bu ekran "yeni ekran" kuralının
// İLK uygulamasıdır: liste filtreleri (period/durum/arama) `useSearchParams`
// İLE URL'de taşınır (`/children` ve `/fees`'in useState filtreleri BİLEREK
// DOKUNULMAZ — v1.1 iyileştirme turuna devredilir, mevcut ekranlar kuralın
// dışında bırakılmıştır).
const TUMU = '__tumu__';
const ARAMA_GECIKME_MS = 300;
const PERIOD_PATTERN = /^\d{4}-\d{4}$/;

function normalizePeriod(value: string | null): string | null {
  return value && PERIOD_PATTERN.test(value) ? value : null;
}

function normalizeDurum(value: string | null): ApplicationStatus | null {
  return value && (APPLICATION_STATUSES as readonly string[]).includes(value) ? (value as ApplicationStatus) : null;
}

// HedefRozet (announcements/index.tsx) İLE AYNI accent-pill
// deseni: öncelik bayrağı bir KATEGORİ etiketidir, DURUM değil — semantic
// Badge YASAK (§9.4). Yalnız bu ekranda tüketildiğinden ui/ komponenti
// AÇILMAZ, EKRAN-YEREL tutulur (aynı gerekçe: tek tüketici).
const PRIORITY_FLAG_PILL_CLASSES: Record<PriorityFlagKey, string> = {
  sibling: 'bg-accent-purple-bg text-accent-purple',
  staff_child: 'bg-accent-orange-bg text-accent-orange',
};

export default function LotteryApplicationsPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const orgId = organization?.organizationId;
  // G111 Koşu A (D11) — varsayılan dönem ve dönem seçici seçenekleri okulun cari
  // eğitim yılından türer (takvimden DEĞİL); `isPending` iken ayar henüz gelmedi.
  const cariYil = useCariYil(orgId);

  const period = normalizePeriod(searchParams.get('period')) ?? defaultApplicationPeriod(new Date(), cariYil.yil);
  const durum = normalizeDurum(searchParams.get('durum'));
  const aramaParam = searchParams.get('arama') ?? '';

  const [searchInput, setSearchInput] = useState(aramaParam);
  const [withdrawTargetId, setWithdrawTargetId] = useState<string | null>(null);
  // G41 Görev 14 (§6.1) — üç yeni satır/sayfa aksiyonunun dialog hedefleri.
  const [aileGrubuTarget, setAileGrubuTarget] = useState<AileGrubuDialogApplication | null>(null);
  const [sinifTalebiTarget, setSinifTalebiTarget] = useState<SinifTalebiDialogApplication | null>(null);
  const [adayKartiTarget, setAdayKartiTarget] = useState<AdayKartiTarget | null>(null);
  const [adayKartiAcik, setAdayKartiAcik] = useState(false);
  // Y4-5b F6 — boş başvuru formu penceresi.
  const [bosFormAcik, setBosFormAcik] = useState(false);

  // Bu bileşenin `arama` param'ına EN SON PROGRAMATİK OLARAK yazdığı değer
  // (Final düzeltme turu — F3, geri/ileri senkronu). `aramaParam` bu ref'ten
  // FARKLI bir DIŞ değere değişirse (tarayıcı geri/ileri) aşağıdaki effect
  // `searchInput`'u senkronlar; ref hem o effect'te hem debounce effect'inin
  // kendi push'unda güncellenir — böylece kullanıcının o an yazmakta olduğu
  // metin kendi debounce'uyla ÇAKIŞMAZ (yalnız gerçekten DIŞARIDAN gelen
  // değişiklikler senkron tetikler).
  const lastPushedAramaRef = useRef(aramaParam);

  // URL'de `period` YOKSA (ilk yükleme) hesaplanan varsayılanı geri yazar —
  // ekran hemen bu değerle çalışır (aşağıdaki `period` sabiti zaten fallback
  // taşıyor), bu effect yalnız adres çubuğunu PAYLAŞILABİLİR hale getirir.
  // G111 D15 — okulun cari yıl ayarı henüz gelmediyse (`cariYil.isPending`)
  // türetilmiş varsayılan adrese YAZILMAZ: ayar gelince varsayılan değişir ve
  // paylaşılan adreste yanlış dönem kalırdı. Bekleme bitince efekt yeniden
  // çalışır ve yalnız ayar değerini yazar.
  useEffect(() => {
    if (cariYil.isPending) return;
    if (!searchParams.get('period')) {
      const next = new URLSearchParams(searchParams);
      next.set('period', period);
      setSearchParams(next, { replace: true });
    }
    // `period`/`searchParams`/`setSearchParams` bağımlılığa EKLENDİ (G62
    // Dalga C) — kullanıcının kendi seçimini EZME riski YOK: içerideki guard
    // (`!searchParams.get('period')`) URL'de `period` bir kez yazıldıktan
    // sonra (ilk mount VEYA kullanıcının kendi seçimi) HER ZAMAN false döner,
    // bu yüzden efekt gövdesi pratikte yalnız `period` hiç yokken çalışır.
    // `cariYil.isPending` (primitive) de bağımlılıkta: ayar geldiği anda efekt
    // yeniden çalışmalı. `cariYil` nesnesi bağımlılığa KONMAZ — her render yeni
    // nesne döner.
  }, [period, searchParams, setSearchParams, cariYil.isPending]);

  // Dış değişiklik senkronu (Final düzeltme turu — F3): tarayıcı geri/ileri
  // ile `aramaParam` bu bileşenin kendi yazmadığı bir değere değişirse
  // `searchInput` (görünen metin) onunla senkronlanır — filtre zaten doğruydu,
  // eksik olan yalnız kutudaki metindi.
  useEffect(() => {
    if (aramaParam !== lastPushedAramaRef.current) {
      lastPushedAramaRef.current = aramaParam;
      setSearchInput(aramaParam);
    }
  }, [aramaParam]);

  // Arama girdisi debounce edilip URL'e yazılır (children/index.tsx'teki
  // AYNI 300ms gecikme kalıbı) — URL'in kendisi sorgu anahtarını besler,
  // ayrı bir "committed search" state'i gerekmez.
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed === aramaParam) return;
      const next = new URLSearchParams(searchParams);
      if (trimmed) next.set('arama', trimmed);
      else next.delete('arama');
      lastPushedAramaRef.current = trimmed;
      setSearchParams(next, { replace: true });
    }, ARAMA_GECIKME_MS);
    return () => clearTimeout(timer);
    // `aramaParam`/`searchParams`/`setSearchParams` bağımlılığa EKLENDİ (G62
    // Dalga C) — `aramaParam` primitive, `setSearchParams` kararlı bir
    // setter; `searchParams` değişirse efekt yeniden kurulur ama içerideki
    // `trimmed === aramaParam` guard'ı zaten güncel URL'i yansıttığından
    // ekstra bir `setSearchParams` çağrısı TETİKLENMEZ.
  }, [searchInput, aramaParam, searchParams, setSearchParams]);

  const filters: ApplicationFilters = { period, status: durum, search: aramaParam };

  // G45 Faz 3 Görev 11 — kilit kapısı ÖRGÜT GENELİ (kampüs kapsamlı DEĞİL).
  // save_application RPC'sinin `kura_kilitli` kontrolü `location_id` yüklemi
  // TAŞIMIYOR (20260829140000_g41_tanim_rpc.sql:1115-1118) — bir kampüsün
  // kurası kilitlendiğinde RPC TÜM örgüt için gönderimi reddeder. Önceki
  // kampüs-kapsamlı sorgu (kampusFiltresi/kampusAnahtari(activeLocationId))
  // çok kampüslü bir okulda B kampüsündeki kullanıcıya "Başvuru Ekle"yi
  // ETKİN gösterirdi, tıklayınca sihirbaz RPC'nin kilidiyle karşılaşıp
  // kullanıcıyı anında listeye geri atardı — routes/lottery/basvuru-
  // sihirbazi.tsx'in KENDİ kilit sorgusuyla (org geneli, `lotteryKeys.lock`
  // ÜÇÜNCÜ argümansız) AYNI anahtar/çağrı şekline çekildi.
  const lockQuery = useQuery({
    queryKey: lotteryKeys.lock(orgId ?? 'yok', period),
    queryFn: () => fetchPeriodLockStatus(orgId as string, period),
    enabled: Boolean(orgId),
  });
  const locked = lockQuery.data === true;

  // G41 Görev 14 (§6.1) — kilit sonrası Aday Kartı/CSV aksiyonlarının
  // kura kimliği kaynağı. `locked` true İKEN AYRI bir sorgu (yukarıdaki
  // fetchPeriodLockStatus İLE AYNI üç durumlu küme — api.ts başlık yorumu);
  // `locked` false iken hiç çalıştırılmaz (aksiyonlar zaten gizli).
  const activeLotteryQuery = useQuery({
    queryKey: lotteryKeys.activeLottery(orgId ?? 'yok', period, kampusAnahtari(activeLocationId)),
    queryFn: () => fetchActiveLottery(orgId as string, period, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId) && locked,
  });
  const activeLottery = activeLotteryQuery.data ?? null;

  const query = useInfiniteQuery({
    queryKey: lotteryKeys.applications(orgId ?? 'yok', filters, null, kampusAnahtari(activeLocationId)),
    queryFn: ({ pageParam }) =>
      fetchApplicationsPage(orgId as string, filters, pageParam, kampusFiltresi(activeLocationId)),
    initialPageParam: null as ApplicationCursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: Boolean(orgId),
    placeholderData: keepPreviousData,
  });

  const withdrawMutation = useMutation({
    mutationFn: (applicationId: string) => withdrawApplication(orgId as string, applicationId),
    onSuccess: () => {
      toast.success(LOTTERY_METIN.basvurular.geriCekOnay.basarili);
      void queryClient.invalidateQueries({ queryKey: lotteryKeys.applicationsAll(orgId as string) });
      setWithdrawTargetId(null);
    },
    onError: (error) => {
      toast.error(mapLotteryError(error));
    },
  });

  // G113 T8 — grup sayfası: H1 grup adıdır ("Kayıt ve Kura"), sekme satırı hemen altında;
  // "Başvurular" sekmesi bu sayfadır. Satır kancalardan SONRA, ilk erken dönüşten ÖNCE bir kez
  // kurulur; her dal satırı alır. Eski sayfa başlığı anahtarı
  // (`basvurular.baslik`) mesaj dosyasında kalır; tablo etiketi (`VeriTablosu etiket`) hâlâ onu
  // kullanır.
  const grupEtiketi = SEKME_GRUPLARI.kayitKura.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('kayitKura')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  if (query.isPending) {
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

  if (query.isError) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={LOTTERY_METIN.hata.baslik}
          description={LOTTERY_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{LOTTERY_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  const rows = query.data.pages.flatMap((page) => page.rows);
  const { filtre, kolonlar } = LOTTERY_METIN.basvurular;
  const basvuruEklenebilir = !locked;
  const kampusGorunur = kampusKolonuGorunur(locations, activeLocationId);
  const kampusAdi = new Map(locations.map((l) => [l.id, l.name]));

  // Düzeltme turu 1 (incelemeci Important bulgusu) — durum/arama filtresi
  // AKTİFKEN boş sonuç "Bu dönemde henüz başvuru yok" DEĞİL (dönemde başvuru
  // VAR, filtre eşleşmiyor) — period bir "filtre" SAYILMAZ (her zaman bir
  // değer taşır, temizlenecek bir şey değil).
  const filtreAktif = durum !== null || aramaParam.trim() !== '';
  const filtreleriTemizle = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('durum');
    next.delete('arama');
    setSearchParams(next, { replace: true });
    setSearchInput('');
  };

  // G45 Faz 3 Görev 11 — "Başvuru Ekle"/"Düzenle" artık dört adımlı tam
  // sayfa sihirbaza (routes/lottery/basvuru-sihirbazi.tsx) NAVİGE EDER;
  // dönem URL'de taşınır, sihirbaz kendi `fetchApplication`'ıyla düzenleme
  // değerlerini KENDİSİ çeker (Görev 8/§E20) — bu sayfa artık bir varsayılan
  // değer eşlemesi TAŞIMAZ (eski `dialogDefaultValues`, application-form-
  // dialog.tsx İLE BİRLİKTE silindi). G111 D15 Rev. 2 — okulun cari yıl ayarı
  // henüz gelmediyse (`cariYil.isPending`) bağlantı dönem taşımaz: sihirbaz
  // create modunda kendi D15 kapısıyla bekler ve dönemi ayardan kurar.
  const yeniBasvuruHref = cariYil.isPending
    ? '/lottery/applications/yeni'
    : `/lottery/applications/yeni?period=${encodeURIComponent(period)}`;

  return (
    <PageContainer
      title={grupEtiketi}
      description={LOTTERY_METIN.basvurular.aciklama}
      sekmeler={grupSekmeSatiri}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {/* Y4-5b F6 (K-Y4-3) — boş başvuru formu liste boşken ve kilitli dönemde de görünür
              (veriye bağlı değil, kâğıt form). */}
          <Button variant="secondary" onClick={() => setBosFormAcik(true)}>
            <Printer size={14} aria-hidden /> {LOTTERY_METIN.bosBasvuruFormu.dugme}
          </Button>
          {/* G41 Görev 14 (§6.1) — kilit sonrası TOPLU Aday Kartı (A4×4
              yazdırma + içindeki "Excel'e Aktar"). `activeLottery` yalnız
              `locked` true iken sorgulanır (yukarıdaki useQuery). */}
          {locked && activeLottery ? (
            <Button
              variant="secondary"
              onClick={() => {
                setAdayKartiTarget({ mode: 'toplu', lotteryId: activeLottery.id });
                setAdayKartiAcik(true);
              }}
            >
              <Printer size={14} aria-hidden /> {LOTTERY_METIN.adayKarti.tumunuYazdirBaslik}
            </Button>
          ) : null}
          {basvuruEklenebilir && rows.length > 0 ? (
            <Button asChild>
              <Link to={yeniBasvuruHref}>{LOTTERY_METIN.basvurular.yeniBasvuru}</Link>
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex flex-col gap-1">
          <Label htmlFor="basvurular-donem-secici">{LOTTERY_METIN.basvurular.donemSecici}</Label>
          <Select
            value={period}
            onValueChange={(value) => {
              const next = new URLSearchParams(searchParams);
              next.set('period', value);
              setSearchParams(next, { replace: true });
            }}
          >
            <SelectTrigger
              id="basvurular-donem-secici"
              aria-label={LOTTERY_METIN.basvurular.donemSecici}
              className="w-full sm:w-48"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {applicationPeriodOptions(new Date(), cariYil.yil).map((secenek) => (
                <SelectItem key={secenek} value={secenek}>
                  {secenek}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="basvurular-durum-filtre">{filtre.durum}</Label>
          <Select
            value={durum ?? TUMU}
            onValueChange={(value) => {
              const next = new URLSearchParams(searchParams);
              if (value === TUMU) next.delete('durum');
              else next.set('durum', value);
              setSearchParams(next, { replace: true });
            }}
          >
            <SelectTrigger id="basvurular-durum-filtre" aria-label={filtre.durum} className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TUMU}>{filtre.durumTumu}</SelectItem>
              {APPLICATION_STATUSES.map((deger) => (
                <SelectItem key={deger} value={deger}>
                  {LOTTERY_METIN.basvurular.durum[deger]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="basvurular-arama">{filtre.arama}</Label>
          <Input
            id="basvurular-arama"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="w-full sm:w-64"
          />
        </div>
      </div>

      {locked ? (
        <div className="flex items-start gap-3 rounded-xl border border-semantic-info-border bg-semantic-info-bg p-4 text-semantic-info-text">
          <Info aria-hidden className="mt-0.5 size-5 shrink-0" />
          <div className="flex flex-col gap-0.5">
            <p className="text-body font-semibold">{LOTTERY_METIN.basvurular.kilitli.baslik}</p>
            <p className="text-body">{LOTTERY_METIN.basvurular.kilitli.aciklama}</p>
          </div>
        </div>
      ) : null}

      {rows.length === 0 ? (
        filtreAktif ? (
          <EmptyState
            title={LOTTERY_METIN.basvurular.filtreliBos.baslik}
            description={LOTTERY_METIN.basvurular.filtreliBos.aciklama}
            action={
              <Button variant="secondary" onClick={filtreleriTemizle}>
                {LOTTERY_METIN.basvurular.filtreliBos.eylem}
              </Button>
            }
          />
        ) : (
          <EmptyState
            title={LOTTERY_METIN.basvurular.bos.baslik}
            description={LOTTERY_METIN.basvurular.bos.aciklama}
            action={
              basvuruEklenebilir ? (
                <Button asChild>
                  <Link to={yeniBasvuruHref}>{LOTTERY_METIN.basvurular.bos.eylem}</Link>
                </Button>
              ) : undefined
            }
          />
        )
      ) : (
        <>
          {/* G93-C-1 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`.
              Sütunlar/satır eylemleri/`ApplicationTableRow` DOM'u DEĞİŞMEDİ;
              kart yolu `ApplicationKart` (aşağıda, AYNI
              `ApplicationTableRowProps`). */}
          <VeriTablosu
            kolonlar={[
              kolonlar.aday,
              kolonlar.dogumTarihi,
              kolonlar.veli,
              kolonlar.oncelik,
              kolonlar.durum,
              kolonlar.kuraKonumu,
              ...(kampusGorunur ? [kolonlar.kampus] : []),
              kolonlar.islemler,
            ]}
            etiket={LOTTERY_METIN.basvurular.baslik}
            kartlar={rows.map((application) => (
              <ApplicationKart
                key={application.id}
                application={application}
                locked={locked}
                aktifKuraVarMi={activeLottery !== null}
                kampusGorunur={kampusGorunur}
                kampusAdi={kampusAdi}
                onWithdraw={() => setWithdrawTargetId(application.id)}
                onAileGrubu={() =>
                  setAileGrubuTarget({
                    id: application.id,
                    childFirstName: application.childFirstName,
                    childLastName: application.childLastName,
                    familyGroupId: application.familyGroupId ?? null,
                  })
                }
                onSinifTalepleri={() =>
                  setSinifTalebiTarget({
                    id: application.id,
                    childFirstName: application.childFirstName,
                    childLastName: application.childLastName,
                    period: application.period,
                  })
                }
                onAdayKarti={() => {
                  setAdayKartiTarget({
                    mode: 'tekil',
                    applicationId: application.id,
                    childName: `${application.childFirstName} ${application.childLastName}`,
                    guardianName: application.guardianName,
                    guardianPhone: application.guardianPhone,
                  });
                  setAdayKartiAcik(true);
                }}
              />
            ))}
          >
            {rows.map((application) => (
              <ApplicationTableRow
                key={application.id}
                application={application}
                locked={locked}
                aktifKuraVarMi={activeLottery !== null}
                kampusGorunur={kampusGorunur}
                kampusAdi={kampusAdi}
                onWithdraw={() => setWithdrawTargetId(application.id)}
                onAileGrubu={() =>
                  setAileGrubuTarget({
                    id: application.id,
                    childFirstName: application.childFirstName,
                    childLastName: application.childLastName,
                    familyGroupId: application.familyGroupId ?? null,
                  })
                }
                onSinifTalepleri={() =>
                  setSinifTalebiTarget({
                    id: application.id,
                    childFirstName: application.childFirstName,
                    childLastName: application.childLastName,
                    period: application.period,
                  })
                }
                onAdayKarti={() => {
                  setAdayKartiTarget({
                    mode: 'tekil',
                    applicationId: application.id,
                    childName: `${application.childFirstName} ${application.childLastName}`,
                    guardianName: application.guardianName,
                    guardianPhone: application.guardianPhone,
                  });
                  setAdayKartiAcik(true);
                }}
              />
            ))}
          </VeriTablosu>
          {query.hasNextPage ? (
            <Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
              {LOTTERY_METIN.basvurular.dahaFazlaYukle}
            </Button>
          ) : null}
        </>
      )}

      {orgId ? (
        <>
          <ConfirmDialog
            open={withdrawTargetId !== null}
            onOpenChange={(next) => {
              if (!next) setWithdrawTargetId(null);
            }}
            title={LOTTERY_METIN.basvurular.geriCekOnay.baslik}
            description={LOTTERY_METIN.basvurular.geriCekOnay.aciklama}
            confirmLabel={LOTTERY_METIN.basvurular.geriCekOnay.onayla}
            tone="danger"
            loading={withdrawMutation.isPending}
            onConfirm={() => {
              if (withdrawTargetId) withdrawMutation.mutate(withdrawTargetId);
            }}
          />
          {/* G41 Görev 14 (§6.1) — üç yeni dialog. Aile Grubu/Sınıf Talepleri
              satır aksiyonundan hedefiyle açılır (`target !== null` = açık);
              Aday Kartı hem satırdan (tekil) hem sayfa araç çubuğundan
              (toplu) AYNI dialogu paylaşır (`adayKartiAcik`). */}
          {aileGrubuTarget ? (
            <AileGrubuDialog
              open={aileGrubuTarget !== null}
              onOpenChange={(next) => {
                if (!next) setAileGrubuTarget(null);
              }}
              orgId={orgId}
              period={period}
              application={aileGrubuTarget}
            />
          ) : null}
          {sinifTalebiTarget ? (
            <SinifTalebiDialog
              open={sinifTalebiTarget !== null}
              onOpenChange={(next) => {
                if (!next) setSinifTalebiTarget(null);
              }}
              orgId={orgId}
              application={sinifTalebiTarget}
            />
          ) : null}
          <AdayKartiDialog
            open={adayKartiAcik}
            onOpenChange={(next) => {
              setAdayKartiAcik(next);
              // Düzeltme turu 1 (B1) — kapanışta hedef de temizlenir; aday-
              // karti.tsx'in KENDİ `if (!open || !target) return null` kapısıyla
              // BİRLİKTE çift katmanlı savunma (kart brief'i AYNEN).
              if (!next) setAdayKartiTarget(null);
            }}
            orgId={orgId}
            orgAdi={organization?.organization.name ?? ''}
            target={adayKartiTarget}
          />
          <BosBasvuruFormuModal
            open={bosFormAcik}
            onOpenChange={setBosFormAcik}
            okulAdi={organization?.organization.name ?? ''}
            logoUrl={organization?.organization.logoUrl ?? null}
          />
        </>
      ) : null}
    </PageContainer>
  );
}

interface ApplicationTableRowProps {
  application: ApplicationRow;
  locked: boolean;
  // G45 Faz 3 Görev 11 inceleme düzeltmesi (Important 2) — Aday Kartı
  // aksiyonu KAMPÜS KAPSAMLI bir sinyale bağlı olmalı; `locked` (Görev 11)
  // ÖRGÜT GENELİ oldu (save/withdraw RPC'lerinin gerçek kapsamı), ama
  // `lotteries.location_id` NOT NULL (20260812100000_g20_lokasyon_
  // kolonlar.sql) — her kura TAM OLARAK bir kampüse ait, entry'ler de öyle.
  // `activeLottery !== null` (parent'ın KAMPÜS KAPSAMLI activeLotteryQuery'si)
  // bu satırın KENDİ kampüsünün kurasının GERÇEKTEN kilitli/çekilmiş olup
  // olmadığını taşır — `locked` org geneli true iken (başka bir kampüsün
  // kurası kilitliyken) bu hâlâ `false` kalabilir.
  aktifKuraVarMi: boolean;
  kampusGorunur: boolean;
  kampusAdi: Map<string, string>;
  onWithdraw: () => void;
  onAileGrubu: () => void;
  onSinifTalepleri: () => void;
  onAdayKarti: () => void;
}

function ApplicationTableRow({
  application,
  locked,
  aktifKuraVarMi,
  kampusGorunur,
  kampusAdi,
  onWithdraw,
  onAileGrubu,
  onSinifTalepleri,
  onAdayKarti,
}: ApplicationTableRowProps) {
  const islemAcik = application.status === 'pending' && !locked;
  const aktifOncelikler = PRIORITY_FLAG_KEYS.filter((key) => application.priorityFlags[key] === true);
  // ApplicationRow.lotteryPosition OPSİYONEL (api.ts gerekçesi — eski test
  // fixture'ları); DB kolonu NOT NULL default 'havuz' olduğundan gerçek
  // akışta HER ZAMAN dolu gelir, `?? 'havuz'` yalnız savunmacı köprü.
  const konum = application.lotteryPosition ?? 'havuz';
  // E11 — havuz_disi başvurunun entry'si/kodu YOKTUR, Aday Kartı aksiyonu
  // hiç gösterilmez. İnceleme düzeltmesi (Important 2) — ÖNCEDEN `locked`
  // (org geneli) kullanıyordu: çok kampüslü bir okulda A kampüsünün kurası
  // kilitliyken B kampüsünün HER satırında bu düğme SESSİZCE belirirdi
  // (tıklanınca entry'si olmayan bir başvuru için boş dialog açardı).
  // `aktifKuraVarMi` bu satırın KENDİ kampüsünün kurasının varlığını taşır.
  const adayKartiGorunur = aktifKuraVarMi && konum !== 'havuz_disi';

  return (
    <tr className="border-b border-natural-border-subtle last:border-b-0">
      <td className="px-4 py-3 text-body text-natural-text">
        {application.childFirstName} {application.childLastName}
      </td>
      <td className="px-4 py-3 text-body text-natural-text">{formatTarih(application.birthDate)}</td>
      <td className="px-4 py-3">
        <div className="flex flex-col">
          <span className="text-body text-natural-text">{application.guardianName}</span>
          <span className="text-caption text-natural-text-muted">{application.guardianPhone}</span>
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-1">
          {aktifOncelikler.map((key) => (
            <span
              key={key}
              className={cn(
                'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                PRIORITY_FLAG_PILL_CLASSES[key],
              )}
            >
              {LOTTERY_METIN.basvurular.oncelikBayraklari[key]}
            </span>
          ))}
        </div>
      </td>
      <td className="px-4 py-3">
        <Badge tone={APPLICATION_STATUS_TONE[application.status]}>
          {LOTTERY_METIN.basvurular.durum[application.status]}
        </Badge>
      </td>
      {/* G41 Görev 14 (§6.1) — "Kura Konumu" kolonu (havuz neutral/dogrudan
          info/havuz_disi warning — LOTTERY_POSITION_TONE, messages.ts). */}
      <td className="px-4 py-3">
        <Badge tone={LOTTERY_POSITION_TONE[konum]}>{LOTTERY_METIN.basvurular.kuraKonumu[konum]}</Badge>
      </td>
      {kampusGorunur ? (
        <td className="px-4 py-3">
          {application.locationId && kampusAdi.get(application.locationId) ? (
            <KampusRozeti>{kampusAdi.get(application.locationId) as string}</KampusRozeti>
          ) : null}
        </td>
      ) : null}
      <td className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {islemAcik ? (
            <>
              <Button asChild variant="ghost" size="md">
                {/* FINAL düzeltme (Minor #5) — düzenle bağlantısı HER durumda
                    başvurunun kendi dönemini (`application.period`) TAŞIR
                    (E30); ÖNCEDEN `?period=` yoktu, sihirbaz Geri Dön
                    çıkışında varsayılan döneme düşerdi. Görev 8'in "yeni"
                    bağlantısı (`yeniBasvuruHref`) ise dönemi yalnız ayar
                    bilindiğinde taşır (G111 A-2: ayar beklenirken dönemsiz). */}
                <Link to={`/lottery/applications/${application.id}/duzenle?period=${encodeURIComponent(application.period)}`}>
                  {LOTTERY_METIN.basvurular.duzenle}
                </Link>
              </Button>
              <Button variant="ghost" size="md" onClick={onWithdraw}>
                {LOTTERY_METIN.basvurular.geriCek}
              </Button>
              <Button variant="ghost" size="md" onClick={onAileGrubu}>
                <Users size={14} aria-hidden /> {LOTTERY_METIN.basvurular.aileGrubu}
              </Button>
              <Button variant="ghost" size="md" onClick={onSinifTalepleri}>
                <ArrowLeftRight size={14} aria-hidden /> {LOTTERY_METIN.basvurular.sinifTalepleri}
              </Button>
            </>
          ) : null}
          {adayKartiGorunur ? (
            <Button variant="ghost" size="md" onClick={onAdayKarti}>
              <IdCard size={14} aria-hidden /> {LOTTERY_METIN.basvurular.adayKarti}
            </Button>
          ) : null}
        </div>
      </td>
    </tr>
  );
}

// G93-C-1 — kart görünümü (<768px) için ApplicationTableRow'un DOM emsali.
// AYNI `ApplicationTableRowProps`, AYNI `islemAcik`/`aktifOncelikler`/`konum`/
// `adayKartiGorunur` hesabı. B-2 kuralı — birden çok düğme varsa ilki
// (Düzenle) kartta primary, diğerleri (Geri çek/Aile Grubu/Sınıf Talepleri/
// Aday Kartı) ghost KALIR.
function ApplicationKart({
  application,
  locked,
  aktifKuraVarMi,
  kampusGorunur,
  kampusAdi,
  onWithdraw,
  onAileGrubu,
  onSinifTalepleri,
  onAdayKarti,
}: ApplicationTableRowProps) {
  const islemAcik = application.status === 'pending' && !locked;
  const aktifOncelikler = PRIORITY_FLAG_KEYS.filter((key) => application.priorityFlags[key] === true);
  const konum = application.lotteryPosition ?? 'havuz';
  const adayKartiGorunur = aktifKuraVarMi && konum !== 'havuz_disi';
  const adSoyad = `${application.childFirstName} ${application.childLastName}`;
  const kolonlar = LOTTERY_METIN.basvurular.kolonlar;

  return (
    <VeriKarti
      baslik={adSoyad}
      rozet={<Badge tone={APPLICATION_STATUS_TONE[application.status]}>{LOTTERY_METIN.basvurular.durum[application.status]}</Badge>}
      alanlar={[
        { etiket: kolonlar.dogumTarihi, deger: formatTarih(application.birthDate) },
        {
          etiket: kolonlar.veli,
          deger: (
            <div className="flex flex-col">
              <span className="text-body text-natural-text">{application.guardianName}</span>
              <span className="text-caption text-natural-text-muted">{application.guardianPhone}</span>
            </div>
          ),
        },
        {
          etiket: kolonlar.oncelik,
          deger: (
            <div className="flex flex-wrap gap-1">
              {aktifOncelikler.map((key) => (
                <span
                  key={key}
                  className={cn(
                    'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                    PRIORITY_FLAG_PILL_CLASSES[key],
                  )}
                >
                  {LOTTERY_METIN.basvurular.oncelikBayraklari[key]}
                </span>
              ))}
            </div>
          ),
        },
        {
          etiket: kolonlar.kuraKonumu,
          deger: <Badge tone={LOTTERY_POSITION_TONE[konum]}>{LOTTERY_METIN.basvurular.kuraKonumu[konum]}</Badge>,
        },
        ...(kampusGorunur
          ? [
              {
                etiket: kolonlar.kampus,
                deger:
                  application.locationId && kampusAdi.get(application.locationId) ? (
                    <KampusRozeti>{kampusAdi.get(application.locationId) as string}</KampusRozeti>
                  ) : null,
              },
            ]
          : []),
      ]}
      islemler={
        islemAcik || adayKartiGorunur ? (
          <>
            {islemAcik ? (
              <>
                <Button asChild size="md">
                  <Link to={`/lottery/applications/${application.id}/duzenle?period=${encodeURIComponent(application.period)}`}>
                    {LOTTERY_METIN.basvurular.duzenle}
                  </Link>
                </Button>
                <Button variant="ghost" size="md" onClick={onWithdraw}>
                  {LOTTERY_METIN.basvurular.geriCek}
                </Button>
                <Button variant="ghost" size="md" onClick={onAileGrubu}>
                  <Users size={14} aria-hidden /> {LOTTERY_METIN.basvurular.aileGrubu}
                </Button>
                <Button variant="ghost" size="md" onClick={onSinifTalepleri}>
                  <ArrowLeftRight size={14} aria-hidden /> {LOTTERY_METIN.basvurular.sinifTalepleri}
                </Button>
              </>
            ) : null}
            {adayKartiGorunur ? (
              <Button variant="ghost" size="md" onClick={onAdayKarti}>
                <IdCard size={14} aria-hidden /> {LOTTERY_METIN.basvurular.adayKarti}
              </Button>
            ) : null}
          </>
        ) : undefined
      }
    />
  );
}
