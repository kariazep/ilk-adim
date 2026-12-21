import { describe, it, expect } from 'vitest';
import { temizOrtam } from '../arac/electron-kos.ts';

describe('temizOrtam', () => {
  it('ELECTRON_RUN_AS_NODE silinir, öbür anahtarlar kalır', () => {
    expect(temizOrtam({ ELECTRON_RUN_AS_NODE: '1', A: 'b' })).toEqual({ A: 'b' });
  });

  it('küçük harfle yazılmış anahtar da silinir', () => {
    expect(temizOrtam({ electron_run_as_node: '1', A: 'b' })).toEqual({ A: 'b' });
  });

  it('girdi nesnesi değişmez', () => {
    const girdi = { ELECTRON_RUN_AS_NODE: '1', A: 'b' };
    temizOrtam(girdi);
    expect(girdi).toEqual({ ELECTRON_RUN_AS_NODE: '1', A: 'b' });
  });

  it('ILKADIM_VERI korunur', () => {
    expect(temizOrtam({ ILKADIM_VERI: 'C:\\veri', ELECTRON_RUN_AS_NODE: '1' })).toEqual({ ILKADIM_VERI: 'C:\\veri' });
  });
});
