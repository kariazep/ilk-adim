// apps/web/tests/hooks/use-kart-gorunumu.test.tsx — G93-C Görev A1.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useKartGorunumu } from '../../src/hooks/use-kart-gorunumu';

function mockMatchMedia(eslesir: boolean) {
  const dinleyiciler = new Set<(e: { matches: boolean }) => void>();
  const mql = {
    matches: eslesir,
    media: '',
    addEventListener: (_: string, cb: (e: { matches: boolean }) => void) => dinleyiciler.add(cb),
    removeEventListener: (_: string, cb: (e: { matches: boolean }) => void) => dinleyiciler.delete(cb),
  };
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(mql));
  return {
    tetikle: (m: boolean) => act(() => dinleyiciler.forEach((cb) => cb({ matches: m }))),
    dinleyiciSayisi: () => dinleyiciler.size,
  };
}

describe('useKartGorunumu', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('matchMedia yokken false (tablo)', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(renderHook(() => useKartGorunumu()).result.current).toBe(false);
  });

  it('md eşiği (max-width: 767.98px) eşleşince true', () => {
    mockMatchMedia(true);
    expect(renderHook(() => useKartGorunumu()).result.current).toBe(true);
    expect(window.matchMedia).toHaveBeenCalledWith('(max-width: 767.98px)');
  });

  it('lg eşiği 1023.98px sorgusu', () => {
    mockMatchMedia(false);
    renderHook(() => useKartGorunumu('lg'));
    expect(window.matchMedia).toHaveBeenCalledWith('(max-width: 1023.98px)');
  });

  it('change olayında güncellenir, unmount\'ta dinleyici kalkar', () => {
    const m = mockMatchMedia(false);
    const { result, unmount } = renderHook(() => useKartGorunumu());
    expect(m.dinleyiciSayisi()).toBe(1);
    m.tetikle(true);
    expect(result.current).toBe(true);
    unmount();
    expect(m.dinleyiciSayisi()).toBe(0);
  });
});
