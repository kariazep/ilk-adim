// apps/web/tests/features/masaustu/guncelleme-bildirimi.test.tsx
// Y8-5 kartı P3-2, G14 — `GuncellemeBildirimi` (güncelleme şeridi): GN-40. Yalnız aşama `hazir` iken (ve elle denetim
// hatası yokken) çizilir; sürüm numarası ve "Güncelle ve yeniden başlat"; engel varken düğme kapalı ve nedeni yazar.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { GuncellemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import { GuncellemeBildirimi } from '../../../src/features/masaustu/guncelleme-bildirimi';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';
import { createQueryClient } from '../../../src/lib/query';

const U = MASAUSTU_METIN.guncelleme;

function durum(ek: Partial<GuncellemeDurumu> = {}): GuncellemeDurumu {
  return {
    surum: '0.9.0',
    etkin: true,
    asama: 'hazir',
    yeniSurum: '0.9.1',
    notlar: 'Yenilikler',
    yuzde: null,
    sonDenetim: '2026-12-18T09:00:00.000Z',
    sonHata: null,
    engel: null,
    ...ek,
  };
}

function sahteKopru(d: () => Promise<GuncellemeDurumu | null>) {
  const kopru = {
    guncellemeDurumu: vi.fn(d),
    guncellemeDenetle: vi.fn(async () => null),
    guncellemeKur: vi.fn(() => new Promise<never>(() => undefined)),
  };
  window.ilkadim = kopru as unknown as IlkadimKoprusu;
  return kopru;
}

function ciz() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <GuncellemeBildirimi />
    </QueryClientProvider>,
  );
}

const serit = () => screen.findByRole('status', { name: U.seritEtiketi });

afterEach(() => {
  delete window.ilkadim;
});

describe('GuncellemeBildirimi — GN-40', () => {
  it('GN-40 — hazir: sürüm numarası ve etkin düğme; düğme onay penceresini açar', async () => {
    const user = userEvent.setup();
    const kopru = sahteKopru(async () => durum());
    ciz();
    const s = await serit();
    expect(within(s).getByText(U.serit('0.9.1'))).toBeInTheDocument();
    const dugme = within(s).getByRole('button', { name: U.guncelle });
    expect(dugme).toBeEnabled();
    await user.click(dugme);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(kopru.guncellemeKur).not.toHaveBeenCalled();
  });

  it.each(['toren', 'yedek-suruyor'] as const)('GN-40 — engel %s: düğme kapalı, nedeni yazar', async (engel) => {
    sahteKopru(async () => durum({ engel }));
    ciz();
    const s = await serit();
    expect(within(s).getByRole('button', { name: U.guncelle })).toBeDisabled();
    expect(within(s).getByText(U.engeller[engel])).toBeInTheDocument();
  });

  it('GN-40 — iki engelin metni ayrıdır', () => {
    expect(U.engeller.toren).not.toBe(U.engeller['yedek-suruyor']);
  });

  it.each<[string, () => Promise<GuncellemeDurumu | null>]>([
    ['bos', async () => durum({ asama: 'bos', yeniSurum: null, notlar: null })],
    ['denetleniyor', async () => durum({ asama: 'denetleniyor', yeniSurum: null, notlar: null })],
    ['indiriliyor', async () => durum({ asama: 'indiriliyor', yuzde: 40 })],
    ['sonHata dolu', async () => durum({ sonHata: 'baglanti' })],
    ['durum null', async () => null],
    ['köprü fırlatır', async () => Promise.reject(new Error('kanal'))],
  ])('GN-40 — %s: şerit yok', async (_ad, d) => {
    const kopru = sahteKopru(d);
    ciz();
    await waitFor(() => expect(kopru.guncellemeDurumu).toHaveBeenCalled());
    await new Promise((coz) => setTimeout(coz, 20));
    expect(screen.queryByRole('status', { name: U.seritEtiketi })).not.toBeInTheDocument();
  });

  it('GN-40 — köprü yokken şerit yok ve hiçbir şey sorulmaz', () => {
    const { container } = ciz();
    expect(container).toBeEmptyDOMElement();
  });
});
