// apps/web/tests/shared/analytics.test.ts — G87 Dalga A Sonnet-B. Plan
// docs/superpowers/plans/2026-09-22-g87-analitik-raporlar.md "Dalga A —
// Sonnet-B". `@shared/analytics`in saf yardımcıları (`donemAraligi`/
// `oncekiAralik`/`araligiKirp`/`yuzdeDelta`) + üç RPC dönüş şemasının
// (`analyticsAttendanceSchema` vb.) doğrulaması. Saf `.test.ts` dosyası —
// `apps/web/vite.config.ts`teki `DOM_TS` listesine EKLENMEDİ, `tests/shared/`
// altındaki HER `.test.ts` zaten otomatik `node` projesine düşüyor (kalıp:
// tests/shared/finance.test.ts).
import { describe, expect, it } from 'vitest';
import {
  ANALITIK_ARALIK_TAVAN_GUN,
  ANALITIK_DONEMLER,
  analyticsAttendanceSchema,
  analyticsCardsSchema,
  analyticsChildrenSchema,
  araligiKirp,
  donemAraligi,
  oncekiAralik,
  yuzdeDelta,
} from '@shared/analytics';

describe('@shared/analytics — ANALITIK_DONEMLER/ANALITIK_ARALIK_TAVAN_GUN', () => {
  it('beş seçenek, sırayla', () => {
    expect(ANALITIK_DONEMLER).toEqual(['buAy', 'gecenAy', 'son3Ay', 'egitimYili', 'ozel']);
  });
  it('tavan 400 gün — RPC ortak kapı sırasındaki eşikle AYNI', () => {
    expect(ANALITIK_ARALIK_TAVAN_GUN).toBe(400);
  });
});

describe('@shared/analytics — donemAraligi', () => {
  // Sabit "bugün": 2026-06-15 (Pazartesi), UTC gece yarısı.
  const BUGUN = new Date(Date.UTC(2026, 5, 15));

  it('buAy: ayın 1i → bugün', () => {
    expect(donemAraligi('buAy', BUGUN, '2025-2026')).toEqual({ from: '2026-06-01', to: '2026-06-15' });
  });

  it('gecenAy: önceki ayın 1i → önceki ayın son günü', () => {
    expect(donemAraligi('gecenAy', BUGUN, '2025-2026')).toEqual({ from: '2026-05-01', to: '2026-05-31' });
  });

  it('gecenAy: yıl sınırı (Ocak → geçen yılın Aralığı)', () => {
    const ocakBasi = new Date(Date.UTC(2026, 0, 10));
    expect(donemAraligi('gecenAy', ocakBasi, '2025-2026')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  });

  it('son3Ay: bugün − 90 gün → bugün', () => {
    expect(donemAraligi('son3Ay', BUGUN, '2025-2026')).toEqual({ from: '2026-03-17', to: '2026-06-15' });
  });

  it('egitimYili: cariYil 1 Eylül → bugün (bugün aralık içindeyken kırpılmaz)', () => {
    expect(donemAraligi('egitimYili', BUGUN, '2025-2026')).toEqual({ from: '2025-09-01', to: '2026-06-15' });
  });

  it('egitimYili: bugün TAM 31 Ağustos ise to = 31 Ağustos (kırpma sınırına eşit — kırpılmaz)', () => {
    const agustosSonu = new Date(Date.UTC(2026, 7, 31));
    expect(donemAraligi('egitimYili', agustosSonu, '2025-2026')).toEqual({ from: '2025-09-01', to: '2026-08-31' });
  });

  it('egitimYili: bugün 1 Eylül (eğitim yılı BİTTİKTEN sonra) ise to 31 Ağustosa KIRPILIR', () => {
    const eylulBasi = new Date(Date.UTC(2026, 8, 1));
    expect(donemAraligi('egitimYili', eylulBasi, '2025-2026')).toEqual({ from: '2025-09-01', to: '2026-08-31' });
  });

  it('egitimYili: cariYil biçime uymuyorsa bugünün yılından türetilir (Ağustos eşiği — 31 Ağustos ZATEN yeni yıl)', () => {
    const agustosSonu = new Date(Date.UTC(2026, 7, 31));
    expect(donemAraligi('egitimYili', agustosSonu, 'gecersiz')).toEqual({ from: '2026-09-01', to: '2026-08-31' });
  });

  it('egitimYili: cariYil biçime uymuyorsa 1 Eylül YENİ eğitim yılının başlangıcı sayılır', () => {
    const eylulBasi = new Date(Date.UTC(2026, 8, 1));
    expect(donemAraligi('egitimYili', eylulBasi, '')).toEqual({ from: '2026-09-01', to: '2026-09-01' });
  });
});

describe('@shared/analytics — oncekiAralik', () => {
  it('aynı gün sayısı, hemen önceki dönem', () => {
    expect(oncekiAralik({ from: '2026-01-10', to: '2026-01-16' })).toEqual({ from: '2026-01-03', to: '2026-01-09' });
  });

  it('tek günlük aralık', () => {
    expect(oncekiAralik({ from: '2026-03-05', to: '2026-03-05' })).toEqual({ from: '2026-03-04', to: '2026-03-04' });
  });

  it('ay/yıl sınırını aşan aralık', () => {
    expect(oncekiAralik({ from: '2026-01-01', to: '2026-01-01' })).toEqual({ from: '2025-12-31', to: '2025-12-31' });
  });
});

describe('@shared/analytics — araligiKirp', () => {
  it('400 gün altı — DEĞİŞMEZ, kirpildi=false', () => {
    const a = { from: '2026-01-01', to: '2026-01-10' };
    expect(araligiKirp(a)).toEqual({ aralik: a, kirpildi: false });
  });

  it('tam 400 gün — sınırda, kirpildi=false', () => {
    // 400 gün: 2025-01-01 → 2026-02-04 (400 gün dahil).
    const a = { from: '2025-01-01', to: '2026-02-04' };
    expect(araligiKirp(a)).toEqual({ aralik: a, kirpildi: false });
  });

  it('400 gün üstü — from ileri çekilir, to SABİT, kirpildi=true', () => {
    const sonuc = araligiKirp({ from: '2025-01-01', to: '2026-06-01' });
    expect(sonuc).toEqual({ aralik: { from: '2025-04-28', to: '2026-06-01' }, kirpildi: true });
  });
});

describe('@shared/analytics — yuzdeDelta', () => {
  it('onceki 0 → yok, yuzde null', () => {
    expect(yuzdeDelta(10, 0)).toEqual({ yuzde: null, yon: 'yok' });
  });

  it('onceki null → yok, yuzde null', () => {
    expect(yuzdeDelta(10, null)).toEqual({ yuzde: null, yon: 'yok' });
  });

  it('simdi null → yok, yuzde null (onceki dolu olsa bile)', () => {
    expect(yuzdeDelta(null, 10)).toEqual({ yuzde: null, yon: 'yok' });
  });

  it('|fark| < 0.05 eşiği: fark=0.04 → sabit', () => {
    expect(yuzdeDelta(100.04, 100)).toEqual({ yuzde: 0, yon: 'sabit' });
  });

  it('|fark| < 0.05 eşiği: fark=0.06 → artis (eşik AŞILDI)', () => {
    expect(yuzdeDelta(100.06, 100)).toEqual({ yuzde: 0.1, yon: 'artis' });
  });

  it('artis yönü + yüzde değeri', () => {
    expect(yuzdeDelta(250, 200)).toEqual({ yuzde: 25, yon: 'artis' });
  });

  it('azalis yönü + yüzde değeri (negatif)', () => {
    expect(yuzdeDelta(90, 100)).toEqual({ yuzde: -10, yon: 'azalis' });
  });
});

describe('@shared/analytics — analyticsAttendanceSchema', () => {
  it('geçerli örneği kabul eder', () => {
    const gecerli = {
      ozet: { oran: 82.5, onceki_oran: null, isaretli_gun: 40, okul_gunu: 44 },
      seri: [{ gun: '2026-01-05', present: 18, late: 1, excused: 0, absent: 1, oran: 95 }],
      siniflar: [{ class_id: 'c1', name: 'Papatya', oran: 90, kayit: 20 }],
      devamsizlar: [{ child_id: 'ch1', ad: 'Ada Yılmaz', absent: 5, excused: 1 }],
      mazeret: { pending: 1, approved: 3, rejected: 0 },
    };
    expect(analyticsAttendanceSchema.parse(gecerli)).toEqual(gecerli);
  });

  it('bozuk örneği reddeder (oran yanlış tip)', () => {
    const bozuk = {
      ozet: { oran: '82.5', onceki_oran: null, isaretli_gun: 40, okul_gunu: 44 },
      seri: [],
      siniflar: [],
      devamsizlar: [],
      mazeret: { pending: 0, approved: 0, rejected: 0 },
    };
    expect(analyticsAttendanceSchema.safeParse(bozuk).success).toBe(false);
  });
});

describe('@shared/analytics — analyticsChildrenSchema', () => {
  it('geçerli örneği kabul eder', () => {
    const gecerli = {
      ozet: { aktif: 42, yeni_kayit: 3, onceki_yeni_kayit: 1 },
      yeni_kayit_seri: [{ ay: '2026-01', sayi: 2 }],
      durum: { active: 42, on_leave: 1, graduated: 0, left: 0 },
      yas_grubu: [{ age_group: 'sinifsiz', sayi: 2 }],
      kampus: [{ location_id: 'l1', ad: 'Merkez', sayi: 42 }],
      doluluk: [{ class_id: 'c1', name: 'Papatya', capacity: 20, mevcut: 18 }],
    };
    expect(analyticsChildrenSchema.parse(gecerli)).toEqual(gecerli);
  });

  it('eksik anahtarı reddeder', () => {
    const bozuk = {
      ozet: { aktif: 42, yeni_kayit: 3 }, // onceki_yeni_kayit eksik
      yeni_kayit_seri: [],
      durum: { active: 42, on_leave: 1, graduated: 0, left: 0 },
      yas_grubu: [],
      kampus: [],
      doluluk: [],
    };
    expect(analyticsChildrenSchema.safeParse(bozuk).success).toBe(false);
  });
});

describe('@shared/analytics — analyticsCardsSchema', () => {
  it('geçerli örneği kabul eder (kura dolu)', () => {
    const gecerli = {
      tahsilat: { faturalanan: 1500, tahsil: 1200, oran: 80, onceki_oran: null, gecikmis: 1 },
      kura: {
        lottery_id: 'l1',
        period: '2026-2027',
        title: 'Kura 2026-2027',
        status: 'drawn',
        basvuru: 3,
        kontenjan: 20,
        yerlesen: 2,
      },
    };
    expect(analyticsCardsSchema.parse(gecerli)).toEqual(gecerli);
  });

  it('kura null olduğunda da kabul eder', () => {
    const gecerli = {
      tahsilat: { faturalanan: 0, tahsil: 0, oran: null, onceki_oran: null, gecikmis: 0 },
      kura: null,
    };
    expect(analyticsCardsSchema.parse(gecerli)).toEqual(gecerli);
  });

  it('kura eksik anahtarla geldiğinde reddeder', () => {
    const bozuk = {
      tahsilat: { faturalanan: 0, tahsil: 0, oran: null, onceki_oran: null, gecikmis: 0 },
      kura: { lottery_id: 'l1', period: '2026-2027' }, // diğer anahtarlar eksik
    };
    expect(analyticsCardsSchema.safeParse(bozuk).success).toBe(false);
  });
});
