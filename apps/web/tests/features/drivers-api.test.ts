// apps/web/tests/features/drivers-api.test.ts
// G21 Faz 4 — features/drivers/api.ts birim testleri. Kalıp: absence-api.
// test.ts (queryKey + supabase mock), attendance-api.test.ts (`rpc: vi.fn()`
// mock kalıbı).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn(), rpc: vi.fn(), functions: { invoke: vi.fn() }, storage: { from: vi.fn() } },
}));

import { supabase } from '../../src/lib/supabase';
import {
  driverKeys,
  belgeDurumu,
  biryilSonrasi,
  soforBelgeOzeti,
  yasUyarisi,
  ozetSayilari,
  saveDriver,
  fetchDrivers,
  fetchDriverDocuments,
  fetchDriverAssignments,
  type DriverRow,
} from '../../src/features/drivers/api';
import type { SoforInput } from '@shared/drivers';

const mockedRpc = vi.mocked(supabase.rpc);
const mockedFrom = vi.mocked(supabase.from);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('driverKeys.list — G20 Faz 5A koşullu atlama', () => {
  it('kampus verilmeyince kısa (önek) anahtar döner', () => {
    expect(driverKeys.list('org-1')).toEqual(['org', 'org-1', 'drivers', 'list']);
  });

  it('kampus verilince anahtarın SON parçası olur', () => {
    expect(driverKeys.list('org-1', 'loc-2')).toEqual(['org', 'org-1', 'drivers', 'list', 'loc-2']);
  });
});

// G21 Faz 5-B düzeltme turu (Opus KARAR 2) — sofor-detay-dialog.tsx/atama-
// dialog.tsx'in başlangıçta kendi dosyalarında doğrudan `supabase` ile
// kurduğu iki sorgu artık TEK KAYNAK olarak burada yaşıyor. absence-api.
// test.ts'teki AYNI kendi-kendine-dönen (self-returning) builder kalıbı —
// zincirin her halkası (`select`/`eq`/`is`) builder'ın KENDİSİNİ döner,
// `then` çağrıldığında yapılandırılmış {data,error} ile çözülür.
describe('driverKeys.belgeler/atamalar — G21 Faz 5-B düzeltme turu', () => {
  it('belgeler: org+driver id ile anahtar üretir', () => {
    expect(driverKeys.belgeler('org-1', 'driver-1')).toEqual(['org', 'org-1', 'drivers', 'belgeler', 'driver-1']);
  });

  it('atamalar: org+driver id ile anahtar üretir', () => {
    expect(driverKeys.atamalar('org-1', 'driver-1')).toEqual(['org', 'org-1', 'drivers', 'atamalar', 'driver-1']);
  });
});

describe('fetchDriverDocuments — G21 Faz 5-B düzeltme turu (Opus KARAR 2)', () => {
  function makeSelfReturningBuilder(result: { data: unknown; error: unknown }) {
    const builder: Record<string, unknown> = {};
    builder.select = vi.fn(() => builder);
    builder.eq = vi.fn(() => builder);
    builder.then = (resolve: (v: unknown) => void) => resolve(result);
    return builder;
  }

  it("driver_documents satırlarını camelCase DriverDocumentRow'a eşler (doc_type→docType, is_submitted→isSubmitted, file_path→filePath)", async () => {
    const builder = makeSelfReturningBuilder({
      data: [{ doc_type: 'ehliyet', is_submitted: true, file_path: 'org-1/drivers/d1/ehliyet/x.pdf' }],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchDriverDocuments('org-1', 'driver-1');

    expect(mockedFrom).toHaveBeenCalledWith('driver_documents');
    expect(rows).toEqual([{ docType: 'ehliyet', isSubmitted: true, filePath: 'org-1/drivers/d1/ehliyet/x.pdf' }]);
  });

  it('hata dönerse Error(error.message) fırlatır', async () => {
    const builder = makeSelfReturningBuilder({ data: null, error: { message: 'gecersiz_girdi' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    await expect(fetchDriverDocuments('org-1', 'driver-1')).rejects.toThrow('gecersiz_girdi');
  });
});

describe('fetchDriverAssignments — G21 Faz 5-B düzeltme turu (Opus KARAR 2)', () => {
  // G21 Devir kapanışı A — `fetchDriverAssignments` artık `.order('assigned_at',
  // …)` çağırıyor (`.is('unassigned_at', null)` süzgeci kaldırıldı); builder'a
  // `order` eklenmezse `TypeError: …order is not a function` fırlar (KAPSAM
  // dışı ama api.ts'teki değişikliğin ZORUNLU yan etkisi — 42_route_counts.
  // sql'deki has_function imza düzeltmesiyle AYNI gerekçe).
  function makeSelfReturningBuilder(result: { data: unknown; error: unknown }) {
    const builder: Record<string, unknown> = {};
    builder.select = vi.fn(() => builder);
    builder.eq = vi.fn(() => builder);
    builder.is = vi.fn(() => builder);
    builder.order = vi.fn(() => builder);
    builder.then = (resolve: (v: unknown) => void) => resolve(result);
    return builder;
  }

  it("driver_route_assignments + service_routes(name) JOIN satırlarını camelCase DriverAssignmentRow'a eşler", async () => {
    const builder = makeSelfReturningBuilder({
      data: [
        {
          id: 'assign-1',
          route_id: 'route-1',
          role: 'asil',
          assigned_at: '2026-08-01T10:00:00+00:00',
          unassigned_at: null,
          service_routes: { name: 'Sabah Servisi' },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchDriverAssignments('org-1', 'driver-1');

    expect(mockedFrom).toHaveBeenCalledWith('driver_route_assignments');
    expect(rows).toEqual([
      {
        id: 'assign-1',
        routeId: 'route-1',
        routeName: 'Sabah Servisi',
        role: 'asil',
        assignedAt: '2026-08-01T10:00:00+00:00',
        unassignedAt: null,
      },
    ]);
  });

  it('service_routes null İKEN routeName boş metne düşer (ham null SIZDIRILMAZ)', async () => {
    const builder = makeSelfReturningBuilder({
      data: [
        {
          id: 'assign-2',
          route_id: 'route-2',
          role: 'yedek',
          assigned_at: '2026-07-01T10:00:00+00:00',
          unassigned_at: '2026-07-15T09:00:00+00:00',
          service_routes: null,
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchDriverAssignments('org-1', 'driver-1');

    expect(rows).toEqual([
      {
        id: 'assign-2',
        routeId: 'route-2',
        routeName: '',
        role: 'yedek',
        assignedAt: '2026-07-01T10:00:00+00:00',
        unassignedAt: '2026-07-15T09:00:00+00:00',
      },
    ]);
  });

  it('hata dönerse Error(error.message) fırlatır', async () => {
    const builder = makeSelfReturningBuilder({ data: null, error: { message: 'gecersiz_girdi' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    await expect(fetchDriverAssignments('org-1', 'driver-1')).rejects.toThrow('gecersiz_girdi');
  });
});

const BUGUN = '2026-08-13';

describe('belgeDurumu — eşikler', () => {
  it("kalan -1 gün (dün) → 'suresi_dolmus'", () => {
    expect(belgeDurumu('2026-08-12', BUGUN)).toBe('suresi_dolmus');
  });

  it("kalan 0 gün (bugün) → 'yaklasiyor'", () => {
    expect(belgeDurumu('2026-08-13', BUGUN)).toBe('yaklasiyor');
  });

  it("kalan 30 gün (sınır) → 'yaklasiyor'", () => {
    expect(belgeDurumu('2026-09-12', BUGUN)).toBe('yaklasiyor');
  });

  it("kalan 31 gün → 'gecerli'", () => {
    expect(belgeDurumu('2026-09-13', BUGUN)).toBe('gecerli');
  });

  it('tarih null → null', () => {
    expect(belgeDurumu(null, BUGUN)).toBe(null);
  });
});

// G21 Devir kapanışı C — BEŞ alana genişledi (healthReportDate/
// criminalRecordDate eklendi); varsayılan null (dokunulmayan testler eski
// davranışı AYNEN korur — yalnız tip artık beş anahtar istiyor).
function belgeAlanlari(
  overrides: Partial<
    Pick<DriverRow, 'licenseExpiresAt' | 'srcExpiresAt' | 'psychoExpiresAt' | 'healthReportDate' | 'criminalRecordDate'>
  > = {},
): Pick<DriverRow, 'licenseExpiresAt' | 'srcExpiresAt' | 'psychoExpiresAt' | 'healthReportDate' | 'criminalRecordDate'> {
  return {
    licenseExpiresAt: null,
    srcExpiresAt: null,
    psychoExpiresAt: null,
    healthReportDate: null,
    criminalRecordDate: null,
    ...overrides,
  };
}

describe('soforBelgeOzeti — en-kötü öncelik', () => {
  it("biri dolmuş + biri yaklaşan → 'suresi_dolmus'", () => {
    const durum = soforBelgeOzeti(
      belgeAlanlari({ licenseExpiresAt: '2026-08-12', srcExpiresAt: '2026-08-20' }),
      BUGUN,
    );
    expect(durum).toBe('suresi_dolmus');
  });

  it("biri yaklaşan + ikisi geçerli → 'yaklasiyor'", () => {
    const durum = soforBelgeOzeti(
      belgeAlanlari({ licenseExpiresAt: '2026-08-20', srcExpiresAt: '2026-12-01', psychoExpiresAt: '2026-12-01' }),
      BUGUN,
    );
    expect(durum).toBe('yaklasiyor');
  });

  it("üçü de geçerli → 'gecerli'", () => {
    const durum = soforBelgeOzeti(
      belgeAlanlari({ licenseExpiresAt: '2026-12-01', srcExpiresAt: '2026-12-01', psychoExpiresAt: '2026-12-01' }),
      BUGUN,
    );
    expect(durum).toBe('gecerli');
  });

  it("beşi de null → 'gecerli'", () => {
    expect(soforBelgeOzeti(belgeAlanlari(), BUGUN)).toBe('gecerli');
  });

  // G21 Devir kapanışı C — mevzuat kapsamı: sağlık raporu/adli sicil VERİLİŞ
  // tarihinden `biryilSonrasi()`yle türetilir, ham veriliş tarihi ASLA
  // doğrudan belgeDurumu'ya verilmez.
  it("yalnız healthReportDate 13 ay önce verilmiş → 'suresi_dolmus' (mevzuat: yıllık sağlık raporu)", () => {
    const durum = soforBelgeOzeti(belgeAlanlari({ healthReportDate: '2025-07-13' }), BUGUN);
    expect(durum).toBe('suresi_dolmus');
  });

  it("yalnız criminalRecordDate 11 ay 10 gün önce verilmiş (kalan ≤30) → 'yaklasiyor' (okul politikası)", () => {
    const durum = soforBelgeOzeti(belgeAlanlari({ criminalRecordDate: '2025-09-03' }), BUGUN);
    expect(durum).toBe('yaklasiyor');
  });

  it("healthReportDate + criminalRecordDate ikisi de 2 ay önce, diğer üçü uzak → 'gecerli'", () => {
    const durum = soforBelgeOzeti(
      belgeAlanlari({
        licenseExpiresAt: '2027-12-01',
        srcExpiresAt: '2027-12-01',
        psychoExpiresAt: '2027-12-01',
        healthReportDate: '2026-06-13',
        criminalRecordDate: '2026-06-13',
      }),
      BUGUN,
    );
    expect(durum).toBe('gecerli');
  });
});

describe('biryilSonrasi — veriliş tarihinden +1 yıl (29 Şubat kelepçesi)', () => {
  it('normal gün: 2026-03-15 → 2027-03-15', () => {
    expect(biryilSonrasi('2026-03-15')).toBe('2027-03-15');
  });

  it('29 Şubat (artık yıl) → 28 Şubat (artık olmayan yıla kelepçelenir): 2024-02-29 → 2025-02-28', () => {
    expect(biryilSonrasi('2024-02-29')).toBe('2025-02-28');
  });

  it('ay sonu: 2025-01-31 → 2026-01-31', () => {
    expect(biryilSonrasi('2025-01-31')).toBe('2026-01-31');
  });

  it('yıl sınırı: 2025-12-31 → 2026-12-31', () => {
    expect(biryilSonrasi('2025-12-31')).toBe('2026-12-31');
  });
});

describe('yasUyarisi — mevzuat 26-66 aralığı (ENGEL DEĞİL, UYARI)', () => {
  it('25 yıl 364 gün (26. doğum gününden 1 gün önce) → "genc"', () => {
    expect(yasUyarisi('2000-08-14', BUGUN)).toBe('genc');
  });

  it('tam 26. doğum günü → null (sınır, uyarı YOK)', () => {
    expect(yasUyarisi('2000-08-13', BUGUN)).toBe(null);
  });

  it('65 yıl 364 gün (66. doğum gününden 1 gün önce) → null (sınır, uyarı YOK)', () => {
    expect(yasUyarisi('1960-08-14', BUGUN)).toBe(null);
  });

  it('tam 66. doğum günü → "yasli"', () => {
    expect(yasUyarisi('1960-08-13', BUGUN)).toBe('yasli');
  });

  it('birthDate null → null', () => {
    expect(yasUyarisi(null, BUGUN)).toBe(null);
  });
});

function makeDriverRow(overrides: Partial<DriverRow> = {}): DriverRow {
  return {
    id: 'driver-1',
    locationId: 'loc-1',
    staffId: null,
    name: 'Test Şoför',
    nationalIdMasked: null,
    birthDate: null,
    phone: null,
    address: null,
    photoPath: null,
    licenseClass: null,
    licenseNo: null,
    licenseExpiresAt: null,
    srcNo: null,
    srcExpiresAt: null,
    psychoExpiresAt: null,
    healthReportDate: null,
    criminalRecordDate: null,
    company: null,
    contractStart: null,
    contractEnd: null,
    status: 'active',
    notes: null,
    routeNames: [],
    submittedDocTypes: [],
    ...overrides,
  };
}

describe('ozetSayilari', () => {
  it('karışık satır listesinde iki sayaç doğru', () => {
    const rows: DriverRow[] = [
      makeDriverRow({ id: 'd1', licenseExpiresAt: '2026-08-12' }), // suresi_dolmus
      makeDriverRow({ id: 'd2', srcExpiresAt: '2026-08-20' }), // yaklasiyor
      makeDriverRow({ id: 'd3', psychoExpiresAt: '2026-12-01' }), // gecerli
      makeDriverRow({ id: 'd4' }), // gecerli (üçü de null)
    ];
    expect(ozetSayilari(rows, BUGUN)).toEqual({ suresiDolmus: 1, yaklasan: 1 });
  });

  // G21 Devir kapanışı C — genişlemenin KANITI: `ozetSayilari` elle
  // DOKUNULMADI (soforBelgeOzeti'yi çağırdığı için otomatik kapsıyor); yalnız
  // sağlık raporu dolmuş bir satır bile suresiDolmus sayacına girer.
  it('yalnız sağlık raporu 13 ay önce verilmiş bir satır suresiDolmus sayacına girer (genişlemenin kanıtı)', () => {
    const rows: DriverRow[] = [makeDriverRow({ id: 'd1', healthReportDate: '2025-07-13' })];
    expect(ozetSayilari(rows, BUGUN)).toEqual({ suresiDolmus: 1, yaklasan: 0 });
  });
});

const TAM_INPUT: SoforInput = {
  name: 'Ahmet Yılmaz',
  nationalId: '',
  phone: '',
  address: '',
  licenseClass: '',
  licenseNo: '',
  srcNo: '',
  company: '',
  notes: '',
  birthDate: '',
  licenseExpiresAt: '',
  srcExpiresAt: '',
  psychoExpiresAt: '',
  healthReportDate: '',
  criminalRecordDate: '',
  contractStart: '',
  contractEnd: '',
  status: 'active',
  staffId: '',
  locationId: '',
};

describe('saveDriver — PUT sözleşmesi regresyon kilidi (G21 Faz 5-B EK: on dokuz zorunlu + koşullu nationalId)', () => {
  it('nationalId ("" — dokunuldu) İKEN p_data ON DOKUZ ZORUNLU alan + nationalId (yirmi anahtar) taşır; boş metinler null, status gerçek değer', async () => {
    mockedRpc.mockResolvedValue({ data: 'driver-1', error: null } as never);

    // TAM_INPUT.nationalId === '' (undefined DEĞİL) — kullanıcı "TC'yi
    // değiştir"e basıp alanı boş bıraktığı senaryoyu temsil eder; anahtar
    // HER ZAMAN gönderilir (boş → null, açık temizleme yolu).
    await saveDriver('org-1', null, TAM_INPUT);

    expect(mockedRpc).toHaveBeenCalledWith('save_driver', {
      p_org: 'org-1',
      p_driver: null,
      p_data: expect.any(Object),
    });

    const call = mockedRpc.mock.calls[0];
    const payload = (call[1] as { p_data: Record<string, unknown> }).p_data;

    expect(Object.keys(payload).sort()).toEqual(
      [
        'name',
        'nationalId',
        'birthDate',
        'phone',
        'address',
        'licenseClass',
        'licenseNo',
        'licenseExpiresAt',
        'srcNo',
        'srcExpiresAt',
        'psychoExpiresAt',
        'healthReportDate',
        'criminalRecordDate',
        'company',
        'contractStart',
        'contractEnd',
        'status',
        'notes',
        'staffId',
        'locationId',
      ].sort(),
    );

    expect(payload.name).toBe('Ahmet Yılmaz');
    expect(payload.nationalId).toBeNull();
    expect(payload.phone).toBeNull();
    expect(payload.address).toBeNull();
    expect(payload.licenseClass).toBeNull();
    expect(payload.licenseNo).toBeNull();
    expect(payload.licenseExpiresAt).toBeNull();
    expect(payload.srcNo).toBeNull();
    expect(payload.srcExpiresAt).toBeNull();
    expect(payload.psychoExpiresAt).toBeNull();
    expect(payload.healthReportDate).toBeNull();
    expect(payload.criminalRecordDate).toBeNull();
    expect(payload.company).toBeNull();
    expect(payload.contractStart).toBeNull();
    expect(payload.contractEnd).toBeNull();
    expect(payload.notes).toBeNull();
    expect(payload.staffId).toBeNull();
    expect(payload.locationId).toBeNull();
    expect(payload.status).toBe('active');
  });

  // G21 Faz 5-B EK (Opus TC KORUMA KARARI) — anahtar-yokluğu semantiği:
  // nationalId `undefined` İKEN (sofor-form-dialog.tsx'te kullanıcı "TC'yi
  // değiştir"e hiç basmadıysa) p_data'da bu anahtar HİÇ OLMAMALI — save_driver
  // mevcut TC'yi bu sayede korur.
  it('nationalId undefined İKEN p_data anahtarı OMIT edilir (on dokuz anahtar kalır, nationalId YOK)', async () => {
    mockedRpc.mockResolvedValue({ data: 'driver-1', error: null } as never);

    await saveDriver('org-1', 'driver-1', { ...TAM_INPUT, nationalId: undefined });

    const call = mockedRpc.mock.calls[0];
    const payload = (call[1] as { p_data: Record<string, unknown> }).p_data;

    expect(Object.keys(payload).sort()).toEqual(
      [
        'name',
        'birthDate',
        'phone',
        'address',
        'licenseClass',
        'licenseNo',
        'licenseExpiresAt',
        'srcNo',
        'srcExpiresAt',
        'psychoExpiresAt',
        'healthReportDate',
        'criminalRecordDate',
        'company',
        'contractStart',
        'contractEnd',
        'status',
        'notes',
        'staffId',
        'locationId',
      ].sort(),
    );
    expect('nationalId' in payload).toBe(false);
  });

  it('hata dönerse Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_girdi' } } as never);
    await expect(saveDriver('org-1', null, TAM_INPUT)).rejects.toThrow('gecersiz_girdi');
  });
});

describe('fetchDrivers', () => {
  const RAW_ROW = {
    id: 'driver-1',
    location_id: 'loc-1',
    staff_id: null,
    name: 'Ahmet Yılmaz',
    national_id_masked: '123*****01',
    birth_date: null,
    phone: '05551234567',
    address: null,
    photo_path: null,
    license_class: null,
    license_no: null,
    license_expires_at: null,
    src_no: null,
    src_expires_at: null,
    psycho_expires_at: null,
    health_report_date: null,
    criminal_record_date: null,
    company: null,
    contract_start: null,
    contract_end: null,
    status: 'active',
    notes: null,
    route_names: ['Sabah Hattı'],
    submitted_doc_types: ['ehliyet'],
  };

  it('locationId verilmeyince p_location: null gönderilir', async () => {
    mockedRpc.mockResolvedValue({ data: [], error: null } as never);
    await fetchDrivers('org-1');
    expect(mockedRpc).toHaveBeenCalledWith('get_drivers', { p_org: 'org-1', p_location: null });
  });

  it('locationId verilince p_location değeri geçer', async () => {
    mockedRpc.mockResolvedValue({ data: [], error: null } as never);
    await fetchDrivers('org-1', 'loc-1');
    expect(mockedRpc).toHaveBeenCalledWith('get_drivers', { p_org: 'org-1', p_location: 'loc-1' });
  });

  it('snake_case satır camelCase’e eşlenir (national_id_masked → nationalIdMasked, route_names → routeNames)', async () => {
    mockedRpc.mockResolvedValue({ data: [RAW_ROW], error: null } as never);

    const result = await fetchDrivers('org-1');

    expect(result).toEqual([
      {
        id: 'driver-1',
        locationId: 'loc-1',
        staffId: null,
        name: 'Ahmet Yılmaz',
        nationalIdMasked: '123*****01',
        birthDate: null,
        phone: '05551234567',
        address: null,
        photoPath: null,
        licenseClass: null,
        licenseNo: null,
        licenseExpiresAt: null,
        srcNo: null,
        srcExpiresAt: null,
        psychoExpiresAt: null,
        healthReportDate: null,
        criminalRecordDate: null,
        company: null,
        contractStart: null,
        contractEnd: null,
        status: 'active',
        notes: null,
        routeNames: ['Sabah Hattı'],
        submittedDocTypes: ['ehliyet'],
      },
    ]);
  });

  it('hata dönerse Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'boom' } } as never);
    await expect(fetchDrivers('org-1')).rejects.toThrow('boom');
  });
});
