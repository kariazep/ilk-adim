// apps/web/tests/features/masaustu/kurtarma-formu.test.tsx
// Y6-6 kartı A7, A9, G16 — KurtarmaFormu iki kipte: parola yenileme (anahtar + yeni parola + tekrar →
// `kurtarmaIleYenile`) ve sır kurtarma (yalnız anahtar → `sirlariKurtar`). İki kipte de "kayıp" yardım metni görünür.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { KilitSonucu } from '@shared/masaustu-kopru';
import { KurtarmaFormu } from '../../../src/features/masaustu/kurtarma-formu';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const R = MASAUSTU_METIN.kurtarma;
const S = MASAUSTU_METIN.sirKurtarma;
const L = MASAUSTU_METIN.kilit;
const P = MASAUSTU_METIN.parola;
// Atılabilir test değerleri.
const ANAHTAR = 'abcd efgh-jkmn-pqrs-tvwx-yz01';
const PAROLA = 'yeni parola 22';

type Yenile = (g: { anahtar: string; yeniParola: string }) => Promise<KilitSonucu>;
type SirKurtar = (anahtar: string) => Promise<KilitSonucu>;

function parolaKipi(gonder: Yenile = async () => ({ tamam: true }), beklemeSn = 0) {
  const sahte = vi.fn(gonder);
  const onTamam = vi.fn();
  const onGeri = vi.fn();
  const user = userEvent.setup();
  render(<KurtarmaFormu kip="parola" gonder={sahte} onTamam={onTamam} onGeri={onGeri} beklemeSn={beklemeSn} />);
  return { user, gonder: sahte, onTamam, onGeri };
}

function sirKipi(gonder: SirKurtar = async () => ({ tamam: true }), beklemeSn = 0) {
  const sahte = vi.fn(gonder);
  const onTamam = vi.fn();
  const user = userEvent.setup();
  render(<KurtarmaFormu kip="sir" gonder={sahte} onTamam={onTamam} beklemeSn={beklemeSn} />);
  return { user, gonder: sahte, onTamam };
}

const anahtarAlani = () => screen.getByLabelText(R.anahtar, { selector: 'input' });

async function parolaKipiniDoldur(user: ReturnType<typeof userEvent.setup>, parola = PAROLA, tekrar = parola) {
  await user.type(anahtarAlani(), ANAHTAR);
  await user.type(screen.getByLabelText(R.yeniParola, { selector: 'input' }), parola);
  await user.type(screen.getByLabelText(R.yeniParolaTekrar, { selector: 'input' }), tekrar);
}
const yenileDugmesi = () => screen.getByRole('button', { name: new RegExp(R.kaydet) });

afterEach(() => {
  vi.useRealTimers();
});

describe('KurtarmaFormu — parola yenileme kipi', () => {
  it('başlık, açıklama, anahtar açıklaması ve yardım metni görünür', () => {
    parolaKipi();
    expect(screen.getByRole('heading', { level: 1, name: R.baslik })).toBeInTheDocument();
    expect(screen.getByText(R.aciklama)).toBeInTheDocument();
    expect(screen.getByText(R.anahtarAciklama)).toBeInTheDocument();
    expect(screen.getByText(R.yardim)).toBeInTheDocument();
  });

  it('geçerli giriş: kurtarmaIleYenile({ anahtar, yeniParola }) bir kez; onTamam', async () => {
    const { user, gonder, onTamam } = parolaKipi();
    await parolaKipiniDoldur(user);
    await user.click(yenileDugmesi());
    expect(gonder).toHaveBeenCalledTimes(1);
    expect(gonder).toHaveBeenCalledWith({ anahtar: ANAHTAR, yeniParola: PAROLA });
    expect(onTamam).toHaveBeenCalledTimes(1);
  });

  it('kısa parola: köprü çağrılmaz, kisa(8) metni', async () => {
    const { user, gonder } = parolaKipi();
    await parolaKipiniDoldur(user, 'kisa');
    await user.click(yenileDugmesi());
    expect(await screen.findByText(P.kisa(8))).toBeInTheDocument();
    expect(gonder).not.toHaveBeenCalled();
  });

  it('farklı tekrar: köprü çağrılmaz, eslesmiyor metni', async () => {
    const { user, gonder } = parolaKipi();
    await parolaKipiniDoldur(user, PAROLA, `${PAROLA}!`);
    await user.click(yenileDugmesi());
    expect(await screen.findByText(P.eslesmiyor)).toBeInTheDocument();
    expect(gonder).not.toHaveBeenCalled();
  });

  it('yanlis: kurtarma.yanlis metni alert içinde, anahtar alanı boşalır', async () => {
    const { user, onTamam } = parolaKipi(async () => ({ tamam: false, hata: 'yanlis', kalanDeneme: 2, beklemeSn: 0 }));
    await parolaKipiniDoldur(user);
    await user.click(yenileDugmesi());
    expect(await screen.findByRole('alert')).toHaveTextContent(R.yanlis);
    expect(anahtarAlani()).toHaveValue('');
    expect(onTamam).not.toHaveBeenCalled();
  });

  it('bekle: bekleme metni ve kapalı form', async () => {
    const { user } = parolaKipi(async () => ({ tamam: false, hata: 'bekle', beklemeSn: 120 }));
    await parolaKipiniDoldur(user);
    await user.click(yenileDugmesi());
    expect(await screen.findByText(L.bekle(L.dakika(2)))).toBeInTheDocument();
    expect(anahtarAlani()).toBeDisabled();
    expect(yenileDugmesi()).toBeDisabled();
  });

  it('başlangıç beklemesi sürer, sonra form açılır', async () => {
    vi.useFakeTimers();
    parolaKipi(undefined, 2);
    expect(screen.getByText(L.bekle(L.saniye(2)))).toBeInTheDocument();
    expect(anahtarAlani()).toBeDisabled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(anahtarAlani()).toBeEnabled();
  });

  it('bilinmeyen ya da köprü hatası: genel hata metni', async () => {
    const { user } = parolaKipi(async () => {
      throw new Error('kanal');
    });
    await parolaKipiniDoldur(user);
    await user.click(yenileDugmesi());
    expect(await screen.findByRole('alert')).toHaveTextContent(L.hata);
  });

  it('"Parola girişine dön" onGeri çağırır', async () => {
    const { user, onGeri } = parolaKipi();
    await user.click(screen.getByRole('button', { name: R.geri }));
    expect(onGeri).toHaveBeenCalledTimes(1);
  });
});

describe('KurtarmaFormu — sır kurtarma kipi', () => {
  it('başlık sirKurtarma.baslik; yalnız anahtar alanı; yardım metni görünür; geri düğmesi yok', () => {
    sirKipi();
    expect(screen.getByRole('heading', { level: 1, name: S.baslik })).toBeInTheDocument();
    expect(screen.getByText(S.aciklama)).toBeInTheDocument();
    expect(anahtarAlani()).toBeInTheDocument();
    expect(screen.queryByLabelText(R.yeniParola, { selector: 'input' })).not.toBeInTheDocument();
    expect(screen.getByText(R.yardim)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: R.geri })).not.toBeInTheDocument();
  });

  it('gönderim sirlariKurtar(anahtar) bir kez; onTamam', async () => {
    const { user, gonder, onTamam } = sirKipi();
    await user.type(anahtarAlani(), ANAHTAR);
    await user.click(screen.getByRole('button', { name: new RegExp(S.kaydet) }));
    expect(gonder).toHaveBeenCalledTimes(1);
    expect(gonder).toHaveBeenCalledWith(ANAHTAR);
    expect(onTamam).toHaveBeenCalledTimes(1);
  });

  it('yanlis: kurtarma.yanlis metni', async () => {
    const { user } = sirKipi(async () => ({ tamam: false, hata: 'yanlis', kalanDeneme: 0, beklemeSn: 60 }));
    await user.type(anahtarAlani(), ANAHTAR);
    await user.click(screen.getByRole('button', { name: new RegExp(S.kaydet) }));
    expect(await screen.findByRole('alert')).toHaveTextContent(R.yanlis);
    expect(screen.getByText(L.bekle(L.dakika(1)))).toBeInTheDocument();
    expect(anahtarAlani()).toBeDisabled();
  });

  it('boş anahtarla gönderim köprüyü çağırmaz', async () => {
    const { user, gonder } = sirKipi();
    await user.click(screen.getByRole('button', { name: new RegExp(S.kaydet) }));
    expect(gonder).not.toHaveBeenCalled();
  });

  // Y8-4 kartı P3 iş 4 (G1): kurtarma anahtarı da yoksa çıkış yolu yedektir.
  it('"Yedekten geri yükle": sihirbaza geçer; formu göndermez', async () => {
    const G = MASAUSTU_METIN.geriYukleme;
    const gonder = vi.fn<SirKurtar>(async () => ({ tamam: true }));
    const gec = vi.fn(async () => true);
    const onGecildi = vi.fn();
    const user = userEvent.setup();
    render(<KurtarmaFormu kip="sir" gonder={gonder} onTamam={vi.fn()} geriYukleme={{ gec, onGecildi }} />);
    expect(screen.getByText(G.sirKurtarmaNotu)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: G.dugme }));
    expect(gec).toHaveBeenCalledTimes(1);
    expect(onGecildi).toHaveBeenCalledTimes(1);
    expect(gonder).not.toHaveBeenCalled();
  });
});

describe('KurtarmaFormu — kilit ekranında geri yükleme yok (G2)', () => {
  it('parola yenileme kipinde "Yedekten geri yükle" çizilmez', () => {
    parolaKipi();
    expect(screen.queryByRole('button', { name: MASAUSTU_METIN.geriYukleme.dugme })).not.toBeInTheDocument();
  });
});
