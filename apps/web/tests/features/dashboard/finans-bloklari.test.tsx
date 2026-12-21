// apps/web/tests/features/dashboard/finans-bloklari.test.tsx
// G93-A Görev A4 — GelirGiderMiniGrafik: ay sarmalayıcısı h-full + yüzde
// yükseklik + tüm aylar sıfırken boş metin (teknik-mimari.md §9.3, plan
// docs/superpowers/plans/2026-09-24-g93-a-kabuk-kirilim.md Görev A4).
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GelirGiderMiniGrafik } from '../../../src/features/dashboard/components/finans-bloklari';
import { DASHBOARD_METIN } from '../../../src/features/dashboard/messages';
import { ayEtiketi } from '../../../src/features/finance/api';
import { formatTutar } from '@shared/fees';

const ay = (ay: string, gelir: number, gider: number) => ({ ay, gelir, gider });

describe('GelirGiderMiniGrafik — G93-A', () => {
  it('ay sarmalayıcısı h-full taşır ve veri olan ayın çubuğu yüzde yükseklik alır', () => {
    const K = DASHBOARD_METIN.kurucu.finans;
    render(<GelirGiderMiniGrafik ozet={{ aylik: [ay('2026-08', 0, 0), ay('2026-09', 5000, 0)] } as never} />);
    for (const a of ['2026-08', '2026-09']) {
      expect(screen.getByTitle(ayEtiketi(a)).className).toMatch(/\bh-full\b/);
    }
    const gelirCubugu = screen.getByTitle(`${K.gelir} (${ayEtiketi('2026-09')}): ${formatTutar(5000)}`);
    expect(gelirCubugu.getAttribute('style')).toContain('height: 100%');
  });

  it('tüm aylar sıfırsa çubuk yerine boş metin gösterir', () => {
    render(<GelirGiderMiniGrafik ozet={{ aylik: [ay('2026-08', 0, 0), ay('2026-09', 0, 0)] } as never} />);
    expect(screen.getByText(DASHBOARD_METIN.kurucu.finans.bos)).toBeInTheDocument();
    expect(screen.queryAllByTitle(/2026/)).toHaveLength(0);
  });
});
