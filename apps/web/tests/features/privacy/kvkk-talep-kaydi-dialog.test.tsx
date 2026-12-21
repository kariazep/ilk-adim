// apps/web/tests/features/privacy/kvkk-talep-kaydi-dialog.test.tsx — Y4-3 F6: yönetici,
// velinin ilettiği silme / düzeltme talebini kaydeder. Veli listesi guardians/api.ts
// `fetchGuardiansPage`ten gelir; kayıt record_kvkk_request sarmalayıcısıyla gider.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { GuardianRow, GuardianChildLink } from '../../../src/features/guardians/api';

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

vi.mock('../../../src/features/guardians/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/guardians/api')>()),
  fetchGuardiansPage: vi.fn(),
}));
vi.mock('../../../src/features/privacy/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/privacy/api')>()),
  recordKvkkRequest: vi.fn(),
}));

import { fetchGuardiansPage } from '../../../src/features/guardians/api';
import { recordKvkkRequest } from '../../../src/features/privacy/api';
import { KvkkTalepKaydiDialog } from '../../../src/features/privacy/components/kvkk-talep-kaydi-dialog';
import { PRIVACY_METIN } from '../../../src/features/privacy/messages';
import { createQueryClient } from '../../../src/lib/query';
import { Toaster } from '../../../src/components/ui/toast';

const mockedFetchGuardiansPage = vi.mocked(fetchGuardiansPage);
const mockedRecordKvkkRequest = vi.mocked(recordKvkkRequest);
const M = PRIVACY_METIN.veliTalepleri.talepKaydi;

function cocukBagi(childId: string, ad: string): GuardianChildLink {
  return {
    childId,
    ad,
    sinifAd: null,
    status: 'active',
    relation: 'anne',
    isPrimary: true,
    isLegal: true,
    canPickup: true,
    isEmergency: true,
    receivesNotifications: true,
  };
}

function veliSatiri(id: string, fullName: string, cocuklar: GuardianChildLink[]): GuardianRow {
  return {
    id,
    fullName,
    phone: '5550000000',
    email: null,
    address: null,
    cocuklar,
    createdAt: '2026-09-01T09:00:00.000Z',
  };
}

const VELI_A = veliSatiri('g-a', 'Fatma Aydın', [cocukBagi('c-zeynep', 'Zeynep Aydın'), cocukBagi('c-ali', 'Ali Aydın')]);
const VELI_B = veliSatiri('g-b', 'Mehmet Demir', [cocukBagi('c-elif', 'Elif Demir')]);

function renderDialog(onOpenChange = vi.fn()) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <Toaster />
      <KvkkTalepKaydiDialog open onOpenChange={onOpenChange} orgId="org-1" />
    </QueryClientProvider>,
  );
}

async function secenekSec(user: ReturnType<typeof userEvent.setup>, etiket: string, secenek: string) {
  await user.click(screen.getByRole('combobox', { name: etiket }));
  const liste = await screen.findByRole('listbox');
  await user.click(within(liste).getByRole('option', { name: secenek }));
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedFetchGuardiansPage.mockResolvedValue({ rows: [VELI_A, VELI_B], nextCursor: null });
});

describe('KvkkTalepKaydiDialog', () => {
  it('veli ve tür seçilmeden Kaydet kapalıdır', async () => {
    const user = userEvent.setup();
    renderDialog();

    await screen.findByRole('radio', { name: 'Fatma Aydın' });
    const kaydet = screen.getByRole('button', { name: M.kaydet });
    expect(kaydet).toBeDisabled();

    await user.click(screen.getByRole('radio', { name: 'Fatma Aydın' }));
    expect(kaydet).toBeDisabled();

    await user.click(screen.getByRole('radio', { name: PRIVACY_METIN.veliTalepleri.turler.duzeltme }));
    expect(kaydet).toBeEnabled();
  });

  it('öğrenci listesi yalnız seçilen velinin çocuklarını gösterir', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(await screen.findByRole('radio', { name: 'Fatma Aydın' }));
    await user.click(screen.getByRole('combobox', { name: M.cocuk }));
    const liste = await screen.findByRole('listbox');
    const secenekler = within(liste)
      .getAllByRole('option')
      .map((o) => o.textContent);

    expect(secenekler).toEqual([M.cocukYok, 'Zeynep Aydın', 'Ali Aydın']);
    expect(within(liste).queryByRole('option', { name: 'Elif Demir' })).toBeNull();
  });

  it('Kaydet record_kvkk_request sarmalayıcısını seçilen veli, öğrenci, tür, konu ve notla çağırır', async () => {
    mockedRecordKvkkRequest.mockResolvedValue('req-yeni');
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    renderDialog(onOpenChange);

    await user.click(await screen.findByRole('radio', { name: 'Fatma Aydın' }));
    await secenekSec(user, M.cocuk, 'Ali Aydın');
    await user.click(screen.getByRole('radio', { name: PRIVACY_METIN.veliTalepleri.turler.duzeltme }));
    await secenekSec(user, M.konu, PRIVACY_METIN.veliTalepleri.konular.iletisim);
    await user.type(screen.getByLabelText(M.not), '  Telefon değişti.  ');
    await user.click(screen.getByRole('button', { name: M.kaydet }));

    await waitFor(() => expect(mockedRecordKvkkRequest).toHaveBeenCalledTimes(1));
    expect(mockedRecordKvkkRequest).toHaveBeenCalledWith({
      organizationId: 'org-1',
      guardianId: 'g-a',
      childId: 'c-ali',
      requestType: 'duzeltme',
      note: 'Telefon değişti.',
      topic: 'iletisim',
    });
    expect(await screen.findByText(M.basari)).toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('öğrenci, konu ve not boş bırakılırsa null gönderilir (talep velinin kendisi hakkında)', async () => {
    mockedRecordKvkkRequest.mockResolvedValue('req-yeni');
    const user = userEvent.setup();
    renderDialog();

    await user.click(await screen.findByRole('radio', { name: 'Mehmet Demir' }));
    await user.click(screen.getByRole('radio', { name: PRIVACY_METIN.veliTalepleri.turler.silme }));
    await user.click(screen.getByRole('button', { name: M.kaydet }));

    await waitFor(() =>
      expect(mockedRecordKvkkRequest).toHaveBeenCalledWith({
        organizationId: 'org-1',
        guardianId: 'g-b',
        childId: null,
        requestType: 'silme',
        note: null,
        topic: null,
      }),
    );
  });

  it('zaten_var hatası sade metinle gösterilir ve pencere açık kalır', async () => {
    mockedRecordKvkkRequest.mockRejectedValue(new Error('zaten_var'));
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    renderDialog(onOpenChange);

    await user.click(await screen.findByRole('radio', { name: 'Fatma Aydın' }));
    await user.click(screen.getByRole('radio', { name: PRIVACY_METIN.veliTalepleri.turler.silme }));
    await user.click(screen.getByRole('button', { name: M.kaydet }));

    expect(await screen.findByText('Bu veli için aynı türde bekleyen bir talep zaten var.')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it('veli araması yazılan metinle veli listesini yeniden sorgular', async () => {
    const user = userEvent.setup();
    renderDialog();

    await screen.findByRole('radio', { name: 'Fatma Aydın' });
    await user.type(screen.getByLabelText(M.veliAra), 'Demir');

    await waitFor(() =>
      expect(mockedFetchGuardiansPage).toHaveBeenCalledWith(
        'org-1',
        { search: 'Demir', classId: null, cokCocuk: false },
        null,
      ),
    );
  });
});
