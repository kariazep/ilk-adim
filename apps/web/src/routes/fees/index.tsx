import { useState, useEffect, lazy, Suspense } from 'react';
import { useInfiniteQuery, useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { FileText, Paperclip } from 'lucide-react';
import { FEE_STATUSES, FEE_STATUS_LABEL, formatTutar, type FeeStatus } from '@shared/fees';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { Button } from '../../components/ui/button';
import { ClassBadge } from '../../components/ui/class-badge';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { EmptyState } from '../../components/ui/empty-state';
import { FeeStatusBadge } from '../../components/ui/fee-status-badge';
import { Label } from '../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { Skeleton } from '../../components/ui/skeleton';
import { Stat } from '../../components/ui/stat';
import { toast } from '../../components/ui/toast';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { VeriTablosu, VeriKarti } from '../../components/ui/veri-tablosu';
import {
  feeKeys,
  fetchInvoicesPage,
  cancelInvoice,
  invoiceKalan,
  type InvoiceCursor,
  type InvoiceFilters,
  type InvoiceRow,
} from '../../features/fees/api';
import { FEES_METIN, mapFeeError, ayEtiketi, egitimYiliAylari } from '../../features/fees/messages';
import { aidatTanimiOlustur } from '../../features/fees/disa-aktarim';
// G28 Adım 4 Tur 1 · madde 1 — özet şeridi verisi: dashboard.tsx'teki `statsQuery` İLE
// AYNI queryKey/queryFn (dashboardKeys.stats + fetchDashboardStats) — önbellek
// PAYLAŞIMLI, YENİ sorgu/SQL YOK.
import { dashboardKeys, fetchDashboardStats } from '../../features/dashboard/api';
import { DASHBOARD_METIN } from '../../features/dashboard/messages';
import { GenerateInvoicesDialog } from '../../features/fees/components/generate-invoices-dialog';
import { PaymentSheet } from '../../features/fees/components/payment-sheet';
import { InvoiceItemsDialog } from '../../features/fees/components/invoice-items-dialog';
import { OdemeBelgeleriDialog } from '../../features/fees/components/odeme-belgeleri-dialog';
import { classKeys, fetchClasses } from '../../features/classes/api';
import { formatTarih } from '../../features/children/messages';
import { OFFICIAL_LETTER_MOUNT } from '../../features/official-letter/messages';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { useCariYil } from '../../features/academic-year/use-cari-yil';
import {
  kampusFiltresi,
  kampusAnahtari,
  kampusKolonuGorunur,
  kampusCiktiEtiketi,
} from '../../features/locations/filter';
// G20 Faz 5A — routes/classes/index.tsx'te yazılan (Faz 4C) AYNI accent pill
// bileşeni yeniden kullanılır — yeni bir ui/ bileşeni AÇILMADI.
import { KampusRozeti } from '../classes';

// Görev 14 — "Resmî Yazı" (aidat_makbuzu, fatura satırı aksiyonu — brief
// AYNEN "aidat ekranı ... ödeme satırı aksiyonu"). React.lazy —
// router.tsx:FeesPage ZATEN lazy bir rota chunk'ı, modal yalnız kullanıcı
// satırdaki butona TIKLAYINCA gerekir (children/detail.tsx/saglik-tablosu.tsx
// İLE AYNI kalıp; brief AYNEN "initial bundle'a girmez — kanıt").
const ResmiYaziModal = lazy(() => import('../../features/official-letter/components/resmi-yazi-modal'));

// routes/fees/index.tsx — Görev 9: /fees, AŞAMANIN KALBİ. routes/fees/plans.tsx
// (Görev 8) kalıbı AYNEN: fatura sorgusu yükleniyor/hata / içerik (boş | filtre şeridi + tablo +
// "Daha Fazla Yükle").
// Liste children/index.tsx'teki AYNI useInfiniteQuery + keepPreviousData
// kalıbı (Görev 5) — TEK fark: feeKeys.invoices üçüncü parametre olarak cursor
// alıyor (features/fees/api.ts, Görev 7) ama useInfiniteQuery'nin queryKey'i
// SABİT kalmalı (TanStack kuralı — bir infinite query'nin tüm sayfaları AYNI
// key altında birikir); bu yüzden hook'a HER ZAMAN cursor:null verilir
// (gerçek sayfa ilerlemesi yalnız `pageParam`/`getNextPageParam` üzerinden,
// queryKey'in DIŞINDA yönetilir) — invalidation da AYNI (`..., null)` key'iyle.
//
// classesQuery HEM Sınıf filtresi HEM satırlardaki ClassBadge için kullanılır
// (InvoiceRow yalnız classId taşır, className/colorIndex TAŞIMAZ — features/
// fees/api.ts'teki INVOICE_LIST_SELECT'in children embed'i (Görev 13
// düzeltmesinden beri `!inner` DEĞİL, bkz. o dosyanın başlık yorumu) yalnız
// class_id seçer) — children/api.ts'teki ChildRow'un className/classColorIndex'i
// DOĞRUDAN taşımasından FARKLI, burada eşleme istemcide `classById` Map'iyle
// yapılır.
const TUMU = '__tumu__';

export default function FeesPage() {
  const { organization } = useOrganization();
  const queryClient = useQueryClient();
  const { locations, activeLocationId } = useLocations();
  // G111 — hızlı eylem derin bağlantısı (`?ekle=1`) okuyucusunun adres parametreleri; okuyucu
  // efekt `cancelMutation` tanımından sonradır (aşağıda), hook'lar erken dönüşlerden ÖNCE çağrılır.
  const [searchParams, setSearchParams] = useSearchParams();

  const orgId = organization?.organizationId;
  // G93-F/B-2 — ay filtresi Select'inin seçenekleri: cari eğitim yılının 12
  // ayı (Eylül–Ağustos). `isPending` render KAPISINA BAĞLANMAZ (dosya
  // başındaki durum kapısı yalnız fatura sorgusuna
  // bağlı) — sorgu çözülene kadar `useCariYil`in türetilmiş yedeği kullanılır,
  // ayarlar gelince Select'in seçenek listesi sessizce güncellenir.
  const cariYil = useCariYil(orgId);
  const ayFiltresiSecenekleri = egitimYiliAylari(cariYil.yil);

  const [status, setStatus] = useState<FeeStatus | null>(null);
  const [classId, setClassId] = useState<string | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<InvoiceRow | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  // G89-B — "Kalemleri düzenle" satır eylemi (InvoiceItemsDialog).
  // paymentTarget İLE AYNI null-güvenli + key-remount kalıbı (mount aşağıda).
  const [kalemTarget, setKalemTarget] = useState<InvoiceRow | null>(null);
  // Y4-4 — "Belge ekle" satır eylemi (OdemeBelgeleriDialog); kalemTarget İLE AYNI kalıp.
  const [belgeTarget, setBelgeTarget] = useState<InvoiceRow | null>(null);
  // Görev 14 — "Resmî Yazı" (aidat_makbuzu) modalı; childId yeter (modal
  // kendi son ödeme kaydını kendi çeker — bu satır belirli bir FATURAYA
  // değil, öğrencinin GENEL son tahsilatına bağlıdır, kaynağın makbuz
  // davranışıyla AYNI ilke).
  const [resmiYaziChildId, setResmiYaziChildId] = useState<string | null>(null);

  const filters: InvoiceFilters = { status, classId, month };

  const classesQuery = useQuery({
    queryKey: classKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchClasses(orgId as string),
    enabled: Boolean(orgId),
  });
  const classes = classesQuery.data ?? [];
  const classById = new Map(classes.map((sinif) => [sinif.id, sinif]));
  const sinifSecenekleri = classes.map((sinif) => ({ id: sinif.id, name: sinif.name }));

  // G28 Adım 4 Tur 1 · madde 1 — tepedeki özet şeridi. dashboard.tsx'teki `statsQuery`
  // İLE AYNI queryKey/queryFn → TanStack önbelleği paylaşılır, YENİ sorgu/SQL
  // YOK.
  const statsQuery = useQuery({
    queryKey: dashboardKeys.stats(orgId ?? 'yok'),
    queryFn: () => fetchDashboardStats(orgId as string),
    enabled: Boolean(orgId),
  });

  const query = useInfiniteQuery({
    queryKey: feeKeys.invoices(orgId ?? 'yok', filters, null, kampusAnahtari(activeLocationId)),
    queryFn: ({ pageParam }) => fetchInvoicesPage(orgId as string, filters, pageParam, kampusFiltresi(activeLocationId)),
    initialPageParam: null as InvoiceCursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: Boolean(orgId),
    placeholderData: keepPreviousData,
  });

  const cancelMutation = useMutation({
    mutationFn: (invoiceId: string) => cancelInvoice(orgId as string, invoiceId),
    onSuccess: () => {
      toast.success(FEES_METIN.faturalar.iptalOnay.basarili);
      void queryClient.invalidateQueries({ queryKey: feeKeys.invoices(orgId as string, filters, null) });
      setCancelTargetId(null);
    },
    onError: (error) => {
      toast.error(mapFeeError(error));
    },
  });

  // G111 D6/D7/D10 — hızlı eylem derin bağlantısı (`/fees?ekle=1`, hizli-eylemler-katalog.ts).
  // Okuyucu routes/staff/index.tsx G93-F-2 `?ekle=1` okuyucusunun kalıbıdır: diyalog açılır ve
  // yalnız kendi anahtarı silinir, aynı anda gelen başka parametreyle yarışmaz. Efekt ilk erken
  // dönüşten ÖNCE çalışır (hook sırası).
  useEffect(() => {
    if (searchParams.get('ekle') !== '1') return;
    setGenerateOpen(true);
    setSearchParams(
      (prev) => {
        prev.delete('ekle');
        return prev;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);

  // G113 T8 — grup sayfası: H1 grup adıdır ("Aidatlar"), sekme satırı hemen altında; "Faturalar"
  // sekmesi bu sayfadır. Satır kancalardan SONRA, ilk erken dönüşten ÖNCE bir kez kurulur; her dal
  // (yükleniyor/hata/içerik) satırı alır. Eski sayfa başlığı anahtarı
  // (`faturalar.baslik`) mesaj dosyasında kalır; tablo etiketi (`VeriTablosu etiket`) hâlâ onu
  // kullanır.
  const grupEtiketi = SEKME_GRUPLARI.aidatlar.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('aidatlar')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  if (query.isPending) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <FaturalarIskeleti />
      </PageContainer>
    );
  }

  if (query.isError) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={FEES_METIN.hata.baslik}
          description={FEES_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{FEES_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  const rows = query.data.pages.flatMap((page) => page.rows);
  const { filtre, kolonlar } = FEES_METIN.faturalar;
  const kampusGorunur = kampusKolonuGorunur(locations, activeLocationId);
  const kampusAdi = new Map(locations.map((l) => [l.id, l.name] as const));
  // G109 T6 — "Dışa aktar" menüsünün tanımı: hook'suz düz nesne (erken dönüşlerden sonra kurulur,
  // hook sırasını bozmaz). `rows` tanıma GİRMEZ: menü bir öğe seçilince satırları süzgeçle AYNI
  // sorgudan tembel sayfalar (ekranda yüklü olanlar listenin yalnız bir kısmı olabilir).
  // `sinifAdlari` ekrandaki Sınıf süzgecinin KENDİ kaynağıdır (`sinifSecenekleri`).
  const sinifAdlari = new Map(sinifSecenekleri.map((s) => [s.id, s.name] as const));
  const disaAktarimTanimi = aidatTanimiOlustur({
    orgId: orgId as string,
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    filters,
    locationId: kampusFiltresi(activeLocationId),
    kampusEtiketi: kampusCiktiEtiketi(locations, activeLocationId),
    kampusGorunur,
    kampusAdi: (id) => (id ? (kampusAdi.get(id) ?? '') : ''),
    sinifAdi: (id) => (id ? (sinifAdlari.get(id) ?? null) : null),
    ayEtiketi: (ay) => (ay ? ayEtiketi(ay) : null),
  });

  return (
    <PageContainer
      title={grupEtiketi}
      description={FEES_METIN.faturalar.aciklama}
      sekmeler={grupSekmeSatiri}
      actions={
        <>
          <DisaAktarMenusu
            tanim={disaAktarimTanimi}
            disabled={rows.length === 0 || query.isPending}
            disabledNedeni={query.isPending ? UI_METIN.disaAktar.yukleniyor : UI_METIN.disaAktar.bos}
          />
          {/* G28 Adım 5 Kart B · B1 — liste boşken AYNI eylem EmptyState'in
              kendi action'ında gösterilir (children/index.tsx'teki `canCreate && rows.length > 0` İLE
              AYNI ilke: "iki özdeş isimli buton AYNI ANDA render edilmez"). */}
          {rows.length > 0 ? (
            <Button onClick={() => setGenerateOpen(true)}>{FEES_METIN.faturalar.uretDialog.baslik}</Button>
          ) : null}
        </>
      }
    >
      {/* G28 Adım 4 Tur 1 · madde 1 — özet şeridi (Yön 1 "Mühürlü Defter").
          Geciken Fatura ADETTİR (₺ DEĞİL) — v_dashboard_stats.overdue_invoices
          bir SAYAÇ; tutara çevirmek yeni bir SQL toplamı gerektirirdi (yasak,
          plan sapması — raporda ayrıca kayıtlı). Yükleniyor: 2 Skeleton (Stat'
          ların yerini alır, zıplama olmasın). Hata: şerit SESSİZCE gizlenir —
          özet ikincil bir vurgu, /fees'in asıl işlevini (fatura listesi)
          bloklamamalı; ayrı bir hata durumu/EmptyState İSTENMEDİ. */}
      {statsQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      ) : statsQuery.data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Stat
            label={DASHBOARD_METIN.aidat.gecikenFatura}
            value={statsQuery.data.overdueInvoices}
            tone="danger"
            action={
              <Button variant="ghost" size="sm" onClick={() => setStatus('overdue')}>
                {FEES_METIN.faturalar.seritOzeti.gecikenleriGoster}
              </Button>
            }
          />
          <Stat label={DASHBOARD_METIN.aidat.buAyTahsilat} value={formatTutar(statsQuery.data.monthCollected)} />
        </div>
      ) : null}

      {/* E-3 (G93 devir) — düz Ctrl+P çıktısında filtre şeridi (Durum/Sınıf/
          Ay etiketleriyle) basılmasın; sayfanın asıl içeriği fatura tablosudur. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end" data-print-hidden>
        <div className="flex flex-col gap-1">
          <Label htmlFor="faturalar-durum-filtre">{filtre.durum}</Label>
          <Select
            value={status ?? TUMU}
            onValueChange={(value) => setStatus(value === TUMU ? null : (value as FeeStatus))}
          >
            <SelectTrigger id="faturalar-durum-filtre" aria-label={filtre.durum} className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TUMU}>{filtre.durumTumu}</SelectItem>
              {FEE_STATUSES.map((durum) => (
                <SelectItem key={durum} value={durum}>
                  {FEE_STATUS_LABEL[durum]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="faturalar-sinif-filtre">{filtre.sinif}</Label>
          <Select value={classId ?? TUMU} onValueChange={(value) => setClassId(value === TUMU ? null : value)}>
            <SelectTrigger id="faturalar-sinif-filtre" aria-label={filtre.sinif} className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TUMU}>{filtre.sinifTumu}</SelectItem>
              {sinifSecenekleri.map((sinif) => (
                <SelectItem key={sinif.id} value={sinif.id}>
                  {sinif.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="faturalar-ay-filtre">{filtre.ay}</Label>
          <Select value={month ?? TUMU} onValueChange={(value) => setMonth(value === TUMU ? null : value)}>
            <SelectTrigger id="faturalar-ay-filtre" aria-label={filtre.ay} className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TUMU}>{filtre.ayTumu}</SelectItem>
              {ayFiltresiSecenekleri.map((ay) => (
                <SelectItem key={ay} value={ay}>
                  {ayEtiketi(ay)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {rows.length === 0 ? (
        // G28 Adım 5 Kart B · B1 — açıklama "fatura üreterek başla" der ama
        // eylem yoktu; MEVCUT eylemin (üstteki actions çubuğundaki
        // setGenerateOpen(true) düğmesi) görünür hâli buraya taşındı — yeni
        // işlev/dialog YOK, AYNI GenerateInvoicesDialog açılır.
        <EmptyState
          title={FEES_METIN.faturalar.bos.baslik}
          description={FEES_METIN.faturalar.bos.aciklama}
          action={<Button onClick={() => setGenerateOpen(true)}>{FEES_METIN.faturalar.uretDialog.baslik}</Button>}
        />
      ) : (
        <>
          {/* G93-C-1 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`
              (bkz. dosya başı yorumları). Sütunlar/satır eylemleri/
              `InvoiceTableRow` DOM'u DEĞİŞMEDİ; kart yolu `InvoiceKart`
              (aşağıda, AYNI `InvoiceTableRowProps`). */}
          <VeriTablosu
            kolonlar={[
              kolonlar.cocuk,
              kolonlar.plan,
              { anahtar: 'vade', icerik: kolonlar.vadeTarihi, hizala: 'sag' },
              { anahtar: 'tutar', icerik: kolonlar.tutar, hizala: 'sag' },
              { anahtar: 'kalan', icerik: kolonlar.kalan, hizala: 'sag' },
              kolonlar.durum,
              ...(kampusGorunur ? [kolonlar.kampus] : []),
              { anahtar: 'eylem', icerik: null },
            ]}
            etiket={FEES_METIN.faturalar.baslik}
            kartlar={rows.map((invoice) => (
              <InvoiceKart
                key={invoice.id}
                invoice={invoice}
                sinif={invoice.classId ? classById.get(invoice.classId) : undefined}
                kampusGorunur={kampusGorunur}
                kampusAdi={invoice.locationId ? kampusAdi.get(invoice.locationId) : undefined}
                onTahsilatGir={() => setPaymentTarget(invoice)}
                onIptal={() => setCancelTargetId(invoice.id)}
                onResmiYazi={() => setResmiYaziChildId(invoice.childId)}
                onKalemDuzenle={() => setKalemTarget(invoice)}
                onBelgeEkle={() => setBelgeTarget(invoice)}
              />
            ))}
          >
            {rows.map((invoice) => (
              <InvoiceTableRow
                key={invoice.id}
                invoice={invoice}
                sinif={invoice.classId ? classById.get(invoice.classId) : undefined}
                kampusGorunur={kampusGorunur}
                kampusAdi={invoice.locationId ? kampusAdi.get(invoice.locationId) : undefined}
                onTahsilatGir={() => setPaymentTarget(invoice)}
                onIptal={() => setCancelTargetId(invoice.id)}
                onResmiYazi={() => setResmiYaziChildId(invoice.childId)}
                onKalemDuzenle={() => setKalemTarget(invoice)}
                onBelgeEkle={() => setBelgeTarget(invoice)}
              />
            ))}
          </VeriTablosu>
          {query.hasNextPage ? (
            <Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
              {FEES_METIN.faturalar.dahaFazlaYukle}
            </Button>
          ) : null}
        </>
      )}

      {orgId ? (
        <>
          <GenerateInvoicesDialog
            open={generateOpen}
            onOpenChange={setGenerateOpen}
            orgId={orgId}
            filters={filters}
            classOptions={sinifSecenekleri}
          />
          <PaymentSheet
            key={paymentTarget?.id ?? 'closed'}
            open={paymentTarget !== null}
            onOpenChange={(next) => {
              if (!next) setPaymentTarget(null);
            }}
            orgId={orgId}
            filters={filters}
            invoice={paymentTarget}
          />
          <InvoiceItemsDialog
            key={`kalem-${kalemTarget?.id ?? 'closed'}`}
            open={kalemTarget !== null}
            onOpenChange={(next) => {
              if (!next) setKalemTarget(null);
            }}
            orgId={orgId}
            filters={filters}
            invoice={kalemTarget}
          />
          <OdemeBelgeleriDialog
            key={`belge-${belgeTarget?.id ?? 'closed'}`}
            open={belgeTarget !== null}
            onOpenChange={(next) => {
              if (!next) setBelgeTarget(null);
            }}
            orgId={orgId}
            invoice={belgeTarget}
          />
          <ConfirmDialog
            open={cancelTargetId !== null}
            onOpenChange={(next) => {
              if (!next) setCancelTargetId(null);
            }}
            title={FEES_METIN.faturalar.iptalOnay.baslik}
            description={FEES_METIN.faturalar.iptalOnay.aciklama}
            confirmLabel={FEES_METIN.faturalar.iptalOnay.onayla}
            tone="danger"
            loading={cancelMutation.isPending}
            onConfirm={() => {
              if (cancelTargetId) cancelMutation.mutate(cancelTargetId);
            }}
          />
          {resmiYaziChildId ? (
            <Suspense fallback={null}>
              <ResmiYaziModal
                open={resmiYaziChildId !== null}
                onOpenChange={(open) => {
                  if (!open) setResmiYaziChildId(null);
                }}
                orgId={orgId}
                childId={resmiYaziChildId}
                defaultType="aidat_makbuzu"
              />
            </Suspense>
          ) : null}
        </>
      ) : null}
    </PageContainer>
  );
}

// G28 Adım 4 Tur 1 · madde 4 — gerçek yerleşimli iskelet (o tarihte routes/portal/parent.tsx:89-101
// emsali): üstte özet şeridini temsil eden 2 kutu, altında yatay filtre
// şeridini temsil eden 3 dar kutu (w-48 ailesi), altında tabloyu temsil eden
// birkaç tam-genişlik satır. `flex flex-col gap-6` (bölüm-arası) + `gap-3`/
// `gap-4` (Adım 3 ritim sözleşmesi, teknik-mimari.md §9.2). Yükleniyor dalı
// (query.isPending) bu iskeleti kullanır.
function FaturalarIskeleti() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Skeleton className="h-11 w-full sm:w-48" />
        <Skeleton className="h-11 w-full sm:w-48" />
        <Skeleton className="h-11 w-full sm:w-48" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}

// G89-B — export edilir: satır YALITILMIŞ mount edilerek sınanır
// (tests/routes/fees-index.test.tsx).
export interface InvoiceTableRowProps {
  invoice: InvoiceRow;
  sinif: { name: string; colorIndex: 1 | 2 | 3 | 4 | 5 | 6 } | undefined;
  kampusGorunur: boolean;
  kampusAdi: string | undefined;
  onTahsilatGir: () => void;
  onIptal: () => void;
  onResmiYazi: () => void;
  onKalemDuzenle: () => void;
  // Y4-4 — ataş simgeli "Belge ekle" (Ödeme Belgeleri penceresi): yalnız
  // fatura iptal edilmemişken görünür.
  onBelgeEkle: () => void;
}

// Y4-4 — tablo ve kart yolunun ORTAK "Belge ekle" düğmesi (resmî yazı simgesinin yanında).
function BelgeEkleDugmesi({ adSoyad, onClick }: { adSoyad: string; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="md"
      onClick={onClick}
      aria-label={FEES_METIN.belgeler.eylemAria(adSoyad)}
      title={FEES_METIN.belgeler.eylem}
    >
      <Paperclip size={14} aria-hidden />
    </Button>
  );
}

export function InvoiceTableRow({
  invoice,
  sinif,
  kampusGorunur,
  kampusAdi,
  onTahsilatGir,
  onIptal,
  onResmiYazi,
  onKalemDuzenle,
  onBelgeEkle,
}: InvoiceTableRowProps) {
  const kalan = invoiceKalan(invoice);
  // G89-B — yalnız bekleyen + ödemesiz faturalarda kalemler düzenlenebilir
  // (`update_invoice_items` RPC'sinin `duzenlenemez` kapısıyla İSTEMCİ
  // tarafında ÖNCEDEN uygulanan AYNI koşul — spec K11-b, ADIM 5).
  const kalemDuzenlenebilir = invoice.status === 'pending' && invoice.paidTotal === 0;

  return (
    <tr className="border-b border-natural-border-subtle last:border-b-0">
      <td className="px-4 py-3">
        <div className="flex flex-col gap-1">
          <span className="text-body text-natural-text">
            {invoice.childFirstName} {invoice.childLastName}
          </span>
          {sinif ? <ClassBadge colorIndex={sinif.colorIndex} name={sinif.name} /> : null}
        </div>
      </td>
      <td className="px-4 py-3 text-body text-natural-text">
        {/* G89-B — "Kalemli" accent pill: kategori/varlık işareti (kimlik
            etiketi, DURUM DEĞİL), bu yüzden Badge (semantic tone) DEĞİL —
            dosyada ZATEN import edili KampusRozeti'nin AYNI accent kalıbı
            (kampüs pill'iyle BİREBİR görsel dil, teknik-mimari.md §9.4). */}
        <div className="flex items-center gap-2">
          <span>{invoice.feePlanName ?? '—'}</span>
          {invoice.kalemler ? <KampusRozeti>{FEES_METIN.kalemliPill}</KampusRozeti> : null}
        </div>
      </td>
      {/* G28 Adım 4 Tur 1 · madde 3 — mevcut sınıflar + text-right tabular-nums
          (G93-B, D2: mono aile DEĞİL — tabular-nums kolon hizasını sans yazı
          ailesiyle sağlar). Metin kolonları (öğrenci/plan/durum) DEĞİŞMEDİ. */}
      <td className="px-4 py-3 text-right text-body text-natural-text tabular-nums">
        {formatTarih(invoice.dueDate)}
      </td>
      <td className="px-4 py-3 text-right text-body text-natural-text tabular-nums">
        {formatTutar(invoice.amount)}
      </td>
      <td className="px-4 py-3 text-right text-body text-natural-text tabular-nums">
        {kalan > 0 ? formatTutar(kalan) : null}
      </td>
      <td className="px-4 py-3">
        {/* G28 Adım 4 Tur 2 · C5d — Tur 1'de burası MuhurRozet'i DOĞRUDAN
            bağlamıştı (gerekçe: children/detail.tsx o turda incelenmemişti).
            Artık Yönetici turundayız; FeeStatusBadge içeriden MuhurRozet
            render eder (fee-status-badge.tsx), tek bileşen iki ekranı da
            besler — burası tekrar FeeStatusBadge'i tüketir. Görsel/DOM
            AYNI (büyük harf dönüşümü CSS'tir, mevcut getByText('Ödendi') vb. iddiaları
            hayatta kalır). */}
        <FeeStatusBadge status={invoice.status} />
      </td>
      {kampusGorunur ? (
        <td className="px-4 py-3">{kampusAdi ? <KampusRozeti>{kampusAdi}</KampusRozeti> : null}</td>
      ) : null}
      <td className="px-4 py-3">
        {/* G28 Adım 4 Tur 1 · madde 5 — satır eylemleri sm→md (44px hedef). */}
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="md"
            disabled={invoice.status === 'cancelled' || invoice.status === 'paid'}
            onClick={onTahsilatGir}
          >
            {FEES_METIN.faturalar.tahsilat.baslik}
          </Button>
          {invoice.status === 'pending' ? (
            <Button variant="ghost" size="md" onClick={onIptal}>
              {FEES_METIN.faturalar.iptal}
            </Button>
          ) : null}
          {kalemDuzenlenebilir ? (
            <Button
              variant="ghost"
              size="md"
              onClick={onKalemDuzenle}
              aria-label={FEES_METIN.kalemDialog.eylemAria(`${invoice.childFirstName} ${invoice.childLastName}`)}
            >
              {FEES_METIN.kalemDialog.eylem}
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="md"
            onClick={onResmiYazi}
            aria-label={OFFICIAL_LETTER_MOUNT.satirAria(`${invoice.childFirstName} ${invoice.childLastName}`)}
            title={OFFICIAL_LETTER_MOUNT.buton}
          >
            <FileText size={14} aria-hidden />
          </Button>
          {invoice.status !== 'cancelled' ? (
            <BelgeEkleDugmesi adSoyad={`${invoice.childFirstName} ${invoice.childLastName}`} onClick={onBelgeEkle} />
          ) : null}
        </div>
      </td>
    </tr>
  );
}

// G93-C-1 — kart görünümü (<768px) için InvoiceTableRow'un DOM emsali. AYNI
// `InvoiceTableRowProps`, AYNI `kalemDuzenlenebilir` koşulu, AYNI eylem
// düğmeleri (yalnız düzen `VeriKarti`nin sözleşmesine uyar — bkz.
// `components/ui/veri-tablosu.tsx`).
function InvoiceKart({
  invoice,
  sinif,
  kampusGorunur,
  kampusAdi,
  onTahsilatGir,
  onIptal,
  onResmiYazi,
  onKalemDuzenle,
  onBelgeEkle,
}: InvoiceTableRowProps) {
  const kalan = invoiceKalan(invoice);
  const kalemDuzenlenebilir = invoice.status === 'pending' && invoice.paidTotal === 0;
  const adSoyad = `${invoice.childFirstName} ${invoice.childLastName}`;
  const kolonlar = FEES_METIN.faturalar.kolonlar;

  return (
    <VeriKarti
      baslik={
        <span className="flex flex-col gap-1">
          <span>{adSoyad}</span>
          {sinif ? <ClassBadge colorIndex={sinif.colorIndex} name={sinif.name} /> : null}
        </span>
      }
      ariaLabel={adSoyad}
      rozet={<FeeStatusBadge status={invoice.status} />}
      alanlar={[
        {
          etiket: kolonlar.plan,
          deger: (
            <div className="flex items-center gap-2">
              <span>{invoice.feePlanName ?? '—'}</span>
              {invoice.kalemler ? <KampusRozeti>{FEES_METIN.kalemliPill}</KampusRozeti> : null}
            </div>
          ),
        },
        { etiket: kolonlar.vadeTarihi, deger: <span className="tabular-nums">{formatTarih(invoice.dueDate)}</span> },
        { etiket: kolonlar.tutar, deger: <span className="tabular-nums">{formatTutar(invoice.amount)}</span> },
        {
          etiket: kolonlar.kalan,
          deger: kalan > 0 ? <span className="tabular-nums">{formatTutar(kalan)}</span> : null,
        },
        ...(kampusGorunur
          ? [{ etiket: kolonlar.kampus, deger: kampusAdi ? <KampusRozeti>{kampusAdi}</KampusRozeti> : null }]
          : []),
      ]}
      islemler={
        <>
          <Button
            size="md"
            disabled={invoice.status === 'cancelled' || invoice.status === 'paid'}
            onClick={onTahsilatGir}
          >
            {FEES_METIN.faturalar.tahsilat.baslik}
          </Button>
          {invoice.status === 'pending' ? (
            <Button variant="ghost" size="md" onClick={onIptal}>
              {FEES_METIN.faturalar.iptal}
            </Button>
          ) : null}
          {kalemDuzenlenebilir ? (
            <Button
              variant="ghost"
              size="md"
              onClick={onKalemDuzenle}
              aria-label={FEES_METIN.kalemDialog.eylemAria(adSoyad)}
            >
              {FEES_METIN.kalemDialog.eylem}
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="md"
            onClick={onResmiYazi}
            aria-label={OFFICIAL_LETTER_MOUNT.satirAria(adSoyad)}
            title={OFFICIAL_LETTER_MOUNT.buton}
          >
            <FileText size={14} aria-hidden />
          </Button>
          {invoice.status !== 'cancelled' ? (
            <BelgeEkleDugmesi adSoyad={adSoyad} onClick={onBelgeEkle} />
          ) : null}
        </>
      }
    />
  );
}
