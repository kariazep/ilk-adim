import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '../../components/layout/page-container';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '../../components/ui/sheet';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../components/ui/messages';
import { transportKeys, fetchServiceRoutes, fetchTransportChildren, fetchRouteChildCounts } from '../../features/transport/api';
import { TRANSPORT_METIN } from '../../features/transport/messages';
import { servisTanimiOlustur } from '../../features/transport/disa-aktarim';
import { GuzergahFormu } from '../../features/transport/components/guzergah-formu';
import { GuzergahListesi } from '../../features/transport/components/guzergah-listesi';
import {
  ServisSekmeCubugu,
  SERVIS_SEKME_KIMLIKLERI,
  sekmePanelOzellikleri,
  type ServisSekmeId,
} from '../../features/transport/components/servis-sekme-cubugu';
import { staffKeys, fetchStaffMembers } from '../../features/staff-members/api';
import { driverKeys, fetchDrivers, type DriverRow } from '../../features/drivers/api';
import { DRIVERS_METIN } from '../../features/drivers/messages';
import { SoforOzetKartlari } from '../../features/drivers/components/sofor-ozet-kartlari';
import { SoforListesi } from '../../features/drivers/components/sofor-listesi';
import { SoforFormDialog } from '../../features/drivers/components/sofor-form-dialog';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari, kampusCiktiEtiketi } from '../../features/locations/filter';

// routes/transport/index.tsx — Aşama 16 Dalga 4 (operasyon) Görev 7 + G21
// Faz 5-A/5-B: /transport (Servis & Taşıma). ServiceSection klonu (4ff0a4c) —
// G6'nın service_routes şemasını (save_service_route/delete_service_route/
// assign_child_route) TÜKETİR, org-tüm rota listesini fetchServiceRoutes(orgId)
// + çocuk havuzunu fetchTransportChildren(orgId) ile KURAR; Güzergahlar
// panelinin şoför Select'i G21 Faz 5-B'den itibaren `drivers` tablosundan
// (fetchDrivers, status==='active' süzgeciyle) — aşağıdaki `driversQuery`/
// `guzergahSoforleri` yorumuna bkz. (ESKİ fetchStaffMembers+servisSoforleri()
// kaynağı SÖKÜLDÜ).
//
// G21 Faz 5-A — sayfa "Şoförler"/"Güzergahlar" İKİ sekmeye bölündü
// (ServisSekmeCubugu; `aktifSekme` + `sekmeSec` `?sekme=` URL kalıbı: ayrı bir
// useState+senkron useEffect YOK, `aktifSekme` doğrudan useSearchParams'tan
// TÜRETİLİR, geçersiz/tanınmayan değer sessizce 'guzergahlar'a düşer,
// `replace: true` tarayıcı geçmişini şişirmez). Üç durum (§10.3) HER PANEL
// için AYRI: yükleniyor/hata/içerik ayrımı iki panelin İÇİNDE (tab bar HER
// ZAMAN görünür kalsın diye tam sayfa erken dönüş YAPILMAZ).
//
// G100 (2026-10-02, kullanıcı kararı "Yalnız sıra değişsin") — çubuktaki
// sekme sırası artık Şoförler → Güzergahlar (hiyerarşi: güzergah bir şoföre
// bağlanır, önce şoför tanımlanır; sıra servis-sekme-cubugu.tsx SEKMELER
// dizisinde). Varsayılan sekme BİLİNÇLİ olarak 'guzergahlar' KALDI.
//
// Güzergahlar paneli — ÖNCEKİ hâliyle BİREBİR (routesQuery/childrenQuery/
// countsQuery/staffQuery hiçbiri `aktifSekme`ye göre GATE'LENMEZ — sekmeler
// arasında geçişte veri KAYBOLMAZ/yeniden istenmez): yükleniyor (üçü TAMAMI
// çözülene kadar tek iskelet) / hata (üçünden biri hata verirse üçü de
// yeniden denenir) / içerik (G93-F/B1'den beri Güzergah Ekle formu bir
// `Sheet`'te + GuzergahListesi).
//
// countsQuery (v1.1 sertleştirme paketi Görev 1 — D4-G7 asimetri kapanışı):
// `fetchRouteChildCounts` (org-tüm SECURITY DEFINER RPC) — `enabled:
// Boolean(orgId)` ve Güzergahlar panelinin yükleniyor/hata gate'inin
// İÇİNDE. G21 Devir kapanışı A — anahtar/sorgu artık routesQuery/childrenQuery
// İLE AYNI kampüs-duyarlı kalıbı taşır (`transportKeys.counts(orgId,
// kampusAnahtari(...))` + `fetchRouteChildCounts(orgId, kampusFiltresi(...))`)
// — RPC'nin YENİ opsiyonel `p_location` parametresi (20260813160000_g21_rota_
// sayim_kampus.sql) sayesinde artık seçili kampüse göre daralır.
//
// staffQuery — Güzergahlar panelinin yükleniyor/hata kapısının DIŞINDA
// tutulur. G21 Faz 5-A'da BU AYNI sorgu
// Şoförler panelinin `staffId` Select'ini de besler (`SoforFormDialog`'a
// `staffOptions` olarak taşınır) — YENİ bir sorgu AÇILMAZ. G21 Devir kapanışı
// A — anahtar/sorgu da kampüs-duyarlı hale getirildi (`staffKeys.list(orgId,
// kampusAnahtari(...))` + `fetchStaffMembers(orgId, kampusFiltresi(...))`) —
// `staff-members/api.ts`in KENDİSİ değişmedi, iki parametre de o dosyada
// ZATEN vardı (`staffKeys.list`, `fetchStaffMembers`), yalnız BURADAKİ
// çağrı şekli güncellendi.
//
// G21 Faz 5-B — Güzergahlar panelinin şoför kaynağı ARTIK staffQuery/
// servisSoforleri() DEĞİL, driversQuery (aşağıda). staffQuery ÖLÜ DEĞİL —
// SoforFormDialog'un staffId Select'i (Faz 5-A'dan, "Bağlı Personel Kaydı"
// alanı) hâlâ onu tüketiyor, bu yüzden KALDIRILMADI (Opus görev kartının
// "ölü sorguyu temizle, ama başka yerde kullanıyorsa bırak" notu — durum
// burada raporlanıyor: staffQuery YAŞIYOR, yalnız güzergah formunun artık
// TÜKETMEDİĞİ bir veri kaynağı — servisSoforleri import'u da bu yüzden
// SÖKÜLDÜ, aşağıya bkz.).
//
// driversQuery (G21 Faz 5-A) — Şoförler panelinin verisi. `enabled:
// Boolean(orgId)` ve BİLEREK `aktifSekme`ye göre GATE'LENMEZ (sekmeye ilk
// girişte iskelet değil, veri ZATEN hazır olsun).
export default function TransportPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  const [searchParams, setSearchParams] = useSearchParams();
  const [formTarget, setFormTarget] = useState<'yeni' | DriverRow | null>(null);
  // G93-F/B1 — form-önce sayfa: "Güzergah Ekle" formu artık sayfa gövdesinde
  // değil, PageHeader'ın primary düğmesiyle açılan bir `Sheet`'te (hangi
  // sekme aktif olursa olsun).
  const [formAcik, setFormAcik] = useState(false);

  const orgId = organization?.organizationId;

  const sekmeParam = searchParams.get('sekme');
  const aktifSekme: ServisSekmeId =
    sekmeParam && (SERVIS_SEKME_KIMLIKLERI as readonly string[]).includes(sekmeParam)
      ? (sekmeParam as ServisSekmeId)
      : 'guzergahlar';

  function sekmeSec(sekme: ServisSekmeId) {
    setSearchParams({ sekme }, { replace: true });
  }

  const routesQuery = useQuery({
    queryKey: transportKeys.list(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchServiceRoutes(orgId as string, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });

  const childrenQuery = useQuery({
    queryKey: transportKeys.children(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchTransportChildren(orgId as string, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });

  const countsQuery = useQuery({
    queryKey: transportKeys.counts(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchRouteChildCounts(orgId as string, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });

  const staffQuery = useQuery({
    queryKey: staffKeys.list(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchStaffMembers(orgId as string, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });

  const driversQuery = useQuery({
    queryKey: driverKeys.list(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchDrivers(orgId as string, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });

  // G21 Faz 5-B — Güzergahlar panelinin şoför kaynağı: driversQuery'den
  // status==='active' süzgeciyle (özel bir yardımcı fonksiyon AÇILMAZ — hem
  // features/drivers/api.ts hem features/transport/api.ts bu fazda dar bir
  // değişiklik listesine kilitli, tek satırlık filtre burada kalır).
  const guzergahSoforleri = (driversQuery.data ?? []).filter((d) => d.status === 'active');

  // G109 T11 — Excel / CSV / PDF tanımı DÜZ nesnedir (useMemo yok: hook'lar erken dönüşten önce
  // çağrılır; menü tanımı tıklama anında okur). Satırlar Güzergâhlar panelinin gösterdiği
  // sorgulardan (güzergâhlar + öğrenci havuzu) hazır gelir, rapor bunları güzergâh × öğrenci
  // olarak düzleştirir.
  const disaAktarimTanimi = servisTanimiOlustur({
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    kampusEtiketi: kampusCiktiEtiketi(locations, activeLocationId),
    routes: routesQuery.data ?? [],
    children: childrenQuery.data ?? [],
  });
  const guzergahVerisiBekleniyor = routesQuery.isPending || childrenQuery.isPending || countsQuery.isPending;

  return (
    <PageContainer
      title={TRANSPORT_METIN.sayfa.baslik}
      description={TRANSPORT_METIN.sayfa.aciklama}
      actions={
        <>
          {/* G109 T11 — "Dışa aktar" menüsü yalnız Güzergâhlar sekmesinde görünür; Şoförler
              sekmesinin kendi çıktısı yok. Sıra: Dışa aktar · Güzergah Ekle (menü, primary
              eylemin hemen solunda). Menü, panelin yükleniyor / hata kapısıyla AYNI üç sorgu
              başarılı olunca açılır: öğrenci sorgusu hata verirken güzergâhlar öğrencisiz
              dışa aktarılmaz. Sorgulardan biri hata verirse tetik kapalı kalır ve ipucu "Veriler
              yüklenemedi" olur ("kayıt yok" yanıltıcı olurdu: kayıt var olabilir, okunamadı). */}
          {aktifSekme === 'guzergahlar' ? (
            <DisaAktarMenusu
              tanim={disaAktarimTanimi}
              disabled={
                !(routesQuery.isSuccess && childrenQuery.isSuccess && countsQuery.isSuccess) ||
                (routesQuery.data?.length ?? 0) === 0
              }
              disabledNedeni={
                guzergahVerisiBekleniyor
                  ? UI_METIN.disaAktar.yukleniyor
                  : routesQuery.isError || childrenQuery.isError || countsQuery.isError
                    ? UI_METIN.disaAktar.yuklenemedi
                    : UI_METIN.disaAktar.bos
              }
            />
          ) : null}
          <Button onClick={() => setFormAcik(true)}>{TRANSPORT_METIN.ekle.baslik}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <ServisSekmeCubugu aktif={aktifSekme} onSecim={sekmeSec} />

        <div {...sekmePanelOzellikleri('servis', aktifSekme)}>
          {aktifSekme === 'guzergahlar' ? (
            routesQuery.isPending || childrenQuery.isPending || countsQuery.isPending ? (
              <div className="flex flex-col gap-4">
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-64 w-full" />
              </div>
            ) : routesQuery.isError || childrenQuery.isError || countsQuery.isError ? (
              <EmptyState
                title={TRANSPORT_METIN.hata.baslik}
                description={TRANSPORT_METIN.hata.aciklama}
                action={
                  <Button
                    onClick={() => {
                      void routesQuery.refetch();
                      void childrenQuery.refetch();
                      void countsQuery.refetch();
                    }}
                  >
                    {TRANSPORT_METIN.hata.tekrarDene}
                  </Button>
                }
              />
            ) : (
              <div className="flex flex-col gap-6">
                <GuzergahListesi
                  orgId={orgId as string}
                  routes={routesQuery.data}
                  cocuklar={childrenQuery.data}
                  counts={countsQuery.data}
                />
              </div>
            )
          ) : null}

          {aktifSekme === 'soforler' ? (
            driversQuery.isPending ? (
              <div className="flex flex-col gap-4">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-64 w-full" />
              </div>
            ) : driversQuery.isError ? (
              <EmptyState
                title={TRANSPORT_METIN.hata.baslik}
                description={TRANSPORT_METIN.hata.aciklama}
                action={<Button onClick={() => void driversQuery.refetch()}>{TRANSPORT_METIN.hata.tekrarDene}</Button>}
              />
            ) : driversQuery.data.length === 0 ? (
              <EmptyState
                title={DRIVERS_METIN.bos.baslik}
                description={DRIVERS_METIN.bos.aciklama}
                action={<Button onClick={() => setFormTarget('yeni')}>{DRIVERS_METIN.bos.eylem}</Button>}
              />
            ) : (
              <div className="flex flex-col gap-6">
                <div className="flex justify-end">
                  <Button onClick={() => setFormTarget('yeni')}>{DRIVERS_METIN.liste.ekle}</Button>
                </div>
                <SoforOzetKartlari
                  rows={driversQuery.data}
                  locations={locations}
                  activeLocationId={activeLocationId}
                  orgAdi={organization?.organization.name ?? ''}
                />
                <SoforListesi
                  orgId={orgId as string}
                  rows={driversQuery.data}
                  locations={locations}
                  activeLocationId={activeLocationId}
                  onDuzenle={setFormTarget}
                  routes={routesQuery.data ?? []}
                />
              </div>
            )
          ) : null}
        </div>
      </div>

      <Sheet open={formAcik} onOpenChange={setFormAcik}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:w-96">
          <SheetHeader>
            <SheetTitle>{TRANSPORT_METIN.ekle.baslik}</SheetTitle>
          </SheetHeader>
          <GuzergahFormu
            orgId={orgId as string}
            driverRows={guzergahSoforleri}
            locations={locations}
            onBasari={() => setFormAcik(false)}
          />
        </SheetContent>
      </Sheet>

      {orgId ? (
        <SoforFormDialog
          // settings/okul/kampusler.tsx'teki KampusFormDialog `key` mount kalıbı İLE AYNI — hedef değişince (satır A
          // → satır B, ya da oluşturma ↔ düzenleme) bileşeni YENİDEN MOUNT
          // eder, RHF defaultValues her hedef için TAZE başlar.
          key={formTarget === null ? 'kapali' : formTarget === 'yeni' ? 'yeni' : formTarget.id}
          open={formTarget !== null}
          onOpenChange={(open) => {
            if (!open) setFormTarget(null);
          }}
          orgId={orgId}
          driver={formTarget && formTarget !== 'yeni' ? formTarget : null}
          locations={locations}
          staffOptions={staffQuery.data ?? []}
        />
      ) : null}
    </PageContainer>
  );
}
