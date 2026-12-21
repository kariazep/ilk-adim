import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Button } from '../../components/ui/button';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { classKeys, fetchClasses } from '../../features/classes/api';
import {
  summaryKeys,
  fetchOgretmenOzetiKadro,
  fetchBugunkuYoklama,
  fetchBugunkuRaporlar,
  fetchBekleyenMazeretSayisi,
} from '../../features/summaries/api';
import {
  hesaplaRaporOrani,
  hesaplaKatilimYuzdesi,
  bulIzinliOgretmenSiniflari,
  hesaplaSinifSatirlari,
  type SinifTeacherLink,
  type SinifOgretmenBilgisi,
} from '../../features/summaries/hesaplar';
import { OgretmenOzetBloklari } from '../../features/summaries/components/ogretmen-ozet-bloklari';
import { OgretmenOzetTablosu } from '../../features/summaries/components/ogretmen-ozet-tablosu';
import { ogretmenOzetTanimiOlustur } from '../../features/summaries/disa-aktarim';
import { SUMMARIES_METIN } from '../../features/summaries/messages';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusAnahtari, kampusCiktiEtiketi, kampusFiltresi } from '../../features/locations/filter';

// routes/ozet/ogretmen.tsx — G30 Faz 6: /ozet/ogretmen (Personel ve Sınıf Özeti).
// BUGÜN odaklı (K-E5) — tarih
// seçici YOK. TAM OLARAK 5 useQuery (K-E3 kanıtı): fetchClasses (bkz.
// features/classes/api.ts — mevcut, TEKRAR YAZILMADI) + fetchOgretmenOzetiKadro
// + fetchBugunkuYoklama + fetchBugunkuRaporlar + fetchBekleyenMazeretSayisi.
//
// Kampüs dürüstlüğü (G58 3.3/D2a) — bu ekranın 5 sorgusunun TÜMÜ artık
// SEÇİLİ KAMPÜSE göre süzülür (staff_members/attendance/daily_reports/
// absence_notices/classes'ın hepsinde `location_id` var — Görev B1, EK
// sorgu GEREKMEDİ, K-E3 sınırı hâlâ 5). `kampusCiktiEtiketi` kapsam
// etiketini (org geneli mi, tek kampüslü mü, hangi kampüs seçili) AYNEN
// gösterir.
export default function OgretmenOzetiPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  const orgId = organization?.organizationId;
  const kampus = kampusAnahtari(activeLocationId);
  const filtre = kampusFiltresi(activeLocationId);

  const classesQuery = useQuery({
    queryKey: classKeys.list(orgId ?? 'yok', kampus),
    queryFn: () => fetchClasses(orgId as string, filtre),
    enabled: Boolean(orgId),
  });
  const kadroQuery = useQuery({
    queryKey: summaryKeys.ogretmenKadro(orgId ?? 'yok', kampus),
    queryFn: () => fetchOgretmenOzetiKadro(orgId as string, filtre),
    enabled: Boolean(orgId),
  });
  const yoklamaQuery = useQuery({
    queryKey: summaryKeys.bugunkuYoklama(orgId ?? 'yok', kampus),
    queryFn: () => fetchBugunkuYoklama(orgId as string, filtre),
    enabled: Boolean(orgId),
  });
  const raporlarQuery = useQuery({
    queryKey: summaryKeys.bugunkuRaporlar(orgId ?? 'yok', kampus),
    queryFn: () => fetchBugunkuRaporlar(orgId as string, filtre),
    enabled: Boolean(orgId),
  });
  const mazeretQuery = useQuery({
    queryKey: summaryKeys.bekleyenMazeret(orgId ?? 'yok', kampus),
    queryFn: () => fetchBekleyenMazeretSayisi(orgId as string, filtre),
    enabled: Boolean(orgId),
  });

  const K = SUMMARIES_METIN.ogretmen;
  const kapsamEtiketi = kampusCiktiEtiketi(locations, activeLocationId);
  const baslikAciklama = kapsamEtiketi ? `${K.aciklama} (${kapsamEtiketi})` : K.aciklama;

  // G113 T8 — grup sayfası: H1 grup adıdır ("Raporlar"), sekme satırı hemen altında; "Personel ve
  // sınıf özeti" sekmesi bu sayfadır. Satır kancalardan SONRA, ilk erken dönüşten ÖNCE bir kez kurulur.
  // Eski sayfa başlığı anahtarı (`ogretmen.baslik`) mesaj dosyasında kalır.
  const grupEtiketi = SEKME_GRUPLARI.raporlar.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('raporlar')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  const sorgular = [classesQuery, kadroQuery, yoklamaQuery, raporlarQuery, mazeretQuery];
  const yukleniyor = sorgular.some((q) => q.isPending);
  const hatali = sorgular.some((q) => q.isError);

  if (yukleniyor) {
    return (
      <PageContainer title={grupEtiketi} description={baslikAciklama} sekmeler={grupSekmeSatiri}>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-48 w-full" />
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

  const siniflar = classesQuery.data ?? [];

  if (siniflar.length === 0) {
    return (
      <PageContainer title={grupEtiketi} description={baslikAciklama} sekmeler={grupSekmeSatiri}>
        <EmptyState title={K.bos.baslik} description={K.bos.aciklama} />
      </PageContainer>
    );
  }

  const kadro = kadroQuery.data as NonNullable<typeof kadroQuery.data>;
  const yoklama = yoklamaQuery.data ?? [];
  const raporlar = raporlarQuery.data ?? [];
  const mazeretSayisi = mazeretQuery.data ?? 0;

  const gelenCocukSayisi = yoklama.filter((y) => y.status === 'present' || y.status === 'late').length;
  const raporOrani = hesaplaRaporOrani(raporlar.length, gelenCocukSayisi);
  const katilimYuzdesi = hesaplaKatilimYuzdesi(gelenCocukSayisi, yoklama.length);

  const sinifOgretmenLinkleri: SinifTeacherLink[] = siniflar.flatMap((sinif) =>
    sinif.teachers.map((t) => ({ classId: sinif.id, className: sinif.name, staffId: t.staffId })),
  );
  const izinliEslesmeler = bulIzinliOgretmenSiniflari(kadro.izinliStaffIds, sinifOgretmenLinkleri);
  const uyariSiniflari = Array.from(new Map(izinliEslesmeler.map((s) => [s.classId, s])).values());

  const sinifBilgileri: SinifOgretmenBilgisi[] = siniflar.map((sinif) => ({
    classId: sinif.id,
    className: sinif.name,
    ogretmenAdi: sinif.teachers.map((t) => t.fullName).filter(Boolean).join(', '),
  }));
  const raporYazilanSinifIds = new Set(raporlar.filter((r) => r.classId).map((r) => r.classId as string));
  const satirlar = hesaplaSinifSatirlari(sinifBilgileri, yoklama, raporYazilanSinifIds);

  // G109 — Excel / CSV / PDF tanımı DÜZ nesnedir (useMemo yok: hook'lar erken dönüşlerden önce
  // çağrılır, tanım yalnız hazır dalda kurulur; menü tanımı tıklama anında okur). Satırlar
  // ekrandaki "Sınıf Durumu" tablosuyla aynıdır; kadro ve bekleyen mazeret sayıları PDF özetine girer.
  const disaAktarimTanimi = ogretmenOzetTanimiOlustur({
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    kampusEtiketi: kapsamEtiketi,
    satirlar,
    gorevdeSayisi: kadro.gorevdeSayisi,
    bekleyenMazeret: mazeretSayisi,
  });

  return (
    <PageContainer
      title={grupEtiketi}
      description={baslikAciklama}
      sekmeler={grupSekmeSatiri}
      actions={
        // G109 — "Dışa aktar" menüsü yalnız bu hazır dalda görünür (yükleniyor / hata /
        // boş dallarında yoktur).
        <DisaAktarMenusu
          tanim={disaAktarimTanimi}
          disabled={satirlar.length === 0}
          disabledNedeni={UI_METIN.disaAktar.bos}
        />
      }
    >
      <div className="flex flex-col gap-6">
        <OgretmenOzetBloklari
          gorevdeSayisi={kadro.gorevdeSayisi}
          izinliSayisi={kadro.izinliStaffIds.length}
          raporOrani={raporOrani}
          katilimYuzdesi={katilimYuzdesi}
          bekleyenMazeretSayisi={mazeretSayisi}
          uyariSiniflari={uyariSiniflari}
        />
        <OgretmenOzetTablosu satirlar={satirlar} />
      </div>
    </PageContainer>
  );
}
