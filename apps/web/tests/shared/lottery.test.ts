import { describe, it, expect } from 'vitest';
import {
  LOTTERY_STATUSES,
  APPLICATION_STATUSES,
  PRIORITY_FLAG_KEYS,
  criteriaSchema,
  lotterySchema,
  applicationSchema,
  // G45 Faz 3 Görev 7 (E19) — applicationV2Schema + konum/gerekçe kod
  // sözlükleri BURAYA taşındı (önceki konumu: application-form-dialog.tsx).
  applicationV2Schema,
  LOTTERY_POSITIONS,
  DOGRUDAN_REASON_CODES,
  HAVUZ_DISI_REASON_CODES,
  enrollSchema,
  verifyLotteryIntegrity,
  type CanonicalApplication,
  type CanonicalResult,
} from '@shared/lottery';
import { TAM_SAYI_HATA } from '@shared/sayi';

// Aşama 12 Görev 9 — @shared/lottery şemaları + istemci bütünlük doğrulayıcısı.
// Sabitler lotteries.status / applications.status CHECK kısıtlarıyla
// (20260803110000_kura_sema.sql), şemalar save_lottery/save_application/
// enroll_application RPC'lerinin (20260803140000_kura_islem_rpc.sql) yapısal
// doğrulamalarıyla bire bir aynı tutulmalı — fees.test.ts emsali (Türkçe mesaj
// assert'leri, addDays/addYears yardımcıları).

function toDateInputValue(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

// years yıl + days gün ÖNCESİNİ döner (days negatifse ileri kayar) — 10 yıl
// eşiğinin (SQL `<=`) her iki tarafını da sınamak için.
function yearsAgoPlusDays(years: number, days: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

const validApplication = {
  period: '2027-2028',
  childFirstName: 'Cocuk',
  childLastName: 'Bir',
  birthDate: yearsAgoPlusDays(3, 0),
  guardianName: 'Veli Bir',
  guardianPhone: '05551234567',
};

describe('@shared/lottery — sabit kümeler', () => {
  // G41 Kura v2 Görev 15 — durum makinesi 4 değere genişledi (§3): 'locked'
  // 'draft' ile 'drawn' arasına eklendi.
  it('LOTTERY_STATUSES lotteries.status CHECK kısıtındaki tam kümeyi içerir', () => {
    expect(LOTTERY_STATUSES).toEqual(['draft', 'locked', 'drawn', 'approved']);
  });

  it('APPLICATION_STATUSES applications.status CHECK kısıtındaki tam kümeyi içerir', () => {
    expect(APPLICATION_STATUSES).toEqual(['pending', 'placed', 'waitlisted', 'withdrawn', 'enrolled']);
  });

  it('PRIORITY_FLAG_KEYS MVP önceliklerini içerir', () => {
    expect(PRIORITY_FLAG_KEYS).toEqual(['sibling', 'staff_child']);
  });
});

describe('@shared/lottery — criteriaSchema', () => {
  it('geçerli kriter (tiers + tieNote) kabul edilir', () => {
    const r = criteriaSchema.safeParse({ tiers: [['sibling'], []], tieNote: 'not' });
    expect(r.success).toBe(true);
  });

  it('tiers/tieNote verilmediğinde varsayılan {tiers:[],tieNote:null} üretir', () => {
    const r = criteriaSchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).toEqual({ tiers: [], tieNote: null });
    }
  });

  it('6. katman (>5) Türkçe mesajla düşer', () => {
    const r = criteriaSchema.safeParse({ tiers: [[], [], [], [], [], []] });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En fazla 5 katman olabilir');
  });

  it('tam 5 katman kabul edilir', () => {
    const r = criteriaSchema.safeParse({ tiers: [[], [], [], [], []] });
    expect(r.success).toBe(true);
  });

  it('PRIORITY_FLAG_KEYS dışında bir katman anahtarı Türkçe mesajla düşer', () => {
    const r = criteriaSchema.safeParse({ tiers: [['low_income']] });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir öncelik anahtarı seçin');
  });

  it('tieNote 200 karakter olduğunda geçer', () => {
    const r = criteriaSchema.safeParse({ tieNote: 'a'.repeat(200) });
    expect(r.success).toBe(true);
  });

  it('tieNote 201 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = criteriaSchema.safeParse({ tieNote: 'a'.repeat(201) });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Eşitlik notu en fazla 200 karakter olabilir');
    }
  });

  it('bilinmeyen üst-seviye anahtar Türkçe mesajla düşer (strictObject)', () => {
    const r = criteriaSchema.safeParse({ tiers: [], extra: 'x' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçersiz kriter anahtarı');
  });
});

describe('@shared/lottery — lotterySchema', () => {
  const valid = { title: 'A18 Asil Kura', period: '2027-2028', quota: 5, reserveCount: 1 };

  it('geçerli kura kabul edilir + criteria varsayılanı üretir', () => {
    const r = lotterySchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.criteria).toEqual({ tiers: [], tieNote: null });
  });

  it('boş title Türkçe mesajla düşer', () => {
    const r = lotterySchema.safeParse({ ...valid, title: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Başlık gerekli');
  });

  it('title 121 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = lotterySchema.safeParse({ ...valid, title: 'a'.repeat(121) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Başlık en fazla 120 karakter olabilir');
  });

  it('title tam 120 karakter olduğunda geçer', () => {
    const r = lotterySchema.safeParse({ ...valid, title: 'a'.repeat(120) });
    expect(r.success).toBe(true);
  });

  it("bozuk biçimli period ('2050/2051') Türkçe mesajla düşer", () => {
    const r = lotterySchema.safeParse({ ...valid, period: '2050/2051' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir dönem girin (ör. 2027-2028)');
  });

  it('ikinci yıl ilk+1 değilse Türkçe mesajla düşer', () => {
    const r = lotterySchema.safeParse({ ...valid, period: '2050-2052' });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('İkinci yıl ilk yıldan bir fazla olmalı (ör. 2027-2028)');
    }
  });

  it('quota=0 Türkçe mesajla düşer', () => {
    const r = lotterySchema.safeParse({ ...valid, quota: 0 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Kontenjan en az 1 olmalı');
  });

  it('quota=501 Türkçe mesajla düşer', () => {
    const r = lotterySchema.safeParse({ ...valid, quota: 501 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Kontenjan en fazla 500 olabilir');
  });

  it('quota=500 kabul edilir (üst sınır dahil)', () => {
    const r = lotterySchema.safeParse({ ...valid, quota: 500 });
    expect(r.success).toBe(true);
  });

  it('quota ondalıklı olduğunda Türkçe mesajla düşer', () => {
    const r = lotterySchema.safeParse({ ...valid, quota: 2.5 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Kontenjan tam sayı olmalı');
  });

  it("quota 'abc' (ham metin) Türkçe TAM_SAYI_HATA mesajıyla düşer", () => {
    const r = lotterySchema.safeParse({ ...valid, quota: 'abc' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe(TAM_SAYI_HATA);
  });

  it('reserveCount=-1 Türkçe mesajla düşer', () => {
    const r = lotterySchema.safeParse({ ...valid, reserveCount: -1 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Yedek sayısı negatif olamaz');
  });

  it('reserveCount=501 Türkçe mesajla düşer', () => {
    const r = lotterySchema.safeParse({ ...valid, reserveCount: 501 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Yedek sayısı en fazla 500 olabilir');
  });

  it('reserveCount=0 kabul edilir (alt sınır dahil)', () => {
    const r = lotterySchema.safeParse({ ...valid, reserveCount: 0 });
    expect(r.success).toBe(true);
  });

  // G30 Faz 5/D — plannedDate: SQL'in TK4 kapısıyla (v_planned_date < v_today)
  // AYNI eşik, istemci tarafı MİRRORLANIR (otoriter değil — save_lottery
  // yazma anında YENİDEN doğrular, aynen periodSchema'nın kendi başlık yorumu).
  describe('plannedDate (G30 Faz 5/D)', () => {
    it('verilmediğinde geçer (opsiyonel)', () => {
      const r = lotterySchema.safeParse(valid);
      expect(r.success).toBe(true);
    });

    it('boş string olduğunda geçer (DatePicker temizlendi/seçilmedi)', () => {
      const r = lotterySchema.safeParse({ ...valid, plannedDate: '' });
      expect(r.success).toBe(true);
    });

    it('bugünün tarihi kabul edilir', () => {
      const r = lotterySchema.safeParse({ ...valid, plannedDate: addDays(0) });
      expect(r.success).toBe(true);
    });

    it('gelecekteki bir tarih kabul edilir', () => {
      const r = lotterySchema.safeParse({ ...valid, plannedDate: addDays(10) });
      expect(r.success).toBe(true);
    });

    it('dünün tarihi (geçmiş) Türkçe mesajla düşer (TK4)', () => {
      const r = lotterySchema.safeParse({ ...valid, plannedDate: addDays(-1) });
      expect(r.success).toBe(false);
      if (!r.success) expect(r.error.issues[0]?.message).toBe('Planlanan tarih bugünden geri olamaz');
    });

    it('geçersiz takvim tarihi (ör. 30 Şubat) Türkçe mesajla düşer', () => {
      const r = lotterySchema.safeParse({ ...valid, plannedDate: '2027-02-30' });
      expect(r.success).toBe(false);
      if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir tarih girin');
    });
  });
});

describe('@shared/lottery — applicationSchema', () => {
  it('geçerli başvuru kabul edilir', () => {
    const r = applicationSchema.safeParse(validApplication);
    expect(r.success).toBe(true);
  });

  it('boş childFirstName Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, childFirstName: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Ad gerekli');
  });

  it('childFirstName 81 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, childFirstName: 'a'.repeat(81) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Ad en fazla 80 karakter olabilir');
  });

  it('childFirstName tam 80 karakter olduğunda geçer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, childFirstName: 'a'.repeat(80) });
    expect(r.success).toBe(true);
  });

  it('boş childLastName Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, childLastName: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Soyad gerekli');
  });

  it('childLastName 81 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, childLastName: 'a'.repeat(81) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Soyad en fazla 80 karakter olabilir');
  });

  it('geçersiz takvim tarihi (ör. 30 Şubat) Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, birthDate: '2023-02-30' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir doğum tarihi girin');
  });

  it('bugünün tarihi kabul edilir', () => {
    const r = applicationSchema.safeParse({ ...validApplication, birthDate: addDays(0) });
    expect(r.success).toBe(true);
  });

  it('yarının tarihi (gelecek) Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, birthDate: addDays(1) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Doğum tarihi gelecekte olamaz');
  });

  it('tam 10 yıl önceki tarih Türkçe mesajla düşer (DB `<=` sınırı — 10. yaş günü dahil red)', () => {
    const r = applicationSchema.safeParse({ ...validApplication, birthDate: yearsAgoPlusDays(10, 0) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Doğum tarihi 10 yıldan eski olamaz');
  });

  it('10 yıldan 1 gün daha eski tarih Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, birthDate: yearsAgoPlusDays(10, -1) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Doğum tarihi 10 yıldan eski olamaz');
  });

  it('10 yıldan 1 gün daha genç tarih kabul edilir (sınırın içinde)', () => {
    const r = applicationSchema.safeParse({ ...validApplication, birthDate: yearsAgoPlusDays(10, 1) });
    expect(r.success).toBe(true);
  });

  it('gender verilmediğinde geçer (opsiyonel — validApplication zaten gender içermiyor)', () => {
    const r = applicationSchema.safeParse(validApplication);
    expect(r.success).toBe(true);
  });

  it.each(['female', 'male', 'unspecified'] as const)("gender '%s' geçerlidir", (gender) => {
    const r = applicationSchema.safeParse({ ...validApplication, gender });
    expect(r.success).toBe(true);
  });

  it("gender 'other' gibi geçersiz bir değer Türkçe mesajla düşer", () => {
    const r = applicationSchema.safeParse({ ...validApplication, gender: 'other' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir cinsiyet seçin');
  });

  it('boş guardianName Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, guardianName: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Veli adı gerekli');
  });

  it('guardianName 121 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, guardianName: 'a'.repeat(121) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Veli adı en fazla 120 karakter olabilir');
  });

  it('guardianPhone 4 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, guardianPhone: '1234' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir telefon girin');
  });

  it('guardianPhone 21 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, guardianPhone: '1'.repeat(21) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir telefon girin');
  });

  it('guardianEmail verilmediğinde geçer (opsiyonel)', () => {
    const r = applicationSchema.safeParse(validApplication);
    expect(r.success).toBe(true);
  });

  it('guardianEmail boş string olduğunda geçer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, guardianEmail: '' });
    expect(r.success).toBe(true);
  });

  it('guardianEmail geçerli olduğunda geçer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, guardianEmail: 'veli@ornek.com' });
    expect(r.success).toBe(true);
  });

  it("guardianEmail '@' içermediğinde Türkçe mesajla düşer", () => {
    const r = applicationSchema.safeParse({ ...validApplication, guardianEmail: 'gecersiz' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir e-posta adresi girin');
  });

  it('priorityFlags verilmediğinde boş nesneye varsayılanır', () => {
    const r = applicationSchema.safeParse(validApplication);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.priorityFlags).toEqual({});
  });

  it('priorityFlags bilinen anahtarların bir alt kümesiyle geçer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, priorityFlags: { sibling: true } });
    expect(r.success).toBe(true);
  });

  it('priorityFlags her iki bilinen anahtarla da geçer', () => {
    const r = applicationSchema.safeParse({
      ...validApplication,
      priorityFlags: { sibling: true, staff_child: false },
    });
    expect(r.success).toBe(true);
  });

  it('priorityFlags bilinmeyen bir anahtar taşıdığında Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({
      ...validApplication,
      priorityFlags: { low_income: true },
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçersiz öncelik anahtarı');
  });

  it('note verilmediğinde geçer (opsiyonel)', () => {
    const r = applicationSchema.safeParse(validApplication);
    expect(r.success).toBe(true);
  });

  it('note 500 karakter olduğunda geçer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, note: 'a'.repeat(500) });
    expect(r.success).toBe(true);
  });

  it('note 501 karakter olduğunda Türkçe mesajla düşer', () => {
    const r = applicationSchema.safeParse({ ...validApplication, note: 'a'.repeat(501) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Not en fazla 500 karakter olabilir');
  });

  // G26 Bölüm 4 Görev 3 (D6) — rıza alanları round-trip: verilince aynen
  // döner; verilmeyince (geri uyum kanıtı — mevcut fikstürler bu dört alanı
  // HİÇ içermiyor) false/'panel' default'ları oluşur.
  describe('rıza alanları (G26 Bölüm 4 Görev 3)', () => {
    it('dört alan verilince aynen döner', () => {
      const r = applicationSchema.safeParse({
        ...validApplication,
        consentKvkkAydinlatma: true,
        consentPhoto: true,
        consentHealthData: false,
        consentChannel: 'paper',
      });
      expect(r.success).toBe(true);
      if (r.success) {
        expect(r.data.consentKvkkAydinlatma).toBe(true);
        expect(r.data.consentPhoto).toBe(true);
        expect(r.data.consentHealthData).toBe(false);
        expect(r.data.consentChannel).toBe('paper');
      }
    });

    it("dört alan verilmeyince false/'panel' default'larına düşer (geri uyum — validApplication bu alanları içermiyor)", () => {
      const r = applicationSchema.safeParse(validApplication);
      expect(r.success).toBe(true);
      if (r.success) {
        expect(r.data.consentKvkkAydinlatma).toBe(false);
        expect(r.data.consentPhoto).toBe(false);
        expect(r.data.consentHealthData).toBe(false);
        expect(r.data.consentChannel).toBe('panel');
      }
    });

    it("consentChannel 'sms' gibi geçersiz bir değer Türkçe mesajla düşer", () => {
      const r = applicationSchema.safeParse({ ...validApplication, consentChannel: 'sms' });
      expect(r.success).toBe(false);
      if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir kanal seçin');
    });
  });
});

// G45 Faz 3 Görev 7 (E19) — applicationV2Schema burada TAŞINDI olarak test
// edilir (önceki konumu: o tarihte application-form-dialog.tsx:101-156, dosya-yerel ve
// HİÇ TEST EDİLMİYORDU — dialog Görev 11'de silinecek, taşınmazsa istemci v2
// doğrulaması sessizce kaybolurdu). Her `superRefine` kuralı için pozitif +
// negatif assert (gorev-7-brief.md Adım 2 zorunluluğu; gorev-7-report.md'nin
// "Adım 1" kural listesiyle bire bir eşleşir).
describe('@shared/lottery — applicationV2Schema (G45 Faz 3 Görev 7, E19)', () => {
  const validApplicationV2 = {
    ...validApplication,
    lotteryPosition: 'havuz' as const,
    positionReasonCode: null as string | null,
    positionNote: null as string | null,
    ageGroupKeyOverride: null as string | null,
    specialEducation: false,
    preferredClassIds: [] as string[],
  };

  it('geçerli v2 başvuru (havuz, gerekçesiz) kabul edilir', () => {
    const r = applicationV2Schema.safeParse(validApplicationV2);
    expect(r.success).toBe(true);
  });

  it('applicationSchema temel kuralları extend() SONRASI da geçerli kalır (childFirstName boş → "Ad gerekli")', () => {
    const r = applicationV2Schema.safeParse({ ...validApplicationV2, childFirstName: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'Ad gerekli')).toBe(true);
  });

  describe('lotteryPosition (temel alan)', () => {
    it('LOTTERY_POSITIONS üç değeri kapsar (havuz/dogrudan/havuz_disi) — applications.lottery_position CHECK kısıtıyla bire bir', () => {
      expect(LOTTERY_POSITIONS).toEqual(['havuz', 'dogrudan', 'havuz_disi']);
    });

    it("LOTTERY_POSITIONS dışında bir değer 'Geçerli bir kura konumu seçin' mesajıyla düşer", () => {
      const r = applicationV2Schema.safeParse({ ...validApplicationV2, lotteryPosition: 'gecersiz' });
      expect(r.success).toBe(false);
      if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir kura konumu seçin');
    });
  });

  describe('positionNote (temel alan — max 500)', () => {
    it('500 karakter kabul edilir (dogrudan + okul_karari gerekçesiyle, not ZORUNLU olduğundan)', () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'okul_karari',
        positionNote: 'a'.repeat(500),
      });
      expect(r.success).toBe(true);
    });

    it('501 karakter Türkçe mesajla düşer', () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'okul_karari',
        positionNote: 'a'.repeat(501),
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.error.issues.some((i) => i.message === 'Not en fazla 500 karakter olabilir')).toBe(true);
      }
    });
  });

  describe('specialEducation (temel alan — zorunlu boolean)', () => {
    it('alan hiç verilmeyince zod required hatasıyla düşer', () => {
      const rest: Record<string, unknown> = { ...validApplicationV2 };
      delete rest.specialEducation;
      const r = applicationV2Schema.safeParse(rest);
      expect(r.success).toBe(false);
    });
  });

  describe('Kural A — lotteryPosition × positionReasonCode eşleşmesi', () => {
    it('havuz + positionReasonCode=null → geçer', () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'havuz',
        positionReasonCode: null,
      });
      expect(r.success).toBe(true);
    });

    it("havuz + herhangi bir gerekçe kodu → 'Havuzda gerekçe seçilemez'", () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'havuz',
        positionReasonCode: 'diger',
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(
          r.error.issues.some((i) => i.message === 'Havuzda gerekçe seçilemez' && i.path[0] === 'positionReasonCode'),
        ).toBe(true);
      }
    });

    it.each(DOGRUDAN_REASON_CODES)('dogrudan + %s (DOGRUDAN_REASON_CODES üyesi) → geçer', (kod) => {
      const positionNote = kod === 'okul_karari' || kod === 'diger' ? 'not' : null;
      const ozelEgitim = kod === 'ozel_egitim';
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: kod,
        positionNote,
        specialEducation: ozelEgitim,
        ...(ozelEgitim ? { consentHealthData: true } : {}),
      });
      expect(r.success).toBe(true);
    });

    it("dogrudan + null gerekçe → 'Bir gerekçe seç'", () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: null,
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.error.issues.some((i) => i.message === 'Bir gerekçe seç' && i.path[0] === 'positionReasonCode')).toBe(
          true,
        );
      }
    });

    it("dogrudan + HAVUZ_DISI_REASON_CODES'a özgü bir kod ('yas_disi') → 'Bir gerekçe seç' (kümeler AYRI)", () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'yas_disi',
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.error.issues.some((i) => i.message === 'Bir gerekçe seç' && i.path[0] === 'positionReasonCode')).toBe(
          true,
        );
      }
    });

    it.each(HAVUZ_DISI_REASON_CODES)('havuz_disi + %s (HAVUZ_DISI_REASON_CODES üyesi) → geçer', (kod) => {
      const positionNote = kod === 'okul_karari' || kod === 'diger' ? 'not' : null;
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'havuz_disi',
        positionReasonCode: kod,
        positionNote,
      });
      expect(r.success).toBe(true);
    });

    it("havuz_disi + null gerekçe → 'Bir gerekçe seç'", () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'havuz_disi',
        positionReasonCode: null,
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.error.issues.some((i) => i.message === 'Bir gerekçe seç' && i.path[0] === 'positionReasonCode')).toBe(
          true,
        );
      }
    });

    it("havuz_disi + DOGRUDAN_REASON_CODES'a özgü bir kod ('sehit_gazi') → 'Bir gerekçe seç' (kümeler AYRI)", () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'havuz_disi',
        positionReasonCode: 'sehit_gazi',
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.error.issues.some((i) => i.message === 'Bir gerekçe seç' && i.path[0] === 'positionReasonCode')).toBe(
          true,
        );
      }
    });
  });

  describe("Kural B — 'okul_karari'/'diger' gerekçesinde positionNote ZORUNLU", () => {
    it("dogrudan + okul_karari + not YOK → 'Bu gerekçe için not girilmesi gerekir'", () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'okul_karari',
        positionNote: null,
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(
          r.error.issues.some(
            (i) => i.message === 'Bu gerekçe için not girilmesi gerekir' && i.path[0] === 'positionNote',
          ),
        ).toBe(true);
      }
    });

    it('dogrudan + diger + not YOK → aynı mesajla düşer', () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'diger',
        positionNote: null,
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.error.issues.some((i) => i.message === 'Bu gerekçe için not girilmesi gerekir')).toBe(true);
      }
    });

    it('dogrudan + okul_karari + not VAR → geçer', () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'okul_karari',
        positionNote: 'Müdür onayı ile',
      });
      expect(r.success).toBe(true);
    });

    it("dogrudan + not GEREKTİRMEYEN bir kod ('sehit_gazi') + not YOK → geçer (not zorunlu DEĞİL)", () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'sehit_gazi',
        positionNote: null,
      });
      expect(r.success).toBe(true);
    });
  });

  describe('Kural C — ageGroupKeyOverride', () => {
    it("dogrudan DIŞINDA (havuz_disi) herhangi bir override değeri → 'Yaş grubu yalnız doğrudan yerleştirmede elle girilebilir'", () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'havuz_disi',
        positionReasonCode: 'yas_disi',
        ageGroupKeyOverride: 'bes_yas',
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(
          r.error.issues.some(
            (i) =>
              i.message === 'Yaş grubu yalnız doğrudan yerleştirmede elle girilebilir' &&
              i.path[0] === 'ageGroupKeyOverride',
          ),
        ).toBe(true);
      }
    });

    it('dogrudan + geçerli desen (küçük harf/rakam/alt çizgi, ≤20) → geçer', () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'sehit_gazi',
        ageGroupKeyOverride: 'bes_yas_2',
      });
      expect(r.success).toBe(true);
    });

    it("dogrudan + desene UYMAYAN değer (büyük harf) → 'Küçük harf, rakam ve alt çizgiden oluşmalı (en fazla 20 karakter)'", () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'sehit_gazi',
        ageGroupKeyOverride: 'BesYas',
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(
          r.error.issues.some(
            (i) =>
              i.message === 'Küçük harf, rakam ve alt çizgiden oluşmalı (en fazla 20 karakter)' &&
              i.path[0] === 'ageGroupKeyOverride',
          ),
        ).toBe(true);
      }
    });

    it('null override HİÇBİR kuralı tetiklemez (dogrudan DIŞINDA bile)', () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'havuz',
        ageGroupKeyOverride: null,
      });
      expect(r.success).toBe(true);
    });
  });

  describe('Kural D — specialEducation ⇒ consentHealthData', () => {
    it('specialEducation=true + consentHealthData=true → geçer', () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        specialEducation: true,
        consentHealthData: true,
      });
      expect(r.success).toBe(true);
    });

    it("specialEducation=true + consentHealthData=false → 'Sağlık verisi işleme rızası olmadan işaretlenemez'", () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        specialEducation: true,
        consentHealthData: false,
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(
          r.error.issues.some(
            (i) => i.message === 'Sağlık verisi işleme rızası olmadan işaretlenemez' && i.path[0] === 'specialEducation',
          ),
        ).toBe(true);
      }
    });

    it('specialEducation=false → consentHealthData durumundan BAĞIMSIZ geçer', () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        specialEducation: false,
        consentHealthData: false,
      });
      expect(r.success).toBe(true);
    });
  });

  describe("Kural E — positionReasonCode='ozel_egitim' ⇒ specialEducation VE consentHealthData", () => {
    it('ozel_egitim + specialEducation=true + consentHealthData=true → geçer', () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'ozel_egitim',
        specialEducation: true,
        consentHealthData: true,
      });
      expect(r.success).toBe(true);
    });

    it("ozel_egitim + specialEducation=false → 'Özel eğitim gerekçesi, özel eğitim işaretini ve sağlık verisi rızasını gerektirir'", () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'ozel_egitim',
        specialEducation: false,
        consentHealthData: true,
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(
          r.error.issues.some(
            (i) =>
              i.message === 'Özel eğitim gerekçesi, özel eğitim işaretini ve sağlık verisi rızasını gerektirir' &&
              i.path[0] === 'positionReasonCode',
          ),
        ).toBe(true);
      }
    });

    // Mutasyon kanıtı (gorev-7-brief.md Adım 5) BU TESTLE YAPILIR: Kural D'nin
    // superRefine bloğu geçici olarak kaldırılıp bu test AYRI çalıştırıldığında
    // 'Sağlık verisi işleme rızası olmadan işaretlenemez' issue'su KAYBOLUR —
    // ampirik kanıt gorev-7-report.md'de.
    it('ozel_egitim + specialEducation=true + consentHealthData=false → Kural D VE Kural E AYNI ANDA düşer (iki ayrı issue)', () => {
      const r = applicationV2Schema.safeParse({
        ...validApplicationV2,
        lotteryPosition: 'dogrudan',
        positionReasonCode: 'ozel_egitim',
        specialEducation: true,
        consentHealthData: false,
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        const messages = r.error.issues.map((i) => i.message);
        expect(messages).toContain('Sağlık verisi işleme rızası olmadan işaretlenemez');
        expect(messages).toContain('Özel eğitim gerekçesi, özel eğitim işaretini ve sağlık verisi rızasını gerektirir');
      }
    });
  });
});

describe('@shared/lottery — enrollSchema', () => {
  const validAppId = '123e4567-e89b-12d3-a456-426614174000';
  const validClassId = '223e4567-e89b-12d3-a456-426614174001';

  it('geçerli uuid çifti kabul edilir', () => {
    const r = enrollSchema.safeParse({ applicationId: validAppId, classId: validClassId });
    expect(r.success).toBe(true);
  });

  it('geçersiz applicationId (uuid değil) düşer', () => {
    const r = enrollSchema.safeParse({ applicationId: 'gecersiz', classId: validClassId });
    expect(r.success).toBe(false);
  });

  it('classId eksik olduğunda düşer', () => {
    const r = enrollSchema.safeParse({ applicationId: validAppId });
    expect(r.success).toBe(false);
  });
});

// ════════════════════════════════════════════════════════════════════
// verifyLotteryIntegrity — SABİT fikstür (3 başvuru + 3 sonuç, elle kurulmuş).
// Beklenen hash'ler İKİ BAĞIMSIZ yolla üretildi: node:crypto (createHash) ile
// kanonik metinden elle hesaplandı VE gerçek verifyLotteryIntegrity (WebCrypto/
// crypto.subtle) çağrısıyla doğrulandı (ikisi eşleşti) — task-9-report.md'de
// üretim script'i ve çıktısı belgelendi. Mühür (20260803130000_kura_rpc.sql
// başlık yorumu) ile birebir aynı SQL-üretimli değerlerle de canlı DB deneyinde
// çapraz doğrulandı (task-9-report.md §Canlı Çapraz Kanıt).
// ════════════════════════════════════════════════════════════════════

const FIXTURE_SEED_HEX = 'a1'.repeat(32);
const FIXTURE_SEED_HASH = '52fe6094743bfd4f9be4321d98adc7e23c1ab622b0ba830e271d1ee1cbfd7850';

// KASITLI KARIŞIK sıra (id-ASC DEĞİL) — doğrulayıcının KENDİSİ id::text ASC'e
// göre sıralayıp kanonikleştirdiğini kanıtlar (çağıranın verdiği sıradan bağımsız).
const FIXTURE_PAYLOAD: CanonicalApplication[] = [
  {
    id: '00000000-0000-4000-8000-000000000003',
    first_name: 'Cocuk',
    last_name: 'Uc',
    birth_date: '2023-03-03',
    priority_flags: {},
  },
  {
    id: '00000000-0000-4000-8000-000000000001',
    first_name: 'Cocuk',
    last_name: 'Bir',
    birth_date: '2023-01-01',
    priority_flags: { sibling: true },
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    first_name: 'Cocuk',
    last_name: 'Iki',
    birth_date: '2023-02-02',
    priority_flags: { staff_child: true, sibling: false },
  },
];
const FIXTURE_PAYLOAD_HASH = 'b997f44c92a8405759e31d28680197713f0f0f9f5f904d1be885c30242208823';

// KASITLI KARIŞIK sıra (rank-ASC DEĞİL).
const FIXTURE_RESULTS: CanonicalResult[] = [
  { rank: 3, application_id: '00000000-0000-4000-8000-000000000002', outcome: 'reserve' as const },
  { rank: 1, application_id: '00000000-0000-4000-8000-000000000001', outcome: 'placed' as const },
  { rank: 2, application_id: '00000000-0000-4000-8000-000000000003', outcome: 'placed' as const },
];
const FIXTURE_RESULT_HASH = '9f39c125b7ce1ec7800fa5a32f55b1762e0a0ed73c982cda39e909cf626eb3de';

describe('@shared/lottery — verifyLotteryIntegrity', () => {
  it('doğru seedHash ile seedOk:true döner', async () => {
    const r = await verifyLotteryIntegrity({ seedHex: FIXTURE_SEED_HEX, seedHash: FIXTURE_SEED_HASH });
    expect(r.seedOk).toBe(true);
  });

  it('büyük/küçük harf FARK ETMEZ (hex hash case-insensitive karşılaştırılır)', async () => {
    const r = await verifyLotteryIntegrity({
      seedHex: FIXTURE_SEED_HEX,
      seedHash: FIXTURE_SEED_HASH.toUpperCase(),
    });
    expect(r.seedOk).toBe(true);
  });

  it('yanlış seedHash ile seedOk:false döner', async () => {
    const r = await verifyLotteryIntegrity({
      seedHex: FIXTURE_SEED_HEX,
      seedHash: 'a'.repeat(64),
    });
    expect(r.seedOk).toBe(false);
  });

  it('payload/results verilmediğinde payloadOk/resultOk NULL döner (hesaplanamadı)', async () => {
    const r = await verifyLotteryIntegrity({ seedHex: FIXTURE_SEED_HEX, seedHash: FIXTURE_SEED_HASH });
    expect(r.payloadOk).toBeNull();
    expect(r.resultOk).toBeNull();
  });

  it('payload verilip payloadHash verilmediğinde payloadOk NULL kalır', async () => {
    const r = await verifyLotteryIntegrity({
      seedHex: FIXTURE_SEED_HEX,
      seedHash: FIXTURE_SEED_HASH,
      payload: FIXTURE_PAYLOAD,
    });
    expect(r.payloadOk).toBeNull();
  });

  it('doğru payload + payloadHash (karışık sırayla verilse bile) payloadOk:true döner', async () => {
    const r = await verifyLotteryIntegrity({
      seedHex: FIXTURE_SEED_HEX,
      seedHash: FIXTURE_SEED_HASH,
      payload: FIXTURE_PAYLOAD,
      payloadHash: FIXTURE_PAYLOAD_HASH,
    });
    expect(r.payloadOk).toBe(true);
  });

  it('payload bir karakter oynatılmış hash ile payloadOk:false döner', async () => {
    const tampered = FIXTURE_PAYLOAD_HASH.slice(0, -1) + (FIXTURE_PAYLOAD_HASH.endsWith('3') ? '4' : '3');
    const r = await verifyLotteryIntegrity({
      seedHex: FIXTURE_SEED_HEX,
      seedHash: FIXTURE_SEED_HASH,
      payload: FIXTURE_PAYLOAD,
      payloadHash: tampered,
    });
    expect(r.payloadOk).toBe(false);
  });

  it('payload içeriği (bir başvurunun adı) oynatıldığında AYNI hash artık uyuşmaz', async () => {
    const mutatedPayload = FIXTURE_PAYLOAD.map((app) =>
      app.id.endsWith('001') ? { ...app, first_name: 'Baska' } : app,
    );
    const r = await verifyLotteryIntegrity({
      seedHex: FIXTURE_SEED_HEX,
      seedHash: FIXTURE_SEED_HASH,
      payload: mutatedPayload,
      payloadHash: FIXTURE_PAYLOAD_HASH,
    });
    expect(r.payloadOk).toBe(false);
  });

  it('doğru results + resultHash (karışık sırayla verilse bile) resultOk:true döner', async () => {
    const r = await verifyLotteryIntegrity({
      seedHex: FIXTURE_SEED_HEX,
      seedHash: FIXTURE_SEED_HASH,
      results: FIXTURE_RESULTS,
      resultHash: FIXTURE_RESULT_HASH,
    });
    expect(r.resultOk).toBe(true);
  });

  it('result bir karakter oynatılmış hash ile resultOk:false döner', async () => {
    const tampered = FIXTURE_RESULT_HASH.slice(0, -1) + (FIXTURE_RESULT_HASH.endsWith('e') ? 'f' : 'e');
    const r = await verifyLotteryIntegrity({
      seedHex: FIXTURE_SEED_HEX,
      seedHash: FIXTURE_SEED_HASH,
      results: FIXTURE_RESULTS,
      resultHash: tampered,
    });
    expect(r.resultOk).toBe(false);
  });

  it('tam fikstür (seed+payload+results birlikte) üçü de true döner', async () => {
    const r = await verifyLotteryIntegrity({
      seedHex: FIXTURE_SEED_HEX,
      seedHash: FIXTURE_SEED_HASH,
      payload: FIXTURE_PAYLOAD,
      payloadHash: FIXTURE_PAYLOAD_HASH,
      results: FIXTURE_RESULTS,
      resultHash: FIXTURE_RESULT_HASH,
    });
    expect(r).toEqual({ seedOk: true, payloadOk: true, resultOk: true });
  });
});
