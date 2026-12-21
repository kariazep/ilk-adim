// apps/web/tests/features/personel-listesi-vurgu.test.tsx — G73-A/2 (Sonnet-B).
// Komut kutusu derin bağlantısının (`/staff?personel=<staffMemberId>`, spec
// §2) `PersonelListesi` karşılığı: `vurguluId` prop'u verilen satır
// (`li[data-staff-id]`) `aria-current="true"` + `ring-2 ring-natural-accent`
// taşır, mount'ta `scrollIntoView({ block: 'center' })` çağrılır, 3000 ms
// sonra vurgu kendiliğinden kalkar. Mock/polyfill başlığı `tests/routes/
// staff.test.tsx`'in emsali (useOrganization/useLocations basit mock; veri
// paketi + supabase api'leri gerçek `lib/supabase`'e düşülmesin diye kısmi
// mocklanır — PersonelListesi bu hook'ları KOŞULSUZ çağırır).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { StaffMemberRow } from '../../src/features/staff-members/api';

// documents.test.tsx / staff.test.tsx'teki AYNI dosya-yerel polyfill —
// jsdom'da `scrollIntoView` yok; burada AYRICA `vi.fn()` ile GÖZLENİR (kabul
// ölçütü: mount'ta çağrıldığının kanıtı).
const scrollIntoViewSpy = vi.fn();
window.HTMLElement.prototype.scrollIntoView = scrollIntoViewSpy;

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
// G26 S4c reveal akışı — MaskeliDeger `supabase.rpc('log_pii_view', ...)`e
// bağlanır (bu testte tetiklenmez; staff.test.tsx İLE AYNI
// gerekçeyle modül-seviyesinde sahtelenir).
vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
// G69-C/B — usePersonelPaketi `features/data-export/api.ts`i tüketir; bu test
// eylemi tetiklemez ama modülün gerçek supabase çağrısına düşmemesi için
// kısmi mocklanır (staff.test.tsx İLE AYNI kalıp).
vi.mock('../../src/features/data-export/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/features/data-export/api')>()),
  logStaffExport: vi.fn(),
  okuPersonelVerisi: vi.fn(),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { createQueryClient } from '../../src/lib/query';
import { PersonelListesi } from '../../src/features/staff-members/components/personel-listesi';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);

function membership(): Membership {
  return {
    organizationId: 'org-1',
    role: 'owner',
    organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null },
  };
}

function orgValue(): OrganizationContextValue {
  const m = membership();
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
    locations: [],
    activeLocationId: 'all',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  };
}

function satir(overrides: Partial<StaffMemberRow> = {}): StaffMemberRow {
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

const ROWS: StaffMemberRow[] = [
  satir({ id: 's1', name: 'Ayşe Yılmaz' }),
  satir({ id: 's2', name: 'Bora Kaya' }),
];

function renderListe(vurguluId?: string, vurguSayaci = 0) {
  const client = createQueryClient();
  const agac = (id?: string, sayac?: number) => (
    <QueryClientProvider client={client}>
      <PersonelListesi orgId="org-1" rows={ROWS} vurguluId={id} vurguSayaci={sayac} />
    </QueryClientProvider>
  );
  const sonuc = render(agac(vurguluId, vurguSayaci));
  return {
    ...sonuc,
    // Prop DEĞİŞİMİNİ (bileşen YENİDEN MOUNT OLMADAN) simüle eder — G73-A
    // düzeltme turu 1 senaryosu + G74 sayaç senaryosu.
    vurguluIdDegistir: (yeniVurguluId?: string, yeniSayac = vurguSayaci) => sonuc.rerender(agac(yeniVurguluId, yeniSayac)),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  scrollIntoViewSpy.mockClear();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
});

describe('PersonelListesi — komut kutusu vurgusu (G73-A)', () => {
  it('vurguluId verilen satır aria-current taşır, diğer satır taşımaz; scrollIntoView çağrılır', () => {
    renderListe('s2');

    const s1 = document.querySelector('li[data-staff-id="s1"]');
    const s2 = document.querySelector('li[data-staff-id="s2"]');
    expect(s1).not.toHaveAttribute('aria-current');
    expect(s2).toHaveAttribute('aria-current', 'true');
    expect(s2?.className).toContain('ring-2');
    expect(s1?.className).not.toContain('ring-2');
    expect(scrollIntoViewSpy).toHaveBeenCalledWith({ block: 'center' });
  });

  it('3000 ms sonra vurgu (aria-current) kalkar (fake timers)', () => {
    vi.useFakeTimers();
    try {
      renderListe('s1');
      expect(document.querySelector('li[data-staff-id="s1"]')).toHaveAttribute('aria-current', 'true');

      act(() => {
        vi.advanceTimersByTime(3000);
      });

      expect(document.querySelector('li[data-staff-id="s1"]')).not.toHaveAttribute('aria-current');
    } finally {
      vi.useRealTimers();
    }
  });

  it('vurguluId verilmediğinde hiçbir satırda vurgu yok ve scrollIntoView çağrılmaz', () => {
    renderListe(undefined);

    expect(document.querySelector('li[data-staff-id="s1"]')).not.toHaveAttribute('aria-current');
    expect(document.querySelector('li[data-staff-id="s2"]')).not.toHaveAttribute('aria-current');
    expect(scrollIntoViewSpy).not.toHaveBeenCalled();
  });

  it('vurguluId prop DEĞİŞTİĞİNDE (bileşen yeniden MOUNT OLMADAN) yeni satır vurgulanır ve scrollIntoView çağrılır (G73-A düzeltme turu 1)', () => {
    const { vurguluIdDegistir } = renderListe(undefined);

    expect(document.querySelector('li[data-staff-id="s1"]')).not.toHaveAttribute('aria-current');
    expect(document.querySelector('li[data-staff-id="s2"]')).not.toHaveAttribute('aria-current');
    expect(scrollIntoViewSpy).not.toHaveBeenCalled();

    act(() => {
      vurguluIdDegistir('s2');
    });

    expect(document.querySelector('li[data-staff-id="s1"]')).not.toHaveAttribute('aria-current');
    expect(document.querySelector('li[data-staff-id="s2"]')).toHaveAttribute('aria-current', 'true');
    expect(scrollIntoViewSpy).toHaveBeenCalledWith({ block: 'center' });
  });

  it('AYNI vurguluId ile vurguSayaci artınca (vurgu söndükten SONRA) satır yeniden vurgulanır ve scrollIntoView yeniden çağrılır (G74)', () => {
    vi.useFakeTimers();
    try {
      const { vurguluIdDegistir } = renderListe('s2', 1);
      expect(document.querySelector('li[data-staff-id="s2"]')).toHaveAttribute('aria-current', 'true');
      expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(document.querySelector('li[data-staff-id="s2"]')).not.toHaveAttribute('aria-current');

      act(() => {
        vurguluIdDegistir('s2', 2);
      });
      expect(document.querySelector('li[data-staff-id="s2"]')).toHaveAttribute('aria-current', 'true');
      expect(scrollIntoViewSpy).toHaveBeenCalledTimes(2);

      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(document.querySelector('li[data-staff-id="s2"]')).not.toHaveAttribute('aria-current');
    } finally {
      vi.useRealTimers();
    }
  });

  it('vurguSayaci DEĞİŞMEDEN aynı vurguluId ile yeniden render vurguyu tetiklemez (mutasyon kanıtı: sayaç olmadan eski davranış)', () => {
    vi.useFakeTimers();
    try {
      const { vurguluIdDegistir } = renderListe('s2', 1);
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(document.querySelector('li[data-staff-id="s2"]')).not.toHaveAttribute('aria-current');

      act(() => {
        vurguluIdDegistir('s2', 1);
      });
      expect(document.querySelector('li[data-staff-id="s2"]')).not.toHaveAttribute('aria-current');
      expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
