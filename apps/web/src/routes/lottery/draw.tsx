import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, Link } from 'react-router';
import { geriSayimBicimle } from '@shared/lottery-ceremony';
import { drandRoundUrl } from '@shared/lottery-beacon';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { EmptyState } from '../../components/ui/empty-state';
import { Label } from '../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { Skeleton } from '../../components/ui/skeleton';
import { toast } from '../../components/ui/toast';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import {
  lotteryKeys,
  fetchLotteries,
  fetchApplicationPoolCount,
  fetchLotterySnapshot,
  validateLottery,
  applicationPeriodOptions,
  defaultApplicationPeriod,
  type LotteryRow,
  type ValidateLotteryResult,
  type LockLotteryResult,
  type DrawLotteryResult,
  type LotterySnapshotInfo,
} from '../../features/lottery/api';
import { fetchKuraStatus } from '../../features/lottery/sahne/api';
import { LOTTERY_METIN, mapLotteryError, LOTTERY_STATUS_TONE } from '../../features/lottery/messages';
import { LotteryFormDialog } from '../../features/lottery/components/lottery-form-dialog';
import { DrawConfirmDialog } from '../../features/lottery/components/draw-confirm-dialog';
import { LotteryValidateDialog } from '../../features/lottery/components/lottery-validate-dialog';
import { UnlockLotteryDialog, RescheduleLotteryDialog } from '../../features/lottery/components/lottery-lock-panel-dialogs';
import { CeremonyDialog } from '../../features/lottery/components/ceremony-dialog';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari } from '../../features/locations/filter';
// G67-B Görev 2 — kura dönemi varsayılanı artık org'un cari eğitim yılından
// türer (`defaultApplicationPeriod`in ikinci opsiyonel parametresi).
import { useCariYil } from '../../features/academic-year/use-cari-yil';

// routes/lottery/draw.tsx — G41 Kura v2 Görev 15 (§6.1). v1'in TEK-ADIMLI
// "Kilitle ve Çek" ekranı DURUM-BAZLI kontrol paneline dönüştü: dönemin
// listesi AYNEN kalır (draft/locked/drawn/approved hepsi tek listede), ama
// dönemin AKTİF kurası (draft ya da locked — `lotteries_org_period_active_uq`
// kısmi indeksi AYNI ANDA bunlardan yalnız BİRİNİ garanti eder, spec §3) için
// listenin ÜSTÜNDE zengin bir "Kontrol Paneli" kartı render edilir:
//   draft  → "Doğrula" (validate dry-run) + "Kilitle" (DrawConfirmDialog)
//   locked → Taahhüt Kartı (hash'ler + geri sayım) + Kilidi Aç/Ertele/
//            Töreni Başlat (CeremonyDialog) + Sahne Modu bağlantısı
//   drawn  → az önce ÇEKİLDİYSE (bu oturumda) kısa sonuç özeti + Sonuçlara
//            Git; sayfa YENİLENDİYSE yalnız link (tam sonuç listesi
//            results.tsx'in işi — GÖREV 16, kapsam dışı) + Sahne Modu bağlantısı
// `approved` kurası panelde AYRICA GÖSTERİLMEZ (results.tsx zaten TEK doğru
// yer — approve_lottery de o ekranda) — listede yalnız "Sonuçlara Git".
const PERIOD_PATTERN = /^\d{4}-\d{4}$/;

function normalizePeriod(value: string | null): string | null {
  return value && PERIOD_PATTERN.test(value) ? value : null;
}

export default function LotteryDrawPage() {
  const { organization } = useOrganization();
  const { activeLocationId } = useLocations();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const orgId = organization?.organizationId;
  const cariYil = useCariYil(orgId);
  const period = normalizePeriod(searchParams.get('period')) ?? defaultApplicationPeriod(new Date(), cariYil.yil);
  const locationFilter = kampusFiltresi(activeLocationId);

  const [createOpen, setCreateOpen] = useState(false);
  // G58 A3 (D1a) — liste kartındaki Düzenle düğmesiyle seçilen kura; ikinci
  // LotteryFormDialog örneğini DÜZENLEME moduna geçirir (create örneği
  // lottery prop'suz AYNEN kalır).
  const [editTarget, setEditTarget] = useState<LotteryRow | null>(null);
  const [lockOpen, setLockOpen] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [ceremonyOpen, setCeremonyOpen] = useState(false);
  const [validateOpen, setValidateOpen] = useState(false);
  const [validateResult, setValidateResult] = useState<ValidateLotteryResult | null>(null);
  // Bu OTURUMDA elde edilen taze mutation sonuçları — sayfa yenilenince
  // (LotteryRow'un KENDİSİ payload_hash TAŞIMAZ, §5.5 kanıt zinciri yorumu)
  // snapshot sorgusuna düşülür; DrawSummaryCard v1 İLE AYNI ilke.
  const [lastLockResult, setLastLockResult] = useState<{ lotteryId: string; result: LockLotteryResult } | null>(null);
  const [lastDrawResult, setLastDrawResult] = useState<{ lotteryId: string; result: DrawLotteryResult } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // applications.tsx İLE AYNI gerekçe — yalnız ilk mount'ta URL'e varsayılan
  // dönemi geri yazar, sonraki her render'da KOŞMAZ. G111 Koşu A (D15): okulun
  // ayarı (cari eğitim yılı) gelene dek adrese HİÇBİR ŞEY yazılmaz — bekleme
  // sırasındaki dönem yalnız bugünden türetilmiş bir tahmindir; adrese
  // gömülürse ayar geldiğinde yanlış dönemde kalırdı.
  useEffect(() => {
    if (cariYil.isPending) return;
    if (!searchParams.get('period')) {
      const next = new URLSearchParams(searchParams);
      next.set('period', period);
      setSearchParams(next, { replace: true });
    }
    // applications.tsx İLE AYNI gerekçe (G62 Dalga C) — guard URL'de
    // `period` bir kez yazıldıktan sonra hep false döner, bu yüzden
    // `period`/`searchParams`/`setSearchParams` bağımlılığa EKLENMESİ
    // kullanıcının seçimini EZMEZ. `cariYil.isPending` bağımlılıktadır: ayar
    // gelince efekt yeniden koşar ve ayar değerini yazar.
  }, [period, searchParams, setSearchParams, cariYil.isPending]);

  const poolQuery = useQuery({
    queryKey: lotteryKeys.pool(orgId ?? 'yok', period, kampusAnahtari(activeLocationId)),
    queryFn: () => fetchApplicationPoolCount(orgId as string, period, locationFilter),
    enabled: Boolean(orgId),
  });

  const lotteriesQuery = useQuery({
    queryKey: lotteryKeys.lotteries(orgId ?? 'yok', period, kampusAnahtari(activeLocationId)),
    queryFn: () => fetchLotteries(orgId as string, period, locationFilter),
    enabled: Boolean(orgId),
  });

  const lotteries = lotteriesQuery.data;
  // Dönemin AKTİF kurası (draft/locked/drawn) — spec §3'ün kısmi-indeks
  // GARANTİSİ AYNEN: bu üç durumdan EN FAZLA biri aynı anda var olabilir.
  const activeLottery = lotteries?.find(
    (l) => l.status === 'draft' || l.status === 'locked' || l.status === 'drawn',
  );

  const snapshotQuery = useQuery({
    queryKey: lotteryKeys.lockSnapshot(orgId ?? 'yok', activeLottery?.id ?? 'yok', activeLottery?.lockNo ?? 0),
    queryFn: () => fetchLotterySnapshot(orgId as string, activeLottery?.id as string, activeLottery?.lockNo as number),
    enabled:
      Boolean(orgId) &&
      activeLottery?.status === 'locked' &&
      Boolean(activeLottery.lockNo) &&
      lastLockResult?.lotteryId !== activeLottery?.id,
  });

  // Düzeltme turu 1 (B6-ii, kontrolör kararı) — kilitli kontrol panelinin
  // geri sayımı YALNIZ personelin YEREL saatine güvenmez (bir bilgisayar
  // saati dakikalarca kayabilir; bu tam "Töreni Başlat"ın etkinleştiği ANI
  // yanlış gösterebilirdi) — Sahne sayfasının durum çağrısından
  // (`fetchKuraStatus`) sunucu saatini (`server_now`) alıp bir "drift"
  // (sapma) hesaplar. YALNIZ kontrol panelinde (dashboard şeridi KENDİ
  // yerel saatiyle kalır — kart kararı, EK bir ağ isteği İSTENMEDİ).
  const sahneDurumQuery = useQuery({
    queryKey: ['org', orgId ?? 'yok', 'lottery', 'sahne-durum', activeLottery?.id ?? 'yok'] as const,
    queryFn: () => fetchKuraStatus(activeLottery?.id as string),
    enabled: activeLottery?.status === 'locked',
    // Periyodik tazeleme — uzun süren bir tören bekleyişinde drift birikmesin;
    // saniyelik bir tik İSTENMEDİ (yalnız SUNUCU-YEREL farkını periyodik
    // ölçmek yeterli, geri sayımın KENDİSİ yerel `now` tik'iyle akar).
    refetchInterval: 60_000,
  });

  // `serverDriftMs` HER RENDER'DA DEĞİL, yalnız YENİ bir `sahneDurumQuery.
  // data` GELDİĞİNDE hesaplanır (bir `state`e YAZILIR) — aksi halde `Date.
  // now() - sabit(serverNow)` farkı zaman GEÇTİKÇE BÜYÜRDÜ (bu "drift"
  // DEĞİL, yalnız fetch'ten beri geçen süre olurdu).
  const [serverDriftMs, setServerDriftMs] = useState(0);
  useEffect(() => {
    if (sahneDurumQuery.data) {
      setServerDriftMs(new Date(sahneDurumQuery.data.serverNow).getTime() - Date.now());
    }
  }, [sahneDurumQuery.data]);

  const validateMutation = useMutation({
    mutationFn: () => validateLottery(orgId as string, activeLottery?.id as string),
    onSuccess: (result) => {
      setValidateResult(result);
      setValidateOpen(true);
    },
    onError: (error) => toast.error(mapLotteryError(error)),
  });

  // Kilitli kuranın geri sayımı — kura-durumu-seridi.tsx İLE AYNI ilke
  // (geriSayimBicimle), burada saniyelik tik gerekir (panel HH:MM/MM:SS
  // gösterebilir). `now + serverDriftMs` KontrolPaneli'ne geçirilir
  // (düzeltilmiş "şu an").
  useEffect(() => {
    if (activeLottery?.status !== 'locked') return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeLottery?.status]);

  function invalidateAll() {
    void queryClient.invalidateQueries({ queryKey: lotteryKeys.lotteries(orgId as string, period) });
    void queryClient.invalidateQueries({ queryKey: lotteryKeys.pool(orgId as string, period) });
  }

  // G113 T8 — grup sayfası: H1 grup adıdır ("Kayıt ve Kura"), sekme satırı hemen altında; "Kura"
  // sekmesi bu sayfadır. Satır kancalardan SONRA, ilk erken dönüşten ÖNCE bir kez kurulur; her dal
  // satırı alır. Eski sayfa başlığı anahtarı (`cekim.baslik`) mesaj dosyasında kalır.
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

  if (lotteriesQuery.isError || !lotteries) {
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

  const { kolonlar, durum } = LOTTERY_METIN.cekim;
  // Düzeltme turu 1 (B10, kontrolör kararı) — "Kilitle" onayının aday
  // sayısı ARTIK `poolQuery` (dönemin TÜM 'pending' başvuruları — havuz_disi
  // DAHİL olabilir) DEĞİL, en SON "Doğrula" sonucundaki gruplar toplamı
  // (`g41_kilit_havuz`nin ürettiği KESİN kilit adayları — havuz_disi bu
  // fonksiyona HİÇ GİRMEZ, §5.2 md.2). Henüz "Doğrula"ya BASILMADIYSA
  // (`validateResult===null`) `poolQuery`ye GERİ DÜŞÜLÜR (kaba bir tahmin,
  // "Kilitle"nin KENDİSİ "Doğrula" ile ZORUNLU zincirlenmez).
  const kilitleAdaySayisi = validateResult
    ? validateResult.gruplar.reduce((toplam, g) => toplam + g.count, 0)
    : (poolQuery.data ?? 0);

  return (
    <PageContainer
      title={grupEtiketi}
      description={LOTTERY_METIN.cekim.aciklama}
      sekmeler={grupSekmeSatiri}
      actions={
        lotteries.length > 0 ? (
          <Button onClick={() => setCreateOpen(true)}>{LOTTERY_METIN.cekim.kuraOlustur}</Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-1">
        <Label htmlFor="cekim-donem-secici">{LOTTERY_METIN.cekim.donemSecici}</Label>
        <Select
          value={period}
          onValueChange={(value) => {
            const next = new URLSearchParams(searchParams);
            next.set('period', value);
            setSearchParams(next, { replace: true });
          }}
        >
          <SelectTrigger id="cekim-donem-secici" aria-label={LOTTERY_METIN.cekim.donemSecici} className="w-48">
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

      {!poolQuery.isPending && !poolQuery.isError ? (
        <p className="text-body text-natural-text-secondary">{LOTTERY_METIN.cekim.havuz(poolQuery.data ?? 0)}</p>
      ) : null}

      {activeLottery && orgId ? (
        <KontrolPaneli
          lottery={activeLottery}
          period={period}
          now={now + serverDriftMs}
          lastLockResult={lastLockResult?.lotteryId === activeLottery.id ? lastLockResult.result : null}
          snapshot={snapshotQuery.data ?? null}
          lastDrawResult={lastDrawResult?.lotteryId === activeLottery.id ? lastDrawResult.result : null}
          validating={validateMutation.isPending}
          onValidate={() => validateMutation.mutate()}
          onOpenLock={() => setLockOpen(true)}
          onOpenUnlock={() => setUnlockOpen(true)}
          onOpenReschedule={() => setRescheduleOpen(true)}
          onOpenCeremony={() => setCeremonyOpen(true)}
        />
      ) : null}

      {lotteries.length === 0 ? (
        <EmptyState
          title={LOTTERY_METIN.cekim.bos.baslik}
          description={LOTTERY_METIN.cekim.bos.aciklama}
          action={<Button onClick={() => setCreateOpen(true)}>{LOTTERY_METIN.cekim.bos.eylem}</Button>}
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {lotteries.map((lottery) => (
            <li key={lottery.id}>
              <Card className="flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-body font-semibold text-natural-text">{lottery.title}</p>
                  <Badge tone={LOTTERY_STATUS_TONE[lottery.status]}>{durum[lottery.status]}</Badge>
                </div>
                <div className="flex flex-wrap gap-4 text-caption text-natural-text-muted">
                  <span>
                    {kolonlar.kontenjan}: {lottery.quota}
                  </span>
                  <span>
                    {kolonlar.yedek}: {lottery.reserveCount}
                  </span>
                </div>
                {lottery.status === 'drawn' || lottery.status === 'approved' ? (
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button asChild variant="ghost" size="sm">
                      <Link to={`/lottery/results?period=${period}&kuraId=${lottery.id}`}>
                        {LOTTERY_METIN.cekim.sonuclaraGit}
                      </Link>
                    </Button>
                  </div>
                ) : null}
                {/* G58 A3 (D1a) — draft/locked'ta ve yalnız v2 satırda
                    (TK-B: v1'de save_lottery koşulsuz gecersiz_durum döner)
                    Düzenle düğmesi. drawn/approved'da GÖSTERİLMEZ. */}
                {(lottery.status === 'draft' || lottery.status === 'locked') && lottery.criteria.version === 2 ? (
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setEditTarget(lottery)}>
                      {LOTTERY_METIN.cekim.duzenle}
                    </Button>
                  </div>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {orgId ? (
        <>
          <LotteryFormDialog
            open={createOpen}
            onOpenChange={setCreateOpen}
            orgId={orgId}
            period={period}
            activeLocationFilter={locationFilter}
          />
          {/* G58 A3 (D1a) — AYRI bir örnek (create dialogundan bağımsız,
              key ile remount YOK): editTarget doluyken düzenleme modunda
              açılır, kapanınca editTarget sıfırlanır. */}
          <LotteryFormDialog
            open={editTarget !== null}
            onOpenChange={(o) => {
              if (!o) setEditTarget(null);
            }}
            orgId={orgId}
            period={period}
            activeLocationFilter={locationFilter}
            lottery={editTarget ?? undefined}
          />
          {activeLottery ? (
            <>
              <DrawConfirmDialog
                open={lockOpen}
                onOpenChange={setLockOpen}
                orgId={orgId}
                lotteryId={activeLottery.id}
                poolCount={kilitleAdaySayisi}
                onLocked={(result) => {
                  setLastLockResult({ lotteryId: activeLottery.id, result });
                  setLockOpen(false);
                  invalidateAll();
                }}
              />
              <UnlockLotteryDialog
                open={unlockOpen}
                onOpenChange={setUnlockOpen}
                orgId={orgId}
                lotteryId={activeLottery.id}
                onUnlocked={() => {
                  setUnlockOpen(false);
                  setLastLockResult(null);
                  invalidateAll();
                }}
              />
              <RescheduleLotteryDialog
                open={rescheduleOpen}
                onOpenChange={setRescheduleOpen}
                orgId={orgId}
                lotteryId={activeLottery.id}
                onRescheduled={() => {
                  setRescheduleOpen(false);
                  invalidateAll();
                }}
              />
              <CeremonyDialog
                open={ceremonyOpen}
                onOpenChange={setCeremonyOpen}
                orgId={orgId}
                lotteryId={activeLottery.id}
                ceremonyAt={activeLottery.ceremonyAt ?? null}
                period={period}
                onDrawn={(result) => {
                  setLastDrawResult({ lotteryId: activeLottery.id, result });
                  invalidateAll();
                }}
                onEntryKaybiErtele={() => setRescheduleOpen(true)}
                onEntryKaybiKilidiAc={() => setUnlockOpen(true)}
              />
            </>
          ) : null}
          <LotteryValidateDialog open={validateOpen} onOpenChange={setValidateOpen} result={validateResult} />
        </>
      ) : null}
    </PageContainer>
  );
}

interface KontrolPaneliProps {
  lottery: LotteryRow;
  period: string;
  now: number;
  lastLockResult: LockLotteryResult | null;
  snapshot: LotterySnapshotInfo | null;
  lastDrawResult: DrawLotteryResult | null;
  validating: boolean;
  onValidate: () => void;
  onOpenLock: () => void;
  onOpenUnlock: () => void;
  onOpenReschedule: () => void;
  onOpenCeremony: () => void;
}

// draw.tsx başlık yorumundaki ÜÇ durumun (draft/locked/drawn) TEK panelde
// birleşimi — dönemin aktif kurası HER ZAMAN bu üçünden biridir (spec §3
// kısmi-indeks garantisi), bu yüzden panel `switch` yerine ardışık `if`
// dallarıyla yazılır (yalnız BİR dal render edilir).
function KontrolPaneli({
  lottery,
  period,
  now,
  lastLockResult,
  snapshot,
  lastDrawResult,
  validating,
  onValidate,
  onOpenLock,
  onOpenUnlock,
  onOpenReschedule,
  onOpenCeremony,
}: KontrolPaneliProps) {
  const { dogrula, kilitle, kilit, sonucOzeti, sonuclaraGit, kontrolBaslik } = LOTTERY_METIN.cekim;

  if (lottery.status === 'draft') {
    return (
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="font-display font-bold">{kontrolBaslik}</CardTitle>
          <Badge tone={LOTTERY_STATUS_TONE.draft}>{LOTTERY_METIN.cekim.durum.draft}</Badge>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="secondary" loading={validating} onClick={onValidate}>
            {dogrula.buton}
          </Button>
          <Button variant="dangerSecondary" onClick={onOpenLock}>
            {kilitle.buton}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (lottery.status === 'locked') {
    const ceremonyAtMs = lottery.ceremonyAt ? new Date(lottery.ceremonyAt).getTime() : null;
    const kalanMs = ceremonyAtMs !== null ? ceremonyAtMs - now : null;
    const torenSaatiGeldiMi = kalanMs !== null && kalanMs <= 0;
    const payloadHash = lastLockResult?.payloadHash ?? snapshot?.payloadHash;
    // Düzeltme turu 1 (B5, kontrolör kararı) — sayfa yenilendiğinde (mutation
    // sonucu artık BELLEKTE YOK) `snapshot.entryCount` (payload'un kalıcı
    // KAYNAĞI) devreye girer; ÖNCEDEN `entryCount` yalnız `lastLockResult`a
    // bağlıydı ve yenilemede TAMAMEN KAYBOLUYORDU.
    const entryCount = lastLockResult?.entryCount ?? snapshot?.entryCount;
    const beaconUrl = drandRoundUrl(lottery.beaconRound);

    return (
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="font-display font-bold">{kilit.taahhutBaslik}</CardTitle>
          <Badge tone={LOTTERY_STATUS_TONE.locked}>{LOTTERY_METIN.cekim.durum.locked}</Badge>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {kalanMs !== null ? (
            <div>
              <p className="text-caption text-natural-text-muted">{kilit.geriSayimBaslik}</p>
              <p className="text-title font-semibold text-natural-text">{geriSayimBicimle(Math.max(kalanMs, 0))}</p>
            </div>
          ) : null}
          <dl className="grid grid-cols-1 gap-3 text-body text-natural-text sm:grid-cols-2">
            <div>
              <dt className="text-caption text-natural-text-muted">{kilit.lockNo}</dt>
              <dd>{lottery.lockNo ?? '—'}</dd>
            </div>
            {entryCount !== undefined ? (
              <div>
                <dt className="text-caption text-natural-text-muted">{kilit.entryCount}</dt>
                <dd>{entryCount}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-caption text-natural-text-muted">{kilit.payloadHash}</dt>
              <dd className="break-all font-mono text-caption">{payloadHash ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-caption text-natural-text-muted">{kilit.seedHash}</dt>
              <dd className="break-all font-mono text-caption">{lottery.seedHash ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-caption text-natural-text-muted">{kilit.rulesHash}</dt>
              <dd className="break-all font-mono text-caption">{lottery.rulesHash ?? '—'}</dd>
            </div>
            {/* Düzeltme turu 1 (B10, kontrolör kararı) — `kilit.beaconTuru`
                ÖLÜ bir sözlük anahtarıydı (hiçbir yerde kullanılmıyordu);
                round NUMARASI diğer hash'lerle AYNI `<dl>` biçiminde
                gösterilecek şekilde ÜRETKEN hâle getirildi. */}
            {lottery.beaconRound ? (
              <div>
                <dt className="text-caption text-natural-text-muted">{kilit.beaconTuru}</dt>
                <dd>{lottery.beaconRound}</dd>
              </div>
            ) : null}
          </dl>
          {/* Düzeltme turu 1 (B1, kontrolör kararı — YÜKSEK) — ÖNCEDEN
              `https://drand.cloudflare.com/public/{round}` (chain hash'siz,
              hatalı URL — quicknet zincirine gitmiyordu). Kanonik kaynak
              artık `@shared/lottery-beacon:drandRoundUrl` (EF kopyalarıyla
              parite testli, `tests/shared/lottery-beacon.test.ts`). */}
          {beaconUrl ? (
            <a
              href={beaconUrl}
              target="_blank"
              rel="noreferrer"
              className="text-caption font-semibold text-natural-accent underline-offset-4 hover:underline"
            >
              {kilit.beaconBaglanti}
            </a>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={onOpenUnlock}>
              {kilit.kilidiAc.buton}
            </Button>
            <Button variant="secondary" onClick={onOpenReschedule}>
              {kilit.ertele.buton}
            </Button>
            {/* Düzeltme turu 1 (B6-i, kontrolör kararı) — SERT disabled
                KALDIRILDI: buton saat gelmeden de TIKLANABİLİR (uyarı metni
                gösterilir), asıl kapı sunucudadır (`lottery_draw`nin
                `toren_saati_gelmedi` 409'u, §5.4 md.2 — draw-confirm-dialog.
                tsx'in KENDİ savunması AYNI ilke). Erken tıklarsa
                CeremonyDialog kendi `toren_saati_gelmedi` hatasını
                `mapLotteryError` ile normal toast olarak gösterir. */}
            <Button onClick={onOpenCeremony}>{kilit.toreniBaslat.buton}</Button>
            {!torenSaatiGeldiMi && kalanMs !== null ? (
              <span className="text-caption font-semibold text-semantic-warning">
                {kilit.toreniBaslat.kalanSure(geriSayimBicimle(kalanMs))}
              </span>
            ) : null}
            <Button asChild variant="ghost">
              <Link to={`/lottery/sahne/${lottery.id}`} target="_blank" rel="noreferrer">
                {kilit.sahneModu}
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // lottery.status === 'drawn'
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="font-display font-bold">{sonucOzeti.baslik}</CardTitle>
        <Badge tone={LOTTERY_STATUS_TONE.drawn}>{LOTTERY_METIN.cekim.durum.drawn}</Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {lastDrawResult ? (
          <div className="flex flex-wrap gap-2">
            <Badge tone="success">
              {sonucOzeti.asil}: {lastDrawResult.placed}
            </Badge>
            <Badge tone="warning">
              {sonucOzeti.yedek}: {lastDrawResult.reserve}
            </Badge>
            <Badge tone="neutral">
              {sonucOzeti.listedeBekleyen}: {lastDrawResult.waitlisted}
            </Badge>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild>
            <Link to={`/lottery/results?period=${period}&kuraId=${lottery.id}`}>{sonuclaraGit}</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to={`/lottery/sahne/${lottery.id}`} target="_blank" rel="noreferrer">
              {kilit.sahneModu}
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
