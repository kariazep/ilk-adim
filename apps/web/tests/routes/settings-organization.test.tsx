// apps/web/tests/routes/settings-organization.test.tsx
// /settings/okul/bilgiler (Görev 8) — üç durum (§10.3): yükleniyor (iskelet) /
// hata (+ Tekrar dene) / form (mevcut değerler + submit). api katmanı
// (importOriginal) kısmen mock'lanır —
// yalnız fetchOrganization/updateOrganization sahtelenir, organizationKeys
// gerçek kalır. Sonner dersi (davet ve giriş testlerinden; ikisi de silindi): OrganizationSettingsPage
// kendi <Toaster/> mount ETMEZ (prod'da AppShell mount eder) — test ağacında
// yerel <Toaster/> eklenir, toast beklemesi findByText ile.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { OrganizationDetails } from '../../src/features/settings/api';

vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({
  useOrganization: vi.fn(),
  // Gerçek uygulamasıyla (src/hooks/use-organization.tsx) AYNI saf formül —
  // route dosyası bu anahtarı başarı sonrası invalidateQueries için kullanır.
  membershipKeys: { all: (userId: string) => ['user', userId, 'memberships'] as const },
}));
vi.mock('../../src/features/settings/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/settings/api')>();
  return {
    ...actual,
    fetchOrganization: vi.fn(),
    updateOrganization: vi.fn(),
    uploadOrganizationLogo: vi.fn(),
  };
});

import { useSession } from '../../src/hooks/use-session';
import { useOrganization } from '../../src/hooks/use-organization';
// Y4-8 (F10) — Ayarlar kabuğu kampüs sayısını `useLocations()`tan okur; LocationProvider'sız çizimde sahte.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchOrganization,
  updateOrganization,
  uploadOrganizationLogo,
} from '../../src/features/settings/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { SETTINGS_METIN } from '../../src/features/settings/messages';
import OrganizationSettingsPage from '../../src/routes/settings/okul/bilgiler';

const mockedUseSession = vi.mocked(useSession);
const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchOrganization = vi.mocked(fetchOrganization);
const mockedUpdateOrganization = vi.mocked(updateOrganization);
const mockedUploadOrganizationLogo = vi.mocked(uploadOrganizationLogo);

const SESSION = { user: { id: 'u1' } } as SessionContextValue['session'];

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

function detay(overrides: Partial<OrganizationDetails> = {}): OrganizationDetails {
  return {
    id: 'org-1',
    name: 'Yıldız Anaokulu',
    phone: null,
    address: null,
    city: 'İstanbul',
    logoUrl: null,
    principalName: null,
    ...overrides,
  };
}

// Görev 8 — SettingsShell (G55 Dalga 2'den itibaren grup + sayfa şeritleri)
// eklendi: gerçek bir router bağlamı gerekir (classes-detail.test.tsx kalıbı,
// createMemoryRouter). /settings/hesabim için basit bir yer tutucu rota
// vardır — bu dosyanın davranış assert'leri DEĞİŞMEDİ, yalnız
// kurulum kabuğa uyumlu hale getirildi.
function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/settings/okul/bilgiler', element: <OrganizationSettingsPage /> },
      { path: '/settings/hesabim', element: <p>Profil Sayfası</p> },
    ],
    { initialEntries: ['/settings/okul/bilgiler'] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // Kod incelemesi düzeltmesi (savunma önerisi) — `clearAllMocks` yalnız
  // ÇAĞRI GEÇMİŞİNİ temizler, `mockResolvedValue`/`mockRejectedValue` gibi
  // KALICI implementasyonları SIFIRLAMAZ; `resetAllMocks` her ikisini de
  // temizler. Her test zaten kendi mock davranışını açıkça set ediyor
  // (davranış değişmez), bu yalnız testler-arası sızıntıya karşı ek güvence.
  vi.resetAllMocks();
  mockedUseSession.mockReturnValue({ status: 'authenticated', session: SESSION });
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

describe('OrganizationSettingsPage — owner', () => {
  beforeEach(() => {
    mockedUseOrganization.mockReturnValue(orgValue());
  });

  // G55 Dalga 2 — kabuk H1'i artık GRUP ADI (KARAR-018), sekme şeridi grup
  // (≤5) + sayfa (≤3) ikilisine ayrıldı (ayar-gruplari.test.ts'te rol
  // görünürlük farkı ayrıntılı test edilir). Burada yalnız owner'da /settings/
  // okul/bilgiler'in "Okul" grubuna düştüğü, o grubun üç sayfasının sayfa
  // şeridinde ve DİĞER üç grubun grup şeridinde GERÇEKTEN render edildiği
  // doğrulanır (route yer tutucularına navigasyon test EDİLMEZ).
  it('SettingsShell render edilir (owner → grup H1\'i "Okul" + tam kabuk)', async () => {
    mockedFetchOrganization.mockResolvedValue(detay());
    renderPage();

    await screen.findByDisplayValue('Yıldız Anaokulu');
    expect(
      screen.getByRole('heading', { level: 1, name: SETTINGS_METIN.gruplar.okul.ad }),
    ).toBeInTheDocument();
    // Sayfa şeridi — "Okul" grubunun üç sayfası.
    expect(
      screen.getByRole('link', { name: SETTINGS_METIN.gruplar.okul.sayfalar['egitim-yili'].ad }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: SETTINGS_METIN.gruplar.okul.sayfalar.bilgiler.ad }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: SETTINGS_METIN.gruplar.okul.sayfalar.kampusler.ad }),
    ).toBeInTheDocument();
    // Grup şeridi — diğer üç grup.
    expect(screen.getByRole('link', { name: SETTINGS_METIN.gruplar.kayit.ad })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: SETTINGS_METIN.gruplar.isleyis.ad })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: SETTINGS_METIN.gruplar.hesabim.ad })).toBeInTheDocument();
  });

  it('yüklenirken iskelet gösterir, form YOK', () => {
    mockedFetchOrganization.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: SETTINGS_METIN.organizasyon.kaydet })).not.toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    // `mockRejectedValueOnce` YERİNE kalıcı `mockRejectedValue`: createQueryClient
    // retry:1 → ilk hatadan ~1000ms sonra otomatik bir yeniden deneme daha
    // olur (use-organization.test.tsx'teki AYNI gerekçe) — `.Once` kuyruğu
    // kullanılsaydı bu otomatik deneme kuyruktaki "başarılı" değeri ERKEN
    // tüketip hata durumuna hiç ulaşılamazdı (ve kuyrukta kalan değer sıradaki
    // teste sızardı). Kalıcı reddetme her çağrıda (ilk + otomatik retry) AYNI
    // sonucu verir, testler arası kuyruk sızıntısı YOK.
    mockedFetchOrganization.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: SETTINGS_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchOrganization.mockResolvedValue(detay());
    await user.click(tekrarDene);

    await screen.findByDisplayValue('Yıldız Anaokulu');
  });

  it('mevcut değerler forma gelir', async () => {
    mockedFetchOrganization.mockResolvedValue(
      detay({ phone: '05551112233', address: 'Merkez Mah.', city: 'İstanbul' }),
    );
    renderPage();

    expect(await screen.findByLabelText('Okul Adı', { exact: false })).toHaveValue('Yıldız Anaokulu');
    expect(screen.getByLabelText('Şehir', { exact: false })).toHaveValue('İstanbul');
    expect(screen.getByLabelText('Telefon', { exact: false })).toHaveValue('05551112233');
    expect(screen.getByLabelText('Adres', { exact: false })).toHaveValue('Merkez Mah.');
  });

  // Y5-6 (K-Y5-18 (a)) — "Okul müdürü" alanı mevcut değerle dolar, yardım
  // metni görünür; kaydedince principalName updateOrganization'a gider.
  it('"Okul müdürü" alanı mevcut değerle dolar ve yardım metnini gösterir', async () => {
    mockedFetchOrganization.mockResolvedValue(detay({ principalName: 'Hatice Müdür' }));
    renderPage();

    const alan = await screen.findByLabelText(SETTINGS_METIN.organizasyon.alanlar.principalName.etiket, {
      exact: false,
    });
    expect(alan).toHaveValue('Hatice Müdür');
    expect(screen.getByText(SETTINGS_METIN.organizasyon.alanlar.principalName.aciklama)).toBeInTheDocument();
  });

  // Y7-5 kartı P2-3 — ayar aramasının açtığı çapa `#ayar-okul-muduru` alanı sarar.
  it('"Okul müdürü" alanı #ayar-okul-muduru çapasının içindedir', async () => {
    mockedFetchOrganization.mockResolvedValue(detay({ principalName: 'Hatice Müdür' }));
    const { container } = renderPage();

    const alan = await screen.findByLabelText(SETTINGS_METIN.organizasyon.alanlar.principalName.etiket, {
      exact: false,
    });
    const capa = container.querySelector<HTMLElement>('#ayar-okul-muduru');
    expect(capa).not.toBeNull();
    expect(capa).toContainElement(alan);
  });

  it('"Okul müdürü" değiştirilip kaydedilince updateOrganization principalName ile çağrılır', async () => {
    mockedFetchOrganization.mockResolvedValue(detay());
    mockedUpdateOrganization.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const alan = await screen.findByLabelText(SETTINGS_METIN.organizasyon.alanlar.principalName.etiket, {
      exact: false,
    });
    await user.type(alan, 'Hatice Müdür');
    await user.click(screen.getByRole('button', { name: SETTINGS_METIN.organizasyon.kaydet }));

    await waitFor(() =>
      expect(mockedUpdateOrganization).toHaveBeenCalledWith('org-1', {
        name: 'Yıldız Anaokulu',
        city: 'İstanbul',
        phone: '',
        address: '',
        principalName: 'Hatice Müdür',
      }),
    );
  });

  it('"Okul müdürü" 120 karakteri aşarsa K-Y5-18 (a) hata metni görünür, updateOrganization ÇAĞRILMAZ', async () => {
    mockedFetchOrganization.mockResolvedValue(detay({ principalName: 'a'.repeat(121) }));
    const user = userEvent.setup();
    renderPage();

    await screen.findByLabelText(SETTINGS_METIN.organizasyon.alanlar.principalName.etiket, { exact: false });
    await user.click(screen.getByRole('button', { name: SETTINGS_METIN.organizasyon.kaydet }));

    expect(await screen.findByText('Ad en fazla 120 karakter olabilir')).toBeInTheDocument();
    expect(mockedUpdateOrganization).not.toHaveBeenCalled();
  });

  it('geçerli submit → updateOrganization doğru argümanlarla çağrılır + başarı toast\'ı', async () => {
    mockedFetchOrganization.mockResolvedValue(detay());
    mockedUpdateOrganization.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const nameInput = await screen.findByLabelText('Okul Adı', { exact: false });
    await user.clear(nameInput);
    await user.type(nameInput, 'Güneş Anaokulu');
    await user.click(screen.getByRole('button', { name: SETTINGS_METIN.organizasyon.kaydet }));

    await waitFor(() =>
      expect(mockedUpdateOrganization).toHaveBeenCalledWith('org-1', {
        name: 'Güneş Anaokulu',
        city: 'İstanbul',
        phone: '',
        address: '',
        principalName: '',
      }),
    );
    await screen.findByText(SETTINGS_METIN.organizasyon.basarili);
  });

  // Kod incelemesi düzeltmesi (Important) — kurulum sayfası testindeki (Y7-7'de silindi) "başarıda üyelik
  // anahtarı geçersizlenir" testiyle AYNI kalıp: gerçek queryClient enjekte edilip invalidateQueries spy'lanır.
  // Karşı-olgusal: route dosyasındaki iki invalidateQueries satırından
  // (organizationKeys.detail / membershipKeys.all) HERHANGİ biri geçici
  // kaldırıldığında bu test kırmızıya döner — doğrulandı, task-8-report.md'de
  // belgelendi.
  it('geçerli submit → HEM organizationKeys.detail HEM membershipKeys.all invalidate edilir', async () => {
    mockedFetchOrganization.mockResolvedValue(detay());
    mockedUpdateOrganization.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    const nameInput = await screen.findByLabelText('Okul Adı', { exact: false });
    await user.clear(nameInput);
    await user.type(nameInput, 'Güneş Anaokulu');
    await user.click(screen.getByRole('button', { name: SETTINGS_METIN.organizasyon.kaydet }));

    await screen.findByText(SETTINGS_METIN.organizasyon.basarili);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'organization'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['user', 'u1', 'memberships'] });
  });

  it('boş ad → Türkçe doğrulama hatası gösterir, updateOrganization ÇAĞRILMAZ', async () => {
    mockedFetchOrganization.mockResolvedValue(detay());
    const user = userEvent.setup();
    renderPage();

    const nameInput = await screen.findByLabelText('Okul Adı', { exact: false });
    await user.clear(nameInput);
    await user.click(screen.getByRole('button', { name: SETTINGS_METIN.organizasyon.kaydet }));

    expect(await screen.findByText('Okul adı en az 3 karakter olmalı')).toBeInTheDocument();
    expect(mockedUpdateOrganization).not.toHaveBeenCalled();
  });

  // Görev 10 — logo yükleme. FileTrigger'ın gizli input'u erişilebilir bir
  // role taşımaz (file-trigger.test.tsx'teki AYNI kalıp) — container'dan
  // sorgulanır; dosya seçimi userEvent.upload ile simüle edilir.
  describe('logo yükleme', () => {
    it('logosuz okulda baş harf fallback (Avatar) + "Logo Yükle" butonu görünür', async () => {
      mockedFetchOrganization.mockResolvedValue(detay({ name: 'Yıldız Anaokulu', logoUrl: null }));
      renderPage();

      expect(await screen.findByText('YA')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: SETTINGS_METIN.organizasyon.logo.yukle }),
      ).toBeInTheDocument();
    });

    it('dosya seçimi → uploadOrganizationLogo(orgId, file) çağrılır + başarı toast\'ı', async () => {
      mockedFetchOrganization.mockResolvedValue(detay());
      mockedUploadOrganizationLogo.mockResolvedValue('https://cdn.test/org-1/logo.png?v=1');
      const { container } = renderPage();

      await screen.findByRole('button', { name: SETTINGS_METIN.organizasyon.logo.yukle });
      const input = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = new File(['x'], 'logo.png', { type: 'image/png' });
      await userEvent.upload(input, file);

      await waitFor(() => expect(mockedUploadOrganizationLogo).toHaveBeenCalledWith('org-1', file));
      await screen.findByText(SETTINGS_METIN.organizasyon.logo.basarili);
    });

    // Kod incelemesi kalıbı (G8/G9 ile AYNI gerekçe) — gerçek queryClient
    // enjekte edilip invalidateQueries spy'lanır. Karşı-olgusal: route
    // dosyasındaki logoMutation.onSuccess'teki invalidateQueries satırı
    // geçici kaldırıldığında bu test kırmızıya döner.
    it('başarılı yükleme → organizationKeys.detail(orgId) invalidate edilir (Avatar tazelenir)', async () => {
      mockedFetchOrganization.mockResolvedValue(detay());
      mockedUploadOrganizationLogo.mockResolvedValue('https://cdn.test/org-1/logo.png?v=1');
      const queryClient = createQueryClient();
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
      const { container } = renderPage(queryClient);

      await screen.findByRole('button', { name: SETTINGS_METIN.organizasyon.logo.yukle });
      const input = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = new File(['x'], 'logo.png', { type: 'image/png' });
      await userEvent.upload(input, file);

      await screen.findByText(SETTINGS_METIN.organizasyon.logo.basarili);
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'organization'] });
    });

    it('gecersiz_tip hatası → "PNG veya JPEG seç." toast\'ı (G19 Karar 2 — webp çıkarıldı)', async () => {
      mockedFetchOrganization.mockResolvedValue(detay());
      mockedUploadOrganizationLogo.mockRejectedValue(new Error('gecersiz_tip'));
      const { container } = renderPage();

      await screen.findByRole('button', { name: SETTINGS_METIN.organizasyon.logo.yukle });
      const input = container.querySelector('input[type="file"]') as HTMLInputElement;
      // userEvent.upload NEDEN kullanılmıyor: input'un `accept` özelliği
      // gerçek tarayıcı dosya seçicisini (ve userEvent'in taklidini) tip
      // uyuşmazlığında SESSİZCE reddeder — change hiç tetiklenmez. Bu test
      // uygulama kodundaki hata-eşleme yolunu (api reddi → toast) doğrudan
      // kilitliyor; tip doğrulamasının kendisi settings-logo.test.ts'te
      // storage'a hiç dokunmadığı ayrıca kanıtlanıyor.
      fireEvent.change(input, { target: { files: [new File(['x'], 'logo.gif', { type: 'image/gif' })] } });

      await screen.findByText(SETTINGS_METIN.organizasyon.logo.gecersizTip);
    });

    it('boyut_asimi hatası → "Logo en fazla 2 MB olabilir." toast\'ı', async () => {
      mockedFetchOrganization.mockResolvedValue(detay());
      mockedUploadOrganizationLogo.mockRejectedValue(new Error('boyut_asimi'));
      const { container } = renderPage();

      await screen.findByRole('button', { name: SETTINGS_METIN.organizasyon.logo.yukle });
      const input = container.querySelector('input[type="file"]') as HTMLInputElement;
      await userEvent.upload(input, new File(['x'], 'buyuk.png', { type: 'image/png' }));

      await screen.findByText(SETTINGS_METIN.organizasyon.logo.boyutAsimi);
    });

    it('beklenmeyen hata → genel hata mesajı toast\'ı', async () => {
      mockedFetchOrganization.mockResolvedValue(detay());
      mockedUploadOrganizationLogo.mockRejectedValue(new Error('sunucu_hatasi'));
      const { container } = renderPage();

      await screen.findByRole('button', { name: SETTINGS_METIN.organizasyon.logo.yukle });
      const input = container.querySelector('input[type="file"]') as HTMLInputElement;
      await userEvent.upload(input, new File(['x'], 'logo.png', { type: 'image/png' }));

      await screen.findByText(SETTINGS_METIN.hata.genel);
    });
  });
});
