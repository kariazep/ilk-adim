// apps/web/tests/features/academic-year-api.test.ts — G67-B Görev 2.
// features/academic-year/{api.ts,messages.ts} birim testleri. Kalıp:
// tests/features/distribution-api.test.ts (G66 Dalga B) BİREBİR — supabase
// mock'u çıplak `vi.mock` fabrikasıyla (`rpc`/`from` yalnız `vi.fn()`);
// `.from()` zincirleri kendini döndüren builder + `then` kalıbıyla taklit
// edilir.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { rpc: vi.fn(), from: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import {
  academicYearKeys,
  fetchOrganizationSettings,
  saveOrganizationSettings,
  fetchRolloverRoster,
  saveRollover,
  applyRollover,
  fetchRollovers,
  mapRolloverError,
} from '../../src/features/academic-year/api';
import { ACADEMIC_YEAR_METIN } from '../../src/features/academic-year/messages';
import type { DevirSonucu } from '@shared/yil-devri';

const mockedRpc = vi.mocked(supabase.rpc);
const mockedFrom = vi.mocked(supabase.from);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('academicYearKeys', () => {
  it('tüm anahtarlar "org", orgId, "academicYear" önekiyle başlar', () => {
    expect(academicYearKeys.all('org-1')).toEqual(['org', 'org-1', 'academicYear']);
    expect(academicYearKeys.settings('org-1')).toEqual(['org', 'org-1', 'academicYear', 'settings']);
    expect(academicYearKeys.roster('org-1')).toEqual(['org', 'org-1', 'academicYear', 'roster']);
    expect(academicYearKeys.rollovers('org-1')).toEqual(['org', 'org-1', 'academicYear', 'rollovers']);
  });
});

interface SelfReturningBuilder {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  maybeSingle: ReturnType<typeof vi.fn>;
  then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) => unknown;
}

function makeBuilder(result: { data: unknown; error: unknown }): SelfReturningBuilder {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    maybeSingle: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  } satisfies SelfReturningBuilder;
  builder.select.mockReturnValue(builder);
  builder.eq.mockReturnValue(builder);
  builder.order.mockReturnValue(builder);
  builder.limit.mockReturnValue(builder);
  builder.maybeSingle.mockResolvedValue(result);
  return builder;
}

describe('fetchOrganizationSettings', () => {
  it('satır varsa select sütun listesi + eq + maybeSingle, camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: { current_academic_year: '2030-2031', updated_at: '2026-09-17T10:00:00Z' },
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchOrganizationSettings('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('organization_settings');
    expect(builder.select).toHaveBeenCalledWith('current_academic_year,updated_at');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.maybeSingle).toHaveBeenCalled();
    expect(result).toEqual({ currentAcademicYear: '2030-2031', updatedAt: '2026-09-17T10:00:00Z' });
  });

  it('satır yoksa null döner', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchOrganizationSettings('org-1');

    expect(result).toBeNull();
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'yetkisiz' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchOrganizationSettings('org-1')).rejects.toThrow('yetkisiz');
  });
});

describe('saveOrganizationSettings', () => {
  it('save_organization_settings çağırır, {p_org, p:{current_academic_year}} gönderir', async () => {
    mockedRpc.mockResolvedValue({ data: { current_academic_year: '2027-2028' }, error: null } as never);

    const result = await saveOrganizationSettings('org-1', '2027-2028');

    expect(mockedRpc).toHaveBeenCalledWith('save_organization_settings', {
      p_org: 'org-1',
      p: { current_academic_year: '2027-2028' },
    });
    expect(result).toEqual({ currentAcademicYear: '2027-2028' });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_girdi' } } as never);

    await expect(saveOrganizationSettings('org-1', 'bozuk')).rejects.toThrow('gecersiz_girdi');
  });
});

describe('fetchRolloverRoster', () => {
  it('get_rollover_roster çağırır, snake_case → camelCase eşlenir (cocuklar + siniflar tüm alanlar)', async () => {
    mockedRpc.mockResolvedValue({
      data: {
        cari_yil: '2026-2027',
        to_year: '2027-2028',
        uygulanmis_devir_var: false,
        cocuklar: [
          {
            child_id: 'child-1',
            first_name: 'Ali',
            last_name: 'Yılmaz',
            birth_date: '2021-01-01',
            gender: 'male',
            special_education: false,
            status: 'active',
            class_id: 'class-1',
            family_key: 'guardian-1',
            guardian_ids: ['guardian-1'],
            acik_fatura_sayi: 3,
            // numeric PostgREST'ten STRING gelebilir — `Number(...)` sarması
            // kanıtı (görev kartı ADIM 17 AYNEN).
            acik_fatura_tutar: '230.00',
          },
        ],
        siniflar: [
          {
            class_id: 'class-1',
            name: 'Kelebekler',
            capacity: 15,
            age_group: '3-4 yaş',
            academic_year: '2026-2027',
            location_id: 'loc-1',
            shift: 'sabah',
            color: '#fff',
            ogretmen_sayisi: 2,
            cocuk_sayisi: 10,
          },
        ],
      },
      error: null,
    } as never);

    const result = await fetchRolloverRoster('org-1');

    expect(mockedRpc).toHaveBeenCalledWith('get_rollover_roster', { p: { organization_id: 'org-1' } });
    expect(result).toEqual({
      cariYil: '2026-2027',
      toYear: '2027-2028',
      uygulanmisDevirVar: false,
      cocuklar: [
        {
          childId: 'child-1',
          firstName: 'Ali',
          lastName: 'Yılmaz',
          birthDate: '2021-01-01',
          gender: 'male',
          specialEducation: false,
          status: 'active',
          classId: 'class-1',
          familyKey: 'guardian-1',
          guardianIds: ['guardian-1'],
          acikFaturaSayi: 3,
          acikFaturaTutar: 230,
        },
      ],
      siniflar: [
        {
          classId: 'class-1',
          name: 'Kelebekler',
          capacity: 15,
          ageGroup: '3-4 yaş',
          academicYear: '2026-2027',
          locationId: 'loc-1',
          shift: 'sabah',
          color: '#fff',
          ogretmenSayisi: 2,
          cocukSayisi: 10,
        },
      ],
    });
  });

  // G88 Dalga C (Sonnet-B; görev kartı ADIM 17) — NEGATİF: `guardian_ids`/
  // `acik_fatura_sayi`/`acik_fatura_tutar` satırda YOKSA (eski/kapsam dışı
  // RPC sürümü) eşleyici FIRLAMAZ, sırasıyla `[]`/`0`/`0` geri düşer.
  it('guardian_ids/acik_fatura_sayi/acik_fatura_tutar alanları eksikse [] / 0 / 0 geri düşer', async () => {
    mockedRpc.mockResolvedValue({
      data: {
        cari_yil: '2026-2027',
        to_year: '2027-2028',
        uygulanmis_devir_var: false,
        cocuklar: [
          {
            child_id: 'child-2',
            first_name: 'Zeynep',
            last_name: 'Kaya',
            birth_date: '2021-05-10',
            gender: 'female',
            special_education: false,
            status: 'active',
            class_id: null,
            family_key: null,
          },
        ],
        siniflar: [],
      },
      error: null,
    } as never);

    const result = await fetchRolloverRoster('org-1');

    expect(result.cocuklar[0]!.guardianIds).toEqual([]);
    expect(result.cocuklar[0]!.acikFaturaSayi).toBe(0);
    expect(result.cocuklar[0]!.acikFaturaTutar).toBe(0);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(fetchRolloverRoster('org-1')).rejects.toThrow('yetkisiz');
  });
});

function devirSonucu(): DevirSonucu {
  return {
    kararlar: [
      { childId: 'child-1', karar: 'terfi', classKey: 'k1' },
      { childId: 'child-2', karar: 'mezun', classKey: null },
    ],
    ozet: { terfi: 1, sinifsiz: 0, mezun: 1, ayrildi: 0 },
  };
}

describe('saveRollover', () => {
  it('save_academic_year_rollover çağırır; plan/kurallar/kararlar/ozet/result_hash TAM snake gövde şekli, id null (yeni taslak)', async () => {
    mockedRpc.mockResolvedValue({ data: { id: 'rollover-1' }, error: null } as never);

    const result = await saveRollover({
      organizationId: 'org-1',
      criteria: {
        plan: [
          {
            key: 'k1',
            name: 'Kelebekler',
            capacity: 15,
            ageGroup: '4-5 yaş',
            locationId: 'loc-1',
            shift: 'sabah',
            color: '#fff',
            sourceClassId: 'class-1',
          },
        ],
        kurallar: { cinsiyet: true, yas: false, kardes: true, ozelEgitimTavan: 2 },
        seed: 'a'.repeat(64),
        referansTarihi: '2027-09-01',
      },
      result: devirSonucu(),
      resultHash: 'b'.repeat(64),
    });

    expect(mockedRpc).toHaveBeenCalledWith('save_academic_year_rollover', {
      p: {
        organization_id: 'org-1',
        id: null,
        criteria: {
          plan: [
            {
              key: 'k1',
              name: 'Kelebekler',
              capacity: 15,
              age_group: '4-5 yaş',
              location_id: 'loc-1',
              shift: 'sabah',
              color: '#fff',
              source_class_id: 'class-1',
            },
          ],
          kurallar: { cinsiyet: true, yas: false, kardes: true, ozel_egitim_tavan: 2 },
          seed: 'a'.repeat(64),
          referans_tarihi: '2027-09-01',
        },
        result: {
          kararlar: [
            { child_id: 'child-1', karar: 'terfi', class_key: 'k1' },
            { child_id: 'child-2', karar: 'mezun', class_key: null },
          ],
          ozet: { terfi: 1, sinifsiz: 0, mezun: 1, ayrildi: 0 },
        },
        result_hash: 'b'.repeat(64),
      },
    });
    expect(result).toEqual({ id: 'rollover-1' });
  });

  it('id verilince (güncelleme) p.id AYNEN geçer', async () => {
    mockedRpc.mockResolvedValue({ data: { id: 'rollover-1' }, error: null } as never);

    await saveRollover({
      organizationId: 'org-1',
      id: 'rollover-1',
      criteria: {
        plan: [],
        kurallar: { cinsiyet: false, yas: false, kardes: false, ozelEgitimTavan: null },
        seed: 'c'.repeat(64),
        referansTarihi: '2027-09-01',
      },
      result: { kararlar: [], ozet: { terfi: 0, sinifsiz: 0, mezun: 0, ayrildi: 0 } },
      resultHash: 'd'.repeat(64),
    });

    const [, gonderilenGovde] = mockedRpc.mock.calls[0]!;
    expect((gonderilenGovde as { p: { id: string } }).p.id).toBe('rollover-1');
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_girdi' } } as never);

    await expect(
      saveRollover({
        organizationId: 'org-1',
        criteria: {
          plan: [],
          kurallar: { cinsiyet: false, yas: false, kardes: false, ozelEgitimTavan: null },
          seed: 'e'.repeat(64),
          referansTarihi: '2027-09-01',
        },
        result: { kararlar: [], ozet: { terfi: 0, sinifsiz: 0, mezun: 0, ayrildi: 0 } },
        resultHash: 'f'.repeat(64),
      }),
    ).rejects.toThrow('gecersiz_girdi');
  });
});

describe('applyRollover', () => {
  it('apply_academic_year_rollover çağırır, {organization_id, id} gönderir, yeni_sinif→yeniSinif eşlenir', async () => {
    mockedRpc.mockResolvedValue({
      data: { yeni_sinif: 3, terfi: 5, sinifsiz: 1, mezun: 2, ayrildi: 0 },
      error: null,
    } as never);

    const result = await applyRollover({ organizationId: 'org-1', id: 'rollover-1' });

    expect(mockedRpc).toHaveBeenCalledWith('apply_academic_year_rollover', {
      p: { organization_id: 'org-1', id: 'rollover-1' },
    });
    expect(result).toEqual({ yeniSinif: 3, terfi: 5, sinifsiz: 1, mezun: 2, ayrildi: 0 });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'zaten_devredildi' } } as never);

    await expect(applyRollover({ organizationId: 'org-1', id: 'rollover-1' })).rejects.toThrow('zaten_devredildi');
  });
});

describe('fetchRollovers', () => {
  it('academic_year_rollovers tablosunu select/eq/order/limit(10) zinciriyle sorgular, camelCase eşlenir (criteria/result_hash DAHİL — G78 K4)', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'rollover-1',
          from_year: '2026-2027',
          to_year: '2027-2028',
          status: 'draft',
          result: { kararlar: [], ozet: { terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 } },
          result_hash: 'hash-1',
          criteria: {
            plan: [
              {
                key: 'k-class-1',
                name: 'Kelebekler',
                capacity: 20,
                age_group: null,
                location_id: 'loc-1',
                shift: 'sabah',
                color: null,
                source_class_id: 'class-1',
              },
            ],
            kurallar: { cinsiyet: true, yas: true, kardes: true, ozel_egitim_tavan: null },
            seed: 'a'.repeat(64),
            referans_tarihi: '2027-06-01',
          },
          applied_at: null,
          updated_at: '2026-09-17T10:00:00Z',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchRollovers('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('academic_year_rollovers');
    expect(builder.select).toHaveBeenCalledWith(
      'id,from_year,to_year,status,result,result_hash,criteria,applied_at,updated_at',
    );
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.order).toHaveBeenCalledWith('updated_at', { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(10);
    expect(result).toEqual([
      {
        id: 'rollover-1',
        fromYear: '2026-2027',
        toYear: '2027-2028',
        status: 'draft',
        ozet: { terfi: 1, sinifsiz: 0, mezun: 0, ayrildi: 0 },
        resultHash: 'hash-1',
        criteria: {
          plan: [
            {
              key: 'k-class-1',
              name: 'Kelebekler',
              capacity: 20,
              ageGroup: null,
              locationId: 'loc-1',
              shift: 'sabah',
              color: null,
              sourceClassId: 'class-1',
            },
          ],
          kurallar: { cinsiyet: true, yas: true, kardes: true, ozelEgitimTavan: null },
          seed: 'a'.repeat(64),
          referansTarihi: '2027-06-01',
        },
        appliedAt: null,
        updatedAt: '2026-09-17T10:00:00Z',
      },
    ]);
  });

  it('bozuk/yabancı result.ozet (dizi, eksik alan, düz string) -> ozet: null, diğer alanlar dolu kalır, FIRLATMAZ', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'rollover-2',
          from_year: '2026-2027',
          to_year: '2027-2028',
          status: 'applied',
          result: 'bozuk-jsonb',
          result_hash: null,
          criteria: null,
          applied_at: '2026-09-17T12:00:00Z',
          updated_at: '2026-09-17T11:00:00Z',
        },
        {
          id: 'rollover-3',
          from_year: '2025-2026',
          to_year: '2026-2027',
          status: 'draft',
          result: { kararlar: [], ozet: { terfi: 1 } },
          result_hash: null,
          criteria: null,
          applied_at: null,
          updated_at: '2026-09-17T09:00:00Z',
        },
        {
          id: 'rollover-4',
          from_year: '2024-2025',
          to_year: '2025-2026',
          status: 'draft',
          result: { kararlar: [], ozet: [] },
          result_hash: null,
          criteria: null,
          applied_at: null,
          updated_at: '2026-09-17T08:00:00Z',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchRollovers('org-1');

    expect(result[0]!.ozet).toBeNull();
    expect(result[0]!.id).toBe('rollover-2');
    expect(result[1]!.ozet).toBeNull();
    expect(result[2]!.ozet).toBeNull();
  });

  // G78 K4 (Sonnet-B) — `criteriaAyristir` (api.ts, dosya-içi) SAVUNMACI
  // eşleyici: bozuk/yabancı `criteria` jsonb'si (dizi, eksik/yanlış tipte
  // alan, `plan` dizi değil, `kurallar` nesne değil) FIRLATMAZ, `null` döner.
  it('bozuk/yabancı criteria (dizi, plan dizi değil, kurallar nesne değil, seed/referans_tarihi eksik) -> criteria: null, FIRLATMAZ', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'rollover-5',
          from_year: '2026-2027',
          to_year: '2027-2028',
          status: 'draft',
          result: { kararlar: [], ozet: { terfi: 0, sinifsiz: 0, mezun: 0, ayrildi: 0 } },
          result_hash: null,
          criteria: ['bozuk', 'dizi'],
          applied_at: null,
          updated_at: '2026-09-22T10:00:00Z',
        },
        {
          id: 'rollover-6',
          from_year: '2026-2027',
          to_year: '2027-2028',
          status: 'draft',
          result: { kararlar: [], ozet: { terfi: 0, sinifsiz: 0, mezun: 0, ayrildi: 0 } },
          result_hash: null,
          criteria: { plan: 'not-an-array', kurallar: {}, seed: 'x', referans_tarihi: 'y' },
          applied_at: null,
          updated_at: '2026-09-22T09:00:00Z',
        },
        {
          id: 'rollover-7',
          from_year: '2026-2027',
          to_year: '2027-2028',
          status: 'draft',
          result: { kararlar: [], ozet: { terfi: 0, sinifsiz: 0, mezun: 0, ayrildi: 0 } },
          result_hash: null,
          criteria: { plan: [], kurallar: 'bozuk', seed: 'x', referans_tarihi: 'y' },
          applied_at: null,
          updated_at: '2026-09-22T08:00:00Z',
        },
        {
          id: 'rollover-8',
          from_year: '2026-2027',
          to_year: '2027-2028',
          status: 'draft',
          result: { kararlar: [], ozet: { terfi: 0, sinifsiz: 0, mezun: 0, ayrildi: 0 } },
          result_hash: null,
          criteria: { plan: [], kurallar: { cinsiyet: true, yas: true, kardes: true, ozel_egitim_tavan: null } },
          applied_at: null,
          updated_at: '2026-09-22T07:00:00Z',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchRollovers('org-1');

    expect(result.map((r) => r.criteria)).toEqual([null, null, null, null]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchRollovers('org-1')).rejects.toThrow('boom');
  });
});

describe('mapRolloverError', () => {
  it('8 hata kodunun her biri kendi Türkçe mesajını döner', () => {
    expect(mapRolloverError(new Error('yetkisiz'))).toBe(ACADEMIC_YEAR_METIN.hatalar.yetkisiz);
    expect(mapRolloverError(new Error('gecersiz_girdi'))).toBe(ACADEMIC_YEAR_METIN.hatalar.gecersiz_girdi);
    expect(mapRolloverError(new Error('gecersiz_durum'))).toBe(ACADEMIC_YEAR_METIN.hatalar.gecersiz_durum);
    expect(mapRolloverError(new Error('yil_uyumsuz'))).toBe(ACADEMIC_YEAR_METIN.hatalar.yil_uyumsuz);
    expect(mapRolloverError(new Error('zaten_devredildi'))).toBe(ACADEMIC_YEAR_METIN.hatalar.zaten_devredildi);
    expect(mapRolloverError(new Error('sinif_adi_cakisiyor'))).toBe(ACADEMIC_YEAR_METIN.hatalar.sinif_adi_cakisiyor);
    expect(mapRolloverError(new Error('kapasite_asimi'))).toBe(ACADEMIC_YEAR_METIN.hatalar.kapasite_asimi);
    expect(mapRolloverError(new Error('yas_grubu_uyumsuz'))).toBe(ACADEMIC_YEAR_METIN.hatalar.yas_grubu_uyumsuz);
  });

  it('bilinmeyen kod -> genel yedek metin', () => {
    expect(mapRolloverError(new Error('beklenmeyen_kod'))).toBe(ACADEMIC_YEAR_METIN.hatalar.bilinmeyen);
  });

  it('Error olmayan bir değer de genel yedek metne düşer', () => {
    expect(mapRolloverError('sıradan string')).toBe(ACADEMIC_YEAR_METIN.hatalar.bilinmeyen);
  });
});
