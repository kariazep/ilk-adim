import { describe, expect, it } from 'vitest';
import {
  devirHash,
  devirKarariUygunMu,
  devirOner,
  devirOzetle,
  devirReferansTarihi,
  type DevirCocugu,
  type DevirGirdisi,
  type DevirKarariSatiri,
  type DevirSonucu,
  type PlanSinifi,
} from '@shared/yil-devri';
import type { DagitimKurallar } from '@shared/class-distribution';

// G67 Dalga B (Sonnet-A) — `packages/shared/src/yil-devri.ts` saf, tohumlu
// yıl devri öneri modülünün birim testi. Senaryolar spec docs/superpowers/
// specs/2026-09-17-g67-akademik-yil-devri-design.md §2 + görev kartının
// (Görev 1, adım 8) sabit vektör listesiyle (a-n) AYNI kapsamı ölçer.
//
// (a) "mezun eşiği" vektörü: görev kartı/spec metni "5 yaşını dolduran
// çocuk → mezun" der, ama AYNI kartın algoritma tanımı ("Mezun koşulu:
// ustSinir !== null && yas > ustSinir") ve plan ['3-4 yaş','4-5 yaş']
// (ustSinir=5) İLE ÇELİŞİR: 5 yaşındaki çocuk 5 > 5 olmadığından "4-5 yaş"
// sınıfına UYAR (terfi eder), mezun OLMAZ — yalnız 6 yaşındaki çocuk mezun
// olur. Burada BAĞLAYICI algoritma formülü esas alınır; testler HEM eşiğin
// tam üstünü (6 yaş → mezun) HEM tam sınırını (5 yaş → "4-5 yaş"a terfi,
// b vektörüyle birleşik) ayrı ayrı doğrular.

const REF = devirReferansTarihi('2027-2028'); // '2027-09-01'

const KURALLAR_KAPALI: DagitimKurallar = { cinsiyet: false, yas: false, kardes: false, ozelEgitimTavan: null };

function cocuk(over: Partial<DevirCocugu> & { childId: string }): DevirCocugu {
  return {
    birthDate: '2023-06-15',
    gender: 'unspecified',
    specialEducation: false,
    familyKey: null,
    status: 'active',
    classId: null,
    ...over,
  };
}

function planSinif(over: Partial<PlanSinifi> & { key: string }): PlanSinifi {
  return {
    name: 'Sınıf',
    capacity: null,
    ageGroup: null,
    locationId: null,
    shift: null,
    color: null,
    sourceClassId: null,
    ...over,
  };
}

function girdi(over: Partial<DevirGirdisi>): DevirGirdisi {
  return {
    cocuklar: [],
    plan: [],
    referansTarihi: REF,
    kurallar: KURALLAR_KAPALI,
    seedHex: '11'.repeat(32),
    ...over,
  };
}

describe('@shared/yil-devri — devirOner mezun eşiği (a/b)', () => {
  const plan = [planSinif({ key: 'k34', name: 'K34', ageGroup: '3-4 yaş' }), planSinif({ key: 'k45', name: 'K45', ageGroup: '4-5 yaş' })];

  it('(a) üst sınırı (5) AŞAN çocuk (6 yaş) → mezun', async () => {
    const g = girdi({ plan, cocuklar: [cocuk({ childId: 'buyuk', birthDate: '2021-01-01' })] }); // 6 yaş
    const sonuc = await devirOner(g);
    expect(sonuc.kararlar).toEqual([{ childId: 'buyuk', karar: 'mezun', classKey: null }]);
    expect(sonuc.ozet).toEqual({ terfi: 0, sinifsiz: 0, mezun: 1, ayrildi: 0 });
  });

  it('(b) üst sınıra TAM eşit çocuk (5 yaş) mezun DEĞİL — uyan sınıfa (k45) terfi eder', async () => {
    const g = girdi({ plan, cocuklar: [cocuk({ childId: 'sinirda', birthDate: '2022-01-01' })] }); // 5 yaş
    const sonuc = await devirOner(g);
    expect(sonuc.kararlar).toEqual([{ childId: 'sinirda', karar: 'terfi', classKey: 'k45' }]);
    expect(sonuc.ozet).toEqual({ terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 });
  });
});

describe('@shared/yil-devri — devirOner sert kısıtlar + özel durumlar', () => {
  it('(c) kapasite dolunca aday "sinifsiz" olur', async () => {
    const g = girdi({
      plan: [planSinif({ key: 'c1', capacity: 1 })],
      cocuklar: [cocuk({ childId: 'k1' }), cocuk({ childId: 'k2' })],
    });
    const sonuc = await devirOner(g);
    expect(sonuc.kararlar.filter((k) => k.karar === 'terfi')).toHaveLength(1);
    expect(sonuc.kararlar.filter((k) => k.karar === 'sinifsiz')).toHaveLength(1);
    expect(sonuc.ozet).toEqual({ terfi: 1, sinifsiz: 1, mezun: 0, ayrildi: 0 });
  });

  it('(d) kardeş kuralı açıkken aynı familyKey\'li iki çocuk AYNI classKey\'e terfi eder', async () => {
    const g = girdi({
      plan: [planSinif({ key: 'c1', capacity: 5 }), planSinif({ key: 'c2', capacity: 5 })],
      cocuklar: [cocuk({ childId: 'kardes1', familyKey: 'fam1' }), cocuk({ childId: 'kardes2', familyKey: 'fam1' })],
      kurallar: { ...KURALLAR_KAPALI, kardes: true },
    });
    const sonuc = await devirOner(g);
    expect(sonuc.kararlar.every((k) => k.karar === 'terfi')).toBe(true);
    const k1 = sonuc.kararlar.find((k) => k.childId === 'kardes1');
    const k2 = sonuc.kararlar.find((k) => k.childId === 'kardes2');
    expect(k1?.classKey).toBe(k2?.classKey);
  });

  it('(e) status="on_leave" çocuk kararlara GİRER (dışlanmaz)', async () => {
    const g = girdi({
      plan: [planSinif({ key: 'c1' })],
      cocuklar: [cocuk({ childId: 'izinli', status: 'on_leave' })],
    });
    const sonuc = await devirOner(g);
    expect(sonuc.kararlar).toEqual([{ childId: 'izinli', karar: 'terfi', classKey: 'c1' }]);
  });

  it('(f) planda ageGroup=null bir sınıf varsa, çok yaşlı bir çocuk bile "mezun" OLMAZ', async () => {
    const g = girdi({
      plan: [planSinif({ key: 'a', ageGroup: '3-4 yaş' }), planSinif({ key: 'b', ageGroup: null })],
      cocuklar: [cocuk({ childId: 'coksik', birthDate: '2010-01-01' })], // ~17 yaş
    });
    const sonuc = await devirOner(g);
    expect(sonuc.kararlar).toEqual([{ childId: 'coksik', karar: 'terfi', classKey: 'b' }]);
  });

  it('(g) boş plan → herkes "sinifsiz", mezun sayısı 0 (üst sınır tanımsız)', async () => {
    const g = girdi({
      plan: [],
      cocuklar: [cocuk({ childId: 'k1', birthDate: '2005-01-01' }), cocuk({ childId: 'k2' })],
    });
    const sonuc = await devirOner(g);
    expect(sonuc.kararlar.every((k) => k.karar === 'sinifsiz' && k.classKey === null)).toBe(true);
    expect(sonuc.ozet).toEqual({ terfi: 0, sinifsiz: 2, mezun: 0, ayrildi: 0 });
  });

  it('(o) G88 Dalga C K5 — guardianIds paylaşan iki çocuk (familyKey YOK), kardeş kuralı AÇIK → AYNI classKey\'e terfi eder', async () => {
    const g = girdi({
      plan: [planSinif({ key: 'c1', capacity: 5 }), planSinif({ key: 'c2', capacity: 5 })],
      cocuklar: [
        cocuk({ childId: 'kardes1', guardianIds: ['gz'] }),
        cocuk({ childId: 'kardes2', guardianIds: ['gz'] }),
      ],
      kurallar: { ...KURALLAR_KAPALI, kardes: true },
    });
    const sonuc = await devirOner(g);
    expect(sonuc.kararlar.every((k) => k.karar === 'terfi')).toBe(true);
    const k1 = sonuc.kararlar.find((k) => k.childId === 'kardes1');
    const k2 = sonuc.kararlar.find((k) => k.childId === 'kardes2');
    expect(k1?.classKey).toBe(k2?.classKey);
  });
});

describe('@shared/yil-devri — determinizm + hash', () => {
  const g = girdi({
    plan: [planSinif({ key: 'c1', capacity: 5 }), planSinif({ key: 'c2', capacity: 5 })],
    cocuklar: [
      cocuk({ childId: 'ch1', gender: 'female' }),
      cocuk({ childId: 'ch2', gender: 'male' }),
      cocuk({ childId: 'ch3', gender: 'female', familyKey: 'fam1' }),
      cocuk({ childId: 'ch4', gender: 'male', familyKey: 'fam1' }),
    ],
    kurallar: { ...KURALLAR_KAPALI, kardes: true, cinsiyet: true },
    seedHex: 'ab'.repeat(32),
  });

  it('(h) aynı tohum → iki ayrı çağrıda BİREBİR aynı kararlar + aynı hash', async () => {
    const s1 = await devirOner(g);
    const s2 = await devirOner(g);
    expect(s1).toEqual(s2);
    const h1 = await devirHash(g, s1);
    const h2 = await devirHash(g, s2);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('(i) devirHash TOHUMU dikkate almaz — yalnız seedHex farklı iki girdi, aynı sonuçla AYNI hash üretir', async () => {
    const sonucSabit: DevirSonucu = {
      kararlar: [{ childId: 'c1', karar: 'terfi', classKey: 'k1' }],
      ozet: { terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 },
    };
    const g1 = girdi({ seedHex: '11'.repeat(32) });
    const g2 = girdi({ seedHex: '22'.repeat(32) });
    const h1 = await devirHash(g1, sonucSabit);
    const h2 = await devirHash(g2, sonucSabit);
    expect(h1).toBe(h2);
  });

  it('(devirHash null-alanlı girdi) — capacity/ageGroup/locationId/familyKey/classKey null OLSA BİLE hash üretir ve hata FIRLATMAZ', async () => {
    const nullliGirdi = girdi({
      plan: [planSinif({ key: 'c1', capacity: null, ageGroup: null, locationId: null, shift: null, color: null, sourceClassId: null })],
      cocuklar: [cocuk({ childId: 'k1', gender: null, familyKey: null, classId: null })],
      kurallar: { ...KURALLAR_KAPALI, ozelEgitimTavan: null },
    });
    const sonuc = await devirOner(nullliGirdi);
    await expect(devirHash(nullliGirdi, sonuc)).resolves.toMatch(/^[0-9a-f]{64}$/);
  });

  it('(p) G88 Dalga C K5 — devirHash `guardianIds` alanını YOK SAYAR: aynı senaryoya guardianIds eklemek hash\'i DEĞİŞTİRMEZ', async () => {
    const guardianIdsli: DevirGirdisi = {
      ...g,
      cocuklar: g.cocuklar.map((c) => (c.childId === 'ch3' || c.childId === 'ch4' ? { ...c, guardianIds: ['ekstra-veli'] } : c)),
    };
    const sonucOriginal = await devirOner(g);
    const sonucGuardianIdsli = await devirOner(guardianIdsli);
    // `hashIcinCocuk` `guardianIds`e DOKUNMAZ — motora giden `guardianIds`in
    // yerleştirme sonucunu değiştirmemesi (familyKey zaten aynı grubu
    // kuruyordu) BEKLENİR, ama asıl kanıtlanan hash'in DEĞİŞMEMESİ.
    const hashOriginal = await devirHash(g, sonucOriginal);
    const hashGuardianIdsli = await devirHash(guardianIdsli, sonucGuardianIdsli);
    expect(hashGuardianIdsli).toBe(hashOriginal);
  });
});

describe('@shared/yil-devri — devirKarariUygunMu (elle değişiklik kilidi)', () => {
  const plan: PlanSinifi[] = [
    planSinif({ key: 'dolu', name: 'Dolu', capacity: 2 }),
    planSinif({ key: 'yasli', name: 'YasGrubu', ageGroup: '3-4 yaş' }),
  ];

  it('(j) kapasitesi dolu sınıfa "terfi" → "kapasite"', () => {
    const c = cocuk({ childId: 'x' });
    expect(devirKarariUygunMu(c, 'terfi', 'dolu', plan, { dolu: 2 }, REF)).toBe('kapasite');
  });

  it('(k) yaş grubu dışındaki çocuğun "terfi"si → "yas_grubu"', () => {
    const c = cocuk({ childId: 'x', birthDate: '2015-01-01' }); // ~12 yaş
    expect(devirKarariUygunMu(c, 'terfi', 'yasli', plan, {}, REF)).toBe('yas_grubu');
  });

  it('(l) "mezun"/"ayrildi"/"sinifsiz" kararları HİÇBİR ZAMAN kilitlenmez (her zaman null)', () => {
    const c = cocuk({ childId: 'x' });
    expect(devirKarariUygunMu(c, 'mezun', null, plan, {}, REF)).toBeNull();
    expect(devirKarariUygunMu(c, 'ayrildi', null, plan, {}, REF)).toBeNull();
    expect(devirKarariUygunMu(c, 'sinifsiz', null, plan, {}, REF)).toBeNull();
  });
});

describe('@shared/yil-devri — devirOzetle / devirReferansTarihi', () => {
  it('(m) devirOzetle dört kararı doğru sayar', () => {
    const kararlar: DevirKarariSatiri[] = [
      { childId: 'a', karar: 'terfi', classKey: 'c1' },
      { childId: 'b', karar: 'terfi', classKey: 'c2' },
      { childId: 'c', karar: 'sinifsiz', classKey: null },
      { childId: 'd', karar: 'mezun', classKey: null },
      { childId: 'e', karar: 'mezun', classKey: null },
      { childId: 'f', karar: 'mezun', classKey: null },
      { childId: 'g', karar: 'ayrildi', classKey: null },
    ];
    expect(devirOzetle(kararlar)).toEqual({ terfi: 2, sinifsiz: 1, mezun: 3, ayrildi: 1 });
  });

  it('(n) devirReferansTarihi("2027-2028") === "2027-09-01"', () => {
    expect(devirReferansTarihi('2027-2028')).toBe('2027-09-01');
  });

  it('(n) devirReferansTarihi: geçersiz biçim → Error("gecersiz_girdi")', () => {
    expect(() => devirReferansTarihi('2027/2028')).toThrow('gecersiz_girdi');
    expect(() => devirReferansTarihi('abcd-efgh')).toThrow('gecersiz_girdi');
  });
});
