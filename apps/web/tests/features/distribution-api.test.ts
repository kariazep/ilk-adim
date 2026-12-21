// apps/web/tests/features/distribution-api.test.ts — G66 Dalga B.
// features/distribution/{api.ts,messages.ts} birim testleri. Kalıp:
// tests/features/classes-api.test.ts (from-zinciri mock'ları) +
// tests/features/guardians-api.test.ts (kendini döndüren builder, `.limit()`
// son adım) + tests/features/attendance-alerts-api.test.ts (`rpc` + `from`
// birlikte mock'lanır).
//
// KIRMIZI-ÖNCE KANITI: bu dosya ilk yazıldığında (`src/features/distribution/
// api.ts` henüz yoktu) `npx vitest run tests/features/distribution-api.test.ts`
// modül bulunamadı hatasıyla KIRMIZI döndü; api.ts + messages.ts yazıldıktan
// sonra YEŞİL.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { rpc: vi.fn(), from: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import {
  distributionKeys,
  fetchDistributionRoster,
  saveDistribution,
  applyDistribution,
  fetchDistributionDrafts,
  mapDistributionError,
} from '../../src/features/distribution/api';
import { DISTRIBUTION_METIN } from '../../src/features/distribution/messages';

const mockedRpc = vi.mocked(supabase.rpc);
const mockedFrom = vi.mocked(supabase.from);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('distributionKeys', () => {
  it('roster: locationId verilmezse anahtara HİÇ girmez, verilirse SON parça olur', () => {
    expect(distributionKeys.roster('org-1', '2026-2027')).toEqual([
      'org',
      'org-1',
      'distribution',
      'roster',
      '2026-2027',
    ]);
    expect(distributionKeys.roster('org-1', '2026-2027', 'loc-1')).toEqual([
      'org',
      'org-1',
      'distribution',
      'roster',
      '2026-2027',
      'loc-1',
    ]);
  });

  it('drafts anahtarı', () => {
    expect(distributionKeys.drafts('org-1')).toEqual(['org', 'org-1', 'distribution', 'drafts']);
  });

  it('tüm anahtarlar "org", orgId, "distribution" önekiyle başlar', () => {
    expect(distributionKeys.roster('org-1', '2026-2027').slice(0, 3)).toEqual(['org', 'org-1', 'distribution']);
    expect(distributionKeys.drafts('org-1').slice(0, 3)).toEqual(['org', 'org-1', 'distribution']);
  });
});

describe('fetchDistributionRoster', () => {
  it('get_distribution_roster çağırır, locationId verilmezse p.location_id anahtarı HİÇ eklenmez, camelCase eşlenir', async () => {
    mockedRpc.mockResolvedValue({
      data: {
        cocuklar: [
          {
            child_id: 'child-1',
            first_name: 'Ali',
            last_name: 'Yılmaz',
            birth_date: '2022-01-01',
            gender: 'male',
            class_id: null,
            special_education: false,
            family_key: 'guardian-1',
            guardian_ids: ['guardian-1'],
          },
        ],
        siniflar: [
          {
            class_id: 'class-1',
            name: 'Papatya',
            capacity: 15,
            age_group: '3-4 yaş',
            academic_year: '2026-2027',
            location_id: 'loc-1',
            shift: 'sabah',
            mevcut: 5,
          },
        ],
      },
      error: null,
    } as never);

    const result = await fetchDistributionRoster('org-1', '2026-2027');

    expect(mockedRpc).toHaveBeenCalledWith('get_distribution_roster', {
      p: { organization_id: 'org-1', academic_year: '2026-2027' },
    });
    const [, gonderilenGovde] = mockedRpc.mock.calls[0]!;
    expect('location_id' in (gonderilenGovde as { p: Record<string, unknown> }).p).toBe(false);

    expect(result).toEqual({
      cocuklar: [
        {
          childId: 'child-1',
          firstName: 'Ali',
          lastName: 'Yılmaz',
          birthDate: '2022-01-01',
          gender: 'male',
          classId: null,
          specialEducation: false,
          familyKey: 'guardian-1',
          guardianIds: ['guardian-1'],
        },
      ],
      siniflar: [
        {
          classId: 'class-1',
          name: 'Papatya',
          capacity: 15,
          ageGroup: '3-4 yaş',
          academicYear: '2026-2027',
          locationId: 'loc-1',
          shift: 'sabah',
          mevcut: 5,
        },
      ],
    });
  });

  // G88 Dalga C (Sonnet-B; görev kartı ADIM 12a) — NEGATİF: `guardian_ids`
  // alanı satırda YOKSA (eski/kapsam dışı RPC sürümü) eşleyici FIRLAMAZ, `[]`
  // döner.
  it('guardian_ids alanı satırda yoksa guardianIds [] döner', async () => {
    mockedRpc.mockResolvedValue({
      data: {
        cocuklar: [
          {
            child_id: 'child-2',
            first_name: 'Zeynep',
            last_name: 'Kaya',
            birth_date: '2021-05-10',
            gender: 'female',
            class_id: null,
            special_education: false,
            family_key: null,
          },
        ],
        siniflar: [],
      },
      error: null,
    } as never);

    const result = await fetchDistributionRoster('org-1', '2026-2027');

    expect(result.cocuklar[0]!.guardianIds).toEqual([]);
  });

  it('locationId verilince p.location_id gönderilir', async () => {
    mockedRpc.mockResolvedValue({ data: { cocuklar: [], siniflar: [] }, error: null } as never);

    await fetchDistributionRoster('org-1', '2026-2027', 'loc-1');

    expect(mockedRpc).toHaveBeenCalledWith('get_distribution_roster', {
      p: { organization_id: 'org-1', academic_year: '2026-2027', location_id: 'loc-1' },
    });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(fetchDistributionRoster('org-1', '2026-2027')).rejects.toThrow('yetkisiz');
  });
});

describe('saveDistribution', () => {
  it('save_distribution çağırır; criteria/result snake_case, result_hash, id null (yeni taslak)', async () => {
    mockedRpc.mockResolvedValue({ data: { id: 'dist-1' }, error: null } as never);

    const result = await saveDistribution({
      organizationId: 'org-1',
      title: 'Taslak 1',
      period: '2026-2027',
      criteria: {
        mod: 'sinifsizlar',
        classIds: ['class-1', 'class-2'],
        locationId: null,
        kurallar: { cinsiyet: true, yas: false, kardes: true, ozelEgitimTavan: 2 },
        seed: 'a'.repeat(64),
        referansTarihi: '2026-09-01',
      },
      result: {
        yerlesen: [{ childId: 'child-1', classId: 'class-1' }],
        yerlesemeyen: [{ childId: 'child-2', sebep: 'kapasite' }],
      },
      resultHash: 'b'.repeat(64),
    });

    expect(mockedRpc).toHaveBeenCalledWith('save_distribution', {
      p: {
        organization_id: 'org-1',
        id: null,
        title: 'Taslak 1',
        period: '2026-2027',
        criteria: {
          mod: 'sinifsizlar',
          class_ids: ['class-1', 'class-2'],
          location_id: null,
          kurallar: { cinsiyet: true, yas: false, kardes: true, ozel_egitim_tavan: 2 },
          seed: 'a'.repeat(64),
          referans_tarihi: '2026-09-01',
        },
        result: {
          yerlesen: [{ child_id: 'child-1', class_id: 'class-1' }],
          yerlesemeyen: [{ child_id: 'child-2', sebep: 'kapasite' }],
        },
        result_hash: 'b'.repeat(64),
      },
    });
    expect(result).toBe('dist-1');
  });

  it('id verilince (güncelleme) p.id AYNEN geçer', async () => {
    mockedRpc.mockResolvedValue({ data: { id: 'dist-1' }, error: null } as never);

    await saveDistribution({
      organizationId: 'org-1',
      id: 'dist-1',
      title: 'Taslak 1',
      period: '2026-2027',
      criteria: {
        mod: 'yeniden_dengele',
        classIds: [],
        locationId: 'loc-1',
        kurallar: { cinsiyet: false, yas: false, kardes: false, ozelEgitimTavan: null },
        seed: 'c'.repeat(64),
        referansTarihi: '2026-09-01',
      },
      result: { yerlesen: [], yerlesemeyen: [] },
      resultHash: 'd'.repeat(64),
    });

    const [, gonderilenGovde] = mockedRpc.mock.calls[0]!;
    expect((gonderilenGovde as { p: { id: string } }).p.id).toBe('dist-1');
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_girdi' } } as never);

    await expect(
      saveDistribution({
        organizationId: 'org-1',
        title: 'Taslak',
        period: '2026-2027',
        criteria: {
          mod: 'sinifsizlar',
          classIds: [],
          locationId: null,
          kurallar: { cinsiyet: false, yas: false, kardes: false, ozelEgitimTavan: null },
          seed: 'e'.repeat(64),
          referansTarihi: '2026-09-01',
        },
        result: { yerlesen: [], yerlesemeyen: [] },
        resultHash: 'f'.repeat(64),
      }),
    ).rejects.toThrow('gecersiz_girdi');
  });
});

describe('applyDistribution', () => {
  it('apply_distribution çağırır, {yerlesen, degisen} döner', async () => {
    mockedRpc.mockResolvedValue({ data: { yerlesen: 5, degisen: 2 }, error: null } as never);

    const result = await applyDistribution('org-1', 'dist-1');

    expect(mockedRpc).toHaveBeenCalledWith('apply_distribution', {
      p: { organization_id: 'org-1', id: 'dist-1' },
    });
    expect(result).toEqual({ yerlesen: 5, degisen: 2 });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'kapasite_asimi' } } as never);

    await expect(applyDistribution('org-1', 'dist-1')).rejects.toThrow('kapasite_asimi');
  });
});

describe('fetchDistributionDrafts', () => {
  interface SelfReturningBuilder {
    select: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    order: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
    then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) => unknown;
  }

  function makeBuilder(result: { data: unknown; error: unknown }): SelfReturningBuilder {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      limit: vi.fn(),
      then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    } satisfies SelfReturningBuilder;
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    builder.limit.mockReturnValue(builder);
    return builder;
  }

  it('distributions tablosunu select/eq/order/limit(10) zinciriyle sorgular, camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'dist-1',
          title: 'Taslak 1',
          period: '2026-2027',
          status: 'draft',
          seed: 'a'.repeat(64),
          result_hash: 'b'.repeat(64),
          updated_at: '2026-09-17T10:00:00Z',
          applied_at: null,
          criteria: null,
          result: null,
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDistributionDrafts('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('distributions');
    expect(builder.select).toHaveBeenCalledWith(
      'id,title,period,status,seed,result_hash,updated_at,applied_at,criteria,result',
    );
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.order).toHaveBeenCalledWith('updated_at', { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(10);
    expect(result).toEqual([
      {
        id: 'dist-1',
        title: 'Taslak 1',
        period: '2026-2027',
        status: 'draft',
        seed: 'a'.repeat(64),
        resultHash: 'b'.repeat(64),
        updatedAt: '2026-09-17T10:00:00Z',
        appliedAt: null,
        criteria: null,
        result: null,
      },
    ]);
  });

  // G88 Dalga C (Sonnet-B; görev kartı ADIM 12b) — `result` sütunu SEÇİLİR ve
  // savunmacı `toDraftResult` ile camelCase eşlenir; `toDraftCriteria` İLE
  // AYNI ilke.
  it('result sütunu SEÇİLİR ve camelCase eşlenir (yerlesen child_id/class_id → childId/classId)', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'dist-5',
          title: 'Taslak 5',
          period: '2026-2027',
          status: 'draft',
          seed: 'i'.repeat(64),
          result_hash: 'j'.repeat(64),
          updated_at: '2026-09-23T10:00:00Z',
          applied_at: null,
          criteria: null,
          result: {
            yerlesen: [
              { child_id: 'child-1', class_id: 'class-1' },
              { child_id: 'child-2', class_id: 'class-2' },
            ],
          },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDistributionDrafts('org-1');

    expect(result[0]!.result).toEqual({
      yerlesen: [
        { childId: 'child-1', classId: 'class-1' },
        { childId: 'child-2', classId: 'class-2' },
      ],
    });
  });

  // NEGATİF — bozuk/yabancı `result` jsonb'si (düz string / `yerlesen` dizi
  // değil / eleman şekle uymuyor) FIRLATMAZ; uymayan TEK TEK elemanlar
  // atlanır, diziyi tamamen geçersiz saymaz.
  it('bozuk result (düz string, yerlesen dizi değil) -> result: null döner, FIRLATMAZ', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'dist-6',
          title: 'Taslak 6',
          period: '2026-2027',
          status: 'draft',
          seed: 'k'.repeat(64),
          result_hash: 'l'.repeat(64),
          updated_at: '2026-09-23T10:00:00Z',
          applied_at: null,
          criteria: null,
          result: 'bozuk-jsonb',
        },
        {
          id: 'dist-7',
          title: 'Taslak 7',
          period: '2026-2027',
          status: 'draft',
          seed: 'm'.repeat(64),
          result_hash: 'n'.repeat(64),
          updated_at: '2026-09-23T09:00:00Z',
          applied_at: null,
          criteria: null,
          result: { yerlesen: 'not-an-array' },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const veri = await fetchDistributionDrafts('org-1');

    expect(veri[0]!.result).toBeNull();
    expect(veri[1]!.result).toBeNull();
  });

  it('result.yerlesen içindeki şekle uymayan eleman SESSİZCE atlanır, diğerleri kalır', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'dist-8',
          title: 'Taslak 8',
          period: '2026-2027',
          status: 'draft',
          seed: 'o'.repeat(64),
          result_hash: 'p'.repeat(64),
          updated_at: '2026-09-23T08:00:00Z',
          applied_at: null,
          criteria: null,
          result: {
            yerlesen: [
              { child_id: 'child-1', class_id: 'class-1' },
              { child_id: 'child-2' }, // class_id eksik — atlanır
              'bozuk-eleman',
            ],
          },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const veri = await fetchDistributionDrafts('org-1');

    expect(veri[0]!.result).toEqual({ yerlesen: [{ childId: 'child-1', classId: 'class-1' }] });
  });

  it('criteria sütunu SEÇİLİR ve camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'dist-2',
          title: 'Taslak 2',
          period: '2026-2027',
          status: 'draft',
          seed: 'c'.repeat(64),
          result_hash: 'd'.repeat(64),
          updated_at: '2026-09-17T11:00:00Z',
          applied_at: null,
          criteria: {
            mod: 'yeniden_dengele',
            class_ids: ['class-1', 'class-2'],
            location_id: null,
            kurallar: { cinsiyet: true, yas: false, kardes: true, ozel_egitim_tavan: 2 },
            seed: 'c'.repeat(64),
            referans_tarihi: '2026-09-01',
          },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDistributionDrafts('org-1');

    const secilenSutunlar = builder.select.mock.calls[0]![0] as string;
    expect(secilenSutunlar).toContain('criteria');
    expect(result[0]!.criteria).toEqual({
      mod: 'yeniden_dengele',
      classIds: ['class-1', 'class-2'],
      locationId: null,
      kurallar: { cinsiyet: true, yas: false, kardes: true, ozelEgitimTavan: 2 },
      referansTarihi: '2026-09-01',
    });
  });

  it('bozuk criteria (düz string ya da geçersiz mod) -> criteria: null döner, diğer alanlar dolu kalır, FIRLATMAZ', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'dist-3',
          title: 'Taslak 3',
          period: '2026-2027',
          status: 'draft',
          seed: 'e'.repeat(64),
          result_hash: 'f'.repeat(64),
          updated_at: '2026-09-17T12:00:00Z',
          applied_at: null,
          criteria: 'bozuk-jsonb',
        },
        {
          id: 'dist-4',
          title: 'Taslak 4',
          period: '2026-2027',
          status: 'draft',
          seed: 'g'.repeat(64),
          result_hash: 'h'.repeat(64),
          updated_at: '2026-09-17T13:00:00Z',
          applied_at: null,
          criteria: { mod: 'x', class_ids: [], location_id: null, kurallar: {}, seed: '', referans_tarihi: '' },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const veri = await fetchDistributionDrafts('org-1');

    expect(veri[0]!.criteria).toBeNull();
    expect(veri[0]!.id).toBe('dist-3');
    expect(veri[1]!.criteria).toBeNull();
    expect(veri[1]!.id).toBe('dist-4');
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchDistributionDrafts('org-1')).rejects.toThrow('boom');
  });
});

describe('mapDistributionError', () => {
  it('kapasite_asimi -> DISTRIBUTION_METIN.hatalar.kapasite_asimi', () => {
    expect(mapDistributionError(new Error('kapasite_asimi'))).toBe(DISTRIBUTION_METIN.hatalar.kapasite_asimi);
  });

  it('bilinmeyen kod -> genel yedek metin', () => {
    expect(mapDistributionError(new Error('beklenmeyen_kod'))).toBe(DISTRIBUTION_METIN.hatalar.bilinmeyen);
  });
});
