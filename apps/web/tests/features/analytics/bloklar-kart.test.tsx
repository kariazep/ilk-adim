// apps/web/tests/features/analytics/bloklar-kart.test.tsx — G93-C-2
// Sonnet-B. Kanca vi.mock ile true → `OgrenciBlogu`/`YoklamaBlogu` İÇİNDEKİ
// tabloların YALNIZ kart listesini render eder. Mock/fikstür kalıbı
// bloklar.test.tsx'ten AYNEN kopyalandı; o dosyaya DOKUNULMADI ve AYRICA
// aynen yeşil.
import { describe, it, expect, vi } from 'vitest';
import type { ReactElement } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { AnalyticsAttendance, AnalyticsChildren } from '@shared/analytics';

vi.mock('../../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));
vi.mock('../../../src/features/analytics/components/grafikler', () => ({
  KatilimSerisi: () => <div data-testid="grafik-katilim" />,
  YeniKayitSerisi: () => <div data-testid="grafik-yeni-kayit" />,
  DagilimCubugu: () => <div data-testid="grafik-dagilim" />,
}));
vi.mock('../../../src/lib/excel', () => ({
  bosWorkbook: vi.fn().mockResolvedValue({}),
  sayfaEkle: vi.fn(),
  workbookIndir: vi.fn().mockResolvedValue(undefined),
}));

import { ANALYTICS_METIN } from '../../../src/features/analytics/messages';
import { YoklamaBlogu } from '../../../src/features/analytics/components/yoklama-blogu';
import { OgrenciBlogu } from '../../../src/features/analytics/components/ogrenci-blogu';

function sorguHazir<T>(data: T): UseQueryResult<T, Error> {
  return {
    data,
    isPending: false,
    isError: false,
    isSuccess: true,
    error: null,
    refetch: vi.fn(),
    status: 'success',
  } as unknown as UseQueryResult<T, Error>;
}

function renderRotali(ui: ReactElement) {
  const router = createMemoryRouter([{ path: '/', element: ui }], { initialEntries: ['/'] });
  return render(<RouterProvider router={router} />);
}

const ARALIK_OZETI = '1-30 Eylül 2026';

const OGRENCI_HAZIR: AnalyticsChildren = {
  ozet: { aktif: 24, yeni_kayit: 3, onceki_yeni_kayit: 1 },
  yeni_kayit_seri: [{ ay: '2026-09', sayi: 3 }],
  durum: { active: 24, on_leave: 1, graduated: 0, left: 0 },
  yas_grubu: [],
  kampus: [],
  doluluk: [
    { class_id: 'class-1', name: 'Kelebekler', capacity: 10, mevcut: 12 },
    { class_id: 'class-2', name: 'Arılar', capacity: 8, mevcut: 5 },
  ],
};

const YOKLAMA_HAZIR: AnalyticsAttendance = {
  ozet: { oran: 92, onceki_oran: 80, isaretli_gun: 10, okul_gunu: 12 },
  seri: [{ gun: '2026-09-01', present: 8, late: 1, excused: 1, absent: 0, oran: 90 }],
  siniflar: [{ class_id: 'class-1', name: 'Kelebekler', oran: 92, kayit: 10 }],
  devamsizlar: [{ child_id: 'child-1', ad: 'Ali Veli', absent: 3, excused: 1 }],
  mazeret: { pending: 2, approved: 1, rejected: 0 },
};

describe('OgrenciBlogu — doluluk tablosu kart görünümü (useKartGorunumu true)', () => {
  it('2 sınıf → role=list içinde 2 listitem, tablo YOK; aşım rozeti doğru satırda', async () => {
    renderRotali(<OgrenciBlogu sorgu={sorguHazir(OGRENCI_HAZIR)} aralikOzeti={ARALIK_OZETI} />);

    const liste = await screen.findByRole('list', { name: ANALYTICS_METIN.ogrenci.dolulukBaslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(within(liste).queryByRole('table')).not.toBeInTheDocument();

    const kelebeklerKarti = kartlar.find((k) => within(k).queryByText('Kelebekler')) as HTMLElement;
    expect(within(kelebeklerKarti).getByText(ANALYTICS_METIN.ogrenci.kapasiteAsimi)).toBeInTheDocument();
    const arilarKarti = kartlar.find((k) => within(k).queryByText('Arılar')) as HTMLElement;
    expect(within(arilarKarti).queryByText(ANALYTICS_METIN.ogrenci.kapasiteAsimi)).not.toBeInTheDocument();
  });
});

describe('YoklamaBlogu — sınıflar + devamsızlar tablosu kart görünümü (useKartGorunumu true)', () => {
  it('sınıflar bloğu → 1 listitem, tablo YOK', async () => {
    renderRotali(<YoklamaBlogu sorgu={sorguHazir(YOKLAMA_HAZIR)} aralikOzeti={ARALIK_OZETI} />);

    const liste = await screen.findByRole('list', { name: ANALYTICS_METIN.yoklama.siniflarBaslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(1);
    expect(within(kartlar[0]).getByText('Kelebekler')).toBeInTheDocument();
    expect(within(liste).queryByRole('table')).not.toBeInTheDocument();
  });

  it('devamsızlar bloğu → 1 listitem, tablo YOK', async () => {
    renderRotali(<YoklamaBlogu sorgu={sorguHazir(YOKLAMA_HAZIR)} aralikOzeti={ARALIK_OZETI} />);

    const liste = await screen.findByRole('list', { name: ANALYTICS_METIN.yoklama.devamsizlarBaslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(1);
    expect(within(kartlar[0]).getByText('Ali Veli')).toBeInTheDocument();
    expect(within(liste).queryByRole('table')).not.toBeInTheDocument();
  });
});
