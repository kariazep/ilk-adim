// apps/web/tests/routes/staff.test.tsx
// /staff (Aşama 16 Dalga 4 operasyon Görev 3) — StaffSection klonu:
// üç durum (§10.3) + arama daraltması + form kaydet payload'ının TAM-NESNE
// olması (FULL-REPLACE dersi: personelSchema jsonb'sinin TÜM anahtarları) +
// vardiya grid'inde yalnız-istisna kaydetme (varsayılanla aynı seçimde
// weekly_shifts {}).
// Görev 5 devri — "Bugün İzinli" rozet bağlama testleri de BURADA (route'un
// KENDİ testi, features/leave/api'yi mocklamak zorunda olduğundan).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { format } from 'date-fns';
import { maskeleTelefon, maskeleEposta } from '@shared/mask';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { LocationRow } from '../../src/features/locations/api';
import type { StaffMemberRow } from '../../src/features/staff-members/api';
import type { StaffLeaveRow } from '../../src/features/leave/api';

// documents.test.tsx'teki AYNI dosya-yerel polyfill kalıbı — jsdom Radix
// Select'in pointer-capture/scrollIntoView'ını sağlamıyor (Görev/Varsayılan
// vardiya + vardiya-grid Select'leri).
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
// G20 Faz 5A — StaffPage + PersonelListesi useLocations() tüketiyor (kampüs
// filtresi + kolon) — useOrganization İLE AYNI basit mock kalıbı.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/staff-members/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/staff-members/api')>();
  return {
    ...actual,
    fetchStaffMembers: vi.fn(),
    saveStaffMember: vi.fn(),
    archiveStaffMember: vi.fn(),
  };
});
// Görev 5 devri — StaffPage artık "Bugün İzinli" rozetini `features/leave/api`
// sorgusuna bağlıyor (leaveKeys.list + fetchStaffLeaves); bu paket AÇIK mock'
// LANMAZSA test gerçek supabase.rpc çağrısına düşer (Vitest RQ dersi, brief
// Global Kısıtlar). `fetchStaffLeaves` boş dizi varsayılanıyla mocklanır —
// izin dökümü BU test dosyasının konusu DEĞİL (leave.test.tsx'te kanıtlanıyor).
vi.mock('../../src/features/leave/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/leave/api')>();
  return { ...actual, fetchStaffLeaves: vi.fn() };
});
// G26 Bölüm 2 Görev S4 (c) — PersonelListesi'nin
// MaskeliDeger reveal'ı features/privacy/reveal-api.ts:logPiiView üzerinden
// `supabase.rpc('log_pii_view', ...)`e bağlanır — children-list.test.tsx'teki
// AYNI kalıp (RPC module-seviyesinde sahtelenir).
vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
// G69-C/B — PersonelListesi artık `usePersonelPaketi` (satır eylem
// grubu: "Veri paketini indir") çağırıyor; api.ts kısmi mock'lanır (gerçek
// supabase.rpc çağrısına düşülmesin diye — Vitest RQ dersi, dosya başı yorumu).
vi.mock('../../src/features/data-export/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/data-export/api')>()),
  logStaffExport: vi.fn(),
  okuPersonelVerisi: vi.fn(),
}));
// G109 — "Dışa aktar" menüsünün Excel ucu taklit edilir; menü gerçektir.
vi.mock('../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/lib/excel')>()),
  xlsxIndir: vi.fn().mockResolvedValue(undefined),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchStaffMembers,
  saveStaffMember,
  archiveStaffMember,
  staffKeys,
} from '../../src/features/staff-members/api';
import { fetchStaffLeaves } from '../../src/features/leave/api';
import { supabase } from '../../src/lib/supabase';
import { xlsxIndir } from '../../src/lib/excel';
import { STAFF_MEMBERS_METIN } from '../../src/features/staff-members/messages';
import { DATA_EXPORT_METIN } from '../../src/features/data-export/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { UI_METIN } from '../../src/components/ui/messages';
import StaffPage from '../../src/routes/staff';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchStaffMembers = vi.mocked(fetchStaffMembers);
const mockedSaveStaffMember = vi.mocked(saveStaffMember);
const mockedArchiveStaffMember = vi.mocked(archiveStaffMember);
const mockedFetchStaffLeaves = vi.mocked(fetchStaffLeaves);
const mockedRpc = vi.mocked(supabase.rpc);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null },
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

// G20 Faz 5A — varsayılan TEK kampüs.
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

function satir(overrides: Partial<StaffMemberRow> = {}): StaffMemberRow {
  return {
    id: 'staff-1',
    name: 'Ayşe Yılmaz',
    role: 'ogretmen',
    phone: '5551234567',
    email: 'ayse@example.com',
    defaultShift: 'sabah',
    weeklyShifts: {},
    active: true,
    ...overrides,
  };
}

// bugunIzinliOlanlar (routes/staff/index.tsx) `format(new Date(), 'yyyy-MM-dd')`
// (date-fns) KULLANIYOR — burada AYNI çağrı yapılır (toISOString().slice()
// KULLANILMAZ: UTC'ye çevirir, yerel gece yarısına yakın TZ kaymasıyla
// component'in yerel `format` çıktısından FARKLI bir gün üretebilirdi).
function izinKaydi(overrides: Partial<StaffLeaveRow> = {}): StaffLeaveRow {
  const bugun = format(new Date(), 'yyyy-MM-dd');
  return {
    id: 'leave-1',
    staffId: 'staff-1',
    staffName: 'Ayşe Yılmaz',
    type: 'yillik',
    startDate: bugun,
    endDate: bugun,
    note: null,
    status: 'approved',
    resolutionNote: null,
    createdAt: '2026-08-01T00:00:00.000Z',
    ...overrides,
  };
}

function renderPage(queryClient = createQueryClient(), giris = '/staff') {
  const router = createMemoryRouter([{ path: '/staff', element: <StaffPage /> }], {
    initialEntries: [giris],
  });
  return { ...render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  ), router };
}

// G93-F-2 — boş roster'da `personel-listesi.tsx`nin KENDİ EmptyState eylemi
// (`rows.length === 0` dalı, bu görevin dosya listesi İÇİNDE) ARTIK AYNI metni
// (`STAFF_MEMBERS_METIN.ekle.baslik`) taşıyan ve route'tan gelen `onEkle`
// ile AYNI Sheet'i açan gerçek bir tetiktir (G93-F/B1 bulgusu düzeltildi —
// `window.scrollTo` ile var olmayan inline forma kaydırma kalktı). DOM SIRASI
// yine deterministik (PageHeader ÖNCE render edilir): `findAllByRole(...)[0]`
// PageHeader'ın Sheet tetiğidir, `[1]` (varsa) EmptyState düğmesidir.
async function personelEkleTetiginiTikla(user: ReturnType<typeof userEvent.setup>) {
  const [tetik] = await screen.findAllByRole('button', { name: STAFF_MEMBERS_METIN.ekle.baslik });
  await user.click(tetik);
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchStaffMembers.mockResolvedValue([]);
  mockedFetchStaffLeaves.mockResolvedValue([]);
  mockedRpc.mockResolvedValue({ data: null, error: null } as never);
});

describe('StaffPage — üç durum', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedFetchStaffMembers.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata durumunda mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchStaffMembers.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole('button', { name: STAFF_MEMBERS_METIN.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchStaffMembers.mockResolvedValue([]);
    await user.click(tekrarDene);

    expect(await screen.findByText(STAFF_MEMBERS_METIN.liste.bos.baslik)).toBeInTheDocument();
  });

  it('hiç personel yoksa "Henüz personel kaydı yok" gösterir', async () => {
    renderPage();
    expect(await screen.findByText(STAFF_MEMBERS_METIN.liste.bos.baslik)).toBeInTheDocument();
  });
});

// G93-F-2 — boş roster'ın KENDİ EmptyState eylemi + hızlı eylem/komut kutusu
// derin bağlantısı (`/staff?ekle=1`, hizli-eylemler-katalog.ts) AYNI Sheet'i
// açar; personel-listesi-bos-durum.test.tsx bileşenin KENDİ sözleşmesini
// (onEkle prop'u) kanıtlar, burası route'un bu sözleşmeyi DOĞRU bağladığını.
describe('StaffPage — boş roster düğmesi + ?ekle=1 derin bağlantısı (G93-F-2)', () => {
  it('owner: boş roster EmptyState düğmesi ([1], PageHeader [0] DEĞİL) Sheet\'i açar', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText(STAFF_MEMBERS_METIN.liste.bos.baslik);
    const tetikler = await screen.findAllByRole('button', { name: STAFF_MEMBERS_METIN.ekle.baslik });
    expect(tetikler).toHaveLength(2);
    await user.click(tetikler[1]);

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByLabelText(STAFF_MEMBERS_METIN.ekle.alanlar.name.etiket, { exact: false }),
    ).toBeInTheDocument();
  });

  it('owner: /staff?ekle=1 Sheet\'i doğrudan açar VE parametre replace ile silinir', async () => {
    const { router } = renderPage(undefined, '/staff?ekle=1');

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByLabelText(STAFF_MEMBERS_METIN.ekle.alanlar.name.etiket, { exact: false }),
    ).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });
});

describe('StaffPage — liste + arama', () => {
  it('personel satırlarını render eder ve arama daraltır', async () => {
    mockedFetchStaffMembers.mockResolvedValue([
      satir({ id: 's1', name: 'Ayşe Yılmaz' }),
      satir({ id: 's2', name: 'Bora Kaya' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('personel-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz');
    expect(within(liste).getByText('Bora Kaya')).toBeInTheDocument();

    await user.type(within(liste).getByLabelText(STAFF_MEMBERS_METIN.liste.aramaEtiket), 'bora');

    expect(within(liste).queryByText('Ayşe Yılmaz')).not.toBeInTheDocument();
    expect(within(liste).getByText('Bora Kaya')).toBeInTheDocument();
  });
});

// G26 Bölüm 2 Görev S4 (c, bulgu #19 ürün kararı) — telefon/e-posta
// varsayılan MASKELİ; reveal görünür ve log_pii_view'a ('staff_member'
// varlık tipiyle) iz düşer.
describe('PersonelListesi — telefon/e-posta maskeleme (G26 S4c)', () => {
  it('owner: telefon/e-posta varsayılan MASKELİ; "Göster" → log_pii_view çağrılır + tam değer görünür', async () => {
    mockedFetchStaffMembers.mockResolvedValue([
      satir({ id: 's1', name: 'Ayşe Yılmaz', phone: '5551234567', email: 'ayse@example.com' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('personel-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz');

    const maskeliTelefon = maskeleTelefon('5551234567');
    const maskeliEposta = maskeleEposta('ayse@example.com');
    expect(within(liste).getByText(maskeliTelefon)).toBeInTheDocument();
    expect(within(liste).queryByText('5551234567')).not.toBeInTheDocument();
    expect(within(liste).getByText(maskeliEposta)).toBeInTheDocument();
    expect(within(liste).queryByText('ayse@example.com')).not.toBeInTheDocument();

    await user.click(within(liste).getByRole('button', { name: 'Ayşe Yılmaz — Telefon bilgisini göster' }));
    await waitFor(() =>
      expect(mockedRpc).toHaveBeenCalledWith('log_pii_view', {
        p_org: 'org-1',
        p_entity_type: 'staff_member',
        p_entity_id: 's1',
        p_field: 'phone',
      }),
    );
    expect(await within(liste).findByText('5551234567')).toBeInTheDocument();

    await user.click(within(liste).getByRole('button', { name: 'Ayşe Yılmaz — E-posta bilgisini göster' }));
    await waitFor(() =>
      expect(mockedRpc).toHaveBeenCalledWith('log_pii_view', {
        p_org: 'org-1',
        p_entity_type: 'staff_member',
        p_entity_id: 's1',
        p_field: 'email',
      }),
    );
    expect(await within(liste).findByText('ayse@example.com')).toBeInTheDocument();
  });
});

describe('StaffPage — form kaydet (FULL-REPLACE)', () => {
  it('Personel Ekle formu TAM personelSchema nesnesini gönderir (jsonb anahtarlarının HEPSİ)', async () => {
    mockedSaveStaffMember.mockResolvedValue('new-staff-id');
    const user = userEvent.setup();
    renderPage();

    // G93-F/B1 — form artık liste-önce sayfada bir `Sheet`'te: önce tetik
    // düğmesine tıklanır, sonra dialog içindeki forma erişilir.
    await personelEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('personel-ekle-karti');
    await user.type(
      within(form).getByLabelText(STAFF_MEMBERS_METIN.ekle.alanlar.name.etiket, { exact: false }),
      'Cem Aydın',
    );
    await user.click(within(form).getByRole('button', { name: STAFF_MEMBERS_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveStaffMember).toHaveBeenCalledWith('org-1', null, {
        name: 'Cem Aydın',
        role: 'ogretmen',
        phone: '',
        email: '',
        defaultShift: 'sabah',
        weeklyShifts: {},
        active: true,
        // G114 Koşu D — tek kampüslü okulda kampüs alanı çizilmez, boş dize gider.
        locationId: '',
      }),
    );
    // G93-F/B1 — kayıt başarılı olunca Sheet kapanır (`onBasari`).
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

// G114 Koşu D (C15 / KK17) — birden çok AKTİF kampüslü okulda "Personel Ekle" formu kampüs alanını
// çizer ve doldurulmasını ister; tek aktif kampüste alan HİÇ çizilmez. Kampüs kimlikleri UUID
// biçimindedir: personelSchema.locationId biçim denetimi `loc-2` gibi sahte kimlikleri reddeder.
const KAMPUS_1 = '11111111-1111-4111-8111-111111111111';
const KAMPUS_2 = '22222222-2222-4222-8222-222222222222';
const KAMPUS_ALANI = new RegExp(`^${STAFF_MEMBERS_METIN.ekle.alanlar.locationId.etiket}`);

function kampusSatiri(id: string, name: string, isActive = true): LocationRow {
  return { ...locationValue().locations[0]!, id, name, isActive };
}

function ikiKampusDegeri(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return locationValue({
    locations: [kampusSatiri(KAMPUS_1, 'Merkez'), kampusSatiri(KAMPUS_2, 'Kampüs 2')],
    activeLocationId: 'all',
    canSelectAll: true,
    ...partial,
  });
}

// Sheet'i açar, ad alanını doldurur ve formu döner (kaydet düğmesine basmaz).
async function personelFormunuAcVeAdiDoldur(user: ReturnType<typeof userEvent.setup>) {
  await personelEkleTetiginiTikla(user);
  const dialog = await screen.findByRole('dialog');
  const form = await within(dialog).findByTestId('personel-ekle-karti');
  await user.type(
    within(form).getByLabelText(STAFF_MEMBERS_METIN.ekle.alanlar.name.etiket, { exact: false }),
    'Cem Aydın',
  );
  return form;
}

describe('StaffPage — Personel Ekle kampüs alanı (G114 Koşu D)', () => {
  it('iki aktif kampüste formda "Kampüs" alanı görünür; seçenekler yalnız aktif kampüsleri sıralar', async () => {
    mockedUseLocations.mockReturnValue(
      ikiKampusDegeri({
        locations: [kampusSatiri(KAMPUS_1, 'Merkez'), kampusSatiri(KAMPUS_2, 'Kampüs 2'), kampusSatiri('33333333-3333-4333-8333-333333333333', 'Eski Bina', false)],
      }),
    );
    const user = userEvent.setup();
    renderPage();

    await personelEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('personel-ekle-karti');
    await user.click(within(form).getByRole('combobox', { name: KAMPUS_ALANI }));

    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getAllByRole('option').map((o) => o.textContent)).toEqual(['Merkez', 'Kampüs 2']);
  });

  it('tek aktif kampüste formda "Kampüs" alanı YOK', async () => {
    const user = userEvent.setup();
    renderPage();

    await personelEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('personel-ekle-karti');

    expect(within(form).queryByRole('combobox', { name: KAMPUS_ALANI })).not.toBeInTheDocument();
  });

  it('tek aktif + tek pasif kampüste de formda "Kampüs" alanı YOK (pasif kampüs sayılmaz)', async () => {
    mockedUseLocations.mockReturnValue(
      locationValue({
        locations: [kampusSatiri(KAMPUS_1, 'Merkez'), kampusSatiri(KAMPUS_2, 'Eski Bina', false)],
        activeLocationId: KAMPUS_1,
      }),
    );
    const user = userEvent.setup();
    renderPage();

    await personelEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('personel-ekle-karti');

    expect(within(form).queryByRole('combobox', { name: KAMPUS_ALANI })).not.toBeInTheDocument();
  });

  it('kampüs seçilmeden gönderim role="alert" gerekli metnini gösterir; saveStaffMember ÇAĞRILMAZ', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    const user = userEvent.setup();
    renderPage();

    const form = await personelFormunuAcVeAdiDoldur(user);
    await user.click(within(form).getByRole('button', { name: STAFF_MEMBERS_METIN.ekle.kaydet }));

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      STAFF_MEMBERS_METIN.ekle.alanlar.locationId.gerekli,
    );
    expect(mockedSaveStaffMember).not.toHaveBeenCalled();
  });

  it('gerekli hatası gösterildikten sonra kampüs seçilince hata kalkar; ikinci gönderim saveStaffMember\'ı çağırır', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    mockedSaveStaffMember.mockResolvedValue('new-staff-id');
    const user = userEvent.setup();
    renderPage();

    const form = await personelFormunuAcVeAdiDoldur(user);
    await user.click(within(form).getByRole('button', { name: STAFF_MEMBERS_METIN.ekle.kaydet }));
    await within(form).findByText(STAFF_MEMBERS_METIN.ekle.alanlar.locationId.gerekli);

    await user.click(within(form).getByRole('combobox', { name: KAMPUS_ALANI }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Merkez' }));
    await waitFor(() =>
      expect(within(form).queryByText(STAFF_MEMBERS_METIN.ekle.alanlar.locationId.gerekli)).not.toBeInTheDocument(),
    );
    await user.click(within(form).getByRole('button', { name: STAFF_MEMBERS_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveStaffMember).toHaveBeenCalledWith(
        'org-1',
        null,
        expect.objectContaining({ locationId: KAMPUS_1 }),
      ),
    );
  });

  it('Kampüs 2 seçilince saveStaffMember locationId ile çağrılır', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri());
    mockedSaveStaffMember.mockResolvedValue('new-staff-id');
    const user = userEvent.setup();
    renderPage();

    const form = await personelFormunuAcVeAdiDoldur(user);
    await user.click(within(form).getByRole('combobox', { name: KAMPUS_ALANI }));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Kampüs 2' }));
    await user.click(within(form).getByRole('button', { name: STAFF_MEMBERS_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveStaffMember).toHaveBeenCalledWith(
        'org-1',
        null,
        expect.objectContaining({ name: 'Cem Aydın', locationId: KAMPUS_2 }),
      ),
    );
  });

  it('seçili kampüs (activeLocationId) alanı ön-doldurur: Select\'e dokunmadan gönderim o kampüsü taşır', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri({ activeLocationId: KAMPUS_2 }));
    mockedSaveStaffMember.mockResolvedValue('new-staff-id');
    const user = userEvent.setup();
    renderPage();

    const form = await personelFormunuAcVeAdiDoldur(user);
    expect(within(form).getByRole('combobox', { name: KAMPUS_ALANI })).toHaveTextContent('Kampüs 2');
    await user.click(within(form).getByRole('button', { name: STAFF_MEMBERS_METIN.ekle.kaydet }));

    await waitFor(() =>
      expect(mockedSaveStaffMember).toHaveBeenCalledWith(
        'org-1',
        null,
        expect.objectContaining({ locationId: KAMPUS_2 }),
      ),
    );
  });

  it('"Tüm kampüsler" seçiliyken alan BOŞ başlar (placeholder görünür)', async () => {
    mockedUseLocations.mockReturnValue(ikiKampusDegeri({ activeLocationId: 'all' }));
    const user = userEvent.setup();
    renderPage();

    await personelEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('personel-ekle-karti');

    expect(within(form).getByRole('combobox', { name: KAMPUS_ALANI })).toHaveTextContent(
      STAFF_MEMBERS_METIN.ekle.alanlar.locationId.secilmedi,
    );
  });
});

describe('StaffPage — vardiya grid (yalnız-istisna-kaydet)', () => {
  it('varsayılanla AYNI seçimde weeklyShifts BOŞ nesne olarak gönderilir', async () => {
    mockedFetchStaffMembers.mockResolvedValue([satir({ id: 's1', name: 'Ayşe Yılmaz', defaultShift: 'sabah' })]);
    mockedSaveStaffMember.mockResolvedValue(undefined as unknown as string);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('personel-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz');
    await user.click(within(liste).getByRole('button', { name: STAFF_MEMBERS_METIN.liste.genisletAc('Ayşe Yılmaz') }));

    await user.click(await screen.findByRole('button', { name: STAFF_MEMBERS_METIN.vardiya.kaydet }));

    await waitFor(() =>
      expect(mockedSaveStaffMember).toHaveBeenCalledWith('org-1', 's1', {
        name: 'Ayşe Yılmaz',
        role: 'ogretmen',
        phone: '5551234567',
        email: 'ayse@example.com',
        defaultShift: 'sabah',
        weeklyShifts: {},
        active: true,
        // G114 Koşu D — satırda kampüs yoksa boş dize gider (satırda varsa aynen taşınır).
        locationId: '',
      }),
    );
  });

  it('bir gün varsayılandan FARKLI seçilirse weeklyShifts o günü taşır', async () => {
    mockedFetchStaffMembers.mockResolvedValue([satir({ id: 's1', name: 'Ayşe Yılmaz', defaultShift: 'sabah' })]);
    mockedSaveStaffMember.mockResolvedValue(undefined as unknown as string);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('personel-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz');
    await user.click(within(liste).getByRole('button', { name: STAFF_MEMBERS_METIN.liste.genisletAc('Ayşe Yılmaz') }));

    const pazartesiTetik = await screen.findByRole('combobox', { name: 'Pazartesi' });
    await user.click(pazartesiTetik);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Kapalı' }));

    await user.click(screen.getByRole('button', { name: STAFF_MEMBERS_METIN.vardiya.kaydet }));

    await waitFor(() =>
      expect(mockedSaveStaffMember).toHaveBeenCalledWith(
        'org-1',
        's1',
        expect.objectContaining({ weeklyShifts: { '1': 'kapali' } }),
      ),
    );
  });
});

describe('StaffPage — "Öğretmenleri Personele Aktar" kalktı (Y4-7)', () => {
  it('personel formunda içe aktarma düğmesi YOK; formdaki tek düğme kaydet', async () => {
    const user = userEvent.setup();
    renderPage();

    await personelEkleTetiginiTikla(user);
    const dialog = await screen.findByRole('dialog');
    const form = await within(dialog).findByTestId('personel-ekle-karti');
    expect(within(form).queryByRole('button', { name: /Personele Aktar/ })).not.toBeInTheDocument();
    expect(within(form).getAllByRole('button').map((dugme) => dugme.textContent?.trim())).toEqual([
      STAFF_MEMBERS_METIN.ekle.kaydet,
    ]);
  });
});

describe('StaffPage — arşivle (ConfirmDialog)', () => {
  it("Arşivle → onay dialog'unda onaylanınca archiveStaffMember çağrılır", async () => {
    mockedFetchStaffMembers.mockResolvedValue([satir({ id: 's1', name: 'Ayşe Yılmaz', active: true })]);
    mockedArchiveStaffMember.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByTestId('personel-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz');
    await user.click(within(liste).getByRole('button', { name: STAFF_MEMBERS_METIN.liste.arsivle }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: STAFF_MEMBERS_METIN.liste.arsivleOnay.onayla }));

    await waitFor(() => expect(mockedArchiveStaffMember).toHaveBeenCalledWith('org-1', 's1'));
  });
});

// G69-C/B — "Veri paketini indir" eylemi (satır eylem grubu, Arşivle/Aktif
// Et'in yanı).
describe('StaffPage — Veri paketini indir eylemi (satır eylem grubu, G69-C/B)', () => {
  it('owner: satırda "Veri paketini indir" düğmesi görünür', async () => {
    mockedFetchStaffMembers.mockResolvedValue([satir({ id: 's1', name: 'Ayşe Yılmaz' })]);
    renderPage();

    const liste = await screen.findByTestId('personel-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz');

    expect(
      within(liste).getByRole('button', { name: DATA_EXPORT_METIN.personelPaketi.eylem }),
    ).toBeInTheDocument();
  });
});

describe('StaffPage — "Bugün İzinli" rozet bağlama (Görev 5)', () => {
  it('approved ∧ bugünü kapsayan izin, listedeki "Bugün İzinli" rozetini VE Bugün İzinli Personel kartı satırını birlikte besler', async () => {
    mockedFetchStaffMembers.mockResolvedValue([satir({ id: 's1', name: 'Ayşe Yılmaz' })]);
    mockedFetchStaffLeaves.mockResolvedValue([izinKaydi({ staffId: 's1', staffName: 'Ayşe Yılmaz', status: 'approved' })]);
    renderPage();

    const liste = await screen.findByTestId('personel-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz');
    expect(within(liste).getByText(STAFF_MEMBERS_METIN.liste.izinliRozet)).toBeInTheDocument();

    const kart = await screen.findByTestId('bugun-izinli-karti');
    expect(within(kart).getByText('Ayşe Yılmaz')).toBeInTheDocument();
  });

  it('pending/geçmiş-tarihli izin "Bugün İzinli" SAYILMAZ (yalnız approved ∧ bugünü kapsayan)', async () => {
    mockedFetchStaffMembers.mockResolvedValue([satir({ id: 's1', name: 'Ayşe Yılmaz' })]);
    mockedFetchStaffLeaves.mockResolvedValue([
      izinKaydi({ id: 'leave-pending', staffId: 's1', staffName: 'Ayşe Yılmaz', status: 'pending' }),
      izinKaydi({
        id: 'leave-gecmis',
        staffId: 's1',
        staffName: 'Ayşe Yılmaz',
        status: 'approved',
        startDate: '2020-01-01',
        endDate: '2020-01-05',
      }),
    ]);
    renderPage();

    const liste = await screen.findByTestId('personel-listesi-karti');
    await within(liste).findByText('Ayşe Yılmaz');
    expect(within(liste).queryByText(STAFF_MEMBERS_METIN.liste.izinliRozet)).not.toBeInTheDocument();

    const kart = await screen.findByTestId('bugun-izinli-karti');
    expect(within(kart).getByText(STAFF_MEMBERS_METIN.izinliKarti.bos)).toBeInTheDocument();
  });

  // Görev 10 (v1.1 sertleştirme) — leaveQuery hata verdiğinde kart "Bugün
  // izinli personel yok." YANLIŞ-POZİTİFİNİ göstermemeli (D4-G5 notu: hata
  // boş-durumdan ayrışmalı). retry:1 KALICI mock (Once DEĞİL) — queryClient
  // bir kez daha deneyip yine reddedilir.
  it('izin sorgusu hata verirse "yok" yerine dürüst hata metni gösterir', async () => {
    mockedFetchStaffMembers.mockResolvedValue([satir({ id: 's1', name: 'Ayşe Yılmaz' })]);
    mockedFetchStaffLeaves.mockRejectedValue(new Error('ag'));
    renderPage();

    const kart = await screen.findByTestId('bugun-izinli-karti', undefined, { timeout: 3000 });
    expect(await within(kart).findByText(STAFF_MEMBERS_METIN.izinliKarti.hata, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(within(kart).queryByText(STAFF_MEMBERS_METIN.izinliKarti.bos)).not.toBeInTheDocument();
  });
});

describe('staffKeys', () => {
  it('org bazlı liste anahtarı üretir', () => {
    expect(staffKeys.list('org-1')).toEqual(['org', 'org-1', 'staff-members', 'list']);
  });
});

// G85-B — "İçe aktar" eylemi (/staff/import) (routes/staff/index.tsx actions).
describe('StaffPage — İçe aktar eylemi (G85-B)', () => {
  it('owner rolünde "İçe aktar" düğmesi görünür ve /staff/import\'a yönlendirir', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(
      [
        { path: '/staff', element: <StaffPage /> },
        { path: '/staff/import', element: <p>İçe Aktarma Sayfası</p> },
      ],
      { initialEntries: ['/staff'] },
    );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <Toaster />
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const dugme = await screen.findByRole('button', { name: STAFF_MEMBERS_METIN.iceAktar.dugme });
    await user.click(dugme);

    expect(await screen.findByText('İçe Aktarma Sayfası')).toBeInTheDocument();
  });
});

// G109 — başlıktaki "Dışa aktar" menüsü. Menünün kendi davranışı tests/ui/disa-aktar-menusu.test.tsx'te
// ölçülür; burada rotanın menüyü doğru tanım ve yerleşimle bağladığı sınanır. Excel ucu (xlsxIndir)
// taklit edilir.
describe('StaffPage — Dışa aktar menüsü (G109)', () => {
  it('owner: başlıkta sıra İçe aktar · Dışa aktar · Personel Ekle; Excel öğesi xlsxIndir\'i "personel-listesi" dosya adı gövdesi, tanımın sütunları ve ekrandaki satırlarla çağırır', async () => {
    mockedFetchStaffMembers.mockResolvedValue([satir()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByTestId('personel-listesi-karti');
    const iceAktar = screen.getByRole('button', { name: STAFF_MEMBERS_METIN.iceAktar.dugme });
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    const [ekle] = screen.getAllByRole('button', { name: STAFF_MEMBERS_METIN.ekle.baslik });
    expect(iceAktar.compareDocumentPosition(tetik) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tetik.compareDocumentPosition(ekle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(tetik);
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    expect(xlsxIndir).toHaveBeenCalledWith(expect.objectContaining({ dosyaAdiGovdesi: 'personel-listesi' }));
    const arg = vi.mocked(xlsxIndir).mock.calls[0][0];
    expect(arg.sayfaAdi).toBe(STAFF_MEMBERS_METIN.disaAktar.belgeAdi);
    expect(arg.kolonlar.map((k) => k.baslik)).toEqual([
      'Ad Soyad',
      'Görev',
      'Varsayılan Vardiya',
      'Pazartesi',
      'Salı',
      'Çarşamba',
      'Perşembe',
      'Cuma',
      'Durum',
    ]);
    expect(arg.satirlar).toEqual([satir()]);
  });
});
