import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { Label } from '../../components/ui/label';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { DonemSecici } from '../../features/analytics/components/donem-secici';
import { YoklamaBlogu } from '../../features/analytics/components/yoklama-blogu';
import { OgrenciBlogu } from '../../features/analytics/components/ogrenci-blogu';
import { KartlarBlogu } from '../../features/analytics/components/kartlar-blogu';
import { useAnalitik } from '../../features/analytics/use-analitik';
import { useDonemSecimi } from '../../features/analytics/donem';
import { ANALYTICS_METIN } from '../../features/analytics/messages';
import { useLocations } from '../../hooks/use-locations';
import { kampusCiktiEtiketi, kampusFiltresi } from '../../features/locations/filter';

// routes/reports/analytics.tsx — G87 Dalga B Sonnet-B: `/reports/analytics`
// (spec §3.2, plan "Dalga B" Sonnet-B). Dönem + kampüs süzgeci + üç blok
// (Yoklama · Öğrenci hareketi · Finans/kura kartları; İletişim bloğu Y4-5a'da
// kalktı). Hook'ların TAMAMI KOŞULSUZ çağrılır (React Hooks kuralı).
export default function ReportsAnalyticsPage() {
  const { locations, activeLocationId } = useLocations();
  const { secim, aralik, kirpildi, setSecim, setOzel } = useDonemSecimi();
  const { attendance, children, cards } = useAnalitik(aralik, kampusFiltresi(activeLocationId));

  const kampusEtiketi = kampusCiktiEtiketi(locations, activeLocationId) ?? ANALYTICS_METIN.sayfa.tumKampusler;
  const aralikOzeti = ANALYTICS_METIN.donem.aralikOzeti(aralik.from, aralik.to);

  // G113 T8 — grup sayfası: H1 grup adıdır ("Raporlar"), sekme satırı hemen altında; "Analitik"
  // sekmesi bu sayfadır. Eski sayfa başlığı anahtarı (`sayfa.baslik`) mesaj dosyasında kalır.
  const grupEtiketi = SEKME_GRUPLARI.raporlar.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('raporlar')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  return (
    <PageContainer title={grupEtiketi} description={ANALYTICS_METIN.sayfa.aciklama} sekmeler={grupSekmeSatiri}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <DonemSecici secim={secim} aralik={aralik} kirpildi={kirpildi} onSecim={setSecim} onOzel={setOzel} />
          {/* DÜZELTME TURU 1 (Opus bulgusu, düşük): kampüs bilgisi önceden
              etiketsiz basılıyordu — ANALYTICS_METIN.sayfa.kampusEtiketi
              ('Kampüs') hiç tüketilmiyordu, teknik olmayan kullanıcı için
              çıplak okul/kampüs adı belirsizdi. DonemSecici'nin kendi
              Label+değer düzenine (features/analytics/components/donem-
              secici.tsx) uyan bir etiket-üstte/değer-altta blok. */}
          <div className="flex flex-col gap-1.5">
            <Label>{ANALYTICS_METIN.sayfa.kampusEtiketi}</Label>
            <p className="text-caption text-natural-text-secondary">{kampusEtiketi}</p>
          </div>
        </div>
        <YoklamaBlogu sorgu={attendance} aralikOzeti={aralikOzeti} />
        <OgrenciBlogu sorgu={children} aralikOzeti={aralikOzeti} />
        <KartlarBlogu sorgu={cards} aralikOzeti={aralikOzeti} />
      </div>
    </PageContainer>
  );
}
