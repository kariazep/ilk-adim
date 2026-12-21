// apps/web/tests/features/masaustu/acilis-kapisi.test.tsx
// Y6-5 kartı A7 — AcilisKapisi (Y7-7 G9: köprü zorunlu; girişi köprü yokken fırlatır): açılış durumunu 250 ms'de bir
// yoklar, duruma göre ilerleme ekranı / ilk kurulum sihirbazı / hata ekranı gösterir; `hazir`da bir kez geçer.
// Y6-6 kartı A7: kilidin dört aşaması (sır kurtarma, parola belirleme, kilit, kilit bozuk) da kapıda çizilir; `hazir`
// `donus` yoluna geçer; bir köprü formu `tamam` dönünce durum BİR kez yeniden okunur; yoklama yalnız `aciliyor`da sürer.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AcilisDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import { AcilisKapisi } from '../../../src/features/masaustu/acilis-kapisi';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';
import { ONBOARDING_METIN } from '../../../src/features/onboarding/messages';

// Atılabilir test değerleri.
const ANAHTAR = 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01';
const PAROLA = 'deneme parolası 1';

function sahteKopru(acilisDurumu: () => Promise<AcilisDurumu>) {
  const durum = vi.fn(acilisDurumu);
  const kopru: IlkadimKoprusu = {
    surum: '0.0.0',
    baglanti: null,
    oturumAl: async () => null,
    pdfKaydet: async () => ({ durum: 'vazgecildi' }),
    acilisDurumu: durum,
    ilkKurulum: vi.fn(async () => ({ tamam: true }) as const),
    parolaHazirla: vi.fn(async () => ({ tamam: true, kurtarmaAnahtari: ANAHTAR }) as const),
    parolaOnayla: vi.fn(async () => true),
    kilidiAc: vi.fn(async () => ({ tamam: true }) as const),
    kurtarmaIleYenile: vi.fn(async () => ({ tamam: true }) as const),
    sirlariKurtar: vi.fn(async () => ({ tamam: true }) as const),
    kilitle: vi.fn(async () => undefined),
    parolaDegistir: vi.fn(async () => ({ tamam: true }) as const),
    kilitAyari: vi.fn(async () => ({ bostaDakika: 10 }) as const),
    kilitAyariYaz: vi.fn(async () => true),
    diskSifreleme: vi.fn(async () => ({ durum: 'acik' }) as const),
    diskSifrelemeYenile: vi.fn(async () => ({ durum: 'acik' }) as const),
    imhaDurumu: vi.fn(async () => ({ tamam: false }) as const),
    imhaOnayla: vi.fn(async () => ({ tamam: false, hata: 'bilinmeyen' }) as const),
    imhaErtele: vi.fn(async () => false),
    tanilamaKaydet: vi.fn(async () => ({ durum: 'vazgecildi' }) as const),
    // Y8-3 kartı A1 — yedeğin sekiz üyesi.
    yedekDurumu: vi.fn(async () => null),
    yedekAl: vi.fn(async () => ({ tamam: true, kopya: 'tamam' }) as const),
    yedekKlasoruSec: vi.fn(async () => ({ durum: 'secildi' }) as const),
    yedekKlasorunuErtele: vi.fn(async () => true),
    yedeklemedenKapat: vi.fn(async () => undefined),
    kapanisYedeginiYenile: vi.fn(async () => undefined),
    kurtarmaYenilemeHazirla: vi.fn(async () => ({ tamam: true, kurtarmaAnahtari: ANAHTAR }) as const),
    kurtarmaYenilemeOnayla: vi.fn(async () => true),
    // Y8-4 kartı A1 — geri yükleme ve kopyayı kapatmanın dokuz üyesi.
    geriYuklemeyeGec: vi.fn(async () => true),
    geriYuklemeListesi: vi.fn(async () => ({ yedekler: [], klasorOkunamadi: false })),
    geriYuklemeDosyasiSec: vi.fn(async () => ({ durum: 'vazgecildi' }) as const),
    geriYuklemeSina: vi.fn(async () => ({ tamam: false, hata: 'okunamadi' }) as const),
    geriYuklemeBaslat: vi.fn(async () => true),
    geriYuklemedenCik: vi.fn(async () => undefined),
    oncekiVeriyeDon: vi.fn(async () => true),
    kopyayiKapat: vi.fn(async () => ({ basladi: true }) as const),
    kopyaKapatmaYaniti: vi.fn(async () => undefined),
    // Y8-5 kartı A1 — güncellemenin üç üyesi.
    guncellemeDurumu: vi.fn(async () => null),
    guncellemeDenetle: vi.fn(async () => null),
    guncellemeKur: vi.fn(async () => ({ durum: 'hazir-degil' }) as const),
  };
  return { kopru, durum };
}

// Durum dizisi: her çağrıda sıradakini verir, dizi bitince sonuncuda kalır.
function sirali(...durumlar: AcilisDurumu[]) {
  let i = 0;
  return async () => durumlar[Math.min(i++, durumlar.length - 1)]!;
}

async function parolaBelirle(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText(MASAUSTU_METIN.parola.parola, { selector: 'input' }), PAROLA);
  await user.type(screen.getByLabelText(MASAUSTU_METIN.parola.parolaTekrar, { selector: 'input' }), PAROLA);
  await user.click(screen.getByRole('button', { name: new RegExp(MASAUSTU_METIN.parola.kaydet) }));
  await user.click(await screen.findByRole('checkbox', { name: MASAUSTU_METIN.kurtarmaAnahtari.onay }));
  await user.click(screen.getByRole('button', { name: new RegExp(MASAUSTU_METIN.kurtarmaAnahtari.devam) }));
}

// Bekleyen mikro görevleri (köprü yanıtı ve ardından gelen durum güncellemesi) boşaltır.
async function bosalt() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

async function ilerlet(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe('AcilisKapisi', () => {
  // Y7-7 (G9) — köprü zorunlu: kapı sayfasının girişi köprü yoksa fırlatır, ana uygulamaya geçmez.
  it('acilis.tsx köprü yokken fırlatır', async () => {
    expect(window.ilkadim).toBeUndefined();
    await expect(import('../../../src/acilis')).rejects.toThrow('köprü yok');
  });

  it('aciliyor (ilk kurulum, 42): ilerleme çubuğu 42 ve ilk kurulum başlığı', async () => {
    vi.useFakeTimers();
    const { kopru } = sahteKopru(async () => ({ asama: 'aciliyor', ilkKurulum: true, yuzde: 42 }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.getByRole('progressbar', { name: MASAUSTU_METIN.acilis.ilerlemeEtiketi })).toHaveAttribute(
      'aria-valuenow',
      '42',
    );
    expect(screen.getByRole('heading', { level: 1, name: MASAUSTU_METIN.acilis.ilkKurulumBaslik })).toBeInTheDocument();
    expect(screen.getByText(MASAUSTU_METIN.acilis.ilkKurulumAciklama)).toBeInTheDocument();
  });

  it('aciliyor (ilkKurulum false): açılıyor başlığı', async () => {
    vi.useFakeTimers();
    const { kopru } = sahteKopru(async () => ({ asama: 'aciliyor', ilkKurulum: false, yuzde: 10 }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.getByRole('heading', { level: 1, name: MASAUSTU_METIN.acilis.aciliyorBaslik })).toBeInTheDocument();
    expect(screen.queryByText(MASAUSTU_METIN.acilis.ilkKurulumBaslik)).not.toBeInTheDocument();
  });

  it('250 ms aralıkla yoklar; yüzde 42 → 60 ekrana yansır', async () => {
    vi.useFakeTimers();
    let yuzde = 42;
    const { kopru, durum } = sahteKopru(async () => ({ asama: 'aciliyor', ilkKurulum: true, yuzde }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(durum).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '42');

    yuzde = 60;
    await ilerlet(249);
    expect(durum).toHaveBeenCalledTimes(1);
    await ilerlet(1);
    expect(durum).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '60');
    await ilerlet(250);
    expect(durum).toHaveBeenCalledTimes(3);
  });

  it('kurulum-gerekli: sihirbaz başlığı görünür ve yoklama durur', async () => {
    vi.useFakeTimers();
    const { kopru, durum } = sahteKopru(async () => ({ asama: 'kurulum-gerekli' }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.getByRole('heading', { level: 1, name: ONBOARDING_METIN.baslik })).toBeInTheDocument();
    expect(screen.getByText(MASAUSTU_METIN.kurulum.karsilama)).toBeInTheDocument();
    const sayi = durum.mock.calls.length;
    await ilerlet(2000);
    expect(durum).toHaveBeenCalledTimes(sayi);
  });

  it('hazir: hazirOlunca tam bir kez (iki yoklama aralığı sonra da)', async () => {
    vi.useFakeTimers();
    const hazirOlunca = vi.fn();
    const { kopru, durum } = sahteKopru(async () => ({ asama: 'hazir', donus: null }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={hazirOlunca} />);
    await bosalt();
    expect(hazirOlunca).toHaveBeenCalledTimes(1);
    expect(hazirOlunca).toHaveBeenCalledWith('/');
    await ilerlet(500);
    expect(hazirOlunca).toHaveBeenCalledTimes(1);
    expect(durum).toHaveBeenCalledTimes(1);
  });

  it('aciliyor sonra hazir: önce ilerleme, sonra bir kez geçiş', async () => {
    vi.useFakeTimers();
    const hazirOlunca = vi.fn();
    let durumu: AcilisDurumu = { asama: 'aciliyor', ilkKurulum: false, yuzde: 97 };
    const { kopru } = sahteKopru(async () => durumu);
    render(<AcilisKapisi kopru={kopru} hazirOlunca={hazirOlunca} />);
    await bosalt();
    expect(hazirOlunca).not.toHaveBeenCalled();
    durumu = { asama: 'hazir', donus: null };
    await ilerlet(250);
    expect(hazirOlunca).toHaveBeenCalledTimes(1);
    await ilerlet(500);
    expect(hazirOlunca).toHaveBeenCalledTimes(1);
  });

  it('acilisDurumu reddederse hata ekranı; "Tekrar dene" yoklamayı yeniden başlatır', async () => {
    vi.useFakeTimers();
    let reddet = true;
    const { kopru, durum } = sahteKopru(async () => {
      if (reddet) throw new Error('kanal');
      return { asama: 'aciliyor', ilkKurulum: false, yuzde: 30 };
    });
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.getByRole('heading', { level: 1, name: MASAUSTU_METIN.acilis.hataBaslik })).toBeInTheDocument();
    expect(screen.getByText(MASAUSTU_METIN.acilis.hataAciklama)).toBeInTheDocument();
    // Hata ekranında yoklama durur.
    await ilerlet(1000);
    expect(durum).toHaveBeenCalledTimes(1);

    reddet = false;
    act(() => {
      screen.getByRole('button', { name: MASAUSTU_METIN.acilis.tekrarDene }).click();
    });
    await bosalt();
    expect(durum).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30');
    await ilerlet(250);
    expect(durum).toHaveBeenCalledTimes(3);
  });

  it('bileşen sökülünce zamanlayıcı kalmaz ve yoklama sürmez', async () => {
    vi.useFakeTimers();
    const { kopru, durum } = sahteKopru(async () => ({ asama: 'aciliyor', ilkKurulum: true, yuzde: 5 }));
    const { unmount } = render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    await ilerlet(1000);
    expect(durum).toHaveBeenCalledTimes(1);
  });

  it('sihirbaz köprünün ilkKurulum işlevini çağırır; başarı ekranındaki düğme hazirOlunca çağırır', async () => {
    // Y6-6 A7: sihirbaz → durum yeniden okunur (parola-belirle) → parola onayı → "Okulunuz hazır." → düğme geçer.
    const hazirOlunca = vi.fn();
    const { kopru, durum } = sahteKopru(
      sirali({ asama: 'kurulum-gerekli' }, { asama: 'parola-belirle' }, { asama: 'hazir', donus: null }),
    );
    const user = userEvent.setup();
    render(<AcilisKapisi kopru={kopru} hazirOlunca={hazirOlunca} />);

    await user.type(await screen.findByLabelText(ONBOARDING_METIN.organizasyon.alanlar.name.etiket, { exact: false }), 'Papatya');
    await user.type(screen.getByLabelText(ONBOARDING_METIN.organizasyon.alanlar.city.etiket, { exact: false }), 'Ankara');
    await user.click(screen.getByRole('button', { name: ONBOARDING_METIN.eylemler.devam }));
    await user.click(await screen.findByRole('button', { name: ONBOARDING_METIN.eylemler.okuluKur }));

    expect(kopru.ilkKurulum).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('heading', { level: 1, name: MASAUSTU_METIN.parola.baslik })).toBeInTheDocument();
    expect(durum).toHaveBeenCalledTimes(2);

    await parolaBelirle(user);
    expect(kopru.parolaOnayla).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(ONBOARDING_METIN.basari.baslik)).toBeInTheDocument();
    expect(hazirOlunca).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: ONBOARDING_METIN.basari.panelegit }));
    await vi.waitFor(() => expect(hazirOlunca).toHaveBeenCalledTimes(1));
    expect(hazirOlunca).toHaveBeenCalledWith('/');
  });

  it('sihirbazsız parola-belirle: onaydan sonra başarı ekranı göstermeden geçer', async () => {
    const hazirOlunca = vi.fn();
    const { kopru } = sahteKopru(sirali({ asama: 'parola-belirle' }, { asama: 'hazir', donus: null }));
    const user = userEvent.setup();
    render(<AcilisKapisi kopru={kopru} hazirOlunca={hazirOlunca} />);
    await parolaBelirle(user);
    await vi.waitFor(() => expect(hazirOlunca).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(ONBOARDING_METIN.basari.baslik)).not.toBeInTheDocument();
  });

  it('sekiz aşamanın her biri doğru ekranı çizer', async () => {
    vi.useFakeTimers();
    const beklenen: Array<[AcilisDurumu, string]> = [
      [{ asama: 'aciliyor', ilkKurulum: false, yuzde: 1 }, MASAUSTU_METIN.acilis.aciliyorBaslik],
      [{ asama: 'sir-kurtarma', beklemeSn: 0 }, MASAUSTU_METIN.sirKurtarma.baslik],
      [
        { asama: 'hata', neden: 'veritabani', geriYuklenebilir: true, oncekiVeri: false },
        MASAUSTU_METIN.acilisHatasi.baslik,
      ],
      [{ asama: 'kurulum-gerekli' }, ONBOARDING_METIN.baslik],
      [{ asama: 'parola-belirle' }, MASAUSTU_METIN.parola.baslik],
      [{ asama: 'kilitli', beklemeSn: 0 }, MASAUSTU_METIN.kilit.baslik],
      [{ asama: 'kilit-bozuk' }, MASAUSTU_METIN.kilitBozuk.baslik],
    ];
    for (const [durumu, baslik] of beklenen) {
      const { kopru } = sahteKopru(async () => durumu);
      const { unmount } = render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
      await bosalt();
      expect(screen.getByRole('heading', { level: 1, name: baslik })).toBeInTheDocument();
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      unmount();
    }
    expect(screen.queryByText(MASAUSTU_METIN.kilitBozuk.aciklama)).not.toBeInTheDocument();
    // Sekizinci aşama (`hazir`) ekran çizmez, geçer: aşağıdaki `donus` testleri.
  });

  it('kilit-bozuk: açıklama görünür, "Tekrar dene" yok', async () => {
    vi.useFakeTimers();
    const { kopru } = sahteKopru(async () => ({ asama: 'kilit-bozuk' }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.getByText(MASAUSTU_METIN.kilitBozuk.aciklama)).toBeInTheDocument();
    // Yeniden okumanın faydası yok; tek eylem "Yedekten geri yükle"dir (GE-4 testleri).
    expect(screen.queryByRole('button', { name: MASAUSTU_METIN.acilis.tekrarDene })).not.toBeInTheDocument();
  });

  it('kilitli + beklemeSn: kilit ekranı beklemeyle açılır', async () => {
    vi.useFakeTimers();
    const { kopru } = sahteKopru(async () => ({ asama: 'kilitli', beklemeSn: 45 }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(
      screen.getByText(MASAUSTU_METIN.kilit.bekle(MASAUSTU_METIN.kilit.saniye(45))),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(MASAUSTU_METIN.parola.parola, { selector: 'input' })).toBeDisabled();
  });

  it.each([
    ['/children?x=1', '/children?x=1'],
    [null, '/'],
    ['//kotu', '/'],
    ['https://x', '/'],
    ['/\\kotu', '/'],
    ['children', '/'],
  ])('hazir + donus %s → %s adresine geçer', async (donus, hedef) => {
    vi.useFakeTimers();
    const hazirOlunca = vi.fn();
    const { kopru } = sahteKopru(async () => ({ asama: 'hazir', donus }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={hazirOlunca} />);
    await bosalt();
    expect(hazirOlunca).toHaveBeenCalledTimes(1);
    expect(hazirOlunca).toHaveBeenCalledWith(hedef);
  });

  it.each<AcilisDurumu>([
    { asama: 'sir-kurtarma', beklemeSn: 0 },
    { asama: 'hata', neden: 'sirlar', geriYuklenebilir: true, oncekiVeri: false },
    { asama: 'parola-belirle' },
    { asama: 'kilitli', beklemeSn: 0 },
    { asama: 'kilit-bozuk' },
  ])('$asama: yoklama durur (çağrı sayısı sabit)', async (durumu) => {
    vi.useFakeTimers();
    const { kopru, durum } = sahteKopru(async () => durumu);
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(durum).toHaveBeenCalledTimes(1);
    await ilerlet(5000);
    expect(durum).toHaveBeenCalledTimes(1);
  });

  it('kilit açılınca durum bir kez yeniden okunur ve donus yoluna geçilir', async () => {
    const hazirOlunca = vi.fn();
    const { kopru, durum } = sahteKopru(
      sirali({ asama: 'kilitli', beklemeSn: 0 }, { asama: 'hazir', donus: '/finance/fees' }),
    );
    const user = userEvent.setup();
    render(<AcilisKapisi kopru={kopru} hazirOlunca={hazirOlunca} />);
    await user.type(await screen.findByLabelText(MASAUSTU_METIN.parola.parola, { selector: 'input' }), PAROLA);
    await user.click(screen.getByRole('button', { name: new RegExp(MASAUSTU_METIN.kilit.ac) }));
    expect(kopru.kilidiAc).toHaveBeenCalledWith(PAROLA);
    await vi.waitFor(() => expect(hazirOlunca).toHaveBeenCalledWith('/finance/fees'));
    expect(durum).toHaveBeenCalledTimes(2);
  });

  it('yanlış parola durumu yeniden okutmaz', async () => {
    const { kopru, durum } = sahteKopru(async () => ({ asama: 'kilitli', beklemeSn: 0 }));
    vi.mocked(kopru.kilidiAc).mockResolvedValue({ tamam: false, hata: 'yanlis', kalanDeneme: 4, beklemeSn: 0 });
    const user = userEvent.setup();
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await user.type(await screen.findByLabelText(MASAUSTU_METIN.parola.parola, { selector: 'input' }), PAROLA);
    await user.click(screen.getByRole('button', { name: new RegExp(MASAUSTU_METIN.kilit.ac) }));
    expect(await screen.findByRole('alert')).toHaveTextContent(MASAUSTU_METIN.kilit.yanlis(4));
    expect(durum).toHaveBeenCalledTimes(1);
  });

  // Y8-1 kartı A2, AH-3: arka uç açılamayınca açılış hata ekranı.
  it('AH-3 — aciliyor sonra hata: hata ekranı nedeniyle çizilir ve yoklama durur', async () => {
    vi.useFakeTimers();
    let durumu: AcilisDurumu = { asama: 'aciliyor', ilkKurulum: false, yuzde: 40 };
    const { kopru, durum } = sahteKopru(async () => durumu);
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');

    durumu = { asama: 'hata', neden: 'veri-koku-kullanimda', geriYuklenebilir: false, oncekiVeri: false };
    await ilerlet(250);
    expect(durum).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('heading', { level: 1, name: MASAUSTU_METIN.acilisHatasi.baslik })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(MASAUSTU_METIN.acilisHatasi.nedenler['veri-koku-kullanimda'])).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    // "Uygulama durumu okunamadı" ekranı ayrı kalır; "Tekrar dene" yoktur (G4).
    expect(screen.queryByText(MASAUSTU_METIN.acilis.hataBaslik)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: MASAUSTU_METIN.acilis.tekrarDene })).not.toBeInTheDocument();

    await ilerlet(5000);
    expect(durum).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('AH-3 — hata ekranındaki "Tanılama dosyası kaydet" köprünün tanilamaKaydet işlevini çağırır', async () => {
    const { kopru } = sahteKopru(async () => ({
      asama: 'hata',
      neden: 'veritabani',
      geriYuklenebilir: true,
      oncekiVeri: false,
    }));
    vi.mocked(kopru.tanilamaKaydet).mockResolvedValue({ durum: 'kaydedildi' });
    const user = userEvent.setup();
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await user.click(
      await screen.findByRole('button', { name: new RegExp(MASAUSTU_METIN.acilisHatasi.kaydet) }),
    );
    expect(kopru.tanilamaKaydet).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(MASAUSTU_METIN.tanilama.kaydedildi)).toBeInTheDocument();
  });

  it('sır kurtarma tamam: durum yeniden okunur; aciliyor gelirse yoklama yeniden başlar', async () => {
    vi.useFakeTimers();
    const { kopru, durum } = sahteKopru(
      sirali(
        { asama: 'sir-kurtarma', beklemeSn: 0 },
        { asama: 'aciliyor', ilkKurulum: false, yuzde: 20 },
        { asama: 'kilitli', beklemeSn: 0 },
      ),
    );
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    // Sahte saatle userEvent yerine fireEvent (projedeki emsal: tests/components/komut-kutusu.test.tsx).
    fireEvent.change(screen.getByLabelText(MASAUSTU_METIN.kurtarma.anahtar, { selector: 'input' }), {
      target: { value: ANAHTAR },
    });
    fireEvent.click(screen.getByRole('button', { name: new RegExp(MASAUSTU_METIN.sirKurtarma.kaydet) }));
    await bosalt();
    expect(kopru.sirlariKurtar).toHaveBeenCalledWith(ANAHTAR);
    await bosalt();
    expect(durum).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '20');
    await ilerlet(250);
    expect(durum).toHaveBeenCalledTimes(3);
    expect(screen.getByRole('heading', { level: 1, name: MASAUSTU_METIN.kilit.baslik })).toBeInTheDocument();
  });
});

// Y8-3 kartı P3-1, P3-2, YE-3 — yedek klasörü adımı ve kapanış ekranı. Sıra: sihirbaz → parola → kurtarma anahtarı →
// yedek klasörü → "Okulunuz hazır."; aşamayı ana süreç verir.
describe('AcilisKapisi — yedek klasörü ve kapanış (Y8-3)', () => {
  const Y = MASAUSTU_METIN.yedek;

  it('YE-3 — sihirbaz → parola → anahtar → yedek klasörü → "Okulunuz hazır." sırası', async () => {
    const hazirOlunca = vi.fn();
    const { kopru, durum } = sahteKopru(
      sirali(
        { asama: 'kurulum-gerekli' },
        { asama: 'parola-belirle' },
        { asama: 'yedek-klasoru' },
        { asama: 'hazir', donus: null },
      ),
    );
    const user = userEvent.setup();
    render(<AcilisKapisi kopru={kopru} hazirOlunca={hazirOlunca} />);

    await user.type(await screen.findByLabelText(ONBOARDING_METIN.organizasyon.alanlar.name.etiket, { exact: false }), 'Papatya');
    await user.type(screen.getByLabelText(ONBOARDING_METIN.organizasyon.alanlar.city.etiket, { exact: false }), 'Ankara');
    await user.click(screen.getByRole('button', { name: ONBOARDING_METIN.eylemler.devam }));
    await user.click(await screen.findByRole('button', { name: ONBOARDING_METIN.eylemler.okuluKur }));
    await parolaBelirle(user);

    // Parola onayından sonra durum yeniden okunur: başarı ekranı DEĞİL, yedek klasörü adımı gelir.
    expect(await screen.findByRole('heading', { level: 1, name: Y.adim.baslik })).toBeInTheDocument();
    expect(screen.queryByText(ONBOARDING_METIN.basari.baslik)).not.toBeInTheDocument();
    expect(durum).toHaveBeenCalledTimes(3);

    await user.click(screen.getByRole('button', { name: Y.adim.klasorSec }));
    await user.click(await screen.findByRole('button', { name: Y.adim.devam }));
    expect(await screen.findByText(ONBOARDING_METIN.basari.baslik)).toBeInTheDocument();
    expect(durum).toHaveBeenCalledTimes(4);
    expect(hazirOlunca).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: ONBOARDING_METIN.basari.panelegit }));
    await vi.waitFor(() => expect(hazirOlunca).toHaveBeenCalledTimes(1));
    expect(hazirOlunca).toHaveBeenCalledWith('/');
  });

  it('YE-3 — "Şimdilik geç": erteleme bir kez, durum bir kez yeniden okunur', async () => {
    vi.useFakeTimers();
    const hazirOlunca = vi.fn();
    const { kopru, durum } = sahteKopru(sirali({ asama: 'yedek-klasoru' }, { asama: 'hazir', donus: '/settings/okul/yedekleme' }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={hazirOlunca} />);
    await bosalt();
    fireEvent.click(screen.getByRole('button', { name: Y.adim.simdilikGec }));
    await bosalt();
    await bosalt();
    expect(kopru.yedekKlasorunuErtele).toHaveBeenCalledTimes(1);
    expect(durum).toHaveBeenCalledTimes(2);
    expect(hazirOlunca).toHaveBeenCalledWith('/settings/okul/yedekleme');
    await ilerlet(1_000);
    expect(durum).toHaveBeenCalledTimes(2);
  });

  it('YE-3 — kapanıyor: adımın sade adı çizilir, 250 ms aralıkla yoklama sürer', async () => {
    vi.useFakeTimers();
    const { kopru, durum } = sahteKopru(
      sirali(
        { asama: 'kapaniyor', adim: 'dokum', hata: null },
        { asama: 'kapaniyor', adim: 'dogrulama', hata: null },
      ),
    );
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.getByRole('heading', { level: 1, name: Y.kapanis.baslik })).toBeInTheDocument();
    expect(screen.getByText(Y.adimlar.dokum)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: Y.kapanis.yedeklemedenKapat })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: Y.kapanis.yenidenDene })).not.toBeInTheDocument();
    await ilerlet(250);
    expect(durum).toHaveBeenCalledTimes(2);
    expect(screen.getByText(Y.adimlar.dogrulama)).toBeInTheDocument();
    await ilerlet(250);
    expect(durum).toHaveBeenCalledTimes(3);
  });

  it('YE-3 — kapanışta hata gelince neden ve iki düğme çizilir; yoklama sürer; düğmeler köprüyü çağırır', async () => {
    vi.useFakeTimers();
    const { kopru, durum } = sahteKopru(
      sirali(
        { asama: 'kapaniyor', adim: 'kopya', hata: null },
        { asama: 'kapaniyor', adim: null, hata: 'yer-yok' },
      ),
    );
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    await ilerlet(250);
    expect(screen.getByRole('heading', { level: 1, name: Y.kapanis.hataBaslik })).toBeInTheDocument();
    expect(screen.getByText(Y.hatalar['yer-yok'])).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: Y.kapanis.yenidenDene }));
    await bosalt();
    expect(kopru.kapanisYedeginiYenile).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: Y.kapanis.yedeklemedenKapat }));
    await bosalt();
    expect(kopru.yedeklemedenKapat).toHaveBeenCalledTimes(1);
    const once = durum.mock.calls.length;
    await ilerlet(250);
    expect(durum.mock.calls.length).toBe(once + 1);
  });

  it('kapanış ve yedek klasörü aşamalarının her biri tek h1 çizer', async () => {
    vi.useFakeTimers();
    const beklenen: Array<[AcilisDurumu, string]> = [
      [{ asama: 'yedek-klasoru' }, Y.adim.baslik],
      [{ asama: 'kapaniyor', adim: null, hata: null }, Y.kapanis.baslik],
      [{ asama: 'kapaniyor', adim: null, hata: 'bilinmeyen' }, Y.kapanis.hataBaslik],
      [
        { asama: 'hata', neden: 'yedek', geriYuklenebilir: false, oncekiVeri: false },
        MASAUSTU_METIN.acilisHatasi.baslik,
      ],
    ];
    for (const [durumu, baslik] of beklenen) {
      const { kopru } = sahteKopru(async () => durumu);
      const { unmount } = render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
      await bosalt();
      expect(screen.getByRole('heading', { level: 1, name: baslik })).toBeInTheDocument();
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      unmount();
    }
  });
});

// Y8-4 kartı P3 — geri yükleme ve kopyayı kapatmanın beş aşaması; kapı ekranlarından sihirbaza giriş.
describe('AcilisKapisi — geri yükleme ve kopyayı kapatma (Y8-4)', () => {
  const G = MASAUSTU_METIN.geriYukleme;
  const K = MASAUSTU_METIN.kopyaKapatma;
  const TARIH = '2026-12-16T15:05:00.000Z';

  it.each<[AcilisDurumu, string, boolean]>([
    [{ asama: 'geri-yukleme', giris: 'hata' }, G.sec.baslik, false],
    [{ asama: 'geri-yukleme', giris: 'kurulum' }, G.sec.baslikKurulum, false],
    [{ asama: 'geri-yukleniyor', adim: 'denetim' }, G.ilerleme.baslik, true],
    [
      { asama: 'geri-yukleme-bitti', sonuc: { tamam: true, yedekTarihi: TARIH, parolaDegisti: false } },
      G.sonuc.tamamBaslik,
      false,
    ],
    [{ asama: 'geri-yukleme-bitti', sonuc: { tamam: false, hata: 'yer-yok' } }, G.sonuc.hataBaslik, false],
    [{ asama: 'kopya-kapatiliyor', adim: 'kopya', hata: null }, K.suruyor.baslik, true],
    [{ asama: 'kopya-kapatiliyor', adim: null, hata: 'klasor-yok' }, K.suruyor.hataBaslik, true],
    [{ asama: 'kopya-kapali', tarih: TARIH }, K.kapali.baslik, false],
  ])('GE-4 — %o: ekran tek h1 ile çizilir; yoklama yalnız iş sürerken', async (durumu, baslik, yoklanir) => {
    vi.useFakeTimers();
    const { kopru, durum } = sahteKopru(async () => durumu);
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.getByRole('heading', { level: 1, name: baslik })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(durum).toHaveBeenCalledTimes(1);
    await ilerlet(1000);
    expect(durum).toHaveBeenCalledTimes(yoklanir ? 5 : 1);
  });

  it('GE-4 — geri yükleniyor sonra bitti: adım değişir, sonuç gelince yoklama durur; "Devam" durumu yeniden okutur', async () => {
    vi.useFakeTimers();
    const { kopru, durum } = sahteKopru(
      sirali(
        { asama: 'geri-yukleniyor', adim: 'guvenlik-yedegi' },
        { asama: 'geri-yukleniyor', adim: 'dosyalar' },
        { asama: 'geri-yukleme-bitti', sonuc: { tamam: true, yedekTarihi: TARIH, parolaDegisti: true } },
        { asama: 'kilitli', beklemeSn: 0 },
      ),
    );
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.getByText(G.ilerleme.adimlar['guvenlik-yedegi'])).toBeInTheDocument();
    await ilerlet(250);
    expect(screen.getByText(G.ilerleme.adimlar.dosyalar)).toBeInTheDocument();
    await ilerlet(250);
    expect(screen.getByText(G.sonuc.parolaDegisti)).toBeInTheDocument();
    await ilerlet(2000);
    expect(durum).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByRole('button', { name: G.sonuc.devam }));
    await bosalt();
    await bosalt();
    expect(kopru.geriYuklemedenCik).toHaveBeenCalledTimes(1);
    expect(durum).toHaveBeenCalledTimes(4);
    expect(screen.getByRole('heading', { level: 1, name: MASAUSTU_METIN.kilit.baslik })).toBeInTheDocument();
  });

  it.each<[AcilisDurumu, string]>([
    [{ asama: 'kurulum-gerekli' }, G.kurulumDugmesi],
    [{ asama: 'hata', neden: 'veritabani', geriYuklenebilir: true, oncekiVeri: false }, G.dugme],
    [{ asama: 'sir-kurtarma', beklemeSn: 0 }, G.dugme],
    [{ asama: 'kilit-bozuk' }, G.dugme],
    [{ asama: 'kopya-kapali', tarih: null }, G.dugme],
  ])('%o: düğme köprüden sihirbaza geçer ve durum yeniden okunur', async (durumu, dugme) => {
    vi.useFakeTimers();
    const { kopru, durum } = sahteKopru(sirali(durumu, { asama: 'geri-yukleme', giris: 'hata' }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    fireEvent.click(screen.getByRole('button', { name: dugme }));
    await bosalt();
    await bosalt();
    expect(kopru.geriYuklemeyeGec).toHaveBeenCalledTimes(1);
    expect(durum).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('heading', { level: 1, name: G.sec.baslik })).toBeInTheDocument();
  });

  it('G2 — kilit ekranında ve parola yenileme formunda geri yükleme düğmesi yoktur', async () => {
    vi.useFakeTimers();
    const { kopru } = sahteKopru(async () => ({ asama: 'kilitli', beklemeSn: 0 }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.queryByRole('button', { name: G.dugme })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: MASAUSTU_METIN.kilit.unuttum }));
    await bosalt();
    expect(screen.getByRole('heading', { level: 1, name: MASAUSTU_METIN.kurtarma.baslik })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: G.dugme })).not.toBeInTheDocument();
  });

  it('kurulumdan girmek kurulumu bitmiş saymaz: hazır gelince "Okulunuz hazır." gösterilmeden geçilir', async () => {
    vi.useFakeTimers();
    const hazirOlunca = vi.fn();
    const { kopru } = sahteKopru(
      sirali(
        { asama: 'kurulum-gerekli' },
        { asama: 'geri-yukleme', giris: 'kurulum' },
        { asama: 'hazir', donus: null },
      ),
    );
    render(<AcilisKapisi kopru={kopru} hazirOlunca={hazirOlunca} />);
    await bosalt();
    fireEvent.click(screen.getByRole('button', { name: G.kurulumDugmesi }));
    await bosalt();
    await bosalt();
    fireEvent.click(screen.getByRole('button', { name: G.vazgec }));
    await bosalt();
    await bosalt();
    expect(screen.queryByText(ONBOARDING_METIN.basari.baslik)).not.toBeInTheDocument();
    expect(hazirOlunca).toHaveBeenCalledWith('/');
  });

  it('G8 — "Önceki verilere dön" onaydan sonra köprüyü çağırır ve durum yeniden okunur', async () => {
    const { kopru, durum } = sahteKopru(
      sirali(
        { asama: 'hata', neden: 'veritabani', geriYuklenebilir: true, oncekiVeri: true },
        { asama: 'kilitli', beklemeSn: 0 },
      ),
    );
    const user = userEvent.setup();
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await user.click(await screen.findByRole('button', { name: G.onceki.dugme }));
    expect(kopru.oncekiVeriyeDon).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: G.onceki.onayla }));
    expect(await screen.findByRole('heading', { level: 1, name: MASAUSTU_METIN.kilit.baslik })).toBeInTheDocument();
    expect(kopru.oncekiVeriyeDon).toHaveBeenCalledTimes(1);
    expect(durum).toHaveBeenCalledTimes(2);
  });
});

// Y8-3 kartı YE-6 — kapı sayfasının giriş paketine veritabanı istemcisi, yönlendirici ve sorgu önbelleği girmez.
// `acilis.tsx`ten başlayıp göreli ithalleri izler (tür ithalleri sayılmaz).
describe('AcilisKapisi — güncelleme (Y8-5)', () => {
  const U = MASAUSTU_METIN.guncelleme.kuruluyor;

  it('GN-44 — guncelleniyor: tek h1, açıklama, kartta düğme yok; durum yoklanmaya devam eder', async () => {
    vi.useFakeTimers();
    const { kopru, durum } = sahteKopru(async () => ({ asama: 'guncelleniyor' }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    const baslik = screen.getByRole('heading', { level: 1, name: U.baslik });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(U.aciklama)).toBeInTheDocument();
    const kart = baslik.closest('div')!.parentElement!;
    expect(within(kart).queryAllByRole('button')).toHaveLength(0);
    await ilerlet(1000);
    expect(durum).toHaveBeenCalledTimes(5);
  });

  it('GN-44 — guncelleniyor sonra kilitli (kurulum başlatılamadı): kilit ekranı çizilir', async () => {
    vi.useFakeTimers();
    const { kopru } = sahteKopru(sirali({ asama: 'guncelleniyor' }, { asama: 'kilitli', beklemeSn: 0 }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.getByRole('heading', { level: 1, name: U.baslik })).toBeInTheDocument();
    await ilerlet(250);
    expect(screen.getByRole('heading', { level: 1, name: MASAUSTU_METIN.kilit.baslik })).toBeInTheDocument();
  });

  it('GN-44 — hata kume-surumu: kendi metni çizilir', async () => {
    vi.useFakeTimers();
    const { kopru } = sahteKopru(async () => ({
      asama: 'hata',
      neden: 'kume-surumu',
      geriYuklenebilir: false,
      oncekiVeri: false,
    }));
    render(<AcilisKapisi kopru={kopru} hazirOlunca={vi.fn()} />);
    await bosalt();
    expect(screen.getByText(MASAUSTU_METIN.acilisHatasi.nedenler['kume-surumu'])).toBeInTheDocument();
  });
});

describe('Kapı sayfası ithal ağacı (YE-6)', () => {
  const KAYNAK = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<
    string,
    string
  >;
  const YASAK = [/^@supabase\//, /^@tanstack\/react-query$/, /^react-router/, /\/lib\/supabase$/, /\/lib\/query$/];

  function ithaller(kaynak: string): string[] {
    const sonuc: string[] = [];
    const desen = /^\s*import\s+(?!type\b)(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm;
    for (const e of kaynak.matchAll(desen)) sonuc.push(e[1]!);
    return sonuc;
  }

  function coz(kimden: string, hedef: string): string | null {
    if (hedef.startsWith('@shared/')) return null;
    if (!hedef.startsWith('.')) return null;
    const dizin = kimden.slice(0, kimden.lastIndexOf('/'));
    const parcalar = `${dizin}/${hedef}`.split('/');
    const yigin: string[] = [];
    for (const p of parcalar) {
      if (p === '..') yigin.pop();
      else if (p !== '.') yigin.push(p);
    }
    const yol = yigin.join('/');
    for (const aday of [yol, `${yol}.ts`, `${yol}.tsx`, `${yol}/index.ts`, `${yol}/index.tsx`]) {
      if (aday in KAYNAK) return aday;
    }
    return null;
  }

  it('acilis.tsx ağacında yasak paket yok; yeni kapı ekranları ağaçta', () => {
    const gorulen = new Set<string>();
    const ihlal: string[] = [];
    const kuyruk = ['/src/acilis.tsx'];
    while (kuyruk.length > 0) {
      const dosya = kuyruk.pop()!;
      if (gorulen.has(dosya)) continue;
      gorulen.add(dosya);
      for (const hedef of ithaller(KAYNAK[dosya] ?? '')) {
        if (YASAK.some((d) => d.test(hedef))) ihlal.push(`${dosya} → ${hedef}`);
        const yol = coz(dosya, hedef);
        if (yol) kuyruk.push(yol);
      }
    }
    expect(ihlal).toEqual([]);
    expect(gorulen).toContain('/src/features/masaustu/yedek-klasoru-adimi.tsx');
    expect(gorulen).toContain('/src/features/masaustu/kapanis-ekrani.tsx');
    // GE-8 (Y8-4): geri yükleme ve kopya ekranları da kapının ağacındadır; Ayarlar kartları değildir.
    for (const ad of [
      'geri-yukleme-sihirbazi',
      'geri-yukleme-ilerleme',
      'geri-yukleme-sonucu',
      'kopya-kapatma-ekrani',
      'kopya-kapali-ekrani',
    ]) {
      expect(gorulen).toContain(`/src/features/masaustu/${ad}.tsx`);
    }
    expect(gorulen).not.toContain('/src/features/masaustu/geri-yukleme-karti.tsx');
    expect(gorulen).not.toContain('/src/features/masaustu/yedek-durumu.ts');
  });

  it('öz-test: desen değer ithalini yakalar, tür ithalini yakalamaz', () => {
    expect(ithaller("import { a } from '@supabase/supabase-js';")).toEqual(['@supabase/supabase-js']);
    expect(ithaller("import type { A } from '@tanstack/react-query';")).toEqual([]);
    expect(ithaller("import './x.css';")).toEqual(['./x.css']);
  });
});
