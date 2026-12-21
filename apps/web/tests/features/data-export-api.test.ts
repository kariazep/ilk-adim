// apps/web/tests/features/data-export-api.test.ts — G69 Dalga B Görev 1
// (Sonnet-A; görev kartı adım (e)). Kalıp: guardians-api.test.ts (module-
// yüzeyi `vi.mock('../../src/lib/supabase', …)` + kendini döndüren typed
// builder) + `okuTablo` dilimlemesi için `mockedFrom.mockReturnValueOnce`
// ZİNCİRİ (her `for(;;)` turu YENİ bir `.from()` çağrısı, guardians-api.
// test.ts'in tekil-builder kalıbından FARKLI bir ihtiyaç).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { rpc: vi.fn(), from: vi.fn() },
}));

vi.mock('../../src/features/health/api', () => ({
  fetchHealthProfiles: vi.fn(),
  // Y4-1 — çocuk veri paketinin rıza kapılı sağlık yolu.
  fetchHealthSummary: vi.fn(),
  fetchHealthProfile: vi.fn(),
  EMPTY_HEALTH_PROFILE: {
    bloodType: null,
    allergies: null,
    allergyNotes: null,
    illnesses: null,
    dietNotes: null,
    medicationNotes: null,
    emergencyNotes: null,
    specialCondition: null,
  },
}));

import { supabase } from '../../src/lib/supabase';
import { fetchHealthProfiles, fetchHealthSummary, fetchHealthProfile } from '../../src/features/health/api';
import type { HealthProfileListRow } from '../../src/features/health/api';
import {
  logOrganizationExport,
  fetchOrganizationPii,
  logStaffExport,
  logCocukExport,
  okuCocukVerisi,
  okuTablo,
  okuSaglikRoster,
  okuPersonelVerisi,
  duzlestir,
  mapDataExportError,
} from '../../src/features/data-export/api';
import { DATA_EXPORT_METIN, sutunBaslik } from '../../src/features/data-export/messages';
import { PAKETLER } from '../../src/features/data-export/paketler';

const mockedRpc = vi.mocked(supabase.rpc);
const mockedFrom = vi.mocked(supabase.from);
const mockedFetchHealthProfiles = vi.mocked(fetchHealthProfiles);

// Kendini döndüren query builder — guardians-api.test.ts:makeBuilder İLE AYNI
// ilke (her chain adımı builder'ın kendisini döner) + `range`/`abortSignal`
// EKLENDİ (okuTablo'nun kullandığı) + builder'ın KENDİSİ thenable (attendance-
// alerts-api.test.ts:makeCountBuilder İLE AYNI "kendisi thenable" kalıbı —
// okuTablo/okuPersonelVerisi'nin bazı sorguları `.limit()`/`.maybeSingle()`
// ÇAĞIRMADAN doğrudan await edilir).
function makeBuilder(sonuc: { data: unknown; error: unknown }) {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    // G69 Dalga D-1 (F-3) — `okuTablo`nun KOŞULLU `.is(silinmisSutunu, null)`
    // filtresi için eklendi.
    is: vi.fn(),
    // Y4-1 — `okuTablo`nun KOŞULLU `.or(veya)` süzgeci için eklendi.
    or: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
    abortSignal: vi.fn(),
    maybeSingle: vi.fn().mockResolvedValue(sonuc),
    then: (resolve: (v: typeof sonuc) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(sonuc).then(resolve, reject),
  };
  builder.select.mockReturnValue(builder);
  builder.eq.mockReturnValue(builder);
  builder.is.mockReturnValue(builder);
  builder.or.mockReturnValue(builder);
  builder.order.mockReturnValue(builder);
  builder.range.mockReturnValue(builder);
  builder.abortSignal.mockReturnValue(builder);
  return builder;
}

beforeEach(() => {
  vi.resetAllMocks();
});

// ════════════════════════════════════════════════════════════════════
// RPC sarmalayıcıları
// ════════════════════════════════════════════════════════════════════

describe('logOrganizationExport', () => {
  it('jsonb tek parametre p ile çağırır: organization_id/paketler/hassas{tckn,saglik}', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await logOrganizationExport({
      organizationId: 'org-1',
      paketler: ['ogrenciler', 'veliler'],
      hassas: { tckn: true, saglik: false },
    });

    expect(mockedRpc).toHaveBeenCalledWith('log_organization_export', {
      p: {
        organization_id: 'org-1',
        paketler: ['ogrenciler', 'veliler'],
        hassas: { tckn: true, saglik: false },
      },
    });
  });

  it('RPC hata dönerse Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(
      logOrganizationExport({ organizationId: 'org-1', paketler: ['ogrenciler'], hassas: { tckn: false, saglik: false } }),
    ).rejects.toThrow('yetkisiz');
  });
});

describe('fetchOrganizationPii', () => {
  // Rev. 3: dönüş İKİ anahtar taşır (guardians/drivers); `children` YOK ve
  // (Y3-3: ön kayıt silindi) üçüncü anahtar da yok — fazladan bir anahtar
  // (RPC ihmalen taşırsa) mevcut daraltma kalıbıyla SÜZÜLÜR.
  it('p={organization_id} ile çağırır; dönüş {guardians,drivers} — children ANAHTARI YOK', async () => {
    const rpcSonuc = {
      guardians: [{ id: 'g1', national_id: '11111111110' }],
      drivers: [{ id: 'd1', national_id: null }],
      children: [{ id: 'sizinti' }], // RPC bunu ASLA döndürmez, ama kod ihmalen taşırsa test yakalasın
    };
    mockedRpc.mockResolvedValue({ data: rpcSonuc, error: null } as never);

    const sonuc = await fetchOrganizationPii('org-1');

    expect(mockedRpc).toHaveBeenCalledWith('export_organization_pii', { p: { organization_id: 'org-1' } });
    expect(sonuc).toEqual({ guardians: rpcSonuc.guardians, drivers: rpcSonuc.drivers });
    expect(sonuc).not.toHaveProperty('children');
  });

  it('RPC hata dönerse Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);
    await expect(fetchOrganizationPii('org-1')).rejects.toThrow('yetkisiz');
  });
});

describe('logStaffExport', () => {
  it('p={organization_id,staff_id} ile çağırır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await logStaffExport({ organizationId: 'org-1', staffId: 'staff-1' });

    expect(mockedRpc).toHaveBeenCalledWith('log_staff_export', {
      p: { organization_id: 'org-1', staff_id: 'staff-1' },
    });
  });

  it('RPC hata dönerse Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'bulunamadi' } } as never);
    await expect(logStaffExport({ organizationId: 'org-1', staffId: 'staff-1' })).rejects.toThrow('bulunamadi');
  });
});

// Y4-1 — çocuk veri paketi.
describe('logCocukExport', () => {
  it('log_data_export RPC’sini p_organization_id + p_child_id ile çağırır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await logCocukExport({ organizationId: 'org-1', childId: 'child-1' });

    expect(mockedRpc).toHaveBeenCalledWith('log_data_export', { p_organization_id: 'org-1', p_child_id: 'child-1' });
  });

  it('RPC hata dönerse Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);
    await expect(logCocukExport({ organizationId: 'org-1', childId: 'child-1' })).rejects.toThrow('yetkisiz');
  });
});

describe('okuCocukVerisi', () => {
  const mockedFetchHealthSummary = vi.mocked(fetchHealthSummary);
  const mockedFetchHealthProfile = vi.mocked(fetchHealthProfile);

  const TABLO_VERISI: Record<string, unknown[]> = {
    children: [{ id: 'child-1', first_name: 'Zeynep', class_id: 'class-1', service_route_id: 'route-1' }],
    child_guardians: [
      {
        id: 'cg-1',
        relation: 'anne',
        is_primary: true,
        can_pickup: true,
        is_emergency_contact: true,
        guardians: { full_name: 'Elif Aydın', phone: '5551112233', email: 'elif@ornek.test', deleted_at: null },
      },
      {
        id: 'cg-2',
        relation: 'baba',
        is_primary: false,
        can_pickup: false,
        is_emergency_contact: false,
        guardians: { full_name: 'Silinmiş Veli', phone: null, email: null, deleted_at: '2026-01-01T00:00:00Z' },
      },
    ],
    child_contacts: [
      { id: 'cc-1', name: 'Ayşe Komşu', relationship: 'Komşu', phone: '5550000000', can_pickup: true, status: 'approved' },
    ],
  };

  let builderlar: Map<string, ReturnType<typeof makeBuilder>>;

  function tablolariKur(veri: Record<string, unknown[]> = TABLO_VERISI) {
    builderlar = new Map();
    mockedFrom.mockImplementation(((tablo: string) => {
      const builder = makeBuilder({ data: veri[tablo] ?? [{ id: `${tablo}-1` }], error: null });
      builderlar.set(tablo, builder);
      return builder;
    }) as never);
  }

  function eqCagrilari(tablo: string): unknown[][] {
    return builderlar.get(tablo)?.eq.mock.calls ?? [];
  }

  it('rıza YOKSA sağlık profili ve ilaç kayıtları hiç okunmaz; iki sayfa boş, saglikRizasi false', async () => {
    tablolariKur();
    mockedFetchHealthSummary.mockResolvedValue({ specialCondition: null, rizaVar: false });

    const sonuc = await okuCocukVerisi('org-1', 'child-1');

    expect(mockedFetchHealthSummary).toHaveBeenCalledWith('org-1', 'child-1');
    expect(mockedFetchHealthProfile).not.toHaveBeenCalled();
    expect(builderlar.has('medication_logs')).toBe(false);
    expect(sonuc.saglikRizasi).toBe(false);
    expect(sonuc.satirlar.saglik).toEqual([]);
    expect(sonuc.satirlar.ilacKayitlari).toEqual([]);
  });

  it('her tablo okul + bu çocuğun süzgeciyle okunur', async () => {
    tablolariKur();
    mockedFetchHealthSummary.mockResolvedValue({ specialCondition: null, rizaVar: false });

    await okuCocukVerisi('org-1', 'child-1');

    for (const tablo of [
      'child_guardians',
      'child_contacts',
      'attendance',
      'daily_reports',
      'invoices',
      'kvkk_requests',
      'guardian_meeting_notes',
      'absence_notices',
      'child_documents',
    ]) {
      expect(eqCagrilari(tablo), tablo).toContainEqual(['organization_id', 'org-1']);
      expect(eqCagrilari(tablo), tablo).toContainEqual(['child_id', 'child-1']);
    }
    expect(eqCagrilari('children')).toContainEqual(['id', 'child-1']);
    expect(eqCagrilari('consents')).toContainEqual(['subject_type', 'child']);
    expect(eqCagrilari('consents')).toContainEqual(['subject_id', 'child-1']);
    expect(eqCagrilari('service_routes')).toContainEqual(['id', 'route-1']);
    expect(builderlar.get('invoices')?.is).toHaveBeenCalledWith('deleted_at', null);
    // Y4-2 — görüşme notları kalıcı silinir (soft-delete yok): `deleted_at` süzgeci eklenmez.
    expect(builderlar.get('guardian_meeting_notes')?.is).not.toHaveBeenCalled();

    const medya = builderlar.get('media_items')!;
    expect(medya.select).toHaveBeenCalledWith('title,description,content_type,created_at');
    expect(medya.or).toHaveBeenCalledWith(
      'target_child_id.eq.child-1,and(class_id.eq.class-1,target_child_id.is.null)',
    );
  });

  it('Veliler ve Acil Kişiler: silinmiş veli dışlanır, veli bağı + diğer kişi tek listede', async () => {
    tablolariKur();
    mockedFetchHealthSummary.mockResolvedValue({ specialCondition: null, rizaVar: false });

    const sonuc = await okuCocukVerisi('org-1', 'child-1');

    expect(sonuc.satirlar.veliler).toEqual([
      expect.objectContaining({ kisi_turu: 'veli', full_name: 'Elif Aydın', yakinlik: 'anne', phone: '5551112233' }),
      expect.objectContaining({ kisi_turu: 'diger_kisi', full_name: 'Ayşe Komşu', yakinlik: 'Komşu', status: 'approved' }),
    ]);
  });

  it('rıza VARSA profil tek satır, ilaç kayıtları çocuk süzgeciyle okunur', async () => {
    tablolariKur();
    mockedFetchHealthSummary.mockResolvedValue({ specialCondition: null, rizaVar: true });
    mockedFetchHealthProfile.mockResolvedValue({
      bloodType: 'A Rh+',
      allergies: null,
      allergyNotes: null,
      illnesses: null,
      dietNotes: 'Glütensiz',
      medicationNotes: null,
      emergencyNotes: 'Önce anneyi arayın',
      specialCondition: null,
    });

    const sonuc = await okuCocukVerisi('org-1', 'child-1');

    expect(sonuc.saglikRizasi).toBe(true);
    expect(sonuc.satirlar.saglik).toEqual([
      expect.objectContaining({ kan_grubu: 'A Rh+', diyet_notu: 'Glütensiz', acil_notu: 'Önce anneyi arayın' }),
    ]);
    expect(eqCagrilari('medication_logs')).toContainEqual(['child_id', 'child-1']);
    expect(sonuc.satirlar.ilacKayitlari).toHaveLength(1);
  });

  it('servis rotası ve sınıfı yoksa service_routes okunmaz; medya yalnız çocuğa özel öğeler', async () => {
    tablolariKur({ ...TABLO_VERISI, children: [{ id: 'child-1', class_id: null, service_route_id: null }] });
    mockedFetchHealthSummary.mockResolvedValue({ specialCondition: null, rizaVar: false });

    const sonuc = await okuCocukVerisi('org-1', 'child-1');

    expect(builderlar.has('service_routes')).toBe(false);
    expect(sonuc.satirlar.servis).toEqual([]);
    expect(builderlar.get('media_items')!.or).toHaveBeenCalledWith('target_child_id.eq.child-1');
  });

  it('envanter 9: saglikAtla verilirse sağlık özeti, profil ve ilaç kayıtları hiç okunmaz; öbür tablolar okunur', async () => {
    tablolariKur();

    const sonuc = await okuCocukVerisi('org-1', 'child-1', { saglikAtla: true });

    expect(mockedFetchHealthSummary).not.toHaveBeenCalled();
    expect(mockedFetchHealthProfile).not.toHaveBeenCalled();
    expect(builderlar.has('medication_logs')).toBe(false);
    expect(sonuc.satirlar.saglik).toEqual([]);
    expect(sonuc.satirlar.ilacKayitlari).toEqual([]);
    expect(builderlar.has('attendance')).toBe(true);
    expect(sonuc.satirlar.veliler).toHaveLength(2);
  });

  it('çocuk bulunamazsa "bulunamadi" fırlatır; başka tablo ve sağlık özeti okunmaz', async () => {
    tablolariKur({ ...TABLO_VERISI, children: [] });

    await expect(okuCocukVerisi('org-1', 'child-1')).rejects.toThrow('bulunamadi');
    expect([...builderlar.keys()]).toEqual(['children']);
    expect(mockedFetchHealthSummary).not.toHaveBeenCalled();
  });
});

// ════════════════════════════════════════════════════════════════════
// duzlestir — gömme/dizi/null davranışı
// ════════════════════════════════════════════════════════════════════

describe('duzlestir', () => {
  it('gömme NESNE ust.alt anahtarına açılır (özyineli)', () => {
    const ham = { id: '1', children: { first_name: 'Ada', classes: { name: 'Kelebekler' } } };
    expect(duzlestir(ham)).toEqual({
      id: '1',
      'children.first_name': 'Ada',
      'children.classes.name': 'Kelebekler',
    });
  });

  it('ilkel eleman dizisi ", " ile TEK dizeye birleştirilir; boş dizi null olur', () => {
    expect(duzlestir({ etiketler: ['a', 'b', 'c'] })).toEqual({ etiketler: 'a, b, c' });
    expect(duzlestir({ etiketler: [] })).toEqual({ etiketler: null });
  });

  it('null ve boolean/number OLDUĞU GİBİ korunur', () => {
    expect(duzlestir({ a: null, b: true, c: 42, d: 'x' })).toEqual({ a: null, b: true, c: 42, d: 'x' });
  });

  it('nesne eleman dizisi (bire-çok embed) yaprak anahtar başına ", " ile birleştirilir', () => {
    const ham = { class_teachers: [{ is_lead: true }, { is_lead: false }] };
    expect(duzlestir(ham)).toEqual({ 'class_teachers.is_lead': 'true, false' });
  });
});

// ════════════════════════════════════════════════════════════════════
// okuTablo — 1000'lik dilimleme + abortSignal + onDilim + düzleştirme
// ════════════════════════════════════════════════════════════════════

describe('okuTablo', () => {
  it('1000 satır dönerse İKİNCİ istek range(1000,1999) ile atılır (dilim devam eder)', async () => {
    const ilkDilim = Array.from({ length: 1000 }, (_, i) => ({ id: String(i) }));
    const ikinciDilim = [{ id: '1000' }];
    const b1 = makeBuilder({ data: ilkDilim, error: null });
    const b2 = makeBuilder({ data: ikinciDilim, error: null });
    mockedFrom.mockReturnValueOnce(b1 as never).mockReturnValueOnce(b2 as never);

    const sonuc = await okuTablo({ orgId: 'org-1', tablo: 'children', select: 'id', sira: 'created_at' });

    expect(sonuc).toHaveLength(1001);
    expect(b1.range).toHaveBeenCalledWith(0, 999);
    expect(b2.range).toHaveBeenCalledWith(1000, 1999);
    expect(mockedFrom).toHaveBeenCalledTimes(2);
  });

  it('999 satır dönerse TEK istek atılır (dilim biter)', async () => {
    const dilim = Array.from({ length: 999 }, (_, i) => ({ id: String(i) }));
    const b1 = makeBuilder({ data: dilim, error: null });
    mockedFrom.mockReturnValueOnce(b1 as never);

    const sonuc = await okuTablo({ orgId: 'org-1', tablo: 'children', select: 'id', sira: 'created_at' });

    expect(sonuc).toHaveLength(999);
    expect(mockedFrom).toHaveBeenCalledTimes(1);
  });

  it('org/select/sira doğru iletilir; hata dönerse Error(error.message) fırlatır', async () => {
    const b1 = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValueOnce(b1 as never);

    await expect(okuTablo({ orgId: 'org-1', tablo: 'guardians', select: 'id,full_name', sira: 'created_at' })).rejects.toThrow(
      'boom',
    );
    expect(mockedFrom).toHaveBeenCalledWith('guardians');
    expect(b1.select).toHaveBeenCalledWith('id,full_name');
    expect(b1.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(b1.order).toHaveBeenCalledWith('created_at');
  });

  // G69 Dalga D-1 (F-3) — soft-silinmiş satırlar (deleted_at DOLU) pakete
  // GİRMESİN diye `silinmisSutunu` verildiğinde `.is(sütun, null)` eklenir;
  // verilmediğinde (SayfaTanimi bu kolonu taşımayan sayfalar) HİÇ eklenmez.
  it('silinmisSutunu verilirse .is(silinmisSutunu, null) eklenir (eq(organization_id) SONRASI, order ÖNCESİ)', async () => {
    const b1 = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValueOnce(b1 as never);

    await okuTablo({
      orgId: 'org-1',
      tablo: 'children',
      select: 'id,first_name',
      sira: 'created_at',
      silinmisSutunu: 'deleted_at',
    });

    expect(b1.is).toHaveBeenCalledWith('deleted_at', null);
    expect(b1.is).toHaveBeenCalledTimes(1);
  });

  it('silinmisSutunu verilmezse .is HİÇ çağrılmaz', async () => {
    const b1 = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValueOnce(b1 as never);

    await okuTablo({ orgId: 'org-1', tablo: 'children', select: 'id,first_name', sira: 'created_at' });

    expect(b1.is).not.toHaveBeenCalled();
  });

  // DÜZELTME TURU 1 (Opus bulgusu, orta ciddiyet) — `sira` (genelde
  // `created_at`) BENZERSİZ değil; dilim sınırında MÜKERRER/ATLANAN satıra
  // karşı ikinci, benzersiz `id` sıralaması EKLENMELİDİR.
  it('sira BENZERSİZ olmayan bir sütunsa (ör. created_at) İKİNCİ sıralama anahtarı olarak order("id") de çağrılır', async () => {
    const b1 = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValueOnce(b1 as never);

    await okuTablo({ orgId: 'org-1', tablo: 'guardians', select: 'id,full_name', sira: 'created_at' });

    expect(b1.order).toHaveBeenNthCalledWith(1, 'created_at');
    expect(b1.order).toHaveBeenNthCalledWith(2, 'id');
    expect(b1.order).toHaveBeenCalledTimes(2);
  });

  it('sira ZATEN "id" ise order("id") İKİNCİ KEZ çağrılmaz (gereksiz tekrar yok)', async () => {
    const b1 = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValueOnce(b1 as never);

    await okuTablo({ orgId: 'org-1', tablo: 'guardians', select: 'id,full_name', sira: 'id' });

    expect(b1.order).toHaveBeenCalledWith('id');
    expect(b1.order).toHaveBeenCalledTimes(1);
  });

  // DÜZELTME TURU 2 (Opus bulgusu, KRİTİK — TUR 1'in KENDİSİ regresyon
  // üretti): TUR 1'in "id TÜM tablolarda var" varsayımı YANLIŞTI —
  // `retention_policies`in `id` sütunu YOK (bileşik PK). GERÇEK migration
  // SQL'i buradan OKUNUR, `create table retention_policies` bloğundaki
  // GERÇEK sütun adları çıkarılıp 'id' İÇERMEDİĞİ doğrulanır (kör-tarama
  // sigortası dahil), sonra `okuTablo`ya verilen select dizesi (G69 Dalga
  // F-1, rapor 70 §5 #5 — artık ELLE senkronize bir kopya DEĞİL, doğrudan
  // `paketler.ts`teki `PAKETLER` kataloğunun `kvkk.retention_policies` sayfa
  // tanımından OKUNUR) 42703'e yol açacak ikinci `order('id')` çağrısının
  // ARTIK YAPILMADIĞINI kanıtlar.
  describe('DÜZELTME TURU 2 — retention_policies gerçek şema regresyon kilidi', () => {
    const MIGRATION_KAYNAKLARI = import.meta.glob('../../../../supabase/migrations/*.sql', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;

    function retentionPoliciesSutunlari(): string[] {
      const eslesen = Object.entries(MIGRATION_KAYNAKLARI).find(([yol]) =>
        yol.endsWith('20260820100000_g26_saklama_sema.sql'),
      );
      if (!eslesen) throw new Error('20260820100000_g26_saklama_sema.sql bulunamadı (kör-tarama sigortası)');
      const [, sql] = eslesen;
      const blok = sql.match(/create table retention_policies \(([\s\S]*?)\);/);
      if (!blok) throw new Error('retention_policies create table bloğu bulunamadı');
      return blok[1]
        .split('\n')
        .map((satir) => satir.trim())
        .filter((satir) => satir && !satir.startsWith('--') && !satir.startsWith('primary key'))
        .map((satir) => satir.split(/\s+/)[0]);
    }

    it('kör-tarama sigortası: migration dosyası bulunuyor ve GERÇEKTEN sütun listesi döner', () => {
      const sutunlar = retentionPoliciesSutunlari();
      expect(sutunlar.length).toBeGreaterThan(0);
      expect(sutunlar).toEqual(
        expect.arrayContaining(['organization_id', 'data_category', 'retention_months', 'updated_at']),
      );
    });

    it('GERÇEK ŞEMA: retention_policies tablosunda id sütunu YOK', () => {
      expect(retentionPoliciesSutunlari()).not.toContain('id');
    });

    it('id sütunu OLMAYAN select ile okuTablo order("id") ÇAĞIRMAZ (42703 sızmaz — KVKK paketi artık düşmez)', async () => {
      expect(retentionPoliciesSutunlari()).not.toContain('id'); // önce gerçek şema doğrulanır

      // G69 Dalga F-1 (rapor 70 §5 #5) — select dizesi ARTIK paketler.ts'in
      // KENDİ kataloğundan okunur (elle senkron kopya + "paketler.ts İTHAL
      // EDİLMEZ" gerekçesi KALKTI); test YİNE api'nin bu select'i AYNEN
      // kullandığını ölçer.
      const kvkkRetentionSayfasi = PAKETLER.flatMap((p) => p.sayfalar).find((s) => s.id === 'kvkk.retention_policies');
      if (!kvkkRetentionSayfasi) throw new Error('kvkk.retention_policies sayfa tanımı bulunamadı');
      const b1 = makeBuilder({ data: [], error: null });
      mockedFrom.mockReturnValueOnce(b1 as never);

      await okuTablo({
        orgId: 'org-1',
        tablo: 'retention_policies',
        select: kvkkRetentionSayfasi.select,
        sira: 'updated_at',
      });

      expect(b1.order).toHaveBeenCalledTimes(1);
      expect(b1.order).toHaveBeenCalledWith('updated_at');
    });
  });

  it('select üst-düzeyinde parantezli/virgüllü embed OLSA BİLE gerçek "id" alanı doğru ayrıştırılır (ör. class_memberships gibi çoklu FK)', async () => {
    const b1 = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValueOnce(b1 as never);

    await okuTablo({
      orgId: 'org-1',
      tablo: 'class_memberships',
      select:
        'id,children!class_memberships_child_id_fkey(first_name,last_name),classes!class_memberships_class_id_fkey(name,academic_year),organization_id',
      sira: 'created_at',
    });

    expect(b1.order).toHaveBeenNthCalledWith(1, 'created_at');
    expect(b1.order).toHaveBeenNthCalledWith(2, 'id');
    expect(b1.order).toHaveBeenCalledTimes(2);
  });

  it('select üst-düzeyinde "id" YOKSA (yalnız "organization_id" gibi alt-dize eşleşmesi varsa) order("id") ÇAĞRILMAZ — yanlış pozitif üretilmez', async () => {
    const b1 = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValueOnce(b1 as never);

    await okuTablo({
      orgId: 'org-1',
      tablo: 'retention_policies',
      select: 'data_category,retention_months,updated_by,updated_at,organization_id',
      sira: 'updated_at',
    });

    expect(b1.order).toHaveBeenCalledTimes(1);
  });

  it('signal verilirse abortSignal(signal) zincire eklenir; verilmezse HİÇ çağrılmaz', async () => {
    const controller = new AbortController();
    const bSinyalli = makeBuilder({ data: [], error: null });
    const bSinyalsiz = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValueOnce(bSinyalli as never).mockReturnValueOnce(bSinyalsiz as never);

    await okuTablo({ orgId: 'org-1', tablo: 'children', select: 'id', sira: 'created_at', signal: controller.signal });
    await okuTablo({ orgId: 'org-1', tablo: 'children', select: 'id', sira: 'created_at' });

    expect(bSinyalli.abortSignal).toHaveBeenCalledWith(controller.signal);
    expect(bSinyalsiz.abortSignal).not.toHaveBeenCalled();
  });

  it('onDilim her dilim sonrası O ANA KADAR okunan TOPLAM satır sayısıyla çağrılır', async () => {
    const ilkDilim = Array.from({ length: 1000 }, (_, i) => ({ id: String(i) }));
    const ikinciDilim = [{ id: '1000' }, { id: '1001' }];
    const b1 = makeBuilder({ data: ilkDilim, error: null });
    const b2 = makeBuilder({ data: ikinciDilim, error: null });
    mockedFrom.mockReturnValueOnce(b1 as never).mockReturnValueOnce(b2 as never);

    const onDilim = vi.fn();
    await okuTablo({ orgId: 'org-1', tablo: 'children', select: 'id', sira: 'created_at', onDilim });

    expect(onDilim).toHaveBeenNthCalledWith(1, 1000);
    expect(onDilim).toHaveBeenNthCalledWith(2, 1002);
  });

  it('dönen satırlar duzlestir ile düzleştirilmiş olarak gelir (gömme nesne)', async () => {
    const b1 = makeBuilder({ data: [{ id: '1', classes: { name: 'Kelebekler' } }], error: null });
    mockedFrom.mockReturnValueOnce(b1 as never);

    const sonuc = await okuTablo({ orgId: 'org-1', tablo: 'children', select: 'id,classes(name)', sira: 'created_at' });

    expect(sonuc).toEqual([{ id: '1', 'classes.name': 'Kelebekler' }]);
  });
});

// ════════════════════════════════════════════════════════════════════
// okuSaglikRoster — fetchHealthProfiles ÜZERİNDEN okur, sabit 10 anahtar
// ════════════════════════════════════════════════════════════════════

function saglikSatiriFixture(overrides: Partial<HealthProfileListRow> = {}): HealthProfileListRow {
  return {
    childId: 'child-1',
    firstName: 'Ada',
    lastName: 'Yılmaz',
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    shift: 'sabah',
    bloodType: 'A+',
    allergies: ['sut'],
    allergyNotes: 'Şiddetli',
    illnesses: ['astim'],
    dietNotes: 'Şekersiz',
    medicationNotes: 'Ventolin',
    emergencyNotes: null,
    specialCondition: null,
    rizaVar: true,
    ...overrides,
  };
}

describe('okuSaglikRoster', () => {
  it('fetchHealthProfiles ÇAĞIRIR (yeni RPC/sorgu YAZMAZ) ve SABİT 10 anahtarlı Satir üretir', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([saglikSatiriFixture()]);

    const sonuc = await okuSaglikRoster('org-1');

    // G69 Dalga F-1 (rapor 70 §5 #2) — signal verilmediğinde ÜÇÜNCÜ argüman
    // undefined olarak (locationId İKİNCİ argümanı da undefined) taşınır.
    expect(mockedFetchHealthProfiles).toHaveBeenCalledWith('org-1', undefined, undefined);
    expect(sonuc).toEqual([
      {
        cocuk_id: 'child-1',
        ad: 'Ada',
        soyad: 'Yılmaz',
        sinif: 'Kelebekler',
        kan_grubu: 'A+',
        alerjiler: 'Süt / Laktoz',
        alerji_notu: 'Şiddetli',
        hastaliklar: 'Astım',
        diyet_notu: 'Şekersiz',
        ilac_notu: 'Ventolin',
      },
    ]);
  });

  it('allergies/illnesses null ise alerjiler/hastaliklar null döner (etiket haritasına GEREK duymaz)', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([saglikSatiriFixture({ allergies: null, illnesses: null })]);

    const [satir] = await okuSaglikRoster('org-1');

    expect(satir.alerjiler).toBeNull();
    expect(satir.hastaliklar).toBeNull();
  });

  it('birden çok alerji/hastalık ", " ile birleştirilir', async () => {
    mockedFetchHealthProfiles.mockResolvedValue([saglikSatiriFixture({ allergies: ['sut', 'fistik'] })]);

    const [satir] = await okuSaglikRoster('org-1');

    expect(satir.alerjiler).toBe('Süt / Laktoz, Kuruyemiş / Fıstık');
  });

  // G69 Dalga F-1 (rapor 70 §5 #2) — okuSaglikRoster'ın ikinci parametresi
  // (signal) AYNEN üçüncü argüman olarak fetchHealthProfiles'a ulaşır.
  it('signal verilirse fetchHealthProfiles ÜÇÜNCÜ argüman olarak alır', async () => {
    const controller = new AbortController();
    mockedFetchHealthProfiles.mockResolvedValue([saglikSatiriFixture()]);

    await okuSaglikRoster('org-1', controller.signal);

    expect(mockedFetchHealthProfiles).toHaveBeenCalledWith('org-1', undefined, controller.signal);
  });
});

// ════════════════════════════════════════════════════════════════════
// okuPersonelVerisi — dört parça
// ════════════════════════════════════════════════════════════════════

describe('okuPersonelVerisi', () => {
  it('kimlik/vardiya/izinler/sinifAtamalari dört parçayı doldurur', async () => {
    const kimlikBuilder = makeBuilder({
      data: {
        id: 'staff-1',
        name: 'Ayşe Öğretmen',
        role: 'ogretmen',
        phone: '5551234567',
        email: 'ayse@ornek.com',
        default_shift: 'sabah',
        active: true,
        created_at: '2026-01-01T00:00:00Z',
        weekly_shifts: { '3': 'ogle' },
      },
      error: null,
    });
    const izinBuilder = makeBuilder({
      data: [
        {
          type: 'yillik',
          start_date: '2026-07-01',
          end_date: '2026-07-05',
          status: 'approved',
          note: null,
          resolution_note: null,
          created_at: '2026-06-01T00:00:00Z',
        },
      ],
      error: null,
    });
    const sinifBuilder = makeBuilder({
      data: [{ is_lead: true, classes: { name: 'Kelebekler', academic_year: '2026-2027' } }],
      error: null,
    });
    mockedFrom
      .mockReturnValueOnce(kimlikBuilder as never)
      .mockReturnValueOnce(izinBuilder as never)
      .mockReturnValueOnce(sinifBuilder as never);

    const sonuc = await okuPersonelVerisi('org-1', 'staff-1');

    expect(sonuc.kimlik).toEqual({
      id: 'staff-1',
      name: 'Ayşe Öğretmen',
      role: 'ogretmen',
      phone: '5551234567',
      email: 'ayse@ornek.com',
      default_shift: 'sabah',
      active: true,
      created_at: '2026-01-01T00:00:00Z',
    });
    expect(sonuc.kimlik).not.toHaveProperty('user_id');
    expect(sonuc.kimlik).not.toHaveProperty('weekly_shifts');

    // 5 gün: Pazartesi..Cuma, Çarşamba (gün '3') özel vardiya ('ogle'='Öğle'), gerisi default ('sabah'='Sabah').
    expect(sonuc.vardiya).toHaveLength(5);
    expect(sonuc.vardiya[0]).toEqual({ gun: 'Pazartesi', vardiya: 'Sabah' });
    expect(sonuc.vardiya[2]).toEqual({ gun: 'Çarşamba', vardiya: 'Öğle' });

    expect(sonuc.izinler).toEqual([
      {
        type: 'yillik',
        start_date: '2026-07-01',
        end_date: '2026-07-05',
        status: 'approved',
        note: null,
        resolution_note: null,
        created_at: '2026-06-01T00:00:00Z',
      },
    ]);

    expect(sonuc.sinifAtamalari).toEqual([{ is_lead: true, sinif: 'Kelebekler', egitim_yili: '2026-2027' }]);
    expect(mockedFrom).toHaveBeenCalledTimes(3);
    expect(mockedFrom).toHaveBeenNthCalledWith(3, 'class_teachers');
    expect(sinifBuilder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(sinifBuilder.eq).toHaveBeenCalledWith('staff_member_id', 'staff-1');
    expect(sinifBuilder.eq).not.toHaveBeenCalledWith('user_id', expect.anything());
  });

  it('öğretmen olmayan personelde de class_teachers staff_member_id ile sorgulanır', async () => {
    const kimlikBuilder = makeBuilder({
      data: {
        id: 'staff-2',
        name: 'Aşçı Fatma',
        role: 'asci',
        phone: null,
        email: null,
        default_shift: 'tam-gun',
        active: true,
        created_at: '2026-01-01T00:00:00Z',
        weekly_shifts: {},
      },
      error: null,
    });
    const izinBuilder = makeBuilder({ data: [], error: null });
    const sinifBuilder = makeBuilder({
      data: [{ is_lead: false, classes: { name: 'Papatya', academic_year: '2026-2027' } }],
      error: null,
    });
    mockedFrom
      .mockReturnValueOnce(kimlikBuilder as never)
      .mockReturnValueOnce(izinBuilder as never)
      .mockReturnValueOnce(sinifBuilder as never);

    const sonuc = await okuPersonelVerisi('org-1', 'staff-2');

    expect(mockedFrom).toHaveBeenCalledTimes(3);
    expect(mockedFrom).toHaveBeenNthCalledWith(3, 'class_teachers');
    expect(sinifBuilder.eq).toHaveBeenCalledWith('staff_member_id', 'staff-2');
    expect(sonuc.sinifAtamalari).toEqual([{ is_lead: false, sinif: 'Papatya', egitim_yili: '2026-2027' }]);
  });

  it('personel bulunamazsa "bulunamadi" fırlatır', async () => {
    const kimlikBuilder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValueOnce(kimlikBuilder as never);

    await expect(okuPersonelVerisi('org-1', 'olmayan-id')).rejects.toThrow('bulunamadi');
  });
});

// ════════════════════════════════════════════════════════════════════
// sutunBaslik — 10 DONMUŞ GÖMME ANAHTARI (DÜZELTME TURU 1, Opus bulgusu
// yüksek ciddiyet): her biri SUTUNLAR'da KENDİ anahtarıyla AÇIKÇA var
// olmalı — "son parça" geri düşüşüne BIRAKILIRSA aynı sayfada kendi düz
// kolonuyla (ör. child_contacts.name) ya da başka bir embed'le (ör.
// driver_route_assignments'ta service_routes.name/drivers.name) AYNI Excel
// başlığı iki kez basılır (paketler.ts'te doğrulanan gerçek 8 sayfa).
// ════════════════════════════════════════════════════════════════════

describe('sutunBaslik — 10 donmuş gömme anahtarı', () => {
  it('10 anahtarın TAMAMI SUTUNLAR sözlüğünde TAM anahtarla (geri düşüşe gerek KALMADAN) var', () => {
    const gomeAnahtarlari = [
      'children.first_name',
      'children.last_name',
      'classes.name',
      'classes.academic_year',
      'guardians.full_name',
      'staff_members.name',
      'drivers.name',
      'service_routes.name',
      'fee_plans.name',
      'lotteries.title',
    ] as const;
    for (const anahtar of gomeAnahtarlari) {
      expect(anahtar in DATA_EXPORT_METIN.sutunlar).toBe(true);
    }
  });

  it('siniflar.class_memberships: children.first_name ile classes.name FARKLI başlık taşır (önceden ikisi de "Ad"a düşüyordu)', () => {
    expect(sutunBaslik('children.first_name')).not.toBe(sutunBaslik('classes.name'));
    expect(sutunBaslik('children.first_name')).toBe('Öğrenci Adı');
    expect(sutunBaslik('classes.name')).toBe('Sınıf Adı');
  });

  it('ogrenciler.child_contacts: children.first_name (gömme) ile name (kendi kolonu) FARKLI başlık taşır', () => {
    expect(sutunBaslik('children.first_name')).not.toBe(sutunBaslik('name'));
  });

  it('servis.driver_route_assignments: service_routes.name ile drivers.name FARKLI başlık taşır (önceden ikisi de "Ad"a düşüyordu)', () => {
    expect(sutunBaslik('service_routes.name')).not.toBe(sutunBaslik('drivers.name'));
    expect(sutunBaslik('service_routes.name')).toBe('Servis Rotası Adı');
    expect(sutunBaslik('drivers.name')).toBe('Şoför Adı');
  });

  it('servis.drivers / servis.service_routes: staff_members.name (gömme) kendi "name" kolonundan FARKLI başlık taşır', () => {
    expect(sutunBaslik('staff_members.name')).not.toBe(sutunBaslik('name'));
    expect(sutunBaslik('staff_members.name')).toBe('Personel Adı');
  });

  it('mali.invoices: children.first_name ile fee_plans.name FARKLI başlık taşır (önceden ikisi de "Ad"a düşüyordu)', () => {
    expect(sutunBaslik('children.first_name')).not.toBe(sutunBaslik('fee_plans.name'));
    expect(sutunBaslik('fee_plans.name')).toBe('Ücret Planı Adı');
  });

  it('kayit_kura: guardians.full_name ve lotteries.title kendi TAM anahtarlarıyla çözülür', () => {
    expect(sutunBaslik('guardians.full_name')).toBe('Veli Adı Soyadı');
    expect(sutunBaslik('lotteries.title')).toBe('Kura Başlığı');
  });
});

// ════════════════════════════════════════════════════════════════════
// mapDataExportError — 3 kod + bilinmeyen
// ════════════════════════════════════════════════════════════════════

describe('mapDataExportError', () => {
  it('3 RPC hata kodunun her biri kendi Türkçe metnini döner', () => {
    expect(mapDataExportError(new Error('yetkisiz'))).toBe(DATA_EXPORT_METIN.hatalar.yetkisiz);
    expect(mapDataExportError(new Error('gecersiz_girdi'))).toBe(DATA_EXPORT_METIN.hatalar.gecersiz_girdi);
    expect(mapDataExportError(new Error('bulunamadi'))).toBe(DATA_EXPORT_METIN.hatalar.bulunamadi);
  });

  it('bilinmeyen kod/hata GENEL metni döner', () => {
    expect(mapDataExportError(new Error('hic-boyle-bir-kod-yok'))).toBe(DATA_EXPORT_METIN.hatalar.bilinmeyen);
    expect(mapDataExportError('hata degil')).toBe(DATA_EXPORT_METIN.hatalar.bilinmeyen);
  });
});
