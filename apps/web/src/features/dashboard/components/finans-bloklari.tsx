import { EXPENSE_CATEGORIES, type FinanceSummary } from '@shared/finance';
import { formatTutar } from '@shared/fees';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Stat } from '../../../components/ui/stat';
import { EmptyState } from '../../../components/ui/empty-state';
import { DASHBOARD_METIN } from '../messages';
import { ayEtiketi } from '../../finance/api';

// features/dashboard/components/finans-bloklari.tsx — G30 Faz 3 (§2/§4):
// Kurucu'nun (owner) gelir-gider mini grafiği + Muhasebeci'nin (accounting)
// tahsilat özeti + kategori kırılımı. `FinanceSummary` (fetchFinanceSummary,
// features/finance/api.ts) TEK veri kaynağı — recharts KULLANILMAZ (kart
// §4 AYNEN "recharts importu finans-grafikler.tsx dışına ÇIKAMAZ"), her
// ikisi de SAF div + yükseklik/genişlik yüzdesi + `title` ipucu.

export function GelirGiderMiniGrafik({ ozet }: { ozet: FinanceSummary | undefined }) {
  const K = DASHBOARD_METIN.kurucu.finans;
  // Hiç aylık veri yoksa (yeni org, hiç işlem yok) BU İSTEĞE BAĞLI bloğu
  // HİÇ render ETMEYİZ — Dikkat Gerektirenler'in aynı "içerik yoksa gizle"
  // ilkesi (bu bir K2-tarzı zorunlu boş-durum DEĞİL, tamamlayıcı bir widget).
  if (!ozet || ozet.aylik.length === 0) return null;

  // G93-A Görev A4 — tüm aylar sıfırsa (yeni org, hiç işlem yok) çubukların
  // hepsi `height: 0%` çizilip görsel olarak boş bir grafik gibi duruyordu;
  // bunun yerine açık bir boş-durum metni gösterilir.
  const hepsiSifir = ozet.aylik.every((a) => a.gelir === 0 && a.gider === 0);
  const maksimum = Math.max(1, ...ozet.aylik.flatMap((a) => [a.gelir, a.gider]));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{K.baslik}</CardTitle>
      </CardHeader>
      <CardContent>
        {hepsiSifir ? (
          <p className="text-body text-natural-text-secondary">{K.bos}</p>
        ) : (
          <>
            <div className="flex h-24 items-end gap-2">
              {ozet.aylik.map((satir) => (
                <div key={satir.ay} className="flex h-full flex-1 items-end gap-0.5" title={ayEtiketi(satir.ay)}>
                  <div
                    className="flex-1 rounded-t bg-semantic-success"
                    style={{ height: `${Math.round((satir.gelir / maksimum) * 100)}%` }}
                    title={`${K.gelir} (${ayEtiketi(satir.ay)}): ${formatTutar(satir.gelir)}`}
                  />
                  <div
                    className="flex-1 rounded-t bg-semantic-danger"
                    style={{ height: `${Math.round((satir.gider / maksimum) * 100)}%` }}
                    title={`${K.gider} (${ayEtiketi(satir.ay)}): ${formatTutar(satir.gider)}`}
                  />
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-4 text-caption text-natural-text-secondary">
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-full bg-semantic-success" />
                {K.gelir}
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-full bg-semantic-danger" />
                {K.gider}
              </span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function TahsilatOzeti({ ozet }: { ozet: FinanceSummary | undefined }) {
  const K = DASHBOARD_METIN.muhasebeci.tahsilat;
  if (!ozet) return null;
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-subtitle font-semibold text-natural-text">{K.baslik}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={K.toplamGelir} value={formatTutar(ozet.toplam_gelir)} tone="success" />
        <Stat label={K.toplamGider} value={formatTutar(ozet.toplam_gider)} tone="danger" />
        <Stat label={K.net} value={formatTutar(ozet.net)} />
        <Stat label={K.tahsilatOrani} value={`%${ozet.tahsilat_orani}`} />
      </div>
    </div>
  );
}

export function KategoriKirilimi({ ozet }: { ozet: FinanceSummary | undefined }) {
  const K = DASHBOARD_METIN.muhasebeci.kategori;
  if (!ozet) return null;

  const etiketler = new Map(EXPENSE_CATEGORIES.map((c) => [c.slug, c.etiket]));
  const satirlar = ozet.kategori_dagilimi.filter((s) => s.toplam > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{K.baslik}</CardTitle>
      </CardHeader>
      <CardContent>
        {satirlar.length === 0 ? (
          <EmptyState title={K.bos.baslik} description={K.bos.aciklama} />
        ) : (
          <ul className="flex flex-col gap-2">
            {satirlar.map((satir) => {
              const maksimum = Math.max(1, ...satirlar.map((s) => s.toplam));
              const yuzde = Math.round((satir.toplam / maksimum) * 100);
              return (
                <li key={satir.category} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-caption text-natural-text-secondary">
                    <span>{etiketler.get(satir.category) ?? satir.category}</span>
                    <span className="tabular-nums">{formatTutar(satir.toplam)}</span>
                  </div>
                  <div
                    className="h-2 rounded-full bg-natural-hover"
                    title={`${etiketler.get(satir.category) ?? satir.category}: ${formatTutar(satir.toplam)}`}
                  >
                    <div className="h-2 rounded-full bg-natural-accent" style={{ width: `${yuzde}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
