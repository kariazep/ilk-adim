// @vitest-environment jsdom
// Masaüstü köprüsü dikişi (Y6-4 kartı A8): köprü yokken tarayıcı davranışı, köprü varken oturum deposunun bellekte
// kalması ve köprüye yalnız gerektiğinde sorması.
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { IlkadimKoprusu, MasaustuOturumu } from '@shared/masaustu-kopru';
import { masaustuKoprusu, masaustuMu, masaustuOturumDeposu, OTURUM_ANAHTARI } from '../../src/lib/masaustu';

const OTURUM: MasaustuOturumu = {
  access_token: 'erisim',
  refresh_token: 'yenileme',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: 1_900_000_000,
  user: {
    id: '00000000-0000-0000-0000-000000000001',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'yonetici@ornek.test',
    app_metadata: { provider: 'email' },
    user_metadata: {},
    created_at: '2026-01-01T00:00:00Z',
  },
};

function sahteKopru(oturum: MasaustuOturumu | null = OTURUM) {
  const oturumAl = vi.fn(async () => oturum);
  const kopru: IlkadimKoprusu = {
    surum: '0.0.0',
    baglanti: { adres: 'http://127.0.0.1:54492', anonAnahtar: 'anon' },
    oturumAl,
    pdfKaydet: async () => ({ durum: 'vazgecildi' }),
    acilisDurumu: async () => ({ asama: 'hazir', donus: null }),
    ilkKurulum: async () => ({ tamam: true }),
    // Y6-6 kartı A6: kilit üyeleri (bu dosyada kullanılmaz; yalnız tür uyumu).
    parolaHazirla: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    parolaOnayla: async () => false,
    kilidiAc: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    kurtarmaIleYenile: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    sirlariKurtar: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    kilitle: async () => undefined,
    parolaDegistir: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    kilitAyari: async () => null,
    kilitAyariYaz: async () => false,
    diskSifreleme: async () => ({ durum: 'acik' }),
    diskSifrelemeYenile: async () => ({ durum: 'acik' }),
    imhaDurumu: async () => ({ tamam: false }),
    imhaOnayla: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    imhaErtele: async () => false,
    tanilamaKaydet: async () => ({ durum: 'vazgecildi' }),
    // Y8-3 kartı A1: yedek üyeleri (bu dosyada kullanılmaz; yalnız tür uyumu).
    yedekDurumu: async () => null,
    yedekAl: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    yedekKlasoruSec: async () => ({ durum: 'vazgecildi' }),
    yedekKlasorunuErtele: async () => false,
    yedeklemedenKapat: async () => undefined,
    kapanisYedeginiYenile: async () => undefined,
    kurtarmaYenilemeHazirla: async () => ({ tamam: false, hata: 'bilinmeyen' }),
    kurtarmaYenilemeOnayla: async () => false,
    // Y8-4 kartı A1: geri yükleme üyeleri (bu dosyada kullanılmaz; yalnız tür uyumu).
    geriYuklemeyeGec: async () => false,
    geriYuklemeListesi: async () => null,
    geriYuklemeDosyasiSec: async () => ({ durum: 'vazgecildi' }),
    geriYuklemeSina: async () => ({ tamam: false, hata: 'okunamadi' }),
    geriYuklemeBaslat: async () => false,
    geriYuklemedenCik: async () => undefined,
    oncekiVeriyeDon: async () => false,
    kopyayiKapat: async () => ({ basladi: false, neden: 'bilinmeyen' }),
    kopyaKapatmaYaniti: async () => undefined,
    // Y8-5 kartı A1: güncelleme üyeleri (bu dosyada kullanılmaz; yalnız tür uyumu).
    guncellemeDurumu: async () => null,
    guncellemeDenetle: async () => null,
    guncellemeKur: async () => ({ durum: 'hazir-degil' }),
  };
  return { kopru, oturumAl };
}

describe('lib/masaustu — köprü algılama', () => {
  afterEach(() => {
    delete window.ilkadim;
  });

  it('window.ilkadim yokken masaustuKoprusu null, masaustuMu false', () => {
    expect(masaustuKoprusu()).toBeNull();
    expect(masaustuMu()).toBe(false);
  });

  it('window.ilkadim varken köprüyü verir, masaustuMu true', () => {
    const { kopru } = sahteKopru();
    window.ilkadim = kopru;
    expect(masaustuKoprusu()).toBe(kopru);
    expect(masaustuMu()).toBe(true);
  });

  it('oturum anahtarı ilkadim-oturum', () => {
    expect(OTURUM_ANAHTARI).toBe('ilkadim-oturum');
  });
});

describe('lib/masaustu — oturum deposu', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ilk getItem köprüye BİR kez sorar ve JSON metni döner; ikinci çağrı köprüye sormaz', async () => {
    const { kopru, oturumAl } = sahteKopru();
    const depo = masaustuOturumDeposu(kopru);
    const ilk = await depo.getItem(OTURUM_ANAHTARI);
    expect(ilk).not.toBeNull();
    expect(JSON.parse(ilk as string)).toEqual(OTURUM);
    expect(await depo.getItem(OTURUM_ANAHTARI)).toBe(ilk);
    expect(oturumAl).toHaveBeenCalledTimes(1);
  });

  it('köprü null dönerse getItem null', async () => {
    const { kopru, oturumAl } = sahteKopru(null);
    const depo = masaustuOturumDeposu(kopru);
    expect(await depo.getItem(OTURUM_ANAHTARI)).toBeNull();
    expect(oturumAl).toHaveBeenCalledTimes(1);
  });

  it('setItem sonrası getItem yazılanı verir, köprüye sormaz', async () => {
    const { kopru, oturumAl } = sahteKopru();
    const depo = masaustuOturumDeposu(kopru);
    await depo.setItem(OTURUM_ANAHTARI, '{"yeni":true}');
    expect(await depo.getItem(OTURUM_ANAHTARI)).toBe('{"yeni":true}');
    expect(oturumAl).not.toHaveBeenCalled();
  });

  it('removeItem sonrası getItem köprüye yeniden sorar', async () => {
    const { kopru, oturumAl } = sahteKopru();
    const depo = masaustuOturumDeposu(kopru);
    await depo.getItem(OTURUM_ANAHTARI);
    await depo.removeItem(OTURUM_ANAHTARI);
    expect(await depo.getItem(OTURUM_ANAHTARI)).toBe(JSON.stringify(OTURUM));
    expect(oturumAl).toHaveBeenCalledTimes(2);
  });

  it('başka anahtar köprüye HİÇ sormaz; yalnız bellekte tutulur', async () => {
    const { kopru, oturumAl } = sahteKopru();
    const depo = masaustuOturumDeposu(kopru);
    expect(await depo.getItem('ilkadim-oturum-code-verifier')).toBeNull();
    await depo.setItem('baska', 'deger');
    expect(await depo.getItem('baska')).toBe('deger');
    await depo.removeItem('baska');
    expect(await depo.getItem('baska')).toBeNull();
    expect(oturumAl).not.toHaveBeenCalled();
  });

  it('depo localStorage ve sessionStorage a yazmaz', async () => {
    const yerelYaz = vi.spyOn(Storage.prototype, 'setItem');
    const yerelSil = vi.spyOn(Storage.prototype, 'removeItem');
    const { kopru } = sahteKopru();
    const depo = masaustuOturumDeposu(kopru);
    await depo.getItem(OTURUM_ANAHTARI);
    await depo.setItem(OTURUM_ANAHTARI, '{"yeni":true}');
    await depo.setItem('baska', 'deger');
    await depo.removeItem(OTURUM_ANAHTARI);
    expect(yerelYaz).not.toHaveBeenCalled();
    expect(yerelSil).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});
