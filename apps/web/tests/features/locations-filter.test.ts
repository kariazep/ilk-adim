// apps/web/tests/features/locations-filter.test.ts
// features/locations/filter.ts — G20 Faz 5A tek kaynak yardımcı testleri.
import { describe, it, expect } from 'vitest';
import {
  kampusFiltresi,
  kampusAnahtari,
  kampusKolonuGorunur,
  kampusCiktiEtiketi,
  kampusSecimiZorunlu,
  kampusVarsayilani,
} from '../../src/features/locations/filter';
import { LOCATIONS_METIN } from '../../src/features/locations/messages';
import type { LocationRow } from '../../src/features/locations/api';

function lokasyon(overrides: Partial<LocationRow> = {}): LocationRow {
  return {
    id: 'loc-1',
    organizationId: 'org-1',
    name: 'Merkez',
    code: null,
    city: null,
    district: null,
    address: null,
    phone: null,
    email: null,
    capacity: null,
    isActive: true,
    ...overrides,
  };
}

describe('kampusFiltresi', () => {
  it('"all" iken undefined döner (filtre YOK)', () => {
    expect(kampusFiltresi('all')).toBeUndefined();
  });

  it('gerçek bir kampüs id\'si iken AYNEN döner', () => {
    expect(kampusFiltresi('loc-1')).toBe('loc-1');
  });
});

describe('kampusAnahtari', () => {
  it('"all" iken "all" string\'i döner (undefined DEĞİL — query key kararlı kalır)', () => {
    expect(kampusAnahtari('all')).toBe('all');
  });

  it('gerçek bir kampüs id\'si iken AYNEN döner', () => {
    expect(kampusAnahtari('loc-1')).toBe('loc-1');
  });
});

describe('kampusKolonuGorunur', () => {
  it('tek kampüste (activeLocationId ne olursa olsun) GİZLİ', () => {
    expect(kampusKolonuGorunur([lokasyon()], 'all')).toBe(false);
    expect(kampusKolonuGorunur([lokasyon()], 'loc-1')).toBe(false);
  });

  it('2+ kampüste ama BELİRLİ bir kampüs seçiliyken GİZLİ', () => {
    expect(kampusKolonuGorunur([lokasyon({ id: 'loc-1' }), lokasyon({ id: 'loc-2' })], 'loc-1')).toBe(false);
  });

  it('2+ kampüste VE "Tüm kampüsler" seçiliyken GÖRÜNÜR', () => {
    expect(kampusKolonuGorunur([lokasyon({ id: 'loc-1' }), lokasyon({ id: 'loc-2' })], 'all')).toBe(true);
  });

  it('sıfır kampüs (teorik — veli bağlamı) GİZLİ', () => {
    expect(kampusKolonuGorunur([], 'all')).toBe(false);
  });
});

// G20 Faz 5C — Excel/print çıktı üst bilgisi. "tek kampüslü okulda satır
// EKLENMEZ" kuralı BURADA (undefined dönüşü), çağıran bileşenler (evrak-
// ozet.tsx vb.) yalnız `kampusEtiketi ? [...] : []` ile koşullu ekler.
describe('kampusCiktiEtiketi', () => {
  it('tek kampüste undefined döner (çıktıya satır EKLENMEZ)', () => {
    expect(kampusCiktiEtiketi([lokasyon()], 'all')).toBeUndefined();
    expect(kampusCiktiEtiketi([lokasyon()], 'loc-1')).toBeUndefined();
  });

  it('sıfır kampüste (teorik) undefined döner', () => {
    expect(kampusCiktiEtiketi([], 'all')).toBeUndefined();
  });

  it('2+ kampüs + "Tüm kampüsler" seçiliyken LOCATIONS_METIN.secici.tumKampusler döner (kampüs seçicisiyle AYNI kaynak)', () => {
    const locations = [lokasyon({ id: 'loc-1' }), lokasyon({ id: 'loc-2', name: 'Bahçelievler' })];
    expect(kampusCiktiEtiketi(locations, 'all')).toBe(LOCATIONS_METIN.secici.tumKampusler);
  });

  it('2+ kampüs + belirli bir kampüs seçiliyken o kampüsün ADI döner', () => {
    const locations = [lokasyon({ id: 'loc-1', name: 'Merkez' }), lokasyon({ id: 'loc-2', name: 'Bahçelievler' })];
    expect(kampusCiktiEtiketi(locations, 'loc-2')).toBe('Bahçelievler');
  });

  it('activeLocationId listede YOKSA (kuramsal, silinmiş/erişilemeyen kampüs) undefined döner', () => {
    const locations = [lokasyon({ id: 'loc-1' }), lokasyon({ id: 'loc-2' })];
    expect(kampusCiktiEtiketi(locations, 'loc-yok')).toBeUndefined();
  });
});

// G114 Koşu D (C15 / KK17) — kampüs alanı zorunluluğu: yalnız AKTİF kampüs sayısı
// iki ya da daha fazlaysa alan çizilir ve doldurulması beklenir; pasif kampüs saymaz.
describe('kampusSecimiZorunlu', () => {
  it('kampüs yoksa (teorik — veli bağlamı) zorunlu DEĞİL', () => {
    expect(kampusSecimiZorunlu([])).toBe(false);
  });

  it('tek aktif kampüste zorunlu DEĞİL', () => {
    expect(kampusSecimiZorunlu([lokasyon()])).toBe(false);
  });

  it('tek aktif + tek pasif kampüste zorunlu DEĞİL (pasif kampüs sayılmaz)', () => {
    expect(kampusSecimiZorunlu([lokasyon({ id: 'loc-1' }), lokasyon({ id: 'loc-2', isActive: false })])).toBe(false);
  });

  it('iki aktif kampüste zorunlu', () => {
    expect(kampusSecimiZorunlu([lokasyon({ id: 'loc-1' }), lokasyon({ id: 'loc-2' })])).toBe(true);
  });

  it('iki aktif + bir pasif kampüste zorunlu', () => {
    const locations = [
      lokasyon({ id: 'loc-1' }),
      lokasyon({ id: 'loc-2' }),
      lokasyon({ id: 'loc-3', isActive: false }),
    ];
    expect(kampusSecimiZorunlu(locations)).toBe(true);
  });
});

// Alanın başlangıç değeri: seçili kampüs yalnız AKTİF bir kampüsse öneri olur; "Tüm kampüsler"
// ya da listede olmayan / pasif kampüs boş döner (kullanıcı kendisi seçer).
describe('kampusVarsayilani', () => {
  const locations = [
    lokasyon({ id: 'loc-1' }),
    lokasyon({ id: 'loc-2', name: 'Bahçelievler' }),
    lokasyon({ id: 'loc-3', isActive: false }),
  ];

  it('"all" iken boş döner (önerilecek TEK bir kampüs yok)', () => {
    expect(kampusVarsayilani(locations, 'all')).toBe('');
  });

  it('seçili kampüs aktifse o kampüsün id\'si döner', () => {
    expect(kampusVarsayilani(locations, 'loc-2')).toBe('loc-2');
  });

  it('seçili kampüs pasifse boş döner', () => {
    expect(kampusVarsayilani(locations, 'loc-3')).toBe('');
  });

  it('seçili kampüs listede yoksa boş döner', () => {
    expect(kampusVarsayilani(locations, 'loc-yok')).toBe('');
  });
});
