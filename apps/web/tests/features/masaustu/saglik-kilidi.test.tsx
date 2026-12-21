// apps/web/tests/features/masaustu/saglik-kilidi.test.tsx
// Y6-7 kartı A5, G7, P2-1 — `useSaglikKilidi`: köprü yoksa kilit yok; köprü yanıtı gelene dek `yukleniyor`; yalnız
// `{ durum: 'acik' }` kilidi açar (bozuk yanıt ve hata `okunamadi`); 30 sn'de bir ve pencere odağa gelince yeniden
// sorar; `yenile` köprünün `diskSifrelemeYenile` üyesini çağırır. Kancayı kullanan bir sahte ekran, sorgusunu
// `enabled: !yukleniyor && !kilitli` ile açar: yükleniyorken ve kilitliyken sorgu ATILMAZ.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import { useSaglikKilidi } from '../../../src/features/masaustu/saglik-kilidi';
import { createQueryClient } from '../../../src/lib/query';

const KAPALI: DiskSifrelemeDurumu = { durum: 'kilitli', neden: 'kapali' };
const ACIK: DiskSifrelemeDurumu = { durum: 'acik' };

function sahteKopru(
  durum: () => Promise<DiskSifrelemeDurumu>,
  yenile: () => Promise<DiskSifrelemeDurumu> = durum,
) {
  const kopru = {
    diskSifreleme: vi.fn(durum),
    diskSifrelemeYenile: vi.fn(yenile),
  };
  window.ilkadim = kopru as unknown as IlkadimKoprusu;
  return kopru;
}

function bekleyenSoz<T>() {
  let coz!: (deger: T) => void;
  const soz = new Promise<T>((c) => {
    coz = c;
  });
  return { soz, coz };
}

afterEach(() => {
  delete window.ilkadim;
  vi.useRealTimers();
});

describe('useSaglikKilidi — durum', () => {
  it('köprü yokken kilit yok ve yükleniyor değil; yenile null döner', async () => {
    const { result } = renderHook(() => useSaglikKilidi());
    expect(result.current).toMatchObject({ yukleniyor: false, kilitli: false, neden: null });
    await expect(result.current.yenile()).resolves.toBeNull();
  });

  it('köprü acik dönünce kilit yok', async () => {
    sahteKopru(async () => ACIK);
    const { result } = renderHook(() => useSaglikKilidi());
    await waitFor(() => expect(result.current.yukleniyor).toBe(false));
    expect(result.current).toMatchObject({ kilitli: false, neden: null });
  });

  it('köprü kilitli dönünce kilitli ve neden yansır', async () => {
    sahteKopru(async () => ({ durum: 'kilitli', neden: 'askida' }));
    const { result } = renderHook(() => useSaglikKilidi());
    await waitFor(() => expect(result.current.kilitli).toBe(true));
    expect(result.current).toMatchObject({ yukleniyor: false, neden: 'askida' });
  });

  it('köprü yanıtı gelmeden yukleniyor true, kilitli false', () => {
    const { soz } = bekleyenSoz<DiskSifrelemeDurumu>();
    sahteKopru(() => soz);
    const { result } = renderHook(() => useSaglikKilidi());
    expect(result.current).toMatchObject({ yukleniyor: true, kilitli: false, neden: null });
  });

  it('köprü hata fırlatırsa kilitli / okunamadi', async () => {
    sahteKopru(() => Promise.reject(new Error('kanal')));
    const { result } = renderHook(() => useSaglikKilidi());
    await waitFor(() => expect(result.current.kilitli).toBe(true));
    expect(result.current.neden).toBe('okunamadi');
  });

  it('tanınmayan yanıt kilidi açmaz: kilitli / okunamadi', async () => {
    sahteKopru(async () => ({ durum: 'belki' }) as unknown as DiskSifrelemeDurumu);
    const { result } = renderHook(() => useSaglikKilidi());
    await waitFor(() => expect(result.current.kilitli).toBe(true));
    expect(result.current.neden).toBe('okunamadi');
  });

  it('tanınmayan neden okunamadi sayılır', async () => {
    sahteKopru(async () => ({ durum: 'kilitli', neden: 'yok-boyle' }) as unknown as DiskSifrelemeDurumu);
    const { result } = renderHook(() => useSaglikKilidi());
    await waitFor(() => expect(result.current.kilitli).toBe(true));
    expect(result.current.neden).toBe('okunamadi');
  });
});

describe('useSaglikKilidi — yenileme', () => {
  it('yenile diskSifrelemeYenile üyesini çağırır ve sonucu yansıtır', async () => {
    const kopru = sahteKopru(
      async () => KAPALI,
      async () => ACIK,
    );
    const { result } = renderHook(() => useSaglikKilidi());
    await waitFor(() => expect(result.current.kilitli).toBe(true));
    let sonuc: DiskSifrelemeDurumu | null = null;
    await act(async () => {
      sonuc = await result.current.yenile();
    });
    expect(kopru.diskSifrelemeYenile).toHaveBeenCalledTimes(1);
    expect(sonuc).toEqual(ACIK);
    expect(result.current).toMatchObject({ kilitli: false, neden: null });
  });

  it('yenile hata fırlatırsa kilitli / okunamadi döner', async () => {
    sahteKopru(
      async () => ACIK,
      () => Promise.reject(new Error('kanal')),
    );
    const { result } = renderHook(() => useSaglikKilidi());
    await waitFor(() => expect(result.current.yukleniyor).toBe(false));
    let sonuc: DiskSifrelemeDurumu | null = null;
    await act(async () => {
      sonuc = await result.current.yenile();
    });
    expect(sonuc).toEqual({ durum: 'kilitli', neden: 'okunamadi' });
    expect(result.current.kilitli).toBe(true);
  });

  it('30 sn sonra yeniden sorar; kilit kalkınca kilitli false olur', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let durum: DiskSifrelemeDurumu = KAPALI;
    const kopru = sahteKopru(async () => durum);
    const { result } = renderHook(() => useSaglikKilidi());
    await waitFor(() => expect(result.current.kilitli).toBe(true));
    expect(kopru.diskSifreleme).toHaveBeenCalledTimes(1);
    durum = ACIK;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(kopru.diskSifreleme).toHaveBeenCalledTimes(2);
    expect(result.current.kilitli).toBe(false);
  });

  it('pencere odağa gelince yeniden sorar', async () => {
    let durum: DiskSifrelemeDurumu = KAPALI;
    const kopru = sahteKopru(async () => durum);
    const { result } = renderHook(() => useSaglikKilidi());
    await waitFor(() => expect(result.current.kilitli).toBe(true));
    durum = ACIK;
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() => expect(result.current.kilitli).toBe(false));
    expect(kopru.diskSifreleme).toHaveBeenCalledTimes(2);
  });

  it('kancayı kullanan bileşenlerin hepsi bırakılınca zamanlayıcı durur', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const kopru = sahteKopru(async () => KAPALI);
    const { result, unmount } = renderHook(() => useSaglikKilidi());
    await waitFor(() => expect(result.current.kilitli).toBe(true));
    unmount();
    await vi.advanceTimersByTimeAsync(90_000);
    expect(kopru.diskSifreleme).toHaveBeenCalledTimes(1);
  });
});

// G8 kullanım kuralı: sağlık sorgusu `enabled: !yukleniyor && !kilitli`.
function SahteSaglikEkrani({ sorgu }: { sorgu: () => Promise<string> }) {
  const { yukleniyor, kilitli } = useSaglikKilidi();
  const q = useQuery({ queryKey: ['sahte-saglik'], queryFn: sorgu, enabled: !yukleniyor && !kilitli });
  if (yukleniyor) return <p>iskelet</p>;
  if (kilitli) return <p>kilitli</p>;
  return <p>{q.data ?? 'bekliyor'}</p>;
}

describe('useSaglikKilidi — sağlık sorgusu kapısı (G8)', () => {
  it('köprü yanıtı gelmeden ve kilitliyken sorgu atılmaz; kilit kalkınca atılır', async () => {
    const ilk = bekleyenSoz<DiskSifrelemeDurumu>();
    let durum: () => Promise<DiskSifrelemeDurumu> = () => ilk.soz;
    sahteKopru(() => durum(), async () => ACIK);
    const sorgu = vi.fn(async () => 'veri');
    render(
      <QueryClientProvider client={createQueryClient()}>
        <SahteSaglikEkrani sorgu={sorgu} />
      </QueryClientProvider>,
    );
    expect(screen.getByText('iskelet')).toBeInTheDocument();
    expect(sorgu).not.toHaveBeenCalled();
    await act(async () => {
      ilk.coz(KAPALI);
    });
    expect(await screen.findByText('kilitli')).toBeInTheDocument();
    expect(sorgu).not.toHaveBeenCalled();
    durum = async () => ACIK;
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(await screen.findByText('veri')).toBeInTheDocument();
    expect(sorgu).toHaveBeenCalledTimes(1);
  });
});
