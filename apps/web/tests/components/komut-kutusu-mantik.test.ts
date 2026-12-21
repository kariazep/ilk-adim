// apps/web/tests/components/komut-kutusu-mantik.test.ts — G73-A/1, G84-A/3'te
// genişletildi (plan docs/superpowers/plans/2026-09-22-g84-komut-kutusu-
// genisletme.md §0 K1/K2/K3), G86-A'da (görev kartı G86-A/Sonnet-B) beş veri
// bölümünün girdi tipleri RPC satır şekillerine (`@shared/komut-arama`,
// snake_case) çevrildi. SAF mantık modülünün (React içermez) birim
// testleri: `sayfalariSuz` (Türkçe-duyarsız filtre), `bolumleriBirlestir`
// (bölüm tavanı/sırası/hedef biçimleri/alt etiketler — sekiz bölüm),
// `sonrakiIndex` (sarmalı roving index) ve G113 T7'den beri `sayfaKaynagi` /
// `ayarSayfaOgeleri` ("Sayfalar" bölümünün kaynağı).
import { describe, it, expect } from 'vitest';
import { LayoutDashboard } from 'lucide-react';
import {
  sayfalariSuz,
  sayfaKaynagi,
  ayarSayfaOgeleri,
  bolumleriBirlestir,
  sonrakiIndex,
  BOLUM_TAVANI,
  EN_KISA_SORGU,
  type KomutSatiri,
} from '../../src/components/layout/komut-kutusu-mantik';
import { navAgaciSec } from '../../src/components/layout/nav-aktiflik';
import type { NavItem } from '../../src/components/layout/nav-items';
import {
  KOMUT_ARAMA_TAVAN,
  KOMUT_ARAMA_EN_KISA,
  type KomutAramaOgrenci,
  type KomutAramaVeli,
  type KomutAramaPersonel,
  type KomutAramaSinif,
  type KomutAramaDuyuru,
} from '@shared/komut-arama';
import type { HizliEylem } from '../../src/components/layout/hizli-eylemler-katalog';
import { CHILDREN_METIN } from '../../src/features/children/messages';
import { personelRolEtiket } from '../../src/features/staff-members/messages';
import { formatDuyuruTarihi } from '../../src/features/announcements/messages';
import { LAYOUT_METIN, NAV_METIN } from '../../src/components/layout/messages';

function navItem(overrides: Partial<NavItem> = {}): NavItem {
  return { label: 'Genel Durum', to: '/', icon: LayoutDashboard, ...overrides };
}

// G86-A — RPC satır fikstürleri (snake_case, `@shared/komut-arama`) —
// eskiden ChildRow/GuardianRow/StaffMemberRow (camelCase, ekran şekli)
// üretiyordu.
function childRow(overrides: Partial<KomutAramaOgrenci> = {}): KomutAramaOgrenci {
  return { id: 'c1', first_name: 'Ayşe', last_name: 'Yılmaz', status: 'active', ...overrides };
}

function guardianRow(overrides: Partial<KomutAramaVeli> = {}): KomutAramaVeli {
  return { id: 'g1', full_name: 'Elif Demir', cocuk_sayisi: 0, ...overrides };
}

function staffRow(overrides: Partial<KomutAramaPersonel> = {}): KomutAramaPersonel {
  return { id: 's1', name: 'Zeynep Kaya', role: 'ogretmen', ...overrides };
}

// G84-A/3 — sınıf/duyuru/hızlı eylem/son kullanılan fabrikaları.
function classSummary(overrides: Partial<KomutAramaSinif> = {}): KomutAramaSinif {
  return { id: 'k1', name: 'Kelebekler', age_group: '4 Yaş', academic_year: '2026-2027', ...overrides };
}

function announcementRow(overrides: Partial<KomutAramaDuyuru> = {}): KomutAramaDuyuru {
  return { id: 'd1', title: 'Veli Toplantısı', published_at: '2026-09-20T10:00:00.000Z', ...overrides };
}

function hizliEylem(overrides: Partial<HizliEylem> = {}): HizliEylem {
  return { etiket: 'Öğrenci Ekle', to: '/children/new', Ikon: LayoutDashboard, ...overrides };
}

function sonKullanilanSatiri(overrides: Partial<KomutSatiri> = {}): KomutSatiri {
  return { id: 'g1', bolum: 'veli', etiket: 'Elif Demir', hedef: '/guardians?veli=g1', ...overrides };
}

describe('sayfalariSuz', () => {
  it('boş sorguda TÜM öğeleri döndürür', () => {
    const ogeler = [navItem({ label: 'Genel Durum' }), navItem({ label: 'İzinler', to: '/leave' })];
    expect(sayfalariSuz(ogeler, '')).toEqual(ogeler);
  });

  it('yalnız-boşluk sorguda da TÜM öğeleri döndürür', () => {
    const ogeler = [navItem({ label: 'Genel Durum' })];
    expect(sayfalariSuz(ogeler, '   ')).toEqual(ogeler);
  });

  it("Türkçe duyarsızlık: 'İzinler' sorgu 'izin' ile eşleşir", () => {
    const ogeler = [navItem({ label: 'İzinler', to: '/leave' }), navItem({ label: 'Ayarlar', to: '/settings' })];
    const sonuc = sayfalariSuz(ogeler, 'izin');
    expect(sonuc.map((o) => o.label)).toEqual(['İzinler']);
  });

  it('eşleşmeyen sorguda boş dizi döner', () => {
    const ogeler = [navItem({ label: 'Genel Durum' })];
    expect(sayfalariSuz(ogeler, 'zzz')).toEqual([]);
  });
});

describe('bolumleriBirlestir', () => {
  it('VERİ bölümleri (öğrenci/veli/personel) en çok BOLUM_TAVANI (5) satır taşır', () => {
    const ogrenciler = Array.from({ length: 6 }, (_, i) => childRow({ id: `c${i}`, first_name: `Çocuk${i}` }));
    const sonuc = bolumleriBirlestir({ sayfalar: [], ogrenciler, veliler: [], personel: [] });
    expect(sonuc).toHaveLength(BOLUM_TAVANI);
    expect(sonuc.every((s) => s.bolum === 'ogrenci')).toBe(true);
  });

  // G73-D1 (V-4, spec K2): sayfa bölümü BOLUM_TAVANI ile KESİLMEZ (TAM
  // liste), veri bölümleri (burada öğrenci) AYNEN 5 ile kesilmeye devam eder.
  it('sayfa bölümü kesilmez (TAM liste); öğrenci bölümü 5 ile kesilir', () => {
    const sayfalar = Array.from({ length: 12 }, (_, i) => navItem({ label: `Sayfa${i}`, to: `/x${i + 1}` }));
    const ogrenciler = Array.from({ length: 6 }, (_, i) => childRow({ id: `c${i}`, first_name: `Çocuk${i}` }));
    const sonuc = bolumleriBirlestir({ sayfalar, ogrenciler, veliler: [], personel: [] });
    expect(sonuc.filter((s) => s.bolum === 'sayfa')).toHaveLength(12);
    expect(sonuc.filter((s) => s.bolum === 'ogrenci')).toHaveLength(BOLUM_TAVANI);
  });

  it('bölüm sırası: sayfa → öğrenci → veli → personel', () => {
    const sonuc = bolumleriBirlestir({
      sayfalar: [navItem()],
      ogrenciler: [childRow()],
      veliler: [guardianRow()],
      personel: [staffRow()],
    });
    expect(sonuc.map((s) => s.bolum)).toEqual(['sayfa', 'ogrenci', 'veli', 'personel']);
  });

  it('id biçimleri: sayfa:<to> / ogrenci:<id> / veli:<id> / personel:<id>', () => {
    const sonuc = bolumleriBirlestir({
      sayfalar: [navItem({ to: '/leave' })],
      ogrenciler: [childRow({ id: 'c1' })],
      veliler: [guardianRow({ id: 'g1' })],
      personel: [staffRow({ id: 's1' })],
    });
    expect(sonuc.map((s) => s.id)).toEqual(['sayfa:/leave', 'ogrenci:c1', 'veli:g1', 'personel:s1']);
  });

  it('hedef biçimleri: <to> / /children/<id> / /guardians?veli=<id> / /staff?personel=<id>', () => {
    const sonuc = bolumleriBirlestir({
      sayfalar: [navItem({ to: '/leave' })],
      ogrenciler: [childRow({ id: 'c1' })],
      veliler: [guardianRow({ id: 'g1' })],
      personel: [staffRow({ id: 's1' })],
    });
    expect(sonuc.map((s) => s.hedef)).toEqual(['/leave', '/children/c1', '/guardians?veli=g1', '/staff?personel=s1']);
  });

  it('alt etiketler: öğrenci durum, veli çocuk sayısı, personel rol; sayfa satırında YOK', () => {
    const sonuc = bolumleriBirlestir({
      sayfalar: [navItem()],
      ogrenciler: [childRow({ status: 'on_leave' })],
      veliler: [guardianRow({ cocuk_sayisi: 1 })],
      personel: [staffRow({ role: 'asci' })],
    });
    const [sayfa, ogrenci, veli, personel] = sonuc;
    expect(sayfa?.altEtiket).toBeUndefined();
    expect(ogrenci?.altEtiket).toBe(CHILDREN_METIN.durum.on_leave);
    expect(veli?.altEtiket).toBe(LAYOUT_METIN.arama.cocukSayisi(1));
    expect(personel?.altEtiket).toBe(personelRolEtiket('asci'));
  });
});

describe('sonrakiIndex', () => {
  it('(0, 3, -1) = 2 (geriye sarmalı)', () => {
    expect(sonrakiIndex(0, 3, -1)).toBe(2);
  });

  it('(2, 3, 1) = 0 (ileriye sarmalı)', () => {
    expect(sonrakiIndex(2, 3, 1)).toBe(0);
  });

  it('(1, 3, 1) = 2', () => {
    expect(sonrakiIndex(1, 3, 1)).toBe(2);
  });

  it('(0, 0, 1) = 0 (boş listede her zaman 0)', () => {
    expect(sonrakiIndex(0, 0, 1)).toBe(0);
  });
});

// G84-A/3 — plan §0 K1/K2/K3: sekiz bölüm, sınıf/duyuru satırları, son
// kullanılan satırın `son:` öneki, sınıf/duyuru tavanı.
describe('bolumleriBirlestir — G84 genişlemesi', () => {
  it('sekiz bölüm K1 sırasıyla döner: son → eylem → sayfa → ogrenci → veli → personel → sinif → duyuru', () => {
    const sonuc = bolumleriBirlestir({
      sayfalar: [navItem()],
      ogrenciler: [childRow()],
      veliler: [guardianRow()],
      personel: [staffRow()],
      sonKullanilanlar: [sonKullanilanSatiri()],
      eylemler: [hizliEylem()],
      siniflar: [classSummary()],
      duyurular: [announcementRow()],
    });
    expect(sonuc.map((s) => s.bolum)).toEqual([
      'son',
      'eylem',
      'sayfa',
      'ogrenci',
      'veli',
      'personel',
      'sinif',
      'duyuru',
    ]);
  });

  it('sınıf satırı: etiket = name, altEtiket = arama.sinifAlt(age_group, academic_year), hedef = /classes/<id>', () => {
    const sonuc = bolumleriBirlestir({
      sayfalar: [],
      ogrenciler: [],
      veliler: [],
      personel: [],
      siniflar: [classSummary({ id: 'k9', name: 'Kelebekler', age_group: '4 Yaş', academic_year: '2026-2027' })],
    });
    const [sinif] = sonuc;
    expect(sinif).toMatchObject({
      id: 'sinif:k9',
      bolum: 'sinif',
      etiket: 'Kelebekler',
      altEtiket: LAYOUT_METIN.arama.sinifAlt('4 Yaş', '2026-2027'),
      hedef: '/classes/k9',
    });
  });

  it('duyuru satırı: etiket = title, altEtiket = arama.duyuruAlt(formatDuyuruTarihi), hedef = /announcements?duyuru=<id>', () => {
    const sonuc = bolumleriBirlestir({
      sayfalar: [],
      ogrenciler: [],
      veliler: [],
      personel: [],
      duyurular: [announcementRow({ id: 'd9', title: 'Veli Toplantısı', published_at: '2026-09-20T10:00:00.000Z' })],
    });
    const [duyuru] = sonuc;
    expect(duyuru).toMatchObject({
      id: 'duyuru:d9',
      bolum: 'duyuru',
      etiket: 'Veli Toplantısı',
      altEtiket: LAYOUT_METIN.arama.duyuruAlt(formatDuyuruTarihi('2026-09-20T10:00:00.000Z')),
      hedef: '/announcements?duyuru=d9',
    });
  });

  // G86-A — `published_at` RPC şemasında nullable; `formatDuyuruTarihi`
  // null KABUL ETMEZ, bu yüzden yayın tarihi yoksa altEtiket `undefined`dır
  // (uygulama ÇÖKMEZ).
  it('duyuru satırı: published_at null iken altEtiket undefined döner', () => {
    const sonuc = bolumleriBirlestir({
      sayfalar: [],
      ogrenciler: [],
      veliler: [],
      personel: [],
      duyurular: [announcementRow({ id: 'd10', title: 'Taslak', published_at: null })],
    });
    const [duyuru] = sonuc;
    expect(duyuru?.altEtiket).toBeUndefined();
  });

  it("son kullanılan satırın id'si 'son:' önekli ve bölümü 'son'dur (özgün bölümü ne olursa olsun)", () => {
    const sonuc = bolumleriBirlestir({
      sayfalar: [],
      ogrenciler: [],
      veliler: [],
      personel: [],
      sonKullanilanlar: [sonKullanilanSatiri({ id: 'g1', bolum: 'veli' })],
    });
    const [son] = sonuc;
    expect(son?.id).toBe('son:g1');
    expect(son?.bolum).toBe('son');
  });

  it('sınıf/duyuru bölümleri BOLUM_TAVANI (5) ile kesilir; eylem/sayfa bölümleri KESİLMEZ', () => {
    const altiSinif = Array.from({ length: 6 }, (_, i) => classSummary({ id: `k${i}`, name: `Sınıf${i}` }));
    const altiDuyuru = Array.from({ length: 6 }, (_, i) => announcementRow({ id: `d${i}`, title: `Duyuru${i}` }));
    const dortEylem = [hizliEylem(), hizliEylem({ to: '/announcements/new', etiket: 'Duyuru Ekle' })];
    const onIkiSayfa = Array.from({ length: 12 }, (_, i) => navItem({ label: `Sayfa${i}`, to: `/x${i + 1}` }));
    const sonuc = bolumleriBirlestir({
      sayfalar: onIkiSayfa,
      ogrenciler: [],
      veliler: [],
      personel: [],
      eylemler: dortEylem,
      siniflar: altiSinif,
      duyurular: altiDuyuru,
    });
    expect(sonuc.filter((s) => s.bolum === 'sinif')).toHaveLength(BOLUM_TAVANI);
    expect(sonuc.filter((s) => s.bolum === 'duyuru')).toHaveLength(BOLUM_TAVANI);
    expect(sonuc.filter((s) => s.bolum === 'eylem')).toHaveLength(dortEylem.length);
    expect(sonuc.filter((s) => s.bolum === 'sayfa')).toHaveLength(12);
  });
});

// G86-A (görev kartı adım 5/7) — `komut-kutusu-mantik.ts`in yerinde tuttuğu
// `BOLUM_TAVANI`/`EN_KISA_SORGU` sabitlerinin `@shared/komut-arama`'nın
// `KOMUT_ARAMA_TAVAN`/`KOMUT_ARAMA_EN_KISA` DEĞERLERİYLE AYNI kaldığının
// kanıtı (`komut-kutusu-mantik.ts` bu modülden DEĞER ithal EDEMEZ — e2e
// zod-zinciri bekçisi — bu yüzden eşitlik burada, ayrı bir test dosyasında
// sınanır).
describe('BOLUM_TAVANI/EN_KISA_SORGU — @shared/komut-arama ile eşitlik', () => {
  it('BOLUM_TAVANI === KOMUT_ARAMA_TAVAN (5)', () => {
    expect(BOLUM_TAVANI).toBe(KOMUT_ARAMA_TAVAN);
    expect(BOLUM_TAVANI).toBe(5);
  });

  it('EN_KISA_SORGU === KOMUT_ARAMA_EN_KISA (2)', () => {
    expect(EN_KISA_SORGU).toBe(KOMUT_ARAMA_EN_KISA);
    expect(EN_KISA_SORGU).toBe(2);
  });
});

// G113 Dalga 1 · T7 — "Sayfalar" bölümünün kaynağı: menü öğeleri + sekme kataloğu hedefleri + ayar sayfaları,
// `to`ya göre tekilleştirilmiş (menü öğesi öncelikli). Gerçek menü ağacı (Y5-5: rol ve izin sorulmaz).
describe('sayfaKaynagi / ayarSayfaOgeleri (G113 T7)', () => {
  const kaynak = (kampusSayisi = 2): NavItem[] => sayfaKaynagi(navAgaciSec(), kampusSayisi);

  it('sekme hedefleri Sayfalar\'da (Aidatlar · Planlar)', () => {
    const etiketler = kaynak().map((oge) => oge.label);
    expect(etiketler).toContain('Aidatlar · Planlar');
    expect(etiketler).toContain('Kayıt ve Kura · Sonuçlar');
    expect(etiketler).toContain(`${NAV_METIN.oge.ayarlar} · Okul Bilgileri`);
  });

  it('aynı to iki kez listelenmez (menü öğesi kalır, Aidatlar · Faturalar atlanır)', () => {
    const owner = kaynak();
    const yollar = owner.map((oge) => oge.to);
    expect(new Set(yollar).size).toBe(yollar.length);
    expect(owner.find((oge) => oge.to === '/fees')?.label).toBe('Aidatlar');

    const etiketler = owner.map((oge) => oge.label);
    for (const atlanan of [
      'Aidatlar · Faturalar',
      'Yoklama · Bugün',
      'Personel · Personel',
      'Kayıt ve Kura · Başvurular',
      'Raporlar · Analitik',
    ]) {
      expect(etiketler).not.toContain(atlanan);
    }
    // Y4-9b — öğretmenin /leave'e açılan Personel öğesi (İzinler sekmesinin atlandığı ölçüm) ağacıyla kalktı.
  });

  // Y4-8 (F11) — veli özetinin yeni adı "Veli ve aidat takibi" de eşleşir: 3 → 4.
  it('sayfalariSuz(kaynak, aidat) tam 4: Aidatlar, Aidatlar · Planlar, Aidatlar · Hatırlatmalar, Raporlar · Veli ve aidat takibi', () => {
    expect(sayfalariSuz(kaynak(), 'aidat').map((oge) => oge.label)).toEqual([
      'Aidatlar',
      'Aidatlar · Planlar',
      'Aidatlar · Hatırlatmalar',
      `${NAV_METIN.oge.raporlar} · ${NAV_METIN.sekme.veliOzeti}`,
    ]);
  });

  // Y3-2b: Destek sayfası söküldü, ayar sayfası sayısı 11 → 10 (owner/admin hepsini görür).
  // Y3-3: Ön Kayıt sayfası söküldü, 10 → 9.
  // Y4-9c (2026-11-29): Hesaplar ve Davetler sayfası kalktı, iki kampüste 9 → 8, tek kampüste 8 → 7.
  // Y5-5 — izin sorulmaz: iki kampüste bütün ayar sayfaları (8) listelenir.
  // Y8-3 (G16): Okul › Yedekleme eklendi — 8 → 9 (tek kampüste 7 → 8).
  // Y8-5: Okul › Güncelleme eklendi — 9 → 10 (tek kampüste 8 → 9).
  it('ayarSayfaOgeleri: iki kampüste 10 ayar sayfası, Ayarlar · Profilim, Ayarlar · Yedekleme ve Ayarlar · Güncelleme dahil', () => {
    expect(ayarSayfaOgeleri(2)).toHaveLength(10);
    const etiketler = ayarSayfaOgeleri(2).map((oge) => oge.label);
    expect(etiketler).toContain(`${NAV_METIN.oge.ayarlar} · Profilim`);
    expect(etiketler).toContain(`${NAV_METIN.oge.ayarlar} · Yedekleme`);
    expect(etiketler).toContain(`${NAV_METIN.oge.ayarlar} · Güncelleme`);
  });

  // Y4-8 (F10) — "Kampüsler" yalnız kampüs sayısı 1'den büyükken listelenir.
  it('ayarSayfaOgeleri(kurucu, 1) 9 öğe ve Kampüsler yok; (kurucu, 2) 10 öğe ve Kampüsler var; sayfaKaynagi da aynı', () => {
    const kampusEtiketi = `${NAV_METIN.oge.ayarlar} · Kampüsler`;
    const tek = ayarSayfaOgeleri(1);
    expect(tek).toHaveLength(9);
    expect(tek.map((oge) => oge.label)).not.toContain(kampusEtiketi);
    const iki = ayarSayfaOgeleri(2);
    expect(iki).toHaveLength(10);
    expect(iki.map((oge) => oge.label)).toContain(kampusEtiketi);
    expect(kaynak(1).some((oge) => oge.to === '/settings/okul/kampusler')).toBe(false);
    expect(kaynak(2).some((oge) => oge.to === '/settings/okul/kampusler')).toBe(true);
  });
});
