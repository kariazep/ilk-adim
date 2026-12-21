// apps/web/tests/features/distribution/taslak-karsilastir-dialog.test.tsx —
// G88 Dalga C (Sonnet-B; görev kartı ADIM 14). SAF/sunum bileşeni testi —
// hook/context/mock YOK (`@shared/class-distribution`in GERÇEK
// `taslaklariKarsilastir`i çağrılır, `sinif-karti.test.tsx` İLE AYNI ilke).
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TaslakKarsilastirDialog } from '../../../src/features/distribution/components/taslak-karsilastir-dialog';
import { DISTRIBUTION_METIN } from '../../../src/features/distribution/messages';
import type { DistributionDraftResult } from '../../../src/features/distribution/api';

const M = DISTRIBUTION_METIN.karsilastir;

function sonucA(): DistributionDraftResult {
  return {
    yerlesen: [
      { childId: 'child-1', classId: 'class-1' }, // aynı (A ve B'de de class-1)
      { childId: 'child-2', classId: 'class-2' }, // taşınan (B'de class-3)
      { childId: 'child-3', classId: 'class-1' }, // yalnız A'da (B'de yok)
    ],
  };
}

function sonucB(): DistributionDraftResult {
  return {
    yerlesen: [
      { childId: 'child-1', classId: 'class-1' },
      { childId: 'child-2', classId: 'class-3' },
      { childId: 'child-4', classId: 'class-2' }, // yalnız B'de (A'da yok)
    ],
  };
}

describe('TaslakKarsilastirDialog', () => {
  it('özet sayıları doğru render edilir (aynı=1, taşınan=1, yalnızA=1, yalnızB=1)', () => {
    render(
      <TaslakKarsilastirDialog a={sonucA()} b={sonucB()} cocukAdlari={{}} sinifAdlari={{}} open onOpenChange={vi.fn()} />,
    );

    expect(screen.getByText(M.ozetAyni(1))).toBeInTheDocument();
    expect(screen.getByText(M.ozetTasinan(1))).toBeInTheDocument();
    expect(screen.getByText(M.ozetYalnizA(1))).toBeInTheDocument();
    expect(screen.getByText(M.ozetYalnizB(1))).toBeInTheDocument();
  });

  it('taşınan tablosunda çocuk/sınıf adları haritadan gösterilir', () => {
    render(
      <TaslakKarsilastirDialog
        a={sonucA()}
        b={sonucB()}
        cocukAdlari={{ 'child-2': 'Ayşe Yılmaz' }}
        sinifAdlari={{ 'class-2': 'Kelebekler', 'class-3': 'Papatyalar' }}
        open
        onOpenChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Ayşe Yılmaz')).toBeInTheDocument();
    expect(screen.getByText('Kelebekler')).toBeInTheDocument();
    expect(screen.getByText('Papatyalar')).toBeInTheDocument();
  });

  it('haritada olmayan id HAM (id) gösterilir (geri düşüş)', () => {
    render(
      <TaslakKarsilastirDialog a={sonucA()} b={sonucB()} cocukAdlari={{}} sinifAdlari={{}} open onOpenChange={vi.fn()} />,
    );

    expect(screen.getByText('child-2')).toBeInTheDocument();
    expect(screen.getByText('class-2')).toBeInTheDocument();
    expect(screen.getByText('class-3')).toBeInTheDocument();
  });

  it('fark yokken (taşınan boş) karsilastir.bos metni gösterilir', () => {
    const ayni: DistributionDraftResult = { yerlesen: [{ childId: 'child-1', classId: 'class-1' }] };
    render(<TaslakKarsilastirDialog a={ayni} b={ayni} cocukAdlari={{}} sinifAdlari={{}} open onOpenChange={vi.fn()} />);

    expect(screen.getByText(M.bos)).toBeInTheDocument();
  });

  it('open={false} iken içerik render EDİLMEZ (negatif)', () => {
    render(
      <TaslakKarsilastirDialog
        a={sonucA()}
        b={sonucB()}
        cocukAdlari={{}}
        sinifAdlari={{}}
        open={false}
        onOpenChange={vi.fn()}
      />,
    );

    expect(screen.queryByText(M.baslik)).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
