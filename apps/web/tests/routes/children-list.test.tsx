// apps/web/tests/routes/children-list.test.tsx
// /children (Aşama 8 Görev 5) — üç durum (§10.3):
// yükleniyor (iskelet) / hata (+ Tekrar dene) / filtre şeridi + tablo +
// "Daha Fazla Yükle" (keyset cursor). api katmanı classes-list.test.tsx
// kalıbıyla (importOriginal) kısmen mock'lanır — fetchChildrenPage/
// fetchClasses sahtelenir, childrenKeys/classKeys gerçek kalır (childAge/
// formatYas de GERÇEK — yaş kolonu bu ikisiyle hesaplanır, testte
// hardcode edilmez). Router: satır adı /children/:id'e, "Çocuk Ekle"
// /children/new'e gider — createMemoryRouter (classes-list.test.tsx kalıbı).
//
// Select etkileşimi (sınıf filtresi testi) — jsdom Radix Select'in
// pointer-capture/scrollIntoView'ı sağlamıyor; classes-detail.test.tsx'teki
// AYNI dosya-yerel polyfill kalıbı burada da kullanılır.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { maskeleTelefon } from '@shared/mask';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ClassSummary } from '../../src/features/classes/api';
import type { ChildCursor, ChildPage, ChildRow, EmergencyContactChildRow } from '../../src/features/children/api';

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
// G20 Faz 5A — ChildrenPage artık useLocations() tüketiyor (kampüs filtresi
// + kolon görünürlüğü) — useOrganization İLE AYNI basit mock kalıbı.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return {
    ...actual,
    fetchChildrenPage: vi.fn(),
    // G22 Faz 5 fix turu 1 (Opus incelemesi IMPORTANT 3) — "Acil Durum
    // Listesi" artık EAGER DEĞİL (saglik-tablosu.tsx kalıbı: tıklama
    // tetikler); yalnız acil-liste testleri bu mock'u AÇIKÇA kurar. Yine de
    // mock'lu bırakılır — gerçek supabase çağrısı denenmesin diye (herhangi
    // bir test yanlışlıkla butona tıklarsa).
    fetchEmergencyContactsList: vi.fn(),
  };
});
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return {
    ...actual,
    fetchClasses: vi.fn(),
  };
});
// `supabase.rpc` module-seviyesinde sahtelenir (health-api.test.ts'teki kalıp):
// ekranın doğrudan RPC çağrıları (ör. log_pii_view) GERÇEK QueryClientProvider
// içinde çalışır.
vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
// G109 — "Dışa aktar" menüsünün indirme uçları (Excel / CSV) taklit edilir; menü gerçektir.
// lib/print BİLEREK taklit EDİLMEZ: acil liste testleri gerçek belgeAdiylaYazdir → window.print
// casusuna dayanır.
vi.mock('../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/lib/excel')>()),
  xlsxIndir: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchChildrenPage, fetchEmergencyContactsList, childAge } from '../../src/features/children/api';
import { fetchClasses } from '../../src/features/classes/api';
import { supabase } from '../../src/lib/supabase';
import { xlsxIndir } from '../../src/lib/excel';
import { csvIndir } from '../../src/lib/csv';
import { createQueryClient } from '../../src/lib/query';
import { CHILDREN_METIN, formatYas } from '../../src/features/children/messages';
import { MASKELEME_METIN } from '../../src/features/privacy/reveal-messages';
import { CONSENT_BADGE_LABEL } from '../../src/components/ui/consent-badge';
import { Toaster } from '../../src/components/ui/toast';
import { UI_METIN } from '../../src/components/ui/messages';
import ChildrenPage from '../../src/routes/children';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchChildrenPage = vi.mocked(fetchChildrenPage);
const mockedFetchEmergencyContactsList = vi.mocked(fetchEmergencyContactsList);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedRpc = vi.mocked(supabase.rpc);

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

// G20 Faz 5A — varsayılan TEK kampüs (filtre/kolon davranışı BU dosyanın
// konusu DEĞİL — ayrı describe'da açıkça ezilir).
function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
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
    teachers: [],
    ...overrides,
  };
}

function cocuk(overrides: Partial<ChildRow> = {}): ChildRow {
  return {
    id: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
    birthDate: '2020-03-15',
    status: 'active',
    photoUrl: null,
    photoConsent: false,
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    primaryGuardian: { fullName: 'Ayşe Aydın', phone: '05551234567' },
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function sayfa(rows: ChildRow[], nextCursor: ChildCursor | null = null): ChildPage {
  return { rows, nextCursor };
}

// G22 Faz 5 — "Acil Durum Listesi" yazdırma aracı fixture'ı. `contacts`
// dizisi burada BİLEREK ZATEN SIRALI verilir (fetchEmergencyContactsList'in
// KENDİ sıralama mantığı features/children-api.test.ts'te AYRICA birim
// test edilir — burada bileşenin verilen sırayı KORUYARAK render ettiği
// doğrulanır, YENİDEN SIRALAMADIĞI).
function acilSatir(overrides: Partial<EmergencyContactChildRow> = {}): EmergencyContactChildRow {
  return {
    childId: 'child-1',
    fullName: 'Zeynep Aydın',
    className: 'Kelebekler',
    contacts: [
      { id: 'g-1', name: 'Birinci Öncelik', phone: '05551110001' },
      { id: 'g-2', name: 'İkinci Öncelik', phone: '05551110002' },
      { id: 'c-1', name: 'Onaylı Komşu', phone: '05551110003' },
    ],
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <ChildrenPage /> },
      { path: '/children/new', element: <p>Yeni Çocuk Sayfası</p> },
      { path: '/children/:childId', element: <p>Çocuk Detayı</p> },
    ],
    { initialEntries: ['/'] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      {/* G22 Faz 5 fix turu 1 — acil-liste yazdırma sorgusu hata verirse
          gerçek bir toast gösterir (MINOR 4 kapanışı); diğer testler bu
          bileşeni hiç görmez (toast tetiklenmedikçe içerik render etmez). */}
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // classes-list.test.tsx'teki AYNI gerekçe — kalıcı mock implementasyonlarının
  // testler-arası sızıntısına karşı.
  vi.resetAllMocks();
  mockedUseLocations.mockReturnValue(locationValue());
  // G22 Faz 5 — varsayılan-boş (dosya başı yorumu AYNEN); yalnız acil-liste
  // odaklı testler AÇIKÇA mockResolvedValue kurar.
  mockedFetchEmergencyContactsList.mockResolvedValue([]);
});

describe('ChildrenPage — satır render', () => {
  it('tüm kolonlar (foto baş-harf/ad soyad/yaş/sınıf/birincil veli+telefon/durum/foto rızası) render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk({ photoConsent: true })]));
    renderPage();

    expect(await screen.findByText('Zeynep Aydın')).toBeInTheDocument();
    const yas = childAge('2020-03-15');
    expect(screen.getByText(formatYas(yas))).toBeInTheDocument();
    expect(screen.getByText('Kelebekler')).toBeInTheDocument();
    expect(screen.getByText('Ayşe Aydın')).toBeInTheDocument();
    // G26 Bölüm 2 Görev S4 (a) — telefon varsayılan MASKELİ (ham numara
    // DOM'da yok, reveal tıklanmadan görünmez).
    expect(screen.getByText(maskeleTelefon('05551234567'))).toBeInTheDocument();
    expect(screen.queryByText('05551234567')).not.toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.durum.active)).toBeInTheDocument();
    // Görev 8 — foto-rıza kolonu (ConsentBadge, photoConsent=true → 'Rıza var').
    expect(screen.getByText(CONSENT_BADGE_LABEL.granted)).toBeInTheDocument();

    // ad soyad → detay linki
    expect(screen.getByText('Zeynep Aydın').closest('a')).toHaveAttribute('href', '/children/child-1');
  });

  // G93-E B1d — veri yüklü PageContainer artık bir `description` taşır.
  it('sayfa açıklaması (description) render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByText(CHILDREN_METIN.liste.aciklama)).toBeInTheDocument();
  });

  // G26 Bölüm 2 Görev S4 (a) — "Göster" tıklanınca log_pii_view RPC'si
  // (entity_type='child', field='guardian_phone') org/çocuk kimliğiyle
  // çağrılır VE tam telefon görünür; "Gizle" ikinci bir log ÜRETMEZ.
  it('birincil veli telefonunda "Göster" → log_pii_view çağrılır + tam numara görünür; "Gizle" ikinci log üretmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const maskeliMetin = maskeleTelefon('05551234567');
    expect(screen.getByText(maskeliMetin)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Telefon bilgisini göster/i }));

    await waitFor(() =>
      expect(mockedRpc).toHaveBeenCalledWith('log_pii_view', {
        p_org: 'org-1',
        p_entity_type: 'child',
        p_entity_id: 'child-1',
        p_field: 'guardian_phone',
      }),
    );
    expect(await screen.findByText('05551234567')).toBeInTheDocument();
    expect(screen.queryByText(maskeliMetin)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Telefon bilgisini gizle/i }));
    expect(screen.getByText(maskeliMetin)).toBeInTheDocument();
    expect(mockedRpc).toHaveBeenCalledTimes(1);
  });

  // S5 Ö10 (G26 Bölüm 2) — fail-closed entegrasyon: log_pii_view RPC'si
  // hata dönerse (yetkisiz/ağ) tam numara DOM'a HİÇ GİRMEZ, değer maskeli
  // kalır, MASKELEME_METIN.hata toast'ı görünür. maskeli-deger.test.tsx'teki
  // birim testin (onGoster reddedilirse fail-closed) route seviyesindeki
  // karşılığı — gerçek Toaster zinciriyle uçtan uca doğrulanır.
  it('log_pii_view reddedilirse tam numara DOM\'a girmez, maskeli kalır, hata toast\'ı görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const maskeliMetin = maskeleTelefon('05551234567');
    expect(screen.getByText(maskeliMetin)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Telefon bilgisini göster/i }));

    expect(await screen.findByText(MASKELEME_METIN.hata, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText('05551234567')).not.toBeInTheDocument();
    expect(screen.getByText(maskeliMetin)).toBeInTheDocument();
  });

  it('sınıf yoksa "Sınıf yok" muted; photoConsent false ise "Rıza yok" rozeti', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(
      sayfa([cocuk({ classId: null, className: null, classColorIndex: null, photoConsent: false })]),
    );
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByText(CHILDREN_METIN.liste.sinifYok)).toBeInTheDocument();
    expect(screen.getByText(CONSENT_BADGE_LABEL.none)).toBeInTheDocument();
  });
});

describe('ChildrenPage — içe aktar düğmesi', () => {
  // G64 — "Excel'den içe aktar" ikincil düğmesi başlıkta durur.
  it('"Excel\'den içe aktar" düğmesi VAR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByRole('button', { name: CHILDREN_METIN.iceAktar.dugme })).toBeInTheDocument();
  });
});

describe('ChildrenPage — yükleniyor/hata', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: CHILDREN_METIN.liste.yeniCocuk })).not.toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: CHILDREN_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    await user.click(tekrarDene);

    await screen.findByText('Zeynep Aydın');
  });
});

describe('ChildrenPage — filtreler', () => {
  it('arama filtresi debounce (300ms) sonrası yeni sorgu tetikler', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(mockedFetchChildrenPage).toHaveBeenCalledWith('org-1', { search: '', classId: null, status: null }, null, 'loc-1');

    const aramaInput = screen.getByLabelText(CHILDREN_METIN.liste.filtre.arama);
    await user.type(aramaInput, 'zeynep');

    await waitFor(
      () =>
        expect(mockedFetchChildrenPage).toHaveBeenLastCalledWith(
          'org-1',
          { search: 'zeynep', classId: null, status: null },
          null,
          'loc-1',
        ),
      { timeout: 2000 },
    );
  });

  it('sınıf filtresi seçilince yeni sorgu tetikler (sıfırdan sayfa)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([
      sinif({ id: 'class-1', name: 'Kelebekler' }),
      sinif({ id: 'class-2', name: 'Arılar' }),
    ]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const trigger = await screen.findByRole('combobox', { name: CHILDREN_METIN.liste.filtre.sinif });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Arılar' }));

    await waitFor(() =>
      expect(mockedFetchChildrenPage).toHaveBeenLastCalledWith(
        'org-1',
        { search: '', classId: 'class-2', status: null },
        null,
        'loc-1',
      ),
    );
  });
});

describe('ChildrenPage — Daha Fazla Yükle', () => {
  it('tıklanınca fetchNextPage → ikinci sayfa ÖNCEKİ cursor ile çağrılır, yeni satırlar eklenir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    const cursor: ChildCursor = { createdAt: '2026-01-01T00:00:00.000Z', id: 'child-1' };
    mockedFetchChildrenPage.mockResolvedValueOnce(sayfa([cocuk()], cursor));
    mockedFetchChildrenPage.mockResolvedValueOnce(
      sayfa([cocuk({ id: 'child-2', firstName: 'Elif' })], null),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const dahaFazla = screen.getByRole('button', { name: CHILDREN_METIN.liste.dahaFazlaYukle });
    await user.click(dahaFazla);

    await screen.findByText('Elif Aydın');
    expect(mockedFetchChildrenPage).toHaveBeenLastCalledWith(
      'org-1',
      { search: '', classId: null, status: null },
      cursor,
      'loc-1',
    );
    // ikinci sayfanın nextCursor'ı null — buton artık YOK.
    expect(screen.queryByRole('button', { name: CHILDREN_METIN.liste.dahaFazlaYukle })).not.toBeInTheDocument();
  });
});

describe('ChildrenPage — boş durum', () => {
  it('"Henüz çocuk kaydı yok" + "Çocuk Ekle" eylemi gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([]));
    renderPage();

    expect(await screen.findByText(CHILDREN_METIN.liste.bos.baslik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: CHILDREN_METIN.liste.bos.eylem })).toBeInTheDocument();
  });

  // K-G109-12 — kayıt VAR ama arama/süzgeç hiçbirini eşleştirmedi: "Henüz öğrenci kaydı yok" yanlış
  // olurdu; "Aramaya uyan öğrenci yok" + "Süzgeci temizle" gösterilir. Süzgeçsiz boş durum yukarıdaki
  // testte ölçülür. Arama 300 ms gecikmelidir (dosyada sahte zamanlayıcı yok): süzgeçli boş durum
  // gecikmeden SONRA görünür.
  it('arama sonucu boşken "Aramaya uyan öğrenci yok" + "Süzgeci temizle" gösterilir; temizle tıklanınca süzgeçsiz sorgu atılır ve genel boş durum döner', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([
      sinif({ id: 'class-1', name: 'Kelebekler' }),
      sinif({ id: 'class-2', name: 'Arılar' }),
    ]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([]));
    // createQueryClient()in varsayılanı staleTime 30 sn'dir (lib/query.ts): "Süzgeci temizle" sorgu
    // anahtarını ilk yüklemedeki süzgeçsiz anahtara döndürür; o anahtar önbellekte TAZE olduğundan yeni
    // istek ATILMAZ ve aşağıdaki "son çağrı süzgeçsiz" iddiası varsayılan istemciyle kırmızı kalırdı.
    // staleTime 0 bir gevşetme değil, bu ölçümün koşuludur.
    const istemci = createQueryClient();
    istemci.setDefaultOptions({ queries: { ...istemci.getDefaultOptions().queries, staleTime: 0 } });
    const user = userEvent.setup();
    renderPage(istemci);

    expect(await screen.findByText(CHILDREN_METIN.liste.bos.baslik)).toBeInTheDocument();
    await user.type(screen.getByLabelText(CHILDREN_METIN.liste.filtre.arama), 'zzz');

    // Yalnız arama etkinken (300 ms gecikmeden sonra) süzgeçli boş durum.
    expect(await screen.findByText(CHILDREN_METIN.liste.bosSuzgec.baslik, {}, { timeout: 2000 })).toBeInTheDocument();
    expect(screen.queryByText(CHILDREN_METIN.liste.bos.baslik)).not.toBeInTheDocument();

    // Sınıf süzgeci de eklenir: "Süzgeci temizle" hepsini sıfırlamalı (son çağrı classId'yi de ölçer).
    await user.click(await screen.findByRole('combobox', { name: CHILDREN_METIN.liste.filtre.sinif }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Arılar' }));
    await waitFor(() =>
      expect(mockedFetchChildrenPage).toHaveBeenLastCalledWith(
        'org-1',
        { search: 'zzz', classId: 'class-2', status: null },
        null,
        'loc-1',
      ),
    );

    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.liste.bosSuzgec.eylem }));

    await waitFor(() =>
      expect(mockedFetchChildrenPage).toHaveBeenLastCalledWith(
        'org-1',
        { search: '', classId: null, status: null },
        null,
        'loc-1',
      ),
    );
    expect(await screen.findByText(CHILDREN_METIN.liste.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByText(CHILDREN_METIN.liste.bosSuzgec.baslik)).not.toBeInTheDocument();
    expect(screen.getByLabelText(CHILDREN_METIN.liste.filtre.arama)).toHaveValue('');
  });

  // K-G109-12 — süzgeçli boş durumda EmptyState "Süzgeci temizle" taşır, "Öğrenci Ekle" taşımaz; eylem
  // başlıkta görünür kalır (süzgeçsiz boş durumda tersi: yalnız EmptyState'te) ve aynı adlı iki düğme
  // AYNI ANDA render edilmez.
  it('süzgeçli boş durumda başlıkta "Öğrenci Ekle" görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(CHILDREN_METIN.liste.bos.baslik);
    await user.type(screen.getByLabelText(CHILDREN_METIN.liste.filtre.arama), 'zzz');
    await screen.findByText(CHILDREN_METIN.liste.bosSuzgec.baslik, {}, { timeout: 2000 });

    expect(screen.getAllByRole('button', { name: CHILDREN_METIN.liste.yeniCocuk })).toHaveLength(1);
    const ekle = screen.getByRole('button', { name: CHILDREN_METIN.liste.yeniCocuk });
    // Düğme başlıktadır: "Dışa aktar" menüsünden SONRA gelir (İçe aktar → Dışa aktar → Öğrenci Ekle sırası).
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik.compareDocumentPosition(ekle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(ekle);
    expect(await screen.findByText('Yeni Çocuk Sayfası')).toBeInTheDocument();
  });
});

// G20 Faz 5A — kampüs filtresi + kolon.
describe('ChildrenPage — kampüs filtresi ve kolonu', () => {
  it('tek kampüslü okulda "Kampüs" kolonu GÖSTERİLMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk({ locationId: 'loc-1' })]));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.queryByText(CHILDREN_METIN.liste.kolonlar.kampus)).not.toBeInTheDocument();
  });

  it('2+ kampüslü + "Tüm kampüsler" seçiliyken "Kampüs" kolonu ve kampüs adı pill\'i GÖSTERİLİR; belirli bir kampüs seçiliyken filtre RPC\'ye geçer ve kolon GİZLENİR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [
          { ...locationValue().locations[0]!, id: 'loc-1', name: 'Merkez Kampüs' },
          { ...locationValue().locations[0]!, id: 'loc-2', name: 'Bahçelievler Kampüs' },
        ],
        canSelectAll: true,
        activeLocationId: 'all',
      }),
    );
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk({ locationId: 'loc-2' })]));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByText(CHILDREN_METIN.liste.kolonlar.kampus)).toBeInTheDocument();
    expect(screen.getByText('Bahçelievler Kampüs')).toBeInTheDocument();
    // 'all' iken filtre RPC'ye GEÇMEZ (kampusFiltresi('all') === undefined).
    expect(mockedFetchChildrenPage).toHaveBeenCalledWith(
      'org-1',
      { search: '', classId: null, status: null },
      null,
      undefined,
    );
  });

  it('belirli bir kampüs seçiliyken fetchChildrenPage\'e o kampüsün id\'si geçer', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [
          { ...locationValue().locations[0]!, id: 'loc-1', name: 'Merkez Kampüs' },
          { ...locationValue().locations[0]!, id: 'loc-2', name: 'Bahçelievler Kampüs' },
        ],
        canSelectAll: true,
        activeLocationId: 'loc-2',
      }),
    );
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk({ locationId: 'loc-2' })]));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(mockedFetchChildrenPage).toHaveBeenCalledWith(
      'org-1',
      { search: '', classId: null, status: null },
      null,
      'loc-2',
    );
    // Belirli bir kampüs zaten seçiliyken kolon GEREKSİZ (kampusKolonuGorunur false).
    expect(screen.queryByText(CHILDREN_METIN.liste.kolonlar.kampus)).not.toBeInTheDocument();
  });
});

// G109 — "Acil Durum Listesi (yazdır)" eylemi artık başlık düğmesi DEĞİL, "Dışa aktar"
// menüsünün ek öğesi: önce menü tetiği tıklanır, sonra öğe seçilir.
async function acilListesiniSec(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
  await user.click(await screen.findByRole('menuitem', { name: CHILDREN_METIN.liste.acilListesi.buton }));
}

// G22 Faz 5 fix turu 1 (Opus incelemesi IMPORTANT 3/MINOR 4/MINOR 7) —
// "Acil Durum Listesi" yazdırma aracı ARTIK EAGER DEĞİL: tıklama tetikler
// → sorgu İSTEĞE BAĞLI çalışır → effect veri gelince yazdırır → state
// sıfırlanır (print-only alan UNMOUNT olur, saglik-tablosu.tsx'teki `printChildId` effect'i İLE
// AYNI kalıp). window.print() gerçekten çağrılır mı doğrulanır — resmi-
// yazi.test.tsx'teki AYNI printSpy kalıbı.
describe('ChildrenPage — Acil Durum Listesi (G22 Faz 5 fix turu 1)', () => {
  it('boş liste (ana liste 0 satır): Dışa aktar tetiği disabled + title nedeni (eski görünür açıklama metni kalktı); fetchEmergencyContactsList HİÇ çağrılmaz', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([]));
    renderPage();

    await screen.findByText(CHILDREN_METIN.liste.bos.baslik);
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeDisabled();
    // G109 — kapalı tetiğin NEDENİ artık tetiğin `title`'ında: MINOR 4 / bulgu 3'ün görünür
    // ipucu metni ve aria-describedby bağlantısı eylem menüye taşınırken kalktı.
    expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.bos);
    expect(mockedFetchEmergencyContactsList).not.toHaveBeenCalled();
  });

  it('dolu liste: Dışa aktar tetiği HEMEN etkin (sorgu henüz atılmadan); "Acil Durum Listesi (yazdır)" öğesi seçilince sorgu TETİKLENİR + window.print() çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    mockedFetchEmergencyContactsList.mockResolvedValue([acilSatir()]);
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('link', { name: 'Zeynep Aydın' });
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    // IMPORTANT 3 kapanışı — tetik BAŞTAN etkin (rows.length>0 zaten biliniyor, sorgunun
    // sonucunu BEKLEMEZ); henüz hiçbir öğe SEÇİLMEDEN fetchEmergencyContactsList
    // ÇAĞRILMAMIŞ olmalı (eager sorgu YOK).
    expect(tetik).toBeEnabled();
    expect(mockedFetchEmergencyContactsList).not.toHaveBeenCalled();
    // G109 — etkin tetikte neden metni (`title`) HİÇ yoktur (eski "aria-describedby yok"
    // iddiasının karşılığı: var olmayan bir nedene işaret ETMEZ).
    expect(tetik).not.toHaveAttribute('title');

    await user.click(tetik);
    const oge = await screen.findByRole('menuitem', { name: CHILDREN_METIN.liste.acilListesi.buton });
    expect(oge).not.toHaveAttribute('aria-disabled', 'true');
    // Menüyü AÇMAK sorgu atmaz — yalnız öğeyi seçmek tetikler.
    expect(mockedFetchEmergencyContactsList).not.toHaveBeenCalled();
    await user.click(oge);

    await waitFor(() => expect(mockedFetchEmergencyContactsList).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(printSpy).toHaveBeenCalled());
  });

  // MINOR 7 kapanışı (Opus incelemesi) — ÖNCEKİ assertion tautolojikti
  // (fixture zaten hiç sağlık alanı TAŞIMIYORDU, "yok" iddiası HER ZAMAN
  // doğru olurdu). Burada kaynak satıya BİLEREK sağlık-şekilli alanlar
  // (gerçek tipte YOK) eklenir — print bileşeninin KÖRÜKÖRÜNE ekstra alan
  // YAYMADIĞI, yalnız TANIMLI 4 kolonu bastığı ANLAMLI biçimde kanıtlanır.
  it('print alanı yalnız 4 kolon taşır; kaynak satırda sağlık-şekilli alanlar OLSA BİLE sızmaz; sıralama korunur', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    const saglikSekilliSatir = {
      ...acilSatir(),
      // Gerçek EmergencyContactChildRow tipinde YOK — print bileşeninin
      // `row`dan yalnız TANIMLI alanları okuduğunu (Object.values/spread
      // gibi körü körüne bir yayma OLMADIĞINI) kanıtlamak için eklendi.
      bloodType: 'AB Rh-',
      allergies: ['Fıstık alerjisi TEHLİKELİ'],
    } as unknown as EmergencyContactChildRow;
    mockedFetchEmergencyContactsList.mockResolvedValue([saglikSekilliSatir]);
    // KRİTİK — kaynak (routes/children/index.tsx) `belgeAdiylaYazdir()`
    // (window.print çağırır) İLE `setAcilYazdirTetiklendi(false)`i (print-only
    // alanı UNMOUNT eder) AYNI effect'te ART ARDA çalıştırır (saglik-tablosu.tsx'teki
    // `printChildId` effect'i İLE AYNI kalıp — o dosyanın KENDİ testleri de bu yüzden
    // print-area İÇERİĞİNİ değil yalnız printSpy çağrıldığını doğruluyor,
    // bkz. tests/routes/health.test.tsx). Gerçek tarayıcıda window.print()
    // SENKRON/bloklayıcıdır (alan hâlâ DOM'dayken yazdırılır); jsdom'da
    // MOCK'lu print ANINDA döner, bu yüzden `waitFor` sonrası DOM sorgusu
    // alanı ZATEN UNMOUNT OLMUŞ yakalayabilir (yarış durumu — flaky).
    // Çözüm: alanı `waitFor` İLE SONRADAN aramak YERİNE, mock'un KENDİSİ
    // içinde (React'in state güncellemesini işlemesinden ÖNCE, senkron)
    // düğüm REFERANSI yakalanır — düğüm DOM'dan sökülse bile JS referansı
    // GEÇERLİ kalır, içeriği sorgulanabilir.
    let yakalananAlan: HTMLElement | null = null;
    vi.spyOn(window, 'print').mockImplementation(() => {
      yakalananAlan = document.querySelector<HTMLElement>('[data-print-area]');
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('link', { name: 'Zeynep Aydın' });
    await acilListesiniSec(user);

    await waitFor(() => {
      if (!yakalananAlan) throw new Error('print-only alan yakalanamadı');
    });
    // NOT — `yakalananAlan` window.print() ANINDA yakalanan bir düğüm
    // REFERANSIDIR; bu noktada (assertion'lar çalışırken) React ZATEN
    // `acilYazdirTetiklendi`i sıfırlamış ve düğümü DOM'dan SÖKMÜŞ olabilir
    // (kaynak: effect print+reset'i ART ARDA yapar). Referans GEÇERLİ kalır
    // (içeriği sorgulanabilir) ama `.toBeInTheDocument()` (canlı DOM'a
    // bağlılık kontrolü) YANLIŞLIKLA başarısız olurdu — bu yüzden burada
    // `.toBeInTheDocument()` YERİNE doğrudan varlık/değer kontrolleri
    // kullanılır (getByText zaten bulunamazsa fırlatır).
    if (!yakalananAlan) throw new Error('print-only alan yakalanamadı');
    const icinde = within(yakalananAlan);

    // Yapısal tamlık — kolon başlığı seti TAM OLARAK 4 (sağlık kolonu YOK).
    expect(icinde.getAllByRole('columnheader')).toHaveLength(4);
    const kolonBasliklari = [
      CHILDREN_METIN.liste.acilListesi.kolonlar.ogrenci,
      CHILDREN_METIN.liste.acilListesi.kolonlar.sinif,
      CHILDREN_METIN.liste.acilListesi.kolonlar.kisi,
      CHILDREN_METIN.liste.acilListesi.kolonlar.telefon,
    ];
    kolonBasliklari.forEach((baslik) => expect(icinde.getByText(baslik)).toBeTruthy());
    // Kaynak nesnedeki sağlık-şekilli değerler EKRANA/ÇIKTIYA SIZMAZ.
    expect(icinde.queryByText('AB Rh-')).toBeNull();
    expect(icinde.queryByText('Fıstık alerjisi TEHLİKELİ')).toBeNull();

    // Sıralama korunur: fixture'daki contacts sırası (öncelik 1 → 2 →
    // onaylı-kişi sonda) BİREBİR aynı sırayla render edilir.
    const isimler = icinde
      .getAllByText(/Birinci Öncelik|İkinci Öncelik|Onaylı Komşu/)
      .map((el) => el.textContent);
    expect(isimler).toEqual(['Birinci Öncelik', 'İkinci Öncelik', 'Onaylı Komşu']);
  });

  // IMPORTANT 3 kapanışı — düz Ctrl+P (buton TIKLANMADAN) normal sayfayı
  // yazdırır, acil listesini DEĞİL: print-only alan DOM'da HİÇ yok VE
  // PageContainer'ın print:hidden'ı UYGULANMAMIŞ (normal içerik yazdırılabilir).
  it('buton TIKLANMADAN: print-only alan DOM\'da yok, ekran içeriği print:hidden ALMAZ (Ctrl+P normal sayfayı basar)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    renderPage();

    await screen.findByRole('link', { name: 'Zeynep Aydın' });

    expect(document.querySelector('[data-print-area]')).toBeNull();
    // G93-E — PageHeader artık koşulsuz `print:hidden` TAŞIMAZ (kök
    // `data-print-baslik`, print.css `:has()` kuralı yalnız bir yazdırma alanı
    // mount'luyken gizler); bu ASSERT o kuralla İLGİSİZ — hedef
    // PageContainer'IN KENDİ className'i (yalnız `acilYazdirTetiklendi` iken
    // koşullu eklenir). Ayırt edici sınıf (`mx-auto max-w-icerik`) PageContainer'a
    // ÖZGÜ — page-container.tsx.
    const pageContainer = document.querySelector('.mx-auto.max-w-icerik') as HTMLElement | null;
    expect(pageContainer).not.toBeNull();
    expect(pageContainer?.className).not.toContain('print:hidden');
    expect(mockedFetchEmergencyContactsList).not.toHaveBeenCalled();
  });

  // MINOR 4 kapanışı — hata GERÇEK bir mesajla gösterilir (boş-liste
  // ipucundan AYRI), menü tetiği kilitli KALMAZ ("tekrar dene" yolu AYNI
  // menü öğesini yeniden seçmektir).
  it('sorgu hata verirse GERÇEK hata mesajı toast olarak gösterilir (boş-liste ipucundan AYRI); Dışa aktar tetiği kilitlenmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    mockedFetchEmergencyContactsList.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('link', { name: 'Zeynep Aydın' });
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    await acilListesiniSec(user);

    // children-detail.test.tsx'teki AYNI ihtiyat — tam paralel test
    // koşusunda (tüm dosyalar birlikte) varsayılan 1000ms toast/retry
    // sorgusu için bazen yetersiz kalıyor.
    expect(
      await screen.findByText(CHILDREN_METIN.liste.acilListesi.hataMesaji, {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    await waitFor(() => expect(tetik).toBeEnabled());
  });

  // G22 Faz 5 fix turu 2 (bulgu 2) — ÖNCEDEN: bir kez başarısız olan sorgu
  // 'error' DURUMUNDA KALIYORDU ('pending'e dönmüyordu), bu yüzden ikinci
  // tıklamada YENİ istek uçarken effect hâlâ ESKİ `isError`u okuyup durgun
  // hatayı TEKRAR toast'luyor ve tetiği erken sıfırlıyordu — kurtarmak için
  // kullanıcı bir tıklama DAHA atmak zorunda kalıyordu. Bu test TEK bir ikinci
  // tıklamanın yeterli olduğunu (yazdırma efekti başarıyla tetiklenir)
  // doğrular.
  it('sorgu bir kez başarısız olduktan sonra TEK bir ikinci tıklama kurtarır (durgun hatayı beklemeden yeni isteği bekler, window.print() çağrılır)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    // createQueryClient() varsayılanı `retry: 1` (lib/query.ts) — İLK
    // tıklamanın GERÇEKTEN hataya düşmesi için hem ilk deneme HEM otomatik
    // tek yeniden-deneme reddetmeli; ikinci (kullanıcı) tıklaması ise İLK
    // denemesinde başarılı olmalı (aksi halde yeniden-deneme mekanizması bu
    // testin AMAÇLADIĞI kaydı SESSİZCE tüketebilir).
    mockedFetchEmergencyContactsList
      .mockRejectedValueOnce(new Error('boom'))
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce([acilSatir()]);
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('link', { name: 'Zeynep Aydın' });
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    await acilListesiniSec(user);

    await screen.findByText(CHILDREN_METIN.liste.acilListesi.hataMesaji, {}, { timeout: 3000 });
    await waitFor(() => expect(tetik).toBeEnabled());

    // TEK bir ikinci seçim — üçüncü bir seçime GEREK YOK.
    await acilListesiniSec(user);

    await waitFor(() => expect(mockedFetchEmergencyContactsList).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(printSpy).toHaveBeenCalled());
  });

  it('mevcut araç çubuğuna (sınıf filtresi + kampüs) duyarlı: tıklanınca fetchEmergencyContactsList\'e seçili filtreler geçer', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif({ id: 'class-1', name: 'Kelebekler' }), sinif({ id: 'class-2', name: 'Arılar' })]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    mockedFetchEmergencyContactsList.mockResolvedValue([acilSatir()]);
    vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('link', { name: 'Zeynep Aydın' });
    const trigger = await screen.findByRole('combobox', { name: CHILDREN_METIN.liste.filtre.sinif });
    await user.click(trigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Arılar' }));

    await acilListesiniSec(user);

    await waitFor(() =>
      expect(mockedFetchEmergencyContactsList).toHaveBeenCalledWith(
        'org-1',
        { search: '', classId: 'class-2', status: null },
        'loc-1',
      ),
    );
  });
});

// G109 — başlıktaki "Dışa aktar" menüsü (Excel / CSV / PDF raporu). Menünün kendi davranışı
// tests/ui/disa-aktar-menusu.test.tsx'te ölçülür; burada rotanın menüyü doğru tanımla
// bağladığı sınanır. İndirme uçları (xlsxIndir / csvIndir) taklit edilir.
describe('ChildrenPage — Dışa aktar menüsü (G109)', () => {
  it('menü öğeleri Excel, CSV, PDF, Acil Durum Listesi (yazdır) sırasındadır; Excel öğesi xlsxIndir\'i "ogrenci-listesi" dosya adı gövdesi, tanımın sütunları ve tüm satırlarla çağırır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('link', { name: 'Zeynep Aydın' });
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    expect(screen.getAllByRole('menuitem').map((oge) => oge.textContent?.trim())).toEqual([
      UI_METIN.disaAktar.excel,
      UI_METIN.disaAktar.csv,
      UI_METIN.disaAktar.pdf,
      CHILDREN_METIN.liste.acilListesi.buton,
    ]);
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    expect(xlsxIndir).toHaveBeenCalledWith(expect.objectContaining({ dosyaAdiGovdesi: 'ogrenci-listesi' }));
    const arg = vi.mocked(xlsxIndir).mock.calls[0][0];
    const K = CHILDREN_METIN.disaAktar.kolonlar;
    expect(arg.sayfaAdi).toBe(CHILDREN_METIN.disaAktar.belgeAdi);
    expect(arg.kolonlar.map((k) => k.baslik)).toEqual([
      K.adSoyad,
      K.dogumTarihi,
      K.yas,
      K.sinif,
      K.birincilVeli,
      K.durum,
      K.fotoRizasi,
    ]);
    expect(arg.satirlar).toEqual([cocuk()]);
  });

  it('CSV öğesi csvIndir\'i "ogrenci-listesi" dosya adı gövdesi ve tüm satırlarla çağırır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('link', { name: 'Zeynep Aydın' });
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.csv }));

    await waitFor(() => expect(csvIndir).toHaveBeenCalledTimes(1));
    expect(csvIndir).toHaveBeenCalledWith(expect.objectContaining({ dosyaAdiGovdesi: 'ogrenci-listesi' }));
    expect(vi.mocked(csvIndir).mock.calls[0][0].satirlar).toEqual([cocuk()]);
  });

  // Başlık eylemlerinin sırası /staff ile aynıdır: ikincil eylemler (İçe aktar), menü, en sonda primary
  // eylem (Öğrenci Ekle). Menü primary eylemin hemen solundadır.
  it('başlık eylemlerinin sırası: İçe aktar → Dışa aktar → Öğrenci Ekle', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildrenPage.mockResolvedValue(sayfa([cocuk()]));
    renderPage();

    await screen.findByRole('link', { name: 'Zeynep Aydın' });
    const iceAktar = screen.getByRole('button', { name: CHILDREN_METIN.iceAktar.dugme });
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    const ekle = screen.getByRole('button', { name: CHILDREN_METIN.liste.yeniCocuk });
    expect(iceAktar.compareDocumentPosition(tetik) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tetik.compareDocumentPosition(ekle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
