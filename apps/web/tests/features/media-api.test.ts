// apps/web/tests/features/media-api.test.ts
// features/media/api.ts + messages.ts (Dalga 2 — iletişim, Görev 8) birim
// testleri. Kalıp: self-döndüren query builder (aşağıda; `.ts`
// dosyada JSX yerine createElement ile QueryClientProvider wrapper'ı,
// useMedyaListesi bir HOOK olduğundan renderHook gerekir) + fees-api.test.ts
// (functions.invoke + edgeErrorCode FunctionsHttpError kalıbı) +
// settings-logo.test.ts (storage.from(...).uploadToSignedUrl mock'u — Görev
// 8'in kendine özgü kısmı, hiçbir önceki feature imzalı-yükleme akışı
// KULLANMIYORDU).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    functions: { invoke: vi.fn() },
    storage: { from: vi.fn() },
  },
}));

import { supabase } from '../../src/lib/supabase';
import { createQueryClient } from '../../src/lib/query';
import {
  mediaKeys,
  fetchMediaItems,
  signView,
  useMedyaListesi,
  yukle,
  sil,
  fetchClassOptions,
  fetchClassChildren,
  MEDIA_ACCEPT_TYPES,
} from '../../src/features/media/api';
import { MEDIA_METIN, mapMediaError } from '../../src/features/media/messages';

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

// Kendini döndüren query builder — media/api.ts'in kullandığı `is`/`in` dahil.
interface QueryBuilder {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  is: ReturnType<typeof vi.fn>;
  in: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) => unknown;
}

function makeBuilder(result: { data: unknown; error: unknown }): QueryBuilder {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  } satisfies QueryBuilder;
  builder.select.mockReturnValue(builder);
  builder.eq.mockReturnValue(builder);
  builder.is.mockReturnValue(builder);
  builder.in.mockReturnValue(builder);
  builder.order.mockReturnValue(builder);
  return builder;
}

function dosya(opts: { type?: string; size?: number; name?: string } = {}): File {
  const { type = 'image/png', size = 1024, name = 'foto.png' } = opts;
  return new File([new Uint8Array(size)], name, { type });
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('mediaKeys', () => {
  it("list(orgId, classId) → ['org', orgId, 'media', classId]", () => {
    expect(mediaKeys.list('org-1', 'class-1')).toEqual(['org', 'org-1', 'media', 'class-1']);
  });

  it('signView sıra farkı AYNI (sıralanmış) anahtarı üretir', () => {
    expect(mediaKeys.signView('org-1', ['b', 'a'])).toEqual(['org', 'org-1', 'media-sign-view', ['a', 'b']]);
    expect(mediaKeys.signView('org-1', ['a', 'b'])).toEqual(mediaKeys.signView('org-1', ['b', 'a']));
  });

  it("classOptions(orgId) → ['org', orgId, 'media-class-options']", () => {
    expect(mediaKeys.classOptions('org-1')).toEqual(['org', 'org-1', 'media-class-options']);
  });

  it('G20 Faz 5A — classOptions(orgId, kampus) anahtarın SON parçası olur', () => {
    expect(mediaKeys.classOptions('org-1', 'loc-2')).toEqual(['org', 'org-1', 'media-class-options', 'loc-2']);
  });

  it("classChildren(orgId, classId) → ['org', orgId, 'media-class-children', classId]", () => {
    expect(mediaKeys.classChildren('org-1', 'class-1')).toEqual([
      'org',
      'org-1',
      'media-class-children',
      'class-1',
    ]);
  });
});

describe('fetchMediaItems', () => {
  it('organization_id+class_id filtreli, created_at desc; satır camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: [
        {
          id: 'media-1',
          class_id: 'class-1',
          uploaded_by: 'user-1',
          title: 'Bahçe',
          description: null,
          target_child_id: null,
          storage_path: 'org-1/class-1/uuid.png',
          content_type: 'image',
          kvkk_masked: true,
          created_at: '2026-08-05T10:00:00.000Z',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchMediaItems('org-1', 'class-1');

    expect(mockedFrom).toHaveBeenCalledWith('media_items');
    expect(builder.eq).toHaveBeenNthCalledWith(1, 'organization_id', 'org-1');
    expect(builder.eq).toHaveBeenNthCalledWith(2, 'class_id', 'class-1');
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(result).toEqual([
      {
        id: 'media-1',
        classId: 'class-1',
        uploadedBy: 'user-1',
        title: 'Bahçe',
        description: null,
        targetChildId: null,
        storagePath: 'org-1/class-1/uuid.png',
        contentType: 'image',
        kvkkMasked: true,
        createdAt: '2026-08-05T10:00:00.000Z',
      },
    ]);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchMediaItems('org-1', 'class-1')).rejects.toThrow('boom');
  });
});

describe('signView', () => {
  it('boş id dizisinde EF HİÇ ÇAĞRILMAZ, {} döner', async () => {
    const result = await signView('org-1', []);
    expect(result).toEqual({});
    expect(mockedInvoke).not.toHaveBeenCalled();
  });

  it('sign-view aksiyonu doğru body ile çağrılır, urls haritası döner', async () => {
    mockedInvoke.mockResolvedValue({ data: { urls: { 'm-1': 'https://signed/1' } }, error: null } as never);

    const result = await signView('org-1', ['m-1']);

    expect(mockedInvoke).toHaveBeenCalledWith('manage-media', {
      body: { action: 'sign-view', organization_id: 'org-1', ids: ['m-1'] },
    });
    expect(result).toEqual({ 'm-1': 'https://signed/1' });
  });

  it('EF hatası edgeErrorCode ile Error(kod) fırlatır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'yetkisiz' }) } as never);

    await expect(signView('org-1', ['m-1'])).rejects.toThrow('yetkisiz');
  });
});

describe('useMedyaListesi', () => {
  function wrapperFor(queryClient: ReturnType<typeof createQueryClient>) {
    return function Wrapper({ children }: { children: ReactNode }) {
      return createElement(QueryClientProvider, { client: queryClient }, children);
    };
  }

  it('liste + sign-view birleşimi: her öğe kendi url\'iyle döner', async () => {
    const listBuilder = makeBuilder({
      data: [
        {
          id: 'm-1',
          class_id: 'class-1',
          uploaded_by: 'user-1',
          title: 'Bahçe',
          description: null,
          target_child_id: null,
          storage_path: 'p1',
          content_type: 'image',
          kvkk_masked: false,
          created_at: '2026-08-05T10:00:00.000Z',
        },
        {
          id: 'm-2',
          class_id: 'class-1',
          uploaded_by: 'user-2',
          title: 'Oyun',
          description: null,
          target_child_id: 'child-9',
          storage_path: 'p2',
          content_type: 'video',
          kvkk_masked: true,
          created_at: '2026-08-05T09:00:00.000Z',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(listBuilder as unknown as ReturnType<typeof supabase.from>);
    mockedInvoke.mockResolvedValue({
      data: { urls: { 'm-1': 'https://signed/1', 'm-2': 'https://signed/2' } },
      error: null,
    } as never);

    const queryClient = createQueryClient();
    const { result } = renderHook(() => useMedyaListesi('org-1', 'class-1'), { wrapper: wrapperFor(queryClient) });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(mockedInvoke).toHaveBeenCalledWith('manage-media', {
      body: { action: 'sign-view', organization_id: 'org-1', ids: ['m-1', 'm-2'] },
    });
    expect(result.current.items).toEqual([
      expect.objectContaining({ id: 'm-1', url: 'https://signed/1' }),
      expect.objectContaining({ id: 'm-2', url: 'https://signed/2' }),
    ]);
    expect(result.current.isError).toBe(false);
  });

  it('liste boşsa sign-view HİÇ ÇAĞRILMAZ, items [] ile isPending false olur', async () => {
    const listBuilder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(listBuilder as unknown as ReturnType<typeof supabase.from>);

    const queryClient = createQueryClient();
    const { result } = renderHook(() => useMedyaListesi('org-1', 'class-1'), { wrapper: wrapperFor(queryClient) });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(mockedInvoke).not.toHaveBeenCalled();
    expect(result.current.items).toEqual([]);
  });

  it('liste sorgusu hata verirse isError true olur', async () => {
    const listBuilder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(listBuilder as unknown as ReturnType<typeof supabase.from>);

    const queryClient = createQueryClient();
    const { result } = renderHook(() => useMedyaListesi('org-1', 'class-1'), { wrapper: wrapperFor(queryClient) });

    // retry:1 (createQueryClient) → ilk hatadan sonra ~1000ms gecikmeli ikinci
    // deneme (use-organization.test.tsx'teki AYNI gerekçe) — süre genişletilir.
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 2000 });
  });
});

describe('yukle — request-upload → uploadToSignedUrl → finalize', () => {
  it('desteklenmeyen mime türünde EF HİÇ ÇAĞRILMADAN gecersiz_girdi fırlatır', async () => {
    await expect(
      yukle('org-1', 'class-1', dosya({ type: 'application/pdf' }), null, true, true, 'Başlık', null),
    ).rejects.toThrow('gecersiz_girdi');
    expect(mockedInvoke).not.toHaveBeenCalled();
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });

  it('başarı zinciri: request-upload → uploadToSignedUrl → finalize (sınıf-geneli)', async () => {
    mockedInvoke
      .mockResolvedValueOnce({
        data: { path: 'org-1/class-1/uuid.png', token: 'tok-1', upload_sig: 'sig-1' },
        error: null,
      } as never)
      .mockResolvedValueOnce({ data: { id: 'media-yeni' }, error: null } as never);
    const uploadToSignedUrl = vi.fn().mockResolvedValue({ data: {}, error: null });
    mockedStorageFrom.mockReturnValue({ uploadToSignedUrl } as unknown as ReturnType<typeof supabase.storage.from>);

    const file = dosya({ type: 'image/png', name: 'bahce.png' });
    const id = await yukle('org-1', 'class-1', file, null, true, true, 'Bahçe', 'açıklama');

    expect(mockedInvoke).toHaveBeenNthCalledWith(1, 'manage-media', {
      body: {
        action: 'request-upload',
        organization_id: 'org-1',
        class_id: 'class-1',
        content_type: 'image/png',
        size_bytes: file.size,
        target_child_id: null,
        declaration: true,
      },
    });
    expect(mockedStorageFrom).toHaveBeenCalledWith('class-media');
    expect(uploadToSignedUrl).toHaveBeenCalledWith('org-1/class-1/uuid.png', 'tok-1', file);
    expect(mockedInvoke).toHaveBeenNthCalledWith(2, 'manage-media', {
      body: {
        action: 'finalize',
        organization_id: 'org-1',
        class_id: 'class-1',
        storage_path: 'org-1/class-1/uuid.png',
        upload_sig: 'sig-1',
        content_type: 'image',
        title: 'Bahçe',
        description: 'açıklama',
        target_child_id: null,
        declaration: true,
        kvkk_masked: true,
      },
    });
    expect(id).toBe('media-yeni');
  });

  it('tek-öğrenci hedefte target_child_id iletilir', async () => {
    mockedInvoke
      .mockResolvedValueOnce({
        data: { path: 'org-1/class-1/uuid.mp4', token: 'tok-2', upload_sig: 'sig-2' },
        error: null,
      } as never)
      .mockResolvedValueOnce({ data: { id: 'media-2' }, error: null } as never);
    const uploadToSignedUrl = vi.fn().mockResolvedValue({ data: {}, error: null });
    mockedStorageFrom.mockReturnValue({ uploadToSignedUrl } as unknown as ReturnType<typeof supabase.storage.from>);

    await yukle('org-1', 'class-1', dosya({ type: 'video/mp4', name: 'v.mp4' }), 'child-9', false, false, 'Video', null);

    expect(mockedInvoke).toHaveBeenNthCalledWith(1, 'manage-media', expect.objectContaining({
      body: expect.objectContaining({ target_child_id: 'child-9', declaration: false }),
    }));
    expect(mockedInvoke).toHaveBeenNthCalledWith(2, 'manage-media', expect.objectContaining({
      body: expect.objectContaining({ target_child_id: 'child-9', content_type: 'video', kvkk_masked: false }),
    }));
  });

  it('request-upload hatasında uploadToSignedUrl/finalize HİÇ ÇAĞRILMAZ', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: null, error: functionsHttpError({ error: 'riza_yok' }) } as never);

    await expect(yukle('org-1', 'class-1', dosya(), 'child-9', false, false, 'B', null)).rejects.toThrow('riza_yok');
    expect(mockedStorageFrom).not.toHaveBeenCalled();
    expect(mockedInvoke).toHaveBeenCalledTimes(1);
  });

  it('uploadToSignedUrl hatasında finalize ÇAĞRILMAZ', async () => {
    mockedInvoke.mockResolvedValueOnce({
      data: { path: 'p', token: 't', upload_sig: 's' },
      error: null,
    } as never);
    const uploadToSignedUrl = vi.fn().mockResolvedValue({ data: null, error: { message: 'depolama hatası' } });
    mockedStorageFrom.mockReturnValue({ uploadToSignedUrl } as unknown as ReturnType<typeof supabase.storage.from>);

    await expect(yukle('org-1', 'class-1', dosya(), null, true, true, 'B', null)).rejects.toThrow('depolama hatası');
    expect(mockedInvoke).toHaveBeenCalledTimes(1);
  });

  it('finalize hatası edgeErrorCode ile Error(kod) fırlatır', async () => {
    mockedInvoke
      .mockResolvedValueOnce({ data: { path: 'p', token: 't', upload_sig: 's' }, error: null } as never)
      .mockResolvedValueOnce({ data: null, error: functionsHttpError({ error: 'beyan_gerekli' }) } as never);
    mockedStorageFrom.mockReturnValue({
      uploadToSignedUrl: vi.fn().mockResolvedValue({ data: {}, error: null }),
    } as unknown as ReturnType<typeof supabase.storage.from>);

    await expect(yukle('org-1', 'class-1', dosya(), null, false, false, 'B', null)).rejects.toThrow('beyan_gerekli');
  });
});

describe('sil', () => {
  it('delete aksiyonu doğru body ile çağrılır', async () => {
    mockedInvoke.mockResolvedValue({ data: { ok: true }, error: null } as never);

    await sil('org-1', 'media-1');

    expect(mockedInvoke).toHaveBeenCalledWith('manage-media', {
      body: { action: 'delete', organization_id: 'org-1', id: 'media-1' },
    });
  });

  it('EF hatası edgeErrorCode ile Error(kod) fırlatır', async () => {
    mockedInvoke.mockResolvedValue({ data: null, error: functionsHttpError({ error: 'yetkisiz' }) } as never);

    await expect(sil('org-1', 'media-1')).rejects.toThrow('yetkisiz');
  });
});

describe('fetchClassOptions', () => {
  it('organization_id filtreli, deleted_at null, ad asc', async () => {
    const builder = makeBuilder({ data: [{ id: 'c-1', name: 'Kelebekler' }], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchClassOptions('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('classes');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.is).toHaveBeenCalledWith('deleted_at', null);
    expect(builder.order).toHaveBeenCalledWith('name');
    expect(result).toEqual([{ id: 'c-1', name: 'Kelebekler' }]);
  });

  it('G20 Faz 5A — locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchClassOptions('org-1', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('G20 Faz 5A — locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchClassOptions('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });
});

describe('fetchClassChildren', () => {
  it('organization_id+class_id filtreli, aktif/izinli, ad asc; camelCase eşlenir', async () => {
    const builder = makeBuilder({
      data: [{ id: 'ch-1', first_name: 'Ayşe', last_name: 'Yılmaz' }],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchClassChildren('org-1', 'class-1');

    expect(mockedFrom).toHaveBeenCalledWith('children');
    expect(builder.eq).toHaveBeenNthCalledWith(1, 'organization_id', 'org-1');
    expect(builder.eq).toHaveBeenNthCalledWith(2, 'class_id', 'class-1');
    expect(builder.in).toHaveBeenCalledWith('status', ['active', 'on_leave']);
    expect(result).toEqual([{ id: 'ch-1', firstName: 'Ayşe', lastName: 'Yılmaz' }]);
  });
});

describe('MEDIA_ACCEPT_TYPES', () => {
  it('5 desteklenen mime türü', () => {
    expect(MEDIA_ACCEPT_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']);
  });
});

describe('mapMediaError', () => {
  it('brief "Hata sözlüğü" — riza_yok/beyan_gerekli birebir', () => {
    expect(mapMediaError(new Error('riza_yok'))).toBe('Bu öğrenci için fotoğraf rızası verilmemiş.');
    expect(mapMediaError(new Error('beyan_gerekli'))).toBe('KVKK beyanını işaretleyin.');
  });

  it('sinif_bulunamadi/nesne_bulunamadi genel "bulunamadi" alt-dizesine RAĞMEN kendi metnine düşer', () => {
    expect(mapMediaError(new Error('sinif_bulunamadi'))).toBe(MEDIA_METIN.hatalar.sinif_bulunamadi);
    expect(mapMediaError(new Error('nesne_bulunamadi'))).toBe(MEDIA_METIN.hatalar.nesne_bulunamadi);
  });

  it('delete\'in düz "bulunamadi" kodu genel metne düşer', () => {
    expect(mapMediaError(new Error('bulunamadi'))).toBe(MEDIA_METIN.hatalar.bulunamadi);
  });

  it('diğer kodlar + bağlantı + bilinmeyen', () => {
    expect(mapMediaError(new Error('yetkisiz'))).toBe(MEDIA_METIN.hatalar.yetkisiz);
    expect(mapMediaError(new Error('gecersiz_girdi'))).toBe(MEDIA_METIN.hatalar.gecersiz_girdi);
    expect(mapMediaError(new Error('Failed to fetch'))).toBe(MEDIA_METIN.hatalar.baglanti);
    expect(mapMediaError(new Error('boom'))).toBe(MEDIA_METIN.hatalar.bilinmeyen);
    expect(mapMediaError('boom')).toBe(MEDIA_METIN.hatalar.bilinmeyen);
  });
});
