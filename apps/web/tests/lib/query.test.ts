import { afterEach, describe, it, expect } from 'vitest';
import { onlineManager } from '@tanstack/react-query';
import { createQueryClient } from '../../src/lib/query';

describe('lib/query', () => {
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('her çağrıda yeni QueryClient döner ve varsayılanlar §10.2 ile uyumlu', () => {
    const a = createQueryClient();
    const b = createQueryClient();
    expect(a).not.toBe(b);
    const defaults = a.getDefaultOptions();
    expect(defaults.queries?.retry).toBe(1);
    expect(defaults.queries?.staleTime).toBe(30_000);
    expect(defaults.queries?.refetchOnWindowFocus).toBe(false);
  });

  it('sorgu ve kaydetme işlemi ağ durumunu beklemez (networkMode always)', () => {
    const defaults = createQueryClient().getDefaultOptions();
    expect(defaults.queries?.networkMode).toBe('always');
    expect(defaults.mutations?.networkMode).toBe('always');
  });

  it('tarayıcı çevrimdışıyken verilen sorgu tamamlanır', async () => {
    const istemci = createQueryClient();
    onlineManager.setOnline(false);
    const beklemede = Symbol('beklemede');
    const sonuc = await Promise.race([
      istemci.fetchQuery({ queryKey: ['cevrimdisi-deneme'], queryFn: () => Promise.resolve('veri') }),
      new Promise<typeof beklemede>((coz) => setTimeout(() => coz(beklemede), 1_000)),
    ]);
    expect(sonuc).toBe('veri');
    istemci.clear();
  });
});
