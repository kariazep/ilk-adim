// Dosya belirteci (Y7-1 kartı G7, P1-2): HMAC-SHA256 imzalı, açılış başına rastgele sır, JWT gizlisinden ayrı.
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { dosyaImzacisi, OKUMA_UST_SINIRI_SN, YUKLEME_SURESI_SN } from '../src/cekirdek/gecit/dosya-imza.ts';
import { anahtarlariUret, jwtImzala } from '../src/cekirdek/gecit/jwt.ts';

const KOVA = 'child-photos';
const AD = 'okul/çocuk 1/foto.png';

function saat(baslangic = 1_800_000_000_000): { simdi: () => number; ilerlet(sn: number): void } {
  let an = baslangic;
  return { simdi: () => an, ilerlet: (sn) => (an += sn * 1000) };
}

describe('dosyaImzacisi', () => {
  it('üretilen okuma belirteci aynı kova, ad ve türde doğrulanır', () => {
    const imzaci = dosyaImzacisi();
    const belirtec = imzaci.uret({ tur: 'okuma', kova: KOVA, ad: AD, sureSn: 60 });
    expect(imzaci.dogrula(belirtec, { tur: 'okuma', kova: KOVA, ad: AD })).toEqual({ upsert: false });
  });

  it('yükleme belirteci upsert bayrağını taşır', () => {
    const imzaci = dosyaImzacisi();
    const belirtec = imzaci.uret({ tur: 'yukleme', kova: KOVA, ad: AD, sureSn: YUKLEME_SURESI_SN, upsert: true });
    expect(imzaci.dogrula(belirtec, { tur: 'yukleme', kova: KOVA, ad: AD })).toEqual({ upsert: true });
  });

  it('belirteç yalnız URL güvenli karakter taşır ve iki parçalıdır (JWT değil)', () => {
    const belirtec = dosyaImzacisi().uret({ tur: 'okuma', kova: KOVA, ad: AD, sureSn: 60 });
    expect(belirtec).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  });

  it('süresi dolmuş belirteç geçersiz', () => {
    const s = saat();
    const imzaci = dosyaImzacisi({ simdi: s.simdi });
    const belirtec = imzaci.uret({ tur: 'okuma', kova: KOVA, ad: AD, sureSn: 60 });
    s.ilerlet(59);
    expect(imzaci.dogrula(belirtec, { tur: 'okuma', kova: KOVA, ad: AD })).not.toBeNull();
    s.ilerlet(2);
    expect(imzaci.dogrula(belirtec, { tur: 'okuma', kova: KOVA, ad: AD })).toBeNull();
  });

  it('başka kova, başka ad, başka tür geçersiz', () => {
    const imzaci = dosyaImzacisi();
    const belirtec = imzaci.uret({ tur: 'okuma', kova: KOVA, ad: AD, sureSn: 60 });
    expect(imzaci.dogrula(belirtec, { tur: 'okuma', kova: 'org-logos', ad: AD })).toBeNull();
    expect(imzaci.dogrula(belirtec, { tur: 'okuma', kova: KOVA, ad: `${AD}x` })).toBeNull();
    expect(imzaci.dogrula(belirtec, { tur: 'okuma', kova: KOVA, ad: 'okul/çocuk 1/FOTO.png' })).toBeNull();
    expect(imzaci.dogrula(belirtec, { tur: 'yukleme', kova: KOVA, ad: AD })).toBeNull();
  });

  it('bir baytı değişmiş belirteç geçersiz (yük ya da imza)', () => {
    const imzaci = dosyaImzacisi();
    const belirtec = imzaci.uret({ tur: 'okuma', kova: KOVA, ad: AD, sureSn: 60 });
    for (let i = 0; i < belirtec.length; i += 1) {
      if (belirtec[i] === '.') continue;
      const yeni = belirtec[i] === 'A' ? 'B' : 'A';
      const bozuk = `${belirtec.slice(0, i)}${yeni}${belirtec.slice(i + 1)}`;
      expect(imzaci.dogrula(bozuk, { tur: 'okuma', kova: KOVA, ad: AD })).toBeNull();
    }
  });

  it('başka sırla imzalı belirteç geçersiz (uygulama yeniden açılınca eski adresler düşer)', () => {
    const eski = dosyaImzacisi().uret({ tur: 'okuma', kova: KOVA, ad: AD, sureSn: 60 });
    expect(dosyaImzacisi().dogrula(eski, { tur: 'okuma', kova: KOVA, ad: AD })).toBeNull();
  });

  it('JWT gizlisiyle imzalı oturum belirteci ve anahtarlar dosya belirteci yerine geçmez', () => {
    const gizli = crypto.randomBytes(36).toString('base64url');
    const imzaci = dosyaImzacisi();
    const oturum = jwtImzala({ role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }, gizli);
    const { anon, servis } = anahtarlariUret({ jwtGizlisi: gizli });
    for (const b of [oturum, anon, servis, '', 'x', 'a.b', 'a.b.c']) {
      expect(imzaci.dogrula(b, { tur: 'okuma', kova: KOVA, ad: AD })).toBeNull();
    }
  });

  it('okuma süresi en çok 3 600 sn; yükleme süresi 7 200 sn', () => {
    expect(OKUMA_UST_SINIRI_SN).toBe(3600);
    expect(YUKLEME_SURESI_SN).toBe(7200);
    const s = saat();
    const imzaci = dosyaImzacisi({ simdi: s.simdi });
    const okuma = imzaci.uret({ tur: 'okuma', kova: KOVA, ad: AD, sureSn: 999_999 });
    const yukleme = imzaci.uret({ tur: 'yukleme', kova: KOVA, ad: AD, sureSn: 999_999 });
    s.ilerlet(3599);
    expect(imzaci.dogrula(okuma, { tur: 'okuma', kova: KOVA, ad: AD })).not.toBeNull();
    s.ilerlet(2);
    expect(imzaci.dogrula(okuma, { tur: 'okuma', kova: KOVA, ad: AD })).toBeNull();
    expect(imzaci.dogrula(yukleme, { tur: 'yukleme', kova: KOVA, ad: AD })).not.toBeNull();
    s.ilerlet(7200 - 3601 - 1);
    expect(imzaci.dogrula(yukleme, { tur: 'yukleme', kova: KOVA, ad: AD })).not.toBeNull();
    s.ilerlet(2);
    expect(imzaci.dogrula(yukleme, { tur: 'yukleme', kova: KOVA, ad: AD })).toBeNull();
  });

  it('geçersiz süre (sıfır, negatif, sayı değil) belirteç üretmez', () => {
    const imzaci = dosyaImzacisi();
    for (const sureSn of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => imzaci.uret({ tur: 'okuma', kova: KOVA, ad: AD, sureSn })).toThrow();
    }
  });
});
