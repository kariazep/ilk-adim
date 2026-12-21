import { useMemo } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type { TooltipContentProps } from 'recharts';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';
import type { AnalyticsAttendance } from '@shared/analytics';
import { grafikTemelRenkleri } from '../../../lib/grafik-renk';
import { useTheme } from '../../../hooks/use-theme';
import { ANALYTICS_METIN } from '../messages';

// features/analytics/components/grafikler.tsx — G87 Dalga B Sonnet-A (spec
// §0 K10). recharts'ın İKİNCİ ve SON izinli dosyası (`features/finance/
// components/finans-grafikler.tsx` TEK diğer tüketici). Bu dosya YALNIZ
// Sonnet-B'nin blok bileşenlerinden `React.lazy(() => import('./grafikler')
// .then((m) => ({ default: m.KatilimSerisi })))` kalıbıyla yüklenir — bir
// ROTA CHUNK'IDIR, ilk yükleme paketini ETKİLEMEZ.
//
// `finans-grafikler.tsx`in tema-dinleyici + tooltip kalıbı AYNEN: `useTheme`
// + `useMemo(() => { void tema; return grafikTemelRenkleri(); }, [tema])` —
// `.dark` sınıfı değişince renkler CSS token'larından TAZE okunur (G17 T37
// notu, finans-grafikler.tsx dosya başı yorumu).
function useGrafikRenk() {
  const { tema } = useTheme();
  return useMemo(() => {
    void tema;
    return grafikTemelRenkleri();
  }, [tema]);
}

function GrafikTooltip({ active, payload, label }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-2xl border border-natural-border bg-natural-surface-raised px-3 py-2 shadow-popover">
      {label !== undefined ? <p className="text-caption font-semibold text-natural-text">{label}</p> : null}
      {payload.map((entry) => (
        <p key={String(entry.dataKey ?? entry.name)} className="text-caption text-natural-text-secondary">
          {entry.name}: {String(entry.value ?? '')}
        </p>
      ))}
    </div>
  );
}

export function KatilimSerisi({ seri }: { seri: AnalyticsAttendance['seri'] }) {
  const renk = useGrafikRenk();
  return (
    <div className="h-64 w-full" data-testid="analitik-grafik-katilim">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={seri} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="analitikKatilimGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={renk.basari} stopOpacity={0.4} />
              <stop offset="95%" stopColor={renk.basari} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={renk.izgara} opacity={0.4} />
          <XAxis dataKey="gun" tick={{ fontSize: 12, fill: renk.eksenMetni }} />
          <YAxis tickFormatter={(deger: number) => `%${deger}`} tick={{ fontSize: 12, fill: renk.eksenMetni }} />
          <Tooltip content={(props) => <GrafikTooltip {...props} />} />
          <Area
            type="monotone"
            dataKey="oran"
            name={ANALYTICS_METIN.yoklama.katilimOrani}
            stroke={renk.basari}
            strokeWidth={3}
            fillOpacity={1}
            fill="url(#analitikKatilimGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function YeniKayitSerisi({ seri }: { seri: { ay: string; sayi: number }[] }) {
  const renk = useGrafikRenk();
  return (
    <div className="h-64 w-full" data-testid="analitik-grafik-yeni-kayit">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={seri} margin={{ top: 10, right: 10, left: 10, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={renk.izgara} opacity={0.4} />
          <XAxis dataKey="ay" tick={{ fontSize: 12, fill: renk.eksenMetni }} />
          <YAxis tick={{ fontSize: 12, fill: renk.eksenMetni }} allowDecimals={false} />
          <Tooltip content={(props) => <GrafikTooltip {...props} />} />
          <Bar
            dataKey="sayi"
            name={ANALYTICS_METIN.ogrenci.yeniKayit}
            fill={renk.bar}
            radius={[10, 10, 0, 0]}
            maxBarSize={50}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DagilimCubugu({ satirlar }: { satirlar: { etiket: string; deger: number }[] }) {
  const renk = useGrafikRenk();
  return (
    <div className="h-64 w-full" data-testid="analitik-grafik-dagilim">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={satirlar} layout="vertical" margin={{ top: 10, right: 10, left: 10, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={renk.izgara} opacity={0.4} />
          <XAxis type="number" tick={{ fontSize: 12, fill: renk.eksenMetni }} allowDecimals={false} />
          {/* G93-E (Görev B2) — eksen yazısı 11→12px büyüdü; kategori
              etiketleri (metin, sayısal tik'ten daha kırpılmaya yatkın)
              kesilmesin diye genişlik +8. */}
          <YAxis dataKey="etiket" type="category" width={108} tick={{ fontSize: 12, fill: renk.eksenMetni }} />
          <Tooltip content={(props) => <GrafikTooltip {...props} />} />
          <Bar
            dataKey="deger"
            name={ANALYTICS_METIN.excel.ogrenci.kolon.sayi}
            fill={renk.bar}
            radius={[0, 10, 10, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
