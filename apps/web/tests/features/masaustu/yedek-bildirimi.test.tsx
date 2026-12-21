// apps/web/tests/features/masaustu/yedek-bildirimi.test.tsx
// Y8-3 kartı P3-3, G14 — `YedekBildirimi` (yedek uyarı şeridi): YE-1. Üç uyarı ayrı metin ve ayrı eylemle çizilir;
// uyarı yokken şerit yok; "30 gün sonra hatırlat" başarısızsa şerit kalır. Metinler `MASAUSTU_METIN.yedek`.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import type { IlkadimKoprusu, YedekDurumu, YedekUyarisi } from '@shared/masaustu-kopru';

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { toast } from '../../../src/components/ui/toast';
import { YedekBildirimi } from '../../../src/features/masaustu/yedek-bildirimi';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';
import { createQueryClient } from '../../../src/lib/query';

const Y = MASAUSTU_METIN.yedek;

function durum(uyari: YedekUyarisi | null): YedekDurumu {
  return {
    hedef: null,
    sonYedek: { tarih: '2026-12-16T15:00:00.000Z', bayt: 5_000_000 },
    sonKopya: null,
    kopyaBekliyor: false,
    suren: null,
    uyari,
    sonHata: uyari === 'yedek-alinamadi' ? 'yer-yok' : null,
  };
}

function sahteKopru(d: () => Promise<YedekDurumu | null>, ek: Partial<IlkadimKoprusu> = {}) {
  const kopru = {
    yedekDurumu: vi.fn(d),
    yedekAl: vi.fn(async () => ({ tamam: true, kopya: 'tamam' }) as const),
    yedekKlasoruSec: vi.fn(async () => ({ durum: 'secildi' }) as const),
    yedekKlasorunuErtele: vi.fn(async () => true),
    ...ek,
  };
  window.ilkadim = kopru as unknown as IlkadimKoprusu;
  return kopru;
}

function ciz() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <YedekBildirimi />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const serit = () => screen.findByRole('status', { name: Y.seritEtiketi });

beforeEach(() => {
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
});

afterEach(() => {
  delete window.ilkadim;
});

describe('YedekBildirimi — YE-1', () => {
  it('yedek-alinamadi: kendi metni ve "Yeniden dene"; düğme yedek alır', async () => {
    const user = userEvent.setup();
    const kopru = sahteKopru(async () => durum('yedek-alinamadi'));
    ciz();
    const s = await serit();
    expect(within(s).getByText(Y.serit['yedek-alinamadi'])).toBeInTheDocument();
    expect(within(s).queryByRole('button', { name: Y.hatirlat })).toBeNull();
    expect(within(s).queryByRole('button', { name: Y.klasorSec })).toBeNull();
    await user.click(within(s).getByRole('button', { name: Y.yenidenDene }));
    await waitFor(() => expect(kopru.yedekAl).toHaveBeenCalledTimes(1));
  });

  it('klasore-yazilamiyor: kendi metni ve Yedekleme sayfasına bağlantı', async () => {
    sahteKopru(async () => durum('klasore-yazilamiyor'));
    ciz();
    const s = await serit();
    expect(within(s).getByText(Y.serit['klasore-yazilamiyor'])).toBeInTheDocument();
    expect(within(s).getByRole('link', { name: Y.klasoruAc })).toHaveAttribute('href', '/settings/okul/yedekleme');
    expect(within(s).queryByRole('button', { name: Y.yenidenDene })).toBeNull();
    expect(within(s).queryByRole('button', { name: Y.hatirlat })).toBeNull();
  });

  it('klasor-yok: kendi metni, "Klasör seç" ve "30 gün sonra hatırlat"', async () => {
    const user = userEvent.setup();
    const kopru = sahteKopru(async () => durum('klasor-yok'));
    ciz();
    const s = await serit();
    expect(within(s).getByText(Y.serit['klasor-yok'])).toBeInTheDocument();
    expect(Y.hatirlat).toBe('30 gün sonra hatırlat');
    await user.click(within(s).getByRole('button', { name: Y.klasorSec }));
    await waitFor(() => expect(kopru.yedekKlasoruSec).toHaveBeenCalledTimes(1));
    expect(toast.success).toHaveBeenCalledWith(Y.klasorSonuc.secildi);
  });

  it('üç uyarının metinleri birbirinden farklı', () => {
    const metinler = new Set(Object.values(Y.serit));
    expect(metinler.size).toBe(3);
  });

  it.each<[string, () => Promise<YedekDurumu | null>]>([
    ['uyarı yok', async () => durum(null)],
    ['kilit açık değil (null)', async () => null],
    ['köprü fırlatıyor', async () => Promise.reject(new Error('kopru'))],
  ])('%s: şerit çizilmez', async (_ad, d) => {
    const kopru = sahteKopru(d);
    const { container } = ciz();
    await waitFor(() => expect(kopru.yedekDurumu).toHaveBeenCalled());
    await new Promise((coz) => setTimeout(coz, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it('"30 gün sonra hatırlat" başarılıysa durum yeniden okunur ve şerit kalkar', async () => {
    const user = userEvent.setup();
    let ertelendi = false;
    const kopru = sahteKopru(async () => durum(ertelendi ? null : 'klasor-yok'), {
      yedekKlasorunuErtele: vi.fn(async () => {
        ertelendi = true;
        return true;
      }),
    });
    ciz();
    await user.click(within(await serit()).getByRole('button', { name: Y.hatirlat }));
    await waitFor(() => expect(screen.queryByRole('status', { name: Y.seritEtiketi })).toBeNull());
    expect(kopru.yedekKlasorunuErtele).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith(Y.hatirlatilacak);
  });

  it.each<[string, () => Promise<boolean>]>([
    ['false dönerse', async () => false],
    ['fırlatırsa', async () => Promise.reject(new Error('kopru'))],
  ])('"30 gün sonra hatırlat" %s şerit kalır, hata bildirilir, düğme yeniden basılabilir', async (_ad, ertele) => {
    const user = userEvent.setup();
    const kopru = sahteKopru(async () => durum('klasor-yok'), { yedekKlasorunuErtele: vi.fn(ertele) });
    ciz();
    const dugme = within(await serit()).getByRole('button', { name: Y.hatirlat });
    await user.click(dugme);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(Y.islemHatasi));
    expect(screen.getByRole('status', { name: Y.seritEtiketi })).toBeInTheDocument();
    await waitFor(() => expect(dugme).toBeEnabled());
    await user.click(dugme);
    await waitFor(() => expect(kopru.yedekKlasorunuErtele).toHaveBeenCalledTimes(2));
  });
});

// YE-5 (G15): program Google Drive'ın gönderimini göremez. Masaüstü metinlerinin hiçbiri yüklendi / bulut / senkron
// demez; "Google Drive" yalnız klasör önerisinde ve iki bekleme uyarısında geçer.
describe('Yedek metinleri (YE-5)', () => {
  function metinler(dugum: unknown, yol: string, cikti: Array<[string, string]>): Array<[string, string]> {
    if (typeof dugum === 'string') cikti.push([yol, dugum]);
    else if (typeof dugum === 'function') cikti.push([yol, String((dugum as (a: unknown) => unknown)('X'))]);
    else if (dugum && typeof dugum === 'object') {
      for (const [ad, deger] of Object.entries(dugum)) metinler(deger, yol ? `${yol}.${ad}` : ad, cikti);
    }
    return cikti;
  }
  const TUMU = metinler(MASAUSTU_METIN, '', []);

  it('hiçbir masaüstü metni "yüklendi", "bulut" ya da "senkron" demez', () => {
    const yasak = TUMU.filter(([, m]) => /y[üu]klendi|bulut|senkron/i.test(m)).map(([yol]) => yol);
    expect(yasak).toEqual([]);
  });

  it('"Google Drive" yalnız klasör önerisinde ve iki bekleme uyarısında geçer', () => {
    const drive = TUMU.filter(([, m]) => m.includes('Google Drive')).map(([yol]) => yol);
    expect(drive.sort()).toEqual(['yedek.adim.oneri', 'yedek.kapanis.bekleme', 'yedek.sayfa.bekleme']);
  });
});
