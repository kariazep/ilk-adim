// Güncelleme test kipi (Y8-5 kartı P2, G13, K-Y8-24 (a)): güncelleme adresi yalnız paketsiz çalıştırmada ve yalnız
// `http://127.0.0.1:<kapı>/…` biçiminde ortamdan alınır; paketli programda ortam HİÇ okunmaz.
import { describe, it, expect } from 'vitest';
import { GUNCELLEME_TEST_DEGISKENI, guncellemeTestAdresi } from '../src/cekirdek/guncelleme/test-kipi.ts';

const ADRES = 'http://127.0.0.1:54490/besleme';

describe('guncellemeTestAdresi (GN-20)', () => {
  it('GN-20: değişkenin adı karttaki addır', () => {
    expect(GUNCELLEME_TEST_DEGISKENI).toBe('ILKADIM_GUNCELLEME_ADRESI');
  });

  it('GN-20: paketli programda her değerde null döner ve ortamı okumaz', () => {
    const okunan: Array<string | symbol> = [];
    const izleyen = new Proxy<NodeJS.ProcessEnv>(
      { [GUNCELLEME_TEST_DEGISKENI]: ADRES },
      {
        get: (h, a) => (okunan.push(a), Reflect.get(h, a)),
        has: (h, a) => (okunan.push(a), Reflect.has(h, a)),
        ownKeys: (h) => (okunan.push('ownKeys'), Reflect.ownKeys(h)),
      },
    );
    for (const ortam of [{}, { [GUNCELLEME_TEST_DEGISKENI]: ADRES }, { [GUNCELLEME_TEST_DEGISKENI]: '' }, izleyen]) {
      expect(guncellemeTestAdresi({ paketli: true, ortam })).toBeNull();
    }
    expect(okunan).toEqual([]);
  });

  it('GN-20: paketsiz çalıştırmada geçerli yerel adres olduğu gibi döner', () => {
    expect(guncellemeTestAdresi({ paketli: false, ortam: { [GUNCELLEME_TEST_DEGISKENI]: ADRES } })).toBe(ADRES);
    const kokSlash = 'http://127.0.0.1:1/';
    expect(guncellemeTestAdresi({ paketli: false, ortam: { [GUNCELLEME_TEST_DEGISKENI]: kokSlash } })).toBe(kokSlash);
  });

  it('GN-20: değişken yokken null', () => {
    expect(guncellemeTestAdresi({ paketli: false, ortam: {} })).toBeNull();
  });

  it('GN-20: başka biçimler null (https, localhost, başka IP, kapı numarasız, boş, bozuk)', () => {
    for (const deger of [
      'https://127.0.0.1:54490/besleme',
      'http://localhost:54490/besleme',
      'http://127.0.0.2:54490/besleme',
      'http://10.0.0.1:54490/besleme',
      'http://2130706433:54490/besleme',
      'http://127.0.0.1/besleme',
      'http://127.0.0.1:/besleme',
      'http://127.0.0.1:0/besleme',
      'http://127.0.0.1:65536/besleme',
      'http://kisi@127.0.0.1:54490/besleme',
      'http://127.0.0.1:54490.ornek.com/besleme',
      'http://127.0.0.1:54490/bes leme',
      ' http://127.0.0.1:54490/besleme',
      'ftp://127.0.0.1:54490/besleme',
      '',
      'bozuk',
    ]) {
      expect(guncellemeTestAdresi({ paketli: false, ortam: { [GUNCELLEME_TEST_DEGISKENI]: deger } }), deger).toBeNull();
    }
  });
});
