// apps/web/tests/features/summaries-hesaplar.test.ts — G30 Faz 6: SAF hesap
// katmanının birim testleri (kart §8).
import { describe, it, expect } from 'vitest';
import {
  hesaplaKadroOzeti,
  hesaplaRaporOrani,
  hesaplaKatilimYuzdesi,
  bulIzinliOgretmenSiniflari,
  hesaplaSinifSatirlari,
  hesaplaKayitOzeti,
  hesaplaOran,
  hesaplaKvkkBekleyenCocukIds,
  hesaplaGecikenCocukIds,
  hesaplaIlgiGerektirenVeliler,
  aktifCocugaBagliVeliler,
} from '../../src/features/summaries/hesaplar';

describe('hesaplaKadroOzeti', () => {
  it('gorevde/izinli sayılarını AYNEN döner', () => {
    expect(hesaplaKadroOzeti(5, 2)).toEqual({ gorevde: 5, izinli: 2 });
  });
});

describe('hesaplaRaporOrani — payda GELEN çocuk sayısı (kart §4)', () => {
  it('gelenCocukSayisi=0 iken null döner (uydurma %0 YOK)', () => {
    expect(hesaplaRaporOrani(0, 0)).toBeNull();
  });

  it('rapor sayısı gelen sayıya eşitse %100 döner', () => {
    expect(hesaplaRaporOrani(10, 10)).toBe(100);
  });

  it('yarısı yazılmışsa %50 döner', () => {
    expect(hesaplaRaporOrani(5, 10)).toBe(50);
  });

  it('yuvarlama yapar (2/3 → %67)', () => {
    expect(hesaplaRaporOrani(2, 3)).toBe(67);
  });
});

describe('hesaplaKatilimYuzdesi', () => {
  it('kayıtlıToplam=0 iken null döner', () => {
    expect(hesaplaKatilimYuzdesi(0, 0)).toBeNull();
  });

  it('gelen/kayıtlı oranını yüzdeye çevirir', () => {
    expect(hesaplaKatilimYuzdesi(8, 10)).toBe(80);
  });
});

describe('bulIzinliOgretmenSiniflari', () => {
  const siniflar = [
    { classId: 'c1', className: 'Papatya', staffId: 's1' },
    { classId: 'c2', className: 'Menekşe', staffId: 's2' },
    { classId: 'c3', className: 'Lale', staffId: 's1' },
  ];

  it('izinli personelin (staffId) sınıflarını döner (bir öğretmen birden fazla sınıfta olabilir)', () => {
    const sonuc = bulIzinliOgretmenSiniflari(['s1'], siniflar);
    expect(sonuc.map((s) => s.classId)).toEqual(['c1', 'c3']);
  });

  it('hiç izinli yoksa boş dizi döner', () => {
    expect(bulIzinliOgretmenSiniflari([], siniflar)).toEqual([]);
  });

  it('eşleşmeyen personel kimliği boş dizi döner', () => {
    expect(bulIzinliOgretmenSiniflari(['s9'], siniflar)).toEqual([]);
  });
});

describe('hesaplaSinifSatirlari', () => {
  const siniflar = [{ classId: 'c1', className: 'Papatya', ogretmenAdi: 'Ayşe Yılmaz' }];

  it('present/late GELDİ, excused İZİNLİ, absent YOK sayılır', () => {
    const yoklama = [
      { classId: 'c1', status: 'present' as const },
      { classId: 'c1', status: 'late' as const },
      { classId: 'c1', status: 'excused' as const },
      { classId: 'c1', status: 'absent' as const },
      { classId: 'c1', status: 'absent' as const },
    ];
    const [satir] = hesaplaSinifSatirlari(siniflar, yoklama, new Set(['c1']));
    expect(satir).toMatchObject({ gelenSayisi: 2, izinliSayisi: 1, yokSayisi: 2, raporYazildiMi: true });
  });

  it('raporYazilanSinifIds içermeyen sınıf raporYazildiMi:false döner', () => {
    const [satir] = hesaplaSinifSatirlari(siniflar, [], new Set());
    expect(satir.raporYazildiMi).toBe(false);
  });

  it('başka sınıfın yoklaması karışmaz (sınıf-bazlı filtre)', () => {
    const yoklama = [{ classId: 'baska-sinif', status: 'present' as const }];
    const [satir] = hesaplaSinifSatirlari(siniflar, yoklama, new Set());
    expect(satir.gelenSayisi).toBe(0);
  });
});

describe('hesaplaKayitOzeti', () => {
  // Y4-8 F11 — davet sayısı kalktı; özet yalnız veli sayısını taşır.
  it('yalnız veli sayısını AYNEN döner (davet alanı yok)', () => {
    expect(hesaplaKayitOzeti(12)).toEqual({ veliSayisi: 12 });
  });
});

describe('hesaplaOran', () => {
  it('payda=0 iken null döner', () => {
    expect(hesaplaOran(0, 0)).toBeNull();
  });

  it('pay/payda yüzdesini yuvarlar', () => {
    expect(hesaplaOran(3, 4)).toBe(75);
  });
});

describe('hesaplaKvkkBekleyenCocukIds — children.photo_consent senkron kopyası', () => {
  it('photoConsent=false olan çocukları döner', () => {
    const sonuc = hesaplaKvkkBekleyenCocukIds([
      { id: 'ch1', photoConsent: true },
      { id: 'ch2', photoConsent: false },
      { id: 'ch3', photoConsent: false },
    ]);
    expect(sonuc).toEqual(new Set(['ch2', 'ch3']));
  });

  it('tüm çocuklar photoConsent=true ise boş küme döner', () => {
    expect(hesaplaKvkkBekleyenCocukIds([{ id: 'ch1', photoConsent: true }])).toEqual(new Set());
  });
});

describe('hesaplaGecikenCocukIds', () => {
  it('yalnız status="overdue" olan faturaların child_id\'lerini döner', () => {
    const sonuc = hesaplaGecikenCocukIds([
      { childId: 'ch1', status: 'overdue' },
      { childId: 'ch2', status: 'paid' },
      { childId: 'ch3', status: 'pending' },
    ]);
    expect(sonuc).toEqual(new Set(['ch1']));
  });
});

describe('hesaplaIlgiGerektirenVeliler (K-E2 ikili ölçüt — HERHANGİ BİRİ yeterli; Y4-5a okuma ölçütü kalktı)', () => {
  const guardians = [
    { id: 'g1', fullName: 'Veli Bir' },
    { id: 'g2', fullName: 'Veli İki' },
    { id: 'g3', fullName: 'Veli Üç' },
  ];
  const baglantilar = [
    { childId: 'ch1', guardianId: 'g1' },
    { childId: 'ch2', guardianId: 'g2' },
  ];

  it('yalnız geciken aidatı olan veli "geciken_aidat" sebebiyle listelenir', () => {
    const sonuc = hesaplaIlgiGerektirenVeliler(guardians, baglantilar, new Set(['ch1']), new Set());
    expect(sonuc).toEqual([{ guardianId: 'g1', adSoyad: 'Veli Bir', sebepler: ['geciken_aidat'] }]);
  });

  it('yalnız KVKK bekleyen veli "kvkk_bekliyor" sebebiyle listelenir', () => {
    const sonuc = hesaplaIlgiGerektirenVeliler(guardians, baglantilar, new Set(), new Set(['ch2']));
    expect(sonuc).toEqual([{ guardianId: 'g2', adSoyad: 'Veli İki', sebepler: ['kvkk_bekliyor'] }]);
  });

  it('iki ölçüt birden geçerliyse sebepler dizisinde İKİSİ de yer alır', () => {
    const sonuc = hesaplaIlgiGerektirenVeliler(guardians, baglantilar, new Set(['ch1']), new Set(['ch1']));
    expect(sonuc).toEqual([{ guardianId: 'g1', adSoyad: 'Veli Bir', sebepler: ['geciken_aidat', 'kvkk_bekliyor'] }]);
  });

  it('hiçbir ölçüt geçerli değilse hiç listelenmez', () => {
    expect(hesaplaIlgiGerektirenVeliler(guardians, baglantilar, new Set(), new Set())).toEqual([]);
  });
});

describe('aktifCocugaBagliVeliler (G58 D4/D6) — veliler location_id taşımaz, çocuk bağıyla HER ZAMAN süzülür', () => {
  const veliler = [
    { id: 'g1', fullName: 'Veli Bir' },
    { id: 'g2', fullName: 'Veli İki' },
  ];

  it('bağsız veli HER ZAMAN düşer (org geneli çağrıda bile — eski üçüncü "kampusSecili" parametresi KALKTI)', () => {
    const sonuc = aktifCocugaBagliVeliler(veliler, [{ childId: 'c1', guardianId: 'g1' }]);
    expect(sonuc).toEqual([{ id: 'g1', fullName: 'Veli Bir' }]);
  });

  it('yalnız baglantilar\'da guardianId\'si geçen veliler kalır (ikisi de bağlıysa ikisi de kalır)', () => {
    const sonuc = aktifCocugaBagliVeliler(veliler, [
      { childId: 'c1', guardianId: 'g1' },
      { childId: 'c2', guardianId: 'g2' },
    ]);
    expect(sonuc).toEqual(veliler);
  });
});
