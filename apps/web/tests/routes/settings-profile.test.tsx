// apps/web/tests/routes/settings-profile.test.tsx
// /settings/hesabim (Görev 9) — tüm roller erişir (kendi profili, yetki
// kontrolü YOK — settings-organization.test.tsx'teki yetkisiz describe'ının
// burada karşılığı yok). Üç durum (§10.3'ün bu ekrana uygulanan alt kümesi —
// boş durum doğal yok, profil `handle_new_user` ile her zaman var): yükleniyor
// iskelet / hata + tekrar dene / form. Form fetchProfile/profileKeys'i
// `features/auth/hooks/use-profile.ts`'ten import eder (Topbar'ın `useProfile`
// hook'uyla AYNI sorgu anahtarı — invalidation'ı Topbar'daki ad da görür).
// api katmanı settings-organization.test.tsx kalıbıyla (importOriginal)
// kısmen mock'lanır.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { ProfileData } from '../../src/features/auth/hooks/use-profile';
import type { IlkadimKoprusu } from '@shared/masaustu-kopru';

vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
// Görev 8 — SettingsShell eklendi (G55 Dalga 2'den itibaren
// features/settings/components/settings-shell.tsx); kabuk Y5-5b'den (2026-12-08) beri izin kancası
// üzerinden `useOrganization` çağırmaz — settings-organization.test.tsx'teki AYNI mock
// kalıbı (eski profile.tsx'in kendisi `useOrganization` çağırmıyordu; bugün hesabim/profil.tsx onu doğrudan çağırır —
// mock sayfanın kendi çağrısı için gerekli).
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/auth/hooks/use-profile', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/auth/hooks/use-profile')>();
  return { ...actual, fetchProfile: vi.fn() };
});
vi.mock('../../src/features/settings/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/settings/api')>();
  return { ...actual, updateProfile: vi.fn() };
});
// G26 Bölüm 6 Görev 5 (D5) — #ayar-sistemdeki-verilerim (SistemdekiVerilerimBolumu).
// settings-organization.test.tsx'teki AYNI importOriginal kalıbı: yalnız
// `fetchSistemdekiVerilerim` mock'lanır, `privacyKeys` GERÇEK kalır (queryKey
// üretimi test edilmiyor, yalnız bileşenin doğru veriyi RENDER ettiği).
vi.mock('../../src/features/privacy/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/privacy/api')>();
  return { ...actual, fetchSistemdekiVerilerim: vi.fn() };
});
// `lib/supabase` bu dosyada TAM sahtedir; yalnız `from` zinciri (select/eq/maybeSingle)
// güvenli bir boş yanıtla tanımlıdır (fetchProfile/updateProfile ZATEN vi.fn() ile
// değiştirildiği için kendi `supabase` kullanımları hiç çalışmaz). Y5-3b: zinciri
// çağıran "Verilerim" kartı sorgusu kalktı; aşağıdaki describe kartın YOKLUĞUNU sınar.
const mockedStaffMaybeSingle = vi.fn();
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: mockedStaffMaybeSingle,
    })),
  },
}));

import { useSession } from '../../src/hooks/use-session';
import { useOrganization } from '../../src/hooks/use-organization';
// Y4-8 (F10) — Ayarlar kabuğu kampüs sayısını `useLocations()`tan okur; LocationProvider'sız çizimde sahte.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
import { useLocations } from '../../src/hooks/use-locations';
import { fetchProfile } from '../../src/features/auth/hooks/use-profile';
import { updateProfile } from '../../src/features/settings/api';
import { fetchSistemdekiVerilerim, type SistemdekiVerilerim } from '../../src/features/privacy/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { SETTINGS_METIN } from '../../src/features/settings/messages';
import { PRIVACY_METIN } from '../../src/features/privacy/messages';
import { MASAUSTU_METIN } from '../../src/features/masaustu/messages';
import ProfileSettingsPage from '../../src/routes/settings/hesabim/profil';

const mockedUseSession = vi.mocked(useSession);
const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchProfile = vi.mocked(fetchProfile);
const mockedUpdateProfile = vi.mocked(updateProfile);
const mockedFetchSistemdekiVerilerim = vi.mocked(fetchSistemdekiVerilerim);

const SESSION = {
  user: { id: 'u1', email: 'ayse@okul.com' },
} as SessionContextValue['session'];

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

function profil(overrides: Partial<ProfileData> = {}): ProfileData {
  return { fullName: 'Ayşe Yılmaz', ...overrides };
}

// G26 Bölüm 6 Görev 5 (D5) — #ayar-sistemdeki-verilerim varsayılan fikstürü
// (kart §3.3 "boş durum pratikte oluşmaz": profil ve üyelik dolu). Y5-3b:
// personel kaydı ve izin alanları tipten kalktı.
function sistemdekiVerilerimFikstur(overrides: Partial<SistemdekiVerilerim> = {}): SistemdekiVerilerim {
  return {
    profil: { fullName: 'Ayşe Yılmaz' },
    uyelik: { role: 'owner', status: 'active', joinedAt: '2026-01-10T08:00:00Z' },
    ...overrides,
  };
}

// Görev 8 — SettingsShell (G55 Dalga 2'den itibaren grup + sayfa şeritleri)
// eklendi: gerçek bir router bağlamı gerekir (settings-organization.test.tsx'teki
// AYNI kalıp). Bu dosyanın davranış assert'leri DEĞİŞMEDİ, yalnız kurulum
// kabuğa uyumlu hale getirildi.
function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/settings/hesabim', element: <ProfileSettingsPage /> },
      { path: '/settings/okul/bilgiler', element: <p>Okul Ayarları Sayfası</p> },
    ],
    { initialEntries: ['/settings/hesabim'] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // settings-organization.test.tsx'teki AYNI gerekçe: `resetAllMocks`
  // KALICI mockResolvedValue/mockRejectedValue'yi de temizler, testler
  // arası kuyruk sızıntısına karşı ek güvence.
  vi.resetAllMocks();
  mockedUseSession.mockReturnValue({ status: 'authenticated', session: SESSION });
  // Profil sayfasının kendisi yetki kontrolü yapmıyor (tüm roller erişir) —
  // owner varsayılanı grup şeridindeki tüm grupları görünür kılar (aşağıdaki
  // "SettingsShell render edilir" testinde assert edilir).
  mockedUseOrganization.mockReturnValue(orgValue());
  // G26 Bölüm 6 Görev 5 (D5) — #ayar-sistemdeki-verilerim de HER render'da
  // KENDİ sorgusunu açar (yukarıdaki AYNI gerekçe) — güvenli varsayılan.
  mockedFetchSistemdekiVerilerim.mockResolvedValue(sistemdekiVerilerimFikstur());
  // `lib/supabase` zincirinin güvenli varsayılanı (yukarıdaki mock yorumu).
  mockedStaffMaybeSingle.mockResolvedValue({ data: null, error: null });
});

// Y4-8 (F10) — iki kampüs: "Kampüsler" sayfası listelenir (önceki davranış).
beforeEach(() => {
  vi.mocked(useLocations).mockReturnValue({
    status: 'ready',
    locations: [{ id: 'k1' }, { id: 'k2' }] as unknown as ReturnType<typeof useLocations>['locations'],
    activeLocationId: 'all',
    canSelectAll: true,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  });
});

describe('ProfileSettingsPage', () => {
  // G55 Dalga 2 — kabuğun H1'i artık GRUP ADI (KARAR-018): /settings/hesabim
  // "Hesabım" grubuna düşer, bu grup TEK sayfalı olduğundan sayfa şeridi HİÇ
  // render edilmez (settings-shell.test.tsx'in
  // 'SettingsShell — grup şeridi' bloğu ayrıntıyı sınar). Burada yalnız hesabim/profil.tsx'in kabuğu (H1 "Hesabım"
  // + dört grubun tamamının grup şeridinde görünmesi, aktif grubun
  // aria-current='page' olması) GERÇEKTEN render ettiği doğrulanır.
  it('SettingsShell render edilir (owner → grup H1\'i "Hesabım" + dört grubun tümü grup şeridinde)', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    renderPage();

    await screen.findByDisplayValue('Ayşe Yılmaz');
    expect(
      screen.getByRole('heading', { level: 1, name: SETTINGS_METIN.gruplar.hesabim.ad }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: SETTINGS_METIN.gruplar.okul.ad })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: SETTINGS_METIN.gruplar.kayit.ad })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: SETTINGS_METIN.gruplar.isleyis.ad })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: SETTINGS_METIN.gruplar.hesabim.ad }),
    ).toHaveAttribute('aria-current', 'page');
    // Hesabım tek sayfalı grup — sayfa şeridi HİÇ render edilmez.
    expect(
      screen.queryByRole('navigation', { name: SETTINGS_METIN.kabuk.sayfaSeridi }),
    ).not.toBeInTheDocument();
  });

  it('yüklenirken iskelet gösterir, form YOK', () => {
    mockedFetchProfile.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: SETTINGS_METIN.profil.kaydet })).not.toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedFetchProfile.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: SETTINGS_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchProfile.mockResolvedValue(profil());
    await user.click(tekrarDene);

    await screen.findByDisplayValue('Ayşe Yılmaz');
  });

  it('mevcut ad forma gelir; Telefon alanı ARTIK YOK (G16 S2 kilidi)', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    renderPage();

    expect(await screen.findByLabelText('Ad Soyad', { exact: false })).toHaveValue('Ayşe Yılmaz');
    // 07 raporu S2 kararı: form alanı kaldırıldı (kolon + mevcut veri durur);
    // alan geri sızarsa bu test kırmızıya döner.
    expect(screen.queryByLabelText('Telefon', { exact: false })).not.toBeInTheDocument();
  });

  // G16 — Tema ayarı (07 raporu §3 grup 4): Profilim sekmesinde, anında
  // kaydedilir; "Koyu" seçilince <html>'e .dark eklenir ve localStorage'a
  // yazılır (sidebar footer'daki ThemeToggle ile AYNI depo).
  it('Tema ayarı görünür; Koyu seçilince .dark sınıfı ve localStorage güncellenir', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    const user = userEvent.setup();
    renderPage();

    await screen.findByDisplayValue('Ayşe Yılmaz');
    expect(screen.getByText(SETTINGS_METIN.profil.tema.etiket)).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: SETTINGS_METIN.profil.tema.koyu }));

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('anaokulu_tema')).toBe('koyu');

    await user.click(screen.getByRole('radio', { name: SETTINGS_METIN.profil.tema.acik }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  // Y7-7 (G6) — giriş adresi alanı giriş ekranıyla birlikte kalktı: sayfada "E-posta" alanı ve adres yok.
  it('e-posta alanı yok (oturumun adresi de çizilmez)', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    const { container } = renderPage();

    await screen.findByDisplayValue('Ayşe Yılmaz');
    expect(screen.queryByLabelText('E-posta', { exact: false })).not.toBeInTheDocument();
    expect(screen.queryByText('E-posta')).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue('ayse@okul.com')).not.toBeInTheDocument();
    expect(container.querySelector('#ayar-eposta')).toBeNull();
  });

  it('geçerli submit → updateProfile doğru argümanlarla çağrılır + başarı toast\'ı', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    mockedUpdateProfile.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const nameInput = await screen.findByLabelText('Ad Soyad', { exact: false });
    await user.clear(nameInput);
    await user.type(nameInput, 'Ayşe Demir');
    await user.click(screen.getByRole('button', { name: SETTINGS_METIN.profil.kaydet }));

    await waitFor(() =>
      expect(mockedUpdateProfile).toHaveBeenCalledWith('u1', { fullName: 'Ayşe Demir' }),
    );
    await screen.findByText(SETTINGS_METIN.profil.basarili);
  });

  // Kod incelemesi kalıbı (settings-organization.test.tsx'teki AYNI gerekçe):
  // gerçek queryClient enjekte edilip invalidateQueries spy'lanır. Karşı-olgusal:
  // route dosyasındaki invalidateQueries satırı geçici kaldırıldığında bu test
  // kırmızıya döner.
  it('geçerli submit → profil sorgu anahtarı invalidate edilir (Topbar\'daki ad tazelenir)', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    mockedUpdateProfile.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    const nameInput = await screen.findByLabelText('Ad Soyad', { exact: false });
    await user.clear(nameInput);
    await user.type(nameInput, 'Ayşe Demir');
    await user.click(screen.getByRole('button', { name: SETTINGS_METIN.profil.kaydet }));

    await screen.findByText(SETTINGS_METIN.profil.basarili);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['user', 'u1', 'profile'] });
  });

  it('2 karakter ad → Türkçe hata gösterir, updateProfile ÇAĞRILMAZ', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    const user = userEvent.setup();
    renderPage();

    const nameInput = await screen.findByLabelText('Ad Soyad', { exact: false });
    await user.clear(nameInput);
    await user.type(nameInput, 'Ay');
    await user.click(screen.getByRole('button', { name: SETTINGS_METIN.profil.kaydet }));

    expect(await screen.findByText('Ad Soyad en az 3 karakter olmalı')).toBeInTheDocument();
    expect(mockedUpdateProfile).not.toHaveBeenCalled();
  });
});

// G55 Dalga 3 (spec §5.4) — "Kişisel bilgiler" kartı + "Bu sayfada" bölüm
// listesi (görev kartı Adım 3/12 kabulü).
describe('ProfileSettingsPage — G55 Dalga 3 (Kişisel bilgiler kartı + Bu sayfada)', () => {
  it('"Kişisel bilgiler" kartı ayar-ad-soyad + ayar-tema ikilisini içerir (Y7-7: e-posta alanı kalktı)', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    const { container } = renderPage();

    await screen.findByDisplayValue('Ayşe Yılmaz');
    expect(
      screen.getByRole('heading', { name: SETTINGS_METIN.profil.kisiselBilgiler }),
    ).toBeInTheDocument();
    const kart = container.querySelector('#ayar-kisisel-bilgiler');
    expect(kart).not.toBeNull();
    expect(kart?.querySelector('#ayar-ad-soyad')).not.toBeNull();
    expect(kart?.querySelector('#ayar-eposta')).toBeNull();
    expect(kart?.querySelector('#ayar-tema')).not.toBeNull();
  });

  // Y7-7 (G6) — "Giriş yöntemi" kartı kalktı; köprü yokken liste iki bağlantıdır.
  it('köprü yokken "Bu sayfada" iki bağlantı içerir (Kişisel bilgiler · Sistemdeki verilerim)', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    const { container } = renderPage();

    await screen.findByDisplayValue('Ayşe Yılmaz');
    const buSayfada = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.buSayfada });
    const linkler = within(buSayfada).getAllByRole('link');
    expect(linkler.map((l) => l.textContent)).toEqual([
      SETTINGS_METIN.profil.kisiselBilgiler,
      PRIVACY_METIN.sistemdekiVerilerim.baslik,
    ]);
    expect(container.querySelector('#ayar-giris-yontemi')).toBeNull();
    expect(container.querySelector('#ayar-uygulama-kilidi')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Giriş yöntemi' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Şifreyi değiştir' })).not.toBeInTheDocument();
  });
});

// G26 Bölüm 6 Görev 5 (D5) — #ayar-sistemdeki-verilerim (SistemdekiVerilerimBolumu).
// Tüm roller görür (yetkisiz durum YOK — dosya başı yorumundaki AYNI "*yetkisiz
// YOK*" gerekçesi). Salt-okunur — MaskeliDeger KULLANILMAZ (kendi verisi).
//
// G55 Dalga 3 (spec §5.4) — bölüm artık `KatlanirBolum` içinde, varsayılan
// KAPALI. `getByText`/`querySelector` görünürlükten BAĞIMSIZ çalıştığından
// (yalnız `getByRole` erişilebilirlik ağacından `hidden` öğeleri hariç
// tutar) metin/CSS-seçici tabanlı iddialar AÇILMADAN da geçerli kalır;
// yalnız ROL tabanlı düğme sorgusu (Tekrar dene) önce bölümü AÇAR.
describe('ProfileSettingsPage — Sistemdeki Verilerim bölümü (#ayar-sistemdeki-verilerim)', () => {
  const K = PRIVACY_METIN.sistemdekiVerilerim;

  it('sorgu sürerken iskelet gösterir, profil değeri henüz YOK', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    mockedFetchSistemdekiVerilerim.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();

    await screen.findByDisplayValue('Ayşe Yılmaz');
    // G55 Dalga 3 — `getByText` artık İKİ eşleşme bulur (BuSayfada'nın
    // "#ayar-sistemdeki-verilerim" bağlantısı + KatlanirBolum başlığı);
    // sorgu `heading` roluyle SINIRLANIR (yalnız KatlanirBolum'un `<h2>`'si).
    expect(screen.getByRole('heading', { name: K.baslik })).toBeInTheDocument();
    expect(container.querySelector('#ayar-sistemdeki-verilerim .animate-pulse')).toBeInTheDocument();
    expect(screen.queryByText(K.uyelik.baslik)).not.toBeInTheDocument();
  });

  it('sorgu hata verirse hata durumu gösterir; Tekrar dene ile yeniden dener', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    // KALICI red — dosyanın diğer "sorgu hatasında..." testleriyle AYNI
    // gerekçe (retry:1 iç yeniden-denemesi olmadan hata durumu hiç görünmez).
    mockedFetchSistemdekiVerilerim.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByDisplayValue('Ayşe Yılmaz');
    // KatlanirBolum varsayılan KAPALI — "Tekrar dene" düğmesi `hidden`
    // içerikte, `getByRole` erişilebilirlik ağacından onu hariç tutar; önce
    // bölümü AÇMAK gerekir.
    await user.click(await screen.findByRole('button', { name: K.baslik }));
    const tekrarDene = await screen.findByRole('button', { name: K.hata.tekrarDene }, { timeout: 3000 });

    mockedFetchSistemdekiVerilerim.mockResolvedValue(sistemdekiVerilerimFikstur());
    await user.click(tekrarDene);

    expect(await screen.findByText(K.uyelik.baslik)).toBeInTheDocument();
  });

  it('dolu durumda rol/durum Türkçe etiketle görünür; ham enum değeri GÖRÜNMEZ', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    mockedFetchSistemdekiVerilerim.mockResolvedValue(
      sistemdekiVerilerimFikstur({
        uyelik: { role: 'owner', status: 'active', joinedAt: '2026-01-10T08:00:00Z' },
      }),
    );
    renderPage();

    await screen.findByDisplayValue('Ayşe Yılmaz');
    // Rol/durum (üyelik) — Türkçe etiket görünür, ham DB değeri GÖRÜNMEZ.
    expect(await screen.findByText('Kurucu')).toBeInTheDocument();
    expect(screen.getByText('Aktif')).toBeInTheDocument();
    expect(screen.queryByText('owner', { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByText('active', { exact: true })).not.toBeInTheDocument();
  });

  // Y5-3b — hesabı personel kaydına bağlayan kolon kalktı: bölüm yalnız profil ve
  // üyeliği gösterir; eski "Personel Kaydı" ve "İzin Taleplerim" alt başlıkları YOK.
  it('personel kaydı ve izin talepleri alt bölümleri görünmez; profil ve üyelik durur', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    renderPage();

    await screen.findByDisplayValue('Ayşe Yılmaz');
    expect(await screen.findByText(K.uyelik.baslik)).toBeInTheDocument();
    expect(screen.getByText(K.profil.baslik)).toBeInTheDocument();
    expect(screen.queryByText('Personel Kaydı')).not.toBeInTheDocument();
    expect(screen.queryByText('İzin Taleplerim')).not.toBeInTheDocument();
    expect(screen.queryByText('Sistemde bir personel kaydınız yok.')).not.toBeInTheDocument();
    expect(screen.queryByText('Henüz izin talebiniz yok.')).not.toBeInTheDocument();
  });

  it('hiçbir düzenleme kontrolü (input/kaydet düğmesi) render edilmez — salt-okunur', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    mockedFetchSistemdekiVerilerim.mockResolvedValue(sistemdekiVerilerimFikstur());
    const { container } = renderPage();

    await screen.findByDisplayValue('Ayşe Yılmaz');
    await screen.findByText('Kurucu');
    // G55 Dalga 3 — `#ayar-sistemdeki-verilerim` artık KatlanirBolum'un
    // KENDİ aç/kapa düğmesini de taşıyan `<section>`; bu düğme bir "veri
    // düzenleme" kontrolü DEĞİL (görev kartı Adım 3 kabulü hâlâ "salt-okunur,
    // düzenleme kontrolü YOK" — o iddia SistemdekiVerilerimBolumu'nun KENDİ
    // içeriğine ilişkin). Sorgu bu yüzden içerik div'ine (`{id}-icerik`)
    // SINIRLANIR — DOM sözleşmesi (KatlanirBolum arayüzü).
    const icerik = container.querySelector('#ayar-sistemdeki-verilerim-icerik');
    expect(icerik?.querySelectorAll('input, textarea, select, button').length).toBe(0);
  });
});

// Y5-3b — G69-C/B'nin "Verilerim" kartı (#ayar-verilerim) kalktı: hesap–personel
// bağı kolonu düştü. Kart da "Bu sayfada" çıpası da hiçbir durumda çizilmez ve
// sayfa kendi personel kaydını sorgulamaz.
describe('ProfileSettingsPage — Verilerim kartı yok (Y5-3b)', () => {
  it('kart ve "Bu sayfada" çıpası GÖRÜNMEZ; staff_members sorgusu YAPILMAZ', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    const { container } = renderPage();

    await screen.findByDisplayValue('Ayşe Yılmaz');
    expect(container.querySelector('#ayar-verilerim')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Verilerim' })).not.toBeInTheDocument();
    const buSayfada = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.buSayfada });
    expect(within(buSayfada).queryByRole('link', { name: 'Verilerim' })).not.toBeInTheDocument();
    expect(mockedStaffMaybeSingle).not.toHaveBeenCalled();
  });
});

// Y7-5 kartı P2-2, G2 — "Tanılama dosyası" kartı yalnız köprü varken ve "Uygulama kilidi" kartından SONRA çizilir.
// Y7-7 (G6) — kilit kartının çıpası `ayar-uygulama-kilidi` oldu ("Giriş yöntemi" kartı kalktı); köprü varken
// "Bu sayfada" listesi kilit ve tanılama kartlarını da gösterir.
describe('ProfileSettingsPage — Y7-5 Tanılama dosyası kartı', () => {
  afterEach(() => {
    delete window.ilkadim;
  });

  it('köprü varken "Bu sayfada" dört bağlantı içerir (Kişisel bilgiler · Uygulama kilidi · Tanılama dosyası · Sistemdeki verilerim)', async () => {
    window.ilkadim = {
      kilitAyari: vi.fn(() => new Promise(() => {})),
      tanilamaKaydet: vi.fn(),
    } as unknown as IlkadimKoprusu;
    mockedFetchProfile.mockResolvedValue(profil());
    renderPage();
    await screen.findByDisplayValue('Ayşe Yılmaz');

    const buSayfada = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.buSayfada });
    const linkler = within(buSayfada).getAllByRole('link');
    expect(linkler.map((l) => l.textContent)).toEqual([
      SETTINGS_METIN.profil.kisiselBilgiler,
      MASAUSTU_METIN.ayar.baslik,
      MASAUSTU_METIN.tanilama.baslik,
      PRIVACY_METIN.sistemdekiVerilerim.baslik,
    ]);
    expect(linkler.map((l) => l.getAttribute('href')?.split('#')[1])).toEqual([
      'ayar-kisisel-bilgiler',
      'ayar-uygulama-kilidi',
      'ayar-tanilama',
      'ayar-sistemdeki-verilerim',
    ]);
  });

  it('köprü varken kart "Uygulama kilidi" kartından sonra ve "Sistemdeki verilerim"den önce durur', async () => {
    window.ilkadim = {
      kilitAyari: vi.fn(() => new Promise(() => {})),
      tanilamaKaydet: vi.fn(),
    } as unknown as IlkadimKoprusu;
    mockedFetchProfile.mockResolvedValue(profil());
    const { container } = renderPage();
    await screen.findByDisplayValue('Ayşe Yılmaz');

    expect(container.querySelector('#ayar-giris-yontemi')).toBeNull();
    const kilit = container.querySelector('#ayar-uygulama-kilidi') as HTMLElement;
    expect(within(kilit).getByRole('heading', { level: 2, name: 'Uygulama kilidi' })).toBeInTheDocument();
    const tanilama = screen.getByRole('heading', { level: 2, name: 'Tanılama dosyası' });
    expect(screen.getByRole('button', { name: 'Tanılama dosyası oluştur' })).toBeInTheDocument();
    const sistemdekiVerilerim = container.querySelector('#ayar-sistemdeki-verilerim') as HTMLElement;
    expect(kilit.compareDocumentPosition(tanilama) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tanilama.compareDocumentPosition(sistemdekiVerilerim) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('köprü yokken (tarayıcı) kart çizilmez', async () => {
    mockedFetchProfile.mockResolvedValue(profil());
    renderPage();
    await screen.findByDisplayValue('Ayşe Yılmaz');
    expect(screen.queryByRole('heading', { name: 'Tanılama dosyası' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tanılama dosyası oluştur' })).not.toBeInTheDocument();
  });
});
