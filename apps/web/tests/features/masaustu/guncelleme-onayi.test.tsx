// apps/web/tests/features/masaustu/guncelleme-onayi.test.tsx
// Y8-5 kartı P3-2, G15 — `GuncellemeOnayi` (düğme + onay penceresi): GN-41, GN-42. Notlar düz metindir, "Sonra" köprüyü
// çağırmaz, onay `kur`u bir kez çağırır, beklerken pencere kapanmaz; dört sonucun her biri kendi metniyle.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { GuncellemeEngeli, GuncellemeKurSonucu, YedekAlmaHatasi } from '@shared/masaustu-kopru';
import { GuncellemeOnayi } from '../../../src/features/masaustu/guncelleme-onayi';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const U = MASAUSTU_METIN.guncelleme;
const O = U.onay;

function ciz({
  notlar = 'Yenilikler',
  engel = null,
  kur = vi.fn(async (): Promise<GuncellemeKurSonucu> => ({ durum: 'kurulamadi' })),
  yenile = vi.fn(async () => undefined),
}: {
  notlar?: string | null;
  engel?: GuncellemeEngeli | null;
  kur?: () => Promise<GuncellemeKurSonucu>;
  yenile?: () => Promise<void>;
} = {}) {
  const user = userEvent.setup();
  render(<GuncellemeOnayi yeniSurum="0.9.1" notlar={notlar} engel={engel} kur={kur} yenile={yenile} />);
  return { user, kur, yenile };
}

const ac = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: U.guncelle }));
  return screen.findByRole('dialog');
};

const onayDugmesi = (p: HTMLElement, ad: string = U.guncelle) =>
  // Yükleniyorken düğmenin erişilebilir adına `UI_METIN.button.yukleniyor` da eklenir; ad içerikle aranır.
  within(p).getByRole('button', { name: new RegExp(ad) });

describe('GuncellemeOnayi — pencere (GN-41)', () => {
  it('GN-41 — düğme önce pencereyi açar: sürüm, bilgi, notlar başlığı; köprü çağrılmaz', async () => {
    const { user, kur } = ciz();
    const p = await ac(user);
    expect(within(p).getByText(O.baslik)).toBeInTheDocument();
    expect(within(p).getByText(O.surum('0.9.1'))).toBeInTheDocument();
    expect(within(p).getByText(O.bilgi)).toBeInTheDocument();
    expect(within(p).getByText(O.notlarBaslik)).toBeInTheDocument();
    expect(kur).not.toHaveBeenCalled();
  });

  it('GN-41 — notlar düz metindir: <b>x</b> etiket olmaz, <script> çalışmaz; satır sonları korunur', async () => {
    const { user } = ciz({ notlar: '<b>x</b>\nikinci satır <script>window.__kirli = 1</script>' });
    const p = await ac(user);
    const notlar = within(p).getByTestId('guncelleme-notlari');
    expect(notlar.textContent).toBe('<b>x</b>\nikinci satır <script>window.__kirli = 1</script>');
    expect(notlar.querySelector('b')).toBeNull();
    expect(notlar.querySelector('script')).toBeNull();
    expect(notlar).toHaveClass('whitespace-pre-line');
    expect((window as unknown as { __kirli?: number }).__kirli).toBeUndefined();
  });

  it('GN-41 — not yokken notlar bölümü çizilmez', async () => {
    const { user } = ciz({ notlar: null });
    const p = await ac(user);
    expect(within(p).queryByText(O.notlarBaslik)).not.toBeInTheDocument();
    expect(within(p).queryByTestId('guncelleme-notlari')).not.toBeInTheDocument();
  });

  it('GN-41 — "Sonra" pencereyi kapatır, köprüyü çağırmaz', async () => {
    const { user, kur } = ciz();
    const p = await ac(user);
    await user.click(within(p).getByRole('button', { name: O.sonra }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(kur).not.toHaveBeenCalled();
  });

  it('GN-41 — onay kur\'u bir kez çağırır; söz beklerken pencere kapanmaz, düğme meşgul, Sonra kapalı', async () => {
    const kur = vi.fn(() => new Promise<GuncellemeKurSonucu>(() => undefined));
    const { user } = ciz({ kur });
    const p = await ac(user);
    await user.dblClick(onayDugmesi(p));
    expect(kur).toHaveBeenCalledTimes(1);
    expect(onayDugmesi(p)).toBeDisabled();
    expect(within(p).getByRole('button', { name: O.sonra })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('GN-40 — engel varken düğme kapalıdır, pencere açılmaz', async () => {
    const { user } = ciz({ engel: 'toren' });
    const dugme = screen.getByRole('button', { name: U.guncelle });
    expect(dugme).toBeDisabled();
    await user.click(dugme);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('GuncellemeOnayi — sonuçlar (GN-42)', () => {
  const HATALAR: YedekAlmaHatasi[] = ['yer-yok', 'klasor-yok', 'dogrulama', 'iptal', 'bilinmeyen'];

  it.each(HATALAR)('GN-42 — yedek-alinamadi (%s): yedek metni ve "Yeniden dene"; yeniden dene kur\'u yeniden çağırır', async (hata) => {
    const kur = vi.fn(async (): Promise<GuncellemeKurSonucu> => ({ durum: 'yedek-alinamadi', hata }));
    const { user } = ciz({ kur });
    const p = await ac(user);
    await user.click(onayDugmesi(p));
    expect(await within(p).findByRole('alert')).toHaveTextContent(MASAUSTU_METIN.yedek.hatalar[hata]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(onayDugmesi(p, O.yenidenDene));
    await waitFor(() => expect(kur).toHaveBeenCalledTimes(2));
  });

  it.each<GuncellemeEngeli>(['toren', 'yedek-suruyor'])('GN-42 — engelli (%s): nedenin metni', async (neden) => {
    const { user } = ciz({ kur: async () => ({ durum: 'engelli', neden }) });
    const p = await ac(user);
    await user.click(onayDugmesi(p));
    expect(await within(p).findByText(U.engeller[neden])).toBeInTheDocument();
  });

  it('GN-42 — hazir-degil: pencere kapanır ve durum yenilenir', async () => {
    const yenile = vi.fn(async () => undefined);
    const { user } = ciz({ kur: async () => ({ durum: 'hazir-degil' }), yenile });
    const p = await ac(user);
    await user.click(onayDugmesi(p));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(yenile).toHaveBeenCalledTimes(1);
  });

  it('GN-42 — kurulamadi: hata metni, pencere açık', async () => {
    const { user } = ciz({ kur: async () => ({ durum: 'kurulamadi' }) });
    const p = await ac(user);
    await user.click(onayDugmesi(p));
    expect(await within(p).findByRole('alert')).toHaveTextContent(O.kurulamadi);
  });

  it('GN-42 — köprü fırlatırsa hata metni; düğme yeniden basılabilir', async () => {
    const { user } = ciz({ kur: async () => Promise.reject(new Error('kanal')) });
    const p = await ac(user);
    await user.click(onayDugmesi(p));
    expect(await within(p).findByRole('alert')).toHaveTextContent(O.hata);
    expect(onayDugmesi(p)).toBeEnabled();
  });
});
