// apps/web/tests/features/attendance-detail-sheet.test.tsx
// features/attendance/components/attendance-detail-sheet.tsx — G22 Faz 5
// (task-5-brief §5): "Teslim Alan Veli" Select'i iki gruba ayrıldı —
// "Veliler" (fetchPickupGuardians) + "Onaylı Kişiler" (fetchPickupContacts).
// resmi-yazi.test.tsx kalıbı: bileşen DOĞRUDAN (router'sız) render edilir,
// bağımlı api sahtelenir. Select etkileşimi — children-list.test.tsx/
// transport.test.tsx İLE AYNI dosya-yerel pointer-capture/scrollIntoView
// polyfilleri (bu dosyada İLK Select etkileşimi).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { DailySheetRow, PickupGuardianOption, PickupContactOption } from '../../src/features/attendance/api';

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

vi.mock('../../src/features/attendance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/attendance/api')>();
  return {
    ...actual,
    fetchPickupGuardians: vi.fn(),
    fetchPickupContacts: vi.fn(),
    saveAttendance: vi.fn(),
  };
});

import { fetchPickupGuardians, fetchPickupContacts, saveAttendance } from '../../src/features/attendance/api';
import { ATTENDANCE_METIN } from '../../src/features/attendance/messages';
import { AttendanceDetailSheet } from '../../src/features/attendance/components/attendance-detail-sheet';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';

const mockedFetchPickupGuardians = vi.mocked(fetchPickupGuardians);
const mockedFetchPickupContacts = vi.mocked(fetchPickupContacts);
const mockedSaveAttendance = vi.mocked(saveAttendance);

function satir(overrides: Partial<DailySheetRow> = {}): DailySheetRow {
  return {
    childId: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
    status: 'present',
    checkInAt: null,
    checkOutAt: null,
    pickedUpBy: null,
    pickedUpByContact: null,
    note: null,
    ...overrides,
  };
}

function veli(overrides: Partial<PickupGuardianOption> = {}): PickupGuardianOption {
  return { guardianId: 'g-1', fullName: 'Ayşe Aydın', ...overrides };
}

function kisi(overrides: Partial<PickupContactOption> = {}): PickupContactOption {
  return { contactId: 'c-1', name: 'Komşu Ali', relationship: 'komşu', phone: '5551112233', ...overrides };
}

function renderSheet(rowOverride: Partial<DailySheetRow> | null = {}) {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <AttendanceDetailSheet
        open
        onOpenChange={vi.fn()}
        orgId="org-1"
        classId="class-1"
        date="2026-07-20"
        row={rowOverride === null ? null : satir(rowOverride)}
      />
    </QueryClientProvider>,
  );
}

async function selectAc(user: ReturnType<typeof userEvent.setup>) {
  const trigger = screen.getByRole('combobox', { name: ATTENDANCE_METIN.detay.teslimVeli });
  await user.click(trigger);
  return screen.findByRole('listbox');
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('AttendanceDetailSheet — teslim seçici iki grup (G22 Faz 5)', () => {
  it('"Veliler" + "Onaylı Kişiler" grupları render edilir; her grup kendi seçeneklerini taşır', async () => {
    mockedFetchPickupGuardians.mockResolvedValue([veli()]);
    mockedFetchPickupContacts.mockResolvedValue([kisi()]);
    const user = userEvent.setup();
    renderSheet();

    const listbox = await selectAc(user);

    expect(within(listbox).getByText(ATTENDANCE_METIN.detay.teslimGrubu.veliler)).toBeInTheDocument();
    expect(within(listbox).getByText(ATTENDANCE_METIN.detay.teslimGrubu.kisiler)).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Ayşe Aydın' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Komşu Ali' })).toBeInTheDocument();
    // VELİ_YOK sentinel'i AYNEN korunur.
    expect(within(listbox).getByRole('option', { name: ATTENDANCE_METIN.detay.veliSecilmedi })).toBeInTheDocument();
  });

  it('onaylı kişi YOKSA "Onaylı Kişiler" grup başlığı hiç render edilmez (boş grup gösterilmez)', async () => {
    mockedFetchPickupGuardians.mockResolvedValue([veli()]);
    mockedFetchPickupContacts.mockResolvedValue([]);
    const user = userEvent.setup();
    renderSheet();

    const listbox = await selectAc(user);

    expect(within(listbox).getByText(ATTENDANCE_METIN.detay.teslimGrubu.veliler)).toBeInTheDocument();
    expect(within(listbox).queryByText(ATTENDANCE_METIN.detay.teslimGrubu.kisiler)).not.toBeInTheDocument();
  });

  // G22 Faz 5 fix turu 1 (Opus incelemesi MINOR 5) — "Onaylı Kişiler"
  // grubuyla SİMETRİK: teslim alabilecek veli yoksa "Veliler" grup
  // başlığı da hiç render edilmez.
  it('teslim alabilecek veli YOKSA "Veliler" grup başlığı hiç render edilmez (boş grup gösterilmez)', async () => {
    mockedFetchPickupGuardians.mockResolvedValue([]);
    mockedFetchPickupContacts.mockResolvedValue([kisi()]);
    const user = userEvent.setup();
    renderSheet();

    const listbox = await selectAc(user);

    expect(within(listbox).queryByText(ATTENDANCE_METIN.detay.teslimGrubu.veliler)).not.toBeInTheDocument();
    expect(within(listbox).getByText(ATTENDANCE_METIN.detay.teslimGrubu.kisiler)).toBeInTheDocument();
  });

  it('"g:" (veli) seçiminde saveAttendance guardian kimliğiyle çağrılır; contact alanı null', async () => {
    mockedFetchPickupGuardians.mockResolvedValue([veli({ guardianId: 'g-1', fullName: 'Ayşe Aydın' })]);
    mockedFetchPickupContacts.mockResolvedValue([kisi()]);
    mockedSaveAttendance.mockResolvedValue(1);
    const user = userEvent.setup();
    renderSheet();

    const listbox = await selectAc(user);
    await user.click(within(listbox).getByRole('option', { name: 'Ayşe Aydın' }));
    await user.click(screen.getByRole('button', { name: ATTENDANCE_METIN.detay.kaydet }));

    await waitFor(() => expect(mockedSaveAttendance).toHaveBeenCalledTimes(1));
    const cagri = mockedSaveAttendance.mock.calls[0]?.[0];
    expect(cagri?.entries[0]).toMatchObject({ pickedUpBy: 'g-1', pickedUpByContact: null });
  });

  it('"c:" (onaylı kişi) seçiminde saveAttendance contact kimliğiyle çağrılır; guardian alanı null', async () => {
    mockedFetchPickupGuardians.mockResolvedValue([veli()]);
    mockedFetchPickupContacts.mockResolvedValue([kisi({ contactId: 'c-1', name: 'Komşu Ali' })]);
    mockedSaveAttendance.mockResolvedValue(1);
    const user = userEvent.setup();
    renderSheet();

    const listbox = await selectAc(user);
    await user.click(within(listbox).getByRole('option', { name: 'Komşu Ali' }));
    await user.click(screen.getByRole('button', { name: ATTENDANCE_METIN.detay.kaydet }));

    await waitFor(() => expect(mockedSaveAttendance).toHaveBeenCalledTimes(1));
    const cagri = mockedSaveAttendance.mock.calls[0]?.[0];
    expect(cagri?.entries[0]).toMatchObject({ pickedUpBy: null, pickedUpByContact: 'c-1' });
  });

  it('hiçbiri seçilmezse (VELİ_YOK varsayılan) pickedUpBy VE pickedUpByContact ikisi de null gider', async () => {
    mockedFetchPickupGuardians.mockResolvedValue([]);
    mockedFetchPickupContacts.mockResolvedValue([]);
    mockedSaveAttendance.mockResolvedValue(1);
    const user = userEvent.setup();
    renderSheet();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: ATTENDANCE_METIN.detay.kaydet }));

    await waitFor(() => expect(mockedSaveAttendance).toHaveBeenCalledTimes(1));
    const cagri = mockedSaveAttendance.mock.calls[0]?.[0];
    expect(cagri?.entries[0]).toMatchObject({ pickedUpBy: null, pickedUpByContact: null });
  });
});

// G22 Faz 5 fix turu 1 (Opus incelemesi CRITICAL 1) — reopen-prefill +
// re-save-preserves. fetchDailySheet artık picked_up_by_contact'ı OKUYOR
// (features/attendance/api.ts) — bu satırlar `row.pickedUpByContact` ZATEN
// dolu gelmiş gibi kurulur (o okumanın KENDİSİ ayrı bir dosyada, attendance-
// api.test.ts'te birim test edilir; burada TÜKETEN bileşenin doğru
// davrandığı doğrulanır).
describe('AttendanceDetailSheet — reopen-prefill + re-save-preserves (G22 Faz 5 fix turu 1)', () => {
  it('reopen-prefill: mevcut pickedUpByContact ile açılınca Select o kişiyi ÖNCEDEN SEÇİLİ gösterir ("Seçilmedi" DEĞİL)', async () => {
    mockedFetchPickupGuardians.mockResolvedValue([veli()]);
    mockedFetchPickupContacts.mockResolvedValue([kisi({ contactId: 'c-1', name: 'Komşu Ali' })]);
    renderSheet({ pickedUpByContact: 'c-1' });

    const trigger = await screen.findByRole('combobox', { name: ATTENDANCE_METIN.detay.teslimVeli });
    await waitFor(() => expect(trigger).toHaveTextContent('Komşu Ali'));
    expect(trigger).not.toHaveTextContent(ATTENDANCE_METIN.detay.veliSecilmedi);
  });

  it('re-save-preserves: reopen sonrası SEÇİM DEĞİŞTİRİLMEDEN Kaydet → mevcut contact AYNEN yeniden gönderilir (null\'a ÇEKİLMEZ)', async () => {
    mockedFetchPickupGuardians.mockResolvedValue([veli()]);
    mockedFetchPickupContacts.mockResolvedValue([kisi({ contactId: 'c-1', name: 'Komşu Ali' })]);
    mockedSaveAttendance.mockResolvedValue(1);
    const user = userEvent.setup();
    renderSheet({ pickedUpByContact: 'c-1' });

    await screen.findByText('Zeynep Aydın');
    // Select'e HİÇ dokunulmuyor — yalnız Kaydet'e tıklanıyor.
    await user.click(screen.getByRole('button', { name: ATTENDANCE_METIN.detay.kaydet }));

    await waitFor(() => expect(mockedSaveAttendance).toHaveBeenCalledTimes(1));
    const cagri = mockedSaveAttendance.mock.calls[0]?.[0];
    expect(cagri?.entries[0]).toMatchObject({ pickedUpBy: null, pickedUpByContact: 'c-1' });
  });
});
