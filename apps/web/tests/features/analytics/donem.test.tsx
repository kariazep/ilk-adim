// apps/web/tests/features/analytics/donem.test.tsx — G87 Dalga B Sonnet-A.
// `useDonemSecimi`in URL senkronu + eğitim yılı aralığı (useCariYil mock'u
// ile) + 400 günü aşan aralıkta kırpma. "Bugün" `vi.setSystemTime` ile
// 2026-09-23'e sabitlenir (deterministik aralık hesapları).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ReactNode } from 'react';
import type { OrganizationContextValue, Membership } from '../../../src/hooks/use-organization';

vi.mock('../../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../../src/features/academic-year/use-cari-yil', () => ({ useCariYil: vi.fn() }));

import { useOrganization } from '../../../src/hooks/use-organization';
import { useCariYil } from '../../../src/features/academic-year/use-cari-yil';
import { useDonemSecimi } from '../../../src/features/analytics/donem';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseCariYil = vi.mocked(useCariYil);

function membership(): Membership {
  return { organizationId: 'org-1', role: 'owner', organization: { id: 'org-1', name: 'Demo', logoUrl: null } };
}
function orgValue(): OrganizationContextValue {
  const m = membership();
  return { status: 'ready', memberships: [m], organization: m, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

function wrapper(initialEntries: string[]) {
  return ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  // UTC gece yarısı (Date.UTC) — YEREL saat dilimi kurucusu (`new Date(2026,8,23)`)
  // test makinesinin TZ'sine göre bir gün KAYABİLİR (`@shared/analytics`
  // `donemAraligi` UTC getter'larla okur — `tests/shared/analytics.test.ts`
  // İLE AYNI sabitleme kalıbı, İstanbul-fikstür dersi).
  vi.setSystemTime(new Date(Date.UTC(2026, 8, 23))); // 2026-09-23
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseCariYil.mockReturnValue({ yil: '2026-2027', kaynak: 'ayar', isPending: false });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useDonemSecimi — URL senkronu', () => {
  it("?donem=gecenAy URL'den okunur, aralık 'geçen ay'a karşılık gelir", () => {
    const { result } = renderHook(() => useDonemSecimi(), {
      wrapper: wrapper(['/reports/analytics?donem=gecenAy']),
    });
    expect(result.current.secim).toBe('gecenAy');
    expect(result.current.aralik).toEqual({ from: '2026-08-01', to: '2026-08-31' });
    expect(result.current.kirpildi).toBe(false);
  });

  it('geçersiz donem değeri "buAy"a düşer', () => {
    const { result } = renderHook(() => useDonemSecimi(), {
      wrapper: wrapper(['/reports/analytics?donem=gecersiz-deger']),
    });
    expect(result.current.secim).toBe('buAy');
    expect(result.current.aralik).toEqual({ from: '2026-09-01', to: '2026-09-23' });
  });

  it('donem parametresi YOKSA varsayılan "buAy" olur', () => {
    const { result } = renderHook(() => useDonemSecimi(), { wrapper: wrapper(['/reports/analytics']) });
    expect(result.current.secim).toBe('buAy');
  });

  it("setSecim URL'i günceller (secim + aralık yeniden hesaplanır)", () => {
    const { result } = renderHook(() => useDonemSecimi(), { wrapper: wrapper(['/reports/analytics']) });
    act(() => result.current.setSecim('son3Ay'));
    expect(result.current.secim).toBe('son3Ay');
    expect(result.current.aralik).toEqual({ from: '2026-06-25', to: '2026-09-23' });
  });

  it('setOzel URL\'i günceller, secim "ozel" olur ve verilen aralık AYNEN kullanılır', () => {
    const { result } = renderHook(() => useDonemSecimi(), { wrapper: wrapper(['/reports/analytics']) });
    act(() => result.current.setOzel({ from: '2026-01-01', to: '2026-01-10' }));
    expect(result.current.secim).toBe('ozel');
    expect(result.current.aralik).toEqual({ from: '2026-01-01', to: '2026-01-10' });
    expect(result.current.kirpildi).toBe(false);
  });

  it("?donem=ozel&from=&to= URL'den okunur", () => {
    const { result } = renderHook(() => useDonemSecimi(), {
      wrapper: wrapper(['/reports/analytics?donem=ozel&from=2026-02-01&to=2026-02-15']),
    });
    expect(result.current.secim).toBe('ozel');
    expect(result.current.aralik).toEqual({ from: '2026-02-01', to: '2026-02-15' });
  });

  it('donem=ozel ama from/to EKSİK/GEÇERSİZSE "buAy" aralığına düşer', () => {
    const { result } = renderHook(() => useDonemSecimi(), {
      wrapper: wrapper(['/reports/analytics?donem=ozel']),
    });
    expect(result.current.secim).toBe('ozel');
    expect(result.current.aralik).toEqual({ from: '2026-09-01', to: '2026-09-23' });
  });
});

describe('useDonemSecimi — eğitim yılı (useCariYil mock ile)', () => {
  it('egitimYili seçiminde useCariYil ("2026-2027") ile beklenen aralık (1 Eylül – bugün)', () => {
    const { result } = renderHook(() => useDonemSecimi(), {
      wrapper: wrapper(['/reports/analytics?donem=egitimYili']),
    });
    expect(result.current.secim).toBe('egitimYili');
    expect(result.current.aralik).toEqual({ from: '2026-09-01', to: '2026-09-23' });
  });

  it('useCariYil FARKLI (GEÇMİŞ) bir yıl döndürürse aralık o eğitim yılının TAM aralığına kırpılır (bugün zaten sonrasında)', () => {
    mockedUseCariYil.mockReturnValue({ yil: '2025-2026', kaynak: 'ayar', isPending: false });
    const { result } = renderHook(() => useDonemSecimi(), {
      wrapper: wrapper(['/reports/analytics?donem=egitimYili']),
    });
    expect(result.current.aralik).toEqual({ from: '2025-09-01', to: '2026-08-31' });
  });
});

describe('useDonemSecimi — 400 gün kırpma', () => {
  it('400 günü aşan özel aralıkta kirpildi=true olur, from ileri çekilir, to SABİT kalır', () => {
    const { result } = renderHook(() => useDonemSecimi(), {
      wrapper: wrapper(['/reports/analytics?donem=ozel&from=2024-01-01&to=2026-09-23']),
    });
    expect(result.current.kirpildi).toBe(true);
    expect(result.current.aralik.to).toBe('2026-09-23');
    expect(result.current.aralik.from).not.toBe('2024-01-01');
    const gun =
      (new Date(result.current.aralik.to).getTime() - new Date(result.current.aralik.from).getTime()) /
        (24 * 60 * 60 * 1000) +
      1;
    expect(gun).toBe(400);
  });

  it('400 gün İÇİNDEKİ özel aralıkta kirpildi=false kalır', () => {
    const { result } = renderHook(() => useDonemSecimi(), {
      wrapper: wrapper(['/reports/analytics?donem=ozel&from=2026-08-01&to=2026-09-23']),
    });
    expect(result.current.kirpildi).toBe(false);
    expect(result.current.aralik).toEqual({ from: '2026-08-01', to: '2026-09-23' });
  });
});

// G87-D1 (K1) — NEGATİF kanıt: düzeltme öncesi ham `new Date()` bu iki
// senaryoda YANLIŞ aralık üretiyordu (yorumlarda düzeltme ÖNCESİ değerler
// yazılıdır — `donem.ts`teki `const bugun` geçici olarak `new Date()`e geri alınıp bu
// testler kırmızı koşularak doğrulandı, bkz. rapor kanıtları).
describe('useDonemSecimi — İstanbul çapası (G87-D1 K1)', () => {
  it('22.09.2026 22:30 UTC (= 23 Eylül 01:30 İstanbul) → buAy "to" 23 Eylül olur (düzeltme ÖNCESİ: 22 Eylül)', () => {
    vi.setSystemTime(new Date('2026-09-22T22:30:00Z'));
    const { result } = renderHook(() => useDonemSecimi(), { wrapper: wrapper(['/reports/analytics']) });
    expect(result.current.secim).toBe('buAy');
    expect(result.current.aralik).toEqual({ from: '2026-09-01', to: '2026-09-23' });
  });

  it('30.09.2026 21:30 UTC (= 1 Ekim 00:30 İstanbul) → buAy Ekim ayına geçer (düzeltme ÖNCESİ: Eylül 2026-09-01..2026-09-30)', () => {
    vi.setSystemTime(new Date('2026-09-30T21:30:00Z'));
    const { result } = renderHook(() => useDonemSecimi(), { wrapper: wrapper(['/reports/analytics']) });
    expect(result.current.secim).toBe('buAy');
    expect(result.current.aralik).toEqual({ from: '2026-10-01', to: '2026-10-01' });
  });
});
