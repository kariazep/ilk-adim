// apps/web/tests/routes/children-detail.test.tsx
// /children/:childId (Görev 8) — genel/veliler/notlar sekmeleri + foto
// bölümü (photo-section.tsx yeniden kullanımı) + sil. Üç durum (§10.3):
// yükleniyor (iskelet) / hata (+ Tekrar dene) / içerik. api katmanı classes-detail.test.tsx /
// children-form.test.tsx kalıbıyla (importOriginal) kısmen mock'lanır:
// fetchChildDetail/deleteChild sahtelenir; setChildPhoto/getChildPhotoUrl da
// mock'lanır çünkü PhotoSection (AYNEN yeniden monte edilir, G7 kararı)
// KENDİ mutasyonlarını içeride kurar — mock'lanmazsa gerçek supabase
// istemcisi devreye girerdi (children-form.test.tsx'teki AYNI gerekçe).
// childrenKeys/childAge/mapChildError GERÇEK kalır.
//
// Aşama 10 Görev 8 — "Günlük Raporlar" sekmesi features/reports/api'nin
// fetchChildReportList'ini tüketir; "Devam" sekmesinin (Görev 7 A9) AYNI
// kısmi-mock kalıbı (importOriginal, reportKeys/REPORTS_METIN GERÇEK kalır).
//
// Aşama 11 Görev 10 — "Aidat" sekmesi features/fees/api'nin fetchChildFees'ini
// (aidat verisi) tüketir; AYNI importOriginal kısmi-mock kalıbı (feeKeys/
// invoiceKalan/FEES_METIN GERÇEK kalır). Aidat sekmesi HER testte görünür;
// yalnız aidat-odaklı testler fetchChildFees/fetchFeeAdjustments'ı AÇIKÇA
// `mockResolvedValue` ile kurar.
//
// Tabs klavye/tıklama — tests/ui/group2.test.tsx kalıbı: jsdom'da Radix
// Tabs'ın roving-focus'u user.keyboard() yerine fireEvent.keyDown ile
// doğrulanıyor (gerçek odak + seçim davranışı).
//
// Yaş (childAge/formatYas) sistem tarihine bağlı — children-form.test.tsx
// İLE AYNI sabit tarih (`vi.setSystemTime`, fake timers AÇILMADAN): 15
// Temmuz 2026. Doğum tarihi 2020-05-10 → 2026-07-15'te TAM 6 yaş (doğum günü
// zaten geçmiş: 10 Mayıs < 15 Temmuz).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { format } from 'date-fns';
import { formatTutar } from '@shared/fees';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ChildDetail } from '../../src/features/children/api';
import type { ChildAttendanceRow } from '../../src/features/attendance/api';
import type { ChildFeeSummary, InvoiceRow } from '../../src/features/fees/api';
import type { HealthProfileRow } from '../../src/features/health/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// G20 Faz 4C — "Nakil et" diyaloğu (NakilDialog, HER ZAMAN
// mount edilir — açık/kapalı `open` prop'uyla kontrol edilir) useLocations()
// tüketiyor; useOrganization İLE AYNI basit mock kalıbı (gerçek TanStack Query
// akışı gerekmez). Varsayılan TEK kampüs (nakil hedefi/kampüs seçicisiyle
// İLGİLİ davranış BURADA test EDİLMEZ — ayrı dosya: tests/features/
// nakil-dialog.test.tsx).
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return {
    ...actual,
    fetchChildDetail: vi.fn(),
    deleteChild: vi.fn(),
    setChildPhoto: vi.fn(),
    getChildPhotoUrl: vi.fn(),
    // G22 Faz 5 — vasi mahkeme kararı belgesi widget'ı (VasiBelgeWidget,
    // bkz. "veliler sekmesi — vasi mahkeme bölümü" describe'ı) bu üçlüyü
    // ÇAĞIRIR — mock'lanmazsa gerçek supabase.functions.invoke devreye girer.
    uploadGuardianDocumentFile: vi.fn(),
    signGuardianDocumentView: vi.fn(),
    deleteGuardianDocument: vi.fn(),
  };
});
// Görev 7 (A9) — "Devam" sekmesi features/attendance/api'nin fetchChildHistory'sini
// tüketir; children-form.test.tsx'teki AYNI kısmi-mock kalıbı (importOriginal +
// yalnız gerekli export'lar sahtelenir, attendanceKeys GERÇEK kalır ki queryKey
// üretimi implementasyonla BİREBİR aynı kalsın).
vi.mock('../../src/features/attendance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/attendance/api')>();
  return {
    ...actual,
    fetchChildHistory: vi.fn(),
  };
});
vi.mock('../../src/features/reports/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/reports/api')>();
  return {
    ...actual,
    fetchChildReportList: vi.fn(),
  };
});
vi.mock('../../src/features/fees/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/fees/api')>();
  return {
    ...actual,
    fetchChildFees: vi.fn(),
    // G89-B — "Aidat" sekmesinin ÜSTÜNDEki FeeAdjustmentsKarti KENDİ
    // `fetchFeeAdjustments` sorgusunu atar (mount-gate: sekme='aidat'e
    // kadar bekler, `childFesQuery` İLE AYNI kalıp) — mock'lanmazsa GERÇEK
    // supabase istemcisi çağrılır (dosya başı yorumu AYNEN).
    fetchFeeAdjustments: vi.fn(),
  };
});
// Dalga 3 Görev 3 — "Genel" sekmesinin Sağlık kartı + "Notlar" sekmesi
// features/health/api'nin fetchHealthProfile'ını tüketir; "Devam"/"Günlük
// Raporlar" sekmelerinin AYNI kısmi-mock kalıbı (importOriginal, healthKeys
// GERÇEK kalır).
vi.mock('../../src/features/health/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/health/api')>();
  return {
    ...actual,
    fetchHealthProfile: vi.fn(),
  };
});
// G45 Faz 2 Görev 10 — "Evraklar" sekmesi (CocukEvrakKarti) + Genel
// sekmesindeki eksik-belge rozeti (complianceQuery, detail.tsx). Health'in
// AYNI kısmi-mock kalıbı: yalnız `fetchDocumentCompliance` sahtelenir,
// `documentKeys` GERÇEK kalır (queryKey üretimi implementasyonla BİREBİR
// aynı kalsın — iki tüketicinin AYNI anahtarı paylaştığını doğrulayan
// testler bu yüzden mümkün).
// G89-D — "Evraklar" sekmesinin ALTINA eklenen `UretilenBelgeler` (Sonnet-A)
// KENDİ `fetchGeneratedDocuments` sorgusunu atar + Aidat
// sekmesindeki `MakbuzDugmesi` (Sonnet-B) `generateReceiptPdf`/
// `signGeneratedDocumentView`i çağırır — health/documents'in AYNI kısmi-mock
// kalıbı, `documentKeys` GERÇEK kalır.
vi.mock('../../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/documents/api')>();
  return {
    ...actual,
    fetchDocumentCompliance: vi.fn(),
    fetchGeneratedDocuments: vi.fn(),
    generateReceiptPdf: vi.fn(),
    signGeneratedDocumentView: vi.fn(),
  };
});
// G46 Dalga D Görev D2 — "Evraklar" sekmesindeki "Formu hazırla" düğmesi
// tıklanınca rotada lazy mount edilen `KayitFormuModal`, kendi verisini
// features/registration-forms/api'nin fetchRegistrationFormData'sından
// çeker. Health/documents'in AYNI kısmi-mock kalıbı — registrationFormKeys
// GERÇEK kalır (queryKey üretimi implementasyonla BİREBİR aynı kalsın).
vi.mock('../../src/features/registration-forms/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/registration-forms/api')>();
  return {
    ...actual,
    fetchRegistrationFormData: vi.fn(),
  };
});
// Görev 18 — "Veliler" sekmesinin guardian kartlarının ALTINDAKİ "Kişiler"
// bölümü (kisiler-bolumu.tsx) features/contacts/api'nin fetchChildContacts'ını
// tüketir; "Devam"/"Günlük Raporlar"/health'in AYNI kısmi-mock kalıbı
// (importOriginal, contactKeys GERÇEK kalır) — bu dosya bölümün KENDİ
// davranışını (Ekle/Düzenle/Kaldır/Onayla/Reddet) test ETMEZ, o
// children-kisiler.test.tsx'in işi; burada yalnız GERÇEK supabase çağrısı
// denenmesin diye varsayılan-boş mock kurulur.
vi.mock('../../src/features/contacts/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/contacts/api')>();
  return {
    ...actual,
    fetchChildContacts: vi.fn(),
  };
});
// Y4-1 — "Veri paketi (KVKK)" başlık eylemi: hook'un kendi fail-closed akışı
// tests/features/data-export/use-cocuk-paketi.test.tsx'te; burada yalnız
// görünürlük kapısı ve onaydan sonra `indir` çağrısı ölçülür. Sahte hook düz
// bir fonksiyondur (vi.resetAllMocks dönüş değerini silmesin diye).
const cocukPaketiIndir = vi.hoisted(() => vi.fn());
vi.mock('../../src/features/data-export/use-cocuk-paketi', () => ({
  useCocukPaketi: () => ({ indir: cocukPaketiIndir, indiriliyor: false }),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  fetchChildDetail,
  deleteChild,
  getChildPhotoUrl,
  uploadGuardianDocumentFile,
  signGuardianDocumentView,
  deleteGuardianDocument,
  type ChildGuardianDetail,
} from '../../src/features/children/api';
import { fetchChildHistory } from '../../src/features/attendance/api';
import { ATTENDANCE_METIN, formatDevamOzeti } from '../../src/features/attendance/messages';
import { fetchChildReportList } from '../../src/features/reports/api';
import { REPORTS_METIN } from '../../src/features/reports/messages';
import { fetchChildFees, fetchFeeAdjustments } from '../../src/features/fees/api';
import { FEES_METIN } from '../../src/features/fees/messages';
import { fetchHealthProfile, EMPTY_HEALTH_PROFILE } from '../../src/features/health/api';
import { HEALTH_METIN } from '../../src/features/health/messages';
import { fetchChildContacts } from '../../src/features/contacts/api';
import {
  fetchDocumentCompliance,
  fetchGeneratedDocuments,
  type DocumentCompliance,
  type DocumentChildRow,
} from '../../src/features/documents/api';
import { DOCUMENTS_METIN, BELGE_DURUM_ETIKETLERI } from '../../src/features/documents/messages';
// G46 Dalga D Görev D2 — "Formu hazırla" describe bloğu (dosya sonu) tüketir.
import { fetchRegistrationFormData } from '../../src/features/registration-forms/api';
import { kayitFormuVerisi } from '../features/registration-forms-fixtures';
import { FEE_STATUS_LABEL } from '@shared/fees';
import { createQueryClient } from '../../src/lib/query';
import { supabase } from '../../src/lib/supabase';
import { Toaster } from '../../src/components/ui/toast';
import { CHILDREN_METIN, formatTarih, formatYas } from '../../src/features/children/messages';
import { DATA_EXPORT_METIN } from '../../src/features/data-export/messages';
import ChildDetailPage from '../../src/routes/children/detail';
import { UI_METIN } from '../../src/components/ui/messages';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchChildDetail = vi.mocked(fetchChildDetail);
const mockedDeleteChild = vi.mocked(deleteChild);
const mockedGetChildPhotoUrl = vi.mocked(getChildPhotoUrl);
const mockedFetchChildHistory = vi.mocked(fetchChildHistory);
const mockedFetchChildReportList = vi.mocked(fetchChildReportList);
const mockedFetchChildFees = vi.mocked(fetchChildFees);
const mockedUploadGuardianDocumentFile = vi.mocked(uploadGuardianDocumentFile);
const mockedSignGuardianDocumentView = vi.mocked(signGuardianDocumentView);
const mockedDeleteGuardianDocument = vi.mocked(deleteGuardianDocument);
const mockedFetchFeeAdjustments = vi.mocked(fetchFeeAdjustments);
const mockedFetchHealthProfile = vi.mocked(fetchHealthProfile);
const mockedFetchChildContacts = vi.mocked(fetchChildContacts);
const mockedFetchDocumentCompliance = vi.mocked(fetchDocumentCompliance);
const mockedFetchGeneratedDocuments = vi.mocked(fetchGeneratedDocuments);
const mockedFetchRegistrationFormData = vi.mocked(fetchRegistrationFormData);

const SABIT_TARIH = new Date(2026, 6, 15); // children-form.test.tsx İLE AYNI: 15 Temmuz 2026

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

// G20 Faz 4C — varsayılan TEK kampüs; NakilDialog'un KENDİ hedef-listesi
// davranışı bu dosyanın konusu DEĞİL (tests/features/nakil-dialog.test.tsx).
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

function childDetail(overrides: Partial<ChildDetail> = {}): ChildDetail {
  return {
    id: 'child-1',
    firstName: 'Zeynep',
    lastName: 'Aydın',
    birthDate: '2020-05-10',
    gender: 'female',
    photoUrl: null,
    photoConsent: false,
    specialEducation: false,
    enrollmentDate: '2026-01-01',
    status: 'active',
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    guardians: [
      {
        guardianId: 'g1',
        // G22 Faz 5 — ChildGuardianDetail.childGuardianId (child_guardians
        // satır id'si — vasi belge widget'ının TEK girdisi, bkz. features/
        // children/api.ts).
        childGuardianId: 'cg-1',
        fullName: 'Ayşe Aydın',
        phone: '05551234567',
        email: 'ayse@example.com',
        relation: 'anne',
        isPrimary: true,
        canPickup: true,
        isEmergencyContact: true,
        // G22 Faz 4 — ChildGuardianDetail'in YENİ alanları (bkz. features/
        // children/api.ts). g1 birincil+yasal temsilci fixture'ı.
        isLegalRepresentative: true,
        receivesNotifications: true,
        emergencyPriority: null,
        notes: null,
        // G22 Faz 5 — address (yalnız-yazma alanının okuma tarafı).
        address: null,
        courtOrder: null,
      },
      {
        guardianId: 'g2',
        childGuardianId: 'cg-2',
        fullName: 'Mehmet Aydın',
        phone: '05559876543',
        email: null,
        relation: 'baba',
        isPrimary: false,
        canPickup: false,
        isEmergencyContact: false,
        isLegalRepresentative: false,
        receivesNotifications: true,
        emergencyPriority: null,
        notes: null,
        address: null,
        courtOrder: null,
      },
    ],
    ...overrides,
  };
}

// G22 Faz 5 — vasi bağı fixture'ı (mahkeme kararı bloğu + belge widget'ı
// testleri). Varsayılan: courtOrder DOLU + document_path DOLU (rozet YOK
// senaryosu) — ilgili testler `courtOrder`ı override eder.
function vasiGuardian(overrides: Partial<ChildGuardianDetail> = {}): ChildGuardianDetail {
  return {
    guardianId: 'g-vasi',
    childGuardianId: 'cg-vasi',
    fullName: 'Vasi Kişi',
    phone: '05551110000',
    email: null,
    relation: 'vasi',
    isPrimary: false,
    canPickup: true,
    isEmergencyContact: false,
    isLegalRepresentative: true,
    receivesNotifications: false,
    emergencyPriority: 2,
    notes: null,
    address: null,
    courtOrder: {
      courtDecisionDate: '2026-01-15',
      courtDecisionNo: '2026/45',
      courtName: 'Ankara 2. Aile Mahkemesi',
      documentPath: 'org-1/child-guardians/cg-vasi/mahkeme-karari/dosya.pdf',
    },
    ...overrides,
  };
}

// Görev 7 (A9) — "Devam" sekmesi fixture'ı, ChildAttendanceRow (api.ts:
// date/status/checkInAt/note) alanlarıyla BİREBİR.
function historyRow(overrides: Partial<ChildAttendanceRow> = {}): ChildAttendanceRow {
  return {
    date: '2026-07-10',
    status: 'present',
    checkInAt: null,
    note: null,
    ...overrides,
  };
}

// Dalga 3 Görev 3 — "Sağlık" kartı fixture'ı (child_health_profiles satırı).
function healthProfile(overrides: Partial<HealthProfileRow> = {}): HealthProfileRow {
  return {
    bloodType: 'A+',
    allergies: ['fistik'],
    allergyNotes: 'Fıstık yerse kızarıklık oluyor.',
    illnesses: ['astim'],
    dietNotes: 'Şekerli gıda verilmemeli.',
    medicationNotes: 'Ventolin — nöbet anında.',
    emergencyNotes: 'Anneyi ara: 0555 111 22 33',
    specialCondition: 'Yükseklerden korkuyor, dikkat edilmeli.',
    ...overrides,
  };
}

// Aşama 11 Görev 10 — "Aidat" sekmesi fixture'ları, fees-index.test.tsx'teki
// AYNI kalıp (fatura helper'ı).
function invoiceRow(overrides: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id: 'inv-1',
    childId: 'child-1',
    childFirstName: 'Zeynep',
    childLastName: 'Aydın',
    classId: 'class-1',
    feePlanName: 'Tam Gün',
    dueDate: '2026-08-01',
    amount: 5000,
    paidTotal: 0,
    status: 'pending',
    note: null,
    ...overrides,
  };
}

function paymentRow(
  overrides: Partial<ChildFeeSummary['recentPayments'][number]> = {},
): ChildFeeSummary['recentPayments'][number] {
  return {
    id: 'pay-1',
    amount: 2000,
    paidAt: '2026-07-20',
    method: 'cash',
    invoiceDueDate: '2026-09-01',
    receivedByName: null,
    ...overrides,
  };
}

// G45 Faz 2 Görev 10 — "Evraklar" sekmesi + Genel eksik-belge rozeti
// fixture'ları. DocumentBelgeHucresi/DocumentChildRow/DocumentCompliance
// (features/documents/api.ts) alanlarıyla BİREBİR.
function documentBelge(overrides: Partial<DocumentChildRow['belgeler'][number]> = {}): DocumentChildRow['belgeler'][number] {
  return {
    docType: 'acil-durum-formu',
    etiket: 'Acil Durum Formu',
    kisaEtiket: 'Acil Durum',
    aciklama: null,
    zorunluluk: 'zorunlu',
    yenileme: 'tek_seferlik',
    dosyaIzinli: true,
    sira: 1,
    gerekli: true,
    durum: 'onaylandi',
    eksik: false,
    geciken: false,
    yenilenmeli: false,
    sonTarih: '2026-09-01',
    teslimTarihi: '2026-08-01',
    notMetni: null,
    dosyaVar: true,
    ...overrides,
  };
}

function documentChildRow(overrides: Partial<DocumentChildRow> = {}): DocumentChildRow {
  return {
    childId: 'child-1',
    ad: 'Zeynep',
    soyad: 'Aydın',
    classId: 'class-1',
    sinif: 'Kelebekler',
    sinifRenk: 'class-1',
    specialEducation: false,
    gerekliSayisi: 1,
    tamamSayisi: 1,
    eksikSayisi: 0,
    gecikenSayisi: 0,
    belgeler: [documentBelge()],
    ...overrides,
  };
}

function documentCompliance(satirlar: DocumentChildRow[]): DocumentCompliance {
  const toplam = satirlar.length;
  const eksiksiz = satirlar.filter((s) => s.eksikSayisi === 0).length;
  return {
    satirlar,
    ozet: {
      toplam,
      eksiksiz,
      eksik: toplam - eksiksiz,
      geciken: satirlar.filter((s) => s.gecikenSayisi > 0).length,
      oran: toplam > 0 ? Math.round((eksiksiz / toplam) * 100) : 100,
    },
  };
}

// G68-D-1 F-1 — `initialEntries` GERİYE UYUMLU eklendi (varsayılan AYNEN
// önceki tek rota): mevcut `renderPage()` / `renderPage(client)` çağrıları
// DEĞİŞMEDEN çalışır; `?sekme=` derin link testleri kendi initialEntries'ini
// geçer.
function renderPage(queryClient = createQueryClient(), initialEntries: string[] = ['/children/child-1']) {
  const router = createMemoryRouter(
    [
      { path: '/children/:childId', element: <ChildDetailPage /> },
      { path: '/children', element: <p>Çocuklar Sayfası</p> },
      { path: '/children/:childId/edit', element: <p>Çocuk Düzenle Sayfası</p> },
    ],
    { initialEntries },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // classes-detail.test.tsx'teki AYNI gerekçe — kalıcı mock implementasyonlarının
  // testler-arası sızıntısına karşı.
  vi.resetAllMocks();
  // G20 Faz 4C — NakilDialog HER testte mount edilir
  // (open=false olsa bile); mock olmadan gerçek context throw eder.
  mockedUseLocations.mockReturnValue(locationValue());
  // Dalga 3 Görev 3 — varsayılan: profil hiç oluşturulmamış (EMPTY_HEALTH_
  // PROFILE). Bu React Query sürümü queryFn'in `undefined` DÖNMESİNİ bir HATA
  // sayıyor ("Query data cannot be undefined") — mocklanmamış bırakılırsa
  // healthQuery isError=true'ya düşer ve Notlar/Genel sekmeleri EmptyState
  // yerine hata bandı gösterir; bu yüzden BURADA açık bir varsayılan ZORUNLU.
  mockedFetchHealthProfile.mockResolvedValue(EMPTY_HEALTH_PROFILE);
  // Görev 18 — "Kişiler" bölümü (kisiler-bolumu.tsx) varsayılan-boş mock;
  // bölümün KENDİ davranışı children-kisiler.test.tsx'te KANITLI, burası
  // yalnız Veliler sekmesine geçen testlerin GERÇEK supabase çağrısı
  // denemesin diye.
  mockedFetchChildContacts.mockResolvedValue([]);
  // G45 Faz 2 Görev 10 — complianceQuery (Genel sekmesindeki eksik-belge
  // rozeti) `healthQuery`nin AYNI "sayfa açılır açılmaz" kalıbı: HER test
  // dolaylı olarak fetchDocumentCompliance'ı ÇAĞIRIR. Varsayılan BOŞ roster: rozet
  // hiçbir testte beklenmedik biçimde görünmesin (yalnız `describe('… evrak
  // sekmesi/rozeti')` blokları AÇIKÇA override eder).
  mockedFetchDocumentCompliance.mockResolvedValue(documentCompliance([]));
  // G89-D — `UretilenBelgeler` (CocukEvrakKarti'nin altında)
  // KENDİ sorgusunu atar; varsayılan BOŞ liste — yalnız "aidat sekmesi/
  // evraklar sekmesi" bloklarındaki AÇIKÇA ilgili testler override eder.
  mockedFetchGeneratedDocuments.mockResolvedValue([]);
});

afterEach(() => {
  // vi.setSystemTime'ın sonraki testlere SIZMAMASI için (children-form.test.tsx
  // İLE AYNI temizlik).
  vi.useRealTimers();
});

describe('ChildDetailPage — genel sekme', () => {
  it('doğum tarihi + yaş, cinsiyet, sınıf, kayıt tarihi, KVKK onayı ve durum rozeti render edilir', async () => {
    vi.setSystemTime(SABIT_TARIH);
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    renderPage();

    expect(await screen.findByText('Zeynep Aydın')).toBeInTheDocument();
    expect(mockedFetchChildDetail).toHaveBeenCalledWith('org-1', 'child-1');
    expect(screen.getByText(`${formatTarih('2020-05-10')} (${formatYas(6)})`)).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.form.cinsiyetSecenekleri.female)).toBeInTheDocument();
    expect(screen.getByText('Kelebekler')).toBeInTheDocument();
    expect(screen.getByText(formatTarih('2026-01-01'))).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.detay.kvkkOnayYok)).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.durum.active)).toBeInTheDocument();
  });

  // Y4-7 F8 — "Sınıf" satırından SONRA "Sınıf öğretmeni" satırı: personel adları virgülle.
  it('"Sınıf öğretmeni" satırı "Sınıf" satırından sonra gelir ve personel adlarını virgülle gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail({ classTeacherNames: ['Ayşe Yılmaz', 'Mehmet Demir'] }));
    renderPage();

    const ogretmenEtiketi = await screen.findByText(CHILDREN_METIN.detay.bilgi.sinifOgretmeni);
    expect(CHILDREN_METIN.detay.bilgi.sinifOgretmeni).toBe('Sınıf öğretmeni');
    const sinifEtiketi = screen.getByText(CHILDREN_METIN.detay.bilgi.sinif);
    expect(sinifEtiketi.compareDocumentPosition(ogretmenEtiketi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('Ayşe Yılmaz, Mehmet Demir')).toBeInTheDocument();
  });

  it.each([
    ['atama yok', { classTeacherNames: [] }],
    ['alan gelmedi', {}],
    ['çocuk sınıfsız', { classId: null, className: null, classColorIndex: null, classTeacherNames: [] }],
  ] as const)('"Sınıf öğretmeni" satırı %s iken "Atanmadı" gösterir', async (_ad, overrides) => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail(overrides as Partial<ChildDetail>));
    renderPage();

    await screen.findByText(CHILDREN_METIN.detay.bilgi.sinifOgretmeni);
    expect(CHILDREN_METIN.detay.ogretmenAtanmadi).toBe('Atanmadı');
    expect(screen.getByText(CHILDREN_METIN.detay.ogretmenAtanmadi)).toBeInTheDocument();
  });
});

// Dalga 3 Görev 3 — "Genel" sekmesinin Sağlık kartı, child_health_profiles'a
// (features/health/api.ts fetchHealthProfile) bağlanır.
describe('ChildDetailPage — genel sekme — Sağlık kartı (Dalga 3 Görev 3)', () => {
  it('kan grubu + alerji/hastalık accent-pill listesi + metin alanları render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchHealthProfile.mockResolvedValue(healthProfile());
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(await screen.findByText(HEALTH_METIN.kart.baslik)).toBeInTheDocument();
    expect(screen.getByText('A+')).toBeInTheDocument();
    expect(screen.getByText('Kuruyemiş / Fıstık')).toBeInTheDocument();
    expect(screen.getByText('Astım')).toBeInTheDocument();
    expect(screen.getByText('Fıstık yerse kızarıklık oluyor.')).toBeInTheDocument();
    expect(screen.getByText('Şekerli gıda verilmemeli.')).toBeInTheDocument();
    expect(screen.getByText('Ventolin — nöbet anında.')).toBeInTheDocument();
    expect(screen.getByText('Anneyi ara: 0555 111 22 33')).toBeInTheDocument();
    // İnceleme düzeltmesi kalıbı (VeliRozet'teki AYNI kilit) — alerji/hastalık
    // birer kimlik/kategori etiketidir (§9.4), accent-pill sınıfları taşır.
    expect(screen.getByText('Kuruyemiş / Fıstık').className).toContain('bg-accent-sky-bg');
    expect(screen.getByText('Astım').className).toContain('bg-accent-amber-bg');
  });

  it('profil hiç oluşturulmamış (EMPTY_HEALTH_PROFILE): tüm alanlar "—" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchHealthProfile.mockResolvedValue(EMPTY_HEALTH_PROFILE);
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(await screen.findByText(HEALTH_METIN.kart.baslik)).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.queryByText('Kuruyemiş / Fıstık')).not.toBeInTheDocument();
  });

  it('hata: mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchHealthProfile.mockRejectedValue(new Error('boom'));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const tekrarDene = await screen.findByRole(
      'button',
      { name: HEALTH_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchHealthProfile.mockResolvedValue(healthProfile());
    await userEvent.setup().click(tekrarDene);

    await screen.findByText('A+');
  });
});

// Dalga 3 Görev 3 — "Notlar" sekmesi child_health_profiles.special_condition'a
// bağlanır (eski children.special_notes'un göç hedefi).
describe('ChildDetailPage — notlar sekmesi (Dalga 3 Görev 3)', () => {
  it('özel durum metni varsa gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchHealthProfile.mockResolvedValue(
      healthProfile({ specialCondition: 'Yükseklerden korkuyor, dikkat edilmeli.' }),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.notlar }));

    expect(await screen.findByText('Yükseklerden korkuyor, dikkat edilmeli.')).toBeInTheDocument();
    expect(screen.queryByText(CHILDREN_METIN.detay.notlarBos.baslik)).not.toBeInTheDocument();
  });

  it('özel durum YOKSA (null) boş durum gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchHealthProfile.mockResolvedValue(healthProfile({ specialCondition: null }));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.notlar }));

    expect(await screen.findByText(CHILDREN_METIN.detay.notlarBos.baslik)).toBeInTheDocument();
  });
});

// Y6-7 kartı K-Y6-20 envanter 3 ve 4, G8 — masaüstünde disk şifrelemesi açık değilken "Genel"deki Sağlık kartının
// ve "Notlar" sekmesinin içi kilitlidir; sağlık profili HİÇ okunmaz, dosyanın öbür bölümleri çalışır.
describe('ChildDetailPage — sağlık kilidi (Y6-7)', () => {
  function sahteKopru(ilk: DiskSifrelemeDurumu) {
    let durum = ilk;
    window.ilkadim = {
      diskSifreleme: vi.fn(async () => durum),
      diskSifrelemeYenile: vi.fn(async () => durum),
    } as unknown as IlkadimKoprusu;
    return { degistir: (yeni: DiskSifrelemeDurumu) => (durum = yeni) };
  }

  afterEach(() => {
    delete window.ilkadim;
  });

  it('envanter 3: kilitliyken Sağlık kartının içi kilitli, profil okunmaz, öbür bölümler çalışır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchHealthProfile.mockResolvedValue(healthProfile());
    sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(await screen.findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    expect(screen.getByText(HEALTH_METIN.kart.baslik)).toBeInTheDocument();
    expect(screen.queryByText('A+')).not.toBeInTheDocument();
    expect(screen.queryByText('Kuruyemiş / Fıstık')).not.toBeInTheDocument();
    expect(screen.getByText('Kelebekler')).toBeInTheDocument();
    expect(mockedFetchHealthProfile).not.toHaveBeenCalled();
  });

  it('envanter 4: kilitliyken "Notlar" sekmesinin içi kilitli, özel durum notu görünmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchHealthProfile.mockResolvedValue(
      healthProfile({ specialCondition: 'Yükseklerden korkuyor, dikkat edilmeli.' }),
    );
    sahteKopru({ durum: 'kilitli', neden: 'okunamadi' });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.notlar }));
    expect(await screen.findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    expect(screen.queryByText('Yükseklerden korkuyor, dikkat edilmeli.')).not.toBeInTheDocument();
    expect(screen.queryByText(CHILDREN_METIN.detay.notlarBos.baslik)).not.toBeInTheDocument();
    expect(mockedFetchHealthProfile).not.toHaveBeenCalled();
  });

  it('kilit kalkınca Sağlık kartı sayfa yenilenmeden dolar', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchHealthProfile.mockResolvedValue(healthProfile());
    const kopru = sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    renderPage();

    expect(await screen.findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    kopru.degistir({ durum: 'acik' });
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(await screen.findByText('A+')).toBeInTheDocument();
    expect(screen.queryByText(UI_METIN.kilitli.baslik)).not.toBeInTheDocument();
  });
});

describe('ChildDetailPage — veliler sekmesi', () => {
  it('kartlar ad/yakınlık/telefon/e-posta ile render edilir; rozetler yalnız ilgili bayrak true olan veli için görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));

    expect(await screen.findByText('Ayşe Aydın')).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.yakinlik.anne)).toBeInTheDocument();
    expect(screen.getByText('05551234567')).toBeInTheDocument();
    expect(screen.getByText('ayse@example.com')).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.veliler.birincil)).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.veliler.teslimAlabilir)).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.veliler.acilKisi)).toBeInTheDocument();
    // İnceleme düzeltmesi (Important) — bu rozetler kimlik/atama etiketidir
    // (§9.4), semantic Badge (tone) DEĞİL: accent-pill sınıfları kilitlenir ki
    // ileride yanlışlıkla Badge'e geri dönülürse test KIRILSIN.
    expect(screen.getByText(CHILDREN_METIN.veliler.birincil).className).toContain('bg-natural-accent/10');
    expect(screen.getByText(CHILDREN_METIN.veliler.teslimAlabilir).className).toContain('bg-accent-purple-bg');
    expect(screen.getByText(CHILDREN_METIN.veliler.acilKisi).className).toContain('bg-accent-orange-bg');

    expect(screen.getByText('Mehmet Aydın')).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.yakinlik.baba)).toBeInTheDocument();
    expect(screen.getByText('05559876543')).toBeInTheDocument();
  });

  it('"Yasal Temsilci" rozeti isLegalRepresentative=true veli için görünür (accent-pill, Badge DEĞİL)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));

    // g1 (Ayşe) isLegalRepresentative:true, g2 (Mehmet) false — rozet TEK.
    expect(await screen.findAllByText(CHILDREN_METIN.veliler.yasalTemsilci)).toHaveLength(1);
    expect(screen.getByText(CHILDREN_METIN.veliler.yasalTemsilci).className).toContain('bg-accent-blue-bg');
  });

  // Final denetim (G22 final-fix Item B3) — `notes` şimdiye dek yalnız
  // YAZILIYORDU (form), detay kartında hiç GÖSTERİLMİYORDU (write-only).
  // address İLE AYNI ikincil-metin kalıbı — yalnız DOLUYSA render edilir.
  it('notes DOLUYSA veli kartında adres İLE AYNI ikincil-metin stiliyle görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(
      childDetail({
        guardians: [
          {
            guardianId: 'g1',
            childGuardianId: 'cg-1',
            fullName: 'Ayşe Aydın',
            phone: '05551234567',
            email: 'ayse@example.com',
            relation: 'anne',
            isPrimary: true,
            canPickup: true,
            isEmergencyContact: true,
            isLegalRepresentative: true,
            receivesNotifications: true,
            emergencyPriority: null,
            notes: 'Yalnız hafta sonu ulaşılabilir.',
            address: null,
            courtOrder: null,
          },
        ],
      }),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));

    expect(await screen.findByText('Yalnız hafta sonu ulaşılabilir.')).toBeInTheDocument();
  });

  it('notes BOŞSA (null) veli kartında notes satırı render edilmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));

    await screen.findByText('Ayşe Aydın');
    expect(screen.queryByText('Yalnız hafta sonu ulaşılabilir.')).not.toBeInTheDocument();
  });
});

// G22 Faz 5 (task-5-brief §3) — vasi kartındaki mahkeme kararı bloğu:
// "Mahkeme kararı eksik" rozeti + tarih/no/mahkeme bilgi satırları + belge
// widget'ı (yükle/görüntüle/sil).
describe('ChildDetailPage — veliler sekmesi — vasi mahkeme bölümü (G22 Faz 5)', () => {
  it('document_path BOŞ vasi bağında "Mahkeme kararı eksik" (Badge danger) VAR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(
      childDetail({ guardians: [vasiGuardian({ courtOrder: null })] }),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));

    expect(await screen.findByText(CHILDREN_METIN.veliler.mahkemeKarariEksik)).toBeInTheDocument();
    expect(screen.getByText(CHILDREN_METIN.veliler.mahkemeKarariEksik).className).toContain('semantic-danger');
  });

  it('document_path DOLU vasi bağında rozet YOK; mahkeme bilgileri (tarih/no/mahkeme) render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail({ guardians: [vasiGuardian()] }));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));

    await screen.findByText('Vasi Kişi');
    expect(screen.queryByText(CHILDREN_METIN.veliler.mahkemeKarariEksik)).not.toBeInTheDocument();
    expect(screen.getByText(formatTarih('2026-01-15'))).toBeInTheDocument();
    expect(screen.getByText('2026/45')).toBeInTheDocument();
    expect(screen.getByText('Ankara 2. Aile Mahkemesi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: CHILDREN_METIN.veliler.belge.goruntule })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: CHILDREN_METIN.veliler.belge.degistir })).toBeInTheDocument();
  });

  it('"Bildirim almıyor" ve "Acil durum sırası: N" bilgi satırları (düz metin, accent-pill DEĞİL)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail({ guardians: [vasiGuardian()] }));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));

    await screen.findByText('Vasi Kişi');
    expect(screen.getByText(CHILDREN_METIN.veliler.bildirimAlmiyor)).toBeInTheDocument();
    expect(screen.getByText('Acil durum sırası: 2')).toBeInTheDocument();
  });

  it('"Belgeyi Yükle" tıklanınca uploadGuardianDocumentFile(orgId, childGuardianId, file) çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(
      childDetail({ guardians: [vasiGuardian({ courtOrder: null })] }),
    );
    mockedUploadGuardianDocumentFile.mockResolvedValue('org-1/child-guardians/cg-vasi/mahkeme-karari/y.pdf');
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));
    await screen.findByText('Vasi Kişi');

    const dosya = new File(['%PDF-1.4'], 'karar.pdf', { type: 'application/pdf' });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, dosya);

    await waitFor(() =>
      expect(mockedUploadGuardianDocumentFile).toHaveBeenCalledWith('org-1', 'cg-vasi', dosya),
    );
    expect(await screen.findByText(CHILDREN_METIN.veliler.belge.basariliYukleme)).toBeInTheDocument();
  });

  // G22 Faz 5 fix turu 1 (Opus incelemesi MINOR 6, regresyon kilidi #2) —
  // task-5-brief §0-a bulgu 3'ün (GUARDIAN_DOCUMENT_MAX_BYTES sarmalayıcıda
  // UYGULANMIYORDU, kontrol widget'ta SEÇİM ANINDA yapılır) UI seviyesinde
  // kilidi: boyut sınırını AŞAN dosya seçilince hata mesajı GÖRÜNÜR ve
  // uploadGuardianDocumentFile (ağ çağrısı) HİÇ ÇAĞRILMAZ.
  it('boyut sınırını AŞAN dosya seçilince hata mesajı gösterilir; uploadGuardianDocumentFile ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(
      childDetail({ guardians: [vasiGuardian({ courtOrder: null })] }),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));
    await screen.findByText('Vasi Kişi');

    // GUARDIAN_DOCUMENT_MAX_BYTES = 10 MB — 11 MB AÇIKÇA üstünde.
    const buyukDosya = new File([new Uint8Array(11 * 1024 * 1024)], 'buyuk.pdf', { type: 'application/pdf' });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, buyukDosya);

    expect(await screen.findByText(CHILDREN_METIN.veliler.belge.boyutAsimi)).toBeInTheDocument();
    expect(mockedUploadGuardianDocumentFile).not.toHaveBeenCalled();
  });

  it('desteklenmeyen dosya TİPİ seçilince hata mesajı gösterilir; uploadGuardianDocumentFile ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(
      childDetail({ guardians: [vasiGuardian({ courtOrder: null })] }),
    );
    // `applyAccept: false` — varsayılan userEvent.upload() input'un `accept`
    // özniteliğine göre EŞLEŞMEYEN dosyaları SESSİZCE filtreler (gerçek
    // tarayıcı seçicisini taklit eder), bu yüzden change event HİÇ TETİKLENMEZ
    // ve widget'ın KENDİ JS-seviyesi tip kontrolü hiç ÇALIŞMAZ. Bu testin
    // amacı TAM OLARAK o savunma kontrolünü (widget yorumundaki "sürükle-
    // bırak/tüm-dosyalar geçişi gibi accept'i atlayan yollara karşı") — bu
    // yüzden filtre BİLEREK devre dışı bırakılır.
    const user = userEvent.setup({ applyAccept: false });
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));
    await screen.findByText('Vasi Kişi');

    // GUARDIAN_DOCUMENT_ACCEPT_TYPES: pdf/jpeg/png/webp — gif YOK.
    const yanlisTipDosya = new File(['GIF89a'], 'resim.gif', { type: 'image/gif' });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, yanlisTipDosya);

    expect(await screen.findByText(CHILDREN_METIN.veliler.belge.gecersizTip)).toBeInTheDocument();
    expect(mockedUploadGuardianDocumentFile).not.toHaveBeenCalled();
  });

  it('"Belgeyi Görüntüle" tıklanınca signGuardianDocumentView(documentPath) çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail({ guardians: [vasiGuardian()] }));
    mockedSignGuardianDocumentView.mockResolvedValue('https://signed.example/dosya.pdf');
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));
    await user.click(await screen.findByRole('button', { name: CHILDREN_METIN.veliler.belge.goruntule }));

    await waitFor(() =>
      expect(mockedSignGuardianDocumentView).toHaveBeenCalledWith(
        'org-1/child-guardians/cg-vasi/mahkeme-karari/dosya.pdf',
      ),
    );
    expect(openSpy).toHaveBeenCalledWith('https://signed.example/dosya.pdf', '_blank', 'noopener,noreferrer');
  });

  it('"Belgeyi Sil" → onay → deleteGuardianDocument çağrılır + başarı toast', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail({ guardians: [vasiGuardian()] }));
    mockedDeleteGuardianDocument.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));
    await user.click(await screen.findByRole('button', { name: CHILDREN_METIN.veliler.belge.sil }));

    expect(await screen.findByText(CHILDREN_METIN.veliler.belge.silOnayAciklama)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.veliler.belge.silOnayButon }));

    await waitFor(() =>
      expect(mockedDeleteGuardianDocument).toHaveBeenCalledWith(
        'org-1/child-guardians/cg-vasi/mahkeme-karari/dosya.pdf',
      ),
    );
    expect(await screen.findByText(CHILDREN_METIN.veliler.belge.basariliSilme)).toBeInTheDocument();
  });
});

// Y4-9c — veli daveti kalktı. Metinler sözlükten silindiği için sabit dizeyle ölçülür; `from` casusu
// gerçek istemciye yerleşir (veri katmanı sahte olduğundan başka tablo okuması beklenmez).
describe('ChildDetailPage — veliler sekmesi — davet yok (Y4-9c)', () => {
  it('kurucu: invitations tablosuna sorgu ATILMAZ', async () => {
    const fromCasusu = vi.spyOn(supabase, 'from');
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));
    await screen.findByText('Ayşe Aydın');

    const tablolar = fromCasusu.mock.calls.map(([tablo]) => tablo);
    fromCasusu.mockRestore();
    expect(tablolar).not.toContain('invitations');
  });

  it('kurucu: e-postalı ve e-postasız velide davet düğmesi ve portal rozeti YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const [g1, g2] = childDetail().guardians;
    mockedFetchChildDetail.mockResolvedValue(
      childDetail({ guardians: [g1, g2, { ...g1, guardianId: 'g3', fullName: 'Fatma Aydın' }] }),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));
    await screen.findByText('Ayşe Aydın');
    expect(screen.getByText('Mehmet Aydın')).toBeInTheDocument();
    expect(screen.getByText('Fatma Aydın')).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Portala Davet Et' })).not.toBeInTheDocument();
    expect(screen.queryByText(/portal|davet/i)).not.toBeInTheDocument();
  });
});

describe('ChildDetailPage — veri paketi (KVKK, Y4-1)', () => {
  const { eylem, onay } = DATA_EXPORT_METIN.cocukPaketi;

  it('düğme görünür; onaydan sonra indir(childId, ad soyad) çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: eylem }));
    await screen.findByRole('dialog');
    expect(cocukPaketiIndir).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: onay.onayla }));

    expect(cocukPaketiIndir).toHaveBeenCalledWith('child-1', 'Zeynep Aydın');
  });
});

describe('ChildDetailPage — sil', () => {
  it('"Çocuğu Sil" → onay → deleteChild çağrılır + /children navigasyonu + list invalidate (SPY)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedDeleteChild.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.detay.sil }));

    expect(await screen.findByText(CHILDREN_METIN.silOnay.aciklama)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.silOnay.onayla }));

    await waitFor(() => expect(mockedDeleteChild).toHaveBeenCalledWith('child-1'));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'children', 'list'] });
    await screen.findByText('Çocuklar Sayfası');
  });
});

describe('ChildDetailPage — foto bölümü (KVKK)', () => {
  it('photoConsent=false: Fotoğraf Yükle disabled + KVKK metni görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail({ photoConsent: false, photoUrl: null }));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByRole('button', { name: CHILDREN_METIN.foto.yukle })).toBeDisabled();
    expect(screen.getByText(CHILDREN_METIN.foto.kvkkMetni)).toBeInTheDocument();
  });

  it('photoConsent=true: Fotoğraf Yükle etkin', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail({ photoConsent: true, photoUrl: null }));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByRole('button', { name: CHILDREN_METIN.foto.yukle })).toBeEnabled();
  });
});

describe('ChildDetailPage — sekme geçişi', () => {
  it('varsayılan Genel aktif; ok tuşuyla Veliler’e geçer; tıklamayla Notlar’a geçer (boşsa EmptyState)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    const genel = screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.genel });
    const veliler = screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler });
    const notlar = screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.notlar });
    expect(genel).toHaveAttribute('data-state', 'active');

    genel.focus();
    fireEvent.keyDown(genel, { key: 'ArrowRight' });
    await waitFor(() => expect(veliler).toHaveAttribute('data-state', 'active'));

    await user.click(notlar);
    expect(notlar).toHaveAttribute('data-state', 'active');
    expect(await screen.findByText(CHILDREN_METIN.detay.notlarBos.baslik)).toBeInTheDocument();
  });

  // task-10-brief REVİZYONU (§11.2 #9): sekme SIRASI genel · veliler · devam ·
  // raporlar · aidat · notlar. G45 Faz 2 Görev 10 GÜNCELLEMESİ — "Evraklar"
  // sekmesi Aidat'tan SONRA Notlar'dan ÖNCE eklendi (brief AYNEN): genel ·
  // veliler · devam · raporlar · aidat · evrak · notlar.
  it('sekme sırası: genel, veliler, devam, raporlar, aidat, evrak, notlar', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await screen.findByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.aidat });
    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent);
    expect(tabs).toEqual([
      CHILDREN_METIN.detay.sekmeler.genel,
      CHILDREN_METIN.detay.sekmeler.veliler,
      CHILDREN_METIN.detay.sekmeler.devam,
      CHILDREN_METIN.detay.sekmeler.raporlar,
      CHILDREN_METIN.detay.sekmeler.aidat,
      DOCUMENTS_METIN.cocuk.sekmeBasligi,
      CHILDREN_METIN.detay.sekmeler.notlar,
    ]);
  });

  // G68-D-1 F-1 — VeliDetaySheet'in "Evraklar" bölümü artık
  // `/children/:id?sekme=evrak` linki üretiyor; bu rota o parametreyi İLK
  // sekme olarak okumalı (geçerli/geçersiz iki dal).
  it('?sekme=evrak ile açılınca Evrak sekmesi baştan seçili gelir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    renderPage(createQueryClient(), ['/children/child-1?sekme=evrak']);

    await screen.findByText('Zeynep Aydın');
    expect(
      screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi, selected: true }),
    ).toBeInTheDocument();
    // Evrak sekmesinin kendi içeriği — beforeEach'in varsayılan boş roster'ı
    // (documentCompliance([])) bu çocuk için satır İÇERMEZ → boş-durum.
    expect(await screen.findByText(DOCUMENTS_METIN.cocuk.bos.baslik)).toBeInTheDocument();
  });

  it('geçersiz ?sekme=xyz ile açılınca Genel sekmesi seçili kalır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    renderPage(createQueryClient(), ['/children/child-1?sekme=xyz']);

    await screen.findByText('Zeynep Aydın');
    expect(
      screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.genel, selected: true }),
    ).toBeInTheDocument();
  });
});

describe('ChildDetailPage — devam sekmesi (Görev 7)', () => {
  it('"Devam" sekme başlığı görünür; genel/veliler sekmelerindeyken fetchChildHistory ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.devam })).toBeInTheDocument();
    expect(mockedFetchChildHistory).not.toHaveBeenCalled();

    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.veliler }));
    await screen.findByText('Ayşe Aydın');
    expect(mockedFetchChildHistory).not.toHaveBeenCalled();
  });

  it('devam sekmesine geçilince fetchChildHistory çağrılır; özet satırı + satırlar (tarih/durum/geç-ise-geliş-saati/not) render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchChildHistory.mockResolvedValue([
      historyRow({ date: '2026-07-14', status: 'present' }),
      historyRow({ date: '2026-07-13', status: 'late', checkInAt: '2026-07-13T06:15:00.000Z', note: 'Trafik' }),
      historyRow({ date: '2026-07-12', status: 'absent' }),
      historyRow({ date: '2026-07-11', status: 'excused', note: 'Doktor randevusu' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.devam }));

    await waitFor(() => expect(mockedFetchChildHistory).toHaveBeenCalledWith('org-1', 'child-1'));

    expect(
      await screen.findByText(
        formatDevamOzeti({ present: 1, absent: 1, late: 1, excused: 1, unmarked: 0 }),
      ),
    ).toBeInTheDocument();

    expect(screen.getByText(formatTarih('2026-07-14'))).toBeInTheDocument();
    expect(screen.getByText(formatTarih('2026-07-13'))).toBeInTheDocument();
    expect(screen.getAllByText(ATTENDANCE_METIN.durum.present).length).toBeGreaterThan(0);
    expect(screen.getByText(ATTENDANCE_METIN.durum.late)).toBeInTheDocument();
    expect(screen.getByText(ATTENDANCE_METIN.durum.absent)).toBeInTheDocument();
    expect(screen.getByText(ATTENDANCE_METIN.durum.excused)).toBeInTheDocument();
    // Geliş saati YALNIZ geç satırında görünür.
    expect(screen.getByText(format(new Date('2026-07-13T06:15:00.000Z'), 'HH:mm'))).toBeInTheDocument();
    expect(screen.getByText('Trafik')).toBeInTheDocument();
    expect(screen.getByText('Doktor randevusu')).toBeInTheDocument();
  });

  // İnceleme düzeltmesi (Important) — metinler TAM METİN (hardcoded literal,
  // ATTENDANCE_METIN'e dolaylı referans DEĞİL) doğrulanır: sekme SON 30 GÜNÜ
  // gösterdiğinden "henüz yok / geçmiş dönemde bulunmuyor" gibi bir ifade
  // 30 günden eski kaydı olan bir çocukta YANLIŞ bilgi verirdi (kayıt VAR,
  // yalnız pencerenin dışında) — metin 30-günlük pencereyi AÇIKÇA belirtmeli.
  it('boş: "Son 30 günde yoklama kaydı yok" TAM METNİ (30 günlük pencereyle tutarlı) gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchChildHistory.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.devam }));

    expect(await screen.findByText('Son 30 günde yoklama kaydı yok')).toBeInTheDocument();
    expect(
      screen.getByText('Bu öğrenci için son 30 gün içinde yoklama kaydı bulunmuyor.'),
    ).toBeInTheDocument();
  });

  it('hata: mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchChildHistory.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.devam }));

    // Üstteki "yükleniyor/hata" describe'ındaki AYNI 3000ms toleransı (query
    // sorgusunun retry/backoff'u jsdom'da varsayılan 1000ms'i bazen aşıyor).
    const tekrarDene = await screen.findByRole(
      'button',
      { name: ATTENDANCE_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchChildHistory.mockResolvedValue([historyRow({ date: '2026-07-14', status: 'present' })]);
    await user.click(tekrarDene);

    await screen.findByText(formatTarih('2026-07-14'));
  });
});

describe('ChildDetailPage — raporlar sekmesi (Görev 8)', () => {
  it('"Günlük Raporlar" sekme başlığı görünür; diğer sekmelerdeyken fetchChildReportList ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.raporlar })).toBeInTheDocument();
    expect(mockedFetchChildReportList).not.toHaveBeenCalled();

    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.devam }));
    await waitFor(() => expect(mockedFetchChildHistory).toHaveBeenCalled());
    expect(mockedFetchChildReportList).not.toHaveBeenCalled();
  });

  it('raporlar sekmesine geçilince fetchChildReportList çağrılır; satırlar tarih/mood/rozet ile render edilir, satır /reports/:childId/:date bağlantısı taşır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchChildReportList.mockResolvedValue([
      { date: '2026-07-14', mood: 'happy', publishedAt: '2026-07-14T10:00:00.000Z' },
      { date: '2026-07-13', mood: null, publishedAt: null },
    ]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.raporlar }));

    await waitFor(() => expect(mockedFetchChildReportList).toHaveBeenCalledWith('org-1', 'child-1'));

    expect(await screen.findByText(formatTarih('2026-07-14'))).toBeInTheDocument();
    expect(screen.getByText(formatTarih('2026-07-13'))).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.rozet.yayinlandi)).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.rozet.taslak)).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.alanlar.ruhHaliSecenekleri.happy)).toBeInTheDocument();

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveAttribute('href', '/reports/child-1/2026-07-14');
    expect(links[1]).toHaveAttribute('href', '/reports/child-1/2026-07-13');
  });

  it('boş: "Son 30 günde günlük rapor yok" gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchChildReportList.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.raporlar }));

    expect(await screen.findByText(REPORTS_METIN.cocukSekme.bos.baslik)).toBeInTheDocument();
    expect(screen.getByText(REPORTS_METIN.cocukSekme.bos.aciklama)).toBeInTheDocument();
  });

  it('hata: mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchChildReportList.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.raporlar }));

    const tekrarDene = await screen.findByRole(
      'button',
      { name: REPORTS_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchChildReportList.mockResolvedValue([]);
    await user.click(tekrarDene);

    await screen.findByText(REPORTS_METIN.cocukSekme.bos.baslik);
  });
});

describe('ChildDetailPage — aidat sekmesi (Görev 10)', () => {
  it('sekme görünür; sekmeye geçilmeden fetchChildFees ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(await screen.findByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.aidat })).toBeInTheDocument();
    expect(mockedFetchChildFees).not.toHaveBeenCalled();
  });

  it('aidat sekmesine geçilince fetchChildFees çağrılır; açık faturalar (vade/tutar/kalan/durum) + son tahsilatlar (tarih/tutar/yöntem) render edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchChildFees.mockResolvedValue({
      openInvoices: [
        invoiceRow({ id: 'inv-1', dueDate: '2026-08-01', amount: 5000, paidTotal: 0, status: 'pending' }),
        invoiceRow({ id: 'inv-2', dueDate: '2026-09-01', amount: 5000, paidTotal: 2000, status: 'partial' }),
      ],
      recentPayments: [paymentRow({ id: 'pay-1', amount: 2000, paidAt: '2026-07-20', method: 'cash' })],
    });
    // G89-B — FeeAdjustmentsKarti'nin KENDİ sorgusu (Açık Faturalar
    // kartının ÜSTÜNDE mount edilir) — mock'lanmazsa gerçek supabase
    // istemcisi çağrılır (dosya başı yorumu AYNEN).
    mockedFetchFeeAdjustments.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(await screen.findByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.aidat }));

    await waitFor(() => expect(mockedFetchChildFees).toHaveBeenCalledWith('org-1', 'child-1'));
    await waitFor(() => expect(mockedFetchFeeAdjustments).toHaveBeenCalledWith('org-1', 'child-1'));

    expect(await screen.findByText(formatTarih('2026-08-01'))).toBeInTheDocument();
    expect(screen.getByText(formatTarih('2026-09-01'))).toBeInTheDocument();
    expect(screen.getAllByText(formatTutar(5000)).length).toBeGreaterThan(0); // inv-1 tutar=kalan, inv-2 tutar
    expect(screen.getByText(formatTutar(3000))).toBeInTheDocument(); // inv-2 kalan = 5000-2000
    expect(screen.getByText(FEE_STATUS_LABEL.pending)).toBeInTheDocument();
    expect(screen.getByText(FEE_STATUS_LABEL.partial)).toBeInTheDocument();

    expect(screen.getByText(formatTarih('2026-07-20'))).toBeInTheDocument();
    expect(screen.getByText(formatTutar(2000))).toBeInTheDocument();
    expect(screen.getByText(FEES_METIN.faturalar.tahsilat.yontemSecenekleri.cash)).toBeInTheDocument();
  });

  it('boş: "Açık fatura yok" ve tahsilat boş metni gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchChildFees.mockResolvedValue({ openInvoices: [], recentPayments: [] });
    mockedFetchFeeAdjustments.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(await screen.findByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.aidat }));

    expect(await screen.findByText(FEES_METIN.cocukSekme.acikFaturaYok)).toBeInTheDocument();
    expect(screen.getByText(FEES_METIN.cocukSekme.tahsilatYok)).toBeInTheDocument();
    await waitFor(() => expect(mockedFetchFeeAdjustments).toHaveBeenCalledWith('org-1', 'child-1'));
  });

  it('hata: mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchChildFees.mockRejectedValue(new Error('boom'));
    mockedFetchFeeAdjustments.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(await screen.findByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.aidat }));

    const tekrarDene = await screen.findByRole(
      'button',
      { name: FEES_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchChildFees.mockResolvedValue({ openInvoices: [], recentPayments: [] });
    await user.click(tekrarDene);

    await screen.findByText(FEES_METIN.cocukSekme.acikFaturaYok);
    await waitFor(() => expect(mockedFetchFeeAdjustments).toHaveBeenCalledWith('org-1', 'child-1'));
  });

  // G89-D — "Son Tahsilatlar" tablosunun dördüncü kolonu (MakbuzDugmesi).
  it('"Son Tahsilatlar" satırında "Makbuz PDF" düğmesi görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchChildFees.mockResolvedValue({
      openInvoices: [],
      recentPayments: [paymentRow({ id: 'pay-1' })],
    });
    mockedFetchFeeAdjustments.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(await screen.findByRole('tab', { name: CHILDREN_METIN.detay.sekmeler.aidat }));

    expect(screen.getByText(FEES_METIN.makbuz.kolon)).toBeInTheDocument();
    expect(await screen.findByTestId('makbuz-pdf')).toBeInTheDocument();
  });
});

// G45 Faz 2 Görev 10 — "Evraklar" sekmesi (CocukEvrakKarti) + Genel
// sekmesindeki eksik-belge rozeti. Sayfa açılışında Genel rozeti için
// complianceQuery fetchDocumentCompliance'ı çağırır; Evraklar sekmesine
// geçilince İKİNCİ bir çağrı YAPILMAZ, veri önbellekten gelir.
describe('ChildDetailPage — evraklar sekmesi + Genel eksik-belge rozeti (Görev 10)', () => {
  it('"Evraklar" sekme başlığı görünür; Genel sekmesi sayfa açılışında fetchDocumentCompliance\'ı ÇAĞIRIR (rozet için); Evraklar sekmesine geçilince İKİNCİ bir çağrı YAPILMAZ (AYNI sorgu anahtarı → önbellekten gelir)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchDocumentCompliance.mockResolvedValue(
      documentCompliance([documentChildRow({ eksikSayisi: 0, gerekliSayisi: 1, tamamSayisi: 1 })]),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi })).toBeInTheDocument();
    // Genel sekmesi — sekmeye hiç girilmeden, sayfa açılışında ÇAĞRILIR.
    await waitFor(() => expect(mockedFetchDocumentCompliance).toHaveBeenCalledWith('org-1'));
    expect(mockedFetchDocumentCompliance).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi }));
    // Eksiksiz fixture → mühür rozeti CocukEvrakKarti'nin gerçekten VERİYİ
    // (önbellekten) aldığını kanıtlar.
    expect(await screen.findByText(DOCUMENTS_METIN.cocuk.muhurMetni)).toBeInTheDocument();
    // P3 — documentKeys.compliance PAYLAŞILDIĞI için ikinci bir ağ çağrısı YOK.
    expect(mockedFetchDocumentCompliance).toHaveBeenCalledTimes(1);
  });

  it('eksiksiz çocukta mühür rozeti basılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchDocumentCompliance.mockResolvedValue(
      documentCompliance([
        documentChildRow({
          eksikSayisi: 0,
          gerekliSayisi: 2,
          tamamSayisi: 2,
          belgeler: [
            documentBelge({ docType: 'acil-durum-formu', durum: 'onaylandi' }),
            documentBelge({ docType: 'veli-sozlesmesi', kisaEtiket: 'Sözleşme', durum: 'onaylandi' }),
          ],
        }),
      ]),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi }));

    expect(await screen.findByText(DOCUMENTS_METIN.cocuk.muhurMetni)).toBeInTheDocument();
    expect(screen.getByText(DOCUMENTS_METIN.cocuk.ilerlemeMetni(2, 2))).toBeInTheDocument();
  });

  it('Genel sekmesinde eksik belge rozeti görünür (sekmeye hiç girmeden)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchDocumentCompliance.mockResolvedValue(
      documentCompliance([documentChildRow({ eksikSayisi: 3, gerekliSayisi: 5, tamamSayisi: 2 })]),
    );
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(await screen.findByText('3 belge eksik')).toBeInTheDocument();
    expect(screen.getByText('3 belge eksik')).toBeInTheDocument();
  });

  it('belge kartları: durum rozeti + son tarih + teslim tarihi + düzeltme notu render edilir; gerekli=false belge HİÇ listelenmez; Görüntüle yalnız dosyaVar iken görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchDocumentCompliance.mockResolvedValue(
      documentCompliance([
        documentChildRow({
          eksikSayisi: 1,
          gerekliSayisi: 2,
          tamamSayisi: 1,
          belgeler: [
            documentBelge({
              docType: 'acil-durum-formu',
              kisaEtiket: 'Acil Durum',
              durum: 'duzeltme_istendi',
              notMetni: 'Fotoğraf bulanık, yeniden yükle.',
              sonTarih: '2026-09-10',
              teslimTarihi: '2026-08-05',
              dosyaVar: true,
            }),
            // Kural 2 — bu çocuk için istenmeyen (gerekli=false) belge HİÇ
            // görünmemeli (özel eğitimi olmayan çocukta RAM raporu emsali).
            documentBelge({
              docType: 'ram-heyet-raporu',
              kisaEtiket: 'RAM Raporu',
              gerekli: false,
              durum: 'bekleniyor',
              dosyaVar: false,
            }),
            // Düzeltme turu 1 (Minor #3) — `dosyaVar` guard'ı: bu belge
            // gerekli VE dosyaVar:false (henüz yüklenmemiş) — Görüntüle
            // GÖRÜNMEMELİ.
            documentBelge({
              docType: 'veli-sozlesmesi',
              kisaEtiket: 'Sözleşme',
              durum: 'bekleniyor',
              dosyaVar: false,
              sonTarih: null,
              teslimTarihi: null,
            }),
          ],
        }),
      ]),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi }));

    expect(await screen.findByText('Acil Durum')).toBeInTheDocument();
    expect(screen.getByText(BELGE_DURUM_ETIKETLERI.duzeltme_istendi)).toBeInTheDocument();
    expect(screen.getByText('Son tarih: 10.09.2026')).toBeInTheDocument();
    expect(screen.getByText('Teslim tarihi: 05.08.2026')).toBeInTheDocument();
    expect(screen.getByText('Fotoğraf bulanık, yeniden yükle.')).toBeInTheDocument();
    // "Sözleşme" kartı listelenir (gerekli=true) ama dosyaVar=false olduğundan
    // Görüntüle düğmesi TAŞIMAZ — toplamda TEK Görüntüle düğmesi olmalı
    // (Acil Durum'unki), Sözleşme'ninki DEĞİL.
    expect(screen.getByText('Sözleşme')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: DOCUMENTS_METIN.yukleme.goruntule })).toHaveLength(1);
    // Kural 2 kanıtı.
    expect(screen.queryByText('RAM Raporu')).not.toBeInTheDocument();
  });

  it('hata: mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    // Genel sekmesinin eksik-rozet sorgusu (complianceQuery) AYNI queryKey'i
    // (documentKeys.compliance) paylaşır: sorgu sayfa açılışında atılır ve
    // reddedilir; Evraklar sekmesi aynı hatalı sorguyu gösterir.
    mockedFetchDocumentCompliance.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi }));

    const tekrarDene = await screen.findByRole(
      'button',
      { name: DOCUMENTS_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchDocumentCompliance.mockResolvedValue(
      documentCompliance([documentChildRow({ eksikSayisi: 0, gerekliSayisi: 1, tamamSayisi: 1 })]),
    );
    await user.click(tekrarDene);

    await screen.findByText(DOCUMENTS_METIN.cocuk.muhurMetni);
  });

  // Düzeltme turu 1 (Important #2) — CocukEvrakKarti'nin dört dalından
  // (isPending → Skeleton, isError → EmptyState, !satir → EmptyState,
  // içerik) yalnız isError ve içerik daha önce sınanmıştı; isPending ve
  // !satir HİÇ tetiklenmemişti. `yükleniyor/hata` describe'ındaki AYNI
  // kalıp: `mockReturnValue(new Promise(() => {}))` (hiç çözülmeyen söz)
  // + `.animate-pulse` seçicisi (Skeleton'ın kendisi metin/rol taşımıyor).
  it('sorgu yüklenirken (isPending) iskelet gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchDocumentCompliance.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const user = userEvent.setup();
    const { container } = renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi }));

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByText(DOCUMENTS_METIN.cocuk.muhurMetni)).not.toBeInTheDocument();
  });

  // `!satir` — roster'da bu çocuğun satırı YOK (silinmiş/başka kampüs/
  // eşleşme kaybı sınır durumu). Fixture bilerek `child-1` DIŞINDA bir
  // childId taşıyor ki `.find((s) => s.childId === childId)` `undefined`
  // dönsün; ekran ÇÖKMEDEN "boş" EmptyState'i göstermeli.
  it('roster çocuğu içermiyorsa (!satir) boş-durum EmptyState\'i gösterir, ekran ÇÖKMEZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchDocumentCompliance.mockResolvedValue(
      documentCompliance([documentChildRow({ childId: 'child-baska' })]),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi }));

    expect(await screen.findByText(DOCUMENTS_METIN.cocuk.bos.baslik)).toBeInTheDocument();
    expect(screen.getByText(DOCUMENTS_METIN.cocuk.bos.aciklama)).toBeInTheDocument();
    expect(screen.queryByText(DOCUMENTS_METIN.cocuk.muhurMetni)).not.toBeInTheDocument();
  });
});

describe('ChildDetailPage — yükleniyor/hata', () => {
  it('yüklenirken iskelet gösterir', () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { container } = renderPage();

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: CHILDREN_METIN.detay.duzenle })).not.toBeInTheDocument();
  });

  it('sorgu hatasında mesaj + "Tekrar dene" gösterir; tıklayınca yeniden dener', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const tekrarDene = await screen.findByRole(
      'button',
      { name: CHILDREN_METIN.hata.tekrarDene },
      { timeout: 3000 },
    );

    mockedFetchChildDetail.mockResolvedValue(childDetail());
    await user.click(tekrarDene);

    await screen.findByText('Zeynep Aydın');
  });
});

// getChildPhotoUrl HİÇ çağrılmadığını doğrular (fixture'larda photoUrl her
// zaman null — signed URL sorgusu `enabled: Boolean(photoPath)` ile kapalı
// kalmalı, gereksiz ağ çağrısı olmamalı).
describe('ChildDetailPage — foto signed URL sorgusu', () => {
  it('photoUrl null iken getChildPhotoUrl ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail({ photoUrl: null }));
    renderPage();

    await screen.findByText('Zeynep Aydın');
    expect(mockedGetChildPhotoUrl).not.toHaveBeenCalled();
  });
});

// G46 Dalga D Görev D2 — "Evraklar" sekmesindeki kart-üstü "Formu hazırla"
// düğmesi (CocukEvrakKarti'nin `onFormuHazirla` prop'u, Görev D1). Modal BU DOSYADA import EDİLMEZ (P3) — rotada lazy mount edilir;
// bu yüzden burada yalnız düğmenin görünürlük kuralı VE tıklamanın gerçekten
// `fetchRegistrationFormData`'yı tetikleyip `kayit-formu-onizleme`'yi
// (`findByTestId` — lazy Suspense) görünür kıldığı doğrulanır; modalın KENDİ
// davranışı (sekmeler/yazdırma/teslim/TCKN logu) tests/features/kayit-formu-
// modal.test.tsx'in konusu, burada TEKRARLANMAZ.
describe('ChildDetailPage — Formu hazırla (G46 Dalga D)', () => {
  it('"Evraklar" sekmesinde acil-durum-formu kartında "Formu hazırla" düğmesi VAR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchDocumentCompliance.mockResolvedValue(
      documentCompliance([documentChildRow({ belgeler: [documentBelge({ docType: 'acil-durum-formu' })] })]),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi }));

    expect(await screen.findByRole('button', { name: DOCUMENTS_METIN.kayitFormu.formuHazirla })).toBeInTheDocument();
  });

  it('katalogdaki kayıt-formu OLMAYAN bir slug (asi-karti) kartında "Formu hazırla" düğmesi YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchDocumentCompliance.mockResolvedValue(
      documentCompliance([
        documentChildRow({ belgeler: [documentBelge({ docType: 'asi-karti', kisaEtiket: 'Aşı Kartı' })] }),
      ]),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi }));
    await screen.findByText('Aşı Kartı');

    expect(screen.queryByRole('button', { name: DOCUMENTS_METIN.kayitFormu.formuHazirla })).not.toBeInTheDocument();
  });

  it('veli-sozlesmesi kartında "Formu hazırla" düğmesi VAR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchDocumentCompliance.mockResolvedValue(
      documentCompliance([
        documentChildRow({ belgeler: [documentBelge({ docType: 'veli-sozlesmesi', kisaEtiket: 'Sözleşme' })] }),
      ]),
    );
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi }));

    expect(await screen.findByRole('button', { name: DOCUMENTS_METIN.kayitFormu.formuHazirla })).toBeInTheDocument();
  });

  it('düğmeye tıkla → fetchRegistrationFormData çağrılır ve kayit-formu-onizleme (lazy modal) görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedFetchDocumentCompliance.mockResolvedValue(
      documentCompliance([documentChildRow({ belgeler: [documentBelge({ docType: 'acil-durum-formu' })] })]),
    );
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Zeynep Aydın');
    await user.click(screen.getByRole('tab', { name: DOCUMENTS_METIN.cocuk.sekmeBasligi }));
    await user.click(await screen.findByRole('button', { name: DOCUMENTS_METIN.kayitFormu.formuHazirla }));

    // Suspense + lazy — modal içeriği bir tick SONRA gelir.
    await screen.findByTestId('kayit-formu-onizleme');
    await waitFor(() =>
      expect(mockedFetchRegistrationFormData).toHaveBeenCalledWith('org-1', 'acil-durum-formu', ['child-1']),
    );
  });
});
