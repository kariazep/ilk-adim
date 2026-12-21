// apps/web/tests/features/masaustu/tanilama-karti.test.tsx
// Y7-5 kartı P2-1, G2, A1 — `TanilamaKarti` (Ayarlar → Hesabım → Profilim'deki "Tanılama dosyası" kartı). Düğme
// `kopru.tanilamaKaydet()` çağırır; `kaydedildi` başarı bildirimi, `vazgecildi` sessiz, `hata` ya da fırlatma hata
// bildirimi verir. Metinler kartın A4 tablosuyla BİREBİR (`MASAUSTU_METIN.tanilama`).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { KaydetSonucu } from '@shared/masaustu-kopru';

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { toast } from '../../../src/components/ui/toast';
import { TanilamaKarti } from '../../../src/features/masaustu/tanilama-karti';

function sahteKopru(kaydet: () => Promise<KaydetSonucu>) {
  return { tanilamaKaydet: vi.fn(kaydet) };
}

// Yükleniyorken düğmenin erişilebilir adına `UI_METIN.button.yukleniyor` da eklenir; ad içerikle aranır.
function dugme() {
  return screen.getByRole('button', { name: /Tanılama dosyası oluştur/ });
}

beforeEach(() => {
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
});

describe('TanilamaKarti — metinler', () => {
  it('başlık, açıklama ve düğme A4 metinleriyle çizilir', () => {
    render(<TanilamaKarti kopru={sahteKopru(async () => ({ durum: 'vazgecildi' }))} />);
    expect(screen.getByRole('heading', { name: 'Tanılama dosyası' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Bir sorun yaşadığınızda destek için bu dosyayı oluşturup iletin. Dosyada öğrenci, veli ya da okul bilgisi bulunmaz; yalnız uygulamanın teknik kayıtları yer alır.',
      ),
    ).toBeInTheDocument();
    expect(dugme()).toBeEnabled();
  });
});

describe('TanilamaKarti — sonuçlar', () => {
  it('kaydedildi: tanilamaKaydet bir kez çağrılır, başarı bildirimi', async () => {
    const kopru = sahteKopru(async () => ({ durum: 'kaydedildi' }));
    const user = userEvent.setup();
    render(<TanilamaKarti kopru={kopru} />);
    await user.click(dugme());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Tanılama dosyası kaydedildi.'));
    expect(kopru.tanilamaKaydet).toHaveBeenCalledTimes(1);
    expect(kopru.tanilamaKaydet).toHaveBeenCalledWith();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('vazgecildi: bildirim yok, düğme yeniden kullanılabilir', async () => {
    const kopru = sahteKopru(async () => ({ durum: 'vazgecildi' }));
    const user = userEvent.setup();
    render(<TanilamaKarti kopru={kopru} />);
    await user.click(dugme());
    await waitFor(() => expect(dugme()).toBeEnabled());
    expect(kopru.tanilamaKaydet).toHaveBeenCalledTimes(1);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it.each<[string, () => Promise<KaydetSonucu>]>([
    ['hata sonucu', async () => ({ durum: 'hata' })],
    ['köprü hata fırlatıyor', async () => Promise.reject(new Error('kopru'))],
  ])('%s: hata bildirimi', async (_ad, kaydet) => {
    const kopru = sahteKopru(kaydet);
    const user = userEvent.setup();
    render(<TanilamaKarti kopru={kopru} />);
    await user.click(dugme());
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Tanılama dosyası oluşturulamadı. Lütfen tekrar deneyin.'),
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(dugme()).toBeEnabled();
  });

  it('beklerken düğme yükleniyor durumundadır; ikinci tık çağrı üretmez', async () => {
    let bitir!: (sonuc: KaydetSonucu) => void;
    const kopru = sahteKopru(() => new Promise((coz) => { bitir = coz; }));
    const user = userEvent.setup();
    render(<TanilamaKarti kopru={kopru} />);
    await user.click(dugme());
    expect(dugme()).toBeDisabled();
    expect(dugme()).toHaveAttribute('aria-busy', 'true');
    await user.click(dugme());
    expect(kopru.tanilamaKaydet).toHaveBeenCalledTimes(1);
    await act(async () => bitir({ durum: 'kaydedildi' }));
    await waitFor(() => expect(dugme()).toBeEnabled());
    expect(toast.success).toHaveBeenCalledTimes(1);
  });
});
