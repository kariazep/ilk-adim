import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { PageContainer } from '../../../components/layout/page-container';
import { SEKME_GRUPLARI } from '../../../components/layout/sekme-katalogu';
import { AdimPatikasi } from '../../../components/ui/adim-patikasi';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { KaydedilmemisUyari } from '../../settings/components/kaydedilmemis-uyari';
import { useLocations } from '../../../hooks/use-locations';
import { useDagitim } from '../use-dagitim';
import { DISTRIBUTION_METIN } from '../messages';
import { KapsamAdimi } from './kapsam-adimi';
import { OneriAdimi } from './oneri-adimi';
import { SonucAdimi } from './sonuc-adimi';
import { TaslakListesi } from './taslak-listesi';

// features/distribution/components/dagitim-sihirbazi.tsx — G66 Dalga C
// (Sonnet-B; plan "Dalga C", spec §4). `/branches` sihirbazının kabuğu: 3
// adımlı patika + dört durum (yükleniyor/boş/hata; yetkisiz `routes/
// branches.tsx`'te) + adıma göre gövde (Sonnet-A'nın `KapsamAdimi`/
// `OneriAdimi` bileşenleri + bu görevin `SonucAdimi`/`TaslakListesi`si).
// `KaydedilmemisUyari` sihirbazın HER adımında (route değişince kirli
// atamalar/öneri kaybolmasın diye) tek noktadan.
//
// G113 Dalga 1 · T8 — "Kayıt ve Kura" grup sayfası: H1 grup adıdır, sekme satırı `sekmeler` yuvasıyla
// routes/branches.tsx'ten gelir. Adım patikasının erişilebilir adı (`AdimPatikasi ariaLabel`) eski
// sayfa başlığı anahtarında (`DISTRIBUTION_METIN.baslik`) kalır.
export function DagitimSihirbazi({ organizationId, sekmeler }: { organizationId: string; sekmeler?: ReactNode }) {
  const {
    durum,
    roster,
    taslaklar,
    yillar,
    adimlar,
    sinifGorunumleri,
    yerlesemeyenler,
    secilebilirSiniflar,
    referans,
    yerlesenSayisi,
    degisenSayisi,
    uretiliyor,
    kaydediliyor,
    uygulaniyor,
    secimiGuncelle,
    kurallariGuncelle,
    baslikGuncelle,
    oneriUret,
    tasi,
    taslagiKaydet,
    taslakAc,
    uygula,
    yenidenUret,
    sifirla,
    kapsamaDon,
  } = useDagitim(organizationId);
  const { locations } = useLocations();
  const navigate = useNavigate();

  const kampusler = locations.map((l) => ({ id: l.id, ad: l.name }));

  return (
    <PageContainer
      title={SEKME_GRUPLARI.kayitKura.grupEtiket}
      description={DISTRIBUTION_METIN.aciklama}
      sekmeler={sekmeler}
    >
      <AdimPatikasi adimlar={adimlar} ariaLabel={DISTRIBUTION_METIN.baslik} />
      {roster.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : roster.isError ? (
        <UyariKutusu tone="danger">{DISTRIBUTION_METIN.hatalar.bilinmeyen}</UyariKutusu>
      ) : secilebilirSiniflar.length === 0 ? (
        <EmptyState title={DISTRIBUTION_METIN.bosDurum.baslik} description={DISTRIBUTION_METIN.bosDurum.aciklama} />
      ) : durum.adim === 1 ? (
        <div className="flex flex-col gap-6">
          <KapsamAdimi
            siniflar={secilebilirSiniflar}
            secim={durum.secim}
            kurallar={durum.kurallar}
            yillar={yillar}
            kampusler={kampusler}
            onSecim={secimiGuncelle}
            onKurallar={kurallariGuncelle}
            onOneriUret={() => void oneriUret()}
            uretiliyor={uretiliyor}
          />
          <TaslakListesi taslaklar={taslaklar.veri} yukleniyor={taslaklar.isPending} onAc={taslakAc} />
        </div>
      ) : durum.adim === 2 ? (
        <OneriAdimi
          siniflar={sinifGorunumleri}
          yerlesemeyenler={yerlesemeyenler}
          referans={referans}
          taslakBaslik={durum.taslakBaslik}
          yerlesenSayisi={yerlesenSayisi}
          degisenSayisi={degisenSayisi}
          kaydediliyor={kaydediliyor}
          uygulaniyor={uygulaniyor}
          kirli={durum.kirli}
          kayitliSonuctanFarkli={durum.kayitliSonuctanFarkli}
          onTasi={tasi}
          onYenidenUret={() => void yenidenUret()}
          onBaslikDegis={baslikGuncelle}
          onKaydet={() => void taslagiKaydet()}
          onUygula={() => void uygula()}
          onKapsamaDon={kapsamaDon}
        />
      ) : durum.sonuc ? (
        <SonucAdimi
          yerlesen={durum.sonuc.yerlesen}
          degisen={durum.sonuc.degisen}
          onListeyeDon={() => navigate('/children')}
          onYeniDagitim={sifirla}
        />
      ) : null}
      <KaydedilmemisUyari kirli={durum.kirli} />
    </PageContainer>
  );
}
