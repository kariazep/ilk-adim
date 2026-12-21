// apps/web/tests/features/masaustu/kopya-kapali-ekrani.test.tsx
// Y8-4 kartı P3 iş 3, K-Y8-21 — kapının `kopya-kapali` aşaması: kapatma tarihi, okul bilgisayarına dönüşün dört adımı
// sırayla ve altında "Yedekten geri yükle".
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KopyaKapaliEkrani } from '../../../src/features/masaustu/kopya-kapali-ekrani';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const K = MASAUSTU_METIN.kopyaKapatma.kapali;
const G = MASAUSTU_METIN.geriYukleme;

describe('KopyaKapaliEkrani', () => {
  it('tarih İstanbul saatiyle; dört adım sırayla: eşitleme, yükleme, denetim, kaldırma', () => {
    render(<KopyaKapaliEkrani tarih="2026-12-16T15:05:00.000Z" gec={vi.fn()} onGecildi={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1, name: K.baslik })).toBeInTheDocument();
    expect(screen.getByText(K.aciklama('16.12.2026 18:05'))).toBeInTheDocument();
    const adimlar = within(screen.getByRole('list', { name: K.sirada })).getAllByRole('listitem');
    expect(adimlar).toHaveLength(4);
    expect(adimlar[0]).toHaveTextContent(/eşitlenmesini bekleyin/);
    expect(adimlar[1]).toHaveTextContent(/Ayarlar → Yedekleme.*"Yedekten geri yükle".*en yeni yedeği yükleyin/);
    expect(adimlar[2]).toHaveTextContent(/denetleyin/);
    expect(adimlar[3]).toHaveTextContent(/"Verileri de sil" seçeneğiyle kaldırın/);
  });

  it('tarih okunamadıysa tarihsiz metin', () => {
    render(<KopyaKapaliEkrani tarih={null} gec={vi.fn()} onGecildi={vi.fn()} />);
    expect(screen.getByText(K.aciklamaTarihsiz)).toBeInTheDocument();
  });

  it('"Yedekten geri yükle" sihirbaza geçer; açılmazsa söyler', async () => {
    const gec = vi.fn(async () => true);
    const onGecildi = vi.fn();
    const user = userEvent.setup();
    render(<KopyaKapaliEkrani tarih={null} gec={gec} onGecildi={onGecildi} />);
    gec.mockResolvedValueOnce(false);
    await user.click(screen.getByRole('button', { name: G.dugme }));
    expect(await screen.findByRole('alert')).toHaveTextContent(G.acilamadi);
    expect(onGecildi).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: G.dugme }));
    await waitFor(() => expect(onGecildi).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
