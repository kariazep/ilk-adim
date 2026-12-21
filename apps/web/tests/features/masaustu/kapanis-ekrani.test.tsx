// apps/web/tests/features/masaustu/kapanis-ekrani.test.tsx
// Y8-3 kartı P3-2, G4, G15 — kapanış ekranı: yedek sürerken adımın sade adı ve "Yedeklemeden kapat"; hata olunca
// neden, "Yeniden dene" ve "Yedeklemeden kapat". Google Drive gönderimi için bekleme notu.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { YedekAdimi, YedekAlmaHatasi } from '@shared/masaustu-kopru';
import { KapanisEkrani } from '../../../src/features/masaustu/kapanis-ekrani';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const Y = MASAUSTU_METIN.yedek;
const K = Y.kapanis;

function sahteKopru() {
  return { yedeklemedenKapat: vi.fn(async () => undefined), kapanisYedeginiYenile: vi.fn(async () => undefined) };
}

describe('KapanisEkrani', () => {
  it.each<[YedekAdimi]>([['dokum'], ['dosyalar'], ['dogrulama'], ['kopya']])('sürüyor (%s): adımın sade adı', (adim) => {
    render(<KapanisEkrani adim={adim} hata={null} kopru={sahteKopru()} />);
    expect(screen.getByRole('heading', { level: 1, name: K.baslik })).toBeInTheDocument();
    expect(screen.getByText(Y.adimlar[adim])).toBeInTheDocument();
    expect(screen.getByText(K.bekleme)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: K.yedeklemedenKapat })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: K.yenidenDene })).toBeNull();
  });

  it('adım henüz yoksa "Hazırlanıyor"', () => {
    render(<KapanisEkrani adim={null} hata={null} kopru={sahteKopru()} />);
    expect(screen.getByText(K.hazirlaniyor)).toBeInTheDocument();
  });

  it.each<[YedekAlmaHatasi]>([['yer-yok'], ['klasor-yok'], ['dogrulama'], ['iptal'], ['bilinmeyen']])(
    'hata (%s): başlık, nedenin metni ve iki düğme',
    (hata) => {
      render(<KapanisEkrani adim={null} hata={hata} kopru={sahteKopru()} />);
      expect(screen.getByRole('heading', { level: 1, name: K.hataBaslik })).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent(Y.hatalar[hata]);
      expect(screen.getByRole('button', { name: K.yenidenDene })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: K.yedeklemedenKapat })).toBeInTheDocument();
      expect(screen.getByText(K.yedeklemedenNotu)).toBeInTheDocument();
    },
  );

  it('düğmeler köprüyü birer kez çağırır; ikinci basış ikinci çağrı üretmez', async () => {
    const user = userEvent.setup();
    const kopru = sahteKopru();
    let bitir: () => void = () => undefined;
    kopru.kapanisYedeginiYenile.mockImplementation(() => new Promise<undefined>((coz) => (bitir = () => coz(undefined))));
    render(<KapanisEkrani adim={null} hata="bilinmeyen" kopru={kopru} />);
    const dene = screen.getByRole('button', { name: K.yenidenDene });
    await user.click(dene);
    await user.click(dene);
    expect(kopru.kapanisYedeginiYenile).toHaveBeenCalledTimes(1);
    bitir();
    await waitFor(() => expect(screen.getByRole('button', { name: K.yedeklemedenKapat })).toBeEnabled());
    const kapat = screen.getByRole('button', { name: K.yedeklemedenKapat });
    await user.click(kapat);
    await user.click(kapat);
    await waitFor(() => expect(kopru.yedeklemedenKapat).toHaveBeenCalledTimes(1));
    // Kapatma başladıktan sonra düğme meşgul kalır (program kapanmaktadır).
    expect(kapat).toBeDisabled();
  });

  it('köprü fırlatsa da ekran çökmez, düğme yeniden basılabilir', async () => {
    const user = userEvent.setup();
    const kopru = sahteKopru();
    kopru.kapanisYedeginiYenile.mockRejectedValueOnce(new Error('x'));
    render(<KapanisEkrani adim={null} hata="bilinmeyen" kopru={kopru} />);
    await user.click(screen.getByRole('button', { name: K.yenidenDene }));
    await waitFor(() => expect(screen.getByRole('button', { name: K.yenidenDene })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: K.yenidenDene }));
    expect(kopru.kapanisYedeginiYenile).toHaveBeenCalledTimes(2);
  });
});
