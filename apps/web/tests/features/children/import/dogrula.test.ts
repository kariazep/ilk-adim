// G64 Dalga C (görev kartı C3) — apps/web/src/features/children/import/dogrula.ts
// testleri. Saf HamSatir[] → OnizlemeSatiri[] dönüşümü; exceljs GEREKMEZ.
import { describe, expect, it } from 'vitest';
import type { ImportAlan, ImportDenemeSonucu } from '@shared/children-import';
import {
  iceAktarKilidi,
  ozetHesapla,
  satirlariDogrula,
  sunucuSonucunuBirlestir,
} from '../../../../src/features/children/import/dogrula';
import type { HamSatir, HucreDegeri } from '../../../../src/features/children/import/tipler';

function satir(overrides: Partial<Record<ImportAlan, HucreDegeri>> = {}, index = 2): HamSatir {
  return {
    index,
    hucreler: {
      ad: 'Ayşe',
      soyad: 'Yılmaz',
      dogumTarihi: '15.03.2021',
      cinsiyet: 'Kız',
      sinif: 'Lale',
      veli1AdSoyad: 'Elif Yılmaz',
      veli1Telefon: '0500 000 00 01',
      veli1Eposta: 'veli1@ornek.test',
      veli1Yakinlik: 'Anne',
      veli1YasalTemsilci: 'Evet',
      veli2AdSoyad: 'Mehmet Yılmaz',
      veli2Telefon: '0500 000 00 02',
      veli2Eposta: 'veli2@ornek.test',
      veli2Yakinlik: 'Baba',
      veli2YasalTemsilci: 'Evet',
      birincilVeli: '1',
      ...overrides,
    },
  };
}

function tekSonuc(overrides: Partial<Record<ImportAlan, HucreDegeri>> = {}) {
  return satirlariDogrula([satir(overrides)])[0];
}

describe('satirlariDogrula — etiket → değer eşlemesi', () => {
  it("cinsiyet 'Kız'/'kiz'/'KIZ' → female", () => {
    for (const deger of ['Kız', 'kiz', 'KIZ']) {
      const sonuc = tekSonuc({ cinsiyet: deger });
      expect(sonuc.durum).toBe('hazir');
      expect(sonuc.girdi?.gender).toBe('female');
    }
  });

  it('cinsiyet boş → unspecified (Belirtilmemiş)', () => {
    const sonuc = tekSonuc({ cinsiyet: '' });
    expect(sonuc.durum).toBe('hazir');
    expect(sonuc.girdi?.gender).toBe('unspecified');
  });

  it('bilinmeyen cinsiyet → cinsiyetTanimsiz', () => {
    const sonuc = tekSonuc({ cinsiyet: 'Sarı' });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar).toContainEqual({ alan: 'cinsiyet', kod: 'cinsiyetTanimsiz' });
  });

  it("yakınlık 'Anne' → anne", () => {
    const sonuc = tekSonuc();
    expect(sonuc.girdi?.guardians[0].relation).toBe('anne');
  });

  it("yakınlık 'Vasi' → hata veliVasi (alan veli1Yakinlik)", () => {
    const sonuc = tekSonuc({ veli1Yakinlik: 'Vasi' });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar).toContainEqual({ alan: 'veli1Yakinlik', kod: 'veliVasi' });
  });

  it('bilinmeyen yakınlık → veliYakinlik', () => {
    const sonuc = tekSonuc({ veli1Yakinlik: 'Kardeş' });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar).toContainEqual({ alan: 'veli1Yakinlik', kod: 'veliYakinlik' });
  });

  it('yasal temsilci boş → Evet (true)', () => {
    const sonuc = tekSonuc({ veli1YasalTemsilci: '', veli2YasalTemsilci: 'Hayır' });
    expect(sonuc.durum).toBe('hazir');
    expect(sonuc.girdi?.guardians[0].isLegalRepresentative).toBe(true);
    expect(sonuc.girdi?.guardians[1].isLegalRepresentative).toBe(false);
  });

  it('tanımsız evet/hayır → evetHayirTanimsiz', () => {
    const sonuc = tekSonuc({ veli1YasalTemsilci: 'Belki' });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar).toContainEqual({ alan: 'veli1YasalTemsilci', kod: 'evetHayirTanimsiz' });
  });
});

describe('satirlariDogrula — doğum tarihi', () => {
  it('gg.aa.yyyy biçimi geçerli', () => {
    const sonuc = tekSonuc({ dogumTarihi: '15.03.2021' });
    expect(sonuc.girdi?.birthDate).toBe('2021-03-15');
  });

  it('yyyy-aa-gg biçimi geçerli', () => {
    const sonuc = tekSonuc({ dogumTarihi: '2021-03-15' });
    expect(sonuc.girdi?.birthDate).toBe('2021-03-15');
  });

  it('Excel Date hücresi geçerli', () => {
    const sonuc = tekSonuc({ dogumTarihi: new Date(2021, 2, 15) });
    expect(sonuc.girdi?.birthDate).toBe('2021-03-15');
  });

  it('geçersiz tarih → dogumTarihiGecersiz', () => {
    const sonuc = tekSonuc({ dogumTarihi: '31.02.2021' });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar).toContainEqual({ alan: 'dogumTarihi', kod: 'dogumTarihiGecersiz' });
  });
});

describe('satirlariDogrula — Veli 2 ve birincil veli', () => {
  it('Veli 2 tamamen boş → tek veli, satır hazır', () => {
    const sonuc = tekSonuc({
      veli2AdSoyad: '', veli2Telefon: '', veli2Eposta: '', veli2Yakinlik: '', veli2YasalTemsilci: '',
    });
    expect(sonuc.durum).toBe('hazir');
    expect(sonuc.girdi?.guardians).toHaveLength(1);
  });

  it('Veli 2 yalnız telefon dolu → veli2Eksik', () => {
    const sonuc = tekSonuc({ veli2AdSoyad: '', veli2Yakinlik: '' });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar).toContainEqual({ alan: 'veli2AdSoyad', kod: 'veli2Eksik' });
  });

  it('birincilVeli boş → 1', () => {
    const sonuc = tekSonuc({ birincilVeli: '' });
    expect(sonuc.girdi?.primaryGuardian).toBe(1);
  });

  it("birincilVeli '2' (Veli 2 dolu) → 2", () => {
    const sonuc = tekSonuc({ birincilVeli: '2' });
    expect(sonuc.durum).toBe('hazir');
    expect(sonuc.girdi?.primaryGuardian).toBe(2);
  });

  it("birincilVeli '3' → birincilGecersiz", () => {
    const sonuc = tekSonuc({ birincilVeli: '3' });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar).toContainEqual({ alan: 'birincilVeli', kod: 'birincilGecersiz' });
  });
});

// G88-B (K1) — servis/aidatPlani opsiyonel sütunları: ham metin özete geçer,
// zod biçim sınırı ihlali doğru alana düşer.
describe('satirlariDogrula — servis/aidatPlani (G88-B)', () => {
  it('ozet.servis/aidatPlani ham metinleri taşır', () => {
    const sonuc = tekSonuc({ servis: 'Sabah Servisi', aidatPlani: 'Aylık Aidat' });
    expect(sonuc.durum).toBe('hazir');
    expect(sonuc.ozet.servis).toBe('Sabah Servisi');
    expect(sonuc.ozet.aidatPlani).toBe('Aylık Aidat');
  });

  it('servis/aidatPlani boş → satır yine hazır, girdi.servis/aidatPlani undefined', () => {
    const sonuc = tekSonuc();
    expect(sonuc.durum).toBe('hazir');
    expect(sonuc.girdi?.servis).toBeUndefined();
    expect(sonuc.girdi?.aidatPlani).toBeUndefined();
  });

  it('servis 81 karakter → hata, alan servis', () => {
    const sonuc = tekSonuc({ servis: 'a'.repeat(81) });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar.some((h) => h.alan === 'servis')).toBe(true);
  });

  it('aidatPlani 81 karakter → hata, alan aidatPlani', () => {
    const sonuc = tekSonuc({ aidatPlani: 'a'.repeat(81) });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar.some((h) => h.alan === 'aidatPlani')).toBe(true);
  });
});

describe('satirlariDogrula — zod issue path → alan eşlemesi', () => {
  it('guardians[1].phone kısa → alan veli2Telefon, kod veliTelefon', () => {
    const sonuc = tekSonuc({ veli2Telefon: '123' });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar).toContainEqual({ alan: 'veli2Telefon', kod: 'veliTelefon' });
  });

  it('guardians[0].email biçimsiz → alan veli1Eposta, kod veliEposta', () => {
    const sonuc = tekSonuc({ veli1Eposta: 'gecersiz-eposta' });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar).toContainEqual({ alan: 'veli1Eposta', kod: 'veliEposta' });
  });

  it('Veli 2 telefonu Veli 1 ile aynıysa → alan veli2Telefon, kod veli2AyniTelefon', () => {
    const sonuc = tekSonuc({ veli2Telefon: '0500 000 00 01' });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar).toContainEqual({ alan: 'veli2Telefon', kod: 'veli2AyniTelefon' });
  });

  it('hiçbir veli yasal temsilci değilse → alan genel, kod yasalTemsilciYok', () => {
    const sonuc = tekSonuc({ veli1YasalTemsilci: 'Hayır', veli2YasalTemsilci: 'Hayır' });
    expect(sonuc.durum).toBe('hata');
    expect(sonuc.hatalar).toContainEqual({ alan: 'genel', kod: 'yasalTemsilciYok' });
  });
});

describe('satirlariDogrula — dosya içi mükerrer + özet', () => {
  it('aynı ad+soyad+doğum tarihine sahip iki satır → ikisi de dosyaIciMukerrer', () => {
    const sonuclar = satirlariDogrula([satir({}, 2), satir({}, 3)]);
    expect(sonuclar[0].durum).toBe('hata');
    expect(sonuclar[1].durum).toBe('hata');
    expect(sonuclar[0].hatalar).toContainEqual({ alan: 'genel', kod: 'dosyaIciMukerrer' });
    expect(sonuclar[1].hatalar).toContainEqual({ alan: 'genel', kod: 'dosyaIciMukerrer' });
  });

  it('farklı doğum tarihli iki aynı-isimli satır mükerrer SAYILMAZ', () => {
    const sonuclar = satirlariDogrula([satir({}, 2), satir({ dogumTarihi: '01.01.2020' }, 3)]);
    expect(sonuclar[0].hatalar).not.toContainEqual({ alan: 'genel', kod: 'dosyaIciMukerrer' });
    expect(sonuclar[1].hatalar).not.toContainEqual({ alan: 'genel', kod: 'dosyaIciMukerrer' });
  });

  it('ozet.adSoyad ad+soyad birleşik döner', () => {
    const sonuc = tekSonuc();
    expect(sonuc.ozet.adSoyad).toBe('Ayşe Yılmaz');
  });

  it('index Excel satır numarasını korur', () => {
    const sonuclar = satirlariDogrula([satir({}, 5)]);
    expect(sonuclar[0].index).toBe(5);
  });
});

describe('sunucuSonucunuBirlestir', () => {
  const istemciSatirlari = satirlariDogrula([satir({}, 2), satir({ ad: 'Ali', dogumTarihi: '01.01.2019' }, 3)]);

  it("sunucu 'zaten_kayitli' → durum zaten_kayitli, hatalar boş", () => {
    const deneme: ImportDenemeSonucu = {
      dry_run: true,
      yeni: 0,
      atlanan: 1,
      hatali: 0,
      kota: { limit: null, aktif: 0, kalan: null },
      cok_kampuslu: false,
      satirlar: [{ index: 2, durum: 'zaten_kayitli' }],
    };
    const birlesik = sunucuSonucunuBirlestir(istemciSatirlari, deneme);
    expect(birlesik[0].durum).toBe('zaten_kayitli');
    expect(birlesik[0].hatalar).toEqual([]);
  });

  it("sunucu 'hata'+sinif_bulunamadi → alan sinif", () => {
    const deneme: ImportDenemeSonucu = {
      dry_run: true,
      yeni: 0,
      atlanan: 0,
      hatali: 1,
      kota: { limit: null, aktif: 0, kalan: null },
      cok_kampuslu: false,
      satirlar: [{ index: 2, durum: 'hata', kod: 'sinif_bulunamadi' }],
    };
    const birlesik = sunucuSonucunuBirlestir(istemciSatirlari, deneme);
    expect(birlesik[0].durum).toBe('hata');
    expect(birlesik[0].hatalar).toEqual([{ alan: 'sinif', kod: 'sinif_bulunamadi' }]);
  });

  it("sunucu 'hata'+gecersiz_girdi → alan genel", () => {
    const deneme: ImportDenemeSonucu = {
      dry_run: true,
      yeni: 0,
      atlanan: 0,
      hatali: 1,
      kota: { limit: null, aktif: 0, kalan: null },
      cok_kampuslu: false,
      satirlar: [{ index: 2, durum: 'hata', kod: 'gecersiz_girdi' }],
    };
    const birlesik = sunucuSonucunuBirlestir(istemciSatirlari, deneme);
    expect(birlesik[0].hatalar).toEqual([{ alan: 'genel', kod: 'gecersiz_girdi' }]);
  });

  // G88-B (K1) — servis/aidat sunucu kodları KENDİ alanlarına düşer.
  it("sunucu 'hata'+gecersiz_servis → alan servis", () => {
    const deneme: ImportDenemeSonucu = {
      dry_run: true,
      yeni: 0,
      atlanan: 0,
      hatali: 1,
      kota: { limit: null, aktif: 0, kalan: null },
      cok_kampuslu: false,
      satirlar: [{ index: 2, durum: 'hata', kod: 'gecersiz_servis' }],
    };
    const birlesik = sunucuSonucunuBirlestir(istemciSatirlari, deneme);
    expect(birlesik[0].hatalar).toEqual([{ alan: 'servis', kod: 'gecersiz_servis' }]);
  });

  it("sunucu 'hata'+gecersiz_aidat_plani → alan aidatPlani", () => {
    const deneme: ImportDenemeSonucu = {
      dry_run: true,
      yeni: 0,
      atlanan: 0,
      hatali: 1,
      kota: { limit: null, aktif: 0, kalan: null },
      cok_kampuslu: false,
      satirlar: [{ index: 2, durum: 'hata', kod: 'gecersiz_aidat_plani' }],
    };
    const birlesik = sunucuSonucunuBirlestir(istemciSatirlari, deneme);
    expect(birlesik[0].hatalar).toEqual([{ alan: 'aidatPlani', kod: 'gecersiz_aidat_plani' }]);
  });

  it('uyarı (veli_adi_farkli) taşınır', () => {
    const deneme: ImportDenemeSonucu = {
      dry_run: true,
      yeni: 1,
      atlanan: 0,
      hatali: 0,
      kota: { limit: null, aktif: 0, kalan: null },
      cok_kampuslu: false,
      satirlar: [{ index: 2, durum: 'yeni', uyari: 'veli_adi_farkli', mevcut_veli_adi: 'Elif Y.' }],
    };
    const birlesik = sunucuSonucunuBirlestir(istemciSatirlari, deneme);
    expect(birlesik[0].uyari).toEqual({ kod: 'veli_adi_farkli', mevcutAd: 'Elif Y.' });
  });

  it('dry-run cevabında OLMAYAN satır (istemci hatalısı) AYNEN kalır', () => {
    const hatali = satirlariDogrula([satir({ cinsiyet: 'Sarı' }, 7)]);
    const deneme: ImportDenemeSonucu = {
      dry_run: true,
      yeni: 0,
      atlanan: 0,
      hatali: 0,
      kota: { limit: null, aktif: 0, kalan: null },
      cok_kampuslu: false,
      satirlar: [],
    };
    const birlesik = sunucuSonucunuBirlestir(hatali, deneme);
    expect(birlesik).toEqual(hatali);
  });
});

describe('ozetHesapla', () => {
  it('toplam/hazır/hatalı/zaten kayıtlı sayar', () => {
    const satirlar = [
      { ...tekSonuc(), durum: 'hazir' as const },
      { ...tekSonuc(), durum: 'hata' as const },
      { ...tekSonuc(), durum: 'zaten_kayitli' as const },
    ];
    expect(ozetHesapla(satirlar)).toEqual({ toplam: 3, hazir: 1, hatali: 1, zatenKayitli: 1 });
  });
});

describe('iceAktarKilidi', () => {
  it('hatalı satır varsa → hatali', () => {
    expect(iceAktarKilidi({ toplam: 2, hazir: 1, hatali: 1, zatenKayitli: 0 })).toBe('hatali');
  });
  it('hazır 0 ise → bos', () => {
    expect(iceAktarKilidi({ toplam: 1, hazir: 0, hatali: 0, zatenKayitli: 1 })).toBe('bos');
  });
  it('hatasız ve hazır satır varsa → null (kilit yok; vadeGerekli varsayılan false)', () => {
    expect(iceAktarKilidi({ toplam: 2, hazir: 2, hatali: 0, zatenKayitli: 0 })).toBeNull();
  });

  // G88-B (K3) — 3. parametre (vadeGerekli) OPSİYONEL; sıra hatali → bos →
  // aidat_vade_gerekli.
  it('vadeGerekli true, diğer iki şart temizse → aidat_vade_gerekli', () => {
    expect(iceAktarKilidi({ toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 }, 0, true)).toBe(
      'aidat_vade_gerekli',
    );
  });

  it('NEGATİF — hatali > 0 iken vadeGerekli true olsa da hatali döner (sıra korunur)', () => {
    expect(iceAktarKilidi({ toplam: 2, hazir: 1, hatali: 1, zatenKayitli: 0 }, 0, true)).toBe('hatali');
  });

  it('NEGATİF — hazır 0 iken vadeGerekli true olsa da bos döner', () => {
    expect(iceAktarKilidi({ toplam: 1, hazir: 0, hatali: 0, zatenKayitli: 1 }, 0, true)).toBe('bos');
  });
});
