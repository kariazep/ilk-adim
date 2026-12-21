// apps/web/tests/features/masaustu/geri-yukleme-sihirbazi.test.tsx
// Y8-4 kartı P3, G15 – G17 — geri yükleme sihirbazı (kapı sayfasının `geri-yukleme` aşaması): yedek seç → gerekiyorsa
// parola ya da kurtarma anahtarı → özet ve onay. GE-1 özetin beş durumu · GE-2 hata metinleri ve zorunlu iki cümle ·
// GE-3 tek çağrı, yeniden okuma ve sırrın bırakılması · GE-7 yedek nedenlerinin ve hata nedenlerinin sade metni.
import { describe, it, expect, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {
  GeriYuklemeDosyaSecimi,
  GeriYuklemeGirisi,
  GeriYuklemeHataNedeni,
  GeriYuklemeListesi,
  GeriYuklemeOzeti,
  GeriYuklemeSinamaGirdisi,
  GeriYuklemeSinamasi,
  GeriYuklenebilirYedek,
  YedekDosyasiNedeni,
} from '@shared/masaustu-kopru';
import { GeriYuklemeSihirbazi } from '../../../src/features/masaustu/geri-yukleme-sihirbazi';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const G = MASAUSTU_METIN.geriYukleme;
// Atılabilir test değeri.
const SIR = 'deneme-sir-1';

const YENI: GeriYuklenebilirYedek = {
  kimlik: 'k-yeni',
  tarih: '2026-12-16T15:05:00.000Z',
  neden: 'elle',
  bayt: 5_242_880,
  yer: 'bilgisayar',
};
const ESKI: GeriYuklenebilirYedek = {
  kimlik: 'k-eski',
  tarih: '2026-12-13T09:00:00.000Z',
  neden: 'gunluk',
  bayt: 4_194_304,
  yer: 'klasor',
};

const OZET: GeriYuklemeOzeti = {
  yedekTarihi: ESKI.tarih,
  sonDegisiklik: '2026-12-16T09:30:00.000Z',
  sonYedek: '2026-12-15T18:00:00.000Z',
  okulVar: true,
  baskaKurulum: false,
  parolaDegisir: false,
  guvenlikYedegi: true,
};

function sahteKopru({
  liste = { yedekler: [YENI, ESKI], klasorOkunamadi: false },
  sina = async () => ({ tamam: true, ozet: OZET }),
  dosya = async () => ({ durum: 'vazgecildi' }),
  baslat = async () => true,
  cik = async () => undefined,
}: {
  liste?: GeriYuklemeListesi | null;
  sina?: (girdi: GeriYuklemeSinamaGirdisi) => Promise<GeriYuklemeSinamasi>;
  dosya?: () => Promise<GeriYuklemeDosyaSecimi>;
  baslat?: () => Promise<boolean>;
  cik?: () => Promise<void>;
} = {}) {
  return {
    geriYuklemeListesi: vi.fn(async () => liste),
    geriYuklemeDosyasiSec: vi.fn(dosya),
    geriYuklemeSina: vi.fn(sina),
    geriYuklemeBaslat: vi.fn(baslat),
    geriYuklemedenCik: vi.fn(cik),
  };
}

function ciz(kopru: ReturnType<typeof sahteKopru>, giris: GeriYuklemeGirisi = 'ayar') {
  const onBitti = vi.fn();
  const user = userEvent.setup();
  render(<GeriYuklemeSihirbazi giris={giris} kopru={kopru} onBitti={onBitti} />);
  return { onBitti, user };
}

const devam = () => screen.getByRole('button', { name: new RegExp(`^${G.sec.devam}`) });
const ac = () => screen.getByRole('button', { name: new RegExp(`^${G.anahtar.devam}`) });
const vazgec = () => screen.getByRole('button', { name: new RegExp(`^${G.vazgec}`) });
const sirAlani = (etiket: string = G.anahtar.parolaAlani) => screen.getByLabelText(etiket, { selector: 'input' });

async function ozeteGit(ozet: GeriYuklemeOzeti, giris: GeriYuklemeGirisi = 'ayar') {
  const kopru = sahteKopru({ sina: async () => ({ tamam: true, ozet }) });
  const s = ciz(kopru, giris);
  await s.user.click(await screen.findByRole('radio', { name: /13\.12\.2026 12:00/ }));
  await s.user.click(devam());
  await screen.findByRole('heading', { level: 1, name: giris === 'kurulum' ? G.ozet.baslikKurulum : G.ozet.baslik });
  return { ...s, kopru };
}

describe('Geri yükleme sihirbazı — yedek seçme', () => {
  it('her yedeğin tarihi, sade nedeni, boyutu ve yeri yazılır; en yenisi seçili gelir', async () => {
    const kopru = sahteKopru();
    ciz(kopru);
    expect(screen.getByRole('status', { name: G.sec.yukleniyor })).toBeInTheDocument();
    const yeni = await screen.findByRole('radio', { name: /16\.12\.2026 18:05/ });
    expect(yeni).toBeChecked();
    expect(yeni).toHaveAccessibleName(
      expect.stringMatching(new RegExp(`${G.nedenler.elle}.*${G.boyut('5,0')}.*${G.yerler.bilgisayar}`)),
    );
    const eski = screen.getByRole('radio', { name: /13\.12\.2026 12:00/ });
    expect(eski).not.toBeChecked();
    expect(eski).toHaveAccessibleName(
      expect.stringMatching(new RegExp(`${G.nedenler.gunluk}.*${G.boyut('4,0')}.*${G.yerler.klasor}`)),
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(kopru.geriYuklemeListesi).toHaveBeenCalledTimes(1);
  });

  it('seçilen yedek bu bilgisayarın anahtarıyla sınanır (anahtar sorulmadan)', async () => {
    const { kopru } = await ozeteGit(OZET);
    expect(kopru.geriYuklemeSina).toHaveBeenCalledTimes(1);
    expect(kopru.geriYuklemeSina).toHaveBeenCalledWith({ kimlik: ESKI.kimlik, anahtar: null });
  });

  it('liste boşsa "Bu bilgisayarda yedek yok" ve dosya seçme; "Devam" yok', async () => {
    ciz(sahteKopru({ liste: { yedekler: [], klasorOkunamadi: false } }));
    expect(await screen.findByText(G.sec.bosBaslik)).toBeInTheDocument();
    expect(G.sec.bosBaslik).toBe('Bu bilgisayarda yedek yok');
    expect(screen.getByRole('button', { name: G.sec.baskaDosya })).toBeEnabled();
    expect(screen.queryByRole('button', { name: new RegExp(`^${G.sec.devam}`) })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('yedek klasörü okunamadıysa bilgisayardaki yedekler gösterilir ve söylenir', async () => {
    ciz(sahteKopru({ liste: { yedekler: [YENI], klasorOkunamadi: true } }));
    expect(await screen.findByText(G.sec.klasorOkunamadi)).toBeInTheDocument();
    expect(screen.getByRole('radio')).toBeChecked();
  });

  it('liste okunamazsa hata ve "Yeniden dene"; durum da yeniden okunur (program kilitlenmiş olabilir)', async () => {
    const kopru = sahteKopru();
    kopru.geriYuklemeListesi.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('kanal'));
    const { user, onBitti } = ciz(kopru);
    expect(await screen.findByRole('alert')).toHaveTextContent(G.sec.listeOkunamadi);
    expect(onBitti).toHaveBeenCalledTimes(1);
    // İkinci deneme fırlatır, üçüncüsü listeyi verir.
    await user.click(screen.getByRole('button', { name: G.sec.tekrarDene }));
    await waitFor(() => expect(kopru.geriYuklemeListesi).toHaveBeenCalledTimes(2));
    await user.click(await screen.findByRole('button', { name: G.sec.tekrarDene }));
    expect(await screen.findAllByRole('radio')).toHaveLength(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('"Başka dosya seç": seçilen dosya hemen sınanır; vazgeçilirse hiçbir şey değişmez', async () => {
    const secilen: GeriYuklenebilirYedek = { ...ESKI, kimlik: 'k-dosya', yer: 'secilen' };
    const kopru = sahteKopru();
    kopru.geriYuklemeDosyasiSec
      .mockResolvedValueOnce({ durum: 'vazgecildi' })
      .mockResolvedValueOnce({ durum: 'secildi', yedek: secilen });
    const { user } = ciz(kopru);
    await screen.findAllByRole('radio');
    await user.click(screen.getByRole('button', { name: G.sec.baskaDosya }));
    await waitFor(() => expect(screen.getByRole('button', { name: G.sec.baskaDosya })).toBeEnabled());
    expect(kopru.geriYuklemeSina).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: G.sec.baskaDosya }));
    await screen.findByRole('heading', { level: 1, name: G.ozet.baslik });
    expect(kopru.geriYuklemeSina).toHaveBeenCalledWith({ kimlik: 'k-dosya', anahtar: null });
    // Geri dönünce seçilen dosya listede ve seçilidir.
    await user.click(screen.getByRole('button', { name: G.ozet.baskaYedek }));
    expect(await screen.findByRole('radio', { name: new RegExp(G.yerler.secilen) })).toBeChecked();
  });

  it('adım değişince odak yeni başlığa gider; ilk çizimde gitmez', async () => {
    const { user } = ciz(sahteKopru());
    const baslik = await screen.findByRole('heading', { level: 1, name: G.sec.baslik });
    await screen.findAllByRole('radio');
    expect(baslik).not.toHaveFocus();
    await user.click(devam());
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: G.ozet.baslik })).toHaveFocus());
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});

describe('Geri yükleme sihirbazı — özet (GE-1)', () => {
  it('GE-1 — yedek eski: silinecek aralık ve süre, iki tarih yan yana', async () => {
    await ozeteGit(OZET);
    expect(screen.getByText(G.ozet.yedek).closest('div')).toHaveTextContent('13.12.2026 12:00');
    expect(screen.getByText(G.ozet.sonDegisiklik).closest('div')).toHaveTextContent('16.12.2026 12:30');
    expect(
      screen.getByText(G.ozet.silinecek('13.12.2026 12:00', '16.12.2026 12:30', 'yaklaşık 3 gün')),
    ).toBeInTheDocument();
    expect(screen.getByText(G.ozet.yerineGecer)).toBeInTheDocument();
    expect(screen.getByText(G.ozet.guvenlikYedegi)).toBeInTheDocument();
    expect(screen.queryByText(G.ozet.baskaKurulum)).not.toBeInTheDocument();
  });

  it.each([
    ['2026-12-13T09:20:00.000Z', '1 saatten az'],
    ['2026-12-13T14:10:00.000Z', 'yaklaşık 5 saat'],
    ['2026-12-14T10:00:00.000Z', 'yaklaşık 1 gün'],
  ])('GE-1 — son değişiklik %s: süre %s', async (sonDegisiklik, sure) => {
    await ozeteGit({ ...OZET, sonDegisiklik });
    expect(screen.getByText(new RegExp(`\\(${sure}\\) silinecek`))).toBeInTheDocument();
  });

  it('GE-1 — değişiklik yok: yedekten sonra değişiklik yapılmadığı yazılır', async () => {
    await ozeteGit({ ...OZET, sonDegisiklik: '2026-12-13T08:00:00.000Z' });
    expect(screen.getByText('Bu yedekten sonra değişiklik yapılmamış.')).toBeInTheDocument();
    expect(screen.queryByText(/silinecek/)).not.toBeInTheDocument();
  });

  it('GE-1 — yedek daha yeni ama başka kurulumdan: "değişiklik yapılmamış" DENMEZ, uyarı çıkar', async () => {
    await ozeteGit({ ...OZET, sonDegisiklik: '2026-12-10T08:00:00.000Z', baskaKurulum: true });
    expect(screen.getByText(G.ozet.yedekYeni)).toBeInTheDocument();
    expect(screen.queryByText(G.ozet.degisiklikYok)).not.toBeInTheDocument();
    expect(screen.getByText(G.ozet.baskaKurulum)).toBeInTheDocument();
  });

  // Y8-5 kartı G19 (K-Y8-25 a): boş bilgisayarda "Yedekten kur" yolunda ikinci cümle yersizdir.
  it('GN-46 — giriş kurulum + başka kurulum: yalnız ilk cümle', async () => {
    await ozeteGit(
      { ...OZET, sonDegisiklik: null, sonYedek: null, okulVar: false, guvenlikYedegi: false, baskaKurulum: true },
      'kurulum',
    );
    expect(screen.getByText(G.ozet.baskaKurulumKisa)).toBeInTheDocument();
    expect(screen.queryByText(G.ozet.baskaKurulum)).not.toBeInTheDocument();
    expect(screen.queryByText(/bu bilgisayarda yaptığınız değişiklikler/)).not.toBeInTheDocument();
  });

  it('GN-46 — giriş ayar + başka kurulum: iki cümle aynen', async () => {
    await ozeteGit({ ...OZET, baskaKurulum: true }, 'ayar');
    expect(screen.getByText(G.ozet.baskaKurulum)).toBeInTheDocument();
    expect(G.ozet.baskaKurulum.startsWith(G.ozet.baskaKurulumKisa)).toBe(true);
  });

  it('GE-1 — okunamadı: son yedeğin tarihi yazılır', async () => {
    await ozeteGit({ ...OZET, sonDegisiklik: null });
    expect(screen.getByText(G.ozet.sonDegisiklik).closest('div')).toHaveTextContent(G.ozet.okunamadi);
    expect(screen.getByText(G.ozet.degisiklikOkunamadi)).toBeInTheDocument();
    expect(screen.getByText(G.ozet.sonYedek('15.12.2026 21:00'))).toBeInTheDocument();
  });

  it('GE-1 — okul yok: silinecek bir şey olmadığı yazılır, düğme "Kur"', async () => {
    await ozeteGit({ ...OZET, sonDegisiklik: null, sonYedek: null, okulVar: false, guvenlikYedegi: false }, 'kurulum');
    expect(screen.getByText(G.ozet.okulYok)).toBeInTheDocument();
    expect(screen.queryByText(G.ozet.yerineGecer)).not.toBeInTheDocument();
    expect(screen.queryByText(G.ozet.degisiklikOkunamadi)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kur' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: G.ozet.geriYukle })).not.toBeInTheDocument();
  });

  it.each<[string, Partial<GeriYuklemeOzeti>]>([
    ['yedek eski', {}],
    ['değişiklik yok', { sonDegisiklik: OZET.yedekTarihi }],
    ['yedek daha yeni', { sonDegisiklik: '2026-12-01T08:00:00.000Z' }],
    ['okunamadı', { sonDegisiklik: null }],
    ['okul yok', { sonDegisiklik: null, okulVar: false, guvenlikYedegi: false }],
  ])('GE-1 — başka kurulum uyarısı %s durumunda da çıkar', async (_ad, ek) => {
    await ozeteGit({ ...OZET, ...ek, baskaKurulum: true });
    expect(
      screen.getByText(
        'Bu yedek başka bir kurulumda alınmış. O kopya kullanılırken bu bilgisayarda yaptığınız değişiklikler yedekte yoktur.',
      ),
    ).toBeInTheDocument();
  });

  it('G16 — parola cümlesi: bu bilgisayarın anahtarıyla değişmez, parola / anahtarla yedeğin günündeki geçerli', async () => {
    await ozeteGit({ ...OZET, parolaDegisir: false });
    expect(screen.getByText(G.ozet.parolaAyni)).toBeInTheDocument();
    expect(screen.queryByText(G.ozet.parolaDegisir)).not.toBeInTheDocument();
  });

  it('G16 — parolası değişecek yedekte öbür cümle', async () => {
    await ozeteGit({ ...OZET, parolaDegisir: true });
    expect(screen.getByText(G.ozet.parolaDegisir)).toBeInTheDocument();
    expect(screen.queryByText(G.ozet.parolaAyni)).not.toBeInTheDocument();
  });

  it('hata ekranından gelince verinin 30 gün saklandığı, kapalı kopyada kapatma yedeği yazılır', async () => {
    await ozeteGit({ ...OZET, sonDegisiklik: null, guvenlikYedegi: false }, 'hata');
    expect(screen.getByText(G.ozet.kenaraAlinir)).toBeInTheDocument();
    expect(screen.queryByText(G.ozet.guvenlikYedegi)).not.toBeInTheDocument();
    expect(screen.queryByText(G.ozet.kapatmaYedegi)).not.toBeInTheDocument();
  });

  it('kapalı kopyada kapatma yedeği yazılır', async () => {
    await ozeteGit({ ...OZET, sonDegisiklik: null, guvenlikYedegi: false }, 'kopya-kapali');
    expect(screen.getByText(G.ozet.kapatmaYedegi)).toBeInTheDocument();
    expect(screen.queryByText(G.ozet.kenaraAlinir)).not.toBeInTheDocument();
  });
});

describe('Geri yükleme sihirbazı — sınama (GE-2)', () => {
  it('GE-2 — zorunlu iki cümle birebir: seçme adımında ve anahtar adımında', async () => {
    const { user } = ciz(sahteKopru({ sina: async () => ({ tamam: false, hata: 'anahtar-gerekli' }) }));
    expect(screen.getByText('Yalnız kendi aldığınız yedeği seçin.')).toBeInTheDocument();
    await screen.findAllByRole('radio');
    await user.click(devam());
    expect(
      await screen.findByText(
        'Parolanızı da kurtarma anahtarınızı da bilmiyorsanız bu yedek açılamaz; destek de açamaz.',
      ),
    ).toBeInTheDocument();
  });

  it('GE-2 — anahtar gerekli: hata gibi değil, soru olarak sorulur', async () => {
    const { user } = ciz(sahteKopru({ sina: async () => ({ tamam: false, hata: 'anahtar-gerekli' }) }));
    await screen.findAllByRole('radio');
    await user.click(devam());
    expect(await screen.findByRole('heading', { level: 1, name: G.anahtar.baslik })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const turler = screen.getByRole('radiogroup', { name: G.anahtar.turEtiketi });
    expect(within(turler).getByRole('radio', { name: G.anahtar.parola })).toBeChecked();
    expect(within(turler).getByRole('radio', { name: G.anahtar.kurtarma })).not.toBeChecked();
  });

  it.each(['bozuk', 'surum-yeni', 'okunamadi'] as const)('GE-2 — seçilen yedek %s: kendi metni, seçme adımı', async (hata) => {
    const { user } = ciz(sahteKopru({ sina: async () => ({ tamam: false, hata }) }));
    await screen.findAllByRole('radio');
    await user.click(devam());
    expect(await screen.findByRole('alert')).toHaveTextContent(G.hatalar[hata]);
    expect(screen.getByRole('heading', { level: 1, name: G.sec.baslik })).toBeInTheDocument();
    expect(devam()).toBeEnabled();
  });

  it('GE-2 — anahtar yanlış: metni yazılır, alan boşalır, yeniden denenebilir', async () => {
    const kopru = sahteKopru({
      sina: async ({ anahtar }) =>
        anahtar === null ? { tamam: false, hata: 'anahtar-gerekli' } : { tamam: false, hata: 'anahtar-yanlis' },
    });
    const { user } = ciz(kopru);
    await screen.findAllByRole('radio');
    await user.click(devam());
    await user.type(await screen.findByLabelText(G.anahtar.parolaAlani, { selector: 'input' }), SIR);
    await user.click(ac());
    expect(await screen.findByRole('alert')).toHaveTextContent(G.hatalar['anahtar-yanlis']);
    expect(kopru.geriYuklemeSina).toHaveBeenLastCalledWith({
      kimlik: YENI.kimlik,
      anahtar: { tur: 'parola', sir: SIR },
    });
    expect(sirAlani()).toHaveValue('');
    expect(ac()).toBeEnabled();
  });

  it('GE-2 — kurtarma anahtarı seçilince alan boş gelir ve tür "kurtarma" gider', async () => {
    const kopru = sahteKopru({
      sina: async ({ anahtar }) =>
        anahtar === null ? { tamam: false, hata: 'anahtar-gerekli' } : { tamam: true, ozet: OZET },
    });
    const { user } = ciz(kopru);
    await screen.findAllByRole('radio');
    await user.click(devam());
    await user.type(await screen.findByLabelText(G.anahtar.parolaAlani, { selector: 'input' }), SIR);
    await user.click(screen.getByRole('radio', { name: G.anahtar.kurtarma }));
    expect(sirAlani(G.anahtar.kurtarmaAlani)).toHaveValue('');
    await user.type(sirAlani(G.anahtar.kurtarmaAlani), SIR);
    await user.click(ac());
    expect(await screen.findByRole('heading', { level: 1, name: G.ozet.baslik })).toBeInTheDocument();
    expect(kopru.geriYuklemeSina).toHaveBeenLastCalledWith({
      kimlik: YENI.kimlik,
      anahtar: { tur: 'kurtarma', sir: SIR },
    });
  });

  it('GE-2 — boş alanla sınanmaz', async () => {
    const kopru = sahteKopru({ sina: async () => ({ tamam: false, hata: 'anahtar-gerekli' }) });
    const { user } = ciz(kopru);
    await screen.findAllByRole('radio');
    await user.click(devam());
    await screen.findByLabelText(G.anahtar.parolaAlani, { selector: 'input' });
    await user.click(ac());
    expect(kopru.geriYuklemeSina).toHaveBeenCalledTimes(1);
    expect(sirAlani()).toHaveAttribute('aria-invalid', 'true');
  });

  it('GE-2 — seçilen dosya okunamıyorsa dosyanın hata metni', async () => {
    const kopru = sahteKopru({ dosya: async () => ({ durum: 'hata', neden: 'okunamadi' }) });
    const { user } = ciz(kopru);
    await screen.findAllByRole('radio');
    await user.click(screen.getByRole('button', { name: G.sec.baskaDosya }));
    expect(await screen.findByRole('alert')).toHaveTextContent(G.hatalar.okunamadi);
    expect(kopru.geriYuklemeSina).not.toHaveBeenCalled();
  });

  it('GE-2 — sınama fırlatırsa "okunamadı" metni', async () => {
    const { user } = ciz(sahteKopru({ sina: async () => Promise.reject(new Error('kanal')) }));
    await screen.findAllByRole('radio');
    await user.click(devam());
    expect(await screen.findByRole('alert')).toHaveTextContent(G.hatalar.okunamadi);
  });
});

describe('Geri yükleme sihirbazı — başlatma ve vazgeçme (GE-3)', () => {
  it('GE-3 — "Geri yükle"ye iki kez basınca tek çağrı; başlayınca durum yeniden okunur', async () => {
    const { user, kopru, onBitti } = await ozeteGit(OZET);
    let bitir!: (v: boolean) => void;
    kopru.geriYuklemeBaslat.mockImplementation(() => new Promise<boolean>((coz) => (bitir = coz)));
    const dugme = screen.getByRole('button', { name: G.ozet.geriYukle });
    await user.dblClick(dugme);
    expect(kopru.geriYuklemeBaslat).toHaveBeenCalledTimes(1);
    expect(dugme).toBeDisabled();
    expect(vazgec()).toBeDisabled();
    expect(onBitti).not.toHaveBeenCalled();
    await act(async () => bitir(true));
    expect(onBitti).toHaveBeenCalledTimes(1);
    expect(kopru.geriYuklemeBaslat).toHaveBeenCalledTimes(1);
  });

  it.each<[string, () => Promise<boolean>]>([
    ['false dönerse', async () => false],
    ['fırlatırsa', async () => Promise.reject(new Error('kanal'))],
  ])('GE-3 — başlatma %s durum yeniden okunur ve seçme adımına dönülür', async (_ad, baslat) => {
    const { user, kopru, onBitti } = await ozeteGit(OZET);
    kopru.geriYuklemeBaslat.mockImplementation(baslat);
    await user.click(screen.getByRole('button', { name: G.ozet.geriYukle }));
    expect(await screen.findByRole('alert')).toHaveTextContent(G.sec.baslatilamadi);
    expect(onBitti).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { level: 1, name: G.sec.baslik })).toBeInTheDocument();
    expect(await screen.findAllByRole('radio')).toHaveLength(2);
  });

  it('GE-3 — vazgeçince sır bileşende kalmaz; köprüden çıkılır ve durum yeniden okunur', async () => {
    let cikti!: () => void;
    const kopru = sahteKopru({
      sina: async () => ({ tamam: false, hata: 'anahtar-gerekli' }),
      cik: () => new Promise<void>((coz) => (cikti = coz)),
    });
    const { user, onBitti } = ciz(kopru);
    await screen.findAllByRole('radio');
    await user.click(devam());
    await user.type(await screen.findByLabelText(G.anahtar.parolaAlani, { selector: 'input' }), SIR);
    await user.click(vazgec());
    expect(sirAlani()).toHaveValue('');
    expect(onBitti).not.toHaveBeenCalled();
    await act(async () => cikti());
    expect(kopru.geriYuklemedenCik).toHaveBeenCalledTimes(1);
    expect(onBitti).toHaveBeenCalledTimes(1);
  });

  it('GE-3 — "Başka yedek seç"ten sonra anahtar adımı boş alanla açılır', async () => {
    const { user } = ciz(sahteKopru({ sina: async () => ({ tamam: false, hata: 'anahtar-gerekli' }) }));
    await screen.findAllByRole('radio');
    await user.click(devam());
    await user.type(await screen.findByLabelText(G.anahtar.parolaAlani, { selector: 'input' }), SIR);
    await user.click(screen.getByRole('button', { name: G.anahtar.baskaYedek }));
    await user.click(devam());
    expect(await screen.findByLabelText(G.anahtar.parolaAlani, { selector: 'input' })).toHaveValue('');
  });

  it('GE-3 — "Vazgeç" üç adımda da vardır; çıkış fırlatsa da durum yeniden okunur', async () => {
    const kopru = sahteKopru({
      sina: async ({ anahtar }) =>
        anahtar === null ? { tamam: false, hata: 'anahtar-gerekli' } : { tamam: true, ozet: OZET },
      cik: async () => Promise.reject(new Error('kanal')),
    });
    const { user, onBitti } = ciz(kopru);
    await screen.findAllByRole('radio');
    expect(vazgec()).toBeEnabled();
    await user.click(devam());
    await user.type(await screen.findByLabelText(G.anahtar.parolaAlani, { selector: 'input' }), SIR);
    expect(vazgec()).toBeEnabled();
    await user.click(ac());
    await screen.findByRole('heading', { level: 1, name: G.ozet.baslik });
    await user.click(vazgec());
    await waitFor(() => expect(onBitti).toHaveBeenCalledTimes(1));
    expect(kopru.geriYuklemeBaslat).not.toHaveBeenCalled();
  });
});

describe('Geri yükleme metinleri (GE-7)', () => {
  // `Record` türü tür dışı kalanı derlemede düşürür; burada metnin dolu ve birbirinden ayrı olduğu ölçülür.
  const NEDENLER: Record<YedekDosyasiNedeni, string> = G.nedenler;
  const HATALAR: Record<GeriYuklemeHataNedeni, string> = G.hatalar;

  it('GE-7 — sekiz yedek nedeninin ve yedi hata nedeninin ayrı, dolu metni var', () => {
    expect(new Set(Object.values(NEDENLER)).size).toBe(8);
    expect(new Set(Object.values(HATALAR)).size).toBe(7);
    for (const metin of [...Object.values(NEDENLER), ...Object.values(HATALAR)]) expect(metin.length).toBeGreaterThan(5);
  });

  it("GE-7 — yasak anlatım geçmez (gönderim iddiası, teknik sözcük)", () => {
    const metinler: string[] = [];
    const topla = (d: unknown): void => {
      if (typeof d === 'string') metinler.push(d);
      else if (typeof d === 'function') metinler.push(String((d as (...a: unknown[]) => unknown)('x', 'y', 'z')));
      else if (d !== null && typeof d === 'object') Object.values(d).forEach(topla);
    };
    topla(MASAUSTU_METIN.geriYukleme);
    topla(MASAUSTU_METIN.kopyaKapatma);
    expect(metinler.length).toBeGreaterThan(80);
    const yasak = /drive['’]a yüklendi|senkron|bulut|veritabanı|sunucu|migration|dosya yolu/i;
    expect(metinler.filter((m) => yasak.test(m))).toEqual([]);
  });
});
