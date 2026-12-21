import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, Link } from 'react-router';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { EmptyState } from '../../components/ui/empty-state';
import { Label } from '../../components/ui/label';
import { LotteryTicket, type LotteryOutcome } from '../../components/ui/lottery-ticket';
import { ClassBadge } from '../../components/ui/class-badge';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { Skeleton } from '../../components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '../../components/ui/dialog';
import { Textarea } from '../../components/ui/textarea';
import { toast } from '../../components/ui/toast';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import {
  lotteryKeys,
  fetchLotteries,
  fetchLotteryResults,
  fetchUnmetRequests,
  fetchLotteryPlacementEvents,
  fetchHavuzDisiApplications,
  fetchLotterySnapshot,
  approveLottery,
  generateLotteryReport,
  getLotteryMinutesUrl,
  withdrawPlacedApplication,
  applicationPeriodOptions,
  defaultApplicationPeriod,
  type LotteryResultRow,
  type LotteryRow,
  type PlacementEventRow,
  type PositionReasonCode,
} from '../../features/lottery/api';
import { fetchClasses, type ClassSummary } from '../../features/classes/api';
import { useCariYil } from '../../features/academic-year/use-cari-yil';
import { LOTTERY_METIN, mapLotteryError, LOTTERY_STATUS_TONE } from '../../features/lottery/messages';
import { EnrollDialog } from '../../features/lottery/components/enroll-dialog';
import { YedekCagirDialog, type GroupAvailability } from '../../features/lottery/components/yedek-cagir-dialog';
import { LotteryMetaDialog } from '../../features/lottery/components/lottery-meta-dialog';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari } from '../../features/locations/filter';

// routes/lottery/results.tsx — Görev 11: /lottery/results. draw.tsx İLE AYNI
// dönem seçici kalıbı + AYRICA `kuraId` URL param'ı (dönemin lotteries
// listesinden HANGİ kuranın sonuçları gösteriliyor — draw.tsx'in "Sonuçlara
// Git" linki bu iki param'ı BİRLİKTE taşır). `kuraId` YOKSA/geçersizse
// listenin İLK öğesi (created_at desc — EN YENİ kura) örtük seçilir.
//
// G41 Kura v2 Görev 16 (§6.1) — TAM YENİDEN YAZIM: durum-bazlı gövde
// (draft→boş; locked→bilgi bloğu + Meta Düzenle, Görev 15'in "kapsam dışı"
// bulgusu kapanır; drawn/approved→grup sekmeleri [doğrudan/asil/yedek] +
// havuz dışı + karşılanamayanlar/gevşetmeler); approved'ta Yedeği Çağır +
// Vazgeçti İşaretle + Kayda Dönüştür v2 (sapma notu) + tutanak/denetim eki
// indirme + Meta Düzenle. ONAY (owner/admin ikisine de AÇIK — kontrolör
// netleştirmesi #3'ün "DUR" düzeltmesi AYNEN, Görev 11 yorumu) İKİ ADIMLI
// (lottery-report EF → path → approveLottery(...,path)) KORUNUR.
const PERIOD_PATTERN = /^\d{4}-\d{4}$/;

function normalizePeriod(value: string | null): string | null {
  return value && PERIOD_PATTERN.test(value) ? value : null;
}

// G19 Görev 7 (C1) — "Tutanağı İndir"/"Denetim Eki İndir" dosya adları için
// dönem etiketini (ör. "2027-2028") URL/dosya-adı güvenli bir slug'a çevirir.
const TURKCE_ASCII: Record<string, string> = {
  ğ: 'g',
  Ğ: 'g',
  ş: 's',
  Ş: 's',
  ı: 'i',
  İ: 'i',
  ç: 'c',
  Ç: 'c',
  ö: 'o',
  Ö: 'o',
  ü: 'u',
  Ü: 'u',
};

function donemSlug(donem: string): string {
  return donem
    .split('')
    .map((karakter) => TURKCE_ASCII[karakter] ?? karakter)
    .join('')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-');
}

const TICKET_OUTCOME: Record<LotteryResultRow['outcome'], LotteryOutcome> = {
  placed: 'placed',
  reserve: 'waitlist',
};

interface GroupDef {
  key: string;
  label: string;
  quota: number;
  reserveCount: number;
}

// v2 kurada `criteria.age_groups` (draw sırasıyla) sekme listesidir; v1
// (§3 salt-okunur, TK-B) HİÇ age_groups TAŞIMAZ — TEK sabit sekmeye düşer
// (backfill'in TÜM v1 satırları `age_group_key='v1'`e yazması sayesinde bu
// fallback ekranı ÇÖKERTMEDEN eski kayıtları da gösterebilir).
function gruplariCoz(lottery: LotteryRow): GroupDef[] {
  const c = lottery.criteria;
  if (c.version === 2) {
    return c.age_groups.map((g) => ({ key: g.key, label: g.label, quota: g.quota, reserveCount: g.reserve_count }));
  }
  return [
    { key: 'v1', label: LOTTERY_METIN.sonuclar.grup.eskiKuraEtiketi, quota: lottery.quota, reserveCount: lottery.reserveCount },
  ];
}

// §5.9 coalesce zincirinin istemci ikizi (`g41_atanan_sinif` AYNEN) —
// EnrollDialog'un "varsayılan sınıf" gösterimi/sapma tespiti İÇİN; sunucu
// KENDİ hesabını RPC İÇİNDE bağımsız yapar, bu yalnız DOĞRU bir öneridir.
function atananSinifId(row: LotteryResultRow, placementEvents: PlacementEventRow[]): string | null {
  const promotions = placementEvents.filter((e) => e.kind === 'reserve_promoted' && e.applicationId === row.applicationId);
  if (promotions.length > 0) {
    const latest = promotions.reduce((a, b) => (a.createdAt > b.createdAt ? a : b));
    return latest.classId;
  }
  return row.classId;
}

// §5.8 "kullanılabilir boşalma = vacated − önceki terfiler", GRUP bazlı —
// grup `fromCandidateNo`nun (o zaman placed olan aday) `lottery_results`teki
// `ageGroupKey`si üzerinden çözülür (kural (c), 20260829170000_g41_kayit_
// rpc.sql yorumu AYNEN).
function grupBosalmalari(groups: GroupDef[], results: LotteryResultRow[], events: PlacementEventRow[]): GroupAvailability[] {
  const grupByCandidateNo = new Map(results.map((r) => [r.candidateNo, r.ageGroupKey]));
  const vacated = new Map<string, number>();
  const promoted = new Map<string, number>();
  for (const e of events) {
    if (e.fromCandidateNo === null) continue;
    const grup = grupByCandidateNo.get(e.fromCandidateNo);
    if (!grup) continue;
    const hedef = e.kind === 'vacated' ? vacated : e.kind === 'reserve_promoted' ? promoted : null;
    if (hedef) hedef.set(grup, (hedef.get(grup) ?? 0) + 1);
  }
  return groups.map((g) => ({
    groupKey: g.key,
    groupLabel: g.label,
    available: Math.max((vacated.get(g.key) ?? 0) - (promoted.get(g.key) ?? 0), 0),
  }));
}

export default function LotteryResultsPage() {
  const { organization } = useOrganization();
  const { activeLocationId } = useLocations();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const orgId = organization?.organizationId;
  // G111 Koşu A (D11) — varsayılan dönem ve dönem seçici seçenekleri okulun cari
  // eğitim yılından türer (takvimden DEĞİL); `isPending` iken ayar henüz gelmedi.
  const cariYil = useCariYil(orgId);
  const period = normalizePeriod(searchParams.get('period')) ?? defaultApplicationPeriod(new Date(), cariYil.yil);

  const [enrollTarget, setEnrollTarget] = useState<LotteryResultRow | null>(null);
  const [vazgecTarget, setVazgecTarget] = useState<LotteryResultRow | null>(null);
  const [yedekCagirOpen, setYedekCagirOpen] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);
  const [activeGroupKey, setActiveGroupKey] = useState<string | null>(null);

  // draw.tsx İLE AYNI gerekçe (G62 Dalga C) — guard URL'de `period` bir kez
  // yazıldıktan sonra hep false döner, bu yüzden bağımlılık eklenmesi
  // kullanıcının seçimini EZMEZ.
  // G111 D15 — okulun cari yıl ayarı henüz gelmediyse (`cariYil.isPending`)
  // türetilmiş varsayılan adrese YAZILMAZ: ayar gelince varsayılan değişir ve
  // paylaşılan adreste yanlış dönem kalırdı. Bekleme bitince efekt yeniden
  // çalışır (`cariYil.isPending` bağımlılıkta) ve yalnız ayar değerini yazar.
  useEffect(() => {
    if (cariYil.isPending) return;
    if (!searchParams.get('period')) {
      const next = new URLSearchParams(searchParams);
      next.set('period', period);
      setSearchParams(next, { replace: true });
    }
  }, [period, searchParams, setSearchParams, cariYil.isPending]);

  // G111 D15 Rev. 2 — okulun cari yıl ayarı henüz gelmediyse (`cariYil.isPending`)
  // Kura paneli bağlantıları dönem taşımaz; Kura paneli kendi D15 kapısıyla ayar
  // gelince dönemi adrese yazar.
  const kuraPaneliHref = (ek?: string): string => {
    const sorgu = [cariYil.isPending ? null : `period=${period}`, ek].filter(Boolean).join('&');
    return sorgu ? `/lottery/draw?${sorgu}` : '/lottery/draw';
  };

  const lotteriesQuery = useQuery({
    queryKey: lotteryKeys.lotteries(orgId ?? 'yok', period, kampusAnahtari(activeLocationId)),
    queryFn: () => fetchLotteries(orgId as string, period, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });

  const lotteries = lotteriesQuery.data ?? [];
  const kuraIdParam = searchParams.get('kuraId');
  const selectedLottery = lotteries.find((l) => l.id === kuraIdParam) ?? lotteries[0] ?? null;

  const isLocked = selectedLottery?.status === 'locked';
  const isDrawnOrApproved = selectedLottery?.status === 'drawn' || selectedLottery?.status === 'approved';
  const isApproved = selectedLottery?.status === 'approved';
  const isV2 = selectedLottery ? selectedLottery.criteria.version === 2 : false;

  const snapshotQuery = useQuery({
    queryKey: lotteryKeys.lockSnapshot(orgId ?? 'yok', selectedLottery?.id ?? 'yok', selectedLottery?.lockNo ?? 0),
    queryFn: () => fetchLotterySnapshot(orgId as string, selectedLottery?.id as string, selectedLottery?.lockNo ?? 0),
    enabled: Boolean(orgId) && isLocked,
  });

  const resultsQuery = useQuery({
    queryKey: lotteryKeys.results(orgId ?? 'yok', selectedLottery?.id ?? 'yok'),
    queryFn: () => fetchLotteryResults(orgId as string, selectedLottery?.id as string),
    enabled: Boolean(orgId) && isDrawnOrApproved,
  });

  const unmetQuery = useQuery({
    queryKey: [...lotteryKeys.results(orgId ?? 'yok', selectedLottery?.id ?? 'yok'), 'unmet'],
    queryFn: () => fetchUnmetRequests(orgId as string, selectedLottery?.id as string),
    enabled: Boolean(orgId) && isDrawnOrApproved,
  });

  const placementEventsQuery = useQuery({
    queryKey: [...lotteryKeys.results(orgId ?? 'yok', selectedLottery?.id ?? 'yok'), 'placement-events'],
    queryFn: () => fetchLotteryPlacementEvents(orgId as string, selectedLottery?.id as string),
    enabled: Boolean(orgId) && isDrawnOrApproved,
  });

  const havuzDisiQuery = useQuery({
    queryKey: [...lotteryKeys.all(orgId ?? 'yok'), 'havuz-disi', period, kampusAnahtari(activeLocationId)],
    queryFn: () => fetchHavuzDisiApplications(orgId as string, period, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId) && isDrawnOrApproved,
  });

  const classesQuery = useQuery({
    queryKey: [...lotteryKeys.all(orgId ?? 'yok'), 'classes-for-results', kampusAnahtari(activeLocationId)],
    queryFn: () => fetchClasses(orgId as string, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId) && isDrawnOrApproved,
  });

  const classesById = useMemo(() => new Map((classesQuery.data ?? []).map((c) => [c.id, c] as const)), [classesQuery.data]);

  const groups = useMemo(() => (selectedLottery ? gruplariCoz(selectedLottery) : []), [selectedLottery]);

  useEffect(() => {
    if (groups.length > 0 && (activeGroupKey === null || !groups.some((g) => g.key === activeGroupKey))) {
      setActiveGroupKey(groups[0].key);
    }
  }, [groups, activeGroupKey]);

  const results = useMemo(() => resultsQuery.data ?? [], [resultsQuery.data]);
  const availability = useMemo(
    () => grupBosalmalari(groups, results, placementEventsQuery.data ?? []),
    [groups, results, placementEventsQuery.data],
  );

  const invalidateSonuclar = () => {
    if (!orgId || !selectedLottery) return;
    void queryClient.invalidateQueries({ queryKey: lotteryKeys.results(orgId, selectedLottery.id) });
  };

  const approveMutation = useMutation({
    mutationFn: async () => {
      const lotteryId = selectedLottery?.id as string;
      const org = orgId as string;
      const { path } = await generateLotteryReport(org, lotteryId);
      return approveLottery(org, lotteryId, path);
    },
    onSuccess: () => {
      toast.success(LOTTERY_METIN.sonuclar.onaylaBasarili);
      void queryClient.invalidateQueries({ queryKey: lotteryKeys.lotteries(orgId as string, period) });
      // Düzeltme turu 1 (B6, kontrolör kararı) — `approve_lottery` BAŞARIYLA
      // tamamlandığında `g41_bosalma_tazele` KENDİLİĞİNDEN çalışır (Y2, §5.7
      // devri) — kilit sonrası vazgeçmiş+placed adaylar burada `vacated`
      // olayına dönüşebilir; sonuçlar sorgusu (results/unmet/placement-events)
      // da tazelenmeli, yalnız lotteries listesi YETMEZ.
      invalidateSonuclar();
    },
    // Aşama 12 Görev 14a final triyaj #4: İKİ ADIMLI onayın (rapor üret →
    // approve RPC) İKİNCİ adımı sunucuda BAŞARILI olup yanıt ağda kaybolabilir
    // — onSuccess İLE AYNI anahtar seti invalidate edilir ki ekran GERÇEK
    // sunucu durumunu göstersin.
    onError: (error) => {
      toast.error(mapLotteryError(error));
      void queryClient.invalidateQueries({ queryKey: lotteryKeys.lotteries(orgId as string, period) });
      // B6 (devam) — İKİNCİ adım (approve RPC) sunucuda BAŞARILI olup yanıt
      // kaybolmuş OLABİLİR (final triyaj #4'ün AYNI senaryosu); bu durumda
      // approve_lottery'nin KENDİ `g41_bosalma_tazele` çağrısı ZATEN
      // tamamlanmış olabilir — sonuçlar sorgusu da tazelenir.
      invalidateSonuclar();
    },
  });

  // Y7-10 P6 — onaydaki tutanak onaydan ÖNCE üretilir ("onay bekliyor" yazar) ve sonradan "Meta Düzenle" ile
  // girilen komisyon / onaylayan ona girmez; bu yüzden indirme, denetim eki gibi İNDİRME ANINDA belgeyi yeniden
  // üretir ve dönen `path`i imzalar. `minutesUrl` yalnız düğmenin görünme koşuludur; üretim düşerse eski belge verilmez.
  const downloadMutation = useMutation({
    mutationFn: async () => {
      const { path } = await generateLotteryReport(orgId as string, selectedLottery?.id as string);
      return getLotteryMinutesUrl(path, `kura-tutanagi-${donemSlug(selectedLottery?.period as string)}.pdf`);
    },
    onSuccess: (url) => {
      if (!url) {
        toast.error(LOTTERY_METIN.sonuclar.tutanakIndirilemedi);
        return;
      }
      window.open(url, '_blank', 'noopener,noreferrer');
    },
    onError: () => {
      toast.error(LOTTERY_METIN.sonuclar.tutanakIndirilemedi);
    },
  });

  // G41 Kura v2 Görev 16 (§8 son paragrafı) — denetim eki: `minutesUrl`in
  // AKSİNE kalıcı bir sütun YOK; tutanak indirmesi gibi İNDİRME ANINDA `lottery-report`
  // EF'i YENİDEN çağrılır (`upsert:true` ile idempotent — tutanağı da
  // yeniden üretir, ZARARSIZ) ve yanıttaki `annexPath` alınır.
  const annexMutation = useMutation({
    mutationFn: async () => {
      const { annexPath } = await generateLotteryReport(orgId as string, selectedLottery?.id as string);
      if (!annexPath) return null;
      return getLotteryMinutesUrl(annexPath, `kura-denetim-eki-${donemSlug(selectedLottery?.period as string)}.pdf`);
    },
    onSuccess: (url) => {
      if (!url) {
        toast.error(LOTTERY_METIN.sonuclar.denetimEkiIndirilemedi);
        return;
      }
      window.open(url, '_blank', 'noopener,noreferrer');
    },
    onError: () => {
      toast.error(LOTTERY_METIN.sonuclar.denetimEkiIndirilemedi);
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: (note: string) => withdrawPlacedApplication(orgId as string, vazgecTarget?.applicationId as string, note),
    onSuccess: () => {
      toast.success(LOTTERY_METIN.sonuclar.vazgecti.basarili);
      setVazgecTarget(null);
      invalidateSonuclar();
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  // G113 T8 — grup sayfası: H1 grup adıdır ("Kayıt ve Kura"), sekme satırı hemen altında; "Sonuçlar"
  // sekmesi bu sayfadır. Satır kancalardan SONRA, ilk erken dönüşten ÖNCE bir kez kurulur; her dal
  // satırı alır. Eski sayfa başlığı anahtarı (`sonuclar.baslik`) mesaj
  // dosyasında kalır; grup sekmelerinin `aria-label`ı (yaş grupları `TabsList`) hâlâ onu kullanır.
  const grupEtiketi = SEKME_GRUPLARI.kayitKura.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('kayitKura')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  if (lotteriesQuery.isPending) {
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

  if (lotteriesQuery.isError) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={LOTTERY_METIN.hata.baslik}
          description={LOTTERY_METIN.hata.aciklama}
          action={<Button onClick={() => void lotteriesQuery.refetch()}>{LOTTERY_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  const donemSecici = (
    <div className="flex flex-col gap-1">
      <Label htmlFor="sonuclar-donem-secici">{LOTTERY_METIN.sonuclar.donemSecici}</Label>
      <Select
        value={period}
        onValueChange={(value) => {
          const next = new URLSearchParams(searchParams);
          next.set('period', value);
          next.delete('kuraId');
          setSearchParams(next, { replace: true });
        }}
      >
        <SelectTrigger id="sonuclar-donem-secici" aria-label={LOTTERY_METIN.sonuclar.donemSecici} className="w-48">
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
  );

  if (lotteries.length === 0 || selectedLottery === null) {
    return (
      // E-4 (G93 devir) — kura yokken boş durum; `ui:tara` bu dalın description
      // TAŞIMADIĞINI bulmuştu (yükleniyor/hata dalları DEĞİŞMEDİ).
      <PageContainer title={grupEtiketi} description={LOTTERY_METIN.sonuclar.aciklama} sekmeler={grupSekmeSatiri}>
        {donemSecici}
        <EmptyState
          title={LOTTERY_METIN.sonuclar.bos.baslik}
          description={LOTTERY_METIN.sonuclar.bos.aciklama}
          action={
            <Button asChild>
              <Link to={kuraPaneliHref()}>{LOTTERY_METIN.cekim.kuraOlustur}</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const kuraSecici = (
    <div className="flex flex-col gap-1">
      <Label htmlFor="sonuclar-kura-secici">{LOTTERY_METIN.sonuclar.kuraSecici}</Label>
      <Select
        value={selectedLottery.id}
        onValueChange={(value) => {
          const next = new URLSearchParams(searchParams);
          next.set('kuraId', value);
          setSearchParams(next, { replace: true });
        }}
      >
        <SelectTrigger id="sonuclar-kura-secici" aria-label={LOTTERY_METIN.sonuclar.kuraSecici} className="w-64">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {lotteries.map((lottery) => (
            <SelectItem key={lottery.id} value={lottery.id}>
              {lottery.title} · {LOTTERY_METIN.cekim.durum[lottery.status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  if (selectedLottery.status === 'draft') {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <div className="flex flex-wrap gap-4">
          {donemSecici}
          {kuraSecici}
        </div>
        <EmptyState
          title={LOTTERY_METIN.sonuclar.cekilmedi.baslik}
          description={LOTTERY_METIN.sonuclar.cekilmedi.aciklama}
        />
      </PageContainer>
    );
  }

  if (isLocked) {
    const { kilitliBilgi } = LOTTERY_METIN.sonuclar;
    const { kilit } = LOTTERY_METIN.cekim;
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <div className="flex flex-wrap gap-4">
          {donemSecici}
          {kuraSecici}
        </div>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="font-display font-bold">{kilitliBilgi.baslik}</CardTitle>
            <Badge tone={LOTTERY_STATUS_TONE.locked}>{LOTTERY_METIN.cekim.durum.locked}</Badge>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-body text-natural-text-secondary">{kilitliBilgi.aciklama}</p>
            <dl className="grid grid-cols-1 gap-3 text-body text-natural-text sm:grid-cols-2">
              <div>
                <dt className="text-caption text-natural-text-muted">{kilit.lockNo}</dt>
                <dd>{selectedLottery.lockNo ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-caption text-natural-text-muted">{kilit.entryCount}</dt>
                <dd>{snapshotQuery.data?.entryCount ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-caption text-natural-text-muted">{kilit.rulesHash}</dt>
                <dd className="break-all font-mono text-caption">{selectedLottery.rulesHash ?? '—'}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild>
                <Link to={kuraPaneliHref(`kuraId=${selectedLottery.id}`)}>
                  {kilitliBilgi.kontrolEkraninaGit}
                </Link>
              </Button>
              <Button variant="secondary" onClick={() => setMetaOpen(true)}>
                {LOTTERY_METIN.sonuclar.metaDuzenle.buton}
              </Button>
            </div>
          </CardContent>
        </Card>
        {orgId ? (
          <LotteryMetaDialog
            open={metaOpen}
            onOpenChange={setMetaOpen}
            orgId={orgId}
            lottery={selectedLottery}
            onSaved={() => void queryClient.invalidateQueries({ queryKey: lotteryKeys.lotteries(orgId, period) })}
          />
        ) : null}
      </PageContainer>
    );
  }

  if (resultsQuery.isPending) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <div className="flex flex-wrap gap-4">
          {donemSecici}
          {kuraSecici}
        </div>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (resultsQuery.isError) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <div className="flex flex-wrap gap-4">
          {donemSecici}
          {kuraSecici}
        </div>
        <EmptyState
          title={LOTTERY_METIN.hata.baslik}
          description={LOTTERY_METIN.hata.aciklama}
          action={<Button onClick={() => void resultsQuery.refetch()}>{LOTTERY_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  const activeGroup = groups.find((g) => g.key === activeGroupKey) ?? groups[0] ?? null;

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {selectedLottery.status === 'drawn' ? (
        <Button loading={approveMutation.isPending} onClick={() => approveMutation.mutate()}>
          {LOTTERY_METIN.sonuclar.onayla}
        </Button>
      ) : null}
      {isApproved && selectedLottery.minutesUrl ? (
        <Button variant="secondary" loading={downloadMutation.isPending} onClick={() => downloadMutation.mutate()}>
          {LOTTERY_METIN.sonuclar.tutanagiIndir}
        </Button>
      ) : null}
      {isApproved && isV2 ? (
        <Button variant="secondary" loading={annexMutation.isPending} onClick={() => annexMutation.mutate()}>
          {LOTTERY_METIN.sonuclar.denetimEkiIndir}
        </Button>
      ) : null}
      {isApproved ? (
        <Button
          variant="secondary"
          disabled={placementEventsQuery.isError}
          onClick={() => setYedekCagirOpen(true)}
        >
          {LOTTERY_METIN.sonuclar.yedegiCagir.buton}
        </Button>
      ) : null}
      {isApproved ? (
        <Button variant="ghost" onClick={() => setMetaOpen(true)}>
          {LOTTERY_METIN.sonuclar.metaDuzenle.buton}
        </Button>
      ) : null}
    </div>
  );

  return (
    <PageContainer title={grupEtiketi} description={LOTTERY_METIN.sonuclar.aciklama} actions={actions} sekmeler={grupSekmeSatiri}>
      <div className="flex flex-wrap gap-4">
        {donemSecici}
        {kuraSecici}
      </div>

      {placementEventsQuery.isError || classesQuery.isError ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-semantic-danger/30 bg-semantic-danger-bg p-3">
          <p className="text-caption text-semantic-danger">{LOTTERY_METIN.sonuclar.yardimciVeriHatasi}</p>
          {placementEventsQuery.isError ? (
            <Button size="sm" variant="secondary" onClick={() => void placementEventsQuery.refetch()}>
              {LOTTERY_METIN.hata.tekrarDene}
            </Button>
          ) : null}
          {classesQuery.isError ? (
            <Button size="sm" variant="secondary" onClick={() => void classesQuery.refetch()}>
              {LOTTERY_METIN.hata.tekrarDene}
            </Button>
          ) : null}
        </div>
      ) : null}

      {groups.length > 1 && activeGroup ? (
        <Tabs value={activeGroup.key} onValueChange={setActiveGroupKey}>
          <TabsList aria-label={LOTTERY_METIN.sonuclar.baslik} className="w-max">
            {groups.map((g) => (
              <TabsTrigger key={g.key} value={g.key}>
                {g.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {groups.map((g) => (
            <TabsContent key={g.key} value={g.key}>
              <GroupSonuclari
                group={g}
                results={results}
                classesById={classesById}
                placementEvents={placementEventsQuery.data ?? []}
                approved={isApproved}
                onEnroll={setEnrollTarget}
                onVazgec={setVazgecTarget}
              />
            </TabsContent>
          ))}
        </Tabs>
      ) : activeGroup ? (
        <GroupSonuclari
          group={activeGroup}
          results={results}
          classesById={classesById}
          placementEvents={placementEventsQuery.data ?? []}
          approved={isApproved}
          onEnroll={setEnrollTarget}
          onVazgec={setVazgecTarget}
        />
      ) : null}

      <HavuzDisiBolumu query={havuzDisiQuery} />

      <KarsilanamayanlarBolumu query={unmetQuery} results={results} />

      {orgId && selectedLottery ? (
        <EnrollDialog
          open={enrollTarget !== null}
          onOpenChange={(next) => {
            if (!next) setEnrollTarget(null);
          }}
          orgId={orgId}
          applicationId={enrollTarget?.applicationId ?? ''}
          childName={enrollTarget ? `${enrollTarget.childFirstName} ${enrollTarget.childLastName}` : ''}
          assignedClassId={enrollTarget ? atananSinifId(enrollTarget, placementEventsQuery.data ?? []) : null}
          onEnrolled={() => {
            invalidateSonuclar();
            setEnrollTarget(null);
          }}
        />
      ) : null}

      {orgId && selectedLottery ? (
        <YedekCagirDialog
          open={yedekCagirOpen}
          onOpenChange={setYedekCagirOpen}
          orgId={orgId}
          lotteryId={selectedLottery.id}
          availability={availability}
          onPromoted={() => {
            invalidateSonuclar();
          }}
        />
      ) : null}

      {orgId && selectedLottery ? (
        <LotteryMetaDialog
          open={metaOpen}
          onOpenChange={setMetaOpen}
          orgId={orgId}
          lottery={selectedLottery}
          onSaved={() => void queryClient.invalidateQueries({ queryKey: lotteryKeys.lotteries(orgId, period) })}
        />
      ) : null}

      <VazgecDialog
        target={vazgecTarget}
        onOpenChange={(next) => {
          if (!next) setVazgecTarget(null);
        }}
        loading={withdrawMutation.isPending}
        onConfirm={(note) => withdrawMutation.mutate(note)}
      />
    </PageContainer>
  );
}

interface GroupSonuclariProps {
  group: GroupDef;
  results: LotteryResultRow[];
  classesById: Map<string, ClassSummary>;
  placementEvents: PlacementEventRow[];
  approved: boolean;
  onEnroll: (row: LotteryResultRow) => void;
  onVazgec: (row: LotteryResultRow) => void;
}

// Bir grubun doğrudan/asil/yedek üç bölümü (§6.1 AYNEN).
function GroupSonuclari({ group, results, classesById, placementEvents, approved, onEnroll, onVazgec }: GroupSonuclariProps) {
  const { sonuclar } = LOTTERY_METIN;
  const grupSonuclari = results.filter((r) => r.ageGroupKey === group.key);
  const dogrudan = grupSonuclari.filter((r) => r.placementKind === 'dogrudan');
  const asil = grupSonuclari.filter((r) => r.placementKind === 'kura' && r.outcome === 'placed');
  const yedek = grupSonuclari.filter((r) => r.outcome === 'reserve');

  return (
    <div className="flex flex-col gap-6 pt-2">
      <div>
        <h2 className="font-display text-title font-bold text-natural-text">{group.label}</h2>
        <p className="text-caption text-natural-text-muted">{sonuclar.grup.kontenjanOzeti(group.quota, group.reserveCount)}</p>
      </div>

      {dogrudan.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h3 className="text-subtitle font-semibold text-natural-text">{sonuclar.dogrudanListesi}</h3>
          <div className="flex flex-col gap-3">
            {dogrudan.map((row) => (
              <ResultRow
                key={row.id}
                row={row}
                classesById={classesById}
                placementEvents={placementEvents}
                approved={approved}
                onEnroll={() => onEnroll(row)}
                onVazgec={() => onVazgec(row)}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h3 className="text-subtitle font-semibold text-natural-text">{sonuclar.asilListesi}</h3>
        {asil.length === 0 ? (
          <p className="text-body text-natural-text-muted">—</p>
        ) : (
          <div className="flex flex-col gap-3">
            {asil.map((row) => (
              <ResultRow
                key={row.id}
                row={row}
                classesById={classesById}
                placementEvents={placementEvents}
                approved={approved}
                onEnroll={() => onEnroll(row)}
                onVazgec={() => onVazgec(row)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-subtitle font-semibold text-natural-text">{sonuclar.yedekListesi}</h3>
        {yedek.length === 0 ? (
          <p className="text-body text-natural-text-muted">—</p>
        ) : (
          <div className="flex flex-col gap-3">
            {yedek.map((row) => (
              <ResultRow
                key={row.id}
                row={row}
                classesById={classesById}
                placementEvents={placementEvents}
                approved={approved}
                onEnroll={() => onEnroll(row)}
                onVazgec={() => onVazgec(row)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

interface ResultRowProps {
  row: LotteryResultRow;
  classesById: Map<string, ClassSummary>;
  placementEvents: PlacementEventRow[];
  approved: boolean;
  onEnroll: () => void;
  onVazgec: () => void;
}

// Bir sonuç satırı — aday no + LotteryTicket + ClassBadge + çekildi/terfi
// rozetleri + Kayda Dönüştür (yalnız approved) / Vazgeçti İşaretle (drawn
// DAHİL — §5.7 muafiyeti `applications.status='placed'`e bağlıdır, kuranın
// drawn/approved olması FARK ETMEZ) eylemleri.
function ResultRow({ row, classesById, placementEvents, approved, onEnroll, onVazgec }: ResultRowProps) {
  const { sonuclar } = LOTTERY_METIN;
  // §5.7 — çekildi gösteriminin garantili kaynağı withdrawn_after_lock
  // bayrağıdır; drawn/approved+placed sonrası GERÇEK vazgeçme applications.
  // status='withdrawn' yazar (bayrak o dalda AYRICA set edilmez).
  const cekildi = row.withdrawnAfterLock || row.applicationStatus === 'withdrawn';
  // Düzeltme turu 1 (B1, kontrolör kararı — ÖNEMLİ) — ClassBadge artık
  // `row.classId` DEĞİL, §5.9'un istemci ikizi `atananSinifId` üzerinden:
  // terfi eden bir yedek adayın (outcome hâlâ 'reserve') `lottery_results.
  // class_id`si HER ZAMAN null'dur (yalnız placed'de yazılır) — atanan sınıf
  // yalnız `reserve_promoted` olayında yaşar.
  const atananClassId = atananSinifId(row, placementEvents);
  const klas = atananClassId ? classesById.get(atananClassId) : undefined;
  // Düzeltme turu 1 (B2, kontrolör kararı) — terfi izi: outcome 'reserve'
  // kalsa da (§5.8 "lottery_results DEĞİŞMEZ") bu adayın GERÇEKTE terfi
  // ettiğini AÇIKÇA gösterir (neden Yedek listesinde ama ClassBadge/Kayda
  // Dönüştür/Vazgeçti gösteriyor sorusunu yanıtlar).
  const terfiEtti = placementEvents.some((e) => e.kind === 'reserve_promoted' && e.applicationId === row.applicationId);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-20 shrink-0 text-caption font-semibold text-natural-text-muted">
        {sonuclar.adayNoEtiketi(row.candidateNo)}
      </span>
      <div className="min-w-64 flex-1">
        <LotteryTicket
          childName={`${row.childFirstName} ${row.childLastName}`}
          outcome={TICKET_OUTCOME[row.outcome]}
          outcomeLabel={sonuclar.ticketDurum[TICKET_OUTCOME[row.outcome]]}
          rankLabel={sonuclar.siraEtiketi(row.rank)}
        />
      </div>
      {klas ? <ClassBadge colorIndex={klas.colorIndex} name={klas.name} /> : null}
      {terfiEtti ? <Badge tone="info">{sonuclar.terfiRozeti}</Badge> : null}
      {cekildi ? <Badge tone="danger">{sonuclar.cekildiRozeti}</Badge> : null}
      {!cekildi && row.applicationStatus === 'enrolled' ? <Badge tone="success">{sonuclar.kayitli}</Badge> : null}
      {!cekildi && row.applicationStatus === 'placed' ? (
        <div className="flex flex-wrap gap-2">
          {approved ? (
            <Button size="sm" onClick={onEnroll}>
              {sonuclar.kaydaDonustur}
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={onVazgec}>
            {sonuclar.vazgecti.buton}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

interface HavuzDisiBolumuProps {
  query: ReturnType<typeof useQuery<Awaited<ReturnType<typeof fetchHavuzDisiApplications>>>>;
}

function HavuzDisiBolumu({ query }: HavuzDisiBolumuProps) {
  const { havuzDisi } = LOTTERY_METIN.sonuclar;
  const { gerekceSecenekleri } = LOTTERY_METIN.basvurular.form;

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-subtitle font-semibold text-natural-text">{havuzDisi.baslik}</h2>
        <p className="text-caption text-natural-text-muted">{havuzDisi.aciklama}</p>
      </div>
      {query.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : query.isError ? (
        <p className="text-caption text-semantic-danger">{LOTTERY_METIN.hata.aciklama}</p>
      ) : (query.data ?? []).length === 0 ? (
        <p className="text-body text-natural-text-muted">{havuzDisi.bos}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {(query.data ?? []).map((row) => (
            <div
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-3"
            >
              <span className="text-body font-semibold text-natural-text">
                {row.childFirstName} {row.childLastName}
              </span>
              <span className="text-caption text-natural-text-muted">
                {row.positionReasonCode
                  ? (gerekceSecenekleri as Record<PositionReasonCode, string>)[row.positionReasonCode]
                  : '—'}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

interface KarsilanamayanlarBolumuProps {
  query: ReturnType<typeof useQuery<Awaited<ReturnType<typeof fetchUnmetRequests>>>>;
  results: LotteryResultRow[];
}

function KarsilanamayanlarBolumu({ query, results }: KarsilanamayanlarBolumuProps) {
  const { karsilanamayanlar, adayNoEtiketi } = LOTTERY_METIN.sonuclar;
  const adByCandidateNo = useMemo(
    () => new Map(results.map((r) => [r.candidateNo, `${r.childFirstName} ${r.childLastName}`] as const)),
    [results],
  );

  if (query.isPending) {
    return (
      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle font-semibold text-natural-text">{karsilanamayanlar.baslik}</h2>
        <Skeleton className="h-16 w-full" />
      </section>
    );
  }

  if (query.isError) {
    return (
      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle font-semibold text-natural-text">{karsilanamayanlar.baslik}</h2>
        <p className="text-caption text-semantic-danger">{LOTTERY_METIN.hata.aciklama}</p>
      </section>
    );
  }

  const { requests, relaxations } = query.data ?? { requests: [], relaxations: [] };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-subtitle font-semibold text-natural-text">{karsilanamayanlar.baslik}</h2>
          <p className="text-caption text-natural-text-muted">{karsilanamayanlar.aciklama}</p>
        </div>
        {requests.length === 0 ? (
          <p className="text-body text-natural-text-muted">{karsilanamayanlar.bos}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {requests.map((req) => (
              <li key={req.id} className="text-body text-natural-text">
                {adayNoEtiketi(req.candidateNo)} ·{' '}
                {adByCandidateNo.get(req.candidateNo) ?? LOTTERY_METIN.adayKarti.isimBilinmiyor} —{' '}
                {karsilanamayanlar.kindEtiketleri[req.kind]}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-body font-semibold text-natural-text">{karsilanamayanlar.gevsemeler.baslik}</h3>
          <p className="text-caption text-natural-text-muted">{karsilanamayanlar.gevsemeler.aciklama}</p>
        </div>
        {relaxations.length === 0 ? (
          <p className="text-body text-natural-text-muted">{karsilanamayanlar.gevsemeler.bos}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {relaxations.map((r) => (
              <li key={r.seq} className="text-body text-natural-text">
                {karsilanamayanlar.gevsemeler.ruleEtiketleri[r.rule]} —{' '}
                {r.candidateNo !== null
                  ? `${adayNoEtiketi(r.candidateNo)} · ${adByCandidateNo.get(r.candidateNo) ?? LOTTERY_METIN.adayKarti.isimBilinmiyor}`
                  : r.familyNo !== null
                    ? karsilanamayanlar.gevsemeler.aileNoEtiketi(r.familyNo)
                    : '—'}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

interface VazgecDialogProps {
  target: LotteryResultRow | null;
  onOpenChange: (open: boolean) => void;
  loading: boolean;
  onConfirm: (note: string) => void;
}

// §5.7 — drawn/approved'da placed bir adayı "vazgeçti" işaretleme; gerekçe
// ZORUNLU (`withdraw_note`, RPC kapısı). lottery-lock-panel-dialogs.tsx İLE
// AYNI plain-useState ilke (RHF gerekmez, tek alanlı).
function VazgecDialog({ target, onOpenChange, loading, onConfirm }: VazgecDialogProps) {
  const { vazgecti } = LOTTERY_METIN.sonuclar;
  const [note, setNote] = useState('');

  useEffect(() => {
    if (target === null) setNote('');
  }, [target]);

  return (
    <Dialog
      open={target !== null}
      onOpenChange={(next) => {
        if (!next) setNote('');
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{vazgecti.baslik}</DialogTitle>
          <DialogDescription>
            {target ? vazgecti.aciklama(`${target.childFirstName} ${target.childLastName}`) : ''}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="vazgecti-gerekce">{vazgecti.gerekce.etiket}</Label>
          <Textarea
            id="vazgecti-gerekce"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={500}
          />
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{LOTTERY_METIN.ortak.vazgec}</Button>
          </DialogClose>
          <Button variant="danger" disabled={note.trim() === ''} loading={loading} onClick={() => onConfirm(note.trim())}>
            {vazgecti.onayla}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
