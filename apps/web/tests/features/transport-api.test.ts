// apps/web/tests/features/transport-api.test.ts
// features/transport/api.ts birim testleri (Görev 7 — Fix turu 1, incelemeci
// Important). health-api.test.ts'teki AYNI kalıp: `supabase.rpc`
// module-seviyesinde mock'lanır, GERÇEK saveServiceRoute çağrılır. Bu
// dosyanın ANA gerekçesi: routes/transport/index.tsx'i tüketen
// tests/routes/transport.test.tsx `features/transport/api`'yi
// module-seviyesinde mock'luyor (route testinin kendi mutation akışını
// izole etmek için) — bu yüzden saveServiceRoute'un GERÇEK gövdesindeki
// (api.ts CAPACITY LANDMINE yorumu) "capacity undefined'ken p_data'da HİÇ
// anahtar OLMAMASI" davranışı o testte HİÇ ÇALIŞTIRILMIYORDU.
//
// KRİTİK METODOLOJİ NOTU (bu dosyayı yazarken keşfedildi — ilk taslak
// YANLIŞTI): `supabase.rpc` mock'landığı için `mockedRpc.mock.calls[0]`
// GERÇEK ağ isteğine ASLA dönüşmeyen, JSON.stringify'dan ÖNCEKİ ham JS
// nesnesini yakalar. `{ capacity: undefined }` biçiminde AÇIKÇA atanmış bir
// alan, JS'te `Object.prototype.hasOwnProperty.call(obj, 'capacity')`
// sorgusuna HÂLÂ `true` döner (yalnız `JSON.stringify` bu anahtarı SİLER) —
// yani ham nesne üzerinde `hasOwnProperty`/`'capacity' in obj` kontrolü
// YANILTICI (her zaman true, landmine'ı YAKALAMAZ). Bu yüzden burada iki
// AYRI, doğru katmanda doğrulama yapılır:
//   (1) DEĞER kontrolü — `params.p_data.capacity` GERÇEKTEN `undefined`
//       (asla `null` DEĞİL) — `capacity: input.capacity ?? null`
//       regresyonunu YAKALAR (undefined !== null).
//   (2) TEL (wire) kontrolü — `JSON.parse(JSON.stringify(params.p_data))`
//       (supabase-js'in rpc() gövdesinin GERÇEKTE yaptığı serileştirme)
//       SONRASI `capacity` anahtarı HİÇ YOK — bu, "anahtar OMIT edilir"
//       iddiasının doğrudan, sahte-pozitif VERMEYEN kanıtı.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { GuzergahInput } from '@shared/transport';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn(),
    from: vi.fn(),
  },
}));

import { supabase } from '../../src/lib/supabase';
import {
  saveServiceRoute,
  fetchRouteChildCounts,
  fetchServiceRoutes,
  fetchTransportChildren,
  transportKeys,
} from '../../src/features/transport/api';

const mockedRpc = vi.mocked(supabase.rpc);
const mockedFrom = vi.mocked(supabase.from);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('transportKeys.list/children — G20 Faz 5A koşullu atlama', () => {
  it('kampus verilmeyince kısa (önek) anahtar döner', () => {
    expect(transportKeys.list('org-1')).toEqual(['org', 'org-1', 'transport', 'list']);
    expect(transportKeys.children('org-1')).toEqual(['org', 'org-1', 'transport', 'children']);
  });

  it('kampus verilince anahtarın SON parçası olur', () => {
    expect(transportKeys.list('org-1', 'loc-2')).toEqual(['org', 'org-1', 'transport', 'list', 'loc-2']);
    expect(transportKeys.children('org-1', 'loc-2')).toEqual(['org', 'org-1', 'transport', 'children', 'loc-2']);
  });
});

describe('fetchServiceRoutes/fetchTransportChildren — G20 Faz 5A kampüs filtresi', () => {
  function makeSelfReturningBuilder(result: { data: unknown; error: unknown }) {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      is: vi.fn(),
      order: vi.fn().mockResolvedValue(result),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.is.mockReturnValue(builder);
    return builder;
  }

  it('fetchServiceRoutes: locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchServiceRoutes('org-1', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('fetchServiceRoutes: locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchServiceRoutes('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });

  it('fetchTransportChildren: locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchTransportChildren('org-1', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('fetchTransportChildren: locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchTransportChildren('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });
});

const TAM_GIRDI: GuzergahInput = {
  name: 'Sabah Servisi',
  plate: '34 ABC 123',
  phone: '5551112233',
  capacity: 12,
  active: true,
};

interface SaveServiceRouteParams {
  p_org: string;
  p_route: string | null;
  p_data: Record<string, unknown>;
}

function lastCallParams(): SaveServiceRouteParams {
  const call = mockedRpc.mock.calls.at(-1);
  if (!call) throw new Error('supabase.rpc hiç çağrılmadı');
  return call[1] as SaveServiceRouteParams;
}

describe('saveServiceRoute — CAPACITY LANDMINE regresyon kilidi', () => {
  it('capacity TANIMSIZ (undefined) iken p_data.capacity DEĞERİ undefined\'dır (asla null DEĞİL — `?? null` regresyonunu yakalar)', async () => {
    mockedRpc.mockResolvedValue({ data: 'route-1', error: null } as never);

    await saveServiceRoute('org-1', null, { ...TAM_GIRDI, capacity: undefined });

    const { p_data } = lastCallParams();
    expect(p_data.capacity).toBeUndefined();
    expect(p_data.capacity).not.toBeNull();
  });

  it('capacity TANIMSIZ (undefined) iken JSON.stringify SONRASI (supabase-js\'in GERÇEKTE gönderdiği tel-üstü gövde) p_data\'da "capacity" anahtarı HİÇ YOK', async () => {
    mockedRpc.mockResolvedValue({ data: 'route-1', error: null } as never);

    await saveServiceRoute('org-1', null, { ...TAM_GIRDI, capacity: undefined });

    const { p_data } = lastCallParams();
    // JSON.stringify undefined-değerli anahtarları OMIT eder — supabase-js
    // rpc() gövdesinin gerçek davranışı. Ham JS nesnesinde `hasOwnProperty`
    // BİLEREK KULLANILMAZ (yukarıdaki dosya başlığı notuna bkz. — yanıltıcı).
    const telUstuGovde = JSON.parse(JSON.stringify(p_data)) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(telUstuGovde, 'capacity')).toBe(false);
    expect('capacity' in telUstuGovde).toBe(false);
  });

  it('capacity DOLU (12) iken hem ham değer hem tel-üstü gövdede sayı olarak (dönüşümsüz) kalır', async () => {
    mockedRpc.mockResolvedValue({ data: 'route-1', error: null } as never);

    await saveServiceRoute('org-1', null, { ...TAM_GIRDI, capacity: 12 });

    const { p_data } = lastCallParams();
    expect(p_data.capacity).toBe(12);

    const telUstuGovde = JSON.parse(JSON.stringify(p_data)) as Record<string, unknown>;
    expect(telUstuGovde.capacity).toBe(12);
  });

  it('regresyon kanıtı: capacity `?? null` İLE yazılsaydı bu test AŞAĞIDAKİ gibi BAŞARISIZ olurdu (belgeleme amaçlı ters-kanıt)', async () => {
    mockedRpc.mockResolvedValue({ data: 'route-1', error: null } as never);

    await saveServiceRoute('org-1', null, { ...TAM_GIRDI, capacity: undefined });

    const { p_data } = lastCallParams();
    // `capacity: input.capacity ?? null` yazılsaydı p_data.capacity===null
    // olurdu — bu satır o regresyonu YAKALAR (şu an geçiyor çünkü kod DOĞRU).
    expect(p_data.capacity === null).toBe(false);
  });
});

describe('saveServiceRoute — diğer alanlar (capacity dışı, kısa doğrulama)', () => {
  it('name/active BİREBİR taşınır; plate/phone boş-string → null normalize edilir', async () => {
    mockedRpc.mockResolvedValue({ data: 'route-1', error: null } as never);

    await saveServiceRoute('org-1', null, {
      name: 'Öğle Servisi',
      plate: '',
      phone: '',
      capacity: undefined,
      active: true,
    });

    expect(mockedRpc).toHaveBeenCalledWith('save_service_route', {
      p_org: 'org-1',
      p_route: null,
      p_data: {
        name: 'Öğle Servisi',
        plate: null,
        // G21 Devir kapanışı B ADIM 1 — YENİ `locationId` alanı, plate/phone
        // İLE AYNI boş-string→null normalizasyonu (girdi hiç vermedi →
        // `input.locationId || null` → null).
        locationId: null,
        phone: null,
        capacity: undefined,
        active: true,
      },
    });
  });

  it('p_route DOLUYSA (update modu) AYNI p_route parametresiyle çağrılır', async () => {
    mockedRpc.mockResolvedValue({ data: 'route-1', error: null } as never);

    await saveServiceRoute('org-1', 'route-1', TAM_GIRDI);

    expect(mockedRpc).toHaveBeenCalledWith(
      'save_service_route',
      expect.objectContaining({ p_org: 'org-1', p_route: 'route-1' }),
    );
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_girdi' } } as never);

    await expect(saveServiceRoute('org-1', null, TAM_GIRDI)).rejects.toThrow('gecersiz_girdi');
  });
});

// v1.1 sertleştirme paketi Görev 1 — get_org_route_child_counts istemci
// kablosu. D4-G7 asimetri kapanışı: İSTEMCİ sayımı (rotayaAtanmisCocuklar +
// children_select RLS) teacher'da EKSİK kümeydi; fetchRouteChildCounts
// org-tüm SECURITY DEFINER RPC'sinden bir Map<route_id, count> döner —
// bileşen tüketimindeki `counts.get(route.id) ?? 0` fallback davranışı
// tests/routes/transport.test.tsx'te (gerçek tüketici, guzergah-listesi.tsx)
// AYRICA kilitlenir; burada YALNIZ api.ts katmanının kendi sözleşmesi
// (rpc çağrısı → dizi → Map dönüşümü + hata fırlatma) test edilir.
describe('fetchRouteChildCounts — rpc dizisi → Map dönüşümü', () => {
  it('rpc [{route_id, cocuk_sayisi}] dizisini Map<route_id, cocuk_sayisi>\'e çevirir; locationId verilmezse p_location=null', async () => {
    mockedRpc.mockResolvedValue({
      data: [
        { route_id: 'route-1', cocuk_sayisi: 2 },
        { route_id: 'route-2', cocuk_sayisi: 0 },
      ],
      error: null,
    } as never);

    const result = await fetchRouteChildCounts('org-1');

    expect(mockedRpc).toHaveBeenCalledWith('get_org_route_child_counts', { p_org: 'org-1', p_location: null });
    expect(result).toBeInstanceOf(Map);
    expect(result.get('route-1')).toBe(2);
    expect(result.get('route-2')).toBe(0);
    expect(result.size).toBe(2);
  });

  // G21 Devir kapanışı A — opsiyonel locationId parametresi.
  it('locationId verilince p_location o değeri taşır (skaler parametre, get_drivers p_location İLE AYNI kalıp — jsonb tuzağı YOK)', async () => {
    mockedRpc.mockResolvedValue({ data: [], error: null } as never);

    await fetchRouteChildCounts('org-1', 'loc-1');

    expect(mockedRpc).toHaveBeenCalledWith('get_org_route_child_counts', { p_org: 'org-1', p_location: 'loc-1' });
  });

  it('rpc boş dizi dönerse boş Map döner (route yoksa .get() undefined — tüketici fallback 0 uygular)', async () => {
    mockedRpc.mockResolvedValue({ data: [], error: null } as never);

    const result = await fetchRouteChildCounts('org-1');

    expect(result.size).toBe(0);
    expect(result.get('herhangi-bir-route')).toBeUndefined();
  });

  it('hata durumunda Error(error.message) fırlatır (ham Postgres hatası sızdırmaz — "yetkisiz" kanonik kod AYNEN taşınır)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(fetchRouteChildCounts('org-1')).rejects.toThrow('yetkisiz');
  });
});

describe('transportKeys.counts — G21 Devir kapanışı A koşullu atlama (list/children İLE AYNI kalıp)', () => {
  it('kampus verilmeyince kısa (önek) anahtar döner', () => {
    expect(transportKeys.counts('org-1')).toEqual(['org', 'org-1', 'transport', 'counts']);
  });

  it('kampus verilince anahtarın SON parçası olur', () => {
    expect(transportKeys.counts('org-1', 'loc-2')).toEqual(['org', 'org-1', 'transport', 'counts', 'loc-2']);
  });
});
