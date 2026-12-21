import { formatTutar } from '@shared/fees';
import type { FinanceSummary } from '@shared/finance';
import { Stat } from '../../../components/ui/stat';
import { FINANCE_METIN } from '../messages';

// features/finance/components/finans-istatistik.tsx — Dalga 4 (operasyon)
// Görev 10 Adım 2: 4 istatistik kartı (AidatPanel.tsx :1064-1122 BİREBİR, eski uygulama, silindi;
// components/ui/stat.tsx:Stat KULLANILIR — ham div/renk YOK). Tone eşlemesi
// brief AYNEN: Tahsil `success` / Gider `danger` / Net KOŞULLU (net>=0 ise
// success, değilse danger — kaynağın `(stats.totalCollected -
// totalExpensesSum) >= 0 ? emerald : rose` dalı AYNEN) / Tahsilat Oranı
// `warning`.
export interface FinansIstatistikProps {
  summary: FinanceSummary;
}

export function FinansIstatistik({ summary }: FinansIstatistikProps) {
  const { istatistik } = FINANCE_METIN;
  const net = summary.net;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="finans-istatistik-grid">
      <Stat
        tone="success"
        label={istatistik.tahsilat.etiket}
        value={formatTutar(summary.toplam_gelir)}
        hint={istatistik.tahsilat.alt}
      />
      <Stat
        tone="danger"
        label={istatistik.gider.etiket}
        value={formatTutar(summary.toplam_gider)}
        hint={istatistik.gider.alt}
      />
      <Stat
        tone={net >= 0 ? 'success' : 'danger'}
        label={istatistik.net.etiket}
        value={formatTutar(net)}
        hint={istatistik.net.alt}
      />
      <Stat
        tone="warning"
        label={istatistik.oran.etiket}
        value={`%${Math.round(summary.tahsilat_orani)}`}
        hint={istatistik.oran.alt}
      />
    </div>
  );
}
