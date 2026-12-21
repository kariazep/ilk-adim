// apps/web/tests/features/masaustu/kurulum-sihirbazi.test.tsx
// Y6-5 kartı A7 — KurulumSihirbazi: var olan iki adımla (okul bilgileri; eğitim yılı + ilk sınıflar) ilk kurulum
// girdisini toplar, `onGonder`e A4 biçiminde verir ve sonuca göre geçiş / hata metni gösterir. Y6-6 kartı A7:
// başarıda başarı ekranı artık gösterilmez — `onBitti` hemen çağrılır (başarı ekranı parola onayından sonra kapıda).
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { IlkKurulumGirdisi, IlkKurulumSonucu } from '@shared/masaustu-kopru';
import { KurulumSihirbazi } from '../../../src/features/masaustu/kurulum-sihirbazi';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';
import { ONBOARDING_METIN } from '../../../src/features/onboarding/messages';

const { alanlar: orgAlan } = ONBOARDING_METIN.organizasyon;
const { alanlar: sinifAlan } = ONBOARDING_METIN.siniflar;

type Gonder = (girdi: IlkKurulumGirdisi) => Promise<IlkKurulumSonucu>;

function kur(onGonder: Gonder = vi.fn<Gonder>(async () => ({ tamam: true }))) {
  const onBitti = vi.fn();
  const gonder = vi.fn(onGonder);
  const user = userEvent.setup();
  render(<KurulumSihirbazi onGonder={gonder} onBitti={onBitti} />);
  return { user, gonder, onBitti };
}

async function ilkAdimiDoldur(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(orgAlan.name.etiket, { exact: false }), 'Papatya Anaokulu');
  await user.type(screen.getByLabelText(orgAlan.city.etiket, { exact: false }), 'İzmir');
  await user.click(screen.getByRole('button', { name: ONBOARDING_METIN.eylemler.devam }));
}

async function ikinciAdimiDoldur(user: ReturnType<typeof userEvent.setup>) {
  const yil = await screen.findByLabelText(sinifAlan.academicYear.etiket, { exact: false });
  await user.clear(yil);
  await user.type(yil, '2026-2027');
  await user.click(screen.getByRole('button', { name: ONBOARDING_METIN.siniflar.sinifEkle }));
  await user.type(screen.getByLabelText(sinifAlan.sinifAdi.etiket, { exact: false }), 'Kelebekler');
}

// Yüklenirken düğmenin erişilebilir adına "Yükleniyor" durumu eklenir; ad bu yüzden içerikle eşlenir.
function okuluKurDugmesi() {
  return screen.getByRole('button', { name: new RegExp(ONBOARDING_METIN.eylemler.okuluKur) });
}

describe('KurulumSihirbazi', () => {
  it('başlık, karşılama metni ve adım göstergesi görünür', () => {
    kur();
    expect(screen.getByRole('heading', { level: 1, name: ONBOARDING_METIN.baslik })).toBeInTheDocument();
    expect(screen.getByText(MASAUSTU_METIN.kurulum.karsilama)).toBeInTheDocument();
    expect(screen.getByRole('list')).toHaveTextContent(ONBOARDING_METIN.adimlar.organizasyon);
  });

  it('iki adım doldurulup gönderilince onGonder bir kez ve A4 biçiminde çağrılır', async () => {
    const { user, gonder } = kur();
    await ilkAdimiDoldur(user);
    await ikinciAdimiDoldur(user);
    await user.click(okuluKurDugmesi());

    expect(gonder).toHaveBeenCalledTimes(1);
    expect(gonder).toHaveBeenCalledWith({
      organization: { name: 'Papatya Anaokulu', city: 'İzmir' },
      academicYear: '2026-2027',
      classes: [{ name: 'Kelebekler' }],
    });
  });

  it('çağrı sürerken gönderim düğmesi devre dışı; ikinci tıklama onGonder\'i yeniden çağırmaz', async () => {
    let coz: (sonuc: IlkKurulumSonucu) => void = () => {};
    const { user, gonder, onBitti } = kur(() => new Promise<IlkKurulumSonucu>((r) => (coz = r)));
    await ilkAdimiDoldur(user);
    await user.click(await screen.findByRole('button', { name: ONBOARDING_METIN.eylemler.okuluKur }));

    expect(okuluKurDugmesi()).toBeDisabled();
    await user.click(okuluKurDugmesi());
    expect(gonder).toHaveBeenCalledTimes(1);
    coz({ tamam: true });
    await vi.waitFor(() => expect(onBitti).toHaveBeenCalledTimes(1));
  });

  it('tamam: onBitti hemen çağrılır; başarı ekranı gösterilmez (Y6-6 A7)', async () => {
    const { user, onBitti } = kur();
    await ilkAdimiDoldur(user);
    await user.click(await screen.findByRole('button', { name: ONBOARDING_METIN.eylemler.okuluKur }));

    await vi.waitFor(() => expect(onBitti).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(ONBOARDING_METIN.basari.baslik)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: ONBOARDING_METIN.basari.panelegit })).not.toBeInTheDocument();
  });

  it('zaten-kurulu: onBitti doğrudan çağrılır', async () => {
    const { user, onBitti } = kur(async () => ({ tamam: false, hata: 'zaten-kurulu' }));
    await ilkAdimiDoldur(user);
    await user.click(await screen.findByRole('button', { name: ONBOARDING_METIN.eylemler.okuluKur }));

    await vi.waitFor(() => expect(onBitti).toHaveBeenCalledTimes(1));
  });

  it('gecersiz-girdi: hata metni alert içinde, form açık kalır', async () => {
    const { user, onBitti } = kur(async () => ({ tamam: false, hata: 'gecersiz-girdi' }));
    await ilkAdimiDoldur(user);
    await user.click(await screen.findByRole('button', { name: ONBOARDING_METIN.eylemler.okuluKur }));

    expect(await screen.findByRole('alert')).toHaveTextContent(ONBOARDING_METIN.hata.gecersizGirdi);
    expect(okuluKurDugmesi()).toBeEnabled();
    expect(onBitti).not.toHaveBeenCalled();
  });

  it('bilinmeyen: hata metni alert içinde, form açık kalır', async () => {
    const { user } = kur(async () => ({ tamam: false, hata: 'bilinmeyen' }));
    await ilkAdimiDoldur(user);
    await user.click(await screen.findByRole('button', { name: ONBOARDING_METIN.eylemler.okuluKur }));

    expect(await screen.findByRole('alert')).toHaveTextContent(MASAUSTU_METIN.kurulum.hataBilinmeyen);
    expect(okuluKurDugmesi()).toBeEnabled();
  });

  it('onGonder reddederse bilinmeyen hata metni gösterilir', async () => {
    const { user } = kur(async () => {
      throw new Error('kanal');
    });
    await ilkAdimiDoldur(user);
    await user.click(await screen.findByRole('button', { name: ONBOARDING_METIN.eylemler.okuluKur }));

    expect(await screen.findByRole('alert')).toHaveTextContent(MASAUSTU_METIN.kurulum.hataBilinmeyen);
  });

  it('sınıfsız gönderim geçerli: classes boş dizi', async () => {
    const { user, gonder } = kur();
    await ilkAdimiDoldur(user);
    await user.click(await screen.findByRole('button', { name: ONBOARDING_METIN.eylemler.okuluKur }));

    expect(gonder).toHaveBeenCalledTimes(1);
    expect(gonder.mock.calls[0]?.[0].classes).toEqual([]);
  });

  it('"Geri" ilk adımın değerlerini korur', async () => {
    const { user } = kur();
    await ilkAdimiDoldur(user);
    await user.click(await screen.findByRole('button', { name: ONBOARDING_METIN.eylemler.geri }));

    expect(screen.getByLabelText(orgAlan.name.etiket, { exact: false })).toHaveValue('Papatya Anaokulu');
    expect(screen.getByLabelText(orgAlan.city.etiket, { exact: false })).toHaveValue('İzmir');
  });
});

// Y8-4 kartı P3 iş 4, G1 — "Yedekten kur": yalnız ilk adımda; kurulumu bitmiş saymaz.
describe('KurulumSihirbazi — "Elimde yedek var"', () => {
  const G = MASAUSTU_METIN.geriYukleme;

  function kurYedekli(gec: () => Promise<boolean>) {
    const sahteGec = vi.fn(gec);
    const onGecildi = vi.fn();
    const onBitti = vi.fn();
    const user = userEvent.setup();
    render(
      <KurulumSihirbazi
        onGonder={async () => ({ tamam: true })}
        onBitti={onBitti}
        geriYukleme={{ gec: sahteGec, onGecildi }}
      />,
    );
    return { user, gec: sahteGec, onGecildi, onBitti };
  }

  it('ilk adımda düğme ve açıklaması var; geçilince onGecildi bir kez, onBitti çağrılmaz', async () => {
    const { user, gec, onGecildi, onBitti } = kurYedekli(async () => true);
    expect(screen.getByText(G.kurulumGirisi)).toBeInTheDocument();
    await user.dblClick(screen.getByRole('button', { name: 'Elimde yedek var' }));
    expect(gec).toHaveBeenCalledTimes(1);
    expect(onGecildi).toHaveBeenCalledTimes(1);
    expect(onBitti).not.toHaveBeenCalled();
  });

  it('geçilemezse uyarı yazılır, form durur', async () => {
    const { user, onGecildi } = kurYedekli(async () => Promise.reject(new Error('kanal')));
    await user.click(screen.getByRole('button', { name: G.kurulumDugmesi }));
    expect(await screen.findByRole('alert')).toHaveTextContent(G.acilamadi);
    expect(onGecildi).not.toHaveBeenCalled();
    expect(screen.getByLabelText(orgAlan.name.etiket, { exact: false })).toBeInTheDocument();
  });

  it('ikinci adımda düğme yok', async () => {
    const { user } = kurYedekli(async () => true);
    await ilkAdimiDoldur(user);
    await screen.findByLabelText(sinifAlan.academicYear.etiket, { exact: false });
    expect(screen.queryByRole('button', { name: G.kurulumDugmesi })).not.toBeInTheDocument();
  });
});
