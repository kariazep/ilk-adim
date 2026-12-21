import { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import type { KayitFormuSlug } from '@shared/documents';
import { PageContainer } from '../../components/layout/page-container';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import {
  documentKeys,
  fetchDocumentMatrix,
  filterDocumentRows,
  type DocumentMatrixRow,
  type DocumentComplianceOzet,
  type DocumentComplianceFilter,
  type DocumentFilters,
} from '../../features/documents/api';
import { filtreleriOku, filtreleriYaz, sortDocumentRows } from '../../features/documents/filtreler';
import { DOCUMENTS_METIN } from '../../features/documents/messages';
// G28 Adım 5 Kart B · B1 — routes/fees/index.tsx İLE AYNI emsal: rota
// başka bir feature'ın messages'ını doğrudan tüketebilir; cross-feature
// yasağı features'lar ARASINDA, rota↔feature arasında DEĞİL.
import { CHILDREN_METIN } from '../../features/children/messages';
import { EvrakOzet } from '../../features/documents/components/evrak-ozet';
import { EvrakMatrisi } from '../../features/documents/components/evrak-matrisi';
// G46 Dalga E Görev E1 — toplu baskı düğmeleri statik import EDİLİR (lazy
// DEĞİL): KayitFormuModal'ın aksine bu düğmeler her açılışta GÖRÜNÜR, form
// bileşenleri zaten bundle'da (yalnız modal lazy kalır).
import { TopluKayitFormuDugmeleri } from '../../features/registration-forms/components/toplu-baski';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari, kampusCiktiEtiketi } from '../../features/locations/filter';

const BOS_OZET: DocumentComplianceOzet = { toplam: 0, eksiksiz: 0, eksik: 0, geciken: 0, oran: 1 };

// G46 Dalga D — detail.tsx'teki AYNI lazy kalıp: yalnız `kayitFormu` state'i
// dolu iken import() tetiklenir; bu rota kayıt formu API'sini DOĞRUDAN
// import ETMEZ (@shared/documents `KayitFormuSlug` yeterli).
const KayitFormuModal = lazy(() =>
  import('../../features/registration-forms/components/kayit-formu-modal').then((m) => ({ default: m.KayitFormuModal })),
);

// G45 Faz 2 Görev 5 Düzeltme turu 1 (Important #1) — routes/lottery/
// applications.tsx'teki `ARAMA_GECIKME_MS` İLE AYNI gecikme sabiti.
const ARAMA_GECIKME_MS = 300;

// routes/documents/index.tsx — G45 E13 (Görev 10), kontrolörün R2 ruling'i
// gereği DOĞRUDAN yeni RPC sözleşmesine uyarlandı (geçici adaptör YOK, spec
// §6.1'in istediği gibi veri kaynağı RPC'ye taşındı). Veri kaynağı artık
// fetchChildDocuments (children+child_documents istemci-birleşimi) DEĞİL,
// fetchDocumentMatrix (get_document_compliance RPC'si + hafif bir veli-
// iletişim tamamlayıcı sorgusu, bkz. features/documents/api.ts başlık
// yorumu). Üç durum (§10.3) AYNEN korunur; Faz 2'nin işi (görsel yeniden
// tasarım, dört-durumlu hücre, katalog kolonları) BU TURDA YAPILMADI.
export default function DocumentsPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();

  const orgId = organization?.organizationId;
  const orgAdi = organization?.organization.name ?? '';

  const query = useQuery({
    queryKey: documentKeys.matrix(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchDocumentMatrix(orgId as string, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });

  // G19 Görev 9 (B5) kalıbı AYNEN korunur: filtre state'i BURADA (rotada)
  // yaşar ki `filterDocumentRows` TEK yerde çağrılsın ve EvrakOzet'in
  // yazdırma/kopyalama çıktısı AYNI filtrelenmiş sonucu görsün. Hook sırası
  // SABİT: bu state/useMemo'lar erken-dönüş dallarından ÖNCE, koşulsuz
  // çağrılır — `query.data` henüz yokken boş dizi/varsayılan özet kullanılır.
  //
  // G45 Faz 2 Görev 5 — filtre state'i `useState` üçlüsünden `useSearchParams`'a
  // taşındı (emsal: routes/lottery/applications.tsx'teki "yeni ekran" kuralı yorumu): zil ve dashboard
  // artık `?durum=eksik` gibi bir adresle bu ekrana derin bağlanabilir.
  // `filtreleriOku`/`filtreleriYaz` (features/documents/filtreler.ts)
  // varsayılan değerleri URL'e YAZMAZ — adres çubuğu temiz kalır. K-G45-9
  // (kullanıcı kararı 2026-09-04) — kaybolan "Grup" (sabah/öğle) filtresinin
  // YERİNE sınıf filtresi (`classId`) geldi; get_document_compliance dönüşü
  // hâlâ `shift` TAŞIMAZ, `sinif`/`classId` zaten satırda mevcuttu.
  const rows: DocumentMatrixRow[] = useMemo(() => query.data?.satirlar ?? [], [query.data]);
  const ozet: DocumentComplianceOzet = query.data?.ozet ?? BOS_OZET;

  const [searchParams, setSearchParams] = useSearchParams();
  const filters: DocumentFilters = useMemo(() => filtreleriOku(searchParams), [searchParams]);
  const setFilters = useCallback(
    (sonraki: DocumentFilters) => setSearchParams(filtreleriYaz(sonraki), { replace: true }),
    [setSearchParams],
  );

  // G45 Faz 2 Görev 5 Düzeltme turu 1 (Important #1) — serbest metin arama
  // artık URL'e (ve dolayısıyla kontrollü Input'un `value`'suna) HER TUŞ
  // VURUŞUNDA yazılmıyor. Emsal: routes/lottery/applications.tsx'teki `searchInput` + `lastPushedAramaRef`
  // (yerel tampon + debounce + "en son PROGRAMATİK yazılan değer" ref'i).
  // Önceki hâlde Input `filters.search`e (URL'den, `filtreleriYaz`in
  // `.trim()`lediği) DOĞRUDAN bağlıydı: kullanıcı kelimeler arasına boşluk
  // yazdığı anda trim'li değer URL'e yazılıyor, kontrollü input'un DOM değeri
  // bir sonraki render'da trim'li hâle "geri dönüyordu" — yazılan boşluk
  // ANINDA siliniyordu. Bu ekranda arama SUNUCUYA gitmez (filterDocumentRows
  // istemci-içi) — bu yüzden `searchInput` hem Input'un GÖRÜNEN değerini HEM
  // DE (debounce'suz, ANINDA) filtrelemeyi besler; yalnız URL YAZIMI
  // debounce'lanır (adres çubuğu her tuşta kirlenmesin).
  const [searchInput, setSearchInput] = useState(filters.search);
  const lastPushedSearchRef = useRef(filters.search);
  // G46 Dalga D — "Formu hazırla" (EK-1/ÖBF/Sözleşme); dolu değer = modal
  // AÇIK + hangi çocuk/tür ile başlıyor.
  const [kayitFormu, setKayitFormu] = useState<{ childId: string; docType: KayitFormuSlug } | null>(null);

  // G45 Faz 2 Görev 5 Düzeltme turu 2 (Important) — TEK yardımcı: hem ref'e
  // HEM URL'e AYNI (kırpılmış) değer yazılır. Önceki hâlde debounce efekti
  // (aşağıda) `trimmed`i doğru yazıyordu ama Select değişikliğinin çağırdığı
  // ayrı bir yol (`onSelectFiltersChange`) `next.search`i HAM (trim'siz)
  // yazıyordu — `filtreleriYaz` (filtreler.ts) URL'e yine KIRPILMIŞ değeri
  // yazdığından ref/URL ayrışıyordu. Sonraki render'da dış-değişiklik senkron
  // efekti bu sahte farkı "dışarıdan gelen değişiklik" sanıp henüz
  // debounce'lanmamış (boşluklu) `searchInput`'u sessizce kırpılmış hâline
  // geri döndürüyordu — Important #1'in semptomu arama+Select eşzamanlı
  // kullanıldığında YENİDEN üretiliyordu. Çözüm: iki ayrı yerde `trim()`
  // ÇAĞRILMAZ, ikisi de bu TEK fonksiyondan geçer (KK6 dersi — kopyalanan
  // ifade er geç ayrışır).
  const pushFilters = useCallback(
    (next: DocumentFilters) => {
      const trimmed: DocumentFilters = { ...next, search: next.search.trim() };
      lastPushedSearchRef.current = trimmed.search;
      setFilters(trimmed);
    },
    [setFilters],
  );

  // Dış değişiklik senkronu (lottery/applications.tsx'teki F3 İLE AYNI):
  // tarayıcı geri/ileri ile `filters.search` bu bileşenin kendi yazmadığı bir
  // değere değişirse `searchInput` (görünen metin) onunla senkronlanır.
  useEffect(() => {
    if (filters.search !== lastPushedSearchRef.current) {
      lastPushedSearchRef.current = filters.search;
      setSearchInput(filters.search);
    }
  }, [filters.search]);

  // Debounce: 300ms sonra URL'e yazılır (lottery/applications.tsx İLE AYNI
  // gecikme) — `pushFilters` ÜZERİNDEN (yukarıdaki tek-kaynak gerekçesi).
  // Düzeltme turu 1 (G62 Dalga C, kontrolör bulgusu) — `filters`/`pushFilters`
  // DOĞRUDAN bağımlılığa eklenmez: bu, zamanlayıcıyı yalnız `searchInput`
  // değiştiğinde DEĞİL, URL'deki HERHANGİ bir filtre (sınıf/durum Select'i)
  // değiştiğinde de sıfırlayıp davranışı değiştirirdi (yazarken Select
  // değişirse arama URL'e yazımı 300 ms daha gecikirdi). Bunun yerine "en
  // güncel değeri sızdırmadan oku" kalıbı: `filters`/`pushFilters` her
  // render'da ref'e yazılır, efekt YALNIZ `searchInput` değişince yeniden
  // kurulur ve zamanlayıcı ateşlendiğinde ref üzerinden en güncel filtreyi
  // okur — eski davranış (yalnız arama kutusu debounce'lanır) AYNEN korunur.
  // G76 — ref artık render gövdesinde DEĞİL, bağımlılıksız bir efektle (her
  // commit sonrası) yazılır; React rehberi "render sırasında ref yazma"
  // kuralı. Okuma 300 ms sonra olduğu için davranış birebir.
  const debounceRef = useRef({ filters, pushFilters });
  useEffect(() => {
    debounceRef.current = { filters, pushFilters };
  });
  useEffect(() => {
    const timer = setTimeout(() => {
      const { filters: guncelFiltreler, pushFilters: guncelPushFilters } = debounceRef.current;
      if (searchInput.trim() === guncelFiltreler.search) return;
      guncelPushFilters({ ...guncelFiltreler, search: searchInput });
    }, ARAMA_GECIKME_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const effectiveFilters: DocumentFilters = useMemo(
    () => ({ ...filters, search: searchInput }),
    [filters, searchInput],
  );
  const filteredRows = useMemo(
    () => sortDocumentRows(filterDocumentRows(rows, effectiveFilters)),
    [rows, effectiveFilters],
  );
  const filtreOzeti = useMemo(() => buildFiltreOzeti(rows, effectiveFilters), [rows, effectiveFilters]);
  // G45 Faz 3 Görev 12 inceleme düzeltmesi (Important #1, KVKK) — EvrakOzet'in
  // toplu tebligat düğmesinin communication_logs'a yazdığı targetSummary İÇİN
  // ayrı, arama-terimi-MASKELİ bir özet (yukarıdaki `filtreOzeti` İLE KARIŞTIRILMAZ:
  // o hâlâ ekran/basılı-rapor/Excel/kopyala için arama terimini TAŞIR).
  const logFiltreOzeti = useMemo(
    () => buildFiltreOzeti(rows, effectiveFilters, { aramaTerimiGizle: true }),
    [rows, effectiveFilters],
  );

  if (query.isPending) {
    return (
      <PageContainer title={DOCUMENTS_METIN.sayfa.baslik}>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (query.isError) {
    return (
      <PageContainer title={DOCUMENTS_METIN.sayfa.baslik}>
        <EmptyState
          title={DOCUMENTS_METIN.hata.baslik}
          description={DOCUMENTS_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{DOCUMENTS_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer title={DOCUMENTS_METIN.sayfa.baslik} description={DOCUMENTS_METIN.sayfa.aciklama}>
      {rows.length === 0 ? (
        <EmptyState
          title={DOCUMENTS_METIN.bos.baslik}
          description={DOCUMENTS_METIN.bos.aciklama}
          action={
            <Button asChild>
              <Link to="/children/new">{CHILDREN_METIN.liste.yeniCocuk}</Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-6">
          <EvrakOzet
            ozet={ozet}
            orgAdi={orgAdi}
            filtreliSatirlar={filteredRows}
            filtreOzeti={filtreOzeti}
            kampusEtiketi={kampusCiktiEtiketi(locations, activeLocationId)}
            // G45 Faz 3 Görev 12 (K-G45-11, E34) — toplu tebligat düğmesi
            // log_communication'a yazarken org kimliğini gerektirir;
            // EvrakMatrisi'ne aşağıda AYNI amaçla geçilen orgId İLE AYNI.
            orgId={orgId as string}
            // G45 Faz 3 Görev 12 inceleme düzeltmesi (Important #1) — arama
            // terimi MASKELİ özet, yalnız communication_logs'a yazılırken kullanılır.
            logFiltreOzeti={logFiltreOzeti}
            // G46 Dalga E Görev E1 — filtrelenen öğrenciler için toplu EK-1/ÖBF
            // baskısı.
            ekEylemler={
              <TopluKayitFormuDugmeleri
                orgId={orgId as string}
                childIds={filteredRows.map((r) => r.childId)}
                okulAdi={orgAdi}
                kampusEtiketi={kampusCiktiEtiketi(locations, activeLocationId)}
              />
            }
          />
          <EvrakMatrisi
            rows={rows}
            filteredRows={filteredRows}
            filters={effectiveFilters}
            onSearchChange={setSearchInput}
            onFiltersChange={pushFilters}
            orgId={orgId as string}
            orgAdi={orgAdi}
            kampusEtiketi={kampusCiktiEtiketi(locations, activeLocationId)}
            onFormuHazirla={(childId, docType) => setKayitFormu({ childId, docType: docType as KayitFormuSlug })}
          />
        </div>
      )}

      {kayitFormu ? (
        <Suspense fallback={null}>
          <KayitFormuModal
            open
            onOpenChange={(o) => {
              if (!o) setKayitFormu(null);
            }}
            orgId={orgId as string}
            childId={kayitFormu.childId}
            cocukAdi={(() => {
              const r = rows.find((row) => row.childId === kayitFormu.childId);
              return r ? `${r.ad} ${r.soyad}` : '';
            })()}
            baslangicTuru={kayitFormu.docType}
            kampusEtiketi={kampusCiktiEtiketi(locations, activeLocationId)}
          />
        </Suspense>
      ) : null}
    </PageContainer>
  );
}

// buildFiltreOzeti — health/components/saglik-paneli.tsx'teki AYNI adlı
// yardımcı İLE AYNI kalıp (bilinçli KOPYA). Aktif filtreleri (belge/sınıf/
// durum/arama) DOCUMENTS_METIN.filtre'deki MEVCUT etiketlerle "Etiket: değer"
// biçiminde birleştirir, hiçbiri aktif değilse null döner. G45 E13 — "Grup"
// parçası KALDIRILDI (veri kaynağı yok); belge etiketi artık ROWS'un ilk
// satırının `belgeler` dizisinden aranır (statik @shared/documents sabiti
// DEĞİL — health'in classId dalıyla AYNI "bulunamazsa özetten çıkar" ilkesi).
// G45 Faz 2 Görev 5 — sınıf parçası AYNI ilkeyle eklendi (`rows`'ta eşleşen
// ilk satırın `sinif` alanından); durum etiketi artık dört (tam/eksik/
// geciken/inceleme) seçenekten birini haritalar.
const DURUM_ETIKET_HARITASI: Record<Exclude<DocumentComplianceFilter, 'tumu'>, string> = {
  tam: DOCUMENTS_METIN.filtre.durumTam,
  eksik: DOCUMENTS_METIN.filtre.durumEksik,
  geciken: DOCUMENTS_METIN.filtre.durumGeciken,
  inceleme: DOCUMENTS_METIN.filtre.durumInceleme,
};

// G45 Faz 3 Görev 12 inceleme düzeltmesi (Important #1, KVKK) — `opts.
// aramaTerimiGizle` eklendi. VARSAYILAN (false/verilmez) davranış DEĞİŞMEDİ:
// EvrakOzet'in ekran/basılı-rapor/Excel/kopyala çıktılarını besleyen `filtreOzeti`
// prop'u hâlâ arama TERİMİNİ taşır (bunlar geçici, kullanıcının elindeki
// çıktılardır — kalıcı bir denetim kaydı DEĞİL). `true` iken (yalnız aşağıdaki
// `logFiltreOzeti` çağrısı kullanır) arama etkinse terim YAZILMAZ, yerine
// adsız `filtreOzeti.aramaUygulandi` ibaresi konur — communication_logs
// APPEND-ONLY olduğundan bir çocuk/veli adının oraya sızması geri alınamaz.
function buildFiltreOzeti(
  rows: DocumentMatrixRow[],
  filters: DocumentFilters,
  opts: { aramaTerimiGizle?: boolean } = {},
): string | null {
  const parcalar: string[] = [];

  if (filters.docType) {
    const kisaEtiket = rows[0]?.belgeler.find((b) => b.docType === filters.docType)?.kisaEtiket;
    if (kisaEtiket) {
      parcalar.push(`${DOCUMENTS_METIN.filtre.belgeEtiket}: ${kisaEtiket}`);
    }
  }

  if (filters.classId) {
    const sinifAdi = rows.find((r) => r.classId === filters.classId)?.sinif;
    if (sinifAdi) {
      parcalar.push(`${DOCUMENTS_METIN.filtre.sinifEtiket}: ${sinifAdi}`);
    }
  }

  if (filters.compliance !== 'tumu') {
    parcalar.push(`${DOCUMENTS_METIN.filtre.durumEtiket}: ${DURUM_ETIKET_HARITASI[filters.compliance]}`);
  }

  const aramaDegeri = filters.search.trim();
  if (aramaDegeri !== '') {
    parcalar.push(
      opts.aramaTerimiGizle
        ? DOCUMENTS_METIN.filtreOzeti.aramaUygulandi
        : `${DOCUMENTS_METIN.filtreOzeti.aramaEtiketUzun}: "${aramaDegeri}"`,
    );
  }

  if (parcalar.length === 0) return null;
  return `${DOCUMENTS_METIN.filtreOzeti.onEk} ${parcalar.join(' · ')}`;
}
