// @vitest-environment jsdom
// apps/web/tests/lib/indir.test.ts — G109 T1: lib/indir.ts `blobIndir` (excel + csv ortak indirme ucu).
// `blobIndir` DOM (document, <a download>) gerektirir; saf `.test.ts` varsayılanı `node`
// projesidir (vite.config.ts DOM_TS bakım kuralı) — bu yüzden per-dosya docblock yukarıda.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blobIndir } from '../../src/lib/indir';

describe('blobIndir', () => {
  afterEach(() => vi.restoreAllMocks());

  it('gizli bir <a download> oluşturur, tıklar, kaldırır ve nesne URL\'sini serbest bırakır', () => {
    const olustur = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:sahte');
    const serbest = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const tik = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const ekle = vi.spyOn(document.body, 'appendChild');

    blobIndir(new Blob(['a'], { type: 'text/plain' }), 'deneme_2026-10-14.csv');

    expect(olustur).toHaveBeenCalledTimes(1);
    expect(tik).toHaveBeenCalledTimes(1);
    const link = ekle.mock.calls[0][0] as HTMLAnchorElement;
    expect(link.tagName).toBe('A');
    expect(link.download).toBe('deneme_2026-10-14.csv');
    expect(link.href).toBe('blob:sahte');
    expect(document.body.contains(link)).toBe(false);
    expect(serbest).toHaveBeenCalledWith('blob:sahte');
  });
});
