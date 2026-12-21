// apps/web/tests/features/guardians-api.test.ts — G68 Dalga B Görev 1
// (Sonnet-A; görev kartı adım 12/13). Kalıp: distribution-api.test.ts
// (module-yüzeyi `vi.mock('../../src/lib/supabase', …)` + kendini döndüren
// builder) + children-api.test.ts (`makeBuilder`, `not.toContain` sütun
// izni kanıtı, İ/ı arama testi, keyset cursor testi).
//
// KIRMIZI-ÖNCE KANITI: bu dosya ilk yazıldığında `src/features/guardians/
// api.ts` henüz yoktu — `npx vitest run` modül bulunamadı hatasıyla KIRMIZI
// döndü; api.ts + messages.ts yazıldıktan sonra YEŞİL.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { rpc: vi.fn(), from: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import {
  guardianKeys,
  fetchGuardiansPage,
  fetchGuardianDetail,
  updateGuardian,
  linkGuardianChild,
  unlinkGuardianChild,
  fetchChildContactsPage,
  fetchGuardiansCount,
  fetchPendingContactsCount,
  mapGuardianError,
} from '../../src/features/guardians/api';
import { GUARDIANS_METIN } from '../../src/features/guardians/messages';
import { CONTACTS_METIN } from '../../src/features/contacts/messages';

const mockedRpc = vi.mocked(supabase.rpc);
const mockedFrom = vi.mocked(supabase.from);

// Kendini döndüren query builder — children-api.test.ts:makeBuilder İLE AYNI
// gerekçe (opsiyonel adım sayısı zincir derinliğini test-zamanında bilinmez
// kılar): select/eq/is/or/not/order HER ZAMAN builder'ın kendisini döner,
// `limit`/`maybeSingle` sonuçla resolve eden Promise döner.
function makeBuilder(result: { data: unknown; error: unknown }) {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    not: vi.fn(),
    or: vi.fn(),
    order: vi.fn(),
    limit: vi.fn().mockResolvedValue(result),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
  builder.select.mockReturnValue(builder);
  builder.eq.mockReturnValue(builder);
  builder.is.mockReturnValue(builder);
  builder.not.mockReturnValue(builder);
  builder.or.mockReturnValue(builder);
  builder.order.mockReturnValue(builder);
  return builder;
}

// `fetchGuardiansCount`/`fetchPendingContactsCount` `.limit()`/`.maybeSingle()`
// ÇAĞIRMAZ — zincirin SON adımı (`.is(...)`/`.eq(...)`) doğrudan `await`
// edilir. `makeBuilder` bu yüzden UYMAZ (hiçbir chain metodu Promise
// döndürmüyor) — attendance-alerts-api.test.ts:makeBuilder İLE AYNI
// "kendisi thenable" kalıbı: HER chain adımı builder'ın kendisini döner,
// builder'ın KENDİSİ `.then()` taşır.
function makeCountBuilder(result: { count: number | null; error: unknown }) {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  builder.select.mockReturnValue(builder);
  builder.eq.mockReturnValue(builder);
  builder.is.mockReturnValue(builder);
  return builder;
}

beforeEach(() => {
  vi.resetAllMocks();
});

const GUARDIAN_SELECT =
  'id,full_name,phone,email,address,created_at,' +
  'child_guardians(relation,is_primary,can_pickup,is_emergency_contact,is_legal_representative,receives_notifications,' +
  'children(id,first_name,last_name,status,classes(name)))';

const GUARDIAN_SELECT_SINIF_SUZGECLI =
  'id,full_name,phone,email,address,created_at,' +
  'child_guardians(relation,is_primary,can_pickup,is_emergency_contact,is_legal_representative,receives_notifications,' +
  'children(id,first_name,last_name,status,classes(name))),' +
  'sinif_suzgeci:child_guardians!inner(children!inner(class_id))';

const BOS_FILTRE = { search: '', classId: null, cokCocuk: false };

describe('guardianKeys', () => {
  it('4 üretici + hepsi ["org", orgId, "guardians"] önekiyle başlar', () => {
    expect(guardianKeys.all('org-1')).toEqual(['org', 'org-1', 'guardians']);
    expect(guardianKeys.list('org-1', BOS_FILTRE)).toEqual(['org', 'org-1', 'guardians', 'list', BOS_FILTRE]);
    expect(guardianKeys.detail('org-1', 'g1')).toEqual(['org', 'org-1', 'guardians', 'detail', 'g1']);
    const contactFiltre = { status: null, search: '' };
    expect(guardianKeys.contacts('org-1', contactFiltre)).toEqual([
      'org',
      'org-1',
      'guardians',
      'contacts',
      contactFiltre,
    ]);
    for (const anahtar of [
      guardianKeys.all('org-1'),
      guardianKeys.list('org-1', BOS_FILTRE),
      guardianKeys.detail('org-1', 'g1'),
      guardianKeys.contacts('org-1', contactFiltre),
    ]) {
      expect(anahtar.slice(0, 3)).toEqual(['org', 'org-1', 'guardians']);
    }
  });

  // G68-F2 — sekme sayaçları: `count`/`contactsCount` `all(orgId)` ÖNEKİYLE
  // kurulur (guardianKeys yorumu) — invalidateOrtak/invalidateKisiOrtak'ın
  // `guardianKeys.all` invalidasyonu bu iki anahtarı da KISMİ eşleşmeyle
  // kapsasın diye.
  it('count/contactsCount guardianKeys.all(orgId) önekiyle kurulur', () => {
    expect(guardianKeys.count('org-1')).toEqual(['org', 'org-1', 'guardians', 'count']);
    expect(guardianKeys.contactsCount('org-1')).toEqual(['org', 'org-1', 'guardians', 'contacts-count']);
    expect(guardianKeys.count('org-1').slice(0, 3)).toEqual(guardianKeys.all('org-1'));
    expect(guardianKeys.contactsCount('org-1').slice(0, 3)).toEqual(guardianKeys.all('org-1'));
  });
});

describe('fetchGuardiansPage', () => {
  it('temel sorgu: select TAM eşleşir (national_id/occupation YOK), org+deleted_at HER ZAMAN, filtresiz or() ÇAĞRILMAZ', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchGuardiansPage('org-1', BOS_FILTRE, null);

    expect(mockedFrom).toHaveBeenCalledWith('guardians');
    expect(builder.select).toHaveBeenCalledWith(GUARDIAN_SELECT);
    expect(builder.select.mock.calls[0][0]).not.toContain('national_id');
    expect(builder.select.mock.calls[0][0]).not.toContain('occupation');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(builder.or).not.toHaveBeenCalled();
    expect(builder.not).not.toHaveBeenCalled();
  });

  it('arama "irem" iken or() içine full_name/phone/email × İ/ı varyantları kurulur', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchGuardiansPage('org-1', { ...BOS_FILTRE, search: 'irem' }, null);

    expect(builder.or).toHaveBeenCalledWith(
      'full_name.ilike."%irem%",phone.ilike."%irem%",email.ilike."%irem%",' +
        'full_name.ilike."%İrem%",phone.ilike."%İrem%",email.ilike."%İrem%"',
    );
  });

  it('yalnız boşluklardan oluşan search → or() ÇAĞRILMAZ (trim sonrası boş)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchGuardiansPage('org-1', { ...BOS_FILTRE, search: '   ' }, null);

    expect(builder.or).not.toHaveBeenCalled();
  });

  it('classId doluysa select TAM veri gömmesi + sinif_suzgeci takma adlı süzgeç gömmesini İÇERİR; eq() takma ada uygulanır', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchGuardiansPage('org-1', { ...BOS_FILTRE, classId: 'class-9' }, null);

    expect(builder.select).toHaveBeenCalledWith(GUARDIAN_SELECT_SINIF_SUZGECLI);
    const secilenSelect = builder.select.mock.calls[0][0] as string;
    // Takma adlı süzgeç dalı.
    expect(secilenSelect).toContain('sinif_suzgeci:');
    expect(secilenSelect).toContain('child_guardians!inner(');
    expect(secilenSelect).toContain('children!inner(');
    // TAM veri dalı — GUARDIAN_SELECT İLE AYNI, takma adsız, `!inner` YOK
    // (G68-F2: sınıf süzgeci artık `cocuklar`ı DARALTMAZ).
    expect(secilenSelect).toContain(
      'child_guardians(relation,is_primary,can_pickup,is_emergency_contact,is_legal_representative,receives_notifications,',
    );
    // eq() ARTIK takma adlı dala uygulanır — veri dalına DEĞİL.
    expect(builder.eq).toHaveBeenCalledWith('sinif_suzgeci.children.class_id', 'class-9');
    expect(builder.eq).not.toHaveBeenCalledWith('child_guardians.children.class_id', 'class-9');
  });

  it('classId doluyken dahi cocuklar eşlemesi TÜM child_guardians öğelerini taşır (sinif_suzgeci veri dalını daraltmaz)', async () => {
    const builder = makeBuilder({
      data: [
        guardianRow({
          child_guardians: [
            {
              relation: 'anne',
              is_primary: true,
              can_pickup: true,
              is_emergency_contact: false,
              is_legal_representative: true,
              receives_notifications: true,
              children: { id: 'child-1', first_name: 'Ayşe', last_name: 'Yılmaz', status: 'active', classes: { name: 'Papatya' } },
            },
            {
              relation: 'anne',
              is_primary: false,
              can_pickup: true,
              is_emergency_contact: false,
              is_legal_representative: false,
              receives_notifications: true,
              children: { id: 'child-2', first_name: 'Can', last_name: 'Yılmaz', status: 'active', classes: { name: 'Menekşe' } },
            },
          ],
        }),
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const { rows } = await fetchGuardiansPage('org-1', { ...BOS_FILTRE, classId: 'class-papatya' }, null);
    expect(rows[0].cocuklar).toHaveLength(2);
    expect(rows[0].cocuklar.map((c) => c.childId)).toEqual(['child-1', 'child-2']);
  });

  // Y4-9c — davet kalktı: veli sorgusu `invitations` tablosuna da `user_id` sütununa da bakmaz.
  it('select dizesi (sınıf süzgeçli ve süzgeçsiz) invitations ve user_id İÇERMEZ', async () => {
    for (const classId of [null, 'class-9']) {
      const builder = makeBuilder({ data: [], error: null });
      mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

      await fetchGuardiansPage('org-1', { ...BOS_FILTRE, classId }, null);

      const secilenSelect = builder.select.mock.calls[0][0] as string;
      expect(secilenSelect).not.toContain('invitations');
      expect(secilenSelect).not.toContain('user_id');
    }
  });

  it('cursor verilirse keyset or() ifadesi birebir kurulur + order ×2 + limit 25', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchGuardiansPage('org-1', BOS_FILTRE, { createdAt: '2026-09-01T10:00:00Z', id: 'g-9' });

    expect(builder.or).toHaveBeenCalledWith(
      'created_at.lt.2026-09-01T10:00:00Z,and(created_at.eq.2026-09-01T10:00:00Z,id.lt.g-9)',
    );
    expect(builder.order).toHaveBeenNthCalledWith(1, 'created_at', { ascending: false });
    expect(builder.order).toHaveBeenNthCalledWith(2, 'id', { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(25);
  });

  function guardianRow(overrides: Record<string, unknown> = {}) {
    return {
      id: 'g1',
      full_name: 'Ayşe Yılmaz',
      phone: '5551234567',
      email: 'ayse@ornek.com',
      address: null,
      created_at: '2026-09-01T10:00:00Z',
      child_guardians: [],
      ...overrides,
    };
  }

  // Y4-9c — satır yalnız kayıt alanlarını taşır; hesap / davet durumu türetilmez.
  it('satır eşlemesi: yalnız kimlik, iletişim, adres, çocuklar ve kayıt tarihi (fazla alan YOK)', async () => {
    const builder = makeBuilder({ data: [guardianRow()], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const { rows } = await fetchGuardiansPage('org-1', BOS_FILTRE, null);
    expect(rows).toEqual([
      {
        id: 'g1',
        fullName: 'Ayşe Yılmaz',
        phone: '5551234567',
        email: 'ayse@ornek.com',
        address: null,
        cocuklar: [],
        createdAt: '2026-09-01T10:00:00Z',
      },
    ]);
  });

  // Y4-9c — üç süzgeç birlikte: arama ve sınıf sunucuda, "birden çok çocuk" sayfa içinde; iki sayfanın
  // toplamı eşleşen satırların tamamıdır ve ikinci sayfa ilk ham sayfanın imlecinden sürer.
  it('arama + sınıf + "birden çok çocuk" birlikte: iki sayfanın toplamı eşleşen tüm velilerdir', async () => {
    const bag = (id: string) => ({
      relation: 'anne',
      is_primary: true,
      can_pickup: true,
      is_emergency_contact: false,
      is_legal_representative: true,
      receives_notifications: true,
      children: { id, first_name: 'A', last_name: 'B', status: 'active', classes: null },
    });
    // 30 ham satır; çift numaralılar iki çocuklu → 15 eşleşme (ilk sayfada 13, ikincide 2).
    const ham = Array.from({ length: 30 }, (_, i) =>
      guardianRow({
        id: `g-${i}`,
        created_at: `2026-08-${String(30 - i).padStart(2, '0')}T00:00:00Z`,
        child_guardians: i % 2 === 0 ? [bag(`${i}-1`), bag(`${i}-2`)] : [bag(`${i}-1`)],
      }),
    );
    const filtre = { search: 'irem', classId: 'class-9', cokCocuk: true };
    const ilk = makeBuilder({ data: ham.slice(0, 25), error: null });
    const ikinci = makeBuilder({ data: ham.slice(25), error: null });
    mockedFrom
      .mockReturnValueOnce(ilk as unknown as ReturnType<typeof supabase.from>)
      .mockReturnValueOnce(ikinci as unknown as ReturnType<typeof supabase.from>);

    const sayfa1 = await fetchGuardiansPage('org-1', filtre, null);
    const sayfa2 = await fetchGuardiansPage('org-1', filtre, sayfa1.nextCursor);

    expect(sayfa1.nextCursor).toEqual({ createdAt: '2026-08-06T00:00:00Z', id: 'g-24' });
    expect(sayfa2.nextCursor).toBeNull();
    expect([...sayfa1.rows, ...sayfa2.rows].map((r) => r.id)).toEqual(
      Array.from({ length: 15 }, (_, i) => `g-${i * 2}`),
    );
    for (const builder of [ilk, ikinci]) {
      expect(builder.eq).toHaveBeenCalledWith('sinif_suzgeci.children.class_id', 'class-9');
      expect(builder.or).toHaveBeenCalledWith(expect.stringContaining('full_name.ilike."%irem%"'));
      expect(builder.is.mock.calls).toEqual([['deleted_at', null]]);
      expect(builder.not).not.toHaveBeenCalled();
    }
    expect(ikinci.or).toHaveBeenCalledWith(
      'created_at.lt.2026-08-06T00:00:00Z,and(created_at.eq.2026-08-06T00:00:00Z,id.lt.g-24)',
    );
  });

  it('cocuklar eşlemesi: ad birleşimi, sinifAd null, bayraklar doğru eşlenir; children=null öğe SÜZÜLÜR', async () => {
    const builder = makeBuilder({
      data: [
        guardianRow({
          child_guardians: [
            {
              relation: 'anne',
              is_primary: true,
              can_pickup: true,
              is_emergency_contact: false,
              is_legal_representative: true,
              receives_notifications: true,
              children: { id: 'child-1', first_name: 'Elif', last_name: 'Yılmaz', status: 'active', classes: { name: 'Papatya' } },
            },
            {
              relation: 'baba',
              is_primary: false,
              can_pickup: true,
              is_emergency_contact: false,
              is_legal_representative: false,
              receives_notifications: true,
              children: { id: 'child-2', first_name: 'Can', last_name: 'Yılmaz', status: 'active', classes: null },
            },
            {
              // children null → non-null assertion YOK, öğe elenir.
              relation: 'vasi',
              is_primary: false,
              can_pickup: false,
              is_emergency_contact: false,
              is_legal_representative: false,
              receives_notifications: false,
              children: null,
            },
          ],
        }),
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const { rows } = await fetchGuardiansPage('org-1', BOS_FILTRE, null);
    expect(rows[0].cocuklar).toEqual([
      {
        childId: 'child-1',
        ad: 'Elif Yılmaz',
        sinifAd: 'Papatya',
        status: 'active',
        relation: 'anne',
        isPrimary: true,
        isLegal: true,
        canPickup: true,
        isEmergency: false,
        receivesNotifications: true,
      },
      {
        childId: 'child-2',
        ad: 'Can Yılmaz',
        sinifAd: null,
        status: 'active',
        relation: 'baba',
        isPrimary: false,
        isLegal: false,
        canPickup: true,
        isEmergency: false,
        receivesNotifications: true,
      },
    ]);
  });

  it('nextCursor: TAM 25 ham satır → son satırdan kurulur; 24 → null', async () => {
    const satir25 = Array.from({ length: 25 }, (_, i) => guardianRow({ id: `g-${i}`, created_at: `2026-09-${String(i + 1).padStart(2, '0')}T00:00:00Z` }));
    const builder25 = makeBuilder({ data: satir25, error: null });
    mockedFrom.mockReturnValue(builder25 as unknown as ReturnType<typeof supabase.from>);
    const sayfa25 = await fetchGuardiansPage('org-1', BOS_FILTRE, null);
    expect(sayfa25.nextCursor).toEqual({ createdAt: '2026-09-25T00:00:00Z', id: 'g-24' });

    const satir24 = Array.from({ length: 24 }, (_, i) => guardianRow({ id: `g-${i}` }));
    const builder24 = makeBuilder({ data: satir24, error: null });
    mockedFrom.mockReturnValue(builder24 as unknown as ReturnType<typeof supabase.from>);
    const sayfa24 = await fetchGuardiansPage('org-1', BOS_FILTRE, null);
    expect(sayfa24.nextCursor).toBeNull();
  });

  it('cokCocuk sayfa-içi süzgeci: tek-çocuklu satırları ELER ama nextCursor HAM 25 satırdan kurulduğu için DEĞİŞMEZ', async () => {
    const tekCocuklu = (id: string, createdAt: string) =>
      guardianRow({
        id,
        created_at: createdAt,
        child_guardians: [
          {
            relation: 'anne',
            is_primary: true,
            can_pickup: true,
            is_emergency_contact: false,
            is_legal_representative: true,
            receives_notifications: true,
            children: { id: `${id}-child`, first_name: 'A', last_name: 'B', status: 'active', classes: null },
          },
        ],
      });
    const satir25 = Array.from({ length: 25 }, (_, i) => tekCocuklu(`g-${i}`, `2026-09-${String(i + 1).padStart(2, '0')}T00:00:00Z`));
    const builder = makeBuilder({ data: satir25, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const sayfa = await fetchGuardiansPage('org-1', { ...BOS_FILTRE, cokCocuk: true }, null);
    expect(sayfa.rows).toEqual([]);
    expect(sayfa.nextCursor).toEqual({ createdAt: '2026-09-25T00:00:00Z', id: 'g-24' });
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchGuardiansPage('org-1', BOS_FILTRE, null)).rejects.toThrow('boom');
  });
});

describe('fetchGuardianDetail', () => {
  it('maybeSingle ile TEKİL kayıt döner (inner-join YOK, aynı GUARDIAN_SELECT)', async () => {
    const builder = makeBuilder({
      data: {
        id: 'g1',
        full_name: 'Ayşe Yılmaz',
        phone: '5551234567',
        email: null,
        address: null,
        created_at: '2026-09-01T10:00:00Z',
        child_guardians: [],
      },
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const row = await fetchGuardianDetail('org-1', 'g1');

    expect(builder.select).toHaveBeenCalledWith(GUARDIAN_SELECT);
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('id', 'g1');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(row?.id).toBe('g1');
  });

  it('data null dönerse null döner', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const row = await fetchGuardianDetail('org-1', 'g-yok');
    expect(row).toBeNull();
  });
});

describe('RPC sarmalayıcıları', () => {
  it('updateGuardian → update_guardian(p) snake_case gövde', async () => {
    mockedRpc.mockResolvedValue({ data: { guardian_id: 'g1' }, error: null } as never);

    await updateGuardian({
      organizationId: 'org-1',
      guardianId: 'g1',
      fullName: 'Ayşe Yılmaz',
      phone: '5551234567',
      email: 'ayse@ornek.com',
      address: null,
    });

    expect(mockedRpc).toHaveBeenCalledWith('update_guardian', {
      p: {
        organization_id: 'org-1',
        guardian_id: 'g1',
        full_name: 'Ayşe Yılmaz',
        phone: '5551234567',
        email: 'ayse@ornek.com',
        address: null,
      },
    });
  });

  it('linkGuardianChild → link_guardian_child(p) snake_case gövde + child_guardian_id döner', async () => {
    mockedRpc.mockResolvedValue({ data: { child_guardian_id: 'cg-1' }, error: null } as never);

    const sonuc = await linkGuardianChild({
      organizationId: 'org-1',
      guardianId: 'g1',
      childId: 'child-1',
      relation: 'baba',
      isPrimary: false,
      canPickup: true,
      isEmergency: false,
      isLegal: false,
      receivesNotifications: true,
    });

    expect(mockedRpc).toHaveBeenCalledWith('link_guardian_child', {
      p: {
        organization_id: 'org-1',
        guardian_id: 'g1',
        child_id: 'child-1',
        relation: 'baba',
        is_primary: false,
        can_pickup: true,
        is_emergency_contact: false,
        is_legal_representative: false,
        receives_notifications: true,
      },
    });
    expect(sonuc).toBe('cg-1');
  });

  it('unlinkGuardianChild → unlink_guardian_child(p) snake_case gövde', async () => {
    mockedRpc.mockResolvedValue({ data: { ok: true }, error: null } as never);

    await unlinkGuardianChild({ organizationId: 'org-1', guardianId: 'g1', childId: 'child-1' });

    expect(mockedRpc).toHaveBeenCalledWith('unlink_guardian_child', {
      p: { organization_id: 'org-1', guardian_id: 'g1', child_id: 'child-1' },
    });
  });

  it('RPC hata dönerse Error(error.message) fırlatır (üçü de)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'telefon_kullanimda' } } as never);
    await expect(
      updateGuardian({ organizationId: 'org-1', guardianId: 'g1', fullName: 'A', phone: '5551234567', email: null, address: null }),
    ).rejects.toThrow('telefon_kullanimda');
  });
});

describe('fetchChildContactsPage', () => {
  const BOS_CONTACT_FILTRE = { status: null, search: '' };

  it('temel sorgu: select TAM eşleşir + organization_id filtresi; status/arama YOKSA eklenmez', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildContactsPage('org-1', BOS_CONTACT_FILTRE, null);

    expect(mockedFrom).toHaveBeenCalledWith('child_contacts');
    expect(builder.select).toHaveBeenCalledWith(
      'id,child_id,name,relationship,phone,can_pickup,status,resolution_note,requested_by,created_at,children(first_name,last_name,classes(name))',
    );
    // Dalga B Opus bulgusu (1) — `requested_by` seçilir (kisiler.sutunlar.
    // talepEden sütununun kaynağı; child_contacts'te sütun kısıtı YOK).
    expect(builder.select.mock.calls[0][0]).toContain('requested_by');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).not.toHaveBeenCalledWith('status', expect.anything());
    expect(builder.or).not.toHaveBeenCalled();
  });

  it('status filtresi: eq(status, ...)', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildContactsPage('org-1', { status: 'pending', search: '' }, null);

    expect(builder.eq).toHaveBeenCalledWith('status', 'pending');
  });

  it('arama: or(name.ilike, phone.ilike) İ/ı varyantlarıyla', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildContactsPage('org-1', { status: null, search: 'irem' }, null);

    expect(builder.or).toHaveBeenCalledWith(
      'name.ilike."%irem%",phone.ilike."%irem%",name.ilike."%İrem%",phone.ilike."%İrem%"',
    );
  });

  it('eşleme: cocukAd birleşimi + sinifAd null (children null ise cocukAd boş dize)', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'c1',
          child_id: 'child-1',
          name: 'Zeynep Kaya',
          relationship: 'Teyze',
          phone: '5559876543',
          can_pickup: true,
          status: 'pending',
          resolution_note: null,
          requested_by: null,
          created_at: '2026-09-01T10:00:00Z',
          children: { first_name: 'Elif', last_name: 'Yılmaz', classes: { name: 'Papatya' } },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const { rows } = await fetchChildContactsPage('org-1', BOS_CONTACT_FILTRE, null);
    expect(rows[0].cocukAd).toBe('Elif Yılmaz');
    expect(rows[0].sinifAd).toBe('Papatya');
  });

  // Dalga B Opus bulgusu (1) — toContactRow: requested_by → talepEden.
  function contactRow(overrides: Record<string, unknown> = {}) {
    return {
      id: 'c1',
      child_id: 'child-1',
      name: 'Zeynep Kaya',
      relationship: 'Teyze',
      phone: '5559876543',
      can_pickup: true,
      status: 'pending',
      resolution_note: null,
      requested_by: null,
      created_at: '2026-09-01T10:00:00Z',
      children: null,
      ...overrides,
    };
  }

  it('talepEden türetimi: requested_by null → "personel" (şema yorumu: NULL = personel doğrudan ekledi)', async () => {
    const builder = makeBuilder({ data: [contactRow({ requested_by: null })], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const { rows } = await fetchChildContactsPage('org-1', BOS_CONTACT_FILTRE, null);
    expect(rows[0].talepEden).toBe('personel');
  });

  it('talepEden türetimi: requested_by dolu → "veli"', async () => {
    const builder = makeBuilder({ data: [contactRow({ requested_by: 'user-1' })], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const { rows } = await fetchChildContactsPage('org-1', BOS_CONTACT_FILTRE, null);
    expect(rows[0].talepEden).toBe('veli');
  });
});

describe('fetchGuardiansCount', () => {
  it("guardians tablosunda select('id',{count:'exact',head:true}) + organization_id + deleted_at is null okur", async () => {
    const builder = makeCountBuilder({ count: 4, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchGuardiansCount('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('guardians');
    expect(builder.select).toHaveBeenCalledWith('id', { count: 'exact', head: true });
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(result).toBe(4);
  });

  it('count null ise 0 döner', async () => {
    const builder = makeCountBuilder({ count: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    expect(await fetchGuardiansCount('org-1')).toBe(0);
  });

  it('hata durumunda Error(error.message) fırlatır (SESSİZCE 0 dönmez)', async () => {
    const builder = makeCountBuilder({ count: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    await expect(fetchGuardiansCount('org-1')).rejects.toThrow('boom');
  });
});

describe('fetchPendingContactsCount', () => {
  it("child_contacts tablosunda select('id',{count:'exact',head:true}) + organization_id + status='pending' okur", async () => {
    const builder = makeCountBuilder({ count: 2, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchPendingContactsCount('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('child_contacts');
    expect(builder.select).toHaveBeenCalledWith('id', { count: 'exact', head: true });
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('status', 'pending');
    expect(result).toBe(2);
  });

  it('count null ise 0 döner', async () => {
    const builder = makeCountBuilder({ count: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    expect(await fetchPendingContactsCount('org-1')).toBe(0);
  });

  it('hata durumunda Error(error.message) fırlatır (SESSİZCE 0 dönmez)', async () => {
    const builder = makeCountBuilder({ count: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    await expect(fetchPendingContactsCount('org-1')).rejects.toThrow('boom');
  });
});

describe('GUARDIANS_METIN.kisiler.suzgec — CONTACTS_METIN.durum referansı (Dalga B Opus bulgusu 2)', () => {
  it('bekleyen/onayli/reddedilen DEĞERLERİ CONTACTS_METIN.durum.{pending,approved,rejected} İLE AYNI REFERANS (kopya literal YOK)', () => {
    expect(GUARDIANS_METIN.kisiler.suzgec.bekleyen).toBe(CONTACTS_METIN.durum.pending);
    expect(GUARDIANS_METIN.kisiler.suzgec.onayli).toBe(CONTACTS_METIN.durum.approved);
    expect(GUARDIANS_METIN.kisiler.suzgec.reddedilen).toBe(CONTACTS_METIN.durum.rejected);
  });
});

describe('mapGuardianError', () => {
  const kodlar: Array<[string, string]> = [
    ['yetkisiz', GUARDIANS_METIN.hatalar.yetkisiz],
    ['gecersiz_girdi', GUARDIANS_METIN.hatalar.gecersiz_girdi],
    ['bulunamadi', GUARDIANS_METIN.hatalar.bulunamadi],
    ['telefon_kullanimda', GUARDIANS_METIN.hatalar.telefon_kullanimda],
    ['zaten_bagli', GUARDIANS_METIN.hatalar.zaten_bagli],
    ['son_temsilci', GUARDIANS_METIN.hatalar.son_temsilci],
    ['gecersiz_durum', GUARDIANS_METIN.hatalar.gecersiz_durum],
    ['veli_bagli', GUARDIANS_METIN.hatalar.veli_bagli],
    // Dalga B Opus bulgusu (5) — kişi mutasyonlarının (deleteChildContact/
    // resolveChildContact/updateChildContact) kodu.
    ['kayit_referansli', CONTACTS_METIN.hatalar.kayit_referansli],
  ];

  it.each(kodlar)('kod "%s" → beklenen Türkçe metin', (kod, beklenen) => {
    expect(mapGuardianError(new Error(kod))).toBe(beklenen);
  });

  it('bilinmeyen kod → hatalar.bilinmeyen', () => {
    expect(mapGuardianError(new Error('hic-bir-yere-uymayan-kod'))).toBe(GUARDIANS_METIN.hatalar.bilinmeyen);
  });
});
