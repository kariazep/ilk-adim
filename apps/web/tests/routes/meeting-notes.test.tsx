// apps/web/tests/routes/meeting-notes.test.tsx
// Y4-2 — /meeting-notes (Görüşme Notları): dört durum, `?yeni=1` ve `?takip=bekleyen` derin
// bağlantıları, kaydet / sil RPC çağrıları (kart "Paketler arası arayüz" anahtarlarıyla) ve
// geçersiz girdinin gönderilmemesi. Supabase istemcisi taklit edilir (liste `from`, yazma `rpc`);
// çocuk araması children/api.ts `fetchChildrenPage` taklidiyle gelir.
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
import { GORUSME_METIN } from '../../src/features/meeting-notes/messages';
import { UI_METIN } from '../../src/components/ui/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import MeetingNotesPage from '../../src/routes/meeting-notes';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);
const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchChildrenPage = vi.mocked(fetchChildrenPage);

const CHILD_ID = 'cccccccc-0000-4000-8000-000000000001';
const BUGUN = istanbulBugun().toISOString().slice(0, 10);

function orgValue(role: Membership['role']): OrganizationContextValue {
  const m: Membership = { organizationId: 'org-1', role, organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null } };
  return { status: 'ready', memberships: [m], organization: m, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

interface NotSatiri {
  id: string;
  child_id: string;
  meeting_date: string;
  channel: string;
  summary: string;
  follow_up_date: string | null;
  follow_up_done_at: string | null;
  created_at: string;
  children: { first_name: string; last_name: string };
}

function notSatiri(over: Partial<NotSatiri> = {}): NotSatiri {
  return {
    id: 'n1',
    child_id: CHILD_ID,
    meeting_date: '2026-11-10',
    channel: 'telefon',
    summary: 'Beslenme düzeni konuşuldu.',
    follow_up_date: null,
    follow_up_done_at: null,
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

function renderPage(yol = '/meeting-notes') {
  const router = createMemoryRouter([{ path: '/meeting-notes', element: <MeetingNotesPage /> }], {
    initialEntries: [yol],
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
  mockedRpc.mockResolvedValue({ data: 'n-yeni', error: null } as unknown as Awaited<ReturnType<typeof supabase.rpc>>);
});

describe('MeetingNotesPage — durumlar', () => {
  it('yüklenirken iskelet gösterir', () => {
    listeTaklidi(new Promise(() => {}));
    renderPage();
    expect(screen.getByTestId('gorusme-notlari-iskelet')).toBeInTheDocument();
  });

  it('boş listede eylemli boş durum gösterir; eylem ekleme penceresini açar', async () => {
    const user = userEvent.setup();
    listeTaklidi(Promise.resolve({ data: [], error: null }));
    renderPage();
    expect(await screen.findByText(GORUSME_METIN.bos.baslik)).toBeInTheDocument();
    const ekleDugmeleri = screen.getAllByRole('button', { name: GORUSME_METIN.sayfa.ekle });
    await user.click(ekleDugmeleri[ekleDugmeleri.length - 1]);
    expect(await screen.findByRole('dialog')).toHaveTextContent(GORUSME_METIN.form.yeniBaslik);
  });

  it('hata durumunda "Tekrar dene" gösterir ve yeniden okur', async () => {
    const user = userEvent.setup();
    listeTaklidi(Promise.resolve({ data: null, error: { message: 'boom' } }));
    renderPage();
    // createQueryClient retry: 1 — ikinci deneme bitene dek hata durumu görünmez.
    expect(await screen.findByText(GORUSME_METIN.hata.baslik, {}, { timeout: 3000 })).toBeInTheDocument();
    const oncekiCagri = mockedFrom.mock.calls.length;
    listeTaklidi(Promise.resolve({ data: [notSatiri()], error: null }));
    await user.click(screen.getByRole('button', { name: UI_METIN.hata.tekrarDene }));
    expect(await screen.findByText('Elif Demir')).toBeInTheDocument();
    expect(mockedFrom.mock.calls.length).toBeGreaterThan(oncekiCagri);
  });

  it('dolu listede kanal etiket eşlemesiyle görünür (veritabanı değeri değil)', async () => {
    listeTaklidi(Promise.resolve({ data: [notSatiri({ channel: 'yuz_yuze' })], error: null }));
    renderPage();
    const satir = await screen.findByTestId('gorusme-notu-satiri');
    expect(within(satir).getByText('Yüz yüze')).toBeInTheDocument();
    expect(within(satir).queryByText('yuz_yuze')).not.toBeInTheDocument();
  });
});

describe('MeetingNotesPage — derin bağlantılar', () => {
  it('?yeni=1 ekleme penceresini açık başlatır ve parametreyi siler', async () => {
    listeTaklidi(Promise.resolve({ data: [], error: null }));
    const router = renderPage('/meeting-notes?yeni=1');
    expect(await screen.findByRole('dialog')).toHaveTextContent(GORUSME_METIN.form.yeniBaslik);
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('?takip=bekleyen "Takip bekleyenler" süzgecini açık başlatır', async () => {
    listeTaklidi(
      Promise.resolve({
        data: [
          notSatiri({ id: 'n1', follow_up_date: '2000-01-01', children: { first_name: 'Elif', last_name: 'Demir' } }),
          notSatiri({ id: 'n2', child_id: 'cccccccc-0000-4000-8000-000000000002', children: { first_name: 'Can', last_name: 'Ak' } }),
        ],
        error: null,
      }),
    );
    renderPage('/meeting-notes?takip=bekleyen');
    const cip = await screen.findByRole('button', { name: GORUSME_METIN.suzgec.takipBekleyenler });
    await waitFor(() => expect(cip).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.getAllByTestId('gorusme-notu-satiri')).toHaveLength(1);
    expect(screen.getByText('Elif Demir')).toBeInTheDocument();
    expect(screen.queryByText('Can Ak')).not.toBeInTheDocument();
  });

  it('parametresiz açılışta süzgeç kapalıdır ve tüm notlar görünür', async () => {
    listeTaklidi(
      Promise.resolve({
        data: [
          notSatiri({ id: 'n1', follow_up_date: '2000-01-01' }),
          notSatiri({ id: 'n2', child_id: 'cccccccc-0000-4000-8000-000000000002', children: { first_name: 'Can', last_name: 'Ak' } }),
        ],
        error: null,
      }),
    );
    renderPage();
    expect(await screen.findAllByTestId('gorusme-notu-satiri')).toHaveLength(2);
    expect(screen.getByRole('button', { name: GORUSME_METIN.suzgec.takipBekleyenler })).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('MeetingNotesPage — kaydet ve sil', () => {
  async function yeniPencere(user: ReturnType<typeof userEvent.setup>) {
    listeTaklidi(Promise.resolve({ data: [], error: null }));
    renderPage('/meeting-notes?yeni=1');
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('radio', { name: /Elif Demir/ }));
    return dialog;
  }

  it('kaydet save_guardian_meeting_note\'u kart anahtarlarıyla çağırır (tarih varsayılanı bugün)', async () => {
    const user = userEvent.setup();
    const dialog = await yeniPencere(user);
    await user.click(within(dialog).getByRole('radio', { name: 'WhatsApp' }));
    await user.type(within(dialog).getByLabelText(new RegExp(GORUSME_METIN.form.ozet)), 'Uyku düzeni konuşuldu.');
    await user.click(within(dialog).getByRole('button', { name: GORUSME_METIN.form.kaydet }));

    await waitFor(() => expect(mockedRpc).toHaveBeenCalledTimes(1));
    expect(mockedRpc).toHaveBeenCalledWith('save_guardian_meeting_note', {
      p_org: 'org-1',
      p: {
        child_id: CHILD_ID,
        meeting_date: BUGUN,
        channel: 'whatsapp',
        summary: 'Uyku düzeni konuşuldu.',
        follow_up_date: null,
        follow_up_done: false,
      },
    });
  });

  it('boş özetle kaydet gönderilmez', async () => {
    const user = userEvent.setup();
    const dialog = await yeniPencere(user);
    await user.click(within(dialog).getByRole('button', { name: GORUSME_METIN.form.kaydet }));
    expect(await within(dialog).findByText('Görüşmenin özetini yazın')).toBeInTheDocument();
    expect(mockedRpc).not.toHaveBeenCalled();
  });

  it('2 001 karakterlik özetle kaydet gönderilmez', async () => {
    const user = userEvent.setup();
    const dialog = await yeniPencere(user);
    await user.click(within(dialog).getByLabelText(new RegExp(GORUSME_METIN.form.ozet)));
    await user.paste('a'.repeat(2001));
    await user.click(within(dialog).getByRole('button', { name: GORUSME_METIN.form.kaydet }));
    expect(await within(dialog).findByText('Özet en fazla 2000 karakter olabilir')).toBeInTheDocument();
    expect(mockedRpc).not.toHaveBeenCalled();
  });

  it('"Takip tamamlandı" aynı notu follow_up_done: true ile kaydeder', async () => {
    const user = userEvent.setup();
    listeTaklidi(Promise.resolve({ data: [notSatiri({ follow_up_date: '2000-01-01' })], error: null }));
    renderPage();
    const satir = await screen.findByTestId('gorusme-notu-satiri');
    await user.click(within(satir).getByRole('button', { name: UI_METIN.satirMenusu.aria('Elif Demir') }));
    await user.click(await screen.findByRole('menuitem', { name: GORUSME_METIN.tablo.takipTamamla }));
    await waitFor(() => expect(mockedRpc).toHaveBeenCalledTimes(1));
    expect(mockedRpc).toHaveBeenCalledWith(
      'save_guardian_meeting_note',
      expect.objectContaining({ p_org: 'org-1', p: expect.objectContaining({ id: 'n1', follow_up_done: true }) }),
    );
  });

  it('sil yalnız onaydan sonra delete_guardian_meeting_note\'u çağırır', async () => {
    const user = userEvent.setup();
    listeTaklidi(Promise.resolve({ data: [notSatiri()], error: null }));
    renderPage();
    const satir = await screen.findByTestId('gorusme-notu-satiri');
    await user.click(within(satir).getByRole('button', { name: UI_METIN.satirMenusu.aria('Elif Demir') }));
    await user.click(await screen.findByRole('menuitem', { name: GORUSME_METIN.tablo.sil }));

    const onay = await screen.findByRole('dialog');
    expect(onay).toHaveTextContent(GORUSME_METIN.silOnay.baslik);
    expect(mockedRpc).not.toHaveBeenCalled();

    await user.click(within(onay).getByRole('button', { name: GORUSME_METIN.silOnay.onayla }));
    await waitFor(() =>
      expect(mockedRpc).toHaveBeenCalledWith('delete_guardian_meeting_note', { p_org: 'org-1', p_id: 'n1' }),
    );
  });
});
