// apps/web/tests/features/settings-logo.test.ts
// features/settings/api.ts — uploadOrganizationLogo (Görev 10) birim testleri.
// Doğrulama (tip/boyut) storage/DB'ye HİÇ dokunmadan reddeder; geçerli
// dosyada storage.from('org-logos').upload → getPublicUrl → organizations
// update({ logo_url }) zinciri (settings-api.test.ts'teki from-zinciri mock
// kalıbı, storage için genişletilmiş — bkz. supabase.storage.from(...)).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    storage: { from: vi.fn() },
  },
}));

import { supabase } from '../../src/lib/supabase';
import { uploadOrganizationLogo, LOGO_MAX_BYTES, LOGO_TYPES } from '../../src/features/settings/api';

const mockedFrom = vi.mocked(supabase.from);
const mockedStorageFrom = vi.mocked(supabase.storage.from);

function dosya(opts: { type?: string; size?: number; name?: string } = {}): File {
  const { type = 'image/png', size = 1024, name = 'logo.png' } = opts;
  const file = new File([new Uint8Array(size)], name, { type });
  return file;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('LOGO_MAX_BYTES / LOGO_TYPES', () => {
  it('2 MB sınırı ve izinli 2 tip (G19 Karar 2 — webp çıkarıldı)', () => {
    expect(LOGO_MAX_BYTES).toBe(2 * 1024 * 1024);
    expect(LOGO_TYPES).toEqual(['image/png', 'image/jpeg']);
  });
});

describe('uploadOrganizationLogo — doğrulama', () => {
  it('izinsiz tip → Error("gecersiz_tip"), storage/DB ÇAĞRILMAZ', async () => {
    const file = dosya({ type: 'image/gif', name: 'logo.gif' });

    await expect(uploadOrganizationLogo('org-1', file)).rejects.toThrow('gecersiz_tip');

    expect(mockedStorageFrom).not.toHaveBeenCalled();
    expect(mockedFrom).not.toHaveBeenCalled();
  });

  // G19 Karar 2 (2026-08-11) — webp izinli tiplerden çıkarıldı (kura
  // tutanağı PDF'i webp gömemiyor); önceden kabul edilen webp artık
  // REDDEDİLİR (kabul testinden red testine çevrildi).
  it('webp tipi → Error("gecersiz_tip"), storage/DB ÇAĞRILMAZ', async () => {
    const file = dosya({ type: 'image/webp', name: 'logo.webp' });

    await expect(uploadOrganizationLogo('org-1', file)).rejects.toThrow('gecersiz_tip');

    expect(mockedStorageFrom).not.toHaveBeenCalled();
    expect(mockedFrom).not.toHaveBeenCalled();
  });

  it('2 MB üstü boyut → Error("boyut_asimi"), storage/DB ÇAĞRILMAZ', async () => {
    const file = dosya({ size: LOGO_MAX_BYTES + 1 });

    await expect(uploadOrganizationLogo('org-1', file)).rejects.toThrow('boyut_asimi');

    expect(mockedStorageFrom).not.toHaveBeenCalled();
    expect(mockedFrom).not.toHaveBeenCalled();
  });
});

describe('uploadOrganizationLogo — başarı zinciri', () => {
  it('upload → getPublicUrl → organizations.update zinciri; cache-bust url döner', async () => {
    const file = dosya({ type: 'image/png', name: 'logo.png' });
    const upload = vi.fn().mockResolvedValue({ data: { path: 'org-1/logo' }, error: null });
    const getPublicUrl = vi.fn().mockReturnValue({
      data: { publicUrl: 'https://cdn.test/org-logos/org-1/logo' },
    });
    mockedStorageFrom.mockReturnValue({
      upload,
      getPublicUrl,
    } as unknown as ReturnType<typeof supabase.storage.from>);

    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ update } as unknown as ReturnType<typeof supabase.from>);

    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(123456789);

    const url = await uploadOrganizationLogo('org-1', file);

    expect(mockedStorageFrom).toHaveBeenCalledWith('org-logos');
    expect(upload).toHaveBeenCalledWith('org-1/logo', file, { upsert: true });
    expect(getPublicUrl).toHaveBeenCalledWith('org-1/logo');
    expect(mockedFrom).toHaveBeenCalledWith('organizations');
    expect(update).toHaveBeenCalledWith({
      logo_url: 'https://cdn.test/org-logos/org-1/logo?v=123456789',
    });
    expect(eq).toHaveBeenCalledWith('id', 'org-1');
    expect(url).toBe('https://cdn.test/org-logos/org-1/logo?v=123456789');

    nowSpy.mockRestore();
  });

  // Y8-1 (kart G3) — yol uzantısız tek addır: tür PNG'den JPG'ye değişse de yeni logo eskisinin üstüne yazılır,
  // eski dosya diskte kalmaz. Tür, kayıttaki içerik türünde durur.
  it('tür değişse de yol aynı: PNG ve JPG aynı uzantısız ada yazılır', async () => {
    const upload = vi.fn().mockResolvedValue({ data: { path: 'org-1/logo' }, error: null });
    const getPublicUrl = vi.fn().mockReturnValue({ data: { publicUrl: 'https://cdn.test/logo' } });
    mockedStorageFrom.mockReturnValue({
      upload,
      getPublicUrl,
    } as unknown as ReturnType<typeof supabase.storage.from>);
    const eq = vi.fn().mockResolvedValue({ error: null });
    mockedFrom.mockReturnValue({ update: vi.fn(() => ({ eq })) } as unknown as ReturnType<typeof supabase.from>);

    const png = dosya({ type: 'image/png', name: 'logo.png' });
    const jpg = dosya({ type: 'image/jpeg', name: 'okul.jpeg' });
    await uploadOrganizationLogo('org-1', png);
    await uploadOrganizationLogo('org-1', jpg);

    expect(upload.mock.calls).toEqual([
      ['org-1/logo', png, { upsert: true }],
      ['org-1/logo', jpg, { upsert: true }],
    ]);
  });

  it('upload hatasında Error(error.message) fırlatır, organizations.update ÇAĞRILMAZ', async () => {
    const file = dosya();
    const upload = vi.fn().mockResolvedValue({ data: null, error: { message: 'depolama dolu' } });
    mockedStorageFrom.mockReturnValue({
      upload,
      getPublicUrl: vi.fn(),
    } as unknown as ReturnType<typeof supabase.storage.from>);

    await expect(uploadOrganizationLogo('org-1', file)).rejects.toThrow('depolama dolu');
    expect(mockedFrom).not.toHaveBeenCalled();
  });

  it('organizations.update hatasında Error(error.message) fırlatır', async () => {
    const file = dosya();
    const upload = vi.fn().mockResolvedValue({ data: { path: 'org-1/logo.png' }, error: null });
    const getPublicUrl = vi.fn().mockReturnValue({ data: { publicUrl: 'https://cdn.test/logo.png' } });
    mockedStorageFrom.mockReturnValue({
      upload,
      getPublicUrl,
    } as unknown as ReturnType<typeof supabase.storage.from>);
    const eq = vi.fn().mockResolvedValue({ error: { message: 'yetkisiz' } });
    mockedFrom.mockReturnValue({ update: vi.fn(() => ({ eq })) } as unknown as ReturnType<typeof supabase.from>);

    await expect(uploadOrganizationLogo('org-1', file)).rejects.toThrow('yetkisiz');
  });
});
