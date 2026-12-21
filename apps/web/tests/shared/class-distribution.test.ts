import { describe, expect, it } from 'vitest';
import {
  aileBirimleri,
  dagitimOner,
  referansTarihi,
  seedUret,
  sonucHash,
  tasimaUygunMu,
  taslaklariKarsilastir,
  yasHesapla,
  yasKovasi,
  type DagitimCocuk,
  type DagitimGirdisi,
  type DagitimKurallar,
  type DagitimSinif,
} from '@shared/class-distribution';

// G66 Dalga B — `packages/shared/src/class-distribution.ts` saf, tohumlu
// dağıtım öneri modülünün birim testi. Senaryolar spec docs/superpowers/
// specs/2026-09-17-g66-sube-dagitimi-design.md §2/§5 + plan "Dalga B"
// Testler maddesiyle AYNI kapsamı ölçer. Tohumlu tie-break testleri
// (SEED_A/SEED_B) `lotteryShuffle`ın GERÇEK, bağımsız çıktısına dayanır —
// `packages/shared/src/lottery-shuffle.ts`in AYNI algoritmasıyla (Node
// `crypto.subtle`) ayrı bir betikte ÖNCEDEN üretildi (kalıp:
// lottery-shuffle.test.ts'in sabit vektörleri), buraya literal olarak
// kopyalanmadı — doğrudan `lotteryShuffle(['c1','c2','c3'], SEED_HEX)`
// çağrısının bilinen çıktısına göre kuruldu (yorum satırında iz bırakılır).

const REF = referansTarihi('2026-2027'); // '2026-09-01'

const KURALLAR_KAPALI: DagitimKurallar = { cinsiyet: false, yas: false, kardes: false, ozelEgitimTavan: null };

function cocuk(over: Partial<DagitimCocuk> & { childId: string }): DagitimCocuk {
  return {
    ad: 'Ad',
    soyad: 'Soyad',
    dogumTarihi: '2021-06-15',
    cinsiyet: 'unspecified',
    classId: null,
    ozelEgitim: false,
    aileAnahtari: null,
    ...over,
  };
}

function sinif(over: Partial<DagitimSinif> & { classId: string }): DagitimSinif {
  return {
    ad: 'Sınıf',
    kapasite: null,
    yasGrubu: null,
    mevcut: 0,
    academicYear: '2026-2027',
    locationId: 'loc-1',
    shift: null,
    ...over,
  };
}

function girdi(over: Partial<DagitimGirdisi>): DagitimGirdisi {
  return {
    mod: 'sinifsizlar',
    siniflar: [],
    cocuklar: [],
    kurallar: KURALLAR_KAPALI,
    referansTarihi: REF,
    seedHex: '11'.repeat(32),
    ...over,
  };
}

describe('@shared/class-distribution — dagitimOner determinizm + tohum', () => {
  it('aynı girdi + aynı tohum iki ayrı çağrıda BİREBİR aynı sonucu üretir', async () => {
    const g = girdi({
      mod: 'sinifsizlar',
      siniflar: [sinif({ classId: 'c1', kapasite: 5 }), sinif({ classId: 'c2', kapasite: 5 })],
      cocuklar: [
        cocuk({ childId: 'ch1', cinsiyet: 'female' }),
        cocuk({ childId: 'ch2', cinsiyet: 'male' }),
        cocuk({ childId: 'ch3', cinsiyet: 'female', aileAnahtari: 'fam1' }),
        cocuk({ childId: 'ch4', cinsiyet: 'male', aileAnahtari: 'fam1' }),
      ],
      kurallar: { ...KURALLAR_KAPALI, kardes: true, cinsiyet: true },
      seedHex: 'ab'.repeat(32),
    });
    const s1 = await dagitimOner(g);
    const s2 = await dagitimOner(g);
    expect(s1).toEqual(s2);
  });

  it('farklı tohum eşit-skor durumunda FARKLI sınıf sırası seçer (lotteryShuffle GERÇEK çıktısı)', async () => {
    // lotteryShuffle(['c1','c2','c3'], '11'×32) → ['c2','c1','c3'] (kazanan c2)
    // lotteryShuffle(['c1','c2','c3'], '22'×32) → ['c1','c2','c3'] (kazanan c1)
    // — üç sınıf da kapasite null, kural kapalı, tek çocuk: skor daima 0,
    // seçim SALT tohumlu sınıf sırasına göre yapılır.
    const base = girdi({
      mod: 'sinifsizlar',
      siniflar: [sinif({ classId: 'c1' }), sinif({ classId: 'c2' }), sinif({ classId: 'c3' })],
      cocuklar: [cocuk({ childId: 'tek' })],
    });
    const sonucA = await dagitimOner({ ...base, seedHex: '11'.repeat(32) });
    const sonucB = await dagitimOner({ ...base, seedHex: '22'.repeat(32) });
    expect(sonucA.yerlesen).toEqual([{ childId: 'tek', classId: 'c2' }]);
    expect(sonucB.yerlesen).toEqual([{ childId: 'tek', classId: 'c1' }]);
    expect(sonucA).not.toEqual(sonucB);
  });
});

describe('@shared/class-distribution — tasimaUygunMu (3 dal)', () => {
  const hedef = sinif({ classId: 'hedef', kapasite: 2, yasGrubu: '3-4 yaş' });

  it('çocuk zaten hedef sınıftaysa (hareket yok) → null', () => {
    const c = cocuk({ childId: 'x', classId: 'hedef', dogumTarihi: '2010-01-01' }); // yaşı aralık dışı olsa BİLE
    expect(tasimaUygunMu(c, hedef, 5, REF)).toBeNull();
  });

  it('kapasite dolu → "kapasite" (yaş uygun olsa bile önce kapasite denetlenir)', () => {
    const c = cocuk({ childId: 'x', classId: 'baska', dogumTarihi: '2023-01-01' }); // 3 yaş, aralıkta
    expect(tasimaUygunMu(c, hedef, 2, REF)).toBe('kapasite'); // hedefSayi+1=3 > kapasite=2
  });

  it('kapasite uygun ama yaş aralık dışı → "yas_grubu"', () => {
    const c = cocuk({ childId: 'x', classId: 'baska', dogumTarihi: '2010-01-01' }); // ~16 yaş
    expect(tasimaUygunMu(c, hedef, 1, REF)).toBe('yas_grubu');
  });

  it('kapasite VE yaş uygun → null', () => {
    const c = cocuk({ childId: 'x', classId: 'baska', dogumTarihi: '2023-01-01' }); // 3 yaş, aralıkta
    expect(tasimaUygunMu(c, hedef, 1, REF)).toBeNull();
  });
});

describe('@shared/class-distribution — dagitimOner sert kısıtlar', () => {
  it('kapasite dolu → yerlesemeyen sebep "kapasite"', async () => {
    const g = girdi({
      mod: 'sinifsizlar',
      siniflar: [sinif({ classId: 'c1', kapasite: 1 })],
      cocuklar: [
        cocuk({ childId: 'sabit', classId: 'c1' }), // sınıf zaten dolu (1/1)
        cocuk({ childId: 'yeni', classId: null }),
      ],
    });
    const sonuc = await dagitimOner(g);
    expect(sonuc.yerlesen).toEqual([]);
    expect(sonuc.yerlesemeyen).toEqual([{ childId: 'yeni', sebep: 'kapasite' }]);
    expect(sonuc.sinifOzet.c1.sayi).toBe(1);
  });

  it('yaş grubu dışı → yerlesemeyen sebep "yas_grubu" (kapasite serbestken)', async () => {
    const g = girdi({
      mod: 'sinifsizlar',
      siniflar: [sinif({ classId: 'c1', kapasite: null, yasGrubu: '3-4 yaş' })],
      cocuklar: [cocuk({ childId: 'buyuk', classId: null, dogumTarihi: '2018-01-01' })], // ~8 yaş
    });
    const sonuc = await dagitimOner(g);
    expect(sonuc.yerlesemeyen).toEqual([{ childId: 'buyuk', sebep: 'yas_grubu' }]);
  });

  it('kardeşler (kardes açık) HER ZAMAN aynı sınıfa yerleşir', async () => {
    const g = girdi({
      mod: 'sinifsizlar',
      siniflar: [sinif({ classId: 'c1', kapasite: 5 }), sinif({ classId: 'c2', kapasite: 5 })],
      cocuklar: [
        cocuk({ childId: 'kardes1', aileAnahtari: 'fam1' }),
        cocuk({ childId: 'kardes2', aileAnahtari: 'fam1' }),
      ],
      kurallar: { ...KURALLAR_KAPALI, kardes: true },
    });
    const sonuc = await dagitimOner(g);
    expect(sonuc.yerlesemeyen).toEqual([]);
    const k1 = sonuc.yerlesen.find((y) => y.childId === 'kardes1');
    const k2 = sonuc.yerlesen.find((y) => y.childId === 'kardes2');
    expect(k1?.classId).toBe(k2?.classId);
  });

  it('kardeş birimi hiçbir sınıfa (tekil olarak da) sığmıyorsa → HER İKİ üye de sebep "kardes"', async () => {
    // Tek sınıf, kapasite serbest ama yaş aralığı "3-4 yaş" — kardeş2 (~10
    // yaş) bu sınıfa TEKİL olarak da giremez, bu yüzden birim BÜTÜN olarak
    // "kardes" sebebiyle reddedilir (kısmi yerleştirme YAPILMAZ).
    const g = girdi({
      mod: 'sinifsizlar',
      siniflar: [sinif({ classId: 'c1', kapasite: null, yasGrubu: '3-4 yaş' })],
      cocuklar: [
        cocuk({ childId: 'kardes1', aileAnahtari: 'fam1', dogumTarihi: '2023-06-01' }), // 3 yaş
        cocuk({ childId: 'kardes2', aileAnahtari: 'fam1', dogumTarihi: '2016-06-01' }), // 10 yaş
      ],
      kurallar: { ...KURALLAR_KAPALI, kardes: true },
    });
    const sonuc = await dagitimOner(g);
    expect(sonuc.yerlesen).toEqual([]);
    expect(sonuc.yerlesemeyen).toHaveLength(2);
    expect(sonuc.yerlesemeyen).toContainEqual({ childId: 'kardes1', sebep: 'kardes' });
    expect(sonuc.yerlesemeyen).toContainEqual({ childId: 'kardes2', sebep: 'kardes' });
  });
});

describe('@shared/class-distribution — skor dengesi (cinsiyet / yaş / özel eğitim)', () => {
  it('10 kız + 10 erkek, 2 sınıf (kapasite 10), cinsiyet dengesi açık → her sınıf 5 kız + 5 erkek', async () => {
    const cocuklar: DagitimCocuk[] = [];
    for (let i = 0; i < 10; i += 1) {
      cocuklar.push(cocuk({ childId: `kiz${i}`, cinsiyet: 'female' }));
      cocuklar.push(cocuk({ childId: `erkek${i}`, cinsiyet: 'male' }));
    }
    const g = girdi({
      mod: 'sinifsizlar',
      siniflar: [sinif({ classId: 'c1', kapasite: 10 }), sinif({ classId: 'c2', kapasite: 10 })],
      cocuklar,
      kurallar: { ...KURALLAR_KAPALI, cinsiyet: true },
      seedHex: '22'.repeat(32),
    });
    const sonuc = await dagitimOner(g);
    expect(sonuc.yerlesemeyen).toEqual([]);
    expect(sonuc.sinifOzet.c1.sayi).toBe(10);
    expect(sonuc.sinifOzet.c2.sayi).toBe(10);
    expect(sonuc.sinifOzet.c1.kiz).toBe(5);
    expect(sonuc.sinifOzet.c1.erkek).toBe(5);
    expect(sonuc.sinifOzet.c2.kiz).toBe(5);
    expect(sonuc.sinifOzet.c2.erkek).toBe(5);
  });

  it('kova (yaş) dengesi: iki yaş kovası 2 sınıfa eşit dağılır', async () => {
    // Kapasite 2/2 (toplam 4 çocuk = tam kapasite) — sert kapasite kısıtı
    // İKİ sınıfa da tam olarak 2 çocuk zorlar; kova skoru (ağırlık 500) bu
    // ikişerlik grupların İÇİNDEKİ kova bileşimini dengeler (1 × 3 yaş +
    // 1 × 4 yaş her sınıfta — genel pay 0.5/0.5 ile TAM örtüşen tek bileşim).
    const g = girdi({
      mod: 'sinifsizlar',
      siniflar: [sinif({ classId: 'c1', kapasite: 2 }), sinif({ classId: 'c2', kapasite: 2 })],
      cocuklar: [
        cocuk({ childId: 'u1', dogumTarihi: '2023-06-01' }), // 3 yaş
        cocuk({ childId: 'u2', dogumTarihi: '2023-07-01' }), // 3 yaş
        cocuk({ childId: 'u3', dogumTarihi: '2022-06-01' }), // 4 yaş
        cocuk({ childId: 'u4', dogumTarihi: '2022-07-01' }), // 4 yaş
      ],
      kurallar: { ...KURALLAR_KAPALI, yas: true },
    });
    const sonuc = await dagitimOner(g);
    expect(sonuc.yerlesemeyen).toEqual([]);
    const c1 = sonuc.sinifOzet.c1.kovalar;
    const c2 = sonuc.sinifOzet.c2.kovalar;
    expect((c1['3 yaş'] ?? 0) + (c2['3 yaş'] ?? 0)).toBe(2);
    expect((c1['4 yaş'] ?? 0) + (c2['4 yaş'] ?? 0)).toBe(2);
    // genel pay her kovada 0.5 — dengeli dağılımda HER sınıf her kovadan 1 alır.
    expect(c1['3 yaş'] ?? 0).toBe(1);
    expect(c1['4 yaş'] ?? 0).toBe(1);
    expect(c2['3 yaş'] ?? 0).toBe(1);
    expect(c2['4 yaş'] ?? 0).toBe(1);
  });

  it('özel eğitim tavanı=1: 2 özel eğitim çocuğu 2 sınıfa AYRI yerleşir', async () => {
    const g = girdi({
      mod: 'sinifsizlar',
      siniflar: [sinif({ classId: 'c1' }), sinif({ classId: 'c2' })],
      cocuklar: [
        cocuk({ childId: 'se1', ozelEgitim: true }),
        cocuk({ childId: 'se2', ozelEgitim: true }),
      ],
      kurallar: { ...KURALLAR_KAPALI, ozelEgitimTavan: 1 },
    });
    const sonuc = await dagitimOner(g);
    expect(sonuc.yerlesemeyen).toEqual([]);
    const s1 = sonuc.yerlesen.find((y) => y.childId === 'se1');
    const s2 = sonuc.yerlesen.find((y) => y.childId === 'se2');
    expect(s1?.classId).not.toBe(s2?.classId);
    expect(sonuc.sinifOzet.c1.ozelEgitim).toBe(1);
    expect(sonuc.sinifOzet.c2.ozelEgitim).toBe(1);
  });
});

describe('@shared/class-distribution — iki mod', () => {
  it('mod "yeniden_dengele": seçili OLMAYAN sınıfa hiç dokunmaz, seçili sınıfların çocukları havuza girer', async () => {
    const g = girdi({
      mod: 'yeniden_dengele',
      siniflar: [sinif({ classId: 'c1', kapasite: 2 }), sinif({ classId: 'c2', kapasite: 2 })], // c3 SEÇİLİ DEĞİL
      cocuklar: [
        cocuk({ childId: 'a', classId: 'c1' }),
        cocuk({ childId: 'b', classId: 'c1' }),
        cocuk({ childId: 'c', classId: 'c2' }),
        cocuk({ childId: 'disarida', classId: 'c3' }), // seçili olmayan sınıfın çocuğu
      ],
    });
    const sonuc = await dagitimOner(g);
    // c3 hiç ele alınmaz: sinifOzet'te yok, yerlesen'de yok.
    expect(Object.keys(sonuc.sinifOzet).sort()).toEqual(['c1', 'c2']);
    expect(sonuc.yerlesen.some((y) => y.childId === 'disarida')).toBe(false);
    // seçili sınıfların (c1+c2) TÜM çocukları havuza girip yeniden yerleşir.
    const yerlesenIds = sonuc.yerlesen.map((y) => y.childId).sort();
    expect(yerlesenIds).toEqual(['a', 'b', 'c']);
    expect(sonuc.sinifOzet.c1.sayi + sonuc.sinifOzet.c2.sayi).toBe(3);
  });

  it('mod "sinifsizlar": sınıflı çocuk yerinde kalır (yerlesen\'de YOK) ve sinifOzet sayacına girer', async () => {
    const g = girdi({
      mod: 'sinifsizlar',
      siniflar: [sinif({ classId: 'c1', kapasite: 5 }), sinif({ classId: 'c2', kapasite: 5 })],
      cocuklar: [cocuk({ childId: 'sabit', classId: 'c1' }), cocuk({ childId: 'yeni', classId: null })],
    });
    const sonuc = await dagitimOner(g);
    expect(sonuc.yerlesen.some((y) => y.childId === 'sabit')).toBe(false);
    expect(sonuc.yerlesen.some((y) => y.childId === 'yeni')).toBe(true);
    expect(sonuc.sinifOzet.c1.sayi + sonuc.sinifOzet.c2.sayi).toBe(2);
  });
});

describe('@shared/class-distribution — yasHesapla / yasKovasi / referansTarihi', () => {
  it('yasHesapla: doğum günü referans gününde (1 Eylül = 1 Eylül) → tam yıl dolmuş', () => {
    expect(yasHesapla('2021-09-01', '2026-09-01')).toBe(5);
  });

  it('yasHesapla: doğum günü referanstan ÖNCE (31 Ağustos < 1 Eylül) → tam yıl dolmuş', () => {
    expect(yasHesapla('2021-08-31', '2026-09-01')).toBe(5);
  });

  it('yasHesapla: doğum günü referanstan SONRA (2 Eylül > 1 Eylül) → henüz dolmamış', () => {
    expect(yasHesapla('2021-09-02', '2026-09-01')).toBe(4);
  });

  it('yasKovasi: `${tamYıl} yaş` biçimi', () => {
    expect(yasKovasi('2021-09-01', '2026-09-01')).toBe('5 yaş');
    expect(yasKovasi('2022-06-15', '2026-09-01')).toBe('4 yaş');
  });

  it('referansTarihi("2026-2027") === "2026-09-01"', () => {
    expect(referansTarihi('2026-2027')).toBe('2026-09-01');
  });

  it('referansTarihi: geçersiz biçim → Error("gecersiz_girdi")', () => {
    expect(() => referansTarihi('2026/2027')).toThrow('gecersiz_girdi');
    expect(() => referansTarihi('abcd-efgh')).toThrow('gecersiz_girdi');
  });
});

describe('@shared/class-distribution — sonucHash / seedUret', () => {
  it('sonucHash: boş sonuç için PİNLENMİŞ sabit vektör (node crypto ile bağımsız hesaplandı)', async () => {
    const hash = await sonucHash({ yerlesen: [], yerlesemeyen: [] });
    expect(hash).toBe('d7d4bf269e11cf8a71808c62fa4c40a1c529d2b0d35e079cdd15f77f330655d9');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('sonucHash: girdi değişince hash DEĞİŞİR', async () => {
    const bos = await sonucHash({ yerlesen: [], yerlesemeyen: [] });
    const dolu = await sonucHash({ yerlesen: [{ childId: 'c1', classId: 'k1' }], yerlesemeyen: [] });
    expect(dolu).not.toBe(bos);
    expect(dolu).toMatch(/^[0-9a-f]{64}$/);
  });

  it('seedUret: 64 hex karakter döner ve iki ardışık çağrı FARKLI değer üretir', () => {
    const s1 = seedUret();
    const s2 = seedUret();
    expect(s1).toMatch(/^[0-9a-f]{64}$/);
    expect(s2).toMatch(/^[0-9a-f]{64}$/);
    expect(s1).not.toBe(s2);
  });
});

// G88 Dalga C K5/K6/K7 — zincir kardeş union-find (`aileBirimleri`) +
// taslak karşılaştırma (`taslaklariKarsilastir`). Spec docs/superpowers/
// specs/2026-09-23-g88-orta-kalemler-design.md §0 K5-K7; plan Dalga C.
describe('@shared/class-distribution — aileBirimleri (zincir kardeş)', () => {
  it('A-B ortak veli + B-C BAŞKA ortak veli → TEK birim [A,B,C] (transitif zincir)', () => {
    const cocuklar: DagitimCocuk[] = [
      cocuk({ childId: 'A', guardianIds: ['g1'] }),
      cocuk({ childId: 'B', guardianIds: ['g1', 'g2'] }),
      cocuk({ childId: 'C', guardianIds: ['g2'] }),
    ];
    expect(aileBirimleri(cocuklar)).toEqual([['A', 'B', 'C']]);
  });

  it('ortak veli YOK → hiç birim üretilmez (yalnız ≥2 çocuklu birimler dönüyor)', () => {
    const cocuklar: DagitimCocuk[] = [
      cocuk({ childId: 'A', guardianIds: ['g1'] }),
      cocuk({ childId: 'B', guardianIds: ['g2'] }),
      cocuk({ childId: 'C' }), // guardianIds YOK, aileAnahtari null
    ];
    expect(aileBirimleri(cocuklar)).toEqual([]);
  });

  it('guardianIds VERİLMEMİŞ + aileAnahtari dolu iki çocuk → geriye uyum, tek birim', () => {
    const cocuklar: DagitimCocuk[] = [
      cocuk({ childId: 'A', aileAnahtari: 'fam1' }),
      cocuk({ childId: 'B', aileAnahtari: 'fam1' }),
      cocuk({ childId: 'C', aileAnahtari: 'fam2' }),
    ];
    expect(aileBirimleri(cocuklar)).toEqual([['A', 'B']]);
  });

  it('birimler VE içlerindeki çocuklar GİRİŞ SIRASIYLA döner (iki bağımsız aile)', () => {
    const cocuklar: DagitimCocuk[] = [
      cocuk({ childId: 'once1', guardianIds: ['gx'] }),
      cocuk({ childId: 'sonra1', guardianIds: ['gy'] }),
      cocuk({ childId: 'once2', guardianIds: ['gx'] }),
      cocuk({ childId: 'sonra2', guardianIds: ['gy'] }),
    ];
    expect(aileBirimleri(cocuklar)).toEqual([
      ['once1', 'once2'],
      ['sonra1', 'sonra2'],
    ]);
  });

  it('NEGATİF: aynı guardianIds olsa bile kardeş kuralı KAPALIYKEN kardeşler AYRI sınıflara düşebilir (eski davranışla AYNI)', async () => {
    // Kural KAPALI → `birimleriOlustur` erken döner, `aileBirimleri`ye HİÇ
    // UĞRAMAZ: `guardianIds` paylaşan iki çocuk TEKİL birim olarak işlenir.
    // İki boş sınıf (kapasite 5, kural kapalı → skor SADECE kapasite
    // doluluğundan gelir): ilk çocuk hangi sınıfı seçerse seçsin, ikinci
    // çocuk İÇİN o sınıfın skoru (100×2/5=40) BOŞ sınıfınkinden (100×1/5=20)
    // KESİN YÜKSEK — tohumlu tie-break'e gerek KALMADAN ikinci çocuk HER
    // ZAMAN DİĞER (boş) sınıfa gider. Kural açıkken (mevcut testler, bkz.
    // "kardeşler HER ZAMAN aynı sınıfa yerleşir") bu ÇİFT AYNI sınıfa
    // zorlanırdı — burada TAM TERSİ, guardianIds TEK BAŞINA kural kapalıyken
    // hiçbir gruplama YARATMADIĞINI kanıtlar.
    const g = girdi({
      mod: 'sinifsizlar',
      siniflar: [sinif({ classId: 'c1', kapasite: 5 }), sinif({ classId: 'c2', kapasite: 5 })],
      cocuklar: [
        cocuk({ childId: 'kardes1', guardianIds: ['gz'] }),
        cocuk({ childId: 'kardes2', guardianIds: ['gz'] }),
      ],
      kurallar: { ...KURALLAR_KAPALI, kardes: false },
    });
    const sonuc = await dagitimOner(g);
    expect(sonuc.yerlesemeyen).toEqual([]);
    const k1 = sonuc.yerlesen.find((y) => y.childId === 'kardes1');
    const k2 = sonuc.yerlesen.find((y) => y.childId === 'kardes2');
    expect(k1?.classId).not.toBe(k2?.classId);
  });
});

describe('@shared/class-distribution — taslaklariKarsilastir', () => {
  it('dört alanı da tek vakada doğrular (ayni/tasinan/yalnizA/yalnizB)', () => {
    const a = {
      yerlesen: [
        { childId: 'c1', classId: 'k1' }, // ayni (b'de de k1)
        { childId: 'c2', classId: 'k1' }, // tasinan (b'de k2)
        { childId: 'c3', classId: 'k1' }, // yalnizA (b'de yok)
      ],
    };
    const b = {
      yerlesen: [
        { childId: 'c1', classId: 'k1' },
        { childId: 'c2', classId: 'k2' },
        { childId: 'c4', classId: 'k1' }, // yalnizB (a'da yok)
      ],
    };
    const sonuc = taslaklariKarsilastir(a, b);
    expect(sonuc.ayni).toBe(1);
    expect(sonuc.tasinan).toEqual([{ childId: 'c2', aSinif: 'k1', bSinif: 'k2' }]);
    expect(sonuc.yalnizA).toEqual(['c3']);
    expect(sonuc.yalnizB).toEqual(['c4']);
  });

  it('iki BOŞ taslak → dört alan da sıfır/boş', () => {
    const sonuc = taslaklariKarsilastir({ yerlesen: [] }, { yerlesen: [] });
    expect(sonuc).toEqual({ ayni: 0, tasinan: [], yalnizA: [], yalnizB: [] });
  });

  it('birebir EŞİT iki taslak → ayni = N, tasinan/yalnizA/yalnizB boş', () => {
    const yerlesen = [
      { childId: 'x1', classId: 'ka' },
      { childId: 'x2', classId: 'kb' },
    ];
    const sonuc = taslaklariKarsilastir({ yerlesen }, { yerlesen });
    expect(sonuc.ayni).toBe(2);
    expect(sonuc.tasinan).toEqual([]);
    expect(sonuc.yalnizA).toEqual([]);
    expect(sonuc.yalnizB).toEqual([]);
  });
});
