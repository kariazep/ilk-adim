// apps/web/tests/features/masaustu/kilit-ekrani.test.tsx
// Y6-6 kartı A7, A9, G8 — KilitEkrani: tek parola alanı → `kilidiAc`; yanlış girişte kalan deneme metni, bekleme
// başlayınca alan ve düğme kapalı + saniyede bir güncellenen geri sayım; "Parolamı unuttum" kurtarma formuna geçer.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { KilitSonucu } from '@shared/masaustu-kopru';
import { KilitEkrani } from '../../../src/features/masaustu/kilit-ekrani';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const L = MASAUSTU_METIN.kilit;
const R = MASAUSTU_METIN.kurtarma;
const PAROLA = 'deneme parolası 1';

type Ac = (parola: string) => Promise<KilitSonucu>;

function kur({
  ac = async () => ({ tamam: true }),
  beklemeSn = 0,
}: { ac?: Ac; beklemeSn?: number } = {}) {
  const acSahte = vi.fn(ac);
  const kurtar = vi.fn(async () => ({ tamam: true }) as const);
  const onAcildi = vi.fn();
  const user = userEvent.setup();
  render(<KilitEkrani ac={acSahte} kurtar={kurtar} onAcildi={onAcildi} beklemeSn={beklemeSn} />);
  return { user, ac: acSahte, kurtar, onAcildi };
}

function alan() {
  return screen.getByLabelText(MASAUSTU_METIN.parola.parola, { selector: 'input' });
}
function acDugmesi() {
  return screen.getByRole('button', { name: new RegExp(L.ac) });
}

afterEach(() => {
  vi.useRealTimers();
});

describe('KilitEkrani', () => {
  it('başlık, açıklama; odak parola alanında', async () => {
    kur();
    expect(screen.getByRole('heading', { level: 1, name: L.baslik })).toBeInTheDocument();
    expect(screen.getByText(L.aciklama)).toBeInTheDocument();
    await vi.waitFor(() => expect(alan()).toHaveFocus());
  });

  it('doğru parola: kilidiAc parolayla bir kez, onAcildi çağrılır', async () => {
    const { user, ac, onAcildi } = kur();
    await user.type(alan(), PAROLA);
    await user.click(acDugmesi());
    expect(ac).toHaveBeenCalledTimes(1);
    expect(ac).toHaveBeenCalledWith(PAROLA);
    expect(onAcildi).toHaveBeenCalledTimes(1);
  });

  it('boş alanla gönderim köprüyü çağırmaz', async () => {
    const { user, ac } = kur();
    await user.click(acDugmesi());
    expect(ac).not.toHaveBeenCalled();
  });

  it('yanlis + kalanDeneme 3: yanlis(3) metni alert içinde, alan boşalır ve odak alanda', async () => {
    const { user, onAcildi } = kur({ ac: async () => ({ tamam: false, hata: 'yanlis', kalanDeneme: 3, beklemeSn: 0 }) });
    await user.type(alan(), PAROLA);
    await user.click(acDugmesi());
    expect(await screen.findByRole('alert')).toHaveTextContent(L.yanlis(3));
    expect(alan()).toHaveValue('');
    expect(alan()).toHaveFocus();
    expect(acDugmesi()).toBeEnabled();
    expect(onAcildi).not.toHaveBeenCalled();
  });

  it('kalanDeneme 0 + beklemeSn 60: yanlisBekle ve bekle("1 dakika"); alan ve düğme kapalı; 60 sn sonra açılır', async () => {
    // Sahte saatle userEvent yerine fireEvent (projedeki emsal: tests/components/komut-kutusu.test.tsx).
    vi.useFakeTimers();
    kur({ ac: async () => ({ tamam: false, hata: 'yanlis', kalanDeneme: 0, beklemeSn: 60 }) });
    fireEvent.change(alan(), { target: { value: PAROLA } });
    fireEvent.click(acDugmesi());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByRole('alert')).toHaveTextContent(L.yanlisBekle);
    expect(screen.getByText(L.bekle(L.dakika(1)))).toBeInTheDocument();
    expect(alan()).toBeDisabled();
    expect(acDugmesi()).toBeDisabled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByText(L.bekle(L.saniye(59)))).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(59_000);
    });
    expect(alan()).toBeEnabled();
    expect(acDugmesi()).toBeEnabled();
    expect(screen.queryByText(L.bekle(L.saniye(1)))).not.toBeInTheDocument();
  });

  it('bekle sonucu: bekleme metni, form kapalı', async () => {
    const { user } = kur({ ac: async () => ({ tamam: false, hata: 'bekle', beklemeSn: 125 }) });
    await user.type(alan(), PAROLA);
    await user.click(acDugmesi());
    expect(await screen.findByText(L.bekle(L.dakika(3)))).toBeInTheDocument();
    expect(alan()).toBeDisabled();
  });

  it('başlangıç beklemeSn 45: bekle("45 saniye") ve form kapalı', () => {
    kur({ beklemeSn: 45 });
    expect(screen.getByText(L.bekle(L.saniye(45)))).toBeInTheDocument();
    expect(alan()).toBeDisabled();
    expect(acDugmesi()).toBeDisabled();
  });

  it('bilinmeyen: hata metni', async () => {
    const { user } = kur({ ac: async () => ({ tamam: false, hata: 'bilinmeyen' }) });
    await user.type(alan(), PAROLA);
    await user.click(acDugmesi());
    expect(await screen.findByRole('alert')).toHaveTextContent(L.hata);
  });

  it('köprü fırlatırsa hata metni', async () => {
    const { user } = kur({
      ac: async () => {
        throw new Error('kanal');
      },
    });
    await user.type(alan(), PAROLA);
    await user.click(acDugmesi());
    expect(await screen.findByRole('alert')).toHaveTextContent(L.hata);
  });

  it('çift tıklama tek çağrı', async () => {
    let coz: (s: KilitSonucu) => void = () => {};
    const { user, ac } = kur({ ac: () => new Promise((r) => (coz = r)) });
    await user.type(alan(), PAROLA);
    await user.dblClick(acDugmesi());
    expect(ac).toHaveBeenCalledTimes(1);
    await act(async () => coz({ tamam: true }));
  });

  it('"Parolamı unuttum" kurtarma formunu açar; "Parola girişine dön" geri getirir', async () => {
    const { user } = kur();
    await user.click(screen.getByRole('button', { name: L.unuttum }));
    expect(screen.getByRole('heading', { level: 1, name: R.baslik })).toBeInTheDocument();
    expect(screen.getByLabelText(R.anahtar, { selector: 'input' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: R.geri }));
    expect(screen.getByRole('heading', { level: 1, name: L.baslik })).toBeInTheDocument();
  });

  it('kurtarma formu başarıyla dönünce onAcildi çağrılır', async () => {
    const { user, kurtar, onAcildi } = kur();
    await user.click(screen.getByRole('button', { name: L.unuttum }));
    await user.type(screen.getByLabelText(R.anahtar, { selector: 'input' }), 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01');
    await user.type(screen.getByLabelText(R.yeniParola, { selector: 'input' }), PAROLA);
    await user.type(screen.getByLabelText(R.yeniParolaTekrar, { selector: 'input' }), PAROLA);
    await user.click(screen.getByRole('button', { name: new RegExp(R.kaydet) }));
    expect(kurtar).toHaveBeenCalledWith({ anahtar: 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01', yeniParola: PAROLA });
    expect(onAcildi).toHaveBeenCalledTimes(1);
  });
});
