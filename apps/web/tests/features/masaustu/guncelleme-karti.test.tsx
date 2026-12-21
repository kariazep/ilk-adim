// apps/web/tests/features/masaustu/guncelleme-karti.test.tsx
// Y8-5 kartı P3-3, G16 — `GuncellemeKartlari` (Ayarlar → Okul → Güncelleme sayfasının içeriği): GN-43. Kurulu sürüm,
// son denetim ("Henüz denetlenmedi" dahil), durum satırı, "Denetle", hazırsa G15'in düğmesi; elle denetimin üç hatası
// üç ayrı metin; `etkin: false` iken "Denetle" kapalı ve nedeni yazar.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { GuncellemeDurumu, GuncellemeHatasi } from '@shared/masaustu-kopru';
import { GuncellemeKartlari } from '../../../src/features/masaustu/guncelleme-karti';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const U = MASAUSTU_METIN.guncelleme;
const S = U.sayfa;

const GUNCEL: GuncellemeDurumu = {
  surum: '0.9.0',
  etkin: true,
  asama: 'bos',
  yeniSurum: null,
  notlar: null,
  yuzde: null,
  sonDenetim: '2026-12-18T09:00:00.000Z',
  sonHata: null,
  engel: null,
};

function ciz(durum: Partial<GuncellemeDurumu> = {}) {
  const kopru = {
    guncellemeDenetle: vi.fn(async () => ({ ...GUNCEL, ...durum })),
    guncellemeKur: vi.fn(() => new Promise<never>(() => undefined)),
  };
  const yenile = vi.fn(async () => undefined);
  const user = userEvent.setup();
  render(<GuncellemeKartlari durum={{ ...GUNCEL, ...durum }} kopru={kopru} yenile={yenile} />);
  return { kopru, yenile, user };
}

const durumSatiri = () => screen.getByRole('status', { name: S.durumEtiketi });
const denetle = () => screen.getByRole('button', { name: new RegExp(S.denetle) });

describe('Güncelleme kartları — GN-43', () => {
  it('GN-43 — güncel: kurulu sürüm, son denetim (İstanbul saati), "Program güncel.", Denetle etkin, kur düğmesi yok', () => {
    ciz();
    expect(screen.getByText(S.kuruluSurum).closest('div')).toHaveTextContent('0.9.0');
    expect(screen.getByText(S.sonDenetim).closest('div')).toHaveTextContent('18.12.2026 12:00');
    expect(durumSatiri()).toHaveTextContent(S.durumlar.guncel);
    expect(denetle()).toBeEnabled();
    expect(screen.queryByRole('button', { name: U.guncelle })).not.toBeInTheDocument();
    expect(screen.getByText(S.kurulacakYok)).toBeInTheDocument();
  });

  it('GN-43 — hiç denetlenmedi: "Henüz denetlenmedi"', () => {
    ciz({ sonDenetim: null });
    expect(screen.getByText(S.sonDenetim).closest('div')).toHaveTextContent(S.henuzDenetlenmedi);
  });

  it('GN-43 — denetleniyor: durum satırı ve Denetle kapalı', () => {
    ciz({ asama: 'denetleniyor' });
    expect(durumSatiri()).toHaveTextContent(S.durumlar.denetleniyor);
    expect(denetle()).toBeDisabled();
  });

  it('GN-43 — indiriliyor: sürüm ve yüzde', () => {
    ciz({ asama: 'indiriliyor', yeniSurum: '0.9.1', yuzde: 42 });
    expect(durumSatiri()).toHaveTextContent(S.durumlar.indiriliyor('0.9.1', 42));
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '42');
  });

  it('GN-43 — hazır: sürüm ve "Güncelle ve yeniden başlat" (onay penceresini açar)', async () => {
    const { user, kopru } = ciz({ asama: 'hazir', yeniSurum: '0.9.1', notlar: 'Yenilikler' });
    expect(durumSatiri()).toHaveTextContent(S.durumlar.hazir('0.9.1'));
    await user.click(screen.getByRole('button', { name: U.guncelle }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(kopru.guncellemeKur).not.toHaveBeenCalled();
  });

  it('GN-43 — hazır + engel: kur düğmesi kapalı ve nedeni yazar', () => {
    ciz({ asama: 'hazir', yeniSurum: '0.9.1', engel: 'toren' });
    expect(screen.getByRole('button', { name: U.guncelle })).toBeDisabled();
    expect(screen.getByText(U.engeller.toren)).toBeInTheDocument();
  });

  it.each<GuncellemeHatasi>(['baglanti', 'dogrulama', 'bilinmeyen'])('GN-43 — elle denetim hatası %s: kendi metni', (hata) => {
    ciz({ sonHata: hata });
    expect(screen.getByRole('alert')).toHaveTextContent(S.hatalar[hata]);
    for (const baska of (['baglanti', 'dogrulama', 'bilinmeyen'] as const).filter((h) => h !== hata)) {
      expect(screen.queryByText(S.hatalar[baska])).not.toBeInTheDocument();
    }
  });

  it('GN-43 — üç hata metni birbirinden farklı', () => {
    expect(new Set(Object.values(S.hatalar)).size).toBe(3);
  });

  it('GN-43 — etkin false: Denetle kapalı ve nedeni yazar', () => {
    ciz({ etkin: false });
    expect(denetle()).toBeDisabled();
    expect(screen.getByText(S.kapali)).toBeInTheDocument();
  });

  it('GN-43 — "Denetle" köprüyü bir kez çağırır (beklerken çift tık dahil), düğme meşgul; bitince durumu yeniler', async () => {
    const { user, kopru, yenile } = ciz();
    let bitir!: (d: GuncellemeDurumu) => void;
    kopru.guncellemeDenetle.mockImplementationOnce(() => new Promise<GuncellemeDurumu>((coz) => (bitir = coz)));
    await user.dblClick(denetle());
    expect(kopru.guncellemeDenetle).toHaveBeenCalledTimes(1);
    expect(denetle()).toBeDisabled();
    expect(yenile).not.toHaveBeenCalled();
    bitir(GUNCEL);
    await waitFor(() => expect(yenile).toHaveBeenCalledTimes(1));
    expect(kopru.guncellemeDenetle).toHaveBeenCalledTimes(1);
  });

  it('GN-43 — "Denetle" köprüsü fırlatsa da durum yenilenir, düğme yeniden basılabilir', async () => {
    const { user, kopru, yenile } = ciz();
    kopru.guncellemeDenetle.mockRejectedValueOnce(new Error('kanal'));
    await user.click(denetle());
    await waitFor(() => expect(yenile).toHaveBeenCalledTimes(1));
    expect(denetle()).toBeEnabled();
  });

  it('GN-43 — iki kart çıpası: #ayar-guncelleme ve #ayar-guncelleme-kur', () => {
    ciz();
    expect(within(document.getElementById('ayar-guncelleme')!).getByText(S.surumBaslik)).toBeInTheDocument();
    expect(within(document.getElementById('ayar-guncelleme-kur')!).getByText(S.kurBaslik)).toBeInTheDocument();
  });
});
