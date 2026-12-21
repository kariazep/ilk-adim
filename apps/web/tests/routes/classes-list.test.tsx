// apps/web/tests/routes/classes-list.test.tsx
// /classes (Görev 5) — durumlar (§10.3): yükleniyor (iskelet kartlar) / hata (+ Tekrar dene) / kart grid + "Yeni Sınıf"
// dialogu. api katmanı settings-organization.test.tsx kalıbıyla
// (importOriginal) kısmen mock'lanır — yalnız fetchClasses/createClass
// sahtelenir, classKeys gerçek kalır. Router: Link (`/classes/:id`) gerçek
// bir router bağlamı ister — createMemoryRouter (okulsuz hesap sayfası testinin
// kalıbı; o test Y7-7'de silindi).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, MemoryRouter } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ClassSummary } from '../../src/features/classes/api';

// G88 Dalga D — Radix Select (yıl seçici) etkileşimi: jsdom pointer-capture/
// scrollIntoView polyfilleri attendance-index.test.tsx'ten dosya-yerel
// kopyalanır (AYNI kalıp — children-list.test.tsx kökeni).
if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// G20 Faz 4C — ClassesPage (kampüs pill'i) + ClassFormDialog (kampüs alanı)
// useLocations() tüketiyor — useOrganization İLE AYNI basit mock kalıbı.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
// G67-C Görev 2 (C1, Sonnet-B) — ClassFormDialog `useCariYil` tüketiyor
// (G67-B Görev 2); KANONİK importOriginal kalıbı, use-locations mock'u İLE AYNI.
vi.mock('../../src/features/academic-year/use-cari-yil', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/academic-year/use-cari-yil')>()),
  useCariYil: vi.fn(),
}));
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return {
    ...actual,
    fetchClasses: vi.fn(),
    createClass: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { useCariYil } from '../../src/features/academic-year/use-cari-yil';
import { fetchClasses, createClass, classKeys } from '../../src/features/classes/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { CLASSES_METIN } from '../../src/features/classes/messages';
import ClassesPage from '../../src/routes/classes';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseCariYil = vi.mocked(useCariYil);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedCreateClass = vi.mocked(createClass);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
}

function orgValue(partial: Partial<OrganizationContextValue> = {}): OrganizationContextValue {
  const m = membership('owner');
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

// G20 Faz 4C — varsayılan TEK kampüs (kampüs alanı/pill GİZLİ kalır); 2+
// kampüs senaryosu kendi testinde AÇIKÇA ezilir.
function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [
      {
        id: '11111111-1111-4111-8111-111111111111',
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
    activeLocationId: '11111111-1111-4111-8111-111111111111',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function sinif(overrides: Partial<ClassSummary> = {}): ClassSummary {
  return {
    id: 'class-1',
    name: 'Kelebekler',
    ageGroup: '3-4 yaş',
    capacity: 15,
    academicYear: '2026-2027',
    shift: 'sabah',
    colorIndex: 1,
    childCount: 10,
    teachers: [{ staffId: 's1', fullName: 'Ayşe Yılmaz' }],
    ...overrides,
  };
}

// G88 Dalga D — `initialEntry` opsiyonel: yıl görünümü testleri `?yil=…` ile
// başlar (`useSearchParams` gerçek bir router bağlamı ister, `createMemoryRouter`
// AYNEN kalır — yalnız başlangıç girdisi parametrik). `router` da döner
// (reports-analytics.test.tsx'teki AYNI kalıp) — yıl testleri URL senkronunu
// `router.state.location.search` ile doğrudan doğrular; mevcut
// `const { unmount } = renderPage()` / `const { container } = renderPage()`
// çağrıları `render()`in TÜM alanları (spread) korunduğu için AYNEN çalışır.
function renderPage(queryClient = createQueryClient(), initialEntry = '/') {
  const router = createMemoryRouter([{ path: '/', element: <ClassesPage /> }], {
    initialEntries: [initialEntry],
  });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...utils, router };
}

beforeEach(() => {
  // settings-organization.test.tsx'teki AYNI gerekçe — `resetAllMocks`
  // hem çağrı geçmişini hem kalıcı `mockResolvedValue` implementasyonlarını
  // temizler, testler-arası mock sızıntısına karşı.
  vi.resetAllMocks();
  // G20 Faz 4C — varsayılan TEK kampüs.
  mockedUseLocations.mockReturnValue(locationValue());
  // G67-C Görev 2 (C1) — varsayılan 'turetilmis': C1'in `useEffect`i yalnız
  // `kaynak === 'ayar'` iken çalışır, bu yüzden mevcut testlerin HİÇBİRİ
  // etkilenmez (use-dagitim.test.tsx'teki AYNI "varsayılan zararsız" ilkesi).
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'turetilmis', isPending: false });
});

describe('ClassesPage — kart listesi', () => {
  it('kartlar render edilir: ad, doluluk, öğretmen adları', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([
      sinif({ id: 'c1', name: 'Kelebekler', childCount: 10, capacity: 15, ageGroup: '3-4 yaş' }),
      sinif({ id: 'c2', name: 'Arılar', childCount: 5, capacity: null, ageGroup: '5-6 yaş', teachers: [] }),
    ]);
    renderPage();

    expect(await screen.findByText('Kelebekler')).toBeInTheDocument();
    expect(screen.getByText('3-4 yaş')).toBeInTheDocument();
    expect(screen.getByText('10 / 15')).toBeInTheDocument();
    expect(screen.getByText('Ayşe Yılmaz')).toBeInTheDocument();

    expect(screen.getByText('Arılar')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText(CLASSES_METIN.detay.ogretmenler.atanmadi)).toBeInTheDocument();

    expect(screen.getByText('Kelebekler').closest('a')).toHaveAttribute('href', '/classes/c1');
  });

  // G93-E (Görev B1d) — PageHeader artık `description` alır.
  it('G93-E — sayfa açıklaması CLASSES_METIN.liste.aciklama render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'c1', name: 'Kelebekler' })]);
    renderPage();

    expect(await screen.findByText(CLASSES_METIN.liste.aciklama)).toBeInTheDocument();
  });

  it('listeyi görür, fetchClasses aktif kampüsle çağrılır ve "Yeni Sınıf" butonu VAR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    renderPage();

    await screen.findByText('Kelebekler');
    expect(mockedFetchClasses).toHaveBeenCalledWith('org-1', '11111111-1111-4111-8111-111111111111');
    expect(screen.getByRole('button', { name: CLASSES_METIN.liste.yeniSinif })).toBeInTheDocument();
  });

  it('yüklenirken iskelet kartlar gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: CLASSES_METIN.liste.yeniSinif })).not.toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    // settings-organization.test.tsx'teki AYNI gerekçe: kalıcı
    // `mockRejectedValue` (retry:1 otomatik yeniden deneme kuyruk sızıntısını
    // önler).
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: CLASSES_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchClasses.mockResolvedValue([sinif()]);
    await user.click(tekrarDene);

    await screen.findByText('Kelebekler');
  });

  it('boş listede EmptyState "Henüz sınıf yok" + owner\'da "Sınıf Ekle" eylemi gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(CLASSES_METIN.liste.bos.baslik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: CLASSES_METIN.liste.bos.eylem })).toBeInTheDocument();
  });

  it('kapasite aşıldığında uyarı rozeti gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ childCount: 20, capacity: 15 })]);
    renderPage();

    expect(await screen.findByText(CLASSES_METIN.kapasiteAsimi)).toBeInTheDocument();
  });

  it('kapasite aşılmadığında uyarı rozeti YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ childCount: 10, capacity: 15 })]);
    renderPage();

    await screen.findByText('Kelebekler');
    expect(screen.queryByText(CLASSES_METIN.kapasiteAsimi)).not.toBeInTheDocument();
  });

  // G20 Faz 4C — kampüs kimlik pill'i.
  it('tek kampüslü okulda kart kampüs pill\'i GÖSTERMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ locationId: '11111111-1111-4111-8111-111111111111' })]);
    renderPage();

    await screen.findByText('Kelebekler');
    expect(screen.queryByText('Merkez')).not.toBeInTheDocument();
  });

  it('2+ kampüslü okulda kart kampüs pill\'i (kampüs adı) GÖSTERİR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [
          { ...locationValue().locations[0]!, id: '11111111-1111-4111-8111-111111111111', name: 'Merkez Kampüs' },
          { ...locationValue().locations[0]!, id: '22222222-2222-4222-8222-222222222222', name: 'Bahçelievler Kampüs' },
        ],
        canSelectAll: true,
        activeLocationId: 'all',
      }),
    );
    mockedFetchClasses.mockResolvedValue([sinif({ locationId: '22222222-2222-4222-8222-222222222222' })]);
    renderPage();

    expect(await screen.findByText('Bahçelievler Kampüs')).toBeInTheDocument();
    // fetchClasses'a filtre GEÇMEZ ('all' iken kampusFiltresi undefined döner).
    expect(mockedFetchClasses).toHaveBeenCalledWith('org-1', undefined);
  });

  // G20 Faz 5A — Faz 4C'nin salt `locations.length > 1` kuralından FARKLI:
  // BELİRLİ bir kampüs zaten seçiliyken (2+ kampüs olsa bile) pill GEREKSİZ.
  it('2+ kampüslü okulda ama BELİRLİ bir kampüs seçiliyken pill GÖSTERMEZ; fetchClasses o kampüsün id\'siyle çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [
          { ...locationValue().locations[0]!, id: '11111111-1111-4111-8111-111111111111', name: 'Merkez Kampüs' },
          { ...locationValue().locations[0]!, id: '22222222-2222-4222-8222-222222222222', name: 'Bahçelievler Kampüs' },
        ],
        canSelectAll: true,
        activeLocationId: '22222222-2222-4222-8222-222222222222',
      }),
    );
    mockedFetchClasses.mockResolvedValue([sinif({ locationId: '22222222-2222-4222-8222-222222222222' })]);
    renderPage();

    await screen.findByText('Kelebekler');
    expect(screen.queryByText('Bahçelievler Kampüs')).not.toBeInTheDocument();
    expect(mockedFetchClasses).toHaveBeenCalledWith('org-1', '22222222-2222-4222-8222-222222222222');
  });
});

describe('ClassesPage — Yeni Sınıf dialogu', () => {
  it('dialogda geçerli submit → createClass doğru argümanlarla (colorIndex dahil) çağrılır + classKeys.list invalidate edilir + başarı toast\'ı', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'c1', name: 'Kelebekler' })]);
    mockedCreateClass.mockResolvedValue('new-id');
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Kelebekler');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.liste.yeniSinif }));

    const nameInput = await screen.findByLabelText(CLASSES_METIN.form.alanlar.name.etiket, {
      exact: false,
    });
    await user.type(nameInput, 'Papatyalar');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.form.kaydet }));

    // mevcut sınıf sayısı (1) % 6 + 1 = 2
    await waitFor(() =>
      expect(mockedCreateClass).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ name: 'Papatyalar' }),
        2,
      ),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: classKeys.list('org-1') });
    await screen.findByText(CLASSES_METIN.form.basariliOlustur);
  });

  // G20 Faz 4C — kampüs alanı.
  it('tek kampüslü okulda "Kampüs" alanı GİZLİ; createClass locationId null ile çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedCreateClass.mockResolvedValue('new-id');
    const user = userEvent.setup();
    renderPage();

    const yeniSinif = await screen.findByRole('button', { name: CLASSES_METIN.liste.bos.eylem });
    await user.click(yeniSinif);
    const nameInput = await screen.findByLabelText(CLASSES_METIN.form.alanlar.name.etiket, { exact: false });
    expect(
      screen.queryByLabelText(CLASSES_METIN.form.alanlar.locationId.etiket, { exact: false }),
    ).not.toBeInTheDocument();
    await user.type(nameInput, 'Papatyalar');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.form.kaydet }));

    await waitFor(() =>
      expect(mockedCreateClass).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ locationId: null }),
        1,
      ),
    );
  });

  it('2+ kampüslü okulda "Kampüs" alanının varsayılanı aktif kampüstür (Select\'e hiç dokunmadan submit doğru locationId taşır)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [
          { ...locationValue().locations[0]!, id: '11111111-1111-4111-8111-111111111111', name: 'Merkez Kampüs' },
          { ...locationValue().locations[0]!, id: '22222222-2222-4222-8222-222222222222', name: 'Bahçelievler Kampüs' },
        ],
        canSelectAll: true,
        activeLocationId: '22222222-2222-4222-8222-222222222222',
      }),
    );
    mockedFetchClasses.mockResolvedValue([]);
    mockedCreateClass.mockResolvedValue('new-id');
    const user = userEvent.setup();
    renderPage();

    const yeniSinif = await screen.findByRole('button', { name: CLASSES_METIN.liste.bos.eylem });
    await user.click(yeniSinif);
    const nameInput = await screen.findByLabelText(CLASSES_METIN.form.alanlar.name.etiket, { exact: false });
    await screen.findByLabelText(CLASSES_METIN.form.alanlar.locationId.etiket, { exact: false });
    // Select'e HİÇ dokunulmadan (varsayılan RHF defaultValues'tan gelir) submit.
    await user.type(nameInput, 'Papatyalar');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.form.kaydet }));

    await waitFor(() =>
      expect(mockedCreateClass).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ name: 'Papatyalar', locationId: '22222222-2222-4222-8222-222222222222' }),
        1,
      ),
    );
  });

  it('2+ kampüslü okulda "Tüm kampüsler" aktifken varsayılan BOŞ kalır; seçilmeden submit doğrulama hatası verir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [
          { ...locationValue().locations[0]!, id: '11111111-1111-4111-8111-111111111111', name: 'Merkez Kampüs' },
          { ...locationValue().locations[0]!, id: '22222222-2222-4222-8222-222222222222', name: 'Bahçelievler Kampüs' },
        ],
        canSelectAll: true,
        activeLocationId: 'all',
      }),
    );
    mockedFetchClasses.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    const yeniSinif = await screen.findByRole('button', { name: CLASSES_METIN.liste.bos.eylem });
    await user.click(yeniSinif);
    const nameInput = await screen.findByLabelText(CLASSES_METIN.form.alanlar.name.etiket, { exact: false });
    await user.type(nameInput, 'Papatyalar');
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.form.kaydet }));

    await screen.findByText(CLASSES_METIN.form.alanlar.locationId.gerekli);
    expect(mockedCreateClass).not.toHaveBeenCalled();
  });

  it('boş ad → Türkçe doğrulama hatası gösterir, createClass ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    const yeniSinif = await screen.findByRole('button', { name: CLASSES_METIN.liste.yeniSinif });
    await user.click(yeniSinif);
    await screen.findByLabelText(CLASSES_METIN.form.alanlar.name.etiket, { exact: false });
    await user.click(screen.getByRole('button', { name: CLASSES_METIN.form.kaydet }));

    expect(await screen.findByText('Sınıf adı gerekli')).toBeInTheDocument();
    expect(mockedCreateClass).not.toHaveBeenCalled();
  });

  // İnceleme düzeltmesi (Important, A6-G5 dersinin tekrarı) — class-form-dialog.tsx'teki
  // capacity Controller onChange dönüşümü (boş→undefined / dolu→ham metin,
  // classes-step.tsx'teki AYNI form tuzağı a) önceki testlerde HİÇ tetiklenmiyordu
  // (workaround söküldüğünde 10/10 yeşil kalıyordu — kanıtlandı, aşağıda geri
  // alındı). onboarding-steps.test.tsx'teki ClassesStep üç testinin (a/b/c) AYNAsı.
  describe('kapasite dönüşümü (form tuzağı a)', () => {
    it('(a) kapasiteye hiç dokunulmadan geçerli submit → createClass capacity undefined ile çağrılır', async () => {
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchClasses.mockResolvedValue([]);
      mockedCreateClass.mockResolvedValue('new-id');
      const user = userEvent.setup();
      renderPage();

      const yeniSinif = await screen.findByRole('button', { name: CLASSES_METIN.liste.yeniSinif });
      await user.click(yeniSinif);
      const nameInput = await screen.findByLabelText(CLASSES_METIN.form.alanlar.name.etiket, {
        exact: false,
      });
      await user.type(nameInput, 'Papatyalar');
      // Kapasite kasıtlı olarak hiç dokunulmadan boş bırakılıyor — onChange
      // dönüşümü hiç ÇALIŞMAZ, defaultValues'taki undefined aynen kalır.
      await user.click(screen.getByRole('button', { name: CLASSES_METIN.form.kaydet }));

      await waitFor(() =>
        expect(mockedCreateClass).toHaveBeenCalledWith(
          'org-1',
          expect.objectContaining({ name: 'Papatyalar', capacity: undefined }),
          1,
        ),
      );
    });

    it('(b) kapasiteye yazıp temizleyince submit GEÇER, createClass capacity undefined ile çağrılır (asıl koruma senaryosu: yaz→temizle)', async () => {
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchClasses.mockResolvedValue([]);
      mockedCreateClass.mockResolvedValue('new-id');
      const user = userEvent.setup();
      renderPage();

      const yeniSinif = await screen.findByRole('button', { name: CLASSES_METIN.liste.yeniSinif });
      await user.click(yeniSinif);
      const nameInput = await screen.findByLabelText(CLASSES_METIN.form.alanlar.name.etiket, {
        exact: false,
      });
      await user.type(nameInput, 'Papatyalar');
      const capacityInput = screen.getByLabelText(CLASSES_METIN.form.alanlar.capacity.etiket, {
        exact: false,
      });
      await user.type(capacityInput, '5');
      await user.clear(capacityInput);
      await user.click(screen.getByRole('button', { name: CLASSES_METIN.form.kaydet }));

      await waitFor(() =>
        expect(mockedCreateClass).toHaveBeenCalledWith(
          'org-1',
          expect.objectContaining({ name: 'Papatyalar', capacity: undefined }),
          1,
        ),
      );
      expect(screen.queryByText('Kapasite pozitif olmalı')).not.toBeInTheDocument();
    });

    it('(c) dolu kapasiteyle submit → createClass capacity sayıya coerce edilmiş (12) değerle çağrılır', async () => {
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchClasses.mockResolvedValue([]);
      mockedCreateClass.mockResolvedValue('new-id');
      const user = userEvent.setup();
      renderPage();

      const yeniSinif = await screen.findByRole('button', { name: CLASSES_METIN.liste.yeniSinif });
      await user.click(yeniSinif);
      const nameInput = await screen.findByLabelText(CLASSES_METIN.form.alanlar.name.etiket, {
        exact: false,
      });
      await user.type(nameInput, 'Papatyalar');
      const capacityInput = screen.getByLabelText(CLASSES_METIN.form.alanlar.capacity.etiket, {
        exact: false,
      });
      await user.type(capacityInput, '12');
      await user.click(screen.getByRole('button', { name: CLASSES_METIN.form.kaydet }));

      await waitFor(() =>
        expect(mockedCreateClass).toHaveBeenCalledWith(
          'org-1',
          expect.objectContaining({ name: 'Papatyalar', capacity: 12 }),
          1,
        ),
      );
    });
  });

  // G67-C Görev 2 (C1, Sonnet-B) — sınıf formunun `academicYear` varsayımı
  // org'un cari eğitim yılına GEÇ senkronlanır (`useCariYil` react-query'den
  // sonradan çözülebilir); yalnız oluşturma modunda ve kullanıcı alana HENÜZ
  // dokunmadıysa. `rerender` AYNI `router`/`queryClient` ile — RTL `act()`
  // sarmalı sayesinde efekt senkron flush olur, ekstra bekleme GEREKMEZ.
  describe('C1 — academicYear cari yıl senkronu', () => {
    // `createMemoryRouter`+`RouterProvider` (dosyanın geri kalanının kalıbı)
    // KENDİ dahili store aboneliği (useSyncExternalStore) yüzünden RTL
    // `rerender()`in yeniden çizdiği bir üst ağaçta içeriğini ATLAYABİLİR —
    // bu iki test yalnız `rerender()`in `ClassFormDialog`e GERÇEKTEN ulaştığını
    // garanti eden deklaratif `MemoryRouter`ı kullanır (ClassesPage yalnız
    // `Link` tüketiyor, veri-router'a özgü hiçbir hook YOK — ikisiyle de çalışır).
    function acRerenderliSayfa(queryClient = createQueryClient()) {
      // ÖNEMLİ — her çağrıda TAZE bir eleman ağacı kurulur (`agac()` bir
      // FONKSİYON): React aynı REFERANSLI props'u (Object.is) gördüğünde
      // bekleyen bir state güncellemesi yoksa alt ağacı TAMAMEN atlar
      // ("bailout" — sabit bir `agac` değişkenini yeniden `rerender`e vermek
      // `ClassFormDialog`in HİÇ yeniden render EDİLMEMESİNE yol açtı, ampirik
      // olarak doğrulandı); taze JSX çağrısı her seviyede YENİ props nesnesi
      // üretir, bailout'u devre dışı bırakır.
      const agac = () => (
        <QueryClientProvider client={queryClient}>
          <Toaster />
          <MemoryRouter initialEntries={['/']}>
            <ClassesPage />
          </MemoryRouter>
        </QueryClientProvider>
      );
      const utils = render(agac());
      const yenidenCiz = () => utils.rerender(agac());
      return { ...utils, yenidenCiz };
    }

    it('ayar satırı GEÇ gelince (kaynak "ayar"a döner) academicYear alanı günceller', async () => {
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchClasses.mockResolvedValue([]);
      mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'turetilmis', isPending: true });
      const user = userEvent.setup();
      const { yenidenCiz } = acRerenderliSayfa();

      const yeniSinif = await screen.findByRole('button', { name: CLASSES_METIN.liste.bos.eylem });
      await user.click(yeniSinif);
      // G88 Dalga D — dialoga SCOPE'lanmış sorgu: sayfa artık (bu görevle
      // eklenen) "Eğitim yılı" yıl Select etiketini de taşıyor; `exact:
      // false` (zorunlu-alan sr-only ekinden dolayı GEREKLİ) BUNUNLA
      // büyük/küçük harf DUYARSIZ çakışırdı — `within(dialog)` çakışmayı çözer.
      const dialog = await screen.findByRole('dialog');
      const academicYearInput = await within(dialog).findByLabelText(
        CLASSES_METIN.form.alanlar.academicYear.etiket,
        { exact: false },
      );
      expect(academicYearInput).toHaveValue('2026-2027');

      mockedUseCariYil.mockReturnValue({ yil: '2030-2031', kaynak: 'ayar', isPending: false });
      yenidenCiz();

      await waitFor(() => expect(academicYearInput).toHaveValue('2030-2031'));
    });

    it('kullanıcı academicYear alanına dokunduysa ayar satırı GEÇ gelse bile alan EZİLMEZ', async () => {
      mockedUseOrganization.mockReturnValue(orgValue());
      mockedFetchClasses.mockResolvedValue([]);
      mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'turetilmis', isPending: true });
      const user = userEvent.setup();
      const { yenidenCiz } = acRerenderliSayfa();

      const yeniSinif = await screen.findByRole('button', { name: CLASSES_METIN.liste.bos.eylem });
      await user.click(yeniSinif);
      // G88 Dalga D — dialoga SCOPE'lanmış sorgu (yukarıdaki testin AYNI gerekçesi).
      const dialog = await screen.findByRole('dialog');
      const academicYearInput = await within(dialog).findByLabelText(
        CLASSES_METIN.form.alanlar.academicYear.etiket,
        { exact: false },
      );
      await user.clear(academicYearInput);
      await user.type(academicYearInput, '2099-2100');

      mockedUseCariYil.mockReturnValue({ yil: '2030-2031', kaynak: 'ayar', isPending: false });
      yenidenCiz();

      expect(academicYearInput).toHaveValue('2099-2100');
    });
  });
});

// G88 Dalga D — /classes yıl görünümü: fetchClasses yıl süzgeci + yıl Select
// (?yil=) + geçmiş yıl salt-okunur. `beforeEach`teki tek-kampüslü fikstür
// AYNEN kalır (aktif kampüs id'si LOC_ID); `mockedUseCariYil` varsayılanı
// '2026-2027' — `cariSinif` fikstürünün academicYear'iyle AYNI (bu grup
// DIŞINDAKİ testleri kırmayan aynı ilke).
describe('ClassesPage — yıl görünümü (G88 Dalga D)', () => {
  const LOC_ID = '11111111-1111-4111-8111-111111111111';

  // İki sorgu (ana + yıl-seçenekleri) AYNI `mockedFetchClasses` mock'unu
  // paylaşır — gerçekçi bir kaynak simülasyonu: academicYear verilmişse o
  // yıla süzer, verilmemişse (yıl-seçenekleri sorgusu VEYA "Tüm yıllar")
  // TÜM satırları döner.
  function siniflarKaynagi(tumSiniflar: ClassSummary[]) {
    return async (_orgId: string, _locationId?: string, academicYear?: string): Promise<ClassSummary[]> =>
      academicYear ? tumSiniflar.filter((s) => s.academicYear === academicYear) : tumSiniflar;
  }

  const cariSinif = sinif({ id: 'c1', name: 'Kelebekler', academicYear: '2026-2027' });
  const gecmisSinif = sinif({ id: 'c2', name: 'Arılar', academicYear: '2025-2026', teachers: [] });

  it('varsayılanda ana sorgu cari yılla ("2026-2027") çağrılır, yıl-seçenekleri sorgusu yılsız; geçmiş yıl kartı YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockImplementation(siniflarKaynagi([cariSinif, gecmisSinif]));
    renderPage();

    expect(await screen.findByText('Kelebekler')).toBeInTheDocument();
    expect(mockedFetchClasses).toHaveBeenCalledWith('org-1', LOC_ID, '2026-2027');
    expect(mockedFetchClasses).toHaveBeenCalledWith('org-1', LOC_ID);
    // NEGATİF — ana sorgu academicYear'a süzdüğü için geçmiş yıl satırı hiç gelmez.
    expect(screen.queryByText('Arılar')).not.toBeInTheDocument();
  });

  it('NEGATİF: cari yılda (varsayılan) kartta "Geçmiş yıl" rozeti YOK, "Sınıf Ekle" VAR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockImplementation(siniflarKaynagi([cariSinif]));
    renderPage();

    expect(await screen.findByText('Kelebekler')).toBeInTheDocument();
    expect(screen.queryByText(CLASSES_METIN.yil.gecmisYil)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: CLASSES_METIN.liste.yeniSinif })).toBeInTheDocument();
  });

  it('"Tüm yıllar" (?yil=all) → ana sorgu academicYear\'sız çağrılır; hem cari hem geçmiş kart listelenir, yalnız geçmişte rozet var, "Sınıf Ekle" VAR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockImplementation(siniflarKaynagi([cariSinif, gecmisSinif]));
    renderPage(createQueryClient(), '/?yil=all');

    expect(await screen.findByText('Kelebekler')).toBeInTheDocument();
    expect(await screen.findByText('Arılar')).toBeInTheDocument();
    // Ana sorgu 3. argümanı `undefined` ile ("Tüm yıllar") çağrıldı.
    expect(mockedFetchClasses).toHaveBeenCalledWith('org-1', LOC_ID, undefined);
    // Yıl-seçenekleri sorgusu (2 argüman) AYRICA çağrıldı.
    expect(mockedFetchClasses).toHaveBeenCalledWith('org-1', LOC_ID);

    const cariKart = screen.getByText('Kelebekler').closest('a') as HTMLElement;
    const gecmisKart = screen.getByText('Arılar').closest('a') as HTMLElement;
    expect(within(cariKart).queryByText(CLASSES_METIN.yil.gecmisYil)).not.toBeInTheDocument();
    expect(within(gecmisKart).getByText(CLASSES_METIN.yil.gecmisYil)).toBeInTheDocument();
    // "Tüm yıllar"da düğme GÖRÜNÜR (cari yıl da listededir).
    expect(screen.getByRole('button', { name: CLASSES_METIN.liste.yeniSinif })).toBeInTheDocument();
  });

  it('geçmiş yıl (?yil=2025-2026) seçiliyken kartta "Geçmiş yıl" rozeti VAR, "Sınıf Ekle" düğmesi YOK (salt-okunur)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockImplementation(siniflarKaynagi([gecmisSinif]));
    renderPage(createQueryClient(), '/?yil=2025-2026');

    expect(await screen.findByText('Arılar')).toBeInTheDocument();
    expect(screen.getByText(CLASSES_METIN.yil.gecmisYil)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: CLASSES_METIN.liste.yeniSinif })).not.toBeInTheDocument();
  });

  it('boş listede geçmiş yıl seçiliyken "Sınıf Ekle" boş-durum eylemi de YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockImplementation(siniflarKaynagi([]));
    renderPage(createQueryClient(), '/?yil=2025-2026');

    expect(await screen.findByText(CLASSES_METIN.liste.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: CLASSES_METIN.liste.bos.eylem })).not.toBeInTheDocument();
  });

  it('Select\'ten geçmiş bir yıl seçilince URL ?yil=… olur ve fetchClasses o yılla çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockImplementation(siniflarKaynagi([cariSinif, gecmisSinif]));
    const user = userEvent.setup();
    const { router } = renderPage();

    await screen.findByText('Kelebekler');
    const secici = screen.getByRole('combobox', { name: CLASSES_METIN.yil.etiket });
    await user.click(secici);
    const secenek = await screen.findByRole('option', { name: '2025-2026' });
    await user.click(secenek);

    await waitFor(() => expect(router.state.location.search).toContain('yil=2025-2026'));
    await waitFor(() => expect(mockedFetchClasses).toHaveBeenCalledWith('org-1', LOC_ID, '2025-2026'));
    await screen.findByText('Arılar');
  });
});
