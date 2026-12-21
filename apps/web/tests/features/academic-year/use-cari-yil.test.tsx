// apps/web/tests/features/academic-year/use-cari-yil.test.tsx — G67-B Görev 2.
// `useCariYil` hook'unun dört senaryosu: ayar satırı var/yok/hata/org yok.
// api.ts importOriginal ile kısmen mock'lanır (`fetchOrganizationSettings`
// taklit, `academicYearKeys` GERÇEK kalır) — use-dagitim.test.tsx'teki AYNI
// kısmi-mock kalıbı (distribution/api.ts importOriginal).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createQueryClient } from '../../../src/lib/query';
import { defaultAcademicYear } from '@shared/onboarding';

vi.mock('../../../src/features/academic-year/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/academic-year/api')>();
  return { ...actual, fetchOrganizationSettings: vi.fn() };
});

import { fetchOrganizationSettings } from '../../../src/features/academic-year/api';
import { useCariYil } from '../../../src/features/academic-year/use-cari-yil';

const mockedFetchOrganizationSettings = vi.mocked(fetchOrganizationSettings);

beforeEach(() => {
  vi.resetAllMocks();
});

function buildWrapper() {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return wrapper;
}

describe('useCariYil', () => {
  it('ayar satırı VARSA {yil, kaynak: "ayar"} döner', async () => {
    mockedFetchOrganizationSettings.mockResolvedValue({
      currentAcademicYear: '2030-2031',
      updatedAt: '2026-09-17T10:00:00Z',
    });
    const { result } = renderHook(() => useCariYil('org-1'), { wrapper: buildWrapper() });

    await waitFor(() => expect(result.current.kaynak).toBe('ayar'));

    expect(result.current.yil).toBe('2030-2031');
    expect(result.current.isPending).toBe(false);
  });

  it('ayar satırı YOKSA (null) türetilmiş yıla düşer, kaynak "turetilmis"', async () => {
    mockedFetchOrganizationSettings.mockResolvedValue(null);
    const { result } = renderHook(() => useCariYil('org-1'), { wrapper: buildWrapper() });

    await waitFor(() => expect(result.current.isPending).toBe(false));

    expect(result.current.kaynak).toBe('turetilmis');
    expect(result.current.yil).toBe(defaultAcademicYear(new Date()));
  });

  it('sorgu REDDEDERSE (hata) sessizce türetilmiş yıla düşer', async () => {
    mockedFetchOrganizationSettings.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useCariYil('org-1'), { wrapper: buildWrapper() });

    await waitFor(() => expect(result.current.isPending).toBe(false));

    expect(result.current.kaynak).toBe('turetilmis');
    expect(result.current.yil).toBe(defaultAcademicYear(new Date()));
  });

  it('organizationId null/undefined İSE sorgu HİÇ koşmaz, türetilmiş yıl AYNI ANDA döner', () => {
    const { result: resultNull } = renderHook(() => useCariYil(null), { wrapper: buildWrapper() });
    const { result: resultUndefined } = renderHook(() => useCariYil(undefined), { wrapper: buildWrapper() });

    expect(mockedFetchOrganizationSettings).not.toHaveBeenCalled();
    expect(resultNull.current).toEqual({ yil: defaultAcademicYear(new Date()), kaynak: 'turetilmis', isPending: false });
    expect(resultUndefined.current).toEqual({
      yil: defaultAcademicYear(new Date()),
      kaynak: 'turetilmis',
      isPending: false,
    });
  });
});
