import { forwardRef } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { DeltaYon } from '@shared/analytics';
import { cn } from '../../lib/cn';
import { Stat, type StatProps } from './stat';

// components/ui/stat-delta.tsx — G87 Dalga B Sonnet-A (spec §0 K11, plan
// "Arayüzler" + "Dalga B — Sonnet-A"). `Stat`i SARAR (kopyalamaz), delta
// SATIRINI kaydırmaz.
//
// KARAR (gövde tasarımı, görev kartı adım 3 — HANGİSİNİ seçersen seç
// gerekçelendir): delta satırı Stat'ın kendi `hint` yuvasına DEĞİL, `action`
// yuvasına (kart altbilgisi, sağa yaslı — stat.tsx'teki `action` bloğu) render edilir.
// Gerekçe: `hint` DÜZ bir string alır (stat.tsx'teki `hint` dalı yalnız `<p>` basar) —
// delta satırı ise yön ikonu + renkli yüzde/metni TEK satırda taşımalı
// (ikon rengi tona göre değişir), bu JSX gerektirir ve `hint` bunu
// KARŞILAMAZ. Çağıranın kendi (isteğe bağlı) `hint` metni varsa DOKUNULMADAN
// `Stat`e geçirilir — iki yuva (hint / action) birbirinin YERİNİ TUTMAZ,
// AYNI kartta bir arada bulunabilir.
//
// `components/ui/*` `features/`'ı İTHAL ETMEZ (design-guard "ui yön
// bekçisi") — bu yüzden TÜM metin prop'tan gelir (`deltaEtiketi` +
// `deltaMetinleri`), bileşen ham Türkçe TAŞIMAZ; `@shared/analytics`
// yalnız TİP olarak (`import type`) ithal edilir (zod DEĞER olarak asla
// bu dosyaya girmez).
export interface DeltaMetinleri {
  artis: string;
  azalis: string;
  sabit: string;
  yok: string;
}

export interface StatDeltaProps extends Omit<StatProps, 'hint'> {
  delta: { yuzde: number | null; yon: DeltaYon };
  iyiYon?: 'artis' | 'azalis';
  deltaEtiketi: string;
  deltaMetinleri: DeltaMetinleri;
  hint?: string;
}

const YON_IKONU: Record<DeltaYon, typeof TrendingUp> = {
  artis: TrendingUp,
  azalis: TrendingDown,
  sabit: Minus,
  yok: Minus,
};

// Bu dosyanın KENDİ yüzde biçimlendiricisi — `features/analytics/messages.ts`
// `yuzdeMetni`İLE AYNI tr-TR biçim (`turkce-yerel-guard` — 'en-…' locale
// YASAK), ama BİLEREK BAĞIMSIZ bir kopya: `components/ui/*` `features/`'ı
// ithal EDEMEZ. `Math.abs` — yön zaten ikon+kelimeyle taşındığından yüzde
// İŞARETSİZ gösterilir (ör. %12,5 azalış → "▼ %12,5 azalış", "-%12,5" DEĞİL).
function yuzdeSayisi(yuzde: number): string {
  return Math.abs(yuzde).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function tonSinifi(yon: DeltaYon, iyiYon?: 'artis' | 'azalis'): string {
  if (yon === 'sabit' || yon === 'yok') return 'text-natural-text-muted';
  if (!iyiYon) return 'text-natural-text-muted';
  return yon === iyiYon ? 'text-semantic-success' : 'text-semantic-danger';
}

export const StatDelta = forwardRef<HTMLDivElement, StatDeltaProps>(
  ({ delta, iyiYon, deltaEtiketi, deltaMetinleri, hint, ...statProps }, ref) => {
    const Ikon = YON_IKONU[delta.yon];
    const tonSinif = tonSinifi(delta.yon, iyiYon);
    const yonMetni = deltaMetinleri[delta.yon];
    // `yok` durumunda yüzde HİÇ basılmaz (görev kartı adım 3) — ne görünür
    // metinde ne de aria-label'da.
    const yuzdeGorunur = delta.yuzde !== null ? `%${yuzdeSayisi(delta.yuzde)}` : null;
    const ariaEtiket = `${deltaEtiketi} — ${yonMetni}${yuzdeGorunur ? ` ${yuzdeGorunur}` : ''}`;

    return (
      <Stat
        ref={ref}
        {...statProps}
        hint={hint}
        action={
          <div
            role="status"
            aria-label={ariaEtiket}
            className={cn('flex items-center gap-1.5 text-caption font-semibold', tonSinif)}
          >
            <Ikon size={14} aria-hidden />
            {yuzdeGorunur ? <span aria-hidden>{yuzdeGorunur}</span> : null}
            <span aria-hidden className="font-normal text-natural-text-muted">
              {yonMetni}
            </span>
          </div>
        }
      />
    );
  },
);
StatDelta.displayName = 'StatDelta';
