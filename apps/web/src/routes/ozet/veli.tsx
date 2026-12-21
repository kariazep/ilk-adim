import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Button } from '../../components/ui/button';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { summaryKeys, fetchVeliOzetiKayit, fetchVeliOzetiFinansalVeRiza } from '../../features/summaries/api';
import {
  hesaplaOran,
  hesaplaKvkkBekleyenCocukIds,
  hesaplaGecikenCocukIds,
  hesaplaIlgiGerektirenVeliler,
  aktifCocugaBagliVeliler,
} from '../../features/summaries/hesaplar';
import { VeliOzetBloklari } from '../../features/summaries/components/veli-ozet-bloklari';
import { IlgiGerektirenListesi } from '../../features/summaries/components/veli-ozet-etkilesim';
import { veliOzetSatirlari, veliOzetTanimiOlustur } from '../../features/summaries/disa-aktarim';
import { SUMMARIES_METIN } from '../../features/summaries/messages';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusCiktiEtiketi, kampusFiltresi, kampusAnahtari } from '../../features/locations/filter';

// routes/ozet/veli.tsx — G30 Faz 6: /ozet/veli (Veli ve Aidat Takibi). CARİ DÖNEM odaklı (K-E5) — tarih seçici YOK.
// TAM OLARAK 2 useQuery (K-E3 kanıtı, ≤5 sınırının ALTINDA): fetchVeliOzetiKayit
// + fetchVeliOzetiFinansalVeRiza. Dördüncü sorgu (dekont kuyruğu, "Son Dekontlar"
// bloğu) Y4-4'te kuyrukla birlikte kalktı; üçüncü sorgu (günlük akış okuma ve
// mesaj okuma, "Veli Etkileşimi" bloğu) Y4-5a'da okundu izleriyle birlikte kalktı.
//
// Kampüs dürüstlüğü (G58 3.3/D2a) — children/invoices doğrudan SEÇİLİ KAMPÜSE
// göre süzülür (Görev B1). `guardians`/`child_guardians`'ta `location_id` YOK —
// veli listesi `aktifCocugaBagliVeliler` ile çocuk bağı üzerinden İSTEMCİDE
// daraltılır. Y4-8 F11: davet sayısı ve "okul geneli" dipnotu kalktı.
//
// Tutarlılık kararı (G58 D4/D6) — `aktifCocugaBagliVeliler` HER DURUMDA
// (org geneli DAHİL) daraltır: veli sayısı her zaman "kapsamdaki
// (`finansalRiza.cocukVeliBaglantilari`) aktif çocuğa bağlı veli" anlamına
// gelir, bağsız veli org genelinde bile SAYILMAZ.
export default function VeliOzetiPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  const orgId = organization?.organizationId;

  const kayitQuery = useQuery({
    queryKey: summaryKeys.veliKayit(orgId ?? 'yok'),
    queryFn: () => fetchVeliOzetiKayit(orgId as string),
    enabled: Boolean(orgId),
  });
  const kampus = kampusAnahtari(activeLocationId);
  const filtre = kampusFiltresi(activeLocationId);
  const finansalRizaQuery = useQuery({
    queryKey: summaryKeys.veliFinansalRiza(orgId ?? 'yok', kampus),
    queryFn: () => fetchVeliOzetiFinansalVeRiza(orgId as string, filtre),
    enabled: Boolean(orgId),
  });

  const K = SUMMARIES_METIN.veli;
  const kapsamEtiketi = kampusCiktiEtiketi(locations, activeLocationId);
  const baslikAciklama = kapsamEtiketi ? `${K.aciklama} (${kapsamEtiketi})` : K.aciklama;

  // G113 T8 — grup sayfası: H1 grup adıdır ("Raporlar"), sekme satırı hemen altında; "Veli ve
  // aidat takibi" sekmesi bu sayfadır. Satır kancalardan SONRA, ilk erken dönüşten ÖNCE bir kez kurulur.
  // Eski sayfa başlığı anahtarı (`veli.baslik`) mesaj dosyasında kalır.
  const grupEtiketi = SEKME_GRUPLARI.raporlar.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('raporlar')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  const sorgular = [kayitQuery, finansalRizaQuery];
  const yukleniyor = sorgular.some((q) => q.isPending);
  const hatali = sorgular.some((q) => q.isError);

  if (yukleniyor) {
    return (
      <PageContainer title={grupEtiketi} description={baslikAciklama} sekmeler={grupSekmeSatiri}>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-32 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (hatali) {
    return (
      <PageContainer title={grupEtiketi} description={baslikAciklama} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={SUMMARIES_METIN.hata.baslik}
          description={SUMMARIES_METIN.hata.aciklama}
          action={
            <Button
              onClick={() => {
                for (const q of sorgular) void q.refetch();
              }}
            >
              {SUMMARIES_METIN.hata.tekrarDene}
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const kayit = kayitQuery.data as NonNullable<typeof kayitQuery.data>;

  if (kayit.guardians.length === 0) {
    return (
      <PageContainer title={grupEtiketi} description={baslikAciklama} sekmeler={grupSekmeSatiri}>
        <EmptyState title={K.bos.baslik} description={K.bos.aciklama} />
      </PageContainer>
    );
  }

  const finansalRiza = finansalRizaQuery.data as NonNullable<typeof finansalRizaQuery.data>;

  const veliler = aktifCocugaBagliVeliler(kayit.guardians, finansalRiza.cocukVeliBaglantilari);

  const kvkkBekleyenCocukIds = hesaplaKvkkBekleyenCocukIds(finansalRiza.cocuklar);
  const gecikenCocukIds = hesaplaGecikenCocukIds(finansalRiza.faturalar);
  const guncelFaturaSayisi = finansalRiza.faturalar.filter((f) => f.status !== 'overdue').length;
  const aidatGuncelOrani = hesaplaOran(guncelFaturaSayisi, finansalRiza.faturalar.length);

  const ilgiGerektirenVeliler = hesaplaIlgiGerektirenVeliler(
    veliler,
    finansalRiza.cocukVeliBaglantilari,
    gecikenCocukIds,
    kvkkBekleyenCocukIds,
  );

  // G109 — Excel / CSV / PDF tanımı DÜZ nesnedir (useMemo yok: hook'lar erken dönüşlerden önce
  // çağrılır, tanım yalnız hazır dalda kurulur; menü tanımı tıklama anında okur). Satırlar
  // ekrandaki ölçüt kartlarının sayılarıdır.
  const disaAktarimTanimi = veliOzetTanimiOlustur({
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    kampusEtiketi: kapsamEtiketi,
    satirlar: veliOzetSatirlari({
      veliSayisi: veliler.length,
      kvkkBekleyenSayisi: kvkkBekleyenCocukIds.size,
      aidatGuncelOrani,
    }),
  });

  return (
    <PageContainer
      title={grupEtiketi}
      description={baslikAciklama}
      sekmeler={grupSekmeSatiri}
      // G109 — "Dışa aktar" menüsü yalnız bu hazır dalda görünür (yükleniyor / hata /
      // boş dallarında yoktur); dört ölçüt satırı her zaman vardır, bu yüzden menü kapatılmaz.
      actions={<DisaAktarMenusu tanim={disaAktarimTanimi} />}
    >
      <div className="flex flex-col gap-6">
        <VeliOzetBloklari
          veliSayisi={veliler.length}
          kvkkBekleyenSayisi={kvkkBekleyenCocukIds.size}
          aidatGuncelOrani={aidatGuncelOrani}
        />
        <IlgiGerektirenListesi veliler={ilgiGerektirenVeliler} />
      </div>
    </PageContainer>
  );
}
