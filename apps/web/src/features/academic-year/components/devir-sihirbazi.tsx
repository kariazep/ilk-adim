import { useNavigate } from 'react-router';
import { AdimPatikasi } from '../../../components/ui/adim-patikasi';
import { Button } from '../../../components/ui/button';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';
import { useLocations } from '../../../hooks/use-locations';
import type { UseDevir } from '../use-devir';
import { ACADEMIC_YEAR_METIN } from '../messages';
import { PlanAdimi } from './plan-adimi';
import { KararAdimi } from './karar-adimi';
import { OnizlemeAdimi } from './onizleme-adimi';
import { DevirSonucAdimi } from './devir-sonuc-adimi';

// features/academic-year/components/devir-sihirbazi.tsx — G67-C Görev 2
// (Sonnet-B; plan "Dalga C", spec §4). Sihirbazın kabuğu: 4 adımlı patika +
// adıma göre gövde (Sonnet-A'nın `PlanAdimi`/`KararAdimi`/`OnizlemeAdimi`/
// `DevirSonucAdimi` bileşenleri) + üst köşede "Vazgeç" (`dugmeler.vazgec`,
// sihirbazı kapatıp özet karta döner — sonuç adımında GİZLİ, o adımın kendi
// gezinme düğmeleri zaten çıkışı karşılar).
//
// `devir: UseDevir` PROP olarak alınır — kendi `useDevir` çağrısını AÇMAZ:
// çağıran sayfa (routes/settings/okul/egitim-yili.tsx) TEK bir `useDevir`
// örneği açar ve hem cari-yıl kartı/devret düğmesi/geçmiş hem de bu sihirbaz
// AYNI örneği paylaşır — iki ayrı örnek açılsaydı sayfanın `KaydedilmemisUyari`
// (route-blocker + beforeunload) uyarısı sihirbazın GERÇEK `kirli` durumunu
// hiçbir zaman göremezdi (use-devir.ts dosya başı yorumu).
export function DevirSihirbazi({ devir, onVazgec }: { devir: UseDevir; onVazgec: () => void }) {
  const { locations } = useLocations();
  const navigate = useNavigate();
  const { durum } = devir;

  const kampusler = locations.map((l) => ({ id: l.id, ad: l.name }));
  const toYear = devir.roster.veri?.toYear ?? '';
  const fromYear = devir.roster.veri?.cariYil ?? '';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdimPatikasi adimlar={devir.adimlar} ariaLabel={ACADEMIC_YEAR_METIN.baslik} />
        {durum.adim < 4 ? (
          <Button variant="ghost" onClick={onVazgec}>
            {ACADEMIC_YEAR_METIN.dugmeler.vazgec}
          </Button>
        ) : null}
      </div>

      {/* G80 K7 — son uygulanan devirden 30 günden az geçtiyse hatırlatma;
          sihirbazın HER adımında görünür, hiçbir düğme buna bağlı kilitlenmez. */}
      {devir.sonDevir && devir.sonDevir.gunOnce < 30 ? (
        <UyariKutusu tone="warning">
          {ACADEMIC_YEAR_METIN.devret.sonDevirYakin(devir.sonDevir.gunOnce, devir.sonDevir.toYear)}
        </UyariKutusu>
      ) : null}

      {durum.adim === 1 ? (
        <PlanAdimi
          plan={durum.plan}
          hatalar={devir.planHatalari}
          kampusler={kampusler}
          toYear={toYear}
          onEkle={devir.planSatiriEkle}
          onSil={devir.planSatiriSil}
          onGuncelle={devir.planSatiriGuncelle}
          onIleri={() => void devir.oneriUret()}
          ileriKilitli={devir.ileriKilitli}
        />
      ) : durum.adim === 2 ? (
        <KararAdimi
          plan={durum.plan}
          kurallar={durum.kurallar}
          onKurallar={devir.kurallariGuncelle}
          sinifOzetleri={devir.sinifOzetleri}
          mezunlar={devir.mezunlar}
          ayrilanlar={devir.ayrilanlar}
          sinifsizlar={devir.sinifsizlar}
          oneriVar={devir.oneriVar}
          uretiliyor={devir.uretiliyor}
          kaydediliyor={devir.kaydediliyor}
          kirli={durum.kirli}
          kararKilidi={devir.kararKilidi}
          onOneriUret={() => void devir.oneriUret()}
          onYenidenUret={() => void devir.yenidenUret()}
          onKarar={devir.karariDegistir}
          onTaslakKaydet={() => void devir.taslagiKaydet()}
          onPlanaDon={devir.planaDon}
          onIleri={devir.onizlemeyeGit}
        />
      ) : durum.adim === 3 ? (
        <OnizlemeAdimi
          ozet={devir.ozet}
          yeniSinif={devir.yeniSinifSayisi}
          fromYear={fromYear}
          toYear={toYear}
          uyarilar={devir.uyarilar}
          uygulaniyor={devir.uygulaniyor}
          acikBorc={devir.acikBorc}
          onGeri={devir.karariniGeriAl}
          onUygula={() => void devir.uygula()}
        />
      ) : durum.sonuc ? (
        <DevirSonucAdimi
          sonuc={durum.sonuc}
          onSiniflaraGit={() => navigate('/classes')}
          onDagitimaGit={() => navigate('/branches')}
          onListeyeDon={() => navigate('/children')}
          onYeniDevir={devir.sifirla}
          onKuraGit={() => navigate('/lottery/draw')}
        />
      ) : null}
    </div>
  );
}
