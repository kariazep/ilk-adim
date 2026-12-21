import { describe, it, expect } from 'vitest';
import {
  buildG41PayloadText,
  buildG41ResultText,
  buildG41AssignmentText,
  g41TierSeedHex,
  lotteryEngine,
  type G41Payload,
  type G41ResultRow,
  type G41Secrets,
} from '@shared/lottery-engine';

// G41 Kura v2 (Görev 6) — `@shared/lottery-engine` (motorun TS ikizi).
// TÜM sabit vektörler supabase/tests/database/97_g41_motor.sql'den (pgTAP,
// TEK KAYNAK — task-6 brief madde 5c) AYNEN kopyalandı; her `it` bloğunun
// yanında karşılık gelen pgTAP assert numarası yorumla belirtilir.
//
// KAPSAM DIŞI (lottery-engine.ts başlık yorumu madde 2/3 ile AYNI gerekçe):
//   - V4 (`g41_months`) — motor bu fonksiyonu HİÇ ÇAĞIRMAZ (payload zaten
//     `age_months`/`bucket` taşır); TS ikizi bu modülün kapsamında DEĞİL.
//   - V8a (`g41_canonical_json`) — zaten `@shared/canonical-json` + kendi
//     test dosyasında (Görev 3) TAM kapsanmış; `lottery_engine` bu fonksiyonu
//     HİÇ ÇAĞIRMAZ. Yeniden kopyalamak TEK KAYNAK ilkesini ihlal ederdi.

const MIX_SEED_HEX_31 = '0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Dağıtım çıktısındaki `class_id` alanını sıyırır — çekiliş çıktısının
 * secrets'ten bağımsızlığını doğrulamak için (BÖLÜM aşağıda). */
function stripClassId(results: readonly G41ResultRow[]): Omit<G41ResultRow, 'class_id'>[] {
  return results.map(({ group, rank, candidate_no, outcome, kind }) => ({ group, rank, candidate_no, outcome, kind }));
}

// ════════════════════════════════════════════════════════════════════
// g41TierSeedHex — pgTAP BÖLÜM F (assert 65-67).
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-engine — g41TierSeedHex', () => {
  it('mix_seed sabit + group=5yas + tier=0 (pgTAP assert 65)', async () => {
    expect(await g41TierSeedHex(MIX_SEED_HEX_31, '5yas', 0)).toBe(
      'a494ea6d475d8e83c3940aeb6e85e377c710f9a51c355433198892b0ebcf5d93',
    );
  });

  it('mix_seed sabit + group=5yas + tier=1 (pgTAP assert 66)', async () => {
    expect(await g41TierSeedHex(MIX_SEED_HEX_31, '5yas', 1)).toBe(
      'a6ebabdafad72f8f90e6fb73f1ad6e9d069dc2931a4cb671f6039d700f0fff76',
    );
  });

  it('mix_seed sabit + group=5yas + tier=10 (pgTAP assert 67)', async () => {
    expect(await g41TierSeedHex(MIX_SEED_HEX_31, '5yas', 10)).toBe(
      '0cdfe5b721e9acb25cbf513086b4c63e364eba11ec7b370fa613978183198b34',
    );
  });
});

// ════════════════════════════════════════════════════════════════════
// buildG41PayloadText + payload_hash + buildG41ResultText — pgTAP BÖLÜM E
// (V8b, assert 58-64).
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-engine — buildG41PayloadText', () => {
  const payload: G41Payload = {
    rules_hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    groups: [
      {
        key: 'uc_yas',
        quota: 2,
        reserve_count: 1,
        direct_count: 1,
        se_count: 0,
        median: 30,
        classes: [{ class_id: '11111111-1111-4111-8111-111111111111', effective_cap: 15 }],
      },
      {
        key: 'dort_yas',
        quota: 1,
        reserve_count: 1,
        direct_count: 0,
        se_count: 1,
        median: 45,
        classes: [{ class_id: '22222222-2222-4222-8222-222222222222', effective_cap: 18 }],
      },
    ],
    entries: [
      {
        no: 1,
        group: 'uc_yas',
        position: 'dogrudan',
        family_no: null,
        together: false,
        class_pref: 'farketmez',
        tier: 1,
        gender: 'female',
        age_months: 28,
        bucket: 'kucuk',
        pref_classes: [],
        name_c: 'aa11',
        se_c: 'bb11',
      },
      {
        no: 2,
        group: 'uc_yas',
        position: 'havuz',
        family_no: 1,
        together: true,
        class_pref: 'ayni',
        tier: 1,
        gender: 'male',
        age_months: 31,
        bucket: 'buyuk',
        pref_classes: ['11111111-1111-4111-8111-111111111111'],
        name_c: 'aa22',
        se_c: 'bb22',
      },
      {
        no: 3,
        group: 'uc_yas',
        position: 'havuz',
        family_no: 1,
        together: true,
        class_pref: 'ayni',
        tier: 1,
        gender: 'female',
        age_months: 29,
        bucket: 'kucuk',
        pref_classes: [],
        name_c: 'aa33',
        se_c: 'bb33',
      },
      {
        no: 4,
        group: 'dort_yas',
        position: 'havuz',
        family_no: null,
        together: false,
        class_pref: 'farketmez',
        tier: 2,
        gender: 'unspecified',
        age_months: 46,
        bucket: 'buyuk',
        pref_classes: [],
        name_c: 'aa44',
        se_c: 'bb44',
      },
      {
        no: 5,
        group: 'dort_yas',
        position: 'havuz',
        family_no: null,
        together: false,
        class_pref: 'ayri',
        tier: 2,
        gender: 'male',
        age_months: 44,
        bucket: 'kucuk',
        pref_classes: ['22222222-2222-4222-8222-222222222222'],
        name_c: 'aa55',
        se_c: 'bb55',
      },
    ],
    requests: [{ no: 4, other_no: 5, kind: 'ayri' }],
  };

  const expectedText = [
    'rules=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    'group=uc_yas|2|1|1|0|30',
    'class=uc_yas|11111111-1111-4111-8111-111111111111|15',
    'group=dort_yas|1|1|0|1|45',
    'class=dort_yas|22222222-2222-4222-8222-222222222222|18',
    'entry=1|uc_yas|dogrudan|-|0|farketmez|1|f|28|k|-|aa11|bb11',
    'entry=2|uc_yas|havuz|1|1|ayni|1|m|31|b|11111111-1111-4111-8111-111111111111|aa22|bb22',
    'entry=3|uc_yas|havuz|1|1|ayni|1|f|29|k|-|aa33|bb33',
    'entry=4|dort_yas|havuz|-|0|farketmez|2|u|46|b|-|aa44|bb44',
    'entry=5|dort_yas|havuz|-|0|ayri|2|m|44|k|22222222-2222-4222-8222-222222222222|aa55|bb55',
    'req=4|5|ayri',
  ].join('\n');

  it('2 grup/5 aday/1 talep sabit vektörü — §5.2 md.5 satır biçimleri AYNEN (pgTAP assert 58)', () => {
    expect(buildG41PayloadText(payload)).toBe(expectedText);
  });

  it('payload_hash = sha256(buildG41PayloadText(...)) — SQL g41_payload_text ile bit-bit AYNI (pgTAP assert 59)', async () => {
    expect(await sha256Hex(buildG41PayloadText(payload))).toBe(
      '9a068a2e7f12d956e733574f3e8a8773670118bb42ebdd667aa5434a74569bc9',
    );
  });

  it('B3: median eksik grup → gecersiz_payload (satır sessizce düşmez, pgTAP assert 61)', () => {
    const bozukPayload = {
      rules_hash: 'a',
      groups: [{ key: 'g1', quota: 1, reserve_count: 0, direct_count: 0, se_count: 0 }],
      entries: [],
      requests: [],
    } as unknown as G41Payload;
    expect(() => buildG41PayloadText(bozukPayload)).toThrow(/gecersiz_payload/);
  });

  it('B3: class_pref eksik aday → gecersiz_payload (pgTAP assert 62)', () => {
    const bozukPayload = {
      rules_hash: 'a',
      groups: [],
      entries: [
        {
          no: 1,
          group: 'g1',
          position: 'havuz',
          together: false,
          tier: 1,
          gender: 'male',
          age_months: 30,
          bucket: 'kucuk',
          name_c: 'x',
          se_c: 'y',
        },
      ],
      requests: [],
    } as unknown as G41Payload;
    expect(() => buildG41PayloadText(bozukPayload)).toThrow(/gecersiz_payload/);
  });

  it('B4: bilinmeyen gender değeri → gecersiz_payload (sessiz "u" maskelemesi YOK, pgTAP assert 63)', () => {
    const bozukPayload: G41Payload = {
      rules_hash: 'a',
      groups: [],
      entries: [
        {
          no: 1,
          group: 'g1',
          position: 'havuz',
          together: false,
          tier: 1,
          gender: 'erkek',
          age_months: 30,
          bucket: 'kucuk',
          class_pref: 'farketmez',
          name_c: 'x',
          se_c: 'y',
        },
      ],
      requests: [],
    };
    expect(() => buildG41PayloadText(bozukPayload)).toThrow(/gecersiz_payload/);
  });

  it('B4: bilinmeyen bucket değeri → gecersiz_payload (sessiz "k" maskelemesi YOK, pgTAP assert 64)', () => {
    const bozukPayload: G41Payload = {
      rules_hash: 'a',
      groups: [],
      entries: [
        {
          no: 1,
          group: 'g1',
          position: 'havuz',
          together: false,
          tier: 1,
          gender: 'male',
          age_months: 30,
          bucket: 'orta',
          class_pref: 'farketmez',
          name_c: 'x',
          se_c: 'y',
        },
      ],
      requests: [],
    };
    expect(() => buildG41PayloadText(bozukPayload)).toThrow(/gecersiz_payload/);
  });
});

describe('@shared/lottery-engine — buildG41ResultText', () => {
  it('§5.4 md.7 satır biçimi AYNEN, dizi sırası korunur (pgTAP assert 60)', () => {
    const results: Pick<G41ResultRow, 'group' | 'rank' | 'candidate_no' | 'outcome' | 'kind'>[] = [
      { group: 'uc_yas', rank: 1, candidate_no: 1, outcome: 'placed', kind: 'dogrudan' },
      { group: 'uc_yas', rank: 2, candidate_no: 2, outcome: 'placed', kind: 'kura' },
      { group: 'uc_yas', rank: 3, candidate_no: 3, outcome: 'placed', kind: 'kura' },
      { group: 'dort_yas', rank: 1, candidate_no: 5, outcome: 'reserve', kind: 'kura' },
    ];
    expect(buildG41ResultText(results)).toBe(
      ['uc_yas|1|1|placed|dogrudan', 'uc_yas|2|2|placed|kura', 'uc_yas|3|3|placed|kura', 'dort_yas|1|5|reserve|kura'].join(
        '\n',
      ),
    );
  });
});

// ════════════════════════════════════════════════════════════════════
// buildG41AssignmentText — pgTAP BÖLÜM J (V7-11a/b, assert 101-102).
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-engine — buildG41AssignmentText', () => {
  const results = [
    { group: 'g1', rank: 1, candidate_no: 1, outcome: 'placed' as const, class_id: 'c1' },
    { group: 'g1', rank: 2, candidate_no: 2, outcome: 'placed' as const, class_id: 'c2' },
  ];

  it('§5.4 md.6 satır biçimi AYNEN — sabit vektör (pgTAP assert 101)', () => {
    expect(buildG41AssignmentText(results)).toBe(['g1|1|1|c1', 'g1|2|2|c2'].join('\n'));
  });

  it('assignment_hash = sha256(buildG41AssignmentText(...)) — Node/pgTAP çapraz doğrulandı (pgTAP assert 102)', async () => {
    expect(await sha256Hex(buildG41AssignmentText(results))).toBe(
      'fed0207f81667946285bf6b93d5b96d2534dcecb3d6db71a363937abfa657725',
    );
  });

  it('B7: placed satırda class_id NULL → gecersiz_payload', () => {
    const bozuk = [{ group: 'g1', rank: 1, candidate_no: 1, outcome: 'placed' as const, class_id: null }];
    expect(() => buildG41AssignmentText(bozuk)).toThrow(/gecersiz_payload/);
  });
});

// ════════════════════════════════════════════════════════════════════
// lotteryEngine — çekiliş kova senaryoları (§5.4-5e) — pgTAP BÖLÜM G (V5).
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-engine — lotteryEngine çekiliş (V5 kova senaryoları)', () => {
  it('V5a: aile bileti yedeğe sığmaz → bütün bilet waitlisted (rank/results satırı YOK, pgTAP assert 68)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [] },
      groups: [{ key: 'g1', quota: 0, reserve_count: 1 }],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
        { no: 2, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31);
    expect(result).toEqual({
      results: [],
      waitlisted: [1, 2],
      result_hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [[1, 2]] },
      ],
    });
  });

  it('V5b: iki sığmayan aile FIFO — tier sırasında ÖNCE gelen kuyruğa ÖNCE girer (pgTAP assert 69)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [['sibling'], ['staff_child']] },
      groups: [{ key: 'g1', quota: 0, reserve_count: 2 }],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 10, together: true, tier: 1 },
        { no: 2, group: 'g1', position: 'havuz', family_no: 10, together: true, tier: 1 },
        { no: 3, group: 'g1', position: 'havuz', family_no: 20, together: true, tier: 2 },
        { no: 4, group: 'g1', position: 'havuz', family_no: 20, together: true, tier: 2 },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31);
    expect(result).toEqual({
      results: [
        { group: 'g1', rank: 1, candidate_no: 1, outcome: 'reserve', kind: 'kura' },
        { group: 'g1', rank: 2, candidate_no: 2, outcome: 'reserve', kind: 'kura' },
      ],
      waitlisted: [3, 4],
      result_hash: 'd9b45ac8447e9edfbaaf04192e7f71f4db700400f8f71d3d7f884f0e82c09c48',
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [[1, 2]] },
        { group: 'g1', index: 2, tickets: [[3, 4]] },
        { group: 'g1', index: 3, tickets: [] },
      ],
    });
  });

  it('V5c: d>0 → kalan_asil=quota-d; rank doğrudandan kura-placed\'e SÜREKLİ devam eder (pgTAP assert 70)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [] },
      groups: [{ key: 'g1', quota: 3, reserve_count: 0 }],
      entries: [
        { no: 1, group: 'g1', position: 'dogrudan', together: false },
        { no: 2, group: 'g1', position: 'dogrudan', together: false },
        { no: 3, group: 'g1', position: 'havuz', together: false, tier: 1 },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31);
    expect(result).toEqual({
      results: [
        { group: 'g1', rank: 1, candidate_no: 1, outcome: 'placed', kind: 'dogrudan' },
        { group: 'g1', rank: 2, candidate_no: 2, outcome: 'placed', kind: 'dogrudan' },
        { group: 'g1', rank: 3, candidate_no: 3, outcome: 'placed', kind: 'kura' },
      ],
      waitlisted: [],
      result_hash: '6bb6bd33f7002449cb4d7b9f4fb0d02b5dc5158cb02fc75dd32989955de63073',
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [[3]] },
      ],
    });
  });

  it('V5d: yalnız aile kaldığında kalan_asil boş kalır — çökme YOK, sonuç waitlisted (pgTAP assert 71)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [] },
      groups: [{ key: 'g1', quota: 2, reserve_count: 0 }],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
        { no: 2, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
        { no: 3, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31);
    expect(result).toEqual({
      results: [],
      waitlisted: [1, 2, 3],
      result_hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [[1, 2, 3]] },
      ],
    });
  });
});

// ════════════════════════════════════════════════════════════════════
// lotteryEngine — çekiliş hata halleri (B1, B8, Y1) — pgTAP BÖLÜM G/H.
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-engine — lotteryEngine çekiliş hata halleri', () => {
  it('B1: tier=7 (total_tiers=2, aralık dışı) → gecersiz_payload (SESSİZ kayıp YOK, pgTAP assert 72)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [] },
      groups: [{ key: 'g1', quota: 1, reserve_count: 0 }],
      entries: [{ no: 1, group: 'g1', position: 'havuz', together: false, tier: 7 }],
    };
    await expect(lotteryEngine(payload, '00')).rejects.toThrow(/gecersiz_payload/);
  });

  it('B1: tier alanı yok (null) → gecersiz_payload (pgTAP assert 73)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [] },
      groups: [{ key: 'g1', quota: 1, reserve_count: 0 }],
      entries: [{ no: 1, group: 'g1', position: 'havuz', together: false }],
    };
    await expect(lotteryEngine(payload, '00')).rejects.toThrow(/gecersiz_payload/);
  });

  it('B8: aile bileti üyeleri FARKLI tier taşıyor → gecersiz_payload (max ile maskeleme kalktı, pgTAP assert 74)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [] },
      groups: [{ key: 'g1', quota: 2, reserve_count: 0 }],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
        { no: 2, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 2 },
      ],
    };
    await expect(lotteryEngine(payload, MIX_SEED_HEX_31)).rejects.toThrow(/gecersiz_payload/);
  });

  it('Y1: entries[].group yetim (payload.groups\'ta yok) → gecersiz_payload (GLOBAL korunum, pgTAP assert 75)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [] },
      groups: [{ key: 'g1', quota: 1, reserve_count: 0 }],
      entries: [
        { no: 1, group: 'g1', position: 'dogrudan', together: false },
        { no: 2, group: 'BILINMEYEN', position: 'dogrudan', together: false },
      ],
    };
    await expect(lotteryEngine(payload, '00')).rejects.toThrow(/gecersiz_payload/);
  });
});

// ════════════════════════════════════════════════════════════════════
// lotteryEngine — kader bağlama (V6) — pgTAP BÖLÜM H.
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-engine — lotteryEngine kader bağlama (V6)', () => {
  it('V6-kader-1: ÖNCEKİ grupta placed → sonraki grupta bilet katman 0\'a geçer (pgTAP assert 76)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [] },
      groups: [
        { key: 'gA', quota: 1, reserve_count: 0 },
        { key: 'gB', quota: 1, reserve_count: 0 },
      ],
      entries: [
        { no: 1, group: 'gA', position: 'havuz', family_no: 1, together: true, tier: 1 },
        { no: 2, group: 'gB', position: 'havuz', family_no: 1, together: true, tier: 1 },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31);
    expect(result).toEqual({
      results: [
        { group: 'gA', rank: 1, candidate_no: 1, outcome: 'placed', kind: 'kura' },
        { group: 'gB', rank: 1, candidate_no: 2, outcome: 'placed', kind: 'kura' },
      ],
      waitlisted: [],
      result_hash: '60b1c24210d5ca4ec294e241fe1b8e393af7140d2d6e8ca4987a8e6ae9832ca8',
      tiers: [
        { group: 'gA', index: 0, tickets: [] },
        { group: 'gA', index: 1, tickets: [[1]] },
        { group: 'gB', index: 0, tickets: [[2]] },
        { group: 'gB', index: 1, tickets: [] },
      ],
    });
  });

  it('V6-kader-2: ÖNCEKİ grupta reserve → yedek kuyruğu BAŞI (bağımsız rakibi geçer, pgTAP assert 77)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [] },
      groups: [
        { key: 'gA', quota: 0, reserve_count: 1 },
        { key: 'gB', quota: 0, reserve_count: 1 },
      ],
      entries: [
        { no: 1, group: 'gA', position: 'havuz', family_no: 2, together: true, tier: 1 },
        { no: 4, group: 'gB', position: 'havuz', family_no: 2, together: true, tier: 1 },
        { no: 5, group: 'gB', position: 'havuz', together: false, tier: 1 },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31);
    expect(result).toEqual({
      results: [
        { group: 'gA', rank: 1, candidate_no: 1, outcome: 'reserve', kind: 'kura' },
        { group: 'gB', rank: 1, candidate_no: 4, outcome: 'reserve', kind: 'kura' },
      ],
      waitlisted: [5],
      result_hash: '5d9471063c457219d6605574e485af148b4554cf036146eeb3ee99c8ce6dffe5',
      tiers: [
        { group: 'gA', index: 0, tickets: [] },
        { group: 'gA', index: 1, tickets: [[1]] },
        { group: 'gB', index: 0, tickets: [] },
        { group: 'gB', index: 1, tickets: [[5]] },
      ],
    });
  });

  it('V6-kader-3: ÖNCEKİ grupta waitlisted → bilet KOŞULSUZ waitlisted (pgTAP assert 78)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [] },
      groups: [
        { key: 'gA', quota: 0, reserve_count: 0 },
        { key: 'gB', quota: 5, reserve_count: 5 },
      ],
      entries: [
        { no: 1, group: 'gA', position: 'havuz', family_no: 3, together: true, tier: 1 },
        { no: 6, group: 'gB', position: 'havuz', family_no: 3, together: true, tier: 1 },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31);
    expect(result).toEqual({
      results: [],
      waitlisted: [1, 6],
      result_hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      tiers: [
        { group: 'gA', index: 0, tickets: [] },
        { group: 'gA', index: 1, tickets: [[1]] },
        { group: 'gB', index: 0, tickets: [] },
        { group: 'gB', index: 1, tickets: [] },
      ],
    });
  });

  it('together=false → bağ YOK, gB tiers index=0 BOŞ kalır (pgTAP assert 79)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [] },
      groups: [
        { key: 'gA', quota: 1, reserve_count: 0 },
        { key: 'gB', quota: 1, reserve_count: 0 },
      ],
      entries: [
        { no: 1, group: 'gA', position: 'havuz', family_no: 1, together: false, tier: 1 },
        { no: 2, group: 'gB', position: 'havuz', family_no: 1, together: false, tier: 1 },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31);
    expect(result).toEqual({
      results: [
        { group: 'gA', rank: 1, candidate_no: 1, outcome: 'placed', kind: 'kura' },
        { group: 'gB', rank: 1, candidate_no: 2, outcome: 'placed', kind: 'kura' },
      ],
      waitlisted: [],
      result_hash: '60b1c24210d5ca4ec294e241fe1b8e393af7140d2d6e8ca4987a8e6ae9832ca8',
      tiers: [
        { group: 'gA', index: 0, tickets: [] },
        { group: 'gA', index: 1, tickets: [[1]] },
        { group: 'gB', index: 0, tickets: [] },
        { group: 'gB', index: 1, tickets: [[2]] },
      ],
    });
  });

  it('B2-kanıt-1: grup içi dogrudan-placed + havuz-waitlisted çakışması → placed KAZANIR (pgTAP assert 80)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [] },
      groups: [
        { key: 'gA', quota: 1, reserve_count: 0 },
        { key: 'gB', quota: 1, reserve_count: 0 },
      ],
      entries: [
        { no: 1, group: 'gA', position: 'dogrudan', family_no: 1, together: true },
        { no: 2, group: 'gA', position: 'havuz', family_no: 1, together: true, tier: 1 },
        { no: 3, group: 'gB', position: 'havuz', family_no: 1, together: true, tier: 1 },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31);
    expect(result).toEqual({
      results: [
        { group: 'gA', rank: 1, candidate_no: 1, outcome: 'placed', kind: 'dogrudan' },
        { group: 'gB', rank: 1, candidate_no: 3, outcome: 'placed', kind: 'kura' },
      ],
      waitlisted: [2],
      result_hash: '2844f8de7b6765803e455ce22853e5cb209227cbd0eb9076eddef1ced0e65661',
      tiers: [
        { group: 'gA', index: 0, tickets: [] },
        { group: 'gA', index: 1, tickets: [[2]] },
        { group: 'gB', index: 0, tickets: [[3]] },
        { group: 'gB', index: 1, tickets: [] },
      ],
    });
  });

  it('B2-kanıt-2: 3-grup, family yalnız gA+gC\'de (gB atlanır) → harita BİRİKİMLİ taşınır (pgTAP assert 81)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [] },
      groups: [
        { key: 'gA', quota: 1, reserve_count: 0 },
        { key: 'gB', quota: 1, reserve_count: 0 },
        { key: 'gC', quota: 1, reserve_count: 0 },
      ],
      entries: [
        { no: 1, group: 'gA', position: 'havuz', family_no: 5, together: true, tier: 1 },
        { no: 2, group: 'gB', position: 'dogrudan', together: false },
        { no: 3, group: 'gC', position: 'havuz', family_no: 5, together: true, tier: 1 },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31);
    expect(result).toEqual({
      results: [
        { group: 'gA', rank: 1, candidate_no: 1, outcome: 'placed', kind: 'kura' },
        { group: 'gB', rank: 1, candidate_no: 2, outcome: 'placed', kind: 'dogrudan' },
        { group: 'gC', rank: 1, candidate_no: 3, outcome: 'placed', kind: 'kura' },
      ],
      waitlisted: [],
      result_hash: '72316146c69e96dafa5c64a2c3cf4dbe6a31f0c7d064f66641e41493e1800481',
      tiers: [
        { group: 'gA', index: 0, tickets: [] },
        { group: 'gA', index: 1, tickets: [[1]] },
        { group: 'gB', index: 0, tickets: [] },
        { group: 'gB', index: 1, tickets: [] },
        { group: 'gC', index: 0, tickets: [[3]] },
        { group: 'gC', index: 1, tickets: [] },
      ],
    });
  });
});

// ════════════════════════════════════════════════════════════════════
// lotteryEngine — sıra/uuid-bağımsızlığı + determinizm (çekiliş).
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-engine — sıra-bağımsızlığı + determinizm (çekiliş)', () => {
  it('sıra-bağımsızlığı: entries dizisi TERS verilse de result_hash bit-bit AYNI (pgTAP assert 82)', async () => {
    const rules = { family_unit: true, priority_tiers: [['sibling']] };
    const groups = [{ key: 'g1', quota: 2, reserve_count: 1 }];

    const payload1: G41Payload = {
      rules,
      groups,
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
        { no: 2, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
        { no: 3, group: 'g1', position: 'havuz', together: false, tier: 2 },
        { no: 4, group: 'g1', position: 'havuz', together: false, tier: 2 },
      ],
    };
    const payload2: G41Payload = {
      rules,
      groups,
      entries: [
        { no: 4, group: 'g1', position: 'havuz', together: false, tier: 2 },
        { no: 3, group: 'g1', position: 'havuz', together: false, tier: 2 },
        { no: 2, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
        { no: 1, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
      ],
    };

    const r1 = await lotteryEngine(payload1, MIX_SEED_HEX_31);
    const r2 = await lotteryEngine(payload2, MIX_SEED_HEX_31);
    expect(r1.result_hash).toBe(r2.result_hash);
  });

  it('determinizm: aynı payload+mix_seed → iki ayrı çağrı bit-bit AYNI jsonb (pgTAP assert 83)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [] },
      groups: [{ key: 'g1', quota: 2, reserve_count: 0 }],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
        { no: 2, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1 },
      ],
    };
    const r1 = await lotteryEngine(payload, MIX_SEED_HEX_31);
    const r2 = await lotteryEngine(payload, MIX_SEED_HEX_31);
    expect(r1).toEqual(r2);
  });
});

// ════════════════════════════════════════════════════════════════════
// lotteryEngine — dağıtım (§5.4 md.6) — pgTAP BÖLÜM J (V7).
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-engine — lotteryEngine dağıtım (V7 senaryoları)', () => {
  it('V7-1: 3 sınıf/3 SE eşit dağılım (500 terimi) — her sınıf TAM 1 SE alır (pgTAP assert 88)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 3,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 20 },
            { class_id: 'c2', effective_cap: 20 },
            { class_id: 'c3', effective_cap: 20 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', together: false, tier: 1, class_pref: 'farketmez' },
        { no: 2, group: 'g1', position: 'havuz', together: false, tier: 1, class_pref: 'farketmez' },
        { no: 3, group: 'g1', position: 'havuz', together: false, tier: 1, class_pref: 'farketmez' },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, { se: { '1': true, '2': true, '3': true } });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [[2], [3], [1]] },
      ],
      unmet: [],
      constraint_relaxed: [],
      results: [
        { kind: 'kura', rank: 1, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 2 },
        { kind: 'kura', rank: 2, group: 'g1', outcome: 'placed', class_id: 'c2', candidate_no: 3 },
        { kind: 'kura', rank: 3, group: 'g1', outcome: 'placed', class_id: 'c3', candidate_no: 1 },
      ],
      assigned: [
        {
          group: 'g1',
          classes: [
            { count: 1, class_id: 'c1', se_count: 1 },
            { count: 1, class_id: 'c2', se_count: 1 },
            { count: 1, class_id: 'c3', se_count: 1 },
          ],
        },
      ],
      waitlisted: [],
      result_hash: '39a29784937be8958de23e36da454abba830e32ea98ed4efb533c0519ac8529a',
      unmet_summary: [
        {
          ayni: 0,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: '118a25205d02d4a1a349cad502c0eff081fea3e1b0b0713161f5b29a33391dd5',
    });
  });

  it('V7-2: unspecified cinsiyet balance.gender\'da SAYILMAZ (pgTAP assert 89)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: true, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 2,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 20 },
            { class_id: 'c2', effective_cap: 20 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez', gender: 'unspecified' },
        { no: 2, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez', gender: 'female' },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, { se: { '1': false, '2': false } });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [] },
      ],
      unmet: [],
      constraint_relaxed: [],
      results: [
        { kind: 'dogrudan', rank: 1, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 1 },
        { kind: 'dogrudan', rank: 2, group: 'g1', outcome: 'placed', class_id: 'c2', candidate_no: 2 },
      ],
      assigned: [
        {
          group: 'g1',
          classes: [
            { count: 1, class_id: 'c1', se_count: 0 },
            { count: 1, class_id: 'c2', se_count: 0 },
          ],
        },
      ],
      waitlisted: [],
      result_hash: '6c3633c732959830c97575b263872a58ef1abe0c640cc278d687925d11bad0e1',
      unmet_summary: [
        {
          ayni: 0,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: 'fed0207f81667946285bf6b93d5b96d2534dcecb3d6db71a363937abfa657725',
    });
  });

  it('V7-3: aile \'ayni\' birimi hiçbir sınıfa TOPTAN sığmaz → BÖLÜNÜR (kapasite_bolme + 2 unmet, pgTAP assert 90)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 2,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 1 },
            { class_id: 'c2', effective_cap: 1 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 10, together: true, tier: 1, class_pref: 'ayni' },
        { no: 2, group: 'g1', position: 'havuz', family_no: 10, together: true, tier: 1, class_pref: 'ayni' },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, { se: { '1': false, '2': false } });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [[1, 2]] },
      ],
      unmet: [
        { kind: 'kapasite_bolme', group: 'g1', candidate_no: 1, other_candidate_no: null },
        { kind: 'kapasite_bolme', group: 'g1', candidate_no: 2, other_candidate_no: null },
      ],
      constraint_relaxed: [{ rule: 'kapasite_bolme', group: 'g1', family_no: '10' }],
      results: [
        { kind: 'kura', rank: 1, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 1 },
        { kind: 'kura', rank: 2, group: 'g1', outcome: 'placed', class_id: 'c2', candidate_no: 2 },
      ],
      assigned: [
        {
          group: 'g1',
          classes: [
            { count: 1, class_id: 'c1', se_count: 0 },
            { count: 1, class_id: 'c2', se_count: 0 },
          ],
        },
      ],
      waitlisted: [],
      result_hash: '8130a3a3935d10cca5ae8caef6bdc0849f1921730f192ccbbe13fcfa38b2e783',
      unmet_summary: [
        {
          ayni: 0,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 2,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: 'fed0207f81667946285bf6b93d5b96d2534dcecb3d6db71a363937abfa657725',
    });
  });

  it('V7-4a: \'ayri\' aile üyeleri TEK sınıfa zorlanır → 3000 terimi + relaxed/unmet aile_ayri (pgTAP assert 91)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [{ key: 'g1', quota: 2, reserve_count: 0, classes: [{ class_id: 'c1', effective_cap: 20 }] }],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 20, together: false, tier: 1, class_pref: 'ayri' },
        { no: 2, group: 'g1', position: 'havuz', family_no: 20, together: false, tier: 1, class_pref: 'ayri' },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, { se: { '1': false, '2': false } });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [[1], [2]] },
      ],
      unmet: [{ kind: 'aile_ayri', group: 'g1', candidate_no: 2, other_candidate_no: 1 }],
      constraint_relaxed: [{ rule: 'aile_ayri', group: 'g1', family_no: '20' }],
      results: [
        { kind: 'kura', rank: 1, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 1 },
        { kind: 'kura', rank: 2, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 2 },
      ],
      assigned: [{ group: 'g1', classes: [{ count: 2, class_id: 'c1', se_count: 0 }] }],
      waitlisted: [],
      result_hash: '8130a3a3935d10cca5ae8caef6bdc0849f1921730f192ccbbe13fcfa38b2e783',
      unmet_summary: [
        {
          ayni: 0,
          ayri: 0,
          group: 'g1',
          aile_ayri: 1,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: '174073f77d55f76d8a7f4e0e322f4a67b54dd01987af9902e97cbe7f9f5d3e3e',
    });
  });

  it('V7-4b: aynı aile (\'ayri\'), İKİ sınıf VARKEN — 3000 terimi FARKLI sınıflara YÖNLENDİRİR (pgTAP assert 92)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 2,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 20 },
            { class_id: 'c2', effective_cap: 20 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 20, together: false, tier: 1, class_pref: 'ayri' },
        { no: 2, group: 'g1', position: 'havuz', family_no: 20, together: false, tier: 1, class_pref: 'ayri' },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, { se: { '1': false, '2': false } });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [[1], [2]] },
      ],
      unmet: [],
      constraint_relaxed: [],
      results: [
        { kind: 'kura', rank: 1, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 1 },
        { kind: 'kura', rank: 2, group: 'g1', outcome: 'placed', class_id: 'c2', candidate_no: 2 },
      ],
      assigned: [
        {
          group: 'g1',
          classes: [
            { count: 1, class_id: 'c1', se_count: 0 },
            { count: 1, class_id: 'c2', se_count: 0 },
          ],
        },
      ],
      waitlisted: [],
      result_hash: '8130a3a3935d10cca5ae8caef6bdc0849f1921730f192ccbbe13fcfa38b2e783',
      unmet_summary: [
        {
          ayni: 0,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: 'fed0207f81667946285bf6b93d5b96d2534dcecb3d6db71a363937abfa657725',
    });
  });

  it('V7-5a: 1000 terimi — aynı grupta \'ayni\' talep karşılanamaz (c1 dolu) → unmet ayni (pgTAP assert 93)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 2,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 1 },
            { class_id: 'c2', effective_cap: 20 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
        { no: 2, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
      ],
      requests: [{ no: 1, other_no: 2, kind: 'ayni' }],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, { se: { '1': false, '2': false } });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [] },
      ],
      unmet: [{ kind: 'ayni', group: 'g1', candidate_no: 2, other_candidate_no: 1 }],
      constraint_relaxed: [],
      results: [
        { kind: 'dogrudan', rank: 1, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 1 },
        { kind: 'dogrudan', rank: 2, group: 'g1', outcome: 'placed', class_id: 'c2', candidate_no: 2 },
      ],
      assigned: [
        {
          group: 'g1',
          classes: [
            { count: 1, class_id: 'c1', se_count: 0 },
            { count: 1, class_id: 'c2', se_count: 0 },
          ],
        },
      ],
      waitlisted: [],
      result_hash: '6c3633c732959830c97575b263872a58ef1abe0c640cc278d687925d11bad0e1',
      unmet_summary: [
        {
          ayni: 1,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: 'fed0207f81667946285bf6b93d5b96d2534dcecb3d6db71a363937abfa657725',
    });
  });

  it('V7-5b: grup dışı \'ayni\' talep → unmet aile_gruplar_arasi YALNIZ (spurious \'ayni\' YOK, pgTAP assert 94)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        { key: 'g1', quota: 1, reserve_count: 0, classes: [{ class_id: 'c1', effective_cap: 20 }] },
        { key: 'g2', quota: 1, reserve_count: 0, classes: [{ class_id: 'c2', effective_cap: 20 }] },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
        { no: 2, group: 'g2', position: 'dogrudan', together: false, class_pref: 'farketmez' },
      ],
      requests: [{ no: 1, other_no: 2, kind: 'ayni' }],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, { se: { '1': false, '2': false } });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [] },
        { group: 'g2', index: 0, tickets: [] },
        { group: 'g2', index: 1, tickets: [] },
      ],
      unmet: [{ kind: 'aile_gruplar_arasi', group: 'g1', candidate_no: 1, other_candidate_no: 2 }],
      constraint_relaxed: [],
      results: [
        { kind: 'dogrudan', rank: 1, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 1 },
        { kind: 'dogrudan', rank: 1, group: 'g2', outcome: 'placed', class_id: 'c2', candidate_no: 2 },
      ],
      assigned: [
        { group: 'g1', classes: [{ count: 1, class_id: 'c1', se_count: 0 }] },
        { group: 'g2', classes: [{ count: 1, class_id: 'c2', se_count: 0 }] },
      ],
      waitlisted: [],
      result_hash: '6fdf6030ef077a2c470aa544dd95f11346c1d7850f8dce947144baef0a6be02f',
      unmet_summary: [
        {
          ayni: 0,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 1,
          kaynastirma_tavani: 0,
        },
        {
          ayni: 0,
          ayri: 0,
          group: 'g2',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: 'cd81f9904d77a258f72796e8d4e72e250c54ab0c9909fc18bfd5c76eb5669e1c',
    });
  });

  it('V7-6: 300 terimi — pref_classes\'teki sınıf kapalı (cap=0) → c1\'e zorlanır → unmet tercih_sinif (pgTAP assert 95)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 1,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 20 },
            { class_id: 'c2', effective_cap: 0 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez', pref_classes: ['c2'] },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, { se: { '1': false } });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [] },
      ],
      unmet: [{ kind: 'tercih_sinif', group: 'g1', candidate_no: 1, other_candidate_no: null }],
      constraint_relaxed: [],
      results: [{ kind: 'dogrudan', rank: 1, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 1 }],
      assigned: [
        {
          group: 'g1',
          classes: [
            { count: 1, class_id: 'c1', se_count: 0 },
            { count: 0, class_id: 'c2', se_count: 0 },
          ],
        },
      ],
      waitlisted: [],
      result_hash: 'd4829e719710504f55e589cdc6abe67424563f99c744d376ef7e4931aa1a2ca0',
      unmet_summary: [
        {
          ayni: 0,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 1,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: 'ba517f846c3439df4b3d2f796ce8fe804a9a25a54cab1ae71802d4ff5f9d7f31',
    });
  });

  it('V7-7: eşitlik kırma — özdeş skorda classes dizi SIRASI kazanır (cA, cB DEĞİL, pgTAP assert 96)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 1,
          reserve_count: 0,
          classes: [
            { class_id: 'cA', effective_cap: 20 },
            { class_id: 'cB', effective_cap: 20 },
          ],
        },
      ],
      entries: [{ no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' }],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, { se: { '1': false } });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [] },
      ],
      unmet: [],
      constraint_relaxed: [],
      results: [{ kind: 'dogrudan', rank: 1, group: 'g1', outcome: 'placed', class_id: 'cA', candidate_no: 1 }],
      assigned: [
        {
          group: 'g1',
          classes: [
            { count: 1, class_id: 'cA', se_count: 0 },
            { count: 0, class_id: 'cB', se_count: 0 },
          ],
        },
      ],
      waitlisted: [],
      result_hash: 'd4829e719710504f55e589cdc6abe67424563f99c744d376ef7e4931aa1a2ca0',
      unmet_summary: [
        {
          ayni: 0,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: '2319baefbfc812c7a35e74cd8f9da07f18ab9aa570cf6b411ae9335a99d32269',
    });
  });

  it('V7-8: kapasite_asimi savunması GEÇERLİ senaryoda ULAŞILMAZ (Σcap=quota, constraint_relaxed BOŞ, pgTAP assert 97)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 4,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 2 },
            { class_id: 'c2', effective_cap: 2 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
        { no: 2, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
        { no: 3, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
        { no: 4, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, {
      se: { '1': false, '2': false, '3': false, '4': false },
    });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [] },
      ],
      unmet: [],
      constraint_relaxed: [],
      results: [
        { kind: 'dogrudan', rank: 1, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 1 },
        { kind: 'dogrudan', rank: 2, group: 'g1', outcome: 'placed', class_id: 'c2', candidate_no: 2 },
        { kind: 'dogrudan', rank: 3, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 3 },
        { kind: 'dogrudan', rank: 4, group: 'g1', outcome: 'placed', class_id: 'c2', candidate_no: 4 },
      ],
      assigned: [
        {
          group: 'g1',
          classes: [
            { count: 2, class_id: 'c1', se_count: 0 },
            { count: 2, class_id: 'c2', se_count: 0 },
          ],
        },
      ],
      waitlisted: [],
      result_hash: '6b0f9462e0eb6404861c304c3715eabc051982e381d2bc8f5b681ec4d23bcdd8',
      unmet_summary: [
        {
          ayni: 0,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: '43a37c16a360bc3204d835b7e07f7db53ed3e129aa7ff0559124d42ef643bb89',
    });
  });

  it('V7-bonus: 5000 terimi (kaynastirma_tavani) — se_after>inclusion_max → relaxed+unmet (pgTAP assert 98)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 1 },
      groups: [{ key: 'g1', quota: 2, reserve_count: 0, classes: [{ class_id: 'c1', effective_cap: 20 }] }],
      entries: [
        { no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
        { no: 2, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, { se: { '1': true, '2': true } });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [] },
      ],
      unmet: [{ kind: 'kaynastirma_tavani', group: 'g1', candidate_no: 2, other_candidate_no: null }],
      constraint_relaxed: [{ rule: 'kaynastirma_tavani', group: 'g1', family_no: null }],
      results: [
        { kind: 'dogrudan', rank: 1, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 1 },
        { kind: 'dogrudan', rank: 2, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 2 },
      ],
      assigned: [{ group: 'g1', classes: [{ count: 2, class_id: 'c1', se_count: 2 }] }],
      waitlisted: [],
      result_hash: '6c3633c732959830c97575b263872a58ef1abe0c640cc278d687925d11bad0e1',
      unmet_summary: [
        {
          ayni: 0,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 1,
        },
      ],
      assignment_hash: '174073f77d55f76d8a7f4e0e322f4a67b54dd01987af9902e97cbe7f9f5d3e3e',
    });
  });

  it('V7-14 (B2): 300 Σ (600) 500 SE terimiyle yarışıp aile B\'yi cB\'ye YÖNLENDİRİR (pgTAP assert 106)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 10 },
      groups: [
        {
          key: 'g1',
          quota: 5,
          reserve_count: 0,
          classes: [
            { class_id: 'cA', effective_cap: 20 },
            { class_id: 'cB', effective_cap: 20 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 100, together: true, tier: 0, class_pref: 'ayni' },
        { no: 2, group: 'g1', position: 'havuz', family_no: 100, together: true, tier: 0, class_pref: 'ayni' },
        { no: 3, group: 'g1', position: 'havuz', family_no: 100, together: true, tier: 0, class_pref: 'ayni' },
        {
          no: 4,
          group: 'g1',
          position: 'havuz',
          family_no: 200,
          together: true,
          tier: 1,
          class_pref: 'ayni',
          pref_classes: ['cB'],
        },
        {
          no: 5,
          group: 'g1',
          position: 'havuz',
          family_no: 200,
          together: true,
          tier: 1,
          class_pref: 'ayni',
          pref_classes: ['cB'],
        },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, {
      se: { '1': true, '2': true, '3': true, '4': false, '5': false },
    });
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [[1, 2, 3]] },
        { group: 'g1', index: 1, tickets: [[4, 5]] },
      ],
      unmet: [],
      constraint_relaxed: [],
      results: [
        { kind: 'kura', rank: 1, group: 'g1', outcome: 'placed', class_id: 'cA', candidate_no: 1 },
        { kind: 'kura', rank: 2, group: 'g1', outcome: 'placed', class_id: 'cA', candidate_no: 2 },
        { kind: 'kura', rank: 3, group: 'g1', outcome: 'placed', class_id: 'cA', candidate_no: 3 },
        { kind: 'kura', rank: 4, group: 'g1', outcome: 'placed', class_id: 'cB', candidate_no: 4 },
        { kind: 'kura', rank: 5, group: 'g1', outcome: 'placed', class_id: 'cB', candidate_no: 5 },
      ],
      assigned: [
        {
          group: 'g1',
          classes: [
            { count: 3, class_id: 'cA', se_count: 3 },
            { count: 2, class_id: 'cB', se_count: 0 },
          ],
        },
      ],
      waitlisted: [],
      result_hash: 'a3db54e3fa31dbfbe61768a4e2e61c4c2298b041375a143754a479272883761e',
      unmet_summary: [
        {
          ayni: 0,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: '7aa6bec8d2ebf1905e813464db1a2fdbc3e8093a4e926c6c71cafce50d853209',
    });
  });

  it('determinizm (dağıtım): aynı payload+secrets+mix_seed → iki çağrı bit-bit AYNI jsonb (pgTAP assert 103)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 2,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 20 },
            { class_id: 'c2', effective_cap: 20 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1, class_pref: 'ayni' },
        { no: 2, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1, class_pref: 'ayni' },
      ],
    };
    const secrets = { se: { '1': false, '2': false } };
    const r1 = await lotteryEngine(payload, MIX_SEED_HEX_31, secrets);
    const r2 = await lotteryEngine(payload, MIX_SEED_HEX_31, secrets);
    expect(r1).toEqual(r2);
  });
});

// ════════════════════════════════════════════════════════════════════
// lotteryEngine — dağıtım hata halleri (V7-10, V7-12, V7-13, V7-15).
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-engine — lotteryEngine dağıtım hata halleri', () => {
  it('V7-10: eksik se anahtarı → gecersiz_payload (sessiz false yasak, pgTAP assert 100)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [{ key: 'g1', quota: 2, reserve_count: 0, classes: [{ class_id: 'c1', effective_cap: 20 }] }],
      entries: [
        { no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
        { no: 2, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
      ],
    };
    await expect(lotteryEngine(payload, '00', { se: { '1': false } })).rejects.toThrow(/gecersiz_payload/);
  });

  it('V7-12 (B1): requests[] other_no payload.entries\'te YOK → gecersiz_payload (yetim referans, pgTAP assert 104)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [{ key: 'g1', quota: 1, reserve_count: 0, classes: [{ class_id: 'c1', effective_cap: 20 }] }],
      entries: [{ no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' }],
      requests: [{ no: 1, other_no: 2, kind: 'ayni' }],
    };
    await expect(lotteryEngine(payload, '00', { se: { '1': false } })).rejects.toThrow(/gecersiz_payload/);
  });

  it('V7-13 (B5): grup classes\'te yinelenen class_id → gecersiz_payload (pgTAP assert 105)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 1,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 20 },
            { class_id: 'c1', effective_cap: 10 },
          ],
        },
      ],
      entries: [{ no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' }],
    };
    await expect(lotteryEngine(payload, '00', { se: { '1': false } })).rejects.toThrow(/gecersiz_payload/);
  });

  it('V7-15 (B8): grup Σeffective_cap < placed → gecersiz_payload (kapasite_asimi artık ULAŞILAMAZ, pgTAP assert 107)', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [{ key: 'g1', quota: 2, reserve_count: 0, classes: [{ class_id: 'c1', effective_cap: 1 }] }],
      entries: [
        { no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
        { no: 2, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
      ],
    };
    await expect(lotteryEngine(payload, '00', { se: { '1': false, '2': false } })).rejects.toThrow(/gecersiz_payload/);
  });
});

// ════════════════════════════════════════════════════════════════════
// secrets modu farkı + çekiliş çıktısının secrets'ten bağımsızlığı (E13).
// ════════════════════════════════════════════════════════════════════

describe('@shared/lottery-engine — secrets modu farkı + çekiliş bağımsızlığı', () => {
  const drawOnlyPayload: G41Payload = {
    rules: { family_unit: false, priority_tiers: [] },
    groups: [{ key: 'g1', quota: 3, reserve_count: 0 }],
    entries: [
      { no: 1, group: 'g1', position: 'dogrudan', together: false },
      { no: 2, group: 'g1', position: 'dogrudan', together: false },
      { no: 3, group: 'g1', position: 'havuz', together: false, tier: 1 },
    ],
  };

  it('secrets\'siz çağrı → dağıtım alanları YOK, çekiliş BÖLÜM G V5c ile bit-bit AYNI (pgTAP assert 99, V7-9)', async () => {
    const result = await lotteryEngine(drawOnlyPayload, MIX_SEED_HEX_31, null);
    expect(result).toEqual({
      results: [
        { group: 'g1', rank: 1, candidate_no: 1, outcome: 'placed', kind: 'dogrudan' },
        { group: 'g1', rank: 2, candidate_no: 2, outcome: 'placed', kind: 'dogrudan' },
        { group: 'g1', rank: 3, candidate_no: 3, outcome: 'placed', kind: 'kura' },
      ],
      waitlisted: [],
      result_hash: '6bb6bd33f7002449cb4d7b9f4fb0d02b5dc5158cb02fc75dd32989955de63073',
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [[3]] },
      ],
    });
    expect('assignment_hash' in result).toBe(false);
    expect('assigned' in result).toBe(false);
  });

  it('secrets omitted / {} / {se:null} — ÜÇÜ DE çekiliş-yalnız modu üretir (bit-bit AYNI)', async () => {
    const omitted = await lotteryEngine(drawOnlyPayload, MIX_SEED_HEX_31);
    const empty = await lotteryEngine(drawOnlyPayload, MIX_SEED_HEX_31, {});
    const seNull = await lotteryEngine(drawOnlyPayload, MIX_SEED_HEX_31, { se: null });
    expect(omitted).toEqual(empty);
    expect(empty).toEqual(seNull);
    expect('assignment_hash' in omitted).toBe(false);
  });

  it('çekiliş çıktısı secrets\'ten BAĞIMSIZDIR — aynı payload+mix_seed, secrets VARKEN/YOKKEN group/rank/candidate_no/outcome/kind ve result_hash AYNI', async () => {
    const distributionPayload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 3,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 20 },
            { class_id: 'c2', effective_cap: 20 },
            { class_id: 'c3', effective_cap: 20 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', together: false, tier: 1, class_pref: 'farketmez' },
        { no: 2, group: 'g1', position: 'havuz', together: false, tier: 1, class_pref: 'farketmez' },
        { no: 3, group: 'g1', position: 'havuz', together: false, tier: 1, class_pref: 'farketmez' },
      ],
    };
    const withSecrets = await lotteryEngine(distributionPayload, MIX_SEED_HEX_31, {
      se: { '1': true, '2': true, '3': true },
    });
    const withoutSecrets = await lotteryEngine(distributionPayload, MIX_SEED_HEX_31, null);

    expect(stripClassId(withoutSecrets.results)).toEqual(stripClassId(withSecrets.results));
    expect(withoutSecrets.result_hash).toBe(withSecrets.result_hash);
    expect(withoutSecrets.tiers).toEqual(withSecrets.tiers);
    expect(withoutSecrets.waitlisted).toEqual(withSecrets.waitlisted);
    expect('assignment_hash' in withoutSecrets).toBe(false);
    expect('assignment_hash' in withSecrets).toBe(true);
  });
});

// ════════════════════════════════════════════════════════════════════
// G41 Görev 7 (kontrolör eki iii, Task6-B1 takibi) — ÇOK-TALEPLİ ADAY SIRA
// VEKTÖRÜ. SQL'in `v_requests_by_no` kurulumu (20260829130000_g41_motor_dagitim.sql:703-717,
// `jsonb_agg(req)`) AÇIK bir `order by` TAŞIMAZ — bu
// bilinçli bir fragilite (düzeltmesi Görev 9'a devredildi, motor-bitişik
// draw RPC'si zaten yeniden tanımlanacak). Bu TS ikizi `requestsByNo`'yu
// basit `push` ile kurar (packages/shared/src/lottery-engine.ts'teki `const requestsByNo` döngüsü) — dolayısıyla GARANTİLİ payload
// sıralıdır. Vektör pgTAP BÖLÜM M (V7-16, 97_g41_motor.sql) İLE AYNEN —
// canlı psql çağrısıyla BAĞIMSIZ doğrulandı, SQL BUGÜN de payload sırasını
// veriyor; iki taraf sapmasız eşleşiyor.
// ════════════════════════════════════════════════════════════════════
describe('@shared/lottery-engine — çok-talepli aday sıra vektörü (V7-16, pgTAP BÖLÜM M)', () => {
  it('no=5\'in İKİ ayni talebi (other_no=1, sonra other_no=3) unmet\'te PAYLOAD sırasında', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 3,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 1 },
            { class_id: 'c2', effective_cap: 1 },
            { class_id: 'c3', effective_cap: 1 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez', pref_classes: ['c1'] },
        { no: 3, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez', pref_classes: ['c3'] },
        { no: 5, group: 'g1', position: 'dogrudan', together: false, class_pref: 'farketmez' },
      ],
      requests: [
        { no: 5, other_no: 1, kind: 'ayni' },
        { no: 5, other_no: 3, kind: 'ayni' },
      ],
    };
    const result = await lotteryEngine(payload, MIX_SEED_HEX_31, { se: { '1': false, '3': false, '5': false } });

    // Tam nesne karşılaştırması (V7-1 kalıbı AYNEN) — psql'de lottery_engine()
    // ile BAĞIMSIZ doğrulanan çıktı (result_hash/assignment_hash dahil).
    expect(result).toEqual({
      tiers: [
        { group: 'g1', index: 0, tickets: [] },
        { group: 'g1', index: 1, tickets: [] },
      ],
      unmet: [
        { group: 'g1', candidate_no: 5, other_candidate_no: 1, kind: 'ayni' },
        { group: 'g1', candidate_no: 5, other_candidate_no: 3, kind: 'ayni' },
      ],
      results: [
        { kind: 'dogrudan', rank: 1, group: 'g1', outcome: 'placed', class_id: 'c1', candidate_no: 1 },
        { kind: 'dogrudan', rank: 2, group: 'g1', outcome: 'placed', class_id: 'c3', candidate_no: 3 },
        { kind: 'dogrudan', rank: 3, group: 'g1', outcome: 'placed', class_id: 'c2', candidate_no: 5 },
      ],
      assigned: [
        {
          group: 'g1',
          classes: [
            { count: 1, class_id: 'c1', se_count: 0 },
            { count: 1, class_id: 'c2', se_count: 0 },
            { count: 1, class_id: 'c3', se_count: 0 },
          ],
        },
      ],
      waitlisted: [],
      result_hash: '77f20942ed1954efe2dad76c9235fc53ca1fead1b15c0f85c36a46f3c1cdc35f',
      unmet_summary: [
        {
          ayni: 2,
          ayri: 0,
          group: 'g1',
          aile_ayri: 0,
          aile_bolundu: 0,
          tercih_sinif: 0,
          kapasite_bolme: 0,
          aile_gruplar_arasi: 0,
          kaynastirma_tavani: 0,
        },
      ],
      assignment_hash: '1559ebb9ad4c54fb8c7feee5adcee6d17bf453ba620881d339221eb36570a380',
      constraint_relaxed: [],
    });
  });
});

// ════════════════════════════════════════════════════════════════════
// G41 Görev 7 (kontrolör eki iv, Task6-B2 takibi) — MUTASYON-YOK assert'i.
// `lotteryEngine` girdi argümanlarını (payload/secrets) DEĞİŞTİRMEMELİDİR —
// `structuredClone` ile çağrı ÖNCESİ alınan anlık görüntü, çağrı SONRASI
// argümanların KENDİSİYLE karşılaştırılır (referans DEĞİL, DEĞER eşitliği —
// `toEqual`).
// ════════════════════════════════════════════════════════════════════
describe('@shared/lottery-engine — mutasyon-yok assert\'i (kontrolör eki iv)', () => {
  it('çekiliş-yalnız çağrı payload/secrets\'i DEĞİŞTİRMEZ', async () => {
    const payload: G41Payload = {
      rules: { family_unit: true, priority_tiers: [['sibling']], balance: { gender: true, age: false }, inclusion_max_per_class: 2 },
      groups: [{ key: 'g1', quota: 2, reserve_count: 1 }],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1, class_pref: 'ayni' },
        { no: 2, group: 'g1', position: 'havuz', family_no: 1, together: true, tier: 1, class_pref: 'ayni' },
        { no: 3, group: 'g1', position: 'dogrudan', together: false },
      ],
      requests: [{ no: 1, other_no: 3, kind: 'ayni' }],
    };
    const secrets: G41Secrets | null = null;
    const payloadBefore = structuredClone(payload);
    const secretsBefore = structuredClone(secrets);

    await lotteryEngine(payload, MIX_SEED_HEX_31, secrets);

    expect(payload).toEqual(payloadBefore);
    expect(secrets).toEqual(secretsBefore);
  });

  it('dağıtımlı çağrı (secrets dolu, sınıflar var) payload/secrets\'i DEĞİŞTİRMEZ', async () => {
    const payload: G41Payload = {
      rules: { family_unit: false, priority_tiers: [], balance: { gender: false, age: false }, inclusion_max_per_class: 2 },
      groups: [
        {
          key: 'g1',
          quota: 3,
          reserve_count: 0,
          classes: [
            { class_id: 'c1', effective_cap: 20 },
            { class_id: 'c2', effective_cap: 20 },
          ],
        },
      ],
      entries: [
        { no: 1, group: 'g1', position: 'havuz', together: false, tier: 1, class_pref: 'farketmez' },
        { no: 2, group: 'g1', position: 'havuz', together: false, tier: 1, class_pref: 'farketmez' },
        { no: 3, group: 'g1', position: 'havuz', together: false, tier: 1, class_pref: 'farketmez' },
      ],
    };
    const secrets = { se: { '1': true, '2': false, '3': true } };
    const payloadBefore = structuredClone(payload);
    const secretsBefore = structuredClone(secrets);

    await lotteryEngine(payload, MIX_SEED_HEX_31, secrets);

    expect(payload).toEqual(payloadBefore);
    expect(secrets).toEqual(secretsBefore);
  });
});
