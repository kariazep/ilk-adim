// apps/web/tests/routes/gallery.test.tsx
// Y4-6 (F1, F4) — /gallery (Galeri) sayfası. Öğretmen Odası'nın "Galeri" sekmesi kendi sayfasına
// taşındı; eski sayfa testinin (teacher-portal.test.tsx, Y4-6'da silindi) galeri senaryoları
// burada yeni sayfa çizilerek koşar.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { MediaItemWithUrl } from '../../src/features/media/api';

// Radix Select (sınıf / öğrenci seçicileri) jsdom'da bu dört API'yi VARSAYAR.
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}
if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
// mediaKeys GERÇEK kalır; yalnız veri fonksiyonları + hook mock'lanır.
vi.mock('../../src/features/media/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/media/api')>();
  return {
    ...actual,
    fetchClassOptions: vi.fn(),
    fetchClassChildren: vi.fn(),
    useMedyaListesi: vi.fn(),
    yukle: vi.fn(),
    sil: vi.fn(),
  };
});
vi.mock('../../src/hooks/use-session', () => ({
  useSession: () => ({ status: 'authenticated', session: { user: { id: 'u1', email: 'ayse@okul.com' } } }),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchClassOptions, fetchClassChildren, useMedyaListesi, yukle, sil } from '../../src/features/media/api';
import { MEDIA_METIN } from '../../src/features/media/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster, toast } from '../../src/components/ui/toast';
import { MedyaYuklemeKarti } from '../../src/features/media/components/medya-yukleme-karti';
import GalleryPage from '../../src/routes/gallery';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchClassOptions = vi.mocked(fetchClassOptions);
const mockedFetchClassChildren = vi.mocked(fetchClassChildren);
const mockedUseMedyaListesi = vi.mocked(useMedyaListesi);
const mockedYukle = vi.mocked(yukle);
const mockedSil = vi.mocked(sil);

const METIN = MEDIA_METIN.galeri;
const SIL_ADI = new RegExp(`^${METIN.liste.silButonu}:`);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Papatya Anaokulu', logoUrl: null },
  };
}

function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const m = membership(role);
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  };
}

function locationValue(): LocationContextValue {
  return {
    status: 'ready',
    locations: [
      {
        id: 'loc-1',
        organizationId: 'org-1',
        name: 'Merkez',
        code: null,
        city: null,
        district: null,
        address: null,
        phone: null,
        email: null,
        capacity: null,
        isActive: true,
      },
    ],
    activeLocationId: 'loc-1',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  };
}

function mediaItem(overrides: Partial<MediaItemWithUrl> = {}): MediaItemWithUrl {
  return {
    id: 'm-1',
    classId: 'class-1',
    uploadedBy: 'u1',
    title: 'Bahçe etkinliği',
    description: null,
    targetChildId: null,
    storagePath: 'org-1/class-1/uuid.png',
    contentType: 'image',
    kvkkMasked: false,
    createdAt: '2026-08-05T10:00:00.000Z',
    url: 'https://signed/1',
    ...overrides,
  };
}

function renderPage() {
  const router = createMemoryRouter([{ path: '/gallery', element: <GalleryPage /> }], { initialEntries: ['/gallery'] });
  const sonuc = render(
    <QueryClientProvider client={createQueryClient()}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...sonuc, user: userEvent.setup() };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  // Varsayılan: tek sınıf (otomatik seçili) + boş galeri; her test kendi senaryosunu override eder.
  mockedFetchClassOptions.mockResolvedValue([{ id: 'class-1', name: 'Kelebekler' }]);
  mockedFetchClassChildren.mockResolvedValue([]);
  mockedUseMedyaListesi.mockReturnValue({ items: [], isPending: false, isError: false, refetch: vi.fn() });
});

// Güvenlik ağı — fake-timer testi kendi try/finally'siyle gerçek saate döner; beklenmedik bir
// hata sahte saatin sonraki testlere sızmasını burada da keser.
afterEach(() => {
  vi.useRealTimers();
});

describe('GalleryPage — sayfa kabuğu ve erişim', () => {
  it('başlık ve açıklama görünür, yükleme kartı açılır', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: MEDIA_METIN.galeriSayfasi.baslik })).toBeInTheDocument();
    expect(screen.getByText(MEDIA_METIN.galeriSayfasi.aciklama)).toBeInTheDocument();
    expect(await screen.findByText(METIN.yukleme.baslik)).toBeInTheDocument();
  });

});

describe('GalleryPage — sınıf seçimi ve durumlar', () => {
  it('tek sınıf: sınıf Select GÖSTERİLMEZ, yükleme kartı + boş galeri direkt görünür', async () => {
    renderPage();

    expect(await screen.findByText(METIN.yukleme.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: METIN.sinif.secEtiket })).not.toBeInTheDocument();
    expect(screen.getByText(MEDIA_METIN.bos.baslik)).toBeInTheDocument();
  });

  it('çoklu sınıf: Select gösterilir; sınıf seçilince useMedyaListesi seçili classId ile çağrılır', async () => {
    mockedFetchClassOptions.mockResolvedValue([
      { id: 'class-1', name: 'Kelebekler' },
      { id: 'class-2', name: 'Papatyalar' },
    ]);
    const { user } = renderPage();

    // >1 sınıf → otomatik seçim YOK, yükleme kartı henüz görünmez.
    expect(await screen.findByRole('combobox', { name: METIN.sinif.secEtiket })).toBeInTheDocument();
    expect(screen.queryByText(METIN.yukleme.baslik)).not.toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: METIN.sinif.secEtiket }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Papatyalar' }));

    await waitFor(() => expect(mockedUseMedyaListesi).toHaveBeenCalledWith('org-1', 'class-2'));
  });

  it('sınıf yoksa "Henüz sınıf yok" boş durumu gösterir', async () => {
    mockedFetchClassOptions.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(METIN.sinif.sinifYok.baslik)).toBeInTheDocument();
  });

  it('sınıf sorgusu hatasında hata + Tekrar dene gösterir', async () => {
    mockedFetchClassOptions.mockRejectedValue(new Error('boom'));
    renderPage();

    // createQueryClient retry:1 → hata durumu otomatik yeniden denemeden (~1000ms) SONRA görünür.
    expect(await screen.findByText(MEDIA_METIN.hata.baslik, {}, { timeout: 3000 })).toBeInTheDocument();
  });
});

describe('GalleryPage — yükleme kartı', () => {
  it('beyan işaretsizken sınıf-geneli Ekle DISABLED, işaretlenince aktif olur', async () => {
    const { user } = renderPage();
    await screen.findByText(METIN.yukleme.baslik);

    const dosyaInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(dosyaInput, new File(['x'], 'foto.png', { type: 'image/png' }));
    await user.type(screen.getByLabelText(METIN.yukleme.baslikEtiketi), 'Bahçe');

    const paylasButonu = screen.getByRole('button', { name: METIN.yukleme.paylas });
    expect(paylasButonu).toBeDisabled();

    await user.click(screen.getByRole('checkbox', { name: METIN.yukleme.kvkkBeyan }));
    expect(paylasButonu).toBeEnabled();
  });

  it('sınıf-geneli paylaşım: yukle doğru argümanlarla çağrılır, başarıda İNLINE bant (role=status) + form sıfırlanır; toast.success ÇAĞRILMAZ', async () => {
    mockedYukle.mockResolvedValue('media-yeni');
    const toastSuccessSpy = vi.spyOn(toast, 'success');
    const { user } = renderPage();
    await screen.findByText(METIN.yukleme.baslik);

    const dosya = new File(['x'], 'foto.png', { type: 'image/png' });
    await user.upload(document.querySelector('input[type="file"]') as HTMLInputElement, dosya);
    await user.type(screen.getByLabelText(METIN.yukleme.baslikEtiketi), 'Bahçe');
    await user.click(screen.getByRole('checkbox', { name: METIN.yukleme.kvkkBeyan }));
    await user.click(screen.getByRole('button', { name: METIN.yukleme.paylas }));

    await waitFor(() =>
      expect(mockedYukle).toHaveBeenCalledWith('org-1', 'class-1', dosya, null, true, true, 'Bahçe', null),
    );
    const bant = await screen.findByRole('status');
    expect(within(bant).getByText(METIN.yukleme.basarili)).toBeInTheDocument();
    expect(screen.queryByText(/^Seçilen dosya:/)).not.toBeInTheDocument();
    expect(toastSuccessSpy).not.toHaveBeenCalled();
    toastSuccessSpy.mockRestore();
  });

  it('başarı bandı 4 sn sonra otomatik kaybolur (fake timers) — unmount\'ta zamanlayıcı temizlenir', async () => {
    // İzole render (MedyaYuklemeKarti) — `findBy*` / `waitFor` Vitest'in sahte saatini algılamadığından
    // KULLANILMAZ; mutation'ın mikro-görevi `act` içinde elle akıtılır, sonra senkron sorgular.
    mockedYukle.mockResolvedValue('media-yeni');
    vi.useFakeTimers();
    try {
      const { unmount } = render(
        <QueryClientProvider client={createQueryClient()}>
          <MedyaYuklemeKarti orgId="org-1" classId="class-1" />
        </QueryClientProvider>,
      );

      const dosyaInput = document.querySelector('input[type="file"]') as HTMLInputElement;
      fireEvent.change(dosyaInput, { target: { files: [new File(['x'], 'foto.png', { type: 'image/png' })] } });
      fireEvent.change(screen.getByLabelText(METIN.yukleme.baslikEtiketi), { target: { value: 'Bahçe' } });
      fireEvent.click(screen.getByRole('checkbox', { name: METIN.yukleme.kvkkBeyan }));
      fireEvent.click(screen.getByRole('button', { name: METIN.yukleme.paylas }));

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(screen.getByText(METIN.yukleme.basarili)).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(4000);
      });
      expect(screen.queryByText(METIN.yukleme.basarili)).not.toBeInTheDocument();

      unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it('tek-öğrenci hedef: öğrenci seçilene kadar Ekle DISABLED; riza_yok hatası sözlük mesajıyla toast\'a düşer', async () => {
    mockedFetchClassChildren.mockResolvedValue([{ id: 'child-1', firstName: 'Ayşe', lastName: 'Yılmaz' }]);
    mockedYukle.mockRejectedValue(new Error('riza_yok'));
    const { user } = renderPage();
    await screen.findByText(METIN.yukleme.baslik);

    await user.click(screen.getByRole('radio', { name: METIN.yukleme.hedefTekOgrenci }));
    await user.upload(
      document.querySelector('input[type="file"]') as HTMLInputElement,
      new File(['x'], 'f.png', { type: 'image/png' }),
    );
    await user.type(screen.getByLabelText(METIN.yukleme.baslikEtiketi), 'Özel');

    const paylasButonu = screen.getByRole('button', { name: METIN.yukleme.paylas });
    expect(paylasButonu).toBeDisabled();

    await user.click(screen.getByRole('combobox', { name: METIN.yukleme.ogrenciSecEtiket }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Ayşe Yılmaz' }));
    expect(paylasButonu).toBeEnabled();

    await user.click(paylasButonu);

    expect(await screen.findByText(MEDIA_METIN.hatalar.riza_yok)).toBeInTheDocument();
  });
});

describe('GalleryPage — sınıf paylaşımları listesi', () => {
  it('yükleniyor iskeleti gösterir', async () => {
    mockedUseMedyaListesi.mockReturnValue({ items: [], isPending: true, isError: false, refetch: vi.fn() });
    const { container } = renderPage();
    await screen.findByText(METIN.yukleme.baslik);

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata durumunda "Tekrar dene" refetch\'i çağırır', async () => {
    const refetch = vi.fn();
    mockedUseMedyaListesi.mockReturnValue({ items: [], isPending: false, isError: true, refetch });
    const { user } = renderPage();

    const tekrarDeneButonlari = await screen.findAllByRole('button', { name: MEDIA_METIN.hata.tekrarDene });
    await user.click(tekrarDeneButonlari[tekrarDeneButonlari.length - 1]);

    expect(refetch).toHaveBeenCalled();
  });

  it('rozetler: video/KVKK-maskeli/özel doğru render edilir; her paylaşımda Sil butonu görünür', async () => {
    mockedUseMedyaListesi.mockReturnValue({
      items: [
        mediaItem({ id: 'm-video', contentType: 'video', uploadedBy: 'baska-kullanici' }),
        mediaItem({ id: 'm-ozel', targetChildId: 'child-1', kvkkMasked: true, uploadedBy: 'u1' }),
      ],
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    });
    renderPage();

    expect(await screen.findAllByText(MEDIA_METIN.rozetler.video)).toHaveLength(1);
    expect(screen.getByText(MEDIA_METIN.rozetler.ozel)).toBeInTheDocument();
    expect(screen.getByText(MEDIA_METIN.rozetler.kvkkMaskeli)).toBeInTheDocument();

    // m-video başkasının yüklemesi, m-ozel kendi yüklemesi (u1) → ikisinde de Sil VAR.
    expect(screen.getAllByRole('button', { name: SIL_ADI })).toHaveLength(2);
  });

  it.each([
    ['owner', 'baska-kullanici', true],
    ['admin', 'baska-kullanici', true],
  ] as const)('rol=%s, yükleyen=%s → Sil butonu görünür=%s', async (rol, yukleyenId, beklenirMi) => {
    mockedUseOrganization.mockReturnValue(orgValue(rol));
    mockedUseMedyaListesi.mockReturnValue({
      items: [mediaItem({ id: 'm-1', uploadedBy: yukleyenId })],
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    });
    renderPage();
    await screen.findByText('Bahçe etkinliği');

    const silButonu = screen.queryByRole('button', { name: SIL_ADI });
    if (beklenirMi) {
      expect(silButonu).toBeInTheDocument();
    } else {
      expect(silButonu).not.toBeInTheDocument();
    }
  });

  it('silme: onay diyaloğunda onaylayınca sil çağrılır', async () => {
    mockedSil.mockResolvedValue(undefined);
    mockedUseMedyaListesi.mockReturnValue({
      items: [mediaItem({ id: 'm-1', uploadedBy: 'u1' })],
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    });
    const { user } = renderPage();

    await user.click(await screen.findByRole('button', { name: SIL_ADI }));
    await user.click(screen.getByRole('button', { name: METIN.liste.silOnay.onayla }));

    await waitFor(() => expect(mockedSil).toHaveBeenCalledWith('org-1', 'm-1'));
  });
});
