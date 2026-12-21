// apps/web/tests/features/bulletins-api.test.ts
// G23 Faz 5 — features/bulletins/{api.ts,messages.ts} birim
// testleri. Kalıp: tests/features/media-api.test.ts (self-döndüren query
// builder + `functionsHttpError` + `renderHook` + QueryClientProvider +
// storage mock) + tests/features/drivers-api.test.ts (`rpc: vi.fn()` mock
// kalıbı).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
    functions: { invoke: vi.fn() },
    storage: { from: vi.fn() },
  },
}));

import { supabase } from '../../src/lib/supabase';
import { createQueryClient } from '../../src/lib/query';
import {
  bulletinKeys,
  fetchBulletinByDate,
  fetchBulletinChildNotes,
  saveBulletin,
  publishBulletin,
  deleteBulletin,
  guncellendiMi,
  bugunTarihIstanbul,
  oncekiGun,
  fetchBulletinPhotos,
  signBulletinPhotos,
  useBultenFotograflari,
  yukleBultenFotografi,
  silBultenFotografi,
  indirBultenFotografi,
  fetchMissingPhotoConsents,
  fetchBulletinSettings,
  saveBulletinSettings,
  BultenRizaHatasi,
  BULLETIN_PHOTO_ACCEPT_TYPES,
  BULLETIN_PHOTO_MAX_BYTES,
} from '../../src/features/bulletins/api';
import { BULTEN_METIN, mapBulletinError, rizaEksikUyarisi } from '../../src/features/bulletins/messages';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);
const mockedInvoke = vi.mocked(supabase.functions.invoke);
const mockedStorageFrom = vi.mocked(supabase.storage.from);

function functionsHttpError(body: Record<string, unknown>): unknown {
  return {
    name: 'FunctionsHttpError',
    message: 'Edge Function returned a non-2xx status code',
    context: { json: vi.fn().mockResolvedValue(body) } as unknown as Response,
  };
}

// Kendini döndüren query builder — media-api.test.ts/health-api.test.ts
// İLE AYNI kalıp (maybeSingle DAHİL, count sorguları için `then`'e
// doğrudan `count` alanı taşınan bir sonuç geçirilir).
interface QueryBuilder {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  maybeSingle: ReturnType<typeof vi.fn>;
  then: (resolve: (v: Record<string, unknown>) => unknown, reject?: (e: unknown) => unknown) => unknown;
}

const CHAIN_METHODS = ['select', 'eq', 'order', 'maybeSingle'] as const;

function makeBuilder(result: Record<string, unknown>): QueryBuilder {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    maybeSingle: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  } satisfies QueryBuilder;
  for (const key of CHAIN_METHODS) {
    builder[key].mockReturnValue(builder);
  }
  return builder;
}

function dosya(opts: { type?: string; size?: number; name?: string } = {}): File {
  const { type = 'image/png', size = 1024, name = 'foto.png' } = opts;
  return new File([new Uint8Array(size)], name, { type });
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('bulletinKeys', () => {
  it('list/signView anahtarları beklenen şekli üretir', () => {
    expect(bulletinKeys.list('org-1', 'class-1')).toEqual(['org', 'org-1', 'bulletins', 'class-1']);
    expect(bulletinKeys.signView('org-1', ['b', 'a'])).toEqual(['org', 'org-1', 'bulletin-photo-sign-view', ['a', 'b']]);
    expect(bulletinKeys.signView('org-1', ['a', 'b'])).toEqual(bulletinKeys.signView('org-1', ['b', 'a']));
  });
});

describe('fetchBulletinByDate', () => {
  const HAM_SATIR = {
    id: 'b-1',
    class_id: 'class-1',
    location_id: 'loc-1',
    bulletin_date: '2026-08-15',
    status: 'draft',
    title: 'Bugünkü Akış',
    content: { etkinlikler: 'Bahçede oyun' },
    published_at: null,
    created_at: '2026-08-15T08:00:00.000Z',
    updated_at: '2026-08-15T08:00:00.000Z',
  };
  const BEKLENEN_ROW = {
    id: 'b-1',
    classId: 'class-1',
    locationId: 'loc-1',
    bulletinDate: '2026-08-15',
    status: 'draft',
    title: 'Bugünkü Akış',
    content: { etkinlikler: 'Bahçede oyun' },
    publishedAt: null,
    createdAt: '2026-08-15T08:00:00.000Z',
    updatedAt: '2026-08-15T08:00:00.000Z',
  };

  it('fetchBulletinByDate — bulletin_date eşleşmesiyle maybeSingle', async () => {
    const builder = makeBuilder({ data: HAM_SATIR, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchBulletinByDate('org-1', 'class-1', '2026-08-15');

    // Tablo, okul ve sınıf süzgeci iddiaları Y4-11a'da silinen liste sorgusunun testinden taşındı.
    expect(mockedFrom).toHaveBeenCalledWith('daily_bulletins');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('class_id', 'class-1');
    expect(builder.eq).toHaveBeenCalledWith('bulletin_date', '2026-08-15');
    expect(builder.maybeSingle).toHaveBeenCalled();
    expect(result).toEqual(BEKLENEN_ROW);
  });

  it('fetchBulletinByDate — satır yoksa null döner', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    expect(await fetchBulletinByDate('org-1', 'class-1', '2026-08-15')).toBeNull();
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    await expect(fetchBulletinByDate('org-1', 'class-1', '2026-08-15')).rejects.toThrow('boom');
  });
});

describe('fetchBulletinChildNotes', () => {
  it('organization_id+bulletin_id filtreli; camelCase eşlenir (guardian RLS zaten daraltır)', async () => {
    const builder = makeBuilder({
      data: [{ id: 'n-1', child_id: 'child-1', note: 'İyi bir gündü', created_at: '2026-08-15T08:00:00.000Z' }],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchBulletinChildNotes('org-1', 'b-1');

    expect(mockedFrom).toHaveBeenCalledWith('bulletin_child_notes');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('bulletin_id', 'b-1');
    expect(result).toEqual([{ id: 'n-1', childId: 'child-1', note: 'İyi bir gündü', createdAt: '2026-08-15T08:00:00.000Z' }]);
  });
});

describe('saveBulletin — childNotes ZORUNLU + süzme (kart §3.1/§3.2)', () => {
  it('childNotes boşken bile payload childNotes: [] ile RPC\'ye gider', async () => {
    mockedRpc.mockResolvedValue({ data: 'bulletin-1', error: null } as never);

    await saveBulletin('org-1', {
      classId: 'class-1',
      bulletinDate: '2026-08-15',
      title: 'Başlık',
      content: {},
      childNotes: [],
    });

    expect(mockedRpc).toHaveBeenCalledWith('save_daily_bulletin', {
      p: expect.objectContaining({ childNotes: [] }),
    });
  });

  it('boş/whitespace notlar SÜZÜLÜR, dolu notlar trim\'lenmiş gider; organizationId eklenir; id yoksa anahtar HİÇ gitmez', async () => {
    mockedRpc.mockResolvedValue({ data: 'bulletin-1', error: null } as never);

    await saveBulletin('org-1', {
      classId: 'class-1',
      bulletinDate: '2026-08-15',
      title: '  Başlık  ',
      content: {},
      childNotes: [
        { childId: 'child-1', note: '   ' },
        { childId: 'child-2', note: '  Güzel bir gündü  ' },
      ],
    });

    const call = mockedRpc.mock.calls[0]?.[1] as { p: Record<string, unknown> };
    expect(call.p.organizationId).toBe('org-1');
    expect(call.p.title).toBe('Başlık');
    expect(call.p.childNotes).toEqual([{ childId: 'child-2', note: 'Güzel bir gündü' }]);
    expect('id' in call.p).toBe(false);
  });

  it('id verilirse payload\'a eklenir', async () => {
    mockedRpc.mockResolvedValue({ data: 'bulletin-1', error: null } as never);

    await saveBulletin('org-1', {
      id: 'bulletin-9',
      classId: 'class-1',
      bulletinDate: '2026-08-15',
      title: 'B',
      content: {},
      childNotes: [],
    });

    const call = mockedRpc.mock.calls[0]?.[1] as { p: Record<string, unknown> };
    expect(call.p.id).toBe('bulletin-9');
  });

  it('RPC hatasında Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'boom' } } as never);
    await expect(
      saveBulletin('org-1', { classId: 'class-1', bulletinDate: '2026-08-15', title: 'B', content: {}, childNotes: [] }),
    ).rejects.toThrow('boom');
  });
});

describe('publishBulletin / deleteBulletin', () => {
  it('publishBulletin doğru RPC adı + parametreler', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    await publishBulletin('org-1', 'b-1');
    expect(mockedRpc).toHaveBeenCalledWith('publish_bulletin', { p_organization_id: 'org-1', p_id: 'b-1' });
  });

  it('deleteBulletin doğru RPC adı + parametreler', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    await deleteBulletin('org-1', 'b-1');
    expect(mockedRpc).toHaveBeenCalledWith('delete_bulletin', { p_organization_id: 'org-1', p_id: 'b-1' });
  });
});

describe('guncellendiMi (karar b)', () => {
  const temel = {
    status: 'published' as const,
    publishedAt: '2026-08-15T08:00:00.000Z',
    updatedAt: '2026-08-15T08:00:00.000Z',
  };

  it('yayım anında (updatedAt === publishedAt) false', () => {
    expect(guncellendiMi(temel)).toBe(false);
  });

  it('sonradan güncellemede true', () => {
    expect(guncellendiMi({ ...temel, updatedAt: '2026-08-15T09:00:00.000Z' })).toBe(true);
  });

  it('taslakta false (publishedAt null olsa da)', () => {
    expect(guncellendiMi({ status: 'draft', publishedAt: null, updatedAt: '2026-08-15T09:00:00.000Z' })).toBe(false);
  });
});

describe('bugunTarihIstanbul / oncekiGun — new Date(isoString) YASAK', () => {
  it('bugunTarihIstanbul YYYY-AA-GG biçiminde döner', () => {
    expect(bugunTarihIstanbul()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('oncekiGun normal günde bir gün geri gider', () => {
    expect(oncekiGun('2026-08-15')).toBe('2026-08-14');
  });

  it('oncekiGun ay başı sınırında doğru yılbaşı/aybaşı geçişini yapar', () => {
    expect(oncekiGun('2026-08-01')).toBe('2026-07-31');
    expect(oncekiGun('2026-01-01')).toBe('2025-12-31');
  });
});

describe('fetchBulletinPhotos', () => {
  it('organization_id+bulletin_id filtreli, created_at desc; camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: [{ id: 'p-1', storage_path: 'org-1/bulletin/b-1/uuid.jpg', uploaded_by: 'user-1', created_at: '2026-08-15T08:00:00.000Z' }],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchBulletinPhotos('org-1', 'b-1');

    expect(mockedFrom).toHaveBeenCalledWith('bulletin_photos');
    expect(result).toEqual([{ id: 'p-1', storagePath: 'org-1/bulletin/b-1/uuid.jpg', uploadedBy: 'user-1', createdAt: '2026-08-15T08:00:00.000Z' }]);
  });
});

describe('signBulletinPhotos', () => {
  it('boş id dizisinde EF HİÇ ÇAĞRILMAZ, {} döner', async () => {
    const result = await signBulletinPhotos('org-1', []);
    expect(result).toEqual({});
    expect(mockedInvoke).not.toHaveBeenCalled();
  });

  it('sign-view aksiyonu doğru body ile çağrılır (download YOKSA anahtar HİÇ gitmez)', async () => {
    mockedInvoke.mockResolvedValue({ data: { urls: { 'p-1': 'https://signed/1' } }, error: null } as never);

    const result = await signBulletinPhotos('org-1', ['p-1']);

    expect(mockedInvoke).toHaveBeenCalledWith('manage-bulletin-photos', {
      body: { action: 'sign-view', organization_id: 'org-1', ids: ['p-1'] },
    });
    expect(result).toEqual({ 'p-1': 'https://signed/1' });
  });

  it('EF hatası bultenEdgeHatasi ile Error(kod) fırlatır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'yetkisiz' }) } as never);
    await expect(signBulletinPhotos('org-1', ['p-1'])).rejects.toThrow('yetkisiz');
  });
});

describe('useBultenFotograflari', () => {
  function wrapperFor(queryClient: ReturnType<typeof createQueryClient>) {
    return function Wrapper({ children }: { children: ReactNode }) {
      return createElement(QueryClientProvider, { client: queryClient }, children);
    };
  }

  it('liste + sign-view birleşimi: her öğe kendi url\'iyle döner', async () => {
    const listBuilder = makeBuilder({
      data: [{ id: 'p-1', storage_path: 'p1.jpg', uploaded_by: 'user-1', created_at: '2026-08-15T08:00:00.000Z' }],
      error: null,
    });
    mockedFrom.mockReturnValue(listBuilder as unknown as ReturnType<typeof supabase.from>);
    mockedInvoke.mockResolvedValue({ data: { urls: { 'p-1': 'https://signed/1' } }, error: null } as never);

    const queryClient = createQueryClient();
    const { result } = renderHook(() => useBultenFotograflari('org-1', 'b-1'), { wrapper: wrapperFor(queryClient) });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.items).toEqual([expect.objectContaining({ id: 'p-1', url: 'https://signed/1' })]);
    expect(result.current.isError).toBe(false);
  });

  it('liste boşsa sign-view HİÇ ÇAĞRILMAZ', async () => {
    const listBuilder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(listBuilder as unknown as ReturnType<typeof supabase.from>);

    const queryClient = createQueryClient();
    const { result } = renderHook(() => useBultenFotograflari('org-1', 'b-1'), { wrapper: wrapperFor(queryClient) });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(mockedInvoke).not.toHaveBeenCalled();
    expect(result.current.items).toEqual([]);
  });
});

describe('yukleBultenFotografi — request-upload → uploadToSignedUrl → finalize', () => {
  it('desteklenmeyen mime türünde EF HİÇ ÇAĞRILMADAN gecersiz_girdi fırlatır', async () => {
    await expect(yukleBultenFotografi('org-1', 'b-1', dosya({ type: 'application/pdf' }))).rejects.toThrow(
      'gecersiz_girdi',
    );
    expect(mockedInvoke).not.toHaveBeenCalled();
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });

  it('boyut sınırını aşan dosyada EF HİÇ ÇAĞRILMADAN gecersiz_girdi fırlatır', async () => {
    await expect(
      yukleBultenFotografi('org-1', 'b-1', dosya({ size: BULLETIN_PHOTO_MAX_BYTES + 1 })),
    ).rejects.toThrow('gecersiz_girdi');
    expect(mockedInvoke).not.toHaveBeenCalled();
  });

  it('başarı zinciri: request-upload → uploadToSignedUrl → finalize (finalize gövdesi YALNIZ {action,path,upload_sig})', async () => {
    mockedInvoke
      .mockResolvedValueOnce({
        data: { path: 'org-1/bulletin/b-1/uuid.png', token: 'tok-1', upload_sig: 'sig-1' },
        error: null,
      } as never)
      .mockResolvedValueOnce({ data: { id: 'photo-1' }, error: null } as never);
    const uploadToSignedUrl = vi.fn().mockResolvedValue({ data: {}, error: null });
    mockedStorageFrom.mockReturnValue({ uploadToSignedUrl } as unknown as ReturnType<typeof supabase.storage.from>);

    const file = dosya({ type: 'image/png', name: 'foto.png' });
    const id = await yukleBultenFotografi('org-1', 'b-1', file);

    expect(mockedInvoke).toHaveBeenNthCalledWith(1, 'manage-bulletin-photos', {
      body: {
        action: 'request-upload',
        organization_id: 'org-1',
        bulletin_id: 'b-1',
        content_type: 'image/png',
        size_bytes: file.size,
      },
    });
    expect(mockedStorageFrom).toHaveBeenCalledWith('bulletin-photos');
    expect(uploadToSignedUrl).toHaveBeenCalledWith('org-1/bulletin/b-1/uuid.png', 'tok-1', file);
    expect(mockedInvoke).toHaveBeenNthCalledWith(2, 'manage-bulletin-photos', {
      body: { action: 'finalize', path: 'org-1/bulletin/b-1/uuid.png', upload_sig: 'sig-1' },
    });
    expect(id).toBe('photo-1');
  });

  it('request-upload hatasında uploadToSignedUrl/finalize HİÇ ÇAĞRILMAZ', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: null, error: functionsHttpError({ error: 'yetkisiz' }) } as never);
    await expect(yukleBultenFotografi('org-1', 'b-1', dosya())).rejects.toThrow('yetkisiz');
    expect(mockedStorageFrom).not.toHaveBeenCalled();
    expect(mockedInvoke).toHaveBeenCalledTimes(1);
  });

  it('uploadToSignedUrl hatasında finalize ÇAĞRILMAZ', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: { path: 'p', token: 't', upload_sig: 's' }, error: null } as never);
    const uploadToSignedUrl = vi.fn().mockResolvedValue({ data: null, error: { message: 'depolama hatası' } });
    mockedStorageFrom.mockReturnValue({ uploadToSignedUrl } as unknown as ReturnType<typeof supabase.storage.from>);

    await expect(yukleBultenFotografi('org-1', 'b-1', dosya())).rejects.toThrow('depolama hatası');
    expect(mockedInvoke).toHaveBeenCalledTimes(1);
  });
});

describe('riza_yok — BultenRizaHatasi (missing_child_ids taşınır)', () => {
  it('403 gövdesi {error:"riza_yok", missing_child_ids} → BultenRizaHatasi + mapBulletinError doğru metni verir', async () => {
    mockedInvoke.mockResolvedValueOnce({
      data: null,
      error: functionsHttpError({ error: 'riza_yok', missing_child_ids: ['a', 'b'] }),
    } as never);

    let hata: unknown;
    try {
      await yukleBultenFotografi('org-1', 'b-1', dosya());
    } catch (e) {
      hata = e;
    }

    expect(hata).toBeInstanceOf(BultenRizaHatasi);
    expect((hata as BultenRizaHatasi).missingChildIds).toEqual(['a', 'b']);
    expect((hata as Error).message).toBe('riza_yok');
    expect(mapBulletinError(hata)).toBe(BULTEN_METIN.hatalar.riza_yok);
  });
});

describe('silBultenFotografi', () => {
  it('delete aksiyonu doğru body ile çağrılır', async () => {
    mockedInvoke.mockResolvedValue({ data: { ok: true }, error: null } as never);
    await silBultenFotografi('org-1', 'p-1');
    expect(mockedInvoke).toHaveBeenCalledWith('manage-bulletin-photos', {
      body: { action: 'delete', organization_id: 'org-1', id: 'p-1' },
    });
  });
});

describe('indirBultenFotografi — güvenli-inşa indirme adı (Task 4 M-3, kart §3.3)', () => {
  it("download adı 'gunluk-akis-2026-08-15-1.jpg' + kalıba uyar + ids TEK elemanlı", async () => {
    mockedInvoke.mockResolvedValueOnce({ data: { urls: { 'photo-1': 'https://signed/1' } }, error: null } as never);

    const url = await indirBultenFotografi(
      'org-1',
      { id: 'photo-1', storagePath: 'org-1/bulletin/b-1/uuid.jpg' },
      '2026-08-15',
      1,
    );

    const call = mockedInvoke.mock.calls[0]?.[1] as { body: { download: string; ids: string[] } };
    expect(call.body.download).toBe('gunluk-akis-2026-08-15-1.jpg');
    expect(call.body.download).toMatch(/^[a-z0-9-]+\.(jpg|png|webp)$/);
    expect(call.body.ids).toEqual(['photo-1']);
    expect(url).toBe('https://signed/1');
  });

  it('.png storage path .png uzantısı üretir', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: { urls: {} }, error: null } as never);
    await indirBultenFotografi('org-1', { id: 'photo-2', storagePath: 'org-1/bulletin/b-1/uuid.png' }, '2026-08-15', 2);
    const call = mockedInvoke.mock.calls[0]?.[1] as { body: { download: string } };
    expect(call.body.download).toBe('gunluk-akis-2026-08-15-2.png');
  });

  it("tanınmayan uzantı 'jpg'ye düşer", async () => {
    mockedInvoke.mockResolvedValueOnce({ data: { urls: {} }, error: null } as never);
    await indirBultenFotografi('org-1', { id: 'photo-3', storagePath: 'org-1/bulletin/b-1/uuid.heic' }, '2026-08-15', 3);
    const call = mockedInvoke.mock.calls[0]?.[1] as { body: { download: string } };
    expect(call.body.download).toBe('gunluk-akis-2026-08-15-3.jpg');
  });

  it('imza haritasında id yoksa null döner', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: { urls: {} }, error: null } as never);
    const url = await indirBultenFotografi('org-1', { id: 'photo-4', storagePath: 'p.jpg' }, '2026-08-15', 4);
    expect(url).toBeNull();
  });
});

describe('fetchMissingPhotoConsents', () => {
  it('get_missing_photo_consents RPC çağrılır, null → []', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    const result = await fetchMissingPhotoConsents('org-1', 'class-1');
    expect(mockedRpc).toHaveBeenCalledWith('get_missing_photo_consents', {
      p_organization_id: 'org-1',
      p_class_id: 'class-1',
    });
    expect(result).toEqual([]);
  });

  it('eksik id listesi döner', async () => {
    mockedRpc.mockResolvedValue({ data: ['child-1', 'child-2'], error: null } as never);
    expect(await fetchMissingPhotoConsents('org-1', 'class-1')).toEqual(['child-1', 'child-2']);
  });
});

describe('fetchBulletinSettings', () => {
  it('satır yoksa altı bayrağı true olan varsayılan döner', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchBulletinSettings('org-1');

    expect(result).toEqual({
      bolumEtkinlikler: true,
      bolumBeslenme: true,
      bolumUyku: true,
      bolumRuhHali: true,
      bolumYarinNotlari: true,
      bolumFotograflar: true,
    });
  });

  it('satır varsa camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: {
        bolum_etkinlikler: false,
        bolum_beslenme: true,
        bolum_uyku: true,
        bolum_ruh_hali: false,
        bolum_yarin_notlari: true,
        bolum_fotograflar: false,
      },
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchBulletinSettings('org-1');

    expect(result).toEqual({
      bolumEtkinlikler: false,
      bolumBeslenme: true,
      bolumUyku: true,
      bolumRuhHali: false,
      bolumYarinNotlari: true,
      bolumFotograflar: false,
    });
  });
});

describe('saveBulletinSettings', () => {
  it('altı bayrak AÇIKÇA RPC\'ye gider (PUT sözleşmesi)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await saveBulletinSettings('org-1', {
      bolumEtkinlikler: true,
      bolumBeslenme: false,
      bolumUyku: true,
      bolumRuhHali: false,
      bolumYarinNotlari: true,
      bolumFotograflar: false,
    });

    expect(mockedRpc).toHaveBeenCalledWith('save_bulletin_settings', {
      p: {
        organizationId: 'org-1',
        bolumEtkinlikler: true,
        bolumBeslenme: false,
        bolumUyku: true,
        bolumRuhHali: false,
        bolumYarinNotlari: true,
        bolumFotograflar: false,
      },
    });
  });
});

describe('mapBulletinError — sekiz literal + sıra dersi (kart §3.6)', () => {
  it('sekiz literalin HER BİRİ kendi metnine gider', () => {
    expect(mapBulletinError(new Error('mukerrer_bulten'))).toBe(BULTEN_METIN.hatalar.mukerrer_bulten);
    expect(mapBulletinError(new Error('foto_var'))).toBe(BULTEN_METIN.hatalar.foto_var);
    expect(mapBulletinError(new Error('riza_yok'))).toBe(BULTEN_METIN.hatalar.riza_yok);
    expect(mapBulletinError(new Error('gecersiz_durum'))).toBe(BULTEN_METIN.hatalar.gecersiz_durum);
    expect(mapBulletinError(new Error('gecersiz_girdi'))).toBe(BULTEN_METIN.hatalar.gecersiz_girdi);
    expect(mapBulletinError(new Error('yetkisiz'))).toBe(BULTEN_METIN.hatalar.yetkisiz);
    expect(mapBulletinError(new Error('bulunamadi'))).toBe(BULTEN_METIN.hatalar.bulunamadi);
    expect(mapBulletinError(new Error('nesne_bulunamadi'))).toBe(BULTEN_METIN.hatalar.nesne_bulunamadi);
  });

  it('nesne_bulunamadi genel bulunamadi metnini DÖNDÜRMEZ (sıra kanıtı)', () => {
    const sonuc = mapBulletinError(new Error('nesne_bulunamadi'));
    expect(sonuc).toBe(BULTEN_METIN.hatalar.nesne_bulunamadi);
    expect(sonuc).not.toBe(BULTEN_METIN.hatalar.bulunamadi);
  });

  it('bilinmeyen hata → bilinmeyen; Failed to fetch → baglanti', () => {
    expect(mapBulletinError(new Error('boom'))).toBe(BULTEN_METIN.hatalar.bilinmeyen);
    expect(mapBulletinError('boom')).toBe(BULTEN_METIN.hatalar.bilinmeyen);
    expect(mapBulletinError(new Error('Failed to fetch'))).toBe(BULTEN_METIN.hatalar.baglanti);
  });
});

describe('rizaEksikUyarisi', () => {
  it('eksik-çocuk sayısını metne koyar', () => {
    expect(rizaEksikUyarisi(2)).toBe('2 öğrencinin fotoğraf rızası yok. Rıza alınmadan bu sınıfa fotoğraf yüklenemez.');
  });
});

describe('BULLETIN_PHOTO_ACCEPT_TYPES / BULLETIN_PHOTO_MAX_BYTES', () => {
  it('3 desteklenen görsel mime türü (video dalı YOK) + 10 MB sınırı', () => {
    expect(BULLETIN_PHOTO_ACCEPT_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp']);
    expect(BULLETIN_PHOTO_MAX_BYTES).toBe(10 * 1024 * 1024);
  });
});
