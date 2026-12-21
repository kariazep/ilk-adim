// apps/web/tests/features/children-api.test.ts
// features/children/api.ts + messages.ts birim testleri (Aşama 8 Görev 4).
// Kalıp: classes-api.test.ts (from-zinciri mock) + staff-api.test.ts
// (functions.invoke + edgeErrorCode) + settings-logo.test.ts (storage.upload
// doğrulama). fetchChildrenPage'de filtre sayısı DEĞİŞKEN (0-2 opsiyonel
// .eq() + 0-1 arama .or() + 0-1 cursor .or()) — bu yüzden KENDİNİ DÖNDÜREN
// (self-returning) tek bir builder nesnesi kullanılır (her metod `builder`ın
// kendisini döner; yalnız `limit` sonuçla resolve eden Promise döner). Böylece
// implementasyon hangi filtreleri çağırırsa çağırsın (organization_id/
// deleted_at HER ZAMAN, search/classId/status/cursor KOŞULLU) test aynı
// mock nesnesiyle çalışır — classes-api.test.ts'teki sabit-derinlikli zincir
// (her adım yeni bir nesne döner) burada İŞLEMEZ (opsiyonel adım sayısı
// zincir derinliğini test-zamanında bilinmez kılar).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    functions: { invoke: vi.fn() },
    storage: { from: vi.fn() },
  },
}));

import { supabase } from '../../src/lib/supabase';
import {
  childrenKeys,
  fetchChildrenPage,
  fetchChildDetail,
  upsertChild,
  setChildPhoto,
  deleteChild,
  uploadChildPhoto,
  getChildPhotoUrl,
  childAge,
  fetchEmergencyContactsList,
  CHILD_PHOTO_MAX_BYTES,
  CHILD_PHOTO_TYPES,
  type UpsertChildPayload,
} from '../../src/features/children/api';
import { CHILDREN_METIN, CHILD_STATUS_TONE, mapChildError } from '../../src/features/children/messages';

const mockedFrom = vi.mocked(supabase.from);
const mockedInvoke = vi.mocked(supabase.functions.invoke);
const mockedStorageFrom = vi.mocked(supabase.storage.from);

function functionsHttpError(body: Record<string, unknown>): unknown {
  return {
    name: 'FunctionsHttpError',
    message: 'Edge Function returned a non-2xx status code',
    context: { json: vi.fn().mockResolvedValue(body) } as unknown as Response,
  };
}

// Kendini döndüren query builder — select/eq/is/or/order HER ZAMAN aynı
// nesneyi döner, yalnız `limit` sonuç Promise'ini döner (fetchChildrenPage
// zincirinin son adımı). fetchChildDetail zinciri (eq/eq/is/single) için
// `single` de eklenir.
function makeBuilder(result: { data: unknown; error: unknown }) {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    or: vi.fn(),
    order: vi.fn(),
    limit: vi.fn().mockResolvedValue(result),
    single: vi.fn().mockResolvedValue(result),
  };
  builder.select.mockReturnValue(builder);
  builder.eq.mockReturnValue(builder);
  builder.is.mockReturnValue(builder);
  builder.or.mockReturnValue(builder);
  builder.order.mockReturnValue(builder);
  return builder;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('childrenKeys', () => {
  it('list/detail query key şekilleri', () => {
    const filters = { search: '', classId: null, status: null };
    // G20 Faz 5A — üçüncü parametre (kampüs) opsiyonel; VERİLMEZSE anahtara
    // HİÇ girmez (kısa hâli hâlâ geçerli bir ÖNEK/prefix kalır).
    expect(childrenKeys.list('org-1', filters)).toEqual(['org', 'org-1', 'children', 'list', filters]);
    expect(childrenKeys.list('org-1', filters, 'loc-1')).toEqual([
      'org',
      'org-1',
      'children',
      'list',
      filters,
      'loc-1',
    ]);
    expect(childrenKeys.detail('org-1', 'child-1')).toEqual(['org', 'org-1', 'children', 'detail', 'child-1']);
    // G22 Faz 5 — emergencyList list İLE AYNI opsiyonel-kampüs-sonek kalıbı.
    expect(childrenKeys.emergencyList('org-1', filters)).toEqual([
      'org',
      'org-1',
      'children',
      'emergency-list',
      filters,
    ]);
    expect(childrenKeys.emergencyList('org-1', filters, 'loc-1')).toEqual([
      'org',
      'org-1',
      'children',
      'emergency-list',
      filters,
      'loc-1',
    ]);
  });
});

const CHILD_LIST_ROW_1 = {
  id: 'child-1',
  first_name: 'Elif',
  last_name: 'Demir',
  birth_date: '2022-04-12',
  status: 'active',
  photo_url: null,
  photo_consent: true,
  class_id: 'class-1',
  created_at: '2026-07-20T10:00:00Z',
  classes: { name: 'Papatya', color: 'class-3' },
  child_guardians: [
    { is_primary: false, guardians: { full_name: 'Mehmet Demir', phone: '5559876543' } },
    { is_primary: true, guardians: { full_name: 'Ayşe Demir', phone: '5551234567' } },
  ],
};

const CHILD_LIST_ROW_2 = {
  id: 'child-2',
  first_name: 'Can',
  last_name: 'Yılmaz',
  birth_date: '2021-01-05',
  status: 'on_leave',
  photo_url: 'org-1/child-2/foto.png',
  photo_consent: false,
  class_id: null,
  created_at: '2026-07-18T09:00:00Z',
  classes: null,
  child_guardians: [],
};

describe('fetchChildrenPage', () => {
  it('temel sorgu: select/eq(organization_id)/is(deleted_at) HER ZAMAN; filtre/cursor YOKSA or() ÇAĞRILMAZ', async () => {
    const builder = makeBuilder({ data: [CHILD_LIST_ROW_1, CHILD_LIST_ROW_2], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildrenPage('org-1', { search: '', classId: null, status: null }, null);

    expect(mockedFrom).toHaveBeenCalledWith('children');
    expect(builder.select).toHaveBeenCalledWith(
      'id,first_name,last_name,birth_date,status,photo_url,photo_consent,class_id,created_at,location_id,classes(name,color),child_guardians(is_primary,guardians(full_name,phone))',
    );
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(builder.or).not.toHaveBeenCalled();
    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
    expect(builder.order).toHaveBeenNthCalledWith(1, 'created_at', { ascending: false });
    expect(builder.order).toHaveBeenNthCalledWith(2, 'id', { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(25);

    expect(result).toEqual({
      rows: [
        {
          id: 'child-1',
          firstName: 'Elif',
          lastName: 'Demir',
          birthDate: '2022-04-12',
          status: 'active',
          photoUrl: null,
          photoConsent: true,
          classId: 'class-1',
          className: 'Papatya',
          classColorIndex: 3,
          primaryGuardian: { fullName: 'Ayşe Demir', phone: '5551234567' },
          createdAt: '2026-07-20T10:00:00Z',
        },
        {
          id: 'child-2',
          firstName: 'Can',
          lastName: 'Yılmaz',
          birthDate: '2021-01-05',
          status: 'on_leave',
          photoUrl: 'org-1/child-2/foto.png',
          photoConsent: false,
          classId: null,
          className: null,
          classColorIndex: null,
          primaryGuardian: null,
          createdAt: '2026-07-18T09:00:00Z',
        },
      ],
      nextCursor: null,
    });
  });

  // G20 Faz 5A — kampüs filtresi.
  it('locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildrenPage('org-1', { search: '', classId: null, status: null }, null, 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('locationId verilmeyince (yok/undefined) .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildrenPage('org-1', { search: '', classId: null, status: null }, null);

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });

  it('tam 25 satır dönerse nextCursor son satırdan kurulur; 25ten AZ ise null', async () => {
    const rows25 = Array.from({ length: 25 }, (_, i) => ({
      ...CHILD_LIST_ROW_2,
      id: `child-${i}`,
      created_at: `2026-07-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
    }));
    const builder = makeBuilder({ data: rows25, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildrenPage('org-1', { search: '', classId: null, status: null }, null);

    expect(result.rows).toHaveLength(25);
    const last = rows25[24];
    expect(result.nextCursor).toEqual({ createdAt: last.created_at, id: last.id });
  });

  it('24 satır dönerse nextCursor null', async () => {
    const rows24 = Array.from({ length: 24 }, (_, i) => ({ ...CHILD_LIST_ROW_2, id: `child-${i}` }));
    const builder = makeBuilder({ data: rows24, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildrenPage('org-1', { search: '', classId: null, status: null }, null);

    expect(result.nextCursor).toBeNull();
  });

  it('search filtresi: or(first_name.ilike."%q%",last_name.ilike."%q%") ÇİFT TIRNAKLI ile arar (+ Türkçe İ varyantı)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildrenPage('org-1', { search: 'ali', classId: null, status: null }, null);

    // "ali" bir 'i' içerir → Türkçe İ/ı arama kurtarması (Aşama 12 Görev 14a)
    // AYRICA "alİ" varyantını da or()'a ekler (aşağıdaki 'irem'/'İrem' testi
    // BU davranışın G10 bulgusunu doğrudan kanıtladığı yer).
    expect(builder.or).toHaveBeenCalledWith(
      'first_name.ilike."%ali%",last_name.ilike."%ali%",first_name.ilike."%alİ%",last_name.ilike."%alİ%"',
    );
  });

  // Türkçe İ/ı arama kurtarması (G10 bulgusu, Aşama 12 Görev 14a final triyaj
  // #2): Postgres ilike ASCII katlama yapar — ASCII "irem" araması sunucu
  // tarafında "İrem" (büyük NOKTALI İ) satırını hiç döndürmeyebilirdi çünkü
  // eski sorgu YALNIZ "%irem%" deseniyle kuruluyordu. Bu test SUNUCUYA
  // GİDEN SORGUNUN KENDİSİNİ (or() çağrı argümanı) doğrular — mock'un sahte
  // veri döndürmesi DEĞİL, gerçek PostgREST'e giden filtrenin artık "İrem"i
  // de yakalayabilecek bir ilike deseni TAŞIDIĞININ kanıtı.
  it('arama "irem" iken or() içine HEM "irem" HEM "İrem" ilike deseni kurulur (sunucu tarafı İ/ı kurtarması)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildrenPage('org-1', { search: 'irem', classId: null, status: null }, null);

    expect(builder.or).toHaveBeenCalledWith(
      'first_name.ilike."%irem%",last_name.ilike."%irem%",first_name.ilike."%İrem%",last_name.ilike."%İrem%"',
    );
  });

  // DÜZELTME TURU (incelemeci bulgusu, canlı kanıtlı): virgüllü arama HAM
  // gömülürse PostgREST or() ifadesini bir mantık ağacı olarak parse eder —
  // değer içindeki virgül YENİ bir koşul başlangıcı sanılır ve PGRST100
  // ("failed to parse logic tree") ile 400 döner (curl'le kanıtlandı: hem
  // ?or=(first_name.ilike.%a,b%,...) → 400, hem tırnaklı ?or=(first_name.
  // ilike."%a,b%",...) → 200). Bu test tırnaklı biçimin virgülü İÇİNDE
  // sakladığını doğrular (implementasyonun escapeOrFilterValue'yu kullandığı
  // kanıtı — karşı-olgusal: tırnaklama KALDIRILIRSA bu test KIRMIZI olur,
  // bkz. task-4-report.md CONCERNS).
  it('virgüllü arama ("a,b") → değer ÇİFT TIRNAKLI gömülür (PGRST100 önlenir)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildrenPage('org-1', { search: 'a,b', classId: null, status: null }, null);

    expect(builder.or).toHaveBeenCalledWith('first_name.ilike."%a,b%",last_name.ilike."%a,b%"');
  });

  it('tırnak/ters-bölü içeren arama → PostgREST kaçış kuralıyla kaçırılır (\\ önce, " sonra)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildrenPage('org-1', { search: 'a"b\\c,d', classId: null, status: null }, null);

    expect(builder.or).toHaveBeenCalledWith(
      'first_name.ilike."%a\\"b\\\\c,d%",last_name.ilike."%a\\"b\\\\c,d%"',
    );
  });

  it('yalnız boşluklardan oluşan search → or() ÇAĞRILMAZ (trim sonrası boş)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildrenPage('org-1', { search: '   ', classId: null, status: null }, null);

    expect(builder.or).not.toHaveBeenCalled();
  });

  it('classId filtresi: eq(class_id, ...)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildrenPage('org-1', { search: '', classId: 'class-9', status: null }, null);

    expect(builder.eq).toHaveBeenCalledWith('class_id', 'class-9');
  });

  it('status filtresi: eq(status, ...)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildrenPage('org-1', { search: '', classId: null, status: 'graduated' }, null);

    expect(builder.eq).toHaveBeenCalledWith('status', 'graduated');
  });

  it('cursor verilirse keyset or() ifadesi birebir kurulur', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildrenPage(
      'org-1',
      { search: '', classId: null, status: null },
      { createdAt: '2026-07-20T10:00:00Z', id: 'child-9' },
    );

    expect(builder.or).toHaveBeenCalledWith(
      'created_at.lt.2026-07-20T10:00:00Z,and(created_at.eq.2026-07-20T10:00:00Z,id.lt.child-9)',
    );
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchChildrenPage('org-1', { search: '', classId: null, status: null }, null)).rejects.toThrow(
      'boom',
    );
  });
});

// G22 Faz 5 (task-5-brief §6) — "Acil Durum Listesi" yazdırma aracının veri
// katmanı. İki AYRI supabase.from() çağrısı (`children` + `child_contacts`)
// — `mockedFrom.mockImplementation` ile tabloya göre AYRI builder döndürülür
// (attendance-api.test.ts'teki fetchDailySheet İLE AYNI kalıp). Her iki
// builder da documents-api.test.ts'teki "thenable" kalıbı kullanır — gerçek
// kodun `.order(...).order(...)` (children) / `.eq(...)` (contacts) İKİ
// AYRI derinlikte biten zincirlerini TEK bir mock nesnesiyle karşılar
// (fetchChildrenPage'in `limit`i TERMİNAL yapan sabit-derinlikli kalıbından
// FARKLI — burada zincir derinliği implementasyon detayına göre değişebilir,
// `then` HER NOKTADA `await` edilebilir olmayı garanti eder).
describe('fetchEmergencyContactsList', () => {
  function makeChildrenBuilder(result: { data: unknown; error: unknown }) {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      is: vi.fn(),
      or: vi.fn(),
      order: vi.fn(),
      then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.is.mockReturnValue(builder);
    builder.or.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    return builder;
  }

  function makeContactsBuilder(result: { data: unknown; error: unknown }) {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      in: vi.fn(),
      order: vi.fn(),
      then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.in.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    return builder;
  }

  const FILTERS = { search: '', classId: null, status: null };

  it('emergency_priority ARTAN sırayla + null SONDA + onaylı child_contacts EN SONDA', async () => {
    const childrenBuilder = makeChildrenBuilder({
      data: [
        {
          id: 'child-1',
          first_name: 'Zeynep',
          last_name: 'Aydın',
          classes: { name: 'Kelebekler' },
          child_guardians: [
            {
              is_emergency_contact: true,
              emergency_priority: 2,
              guardians: { id: 'g-2', full_name: 'İkinci Sıra', phone: '111' },
            },
            {
              is_emergency_contact: true,
              emergency_priority: null,
              guardians: { id: 'g-3', full_name: 'Öncelik Yok', phone: '222' },
            },
            {
              is_emergency_contact: true,
              emergency_priority: 1,
              guardians: { id: 'g-1', full_name: 'Birinci Sıra', phone: '333' },
            },
            // is_emergency_contact false → LİSTEYE HİÇ GİRMEZ.
            {
              is_emergency_contact: false,
              emergency_priority: 1,
              guardians: { id: 'g-4', full_name: 'Acil Kişi Değil', phone: '444' },
            },
          ],
        },
      ],
      error: null,
    });
    const contactsBuilder = makeContactsBuilder({
      data: [{ id: 'c-1', child_id: 'child-1', name: 'Onaylı Komşu', phone: '555' }],
      error: null,
    });
    mockedFrom.mockImplementation((table: string) =>
      (table === 'children' ? childrenBuilder : contactsBuilder) as unknown as ReturnType<typeof supabase.from>,
    );

    const result = await fetchEmergencyContactsList('org-1', FILTERS);

    expect(result).toEqual([
      {
        childId: 'child-1',
        fullName: 'Zeynep Aydın',
        className: 'Kelebekler',
        contacts: [
          { id: 'g-1', name: 'Birinci Sıra', phone: '333' },
          { id: 'g-2', name: 'İkinci Sıra', phone: '111' },
          { id: 'g-3', name: 'Öncelik Yok', phone: '222' },
          { id: 'c-1', name: 'Onaylı Komşu', phone: '555' },
        ],
      },
    ]);
    expect(contactsBuilder.eq).toHaveBeenCalledWith('status', 'approved');
    expect(contactsBuilder.in).toHaveBeenCalledWith('child_id', ['child-1']);
  });

  it('çocuk listesi boşsa child_contacts sorgusu HİÇ atılmaz (fetchGuardianNames kalıbı)', async () => {
    const childrenBuilder = makeChildrenBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(childrenBuilder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchEmergencyContactsList('org-1', FILTERS);

    expect(result).toEqual([]);
    expect(mockedFrom).toHaveBeenCalledTimes(1);
    expect(mockedFrom).not.toHaveBeenCalledWith('child_contacts');
  });

  it('acil kişisi hiç olmayan çocuk → boş contacts dizisi (satır yine listede kalır)', async () => {
    const childrenBuilder = makeChildrenBuilder({
      data: [{ id: 'child-1', first_name: 'Ali', last_name: 'Veli', classes: null, child_guardians: [] }],
      error: null,
    });
    const contactsBuilder = makeContactsBuilder({ data: [], error: null });
    mockedFrom.mockImplementation((table: string) =>
      (table === 'children' ? childrenBuilder : contactsBuilder) as unknown as ReturnType<typeof supabase.from>,
    );

    const result = await fetchEmergencyContactsList('org-1', FILTERS);

    expect(result).toEqual([{ childId: 'child-1', fullName: 'Ali Veli', className: null, contacts: [] }]);
  });

  it('classId/locationId filtreleri .eq() ile geçer', async () => {
    const childrenBuilder = makeChildrenBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(childrenBuilder as unknown as ReturnType<typeof supabase.from>);

    await fetchEmergencyContactsList('org-1', { search: '', classId: 'class-9', status: null }, 'loc-1');

    expect(childrenBuilder.eq).toHaveBeenCalledWith('class_id', 'class-9');
    expect(childrenBuilder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('children sorgusu hata verirse Error(error.message) fırlatır', async () => {
    const childrenBuilder = makeChildrenBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(childrenBuilder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchEmergencyContactsList('org-1', FILTERS)).rejects.toThrow('boom');
  });
});

describe('fetchChildDetail', () => {
  it('organization_id+id+deleted_at filtreli single() sorgusu; tüm kolonlar + veliler + sınıf eşlenir', async () => {
    const row = {
      id: 'child-1',
      first_name: 'Elif',
      last_name: 'Demir',
      birth_date: '2022-04-12',
      gender: 'female',
      photo_url: null,
      photo_consent: true,
      enrollment_date: '2026-01-10',
      status: 'active',
      class_id: 'class-1',
      created_at: '2026-07-20T10:00:00Z',
      // Y4-7 F8 — sınıf öğretmeni personel adları; gömülü staff_members null (RLS) olan satır atlanır.
      classes: {
        name: 'Papatya',
        color: 'class-3',
        class_teachers: [
          { staff_members: { name: 'Ayşe Yılmaz' } },
          { staff_members: null },
          { staff_members: { name: 'Mehmet Demir' } },
        ],
      },
      child_guardians: [
        {
          relation: 'anne',
          is_primary: true,
          can_pickup: true,
          is_emergency_contact: false,
          // G22 Faz 4 — child_guardians'ın YENİ kolonları + guardian_court_
          // orders TERS-yönlü embed'i (bkz. features/children/api.ts).
          is_legal_representative: true,
          receives_notifications: true,
          emergency_priority: 1,
          notes: 'Alerjisi var',
          guardian_court_orders: null,
          guardians: {
            id: 'g-1',
            full_name: 'Ayşe Demir',
            phone: '5551234567',
            email: 'ayse@ornek.com',
          },
        },
        // guardians null → savunmacı süzgeç: sonuçta ÇIKARILIR.
        {
          relation: 'baba',
          is_primary: false,
          can_pickup: true,
          is_emergency_contact: true,
          is_legal_representative: false,
          receives_notifications: true,
          emergency_priority: null,
          notes: null,
          guardian_court_orders: null,
          guardians: null,
        },
      ],
    };
    const builder = makeBuilder({ data: row, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildDetail('org-1', 'child-1');

    expect(mockedFrom).toHaveBeenCalledWith('children');
    expect(builder.select).toHaveBeenCalledWith(
      expect.stringContaining('classes(name,color,class_teachers(staff_members(name)))'),
    );
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('id', 'child-1');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(builder.single).toHaveBeenCalled();

    expect(result).toEqual({
      id: 'child-1',
      firstName: 'Elif',
      lastName: 'Demir',
      birthDate: '2022-04-12',
      gender: 'female',
      photoUrl: null,
      photoConsent: true,
      enrollmentDate: '2026-01-10',
      status: 'active',
      classId: 'class-1',
      className: 'Papatya',
      classColorIndex: 3,
      classTeacherNames: ['Ayşe Yılmaz', 'Mehmet Demir'],
      createdAt: '2026-07-20T10:00:00Z',
      guardians: [
        {
          guardianId: 'g-1',
          fullName: 'Ayşe Demir',
          phone: '5551234567',
          email: 'ayse@ornek.com',
          relation: 'anne',
          isPrimary: true,
          canPickup: true,
          isEmergencyContact: false,
          isLegalRepresentative: true,
          receivesNotifications: true,
          emergencyPriority: 1,
          notes: 'Alerjisi var',
          courtOrder: null,
        },
      ],
    });
  });

  it('sınıfsız çocukta (classes null) ve atamasız sınıfta classTeacherNames boş dizidir', async () => {
    const temel = {
      id: 'child-1',
      first_name: 'Elif',
      last_name: 'Demir',
      birth_date: '2022-04-12',
      gender: null,
      photo_url: null,
      photo_consent: false,
      enrollment_date: '2026-01-10',
      status: 'active',
      created_at: '2026-07-20T10:00:00Z',
      child_guardians: [],
    };
    mockedFrom.mockReturnValue(
      makeBuilder({ data: { ...temel, class_id: null, classes: null }, error: null }) as unknown as ReturnType<
        typeof supabase.from
      >,
    );
    expect((await fetchChildDetail('org-1', 'child-1')).classTeacherNames).toEqual([]);

    mockedFrom.mockReturnValue(
      makeBuilder({
        data: { ...temel, class_id: 'class-1', classes: { name: 'Papatya', color: null, class_teachers: [] } },
        error: null,
      }) as unknown as ReturnType<typeof supabase.from>,
    );
    expect((await fetchChildDetail('org-1', 'child-1')).classTeacherNames).toEqual([]);
  });

  // G22 Faz 4 — guardian_court_orders embed'i dolu geldiğinde courtOrder'a
  // doğru eşlenir (PostgREST'in "one-to-one" tekil-nesne varsayımı ile).
  it('guardian_court_orders embed dolu → courtOrder alanları doğru eşlenir', async () => {
    const row = {
      id: 'child-1',
      first_name: 'Elif',
      last_name: 'Demir',
      birth_date: '2022-04-12',
      gender: 'female',
      photo_url: null,
      photo_consent: true,
      enrollment_date: '2026-01-10',
      status: 'active',
      class_id: null,
      created_at: '2026-07-20T10:00:00Z',
      classes: null,
      child_guardians: [
        {
          relation: 'vasi',
          is_primary: true,
          can_pickup: true,
          is_emergency_contact: false,
          is_legal_representative: true,
          receives_notifications: true,
          emergency_priority: null,
          notes: null,
          guardian_court_orders: {
            court_decision_date: '2026-01-15',
            court_decision_no: '2026/45',
            court_name: 'Ankara 2. Aile Mahkemesi',
            document_path: 'org-1/child-guardians/cg-1/mahkeme-karari/dosya.pdf',
          },
          guardians: {
            id: 'g-1',
            full_name: 'Vasi Kişi',
            phone: '5551234567',
            email: null,
          },
        },
      ],
    };
    const builder = makeBuilder({ data: row, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildDetail('org-1', 'child-1');

    expect(result.guardians[0].courtOrder).toEqual({
      courtDecisionDate: '2026-01-15',
      courtDecisionNo: '2026/45',
      courtName: 'Ankara 2. Aile Mahkemesi',
      documentPath: 'org-1/child-guardians/cg-1/mahkeme-karari/dosya.pdf',
    });
  });

  // Opus incelemesi (fix turu 1, IMPORTANT 1) — guardian_court_orders'ın
  // PostgREST'in "one-to-one" tekil-nesne tespiti composite FK + tek-kolonlu
  // UNIQUE kombinasyonunda GARANTİ DEĞİL; embed bir DİZİ olarak da gelebilir.
  // Şekil-bağımsız normalizasyonun (courtOrderFromEmbed) HER İKİ dizi durumunu
  // da doğru işlediği kanıtlanır — DÜZELTME ÖNCESİ `row.guardian_court_orders
  // ?` kontrolü `[]`'yi (JS'te TRUTHY) yanlışlıkla "dolu" sayıp her alanı
  // undefined bir courtOrder nesnesi ÜRETİRDİ.
  function rowWithCourtOrdersEmbed(embed: unknown) {
    return {
      id: 'child-1',
      first_name: 'Elif',
      last_name: 'Demir',
      birth_date: '2022-04-12',
      gender: 'female',
      photo_url: null,
      photo_consent: true,
      enrollment_date: '2026-01-10',
      status: 'active',
      class_id: null,
      created_at: '2026-07-20T10:00:00Z',
      classes: null,
      child_guardians: [
        {
          relation: 'vasi',
          is_primary: true,
          can_pickup: true,
          is_emergency_contact: false,
          is_legal_representative: true,
          receives_notifications: true,
          emergency_priority: null,
          notes: null,
          guardian_court_orders: embed,
          guardians: {
            id: 'g-1',
            full_name: 'Vasi Kişi',
            phone: '5551234567',
            email: null,
          },
        },
      ],
    };
  }

  it('guardian_court_orders BOŞ DİZİ ([]) olarak gelirse courtOrder null döner (dizi TRUTHY tuzağı YOK)', async () => {
    const builder = makeBuilder({ data: rowWithCourtOrdersEmbed([]), error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildDetail('org-1', 'child-1');

    expect(result.guardians[0].courtOrder).toBeNull();
  });

  it('guardian_court_orders DOLU DİZİ ([{...}]) olarak gelirse courtOrder ilk öğeye eşlenir', async () => {
    const builder = makeBuilder({
      data: rowWithCourtOrdersEmbed([
        {
          court_decision_date: '2026-01-15',
          court_decision_no: '2026/45',
          court_name: 'Ankara 2. Aile Mahkemesi',
          document_path: 'org-1/child-guardians/cg-1/mahkeme-karari/dosya.pdf',
        },
      ]),
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildDetail('org-1', 'child-1');

    expect(result.guardians[0].courtOrder).toEqual({
      courtDecisionDate: '2026-01-15',
      courtDecisionNo: '2026/45',
      courtName: 'Ankara 2. Aile Mahkemesi',
      documentPath: 'org-1/child-guardians/cg-1/mahkeme-karari/dosya.pdf',
    });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'bulunamadi' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchChildDetail('org-1', 'child-1')).rejects.toThrow('bulunamadi');
  });

  // Y5-2 — guardians.user_id kolonu veritabanından kalktı; gömme onu istemez.
  it('guardians gömmesi user_id istemez', async () => {
    const builder = makeBuilder({ data: rowWithCourtOrdersEmbed(null), error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildDetail('org-1', 'child-1');

    expect(builder.select).toHaveBeenCalledWith(expect.stringContaining('guardians(id,full_name,phone,email,address)'));
  });
});

// G22 Faz 4 — guardians[0] (Ayşe, birincil+yasal temsilci) TÜM YENİ opsiyonel
// alanları DOLU taşır (emergencyPriority/notes/address) — payload kurucusunun
// bu alanları GERÇEKTEN gönderdiğini kanıtlar. guardians[1] (Mehmet) bu
// alanları HİÇ TAŞIMAZ (undefined) — SÖZLEŞME NOTU 1'in "boşsa anahtar
// gönderilmez" kuralının AYNI testte negatif kanıtı.
const FULL_PAYLOAD: UpsertChildPayload = {
  organizationId: 'org-1',
  firstName: 'Elif',
  lastName: 'Demir',
  birthDate: '2022-04-12',
  gender: 'female',
  classId: 'class-1',
  status: 'active',
  photoConsent: true,
  // G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — is_legal_representative
  // İLE AYNI gerekçeyle her zaman gönderilir; aşağıdaki exact-match testi
  // `special_education: true`yi de bekler.
  specialEducation: true,
  guardians: [
    {
      guardianId: 'g-1',
      fullName: 'Ayşe Demir',
      phone: '0555 123 45 67',
      email: 'ayse@ornek.com',
      relation: 'anne',
      isPrimary: true,
      canPickup: true,
      isEmergencyContact: false,
      isLegalRepresentative: true,
      receivesNotifications: true,
      emergencyPriority: 1,
      notes: 'Alerjisi var',
      address: 'Bağdat Cad. No:1, Kadıköy',
    },
    {
      fullName: 'Mehmet Demir',
      phone: '0555 987 65 43',
      email: undefined,
      relation: 'baba',
      isPrimary: false,
      canPickup: true,
      isEmergencyContact: true,
      isLegalRepresentative: false,
      receivesNotifications: false,
    },
  ],
};

describe('upsertChild', () => {
  it('oluşturma modu (childId YOK) → child_id null; camelCase→snake_case eşlemesi birebir; HAM telefon gider; G22 alanları dahil', async () => {
    mockedInvoke.mockResolvedValue({ data: { childId: 'child-9' }, error: null });

    const result = await upsertChild(FULL_PAYLOAD);

    expect(mockedInvoke).toHaveBeenCalledWith('manage-child', {
      body: {
        action: 'upsert',
        payload: {
          organization_id: 'org-1',
          child_id: null,
          child: {
            first_name: 'Elif',
            last_name: 'Demir',
            birth_date: '2022-04-12',
            gender: 'female',
            class_id: 'class-1',
            status: 'active',
            photo_consent: true,
            special_education: true,
          },
          guardians: [
            {
              guardian_id: 'g-1',
              full_name: 'Ayşe Demir',
              phone: '0555 123 45 67',
              email: 'ayse@ornek.com',
              relation: 'anne',
              is_primary: true,
              can_pickup: true,
              is_emergency_contact: false,
              is_legal_representative: true,
              receives_notifications: true,
              emergency_priority: 1,
              notes: 'Alerjisi var',
              address: 'Bağdat Cad. No:1, Kadıköy',
            },
            {
              guardian_id: null,
              full_name: 'Mehmet Demir',
              phone: '0555 987 65 43',
              email: undefined,
              relation: 'baba',
              is_primary: false,
              can_pickup: true,
              is_emergency_contact: true,
              is_legal_representative: false,
              receives_notifications: false,
              // emergency_priority/notes/address/court_* BİLEREK YOK — bu
              // guardian'da hiçbiri dolu değil, anahtar HİÇ EKLENMEZ.
            },
          ],
        },
      },
    });
    expect(result).toBe('child-9');
  });

  // SÖZLEŞME NOTU 1 (task-4-brief, Kabul: "Boş-address anahtar-gönderilmez
  // kuralı testle kilitli") — REGRESYON KİLİDİ: toHaveBeenCalledWith/toEqual
  // `{a: undefined}` ile `{}` arasında AYIRT ETMEZ (Vitest/Jest undefined-
  // toleranslı eşitlik) — bu yüzden yukarıdaki genel exact-match testi TEK
  // BAŞINA "anahtar hiç yok" iddiasını KANITLAMAZ. Burada gerçek nesnenin
  // `Object.keys()`'i doğrudan denetlenir (boş/whitespace notes/
  // emergencyPriority/mahkeme üçlüsü hiçbiri için anahtar YOK).
  //
  // G22 Faz 5 fix turu 1 (Opus incelemesi IMPORTANT 2, kontrolör kararı) —
  // bu test artık YALNIZ YENİ veli satırı (`guardianId` YOK) için geçerli:
  // `address` SÖZLEŞME NOTU 1'DEN AYRILDI, guardianId TAŞIYAN satırlarda
  // boş adres ARTIK `address: null` olarak GÖNDERİLİR (temizleme — aşağıdaki
  // AYRI "guardianId TAŞIYAN satırda boş adres" testi bunu kilitler). Bu
  // fixture guardianId TAŞIMADIĞINDAN address hâlâ omit edilir.
  it('YENİ veli satırı (guardianId yok): boş/whitespace notes/adres/emergencyPriority/mahkeme alanları → payload nesnesinde anahtar HİÇ YOK', async () => {
    mockedInvoke.mockResolvedValue({ data: { childId: 'child-9' }, error: null });

    await upsertChild({
      ...FULL_PAYLOAD,
      guardians: [
        {
          fullName: 'Ayşe Demir',
          phone: '0555 123 45 67',
          email: 'ayse@ornek.com',
          relation: 'anne',
          isPrimary: true,
          canPickup: true,
          isEmergencyContact: false,
          isLegalRepresentative: true,
          receivesNotifications: true,
          // Boş/whitespace-yalnız — HİÇBİRİ anahtar olarak GÖNDERİLMEMELİ
          // (guardianId YOK — yeni kayıt, temizlenecek bir şey yok).
          notes: '   ',
          address: '',
          courtDecisionDate: '',
          courtDecisionNo: '   ',
          courtName: '',
        },
      ],
    });

    const call = mockedInvoke.mock.calls[0][1] as {
      body: { payload: { guardians: Record<string, unknown>[] } };
    };
    const sentGuardian = call.body.payload.guardians[0];
    expect(Object.keys(sentGuardian)).not.toContain('address');
    expect(Object.keys(sentGuardian)).not.toContain('notes');
    expect(Object.keys(sentGuardian)).not.toContain('emergency_priority');
    expect(Object.keys(sentGuardian)).not.toContain('court_decision_date');
    expect(Object.keys(sentGuardian)).not.toContain('court_decision_no');
    expect(Object.keys(sentGuardian)).not.toContain('court_name');
    // is_legal_representative/receives_notifications İSE HER ZAMAN gönderilir
    // (SÖZLEŞME NOTU 1'in kapsamı DIŞINDA — bunlar zod .default()'lu, RPC'nin
    // sayım kapısı için istemcinin GERÇEK bildiği değeri her zaman taşır).
    expect(sentGuardian.is_legal_representative).toBe(true);
    expect(sentGuardian.receives_notifications).toBe(true);
  });

  // Dolu (trim sonrası boş OLMAYAN) address/notes/emergencyPriority/mahkeme
  // üçlüsü → anahtar GÖNDERİLİR (yukarıdaki negatif testin pozitif eşleniği).
  it('dolu address/notes/emergencyPriority/mahkeme alanları → payload nesnesinde anahtar VAR', async () => {
    mockedInvoke.mockResolvedValue({ data: { childId: 'child-9' }, error: null });

    await upsertChild({
      ...FULL_PAYLOAD,
      guardians: [
        {
          fullName: 'Vasi Kişi',
          phone: '0555 111 22 33',
          relation: 'vasi',
          isPrimary: true,
          canPickup: true,
          isEmergencyContact: false,
          isLegalRepresentative: true,
          receivesNotifications: true,
          notes: 'Not metni',
          address: 'Adres metni',
          emergencyPriority: 2,
          courtDecisionDate: '2026-01-15',
          courtDecisionNo: '2026/45',
          courtName: 'Ankara 2. Aile Mahkemesi',
        },
      ],
    });

    const call = mockedInvoke.mock.calls[0][1] as {
      body: { payload: { guardians: Record<string, unknown>[] } };
    };
    const sentGuardian = call.body.payload.guardians[0];
    expect(sentGuardian.address).toBe('Adres metni');
    expect(sentGuardian.notes).toBe('Not metni');
    expect(sentGuardian.emergency_priority).toBe(2);
    expect(sentGuardian.court_decision_date).toBe('2026-01-15');
    expect(sentGuardian.court_decision_no).toBe('2026/45');
    expect(sentGuardian.court_name).toBe('Ankara 2. Aile Mahkemesi');
  });

  // G22 Faz 5 fix turu 1 (Opus incelemesi IMPORTANT 2, kontrolör kararı) —
  // `guardianId` TAŞIYAN (var olan) bir satırda adres BOŞ bırakılıp
  // kaydedilirse `address: null` AÇIKÇA gönderilir (anahtar OMIT EDİLMEZ) —
  // RPC'nin `v_g ? 'address'` anahtar-varlık kontrolü null değeri de
  // "gönderildi, temizle" sayar. Bu, SÖZLEŞME NOTU 1'in genel kuralından
  // (notes/mahkeme üçlüsü hâlâ omit edilir) BİLİNÇLİ bir sapma: `address`
  // olmadan var olan bir kullanıcı adresini ASLA temizleyemezdi.
  it('guardianId TAŞIYAN satırda boş adres → address: null AÇIKÇA gönderilir (temizleme)', async () => {
    mockedInvoke.mockResolvedValue({ data: { childId: 'child-9' }, error: null });

    await upsertChild({
      ...FULL_PAYLOAD,
      guardians: [
        {
          guardianId: 'g-1',
          fullName: 'Ayşe Demir',
          phone: '0555 123 45 67',
          email: 'ayse@ornek.com',
          relation: 'anne',
          isPrimary: true,
          canPickup: true,
          isEmergencyContact: false,
          isLegalRepresentative: true,
          receivesNotifications: true,
          // notes YİNE omit edilir (SÖZLEŞME NOTU 1 bu alan için AYNEN) —
          // yalnız address'in DAVRANIŞI FARKLI olduğunu netleştirmek için
          // notes de boş bırakıldı.
          notes: '',
          address: '   ',
        },
      ],
    });

    const call = mockedInvoke.mock.calls[0][1] as {
      body: { payload: { guardians: Record<string, unknown>[] } };
    };
    const sentGuardian = call.body.payload.guardians[0];
    expect(Object.keys(sentGuardian)).toContain('address');
    expect(sentGuardian.address).toBeNull();
    expect(Object.keys(sentGuardian)).not.toContain('notes');
  });

  it('güncelleme modu (childId VAR) → child_id dolu gider', async () => {
    mockedInvoke.mockResolvedValue({ data: { childId: 'child-1' }, error: null });

    await upsertChild({ ...FULL_PAYLOAD, childId: 'child-1' });

    const call = mockedInvoke.mock.calls[0][1] as { body: { payload: { child_id: string | null } } };
    expect(call.body.payload.child_id).toBe('child-1');
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'gecersiz_girdi' }) });

    await expect(upsertChild(FULL_PAYLOAD)).rejects.toThrow('gecersiz_girdi');
  });
});

describe('setChildPhoto', () => {
  it('photoUrl string ile set-photo çağrısı', async () => {
    mockedInvoke.mockResolvedValue({ data: { ok: true }, error: null });

    await setChildPhoto('child-1', 'org-1/child-1/foto.png');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-child', {
      body: { action: 'set-photo', childId: 'child-1', photoUrl: 'org-1/child-1/foto.png' },
    });
  });

  it('photoUrl null ile fotoğraf kaldırma', async () => {
    mockedInvoke.mockResolvedValue({ data: { ok: true }, error: null });

    await setChildPhoto('child-1', null);

    expect(mockedInvoke).toHaveBeenCalledWith('manage-child', {
      body: { action: 'set-photo', childId: 'child-1', photoUrl: null },
    });
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'kvkk_onayi_yok' }) });

    await expect(setChildPhoto('child-1', 'x')).rejects.toThrow('kvkk_onayi_yok');
  });
});

describe('deleteChild', () => {
  it('delete aksiyonu childId ile çağrılır', async () => {
    mockedInvoke.mockResolvedValue({ data: { ok: true }, error: null });

    await deleteChild('child-1');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-child', {
      body: { action: 'delete', childId: 'child-1' },
    });
  });

  it('EF hatasında edgeErrorCode kodu Error olarak fırlatılır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'yetkisiz' }) });

    await expect(deleteChild('child-1')).rejects.toThrow('yetkisiz');
  });
});

function dosya(opts: { type?: string; size?: number; name?: string } = {}): File {
  const { type = 'image/png', size = 1024, name = 'foto.png' } = opts;
  return new File([new Uint8Array(size)], name, { type });
}

describe('CHILD_PHOTO_MAX_BYTES / CHILD_PHOTO_TYPES', () => {
  it('2 MB sınırı ve izinli 3 tip (logo kalıbıyla aynı)', () => {
    expect(CHILD_PHOTO_MAX_BYTES).toBe(2 * 1024 * 1024);
    expect(CHILD_PHOTO_TYPES).toEqual(['image/png', 'image/jpeg', 'image/webp']);
  });
});

describe('uploadChildPhoto', () => {
  it('izinsiz tip → Error(gecersiz_tip), storage/EF ÇAĞRILMAZ', async () => {
    const file = dosya({ type: 'image/gif', name: 'foto.gif' });

    await expect(uploadChildPhoto('org-1', 'child-1', file)).rejects.toThrow('gecersiz_tip');

    expect(mockedStorageFrom).not.toHaveBeenCalled();
    expect(mockedInvoke).not.toHaveBeenCalled();
  });

  it('2 MB üstü boyut → Error(boyut_asimi), storage/EF ÇAĞRILMAZ', async () => {
    const file = dosya({ size: CHILD_PHOTO_MAX_BYTES + 1 });

    await expect(uploadChildPhoto('org-1', 'child-1', file)).rejects.toThrow('boyut_asimi');

    expect(mockedStorageFrom).not.toHaveBeenCalled();
    expect(mockedInvoke).not.toHaveBeenCalled();
  });

  it('geçerli dosya → child-photos private bucket yoluna upload, PATH döner (public URL DEĞİL), sonra setChildPhoto (EF) çağrılır', async () => {
    const file = dosya({ type: 'image/png', name: 'foto.png' });
    const upload = vi.fn().mockResolvedValue({ data: { path: 'org-1/child-1/foto.png' }, error: null });
    mockedStorageFrom.mockReturnValue({ upload } as unknown as ReturnType<typeof supabase.storage.from>);
    mockedInvoke.mockResolvedValue({ data: { ok: true }, error: null });

    const result = await uploadChildPhoto('org-1', 'child-1', file);

    expect(mockedStorageFrom).toHaveBeenCalledWith('child-photos');
    expect(upload).toHaveBeenCalledWith('org-1/child-1/foto.png', file, { upsert: true });
    expect(mockedInvoke).toHaveBeenCalledWith('manage-child', {
      body: { action: 'set-photo', childId: 'child-1', photoUrl: 'org-1/child-1/foto.png' },
    });
    expect(result).toBe('org-1/child-1/foto.png');
  });

  it('jpeg dosyası .jpg uzantısıyla yollanır', async () => {
    const file = dosya({ type: 'image/jpeg', name: 'x.jpeg' });
    const upload = vi.fn().mockResolvedValue({ data: { path: 'org-1/child-1/foto.jpg' }, error: null });
    mockedStorageFrom.mockReturnValue({ upload } as unknown as ReturnType<typeof supabase.storage.from>);
    mockedInvoke.mockResolvedValue({ data: { ok: true }, error: null });

    await uploadChildPhoto('org-1', 'child-1', file);

    expect(upload).toHaveBeenCalledWith('org-1/child-1/foto.jpg', file, { upsert: true });
  });

  it('storage upload hatasında Error(error.message) fırlatır, setChildPhoto (EF) ÇAĞRILMAZ', async () => {
    const file = dosya();
    const upload = vi.fn().mockResolvedValue({ data: null, error: { message: 'depolama dolu' } });
    mockedStorageFrom.mockReturnValue({ upload } as unknown as ReturnType<typeof supabase.storage.from>);

    await expect(uploadChildPhoto('org-1', 'child-1', file)).rejects.toThrow('depolama dolu');
    expect(mockedInvoke).not.toHaveBeenCalled();
  });
});

describe('getChildPhotoUrl', () => {
  it('başarılı → createSignedUrl(path, 3600) ile signedUrl döner', async () => {
    const createSignedUrl = vi.fn().mockResolvedValue({ data: { signedUrl: 'https://x.test/signed' }, error: null });
    mockedStorageFrom.mockReturnValue({ createSignedUrl } as unknown as ReturnType<typeof supabase.storage.from>);

    const result = await getChildPhotoUrl('org-1/child-1/foto.png');

    expect(mockedStorageFrom).toHaveBeenCalledWith('child-photos');
    expect(createSignedUrl).toHaveBeenCalledWith('org-1/child-1/foto.png', 3600);
    expect(result).toBe('https://x.test/signed');
  });

  it('hata durumunda null döner (throw ETMEZ)', async () => {
    const createSignedUrl = vi.fn().mockResolvedValue({ data: null, error: { message: 'bulunamadi' } });
    mockedStorageFrom.mockReturnValue({ createSignedUrl } as unknown as ReturnType<typeof supabase.storage.from>);

    const result = await getChildPhotoUrl('org-1/child-1/foto.png');

    expect(result).toBeNull();
  });
});

describe('childAge', () => {
  it('doğum günü bugünse yaş tam yıl farkı', () => {
    expect(childAge('2022-07-29', new Date(2026, 6, 29))).toBe(4);
  });

  it('doğum günü bu yıl henüz gelmediyse bir eksik sayılır', () => {
    expect(childAge('2022-08-15', new Date(2026, 6, 29))).toBe(3);
  });

  it('doğum günü bu yıl geçtiyse tam fark', () => {
    expect(childAge('2022-01-15', new Date(2026, 6, 29))).toBe(4);
  });

  it('today verilmezse gerçek bugünü kullanır (çağrılabilir olması yeterli)', () => {
    expect(typeof childAge('2020-01-01')).toBe('number');
  });
});

describe('mapChildError', () => {
  it('kvkk_onayi_yok → KVKK metniyle AYNI', () => {
    expect(mapChildError(new Error('kvkk_onayi_yok'))).toBe(CHILDREN_METIN.foto.kvkkMetni);
  });

  it('bilinmeyen kod / Error olmayan değer → genel hata mesajı', () => {
    expect(mapChildError(new Error('bilinmeyen'))).toBe(CHILDREN_METIN.hata.genel);
    expect(mapChildError('string hata')).toBe(CHILDREN_METIN.hata.genel);
  });
});

describe('CHILD_STATUS_TONE', () => {
  it('4 durum → Badge tone eşlemesi (§Global Constraints AYNEN)', () => {
    expect(CHILD_STATUS_TONE).toEqual({
      active: 'success',
      on_leave: 'warning',
      graduated: 'info',
      left: 'neutral',
    });
  });
});
