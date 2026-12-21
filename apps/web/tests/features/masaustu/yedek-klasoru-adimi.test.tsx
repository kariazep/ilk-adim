// apps/web/tests/features/masaustu/yedek-klasoru-adimi.test.tsx
// Y8-3 kartı P3-1, G12, G15 — kapı sayfasının "Yedek klasörü" adımı: nereye, neden (Google Drive önerisi), "Klasör seç",
// "Şimdilik geç"; seçilince klasörün YALNIZ adı (yol değil) ve "Devam". Klasörü ana süreç seçer, yol arayüzden gitmez.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { YedekDurumu, YedekKlasoruSonucu } from '@shared/masaustu-kopru';
import { YedekKlasoruAdimi, klasorAdi } from '../../../src/features/masaustu/yedek-klasoru-adimi';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const Y = MASAUSTU_METIN.yedek;
const A = Y.adim;
// Atılabilir test yolu.
const HEDEF = 'G:\\Drive\\Okul Yedek';

function sahteKopru(sec: () => Promise<YedekKlasoruSonucu>, ertele: () => Promise<boolean> = async () => true) {
  const durum: YedekDurumu = {
    hedef: HEDEF,
    sonYedek: null,
    sonKopya: null,
    kopyaBekliyor: true,
    suren: null,
    uyari: null,
    sonHata: null,
  };
  return {
    yedekKlasoruSec: vi.fn(sec),
    yedekKlasorunuErtele: vi.fn(ertele),
    yedekDurumu: vi.fn(async () => durum),
  };
}

describe('YedekKlasoruAdimi', () => {
  it('başlık, neden, Google Drive önerisi ve iki düğme; köprü çağrılmaz', () => {
    const kopru = sahteKopru(async () => ({ durum: 'secildi' }));
    render(<YedekKlasoruAdimi kopru={kopru} onBitti={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1, name: A.baslik })).toBeInTheDocument();
    expect(screen.getByText(A.aciklama)).toBeInTheDocument();
    expect(screen.getByText(A.oneri)).toBeInTheDocument();
    expect(screen.getByText(A.gecNotu)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: A.klasorSec })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: A.simdilikGec })).toBeInTheDocument();
    expect(kopru.yedekKlasoruSec).not.toHaveBeenCalled();
  });

  it('seçilince klasörün adı (yol değil) ve "Devam"; "Devam" onBitti çağırır, köprüye yeniden gitmez', async () => {
    const user = userEvent.setup();
    const onBitti = vi.fn();
    const kopru = sahteKopru(async () => ({ durum: 'secildi' }));
    render(<YedekKlasoruAdimi kopru={kopru} onBitti={onBitti} />);
    await user.click(screen.getByRole('button', { name: A.klasorSec }));
    expect(await screen.findByText('Okul Yedek')).toBeInTheDocument();
    expect(screen.queryByText(HEDEF)).toBeNull();
    expect(screen.getByText(A.secilen)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: A.simdilikGec })).toBeNull();
    await user.click(screen.getByRole('button', { name: A.devam }));
    expect(onBitti).toHaveBeenCalledTimes(1);
    expect(kopru.yedekKlasoruSec).toHaveBeenCalledTimes(1);
    expect(kopru.yedekKlasorunuErtele).not.toHaveBeenCalled();
  });

  it('durum okunamazsa ad yerine "seçildi" metni; "Devam" yine çalışır', async () => {
    const user = userEvent.setup();
    const kopru = { ...sahteKopru(async () => ({ durum: 'secildi' })), yedekDurumu: vi.fn(async () => null) };
    render(<YedekKlasoruAdimi kopru={kopru} onBitti={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: A.klasorSec }));
    expect(await screen.findByText(Y.klasorSonuc.secildi)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: A.devam })).toBeInTheDocument();
  });

  it('vazgeçilirse hiçbir şey değişmez', async () => {
    const user = userEvent.setup();
    const kopru = sahteKopru(async () => ({ durum: 'vazgecildi' }));
    render(<YedekKlasoruAdimi kopru={kopru} onBitti={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: A.klasorSec }));
    await waitFor(() => expect(screen.getByRole('button', { name: A.klasorSec })).toBeEnabled());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: A.devam })).toBeNull();
  });

  it.each<['yazilamiyor' | 'uygun-degil' | 'bilinmeyen']>([['yazilamiyor'], ['uygun-degil'], ['bilinmeyen']])(
    'reddedilirse (%s) nedenin metni kartta yazılır',
    async (neden) => {
      const user = userEvent.setup();
      const kopru = sahteKopru(async () => ({ durum: 'hata', neden }));
      render(<YedekKlasoruAdimi kopru={kopru} onBitti={vi.fn()} />);
      await user.click(screen.getByRole('button', { name: A.klasorSec }));
      expect(await screen.findByRole('alert')).toHaveTextContent(Y.klasorSonuc[neden]);
    },
  );

  it('"Şimdilik geç" erteler ve onBitti çağırır; erteleme olmazsa hata yazar, onBitti çağrılmaz', async () => {
    const user = userEvent.setup();
    const onBitti = vi.fn();
    let tamam = false;
    const kopru = sahteKopru(async () => ({ durum: 'secildi' }), async () => tamam);
    render(<YedekKlasoruAdimi kopru={kopru} onBitti={onBitti} />);
    await user.click(screen.getByRole('button', { name: A.simdilikGec }));
    expect(await screen.findByRole('alert')).toHaveTextContent(Y.islemHatasi);
    expect(onBitti).not.toHaveBeenCalled();
    tamam = true;
    await user.click(screen.getByRole('button', { name: A.simdilikGec }));
    await waitFor(() => expect(onBitti).toHaveBeenCalledTimes(1));
    expect(kopru.yedekKlasorunuErtele).toHaveBeenCalledTimes(2);
  });

  it('klasorAdi: iki ayraçla son parça; sondaki ayraç yok sayılır', () => {
    expect(klasorAdi('G:\\Drive\\Okul Yedek')).toBe('Okul Yedek');
    expect(klasorAdi('G:\\Drive\\Okul Yedek\\')).toBe('Okul Yedek');
    expect(klasorAdi('/home/a/yedek')).toBe('yedek');
    expect(klasorAdi('D:\\')).toBe('D:');
  });
});
