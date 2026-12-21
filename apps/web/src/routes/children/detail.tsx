import { useState, lazy, Suspense } from 'react';
import type { ReactNode } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { FileText } from 'lucide-react';
import { summarizeAttendance } from '@shared/attendance';
import type { KayitFormuSlug } from '@shared/documents';
import { formatTutar } from '@shared/fees';
import { HEALTH_ALLERGIES, HEALTH_ILLNESSES } from '@shared/health';
import { PageContainer } from '../../components/layout/page-container';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { Avatar } from '../../components/ui/avatar';
import { basHarfler } from '../../components/layout/topbar';
import { Badge } from '../../components/ui/badge';
import { ClassBadge } from '../../components/ui/class-badge';
import { FeeStatusBadge } from '../../components/ui/fee-status-badge';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { VeriTablosu, VeriKarti } from '../../components/ui/veri-tablosu';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/tabs';
import { toast } from '../../components/ui/toast';
import { cn } from '../../lib/cn';
import {
  childrenKeys,
  fetchChildDetail,
  deleteChild,
  getChildPhotoUrl,
  childAge,
  type ChildGuardianDetail,
} from '../../features/children/api';
import { PhotoSection } from '../../features/children/components/photo-section';
// Dalga 3 Görev 18 — "Veliler" sekmesinin guardian satırlarının ALTINDAKİ
// "Kişiler" bölümü (child_contacts, G17). Kendi query/mutation'larını İÇERİDE
// kurar (PhotoSection'ın AYNI "kendi state'ini taşır" kalıbı) — bu sayfa
// yalnız orgId/childId prop'larını geçer.
import { KisilerBolumu } from '../../features/children/components/kisiler-bolumu';
// G22 Faz 5 (task-5-brief §3) — vasi kartındaki mahkeme kararı belgesi
// widget'ı, VasiBelgeAdimiDialog'un (post-save adımı) İLE AYNI paylaşılan
// bileşen (kopyalanamaz — tek doğru kaynak, iki tüketici).
import { VasiBelgeWidget } from '../../features/children/components/vasi-belge-widget';
import {
  CHILDREN_METIN,
  CHILD_STATUS_TONE,
  formatYas,
  formatTarih,
  formatAcilSira,
  mapChildError,
} from '../../features/children/messages';
// Görev 7 (A9) — "Devam" sekmesi (son 30 gün yoklama) features/attendance'ın
// okuma katmanını tüketir; attendanceKeys.childHistory ile queryKey kurulur,
// ATTENDANCE_DURUM_TONE/formatDevamOzeti history.tsx'teki (Görev 6) AYNI
// paylaşılan kaynaktan gelir (bkz. o dosyanın kaldırılan yerel DURUM_TONE'u).
import { attendanceKeys, fetchChildHistory } from '../../features/attendance/api';
import { ATTENDANCE_METIN, ATTENDANCE_DURUM_TONE, formatDevamOzeti } from '../../features/attendance/messages';
// Görev 8 (A10) — "Günlük Raporlar" sekmesi features/reports'un okuma
// katmanını tüketir; reportKeys.childList ile "Devam" sekmesinin (Görev 7)
// AYNI query-key/enabled kalıbı.
import { reportKeys, fetchChildReportList } from '../../features/reports/api';
import { REPORTS_METIN, REPORT_DURUM_TONE } from '../../features/reports/messages';
// Görev 10 (A11) — "Aidat" sekmesi features/fees'in okuma katmanını tüketir.
// Sekme her zaman görünür; çocuğa özel fatura/tahsilat verisi
// (`fetchChildFees`) `sekme === 'aidat'`e kadar BEKLER.
import {
  feeKeys,
  fetchChildFees,
  invoiceKalan,
  type InvoiceRow,
} from '../../features/fees/api';
import { FEES_METIN } from '../../features/fees/messages';
// G89-B — "Aidat" sekmesinin ÜSTÜNDEki tanım kartı + açık fatura
// satırlarının kalem listesi.
import { FeeAdjustmentsKarti } from '../../features/fees/components/fee-adjustments-karti';
import { InvoiceKalemler } from '../../features/fees/components/invoice-kalemler';
// G89-D — "Son Tahsilatlar" tablosunun dördüncü kolonu (Makbuz PDF).
import { MakbuzDugmesi } from '../../features/fees/components/makbuz-dugmesi';
// G45 Faz 2 Görev 10 — "Evraklar" sekmesi + Genel sekmesindeki eksik-belge
// rozeti. `documentKeys.compliance`/`fetchDocumentCompliance` — get_document_
// compliance RPC'sinin (Görev 4) DOĞRUDAN okuması; tek çocuk için AYRI bir
// RPC YAZILMADI (kontrolör kararı). ⚠ routes/documents/index.tsx İLE AYNI
// sorgu anahtarı DEĞİLDİR — o ekran documentKeys.MATRIX kullanır (bkz.
// aşağıdaki complianceQuery yorumu, düzeltme turu 1 Important #1).
import { documentKeys, fetchDocumentCompliance } from '../../features/documents/api';
import { DOCUMENTS_METIN } from '../../features/documents/messages';
import { CocukEvrakKarti } from '../../features/documents/components/cocuk-evrak-karti';
// Dalga 3 Görev 3 — "Genel" sekmesinin Sağlık kartı + "Notlar" sekmesi
// child_health_profiles'a (G1) bağlanır; okuma doğrudan fetchHealthProfile
// (RLS zaten owner/admin/teacher'a açık, G1 §2) — bu sayfada YAZMA/rıza
// checkbox'ı YOK (yalnız çocuk formunun işi, features/children/components/
// health-card.tsx).
import { healthKeys, fetchHealthProfile } from '../../features/health/api';
import { HEALTH_METIN } from '../../features/health/messages';
// Görev 5 (G24 Faz 5) — "Devamsızlık Uyarıları" bölümü (§3.8). AYNI embed'li
// okuma katmanı yönetici uyarı ekranıyla (routes/attendance/alerts.tsx)
// PAYLAŞILIR — yeni bir sorgu/mapper AÇILMAZ.
import { attendanceAlertKeys, fetchDevamsizlikSayisi, fetchChildAlerts } from '../../features/attendance-alerts/api';
import { ATTENDANCE_ALERT_METIN, ALERT_DURUM_TONE, mapAlertHataMesaji, formatUyariTarihi } from '../../features/attendance-alerts/messages';
import { useOrganization } from '../../hooks/use-organization';
import { OFFICIAL_LETTER_MOUNT } from '../../features/official-letter/messages';
import { CocukVeriPaketiEylemi } from '../../features/data-export/components/cocuk-veri-paketi-eylemi';
import { useCocukPaketi } from '../../features/data-export/use-cocuk-paketi';
import { useSaglikKilidi } from '../../features/masaustu/saglik-kilidi';
import { SaglikKilitliDurum } from '../../features/masaustu/disk-sifreleme-bildirimi';
// G20 Faz 4C — "Nakil et" eylemi (transfer_child).
import { NakilDialog } from '../../features/locations/components/nakil-dialog';
import { LOCATIONS_METIN } from '../../features/locations/messages';
// G46 Dalga D artığı 3 — KayitFormuModal'a kampüs etiketi iletimi (routes/
// documents/index.tsx İLE AYNI kaynak: aynı belge iki giriş noktasından
// FARKLI antetle çıkmasın — resmi-yazi-modal.tsx'teki `const kampusEtiketi` emsali).
import { useLocations } from '../../hooks/use-locations';
import { kampusCiktiEtiketi } from '../../features/locations/filter';

// Görev 14 — "Resmî Yazı" (OfficialDocumentPrintModal klonu). React.lazy
// (router.tsx'in rota-bazlı kalıbıyla AYNI ilke, YALNIZ bileşen seviyesinde):
// bu rota ZATEN lazy bir chunk'tır (router.tsx:ChildDetailPage), ama modal
// ancak kullanıcı butona TIKLAYINCA gerekiyor — `resmiYaziOpen` false iken
// hiç render edilmediğinden import() TETİKLENMEZ, chunk yalnız ilk tıklamada
// indirilir (brief AYNEN "initial bundle'a girmez — kanıt").
const ResmiYaziModal = lazy(() => import('../../features/official-letter/components/resmi-yazi-modal'));

// G46 Dalga D — "Formu hazırla" (EK-1/ÖBF/Sözleşme). AYNI lazy kalıp:
// yalnız `kayitFormu` state'i dolu (ve `child` mevcut) iken import()
// tetiklenir; rota `features/registration-forms/api`yi DOĞRUDAN import
// ETMEZ (@shared/documents `KayitFormuSlug` yeterli), yalnız bu lazy bileşen
// üzerinden.
const KayitFormuModal = lazy(() =>
  import('../../features/registration-forms/components/kayit-formu-modal').then((m) => ({ default: m.KayitFormuModal })),
);

// G68-D-1 F-1 — TabsTrigger `value`lerinden okunan geçerli sekme kümesi
// (aşağıdaki <TabsList>). `?sekme=` derin linki (veli-detay-sheet.tsx'in
// "Evraklar" bölümü) bu listede olmayan bir değer taşırsa 'genel'e düşer.
// 'aidat' BİLEREK DIŞARIDA: bu sekmeye giden bir derin link hiçbir yerde
// ÜRETİLMİYOR.
const GECERLI_SEKMELER = ['genel', 'veliler', 'devam', 'raporlar', 'evrak', 'notlar'];

// routes/children/detail.tsx — Aşama 9 Görev 8: /children/:childId. G7'nin
// sarkan navigasyon hedefi (liste/form zaten buraya link veriyordu — bu görev
// ekranı kapatır). Üç durum (§10.3): yükleniyor (iskelet) / hata (+ Tekrar
// dene) / içerik (başlık: foto + ad + durum rozeti + işlem
// butonları, altı sekme: Genel/Veliler/Devam/Günlük Raporlar/Aidat/Notlar —
// classes/detail.tsx İLE AYNI üç-dallı kalıp, sekme sayısı sonraki
// aşamalarda (A9 Görev 7 "Devam", A10 Görev 8 "Günlük Raporlar", A11 Görev 10
// "Aidat") büyüdü).
//
// Sekmeler task-8-brief REVİZYONU (kontrolör doc-commit'i, o tarihte brief satır 13,
// A9 aşamasında): başlangıçta yalnız Genel/Veliler/Notlar — devam/raporlar/
// aidat KENDİ modül haftalarında eklenecek (§11.2 #9) denmişti; SIRA artık
// genel · veliler · devam · raporlar · aidat ·
// notlar (§11.2 #9 A11 Görev 10 revizyonu).
// Dalga 3 Görev 3 GÜNCELLEMESİ: Genel sekmesindeki Sağlık kartı (kan grubu +
// alerji/hastalık accent-pill listesi + metin alanları) VE Notlar sekmesinin
// özel-durum içeriği artık child_health_profiles'tan (features/health/api.ts
// fetchHealthProfile) OKUNUYOR — RLS zaten owner/admin/teacher'a açık (G1
// §2), bu sayfa YAZMA yolu taşımaz (yalnız çocuk formunun "Sağlık" kartı,
// health-card.tsx, save_health_profile RPC'sini çağırır).
export default function ChildDetailPage() {
  const { childId } = useParams<{ childId: string }>();
  const { organization } = useOrganization();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [deleteOpen, setDeleteOpen] = useState(false);
  // G20 Faz 4C — "Nakil et" diyaloğu açma durumu (Düzenle/Sil İLE AYNI kalıp).
  const [nakilOpen, setNakilOpen] = useState(false);
  // Görev 14 — "Resmî Yazı" modalı; tür seçimi (ogrenci_kayit/saglik_bilgi/
  // aidat_makbuzu) modalın KENDİ içindeki Select'te yaşar (brief AYNEN "tür
  // seçilebilir, varsayılan ogrenci_kayit") — bu sayfada yalnız açma state'i.
  const [resmiYaziOpen, setResmiYaziOpen] = useState(false);
  // G46 Dalga D — "Formu hazırla" (EK-1/ÖBF/Sözleşme); dolu değer = modal
  // AÇIK + hangi tür sekmesiyle başlıyor.
  const [kayitFormu, setKayitFormu] = useState<KayitFormuSlug | null>(null);
  // Y4-1 — "Veri paketi (KVKK)" başlık eylemi.
  const cocukPaketi = useCocukPaketi(organization?.organizationId ?? '', organization?.organization.name ?? '');
  // "Devam" sekmesinin (Görev 7) fetch kapısı — brief AYNEN: yoklama geçmişi
  // YALNIZ bu sekme seçiliyken çekilir. Tabs artık bu state ile KONTROLLÜ
  // (önceki `defaultValue="genel"` UNCONTROLLED biçiminden farklı) ki
  // historyQuery'nin `enabled`'ı Radix'in kendi iç state'ine değil, BU
  // değere baksın.
  // G68-D-1 F-1 — `?sekme=` YALNIZ İLK RENDER'DA okunur (başlangıç sekmesi).
  // Parametre sonradan değişse (ör. kullanıcı sekme değiştirip URL'i elle
  // düzenlese) bile state'e GERİ YAZILMAZ — bilinçli tek-yönlü akış: bu
  // ekranda sekme geçişleri URL'e senkronize EDİLMİYOR (transport/index.tsx'in
  // "URL tek kaynak" kalıbından FARKLI), bu yüzden bir useEffect ile
  // parametreyi izlemek yarım bir senkronizasyon (yalnız dışarıdan içeri)
  // yaratır ve mevcut `setSekme` çağrılarıyla/testlerle çelişir.
  const [searchParams] = useSearchParams();
  const ilkSekme = searchParams.get('sekme');
  const [sekme, setSekme] = useState(
    ilkSekme !== null && GECERLI_SEKMELER.includes(ilkSekme) ? ilkSekme : 'genel',
  );

  const orgId = organization?.organizationId;
  const varOlanKosullar = Boolean(orgId) && Boolean(childId);

  const query = useQuery({
    queryKey: childrenKeys.detail(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchChildDetail(orgId as string, childId as string),
    enabled: varOlanKosullar,
  });

  // Başlıktaki foto — photo-section.tsx'in KENDİ signed-url sorgusundan AYRI
  // bir anahtar (brief AYNEN: ['org',orgId,'children','photo',path]); veri
  // gelmeden (query.data yok) path bilinmediğinden `enabled` ile kapalı kalır.
  const photoPath = query.data?.photoUrl ?? null;
  const photoQuery = useQuery({
    queryKey: ['org', orgId, 'children', 'photo', photoPath],
    queryFn: () => getChildPhotoUrl(photoPath as string),
    enabled: Boolean(orgId) && Boolean(photoPath),
  });

  // "Genel" sekmesinin Sağlık kartı + "Notlar" sekmesi (Dalga 3 Görev 3) —
  // `query`nin (üstteki, ana çocuk detayı) AYNI "sayfa açılır açılmaz" kalıbı:
  // Genel VARSAYILAN/ilk sekme olduğundan `sekme==='...'`e BAĞLI DEĞİL
  // (historyQuery/reportListQuery'nin aksine — onlar varsayılan-DIŞI sekmeler).
  // Y6-7 envanter 3 ve 4 (G8) — disk şifrelemesi açık değilken sağlık profili hiç okunmaz; Sağlık kartının ve
  // "Notlar" sekmesinin içi "kilitli" durumunu gösterir. Köprü yanıtı gelene dek sorgu kapalıdır (iskelet görünür).
  const saglikKilidi = useSaglikKilidi();
  const healthQuery = useQuery({
    queryKey: healthKeys.profile(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchHealthProfile(orgId as string, childId as string),
    enabled: varOlanKosullar && !saglikKilidi.yukleniyor && !saglikKilidi.kilitli,
  });
  const health = healthQuery.data;

  // "Genel" sekmesindeki eksik-belge rozeti (Görev 10) — org roster'ının
  // AYNI RPC/AYNI sorgu anahtarı (documentKeys.compliance); kullanıcı
  // "Evraklar" sekmesine geçtiğinde CocukEvrakKarti'nin KENDİ useQuery'si
  // (aşağıdaki TabsContent, mount-gate: sekme==='evrak') BİREBİR AYNI
  // anahtarı okur ve TanStack Query önbellekten servis eder — ikinci bir
  // ağ gidiş-dönüşü olmaz (Görev 7'nin hücre mutasyonu zaten documentKeys.
  // all(orgId) önekini invalidate ediyor; burada AYRI bir invalidate
  // YAZILMADI). `healthQuery` İLE AYNI "sayfa açılır açılmaz" kalıbı —
  // kontrolör kararı: rozet bir hatırlatmadır, Genel sekmesinden ayrılmayan
  // kullanıcıya da ulaşmalı, `sekme==='evrak'`e BAĞLI DEĞİL.
  const complianceQuery = useQuery({
    queryKey: documentKeys.compliance(orgId ?? 'yok'),
    queryFn: () => fetchDocumentCompliance(orgId as string),
    enabled: Boolean(orgId),
  });
  const eksikSayisi = complianceQuery.data?.satirlar.find((s) => s.childId === childId)?.eksikSayisi ?? 0;

  // "Devam" sekmesi (Görev 7) — `enabled` hem genel erişim koşuluna
  // (varOlanKosullar) HEM `sekme === 'devam'`e bağlı; başka bir sekmedeyken
  // (veya hiç açılmadıysa) sorgu hiç ATILMAZ.
  const historyQuery = useQuery({
    queryKey: attendanceKeys.childHistory(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchChildHistory(orgId as string, childId as string),
    enabled: varOlanKosullar && sekme === 'devam',
  });
  const historyRows = historyQuery.data ?? [];

  // "Günlük Raporlar" sekmesi (Görev 8) — `historyQuery`'nin AYNI `enabled`
  // kalıbı, yalnız `sekme === 'raporlar'`e bağlı.
  const reportListQuery = useQuery({
    queryKey: reportKeys.childList(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchChildReportList(orgId as string, childId as string),
    enabled: varOlanKosullar && sekme === 'raporlar',
  });
  const reportListRows = reportListQuery.data ?? [];

  // Çocuğa özel fatura/tahsilat verisi — `historyQuery`/`reportListQuery`
  // İLE AYNI `enabled` kalıbı, yalnız `sekme === 'aidat'`e bağlı.
  const childFeesQuery = useQuery({
    queryKey: feeKeys.childFees(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchChildFees(orgId as string, childId as string),
    enabled: varOlanKosullar && sekme === 'aidat',
  });
  const openInvoices = childFeesQuery.data?.openInvoices ?? [];
  const recentPayments = childFeesQuery.data?.recentPayments ?? [];

  const deleteMutation = useMutation({
    mutationFn: () => deleteChild(childId as string),
    onSuccess: () => {
      toast.success(CHILDREN_METIN.silOnay.basarili);
      if (orgId) {
        // form.tsx'teki AYNI gerekçe — /children'daki her filtre kombinasyonu
        // ÖNEK (prefix) anahtarla tek çağrıda tazelenir (exact verilmezse
        // TanStack Query dizide BAŞLAYAN tüm sorguları eşler).
        void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'children', 'list'] });
      }
      navigate('/children');
    },
    onError: (error: unknown) => {
      toast.error(mapChildError(error));
    },
  });

  // G46 Dalga D artığı 3 — koşulsuz (hook sırası sabit); routes/documents/
  // index.tsx İLE AYNI kaynak, KayitFormuModal'a aşağıda iletilir.
  const { locations, activeLocationId } = useLocations();

  if (query.isPending) {
    return (
      <PageContainer title={CHILDREN_METIN.liste.baslik}>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-40 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (query.isError) {
    return (
      <PageContainer title={CHILDREN_METIN.liste.baslik}>
        <EmptyState
          title={CHILDREN_METIN.hata.baslik}
          description={CHILDREN_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{CHILDREN_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  const child = query.data;
  const fullName = `${child.firstName} ${child.lastName}`;
  const { bilgi } = CHILDREN_METIN.detay;

  return (
    <PageContainer
      title={
        <span className="inline-flex items-center gap-3">
          <Avatar size="md" src={photoQuery.data ?? undefined} alt={fullName} fallback={basHarfler(fullName)} />
          {fullName}
          <Badge tone={CHILD_STATUS_TONE[child.status]}>{CHILDREN_METIN.durum[child.status]}</Badge>
        </span>
      }
      belgeBasligi={CHILDREN_METIN.detay.belgeBasligi}
      actions={
        <>
          {/* Görev 14 — "Resmî Yazı". */}
          <Button variant="secondary" onClick={() => setResmiYaziOpen(true)}>
            <FileText size={14} aria-hidden /> {OFFICIAL_LETTER_MOUNT.buton}
          </Button>
          {/* Y4-1 — çocuk veri paketi (KVKK). */}
          <CocukVeriPaketiEylemi
            cocuk={{ id: child.id, ad: fullName }}
            onIndir={cocukPaketi.indir}
            indiriliyor={cocukPaketi.indiriliyor}
            saglikKilitli={cocukPaketi.saglikKilitli}
          />
          <Button variant="secondary" onClick={() => navigate(`/children/${child.id}/edit`)}>
            {CHILDREN_METIN.detay.duzenle}
          </Button>
          {/* G20 Faz 4C — "Nakil et": Düzenle ile Sil ARASINDA (kart açık
              gereği). */}
          <Button variant="secondary" onClick={() => setNakilOpen(true)}>
            {LOCATIONS_METIN.nakil.buton}
          </Button>
          <Button variant="dangerSecondary" onClick={() => setDeleteOpen(true)}>
            {CHILDREN_METIN.detay.sil}
          </Button>
        </>
      }
    >
      <Tabs value={sekme} onValueChange={setSekme}>
        {/* Kontrolör E2E bulgusu (Görev 10 düzeltmesi) — "Aidat" eklenince şerit
            6 sekmeye çıktı ve dar ekranda (375px) GÖVDEYİ yatay taşırıyordu.
            Kural: geniş içerik KENDİ kabında kaydırılır, sayfa asla yatay
            kaymaz. `overflow-x-auto` sarmalayıcı + TabsList'in `w-max` genişliği
            (parent'ın kısıtlı genişliğine SIKIŞMAK yerine doğal — max-content —
            genişliğinde kalır, taşan kısım sarmalayıcı İÇİNDE kaydırılır)
            components/ui/tabs.tsx'e DOKUNMADAN, yalnız bu kullanım yerinde
            çözer (showcase'teki 3 sekmelik örnek zaten sığıyor, ui'ı değiştirip
            onu riske atmaya gerek yok — TabsList'in TEK diğer tüketicisi).*/}
        <div className="overflow-x-auto">
          <TabsList aria-label={CHILDREN_METIN.liste.baslik} className="w-max">
            <TabsTrigger value="genel">{CHILDREN_METIN.detay.sekmeler.genel}</TabsTrigger>
            <TabsTrigger value="veliler">{CHILDREN_METIN.detay.sekmeler.veliler}</TabsTrigger>
            <TabsTrigger value="devam">{CHILDREN_METIN.detay.sekmeler.devam}</TabsTrigger>
            <TabsTrigger value="raporlar">{CHILDREN_METIN.detay.sekmeler.raporlar}</TabsTrigger>
            <TabsTrigger value="aidat">{CHILDREN_METIN.detay.sekmeler.aidat}</TabsTrigger>
            {/* Görev 10 — "Evraklar" sekmesi, Aidat'tan SONRA Notlar'dan ÖNCE
                (brief AYNEN). */}
            <TabsTrigger value="evrak">{DOCUMENTS_METIN.cocuk.sekmeBasligi}</TabsTrigger>
            <TabsTrigger value="notlar">{CHILDREN_METIN.detay.sekmeler.notlar}</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="genel" className="flex flex-col gap-4">
          {/* Görev 10 — eksik-belge rozeti, sekmeye HİÇ girmeden görünür
              (kontrolör kararı). Tek satır, `eksikSayisi > 0` iken. */}
          {eksikSayisi > 0 ? (
            <Badge tone="danger" className="w-fit">
              {DOCUMENTS_METIN.cocuk.eksikRozet(eksikSayisi)}
            </Badge>
          ) : null}
          <Card className="grid gap-4 p-6 sm:grid-cols-2">
            <BilgiSatiri
              label={bilgi.dogumTarihi}
              value={`${formatTarih(child.birthDate)} (${formatYas(childAge(child.birthDate))})`}
            />
            <BilgiSatiri label={bilgi.cinsiyet} value={cinsiyetEtiketi(child.gender)} />
            <BilgiSatiri
              label={bilgi.sinif}
              value={
                child.className && child.classColorIndex ? (
                  <ClassBadge colorIndex={child.classColorIndex} name={child.className} />
                ) : (
                  CHILDREN_METIN.liste.sinifYok
                )
              }
            />
            <BilgiSatiri
              label={bilgi.sinifOgretmeni}
              value={
                child.classTeacherNames && child.classTeacherNames.length > 0
                  ? child.classTeacherNames.join(', ')
                  : CHILDREN_METIN.detay.ogretmenAtanmadi
              }
            />
            <BilgiSatiri label={bilgi.kayitTarihi} value={formatTarih(child.enrollmentDate)} />
            <BilgiSatiri
              label={bilgi.kvkkOnayi}
              value={child.photoConsent ? CHILDREN_METIN.detay.kvkkOnayVar : CHILDREN_METIN.detay.kvkkOnayYok}
            />
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display font-bold">{CHILDREN_METIN.foto.baslik}</CardTitle>
            </CardHeader>
            <CardContent>
              <PhotoSection childId={child.id} photoUrl={child.photoUrl} photoConsent={child.photoConsent} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display font-bold">{HEALTH_METIN.kart.baslik}</CardTitle>
            </CardHeader>
            <CardContent>
              {saglikKilidi.kilitli ? (
                <SaglikKilitliDurum />
              ) : healthQuery.isPending ? (
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-6 w-48" />
                  <Skeleton className="h-6 w-full" />
                  <Skeleton className="h-6 w-full" />
                </div>
              ) : healthQuery.isError ? (
                <EmptyState
                  title={HEALTH_METIN.hata.baslik}
                  description={HEALTH_METIN.hata.aciklama}
                  action={
                    <Button onClick={() => void healthQuery.refetch()}>{HEALTH_METIN.hata.tekrarDene}</Button>
                  }
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <BilgiSatiri label={HEALTH_METIN.alanlar.bloodType.etiket} value={health?.bloodType ?? '—'} />
                  <BilgiSatiri
                    label={HEALTH_METIN.alanlar.allergies.etiket}
                    value={
                      health?.allergies && health.allergies.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {health.allergies.map((slug) => (
                            <SaglikRozet key={slug} tone="alerji">
                              {HEALTH_ALLERGIES.find((a) => a.slug === slug)?.etiket ?? slug}
                            </SaglikRozet>
                          ))}
                        </div>
                      ) : (
                        '—'
                      )
                    }
                  />
                  <BilgiSatiri label={HEALTH_METIN.alanlar.allergyNotes.etiket} value={health?.allergyNotes ?? '—'} />
                  <BilgiSatiri
                    label={HEALTH_METIN.alanlar.illnesses.etiket}
                    value={
                      health?.illnesses && health.illnesses.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {health.illnesses.map((slug) => (
                            <SaglikRozet key={slug} tone="hastalik">
                              {HEALTH_ILLNESSES.find((i) => i.slug === slug)?.etiket ?? slug}
                            </SaglikRozet>
                          ))}
                        </div>
                      ) : (
                        '—'
                      )
                    }
                  />
                  <BilgiSatiri label={HEALTH_METIN.alanlar.dietNotes.etiket} value={health?.dietNotes ?? '—'} />
                  <BilgiSatiri
                    label={HEALTH_METIN.alanlar.medicationNotes.etiket}
                    value={health?.medicationNotes ?? '—'}
                  />
                  <BilgiSatiri
                    label={HEALTH_METIN.alanlar.emergencyNotes.etiket}
                    value={health?.emergencyNotes ?? '—'}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="veliler" className="flex flex-col gap-4">
          {child.guardians.map((guardian) => (
            <Card key={guardian.guardianId} className="flex flex-col gap-3 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-body font-semibold text-natural-text">{guardian.fullName}</span>
                  <span className="text-caption text-natural-text-muted">
                    {CHILDREN_METIN.yakinlik[guardian.relation]}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {guardian.isPrimary ? (
                    <VeliRozet tone="birincil">{CHILDREN_METIN.veliler.birincil}</VeliRozet>
                  ) : null}
                  {guardian.canPickup ? (
                    <VeliRozet tone="teslimAlabilir">{CHILDREN_METIN.veliler.teslimAlabilir}</VeliRozet>
                  ) : null}
                  {guardian.isEmergencyContact ? (
                    <VeliRozet tone="acilKisi">{CHILDREN_METIN.veliler.acilKisi}</VeliRozet>
                  ) : null}
                  {/* G22 Faz 5 — VeliRozet kümesine eklenen kimlik etiketi
                      (messages.ts:veliler.yasalTemsilci yorumu AYNEN). */}
                  {guardian.isLegalRepresentative ? (
                    <VeliRozet tone="yasalTemsilci">{CHILDREN_METIN.veliler.yasalTemsilci}</VeliRozet>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-col gap-1 text-body text-natural-text-secondary">
                <span>{guardian.phone}</span>
                {guardian.email ? <span>{guardian.email}</span> : null}
                {guardian.address ? <span>{guardian.address}</span> : null}
                {/* Final denetim (G22 final-fix Item B) — `notes` şimdiye dek
                    yalnız YAZILIYORDU (form), detayda hiç GÖSTERİLMİYORDU.
                    address İLE AYNI ikincil-metin stili (accent pill DEĞİL —
                    §9.4 kategori-kimlik ilkesiyle karışmaz, bu bir DURUM/veri
                    alanı). Görünürlük gerçeği messages.ts:notes.aciklama'da
                    forma zaten söylenir; burası o gerçeğin SONUCUNU gösterir. */}
                {guardian.notes ? <span>{guardian.notes}</span> : null}
              </div>
              {/* G22 Faz 5 (task-5-brief §3) — "accent pill DEĞİL, düz ikincil
                  metin": Bildirim alır KAPALIYSA VE/VEYA Acil durum sırası
                  DOLUYSA, birbirinden BAĞIMSIZ iki bilgi satırı. */}
              {!guardian.receivesNotifications ? (
                <p className="text-caption text-natural-text-muted">{CHILDREN_METIN.veliler.bildirimAlmiyor}</p>
              ) : null}
              {guardian.emergencyPriority !== null ? (
                <p className="text-caption text-natural-text-muted">{formatAcilSira(guardian.emergencyPriority)}</p>
              ) : null}
              {/* G22 Faz 5 (task-5-brief §3) — vasi bağında mahkeme bilgileri +
                  belge widget'ı. */}
              {guardian.relation === 'vasi' ? (
                <VasiMahkemeBolumu orgId={orgId as string} childId={child.id} guardian={guardian} />
              ) : null}
            </Card>
          ))}

          {/* Görev 18 — child_contacts bölümü, guardian kartlarının ALTINDA
              (brief AYNEN). orgId/childId burada zaten çözülmüş — kendi
              query'sini `varOlanKosullar` GEREKMEDEN kurar (route parametreleri
              zaten `query.isPending`'in ötesinde bu noktada garanti). */}
          {orgId ? <KisilerBolumu orgId={orgId} childId={child.id} /> : null}
        </TabsContent>

        <TabsContent value="devam" className="flex flex-col gap-4">
          {historyQuery.isPending ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-6 w-72" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : historyQuery.isError ? (
            <EmptyState
              title={ATTENDANCE_METIN.hata.baslik}
              description={ATTENDANCE_METIN.hata.aciklama}
              action={
                <Button onClick={() => void historyQuery.refetch()}>{ATTENDANCE_METIN.hata.tekrarDene}</Button>
              }
            />
          ) : historyRows.length === 0 ? (
            <EmptyState
              title={ATTENDANCE_METIN.devam.bos.baslik}
              description={ATTENDANCE_METIN.devam.bos.aciklama}
            />
          ) : (
            <Card className="flex flex-col gap-4 p-6">
              <p className="text-body font-semibold text-natural-text">
                {formatDevamOzeti(summarizeAttendance(historyRows.map((row) => row.status)))}
              </p>
              <div className="overflow-x-auto rounded-xl border border-natural-border-subtle">
                <table className="w-full border-collapse text-left">
                  {/* G30 Faz 4a BÖLÜM B (§B2) — renk secondary→muted, diğer
                      tablolarla TUTARLI. G30 Faz 4b BÖLÜM A1 — büyük harf /
                      geniş harf aralığı GERİ ALINDI (prototip bire-bir,
                      kullanıcı kararı); muted hizalaması KORUNDU. */}
                  <thead className="bg-natural-cream">
                    <tr className="border-b border-natural-border-subtle">
                      <th scope="col" className="h-11 px-4 text-caption font-semibold text-natural-text-muted">
                        {ATTENDANCE_METIN.devam.kolonlar.tarih}
                      </th>
                      <th scope="col" className="h-11 px-4 text-caption font-semibold text-natural-text-muted">
                        {ATTENDANCE_METIN.devam.kolonlar.durum}
                      </th>
                      <th scope="col" className="h-11 px-4 text-caption font-semibold text-natural-text-muted">
                        {ATTENDANCE_METIN.devam.kolonlar.gelisSaati}
                      </th>
                      <th scope="col" className="h-11 px-4 text-caption font-semibold text-natural-text-muted">
                        {ATTENDANCE_METIN.devam.kolonlar.not}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyRows.map((row) => (
                      <tr key={row.date} className="border-b border-natural-border-subtle last:border-0">
                        <td className="h-11 px-4 text-body text-natural-text">{formatTarih(row.date)}</td>
                        <td className="h-11 px-4">
                          <Badge tone={ATTENDANCE_DURUM_TONE[row.status]}>{ATTENDANCE_METIN.durum[row.status]}</Badge>
                        </td>
                        <td className="h-11 px-4 text-body text-natural-text">
                          {row.status === 'late' ? formatSaat(row.checkInAt) : '—'}
                        </td>
                        <td className="h-11 px-4 text-body text-natural-text">{row.note ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Görev 5 (G24 Faz 5) — "Devamsızlık Uyarıları" bölümü, yoklama
              özeti bölümünün (yukarıdaki Card) HEMEN ARDINDA (kart §3.8).
              Aksiyon YOK (onay/iptal yalnız /attendance/alerts). */}
          {orgId ? <DevamsizlikUyarilariBolumu orgId={orgId} childId={child.id} /> : null}
        </TabsContent>

        <TabsContent value="raporlar" className="flex flex-col gap-4">
          {reportListQuery.isPending ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : reportListQuery.isError ? (
            <EmptyState
              title={REPORTS_METIN.hata.baslik}
              description={REPORTS_METIN.hata.aciklama}
              action={
                <Button onClick={() => void reportListQuery.refetch()}>{REPORTS_METIN.hata.tekrarDene}</Button>
              }
            />
          ) : reportListRows.length === 0 ? (
            <EmptyState
              title={REPORTS_METIN.cocukSekme.bos.baslik}
              description={REPORTS_METIN.cocukSekme.bos.aciklama}
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {reportListRows.map((item) => {
                const durum = item.publishedAt ? 'yayinlandi' : 'taslak';
                return (
                  <li key={item.date}>
                    <Link to={`/reports/${child.id}/${item.date}`} className="block">
                      <Card interactive className="flex flex-row items-center justify-between gap-4 p-4 hover:bg-natural-cream">
                        <div className="flex items-center gap-3">
                          <span aria-hidden className="text-title">
                            {item.mood ? REPORTS_METIN.alanlar.ruhHaliEmoji[item.mood] : '—'}
                          </span>
                          <div className="flex flex-col">
                            <span className="text-body font-semibold text-natural-text">
                              {formatTarih(item.date)}
                            </span>
                            {item.mood ? (
                              <span className="text-caption text-natural-text-secondary">
                                {REPORTS_METIN.alanlar.ruhHaliSecenekleri[item.mood]}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <Badge tone={REPORT_DURUM_TONE[durum]}>{REPORTS_METIN.rozet[durum]}</Badge>
                      </Card>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="aidat" className="flex flex-col gap-4">
          {childFeesQuery.isPending ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : childFeesQuery.isError ? (
            <EmptyState
              title={FEES_METIN.hata.baslik}
              description={FEES_METIN.hata.aciklama}
              action={
                <Button onClick={() => void childFeesQuery.refetch()}>{FEES_METIN.hata.tekrarDene}</Button>
              }
            />
          ) : (
            <>
              <FeeAdjustmentsKarti orgId={orgId as string} childId={childId as string} />

              <Card className="flex flex-col gap-4 p-6">
                <p className="text-body font-semibold text-natural-text">{FEES_METIN.cocukSekme.acikFaturalar}</p>
                {openInvoices.length === 0 ? (
                  <p className="text-body text-natural-text-secondary">{FEES_METIN.cocukSekme.acikFaturaYok}</p>
                ) : (
                  // G93-F Görev C-2 — ham `<table>` → `VeriTablosu` (+
                  // `VeriKarti` kartları, G93-C kalıbı — routes/fees/
                  // index.tsx'teki AYNI bileşen). Masaüstü (kanca false)
                  // çıktı DEĞİŞMEDİ (AYNI dört kolon/hücre içeriği); dar
                  // ekranda (kanca true) satır başına bir `AcikFaturaKarti`.
                  <VeriTablosu
                    etiket={FEES_METIN.cocukSekme.acikFaturalar}
                    kolonlar={[
                      FEES_METIN.faturalar.kolonlar.vadeTarihi,
                      FEES_METIN.faturalar.kolonlar.tutar,
                      FEES_METIN.faturalar.kolonlar.kalan,
                      FEES_METIN.faturalar.kolonlar.durum,
                    ]}
                    kartlar={openInvoices.map((invoice) => (
                      <AcikFaturaKarti key={invoice.id} invoice={invoice} />
                    ))}
                  >
                    {openInvoices.map((invoice) => (
                      <AcikFaturaSatiri key={invoice.id} invoice={invoice} />
                    ))}
                  </VeriTablosu>
                )}
              </Card>

              <Card className="flex flex-col gap-4 p-6">
                <p className="text-body font-semibold text-natural-text">{FEES_METIN.cocukSekme.sonTahsilatlar}</p>
                {recentPayments.length === 0 ? (
                  <p className="text-body text-natural-text-secondary">{FEES_METIN.cocukSekme.tahsilatYok}</p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-natural-border-subtle">
                    <table className="w-full border-collapse text-left">
                      {/* G30 Faz 4a BÖLÜM B (§B2) — renk secondary→muted,
                          diğer tablolarla TUTARLI. G30 Faz 4b BÖLÜM A1 —
                          büyük harf / geniş harf aralığı GERİ ALINDI (kullanıcı
                          kararı); muted hizalaması KORUNDU. */}
                      <thead className="bg-natural-cream">
                        <tr className="border-b border-natural-border-subtle">
                          <th scope="col" className="h-11 px-4 text-caption font-semibold text-natural-text-muted">
                            {FEES_METIN.faturalar.tahsilat.alanlar.paidAt.etiket}
                          </th>
                          <th scope="col" className="h-11 px-4 text-caption font-semibold text-natural-text-muted">
                            {FEES_METIN.faturalar.tahsilat.alanlar.amount.etiket}
                          </th>
                          <th scope="col" className="h-11 px-4 text-caption font-semibold text-natural-text-muted">
                            {FEES_METIN.faturalar.tahsilat.alanlar.method.etiket}
                          </th>
                          {/* G89-D — Makbuz PDF düğmesi kolonu. */}
                          <th scope="col" className="h-11 px-4 text-caption font-semibold text-natural-text-muted">
                            {FEES_METIN.makbuz.kolon}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentPayments.map((payment) => (
                          <tr key={payment.id} className="border-b border-natural-border-subtle last:border-0">
                            <td className="h-11 px-4 text-body text-natural-text">{formatTarih(payment.paidAt)}</td>
                            <td className="h-11 px-4 text-body text-natural-text">{formatTutar(payment.amount)}</td>
                            <td className="h-11 px-4 text-body text-natural-text">
                              {FEES_METIN.faturalar.tahsilat.yontemSecenekleri[payment.method]}
                            </td>
                            <td className="h-11 px-4">
                              <MakbuzDugmesi
                                orgId={orgId as string}
                                childId={child.id}
                                paymentId={payment.id}
                                ariaEtiket={FEES_METIN.makbuz.dugmeAria(formatTarih(payment.paidAt))}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </TabsContent>

        {/* Görev 10 — "Evraklar" sekmesi. CocukEvrakKarti org roster'ını
            documentKeys.compliance ile KENDİ çeker (historyQuery/reportList-
            Query/childFeesQuery'nin AKSİNE, çağıranın `enabled`'ına bağlı
            DEĞİL) — brief bu yüzden mount-gate önerdi: `{sekme==='evrak' ?
            <CocukEvrakKarti/> : null}`.
            ⚠ AMPİRİK DÜZELTME (mutasyon testi, children-detail.test.tsx
            raporunda ayrıntılı): bu ternary'nin KENDİSİ sorguyu ERTELEMİYOR —
            `sekme==='evrak' ? ... : null`'ı kaldırıp `<CocukEvrakKarti/>`'yi
            KOŞULSUZ bıraktığımda test YEŞİL KALDI (ölçülemedi). Gerçek kapı
            Radix TabsContent'in KENDİ Presence/unmount davranışı: `value`
            aktif sekmeyle eşleşmeyen bir <TabsContent> `forceMount`
            VERİLMEDİĞİ sürece çocuklarını HİÇ render etmiyor — "veliler"
            sekmesindeki KisilerBolumu'nun da güvendiği AYNI mekanizma
            (bkz. o TabsContent'in üstündeki yorum). Bunu `forceMount`
            ekleyerek DOĞRULADIM: test o zaman KIRMIZI düştü (sorgu sekmeye
            geçilmeden atıldı). Ternary yine de brief'in istediği şekilde
            BURADA KALIR — gereksiz değil, kodu OKUYAN birine "bu bileşen
            yalnız sekme seçiliyken canlı olmalı" niyetini Radix'in iç
            davranışına bağlı kalmadan anlatır — ama enforcement NOKTASI
            budur diye YANLIŞ iddia edilmemeli. */}
        <TabsContent value="evrak">
          {sekme === 'evrak' ? (
            <CocukEvrakKarti
              orgId={orgId as string}
              childId={child.id}
              onFormuHazirla={(t) => setKayitFormu(t as KayitFormuSlug)}
            />
          ) : null}
        </TabsContent>

        <TabsContent value="notlar">
          {/* Dalga 3 Görev 3 — child_health_profiles.special_condition
              (eski children.special_notes'un göç hedefi, G1 migration
              başlığı). historyQuery/reportListQuery'nin AKSİNE healthQuery
              sekmeye BAĞLI DEĞİL (Genel'in varsayılan-sekme kalıbı, üstteki
              tanım yorumu) — bu yüzden burada AYRI bir isPending/isError
              dalı yalnız kullanıcı Genel'e hiç uğramadan doğrudan Notlar'a
              geçerse anlamlı olur, aynı 4-durum ilkesiyle korunur. */}
          {saglikKilidi.kilitli ? (
            <SaglikKilitliDurum />
          ) : healthQuery.isPending ? (
            <Skeleton className="h-24 w-full" />
          ) : healthQuery.isError ? (
            <EmptyState
              title={HEALTH_METIN.hata.baslik}
              description={HEALTH_METIN.hata.aciklama}
              action={<Button onClick={() => void healthQuery.refetch()}>{HEALTH_METIN.hata.tekrarDene}</Button>}
            />
          ) : health?.specialCondition ? (
            <Card className="p-6">
              <p className="whitespace-pre-wrap text-body text-natural-text">{health.specialCondition}</p>
            </Card>
          ) : (
            <EmptyState
              title={CHILDREN_METIN.detay.notlarBos.baslik}
              description={CHILDREN_METIN.detay.notlarBos.aciklama}
            />
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={CHILDREN_METIN.silOnay.baslik}
        description={CHILDREN_METIN.silOnay.aciklama}
        confirmLabel={CHILDREN_METIN.silOnay.onayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />

      {orgId ? (
        <NakilDialog open={nakilOpen} onOpenChange={setNakilOpen} orgId={orgId} childId={child.id} />
      ) : null}

      {orgId && resmiYaziOpen ? (
        <Suspense fallback={null}>
          <ResmiYaziModal
            open={resmiYaziOpen}
            onOpenChange={setResmiYaziOpen}
            orgId={orgId}
            childId={child.id}
            defaultType="ogrenci_kayit"
          />
        </Suspense>
      ) : null}

      {kayitFormu && child ? (
        <Suspense fallback={null}>
          <KayitFormuModal
            open
            onOpenChange={(o) => {
              if (!o) setKayitFormu(null);
            }}
            orgId={orgId as string}
            childId={child.id}
            cocukAdi={fullName}
            baslangicTuru={kayitFormu}
            kampusEtiketi={kampusCiktiEtiketi(locations, activeLocationId)}
          />
        </Suspense>
      ) : null}
    </PageContainer>
  );
}

// G93-F Görev C-2 — "Aidat" sekmesinin "Açık Faturalar" tablosunun masaüstü
// (`<768px` kanca false) satırı, `VeriTablosu`nun `children` prop'una geçer.
// İçerik AYNEN (dört hücre: vade/tutar+kalemler/kalan/durum) — yalnız kök
// `<table>` artık `VeriTablosu`nun KENDİSİ, bu bileşen yalnız `<tr>` üretir.
function AcikFaturaSatiri({ invoice }: { invoice: InvoiceRow }) {
  return (
    <tr className="border-b border-natural-border-subtle last:border-0">
      <td className="h-11 px-4 text-body text-natural-text">{formatTarih(invoice.dueDate)}</td>
      <td className="px-4 py-2 text-body text-natural-text">
        {formatTutar(invoice.amount)}
        {invoice.kalemler ? <InvoiceKalemler kalemler={invoice.kalemler} className="mt-1" /> : null}
      </td>
      <td className="h-11 px-4 text-body text-natural-text">{formatTutar(invoiceKalan(invoice))}</td>
      <td className="h-11 px-4">
        <FeeStatusBadge status={invoice.status} />
      </td>
    </tr>
  );
}

// AcikFaturaSatiri'nin mobil kart karşılığı (`useKartGorunumu` true iken
// `VeriTablosu` bunu render eder) — AYNI dört bilgi (vade karti başlığı,
// tutar+kalemler/kalan alan olarak, durum rozet olarak); satır eylemi YOK
// (bu route'ta zaten masaüstü satırının da bir eylemi yok — salt-okunur
// görünüm, tahsilat/iptal/kalem-düzenleme yalnız /fees ekranında).
function AcikFaturaKarti({ invoice }: { invoice: InvoiceRow }) {
  return (
    <VeriKarti
      baslik={formatTarih(invoice.dueDate)}
      rozet={<FeeStatusBadge status={invoice.status} />}
      alanlar={[
        {
          etiket: FEES_METIN.faturalar.kolonlar.tutar,
          deger: (
            <>
              {formatTutar(invoice.amount)}
              {invoice.kalemler ? <InvoiceKalemler kalemler={invoice.kalemler} className="mt-1" /> : null}
            </>
          ),
        },
        { etiket: FEES_METIN.faturalar.kolonlar.kalan, deger: formatTutar(invoiceKalan(invoice)) },
      ]}
    />
  );
}

// G30 Faz 4b BÖLÜM A2 (kullanıcı onaylı, kaynak 965b604 — G30 öncesi) —
// değer satırı ÖNCEDEN `<p>` idi; alerji/hastalık dalı (yukarıda) bir
// `<div>` geçiyor, bu da `<p>` içinde `<div>` HTML iç içeliği ihlaline
// (validateDOMNesting hidrasyon hatası) yol açıyordu. En dar düzeltme:
// değer satırı `<p>` → `<div>` (sınıflar AYNEN); etiket satırı `<p>` KALIR
// (etiket her zaman düz metin, iç içelik riski yok). Görünüm birebir aynı
// (`<p>`/`<div>` ikisi de block-level, aynı text-body font-semibold
// sınıflarıyla render).
function BilgiSatiri({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-caption text-natural-text-muted">{label}</p>
      <div className="text-body font-semibold text-natural-text">{value}</div>
    </div>
  );
}

// ISO → "HH:mm" — attendance-detail-sheet.tsx/history.tsx'teki AYNI kalıp
// (dosya-yerel, export edilmiyor — kopyalanamaz): `new Date(iso)` MUTLAK anı
// tutar, date-fns `format` yerel saat dilimini okur. Boş/null değerde
// em-dash yer tutucu ('—'). Çağıran yalnız `row.status === 'late'` iken
// kullanır ("geç ise geliş saati" — task-7-brief AYNEN).
function formatSaat(iso: string | null): string {
  return iso ? format(new Date(iso), 'HH:mm') : '—';
}

// İnceleme düzeltmesi (Important) — Birincil Veli/Teslim Alabilir/Acil Durum
// Kişisi birer KİMLİK/atama etiketidir, DURUM değil (§9.4 kategori-kimlik
// ilkesi) — semantic `Badge` (tone) KULLANILMAZ. Ortak
// accent-pill deseni (ortak sınıflar + app.css @theme "Kategori (accent)"
// bloğundaki token çiftleri) burada EKRAN-YEREL olarak tekrarlanır — yeni
// bir ui/ komponenti AÇILMAZ (YAGNI, kontrolör kararı: tek tüketici).
const VELI_ROZET_SINIFLARI = {
  birincil: 'bg-natural-accent/10 text-natural-accent',
  teslimAlabilir: 'bg-accent-purple-bg text-accent-purple',
  acilKisi: 'bg-accent-orange-bg text-accent-orange',
  // G22 Faz 5 — "Yasal Temsilci" (isLegalRepresentative). `birincil`den
  // KASITLI FARKLI ton (natural-accent yerine accent-blue): ikisi bağımsız
  // bayraklardır (bir veli birincil OLMADAN da yasal temsilci olabilir,
  // ör. vasi) — aynı tonu paylaşsalar kart üzerinde AYIRT EDİLEMEZLERDİ.
  yasalTemsilci: 'bg-accent-blue-bg text-accent-blue',
} as const;

function VeliRozet({ tone, children }: { tone: keyof typeof VELI_ROZET_SINIFLARI; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
        VELI_ROZET_SINIFLARI[tone],
      )}
    >
      {children}
    </span>
  );
}

// G22 Faz 5 (task-5-brief §3) — vasi bağının mahkeme kararı bloğu: "Mahkeme
// kararı eksik" rozeti (Badge danger — bu bir DURUM, §9.4 kimlik/durum
// ayrımının DİĞER yarısı) + tarih/no/mahkeme bilgi satırları (yalnız veri
// geldiyse) + VasiBelgeWidget (yükle/görüntüle/sil). Ekran-yerel bileşen
// (dosya başındaki import yorumu).
function VasiMahkemeBolumu({
  orgId,
  childId,
  guardian,
}: {
  orgId: string;
  childId: string;
  guardian: ChildGuardianDetail;
}) {
  const queryClient = useQueryClient();
  const { alanlar } = CHILDREN_METIN.veliler;
  const courtOrder = guardian.courtOrder;
  const belgeEksik = !courtOrder?.documentPath;

  return (
    <div className="flex flex-col gap-3 border-t border-natural-border-subtle pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {belgeEksik ? <Badge tone="danger">{CHILDREN_METIN.veliler.mahkemeKarariEksik}</Badge> : null}
      </div>
      {courtOrder ? (
        <dl className="grid grid-cols-1 gap-3 text-body sm:grid-cols-3">
          <div>
            <dt className="text-caption text-natural-text-muted">{alanlar.courtDecisionDate.etiket}</dt>
            <dd className="text-natural-text">{formatTarih(courtOrder.courtDecisionDate)}</dd>
          </div>
          <div>
            <dt className="text-caption text-natural-text-muted">{alanlar.courtDecisionNo.etiket}</dt>
            <dd className="text-natural-text">{courtOrder.courtDecisionNo}</dd>
          </div>
          <div>
            <dt className="text-caption text-natural-text-muted">{alanlar.courtName.etiket}</dt>
            <dd className="text-natural-text">{courtOrder.courtName}</dd>
          </div>
        </dl>
      ) : null}
      <VasiBelgeWidget
        orgId={orgId}
        childGuardianId={guardian.childGuardianId}
        documentPath={courtOrder?.documentPath ?? null}
        onChanged={() => void queryClient.invalidateQueries({ queryKey: childrenKeys.detail(orgId, childId) })}
      />
    </div>
  );
}

// Dalga 3 Görev 3 — alerji/hastalık isimleri de VeliRozet İLE AYNI gerekçeyle
// (§9.4 kategori-kimlik ilkesi) accent-pill'dir, semantic Badge DEĞİL. Ayrı
// tonlar (sky/amber) VELI_ROZET_SINIFLARI'nın (purple/orange) AYNI sayfada
// karışmaması için seçildi — app.css'teki 5 accent tonundan ikisi daha.
const SAGLIK_ROZET_SINIFLARI = {
  alerji: 'bg-accent-sky-bg text-accent-sky',
  hastalik: 'bg-accent-amber-bg text-accent-amber',
} as const;

function SaglikRozet({ tone, children }: { tone: keyof typeof SAGLIK_ROZET_SINIFLARI; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
        SAGLIK_ROZET_SINIFLARI[tone],
      )}
    >
      {children}
    </span>
  );
}

// @shared/children ChildFormInput['gender'] birliğiyle AYNI üç değer
// (form.tsx'teki GENDERS sabitiyle aynı gerekçe: @shared/children bunu
// export etmiyor) — ChildDetail.gender DB'den ham `string | null` geldiği
// için (bkz. features/children/api.ts) burada savunmacı bir Record ile
// eşlenir, tanınmayan/boş değerde '—' gösterilir.
const CINSIYET_ETIKETLERI: Record<string, string> = {
  female: CHILDREN_METIN.form.cinsiyetSecenekleri.female,
  male: CHILDREN_METIN.form.cinsiyetSecenekleri.male,
  unspecified: CHILDREN_METIN.form.cinsiyetSecenekleri.unspecified,
};

function cinsiyetEtiketi(gender: string | null): string {
  if (!gender) return '—';
  return CINSIYET_ETIKETLERI[gender] ?? '—';
}

// Görev 5 (G24 Faz 5) — "Devamsızlık Uyarıları" bölümü. `VasiMahkemeBolumu`
// İLE AYNI "ekran-yerel, kendi query'sini kuran" kalıp. Aksiyon TAŞIMAZ
// (onay/iptal yalnız /attendance/alerts'in işi — kart §3.8 AYNEN).
function DevamsizlikUyarilariBolumu({ orgId, childId }: { orgId: string; childId: string }) {
  const K = ATTENDANCE_ALERT_METIN.cocukDetay;

  const sayimQuery = useQuery({
    queryKey: attendanceAlertKeys.sayim(childId),
    queryFn: () => fetchDevamsizlikSayisi(childId),
  });
  const gecmisQuery = useQuery({
    queryKey: attendanceAlertKeys.child(orgId, childId),
    queryFn: () => fetchChildAlerts(orgId, childId),
  });

  const yukleniyor = sayimQuery.isPending || gecmisQuery.isPending;
  const hata = sayimQuery.isError || gecmisQuery.isError;
  const gecmis = gecmisQuery.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display font-bold">{K.baslik}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {yukleniyor ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : hata ? (
          <EmptyState
            title={K.hata.baslik}
            description={K.hata.aciklama}
            action={
              <Button
                onClick={() => {
                  void sayimQuery.refetch();
                  void gecmisQuery.refetch();
                }}
              >
                {K.hata.tekrarDene}
              </Button>
            }
          />
        ) : (
          <>
            <p className="text-body text-natural-text">
              <span className="font-semibold">{sayimQuery.data}</span>{' '}
              <span className="text-natural-text-secondary">{K.toplamDevamsizGunEtiketi}</span>
            </p>
            <div>
              <p className="mb-2 text-caption font-semibold text-natural-text-muted">
                {K.gecmisBaslik}
              </p>
              {gecmis.length === 0 ? (
                <EmptyState title={K.bos.baslik} description={K.bos.aciklama} />
              ) : (
                <ul className="flex flex-col gap-2">
                  {gecmis.map((alert) => (
                    <li
                      key={alert.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-natural-border-subtle p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={ALERT_DURUM_TONE[alert.durum]}>
                          {ATTENDANCE_ALERT_METIN.durumEtiketleri[alert.durum]}
                        </Badge>
                        <span className="text-caption text-natural-text-secondary">
                          {ATTENDANCE_ALERT_METIN.kanalEtiketleri[alert.kanal]}
                        </span>
                        <span className="text-caption text-natural-text-muted">{formatUyariTarihi(alert.tetiklenmeTarihi)}</span>
                      </div>
                      {alert.durum === 'hata' ? (
                        <span className="text-caption text-semantic-danger">{mapAlertHataMesaji(alert.hataMesaji)}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
