// G64 Dalga B (görev kartı B2) — kod → metin paritesi. @shared/children-import
// hata/sunucu kodlarının HER BİRİ için CHILDREN_METIN.iceAktar'da bir metin
// olduğunu doğrular; ayrıca sütun/değer eşlemelerinin tam olduğunu kontrol eder.
import { describe, it, expect } from 'vitest';
import { ICE_AKTAR_HATA_KODLARI, IMPORT_ALANLAR, IMPORT_GENDERS, IMPORT_RELATIONS } from '@shared/children-import';
import { CHILDREN_METIN } from '../../../src/features/children/messages';

describe('iceAktar metin paritesi', () => {
  it('her hata kodunun metni var', () => {
    for (const k of ICE_AKTAR_HATA_KODLARI) {
      expect(CHILDREN_METIN.iceAktar.hatalar[k]).toBeTruthy();
    }
  });

  // G88-B — 16 → 18 (servis/aidatPlani eklendi).
  it('18 sütun başlığı var ve tekil', () => {
    const basliklar = IMPORT_ALANLAR.map((a) => CHILDREN_METIN.iceAktar.sutunlar[a]);
    expect(new Set(basliklar).size).toBe(18);
  });

  it('cinsiyet/yakınlık etiketleri tam', () => {
    for (const g of IMPORT_GENDERS) {
      expect(CHILDREN_METIN.iceAktar.degerler.cinsiyet[g]).toBeTruthy();
    }
    for (const r of IMPORT_RELATIONS) {
      expect(CHILDREN_METIN.iceAktar.degerler.yakinlik[r]).toBeTruthy();
    }
  });

  // G88-B — iki yeni sunucu kodu eklendi (gecersiz_servis/gecersiz_aidat_plani).
  it('sunucu kodları tam', () => {
    for (const k of [
      'sinif_bulunamadi',
      'sinif_belirsiz',
      'kampus_gerekli',
      'gecersiz_girdi',
      'gecersiz_servis',
      'gecersiz_aidat_plani',
    ] as const) {
      expect(CHILDREN_METIN.iceAktar.sunucuKodlari[k]).toBeTruthy();
    }
  });

  // G88-B — 16 → 18 (servis/aidatPlani eklendi).
  it('örnek satır tüm 18 alanı doldurur ve gerçek e-posta içermez', () => {
    expect(Object.keys(CHILDREN_METIN.iceAktar.sablon.ornekSatir)).toHaveLength(18);
    expect(CHILDREN_METIN.iceAktar.sablon.ornekSatir.veli1Eposta).toMatch(/@ornek\.(test|local)$/);
  });
});
