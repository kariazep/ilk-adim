// apps/web/tests/features/media/galeri-klasore-kaydet.test.tsx —
// Y4-5b P4 (F7): galeri sekmesinin "Klasöre kaydet" düğmesi. Klasör seçme
// penceresi (`window.showDirectoryPicker`) jsdom'da yoktur; testler onu sahte
// işlevle ekler ve her testten sonra kaldırır.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { LocationContextValue } from '../../../src/hooks/use-locations';
import type { MediaItemWithUrl } from '../../../src/features/media/api';

vi.mock('../../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
vi.mock('../../../src/hooks/use-session', () => ({
  useSession: () => ({ status: 'authenticated', session: { user: { id: 'u1', email: 'ayse@okul.com' } } }),
}));
vi.mock('../../../src/features/media/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/media/api')>();
  return {
    ...actual,
    fetchClassOptions: vi.fn(),
    fetchClassChildren: vi.fn(),
    useMedyaListesi: vi.fn(),
    yukle: vi.fn(),
    sil: vi.fn(),
  };
});

import { useLocations } from '../../../src/hooks/use-locations';
import { fetchClassOptions, fetchClassChildren, useMedyaListesi } from '../../../src/features/media/api';
import { MEDIA_METIN } from '../../../src/features/media/messages';
import { createQueryClient } from '../../../src/lib/query';
import { Toaster } from '../../../src/components/ui/toast';
import { GaleriSekmesi } from '../../../src/features/media/components/galeri-sekmesi';

const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchClassOptions = vi.mocked(fetchClassOptions);
const mockedFetchClassChildren = vi.mocked(fetchClassChildren);
const mockedUseMedyaListesi = vi.mocked(useMedyaListesi);

const METIN = MEDIA_METIN.klasoreKaydet;

function oge(overrides: Partial<MediaItemWithUrl> = {}): MediaItemWithUrl {
  return {
    id: 'm-1',
    classId: 'class-1',
    uploadedBy: 'u1',
    title: 'Bahçe',
    description: null,
    targetChildId: null,
    storagePath: 'org-1/class-1/uuid.png',
    contentType: 'image',
    kvkkMasked: false,
    createdAt: '2026-11-22T09:00:00.000Z',
    url: 'https://imzali/1',
    ...overrides,
  };
}

function locationValue(): LocationContextValue {
  return {
    status: 'ready',
    locations: [],
    activeLocationId: 'loc-1',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  };
}

function sahteKlasor() {
  const yazilanlar: string[] = [];
  return {
    yazilanlar,
    klasor: {
      getFileHandle: vi.fn(async (ad: string) => ({
        createWritable: async () => ({
          write: async () => {
            yazilanlar.push(ad);
          },
          close: async () => {},
        }),
      })),
    },
  };
}

function seciciEkle(secici: () => Promise<unknown>) {
  Object.defineProperty(window, 'showDirectoryPicker', { value: secici, configurable: true, writable: true });
}

function renderSekme() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <Toaster />
      <GaleriSekmesi orgId="org-1" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchClassOptions.mockResolvedValue([{ id: 'class-1', name: 'Kelebekler' }]);
  mockedFetchClassChildren.mockResolvedValue([]);
  mockedUseMedyaListesi.mockReturnValue({
    items: [oge({ id: 'm-1', url: 'https://imzali/1' }), oge({ id: 'm-2', url: 'https://imzali/2' })],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  });
});

afterEach(() => {
  Reflect.deleteProperty(window, 'showDirectoryPicker');
  vi.unstubAllGlobals();
});

describe('Galeri — Klasöre kaydet', () => {
  it('tarayıcıda klasör seçme penceresi yoksa düğme görünmez', async () => {
    renderSekme();
    await screen.findAllByText('Bahçe');
    expect(screen.queryByRole('button', { name: METIN.dugme })).not.toBeInTheDocument();
  });

  it('liste boşken düğme kapalıdır', async () => {
    seciciEkle(vi.fn());
    mockedUseMedyaListesi.mockReturnValue({ items: [], isPending: false, isError: false, refetch: vi.fn() });
    renderSekme();
    expect(await screen.findByRole('button', { name: METIN.dugme })).toBeDisabled();
  });

  it('kullanıcı klasör seçmekten vazgeçerse ileti çıkmaz, hiçbir dosya yazılmaz', async () => {
    const fetchSahte = vi.fn();
    vi.stubGlobal('fetch', fetchSahte);
    const secici = vi.fn(async () => {
      throw new DOMException('İptal', 'AbortError');
    });
    seciciEkle(secici);
    const user = userEvent.setup();
    renderSekme();

    await user.click(await screen.findByRole('button', { name: METIN.dugme }));

    await waitFor(() => expect(secici).toHaveBeenCalledTimes(1));
    expect(fetchSahte).not.toHaveBeenCalled();
    expect(screen.queryByText(/kaydedildi/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: METIN.dugme })).toBeEnabled();
  });

  it('kaydederken ilerleme, bitince gerçek sayılarla sonuç iletisi gösterilir', async () => {
    let birinciyiBitir: (yanit: Response) => void = () => {};
    const fetchSahte = vi.fn((adres: string) =>
      adres === 'https://imzali/1'
        ? new Promise<Response>((coz) => {
            birinciyiBitir = coz;
          })
        : Promise.resolve(new Response(new Blob(['v']), { status: 200 })),
    );
    vi.stubGlobal('fetch', fetchSahte);
    const { klasor, yazilanlar } = sahteKlasor();
    seciciEkle(vi.fn(async () => klasor));
    const user = userEvent.setup();
    renderSekme();

    await user.click(await screen.findByRole('button', { name: METIN.dugme }));

    expect(await screen.findByRole('button', { name: METIN.suruyor(0, 2) })).toBeDisabled();
    birinciyiBitir(new Response(new Blob(['v']), { status: 200 }));

    expect(await screen.findByText(METIN.sonuc(2, 2))).toBeInTheDocument();
    expect(METIN.sonuc(2, 2)).toBe("2 dosyadan 2'si kaydedildi.");
    expect(yazilanlar).toEqual(['Bahçe-22.11.2026.png', 'Bahçe-22.11.2026-2.png']);
    expect(await screen.findByRole('button', { name: METIN.dugme })).toBeEnabled();
  });
});
