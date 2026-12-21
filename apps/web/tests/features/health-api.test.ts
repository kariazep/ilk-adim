// apps/web/tests/features/health-api.test.ts
// features/health/api.ts birim testleri (Dalga 3 Görev 3 — Fix turu 1,
// incelemeci Important #1). privacy-api.test.ts'teki
// AYNI kalıp: `supabase.rpc`/`supabase.from` module-seviyesinde mock'lanır,
// GERÇEK fetchHealthProfile/saveHealthProfile/fetchHealthSummary fonksiyonları
// çalıştırılır. Bu dosyanın ANA gerekçesi: child-form.test.tsx ile children-
// detail.test.tsx'in İKİSİ de `features/health/api`'yi
// module-seviyesinde mock'luyor (health-card.tsx'in kendi
// query/mutation'larını izole etmek için) — bu yüzden `saveHealthProfile`'ın
// gerçek gövdesindeki (features/health/api.ts) FULL-REPLACE (8 anahtar, `?? null`)
// dönüşümü o iki ekran testinde HİÇ ÇALIŞTIRILMIYORDU. Burada saveHealthProfile
// GERÇEK haliyle çağrılır ve `p_profile` jsonb'sinin TAM 8 anahtarını (tam/
// kısmi/boş profil senaryolarında) ürettiği doğrulanır.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { SaglikProfili } from '@shared/health';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

import { supabase } from '../../src/lib/supabase';
import {
  healthKeys,
  fetchHealthProfile,
  saveHealthProfile,
  fetchHealthSummary,
  fetchHealthProfiles,
  yemekhaneSatiri,
  logHealthExport,
  EMPTY_HEALTH_PROFILE,
  type HealthProfileListRow,
} from '../../src/features/health/api';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);

// fetchHealthProfile — `.maybeSingle()` ile
// biten zincir kalıbı (`.select().eq().eq().maybeSingle()`).
interface HealthProfileQueryBuilder {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  maybeSingle: ReturnType<typeof vi.fn>;
  then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) => unknown;
}

const CHAIN_METHODS = ['select', 'eq', 'maybeSingle'] as const;

function makeBuilder(result: { data: unknown; error: unknown }): HealthProfileQueryBuilder {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    maybeSingle: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  } satisfies HealthProfileQueryBuilder;
  for (const key of CHAIN_METHODS) {
    builder[key].mockReturnValue(builder);
  }
  return builder;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('healthKeys', () => {
  it("profile(orgId,childId) → ['org', orgId, 'health', 'profile', childId]", () => {
    expect(healthKeys.profile('org-1', 'child-1')).toEqual(['org', 'org-1', 'health', 'profile', 'child-1']);
  });

  it("summary(orgId,childId) → ['org', orgId, 'health', 'summary', childId]", () => {
    expect(healthKeys.summary('org-1', 'child-1')).toEqual(['org', 'org-1', 'health', 'summary', 'child-1']);
  });
});

describe('fetchHealthProfile', () => {
  it('organization_id+child_id filtreli, maybeSingle; satır camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: {
        blood_type: 'A+',
        allergies: ['fistik'],
        allergy_notes: 'Fıstık yerse kızarıklık.',
        illnesses: ['astim'],
        diet_notes: 'Şeker verilmesin.',
        medication_notes: 'Ventolin.',
        emergency_notes: 'Anneyi ara.',
        special_condition: 'Yükseklerden korkuyor.',
      },
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchHealthProfile('org-1', 'child-1');

    expect(mockedFrom).toHaveBeenCalledWith('child_health_profiles');
    expect(builder.select).toHaveBeenCalledWith(
      'blood_type,allergies,allergy_notes,illnesses,diet_notes,medication_notes,emergency_notes,special_condition',
    );
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('child_id', 'child-1');
    expect(builder.maybeSingle).toHaveBeenCalled();

    expect(result).toEqual({
      bloodType: 'A+',
      allergies: ['fistik'],
      allergyNotes: 'Fıstık yerse kızarıklık.',
      illnesses: ['astim'],
      dietNotes: 'Şeker verilmesin.',
      medicationNotes: 'Ventolin.',
      emergencyNotes: 'Anneyi ara.',
      specialCondition: 'Yükseklerden korkuyor.',
    });
  });

  it('satır YOKSA (profil hiç oluşturulmamış — save_health_profile hiç çağrılmamış): EMPTY_HEALTH_PROFILE döner, HATA DEĞİL', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchHealthProfile('org-1', 'child-1');
    expect(result).toEqual(EMPTY_HEALTH_PROFILE);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchHealthProfile('org-1', 'child-1')).rejects.toThrow('boom');
  });
});

// saveHealthProfile — İncelemeci Important #1 ANA konusu: `save_health_
// profile` RPC'sinin `p_profile` jsonb'si HER ZAMAN 8 snake_case anahtarını
// (`?? null` ile) taşımalı — SaglikProfili'nin bir alanı `undefined`
// bırakılsa/hiç gönderilmese BİLE (G2 devir notu: FULL-REPLACE, eksik
// gönderim = sessiz veri kaybı). Üç senaryo: tam profil / kısmi profil
// (bazı alanlar undefined) / boş profil ({}) — üçünde de TAM 8 anahtar.
describe('saveHealthProfile', () => {
  const TAM_PROFIL: SaglikProfili = {
    bloodType: 'A+',
    allergies: ['fistik', 'sut'],
    allergyNotes: 'Fıstık yerse kızarıklık.',
    illnesses: ['astim'],
    dietNotes: 'Şeker verilmesin.',
    medicationNotes: 'Ventolin.',
    emergencyNotes: 'Anneyi ara.',
    specialCondition: 'Yükseklerden korkuyor.',
  };

  it('TAM profil: p_profile 8 snake_case anahtarını BİREBİR (dönüşümsüz) taşır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await saveHealthProfile('org-1', 'child-1', TAM_PROFIL);

    expect(mockedRpc).toHaveBeenCalledWith('save_health_profile', {
      p_org: 'org-1',
      p_child: 'child-1',
      p_profile: {
        blood_type: 'A+',
        allergies: ['fistik', 'sut'],
        allergy_notes: 'Fıstık yerse kızarıklık.',
        illnesses: ['astim'],
        diet_notes: 'Şeker verilmesin.',
        medication_notes: 'Ventolin.',
        emergency_notes: 'Anneyi ara.',
        special_condition: 'Yükseklerden korkuyor.',
      },
    });
  });

  it('KISMİ profil (bazı alanlar undefined): p_profile YİNE 8 anahtarın TAMAMINI taşır, gönderilmeyenler null olur', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    const kismiProfil: SaglikProfili = {
      bloodType: 'B+',
      allergies: undefined,
      allergyNotes: undefined,
      illnesses: ['epilepsi'],
      dietNotes: undefined,
      medicationNotes: 'Depakin.',
      emergencyNotes: undefined,
      specialCondition: undefined,
    };

    await saveHealthProfile('org-1', 'child-1', kismiProfil);

    expect(mockedRpc).toHaveBeenCalledWith('save_health_profile', {
      p_org: 'org-1',
      p_child: 'child-1',
      p_profile: {
        blood_type: 'B+',
        allergies: null,
        allergy_notes: null,
        illnesses: ['epilepsi'],
        diet_notes: null,
        medication_notes: 'Depakin.',
        emergency_notes: null,
        special_condition: null,
      },
    });
  });

  it('BOŞ profil ({}): p_profile 8 anahtarın TAMAMINI null olarak taşır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await saveHealthProfile('org-1', 'child-1', {});

    expect(mockedRpc).toHaveBeenCalledWith('save_health_profile', {
      p_org: 'org-1',
      p_child: 'child-1',
      p_profile: {
        blood_type: null,
        allergies: null,
        allergy_notes: null,
        illnesses: null,
        diet_notes: null,
        medication_notes: null,
        emergency_notes: null,
        special_condition: null,
      },
    });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'riza_yok' } } as never);

    await expect(saveHealthProfile('org-1', 'child-1', TAM_PROFIL)).rejects.toThrow('riza_yok');
  });
});

describe('fetchHealthSummary', () => {
  it("get_child_health_summary RPC'sini p_org/p_child ile çağırır; sonuç camelCase eşlenir", async () => {
    mockedRpc.mockResolvedValue({
      data: { special_condition: 'Yükseklerden korkuyor.', riza_var: true },
      error: null,
    } as never);

    const result = await fetchHealthSummary('org-1', 'child-1');

    expect(mockedRpc).toHaveBeenCalledWith('get_child_health_summary', { p_org: 'org-1', p_child: 'child-1' });
    expect(result).toEqual({ specialCondition: 'Yükseklerden korkuyor.', rizaVar: true });
  });

  it('rıza yok/veri yok: {null,false} camelCase eşlenir', async () => {
    mockedRpc.mockResolvedValue({ data: { special_condition: null, riza_var: false }, error: null } as never);

    const result = await fetchHealthSummary('org-1', 'child-1');
    expect(result).toEqual({ specialCondition: null, rizaVar: false });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(fetchHealthSummary('org-1', 'child-1')).rejects.toThrow('yetkisiz');
  });
});

// fetchHealthProfiles — v1.1 sertleştirme paketi Görev 11: eski "children +
// child_health_profiles + get_org_health_consent_status" ÜÇ-istekli kalıbı
// TEK get_org_health_roster RPC çağrısına indi. TAM-nesne eşleme assert'i
// (bu dosyanın FULL-REPLACE kilidi felsefesi AYNEN) HER satırın tüm
// camelCase alanlarını doğrular — sınıfı OLAN (class_color→classColorIndex
// dönüşümü dahil) ve sınıfsız (class_id null → classColorIndex null) iki
// satır TEK assert'te.
describe('fetchHealthProfiles', () => {
  it("get_org_health_roster RPC'sini p_org ile çağırır; satırlar TAM-nesne camelCase eşlenir (sınıflı + sınıfsız satır)", async () => {
    mockedRpc.mockResolvedValue({
      data: [
        {
          child_id: 'child-1',
          first_name: 'Ada',
          last_name: 'Yılmaz',
          class_id: 'class-1',
          class_name: 'Papatya Grubu',
          class_color: 'class-3',
          class_shift: 'sabah',
          blood_type: 'A+',
          allergies: ['fistik'],
          allergy_notes: 'Fıstık yerse kızarıklık.',
          illnesses: ['astim'],
          diet_notes: 'Şeker verilmesin.',
          medication_notes: 'Ventolin.',
          emergency_notes: 'Anneyi ara.',
          special_condition: 'Yükseklerden korkuyor.',
          riza_var: true,
        },
        {
          child_id: 'child-2',
          first_name: 'Deniz',
          last_name: 'Kaya',
          class_id: null,
          class_name: null,
          class_color: null,
          class_shift: null,
          blood_type: null,
          allergies: null,
          allergy_notes: null,
          illnesses: null,
          diet_notes: null,
          medication_notes: null,
          emergency_notes: null,
          special_condition: null,
          riza_var: false,
        },
      ],
      error: null,
    } as never);

    const result = await fetchHealthProfiles('org-1');

    expect(mockedRpc).toHaveBeenCalledWith('get_org_health_roster', { p_org: 'org-1', p_location: null });
    expect(result).toEqual([
      {
        childId: 'child-1',
        firstName: 'Ada',
        lastName: 'Yılmaz',
        classId: 'class-1',
        className: 'Papatya Grubu',
        classColorIndex: 3,
        shift: 'sabah',
        bloodType: 'A+',
        allergies: ['fistik'],
        allergyNotes: 'Fıstık yerse kızarıklık.',
        illnesses: ['astim'],
        dietNotes: 'Şeker verilmesin.',
        medicationNotes: 'Ventolin.',
        emergencyNotes: 'Anneyi ara.',
        specialCondition: 'Yükseklerden korkuyor.',
        rizaVar: true,
      },
      {
        childId: 'child-2',
        firstName: 'Deniz',
        lastName: 'Kaya',
        classId: null,
        className: null,
        classColorIndex: null,
        shift: null,
        bloodType: null,
        allergies: null,
        allergyNotes: null,
        illnesses: null,
        dietNotes: null,
        medicationNotes: null,
        emergencyNotes: null,
        specialCondition: null,
        rizaVar: false,
      },
    ]);
  });

  it('boş roster: [] döner', async () => {
    mockedRpc.mockResolvedValue({ data: [], error: null } as never);

    const result = await fetchHealthProfiles('org-1');
    expect(result).toEqual([]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(fetchHealthProfiles('org-1')).rejects.toThrow('yetkisiz');
  });

  it('G20 Faz 5B — locationId verilince p_location o değeri taşır', async () => {
    mockedRpc.mockResolvedValue({ data: [], error: null } as never);

    await fetchHealthProfiles('org-1', 'loc-1');

    expect(mockedRpc).toHaveBeenCalledWith('get_org_health_roster', { p_org: 'org-1', p_location: 'loc-1' });
  });

  // G69 Dalga F-1 (rapor 70 §5 #2) — üçüncü `signal` parametresi, `okuTablo`
  // İLE AYNI koşullu-zincir kalıbı: verilirse RPC builder'ının `abortSignal`
  // metodu O signal ile çağrılır; verilmezse HİÇ çağrılmaz. `supabase.rpc()`
  // gerçek supabase-js'te thenable bir builder döner (`.abortSignal()` bunun
  // ÜZERİNDE zincirlenir, `await` SONRA gelir) — data-export-api.test.ts:
  // makeBuilder İLE AYNI ilke, burada rpc'ye özel küçük bir kopyası.
  describe('fetchHealthProfiles — signal (G69 Dalga F-1)', () => {
    function makeRpcBuilder(sonuc: { data: unknown; error: unknown }) {
      const builder = {
        abortSignal: vi.fn(),
        then: (resolve: (v: typeof sonuc) => unknown, reject?: (e: unknown) => unknown) =>
          Promise.resolve(sonuc).then(resolve, reject),
      };
      builder.abortSignal.mockReturnValue(builder);
      return builder;
    }

    it('signal verilirse builder.abortSignal(signal) İLE çağrılır', async () => {
      const controller = new AbortController();
      const builder = makeRpcBuilder({ data: [], error: null });
      mockedRpc.mockReturnValue(builder as never);

      await fetchHealthProfiles('org-1', undefined, controller.signal);

      expect(builder.abortSignal).toHaveBeenCalledWith(controller.signal);
    });

    it('signal verilmezse builder.abortSignal HİÇ çağrılmaz', async () => {
      const builder = makeRpcBuilder({ data: [], error: null });
      mockedRpc.mockReturnValue(builder as never);

      await fetchHealthProfiles('org-1');

      expect(builder.abortSignal).not.toHaveBeenCalled();
    });
  });
});

describe('healthKeys.list — G20 Faz 5B koşullu atlama', () => {
  it('kampus verilmeyince kısa (önek) anahtar döner', () => {
    expect(healthKeys.list('org-1')).toEqual(['org', 'org-1', 'health', 'list']);
  });

  it('kampus verilince anahtarın SON parçası olur', () => {
    expect(healthKeys.list('org-1', 'loc-2')).toEqual(['org', 'org-1', 'health', 'list', 'loc-2']);
  });
});

// yemekhaneSatiri — G114 T6 (E1): mutfak çıktısının (yazdırma ve Excel) TEK satır kümesi kuralı.
// Rızası olmayan çocuğun hiçbir alanı çıktıya girmez; rızalı çocuk yalnız alerjisi ya da diyet
// notu varsa girer (kronik hastalık, ilaç ve özel durum mutfağa gitmez). `hasHealthIssue` (ekran
// süzgeci ve sayımlar) bu kuraldan AYRIDIR ve değişmedi.
describe('yemekhaneSatiri', () => {
  function listeSatiri(overrides: Partial<HealthProfileListRow> = {}): HealthProfileListRow {
    return {
      childId: 'child-1',
      firstName: 'Ada',
      lastName: 'Yılmaz',
      classId: 'class-1',
      className: 'Kelebekler',
      classColorIndex: 1,
      shift: 'sabah',
      bloodType: null,
      allergies: null,
      allergyNotes: null,
      illnesses: null,
      dietNotes: null,
      medicationNotes: null,
      emergencyNotes: null,
      specialCondition: null,
      rizaVar: true,
      ...overrides,
    };
  }

  it('rızası olmayan çocuk → false (alerjisi ya da diyet notu olsa bile)', () => {
    expect(yemekhaneSatiri(listeSatiri({ rizaVar: false, allergies: ['sut'] }))).toBe(false);
    expect(yemekhaneSatiri(listeSatiri({ rizaVar: false, dietNotes: 'Glutensiz' }))).toBe(false);
  });

  it('yalnız kronik hastalığı olan rızalı çocuk → false (hastalık mutfağa gitmez)', () => {
    expect(yemekhaneSatiri(listeSatiri({ illnesses: ['astim'] }))).toBe(false);
  });

  it('yalnız diyet notu olan rızalı çocuk → true', () => {
    expect(yemekhaneSatiri(listeSatiri({ dietNotes: 'Glutensiz' }))).toBe(true);
  });

  it('rızalı ve alerjili çocuk → true', () => {
    expect(yemekhaneSatiri(listeSatiri({ allergies: ['sut'] }))).toBe(true);
  });

  it('yalnız boşluktan oluşan diyet notu → false (kırpılır)', () => {
    expect(yemekhaneSatiri(listeSatiri({ dietNotes: '   ' }))).toBe(false);
  });
});

// logHealthExport — G114 T6 (E1): mutfak çıktısının erişim kaydı RPC'si. Çağıran
// (saglik-istatistik.tsx) kayıt reddedilirse çıktıyı VERMEZ; bu yüzden hata sessizce yutulmaz,
// Error olarak yükselir (logPiiView ile AYNI sarmalayıcı kalıbı).
describe('logHealthExport', () => {
  it("log_health_export RPC'sini p_org / p_kaynak / p_satir ile çağırır (excel)", async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await logHealthExport('org-1', 'excel', 3);

    expect(mockedRpc).toHaveBeenCalledWith('log_health_export', { p_org: 'org-1', p_kaynak: 'excel', p_satir: 3 });
  });

  it('yazdir kaynağı ve sıfır satır sayısı AYNEN iletilir', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await logHealthExport('org-1', 'yazdir', 0);

    expect(mockedRpc).toHaveBeenCalledWith('log_health_export', { p_org: 'org-1', p_kaynak: 'yazdir', p_satir: 0 });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(logHealthExport('org-1', 'excel', 3)).rejects.toThrow('yetkisiz');
  });
});
