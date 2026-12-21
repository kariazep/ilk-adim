// apps/web/tests/routes/settings-guncelleme.test.tsx
// Y8-5 kartı P3-3, G16 — Ayarlar → Okul → Güncelleme (GN-43): yükleniyor iskeleti, durum okunamadı + "Tekrar dene",
// okunan durum kartlarda; "Denetle" köprüyü bir kez çağırır ve durumu yeniden sorar. Ayar kabuğu burada yalnız içeriği
// çizer (kabuğun kendisi settings-shell testinde).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { GuncellemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';

vi.mock('../../src/features/settings/components/settings-shell', () => ({
  SettingsShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

import GuncellemeSettingsPage from '../../src/routes/settings/okul/guncelleme';
import { MASAUSTU_METIN } from '../../src/features/masaustu/messages';
import { createQueryClient } from '../../src/lib/query';

const S = MASAUSTU_METIN.guncelleme.sayfa;

const GUNCEL: GuncellemeDurumu = {
  surum: '0.9.0',
  etkin: true,
  asama: 'bos',
  yeniSurum: null,
  notlar: null,
  yuzde: null,
  sonDenetim: null,
  sonHata: null,
  engel: null,
};

function sahteKopru(d: () => Promise<GuncellemeDurumu | null>) {
  const kopru = {
    guncellemeDurumu: vi.fn(d),
    guncellemeDenetle: vi.fn(async (): Promise<GuncellemeDurumu | null> => ({ ...GUNCEL, sonHata: 'baglanti' })),
    guncellemeKur: vi.fn(() => new Promise<never>(() => undefined)),
  };
  window.ilkadim = kopru as unknown as IlkadimKoprusu;
  return kopru;
}

function ciz() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <GuncellemeSettingsPage />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  delete window.ilkadim;
});

describe('Güncelleme sayfası — durumlar (GN-43)', () => {
  it('GN-43 — yükleniyor: iskelet bölgesi, köprü yanıtlamadan içerik yok', async () => {
    sahteKopru(() => new Promise(() => undefined));
    ciz();
    expect(await screen.findByRole('status', { name: S.yukleniyor })).toBeInTheDocument();
    expect(screen.queryByText(S.surumBaslik)).toBeNull();
  });

  it.each<[string, () => Promise<GuncellemeDurumu | null>]>([
    ['köprü fırlatır', async () => Promise.reject(new Error('kanal'))],
    ['köprü null döner', async () => null],
  ])('GN-43 — %s: "okunamadı" ve "Tekrar dene" yeniden sorar', async (_ad, ilk) => {
    const user = userEvent.setup();
    let kez = 0;
    const kopru = sahteKopru(async () => {
      kez += 1;
      return kez === 1 ? ilk() : GUNCEL;
    });
    ciz();
    expect(await screen.findByText(S.okunamadi)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Tekrar dene/ }));
    expect(await screen.findByText(S.durumlar.guncel)).toBeInTheDocument();
    expect(kopru.guncellemeDurumu).toHaveBeenCalledTimes(2);
  });

  it('GN-43 — güncel: kartlar çizilir', async () => {
    sahteKopru(async () => GUNCEL);
    ciz();
    expect(await screen.findByText(S.durumlar.guncel)).toBeInTheDocument();
    expect(screen.getByText(S.henuzDenetlenmedi)).toBeInTheDocument();
  });

  it('GN-43 — "Denetle" köprüyü bir kez çağırır ve durumu yeniden sorar; elle denetimin hatası sayfada', async () => {
    const user = userEvent.setup();
    let hata = false;
    const kopru = sahteKopru(async () => (hata ? { ...GUNCEL, sonHata: 'baglanti' as const } : GUNCEL));
    kopru.guncellemeDenetle.mockImplementation(async () => {
      hata = true;
      return { ...GUNCEL, sonHata: 'baglanti' };
    });
    ciz();
    await user.click(await screen.findByRole('button', { name: new RegExp(S.denetle) }));
    expect(await screen.findByRole('alert')).toHaveTextContent(S.hatalar.baglanti);
    expect(kopru.guncellemeDenetle).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(kopru.guncellemeDurumu).toHaveBeenCalledTimes(2));
  });

  it('GN-43 — köprü yokken "okunamadı"', async () => {
    ciz();
    expect(await screen.findByText(S.okunamadi)).toBeInTheDocument();
  });
});
