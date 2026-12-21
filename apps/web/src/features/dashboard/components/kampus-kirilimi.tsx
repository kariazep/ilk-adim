import { formatTutar } from '@shared/fees';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import type { LocationRow } from '../../locations/api';
import type { DashboardStatsByLocationRow } from '../api';
import { DASHBOARD_METIN } from '../messages';
import { KampusRozeti } from '../../../routes/classes';

// features/dashboard/components/kampus-kirilimi.tsx — G20 Faz 5 (Blok B, B3):
// çok kampüslü org + "Tüm kampüsler" seçiliyken manşetin (v_dashboard_stats,
// DEĞİŞMEDİ) ALTINDA gösterilen kampüs kırılım tablosu. G93-C-2'den beri
// gövde `VeriTablosu`ya taşındı — yeni bir grafik türü veya DataTable
// AÇILMADI (kart açık gereği).
//
// Öğrenci, yoklama ve aidat kolonları her zaman çizilir.
export interface KampusKirilimiProps {
  rows: DashboardStatsByLocationRow[];
  locations: LocationRow[];
}

export function KampusKirilimi({ rows, locations }: KampusKirilimiProps) {
  const { kirilim } = DASHBOARD_METIN;
  const kampusAdi = new Map(locations.map((l) => [l.id, l.name]));
  // locations sırası (alfabetik, useLocations'ın kendi sıralaması) — kırılım
  // satırları HER ZAMAN bu sırayla render edilir, RPC/view dönüş sırasına
  // bağlı KALINMAZ (locations picker'ıyla TUTARLI görünüm).
  const rowByLocation = new Map(rows.map((r) => [r.locationId, r]));

  return (
    <Card data-testid="dashboard-kirilim-karti">
      <CardHeader>
        <CardTitle>{kirilim.baslik}</CardTitle>
        <p className="text-caption text-natural-text-secondary">{kirilim.aciklama}</p>
      </CardHeader>
      <CardContent>
        <VeriTablosu
          etiket={kirilim.baslik}
          kolonlar={[
            kirilim.kolonlar.kampus,
            kirilim.kolonlar.aktifCocuk,
            kirilim.kolonlar.sinif,
            kirilim.kolonlar.bugunGeldi,
            kirilim.kolonlar.bugunGelmedi,
            kirilim.kolonlar.gecikenFatura,
            kirilim.kolonlar.buAyTahsilat,
          ]}
          kartlar={locations.map((loc) => {
            const veri = rowByLocation.get(loc.id);
            if (!veri) return null;
            const kampusAdiMetni = kampusAdi.get(loc.id) ?? loc.name;
            return (
              <VeriKarti
                key={loc.id}
                baslik={<KampusRozeti>{kampusAdiMetni}</KampusRozeti>}
                ariaLabel={kampusAdiMetni}
                alanlar={[
                  { etiket: kirilim.kolonlar.aktifCocuk, deger: <span className="tabular-nums">{veri.activeChildren}</span> },
                  { etiket: kirilim.kolonlar.sinif, deger: <span className="tabular-nums">{veri.classCount}</span> },
                  { etiket: kirilim.kolonlar.bugunGeldi, deger: <span className="tabular-nums">{veri.todayPresent}</span> },
                  { etiket: kirilim.kolonlar.bugunGelmedi, deger: <span className="tabular-nums">{veri.todayAbsent}</span> },
                  { etiket: kirilim.kolonlar.gecikenFatura, deger: <span className="tabular-nums">{veri.overdueInvoices}</span> },
                  { etiket: kirilim.kolonlar.buAyTahsilat, deger: <span className="tabular-nums">{formatTutar(veri.monthCollected)}</span> },
                ]}
              />
            );
          })}
        >
          {locations.map((loc) => {
            const veri = rowByLocation.get(loc.id);
            if (!veri) return null;
            return (
              <tr key={loc.id} className="border-b border-natural-border-subtle last:border-b-0">
                <td className="px-4 py-3">
                  <KampusRozeti>{kampusAdi.get(loc.id) ?? loc.name}</KampusRozeti>
                </td>
                <td className="px-4 py-3 text-body text-natural-text">{veri.activeChildren}</td>
                <td className="px-4 py-3 text-body text-natural-text">{veri.classCount}</td>
                <td className="px-4 py-3 text-body text-natural-text">{veri.todayPresent}</td>
                <td className="px-4 py-3 text-body text-natural-text">{veri.todayAbsent}</td>
                <td className="px-4 py-3 text-body text-natural-text">{veri.overdueInvoices}</td>
                <td className="px-4 py-3 text-body text-natural-text">{formatTutar(veri.monthCollected)}</td>
              </tr>
            );
          })}
        </VeriTablosu>
      </CardContent>
    </Card>
  );
}
