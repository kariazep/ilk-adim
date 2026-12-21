// apps/web/tests/features/settings-api.test.ts
// features/settings/api.ts — /settings/okul/bilgiler (Görev 8) çağrılarının
// birim testleri. fetchOrganization: from().select().eq().single() zinciri
// (use-organization.test.tsx'teki from-zinciri mock kalıbı); updateOrganization:
// from().update().eq() zinciri (RLS organizations_update yalnız owner/admin —
// burada yalnız gövde eşlemesi/hata normalizasyonu doğrulanır, RLS pgTAP'ta).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import { fetchOrganization, updateOrganization } from '../../src/features/settings/api';

const mockedFrom = vi.mocked(supabase.from);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('fetchOrganization', () => {
  // G16 (07 raporu S1) — `slug` SELECT'ten çıkarıldı; bu test yeni seçim
  // listesinin KALICI kaldığını da kilitler (slug geri sızarsa kırılır).
  // Y5-6 — seçime `principal_name` eklendi ("Okul müdürü").
  it('id,name,phone,address,city,logo_url,principal_name seçer; snake_case→camelCase eşlenir', async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        id: 'org-1',
        name: 'Örnek Anaokulu',
        phone: '05551112233',
        address: 'Merkez Mah.',
        city: 'İstanbul',
        logo_url: null,
        principal_name: 'Hatice Müdür',
      },
      error: null,
    });
    const eq = vi.fn(() => ({ single }));
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchOrganization('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('organizations');
    expect(select).toHaveBeenCalledWith('id,name,phone,address,city,logo_url,principal_name');
    expect(eq).toHaveBeenCalledWith('id', 'org-1');
    expect(result).toEqual({
      id: 'org-1',
      name: 'Örnek Anaokulu',
      phone: '05551112233',
      address: 'Merkez Mah.',
      city: 'İstanbul',
      logoUrl: null,
      principalName: 'Hatice Müdür',
    });
  });

  it('principal_name boşsa principalName null döner', async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        id: 'org-1',
        name: 'Örnek Anaokulu',
        phone: null,
        address: null,
        city: 'İstanbul',
        logo_url: null,
        principal_name: null,
      },
      error: null,
    });
    const eq = vi.fn(() => ({ single }));
    mockedFrom.mockReturnValue({ select: vi.fn(() => ({ eq })) } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchOrganization('org-1');

    expect(result.principalName).toBeNull();
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const single = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const eq = vi.fn(() => ({ single }));
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchOrganization('org-1')).rejects.toThrow('boom');
  });
});

describe('updateOrganization', () => {
  // Y5-6 — gövdeye `principal_name` eklendi; boş değer veritabanına null gider.
  it('name/city/phone/address/principal_name günceller; boş phone/address/principalName null olarak gönderilir', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ update } as unknown as ReturnType<typeof supabase.from>);

    await updateOrganization('org-1', { name: 'Yeni Ad', city: 'Ankara', phone: '', address: '', principalName: '' });

    expect(mockedFrom).toHaveBeenCalledWith('organizations');
    expect(update).toHaveBeenCalledWith({
      name: 'Yeni Ad',
      city: 'Ankara',
      phone: null,
      address: null,
      principal_name: null,
    });
    expect(eq).toHaveBeenCalledWith('id', 'org-1');
  });

  it('phone/address/principalName doluysa aynen gönderilir', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ update } as unknown as ReturnType<typeof supabase.from>);

    await updateOrganization('org-1', {
      name: 'Yeni Ad',
      city: 'Ankara',
      phone: '05551112233',
      address: 'Merkez Mah.',
      principalName: 'Hatice Müdür',
    });

    expect(update).toHaveBeenCalledWith({
      name: 'Yeni Ad',
      city: 'Ankara',
      phone: '05551112233',
      address: 'Merkez Mah.',
      principal_name: 'Hatice Müdür',
    });
  });

  it('hata durumunda Error(error.message) fırlatır (RLS reddi vb.)', async () => {
    const eq = vi.fn().mockResolvedValue({ error: { message: 'yetkisiz' } });
    const update = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ update } as unknown as ReturnType<typeof supabase.from>);

    await expect(
      updateOrganization('org-1', { name: 'Yeni Ad', city: 'Ankara' }),
    ).rejects.toThrow('yetkisiz');
  });
});
