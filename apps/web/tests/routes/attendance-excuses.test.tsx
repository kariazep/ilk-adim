// apps/web/tests/routes/attendance-excuses.test.tsx
// Y4-3 — /attendance/excuses (Mazeret Kayıtları): üç durum, durum rozeti ve süzgeci, "Mazeret Kaydı
// Ekle" penceresinin `create_absence_notice`'i belge yolu olmadan çağırması ve `sube_atanmadi`
// hatasının kartın cümlesiyle gösterilmesi. Supabase istemcisi taklit edilir (liste `from`, yazma
// `rpc`); çocuk araması children/api.ts `fetchChildrenPage` taklidiyle gelir.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { istanbulBugun } from '@shared/date-utils';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { ChildRow } from '../../src/features/children/api';

// jsdom Radix (Select / DropdownMenu / RadioGroup) için pointer-capture ve scrollIntoView yok.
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

vi.mock('../../src/lib/supabase', () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/children/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/features/children/api')>()),
  fetchChildrenPage: vi.fn(),
}));
vi.mock('../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/lib/excel')>()),
  xlsxIndir: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
vi.mock('../../src/lib/print', () => ({ belgeAdiylaYazdir: vi.fn() }));

import { supabase } from '../../src/lib/supabase';
import { useOrganization } from '../../src/hooks/use-organization';
import { fetchChildrenPage } from '../../src/features/children/api';
import { ABSENCE_METIN, MAZERET_KAYIT_METIN } from '../../src/features/absence/messages';
import { UI_METIN } from '../../src/components/ui/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import AttendanceExcusesPage from '../../src/routes/attendance/excuses';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);
const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchChildrenPage = vi.mocked(fetchChildrenPage);

const CHILD_ID = 'cccccccc-0000-4000-8000-000000000001';
const BUGUN = istanbulBugun().toISOString().slice(0, 10);
const M = MAZERET_KAYIT_METIN;

function orgValue(role: Membership['role']): OrganizationContextValue {
  const m: Membership = { organizationId: 'org-1', role, organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null } };
  return { status: 'ready', memberships: [m], organization: m, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

interface MazeretSatiri {
  id: string;
  child_id: string;
  date_from: string;
  date_to: string;
  reason_type: string;
  description: string;
  status: string;
  resolution_note: string | null;
  created_at: string;
  children: { first_name: string; last_name: string };
}

function mazeretSatiri(over: Partial<MazeretSatiri> = {}): MazeretSatiri {
  return {
    id: 'm1',
    child_id: CHILD_ID,
    date_from: '2026-11-10',
    date_to: '2026-11-11',
    reason_type: 'hastalik',
    description: 'Ateşi var.',
    status: 'approved',
    resolution_note: null,
    created_at: '2026-11-10T08:00:00Z',
    children: { first_name: 'Elif', last_name: 'Demir' },
    ...over,
  };
}

// Liste sorgusunun builder taklidi: `promise` sonucu döner (çözülmeyen promise = yükleniyor).
function listeTaklidi(promise: Promise<{ data: unknown; error: unknown }>) {
  const b = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) => promise.then(resolve, reject),
  };
  b.select.mockReturnValue(b);
  b.eq.mockReturnValue(b);
  b.order.mockReturnValue(b);
  mockedFrom.mockReturnValue(b as unknown as ReturnType<typeof supabase.from>);
}

function cocuk(): ChildRow {
  return {
    id: CHILD_ID,
    firstName: 'Elif',
    lastName: 'Demir',
    birthDate: '2021-05-01',
    status: 'active',
    photoUrl: null,
    photoConsent: false,
    classId: null,
    className: null,
    classColorIndex: null,
    primaryGuardian: null,
    createdAt: '2026-01-01T00:00:00Z',
  } as ChildRow;
}

function renderPage(giris = '/attendance/excuses') {
  const router = createMemoryRouter([{ path: '/attendance/excuses', element: <AttendanceExcusesPage /> }], {
    initialEntries: [giris],
  });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue('owner'));
  mockedFetchChildrenPage.mockResolvedValue({ rows: [cocuk()], nextCursor: null });
  mockedRpc.mockResolvedValue({ data: 'm-yeni', error: null } as unknown as Awaited<ReturnType<typeof supabase.rpc>>);
});

describe('AttendanceExcusesPage — üç durum', () => {
  it('yüklenirken iskelet gösterir; H1 grup adı ve sekme satırında Mazeret Kayıtları var', () => {
    listeTaklidi(new Promise(() => {}));
    renderPage();
    expect(screen.getByTestId('mazeret-kayitlari-iskelet')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Yoklama' })).toBeInTheDocument();
    const satir = screen.getByRole('navigation', { name: 'Yoklama sekmeleri' });
    expect(within(satir).getByRole('link', { name: M.sayfa.baslik })).toBeInTheDocument();
  });

  it('boş listede eylemli boş durum gösterir; eylem ekleme penceresini açar', async () => {
    const user = userEvent.setup();
    listeTaklidi(Promise.resolve({ data: [], error: null }));
    renderPage();
    expect(await screen.findByText(M.bos.baslik)).toBeInTheDocument();
    const ekleDugmeleri = screen.getAllByRole('button', { name: M.sayfa.ekle });
    await user.click(ekleDugmeleri[ekleDugmeleri.length - 1]);
    expect(await screen.findByRole('dialog')).toHaveTextContent(M.form.baslik);
  });

  it('hata durumunda "Tekrar dene" gösterir ve yeniden okur', async () => {
    const user = userEvent.setup();
    listeTaklidi(Promise.resolve({ data: null, error: { message: 'boom' } }));
    renderPage();
    // createQueryClient retry: 1 — ikinci deneme bitene dek hata durumu görünmez.
    expect(await screen.findByText(M.hata.baslik, {}, { timeout: 3000 })).toBeInTheDocument();
    const oncekiCagri = mockedFrom.mock.calls.length;
    listeTaklidi(Promise.resolve({ data: [mazeretSatiri()], error: null }));
    await user.click(screen.getByRole('button', { name: UI_METIN.hata.tekrarDene }));
    expect(await screen.findByText('Elif Demir')).toBeInTheDocument();
    expect(mockedFrom.mock.calls.length).toBeGreaterThan(oncekiCagri);
  });
});

// Y4-8 (F5) — "Yeni" menüsündeki "Mazeret Kaydı Ekle" eylemi `/attendance/excuses?ekle=1` adresine gider:
// ekran pencereyi açık başlatır ve parametreyi adresten `replace` ile siler (Takvim / Personel kalıbı).
describe('AttendanceExcusesPage — ?ekle=1 derin bağlantısı', () => {
  it('?ekle=1 pencereyi açık başlatır ve parametreyi adresten siler', async () => {
    listeTaklidi(Promise.resolve({ data: [mazeretSatiri()], error: null }));
    const router = renderPage('/attendance/excuses?ekle=1');
    expect(await screen.findByRole('dialog')).toHaveTextContent(M.form.baslik);
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(router.state.location.pathname).toBe('/attendance/excuses');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('parametresiz açılışta pencere kapalı başlar', async () => {
    listeTaklidi(Promise.resolve({ data: [mazeretSatiri()], error: null }));
    renderPage();
    expect(await screen.findByText('Elif Demir')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('AttendanceExcusesPage — liste ve süzgeç', () => {
  it('neden ve durum etiket eşlemesiyle görünür (veritabanı değeri değil)', async () => {
    listeTaklidi(Promise.resolve({ data: [mazeretSatiri({ reason_type: 'aile', status: 'approved' })], error: null }));
    renderPage();
    const satir = await screen.findByTestId('mazeret-kaydi-satiri');
    expect(within(satir).getByText('Aile Nedeni')).toBeInTheDocument();
    expect(within(satir).getByText(ABSENCE_METIN.durum.approved)).toBeInTheDocument();
    expect(within(satir).getByText('10.11.2026 – 11.11.2026')).toBeInTheDocument();
    expect(within(satir).queryByText('aile')).not.toBeInTheDocument();
    expect(within(satir).queryByText('approved')).not.toBeInTheDocument();
  });

  it('durum süzgeci yalnız seçilen durumdaki kayıtları bırakır', async () => {
    const user = userEvent.setup();
    listeTaklidi(
      Promise.resolve({
        data: [
          mazeretSatiri({ id: 'm1', status: 'approved' }),
          mazeretSatiri({
            id: 'm2',
            child_id: 'cccccccc-0000-4000-8000-000000000002',
            status: 'rejected',
            children: { first_name: 'Can', last_name: 'Ak' },
          }),
          mazeretSatiri({
            id: 'm3',
            child_id: 'cccccccc-0000-4000-8000-000000000003',
            status: 'pending',
            children: { first_name: 'Deniz', last_name: 'Kaya' },
          }),
        ],
        error: null,
      }),
    );
    renderPage();
    expect(await screen.findAllByTestId('mazeret-kaydi-satiri')).toHaveLength(3);

    await user.click(screen.getByRole('combobox', { name: M.suzgec.durumEtiketi }));
    await user.click(await screen.findByRole('option', { name: ABSENCE_METIN.durum.rejected }));

    await waitFor(() => expect(screen.getAllByTestId('mazeret-kaydi-satiri')).toHaveLength(1));
    expect(screen.getByText('Can Ak')).toBeInTheDocument();
    expect(screen.queryByText('Elif Demir')).not.toBeInTheDocument();
    expect(screen.queryByText('Deniz Kaya')).not.toBeInTheDocument();
  });
});

describe('AttendanceExcusesPage — Mazeret Kaydı Ekle', () => {
  async function yeniPencere(user: ReturnType<typeof userEvent.setup>) {
    listeTaklidi(Promise.resolve({ data: [], error: null }));
    renderPage();
    await screen.findByText(M.bos.baslik);
    const ekleDugmeleri = screen.getAllByRole('button', { name: M.sayfa.ekle });
    await user.click(ekleDugmeleri[0]);
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('radio', { name: /Elif Demir/ }));
    return dialog;
  }

  it('kaydet create_absence_notice\'i belge yolu olmadan çağırır (tarih varsayılanı bugün)', async () => {
    const user = userEvent.setup();
    const dialog = await yeniPencere(user);
    await user.click(within(dialog).getByRole('radio', { name: 'Seyahat' }));
    await user.click(within(dialog).getByRole('button', { name: M.form.kaydet }));

    await waitFor(() => expect(mockedRpc).toHaveBeenCalledTimes(1));
    expect(mockedRpc).toHaveBeenCalledWith('create_absence_notice', {
      p_org: 'org-1',
      p_child: CHILD_ID,
      p_from: BUGUN,
      p_to: BUGUN,
      p_reason: 'seyahat',
      p_description: '',
    });
    expect(await screen.findByText(M.basari.kaydedildi)).toBeInTheDocument();
  });

  it('çocuk seçilmeden kaydet gönderilmez', async () => {
    const user = userEvent.setup();
    listeTaklidi(Promise.resolve({ data: [], error: null }));
    renderPage();
    await screen.findByText(M.bos.baslik);
    await user.click(screen.getAllByRole('button', { name: M.sayfa.ekle })[0]);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('radio', { name: /Elif Demir/ });
    await user.click(within(dialog).getByRole('button', { name: M.form.kaydet }));
    expect(await within(dialog).findByText(M.form.cocukSecin)).toBeInTheDocument();
    expect(mockedRpc).not.toHaveBeenCalled();
  });

  it('sube_atanmadi kartın cümlesiyle gösterilir, pencere açık kalır', async () => {
    const user = userEvent.setup();
    mockedRpc.mockResolvedValue({
      data: null,
      error: { message: 'sube_atanmadi' },
    } as unknown as Awaited<ReturnType<typeof supabase.rpc>>);
    const dialog = await yeniPencere(user);
    await user.click(within(dialog).getByRole('button', { name: M.form.kaydet }));

    expect(
      await screen.findByText('Bu çocuk henüz bir sınıfa atanmadığı için mazeret kaydı açılamıyor.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
