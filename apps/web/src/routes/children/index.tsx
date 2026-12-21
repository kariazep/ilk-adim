import { useEffect, useState } from 'react';
import { useInfiniteQuery, useQuery, keepPreviousData } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { Printer } from 'lucide-react';
import { CHILD_STATUSES, type ChildStatus } from '@shared/children';
import { maskeleTelefon } from '@shared/mask';
import { PageContainer } from '../../components/layout/page-container';
import { basHarfler } from '../../components/layout/topbar';
import { Avatar } from '../../components/ui/avatar';
import { Badge } from '../../components/ui/badge';
import { VeriTablosu, VeriKarti } from '../../components/ui/veri-tablosu';
import { ClassBadge } from '../../components/ui/class-badge';
import { ConsentBadge } from '../../components/ui/consent-badge';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { toast } from '../../components/ui/toast';
import { MaskeliDeger } from '../../components/ui/maskeli-deger';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../components/ui/messages';
import { logPiiView } from '../../features/privacy/reveal-api';
import { MASKELEME_METIN } from '../../features/privacy/reveal-messages';
import {
  childrenKeys,
  fetchChildrenPage,
  fetchEmergencyContactsList,
  childAge,
  type ChildCursor,
  type ChildListFilters,
  type ChildRow,
  type EmergencyContactChildRow,
} from '../../features/children/api';
import { CHILDREN_METIN, CHILD_STATUS_TONE, formatYas } from '../../features/children/messages';
import { ogrenciTanimiOlustur } from '../../features/children/disa-aktarim';
import { classKeys, fetchClasses } from '../../features/classes/api';
// G20 Faz 5A — kampüs kimlik pill'i (Faz 4C'te classes/index.tsx'te yazıldı,
// yeni bir ui/ bileşeni AÇILMADI — kart açık gereği).
import { KampusRozeti } from '../classes';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari, kampusKolonuGorunur, kampusCiktiEtiketi } from '../../features/locations/filter';
import { belgeAdiylaYazdir } from '../../lib/print';
import { YazdirmaAnteti } from '../../components/ui/yazdirma-anteti';

// routes/children/index.tsx — Görev 5: /children. Üç durum (§10.3):
// yükleniyor (iskelet) / hata (+ Tekrar dene) / liste (filtre şeridi + tablo + "Daha
// Fazla Yükle"). `placeholderData: keepPreviousData` — filtre değişimi YENİ
// bir queryKey açar (§10.2 sözleşmesi), ama önceki sonuç ekranda kalır
// (isPending TEKRAR true OLMAZ) — filtre şeridi/tablo iskeleti filtre
// değişiminde KAYBOLMAZ, yalnız ilk yüklemede iskelet görünür.
//
// G109 K-G109-12 — liste dalının boş durumu İKİYE ayrılır: kayıt hiç yoksa "Henüz
// öğrenci kaydı yok" (+ Öğrenci Ekle); arama/sınıf/durum süzgeci etkinken sonuç
// boşsa "Aramaya uyan öğrenci yok" (+ Süzgeci temizle).
//
// Y4-9b — muhasebe rolünün dar listesi (G03 Görev 12 Adım 4) rol kapısıyla
// birlikte kalktı.
const TUMU = '__tumu__';
const ARAMA_GECIKME_MS = 300;

export default function ChildrenPage() {
  const { organization } = useOrganization();
  const navigate = useNavigate();
  const { locations, activeLocationId } = useLocations();

  const orgId = organization?.organizationId;

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [classId, setClassId] = useState<string | null>(null);
  const [status, setStatus] = useState<ChildStatus | null>(null);
  // G22 Faz 5 fix turu 1 (Opus incelemesi IMPORTANT 3) — "Acil Durum
  // Listesi" artık EAGER değil: saglik-tablosu.tsx'teki `printChildId` effect'i kalıbı AYNEN
  // (tıklama state'i tetikler → sorgu İSTEĞE BAĞLI enabled olur → effect
  // veri gelince yazdırır → state sıfırlanır, print-only alan UNMOUNT
  // olur). Bu hem gereksiz sorgu MALİYETİNİ (her /children ziyaretinde tam-
  // liste sorgusu) hem "Ctrl+P sürprizini" (print-only alan ÖNCEDEN her
  // zaman mount'luydu — kullanıcı düz Ctrl+P yaparsa normal sayfa yerine
  // acil listesi çıkardı) çözer.
  const [acilYazdirTetiklendi, setAcilYazdirTetiklendi] = useState(false);

  // Debounce — testte fake timer YOK (brief), findBy ile beklenir.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), ARAMA_GECIKME_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const filters: ChildListFilters = { search, classId, status };
  // G109 K-G109-12 — süzgeç etkin mi? `search` 300 ms gecikmeli değerdir: ekrandaki sonucu üreten
  // sorguyla AYNIDIR (yazılıp henüz sorguya girmemiş `searchInput` sayılmaz). Kampüs seçimi süzgeç SAYILMAZ.
  const suzgecAktif = search !== '' || classId !== null || status !== null;
  // Düz işlev (hook değil): `setSearch('')` 300 ms gecikmeyi beklemeden sorguyu süzgeçsiz anahtara döndürür.
  function suzgeciTemizle() {
    setSearchInput('');
    setSearch('');
    setClassId(null);
    setStatus(null);
  }

  const classesQuery = useQuery({
    queryKey: classKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchClasses(orgId as string),
    enabled: Boolean(orgId),
  });

  const query = useInfiniteQuery({
    queryKey: childrenKeys.list(orgId ?? 'yok', filters, kampusAnahtari(activeLocationId)),
    queryFn: ({ pageParam }) =>
      fetchChildrenPage(orgId as string, filters, pageParam, kampusFiltresi(activeLocationId)),
    initialPageParam: null as ChildCursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: Boolean(orgId),
    placeholderData: keepPreviousData,
  });

  // G22 Faz 5 fix turu 1 — "Acil Durum Listesi" yazdırma aracı, MEVCUT araç
  // çubuğuna (filters) VE kampüs seçimine DUYARLI; yalnız `acilYazdirTetiklendi`
  // true İKEN (tıklamayla) çalışır — eager DEĞİL.
  const emergencyListQuery = useQuery({
    queryKey: childrenKeys.emergencyList(orgId ?? 'yok', filters, kampusAnahtari(activeLocationId)),
    queryFn: () => fetchEmergencyContactsList(orgId as string, filters, kampusFiltresi(activeLocationId)),
    enabled: acilYazdirTetiklendi && Boolean(orgId),
  });
  const emergencyRows = emergencyListQuery.data ?? [];

  // saglik-tablosu.tsx'teki `printChildId` effect'i İLE AYNI kalıp — sorgu SONUÇLANINCA (pending
  // artık false) TEK SEFER tepki verir: hata → toast (G109: menü hiç kilitlenmez,
  // "tekrar dene" yolu aynı menü öğesini yeniden seçmektir) / boş (kuramsal —
  // `rows.length>0` zaten eylemin etkin olma koşulu, ama savunmacı) →
  // sessizce vazgeç / dolu → yazdır. Her durumda tetik state'i sıfırlanır ki
  // print-only alan (aşağıda) UNMOUNT olsun.
  //
  // G22 Faz 5 fix turu 2 (bulgu 2) — ÖNCEDEN yalnız `isPending` beklenirdi;
  // BİR KEZ başarısız olmuş sorguda `status` 'error' KALIR ('pending'e
  // DÖNMEZ), yani ikinci tıklamada YENİ istek uçarken bile `isPending` hep
  // false, `isError` ise ESKİ (durgun/stale) true DEĞERİYLE hemen okunurdu
  // — effect YENİ isteği hiç beklemeden eski hatayı tekrar toast'lar ve
  // tetiği sıfırlardı (kurtarma için İKİ ekstra tıklama gerekiyordu).
  // `isFetching` eklenmesi TEK BAŞINA yeterli değil (React'in kendi
  // `enabled` geçişini fark edip isteği başlatması bir ANLIK sonraki
  // effect turuna ERTELENEBİLİR) — bu yüzden `onClick` artık `refetch()`u
  // AÇIKÇA ve SENKRON çağırır (aşağıda), ki dispatch bu effect'in gördüğü
  // AYNI render'da ZATEN 'fetching' olsun.
  useEffect(() => {
    if (!acilYazdirTetiklendi || emergencyListQuery.isPending || emergencyListQuery.isFetching) return;
    if (emergencyListQuery.isError) {
      toast.error(CHILDREN_METIN.liste.acilListesi.hataMesaji);
      setAcilYazdirTetiklendi(false);
      return;
    }
    if (emergencyRows.length > 0) {
      belgeAdiylaYazdir(CHILDREN_METIN.liste.acilListesi.baslik);
    }
    setAcilYazdirTetiklendi(false);
    // emergencyRows.length yeterli bağımlılık — emergencyRows her render'da
    // yeniden hesaplanan bir dizi, referansla İZLENMEZ (saglik-tablosu.
    // tsx'teki AYNI "printRow için ayrı dep gerekmez" gerekçesi; bu repo
    // react-hooks eslint eklentisini KULLANMIYOR, bağımlılık listesi elle
    // seçildi).
  }, [
    acilYazdirTetiklendi,
    emergencyListQuery.isPending,
    emergencyListQuery.isFetching,
    emergencyListQuery.isError,
    emergencyRows.length,
  ]);

  // G22 Faz 5 fix turu 2 (bulgu 2) — tetikleyici tıklama artık `refetch()`u
  // SENKRON olarak KENDİSİ çağırır (yalnız `enabled`i true'ya çevirip
  // React Query'nin KENDİ effect'inin isteği başlatmasını BEKLEMEZ). Aynı
  // olay-işleyicisi içinde senkron çağrıldığından React 18 toplu-işleme
  // (batching) sayesinde `acilYazdirTetiklendi` VE sorgunun 'fetching'
  // durumu AYNI sonraki render'da birlikte görünür — yukarıdaki effect'in
  // `isFetching` denetimi bu YÜZDEN güvenilir. `enabled` KOŞULU (aşağıda)
  // hâlâ ilk-tıklamadan önceki eager sorguyu ENGELLER; ilk tıklamada bu
  // çağrı `enabled`in true olmasıyla ÇAKIŞIR ama React Query aynı queryKey
  // için eşzamanlı isteği TEKİLLEŞTİRİR (zararsız).
  const acilListesiTikla = () => {
    setAcilYazdirTetiklendi(true);
    void emergencyListQuery.refetch();
  };

  if (query.isPending) {
    return (
      <PageContainer title={CHILDREN_METIN.liste.baslik}>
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
      <PageContainer title={CHILDREN_METIN.liste.baslik}>
        <EmptyState
          title={CHILDREN_METIN.hata.baslik}
          description={CHILDREN_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{CHILDREN_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  const rows = query.data.pages.flatMap((page) => page.rows);
  const classes = classesQuery.data ?? [];
  const kampusGorunur = kampusKolonuGorunur(locations, activeLocationId);
  const kampusAdi = new Map(locations.map((l) => [l.id, l.name] as const));

  // G22 Faz 5 fix turu 1 (Opus incelemesi MINOR 4) — eylemin disabled durumu
  // yalnız zaten-yüklü ana listeye bakar (rows.length===0) — sorgu
  // pending/error DURUMUNU HİÇ karıştırmaz (o durumlar effect'te AYRI AYRI
  // ele alınıyor: hata → toast, boş → sessiz vazgeç).
  // G109 — eylem artık "Dışa aktar" menüsünün ek öğesidir: liste boşken menü tetiği kapalıdır
  // ve nedenini tetiğin `title`'ı söyler (UI_METIN.disaAktar.bos); eskiden eylemin yanında
  // duran görünür açıklama metni kalktı.
  const acilListesiPasif = rows.length === 0;
  const orgAdi = organization?.organization.name ?? '';
  const kampusEtiketi = kampusCiktiEtiketi(locations, activeLocationId);
  // G109 — Excel / CSV / PDF tanımı DÜZ nesnedir (useMemo yok: hook'lar erken dönüşlerden önce
  // çağrılır, tanım yalnız hazır dalda kurulur; menü tanımı tıklama anında okur). Satırlar
  // tembel çekilir: süzgeçlere ve kampüse uyan TÜM öğrenciler, yalnız yüklü sayfalar değil.
  const disaAktarimTanimi = ogrenciTanimiOlustur({
    orgId: orgId as string,
    okulAdi: orgAdi,
    logoUrl: organization?.organization.logoUrl ?? null,
    filters,
    locationId: kampusFiltresi(activeLocationId),
    kampusEtiketi,
    kampusGorunur,
    kampusAdi: (id) => (id ? (kampusAdi.get(id) ?? '') : ''),
    sinifAdi: (id) => (id ? (classes.find((sinif) => sinif.id === id)?.name ?? null) : null),
  });

  return (
    <>
      <PageContainer
        // G22 Faz 5 fix turu 1 (Opus incelemesi IMPORTANT 3) — print:hidden
        // KOŞULLU: yalnız `acilYazdirTetiklendi` İKEN (acil listesi yazdırma
        // akışı sürerken) normal sayfa içeriği gizlenir. Düz Ctrl+P (buton
        // TIKLANMADAN) normal sayfayı yazdırır — "Ctrl+P sürprizi" ÖNCEDEN
        // print-only alanın HER ZAMAN mount'lu olmasından kaynaklanıyordu.
        className={acilYazdirTetiklendi ? 'print:hidden' : undefined}
        title={CHILDREN_METIN.liste.baslik}
        description={CHILDREN_METIN.liste.aciklama}
        actions={
          <>
            {/* G64 — liste BOŞKEN de görünür (rows.length koşulu YOK): boş
                okulun ilk işi Excel'den toplu içe aktarma olabilir. */}
            <Button variant="secondary" onClick={() => navigate('/children/import')}>
              {CHILDREN_METIN.iceAktar.dugme}
            </Button>
            {/* G109 — "Dışa aktar" menüsü (Excel / CSV / PDF raporu) ve ekranın kendi eylemi
                "Acil Durum Listesi (yazdır)" (eski başlık düğmesinin yerini aldı). Liste boşken
                ya da yüklenirken tetik kapalıdır; nedenini tetiğin `title`'ı söyler. Sıra:
                İçe aktar · Dışa aktar · Öğrenci Ekle (menü, primary eylemin hemen solunda). */}
            <DisaAktarMenusu
              tanim={disaAktarimTanimi}
              disabled={rows.length === 0 || query.isPending}
              disabledNedeni={query.isPending ? UI_METIN.disaAktar.yukleniyor : UI_METIN.disaAktar.bos}
              ekOgeler={[
                {
                  id: 'acil-liste',
                  etiket: CHILDREN_METIN.liste.acilListesi.buton,
                  ikon: <Printer size={14} aria-hidden />,
                  onSelect: acilListesiTikla,
                  disabled: acilListesiPasif,
                },
              ]}
            />
            {/* Kayıt hiç yokken (süzgeçsiz boş liste) AYNI eylem EmptyState'in kendi
                "Öğrenci Ekle" eyleminde gösterilir (CHILDREN_METIN.liste.yeniCocuk/bos.eylem
                BİREBİR AYNI metin). Süzgeçli boş durumda EmptyState "Süzgeci temizle" taşır
                (K-G109-12) ve bu düğme başlıkta görünür kalır; iki özdeş isimli buton yine
                AYNI ANDA render edilmez. */}
            {rows.length > 0 || suzgecAktif ? (
              <Button onClick={() => navigate('/children/new')}>{CHILDREN_METIN.liste.yeniCocuk}</Button>
            ) : null}
          </>
        }
      >
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end" data-print-hidden>
        <div className="flex flex-col gap-1">
          <Label htmlFor="cocuklar-arama">{CHILDREN_METIN.liste.filtre.arama}</Label>
          <Input
            id="cocuklar-arama"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="w-full sm:w-64"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="cocuklar-sinif-filtre">{CHILDREN_METIN.liste.filtre.sinif}</Label>
          <Select value={classId ?? TUMU} onValueChange={(value) => setClassId(value === TUMU ? null : value)}>
            <SelectTrigger
              id="cocuklar-sinif-filtre"
              aria-label={CHILDREN_METIN.liste.filtre.sinif}
              className="w-full sm:w-48"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TUMU}>{CHILDREN_METIN.liste.filtre.sinifTumu}</SelectItem>
              {classes.map((sinif) => (
                <SelectItem key={sinif.id} value={sinif.id}>
                  {sinif.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="cocuklar-durum-filtre">{CHILDREN_METIN.liste.filtre.durum}</Label>
          <Select
            value={status ?? TUMU}
            onValueChange={(value) => setStatus(value === TUMU ? null : (value as ChildStatus))}
          >
            <SelectTrigger
              id="cocuklar-durum-filtre"
              aria-label={CHILDREN_METIN.liste.filtre.durum}
              className="w-full sm:w-48"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TUMU}>{CHILDREN_METIN.liste.filtre.durumTumu}</SelectItem>
              {CHILD_STATUSES.map((durum) => (
                <SelectItem key={durum} value={durum}>
                  {CHILDREN_METIN.durum[durum]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {rows.length === 0 ? (
        suzgecAktif ? (
          <EmptyState
            title={CHILDREN_METIN.liste.bosSuzgec.baslik}
            description={CHILDREN_METIN.liste.bosSuzgec.aciklama}
            action={
              <Button variant="secondary" onClick={suzgeciTemizle}>
                {CHILDREN_METIN.liste.bosSuzgec.eylem}
              </Button>
            }
          />
        ) : (
          <EmptyState
            title={CHILDREN_METIN.liste.bos.baslik}
            description={CHILDREN_METIN.liste.bos.aciklama}
            action={<Button onClick={() => navigate('/children/new')}>{CHILDREN_METIN.liste.bos.eylem}</Button>}
          />
        )
      ) : (
        <>
          <VeriTablosu
            etiket={CHILDREN_METIN.liste.baslik}
            kolonlar={[
              CHILDREN_METIN.liste.kolonlar.foto,
              CHILDREN_METIN.liste.kolonlar.adSoyad,
              CHILDREN_METIN.liste.kolonlar.yas,
              CHILDREN_METIN.liste.kolonlar.sinif,
              CHILDREN_METIN.liste.kolonlar.birincilVeli,
              CHILDREN_METIN.liste.kolonlar.durum,
              CHILDREN_METIN.liste.kolonlar.fotoRizasi,
              ...(kampusGorunur ? [CHILDREN_METIN.liste.kolonlar.kampus] : []),
            ]}
            kartlar={rows.map((child) => (
              <ChildKart
                key={child.id}
                child={child}
                orgId={orgId as string}
                kampusGorunur={kampusGorunur}
                kampusAdi={child.locationId ? kampusAdi.get(child.locationId) : undefined}
              />
            ))}
          >
            {rows.map((child) => (
              <ChildTableRow
                key={child.id}
                child={child}
                orgId={orgId as string}
                kampusGorunur={kampusGorunur}
                kampusAdi={child.locationId ? kampusAdi.get(child.locationId) : undefined}
              />
            ))}
          </VeriTablosu>
          {query.hasNextPage ? (
            <Button
              variant="secondary"
              loading={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              {CHILDREN_METIN.liste.dahaFazlaYukle}
            </Button>
          ) : null}
        </>
      )}
      </PageContainer>

      {/* G22 Faz 5 fix turu 1 (Opus incelemesi IMPORTANT 3) — saglik-tablosu.tsx'teki
          `printRow` koşullu `data-print-area` alanı İLE AYNI "yalnız tetiklendiği ANDA mount, sonra
          unmount" kalıbı: `acilYazdirTetiklendi` YOKSA (henüz tıklanmadı
          VEYA yazdırma bitip state sıfırlandı) bu alan DOM'da HİÇ yoktur —
          düz Ctrl+P normal sayfayı yazdırır, acil listesini DEĞİL. */}
      {acilYazdirTetiklendi && emergencyRows.length > 0 ? (
        <div className="hidden print:block" data-print-area>
          <AcilDurumListesiYazdirmaAlani rows={emergencyRows} orgAdi={orgAdi} kampusEtiketi={kampusEtiketi} />
        </div>
      ) : null}
    </>
  );
}

function ChildTableRow({
  child,
  orgId,
  kampusGorunur,
  kampusAdi,
}: {
  child: ChildRow;
  orgId: string;
  kampusGorunur: boolean;
  kampusAdi: string | undefined;
}) {
  const fullName = `${child.firstName} ${child.lastName}`;

  return (
    <tr className="border-b border-natural-border-subtle last:border-b-0">
      <td className="px-4 py-3">
        <Avatar size="sm" alt={fullName} fallback={basHarfler(fullName)} />
      </td>
      <td className="px-4 py-3">
        <Link
          to={`/children/${child.id}`}
          className="text-body text-natural-text underline-offset-4 hover:underline"
        >
          {fullName}
        </Link>
      </td>
      <td className="px-4 py-3 text-body text-natural-text">{formatYas(childAge(child.birthDate))}</td>
      <td className="px-4 py-3">
        {child.className && child.classColorIndex ? (
          <ClassBadge colorIndex={child.classColorIndex} name={child.className} />
        ) : (
          <span className="text-caption text-natural-text-muted">{CHILDREN_METIN.liste.sinifYok}</span>
        )}
      </td>
      <td className="px-4 py-3">
        {child.primaryGuardian ? (
          <div className="flex flex-col">
            <span className="text-body text-natural-text">{child.primaryGuardian.fullName}</span>
            {/* G26 Bölüm 2 Görev S4 (a) — veli adı GEREKLİLİK gerekçesiyle tam
                kalır (bu listenin AMACI bir veli kaydını bulmak), ama telefon
                varsayılan MASKELİ: satır başına 1 tıkla açılan reveal
                log_pii_view'a ('pii.viewed', field='guardian_phone') iz
                bırakır — kim, hangi çocuğun velisinin telefonunu ne zaman
                gördü denetlenebilir. degerClassName S5 Ö2 öncesi görünüme
                (text-caption/muted) geri döner — bu satır bir hücre içinde
                ikincil bilgi, tabloların ana metin kolonlarıyla (text-body)
                AYNI ağırlıkta olmamalı. */}
            <MaskeliDeger
              maskeli={maskeleTelefon(child.primaryGuardian.phone)}
              tam={child.primaryGuardian.phone}
              onGoster={() => logPiiView(orgId, 'child', child.id, 'guardian_phone')}
              onHata={() => toast.error(MASKELEME_METIN.hata)}
              gosterEtiketi={MASKELEME_METIN.goster}
              gizleEtiketi={MASKELEME_METIN.gizle}
              gosterAriaLabel={MASKELEME_METIN.gosterAria(CHILDREN_METIN.veliler.alanlar.phone.etiket, child.primaryGuardian.fullName)}
              gizleAriaLabel={MASKELEME_METIN.gizleAria(CHILDREN_METIN.veliler.alanlar.phone.etiket, child.primaryGuardian.fullName)}
              degerClassName="text-caption text-natural-text-muted"
            />
          </div>
        ) : (
          <span className="text-caption text-natural-text-muted">{CHILDREN_METIN.liste.veliYok}</span>
        )}
      </td>
      <td className="px-4 py-3">
        <Badge tone={CHILD_STATUS_TONE[child.status]}>{CHILDREN_METIN.durum[child.status]}</Badge>
      </td>
      <td className="px-4 py-3">
        <ConsentBadge granted={child.photoConsent} revokedAt={null} />
      </td>
      {kampusGorunur ? (
        <td className="px-4 py-3">{kampusAdi ? <KampusRozeti>{kampusAdi}</KampusRozeti> : null}</td>
      ) : null}
    </tr>
  );
}

// G93-C Görev A3 — `ChildTableRow` İLE AYNI veriyi, AYNI bileşenlerle
// (Badge/ClassBadge/ConsentBadge/MaskeliDeger) kart görünümünde gösterir.
// `VeriTablosu` bu kartı YALNIZ `useKartGorunumu` true İKEN render eder —
// tablo satırıyla AYNI ANDA DOM'da değildir.
function ChildKart({
  child,
  orgId,
  kampusGorunur,
  kampusAdi,
}: {
  child: ChildRow;
  orgId: string;
  kampusGorunur: boolean;
  kampusAdi: string | undefined;
}) {
  const fullName = `${child.firstName} ${child.lastName}`;

  return (
    <VeriKarti
      baslik={
        <span className="flex items-center gap-2">
          <Avatar size="sm" alt={fullName} fallback={basHarfler(fullName)} />
          <Link to={`/children/${child.id}`} className="text-body text-natural-text underline-offset-4 hover:underline">
            {fullName}
          </Link>
        </span>
      }
      ariaLabel={fullName}
      rozet={<Badge tone={CHILD_STATUS_TONE[child.status]}>{CHILDREN_METIN.durum[child.status]}</Badge>}
      alanlar={[
        { etiket: CHILDREN_METIN.liste.kolonlar.yas, deger: formatYas(childAge(child.birthDate)) },
        {
          etiket: CHILDREN_METIN.liste.kolonlar.sinif,
          deger:
            child.className && child.classColorIndex ? (
              <ClassBadge colorIndex={child.classColorIndex} name={child.className} />
            ) : (
              <span className="text-caption text-natural-text-muted">{CHILDREN_METIN.liste.sinifYok}</span>
            ),
        },
        {
          etiket: CHILDREN_METIN.liste.kolonlar.birincilVeli,
          deger: child.primaryGuardian ? (
            <span className="flex flex-col">
              <span className="text-body text-natural-text">{child.primaryGuardian.fullName}</span>
              <MaskeliDeger
                maskeli={maskeleTelefon(child.primaryGuardian.phone)}
                tam={child.primaryGuardian.phone}
                onGoster={() => logPiiView(orgId, 'child', child.id, 'guardian_phone')}
                onHata={() => toast.error(MASKELEME_METIN.hata)}
                gosterEtiketi={MASKELEME_METIN.goster}
                gizleEtiketi={MASKELEME_METIN.gizle}
                gosterAriaLabel={MASKELEME_METIN.gosterAria(CHILDREN_METIN.veliler.alanlar.phone.etiket, child.primaryGuardian.fullName)}
                gizleAriaLabel={MASKELEME_METIN.gizleAria(CHILDREN_METIN.veliler.alanlar.phone.etiket, child.primaryGuardian.fullName)}
                degerClassName="text-caption text-natural-text-muted"
              />
            </span>
          ) : (
            <span className="text-caption text-natural-text-muted">{CHILDREN_METIN.liste.veliYok}</span>
          ),
        },
        { etiket: CHILDREN_METIN.liste.kolonlar.fotoRizasi, deger: <ConsentBadge granted={child.photoConsent} revokedAt={null} /> },
        ...(kampusGorunur
          ? [
              {
                etiket: CHILDREN_METIN.liste.kolonlar.kampus,
                deger: kampusAdi ? <KampusRozeti>{kampusAdi}</KampusRozeti> : null,
              },
            ]
          : []),
      ]}
    />
  );
}

// G22 Faz 5 (task-5-brief §6) — "Acil Durum Listesi" çıktısı. saglik-tablosu.
// tsx:SaglikKartiYazdir İLE AYNI print-only kart kalıbı (org adı + opsiyonel
// kampüs etiketi başlık bloğu). SAĞLIK VERİSİ (brief AYNEN) BURAYA HİÇ
// GİRMEZ — satırlar yalnız çocuk/sınıf/acil kişi adı+telefonu taşır.
// child/sınıf hücreleri `rowSpan` ile tekrar EDİLMEZ (kişi sayısı kadar
// satırda tek kez görünür) — sıralama zaten `EmergencyContactChildRow.
// contacts`ta KURULU (api.ts:sortByPriority + onaylı child_contacts sonda).
function AcilDurumListesiYazdirmaAlani({
  rows,
  orgAdi,
  kampusEtiketi,
}: {
  rows: EmergencyContactChildRow[];
  orgAdi: string;
  kampusEtiketi?: string;
}) {
  const M = CHILDREN_METIN.liste.acilListesi;
  return (
    <div className="flex flex-col gap-4 p-8">
      <YazdirmaAnteti okulAdi={orgAdi} belgeAdi={M.baslik} kampusEtiketi={kampusEtiketi} />
      <table className="w-full border-collapse text-left text-body">
        <thead>
          <tr className="border-b border-natural-border">
            <th className="p-2" scope="col">{M.kolonlar.ogrenci}</th>
            <th className="p-2" scope="col">{M.kolonlar.sinif}</th>
            <th className="p-2" scope="col">{M.kolonlar.kisi}</th>
            <th className="p-2" scope="col">{M.kolonlar.telefon}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) =>
            row.contacts.length === 0 ? (
              <tr key={row.childId} className="border-b border-natural-border">
                <td className="p-2">{row.fullName}</td>
                <td className="p-2">{row.className ?? CHILDREN_METIN.liste.sinifYok}</td>
                <td className="p-2 text-natural-text-muted" colSpan={2}>
                  {M.kisiYok}
                </td>
              </tr>
            ) : (
              row.contacts.map((contact, index) => (
                <tr key={`${row.childId}-${contact.id}`} className="border-b border-natural-border">
                  {index === 0 ? (
                    <>
                      <td className="p-2" rowSpan={row.contacts.length}>
                        {row.fullName}
                      </td>
                      <td className="p-2" rowSpan={row.contacts.length}>
                        {row.className ?? CHILDREN_METIN.liste.sinifYok}
                      </td>
                    </>
                  ) : null}
                  <td className="p-2">{contact.name}</td>
                  <td className="p-2">{contact.phone}</td>
                </tr>
              ))
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
