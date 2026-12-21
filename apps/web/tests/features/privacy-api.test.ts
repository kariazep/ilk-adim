// apps/web/tests/features/privacy-api.test.ts
// features/privacy/api.ts birim testleri. Düzeltme turu 1 (Görev 8
// incelemesi I2): settings-privacy.test.tsx api katmanını TAMAMEN mock'lar,
// bu yüzden grantConsent/revokeConsent'in supabase.rpc('set_consent', {…})
// çağrısını PARAMETRE ADLARIYLA doğrulayan bağımsız bir test YOKTU. Kalıp:
// rpc mock + toHaveBeenCalledWith TAM payload + self-returning+`then` query
// builder'ı (children-api.test.ts'teki "limit sonuçla resolve eder" yerine
// burada son adım `order()` olduğundan `then` ile biter).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

import { supabase } from '../../src/lib/supabase';
import {
  CONSENT_TYPES,
  privacyKeys,
  fetchConsentChildren,
  fetchChildConsents,
  consentStatusFor,
  grantConsent,
  revokeConsent,
  fetchKvkkTalepleri,
  resolveKvkkRequest,
  recordKvkkRequest,
  type ConsentRow,
} from '../../src/features/privacy/api';
import { mapPrivacyError, mapKvkkTalepKaydiError } from '../../src/features/privacy/messages';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);

// Kendini döndüren query builder — select/eq/order HER ZAMAN aynı nesneyi
// döner, `then` son adımdır (fetchConsentChildren/fetchChildConsents'in
// zinciri `.limit()`/`.single()` İLE BİTMEZ, doğrudan son `.order()`
// çağrısının kendisi awaitlenir — tek-adımlı `then`
// kalıbının çok-adımlı hâli).
interface SelfReturningBuilder {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  is: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) => unknown;
}

function makeBuilder(result: { data: unknown; error: unknown }): SelfReturningBuilder {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    order: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  } satisfies SelfReturningBuilder;
  builder.select.mockReturnValue(builder);
  builder.eq.mockReturnValue(builder);
  builder.is.mockReturnValue(builder);
  builder.order.mockReturnValue(builder);
  return builder;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('privacyKeys', () => {
  it("children(orgId) → ['org', orgId, 'privacy', 'children']", () => {
    expect(privacyKeys.children('org-1')).toEqual(['org', 'org-1', 'privacy', 'children']);
  });

  it("consents(orgId, childId) → ['org', orgId, 'privacy', 'consents', childId]", () => {
    expect(privacyKeys.consents('org-1', 'child-1')).toEqual(['org', 'org-1', 'privacy', 'consents', 'child-1']);
  });
});

describe('CONSENT_TYPES', () => {
  it('üç tür, sabit sıra (photo, health_data, kvkk_aydinlatma)', () => {
    expect(CONSENT_TYPES).toEqual(['photo', 'health_data', 'kvkk_aydinlatma']);
  });
});

describe('fetchConsentChildren', () => {
  it('organization_id filtreli, deleted_at is null, ad+soyad sıralı; satır camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: [
        { id: 'child-2', first_name: 'Elif', last_name: 'Demir' },
        { id: 'child-1', first_name: 'Zeynep', last_name: 'Aydın' },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchConsentChildren('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('children');
    expect(builder.select).toHaveBeenCalledWith('id,first_name,last_name');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(builder.order).toHaveBeenNthCalledWith(1, 'first_name', { ascending: true });
    expect(builder.order).toHaveBeenNthCalledWith(2, 'last_name', { ascending: true });

    expect(result).toEqual([
      { id: 'child-2', firstName: 'Elif', lastName: 'Demir' },
      { id: 'child-1', firstName: 'Zeynep', lastName: 'Aydın' },
    ]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchConsentChildren('org-1')).rejects.toThrow('boom');
  });
});

describe('fetchChildConsents', () => {
  it('organization_id+subject_type=child+subject_id filtreli, granted_at desc; satır camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'c-1',
          consent_type: 'photo',
          granted: true,
          text_version: 'v0-taslak',
          channel: 'panel',
          granted_at: '2026-08-01T10:00:00.000Z',
          revoked_at: null,
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildConsents('org-1', 'child-1');

    expect(mockedFrom).toHaveBeenCalledWith('consents');
    expect(builder.select).toHaveBeenCalledWith(
      'id,consent_type,granted,text_version,channel,granted_at,revoked_at',
    );
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('subject_type', 'child');
    expect(builder.eq).toHaveBeenCalledWith('subject_id', 'child-1');
    expect(builder.order).toHaveBeenCalledWith('granted_at', { ascending: false });

    expect(result).toEqual([
      {
        id: 'c-1',
        consentType: 'photo',
        granted: true,
        textVersion: 'v0-taslak',
        channel: 'panel',
        grantedAt: '2026-08-01T10:00:00.000Z',
        revokedAt: null,
      },
    ]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchChildConsents('org-1', 'child-1')).rejects.toThrow('boom');
  });
});

function consentRow(overrides: Partial<ConsentRow> = {}): ConsentRow {
  return {
    id: 'c-1',
    consentType: 'photo',
    granted: true,
    textVersion: 'v0-taslak',
    channel: 'panel',
    grantedAt: '2026-08-01T10:00:00.000Z',
    revokedAt: null,
    ...overrides,
  };
}

describe('consentStatusFor', () => {
  it('bu tür için hiç satır yoksa → granted:false, revokedAt:null (hiç verilmedi)', () => {
    expect(consentStatusFor([], 'photo')).toEqual({ granted: false, revokedAt: null });
  });

  it("rows[0] (grantedAt DESC ilk satır) AÇIKSA (revokedAt null) → granted:true", () => {
    const rows = [consentRow({ id: 'c-2', revokedAt: null }), consentRow({ id: 'c-1', revokedAt: '2026-07-01T00:00:00.000Z' })];
    expect(consentStatusFor(rows, 'photo')).toEqual({ granted: true, revokedAt: null });
  });

  it('rows[0] KAPALIYSA (revokedAt dolu) → granted:false, revokedAt o satırın revokedAt\'i', () => {
    const rows = [consentRow({ id: 'c-1', revokedAt: '2026-07-15T00:00:00.000Z' })];
    expect(consentStatusFor(rows, 'photo')).toEqual({ granted: false, revokedAt: '2026-07-15T00:00:00.000Z' });
  });

  it('farklı consent_type satırları filtrelenir (yalnız istenen tür dikkate alınır)', () => {
    const rows = [
      consentRow({ id: 'c-health', consentType: 'health_data', revokedAt: null }),
      consentRow({ id: 'c-photo', consentType: 'photo', revokedAt: '2026-07-01T00:00:00.000Z' }),
    ];
    expect(consentStatusFor(rows, 'photo')).toEqual({ granted: false, revokedAt: '2026-07-01T00:00:00.000Z' });
    expect(consentStatusFor(rows, 'health_data')).toEqual({ granted: true, revokedAt: null });
    expect(consentStatusFor(rows, 'kvkk_aydinlatma')).toEqual({ granted: false, revokedAt: null });
  });
});

// grantConsent/revokeConsent — Düzeltme turu 1 (I2) ANA konusu: set_consent
// RPC'sinin p_ önekli 5 parametresi TAM payload'la doğrulanır (G26 Bölüm 4
// Görev 2 imzası: p_organization_id/p_subject_type/p_subject_id/
// p_consent_type/p_granted — p_text_version KALKTI, sürüm artık sunucuda
// legal_texts'ten okunur).
describe('grantConsent', () => {
  it("set_consent RPC'sini p_granted:true ile TAM payload'la çağırır (p_text_version YOK); RPC'nin döndürdüğü uuid geri döner", async () => {
    mockedRpc.mockResolvedValue({ data: 'consent-new', error: null } as never);

    const result = await grantConsent({ organizationId: 'org-1', childId: 'child-1', consentType: 'photo' });

    expect(mockedRpc).toHaveBeenCalledWith('set_consent', {
      p_organization_id: 'org-1',
      p_subject_type: 'child',
      p_subject_id: 'child-1',
      p_consent_type: 'photo',
      p_granted: true,
    });
    // Regresyon bekçisi: sürüm bir daha istemciden GİTMESİN.
    expect(mockedRpc).toHaveBeenCalledWith(
      'set_consent',
      expect.not.objectContaining({ p_text_version: expect.anything() }),
    );
    expect(result).toBe('consent-new');
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(
      grantConsent({ organizationId: 'org-1', childId: 'child-1', consentType: 'photo' }),
    ).rejects.toThrow('yetkisiz');
  });
});

describe('revokeConsent', () => {
  it("set_consent RPC'sini p_granted:false ile TAM payload'la çağırır (p_text_version YOK, diğer tüm alanlar grantConsent İLE AYNI)", async () => {
    mockedRpc.mockResolvedValue({ data: 'consent-1', error: null } as never);

    const result = await revokeConsent({ organizationId: 'org-1', childId: 'child-1', consentType: 'health_data' });

    expect(mockedRpc).toHaveBeenCalledWith('set_consent', {
      p_organization_id: 'org-1',
      p_subject_type: 'child',
      p_subject_id: 'child-1',
      p_consent_type: 'health_data',
      p_granted: false,
    });
    expect(result).toBe('consent-1');
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_durum' } } as never);

    await expect(
      revokeConsent({ organizationId: 'org-1', childId: 'child-1', consentType: 'photo' }),
    ).rejects.toThrow('gecersiz_durum');
  });
});

// mapPrivacyError — set_consent'in raw `Error(kod)` literallerini Türkçe
// mesaja çevirir ("includes" kalıbı, tam eşleşme DEĞİL). gecersiz_durum G9'da genelleştirildi
// (task-8-report.md devri) — RPC bu kodu İKİ YÖNDEN fırlatabilir: (a) grant
// TOCTOU köşesi (unique_violation yakalandı ama açık satır artık yok —
// 20260804110000_consents.sql:193, kuramsal/son derece nadir) VE (b) revoke'ta kapatılacak
// açık satır YOK (20260804110000_consents.sql:235 — GERÇEK DÜNYADA çok daha sık: çift
// tıklama/eski sekme). Eski metin YALNIZ (b)'yi anlatıyordu ("zaten güncel
// durumda") — (a)'da okununca YANLIŞ/kafa karıştırıcı olurdu (grant'ta
// "zaten güncel" bir anlam ifade etmiyor). Yeni metin YÖN-BAĞIMSIZ.
describe('mapPrivacyError', () => {
  it.each([
    ['yetkisiz', 'Bu işlem için yetkiniz yok.'],
    ['gecersiz_girdi', 'Girilen bilgileri kontrol edin.'],
    ['bulunamadi', 'Öğrenci kaydı bulunamadı.'],
    ['gecersiz_durum', 'Bu işlem rızanın güncel durumuyla uyumlu değil. Uygulamayı kapatıp yeniden açın ve tekrar deneyin.'],
  ])('Error(%s) → %s', (kod, mesaj) => {
    expect(mapPrivacyError(new Error(kod))).toBe(mesaj);
  });

  it('bilinmeyen/Error-olmayan hata → genel mesaj', () => {
    expect(mapPrivacyError(new Error('boom'))).toBe('Bir şeyler ters gitti. Lütfen tekrar deneyin.');
    expect(mapPrivacyError('boom')).toBe('Bir şeyler ters gitti. Lütfen tekrar deneyin.');
    expect(mapPrivacyError(undefined)).toBe('Bir şeyler ters gitti. Lütfen tekrar deneyin.');
  });
});

// fetchKvkkTalepleri/resolveKvkkRequest — Görev 9 (Dalga 1). fetchConsentChildren
// İLE AYNI "select+eq+order zinciri + embed" testi; resolveKvkkRequest
// grantConsent/revokeConsent İLE AYNI "RPC p_ önekli TAM payload" testi
// (dosya başlığı I2 gerekçesi AYNEN).
describe('fetchKvkkTalepleri', () => {
  // G26 Bölüm 6 Görev 2 — KVKK_REQUEST_SELECT'e `topic` + `guardians(full_name)`
  // eklendi (child_id null olabilen kendi-veri talepleri D6, D7). Fixture
  // satırı + beklenen sonuç bu iki alanı da taşır (task-2 kapsam genişletmesi
  // — task-2-report.md'de gerekçelendirilir).
  it('organization_id filtreli, status+created_at sıralı, children/guardians embed camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'req-1',
          child_id: 'child-1',
          guardian_id: 'guardian-1',
          request_type: 'silme',
          note: 'Not',
          status: 'bekliyor',
          resolution_note: null,
          created_at: '2026-08-01T10:00:00.000Z',
          resolved_at: null,
          topic: 'saglik',
          children: { first_name: 'Zeynep', last_name: 'Aydın' },
          guardians: { full_name: 'Fatma Aydın' },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchKvkkTalepleri('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('kvkk_requests');
    expect(builder.select).toHaveBeenCalledWith(
      'id,child_id,guardian_id,request_type,note,status,resolution_note,created_at,resolved_at,topic,children(first_name,last_name),guardians(full_name)',
    );
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.order).toHaveBeenNthCalledWith(1, 'status', { ascending: true });
    expect(builder.order).toHaveBeenNthCalledWith(2, 'created_at', { ascending: false });

    expect(result).toEqual([
      {
        id: 'req-1',
        childId: 'child-1',
        childFirstName: 'Zeynep',
        childLastName: 'Aydın',
        guardianFullName: 'Fatma Aydın',
        guardianId: 'guardian-1',
        requestType: 'silme',
        note: 'Not',
        status: 'bekliyor',
        resolutionNote: null,
        createdAt: '2026-08-01T10:00:00.000Z',
        resolvedAt: null,
        topic: 'saglik',
      },
    ]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchKvkkTalepleri('org-1')).rejects.toThrow('boom');
  });
});

describe('resolveKvkkRequest', () => {
  it("resolve_kvkk_request RPC'sini p_ önekli TAM payload'la çağırır", async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await resolveKvkkRequest({
      organizationId: 'org-1',
      requestId: 'req-1',
      status: 'islendi',
      resolutionNote: 'İşlem tamamlandı.',
    });

    expect(mockedRpc).toHaveBeenCalledWith('resolve_kvkk_request', {
      p_org: 'org-1',
      p_request: 'req-1',
      p_status: 'islendi',
      p_resolution_note: 'İşlem tamamlandı.',
    });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_girdi' } } as never);

    await expect(
      resolveKvkkRequest({ organizationId: 'org-1', requestId: 'req-1', status: 'reddedildi', resolutionNote: 'Not' }),
    ).rejects.toThrow('gecersiz_girdi');
  });
});

// Y4-3 F6 — yöneticinin talep kaydı (record_kvkk_request).
describe('recordKvkkRequest', () => {
  it("record_kvkk_request RPC'sini altı p_ anahtarıyla çağırır ve talep kimliğini döner", async () => {
    mockedRpc.mockResolvedValue({ data: 'req-yeni', error: null } as never);

    const id = await recordKvkkRequest({
      organizationId: 'org-1',
      guardianId: 'g-1',
      childId: 'c-1',
      requestType: 'duzeltme',
      note: 'Telefon numarası değişti.',
      topic: 'iletisim',
    });

    expect(id).toBe('req-yeni');
    expect(mockedRpc).toHaveBeenCalledWith('record_kvkk_request', {
      p_org: 'org-1',
      p_guardian: 'g-1',
      p_child: 'c-1',
      p_type: 'duzeltme',
      p_note: 'Telefon numarası değişti.',
      p_topic: 'iletisim',
    });
  });

  it('çocuk, not ve konu boşken null gönderir', async () => {
    mockedRpc.mockResolvedValue({ data: 'req-yeni', error: null } as never);

    await recordKvkkRequest({
      organizationId: 'org-1',
      guardianId: 'g-1',
      childId: null,
      requestType: 'silme',
      note: null,
      topic: null,
    });

    expect(mockedRpc).toHaveBeenCalledWith('record_kvkk_request', {
      p_org: 'org-1',
      p_guardian: 'g-1',
      p_child: null,
      p_type: 'silme',
      p_note: null,
      p_topic: null,
    });
  });

  it('hata durumunda Error(error.message) fırlatır; zaten_var sade metne çevrilir', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'zaten_var' } } as never);

    const sonuc = recordKvkkRequest({
      organizationId: 'org-1',
      guardianId: 'g-1',
      childId: null,
      requestType: 'silme',
      note: null,
      topic: null,
    });

    await expect(sonuc).rejects.toThrow('zaten_var');
    expect(mapKvkkTalepKaydiError(new Error('zaten_var'))).toBe('Bu veli için aynı türde bekleyen bir talep zaten var.');
  });
});
