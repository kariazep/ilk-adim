// apps/web/tests/features/masaustu/kopya-kapatma-ekrani.test.tsx
// Y8-4 kartı P3 iş 2, G13, GE-6 — kapının `kopya-kapatiliyor` aşaması: sürerken yedek adımının sade adı (düğme yok);
// hata gelince nedeni, kopyanın açık kaldığı ve iki yanıt ("Yeniden dene", "Vazgeç").
import { describe, it, expect, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { YedekAdimi } from '@shared/masaustu-kopru';
import { KopyaKapatmaEkrani } from '../../../src/features/masaustu/kopya-kapatma-ekrani';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const K = MASAUSTU_METIN.kopyaKapatma.suruyor;
const Y = MASAUSTU_METIN.yedek;
const yenidenDene = () => screen.getByRole('button', { name: new RegExp(`${K.yenidenDene}$`) });
const vazgec = () => screen.getByRole('button', { name: new RegExp(`${K.vazgec}$`) });

describe('KopyaKapatmaEkrani', () => {
  it.each<[YedekAdimi | null, string]>([
    [null, K.hazirlaniyor],
    ['dokum', Y.adimlar.dokum],
    ['dosyalar', Y.adimlar.dosyalar],
    ['dogrulama', Y.adimlar.dogrulama],
    ['kopya', Y.adimlar.kopya],
  ])('GE-6 — sürerken adım %s: sade adı durum bölgesinde, düğme yok', (adim, metin) => {
    render(<KopyaKapatmaEkrani adim={adim} hata={null} kopru={{ kopyaKapatmaYaniti: vi.fn() }} />);
    expect(screen.getByRole('heading', { level: 1, name: K.baslik })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: K.etiket })).toHaveTextContent(metin);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('GE-6 — hata: nedeni, kopyanın açık kaldığı ve iki yanıt; her biri köprüye bir kez gider', async () => {
    const yanit = vi.fn(async () => undefined);
    const user = userEvent.setup();
    render(<KopyaKapatmaEkrani adim={null} hata="klasor-yok" kopru={{ kopyaKapatmaYaniti: yanit }} />);
    expect(screen.getByRole('heading', { level: 1, name: K.hataBaslik })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(Y.hatalar['klasor-yok']);
    expect(screen.getByText(K.hataAciklama)).toBeInTheDocument();
    await user.click(yenidenDene());
    expect(yanit).toHaveBeenLastCalledWith('yinele');
    await waitFor(() => expect(vazgec()).toBeEnabled());
    await user.click(vazgec());
    expect(yanit).toHaveBeenLastCalledWith('vazgec');
    expect(yanit).toHaveBeenCalledTimes(2);
  });

  it('GE-6 — yanıt beklerken iki düğme de kilitlidir; ikinci basış çağrı üretmez', async () => {
    let bitir!: () => void;
    const yanit = vi.fn(() => new Promise<void>((coz) => (bitir = coz)));
    const user = userEvent.setup();
    render(<KopyaKapatmaEkrani adim={null} hata="yer-yok" kopru={{ kopyaKapatmaYaniti: yanit }} />);
    await user.dblClick(yenidenDene());
    expect(yanit).toHaveBeenCalledTimes(1);
    expect(yenidenDene()).toBeDisabled();
    expect(vazgec()).toBeDisabled();
    await act(async () => bitir());
    await waitFor(() => expect(yenidenDene()).toBeEnabled());
  });

  it('GE-6 — köprü fırlatırsa düğmeler yeniden basılabilir', async () => {
    const user = userEvent.setup();
    render(
      <KopyaKapatmaEkrani
        adim={null}
        hata="bilinmeyen"
        kopru={{ kopyaKapatmaYaniti: async () => Promise.reject(new Error('kanal')) }}
      />,
    );
    await user.click(vazgec());
    await waitFor(() => expect(vazgec()).toBeEnabled());
  });
});
