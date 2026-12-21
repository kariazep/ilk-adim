// apps/web/tests/features/guardians/use-veliler.test.tsx — G68-B Görev 2
// (Sonnet-B). `useVeliler` hook'unun durum makinesi: sekme URL parametresi,
// 300 ms arama debounce, imleçli sayfalama (süzgeç değişince sıfırlanma +
// `dahaFazla` imleç geçişi), seçili veli detayı, mutasyonlar (başarı toast +
// invalidate, hata toast). Kalıp: tests/features/distribution/
// use-dagitim.test.tsx (KANONİK `importOriginal` mock + `buildWrapper` +
// `renderHook`/`act`/`waitFor`) + tests/routes/gallery.test.tsx
// (fake-timers altında `waitFor`/`findBy*` KULLANILMAZ — Vitest'in sahte
// saati `jest` globalini arayan dedektörü tetiklemez, bu yüzden debounce
// testi `act(() => vi.advanceTimersByTime(...))` + `act(async () => { await
// Promise.resolve(); })` mikro-görev akıtmasıyla yazılır).
//
// BAĞIMSIZLIK — bu dosya Sonnet-A'nın `features/guardians/{api,messages}.ts`
// dosyalarına `import type` (api) ve normal `import` (messages) ile bağımlı;
// A paralel koşuyorsa bu dosyalar koşum anında diskte OLMAYABİLİR. O durumda
// `npx vitest run` "modül bulunamadı" ile KIRMIZI döner — bu BEKLENEN
// kırmızı-önce kanıtıdır (distribution-api.test.ts dosya başlığı İLE AYNI
// ilke), stub/kopya dosya YARATILMAZ.
//
// react-router notu — bu depoda paket `react-router` (v8), `react-router-dom`
// DEĞİL (routes/transport/index.tsx AYNEN).
// `useSearchParams` yalnız bir `Router` bağlamı ister (`Routes`/`Route`
// GEREKMEZ) — `useTestHarness` altındaki ikinci `useSearchParams()` çağrısı
// AYNI `MemoryRouter`ın bağlamını paylaşır, bu yüzden `sekmeDegistir`in
// yazdığı URL'i doğrudan okuyabiliriz.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useSearchParams } from 'react-router';
import type { ReactNode } from 'react';
import { createQueryClient } from '../../../src/lib/query';
import type { GuardianRow, GuardianCursor, UpdateGuardianInput } from '../../../src/features/guardians/api';

vi.mock('../../../src/features/guardians/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/features/guardians/api')>()),
  fetchGuardiansPage: vi.fn(),
  fetchGuardianDetail: vi.fn(),
  updateGuardian: vi.fn(),
  linkGuardianChild: vi.fn(),
  unlinkGuardianChild: vi.fn(),
  fetchChildContactsPage: vi.fn(),
  // G68-F2 — importOriginal DIŞINDA bırakılırsa gerçek fetchGuardiansCount/
  // fetchPendingContactsCount çalışır ve gerçek `lib/supabase` istemcisine
  // (bu dosyada MOCKLANMAZ) çağrı yapmaya çalışır — diğer altı fonksiyonla
  // AYNI gerekçeyle mocklanır.
  fetchGuardiansCount: vi.fn(),
  fetchPendingContactsCount: vi.fn(),
}));

vi.mock('../../../src/features/privacy/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/features/privacy/api')>()),
  softDeleteGuardian: vi.fn(),
}));

vi.mock('../../../src/features/contacts/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/features/contacts/api')>()),
  resolveChildContact: vi.fn(),
  updateChildContact: vi.fn(),
  deleteChildContact: vi.fn(),
}));

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import {
  fetchGuardiansPage,
  fetchGuardianDetail,
  updateGuardian,
  unlinkGuardianChild,
  fetchChildContactsPage,
  fetchGuardiansCount,
  fetchPendingContactsCount,
  guardianKeys,
} from '../../../src/features/guardians/api';
import { GUARDIANS_METIN, mapGuardianError } from '../../../src/features/guardians/messages';
import { childrenKeys } from '../../../src/features/children/api';
import { resolveChildContact } from '../../../src/features/contacts/api';
import { toast } from '../../../src/components/ui/toast';
import { useVeliler } from '../../../src/features/guardians/use-veliler';

const mockedFetchGuardiansPage = vi.mocked(fetchGuardiansPage);
const mockedFetchGuardianDetail = vi.mocked(fetchGuardianDetail);
const mockedUpdateGuardian = vi.mocked(updateGuardian);
const mockedUnlinkGuardianChild = vi.mocked(unlinkGuardianChild);
const mockedFetchChildContactsPage = vi.mocked(fetchChildContactsPage);
const mockedFetchGuardiansCount = vi.mocked(fetchGuardiansCount);
const mockedFetchPendingContactsCount = vi.mocked(fetchPendingContactsCount);
const mockedResolveChildContact = vi.mocked(resolveChildContact);
const mockedToastSuccess = vi.mocked(toast.success);
const mockedToastError = vi.mocked(toast.error);

function guardianRow(overrides: Partial<GuardianRow> = {}): GuardianRow {
  return {
    id: 'g1',
    fullName: 'Ayşe Yılmaz',
    phone: '05551234567',
    email: null,
    address: null,
    cocuklar: [],
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function buildWrapper(initialEntries: string[] = ['/guardians']) {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return { client, wrapper };
}

// Yalnız test harness'i — `sekmeDegistir`in yazdığı `?sekme=` URL'ini AYNI
// router bağlamından okumak için ikinci bir `useSearchParams()` çağrısı.
function useTestHarness(orgId: string) {
  const sonuc = useVeliler(orgId);
  const [searchParams] = useSearchParams();
  return { ...sonuc, urlSekme: searchParams.get('sekme') };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedFetchGuardiansPage.mockResolvedValue({ rows: [], nextCursor: null });
  mockedFetchChildContactsPage.mockResolvedValue({ rows: [], nextCursor: null });
  mockedFetchGuardianDetail.mockResolvedValue(null);
  mockedFetchGuardiansCount.mockResolvedValue(0);
  mockedFetchPendingContactsCount.mockResolvedValue(0);
});

describe('useVeliler — sekme', () => {
  it("`?sekme=kisiler` URL'den okunur", async () => {
    const { wrapper } = buildWrapper(['/guardians?sekme=kisiler']);
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });

    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));
    expect(result.current.sekme).toBe('kisiler');
  });

  it("tanınmayan `?sekme=` değeri sessizce 'veliler'e düşer", async () => {
    const { wrapper } = buildWrapper(['/guardians?sekme=garip']);
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });

    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));
    expect(result.current.sekme).toBe('veliler');
  });

  it("sekmeDegistir('kisiler') URL parametresini (replace) yazar", async () => {
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useTestHarness('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));

    act(() => {
      result.current.sekmeDegistir('kisiler');
    });

    expect(result.current.urlSekme).toBe('kisiler');
    expect(result.current.sekme).toBe('kisiler');
  });

  it('sekme değişince seçili veli kapanır', async () => {
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));

    act(() => {
      result.current.sec('g1');
    });
    expect(result.current.seciliVeliId).toBe('g1');

    act(() => {
      result.current.sekmeDegistir('kisiler');
    });

    expect(result.current.seciliVeliId).toBeNull();
  });
});

describe('useVeliler — arama debounce', () => {
  it('300 ms öncesi YENİ argümanla çağrılmaz, 300 ms sonra çağrılır (fake timers)', async () => {
    vi.useFakeTimers();
    try {
      const { wrapper } = buildWrapper();
      const { result } = renderHook(() => useVeliler('org-1'), { wrapper });

      // İlk (boş süzgeçli) sayfanın mikro-görevini akıt.
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      const ilkCagriSayisi = mockedFetchGuardiansPage.mock.calls.length;
      expect(ilkCagriSayisi).toBeGreaterThan(0);

      act(() => {
        result.current.suzgecGuncelle({ search: 'ayşe' });
      });

      // 299 ms — debounce henüz DÜŞMEDİ, yeni aramayla çağrı YOK.
      act(() => {
        vi.advanceTimersByTime(299);
      });
      expect(mockedFetchGuardiansPage.mock.calls.length).toBe(ilkCagriSayisi);

      // +1 ms (toplam 300) — zamanlayıcı ateşler, anahtar değişir, yeni sayfa
      // isteği mikro-görev kuyruğuna girer.
      act(() => {
        vi.advanceTimersByTime(1);
      });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(mockedFetchGuardiansPage).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ search: 'ayşe' }),
        null,
      );
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('useVeliler — sekme sayaçları (G68-F2)', () => {
  it('veliSayisi/bekleyenKisiSayisi fetchGuardiansCount/fetchPendingContactsCount sonucunu taşır', async () => {
    mockedFetchGuardiansCount.mockResolvedValue(7);
    mockedFetchPendingContactsCount.mockResolvedValue(3);
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));

    await waitFor(() => expect(result.current.veliSayisi).toBe(7));
    expect(result.current.bekleyenKisiSayisi).toBe(3);
    expect(mockedFetchGuardiansCount).toHaveBeenCalledWith('org-1');
    expect(mockedFetchPendingContactsCount).toHaveBeenCalledWith('org-1');
  });

  it('hook mount edilir edilmez sayaç sorguları henüz yerleşmeden undefined döner', async () => {
    mockedFetchGuardiansCount.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    mockedFetchPendingContactsCount.mockReturnValue(new Promise(() => {}));
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });

    expect(result.current.veliSayisi).toBeUndefined();
    expect(result.current.bekleyenKisiSayisi).toBeUndefined();
  });

  it("kisiCoz başarısından sonra guardianKeys.contactsCount YENİDEN alınır (guardianKeys.all önekiyle geçersiz kılınmasının kanıtı — YENİ bir invalidate ÇAĞRISI EKLENMEDİ)", async () => {
    mockedResolveChildContact.mockResolvedValue(undefined);
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));
    await waitFor(() => expect(mockedFetchPendingContactsCount).toHaveBeenCalledTimes(1));

    await act(async () => {
      await result.current.kisiCoz.mutateAsync({
        contactId: 'c1',
        childId: 'child-1',
        approve: true,
        note: null,
      });
    });

    // invalidateKisiOrtak YALNIZ guardianKeys.all(orgId)'i invalidate eder;
    // guardianKeys.contactsCount = [...all(orgId), 'contacts-count'] bu
    // anahtarın UZANTISI olduğundan TanStack Query'nin varsayılan KISMİ
    // eşleşmesiyle AYNI çağrıdan YENİDEN fetch edilir (use-veliler.ts dosya
    // başı "Invalidasyon notu" + guardianKeys yorumu).
    await waitFor(() => expect(mockedFetchPendingContactsCount).toHaveBeenCalledTimes(2));
  });
});

describe('useVeliler — kisiler enabled', () => {
  it('veliler sekmesinde fetchChildContactsPage ÇAĞRILMAZ, kisiler sekmesine geçince çağrılır', async () => {
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));

    expect(mockedFetchChildContactsPage).not.toHaveBeenCalled();

    act(() => {
      result.current.sekmeDegistir('kisiler');
    });

    await waitFor(() => expect(mockedFetchChildContactsPage).toHaveBeenCalled());
  });
});

// Y4-9c — süzgeç nesnesi yalnız üç alan taşır; üçü birlikte aynı isteğe girer.
describe('useVeliler — süzgeçler', () => {
  it('başlangıç süzgeci yalnız arama, sınıf ve "birden çok çocuk" alanlarını taşır; üçü birlikte sayfa isteğine geçer', async () => {
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));

    expect(result.current.suzgecler).toEqual({ search: '', classId: null, cokCocuk: false });

    act(() => {
      result.current.suzgecGuncelle({ search: 'ayşe', classId: 'c1', cokCocuk: true });
    });

    await waitFor(() =>
      expect(mockedFetchGuardiansPage).toHaveBeenCalledWith(
        'org-1',
        { search: 'ayşe', classId: 'c1', cokCocuk: true },
        null,
      ),
    );
  });
});

describe('useVeliler — sayfalama', () => {
  it('süzgeç güncellemesi (arama dışı alan) ek sayfaları sıfırlar', async () => {
    mockedFetchGuardiansPage
      .mockResolvedValueOnce({ rows: [guardianRow({ id: 'g1' })], nextCursor: { createdAt: '2026-01-01T00:00:00Z', id: 'g1' } })
      .mockResolvedValueOnce({ rows: [guardianRow({ id: 'g2' })], nextCursor: null })
      .mockResolvedValueOnce({ rows: [guardianRow({ id: 'g3' })], nextCursor: null });

    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));
    expect(result.current.veliler.satirlar).toHaveLength(1);

    await act(async () => {
      result.current.veliler.dahaFazla();
      await Promise.resolve();
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.veliler.satirlar).toHaveLength(2));

    act(() => {
      result.current.suzgecGuncelle({ cokCocuk: true });
    });

    // Tek `waitFor` içinde İKİ koşul birlikte: `ekSayfalar` anahtar
    // değişiminde render-içi (senkron) sıfırlanır, bu yüzden uzunluk 1'e
    // İLK sayfa (g1→g3) fetch'i BİTMEDEN de düşebilir — id'yi de AYNI
    // bekleyişe katmak yarışı önler (yalnız uzunluk kontrolü YANLIŞ pozitif
    // verirdi, iki koşulun İKİSİ de aynı `waitFor` turunda doğrulanmalı).
    await waitFor(() => {
      expect(result.current.veliler.satirlar).toHaveLength(1);
      expect(result.current.veliler.satirlar[0]!.id).toBe('g3');
    });
  });

  it("dahaFazla ikinci çağrıda ÖNCEKİ sayfanın nextCursor'ını fetchGuardiansPage'e geçirir", async () => {
    const ilkImlec: GuardianCursor = { createdAt: '2026-01-01T00:00:00Z', id: 'g1' };
    const ikinciImlec: GuardianCursor = { createdAt: '2026-01-02T00:00:00Z', id: 'g2' };
    mockedFetchGuardiansPage
      .mockResolvedValueOnce({ rows: [guardianRow({ id: 'g1' })], nextCursor: ilkImlec })
      .mockResolvedValueOnce({ rows: [guardianRow({ id: 'g2' })], nextCursor: ikinciImlec })
      .mockResolvedValueOnce({ rows: [guardianRow({ id: 'g3' })], nextCursor: null });

    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));

    await act(async () => {
      result.current.veliler.dahaFazla();
      await Promise.resolve();
      await Promise.resolve();
    });
    await waitFor(() => expect(mockedFetchGuardiansPage).toHaveBeenNthCalledWith(2, 'org-1', expect.anything(), ilkImlec));

    await act(async () => {
      result.current.veliler.dahaFazla();
      await Promise.resolve();
      await Promise.resolve();
    });
    await waitFor(() => expect(mockedFetchGuardiansPage).toHaveBeenNthCalledWith(3, 'org-1', expect.anything(), ikinciImlec));
  });
});

describe('useVeliler — detay', () => {
  it('sec(id) detay sorgusunu açar; öncesinde fetchGuardianDetail çağrılmaz', async () => {
    const detay = guardianRow({ id: 'g1', fullName: 'Elif Demir' });
    mockedFetchGuardianDetail.mockResolvedValue(detay);
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));

    expect(mockedFetchGuardianDetail).not.toHaveBeenCalled();

    act(() => {
      result.current.sec('g1');
    });

    await waitFor(() => expect(mockedFetchGuardianDetail).toHaveBeenCalledWith('org-1', 'g1'));
    await waitFor(() => expect(result.current.detay.data).toEqual(detay));
  });
});

describe('useVeliler — mutasyonlar', () => {
  it('guncelle başarısı toast.success(duzenle.kaydedildi) basar; guardianKeys.all VE childrenKeys.all invalidate edilir', async () => {
    mockedUpdateGuardian.mockResolvedValue(undefined);
    const { client, wrapper } = buildWrapper();
    const spy = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));

    const girdi: UpdateGuardianInput = {
      organizationId: 'org-1',
      guardianId: 'g1',
      fullName: 'Ayşe Yılmaz',
      phone: '05551234567',
      email: null,
      address: null,
    };
    await act(async () => {
      await result.current.guncelle.mutateAsync(girdi);
    });

    expect(mockedToastSuccess).toHaveBeenCalledWith(GUARDIANS_METIN.duzenle.kaydedildi);
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ queryKey: guardianKeys.all('org-1') }));
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ queryKey: childrenKeys.all('org-1') }));
  });

  it("kaldir hatası ('son_temsilci') mapGuardianError ile GERÇEK metinle toast.error basar", async () => {
    mockedUnlinkGuardianChild.mockRejectedValue(new Error('son_temsilci'));
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));

    act(() => {
      result.current.sec('g1');
    });

    await act(async () => {
      await result.current.kaldir.mutateAsync({ childId: 'child-1' }).catch(() => {});
    });

    expect(mockedUnlinkGuardianChild).toHaveBeenCalledWith({ organizationId: 'org-1', guardianId: 'g1', childId: 'child-1' });
    expect(mockedToastError).toHaveBeenCalledWith(mapGuardianError(new Error('son_temsilci')));
  });

  it("kisiCoz ret — `note` resolveChildContact'a geçer, cozuldu('rejected') toast basar", async () => {
    mockedResolveChildContact.mockResolvedValue(undefined);
    const { wrapper } = buildWrapper();
    const { result } = renderHook(() => useVeliler('org-1'), { wrapper });
    // Varsayılan sekme 'veliler' — `kisiler` sorgusu bu görevin `enabled:
    // sekme === 'kisiler'` yamasıyla artık burada AÇIK DEĞİL (Opus Dalga B
    // bulgusu 4). `kisiCoz` mutasyonu `kisiler` sorgusunun sonucuna bağlı
    // DEĞİL — hook'un ilk (veliler) sayfasının yerleşmesini beklemek yeterli
    // (diğer mutasyon testleriyle AYNI kalıp, bkz. yukarıdaki `guncelle`/
    // `kaldir` testleri).
    await waitFor(() => expect(result.current.veliler.isPending).toBe(false));

    await act(async () => {
      await result.current.kisiCoz.mutateAsync({
        contactId: 'c1',
        childId: 'child-1',
        approve: false,
        note: 'Telefon doğrulanamadı',
      });
    });

    expect(mockedResolveChildContact).toHaveBeenCalledWith({
      organizationId: 'org-1',
      contactId: 'c1',
      approve: false,
      note: 'Telefon doğrulanamadı',
    });
    expect(mockedToastSuccess).toHaveBeenCalledWith(GUARDIANS_METIN.kisiler.cozuldu('rejected'));
  });
});
