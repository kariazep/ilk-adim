import { describe, it, expect } from 'vitest';
import { criteriaV2Schema, PRIORITY_FLAG_KEYS_V2, LOTTERY_TEMPLATE_KEYS } from '@shared/lottery';
import { LOTTERY_TEMPLATES } from '@shared/lottery-templates';

// G41 Kura v2 (Görev 3) — @shared/lottery:criteriaV2Schema +
// @shared/lottery-templates. Spec docs/superpowers/specs/2026-08-27-kura-v2-design.md
// §4.5 (şema AYNEN) + §2 (şablon aralıkları/katmanları). Pozitif/negatif
// matris: her refine/alan kapısı için EN AZ 1 negatif örnek (lottery.test.ts
// v1 criteriaSchema emsali — `r.error.issues[0]?.message` assert kalıbı).

const SINIF_1 = '00000000-0000-4000-8000-000000000101';
const SINIF_2 = '00000000-0000-4000-8000-000000000102';
const SINIF_3 = '00000000-0000-4000-8000-000000000103';
const SINIF_4 = '00000000-0000-4000-8000-000000000104';

function gecerliKriter(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 2,
    template: 'resmi',
    reference_date: '2027-09-30',
    show_initials: false,
    age_groups: [
      {
        key: 'bes_yas',
        label: '5 Yaş',
        min_months: 57,
        max_months: 71,
        quota: 20,
        reserve_count: 5,
        class_ids: [SINIF_1],
      },
      {
        key: 'dort_yas',
        label: '4 Yaş',
        min_months: 45,
        max_months: 56,
        quota: 20,
        reserve_count: 5,
        class_ids: [SINIF_2],
      },
      {
        key: 'uc_yas',
        label: '3 Yaş',
        min_months: 36,
        max_months: 44,
        quota: 20,
        reserve_count: 5,
        class_ids: [SINIF_3],
      },
    ],
    priority_tiers: [['deferred_first_grade'], ['in_catchment']],
    family_unit: true,
    balance: { gender: true, age: false },
    inclusion_max_per_class: 2,
    class_capacity_max: 20,
    tie_note: 'Eşitlik doğum tarihi küçük olana göre çözülür',
    ...overrides,
  };
}

describe('@shared/lottery — LOTTERY_TEMPLATE_KEYS / PRIORITY_FLAG_KEYS_V2 sabitleri', () => {
  it('LOTTERY_TEMPLATE_KEYS tam olarak ozel/resmi içerir', () => {
    expect(LOTTERY_TEMPLATE_KEYS).toEqual(['ozel', 'resmi']);
  });

  it('PRIORITY_FLAG_KEYS_V2 spec §4.5 kümesini AYNEN içerir', () => {
    expect(PRIORITY_FLAG_KEYS_V2).toEqual(['deferred_first_grade', 'in_catchment', 'sibling', 'staff_child']);
  });
});

describe('@shared/lottery — criteriaV2Schema (pozitif)', () => {
  it('geçerli tam kriter kabul edilir', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter());
    expect(r.success).toBe(true);
  });

  it('B15-ii (düzeltme turu 1): class_ids BÜYÜK harfli girilse bile küçük harfe normalize edilir (SQL save_lottery ile AYNI kanonik biçim)', () => {
    // SINIF_1 yalnız RAKAM taşır (upper/lower farksız) — küçük/büyük harf
    // farkını GERÇEKTEN sınamak için hex HARFLİ bir uuid gerekli.
    const kucukHarfli = '00000000-0000-4000-8000-0000000000ab';
    const buyukHarfli = kucukHarfli.toUpperCase();
    const girdi = gecerliKriter({
      age_groups: [
        { key: 'bes_yas', label: '5 Yaş', min_months: 57, max_months: 71, quota: 20, reserve_count: 5, class_ids: [buyukHarfli] },
      ],
    });
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.age_groups[0].class_ids).toEqual([kucukHarfli]);
      expect(r.data.age_groups[0].class_ids[0]).not.toBe(buyukHarfli);
    }
  });

  it('show_initials verilmediğinde varsayılan false üretir', () => {
    const girdi = gecerliKriter();
    delete girdi.show_initials;
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.show_initials).toBe(false);
  });

  it('inclusion_max_per_class verilmediğinde varsayılan 2 üretir', () => {
    const girdi = gecerliKriter();
    delete girdi.inclusion_max_per_class;
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.inclusion_max_per_class).toBe(2);
  });

  it('class_capacity_max verilmediğinde varsayılan 20 üretir', () => {
    const girdi = gecerliKriter();
    delete girdi.class_capacity_max;
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.class_capacity_max).toBe(20);
  });

  it('tie_note verilmediğinde undefined kalır (zorunlu DEĞİL)', () => {
    const girdi = gecerliKriter();
    delete girdi.tie_note;
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.tie_note).toBeUndefined();
  });

  it('tie_note tam 200 karakter olduğunda geçer', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ tie_note: 'a'.repeat(200) }));
    expect(r.success).toBe(true);
  });

  it('age_groups tam 6 grup olduğunda geçer (üst sınır dahil)', () => {
    const girdi = gecerliKriter({
      age_groups: [
        { key: 'g1', label: 'G1', min_months: 66, max_months: 71, quota: 5, reserve_count: 1, class_ids: [SINIF_1] },
        { key: 'g2', label: 'G2', min_months: 60, max_months: 65, quota: 5, reserve_count: 1, class_ids: [SINIF_2] },
        { key: 'g3', label: 'G3', min_months: 54, max_months: 59, quota: 5, reserve_count: 1, class_ids: [SINIF_3] },
        { key: 'g4', label: 'G4', min_months: 48, max_months: 53, quota: 5, reserve_count: 1, class_ids: [SINIF_4] },
        {
          key: 'g5',
          label: 'G5',
          min_months: 42,
          max_months: 47,
          quota: 5,
          reserve_count: 1,
          class_ids: ['00000000-0000-4000-8000-000000000105'],
        },
        {
          key: 'g6',
          label: 'G6',
          min_months: 36,
          max_months: 41,
          quota: 5,
          reserve_count: 1,
          class_ids: ['00000000-0000-4000-8000-000000000106'],
        },
      ],
    });
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(true);
  });

  it('priority_tiers tam 5 katman olduğunda geçer', () => {
    const r = criteriaV2Schema.safeParse(
      gecerliKriter({
        priority_tiers: [['deferred_first_grade'], ['in_catchment'], ['sibling'], ['staff_child'], ['sibling', 'staff_child']],
      }),
    );
    expect(r.success).toBe(true);
  });

  it('priority_tiers BOŞ dizi (katman yok) kabul edilir', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ priority_tiers: [] }));
    expect(r.success).toBe(true);
  });
});

describe('@shared/lottery — criteriaV2Schema (negatif — alan bazlı, en az 1/kapı)', () => {
  it('version 1 olduğunda düşer (literal 2 zorunlu)', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ version: 1 }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Kriter sürümü 2 olmalı');
  });

  it('template bilinmeyen bir değer olduğunda düşer', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ template: 'diger' }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir şablon seçin');
  });

  it('reference_date geçersiz takvim günü olduğunda düşer', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ reference_date: '2027-02-30' }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir referans tarihi girin (YYYY-AA-GG)');
  });

  it('age_groups boş dizi olduğunda düşer (en az 1)', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ age_groups: [] }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En az bir yaş grubu gerekli');
  });

  it('age_groups 7. grup eklendiğinde düşer (en fazla 6)', () => {
    // 7 grubun HER BİRİ kendi başına (alan/aralık) GEÇERLİ tutulur — aksi
    // halde base şema zaten başka bir kapıdan (item refine vb.) düşer ve
    // superRefine (dolayısıyla BU testin hedeflediği .max(6) mesajı DIŞINDA
    // bir issues[0] sırası) belirsizleşir. Tek beklenen hata: dizi uzunluğu.
    const fazlaGrup = [
      { key: 'g1', label: 'G1', min_months: 66, max_months: 71, quota: 5, reserve_count: 1, class_ids: [SINIF_1] },
      { key: 'g2', label: 'G2', min_months: 60, max_months: 65, quota: 5, reserve_count: 1, class_ids: [SINIF_2] },
      { key: 'g3', label: 'G3', min_months: 54, max_months: 59, quota: 5, reserve_count: 1, class_ids: [SINIF_3] },
      { key: 'g4', label: 'G4', min_months: 48, max_months: 53, quota: 5, reserve_count: 1, class_ids: [SINIF_4] },
      {
        key: 'g5',
        label: 'G5',
        min_months: 42,
        max_months: 47,
        quota: 5,
        reserve_count: 1,
        class_ids: ['00000000-0000-4000-8000-000000000105'],
      },
      {
        key: 'g6',
        label: 'G6',
        min_months: 36,
        max_months: 41,
        quota: 5,
        reserve_count: 1,
        class_ids: ['00000000-0000-4000-8000-000000000106'],
      },
      {
        key: 'g7',
        label: 'G7',
        min_months: 24,
        max_months: 35,
        quota: 5,
        reserve_count: 1,
        class_ids: ['00000000-0000-4000-8000-000000000107'],
      },
    ];
    const r = criteriaV2Schema.safeParse(gecerliKriter({ age_groups: fazlaGrup }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En fazla 6 yaş grubu olabilir');
  });

  it('age_groups[].key büyük harf içerdiğinde düşer (regex)', () => {
    const girdi = gecerliKriter();
    (girdi.age_groups as Record<string, unknown>[])[0].key = 'BesYas';
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe(
        'Grup anahtarı küçük harf, rakam ve alt çizgiden oluşmalı (en fazla 20 karakter)',
      );
    }
  });

  it('age_groups[].label 41 karakter olduğunda düşer', () => {
    const girdi = gecerliKriter();
    (girdi.age_groups as Record<string, unknown>[])[0].label = 'a'.repeat(41);
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Grup adı en fazla 40 karakter olabilir');
  });

  it('age_groups[].min_months > max_months olduğunda düşer (item refine)', () => {
    const girdi = gecerliKriter();
    (girdi.age_groups as Record<string, unknown>[])[2] = {
      key: 'uc_yas',
      label: '3 Yaş',
      min_months: 50,
      max_months: 44,
      quota: 20,
      reserve_count: 5,
      class_ids: [SINIF_3],
    };
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Alt ay sınırı üst ay sınırından büyük olamaz');
  });

  it('age_groups[].quota 0 olduğunda düşer', () => {
    const girdi = gecerliKriter();
    (girdi.age_groups as Record<string, unknown>[])[0].quota = 0;
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Kontenjan en az 1 olmalı');
  });

  it('age_groups[].reserve_count negatif olduğunda düşer', () => {
    const girdi = gecerliKriter();
    (girdi.age_groups as Record<string, unknown>[])[0].reserve_count = -1;
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Yedek sayısı negatif olamaz');
  });

  it('age_groups[].class_ids boş dizi olduğunda düşer (en az 1)', () => {
    const girdi = gecerliKriter();
    (girdi.age_groups as Record<string, unknown>[])[0].class_ids = [];
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En az bir sınıf seçilmeli');
  });

  it('age_groups[].class_ids geçersiz uuid içerdiğinde düşer', () => {
    const girdi = gecerliKriter();
    (girdi.age_groups as Record<string, unknown>[])[0].class_ids = ['gecersiz-id'];
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir sınıf seçin');
  });

  it('priority_tiers 6. katman eklendiğinde düşer (en fazla 5)', () => {
    const r = criteriaV2Schema.safeParse(
      gecerliKriter({
        priority_tiers: [['sibling'], ['sibling'], ['sibling'], ['sibling'], ['sibling'], ['sibling']],
      }),
    );
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('En fazla 5 katman olabilir');
  });

  it('priority_tiers içi BOŞ katman (iç dizi min 1) düştüğünde düşer', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ priority_tiers: [[]] }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Katman en az bir öncelik anahtarı içermeli');
  });

  it('priority_tiers bilinmeyen bir anahtar içerdiğinde düşer', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ priority_tiers: [['low_income']] }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir öncelik anahtarı seçin');
  });

  it('priority_tiers aynı katmanda TEKRAR eden anahtar (tekrarsız kapısı) düştüğünde düşer', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ priority_tiers: [['sibling', 'sibling']] }));
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Aynı katman içinde bir öncelik anahtarı tekrar edemez');
    }
  });

  it('family_unit yanlış tipte olduğunda düşer', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ family_unit: 'evet' }));
    expect(r.success).toBe(false);
  });

  it('balance eksik alan içerdiğinde düşer (strictObject — age zorunlu)', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ balance: { gender: true } }));
    expect(r.success).toBe(false);
  });

  it('balance bilinmeyen alt-alan içerdiğinde düşer (strictObject)', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ balance: { gender: true, age: false, extra: 1 } }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçersiz denge alanı');
  });

  it('inclusion_max_per_class 11 olduğunda düşer (en fazla 10)', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ inclusion_max_per_class: 11 }));
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Sınıf başına kaynaştırma sayısı en fazla 10 olabilir');
    }
  });

  it('class_capacity_max 0 olduğunda düşer (en az 1)', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ class_capacity_max: 0 }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Sınıf kapasitesi en az 1 olmalı');
  });

  it('class_capacity_max 41 olduğunda düşer (en fazla 40)', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ class_capacity_max: 41 }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Sınıf kapasitesi en fazla 40 olabilir');
  });

  it('tie_note 201 karakter olduğunda düşer', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ tie_note: 'a'.repeat(201) }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Eşitlik notu en fazla 200 karakter olabilir');
  });

  it('bilinmeyen üst-seviye anahtar düştüğünde düşer (strictObject)', () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ ekstraAlan: 'x' }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçersiz kriter anahtarı');
  });
});

describe('@shared/lottery — criteriaV2Schema (negatif — üst-düzey superRefine, 4 kural)', () => {
  it("(a) max_months KESİN AZALAN değilse (eşit) düşer", () => {
    const girdi = gecerliKriter();
    (girdi.age_groups as Record<string, unknown>[])[1].max_months = 71; // bes_yas ile EŞİT
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Yaş grupları üst ay sınırına göre büyükten küçüğe sıralanmalı');
      expect(r.error.issues[0]?.path).toEqual(['age_groups', 1, 'max_months']);
    }
  });

  it('(a) max_months ARTAN sıradaysa düşer (grup sırası tersten verildi)', () => {
    const girdi = gecerliKriter();
    const gruplar = girdi.age_groups as Record<string, unknown>[];
    girdi.age_groups = [gruplar[2], gruplar[1], gruplar[0]]; // 36-44, 45-56, 57-71 — ARTAN
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Yaş grupları üst ay sınırına göre büyükten küçüğe sıralanmalı');
    }
  });

  it('(b) aralıklar ÇAKIŞIYORSA düşer (üst sınır azalan olsa bile)', () => {
    const girdi = gecerliKriter({
      age_groups: [
        { key: 'g1', label: 'G1', min_months: 40, max_months: 71, quota: 5, reserve_count: 1, class_ids: [SINIF_1] },
        { key: 'g2', label: 'G2', min_months: 20, max_months: 56, quota: 5, reserve_count: 1, class_ids: [SINIF_2] },
      ],
    });
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Yaş grubu ay aralıkları birbiriyle çakışamaz');
  });

  it('(c0) aynı sınıf AYNI yaş grubunun class_ids dizisinde İKİ KEZ geçtiğinde düşer', () => {
    const girdi = gecerliKriter();
    (girdi.age_groups as Record<string, unknown>[])[0].class_ids = [SINIF_1, SINIF_1];
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Aynı yaş grubu içinde bir sınıf tekrar edemez');
  });

  it('(c) aynı sınıf İKİ FARKLI yaş grubunda geçtiğinde düşer', () => {
    const girdi = gecerliKriter();
    (girdi.age_groups as Record<string, unknown>[])[1].class_ids = [SINIF_1]; // dort_yas'a bes_yas'ın sınıfı
    const r = criteriaV2Schema.safeParse(girdi);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Bir sınıf birden fazla yaş grubuna atanamaz');
  });

  it("(d) template='ozel' + class_capacity_max=21 olduğunda düşer (ÖÖKY 48(1))", () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ template: 'ozel', class_capacity_max: 21 }));
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe("Özel kurumlarda sınıf kapasitesi 20'yi aşamaz (ÖÖKY 48(1))");
    }
  });

  it("template='ozel' + class_capacity_max=20 (üst sınır DAHİL) geçer", () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ template: 'ozel', class_capacity_max: 20 }));
    expect(r.success).toBe(true);
  });

  it("template='resmi' + class_capacity_max=21 SERBEST (yalnız 'ozel' sınırlanır)", () => {
    const r = criteriaV2Schema.safeParse(gecerliKriter({ template: 'resmi', class_capacity_max: 21 }));
    expect(r.success).toBe(true);
  });
});

describe('@shared/lottery-templates — LOTTERY_TEMPLATES (§2 AYNEN)', () => {
  it("'ozel' şablonu 4 yaş grubu taşır (bes_yas/dort_yas/uc_yas/iki_yas — 57-71/45-56/36-44/24-35)", () => {
    const gruplar = LOTTERY_TEMPLATES.ozel.age_groups;
    expect(gruplar.map((g) => g.key)).toEqual(['bes_yas', 'dort_yas', 'uc_yas', 'iki_yas']);
    expect(gruplar.map((g) => [g.min_months, g.max_months])).toEqual([
      [57, 71],
      [45, 56],
      [36, 44],
      [24, 35],
    ]);
  });

  it("'resmi' şablonu 3 yaş grubu taşır (bes_yas/dort_yas/uc_yas — 57-71/45-56/36-44)", () => {
    const gruplar = LOTTERY_TEMPLATES.resmi.age_groups;
    expect(gruplar.map((g) => g.key)).toEqual(['bes_yas', 'dort_yas', 'uc_yas']);
    expect(gruplar.map((g) => [g.min_months, g.max_months])).toEqual([
      [57, 71],
      [45, 56],
      [36, 44],
    ]);
  });

  it("'ozel' priority_tiers [['sibling'],['staff_child']]", () => {
    expect(LOTTERY_TEMPLATES.ozel.priority_tiers).toEqual([['sibling'], ['staff_child']]);
  });

  it("'resmi' priority_tiers [['deferred_first_grade'],['in_catchment']]", () => {
    expect(LOTTERY_TEMPLATES.resmi.priority_tiers).toEqual([['deferred_first_grade'], ['in_catchment']]);
  });

  it('her iki şablonun TÜM age_groups.class_ids alanı BOŞ (okul doldurur)', () => {
    for (const anahtar of LOTTERY_TEMPLATE_KEYS) {
      for (const grup of LOTTERY_TEMPLATES[anahtar].age_groups) {
        expect(grup.class_ids).toEqual([]);
      }
    }
  });

  it("'ozel' şablonunun HAM hâli (class_ids BOŞ) criteriaV2Schema'dan GEÇMEZ (class_ids min 1 kapısı)", () => {
    const r = criteriaV2Schema.safeParse(
      gecerliKriter({ template: 'ozel', age_groups: LOTTERY_TEMPLATES.ozel.age_groups }),
    );
    expect(r.success).toBe(false);
  });
});

describe('@shared/lottery-templates — şablon + örnek class_ids birleşimi criteriaV2Schema\'dan GEÇER', () => {
  it("'ozel' şablonu + örnek class_ids ile TAM geçerli kriter üretir", () => {
    const ORNEK_SINIFLAR = [
      '00000000-0000-4000-8000-000000000201',
      '00000000-0000-4000-8000-000000000202',
      '00000000-0000-4000-8000-000000000203',
      '00000000-0000-4000-8000-000000000204',
    ];
    const ageGroups = LOTTERY_TEMPLATES.ozel.age_groups.map((g, i) => ({ ...g, class_ids: [ORNEK_SINIFLAR[i]] }));
    const kriter = gecerliKriter({
      template: 'ozel',
      age_groups: ageGroups,
      priority_tiers: LOTTERY_TEMPLATES.ozel.priority_tiers,
      class_capacity_max: 20,
    });
    const r = criteriaV2Schema.safeParse(kriter);
    expect(r.success).toBe(true);
  });

  it("'resmi' şablonu + örnek class_ids ile TAM geçerli kriter üretir", () => {
    const ORNEK_SINIFLAR = [
      '00000000-0000-4000-8000-000000000301',
      '00000000-0000-4000-8000-000000000302',
      '00000000-0000-4000-8000-000000000303',
    ];
    const ageGroups = LOTTERY_TEMPLATES.resmi.age_groups.map((g, i) => ({ ...g, class_ids: [ORNEK_SINIFLAR[i]] }));
    const kriter = gecerliKriter({
      template: 'resmi',
      age_groups: ageGroups,
      priority_tiers: LOTTERY_TEMPLATES.resmi.priority_tiers,
    });
    const r = criteriaV2Schema.safeParse(kriter);
    expect(r.success).toBe(true);
  });
});
