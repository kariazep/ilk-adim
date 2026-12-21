// apps/web/tests/routes/settings-yedekleme.test.tsx
// Y8-3 kartı P3-3, G15, G16 — Ayarlar → Okul → Yedekleme (YE-2): yükleniyor, hiç yedek yok, hazır, sürüyor, hata,
// klasör seçilmemiş, kopya bekliyor; "Şimdi yedekle" iki kez basılınca tek çağrı. Ayar kabuğu burada yalnız içeriği
// çizer (kabuğun kendisi settings-shell testinde).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import type { ReactNode } from 'react';
import type { IlkadimKoprusu, YedekAlmaSonucu, YedekDurumu } from '@shared/masaustu-kopru';

vi.mock('../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock('../../src/features/settings/components/settings-shell', () => ({
  SettingsShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

import { toast } from '../../src/components/ui/toast';
import YedeklemeSettingsPage from '../../src/routes/settings/okul/yedekleme';
import { MASAUSTU_METIN } from '../../src/features/masaustu/messages';
import { createQueryClient } from '../../src/lib/query';

const Y = MASAUSTU_METIN.yedek;
const S = Y.sayfa;
// Atılabilir test yolu (gerçek klasör değil).
const HEDEF = 'D:\\Ornek\\IlkAdimYedek';

const HAZIR: YedekDurumu = {
  hedef: HEDEF,
  sonYedek: { tarih: '2026-12-16T15:05:00.000Z', bayt: 5_242_880 },
  sonKopya: '2026-12-16T15:06:00.000Z',
  kopyaBekliyor: false,
  suren: null,
  uyari: null,
  sonHata: null,
};

function sahteKopru(d: () => Promise<YedekDurumu | null>, ek: Partial<Record<keyof IlkadimKoprusu, unknown>> = {}) {
  const kopru = {
    yedekDurumu: vi.fn(d),
    yedekAl: vi.fn(async (): Promise<YedekAlmaSonucu> => ({ tamam: true, kopya: 'tamam' })),
    yedekKlasoruSec: vi.fn(async () => ({ durum: 'secildi' }) as const),
    yedekKlasorunuErtele: vi.fn(async () => true),
    geriYuklemeyeGec: vi.fn(async () => true),
    kopyayiKapat: vi.fn(async () => ({ basladi: true }) as const),
  };
  Object.assign(kopru, ek);
  window.ilkadim = kopru as unknown as IlkadimKoprusu;
  return kopru;
}

function ciz() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <YedeklemeSettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const sonYedekKarti = async () => (await screen.findByText(S.sonYedekBaslik)).closest('#ayar-yedek') as HTMLElement;
const klasorKarti = async () =>
  (await screen.findByText(S.klasorBaslik)).closest('#ayar-yedek-klasoru') as HTMLElement;

beforeEach(() => {
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
});

afterEach(() => {
  delete window.ilkadim;
  vi.useRealTimers();
});

describe('Yedekleme sayfası — durumlar (YE-2)', () => {
  it('yükleniyor: iskelet bölgesi, köprü yanıtlamadan içerik yok', async () => {
    sahteKopru(() => new Promise(() => undefined));
    ciz();
    expect(await screen.findByRole('status', { name: S.yukleniyor })).toBeInTheDocument();
    expect(screen.queryByText(S.sonYedekBaslik)).toBeNull();
  });

  it('hata: köprü fırlatınca "okunamadı" ve "Tekrar dene" yeniden sorar', async () => {
    const user = userEvent.setup();
    let kez = 0;
    const kopru = sahteKopru(async () => {
      kez += 1;
      if (kez === 1) throw new Error('kopru');
      return HAZIR;
    });
    ciz();
    const uyari = await screen.findByRole('alert');
    expect(within(uyari).getByText(S.okunamadi)).toBeInTheDocument();
    await user.click(within(uyari).getByRole('button'));
    expect(await screen.findByText(S.sonYedekBaslik)).toBeInTheDocument();
    expect(kopru.yedekDurumu).toHaveBeenCalledTimes(2);
  });

  it('hata: köprü null dönerse de (kilit açık değil) "okunamadı"', async () => {
    sahteKopru(async () => null);
    ciz();
    expect(within(await screen.findByRole('alert')).getByText(S.okunamadi)).toBeInTheDocument();
  });

  it('hiç yedek yok: boş durum metni ve "Şimdi yedekle"', async () => {
    sahteKopru(async () => ({ ...HAZIR, sonYedek: null, sonKopya: null }));
    ciz();
    const kart = await sonYedekKarti();
    expect(within(kart).getByText(S.hicYokBaslik)).toBeInTheDocument();
    expect(within(kart).getByText(S.hicYokAciklama)).toBeInTheDocument();
    expect(within(kart).getByRole('button', { name: S.simdiYedekle })).toBeEnabled();
  });

  it('hazır: tarih ve boyut İstanbul saatiyle, klasör yolu ve son kopya, bekleme uyarısı', async () => {
    sahteKopru(async () => HAZIR);
    ciz();
    const kart = await sonYedekKarti();
    expect(within(kart).getByText('16.12.2026 18:05')).toBeInTheDocument();
    expect(within(kart).getByText(S.boyutDegeri('5,0'))).toBeInTheDocument();
    expect(within(kart).getByText(S.saklama)).toBeInTheDocument();
    const klasor = await klasorKarti();
    expect(within(klasor).getByText(HEDEF)).toBeInTheDocument();
    expect(within(klasor).getByText('16.12.2026 18:06')).toBeInTheDocument();
    expect(within(klasor).getByText(S.bekleme)).toBeInTheDocument();
    expect(within(klasor).getByRole('button', { name: Y.klasorDegistir })).toBeInTheDocument();
    expect(within(klasor).queryByText(S.kopyaBekliyor)).toBeNull();
  });

  it('sürüyor: adımın sade adı, düğme meşgul; durum saniyede bir sorulur', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const kopru = sahteKopru(async () => ({ ...HAZIR, suren: 'dogrulama' }));
    ciz();
    const kart = await sonYedekKarti();
    expect(within(kart).getByText(S.suruyor(Y.adimlar.dogrulama))).toBeInTheDocument();
    expect(within(kart).getByRole('button', { name: S.simdiYedekle })).toBeDisabled();
    const once = kopru.yedekDurumu.mock.calls.length;
    await vi.advanceTimersByTimeAsync(2_100);
    await waitFor(() => expect(kopru.yedekDurumu.mock.calls.length).toBeGreaterThanOrEqual(once + 2));
  });

  it('boştayken durum 5 dakikada bir sorulur (1 saniyede sorulmaz)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const kopru = sahteKopru(async () => HAZIR);
    ciz();
    await sonYedekKarti();
    const once = kopru.yedekDurumu.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(kopru.yedekDurumu.mock.calls.length).toBe(once);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    await waitFor(() => expect(kopru.yedekDurumu.mock.calls.length).toBeGreaterThan(once));
  });

  it('son deneme başarısızsa nedeni yazılır', async () => {
    sahteKopru(async () => ({ ...HAZIR, sonHata: 'yer-yok', uyari: 'yedek-alinamadi' }));
    ciz();
    const kart = await sonYedekKarti();
    expect(within(kart).getByText(S.sonHata(Y.hatalar['yer-yok']))).toBeInTheDocument();
  });

  it('klasör seçilmemiş: uyarı, Google Drive önerisi ve "Klasör seç"', async () => {
    const user = userEvent.setup();
    const kopru = sahteKopru(async () => ({ ...HAZIR, hedef: null, sonKopya: null }));
    ciz();
    const klasor = await klasorKarti();
    expect(within(klasor).getByText(S.klasorSecilmedi)).toBeInTheDocument();
    expect(within(klasor).getByText(Y.adim.oneri)).toBeInTheDocument();
    await user.click(within(klasor).getByRole('button', { name: Y.klasorSec }));
    await waitFor(() => expect(kopru.yedekKlasoruSec).toHaveBeenCalledTimes(1));
    expect(toast.success).toHaveBeenCalledWith(Y.klasorSonuc.secildi);
  });

  it('klasör seçimi reddedilirse nedenin metni bildirilir', async () => {
    const user = userEvent.setup();
    sahteKopru(async () => ({ ...HAZIR, hedef: null }), {
      yedekKlasoruSec: vi.fn(async () => ({ durum: 'hata', neden: 'uygun-degil' }) as const),
    });
    ciz();
    await user.click(within(await klasorKarti()).getByRole('button', { name: Y.klasorSec }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(Y.klasorSonuc['uygun-degil']));
  });

  it('kopya bekliyor: farkı söyleyen uyarı çizilir', async () => {
    sahteKopru(async () => ({ ...HAZIR, kopyaBekliyor: true }));
    ciz();
    expect(within(await klasorKarti()).getByText(S.kopyaBekliyor)).toBeInTheDocument();
  });
});

// Y8-4 kartı P3 iş 5 — sayfanın son iki kartı; kartların kendi davranışı geri-yukleme-karti testindedir.
describe('Yedekleme sayfası — geri yükleme ve kopyayı kapatma kartları (GE-6)', () => {
  const K = MASAUSTU_METIN.kopyaKapatma.kart;

  it('dört kart sırayla: son yedek, yedek klasörü, geri yükleme, kopyayı kapatma', async () => {
    sahteKopru(async () => HAZIR);
    const { container } = ciz();
    await sonYedekKarti();
    expect([...container.querySelectorAll('[id^="ayar-"]')].map((e) => e.id)).toEqual([
      'ayar-yedek',
      'ayar-yedek-klasoru',
      'ayar-geri-yukleme',
      'ayar-kopya-kapat',
    ]);
    expect(screen.getByRole('button', { name: K.dugme })).toBeEnabled();
  });

  it('GE-6 — klasör seçili değilse "Bu kopyayı kapat" kapalıdır; geri yükleme açıktır', async () => {
    sahteKopru(async () => ({ ...HAZIR, hedef: null, sonKopya: null }));
    ciz();
    await klasorKarti();
    expect(screen.getByRole('button', { name: K.dugme })).toBeDisabled();
    expect(screen.getByText(K.klasorGerekli)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: MASAUSTU_METIN.geriYukleme.dugme })).toBeEnabled();
  });

  it('"Yedekten geri yükle" köprünün geriYuklemeyeGec işlevini çağırır', async () => {
    const user = userEvent.setup();
    const kopru = sahteKopru(async () => HAZIR);
    ciz();
    await sonYedekKarti();
    await user.click(screen.getByRole('button', { name: MASAUSTU_METIN.geriYukleme.dugme }));
    expect(kopru.geriYuklemeyeGec).toHaveBeenCalledTimes(1);
  });
});

describe('Yedekleme sayfası — "Şimdi yedekle" (YE-2)', () => {
  it('iki kez basılınca tek çağrı; bitince sonucun metni bildirilir', async () => {
    const user = userEvent.setup();
    let bitir: (s: YedekAlmaSonucu) => void = () => undefined;
    const kopru = sahteKopru(async () => HAZIR, {
      yedekAl: vi.fn(() => new Promise<YedekAlmaSonucu>((coz) => (bitir = coz))),
    });
    ciz();
    const dugme = within(await sonYedekKarti()).getByRole('button', { name: S.simdiYedekle });
    await user.click(dugme);
    await user.click(dugme);
    expect(kopru.yedekAl).toHaveBeenCalledTimes(1);
    bitir({ tamam: true, kopya: 'olmadi' });
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith(S.kopyaOlmadi));
  });

  // Klasöre kopyalanmamış yedek "tamam" gibi görünmez: yeşil başarı değil, bilgi bildirimi.
  it.each<[YedekAlmaSonucu, 'success' | 'error' | 'info', string]>([
    [{ tamam: true, kopya: 'tamam' }, 'success', S.alindi],
    [{ tamam: true, kopya: 'olmadi' }, 'info', S.kopyaOlmadi],
    [{ tamam: true, kopya: 'klasor-secilmedi' }, 'success', S.klasorsuzAlindi],
    [{ tamam: false, hata: 'dogrulama' }, 'error', Y.hatalar.dogrulama],
  ])('%o → %s bildirimi', async (sonuc, tur, metin) => {
    const user = userEvent.setup();
    sahteKopru(async () => HAZIR, { yedekAl: vi.fn(async () => sonuc) });
    ciz();
    await user.click(within(await sonYedekKarti()).getByRole('button', { name: S.simdiYedekle }));
    await waitFor(() => expect(toast[tur]).toHaveBeenCalledWith(metin));
    if (tur !== 'success') expect(toast.success).not.toHaveBeenCalled();
  });

  it('köprü fırlatırsa bilinmeyen hata metni', async () => {
    const user = userEvent.setup();
    sahteKopru(async () => HAZIR, { yedekAl: vi.fn(async () => Promise.reject(new Error('x'))) });
    ciz();
    await user.click(within(await sonYedekKarti()).getByRole('button', { name: S.simdiYedekle }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(Y.hatalar.bilinmeyen));
  });
});
