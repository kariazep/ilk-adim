// apps/web/tests/routes/staff-vurgu-tekrar.test.tsx — G74 A5 + Dalga B.
// `/staff?personel=<id>` derin bağlantısının AYNI hedefe ikinci navigate'te
// vurguyu (aria-current) yeniden tetiklediğini kanıtlar (vurguSayaci,
// personel-listesi.tsx + routes/staff/index.tsx). Mock ön-sözü tests/routes/
// staff.test.tsx İLE AYNEN (polyfill'ler, hook mock'ları, fabrikalar,
// StaffPage import'u) — tek fark: scrollIntoView polyfill'i BURADA `vi.fn()`
// casusudur (personel-listesi-vurgu.test.tsx kalıbı) ve render
// `createMemoryRouter.navigate` kullanabilmek için router'ı DIŞARI verir.
// G74 Dalga B — 3 sn'lik sönme ARTIK GEÇİLİYOR: `vi.useFakeTimers({
// shouldAdvanceTime: true })` + `vi.advanceTimersByTime(3000)` ile GERÇEK
// 3 sn beklenmeden vurgunun söndüğü kanıtlanır (`shouldAdvanceTime` sayesinde
// `findByText`/`waitFor`in dayandığı gerçek-zamanlı yoklama ilerlemeye devam
// eder — kura.test.tsx PersonelListesi/react-query çakışması yaşanmaz).
// Kanıt HEM `aria-current`in kalkıp ikinci navigate'te geri gelmesi HEM
// `scrollIntoView` sayacının 1'den 2'ye çıkması — personel-listesi-vurgu.
// test.tsx A1 kalıbıyla AYNI. `try/finally` içinde `vi.useRealTimers()`
// ZORUNLU (kura.test.tsx'teki `afterEach` güvenlik ağı notu: başarısız test gerçek zamanlayıcılara
// dönemezse sahte zamanlayıcılar sonraki testlere SIZAR).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { StaffMemberRow } from '../../src/features/staff-members/api';

// documents.test.tsx / staff.test.tsx'teki AYNI dosya-yerel polyfill kalıbı —
// jsdom Radix Select'in pointer-capture/scrollIntoView'ını sağlamıyor. Bu
// dosyada scrollIntoView AYRICA `vi.fn()` ile GÖZLENİR (kabul ölçütü: ikinci
// seçimde yeniden çağrıldığının kanıtı).
if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
const scrollIntoViewSpy = vi.fn();
window.HTMLElement.prototype.scrollIntoView = scrollIntoViewSpy;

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
// Görev 5 devri — StaffPage "Bugün İzinli" rozetini features/leave/api
// sorgusuna bağlıyor; açık mock'lanmazsa test gerçek supabase.rpc çağrısına
// düşer (Vitest RQ dersi, staff.test.tsx İLE AYNI gerekçe).
vi.mock('../../src/features/leave/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/leave/api')>();
  return { ...actual, fetchStaffLeaves: vi.fn() };
});
// G26 Bölüm 2 Görev S4 (c) — PersonelListesi'nin
// MaskeliDeger reveal'ı features/privacy/reveal-api.ts:logPiiView üzerinden
// `supabase.rpc('log_pii_view', ...)`e bağlanır.
vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
// G69-C/B — PersonelListesi `usePersonelPaketi` (satır eylem grubu)
// çağırıyor; api.ts kısmi mock'lanır (gerçek supabase çağrısına düşülmesin
// diye — staff.test.tsx İLE AYNI kalıp).
vi.mock('../../src/features/data-export/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/data-export/api')>()),
  logStaffExport: vi.fn(),
  okuPersonelVerisi: vi.fn(),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { fetchStaffMembers } from '../../src/features/staff-members/api';
import { fetchStaffLeaves } from '../../src/features/leave/api';
import { createQueryClient } from '../../src/lib/query';
import StaffPage from '../../src/routes/staff';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchStaffMembers = vi.mocked(fetchStaffMembers);
const mockedFetchStaffLeaves = vi.mocked(fetchStaffLeaves);

function membership(role: Membership['role'] = 'owner'): Membership {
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

// G20 Faz 5A — varsayılan TEK kampüs (staff.test.tsx İLE AYNI fabrika).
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

function staffRow(overrides: Partial<StaffMemberRow> = {}): StaffMemberRow {
  return {
    id: 'staff-1',
    name: 'Ayşe Yılmaz',
    role: 'ogretmen',
    phone: null,
    email: null,
    defaultShift: 'sabah',
    weeklyShifts: {},
    active: true,
    ...overrides,
  };
}

function renderSayfa(ilkYol: string) {
  const router = createMemoryRouter([{ path: '/staff', element: <StaffPage /> }], { initialEntries: [ilkYol] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

beforeEach(() => {
  vi.resetAllMocks();
  scrollIntoViewSpy.mockClear();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchStaffMembers.mockResolvedValue([staffRow({ id: 's1', name: 'Ayşe Yılmaz' }), staffRow({ id: 's2', name: 'Bora Kaya' })]);
  mockedFetchStaffLeaves.mockResolvedValue([]);
});

describe('StaffPage — ?personel= vurgu tekrarı (G74)', () => {
  it('/staff?personel=s1 → parametre silinir + satır vurgulanır; 3 sn sonra vurgu söner; AYNI hedefe ikinci navigate vurguyu yeniden tetikler', async () => {
    // shouldAdvanceTime: true — gerçek zaman geçtikçe sahte saat de otomatik
    // ilerler (findByText/waitFor'un dayandığı yoklama çalışmaya devam eder);
    // ayrıca `vi.advanceTimersByTime` ile 3 sn'lik `setTimeout`'u GERÇEK 3 sn
    // beklemeden anında tetikleyebiliriz.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const router = renderSayfa('/staff?personel=s1');

      await screen.findByText('Ayşe Yılmaz');
      await waitFor(() => expect(document.querySelector('li[data-staff-id="s1"]')).toHaveAttribute('aria-current', 'true'));
      await waitFor(() => expect(router.state.location.search).toBe(''));
      expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1);

      // G74 Dalga B — 3 sn'lik vurgu KENDİLİĞİNDEN söner (personel-listesi.tsx
      // `setTimeout(() => setVurgulu(undefined), 3000)`). Bu, vurgu efektinin
      // `vurguSayaci` bağımlılığının GERÇEKTEN test edildiğinin kanıtıdır:
      // sayaç olmadan ikinci navigate'te `vurguluId` AYNI kaldığı için efekt
      // hiç yeniden ÇALIŞMAZ ve aşağıdaki "geri gelir" beklentisi FAIL olurdu.
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(document.querySelector('li[data-staff-id="s1"]')).not.toHaveAttribute('aria-current');

      // İkinci seçim: URL'de parametre YOK → navigate searchParams'ı değiştirir,
      // `vurguluId` AYNI ('s1') kalır — yalnız sayaç artmalı ve kaydırma yeniden
      // çağrılmalı (sayaç olmadan bu sayı 1'de kalırdı — G73 rapor 74 §5 kusuru).
      await act(async () => {
        await router.navigate('/staff?personel=s1');
      });
      await waitFor(() => expect(router.state.location.search).toBe(''));
      await waitFor(() => expect(scrollIntoViewSpy).toHaveBeenCalledTimes(2));
      expect(document.querySelector('li[data-staff-id="s1"]')).toHaveAttribute('aria-current', 'true');
    } finally {
      vi.useRealTimers();
    }
  });
});
