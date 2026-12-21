// Kilitleme dönüş yolu kuralı (Y6-6 kartı A11, G11): `donusYolu` uygulama kökenindeki adresin uygulama içi yolunu
// verir; kapı sayfası, köken dışı ve bozuk adres için null (Y7-7: giriş ekranı söküldü).
import { describe, expect, it } from 'vitest';
import { donusYolu } from '../src/ana/kurallar/kilit.ts';

describe('donusYolu', () => {
  it('uygulama kökenindeki adres → yol + sorgu + çapa', () => {
    expect(donusYolu('app://ilkadim/children?x=1#y')).toBe('/children?x=1#y');
    expect(donusYolu('app://ilkadim/settings/hesabim/profil')).toBe('/settings/hesabim/profil');
    expect(donusYolu('app://ilkadim/')).toBe('/');
  });

  it('kapı sayfası → null', () => {
    expect(donusYolu('app://ilkadim/acilis.html')).toBeNull();
    expect(donusYolu('app://ilkadim/acilis.html?x=1')).toBeNull();
  });

  it('köken dışı ve bozuk adres → null', () => {
    expect(donusYolu('https://ornek.test/children')).toBeNull();
    expect(donusYolu('app://baska/children')).toBeNull();
    expect(donusYolu('app://ilkadim:8080/children')).toBeNull();
    expect(donusYolu('app://kisi@ilkadim/children')).toBeNull();
    expect(donusYolu('file:///C:/x')).toBeNull();
    expect(donusYolu('bozuk adres')).toBeNull();
    expect(donusYolu('')).toBeNull();
    expect(donusYolu(42 as unknown as string)).toBeNull();
  });
});
