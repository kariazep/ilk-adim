// apps/web/tests/features/masaustu/geri-yukleme-sonucu.test.tsx
// Y8-4 kartı P3 iş 2, G6, G16 — kapının `geri-yukleme-bitti` aşaması: başarıda yedeğin tarihi ve hangi parolanın
// geçerli olduğu, başarısızlıkta nedenin metni ve verinin değişmediği; "Devam" köprüden çıkar, durum yeniden okunur.
import { describe, it, expect, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { GeriYuklemeHataNedeni } from '@shared/masaustu-kopru';
import { GeriYuklemeSonucu } from '../../../src/features/masaustu/geri-yukleme-sonucu';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const G = MASAUSTU_METIN.geriYukleme;
const S = G.sonuc;
const TAMAM = { tamam: true, yedekTarihi: '2026-12-16T15:05:00.000Z', parolaDegisti: false } as const;
const devam = () => screen.getByRole('button', { name: new RegExp(`${S.devam}$`) });

describe('GeriYuklemeSonucu', () => {
  it('başarı: yedeğin tarihi ve parolanın değişmediği yazılır', () => {
    render(<GeriYuklemeSonucu sonuc={TAMAM} kopru={{ geriYuklemedenCik: vi.fn() }} onBitti={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1, name: S.tamamBaslik })).toBeInTheDocument();
    expect(screen.getByText(S.tamamAciklama('16.12.2026 18:05'))).toBeInTheDocument();
    expect(screen.getByText(S.parolaAyni)).toBeInTheDocument();
    expect(screen.queryByText(S.parolaDegisti)).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('başarı, parola değişti: yedeğin günündeki parolanın geçerli olduğu yazılır', () => {
    render(
      <GeriYuklemeSonucu
        sonuc={{ ...TAMAM, parolaDegisti: true }}
        kopru={{ geriYuklemedenCik: vi.fn() }}
        onBitti={vi.fn()}
      />,
    );
    expect(screen.getByText(S.parolaDegisti)).toBeInTheDocument();
    expect(screen.queryByText(S.parolaAyni)).not.toBeInTheDocument();
  });

  it.each(Object.keys(G.hatalar) as GeriYuklemeHataNedeni[])(
    'başarısız (%s): nedenin metni uyarı olarak, verinin değişmediği açıklamada',
    (hata) => {
      render(
        <GeriYuklemeSonucu sonuc={{ tamam: false, hata }} kopru={{ geriYuklemedenCik: vi.fn() }} onBitti={vi.fn()} />,
      );
      expect(screen.getByRole('heading', { level: 1, name: S.hataBaslik })).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent(G.hatalar[hata]);
      expect(screen.getByText(S.hataAciklama)).toBeInTheDocument();
      expect(screen.queryByText(S.parolaAyni)).not.toBeInTheDocument();
    },
  );

  it('"Devam" iki kez basılsa da köprüden bir kez çıkar, sonra durum yeniden okunur', async () => {
    let cikti!: () => void;
    const cik = vi.fn(() => new Promise<void>((coz) => (cikti = coz)));
    const onBitti = vi.fn();
    const user = userEvent.setup();
    render(<GeriYuklemeSonucu sonuc={TAMAM} kopru={{ geriYuklemedenCik: cik }} onBitti={onBitti} />);
    await user.dblClick(devam());
    expect(cik).toHaveBeenCalledTimes(1);
    expect(devam()).toBeDisabled();
    expect(onBitti).not.toHaveBeenCalled();
    await act(async () => cikti());
    expect(onBitti).toHaveBeenCalledTimes(1);
  });

  it('çıkış fırlatırsa da durum yeniden okunur ve düğme yeniden basılabilir', async () => {
    const onBitti = vi.fn();
    const user = userEvent.setup();
    render(
      <GeriYuklemeSonucu
        sonuc={{ tamam: false, hata: 'bozuk' }}
        kopru={{ geriYuklemedenCik: async () => Promise.reject(new Error('kanal')) }}
        onBitti={onBitti}
      />,
    );
    await user.click(devam());
    await waitFor(() => expect(onBitti).toHaveBeenCalledTimes(1));
    expect(devam()).toBeEnabled();
  });
});
