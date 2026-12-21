// apps/web/src/routes/dev/showcase/stat-delta-section.tsx — G87 Dalga B
// Sonnet-A (spec §0 K11). StatDelta vitrini: dört yön (artis/azalis/sabit/
// yok) × iki `iyiYon` (artis/azalis) — `ilerleme-cubugu-section.tsx`
// ControlGroup/ExampleCard kalıbı AYNEN. Metinler burada SABİT (showcase
// DEMO verisi — ürün metni DEĞİL, `ANALYTICS_METIN`den GELMEZ; bu dosya
// TAMAMEN STATİK, hiçbir hook/sorgu taşımaz — `tests/ui/showcase.test.tsx`
// TÜM bölümleri QueryClientProvider OLMADAN aynı anda render eder).
import type { ReactNode } from 'react';
import type { DeltaYon } from '@shared/analytics';
import { StatDelta, type DeltaMetinleri } from '../../../components/ui/stat-delta';

function ExampleCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
    </div>
  );
}

const DEMO_METINLER: DeltaMetinleri = {
  artis: 'artış',
  azalis: 'azalış',
  sabit: 'değişim yok',
  yok: 'karşılaştırma yok',
};

const YONLER: { yon: DeltaYon; yuzde: number | null }[] = [
  { yon: 'artis', yuzde: 12.5 },
  { yon: 'azalis', yuzde: 3 },
  { yon: 'sabit', yuzde: 0.02 },
  { yon: 'yok', yuzde: null },
];

function Matris({ iyiYon }: { iyiYon: 'artis' | 'azalis' }) {
  return (
    <ControlGroup title={`iyiYon="${iyiYon}"`}>
      {YONLER.map(({ yon, yuzde }) => (
        <ExampleCard key={yon} title={`yon="${yon}"`}>
          <StatDelta
            label="Katılım oranı"
            value="%82,4"
            delta={{ yuzde, yon }}
            iyiYon={iyiYon}
            deltaEtiketi="önceki döneme göre"
            deltaMetinleri={DEMO_METINLER}
          />
        </ExampleCard>
      ))}
    </ControlGroup>
  );
}

export default function StatDeltaSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        StatDelta — Stat üzerine yön oku + yüzde + karşılaştırma etiketi (spec §0 K11); ton
        `iyiYon`e göre success/danger döner, sabit/yok her zaman nötr kalır.
      </p>
      <div className="mt-6">
        <Matris iyiYon="artis" />
        <Matris iyiYon="azalis" />
      </div>
    </div>
  );
}
