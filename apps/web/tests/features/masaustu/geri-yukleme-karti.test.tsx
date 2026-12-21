// apps/web/tests/features/masaustu/geri-yukleme-karti.test.tsx
// Y8-4 kartı P3 iş 5, GE-6 — Ayarlar → Okul → Yedekleme'nin iki kartı: "Yedekten geri yükle" ve "Bu kopyayı kapat"
// (klasör yokken düğme kapalı ve nedeni yazılı; onay verilmeden çağrı yok).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { KopyaKapatmaBaslangici } from '@shared/masaustu-kopru';

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { toast } from '../../../src/components/ui/toast';
import { GeriYuklemeKarti, KopyaKapatmaKarti } from '../../../src/features/masaustu/geri-yukleme-karti';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';
import { UI_METIN } from '../../../src/components/ui/messages';

const G = MASAUSTU_METIN.geriYukleme;
const K = MASAUSTU_METIN.kopyaKapatma.kart;

beforeEach(() => {
  vi.mocked(toast.error).mockClear();
  vi.mocked(toast.info).mockClear();
  vi.mocked(toast.success).mockClear();
});

describe('GeriYuklemeKarti', () => {
  // Beklerken düğmenin adı "Yükleniyor" ile başlar: ad sondan eşlenir.
  const dugme = () => screen.getByRole('button', { name: new RegExp(`${G.dugme}$`) });

  it('kart çıpasını taşır; düğme sihirbaza bir kez geçer ve meşgul kalır (pencere değişir)', async () => {
    const geriYuklemeyeGec = vi.fn(async () => true);
    const user = userEvent.setup();
    const { container } = render(<GeriYuklemeKarti kopru={{ geriYuklemeyeGec }} />);
    expect(container.querySelector('#ayar-geri-yukleme')).toHaveTextContent(G.kart.aciklama);
    await user.dblClick(dugme());
    expect(geriYuklemeyeGec).toHaveBeenCalledTimes(1);
    expect(dugme()).toBeDisabled();
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('girilmezse (kullanıcı sayfada kaldı) hiçbir şeyin değişmediği bildirilir', async () => {
    const user = userEvent.setup();
    render(<GeriYuklemeKarti kopru={{ geriYuklemeyeGec: async () => false }} />);
    await user.click(dugme());
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith(G.acilmadi));
    expect(dugme()).toBeEnabled();
  });

  it('köprü fırlatırsa hata bildirilir', async () => {
    const user = userEvent.setup();
    render(<GeriYuklemeKarti kopru={{ geriYuklemeyeGec: async () => Promise.reject(new Error('kanal')) }} />);
    await user.click(dugme());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(G.acilamadi));
    expect(dugme()).toBeEnabled();
  });
});

describe('KopyaKapatmaKarti (GE-6)', () => {
  const dugme = () => screen.getByRole('button', { name: new RegExp(`${K.dugme}$`) });
  const onayDugmesi = () =>
    within(screen.getByRole('dialog', { name: K.onayBaslik })).getByRole('button', { name: new RegExp(`${K.onayla}$`) });

  function ciz(sonuc: () => Promise<KopyaKapatmaBaslangici>, klasorVar = true) {
    const kopyayiKapat = vi.fn(sonuc);
    const user = userEvent.setup();
    const s = render(<KopyaKapatmaKarti kopru={{ kopyayiKapat }} klasorVar={klasorVar} />);
    return { kopyayiKapat, user, ...s };
  }

  it('GE-6 — kart ne zaman kullanılacağını söyler ve çıpasını taşır', () => {
    const { container } = ciz(async () => ({ basladi: true }));
    expect(container.querySelector('#ayar-kopya-kapat')).toHaveTextContent(K.aciklama);
    expect(screen.queryByText(K.klasorGerekli)).not.toBeInTheDocument();
  });

  it('GE-6 — klasör seçili değilken düğme kapalı ve nedeni düğmeye bağlı', async () => {
    const { kopyayiKapat, user } = ciz(async () => ({ basladi: true }), false);
    expect(dugme()).toBeDisabled();
    expect(dugme()).toHaveAccessibleDescription(K.klasorGerekli);
    await user.click(dugme());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(kopyayiKapat).not.toHaveBeenCalled();
  });

  it('GE-6 — onay verilmeden çağrı yok: pencere açılır, "Vazgeç" kapatır', async () => {
    const { kopyayiKapat, user } = ciz(async () => ({ basladi: true }));
    await user.click(dugme());
    const pencere = screen.getByRole('dialog', { name: K.onayBaslik });
    expect(pencere).toHaveTextContent(K.onayAciklama);
    expect(kopyayiKapat).not.toHaveBeenCalled();
    await user.click(within(pencere).getByRole('button', { name: UI_METIN.confirmDialog.vazgec }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(kopyayiKapat).not.toHaveBeenCalled();
  });

  it('GE-6 — onaylanınca tek çağrı', async () => {
    let bitir!: (s: KopyaKapatmaBaslangici) => void;
    const { kopyayiKapat, user } = ciz(() => new Promise((coz) => (bitir = coz)));
    await user.click(dugme());
    await user.dblClick(onayDugmesi());
    expect(kopyayiKapat).toHaveBeenCalledTimes(1);
    await act(async () => bitir({ basladi: true }));
    expect(toast.error).not.toHaveBeenCalled();
  });

  it.each<[string, () => Promise<KopyaKapatmaBaslangici>, string]>([
    ['klasör yok', async () => ({ basladi: false, neden: 'klasor-yok' }), K.klasorYok],
    ['bilinmeyen', async () => ({ basladi: false, neden: 'bilinmeyen' }), K.hata],
    ['köprü fırlatır', async () => Promise.reject(new Error('kanal')), K.hata],
  ])('GE-6 — başlamazsa (%s) nedeni bildirilir, pencere kapanır', async (_ad, sonuc, metin) => {
    const { user } = ciz(sonuc);
    await user.click(dugme());
    await user.click(onayDugmesi());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(metin));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(dugme()).toBeEnabled();
  });

  it('GE-6 — "Sayfada kal" seçilirse (vazgeçildi) sessizce kapanır', async () => {
    const { user } = ciz(async () => ({ basladi: false, neden: 'vazgecildi' }));
    await user.click(dugme());
    await user.click(onayDugmesi());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
  });
});
