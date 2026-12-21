// apps/web/tests/features/documents/evrak-matrisi-kart.test.tsx — G93-C-2.
// Kanca vi.mock ile true → /documents YALNIZ kart listesini render eder.
// Fikstür/mock kalıbı tests/routes/documents.test.tsx'ten AYNEN kopyalandı
// (küçültülmüş belge kümesiyle); o dosyaya DOKUNULMADI ve AYRICA aynen
// yeşil kalır (evrak-matrisi.tsx masaüstü dalı DEĞİŞMEDİ).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../../src/hooks/use-organization';
import type { LocationContextValue } from '../../../src/hooks/use-locations';
import type { DocumentMatrixRow, DocumentBelgeHucresi, DocumentComplianceOzet } from '../../../src/features/documents/api';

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

vi.mock('../../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }));
vi.mock('../../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/documents/api')>();
  return {
    ...actual,
    fetchDocumentMatrix: vi.fn(),
    setChildDocument: vi.fn(),
    uploadChildDocumentFile: vi.fn(),
    signDocumentView: vi.fn(),
  };
});
vi.mock('../../../src/features/communication/api', () => ({ logCommunication: vi.fn() }));
vi.mock('../../../src/features/registration-forms/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/registration-forms/api')>();
  return { ...actual, fetchRegistrationFormData: vi.fn() };
});

import { useOrganization } from '../../../src/hooks/use-organization';
import { useLocations } from '../../../src/hooks/use-locations';
import { fetchDocumentMatrix, setChildDocument } from '../../../src/features/documents/api';
import { DOCUMENTS_METIN } from '../../../src/features/documents/messages';
import { createQueryClient } from '../../../src/lib/query';
import { Toaster } from '../../../src/components/ui/toast';
import DocumentsPage from '../../../src/routes/documents';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchDocumentMatrix = vi.mocked(fetchDocumentMatrix);
const mockedSetChildDocument = vi.mocked(setChildDocument);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null },
  };
}

function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const m = membership(role);
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  };
}

// Küçültülmüş belge kümesi (2 zorunlu belge) — documents.test.tsx'in TAM 9
// slug'lık `docsFixture`ından FARKLI, kart testinin ihtiyacı için yeter.
function belgeFixture(overrides: Partial<DocumentBelgeHucresi> = {}): DocumentBelgeHucresi {
  return {
    docType: 'anne-foto',
    etiket: 'Anne Fotoğrafı',
    kisaEtiket: 'Anne Foto',
    aciklama: null,
    zorunluluk: 'zorunlu',
    yenileme: 'tek_seferlik',
    dosyaIzinli: true,
    sira: 0,
    gerekli: true,
    durum: 'bekleniyor',
    eksik: true,
    geciken: false,
    yenilenmeli: false,
    sonTarih: '2026-01-01',
    teslimTarihi: null,
    notMetni: null,
    dosyaVar: false,
    ...overrides,
  };
}

function satir(overrides: Partial<DocumentMatrixRow> = {}): DocumentMatrixRow {
  const belgeler = overrides.belgeler ?? [
    belgeFixture(),
    belgeFixture({ docType: 'baba-foto', kisaEtiket: 'Baba Foto', sira: 1, durum: 'teslim_edildi', eksik: false }),
  ];
  const eksikSayisi = belgeler.filter((b) => b.eksik).length;
  return {
    childId: 'child-1',
    ad: 'Ada',
    soyad: 'Yılmaz',
    classId: 'class-1',
    sinif: 'Kelebekler',
    sinifRenk: null,
    specialEducation: false,
    gerekliSayisi: belgeler.length,
    tamamSayisi: belgeler.length - eksikSayisi,
    eksikSayisi,
    gecikenSayisi: 0,
    belgeler,
    guardianName: 'Ayşe Yılmaz',
    guardianPhone: '5551234567',
    ...overrides,
  };
}

function ozetten(rows: DocumentMatrixRow[]): DocumentComplianceOzet {
  const toplam = rows.length;
  const eksiksiz = rows.filter((r) => r.eksikSayisi === 0).length;
  return { toplam, eksiksiz, eksik: toplam - eksiksiz, geciken: 0, oran: toplam === 0 ? 1 : eksiksiz / toplam };
}

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter([{ path: '/documents', element: <DocumentsPage /> }], {
    initialEntries: ['/documents'],
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
  return {
    status: 'ready',
    locations: [
      {
        id: 'loc-1',
        organizationId: 'org-1',
        name: 'Merkez',
        code: null,
        city: null,
        district: null,
        address: null,
        phone: null,
        email: null,
        capacity: null,
        isActive: true,
      },
    ],
    activeLocationId: 'loc-1',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: [], ozet: ozetten([]) });
});

describe('EvrakMatrisi — kart görünümü (useKartGorunumu true)', () => {
  it('2 öğrenci → role=list içinde 2 listitem; table ve evrak-matrisi-kaydirma YOK', async () => {
    const rows = [satir(), satir({ childId: 'child-2', ad: 'Bora', soyad: 'Demir' })];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage();

    const liste = await screen.findByRole('list', { name: DOCUMENTS_METIN.tablo.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(kartlar).toHaveLength(2);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByTestId('evrak-matrisi-kaydirma')).toBeNull();
  });

  it('her kartta gerekli belge sayısı kadar çip (döngü düğmesi) render edilir; çipe tıklama setChildDocument çağırır', async () => {
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    mockedSetChildDocument.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByRole('list', { name: DOCUMENTS_METIN.tablo.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];

    const beklemedeAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ada Yılmaz', 'Anne Foto', DOCUMENTS_METIN.durumEtiketi.bekleniyor);
    const teslimliAd = DOCUMENTS_METIN.tablo.hucreEtiket('Ada Yılmaz', 'Baba Foto', DOCUMENTS_METIN.durumEtiketi.teslim_edildi);
    const toggle = within(kart).getByRole('button', { name: beklemedeAd });
    expect(within(kart).getByRole('button', { name: teslimliAd })).toBeInTheDocument();
    // Çip kısa etiketi görünür metin olarak render edilir.
    expect(within(kart).getByText('Anne Foto')).toBeInTheDocument();
    expect(within(kart).getByText('Baba Foto')).toBeInTheDocument();

    await user.click(toggle);
    expect(mockedSetChildDocument).toHaveBeenCalledWith('org-1', 'child-1', { docType: 'anne-foto', durum: 'teslim_edildi' });
  });

  it('eksikli satır kartında "Tebliğ Hazırla" düğmesi görünür; eksiksiz satırda "Eksiksiz Klasör" rozeti görünür', async () => {
    const eksikRow = satir({ childId: 'child-1', ad: 'Ada' });
    const tamamRow = satir({
      childId: 'child-2',
      ad: 'Bora',
      soyad: 'Demir',
      belgeler: [belgeFixture({ durum: 'teslim_edildi', eksik: false }), belgeFixture({ docType: 'baba-foto', kisaEtiket: 'Baba Foto', sira: 1, durum: 'teslim_edildi', eksik: false })],
    });
    const rows = [eksikRow, tamamRow];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    renderPage();

    const liste = await screen.findByRole('list', { name: DOCUMENTS_METIN.tablo.baslik });
    const kartlar = within(liste).getAllByRole('listitem');
    expect(
      within(kartlar[0]).getByRole('button', { name: new RegExp(DOCUMENTS_METIN.tablo.tebligHazirla) }),
    ).toBeInTheDocument();
    expect(within(kartlar[1]).getByText(DOCUMENTS_METIN.tablo.eksiksizRozet)).toBeInTheDocument();
  });

  it('genişlet düğmesi → EvrakSatirDetay görünür (yükleme paneli başlığı)', async () => {
    const rows = [satir()];
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetten(rows) });
    const user = userEvent.setup();
    renderPage();

    const liste = await screen.findByRole('list', { name: DOCUMENTS_METIN.tablo.baslik });
    const kart = within(liste).getAllByRole('listitem')[0];
    expect(within(kart).queryByText(DOCUMENTS_METIN.tablo.yuklemePaneliBasligi('Ada Yılmaz'))).toBeNull();

    await user.click(within(kart).getByRole('button', { name: DOCUMENTS_METIN.tablo.genisletAc('Ada Yılmaz') }));

    expect(within(kart).getByText(DOCUMENTS_METIN.tablo.yuklemePaneliBasligi('Ada Yılmaz'))).toBeInTheDocument();
  });

  it('boş liste → EmptyState metni, liste YOK', async () => {
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: [], ozet: ozetten([]) });
    renderPage();

    expect(await screen.findByText(DOCUMENTS_METIN.bos.baslik)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: DOCUMENTS_METIN.tablo.baslik })).toBeNull();
  });
});
