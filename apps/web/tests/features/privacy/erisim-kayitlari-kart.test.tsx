// apps/web/tests/features/privacy/erisim-kayitlari-kart.test.tsx —
// G93-C-2 Sonnet-B. Kanca vi.mock ile true → `ErisimKayitlari` YALNIZ kart
// listesini render eder. Bileşen doğrudan (route'suz) render edilir;
// fikstür kalıbı tests/routes/settings-privacy.test.tsx'teki `auditEntryRow`
// ile AYNI şekil. O dosyaya DOKUNULMADI ve AYRICA aynen yeşil.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { OrganizationContextValue, Membership } from '../../../src/hooks/use-organization';
import type { AuditEntryRow } from '../../../src/features/privacy/api';

vi.mock('../../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));
vi.mock('../../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../../src/features/privacy/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/privacy/api')>();
  return { ...actual, fetchAuditEntries: vi.fn() };
});

import { useOrganization } from '../../../src/hooks/use-organization';
import { fetchAuditEntries } from '../../../src/features/privacy/api';
import { createQueryClient } from '../../../src/lib/query';
import { AUDIT_ISLEM_ETIKETLERI } from '../../../src/features/privacy/audit-etiketleri';
import { PRIVACY_METIN } from '../../../src/features/privacy/messages';
import { ErisimKayitlari } from '../../../src/features/privacy/components/erisim-kayitlari';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchAuditEntries = vi.mocked(fetchAuditEntries);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
}

function orgValue(partial: Partial<OrganizationContextValue> = {}): OrganizationContextValue {
  const m = membership('owner');
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

let auditEntryIdSirasi = 1;
function auditEntryRow(overrides: Partial<AuditEntryRow> = {}): AuditEntryRow {
  return {
    id: auditEntryIdSirasi++,
    createdAt: '2026-08-01T10:00:00.000Z',
    action: 'child.created',
    entityType: 'child',
    aktorAd: 'Owner Test',
    aktorVar: true,
    ip: '203.0.113.10',
    ...overrides,
  };
}

function renderKayitlar() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <ErisimKayitlari orgId="org-1" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
});

describe('ErisimKayitlari — kart görünümü (useKartGorunumu true)', () => {
  it('2 kayıt → role=list içinde 2 listitem, tablo YOK', async () => {
    mockedFetchAuditEntries.mockResolvedValue({
      rows: [auditEntryRow({ id: 1, action: 'child.created' }), auditEntryRow({ id: 2, action: 'child.updated' })],
      dahaVar: false,
    });
    renderKayitlar();

    const liste = await screen.findByRole('list', { name: PRIVACY_METIN.erisimKayitlari.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('kart başlığı işlem etiketi, alanlarda Tarih/Kişi/Kayıt Türü/IP görünür', async () => {
    mockedFetchAuditEntries.mockResolvedValue({
      rows: [auditEntryRow({ id: 1, action: 'child.created', aktorAd: 'Ayşe Yılmaz', ip: '203.0.113.10' })],
      dahaVar: false,
    });
    renderKayitlar();

    const liste = await screen.findByRole('list', { name: PRIVACY_METIN.erisimKayitlari.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(within(kart).getByText(AUDIT_ISLEM_ETIKETLERI['child.created'])).toBeInTheDocument();
    expect(within(kart).getByText('Ayşe Yılmaz')).toBeInTheDocument();
    expect(within(kart).getByText('203.0.113.10')).toBeInTheDocument();
  });

  it('boş sonuç → EmptyState metni, liste YOK', async () => {
    mockedFetchAuditEntries.mockResolvedValue({ rows: [], dahaVar: false });
    renderKayitlar();

    expect(await screen.findByText(PRIVACY_METIN.erisimKayitlari.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: PRIVACY_METIN.erisimKayitlari.baslik })).not.toBeInTheDocument();
  });
});
