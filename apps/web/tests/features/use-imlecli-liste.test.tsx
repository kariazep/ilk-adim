// apps/web/tests/features/use-imlecli-liste.test.tsx — G62-F (Sonnet-A;
// plan Dalga F, görev kartı Adım 10). `useImlecliListe` hook'unun birim
// testleri: ilk sayfa, "Daha fazla" birikimi + imleç ilerleyişi, anahtar
// değişince ek sayfa sıfırlaması (render-içi "önceki imza" kalıbı), G60
// sigortası (`isPlaceholderData` penceresinde kapalı + no-op), `dahaVar:
// false` kapalı, ek sayfa hatası (`error` + `onHata`, mevcut satırlar
// KORUNUR). Kalıp: renderHook +
// `act(async () => { await result.current.X(); })` — burada ayrıca
// `QueryClientProvider` sarmalayıcısı gerekir (hook `useQuery` kullanır).
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useImlecliListe, type ImlecliSayfa } from '../../src/features/shared/use-imlecli-liste';

interface Satir {
  id: number;
  ad: string;
}

function satirUret(id: number): Satir {
  return { id, ad: `Satır ${id}` };
}

function sayfaOlustur(idler: number[], dahaVar: boolean, sonImlec?: number): ImlecliSayfa<Satir, number> {
  return { satirlar: idler.map(satirUret), dahaVar, sonImlec };
}

// Her test KENDİ `QueryClient`ını alır — önbellek testler arasında SIZMASIN
// diye. `retry: false` (görev kartı Adım 10) — hata testinde yeniden deneme
// beklemeden hemen `isError`/`error`e düşsün.
function kur(
  getir: (imlec?: number) => Promise<ImlecliSayfa<Satir, number>>,
  anahtar: QueryKey = ['test-liste'],
  onHata?: (hata: unknown) => void,
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return renderHook(
    (props: { anahtar: QueryKey }) => useImlecliListe<Satir, number>({ anahtar: props.anahtar, getir, onHata }),
    { wrapper: Wrapper, initialProps: { anahtar } },
  );
}

describe('useImlecliListe', () => {
  it('ilk sayfa: satirlar/dahaVar doğru, getir imleçsiz (undefined) çağrılır', async () => {
    const getir = vi
      .fn<(imlec?: number) => Promise<ImlecliSayfa<Satir, number>>>()
      .mockResolvedValueOnce(sayfaOlustur([1, 2, 3], true, 3));

    const { result } = kur(getir, ['liste', 'ilk']);
    expect(result.current.isPending).toBe(true);

    await waitFor(() => expect(result.current.isPending).toBe(false));

    expect(result.current.satirlar.map((s) => s.id)).toEqual([1, 2, 3]);
    expect(result.current.dahaVar).toBe(true);
    expect(result.current.isError).toBe(false);
    expect(getir).toHaveBeenCalledTimes(1);
    expect(getir).toHaveBeenCalledWith();
  });

  it('dahaFazla: 2. sayfa satirlar\'a eklenir, getir bir önceki sayfanın sonImlec\'iyle çağrılır', async () => {
    const getir = vi
      .fn<(imlec?: number) => Promise<ImlecliSayfa<Satir, number>>>()
      .mockResolvedValueOnce(sayfaOlustur([1, 2], true, 2))
      .mockResolvedValueOnce(sayfaOlustur([3, 4], false, undefined));

    const { result } = kur(getir, ['liste', 'birikim']);
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.dahaFazlaKapali).toBe(false);

    await act(async () => {
      await result.current.dahaFazla();
    });

    expect(getir).toHaveBeenCalledTimes(2);
    expect(getir).toHaveBeenLastCalledWith(2);
    expect(result.current.satirlar.map((s) => s.id)).toEqual([1, 2, 3, 4]);
    expect(result.current.dahaVar).toBe(false);
    expect(result.current.dahaFazlaKapali).toBe(true);
  });

  it('anahtar değişince biriken ek sayfalar sıfırlanır', async () => {
    const getir = vi
      .fn<(imlec?: number) => Promise<ImlecliSayfa<Satir, number>>>()
      .mockResolvedValueOnce(sayfaOlustur([1, 2], true, 2)) // 'a' ilk sayfa
      .mockResolvedValueOnce(sayfaOlustur([3, 4], false, undefined)) // 'a' daha fazla
      .mockResolvedValueOnce(sayfaOlustur([9], false, undefined)); // 'b' ilk sayfa

    const { result, rerender } = kur(getir, ['liste', 'a']);
    await waitFor(() => expect(result.current.isPending).toBe(false));
    await act(async () => {
      await result.current.dahaFazla();
    });
    expect(result.current.satirlar).toHaveLength(4);

    rerender({ anahtar: ['liste', 'b'] });
    await waitFor(() => expect(result.current.isPlaceholderData).toBe(false));

    // Yalnız YENİ anahtarın ilk sayfası — eski birikim (4 satır) KALMADI.
    expect(result.current.satirlar.map((s) => s.id)).toEqual([9]);
    expect(getir).toHaveBeenCalledTimes(3);
  });

  it('isPlaceholderData penceresinde (G60 sigortası): dahaFazlaKapali true, dahaFazla() getir\'i ÇAĞIRMAZ', async () => {
    let ikinciSayfayiCoz!: (sayfa: ImlecliSayfa<Satir, number>) => void;
    const ikinciSayfaPromise = new Promise<ImlecliSayfa<Satir, number>>((resolve) => {
      ikinciSayfayiCoz = resolve;
    });
    const getir = vi
      .fn<(imlec?: number) => Promise<ImlecliSayfa<Satir, number>>>()
      .mockResolvedValueOnce(sayfaOlustur([1, 2], true, 2))
      .mockReturnValueOnce(ikinciSayfaPromise);

    const { result, rerender } = kur(getir, ['liste', 'a']);
    await waitFor(() => expect(result.current.isPending).toBe(false));

    rerender({ anahtar: ['liste', 'b'] });
    // Yeni anahtarın ilk sayfası beklenirken eski veri placeholder olarak
    // ekranda kalır — `keepPreviousData` (G60-B1 sigortası, organizations/
    // index.tsx dosya başı yorumu AYNEN).
    await waitFor(() => expect(result.current.isPlaceholderData).toBe(true));
    expect(result.current.dahaFazlaKapali).toBe(true);

    const cagriSayisiOncesi = getir.mock.calls.length;
    act(() => {
      result.current.dahaFazla();
    });
    expect(getir).toHaveBeenCalledTimes(cagriSayisiOncesi);

    // Temizlik — bekleyen promise'i çöz, testi asılı bırakma.
    ikinciSayfayiCoz(sayfaOlustur([9], false, undefined));
    await waitFor(() => expect(result.current.isPlaceholderData).toBe(false));
  });

  it('dahaVar: false ise dahaFazlaKapali true, dahaFazla() getir\'i ÇAĞIRMAZ (istek AÇILMAZ)', async () => {
    const getir = vi
      .fn<(imlec?: number) => Promise<ImlecliSayfa<Satir, number>>>()
      .mockResolvedValueOnce(sayfaOlustur([1], false, undefined));

    const { result } = kur(getir, ['liste', 'tek-sayfa']);
    await waitFor(() => expect(result.current.isPending).toBe(false));

    expect(result.current.dahaVar).toBe(false);
    expect(result.current.dahaFazlaKapali).toBe(true);

    act(() => {
      result.current.dahaFazla();
    });
    expect(getir).toHaveBeenCalledTimes(1);
  });

  it('ek sayfa hatası: error alanına düşer + onHata çağrılır, mevcut satirlar KORUNUR', async () => {
    const hata = new Error('boom');
    const onHata = vi.fn();
    const getir = vi
      .fn<(imlec?: number) => Promise<ImlecliSayfa<Satir, number>>>()
      .mockResolvedValueOnce(sayfaOlustur([1, 2], true, 2))
      .mockRejectedValueOnce(hata);

    const { result } = kur(getir, ['liste', 'hata'], onHata);
    await waitFor(() => expect(result.current.isPending).toBe(false));

    await act(async () => {
      await result.current.dahaFazla();
    });

    expect(onHata).toHaveBeenCalledWith(hata);
    expect(result.current.error).toBe(hata);
    expect(result.current.satirlar.map((s) => s.id)).toEqual([1, 2]);
    expect(result.current.dahaFazlaYukleniyor).toBe(false);
  });
});
