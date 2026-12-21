import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { SessionContextValue } from '../../src/hooks/use-session';

// Hook yalnız `organization_members` tablosunu okur ve hiçbir RPC çağırmaz;
// `rpc` mock'u ve çağrı SAYACI bunun kanıtıdır (üyeliksiz kullanıcı dahil).
vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn(), rpc: vi.fn() },
}));
vi.mock('../../src/hooks/use-session', () => ({
  useSession: vi.fn(),
}));
// G58 C3 — çok-okullu askı kayması bildirimi `toast.info` üzerinden çalışır;
// gerçek sonner çağrısını izole etmek için mock'lanır.
vi.mock('../../src/components/ui/toast', () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import { useSession } from '../../src/hooks/use-session';
import { createQueryClient } from '../../src/lib/query';
import { OrganizationProvider, useOrganization } from '../../src/hooks/use-organization';
import { toast } from '../../src/components/ui/toast';
import { LAYOUT_METIN } from '../../src/components/layout/messages';

const mockedUseSession = vi.mocked(useSession);
const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);

const ROWS = [
  { organization_id: 'org-1', role: 'owner', organizations: { id: 'org-1', name: 'Okul Bir', logo_url: null } },
  { organization_id: 'org-2', role: 'admin', organizations: { id: 'org-2', name: 'Okul İki', logo_url: null } },
];

// G58 C3 — ikinci (isteğe bağlı) parametre verilirse ilk çağrı `result`,
// SONRAKİ her çağrı `ikinciYanit` döner (refetch senaryosu); mevcut tek-
// parametreli çağrılar (`mockResolvedValue`) davranışını AYNEN korur.
function mockMembershipQuery(result: { data: unknown; error: unknown }, ikinciYanit?: { data: unknown; error: unknown }) {
  const eqStatus = ikinciYanit
    ? vi.fn().mockResolvedValueOnce(result).mockResolvedValue(ikinciYanit)
    : vi.fn().mockResolvedValue(result);
  const eqUser = vi.fn(() => ({ eq: eqStatus }));
  const select = vi.fn(() => ({ eq: eqUser }));
  mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);
  return { select, eqUser, eqStatus };
}

function authenticated(userId = 'u1'): SessionContextValue {
  return { status: 'authenticated', session: { user: { id: userId } } as SessionContextValue['session'] };
}

function Probe() {
  const { status, organization, memberships, setActiveOrganization, refetch } = useOrganization();
  return (
    <div>
      <p>durum: {status}</p>
      <p>aktif: {organization ? `${organization.organization.name} (${organization.role})` : 'yok'}</p>
      <p>üyelik: {memberships.length}</p>
      <button onClick={() => setActiveOrganization('org-2')}>org-2 seç</button>
      {/* G58 C3 — üyelik listesini yeniden çekmek için (askı kayması testleri). */}
      <button onClick={() => refetch()}>yenile</button>
    </div>
  );
}

function renderProbe() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <OrganizationProvider>
        <Probe />
      </OrganizationProvider>
    </QueryClientProvider>,
  );
}

describe('useOrganization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('anonim oturumda sorgu atmadan ready + boş liste', () => {
    mockedUseSession.mockReturnValue({ status: 'anonymous', session: null });
    renderProbe();
    expect(screen.getByText('durum: ready')).toBeInTheDocument();
    expect(screen.getByText('üyelik: 0')).toBeInTheDocument();
    expect(mockedFrom).not.toHaveBeenCalled();
  });

  it('üyelikler yüklenir; ilk üyelik aktif olur', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    const q = mockMembershipQuery({ data: ROWS, error: null });
    renderProbe();
    await waitFor(() => expect(screen.getByText('durum: ready')).toBeInTheDocument());
    expect(screen.getByText('aktif: Okul Bir (owner)')).toBeInTheDocument();
    // RLS'e ek istemci filtresi: kendi satırları + aktif üyelik
    expect(q.eqUser).toHaveBeenCalledWith('user_id', 'u1');
    expect(q.eqStatus).toHaveBeenCalledWith('status', 'active');
  });

  it('setActiveOrganization localStorage yazar ve rolü değiştirir', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: ROWS, error: null });
    renderProbe();
    await waitFor(() => expect(screen.getByText('aktif: Okul Bir (owner)')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'org-2 seç' }));
    expect(screen.getByText('aktif: Okul İki (admin)')).toBeInTheDocument();
    expect(window.localStorage.getItem('anaokulu.aktif-org-id')).toBe('org-2');
  });

  it('localStorage kayıtlı ama artık üye olunmayan org yok sayılır', async () => {
    window.localStorage.setItem('anaokulu.aktif-org-id', 'org-silinmis');
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: ROWS, error: null });
    renderProbe();
    await waitFor(() => expect(screen.getByText('aktif: Okul Bir (owner)')).toBeInTheDocument());
  });

  it('sorgu hatası status=error üretir', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: null, error: { message: 'boom' } });
    renderProbe();
    // retry:1 → ilk hatadan sonra ~1000ms bekleyip ikinci denemeye geçer (bkz.
    // @tanstack/query-core defaultRetryDelay); testing-library'nin varsayılan
    // waitFor zaman aşımı (1000ms) bu gecikmeyle yarışıp kaybediyor — süreyi
    // genişlet (davranış aynı, yalnız test sabrı artıyor).
    await waitFor(() => expect(screen.getByText('durum: error')).toBeInTheDocument(), {
      timeout: 2000,
    });
  });
});

// ═══════════════ Üyeliksiz kullanıcı ═══════════════
// Destek oturumu sanal üyeliği söküldü (Y3-2b): hook yalnız üyelik sorgusuna bakar;
// üyeliksiz kullanıcıda status üyelik sorgusu çözülünce `ready` + boş liste olur
// (RequireOrg "Okul kaydı bulunamadı" ekranını çizer) ve hiçbir RPC çağrılmaz.
describe('useOrganization — üyeliksiz kullanıcı', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('üyeliksiz kullanıcı: ready + boş liste; hiçbir RPC çağrılmaz', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: [], error: null });
    renderProbe();
    await waitFor(() => expect(screen.getByText('durum: ready')).toBeInTheDocument());
    expect(screen.getByText('üyelik: 0')).toBeInTheDocument();
    expect(screen.getByText('aktif: yok')).toBeInTheDocument();
    expect(mockedRpc).not.toHaveBeenCalled();
  });
});

// ═══════ G58 C3 — çok-okullu kullanıcıda askı kayması bildirimi (D4a) ═══════
// Aktif okul üyelik listesinden DÜŞERSE (askı/rol kaldırma sonrası bir
// refetch) sessizce kaymak yerine: bayat localStorage anahtarı temizlenir,
// ilk okula geçilir, tek seferlik `toast.info`. Kullanıcının KENDİ okul
// değişimi (setActiveOrganization) bu bildirimi ÜRETMEZ.
describe('useOrganization — çok-okullu askı kayması bildirimi (G58 C3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('aktif okul üyelik listesinden düşünce ilk okula geçilir, localStorage temizlenir, tek seferlik toast', async () => {
    window.localStorage.setItem('anaokulu.aktif-org-id', 'org-2');
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: ROWS, error: null }, { data: [ROWS[0]], error: null });
    renderProbe();
    await waitFor(() => expect(screen.getByText('aktif: Okul İki (admin)')).toBeInTheDocument());
    expect(toast.info).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'yenile' }));

    await waitFor(() => expect(screen.getByText('aktif: Okul Bir (owner)')).toBeInTheDocument());
    expect(window.localStorage.getItem('anaokulu.aktif-org-id')).toBeNull();
    expect(toast.info).toHaveBeenCalledTimes(1);
    expect(toast.info).toHaveBeenCalledWith(LAYOUT_METIN.okulDegisti('Okul İki', 'Okul Bir'));
  });

  it('kullanıcının kendi setActiveOrganization çağrısı toast ÜRETMEZ', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: ROWS, error: null });
    renderProbe();
    await waitFor(() => expect(screen.getByText('aktif: Okul Bir (owner)')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: 'org-2 seç' }));

    await waitFor(() => expect(screen.getByText('aktif: Okul İki (admin)')).toBeInTheDocument());
    expect(toast.info).not.toHaveBeenCalled();
  });
});
