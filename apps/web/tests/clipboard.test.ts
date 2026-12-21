import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/components/ui/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { panoyaKopyala } from '../src/lib/clipboard';
import { toast } from '../src/components/ui/toast';

describe('panoyaKopyala', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('başarıda success toast gösterir ve true döner', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    await expect(panoyaKopyala('metin', 'kopyalandı', 'kopyalanamadı')).resolves.toBe(true);
    expect(toast.success).toHaveBeenCalledWith('kopyalandı');
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('yazma reddedilirse error toast gösterir ve false döner', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('izin yok')) } });
    await expect(panoyaKopyala('metin', 'kopyalandı', 'kopyalanamadı')).resolves.toBe(false);
    expect(toast.error).toHaveBeenCalledWith('kopyalanamadı');
    expect(toast.success).not.toHaveBeenCalled();
  });
});
