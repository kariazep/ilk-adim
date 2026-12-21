// apps/web/tests/features/masaustu/kurtarma-yenileme.test.tsx
// Y8-3 kartı P3-4, G17, YE-4 — "Kurtarma anahtarını yenile": parola sorulur (`kurtarmaYenilemeHazirla`), yeni anahtar bir
// kez gösterilir, yazıldığı onaylanınca (`kurtarmaYenilemeOnayla`) geçerli olur. Onaylanmadan pencere kapanırsa onay
// gitmez; anahtar bileşende kalmaz. Yanlış parolada kilit ekranıyla AYNI metin ve bekleme kuralı.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ParolaHazirlamaSonucu } from '@shared/masaustu-kopru';

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { toast } from '../../../src/components/ui/toast';
import { KurtarmaYenileme } from '../../../src/features/masaustu/kurtarma-yenileme';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const R = MASAUSTU_METIN.kurtarmaYenileme;
const K = MASAUSTU_METIN.kurtarmaAnahtari;
const L = MASAUSTU_METIN.kilit;
const PAROLA = 'deneme parolasi 1';
const ANAHTAR = 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF';

function kur({
  hazirla = async () => ({ tamam: true, kurtarmaAnahtari: ANAHTAR }),
  onayla = async () => true,
}: {
  hazirla?: (parola: string) => Promise<ParolaHazirlamaSonucu>;
  onayla?: () => Promise<boolean>;
} = {}) {
  const kopru = { kurtarmaYenilemeHazirla: vi.fn(hazirla), kurtarmaYenilemeOnayla: vi.fn(onayla) };
  const user = userEvent.setup();
  render(<KurtarmaYenileme kopru={kopru} />);
  return { user, kopru };
}

async function anahtaraGel(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: R.dugme }));
  await user.type(await screen.findByLabelText(R.parola), PAROLA);
  await user.click(screen.getByRole('button', { name: R.olustur }));
  await screen.findByTestId('kurtarma-anahtari');
}

describe('KurtarmaYenileme', () => {
  beforeEach(() => vi.clearAllMocks());

  it('düğme ve açıklama görünür; pencere açılmadan köprü çağrılmaz', () => {
    const { kopru } = kur();
    expect(screen.getByRole('button', { name: R.dugme })).toBeInTheDocument();
    expect(screen.getByText(R.aciklama)).toBeInTheDocument();
    expect(kopru.kurtarmaYenilemeHazirla).not.toHaveBeenCalled();
  });

  it('parola → yeni anahtar bir kez gösterilir; onay kutusu işaretlenmeden "Devam" kapalı, onay gitmez', async () => {
    const { user, kopru } = kur();
    await anahtaraGel(user);
    expect(kopru.kurtarmaYenilemeHazirla).toHaveBeenCalledWith(PAROLA);
    expect(screen.getByTestId('kurtarma-anahtari')).toHaveTextContent(ANAHTAR);
    expect(screen.getByText(R.eskiYedekler)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: K.devam })).toBeDisabled();
    expect(kopru.kurtarmaYenilemeOnayla).not.toHaveBeenCalled();
  });

  it('onaylanınca bir kez onay gider, bildirim çıkar, pencere kapanır ve anahtar bileşende kalmaz', async () => {
    const { user, kopru } = kur();
    await anahtaraGel(user);
    await user.click(screen.getByRole('checkbox'));
    const devam = screen.getByRole('button', { name: K.devam });
    await user.click(devam);
    await user.click(devam);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(R.yenilendi));
    expect(kopru.kurtarmaYenilemeOnayla).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText(ANAHTAR)).toBeNull();
    // Yeniden açılınca anahtar değil, parola sorusu gelir.
    await user.click(screen.getByRole('button', { name: R.dugme }));
    expect(await screen.findByLabelText(R.parola)).toHaveValue('');
    expect(screen.queryByTestId('kurtarma-anahtari')).toBeNull();
  });

  it('anahtar gösterilirken pencere kapatılırsa onay gitmez; yeniden açılınca anahtar yoktur', async () => {
    const { user, kopru } = kur();
    await anahtaraGel(user);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(kopru.kurtarmaYenilemeOnayla).not.toHaveBeenCalled();
    expect(screen.queryByText(ANAHTAR)).toBeNull();
    await user.click(screen.getByRole('button', { name: R.dugme }));
    expect(await screen.findByLabelText(R.parola)).toHaveValue('');
    expect(screen.queryByTestId('kurtarma-anahtari')).toBeNull();
  });

  it('onay olmazsa hata bildirimi; anahtar kaybolur, parola sorusuna dönülür', async () => {
    const { user } = kur({ onayla: async () => false });
    await anahtaraGel(user);
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: K.devam }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(R.hata));
    expect(screen.queryByTestId('kurtarma-anahtari')).toBeNull();
    expect(await screen.findByLabelText(R.parola)).toHaveValue('');
  });

  it('yanlış parola: kilit ekranıyla aynı metin (kalan deneme sayısı)', async () => {
    const { user } = kur({ hazirla: async () => ({ tamam: false, hata: 'yanlis', kalanDeneme: 2, beklemeSn: 0 }) });
    await user.click(screen.getByRole('button', { name: R.dugme }));
    await user.type(await screen.findByLabelText(R.parola), PAROLA);
    await user.click(screen.getByRole('button', { name: R.olustur }));
    expect(await screen.findByText(L.yanlis(2))).toBeInTheDocument();
    expect(screen.queryByTestId('kurtarma-anahtari')).toBeNull();
  });

  it('son yanlış denemede bekleme başlar: kilit ekranının bekleme metni, gönderim kapalı', async () => {
    const { user, kopru } = kur({
      hazirla: async () => ({ tamam: false, hata: 'yanlis', kalanDeneme: 0, beklemeSn: 60 }),
    });
    await user.click(screen.getByRole('button', { name: R.dugme }));
    await user.type(await screen.findByLabelText(R.parola), PAROLA);
    await user.click(screen.getByRole('button', { name: R.olustur }));
    expect(await screen.findByText(L.yanlisBekle)).toBeInTheDocument();
    expect(screen.getByText(L.bekle(L.dakika(1)))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: R.olustur })).toBeDisabled();
    expect(kopru.kurtarmaYenilemeHazirla).toHaveBeenCalledTimes(1);
  });

  it('köprü fırlatırsa genel hata metni gösterilir', async () => {
    const { user } = kur({ hazirla: async () => Promise.reject(new Error('x')) });
    await user.click(screen.getByRole('button', { name: R.dugme }));
    await user.type(await screen.findByLabelText(R.parola), PAROLA);
    await user.click(screen.getByRole('button', { name: R.olustur }));
    expect(await screen.findByText(R.hata)).toBeInTheDocument();
  });
});
