// apps/web/tests/features/announcements-api.test.ts
// features/announcements/api.ts + messages.ts birim testleri (Aşama 10 Görev 6).
// Kalıp: classes-api.test.ts (sabit-derinlikli from-zinciri mock'ları,
// mockedFrom.mockImplementation/mockReturnValue ile tablo ayrımı) +
// attendance-api.test.ts (mapError describe bloğu, `error.message.includes`).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn(), auth: { getUser: vi.fn() } },
}));

import { supabase } from '../../src/lib/supabase';
import {
  announcementKeys,
  fetchAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
} from '../../src/features/announcements/api';
import { ANNOUNCEMENTS_METIN, mapAnnouncementError } from '../../src/features/announcements/messages';
import type { AnnouncementInput } from '@shared/announcements';

const mockedFrom = vi.mocked(supabase.from);
const mockedGetUser = vi.mocked(supabase.auth.getUser);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('announcementKeys', () => {
  it('list query key şekli', () => {
    expect(announcementKeys.list('org-1')).toEqual(['org', 'org-1', 'announcements']);
  });

  it('G20 Faz 5A — kampus verilince anahtarın SON parçası olur (yalnız /announcements bu hâli üretir)', () => {
    expect(announcementKeys.list('org-1', 'loc-2')).toEqual(['org', 'org-1', 'announcements', 'loc-2']);
  });
});

describe('fetchAnnouncements', () => {
  it('yayınlanmış (published_at not null) + silinmemiş (deleted_at null), published_at desc, varsayılan limit 20', async () => {
    const limit = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'ann-1',
          title: 'Başlık',
          body: 'İçerik',
          audience: 'all',
          class_ids: [],
          published_at: '2026-07-29T10:00:00.000Z',
        },
      ],
      error: null,
    });
    const order = vi.fn(() => ({ limit }));
    const is = vi.fn(() => ({ order }));
    const not = vi.fn(() => ({ is }));
    const eq = vi.fn(() => ({ not }));
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchAnnouncements('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('announcements');
    expect(select).toHaveBeenCalledWith('id,title,body,audience,class_ids,published_at');
    expect(eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(not).toHaveBeenCalledWith('published_at', 'is', null);
    expect(is).toHaveBeenCalledWith('deleted_at', null);
    expect(order).toHaveBeenCalledWith('published_at', { ascending: false });
    expect(limit).toHaveBeenCalledWith(20);

    expect(result).toEqual([
      {
        id: 'ann-1',
        title: 'Başlık',
        body: 'İçerik',
        audience: 'all',
        classIds: [],
        publishedAt: '2026-07-29T10:00:00.000Z',
      },
    ]);
  });

  it('özel limit parametresi limit()e geçer', async () => {
    const limit = vi.fn().mockResolvedValue({ data: [], error: null });
    const order = vi.fn(() => ({ limit }));
    const is = vi.fn(() => ({ order }));
    const not = vi.fn(() => ({ is }));
    const eq = vi.fn(() => ({ not }));
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await fetchAnnouncements('org-1', 5);

    expect(limit).toHaveBeenCalledWith(5);
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const limit = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const order = vi.fn(() => ({ limit }));
    const is = vi.fn(() => ({ order }));
    const not = vi.fn(() => ({ is }));
    const eq = vi.fn(() => ({ not }));
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchAnnouncements('org-1')).rejects.toThrow('boom');
  });

  it('G20 Faz 5A — locationId verilince .eq("location_id", …) çağrılır (yalnız /announcements geçirir)', async () => {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      not: vi.fn(),
      is: vi.fn(),
      order: vi.fn(),
      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.not.mockReturnValue(builder);
    builder.is.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchAnnouncements('org-1', undefined, 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  // G114 T4 — veli duyuru listesinin imleci: 4. parametre `before` (bir önceki sayfanın
  // son satırının published_at'i). Tam builder kullanılır (lt zincire girer); `.lt`
  // yalnız `before` doluyken ve order/limit'ten ÖNCE çağrılır, sabit derinlikli zincir
  // testleri (select→eq→not→is→order→limit) bu yüzden değişmeden yeşil kalır.
  function tamBuilderKur() {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      not: vi.fn(),
      is: vi.fn(),
      lt: vi.fn(),
      order: vi.fn(),
      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.not.mockReturnValue(builder);
    builder.is.mockReturnValue(builder);
    builder.lt.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    return builder;
  }

  it("G114 T4 — before verilince .lt('published_at', before) 1 kez çağrılır ve order/limit'ten ÖNCE gelir", async () => {
    const builder = tamBuilderKur();

    await fetchAnnouncements('org-1', undefined, undefined, '2026-09-01T10:00:00.000Z');

    expect(builder.lt).toHaveBeenCalledTimes(1);
    expect(builder.lt).toHaveBeenCalledWith('published_at', '2026-09-01T10:00:00.000Z');
    expect(builder.lt.mock.invocationCallOrder[0]).toBeLessThan(builder.order.mock.invocationCallOrder[0]);
    expect(builder.order).toHaveBeenCalledWith('published_at', { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(20);
  });

  it('G114 T4 — before verilmezse .lt HİÇ çağrılmaz (ilk sayfa ve /announcements tüketicisi eskisi gibi)', async () => {
    const builder = tamBuilderKur();

    await fetchAnnouncements('org-1');
    await fetchAnnouncements('org-1', undefined, 'loc-1');

    expect(builder.lt).not.toHaveBeenCalled();
  });
});

const INPUT: AnnouncementInput = {
  title: 'Başlık',
  body: 'İçerik',
  audience: 'all',
  classIds: [],
};

describe('createAnnouncement', () => {
  it('oturum kullanıcısını auth.getUser()den alır; insert payload created_by+published_at(dolu) içerir; oluşan id döner', async () => {
    mockedGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null } as never);
    const single = vi.fn().mockResolvedValue({ data: { id: 'ann-9' }, error: null });
    const select = vi.fn(() => ({ single }));
    const insert = vi.fn(() => ({ select }));
    mockedFrom.mockReturnValue({ insert } as unknown as ReturnType<typeof supabase.from>);

    const result = await createAnnouncement('org-1', INPUT);

    expect(mockedGetUser).toHaveBeenCalled();
    expect(mockedFrom).toHaveBeenCalledWith('announcements');
    expect(insert).toHaveBeenCalledWith({
      organization_id: 'org-1',
      title: 'Başlık',
      body: 'İçerik',
      audience: 'all',
      class_ids: [],
      published_at: expect.any(String),
      created_by: 'user-1',
    });
    expect(result).toBe('ann-9');
  });

  it('classIds doluysa AYNEN geçer (audience=classes)', async () => {
    mockedGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null } as never);
    const single = vi.fn().mockResolvedValue({ data: { id: 'ann-9' }, error: null });
    const select = vi.fn(() => ({ single }));
    const insert = vi.fn(() => ({ select }));
    mockedFrom.mockReturnValue({ insert } as unknown as ReturnType<typeof supabase.from>);

    await createAnnouncement('org-1', { ...INPUT, audience: 'classes', classIds: ['class-1', 'class-2'] });

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ audience: 'classes', class_ids: ['class-1', 'class-2'] }),
    );
  });

  it('oturum yoksa (user null) yetkisiz fırlatır, insert HİÇ ATILMAZ', async () => {
    mockedGetUser.mockResolvedValue({ data: { user: null }, error: null } as never);

    await expect(createAnnouncement('org-1', INPUT)).rejects.toThrow('yetkisiz');
    expect(mockedFrom).not.toHaveBeenCalled();
  });

  it('getUser hata dönerse Error(error.message) fırlatır', async () => {
    mockedGetUser.mockResolvedValue({ data: { user: null }, error: { message: 'oturum_gecersiz' } } as never);

    await expect(createAnnouncement('org-1', INPUT)).rejects.toThrow('oturum_gecersiz');
  });

  it('insert hata dönerse Error(error.message) fırlatır', async () => {
    mockedGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null } as never);
    const single = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const select = vi.fn(() => ({ single }));
    const insert = vi.fn(() => ({ select }));
    mockedFrom.mockReturnValue({ insert } as unknown as ReturnType<typeof supabase.from>);

    await expect(createAnnouncement('org-1', INPUT)).rejects.toThrow('boom');
  });
});

describe('deleteAnnouncement', () => {
  it('soft delete: deleted_at günceller, eq id+organization_id', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: null });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const update = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ update } as unknown as ReturnType<typeof supabase.from>);

    await deleteAnnouncement('org-1', 'ann-1');

    expect(mockedFrom).toHaveBeenCalledWith('announcements');
    expect(update).toHaveBeenCalledWith({ deleted_at: expect.any(String) });
    expect(eq1).toHaveBeenCalledWith('id', 'ann-1');
    expect(eq2).toHaveBeenCalledWith('organization_id', 'org-1');
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: { message: 'yetkisiz' } });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const update = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ update } as unknown as ReturnType<typeof supabase.from>);

    await expect(deleteAnnouncement('org-1', 'ann-1')).rejects.toThrow('yetkisiz');
  });
});

describe('mapAnnouncementError', () => {
  it('yetkisiz literal → Türkçe metin', () => {
    expect(mapAnnouncementError(new Error('yetkisiz'))).toBe(ANNOUNCEMENTS_METIN.hatalar.yetkisiz);
  });

  it('gecersiz_girdi literal → Türkçe metin', () => {
    expect(mapAnnouncementError(new Error('gecersiz_girdi'))).toBe(ANNOUNCEMENTS_METIN.hatalar.gecersiz_girdi);
  });

  it('"Failed to fetch" (TypeError) → baglanti (çevrimdışı MVP metni)', () => {
    expect(mapAnnouncementError(new TypeError('Failed to fetch'))).toBe(ANNOUNCEMENTS_METIN.hatalar.baglanti);
  });

  it('bilinmeyen kod / Error olmayan değer → bilinmeyen genel mesaj', () => {
    expect(mapAnnouncementError(new Error('baska_bir_kod'))).toBe(ANNOUNCEMENTS_METIN.hatalar.bilinmeyen);
    expect(mapAnnouncementError('string hata')).toBe(ANNOUNCEMENTS_METIN.hatalar.bilinmeyen);
    expect(mapAnnouncementError(undefined)).toBe(ANNOUNCEMENTS_METIN.hatalar.bilinmeyen);
  });
});
