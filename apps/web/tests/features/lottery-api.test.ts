// apps/web/tests/features/lottery-api.test.ts
// features/lottery/api.ts + messages.ts birim testleri (Aşama 12 Görev 10).
// Kalıp: fees-api.test.ts (kendini döndüren THENABLE query builder — gerçek
// supabase-js PostgrestFilterBuilder davranışının aynısı, `.limit()` İLE
// BİTMEK ZORUNDA DEĞİL).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    functions: { invoke: vi.fn() },
  },
}));

import { supabase } from '../../src/lib/supabase';
import type { CriteriaV2Input } from '@shared/lottery';
import {
  lotteryKeys,
  fetchApplicationsPage,
  // G45 Faz 3 Görev 7 (E20).
  fetchApplication,
  fetchPeriodLockStatus,
  fetchActiveLottery,
  saveApplication,
  withdrawApplication,
  saveLottery,
  updateDraftLottery,
  fetchLotteries,
  fetchApplicationPoolCount,
  fetchLotteryResults,
  approveLottery,
  enrollApplication,
  istanbulYear,
  defaultApplicationPeriod,
  applicationPeriodOptions,
  // G41 Görev 14 — aile grubu / sınıf talebi / aday kartı.
  saveFamilyGroup,
  saveClassRequest,
  getEntryCard,
  fetchFamilyGroup,
  fetchClassRequests,
  fetchPendingApplicationsBrief,
  fetchApplicationsByIds,
  // G41 Kura v2 Görev 15 — kilit/tören kontrol katmanı.
  validateLottery,
  lockLottery,
  unlockLottery,
  rescheduleLottery,
  setStage,
  drawLottery,
  fetchLotterySnapshot,
  LotteryLockError,
  // G41 Kura v2 Görev 16 — sonuçlar ekranı v2 katmanı.
  promoteReserve,
  fetchUnmetRequests,
  fetchLotteryPlacementEvents,
  fetchHavuzDisiApplications,
  saveLotteryMeta,
  withdrawPlacedApplication,
  generateLotteryReport,
  LotteryDetailError,
  type ApplicationFilters,
} from '../../src/features/lottery/api';
import {
  LOTTERY_METIN,
  mapLotteryError,
  APPLICATION_STATUS_TONE,
  LOTTERY_STATUS_TONE,
} from '../../src/features/lottery/messages';

const mockedFrom = vi.mocked(supabase.from);
const mockedInvoke = vi.mocked(supabase.functions.invoke);

function functionsHttpError(body: Record<string, unknown>): unknown {
  return {
    name: 'FunctionsHttpError',
    message: 'Edge Function returned a non-2xx status code',
    context: { json: vi.fn().mockResolvedValue(body) } as unknown as Response,
  };
}

// Kendini döndüren + THENABLE query builder — fees-api.test.ts'teki AYNI kalıp.
// `count` opsiyonel — yalnız fetchApplicationPoolCount'un `head:true` sorgusu
// tüketir (diğer tüm testler `undefined` bırakır, davranış değişmez).
interface LotteryQueryBuilder {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  is: ReturnType<typeof vi.fn>;
  in: ReturnType<typeof vi.fn>;
  or: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  maybeSingle: ReturnType<typeof vi.fn>;
  then: (
    resolve: (v: { data: unknown; error: unknown; count?: number | null }) => unknown,
    reject?: (e: unknown) => unknown,
  ) => unknown;
}

const CHAIN_METHODS = ['select', 'eq', 'is', 'in', 'or', 'order', 'limit', 'maybeSingle'] as const;

function makeBuilder(result: { data: unknown; error: unknown; count?: number | null }): LotteryQueryBuilder {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    in: vi.fn(),
    or: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    maybeSingle: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  } satisfies LotteryQueryBuilder;
  for (const key of CHAIN_METHODS) {
    builder[key].mockReturnValue(builder);
  }
  return builder;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('lotteryKeys', () => {
  it('all/applicationsAll/applications/lock şekilleri', () => {
    const filters: ApplicationFilters = { period: '2027-2028', status: null, search: '' };
    expect(lotteryKeys.all('org-1')).toEqual(['org', 'org-1', 'lottery']);
    expect(lotteryKeys.applicationsAll('org-1')).toEqual(['org', 'org-1', 'lottery', 'applications']);
    expect(lotteryKeys.applications('org-1', filters, null)).toEqual([
      'org',
      'org-1',
      'lottery',
      'applications',
      filters,
      null,
    ]);
    expect(lotteryKeys.applications('org-1', filters, { createdAt: '2027-01-01', id: 'app-1' })).toEqual([
      'org',
      'org-1',
      'lottery',
      'applications',
      filters,
      { createdAt: '2027-01-01', id: 'app-1' },
    ]);
    expect(lotteryKeys.lock('org-1', '2027-2028')).toEqual(['org', 'org-1', 'lottery', 'lock', '2027-2028']);
  });

  it('lotteries/pool/results şekilleri (Görev 11)', () => {
    expect(lotteryKeys.lotteries('org-1', '2027-2028')).toEqual(['org', 'org-1', 'lottery', 'lotteries', '2027-2028']);
    expect(lotteryKeys.pool('org-1', '2027-2028')).toEqual(['org', 'org-1', 'lottery', 'pool', '2027-2028']);
    expect(lotteryKeys.results('org-1', 'lot-1')).toEqual(['org', 'org-1', 'lottery', 'results', 'lot-1']);
  });

  it('G20 Faz 5A — kampus verilince applications/lock/lotteries/pool anahtarlarının SON parçası olur (koşullu atlama kalıbı)', () => {
    const filters: ApplicationFilters = { period: '2027-2028', status: null, search: '' };
    expect(lotteryKeys.applications('org-1', filters, null, 'loc-2')).toEqual([
      'org',
      'org-1',
      'lottery',
      'applications',
      filters,
      null,
      'loc-2',
    ]);
    expect(lotteryKeys.lotteries('org-1', '2027-2028', 'loc-2')).toEqual([
      'org',
      'org-1',
      'lottery',
      'lotteries',
      '2027-2028',
      'loc-2',
    ]);
    expect(lotteryKeys.pool('org-1', '2027-2028', 'loc-2')).toEqual([
      'org',
      'org-1',
      'lottery',
      'pool',
      '2027-2028',
      'loc-2',
    ]);
  });
});

// G41 Görev 14 — v2 kolonları DB varsayılanlarıyla (lottery_position 'havuz',
// diğerleri null/false/boş dizi) eklendi; fixture'ların bu YENİ kolonları
// TAŞIMASI gerekir (APPLICATION_LIST_SELECT artık bunları da seçiyor).
const APP_ROW_1 = {
  id: 'app-1',
  period: '2027-2028',
  child_first_name: 'Elif',
  child_last_name: 'Demir',
  birth_date: '2023-05-01',
  gender: 'female',
  guardian_name: 'Ayşe Demir',
  guardian_phone: '5551112233',
  guardian_email: 'ayse@example.com',
  priority_flags: { sibling: true },
  status: 'pending',
  note: null,
  created_at: '2027-01-10T10:00:00Z',
  lottery_position: 'havuz',
  position_reason_code: null,
  position_note: null,
  age_group_key_override: null,
  special_education: false,
  preferred_class_ids: [],
  family_group_id: null,
};

const APP_ROW_2 = {
  id: 'app-2',
  period: '2027-2028',
  child_first_name: 'İrem',
  child_last_name: 'Yıldız',
  birth_date: '2023-06-15',
  gender: 'female',
  guardian_name: 'Can Yıldız',
  guardian_phone: '5559998877',
  guardian_email: null,
  priority_flags: {},
  status: 'pending',
  note: 'Not',
  created_at: '2027-01-05T10:00:00Z',
  lottery_position: 'havuz',
  position_reason_code: null,
  position_note: null,
  age_group_key_override: null,
  special_education: false,
  preferred_class_ids: [],
  family_group_id: null,
};

describe('fetchApplicationsPage', () => {
  it('temel sorgu: select/eq(organization_id)/is(deleted_at)/eq(period) HER ZAMAN; status/arama/cursor YOKSA eq(status)/or() ÇAĞRILMAZ', async () => {
    const builder = makeBuilder({ data: [APP_ROW_1, APP_ROW_2], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchApplicationsPage('org-1', { period: '2027-2028', status: null, search: '' }, null);

    expect(mockedFrom).toHaveBeenCalledWith('applications');
    expect(builder.select).toHaveBeenCalledWith(
      // G26 Bölüm 4 Görev 3 (D6) — dört rıza kolonu; G41 Görev 14 — altı v2
      // kolonu (consent_at İLE AYNI ihtiyat: consent_at ÇEKİLMEZ, hiçbiri de).
      'id,period,child_first_name,child_last_name,birth_date,gender,guardian_name,guardian_phone,guardian_email,priority_flags,status,note,created_at,location_id,consent_kvkk_aydinlatma,consent_photo,consent_health_data,consent_channel,' +
        'lottery_position,position_reason_code,position_note,age_group_key_override,special_education,preferred_class_ids,family_group_id',
    );
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('period', '2027-2028');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(builder.or).not.toHaveBeenCalled();
    expect(builder.order).toHaveBeenNthCalledWith(1, 'created_at', { ascending: false });
    expect(builder.order).toHaveBeenNthCalledWith(2, 'id', { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(25);

    expect(result).toEqual({
      rows: [
        {
          id: 'app-1',
          period: '2027-2028',
          childFirstName: 'Elif',
          childLastName: 'Demir',
          birthDate: '2023-05-01',
          gender: 'female',
          guardianName: 'Ayşe Demir',
          guardianPhone: '5551112233',
          guardianEmail: 'ayse@example.com',
          priorityFlags: { sibling: true },
          status: 'pending',
          note: null,
          createdAt: '2027-01-10T10:00:00Z',
          lotteryPosition: 'havuz',
          positionReasonCode: null,
          positionNote: null,
          ageGroupKeyOverride: null,
          specialEducation: false,
          preferredClassIds: [],
          familyGroupId: null,
        },
        {
          id: 'app-2',
          period: '2027-2028',
          childFirstName: 'İrem',
          childLastName: 'Yıldız',
          birthDate: '2023-06-15',
          gender: 'female',
          guardianName: 'Can Yıldız',
          guardianPhone: '5559998877',
          guardianEmail: null,
          priorityFlags: {},
          status: 'pending',
          note: 'Not',
          createdAt: '2027-01-05T10:00:00Z',
          lotteryPosition: 'havuz',
          positionReasonCode: null,
          positionNote: null,
          ageGroupKeyOverride: null,
          specialEducation: false,
          preferredClassIds: [],
          familyGroupId: null,
        },
      ],
      nextCursor: null,
    });
  });

  it('status filtresi: eq(status, ...)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchApplicationsPage('org-1', { period: '2027-2028', status: 'placed', search: '' }, null);

    expect(builder.eq).toHaveBeenCalledWith('status', 'placed');
  });

  it('arama filtresi: or() ilike ifadesi child_first_name/child_last_name için kurulur (+ Türkçe İ varyantı)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchApplicationsPage('org-1', { period: '2027-2028', status: null, search: 'elif' }, null);

    // "elif" bir 'i' içerir → Türkçe İ/ı arama kurtarması (Aşama 12 Görev 14a)
    // AYRICA "elİf" varyantını da or()'a ekler.
    expect(builder.or).toHaveBeenCalledWith(
      'child_first_name.ilike."%elif%",child_last_name.ilike."%elif%",child_first_name.ilike."%elİf%",child_last_name.ilike."%elİf%"',
    );
  });

  // Türkçe İ/ı arama kurtarması (G10 bulgusu, Aşama 12 Görev 14a final triyaj
  // #2): sunucuya giden SORGUNUN KENDİSİ artık "İrem" (büyük NOKTALI İ) satırını
  // da yakalayabilecek bir ilike deseni taşıyor — mock'un sahte veri döndürmesi
  // DEĞİL, gerçek PostgREST filtresinin genişlediğinin kanıtı.
  it('arama "irem" iken or() içine HEM "irem" HEM "İrem" ilike deseni kurulur (sunucu tarafı İ/ı kurtarması)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchApplicationsPage('org-1', { period: '2027-2028', status: null, search: 'irem' }, null);

    expect(builder.or).toHaveBeenCalledWith(
      'child_first_name.ilike."%irem%",child_last_name.ilike."%irem%",child_first_name.ilike."%İrem%",child_last_name.ilike."%İrem%"',
    );
  });

  it('cursor verilirse keyset or() ifadesi birebir kurulur', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchApplicationsPage(
      'org-1',
      { period: '2027-2028', status: null, search: '' },
      { createdAt: '2027-01-10T10:00:00Z', id: 'app-9' },
    );

    expect(builder.or).toHaveBeenCalledWith(
      'created_at.lt.2027-01-10T10:00:00Z,and(created_at.eq.2027-01-10T10:00:00Z,id.lt.app-9)',
    );
  });

  it('tam 25 satır dönerse nextCursor son satırdan (ham sunucu sayfasından) kurulur; 24 ise null', async () => {
    const rows25 = Array.from({ length: 25 }, (_, i) => ({
      ...APP_ROW_1,
      id: `app-${i}`,
      created_at: `2027-01-${String(i + 1).padStart(2, '0')}T10:00:00Z`,
    }));
    const builder = makeBuilder({ data: rows25, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchApplicationsPage('org-1', { period: '2027-2028', status: null, search: '' }, null);

    expect(result.rows).toHaveLength(25);
    const last = rows25[24];
    expect(result.nextCursor).toEqual({ createdAt: last.created_at, id: last.id });

    const rows24 = rows25.slice(0, 24);
    const builder2 = makeBuilder({ data: rows24, error: null });
    mockedFrom.mockReturnValue(builder2 as unknown as ReturnType<typeof supabase.from>);
    const result2 = await fetchApplicationsPage('org-1', { period: '2027-2028', status: null, search: '' }, null);
    expect(result2.nextCursor).toBeNull();
  });

  // (REVİZYON 2026-08-02, teknik-mimari §10.2) Türkçe İ/ı arama kuralının İLK
  // istemci uygulaması: sunucu ilike'ının döndürdüğü SAYFA istemcide
  // toLocaleLowerCase('tr') ile ikinci kez süzülür. Burada "İrem" (büyük
  // noktalı İ) satırı, arama girdisi "irem" (küçük noktasız i) OLSA BİLE
  // AYNI adayı eşleştirmeli — ham `.toLowerCase()` bu eşleşmeyi Türkçe
  // locale'siz ortamda KAÇIRABİLİR, `toLocaleLowerCase('tr')` kaçırmaz.
  it('istemci ikincil filtresi: arama "irem" iken "İrem" adayını eşleştirir, eşleşmeyeni eler', async () => {
    const builder = makeBuilder({ data: [APP_ROW_1, APP_ROW_2], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchApplicationsPage('org-1', { period: '2027-2028', status: null, search: 'irem' }, null);

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].id).toBe('app-2');
  });

  it('ikincil filtre sayfalama İLERLEMESİNİ ETKİLEMEZ — nextCursor ham sunucu sayfasından kurulur, gösterilen satır sayısından BAĞIMSIZ', async () => {
    const rows25 = Array.from({ length: 25 }, (_, i) => ({
      ...APP_ROW_1,
      id: `app-${i}`,
      child_first_name: i === 24 ? 'Elif' : 'Baris', // yalnız son satır arama terimiyle eşleşir
      created_at: `2027-01-${String(i + 1).padStart(2, '0')}T10:00:00Z`,
    }));
    const builder = makeBuilder({ data: rows25, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchApplicationsPage('org-1', { period: '2027-2028', status: null, search: 'elif' }, null);

    expect(result.rows).toHaveLength(1);
    const last = rows25[24];
    expect(result.nextCursor).toEqual({ createdAt: last.created_at, id: last.id });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(
      fetchApplicationsPage('org-1', { period: '2027-2028', status: null, search: '' }, null),
    ).rejects.toThrow('boom');
  });

  it('G20 Faz 5A — locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchApplicationsPage('org-1', { period: '2027-2028', status: null, search: '' }, null, 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('G20 Faz 5A — locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchApplicationsPage('org-1', { period: '2027-2028', status: null, search: '' }, null);

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });
});

// G45 Faz 3 Görev 7 (E20) — düzenleme rotası adresten açıldığında tek
// başvuruyu getirir; fetchApplicationsPage'in AYNI APPLICATION_LIST_SELECT +
// toApplicationRow eşleyicisini paylaşır (kopyalama YOK — gorev-7-report.md).
describe('fetchApplication (G45 Faz 3 Görev 7, E20)', () => {
  it('bulunursa APPLICATION_LIST_SELECT/eq(organization_id)/eq(id)/is(deleted_at)/maybeSingle doğru kurulur ve satır eşlenir', async () => {
    const builder = makeBuilder({ data: APP_ROW_1, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchApplication('org-1', 'app-1');

    expect(mockedFrom).toHaveBeenCalledWith('applications');
    expect(builder.select).toHaveBeenCalledWith(
      'id,period,child_first_name,child_last_name,birth_date,gender,guardian_name,guardian_phone,guardian_email,priority_flags,status,note,created_at,location_id,consent_kvkk_aydinlatma,consent_photo,consent_health_data,consent_channel,' +
        'lottery_position,position_reason_code,position_note,age_group_key_override,special_education,preferred_class_ids,family_group_id',
    );
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('id', 'app-1');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(builder.maybeSingle).toHaveBeenCalled();
    expect(result).toEqual({
      id: 'app-1',
      period: '2027-2028',
      childFirstName: 'Elif',
      childLastName: 'Demir',
      birthDate: '2023-05-01',
      gender: 'female',
      guardianName: 'Ayşe Demir',
      guardianPhone: '5551112233',
      guardianEmail: 'ayse@example.com',
      priorityFlags: { sibling: true },
      status: 'pending',
      note: null,
      createdAt: '2027-01-10T10:00:00Z',
      locationId: undefined,
      consentKvkkAydinlatma: undefined,
      consentPhoto: undefined,
      consentHealthData: undefined,
      consentChannel: undefined,
      lotteryPosition: 'havuz',
      positionReasonCode: null,
      positionNote: null,
      ageGroupKeyOverride: null,
      specialEducation: false,
      preferredClassIds: [],
      familyGroupId: null,
    });
  });

  // Org izolasyonu — RLS ARKA KAPI değildir (api.ts başlık yorumu), istemci
  // sorgusu HER ZAMAN kendi eq(organization_id) filtresini de taşır; hangi
  // orgId verilirse VERİLEN o değer sorguya gider (sabit değer DEĞİL).
  it('org izolasyonu — verilen orgId ile eq(organization_id) çağrılır (başka bir org sabit değeri KULLANILMAZ)', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchApplication('org-2', 'app-1');

    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-2');
  });

  it('bulunamazsa (data null) null döner', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchApplication('org-1', 'gecersiz-id');

    expect(result).toBeNull();
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchApplication('org-1', 'app-1')).rejects.toThrow('boom');
  });
});

describe('fetchPeriodLockStatus', () => {
  // G41 Görev 14 — 'locked' üçüncü duruma EKLENDİ (spec §3: locked/drawn/
  // approved ÜÇÜNÜN de save_application/save_family_group/save_class_request
  // RPC'lerinde kura_kilitli anlamına geldiği kanıtlanmış davranış).
  it("locked/drawn/approved kura VARSA true döner; eq(period)/in(status) doğru kurulur", async () => {
    const builder = makeBuilder({ data: [{ id: 'lot-1' }], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchPeriodLockStatus('org-1', '2027-2028');

    expect(mockedFrom).toHaveBeenCalledWith('lotteries');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('period', '2027-2028');
    expect(builder.in).toHaveBeenCalledWith('status', ['locked', 'drawn', 'approved']);
    expect(builder.limit).toHaveBeenCalledWith(1);
    expect(result).toBe(true);
  });

  it('satır YOKSA false döner', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    expect(await fetchPeriodLockStatus('org-1', '2027-2028')).toBe(false);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchPeriodLockStatus('org-1', '2027-2028')).rejects.toThrow('boom');
  });
});

describe('saveApplication', () => {
  it('oluşturma modu (applicationId YOK) → application_id null, action:"save"; camelCase→snake_case TAM-OBJE', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'app-9' }, error: null });

    const result = await saveApplication('org-1', {
      period: '2027-2028',
      childFirstName: 'Elif',
      childLastName: 'Demir',
      birthDate: '2023-05-01',
      gender: 'female',
      guardianName: 'Ayşe Demir',
      guardianPhone: '5551112233',
      guardianEmail: 'ayse@example.com',
      priorityFlags: { sibling: true },
      note: 'not',
      consentKvkkAydinlatma: false,
      consentPhoto: false,
      consentHealthData: false,
      consentChannel: 'panel',
      // G41 Görev 14 — v2 alanları (form HER ZAMAN TAM SET gönderir).
      lotteryPosition: 'havuz',
      positionReasonCode: null,
      positionNote: null,
      ageGroupKeyOverride: null,
      specialEducation: false,
      preferredClassIds: [],
    });

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'save_application',
        payload: {
          organization_id: 'org-1',
          action: 'save',
          application_id: null,
          period: '2027-2028',
          child_first_name: 'Elif',
          child_last_name: 'Demir',
          birth_date: '2023-05-01',
          gender: 'female',
          guardian_name: 'Ayşe Demir',
          guardian_phone: '5551112233',
          guardian_email: 'ayse@example.com',
          priority_flags: { sibling: true },
          note: 'not',
          consent_kvkk_aydinlatma: false,
          consent_photo: false,
          consent_health_data: false,
          consent_channel: 'panel',
          lottery_position: 'havuz',
          position_reason_code: null,
          position_note: null,
          age_group_key_override: null,
          special_education: false,
          preferred_class_ids: [],
        },
      },
    });
    expect(result).toBe('app-9');
  });

  // G26 Bölüm 4 Görev 3 (D6) — dört rıza alanının EF payload'ında SNAKE_CASE
  // olarak bulunduğu + `consent_at`'in BULUNMADIĞI (sunucu damgalar, istemci
  // hiç göndermez) assert edilir.
  it("rıza alanları verilince snake_case olarak payload'a gider; consent_at HİÇ GÖNDERİLMEZ", async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'app-9' }, error: null });

    await saveApplication('org-1', {
      period: '2027-2028',
      childFirstName: 'Elif',
      childLastName: 'Demir',
      birthDate: '2023-05-01',
      guardianName: 'Ayşe Demir',
      guardianPhone: '5551112233',
      priorityFlags: {},
      consentKvkkAydinlatma: true,
      consentPhoto: true,
      consentHealthData: false,
      consentChannel: 'paper',
      lotteryPosition: 'havuz',
      positionReasonCode: null,
      positionNote: null,
      ageGroupKeyOverride: null,
      specialEducation: false,
      preferredClassIds: [],
    });

    const call = mockedInvoke.mock.calls[0][1] as { body: { payload: Record<string, unknown> } };
    expect(call.body.payload).toEqual(
      expect.objectContaining({
        consent_kvkk_aydinlatma: true,
        consent_photo: true,
        consent_health_data: false,
        consent_channel: 'paper',
      }),
    );
    expect(call.body.payload).not.toEqual(expect.objectContaining({ consent_at: expect.anything() }));
    expect(Object.keys(call.body.payload)).not.toContain('consent_at');
  });

  it('güncelleme modu (applicationId VAR) → application_id dolu gider', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'app-1' }, error: null });

    await saveApplication('org-1', {
      applicationId: 'app-1',
      period: '2027-2028',
      childFirstName: 'Elif',
      childLastName: 'Demir',
      birthDate: '2023-05-01',
      guardianName: 'Ayşe Demir',
      guardianPhone: '5551112233',
      priorityFlags: {},
      consentKvkkAydinlatma: false,
      consentPhoto: false,
      consentHealthData: false,
      consentChannel: 'panel',
      lotteryPosition: 'havuz',
      positionReasonCode: null,
      positionNote: null,
      ageGroupKeyOverride: null,
      specialEducation: false,
      preferredClassIds: [],
    });

    const call = mockedInvoke.mock.calls[0][1] as { body: { payload: { application_id: string | null } } };
    expect(call.body.payload.application_id).toBe('app-1');
  });

  it('boş guardianEmail/note → null gider (RPC nullif kalıbıyla tutarlı)', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'app-9' }, error: null });

    await saveApplication('org-1', {
      period: '2027-2028',
      childFirstName: 'Elif',
      childLastName: 'Demir',
      birthDate: '2023-05-01',
      guardianName: 'Ayşe Demir',
      guardianPhone: '5551112233',
      guardianEmail: '',
      priorityFlags: {},
      note: '',
      consentKvkkAydinlatma: false,
      consentPhoto: false,
      consentHealthData: false,
      consentChannel: 'panel',
      lotteryPosition: 'havuz',
      positionReasonCode: null,
      positionNote: null,
      ageGroupKeyOverride: null,
      specialEducation: false,
      preferredClassIds: [],
    });

    const call = mockedInvoke.mock.calls[0][1] as {
      body: { payload: { guardian_email: string | null; note: string | null } };
    };
    expect(call.body.payload.guardian_email).toBeNull();
    expect(call.body.payload.note).toBeNull();
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'kura_kilitli' }) });

    await expect(
      saveApplication('org-1', {
        period: '2027-2028',
        childFirstName: 'Elif',
        childLastName: 'Demir',
        birthDate: '2023-05-01',
        guardianName: 'Ayşe Demir',
        guardianPhone: '5551112233',
        priorityFlags: {},
        consentKvkkAydinlatma: false,
        consentPhoto: false,
        consentHealthData: false,
        consentChannel: 'panel',
        lotteryPosition: 'havuz',
        positionReasonCode: null,
        positionNote: null,
        ageGroupKeyOverride: null,
        specialEducation: false,
        preferredClassIds: [],
      }),
    ).rejects.toThrow('kura_kilitli');
  });
});

// G114 Koşu D (C15 / KK17) — çok kampüslü okulda kampüs alanı zorunlu; tek kampüste istemci
// locationId VERMEZ ve yüke location_id anahtarı HİÇ girmez (sunucu trigger'ı tek kampüsü damgalar).
describe('saveApplication — kampüs (location_id)', () => {
  function basvuruGirdisi(overrides: { locationId?: string; applicationId?: string | null } = {}) {
    return {
      period: '2027-2028',
      childFirstName: 'Elif',
      childLastName: 'Demir',
      birthDate: '2023-05-01',
      guardianName: 'Ayşe Demir',
      guardianPhone: '5551112233',
      priorityFlags: {},
      consentKvkkAydinlatma: false,
      consentPhoto: false,
      consentHealthData: false,
      consentChannel: 'panel' as const,
      lotteryPosition: 'havuz' as const,
      positionReasonCode: null,
      positionNote: null,
      ageGroupKeyOverride: null,
      specialEducation: false,
      preferredClassIds: [],
      ...overrides,
    };
  }

  function sonPayload(): Record<string, unknown> {
    const call = mockedInvoke.mock.calls.at(-1)?.[1] as { body: { payload: Record<string, unknown> } };
    return call.body.payload;
  }

  it('locationId verilince payload.location_id dolu gider', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'app-9' }, error: null });

    await saveApplication('org-1', basvuruGirdisi({ locationId: 'loc-2' }));

    expect(sonPayload().location_id).toBe('loc-2');
  });

  it('düzenleme modunda da (applicationId VAR) locationId verilince payload.location_id gider', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'app-1' }, error: null });

    await saveApplication('org-1', basvuruGirdisi({ applicationId: 'app-1', locationId: 'loc-2' }));

    expect(sonPayload().application_id).toBe('app-1');
    expect(sonPayload().location_id).toBe('loc-2');
  });

  it('locationId verilmezse payload.location_id anahtarı HİÇ yoktur', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'app-9' }, error: null });

    await saveApplication('org-1', basvuruGirdisi());

    expect(sonPayload()).not.toHaveProperty('location_id');
  });

  it('locationId boş dizeyse payload.location_id anahtarı HİÇ yoktur', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'app-9' }, error: null });

    await saveApplication('org-1', basvuruGirdisi({ locationId: '' }));

    expect(sonPayload()).not.toHaveProperty('location_id');
  });
});

describe('withdrawApplication', () => {
  it('payload: action:"save_application" (EF) + payload.action:"withdraw" + application_id', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'app-1' }, error: null });

    const result = await withdrawApplication('org-1', 'app-1');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'save_application',
        payload: { organization_id: 'org-1', action: 'withdraw', application_id: 'app-1' },
      },
    });
    expect(result).toBe('app-1');
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'gecersiz_durum' }) });

    await expect(withdrawApplication('org-1', 'app-1')).rejects.toThrow('gecersiz_durum');
  });
});

// ════════════════════════════════════════════════════════════════════
// G41 Kura v2 Görev 14 — aile grubu / sınıf talebi / aday kartı katmanı.
// ════════════════════════════════════════════════════════════════════

describe('fetchActiveLottery', () => {
  it('locked/drawn/approved kaydı VARSA id+verifyCode döner; eq/in/order/limit/maybeSingle doğru kurulur', async () => {
    const builder = makeBuilder({ data: { id: 'lot-1', verify_code: 'abc123' }, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchActiveLottery('org-1', '2027-2028');

    expect(mockedFrom).toHaveBeenCalledWith('lotteries');
    expect(builder.select).toHaveBeenCalledWith('id,verify_code');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('period', '2027-2028');
    expect(builder.in).toHaveBeenCalledWith('status', ['locked', 'drawn', 'approved']);
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(1);
    expect(builder.maybeSingle).toHaveBeenCalled();
    expect(result).toEqual({ id: 'lot-1', verifyCode: 'abc123' });
  });

  it('kayıt YOKSA null döner', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    expect(await fetchActiveLottery('org-1', '2027-2028')).toBeNull();
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchActiveLottery('org-1', '2027-2028')).rejects.toThrow('boom');
  });

  it('locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchActiveLottery('org-1', '2027-2028', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });
});

describe('saveFamilyGroup', () => {
  it("action:'create' → organization_id/action/application_id + draw_together/class_preference VARSAYILANLARI (true/'ayni')", async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'grp-1' }, error: null });

    const result = await saveFamilyGroup('org-1', { action: 'create', applicationId: 'app-1' });

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'save_family_group',
        payload: {
          organization_id: 'org-1',
          action: 'create',
          application_id: 'app-1',
          draw_together: true,
          class_preference: 'ayni',
          note: null,
        },
      },
    });
    expect(result).toBe('grp-1');
  });

  it("action:'join' → application_id + family_group_id İKİSİ de gider", async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'grp-1' }, error: null });

    await saveFamilyGroup('org-1', { action: 'join', applicationId: 'app-2', familyGroupId: 'grp-1' });

    const call = mockedInvoke.mock.calls[0][1] as { body: { payload: Record<string, unknown> } };
    expect(call.body.payload).toEqual(
      expect.objectContaining({ action: 'join', application_id: 'app-2', family_group_id: 'grp-1' }),
    );
  });

  it("action:'leave' → yalnız application_id (family_group_id GÖNDERİLMEZ)", async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'grp-1' }, error: null });

    await saveFamilyGroup('org-1', { action: 'leave', applicationId: 'app-2' });

    const call = mockedInvoke.mock.calls[0][1] as { body: { payload: Record<string, unknown> } };
    expect(Object.keys(call.body.payload)).not.toContain('family_group_id');
  });

  it("action:'update' → drawTogether/classPreference/note AÇIKÇA verildiği gibi gider", async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'grp-1' }, error: null });

    await saveFamilyGroup('org-1', {
      action: 'update',
      familyGroupId: 'grp-1',
      drawTogether: false,
      classPreference: 'ayri',
      note: 'not',
    });

    const call = mockedInvoke.mock.calls[0][1] as { body: { payload: Record<string, unknown> } };
    expect(call.body.payload).toEqual(
      expect.objectContaining({
        action: 'update',
        family_group_id: 'grp-1',
        draw_together: false,
        class_preference: 'ayri',
        note: 'not',
      }),
    );
  });

  it("action:'delete' → yalnız family_group_id", async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'grp-1' }, error: null });

    await saveFamilyGroup('org-1', { action: 'delete', familyGroupId: 'grp-1' });

    const call = mockedInvoke.mock.calls[0][1] as { body: { payload: Record<string, unknown> } };
    expect(call.body.payload).toEqual(expect.objectContaining({ action: 'delete', family_group_id: 'grp-1' }));
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'aile_grubu_bulunamadi' }) });

    await expect(saveFamilyGroup('org-1', { action: 'delete', familyGroupId: 'grp-1' })).rejects.toThrow(
      'aile_grubu_bulunamadi',
    );
  });
});

describe('saveClassRequest', () => {
  // KONTROLÖR EKİ (task-14-brief) — source HER ZAMAN AÇIKÇA gönderilir; bu
  // testler İKİ değeri de (okul VARSAYILAN personel akışı, veli işaretlenince)
  // AYRI AYRI doğrular — RPC'nin kendi 'veli' varsayılanına HİÇ güvenilmez.
  it("action:'upsert' source:'okul' → payload'da source:'okul' AÇIKÇA gider", async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'req-1' }, error: null });

    const result = await saveClassRequest('org-1', {
      action: 'upsert',
      applicationId: 'app-1',
      otherApplicationId: 'app-2',
      kind: 'ayni',
      source: 'okul',
      note: 'not',
    });

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'save_class_request',
        payload: {
          organization_id: 'org-1',
          action: 'upsert',
          application_id: 'app-1',
          other_application_id: 'app-2',
          source: 'okul',
          note: 'not',
          kind: 'ayni',
        },
      },
    });
    expect(result).toBe('req-1');
  });

  it("action:'upsert' source:'veli' → payload'da source:'veli' AÇIKÇA gider", async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'req-1' }, error: null });

    await saveClassRequest('org-1', {
      action: 'upsert',
      applicationId: 'app-1',
      otherApplicationId: 'app-2',
      kind: 'ayri',
      source: 'veli',
    });

    const call = mockedInvoke.mock.calls[0][1] as { body: { payload: Record<string, unknown> } };
    expect(call.body.payload.source).toBe('veli');
  });

  it("action:'delete' → kind GÖNDERİLMEZ, source YİNE DE AÇIKÇA gider", async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'app-1' }, error: null });

    await saveClassRequest('org-1', {
      action: 'delete',
      applicationId: 'app-1',
      otherApplicationId: 'app-2',
      source: 'okul',
    });

    const call = mockedInvoke.mock.calls[0][1] as { body: { payload: Record<string, unknown> } };
    expect(Object.keys(call.body.payload)).not.toContain('kind');
    expect(call.body.payload.source).toBe('okul');
  });

  // Düzeltme turu 1 (B7) — ÖNCEDEN uydurma bir kod (`talep_bulunamadi`)
  // simüle ediliyordu: save_class_request RPC'sinin GERÇEK 'delete' dalı
  // bir talep bulunamazsa hata FIRLATMAZ (idempotent no-op, TK-I yorumu) —
  // bu kod HİÇBİR ZAMAN RPC'den gelmez. Gerçek kod listesindeki
  // `basvuru_bulunamadi` (application_id/other_application_id ile) ile
  // hizalandı.
  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'basvuru_bulunamadi' }) });

    await expect(
      saveClassRequest('org-1', { action: 'delete', applicationId: 'app-1', otherApplicationId: 'app-2', source: 'okul' }),
    ).rejects.toThrow('basvuru_bulunamadi');
  });
});

describe('getEntryCard', () => {
  it('tekil mod (applicationId) → payload.application_id gider; entries snake_case→camelCase eşlenir', async () => {
    mockedInvoke.mockResolvedValue({
      data: {
        data: {
          entries: [
            {
              application_id: 'app-1',
              candidate_no: 7,
              age_group_key: 'bes_yas',
              position: 'havuz',
              nonce: 'abc',
              access_code: 'ABCD1234',
            },
          ],
        },
      },
      error: null,
    });

    const result = await getEntryCard('org-1', { applicationId: 'app-1' });

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: { action: 'entry_card', payload: { organization_id: 'org-1', application_id: 'app-1' } },
    });
    expect(result).toEqual([
      { applicationId: 'app-1', candidateNo: 7, ageGroupKey: 'bes_yas', position: 'havuz', nonce: 'abc', accessCode: 'ABCD1234' },
    ]);
  });

  it('toplu mod (lotteryId) → payload.lottery_id gider', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: { entries: [] } }, error: null });

    const result = await getEntryCard('org-1', { lotteryId: 'lot-1' });

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: { action: 'entry_card', payload: { organization_id: 'org-1', lottery_id: 'lot-1' } },
    });
    expect(result).toEqual([]);
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır (aal1 → yetkisiz)', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'yetkisiz' }) });

    await expect(getEntryCard('org-1', { applicationId: 'app-1' })).rejects.toThrow('yetkisiz');
  });
});

describe('fetchFamilyGroup', () => {
  it('grup satırı + üye başvuruları İKİ AYRI sorguyla birleştirilir', async () => {
    const groupBuilder = makeBuilder({
      data: { id: 'grp-1', period: '2027-2028', draw_together: true, class_preference: 'ayni', note: 'not' },
      error: null,
    });
    const memberBuilder = makeBuilder({
      data: [
        { id: 'app-1', child_first_name: 'Elif', child_last_name: 'Demir' },
        { id: 'app-2', child_first_name: 'Can', child_last_name: 'Demir' },
      ],
      error: null,
    });
    mockedFrom.mockReturnValueOnce(groupBuilder as unknown as ReturnType<typeof supabase.from>);
    mockedFrom.mockReturnValueOnce(memberBuilder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchFamilyGroup('org-1', 'grp-1');

    expect(mockedFrom).toHaveBeenNthCalledWith(1, 'application_family_groups');
    expect(mockedFrom).toHaveBeenNthCalledWith(2, 'applications');
    expect(memberBuilder.eq).toHaveBeenCalledWith('family_group_id', 'grp-1');
    expect(result).toEqual({
      id: 'grp-1',
      period: '2027-2028',
      drawTogether: true,
      classPreference: 'ayni',
      note: 'not',
      members: [
        { applicationId: 'app-1', childFirstName: 'Elif', childLastName: 'Demir' },
        { applicationId: 'app-2', childFirstName: 'Can', childLastName: 'Demir' },
      ],
    });
  });

  it('grup YOKSA null döner (üye sorgusu hiç atılmaz)', async () => {
    const groupBuilder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValueOnce(groupBuilder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchFamilyGroup('org-1', 'grp-1');

    expect(result).toBeNull();
    expect(mockedFrom).toHaveBeenCalledTimes(1);
  });
});

describe('fetchClassRequests', () => {
  it('or() iki yönlü (application_id/other_application_id) kurulur', async () => {
    const builder = makeBuilder({
      data: [
        { id: 'req-1', application_id: 'app-1', other_application_id: 'app-2', kind: 'ayni', source: 'okul', note: null },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchClassRequests('org-1', 'app-1');

    expect(mockedFrom).toHaveBeenCalledWith('application_class_requests');
    expect(builder.or).toHaveBeenCalledWith('application_id.eq.app-1,other_application_id.eq.app-1');
    expect(result).toEqual([
      { id: 'req-1', applicationId: 'app-1', otherApplicationId: 'app-2', kind: 'ayni', source: 'okul', note: null },
    ]);
  });
});

describe('fetchPendingApplicationsBrief', () => {
  it("eq(period)/eq(status,'pending')/is(deleted_at) kurulur", async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchPendingApplicationsBrief('org-1', '2027-2028');

    expect(mockedFrom).toHaveBeenCalledWith('applications');
    expect(builder.eq).toHaveBeenCalledWith('period', '2027-2028');
    expect(builder.eq).toHaveBeenCalledWith('status', 'pending');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
  });
});

describe('fetchApplicationsByIds', () => {
  it('boş dizi → sorgu HİÇ atılmaz, [] döner', async () => {
    const result = await fetchApplicationsByIds('org-1', []);

    expect(result).toEqual([]);
    expect(mockedFrom).not.toHaveBeenCalled();
  });

  it('dolu dizi → in(id, …) kurulur', async () => {
    const builder = makeBuilder({
      data: [{ id: 'app-1', child_first_name: 'Elif', child_last_name: 'Demir', guardian_name: 'Ayşe', guardian_phone: '555', family_group_id: null }],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchApplicationsByIds('org-1', ['app-1']);

    expect(builder.in).toHaveBeenCalledWith('id', ['app-1']);
    expect(result).toEqual([
      { id: 'app-1', childFirstName: 'Elif', childLastName: 'Demir', guardianName: 'Ayşe', guardianPhone: '555', familyGroupId: null },
    ]);
  });
});

const CRITERIA_V2_FIXTURE: CriteriaV2Input = {
  version: 2,
  template: 'ozel',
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
      class_ids: ['11111111-1111-1111-1111-111111111111'],
    },
  ],
  priority_tiers: [['sibling']],
  family_unit: false,
  balance: { gender: false, age: false },
  inclusion_max_per_class: 2,
  class_capacity_max: 20,
};

// G41 Kura v2 Görev 15 — saveLottery v2 imzası (§4.1): quota/reserve_count/
// planned_date İSTEMCİDEN ARTIK GİTMEZ (sunucu türetir), ceremony_at/
// criteria(v2)/commission_members ZORUNLU, ceremony_notes OPSİYONEL.
describe('saveLottery', () => {
  it('payload TAM-OBJE — lottery_id:null, criteria/commission_members AYNEN geçirilir', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-9' }, error: null });

    const result = await saveLottery('org-1', {
      title: '2027-2028 Asıl Kura',
      period: '2027-2028',
      ceremonyAt: '2027-09-15T09:00:00.000Z',
      criteria: CRITERIA_V2_FIXTURE,
      commissionMembers: ['Ayşe Yılmaz'],
    });

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'save_lottery',
        payload: {
          organization_id: 'org-1',
          lottery_id: null,
          title: '2027-2028 Asıl Kura',
          period: '2027-2028',
          ceremony_at: '2027-09-15T09:00:00.000Z',
          criteria: CRITERIA_V2_FIXTURE,
          commission_members: ['Ayşe Yılmaz'],
        },
      },
    });
    expect(result).toBe('lot-9');
  });

  it('ceremonyNotes BOŞ objeyse payload.ceremony_notes HİÇ GÖNDERİLMEZ', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-9' }, error: null });

    await saveLottery('org-1', {
      title: 'x',
      period: '2027-2028',
      ceremonyAt: '2027-09-15T09:00:00.000Z',
      criteria: CRITERIA_V2_FIXTURE,
      commissionMembers: [],
      ceremonyNotes: {},
    });

    const [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    expect((args as { body: { payload: Record<string, unknown> } }).body.payload).not.toHaveProperty('ceremony_notes');
  });

  it('ceremonyNotes DOLUYSA payload.ceremony_notes AYNEN geçirilir', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-9' }, error: null });

    await saveLottery('org-1', {
      title: 'x',
      period: '2027-2028',
      ceremonyAt: '2027-09-15T09:00:00.000Z',
      criteria: CRITERIA_V2_FIXTURE,
      commissionMembers: [],
      ceremonyNotes: { onaylayan_unvan: 'Müdür' },
    });

    const [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    expect((args as { body: { payload: Record<string, unknown> } }).body.payload.ceremony_notes).toEqual({
      onaylayan_unvan: 'Müdür',
    });
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'donem_kurasi_var' }) });

    await expect(
      saveLottery('org-1', {
        title: 'x',
        period: '2027-2028',
        ceremonyAt: '2027-09-15T09:00:00.000Z',
        criteria: CRITERIA_V2_FIXTURE,
        commissionMembers: [],
      }),
    ).rejects.toThrow('donem_kurasi_var');
  });
});

// G58 Görev A1 — DRAFT kurada tam-form güncelleme (`updateDraftLottery`).
// TK-A: draft'ta title/period/ceremony_at/criteria HER ÇAĞRIDA zorunlu —
// payload saveLottery ile BİREBİR, yalnız `lottery_id` dolu.
describe('updateDraftLottery', () => {
  it('lottery_id dolu, geri kalan payload saveLottery ile aynı şekil (draft TK-A: tam form)', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-1' }, error: null });
    const result = await updateDraftLottery('org-1', 'lot-1', {
      title: 'Güz Kurası',
      period: '2027-2028',
      ceremonyAt: '2027-06-01T07:00:00.000Z',
      criteria: CRITERIA_V2_FIXTURE,
      commissionMembers: ['Ayşe Yılmaz'],
      ceremonyNotes: { itiraz_suresi_gun: 5 },
    });
    expect(result).toBe('lot-1');
    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'save_lottery',
        payload: {
          organization_id: 'org-1',
          lottery_id: 'lot-1',
          title: 'Güz Kurası',
          period: '2027-2028',
          ceremony_at: '2027-06-01T07:00:00.000Z',
          criteria: CRITERIA_V2_FIXTURE,
          commission_members: ['Ayşe Yılmaz'],
          ceremony_notes: { itiraz_suresi_gun: 5 },
        },
      },
    });
  });

  it("boş ceremonyNotes anahtarı payload'a GİRMEZ; EF hatası edgeErrorCode ile fırlatılır", async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'gecersiz_durum' }) });
    await expect(
      updateDraftLottery('org-1', 'lot-1', {
        title: 'K',
        period: '2027-2028',
        ceremonyAt: 'x',
        criteria: CRITERIA_V2_FIXTURE,
        commissionMembers: [],
      }),
    ).rejects.toThrow('gecersiz_durum');
    const [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    const payload = (args as { body: { payload: Record<string, unknown> } }).body.payload;
    expect(payload).not.toHaveProperty('ceremony_notes');
  });
});

// G114 Koşu D (C15 / KK17) — kura OLUŞTURMA yüzünde kampüs: saveLottery locationId'yi location_id
// olarak iletir (verilmezse anahtar YOK); updateDraftLottery girdide locationId olsa bile
// location_id GÖNDERMEZ (düzenlemede kampüs değişmez, sunucu coalesce ile mevcudu korur).
describe('saveLottery / updateDraftLottery — kampüs (location_id)', () => {
  const GIRDI = {
    title: 'Güz Kurası',
    period: '2027-2028',
    ceremonyAt: '2027-09-15T09:00:00.000Z',
    criteria: CRITERIA_V2_FIXTURE,
    commissionMembers: ['Ayşe Yılmaz'],
  };

  function sonPayload(): Record<string, unknown> {
    const [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    return (args as { body: { payload: Record<string, unknown> } }).body.payload;
  }

  it('saveLottery: locationId verilince payload.location_id dolu gider', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-9' }, error: null });

    await saveLottery('org-1', { ...GIRDI, locationId: 'loc-2' });

    expect(sonPayload().location_id).toBe('loc-2');
    expect(sonPayload().lottery_id).toBeNull();
  });

  it('saveLottery: locationId verilmezse payload.location_id anahtarı HİÇ yoktur', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-9' }, error: null });

    await saveLottery('org-1', GIRDI);

    expect(sonPayload()).not.toHaveProperty('location_id');
  });

  it('saveLottery: locationId boş dizeyse payload.location_id anahtarı HİÇ yoktur', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-9' }, error: null });

    await saveLottery('org-1', { ...GIRDI, locationId: '' });

    expect(sonPayload()).not.toHaveProperty('location_id');
  });

  it('updateDraftLottery: girdide locationId olsa da payload.location_id anahtarı HİÇ yoktur', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-1' }, error: null });

    await updateDraftLottery('org-1', 'lot-1', { ...GIRDI, locationId: 'loc-2' });

    expect(sonPayload()).not.toHaveProperty('location_id');
    expect(sonPayload().lottery_id).toBe('lot-1');
  });
});

// G41 Kura v2 Görev 15 — LOTTERY_SELECT'e eklenen kolonlar (§4.1).
const LOTTERY_ROW_1 = {
  id: 'lot-1',
  period: '2027-2028',
  title: '2027-2028 Asıl Kura',
  quota: 30,
  reserve_count: 10,
  criteria: CRITERIA_V2_FIXTURE,
  status: 'draft',
  seed_hash: null,
  seed: null,
  result_hash: null,
  verify_code: null,
  locked_at: null,
  drawn_at: null,
  approved_at: null,
  minutes_url: null,
  created_at: '2027-01-10T10:00:00Z',
  planned_date: null,
  ceremony_at: '2027-09-15T09:00:00Z',
  ceremony_stage: 'bekliyor',
  lock_no: 0,
  unlock_count: 0,
  beacon_chain: null,
  beacon_round: null,
  rules_hash: null,
  assignment_hash: null,
  commission_members: null,
  ceremony_notes: null,
  public_until: null,
  draw_failed_at: null,
};

describe('fetchLotteries', () => {
  it('select/eq(organization_id)/eq(period)/order(created_at desc) kurulur; snake_case→camelCase eşlenir', async () => {
    const builder = makeBuilder({ data: [LOTTERY_ROW_1], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchLotteries('org-1', '2027-2028');

    expect(mockedFrom).toHaveBeenCalledWith('lotteries');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('period', '2027-2028');
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(result).toEqual([
      {
        id: 'lot-1',
        period: '2027-2028',
        title: '2027-2028 Asıl Kura',
        quota: 30,
        reserveCount: 10,
        criteria: CRITERIA_V2_FIXTURE,
        status: 'draft',
        seedHash: null,
        seed: null,
        resultHash: null,
        verifyCode: null,
        lockedAt: null,
        drawnAt: null,
        approvedAt: null,
        minutesUrl: null,
        createdAt: '2027-01-10T10:00:00Z',
        plannedDate: null,
        ceremonyAt: '2027-09-15T09:00:00Z',
        ceremonyStage: 'bekliyor',
        lockNo: 0,
        unlockCount: 0,
        beaconChain: null,
        beaconRound: null,
        rulesHash: null,
        assignmentHash: null,
        commissionMembers: null,
        ceremonyNotes: null,
        publicUntil: null,
        drawFailedAt: null,
      },
    ]);
  });

  // G30 Faz 5/D — planned_date DOLU geldiğinde AYNEN camelCase'e taşınır.
  it('planned_date DOLU geldiğinde plannedDate alanına AYNEN taşınır', async () => {
    const builder = makeBuilder({ data: [{ ...LOTTERY_ROW_1, planned_date: '2027-09-01' }], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchLotteries('org-1', '2027-2028');

    expect(result[0].plannedDate).toBe('2027-09-01');
  });

  it('criteria null/tiers eksikse boş diziye/null\'a düşer', async () => {
    const builder = makeBuilder({ data: [{ ...LOTTERY_ROW_1, criteria: null }], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchLotteries('org-1', '2027-2028');

    expect(result[0].criteria).toEqual({ tiers: [], tieNote: null });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchLotteries('org-1', '2027-2028')).rejects.toThrow('boom');
  });

  it('G20 Faz 5A — locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchLotteries('org-1', '2027-2028', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('G20 Faz 5A — locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchLotteries('org-1', '2027-2028');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });
});

describe('fetchApplicationPoolCount', () => {
  it('select("id",{count:"exact",head:true}) + eq(organization_id)/eq(period)/eq(status,pending)/is(deleted_at) kurulur; count döner', async () => {
    const builder = makeBuilder({ data: null, error: null, count: 7 });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchApplicationPoolCount('org-1', '2027-2028');

    expect(mockedFrom).toHaveBeenCalledWith('applications');
    expect(builder.select).toHaveBeenCalledWith('id', { count: 'exact', head: true });
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('period', '2027-2028');
    expect(builder.eq).toHaveBeenCalledWith('status', 'pending');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(result).toBe(7);
  });

  it('count null ise 0 döner', async () => {
    const builder = makeBuilder({ data: null, error: null, count: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    expect(await fetchApplicationPoolCount('org-1', '2027-2028')).toBe(0);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchApplicationPoolCount('org-1', '2027-2028')).rejects.toThrow('boom');
  });

  it('G20 Faz 5A — locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeBuilder({ data: null, error: null, count: 0 });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchApplicationPoolCount('org-1', '2027-2028', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('G20 Faz 5A — locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeBuilder({ data: null, error: null, count: 0 });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchApplicationPoolCount('org-1', '2027-2028');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });
});

// G41 Kura v2 Görev 16 (§4.4) — age_group_key/candidate_no/placement_kind/
// class_id + applications.withdrawn_after_lock EKLENDİ.
describe('fetchLotteryResults', () => {
  it('select embed + eq(organization_id)/eq(lottery_id)/order(rank asc) kurulur; applications embed alanı child ad + status + withdrawn_after_lock\'e eşlenir', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'res-1',
          rank: 1,
          outcome: 'placed',
          application_id: 'app-1',
          age_group_key: 'bes_yas',
          candidate_no: 3,
          placement_kind: 'kura',
          class_id: 'class-1',
          applications: { child_first_name: 'Elif', child_last_name: 'Demir', status: 'placed', withdrawn_after_lock: false },
        },
        {
          id: 'res-2',
          rank: 2,
          outcome: 'reserve',
          application_id: 'app-2',
          age_group_key: 'bes_yas',
          candidate_no: 8,
          placement_kind: 'kura',
          class_id: null,
          applications: { child_first_name: 'Can', child_last_name: 'Yıldız', status: 'waitlisted', withdrawn_after_lock: true },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchLotteryResults('org-1', 'lot-1');

    expect(mockedFrom).toHaveBeenCalledWith('lottery_results');
    expect(builder.select).toHaveBeenCalledWith(
      'id,rank,outcome,application_id,age_group_key,candidate_no,placement_kind,class_id,' +
        'applications(child_first_name,child_last_name,status,withdrawn_after_lock)',
    );
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('lottery_id', 'lot-1');
    expect(builder.order).toHaveBeenCalledWith('rank', { ascending: true });
    expect(result).toEqual([
      {
        id: 'res-1',
        rank: 1,
        outcome: 'placed',
        applicationId: 'app-1',
        childFirstName: 'Elif',
        childLastName: 'Demir',
        applicationStatus: 'placed',
        ageGroupKey: 'bes_yas',
        candidateNo: 3,
        placementKind: 'kura',
        classId: 'class-1',
        withdrawnAfterLock: false,
      },
      {
        id: 'res-2',
        rank: 2,
        outcome: 'reserve',
        applicationId: 'app-2',
        childFirstName: 'Can',
        childLastName: 'Yıldız',
        applicationStatus: 'waitlisted',
        ageGroupKey: 'bes_yas',
        candidateNo: 8,
        placementKind: 'kura',
        classId: null,
        withdrawnAfterLock: true,
      },
    ]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchLotteryResults('org-1', 'lot-1')).rejects.toThrow('boom');
  });
});

describe('fetchUnmetRequests', () => {
  it('lottery_unmet_requests + lottery_events(kind=constraint_relaxed) paralel sorgulanır; camelCase eşlenir', async () => {
    const requestsBuilder = makeBuilder({
      data: [{ id: 'unmet-1', age_group_key: 'bes_yas', candidate_no: 3, other_candidate_no: 5, kind: 'ayni' }],
      error: null,
    });
    const eventsBuilder = makeBuilder({
      data: [{ seq: 4, payload: { group: 'bes_yas', rule: 'kapasite_asimi', candidate_no: 3 } }],
      error: null,
    });
    mockedFrom.mockImplementation((table: string) =>
      (table === 'lottery_unmet_requests' ? requestsBuilder : eventsBuilder) as unknown as ReturnType<typeof supabase.from>,
    );

    const result = await fetchUnmetRequests('org-1', 'lot-1');

    expect(mockedFrom).toHaveBeenCalledWith('lottery_unmet_requests');
    expect(mockedFrom).toHaveBeenCalledWith('lottery_events');
    expect(eventsBuilder.eq).toHaveBeenCalledWith('kind', 'constraint_relaxed');
    expect(result).toEqual({
      requests: [{ id: 'unmet-1', ageGroupKey: 'bes_yas', candidateNo: 3, otherCandidateNo: 5, kind: 'ayni' }],
      relaxations: [{ seq: 4, group: 'bes_yas', rule: 'kapasite_asimi', candidateNo: 3, familyNo: null }],
    });
  });

  it('requests sorgusu hata verirse Error fırlatır', async () => {
    const requestsBuilder = makeBuilder({ data: null, error: { message: 'boom' } });
    const eventsBuilder = makeBuilder({ data: [], error: null });
    mockedFrom.mockImplementation((table: string) =>
      (table === 'lottery_unmet_requests' ? requestsBuilder : eventsBuilder) as unknown as ReturnType<typeof supabase.from>,
    );

    await expect(fetchUnmetRequests('org-1', 'lot-1')).rejects.toThrow('boom');
  });
});

describe('fetchLotteryPlacementEvents', () => {
  it('select/eq/order(created_at asc) kurulur; snake_case→camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'pe-1',
          kind: 'vacated',
          application_id: 'app-1',
          from_candidate_no: 3,
          to_candidate_no: null,
          class_id: 'class-1',
          split: false,
          note: 'not',
          created_at: '2027-02-02T10:00:00Z',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchLotteryPlacementEvents('org-1', 'lot-1');

    expect(mockedFrom).toHaveBeenCalledWith('lottery_placement_events');
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: true });
    expect(result).toEqual([
      {
        id: 'pe-1',
        kind: 'vacated',
        applicationId: 'app-1',
        fromCandidateNo: 3,
        toCandidateNo: null,
        classId: 'class-1',
        split: false,
        note: 'not',
        createdAt: '2027-02-02T10:00:00Z',
      },
    ]);
  });
});

describe('fetchHavuzDisiApplications', () => {
  it('eq(lottery_position, havuz_disi) + eq(period) kurulur; locationId verilirse eklenir', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'app-9',
          child_first_name: 'Ada',
          child_last_name: 'Kaya',
          position_reason_code: 'yas_disi',
          position_note: 'not',
          status: 'pending',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchHavuzDisiApplications('org-1', '2027-2028', 'loc-1');

    expect(mockedFrom).toHaveBeenCalledWith('applications');
    expect(builder.eq).toHaveBeenCalledWith('lottery_position', 'havuz_disi');
    expect(builder.eq).toHaveBeenCalledWith('period', '2027-2028');
    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
    expect(result).toEqual([
      {
        id: 'app-9',
        childFirstName: 'Ada',
        childLastName: 'Kaya',
        positionReasonCode: 'yas_disi',
        positionNote: 'not',
        status: 'pending',
      },
    ]);
  });
});

// G41 Kura v2 Görev 15 — `lock_draw`/`lockDraw` KALDIRILDI (§4.6/§9);
// validate/lock/unlock/reschedule/set_stage/draw AYRI fonksiyonlar oldu.
describe('validateLottery', () => {
  it('body {action:"validate", payload:{organization_id,lottery_id}}; hatalar/uyarilar/gruplar camelCase gruplara eşlenir', async () => {
    mockedInvoke.mockResolvedValue({
      data: {
        data: {
          gecerli: false,
          hatalar: [{ code: 'havuz_bos' }],
          uyarilar: [{ code: 'referans_gunu_uyari' }],
          gruplar: [{ key: 'bes_yas', count: 10, direct: 1, se_count: 2 }],
        },
      },
      error: null,
    });

    const result = await validateLottery('org-1', 'lot-1');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: { action: 'validate', payload: { organization_id: 'org-1', lottery_id: 'lot-1' } },
    });
    expect(result).toEqual({
      gecerli: false,
      hatalar: [{ code: 'havuz_bos' }],
      uyarilar: [{ code: 'referans_gunu_uyari' }],
      gruplar: [{ key: 'bes_yas', count: 10, direct: 1, seCount: 2 }],
    });
  });

  it('EF hatasında (ör. yetkisiz) Error olarak fırlatılır — hatalar[] normal 200 yanıt DEĞİL', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'yetkisiz' }) });

    await expect(validateLottery('org-1', 'lot-1')).rejects.toThrow('yetkisiz');
  });
});

describe('lockLottery', () => {
  it('body {action:"lock",...} + Idempotency-Key; snake_case→camelCase', async () => {
    mockedInvoke.mockResolvedValue({
      data: {
        data: {
          lock_no: 1,
          entry_count: 42,
          payload_hash: 'hash-payload',
          seed_hash: 'hash-seed',
          beacon_round: 12345,
          verify_code: 'abc123',
          uyarilar: [],
        },
      },
      error: null,
    });

    const result = await lockLottery('org-1', 'lot-1', 'key-123');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: { action: 'lock', payload: { organization_id: 'org-1', lottery_id: 'lot-1' } },
      headers: { 'Idempotency-Key': 'key-123' },
    });
    expect(result).toEqual({
      lockNo: 1,
      entryCount: 42,
      payloadHash: 'hash-payload',
      seedHash: 'hash-seed',
      beaconRound: 12345,
      verifyCode: 'abc123',
      uyarilar: [],
    });
  });

  // §4.7 "kilit_dogrulama.details[]" — EF gövdesi {error,details} taşır;
  // lockLottery bunu edgeErrorCode İLE DEĞİL kendi ayrıştırıcısıyla okur.
  it('kilit_dogrulama (409) hatasında LotteryLockError.details doldurulur', async () => {
    mockedInvoke.mockResolvedValue({
      data: null,
      error: functionsHttpError({ error: 'kilit_dogrulama', details: [{ code: 'havuz_bos' }] }),
    });

    const hata = await lockLottery('org-1', 'lot-1', 'key-123').catch((e: unknown) => e);
    expect(hata).toBeInstanceOf(LotteryLockError);
    expect((hata as InstanceType<typeof LotteryLockError>).details).toEqual([{ code: 'havuz_bos' }]);
    expect((hata as Error).message).toBe('kilit_dogrulama');
  });

  it('details YOKSA (ör. yetkisiz) LotteryLockError.details null olur', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'yetkisiz' }) });

    const hata = await lockLottery('org-1', 'lot-1', 'key-123').catch((e: unknown) => e);
    expect(hata).toBeInstanceOf(LotteryLockError);
    expect((hata as InstanceType<typeof LotteryLockError>).details).toBeNull();
  });
});

describe('unlockLottery', () => {
  it('body {action:"unlock", payload:{...,unlock_reason_code,unlock_note}} + Idempotency-Key', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: { unlock_count: 2 } }, error: null });

    const result = await unlockLottery('org-1', 'lot-1', 'key-1', 'gec_basvuru', 'not');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'unlock',
        payload: { organization_id: 'org-1', lottery_id: 'lot-1', unlock_reason_code: 'gec_basvuru', unlock_note: 'not' },
      },
      headers: { 'Idempotency-Key': 'key-1' },
    });
    expect(result).toEqual({ unlockCount: 2 });
  });

  it('note verilmezse unlock_note=null gönderilir', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: { unlock_count: 1 } }, error: null });

    await unlockLottery('org-1', 'lot-1', 'key-1', 'diger');

    const [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    expect((args as { body: { payload: Record<string, unknown> } }).body.payload.unlock_note).toBeNull();
  });

  it('toren_saati_gecti hatasında Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'toren_saati_gecti' }) });

    await expect(unlockLottery('org-1', 'lot-1', 'key-1', 'diger')).rejects.toThrow('toren_saati_gecti');
  });
});

describe('rescheduleLottery', () => {
  it('body {action:"reschedule", payload:{...,ceremony_at,reschedule_reason_code,reschedule_note}} + Idempotency-Key', async () => {
    mockedInvoke.mockResolvedValue({
      data: { data: { ceremony_at: '2027-09-20T09:00:00Z', beacon_round: 999 } },
      error: null,
    });

    const result = await rescheduleLottery('org-1', 'lot-1', 'key-1', '2027-09-20T09:00:00Z', 'salon_gecikmesi', 'not');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'reschedule',
        payload: {
          organization_id: 'org-1',
          lottery_id: 'lot-1',
          ceremony_at: '2027-09-20T09:00:00Z',
          reschedule_reason_code: 'salon_gecikmesi',
          reschedule_note: 'not',
        },
      },
      headers: { 'Idempotency-Key': 'key-1' },
    });
    expect(result).toEqual({ ceremonyAt: '2027-09-20T09:00:00Z', beaconRound: 999 });
  });

  it('erteleme_araligi hatasında Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'erteleme_araligi' }) });

    await expect(
      rescheduleLottery('org-1', 'lot-1', 'key-1', '2027-09-20T09:00:00Z', 'diger'),
    ).rejects.toThrow('erteleme_araligi');
  });
});

describe('setStage', () => {
  it('body {action:"set_stage", payload:{organization_id,lottery_id,stage}} — Idempotency-Key YOK', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: null }, error: null });

    await setStage('org-1', 'lot-1', 'salon_girisi');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: { action: 'set_stage', payload: { organization_id: 'org-1', lottery_id: 'lot-1', stage: 'salon_girisi' } },
    });
  });

  it('EF hatasında Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'yetkisiz' }) });

    await expect(setStage('org-1', 'lot-1', 'salon_girisi')).rejects.toThrow('yetkisiz');
  });
});

describe('drawLottery', () => {
  it('body {action:"draw",...} + Idempotency-Key — salon seçenekleri VERİLMEZSE gövdede YOK', async () => {
    mockedInvoke.mockResolvedValue({
      data: {
        data: {
          placed: 30,
          reserve: 10,
          waitlisted: 5,
          verify_code: 'abc123',
          result_hash: 'hash-sonuc',
          assignment_hash: 'hash-atama',
          beacon_mode: 'drand',
        },
      },
      error: null,
    });

    const result = await drawLottery('org-1', 'lot-1', 'key-123');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: { action: 'draw', payload: { organization_id: 'org-1', lottery_id: 'lot-1' } },
      headers: { 'Idempotency-Key': 'key-123' },
    });
    expect(result).toEqual({
      placed: 30,
      reserve: 10,
      waitlisted: 5,
      verifyCode: 'abc123',
      resultHash: 'hash-sonuc',
      assignmentHash: 'hash-atama',
      beaconMode: 'drand',
    });
  });

  it('salonEntropy verilince salon_entropy/salon_entropy_method gövdeye eklenir', async () => {
    mockedInvoke.mockResolvedValue({
      data: {
        data: {
          placed: 1,
          reserve: 0,
          waitlisted: 0,
          verify_code: 'x',
          result_hash: 'h1',
          assignment_hash: 'h2',
          beacon_mode: 'salon',
        },
      },
      error: null,
    });

    await drawLottery('org-1', 'lot-1', 'key-123', { salonEntropy: '123456', salonEntropyMethod: 'zar' });

    const [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    expect((args as { body: { payload: Record<string, unknown> } }).body.payload).toMatchObject({
      salon_entropy: '123456',
      salon_entropy_method: 'zar',
    });
  });

  it('beacon_erisilemedi hatasında Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'beacon_erisilemedi' }) });

    await expect(drawLottery('org-1', 'lot-1', 'key-123')).rejects.toThrow('beacon_erisilemedi');
  });
});

// G41 Kura v2 Görev 15 düzeltme turu 1 (B5, kontrolör kararı) —
// `fetchLotterySnapshotPayloadHash` → `fetchLotterySnapshot`: artık
// `payload_hash` YANINDA `payload` da seçilir, aday sayısı
// `payload.entries.length`den TÜRETİLİR (taahhüt kartının kalıcı kaynağı —
// sayfa yenilenince kaybolmasın).
describe('fetchLotterySnapshot', () => {
  it('select(payload_hash,payload) + eq(organization_id/lottery_id/lock_no); satır varsa {payloadHash,entryCount} döner', async () => {
    const builder = makeBuilder({
      data: { payload_hash: 'hash-payload', payload: { entries: [{ no: 1 }, { no: 2 }, { no: 3 }] } },
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchLotterySnapshot('org-1', 'lot-1', 1);

    expect(mockedFrom).toHaveBeenCalledWith('lottery_snapshots');
    expect(builder.select).toHaveBeenCalledWith('payload_hash,payload');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('lottery_id', 'lot-1');
    expect(builder.eq).toHaveBeenCalledWith('lock_no', 1);
    expect(result).toEqual({ payloadHash: 'hash-payload', entryCount: 3 });
  });

  it('payload.entries eksikse entryCount 0 olur', async () => {
    const builder = makeBuilder({ data: { payload_hash: 'hash-payload', payload: {} }, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchLotterySnapshot('org-1', 'lot-1', 1);

    expect(result).toEqual({ payloadHash: 'hash-payload', entryCount: 0 });
  });

  it('satır yoksa null döner', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchLotterySnapshot('org-1', 'lot-1', 1);

    expect(result).toBeNull();
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchLotterySnapshot('org-1', 'lot-1', 1)).rejects.toThrow('boom');
  });
});

describe('approveLottery', () => {
  it('body {action:"approve", payload:{organization_id,lottery_id}} — minutes_url GÖNDERİLMEZ', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: { status: 'approved', approved_at: '2027-02-01T10:00:00Z' } }, error: null });

    const result = await approveLottery('org-1', 'lot-1');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: { action: 'approve', payload: { organization_id: 'org-1', lottery_id: 'lot-1' } },
    });
    expect(result).toEqual({ status: 'approved', approvedAt: '2027-02-01T10:00:00Z' });
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'gecersiz_durum' }) });

    await expect(approveLottery('org-1', 'lot-1')).rejects.toThrow('gecersiz_durum');
  });
});

// G41 Kura v2 Görev 16 (§5.9) — classId/deviationNote ARTIK OPSİYONEL.
describe('enrollApplication', () => {
  it('body {action:"enroll", payload:{organization_id,application_id,class_id}} kurulur; children.id döner', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'child-9' }, error: null });

    const result = await enrollApplication('org-1', 'app-1', 'class-1');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'enroll',
        payload: { organization_id: 'org-1', application_id: 'app-1', class_id: 'class-1' },
      },
    });
    expect(result).toBe('child-9');
  });

  it('classId VERİLMEZSE payload.class_id HİÇ GÖNDERİLMEZ (§5.9 coalesce zinciri sunucuda çalışır)', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'child-9' }, error: null });

    await enrollApplication('org-1', 'app-1');

    const [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    const payload = (args as { body: { payload: Record<string, unknown> } }).body.payload;
    expect(payload).not.toHaveProperty('class_id');
    expect(payload).not.toHaveProperty('deviation_note');
  });

  it('deviationNote VERİLİRSE payload.deviation_note taşınır', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'child-9' }, error: null });

    await enrollApplication('org-1', 'app-1', 'class-2', 'Veli talebi üzerine farklı sınıf.');

    const [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    const payload = (args as { body: { payload: Record<string, unknown> } }).body.payload;
    expect(payload.class_id).toBe('class-2');
    expect(payload.deviation_note).toBe('Veli talebi üzerine farklı sınıf.');
  });

  it('EF hatasında LotteryDetailError olarak fırlatılır (mesaj kodu AYNI kalır)', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'zaten_kayitli' }) });

    const hata = await enrollApplication('org-1', 'app-1', 'class-1').catch((e: unknown) => e);
    expect(hata).toBeInstanceOf(LotteryDetailError);
    expect((hata as Error).message).toBe('zaten_kayitli');
  });

  it('sinif_dolu — EF gövdesinde details HİÇ YOKSA (savunma dalı) LotteryDetailError.detail null olur', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'sinif_dolu' }) });

    const hata = await enrollApplication('org-1', 'app-1', 'class-1').catch((e: unknown) => e);
    expect(hata).toBeInstanceOf(LotteryDetailError);
    expect((hata as InstanceType<typeof LotteryDetailError>).detail).toBeNull();
  });

  // Görev 16 düzeltme turu 1 (B4) — `manage-lottery/sozlesme.ts:errorResult`
  // artık KOD-BAĞIMSIZ (supabase/functions/manage-lottery/sozlesme.ts);
  // `sinif_dolu` GERÇEKTEN bu detayı taşır — istemci SIFIR değişiklikle okur.
  it('sinif_dolu — EF gövdesinde details VARSA LotteryDetailError.detail doldurulur', async () => {
    mockedInvoke.mockResolvedValue({
      data: null,
      error: functionsHttpError({ error: 'sinif_dolu', details: { bekleyen_atanmis: 3 } }),
    });

    const hata = await enrollApplication('org-1', 'app-1', 'class-1').catch((e: unknown) => e);
    expect(hata).toBeInstanceOf(LotteryDetailError);
    expect((hata as InstanceType<typeof LotteryDetailError>).detail).toEqual({ bekleyen_atanmis: 3 });
  });
});

describe('promoteReserve', () => {
  it('body {action:"promote_reserve",...} + Idempotency-Key; promoted[] camelCase eşlenir', async () => {
    mockedInvoke.mockResolvedValue({
      data: {
        data: {
          group: 'bes_yas',
          split: false,
          deviation: false,
          promoted: [{ application_id: 'app-9', candidate_no: 12, class_id: 'class-1' }],
        },
      },
      error: null,
    });

    const result = await promoteReserve('org-1', 'lot-1', 'key-1');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: { action: 'promote_reserve', payload: { organization_id: 'org-1', lottery_id: 'lot-1' } },
      headers: { 'Idempotency-Key': 'key-1' },
    });
    expect(result).toEqual({
      group: 'bes_yas',
      split: false,
      deviation: false,
      promoted: [{ applicationId: 'app-9', candidateNo: 12, classId: 'class-1' }],
    });
  });

  it('aileBolmeOnayi:true → payload.aile_bolme_onayi=true taşınır; false/opsiyonelse HİÇ GÖNDERİLMEZ', async () => {
    mockedInvoke.mockResolvedValue({
      data: { data: { group: 'bes_yas', split: true, deviation: false, promoted: [] } },
      error: null,
    });

    await promoteReserve('org-1', 'lot-1', 'key-1', { aileBolmeOnayi: true });
    let [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    expect((args as { body: { payload: Record<string, unknown> } }).body.payload.aile_bolme_onayi).toBe(true);

    await promoteReserve('org-1', 'lot-1', 'key-2');
    [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    expect((args as { body: { payload: Record<string, unknown> } }).body.payload).not.toHaveProperty('aile_bolme_onayi');
  });

  it('yedek_bilet_sigmaz (409) — LotteryDetailError.detail {family_no,needed,available} taşır', async () => {
    mockedInvoke.mockResolvedValue({
      data: null,
      error: functionsHttpError({ error: 'yedek_bilet_sigmaz', details: { family_no: 4, needed: 2, available: 1 } }),
    });

    const hata = await promoteReserve('org-1', 'lot-1', 'key-1').catch((e: unknown) => e);
    expect(hata).toBeInstanceOf(LotteryDetailError);
    expect((hata as Error).message).toBe('yedek_bilet_sigmaz');
    expect((hata as InstanceType<typeof LotteryDetailError>).detail).toEqual({ family_no: 4, needed: 2, available: 1 });
  });

  it('yedek_yok (409) hatasında detail null olur', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'yedek_yok' }) });

    const hata = await promoteReserve('org-1', 'lot-1', 'key-1').catch((e: unknown) => e);
    expect(hata).toBeInstanceOf(LotteryDetailError);
    expect((hata as InstanceType<typeof LotteryDetailError>).detail).toBeNull();
  });
});

describe('withdrawPlacedApplication', () => {
  it('body {action:"save_application", payload:{action:"withdraw",...,withdraw_note}} kurulur', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'app-1' }, error: null });

    const result = await withdrawPlacedApplication('org-1', 'app-1', 'Aile taşındı.');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'save_application',
        payload: { organization_id: 'org-1', action: 'withdraw', application_id: 'app-1', withdraw_note: 'Aile taşındı.' },
      },
    });
    expect(result).toBe('app-1');
  });

  it('EF hatasında Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'kura_kilitli' }) });

    await expect(withdrawPlacedApplication('org-1', 'app-1', 'not')).rejects.toThrow('kura_kilitli');
  });
});

describe('saveLotteryMeta', () => {
  it('yalnız VERİLEN alanlar payload\'a girer (locked — commissionMembers + ceremonyNotes)', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-1' }, error: null });

    const result = await saveLotteryMeta('org-1', 'lot-1', {
      commissionMembers: ['Ayşe Yılmaz'],
      ceremonyNotes: { onaylayan_unvan: 'Müdür' },
    });

    expect(mockedInvoke).toHaveBeenCalledWith('manage-lottery', {
      body: {
        action: 'save_lottery',
        payload: {
          organization_id: 'org-1',
          lottery_id: 'lot-1',
          commission_members: ['Ayşe Yılmaz'],
          ceremony_notes: { onaylayan_unvan: 'Müdür' },
        },
      },
    });
    expect(result).toBe('lot-1');
  });

  it('yalnız ceremonyNotes verilirse (approved) yalnız o alan payload\'a girer — title/criteria HİÇ GÖNDERİLMEZ', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-1' }, error: null });

    await saveLotteryMeta('org-1', 'lot-1', { ceremonyNotes: { onaylayan_unvan: 'Müdür' } });

    const [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    const payload = (args as { body: { payload: Record<string, unknown> } }).body.payload;
    expect(payload).toEqual({
      organization_id: 'org-1',
      lottery_id: 'lot-1',
      ceremony_notes: { onaylayan_unvan: 'Müdür' },
    });
  });

  it('hiçbir alan verilmezse payload yalnız organization_id+lottery_id taşır', async () => {
    mockedInvoke.mockResolvedValue({ data: { data: 'lot-1' }, error: null });

    await saveLotteryMeta('org-1', 'lot-1', {});

    const [, args] = mockedInvoke.mock.calls.at(-1) ?? [];
    expect((args as { body: { payload: Record<string, unknown> } }).body.payload).toEqual({
      organization_id: 'org-1',
      lottery_id: 'lot-1',
    });
  });

  it('EF hatasında (ör. kura_onaylandi) Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'kura_onaylandi' }) });

    await expect(saveLotteryMeta('org-1', 'lot-1', { commissionMembers: ['x'] })).rejects.toThrow('kura_onaylandi');
  });
});

// G41 Kura v2 Görev 16 (§8) — v2 kuralarda EF ARTIK annex_path DA döner.
describe('generateLotteryReport', () => {
  it('v2 kurada {path, annexPath} döner', async () => {
    mockedInvoke.mockResolvedValue({
      data: { path: 'org-1/kura-tutanaklari/lot-1.pdf', annex_path: 'org-1/kura-tutanaklari/lot-1-ek.pdf' },
      error: null,
    });

    const result = await generateLotteryReport('org-1', 'lot-1');

    expect(mockedInvoke).toHaveBeenCalledWith('lottery-report', {
      body: { organization_id: 'org-1', lottery_id: 'lot-1' },
    });
    expect(result).toEqual({ path: 'org-1/kura-tutanaklari/lot-1.pdf', annexPath: 'org-1/kura-tutanaklari/lot-1-ek.pdf' });
  });

  it('v1 kurada (annex_path YOK) yalnız {path} döner — annexPath anahtarı HİÇ YOK', async () => {
    mockedInvoke.mockResolvedValue({ data: { path: 'org-1/kura-tutanaklari/lot-1.pdf' }, error: null });

    const result = await generateLotteryReport('org-1', 'lot-1');

    expect(result).toEqual({ path: 'org-1/kura-tutanaklari/lot-1.pdf' });
    expect(result).not.toHaveProperty('annexPath');
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'gecersiz_durum' }) });

    await expect(generateLotteryReport('org-1', 'lot-1')).rejects.toThrow('gecersiz_durum');
  });
});

describe('istanbulYear / defaultApplicationPeriod / applicationPeriodOptions', () => {
  it('İstanbul yılına göre gelecek dönem üretir (2026 → "2027-2028")', () => {
    const date = new Date('2026-08-03T12:00:00Z');
    expect(istanbulYear(date)).toBe(2026);
    expect(defaultApplicationPeriod(date)).toBe('2027-2028');
  });

  it('önceki+mevcut+sonraki TAM 3 dönem üretir', () => {
    const date = new Date('2026-08-03T12:00:00Z');
    expect(applicationPeriodOptions(date)).toEqual(['2026-2027', '2027-2028', '2028-2029']);
  });

  it('yıl sonu UTC gece yarısı kaymasında bile İstanbul yerel yılını kullanır (31 Aralık 23:00 UTC → İstanbul 1 Ocak)', () => {
    const date = new Date('2026-12-31T23:00:00Z'); // İstanbul (UTC+3) 2027-01-01 02:00
    expect(istanbulYear(date)).toBe(2027);
  });
});

// G67-B Görev 2 (spec §4/F7) — `defaultApplicationPeriod`ün İKİNCİ OPSİYONEL
// parametresi: org'un cari eğitim yılı (`useCariYil(orgId).yil`) verilirse
// dönem ondan türer (`cari + 1`), İstanbul takvim yılından BAĞIMSIZ.
// G111 Koşu A'dan beri tüm rota çağrıları (applications, basvuru-sihirbazi,
// results, draw, dashboard) `cariYil` geçer; parametresiz
// çağrı yalnız geriye uyumluluk ve bu dosyanın takvim tabanı için kalır —
// davranışı AYNEN korunur, yukarıdaki describe bloğu bunu zaten kanıtlıyor.
describe('defaultApplicationPeriod — cariYil parametresi (G67-B)', () => {
  it('cariYil "YYYY-YYYY" biçiminde verilirse dönem ondan türer (cari + 1), tarihten BAĞIMSIZ', () => {
    // İstanbul takvim yılı burada 2099 olsa dahi (date parametresi), cariYil
    // verildiğinde tarih HİÇ okunmaz — yalnız cariYil'den türetilir.
    const date = new Date('2099-01-01T00:00:00Z');
    expect(defaultApplicationPeriod(date, '2026-2027')).toBe('2027-2028');
    expect(defaultApplicationPeriod(date, '2030-2031')).toBe('2031-2032');
  });

  it('cariYil VERİLMEZSE eski davranış (İstanbul takvim yılı + 1) AYNEN çalışır', () => {
    const date = new Date('2026-08-03T12:00:00Z');
    expect(defaultApplicationPeriod(date)).toBe('2027-2028');
    expect(defaultApplicationPeriod(date, undefined)).toBe('2027-2028');
  });

  it('cariYil GEÇERSİZ desendeyse (kısa yıl, tire yok, harf) sessizce eski davranışa döner', () => {
    const date = new Date('2026-08-03T12:00:00Z');
    expect(defaultApplicationPeriod(date, '2026')).toBe('2027-2028');
    expect(defaultApplicationPeriod(date, '20262027')).toBe('2027-2028');
    expect(defaultApplicationPeriod(date, 'abcd-efgh')).toBe('2027-2028');
    expect(defaultApplicationPeriod(date, '')).toBe('2027-2028');
  });
});

// G111 Koşu A (spec D11) — `applicationPeriodOptions`ın İKİNCİ OPSİYONEL
// parametresi: org'un cari eğitim yılı verilirse seçici penceresi ondan türer
// ([cari, cari+1, cari+2]). Takvim varsayılanı (`defaultApplicationPeriod(date)`)
// pencerenin DIŞINDA kalıyorsa (yıl devri yapılmamış, ayar bayat) listeye
// EKLENİR ve sonuç ilk yıla göre artan sıralanır. Geçersiz ya da verilmeyen
// `cariYil` eski takvim üçlüsünü AYNEN verir.
describe('applicationPeriodOptions — cariYil parametresi (G111 Koşu A)', () => {
  const nisan2027 = new Date('2027-04-10T09:00:00Z');

  it('cariYil verilirse pencere cariden türer; takvim varsayılanı penceredeyse 3 seçenek', () => {
    expect(applicationPeriodOptions(nisan2027, '2026-2027')).toEqual(['2026-2027', '2027-2028', '2028-2029']);
  });

  it('iki yıl bayat cariYil: takvim varsayılanı listeye eklenir, 4 seçenek artan sıra', () => {
    expect(applicationPeriodOptions(nisan2027, '2024-2025')).toEqual(['2024-2025', '2025-2026', '2026-2027', '2028-2029']);
  });

  it('cariYil geçersizse eski takvim üçlüsü AYNEN', () => {
    for (const bozuk of ['2026', '', 'abcd-efgh']) expect(applicationPeriodOptions(nisan2027, bozuk)).toEqual(['2027-2028', '2028-2029', '2029-2030']);
  });
});

describe('mapLotteryError', () => {
  it('8 literal kodun her biri kendi Türkçe mesajını döner', () => {
    expect(mapLotteryError(new Error('yetkisiz'))).toBe(LOTTERY_METIN.hatalar.yetkisiz);
    expect(mapLotteryError(new Error('gecersiz_girdi'))).toBe(LOTTERY_METIN.hatalar.gecersiz_girdi);
    expect(mapLotteryError(new Error('kura_kilitli'))).toBe(LOTTERY_METIN.hatalar.kura_kilitli);
    expect(mapLotteryError(new Error('kura_onaylandi'))).toBe(LOTTERY_METIN.hatalar.kura_onaylandi);
    expect(mapLotteryError(new Error('donem_kurasi_var'))).toBe(LOTTERY_METIN.hatalar.donem_kurasi_var);
    expect(mapLotteryError(new Error('basvuru_bulunamadi'))).toBe(LOTTERY_METIN.hatalar.basvuru_bulunamadi);
    expect(mapLotteryError(new Error('gecersiz_durum'))).toBe(LOTTERY_METIN.hatalar.gecersiz_durum);
    expect(mapLotteryError(new Error('havuz_bos'))).toBe(LOTTERY_METIN.hatalar.havuz_bos);
  });

  // Görev 11 EKİ — lock_draw/approve/enroll'un KENDİ 6 literali (manage-lottery
  // ERROR_STATUS'ünün TAMAMI artık kapsanıyor).
  it('Görev 11 EKİ — 6 yeni literal kodun her biri kendi Türkçe mesajını döner', () => {
    expect(mapLotteryError(new Error('gecersiz_idempotency_key'))).toBe(
      LOTTERY_METIN.hatalar.gecersiz_idempotency_key,
    );
    expect(mapLotteryError(new Error('idempotency_gerekli'))).toBe(LOTTERY_METIN.hatalar.idempotency_gerekli);
    expect(mapLotteryError(new Error('kura_bulunamadi'))).toBe(LOTTERY_METIN.hatalar.kura_bulunamadi);
    expect(mapLotteryError(new Error('sinif_bulunamadi'))).toBe(LOTTERY_METIN.hatalar.sinif_bulunamadi);
    expect(mapLotteryError(new Error('kura_onaysiz'))).toBe(LOTTERY_METIN.hatalar.kura_onaysiz);
    expect(mapLotteryError(new Error('zaten_kayitli'))).toBe(LOTTERY_METIN.hatalar.zaten_kayitli);
  });

  it('ağ hatası ("Failed to fetch") → baglanti mesajı', () => {
    expect(mapLotteryError(new Error('Failed to fetch'))).toBe(LOTTERY_METIN.hatalar.baglanti);
  });

  it('bilinmeyen kod / Error olmayan değer → bilinmeyen mesajı', () => {
    expect(mapLotteryError(new Error('baska_bir_kod'))).toBe(LOTTERY_METIN.hatalar.bilinmeyen);
    expect(mapLotteryError('string hata')).toBe(LOTTERY_METIN.hatalar.bilinmeyen);
    expect(mapLotteryError(undefined)).toBe(LOTTERY_METIN.hatalar.bilinmeyen);
  });

  // G41 Kura v2 Görev 15 (§4.7) — kilit/tören kontrol ekranının hata kodları.
  it('G41 Görev 15 EKİ — kilit/tören kodlarının her biri kendi Türkçe mesajını döner', () => {
    expect(mapLotteryError(new Error('kilit_dogrulama'))).toBe(LOTTERY_METIN.hatalar.kilit_dogrulama);
    expect(mapLotteryError(new Error('toren_saati_gelmedi'))).toBe(LOTTERY_METIN.hatalar.toren_saati_gelmedi);
    expect(mapLotteryError(new Error('toren_saati_gecti'))).toBe(LOTTERY_METIN.hatalar.toren_saati_gecti);
    expect(mapLotteryError(new Error('erteleme_araligi'))).toBe(LOTTERY_METIN.hatalar.erteleme_araligi);
    expect(mapLotteryError(new Error('beacon_erisilemedi'))).toBe(LOTTERY_METIN.hatalar.beacon_erisilemedi);
    expect(mapLotteryError(new Error('beacon_tutarsiz'))).toBe(LOTTERY_METIN.hatalar.beacon_tutarsiz);
    expect(mapLotteryError(new Error('beacon_suresi_dolmadi'))).toBe(LOTTERY_METIN.hatalar.beacon_suresi_dolmadi);
    expect(mapLotteryError(new Error('salon_gerekli'))).toBe(LOTTERY_METIN.hatalar.salon_gerekli);
    expect(mapLotteryError(new Error('gecersiz_payload'))).toBe(LOTTERY_METIN.hatalar.gecersiz_payload);
    expect(mapLotteryError(new Error('kod_uretilemedi'))).toBe(LOTTERY_METIN.hatalar.kod_uretilemedi);
  });

  // G41 Kura v2 Görev 16 (§4.7) — yedek çağırma/kesin kayıt v2 hata kodları.
  it('G41 Görev 16 EKİ — yedek çağırma kodlarının her biri kendi Türkçe mesajını döner', () => {
    expect(mapLotteryError(new Error('yedek_yok'))).toBe(LOTTERY_METIN.hatalar.yedek_yok);
    expect(mapLotteryError(new Error('yedek_bilet_sigmaz'))).toBe(LOTTERY_METIN.hatalar.yedek_bilet_sigmaz);
    expect(mapLotteryError(new Error('sinif_dolu'))).toBe(LOTTERY_METIN.hatalar.sinif_dolu);
  });
});

describe('APPLICATION_STATUS_TONE', () => {
  it('beş durum, Badge\'in beş tonuyla 1:1 eşlenir', () => {
    expect(APPLICATION_STATUS_TONE).toEqual({
      pending: 'warning',
      placed: 'info',
      waitlisted: 'neutral',
      withdrawn: 'danger',
      enrolled: 'success',
    });
  });
});

describe('LOTTERY_STATUS_TONE (Görev 11; G41 Görev 15 — locked eklendi)', () => {
  it('dört durum, Badge tonlarıyla 1:1 eşlenir', () => {
    expect(LOTTERY_STATUS_TONE).toEqual({
      draft: 'neutral',
      locked: 'warning',
      drawn: 'info',
      approved: 'success',
    });
  });
});
