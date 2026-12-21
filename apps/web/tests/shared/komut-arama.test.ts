// apps/web/tests/shared/komut-arama.test.ts — G86-A (görev kartı
// G86-A/Sonnet-B). `packages/shared/src/komut-arama.ts`in zod sözleşmesi:
// geçerli örnek `parse` eder, negatif `cocuk_sayisi`/uuid-dışı `id`
// reddedilir, `BOS_KOMUT_ARAMA` beş anahtarın hepsinde boş dizi taşır ve
// şemayı geçer, `KOMUT_ARAMA_TAVAN`/`KOMUT_ARAMA_EN_KISA` sabit değerleri.
import { describe, it, expect } from 'vitest';
import {
  komutAramaSonucuSchema,
  BOS_KOMUT_ARAMA,
  KOMUT_ARAMA_TAVAN,
  KOMUT_ARAMA_EN_KISA,
  KOMUT_ARAMA_BOLUMLERI,
  type KomutAramaSonucu,
} from '@shared/komut-arama';

// zod'un `.uuid()` doğrulaması RFC 4122 varyant bitini denetler (4. grup
// `[89abAB]` ile başlamalı) — sabit tekrarlı `1111…` desenler bu yüzden
// GEÇERSİZDİR; aşağıdaki örnekler gerçek bir v4 UUID'nin biçimini taşır.
function gecerliOrnek(): KomutAramaSonucu {
  return {
    ogrenciler: [{ id: '11111111-1111-4111-8111-111111111111', first_name: 'Ayşe', last_name: 'Yılmaz', status: 'active' }],
    veliler: [{ id: '22222222-2222-4222-8222-222222222222', full_name: 'Elif Demir', cocuk_sayisi: 2 }],
    personel: [{ id: '33333333-3333-4333-8333-333333333333', name: 'Zeynep Kaya', role: 'ogretmen' }],
    siniflar: [{ id: '44444444-4444-4444-8444-444444444444', name: 'Kelebekler', age_group: '4 Yaş', academic_year: '2026-2027' }],
    duyurular: [{ id: '55555555-5555-4555-8555-555555555555', title: 'Veli Toplantısı', published_at: '2026-09-20T10:00:00.000Z' }],
  };
}

describe('komutAramaSonucuSchema', () => {
  it('geçerli bir örneği parse eder', () => {
    expect(() => komutAramaSonucuSchema.parse(gecerliOrnek())).not.toThrow();
  });

  it('negatif cocuk_sayisi reddedilir', () => {
    const ornek = gecerliOrnek();
    ornek.veliler[0]!.cocuk_sayisi = -1;
    expect(() => komutAramaSonucuSchema.parse(ornek)).toThrow();
  });

  it("uuid-dışı id ('abc') reddedilir", () => {
    const ornek = gecerliOrnek();
    ornek.ogrenciler[0]!.id = 'abc';
    expect(() => komutAramaSonucuSchema.parse(ornek)).toThrow();
  });

  it('BOS_KOMUT_ARAMA beş anahtarın hepsinde boş dizi taşır ve şemayı geçer', () => {
    expect(Object.keys(BOS_KOMUT_ARAMA).sort()).toEqual(
      ['ogrenciler', 'veliler', 'personel', 'siniflar', 'duyurular'].sort(),
    );
    for (const bolum of KOMUT_ARAMA_BOLUMLERI) {
      const anahtar = { ogrenci: 'ogrenciler', veli: 'veliler', personel: 'personel', sinif: 'siniflar', duyuru: 'duyurular' }[bolum] as keyof KomutAramaSonucu;
      expect(BOS_KOMUT_ARAMA[anahtar]).toEqual([]);
    }
    expect(() => komutAramaSonucuSchema.parse(BOS_KOMUT_ARAMA)).not.toThrow();
  });
});

describe('sabitler', () => {
  it('KOMUT_ARAMA_TAVAN === 5', () => {
    expect(KOMUT_ARAMA_TAVAN).toBe(5);
  });

  it('KOMUT_ARAMA_EN_KISA === 2', () => {
    expect(KOMUT_ARAMA_EN_KISA).toBe(2);
  });
});
