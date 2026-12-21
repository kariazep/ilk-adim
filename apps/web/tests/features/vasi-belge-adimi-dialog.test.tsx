// apps/web/tests/features/vasi-belge-adimi-dialog.test.tsx
// G28 Adım 5 Kart B · B2 — VasiBelgeAdimiDialog'un ASIL KUSUR düzeltmesi:
// fetchChildDetail sorgusu hata verdiğinde adım eskiden SESSİZCE atlanıyordu
// (onDone() çağrılır, kullanıcı hiçbir geri bildirim ALMAZDI). Kalıp: nakil-
// dialog.test.tsx (QueryClientProvider + yerel <Toaster/>, router GEREKMEZ).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return { ...actual, fetchChildDetail: vi.fn() };
});

import { fetchChildDetail, type ChildDetail } from '../../src/features/children/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { CHILDREN_METIN } from '../../src/features/children/messages';
import { VasiBelgeAdimiDialog } from '../../src/features/children/components/vasi-belge-adimi-dialog';

const mockedFetchChildDetail = vi.mocked(fetchChildDetail);

function childDetail(overrides: Partial<ChildDetail> = {}): ChildDetail {
  return {
    id: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
    birthDate: '2020-05-10',
    gender: null,
    photoUrl: null,
    photoConsent: false,
    specialEducation: false,
    enrollmentDate: '2026-01-01',
    status: 'active',
    classId: null,
    className: null,
    classColorIndex: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    guardians: [],
    ...overrides,
  };
}

function renderDialog(onDone = vi.fn()) {
  const utils = render(
    <QueryClientProvider client={createQueryClient()}>
      <Toaster />
      <VasiBelgeAdimiDialog orgId="org-1" childId="child-1" onDone={onDone} />
    </QueryClientProvider>,
  );
  return { ...utils, onDone };
}

beforeEach(() => vi.resetAllMocks());

describe('VasiBelgeAdimiDialog — hata dalı (B2 ASIL KUSUR)', () => {
  it('sorgu hata verirse: onDone AYNEN çağrılır (akış DEĞİŞMEDİ) VE hata artık toast ile GÖRÜNÜR (eskiden sessizdi)', async () => {
    mockedFetchChildDetail.mockRejectedValue(new Error('boom'));
    const { onDone } = renderDialog();

    // retry:1 (lib/query.ts) — ilk deneme + tek retry'ın geri-çekilme
    // gecikmesini karşılayan eşik (dogrulama
    // testlerindeki AYNI 3000ms kalıbı).
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(await screen.findByText(CHILDREN_METIN.veliler.belgeAdimi.hataAtlandi)).toBeInTheDocument();
  });

  it('onDone en fazla BİR KEZ çağrılır (yeniden render tetiklenemez)', async () => {
    mockedFetchChildDetail.mockRejectedValue(new Error('boom'));
    const { onDone, rerender } = renderDialog();

    // retry:1 (lib/query.ts) — ilk deneme + tek retry'ın geri-çekilme
    // gecikmesini karşılayan eşik (dogrulama
    // testlerindeki AYNI 3000ms kalıbı).
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 3000 });
    rerender(
      <QueryClientProvider client={createQueryClient()}>
        <Toaster />
        <VasiBelgeAdimiDialog orgId="org-1" childId="child-1" onDone={onDone} />
      </QueryClientProvider>,
    );
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('eksik vasi belgesi YOKSA (boş durum): onDone çağrılır AMA toast GÖSTERİLMEZ — bu gerçek bir hata değil', async () => {
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    const { onDone } = renderDialog();

    // retry:1 (lib/query.ts) — ilk deneme + tek retry'ın geri-çekilme
    // gecikmesini karşılayan eşik (dogrulama
    // testlerindeki AYNI 3000ms kalıbı).
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(screen.queryByText(CHILDREN_METIN.veliler.belgeAdimi.hataAtlandi)).not.toBeInTheDocument();
  });
});
