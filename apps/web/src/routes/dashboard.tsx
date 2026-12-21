import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { School } from 'lucide-react';
import { formatTutar } from '@shared/fees';
import { defaultAcademicYear } from '@shared/onboarding';
import { PageContainer } from '../components/layout/page-container';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '../components/ui/card';
import { Stat } from '../components/ui/stat';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { EmptyState } from '../components/ui/empty-state';
import { Skeleton } from '../components/ui/skeleton';
import { KatlanirBolum } from '../components/ui/katlanir-bolum';
import { dashboardKeys, fetchDashboardStats, fetchDashboardStatsByLocation } from '../features/dashboard/api';
import { KampusKirilimi } from '../features/dashboard/components/kampus-kirilimi';
import { YoklamaEylemKarti } from '../features/dashboard/components/yoklama-eylem-karti';
import { RolBanner } from '../features/dashboard/components/rol-banner';
import { DikkatGerektirenler } from '../features/dashboard/components/dikkat-gerektirenler';
import { GelirGiderMiniGrafik, TahsilatOzeti, KategoriKirilimi } from '../features/dashboard/components/finans-bloklari';
import { KuraDurumuSeridi } from '../features/dashboard/components/kura-durumu-seridi';
import { GorevlerChecklist } from '../features/dashboard/components/gorevler-checklist';
import { GununAkisi } from '../features/dashboard/components/gunun-akisi';
import { ServisSeridi } from '../features/dashboard/components/servis-seridi';
import {
  announcementKeys,
  fetchAnnouncements,
} from '../features/announcements/api';
import { formatDuyuruTarihi } from '../features/announcements/messages';
import { DASHBOARD_METIN, formatBugunEtiketi, formatRaporsuzSinifBaslik } from '../features/dashboard/messages';
import { fetchPendingCounts, notificationKeys } from '../features/notifications/api';
import { fetchLotteries, fetchApplicationsPage, lotteryKeys, defaultApplicationPeriod } from '../features/lottery/api';
import { fetchServiceRoutes, fetchRouteChildCounts, transportKeys } from '../features/transport/api';
import { fetchFinanceSummary, financeKeys, sonOnIkiAyAraligi } from '../features/finance/api';
import { kampusFiltresi, kampusAnahtari } from '../features/locations/filter';
import { useProfile } from '../features/auth/hooks/use-profile';
import { useOrganization } from '../hooks/use-organization';
import { useLocations } from '../hooks/use-locations';
// G67-B Görev 2 — kura dönemi varsayılanı artık org'un cari eğitim yılından
// türer (`defaultApplicationPeriod`in ikinci opsiyonel parametresi).
import { useCariYil } from '../features/academic-year/use-cari-yil';

// routes/dashboard.tsx — Aşama 10 Görev 10: `/` (App.tsx yer-tutucusunun
// YERİNE — router.tsx artık buraya bağlanır). Kabul: "dashboard 1 sn" — TEK
// fetchDashboardStats + TEK fetchAnnouncements çağrısı. Aidat kartları ek bir
// sorgu beklemeden çizilir.
//
// Y4-9b — panoya yalnız kurucu ve yönetici ulaşır: o tarihte yönlendiricinin rol
// kapısı öğretmen / muhasebe / veli hesabını kabuğun dışında durdururdu (kapı Y5-5b'de kalktı).
// Öğretmen, muhasebe ve veli dalları bu yüzden kaldırıldı; kurucu ve yönetici
// AYNI 12 bloklu panoyu görür (Y4-8 F7) ve AYNI nötr selamlamayı (Y4-8 F8:
// `natural` ailesi, rol çağrışımı olmayan tek simge — okul binası).
//
// Üç durum (§10.3 istisnası, announcements/index.tsx İLE AYNI gerekçe):
// "yetkisiz" YOK — panoya yalnız kurucu ve yönetici girer (rol kapısı Y5-5b'de
// kalktı). "boş" durumu yalnız
// duyuru alt-listesinde (EmptyState) — stats her zaman bir satır döner (view
// `.single()`, sıfır değerli de olsa veri VARDIR, üst-seviye boş durum
// GEREKMEZ).
// G28 Adım 4 Tur 2 · C1 — gerçek yerleşimli iskelet (o tarihte routes/portal/parent.tsx:89-101 +
// fees/index.tsx FaturalarIskeleti emsalleri): yeni blok sırasını taklit
// eder — uyarı şeridi kutusu + 2 kartlık aidat ızgarası + bugünkü-çip şeridi
// + 3 Stat'lık envanter ızgarası. `flex flex-col gap-6` (Adım 3 ritim
// sözleşmesi). G28 Adım 4 Tur 3 · C1 — bu iskelet ROLE DUYARLI DEĞİL (o
// tarihte tüm roller aynı genel iskeleti görürdü; öğretmen dalı Y4-9b'de
// kalktı), bu yüzden yoklama-eylem-kartı için AYRICA dokunulmadı.
// G30 Faz 3 inceleme ÖNEMLİ-2 — gerçek yerleşim artık RolBanner + Dikkat
// Gerektirenler ile BAŞLIYOR (aşağıdaki DashboardPage'in dönüşü); iskelet
// eski (Faz 2 öncesi) 4-blok diziliminde kalmıştı — ilk boyamada düzen
// sıçraması (layout shift) olurdu. "Rol duyarlılığı" DEĞİL, BLOK SIRASI
// meselesi (G28 Adım 4 Tur 2 · C1 emsali): tek genel iskelet YETERLİ, ilk
// iki blok banner-boyutlu üst blok + kart ızgarası ekler, geri kalanı
// (aidat 2-kart + çip şeridi + 3-kart envanter) DOKUNULMADI.
function DashboardIskeleti() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-6 w-24 rounded-lg" />
        <Skeleton className="h-6 w-24 rounded-lg" />
        <Skeleton className="h-6 w-24 rounded-lg" />
        <Skeleton className="h-6 w-24 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  const orgId = organization?.organizationId;

  const statsQuery = useQuery({
    queryKey: dashboardKeys.stats(orgId ?? 'yok'),
    queryFn: () => fetchDashboardStats(orgId as string),
    enabled: Boolean(orgId),
  });

  // G20 Faz 5 (Blok B, B3) — v_dashboard_stats (statsQuery, üstte) HİÇ
  // DEĞİŞMEDİ (K1 kararı, manşet HER ZAMAN bu view'den). Bu YENİ, AYRI sorgu
  // yalnız çok kampüslü org'larda ateşlenir (`enabled` — tek kampüslü okulda
  // EK sorgu hiç atılmaz, "mevcut yol aynen" gereği): belirli bir kampüs
  // seçiliyken bu dizideki eşleşen satır MANŞETİ besler (aşağıdaki
  // `gosterilenStats`), "Tüm kampüsler"de AYNI dizi kırılım tablosunu besler.
  const cokKampusluOrg = locations.length > 1;
  const statsByLocationRelevant = cokKampusluOrg;
  const statsByLocationQuery = useQuery({
    queryKey: dashboardKeys.statsByLocation(orgId ?? 'yok'),
    queryFn: () => fetchDashboardStatsByLocation(orgId as string),
    enabled: Boolean(orgId) && statsByLocationRelevant,
  });

  // fetchAnnouncements varsayılan 20 çeker (limit parametresi VERİLMEZ) —
  // yalnız İLK 5'i gösteririz, EK SORGU atılmaz
  // (task-10-brief AYNEN: "limit 5 DEĞİL").
  const announcementsQuery = useQuery({
    queryKey: announcementKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchAnnouncements(orgId as string),
    enabled: Boolean(orgId),
  });

  // ══════════════════════════════════════════════════════════════════
  // G30 Faz 3 — pano blok sorguları. Hepsi bloklayan isPending/isError
  // gate'inin DIŞINDA (aşağıda dokunulmadı). Kart §0 "yeni migration YOK": beşi de
  // MEVCUT tablo/RPC'leri tüketir (get_pending_counts G30 Faz 2,
  // lotteries/applications G12,
  // service_routes G6/G21, get_finance_summary G9).
  const kampus = kampusFiltresi(activeLocationId);
  const kampusAnahtar = kampusAnahtari(activeLocationId);

  // "Dikkat Gerektirenler" + "Bugünkü Görevler" — AYNI
  // RPC/anahtar components/layout/notification-bell.tsx'in (AppShell'in
  // DOĞRUDAN parçası, lazy DEĞİL) ZATEN çektiği veriyle PAYLAŞILIR — pratikte
  // EK ağ isteği YOK.
  // useLocations'ın `'all'` sentineli RPC'nin `null` = org-geneli sözleşmesine
  // notification-bell.tsx İLE BİREBİR AYNI şekilde çevrilir.
  const konumId = activeLocationId === 'all' ? null : activeLocationId;
  const pendingCountsQuery = useQuery({
    queryKey: notificationKeys.pending(orgId ?? 'yok', konumId),
    queryFn: () => fetchPendingCounts(orgId as string, konumId),
    enabled: Boolean(orgId),
  });

  // Tek "Kura" kartı (Kurucu + Yönetici, Y4-8 F9) — dönemin EN GÜNCEL
  // satırı (fetchLotteries created_at DESC sıralar, [0] en yenisi).
  // defaultApplicationPeriod(new Date(), cariYil.yil) — /lottery/draw'ın
  // kendi varsayılanıyla AYNI (G67-B: org'un cari eğitim yılından türer;
  // ?period= parametresi verilmemişse oradaki davranışla tutarlı).
  const cariYil = useCariYil(orgId);
  const donem = defaultApplicationPeriod(new Date(), cariYil.yil);
  // G112 K-G112-4 — eğitim yılı devri hatırlatması: ayar satırı VAR ve bugünün
  // türetilmiş yılından eskiyse okul yıl devrini yapmamıştır. 'YYYY-YYYY' dizeleri
  // sözlük sırasıyla karşılaştırılabilir. `turetilmis` kaynakta satır çıkmaz: ayar
  // satırı yoksa türetilen yıl zaten günceldir.
  const yilDevriGerekli = cariYil.kaynak === 'ayar' && cariYil.yil < defaultAcademicYear(new Date());
  const lotteryQuery = useQuery({
    queryKey: lotteryKeys.lotteries(orgId ?? 'yok', donem, kampusAnahtar),
    queryFn: () => fetchLotteries(orgId as string, donem, kampus),
    enabled: Boolean(orgId),
  });
  const kura = lotteryQuery.data?.[0];

  // Kura kartının genişleyen "son başvurular" listesi — YALNIZ kura satırı
  // zaten çözülüp VARSA (kura-durumu-seridi.tsx başlık yorumu:
  // "ayrı bir expand-tetikli sorgu AÇILMAZ", bu sorgu satırın kendisi VARSA
  // ÖNCEDEN yüklenir, disclosure yalnız görünürlüğü değiştirir).
  const applicationsQuery = useQuery({
    queryKey: lotteryKeys.applications(orgId ?? 'yok', { period: donem, status: null, search: '' }, null, kampusAnahtar),
    queryFn: () => fetchApplicationsPage(orgId as string, { period: donem, status: null, search: '' }, null, kampus),
    enabled: Boolean(orgId) && Boolean(kura),
  });

  // Servis Güzergahları (Kurucu + Yönetici) — rota listesi + rota-başına öğrenci
  // SAYIMI (isim listesi DEĞİL — transport/api.ts:fetchRouteChildCounts
  // yorumu, org-tüm SECURITY DEFINER RPC).
  const serviceRoutesQuery = useQuery({
    queryKey: transportKeys.list(orgId ?? 'yok', kampusAnahtar),
    queryFn: () => fetchServiceRoutes(orgId as string, kampus),
    enabled: Boolean(orgId),
  });
  const routeCountsQuery = useQuery({
    queryKey: transportKeys.counts(orgId ?? 'yok', kampusAnahtar),
    queryFn: () => fetchRouteChildCounts(orgId as string, kampus),
    enabled: Boolean(orgId),
  });

  // Gelir-Gider mini grafiği + Tahsilat Özeti/Kategori Kırılımı ("Finans"
  // bölümü, Y4-1 F3) — AYNI "son 12 ay" özetini (get_finance_summary) paylaşır,
  // routes/finance/analytics.tsx'in manşet sorgusuyla AYNI queryKey/queryFn
  // (kampüs seçiliyse CACHE PAYLAŞIR).
  const { start: finansBaslangic, end: finansBitis } = sonOnIkiAyAraligi();
  const financeSummaryQuery = useQuery({
    queryKey: financeKeys.summary(orgId ?? 'yok', finansBaslangic, finansBitis, kampusAnahtar),
    queryFn: () => fetchFinanceSummary(orgId as string, finansBaslangic, finansBitis, kampus),
    enabled: Boolean(orgId),
  });

  const { fullName: profilAdi } = useProfile();

  const isPending =
    announcementsQuery.isPending ||
    statsQuery.isPending ||
    (statsByLocationRelevant && statsByLocationQuery.isPending);
  const isError =
    announcementsQuery.isError ||
    statsQuery.isError ||
    (statsByLocationRelevant && statsByLocationQuery.isError);

  if (isPending) {
    return (
      <PageContainer title={DASHBOARD_METIN.baslik}>
        <DashboardIskeleti />
      </PageContainer>
    );
  }

  if (isError) {
    return (
      <PageContainer title={DASHBOARD_METIN.baslik}>
        <EmptyState
          title={DASHBOARD_METIN.hata.baslik}
          description={DASHBOARD_METIN.hata.aciklama}
          action={
            <Button
              onClick={() => {
                void announcementsQuery.refetch();
                void statsQuery.refetch();
                if (statsByLocationRelevant) void statsByLocationQuery.refetch();
              }}
            >
              {DASHBOARD_METIN.hata.tekrarDene}
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const sonDuyurular = announcementsQuery.data.slice(0, 5);

  const duyuruBolumu = (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{DASHBOARD_METIN.duyurular.baslik}</CardTitle>
      </CardHeader>
      <CardContent>
        {sonDuyurular.length === 0 ? (
          <EmptyState
            title={DASHBOARD_METIN.duyurular.bos.baslik}
            description={DASHBOARD_METIN.duyurular.bos.aciklama}
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {sonDuyurular.map((duyuru) => (
              <li key={duyuru.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-body text-natural-text">{duyuru.title}</span>
                <span className="text-caption text-natural-text-muted">{formatDuyuruTarihi(duyuru.publishedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {sonDuyurular.length > 0 ? (
        <CardFooter>
          <Button asChild variant="ghost">
            <Link to="/announcements">{DASHBOARD_METIN.duyurular.tumunuGor}</Link>
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  );

  // !isPending + !isError → statsQuery başarıyla çözülmüş, data GARANTİ dolu.
  const stats = statsQuery.data!;

  // G20 Faz 5 (Blok B, B3) — "belirli bir kampüs seçiliyken TÜM manşet o
  // kampüsün satırından okunur" kararı: çok kampüslü org + activeLocationId
  // 'all' DEĞİLKEN statsByLocationQuery'nin (yukarıda, isPending/isError
  // gate'inden GARANTİ çözülmüş) eşleşen satırı `gosterilenStats` olur; aksi
  // HER durumda (tek kampüs VEYA 'all' seçili) mevcut `stats` (v_dashboard_
  // stats, DEĞİŞMEDİ) AYNEN kullanılır — aşağıdaki TÜM kart/rozet bu TEK
  // değişkeni okur.
  const seciliKampusSatiri =
    cokKampusluOrg && activeLocationId !== 'all'
      ? statsByLocationQuery.data?.find((row) => row.locationId === activeLocationId)
      : undefined;
  const gosterilenStats = seciliKampusSatiri ?? stats;

  // Kırılım tablosu YALNIZ çok kampüslü org + "Tüm kampüsler" seçiliyken
  // (kampusKolonuGorunur ile AYNI görünürlük ilkesi — kartın kendisi
  // features/locations/filter.ts'in üç yardımcısını KULLANMAZ çünkü burada
  // bir SORGU/kolon değil, TÜM bir BÖLÜMÜN görünürlüğü kararlaştırılıyor).
  const kirilimGorunur = cokKampusluOrg && activeLocationId === 'all';

  // G28 Adım 4 Tur 2 · C1 — dashboard hiyerarşi: istisnalar (raporsuz-sınıf +
  // aidat kartları) ÜSTE, yoklama şeridi + envanter Stat'ları ALTA, ardından
  // kampüs kırılımı + duyurular. YALNIZ JSX BLOK SIRASI değişti — her blok
  // ESKİ koşuluyla BİREBİR taşındı (sorgu/enabled/hesap/gosterilenStats
  // DOKUNULMADI). Bloklar arası boşluk PageContainer'ın kendi `gap-6`'sından
  // gelir (üstteki div zaten `flex flex-col gap-6`); bu dosyada space-y-* hiç yoktu.
  //
  // Y4-8 F7 — kurucu ve yönetici AYNI 12 bloklu panoyu görür, tasarım sırasıyla:
  // selamlama · dikkat · yoklama-karti · gorevler · raporsuz-sinif · aidat ·
  // sayaclar · kampus-kirilimi · kura · finans · servis · duyurular. Her blok
  // `data-pano-blok` taşıyan `contents` sarmalayıcıdadır (kutu üretmez: boş
  // dönen blok PageContainer'ın `gap-6`'sında boşluk bırakmaz). Y4-9b — panoya
  // yalnız kurucu ve yönetici girdiği için bloklar koşulsuzdur; yalnız
  // "kampus-kirilimi" (çok kampüs + "Tüm kampüsler") koşul taşır.
  return (
    <PageContainer title={DASHBOARD_METIN.baslik} description={DASHBOARD_METIN.aciklama}>
      {/* G30 Faz 3 (§2/§4) — rol banner'ı + "Dikkat Gerektirenler" ARTIK
          sayfanın gerçek ilk içeriği (aşağıdaki 0) yorumu Faz 2 döneminden
          kalma, o zaman doğruydu — bu iki YENİ blok EKLENDİ, mevcut bloklar
          arasındaki SIRA değişmedi, yalnız başa iki blok EKLENDİ). */}
      <div data-pano-blok="selamlama" className="contents">
        <RolBanner
          aile="natural"
          Ikon={School}
          baslik={DASHBOARD_METIN.banner.selamlama(profilAdi ?? DASHBOARD_METIN.banner.varsayilanIsim)}
          aciklama={DASHBOARD_METIN.banner.aciklama.yonetici}
        />
      </div>

      <div data-pano-blok="dikkat" className="contents">
        <DikkatGerektirenler veri={pendingCountsQuery.data} yilDevriGerekli={yilDevriGerekli} />
      </div>

      {/* 0) Yoklama eylem kartı — G28 Adım 4 Tur 3 · C1. Y4-1: owner / admin'de
          render edilir.
          isaretlenen/toplam aşağıdaki
          `gosterilenStats`'tan türetilir — bu 4+1 alan zaten :3) ve :4)
          bölümlerinde AYRI AYRI basılıyor (Bugün rozetleri + Aktif Öğrenci
          Stat'ı); burada YALNIZ toplamları alınıp bileşene geçirilir, YENİ
          sorgu/hesap YOK. Bileşen kendi HİÇBİR hook/sorgu ÇALIŞTIRMAZ (bkz.
          dosya başı yorumu) — DashboardIskeleti'ne dokunulmadı, iskelet role
          duyarlı değil (tek genel iskelet, bu adımda değişmedi). */}
      <div data-pano-blok="yoklama-karti" className="contents">
        <YoklamaEylemKarti
          isaretlenen={
            gosterilenStats.todayPresent +
            gosterilenStats.todayAbsent +
            gosterilenStats.todayLate +
            gosterilenStats.todayExcused
          }
          toplam={gosterilenStats.activeChildren}
        />
      </div>

      {/* Y4-8 F7 — Bugünkü Görevler + Günün Akışı (kurucu + yönetici). */}
      <div data-pano-blok="gorevler" className="contents">
        <GorevlerChecklist
          orgId={orgId as string}
          veri={pendingCountsQuery.data}
          raporsuzSinifSayisi={gosterilenStats.classesWithoutReportToday}
        />
        <GununAkisi />
      </div>

      {/* 1) Raporsuz-sınıf uyarısı. */}
      <div data-pano-blok="raporsuz-sinif" className="contents">
        {gosterilenStats.classesWithoutReportToday > 0 ? (
          <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <p className="text-body font-semibold text-semantic-warning">
                {formatRaporsuzSinifBaslik(gosterilenStats.classesWithoutReportToday)}
              </p>
              <p className="text-caption text-natural-text-secondary">{DASHBOARD_METIN.raporsuzSinif.aciklama}</p>
            </div>
            <Button asChild variant="secondary">
              <Link to="/reports/new">{DASHBOARD_METIN.raporsuzSinif.aksiyon}</Link>
            </Button>
          </Card>
        ) : null}
      </div>

      {/* 2) Aidat 2 kart. */}
      <div data-pano-blok="aidat" className="contents">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {gosterilenStats.overdueInvoices > 0 ? (
            <Link to="/fees" className="block">
              <Stat
                label={DASHBOARD_METIN.aidat.gecikenFatura}
                value={gosterilenStats.overdueInvoices}
                tone="danger"
                hint={DASHBOARD_METIN.aidat.gecikenIncele}
              />
            </Link>
          ) : (
            <Stat label={DASHBOARD_METIN.aidat.gecikenFatura} value={gosterilenStats.overdueInvoices} />
          )}
          <Stat label={DASHBOARD_METIN.aidat.buAyTahsilat} value={formatTutar(gosterilenStats.monthCollected)} />
        </div>
      </div>

      {/* 3) Yoklama şeridi + 4) Envanter 3 Stat — ikisi AYNI sarmalayıcıda
          kalır (birbirine bitişik taşındı). */}
      <div data-pano-blok="sayaclar" className="contents">
        <div className="flex flex-wrap gap-2">
          <Badge tone="success">{formatBugunEtiketi(DASHBOARD_METIN.bugun.present, gosterilenStats.todayPresent)}</Badge>
          <Badge tone="danger">{formatBugunEtiketi(DASHBOARD_METIN.bugun.absent, gosterilenStats.todayAbsent)}</Badge>
          <Badge tone="warning">{formatBugunEtiketi(DASHBOARD_METIN.bugun.late, gosterilenStats.todayLate)}</Badge>
          <Badge tone="info">{formatBugunEtiketi(DASHBOARD_METIN.bugun.excused, gosterilenStats.todayExcused)}</Badge>
        </div>

        {/* G30 Faz 3 (§2, Kurucu) — "tıklanır stat" ihtiyacı YENİ bir
            kopya kart AÇMADAN karşılanır (Y4-8 F7: yönetici de aynı
            bağlantıları görür): bu ÜÇ Stat (zaten var olan, DEĞERİ/ETİKETİ
            AYNEN) bir Link'e sarılır. YENİ bir grid AÇILSAYDI (denendi, geri
            alındı) `getByText('42')`/`getByText('4')`/`getByText('6')` gibi
            mevcut tekil-eşleşme testleri (owner describe'ı) AYNI rakamın
            İKİNCİ bir kopyasıyla KIRILIRDI — bu yüzden var olan kartın
            KENDİSİ tıklanır yapıldı, metin/değer BİREBİR AYNI kaldı, yalnız
            bir <a> sarmalayıcı EKLENDİ. */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Link to="/children" className="block">
            <Stat label={DASHBOARD_METIN.istatistik.aktifCocuk} value={gosterilenStats.activeChildren} />
          </Link>
          <Link to="/classes" className="block">
            <Stat label={DASHBOARD_METIN.istatistik.sinif} value={gosterilenStats.classCount} />
          </Link>
          <Link to="/staff" className="block">
            <Stat label={DASHBOARD_METIN.istatistik.personel} value={gosterilenStats.staffCount} />
          </Link>
        </div>
      </div>

      {/* 5) Kampüs kırılımı — eski koşul BİREBİR. */}
      {kirilimGorunur && statsByLocationQuery.data ? (
        <div data-pano-blok="kampus-kirilimi" className="contents">
          <KampusKirilimi rows={statsByLocationQuery.data} locations={locations} />
        </div>
      ) : null}

      {/* Y4-8 F7 / F9 — kurucu ve yönetici: tek "Kura" kartı, "Finans" bölümü,
          Servis Güzergahları. Her bileşen kendi `null`/boş-durum kuralını
          taşır (bkz. component başlık yorumları). Y4-1 F3 — "Finans"
          katlanabilir, AÇIK başlar; aylık mini grafik bu bölümün içindedir. */}
      <div data-pano-blok="kura" className="contents">
        <KuraDurumuSeridi donem={donem} kura={kura} basvurular={applicationsQuery.data?.rows} />
      </div>
      <div data-pano-blok="finans" className="contents">
        <KatlanirBolum
          id="pano-finans"
          baslik={DASHBOARD_METIN.finansBolumu.baslik}
          aciklama={DASHBOARD_METIN.finansBolumu.aciklama}
          acikBaslangic
        >
          <div className="flex flex-col gap-4">
            <GelirGiderMiniGrafik ozet={financeSummaryQuery.data} />
            <TahsilatOzeti ozet={financeSummaryQuery.data} />
            <KategoriKirilimi ozet={financeSummaryQuery.data} />
          </div>
        </KatlanirBolum>
      </div>
      <div data-pano-blok="servis" className="contents">
        <ServisSeridi rotalar={serviceRoutesQuery.data} sayilar={routeCountsQuery.data} />
      </div>

      {/* 6) Duyurular. */}
      <div data-pano-blok="duyurular" className="contents">
        {duyuruBolumu}
      </div>
    </PageContainer>
  );
}
