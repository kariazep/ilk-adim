// apps/web/tests/features/resmi-yazi.test.tsx
// Dalga 4 (operasyon) Görev 14 — ResmiYaziModal (OfficialDocumentPrintModal
// klonu). child-form.test.tsx İLE AYNI kalıp: bileşen DOĞRUDAN (router'sız)
// render edilir, bağımlı feature API'leri modül-seviyesinde mock'lanır
// (documents.test.tsx'teki importOriginal kısmi-mock kalıbı AYNEN).
//
// Önizleme İKİ KEZ render edilir (ekran + `data-print-area` yazdırma kopyası
// — belge-govde.tsx başlık yorumu) — bu yüzden metin sorguları HER ZAMAN
// `data-testid="belge-onizleme"` (ekran kopyası) İÇİNDE `within()` ile
// YAPILIR, aksi halde "birden fazla eleman bulundu" hatası alınır.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, within, waitFor } from '@testing-library/react';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ChildDetail } from '../../src/features/children/api';
import type { DocumentCompliance, DocumentBelgeHucresi } from '../../src/features/documents/api';
import type { HealthProfileRow } from '../../src/features/health/api';
import type { ChildFeeSummary } from '../../src/features/fees/api';
import { DOCUMENT_TYPE_SLUGS } from '@shared/documents';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/auth/hooks/use-profile', () => ({ useProfile: vi.fn() }));
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return { ...actual, fetchChildDetail: vi.fn() };
});
vi.mock('../../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/documents/api')>();
  return { ...actual, fetchDocumentCompliance: vi.fn() };
});
vi.mock('../../src/features/health/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/health/api')>();
  return { ...actual, fetchHealthProfile: vi.fn(), fetchHealthSummary: vi.fn() };
});
vi.mock('../../src/features/fees/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/fees/api')>();
  return { ...actual, fetchChildFees: vi.fn() };
});
vi.mock('../../src/features/communication/api', () => ({ logCommunication: vi.fn() }));
// Y5-6 — "Okul müdürü" adı okul bilgisinden (fetchOrganization) okunur.
vi.mock('../../src/features/settings/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/settings/api')>();
  return { ...actual, fetchOrganization: vi.fn() };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { useProfile } from '../../src/features/auth/hooks/use-profile';
import { fetchChildDetail } from '../../src/features/children/api';
import { fetchDocumentCompliance } from '../../src/features/documents/api';
import { fetchHealthProfile, fetchHealthSummary, EMPTY_HEALTH_PROFILE } from '../../src/features/health/api';
import { fetchChildFees } from '../../src/features/fees/api';
import { logCommunication } from '../../src/features/communication/api';
import { fetchOrganization, type OrganizationDetails } from '../../src/features/settings/api';
import { OFFICIAL_LETTER_METIN, DOC_TYPE_YETKILI_ROLU } from '../../src/features/official-letter/messages';
import { ResmiYaziModal, type ResmiYaziModalProps } from '../../src/features/official-letter/components/resmi-yazi-modal';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { UI_METIN } from '../../src/components/ui/messages';
import { MASAUSTU_METIN } from '../../src/features/masaustu/messages';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseProfile = vi.mocked(useProfile);
const mockedFetchChildDetail = vi.mocked(fetchChildDetail);
const mockedFetchDocumentCompliance = vi.mocked(fetchDocumentCompliance);
const mockedFetchHealthProfile = vi.mocked(fetchHealthProfile);
const mockedFetchHealthSummary = vi.mocked(fetchHealthSummary);
const mockedFetchChildFees = vi.mocked(fetchChildFees);
const mockedLogCommunication = vi.mocked(logCommunication);
const mockedFetchOrganization = vi.mocked(fetchOrganization);

// Y5-6 — oturumdaki hesabın adı (useProfile sahtesi) AYIRT EDİCİ bir değerdir;
// hiçbir belge türünde görünmemelidir (K-Y5-3 (a)).
const HESAP_ADI = 'Zeynep Öğretmen';
const MUDUR_ADI = 'Hatice Müdür';

function okulFixture(overrides: Partial<OrganizationDetails> = {}): OrganizationDetails {
  return {
    id: 'org-1',
    name: 'Demo Anaokulu',
    phone: null,
    address: null,
    city: 'İstanbul',
    logoUrl: null,
    principalName: MUDUR_ADI,
    ...overrides,
  };
}

function membership(role: Membership['role'] = 'owner'): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null },
  };
}

function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const m = membership(role);
  return { status: 'ready', memberships: [m], organization: m, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

function childFixture(overrides: Partial<ChildDetail> = {}): ChildDetail {
  return {
    id: 'child-1',
    firstName: 'Ada',
    lastName: 'Yılmaz',
    birthDate: '2021-03-15',
    gender: 'female',
    photoUrl: null,
    photoConsent: true,
    specialEducation: false,
    enrollmentDate: '2025-09-01',
    status: 'active',
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    createdAt: '2025-08-01T00:00:00Z',
    guardians: [
      {
        guardianId: 'g-1',
        // G22 Faz 5 — ChildGuardianDetail.childGuardianId (child_guardians
        // satır id'si, guardian_id'DEN FARKLI — bkz. features/children/api.ts).
        childGuardianId: 'cg-1',
        fullName: 'Ayşe Yılmaz',
        phone: '5551234567',
        email: 'ayse@test.com',
        relation: 'anne',
        isPrimary: true,
        canPickup: true,
        isEmergencyContact: true,
        // G22 Faz 4 — ChildGuardianDetail'in YENİ alanları (bkz. features/
        // children/api.ts).
        isLegalRepresentative: true,
        receivesNotifications: true,
        emergencyPriority: null,
        notes: null,
        // G22 Faz 5 — address (yalnız-yazma alanının okuma tarafı, bkz.
        // features/children/api.ts).
        address: null,
        courtOrder: null,
      },
    ],
    ...overrides,
  };
}

// G45 E13 (Görev 10) — belge etiketleri artık VERİDEN gelir; DOCUMENT_TYPE_
// SLUGS (9 slug) yalnız fikstür ÜRETİMİ için kullanılır (brief'in "beş test
// dosyası fikstür olarak kullanmaya devam edecek" listesi AYNEN). Bu bileşen
// artık fetchDocumentCompliance (DocumentCompliance: {satirlar, ozet}) tüketir.
function belgeFixture(docType: string, sira: number, tamam: boolean): DocumentBelgeHucresi {
  return {
    docType,
    etiket: docType,
    kisaEtiket: docType,
    aciklama: null,
    zorunluluk: 'zorunlu',
    yenileme: 'tek_seferlik',
    dosyaIzinli: true,
    sira,
    gerekli: true,
    durum: tamam ? 'teslim_edildi' : 'bekleniyor',
    eksik: !tamam,
    geciken: false,
    yenilenmeli: false,
    sonTarih: '2026-01-01',
    teslimTarihi: tamam ? '2025-09-01' : null,
    notMetni: null,
    dosyaVar: tamam,
  };
}

// İnceleme düzeltmesi (Important #1) — `gerekli:false` bir belge SQL
// invariant'ına göre (`eksik = gerekli AND (...)`, get_document_compliance
// migration'ı) HER ZAMAN `eksik:false` taşır, teslim durumundan bağımsız.
// `ekBelgeler` bu durumu simüle etmek için kullanılır (ör. özel eğitimli
// OLMAYAN bir çocuk için kosullu/ozel_egitim türü ram-heyet-raporu).
function complianceFixture(tamamSlugs: string[] = [], ekBelgeler: DocumentBelgeHucresi[] = []): DocumentCompliance {
  const belgeler = [
    ...DOCUMENT_TYPE_SLUGS.map((slug, i) => belgeFixture(slug, i, tamamSlugs.includes(slug))),
    ...ekBelgeler,
  ];
  const eksikSayisi = belgeler.filter((b) => b.eksik).length;
  const gerekliSayisi = belgeler.filter((b) => b.gerekli).length;
  return {
    satirlar: [
      {
        childId: 'child-1',
        ad: 'Ada',
        soyad: 'Yılmaz',
        classId: 'class-1',
        sinif: 'Kelebekler',
        sinifRenk: null,
        specialEducation: false,
        gerekliSayisi,
        tamamSayisi: gerekliSayisi - eksikSayisi,
        eksikSayisi,
        gecikenSayisi: 0,
        belgeler,
      },
    ],
    ozet: { toplam: 1, eksiksiz: eksikSayisi === 0 ? 1 : 0, eksik: eksikSayisi === 0 ? 0 : 1, geciken: 0, oran: 1 },
  };
}

function healthProfileFixture(overrides: Partial<HealthProfileRow> = {}): HealthProfileRow {
  return {
    ...EMPTY_HEALTH_PROFILE,
    allergies: ['sut'],
    illnesses: ['astim'],
    dietNotes: 'Glutensiz beslenme',
    medicationNotes: 'Ventolin gerekirse',
    emergencyNotes: 'Acilde 112 aranır',
    ...overrides,
  };
}

function feeSummaryFixture(overrides: Partial<ChildFeeSummary> = {}): ChildFeeSummary {
  return {
    openInvoices: [],
    recentPayments: [
      {
        id: 'pay-1',
        amount: 1500,
        paidAt: '2026-08-01',
        method: 'transfer',
        invoiceDueDate: '2026-08-01',
        receivedByName: null,
      },
    ],
    ...overrides,
  };
}

// G20 Faz 6 (ön adım) — bu bileşen artık useLocations() çağırıyor
// (resmi-yazi-modal.tsx'in belge-govde.tsx'e kampusEtiketi beslemesi).
// Varsayılan TEK kampüs (diğer route/bileşen testlerindeki AYNI kalıp) —
// mevcut testlerin HİÇBİRİ kampüs davranışını doğrulamıyor, yalnız akışın
// kırılmaması için gerçekçi bir context değeri sağlanır.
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

function renderModal(props: Partial<ResmiYaziModalProps> = {}, queryClient = createQueryClient()) {
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <ResmiYaziModal
        open
        onOpenChange={vi.fn()}
        orgId="org-1"
        childId="child-1"
        defaultType="ogrenci_kayit"
        {...props}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  mockedUseProfile.mockReturnValue({ fullName: HESAP_ADI, status: 'ready' });
  mockedFetchOrganization.mockResolvedValue(okulFixture());
  mockedFetchChildDetail.mockResolvedValue(childFixture());
  mockedFetchDocumentCompliance.mockResolvedValue(complianceFixture());
  mockedFetchHealthProfile.mockResolvedValue(healthProfileFixture());
  mockedFetchHealthSummary.mockResolvedValue({ specialCondition: null, rizaVar: true });
  mockedFetchChildFees.mockResolvedValue(feeSummaryFixture());
  mockedLogCommunication.mockResolvedValue('log-1');
});

describe('ResmiYaziModal — ogrenci_kayit (gerçek-mock veri)', () => {
  it('kimlik + veli bilgileri + Evrak Teslim Çizelgesi işaretleri render eder', async () => {
    mockedFetchDocumentCompliance.mockResolvedValue(complianceFixture(['anne-foto', 'asi-karti']));
    renderModal({ defaultType: 'ogrenci_kayit' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    // Kimlik/veli bilgileri — ilk sorgu `findAllByText` (queryler HENÜZ
    // pending olabilir, iskelet önce render edilir; sonraki sorgular
    // React'in state güncellemesini zaten YANSITMIŞ olur).
    expect((await within(onizleme).findAllByText('Ada Yılmaz')).length).toBeGreaterThan(0);
    // "Ayşe Yılmaz" veli tablosunda VE imza bloğunda (TAAHHÜT EDEN/VELİ
    // BEYANI) iki kez görünür — kaynağın signature block'unun her belge
    // türünde `student.parentName` göstermesiyle AYNI ilke.
    expect(within(onizleme).getAllByText(/Ayşe Yılmaz/).length).toBeGreaterThanOrEqual(2);
    expect(within(onizleme).getByText('5551234567')).toBeInTheDocument();
    // Çizelge: 2/9 teslim edildi (G45 E13 — dokuz varsayılan tür tohumu,
    // brief AYNEN "[X]/[ ] işaretleri").
    expect(within(onizleme).getByText('Evrak Teslim Çizelgesi (2 / 9 Tamamlandı)')).toBeInTheDocument();
    // RTL'nin varsayılan normalleştiricisi ardışık boşlukları TEK boşluğa
    // indirir (metin İÇİNDEKİ "[   ]" "[ ]" olur) — kaçınmak için regex.
    expect(within(onizleme).getAllByText(/Teslim Edildi/)).toHaveLength(2);
    expect(within(onizleme).getAllByText(/Eksik Evrak/)).toHaveLength(7);
  });

  // İnceleme düzeltmesi (Important #1) — kök neden: `eksik = gerekli AND
  // (durum not in (...) OR yenilenmeli)` (get_document_compliance SQL'i);
  // `gerekli=false` olan HER satırda `eksik` HER ZAMAN false'tur, teslim
  // durumundan bağımsız. Eski kod `teslimEdildi: !b.eksik` yazdığından, özel
  // eğitimli OLMAYAN bir çocuk için kosullu/ozel_egitim türü (ör. ram-heyet-
  // raporu) hiç yüklenmemişken resmî belgede "Teslim Edildi ✓" basıyordu.
  // Düzeltme: (a) `teslimEdildi` artık `durum` alanının kendisinden
  // ('teslim_edildi'/'onaylandi' TAMAM) türetiliyor, (b) çizelge yalnız
  // `gerekli=true` satırları listeliyor — bu çocuk için zorunlu OLMAYAN bir
  // türü resmî kayıt belgesinde hiç GÖSTERMEMEK tercih edildi (get_guardian_
  // documents'ın aynı ilkesiyle tutarlı, bkz. resmi-yazi-modal.tsx yorumu).
  it('gerekli OLMAYAN (kosullu, koşulu sağlanmayan) bir belge çizelgede HİÇ görünmez ve "Teslim Edildi" YAZMAZ', async () => {
    const gerekliDegilBelge: DocumentBelgeHucresi = {
      docType: 'ram-heyet-raporu',
      etiket: 'RAM Heyet Raporu',
      kisaEtiket: 'RAM Raporu',
      aciklama: null,
      zorunluluk: 'kosullu',
      yenileme: 'yillik',
      dosyaIzinli: true,
      sira: 99,
      gerekli: false, // çocuk özel eğitimli DEĞİL — SQL bu türü hiç zorunlu saymıyor.
      durum: 'bekleniyor', // hiç yüklenmemiş.
      eksik: false, // SQL invariant: gerekli=false ⇒ eksik HER ZAMAN false.
      geciken: false,
      yenilenmeli: false,
      sonTarih: '2026-01-01',
      teslimTarihi: null,
      notMetni: null,
      dosyaVar: false,
    };
    mockedFetchDocumentCompliance.mockResolvedValue(complianceFixture([], [gerekliDegilBelge]));
    renderModal({ defaultType: 'ogrenci_kayit' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    // Çizelge yalnız 9 varsayılan (gerekli=true) türü sayar — ek, gerekli
    // olmayan tür payda/pay'a HİÇ girmez.
    await within(onizleme).findByText('Evrak Teslim Çizelgesi (0 / 9 Tamamlandı)');
    // Gerekli olmayan türün etiketi çizelgede HİÇ görünmez (filtrelendi).
    expect(within(onizleme).queryByText('RAM Heyet Raporu')).not.toBeInTheDocument();
    // Dolaylı ama kesin kanıt: "Teslim Edildi" hiç görünmüyor (hiçbir belge
    // teslim edilmedi) — eski hatalı kod burada en az 1 "Teslim Edildi"
    // (gerekli olmayan tür için, yanlışlıkla) üretirdi.
    expect(within(onizleme).queryAllByText(/Teslim Edildi/)).toHaveLength(0);
  });

  // İnceleme düzeltmesi (Important #1, Round 2) — Round 1'in `teslimEdildi:
  // durum === 'teslim_edildi' || durum === 'onaylandi'` düzeltmesi YENİ bir
  // hata açmıştı: SQL'in tanımı (20260903140000_g45_uyum_duzeltme.sql:121)
  // `eksik = gerekli AND (durum not in (...) OR yenilenmeli)` — `yenilenmeli`
  // (yıllık bir belge önceki eğitim yılından kalmışsa) `durum='teslim_edildi'`
  // OLSA BİLE `eksik=true` üretir; yalnız `durum`a bakan kod bunu gözden
  // kaçırıp yenilenmesi gereken bir belgeyi de "Teslim Edildi ✓" basıyordu.
  // Doğru çözüm `teslimEdildi: !b.eksik`e (filtre KORUNARAK) geri dönmekti —
  // `gerekli` filtresi uygulandıktan SONRA SQL'in tanımı `eksik = durum not in
  // (...) OR yenilenmeli` olarak sadeleşir, yani `!eksik` tam istenen anlamı
  // (teslim edilmiş VE yenilenmeye ihtiyacı olmayan) taşır.
  it('yenilenmesi gereken bir belge (durum=teslim_edildi ama yenilenmeli=true) "Teslim Edildi" YAZMAZ', async () => {
    const yenilenecekBelge: DocumentBelgeHucresi = {
      docType: 'yenilenmeli-test',
      etiket: 'Yenilenmesi Gereken Belge',
      kisaEtiket: 'Yenilenecek',
      aciklama: null,
      zorunluluk: 'zorunlu',
      yenileme: 'yillik',
      dosyaIzinli: true,
      sira: 100,
      gerekli: true,
      durum: 'teslim_edildi', // önceki eğitim yılından kalma teslim.
      yenilenmeli: true, // bu eğitim yılı için henüz YENİLENMEDİ.
      // SQL invariant: eksik = gerekli AND (durum not in (...) OR yenilenmeli)
      //              = true AND (false OR true) = true.
      eksik: true,
      geciken: false,
      sonTarih: '2026-01-01',
      teslimTarihi: '2024-09-01',
      notMetni: null,
      dosyaVar: true,
    };
    mockedFetchDocumentCompliance.mockResolvedValue(complianceFixture([], [yenilenecekBelge]));
    renderModal({ defaultType: 'ogrenci_kayit' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    // gerekli=true olduğundan çizelgede GÖRÜNÜR (filtrelenmez) — 9 varsayılan
    // + bu belge = 10 gerekli tür, hiçbiri tamam değil.
    await within(onizleme).findByText('Evrak Teslim Çizelgesi (0 / 10 Tamamlandı)');
    expect(within(onizleme).getByText('Yenilenmesi Gereken Belge')).toBeInTheDocument();
    // Kritik iddia: "Teslim Edildi" HİÇ geçmiyor — yenilenmeli=true olduğu
    // için SQL bu satırı "eksik" sayıyor, resmî belge de öyle göstermeli.
    expect(within(onizleme).queryAllByText(/Teslim Edildi/)).toHaveLength(0);
    expect(within(onizleme).getAllByText(/Eksik Evrak/)).toHaveLength(10);
  });

  // Pozitif ikiz — negatif assert'in (yukarıdaki test) tek başına sahte yeşil
  // olmadığını kanıtlar: AYNI durum='teslim_edildi', yalnız yenilenmeli=false
  // olan bir belge GERÇEKTEN "Teslim Edildi" YAZMALI.
  it('gerçekten güncel teslim edilmiş bir belge (durum=teslim_edildi, yenilenmeli=false) "Teslim Edildi" YAZAR', async () => {
    const tamamlanmisBelge: DocumentBelgeHucresi = {
      docType: 'yenilenmeli-test-tamam',
      etiket: 'Güncel Teslim Edilmiş Belge',
      kisaEtiket: 'Güncel',
      aciklama: null,
      zorunluluk: 'zorunlu',
      yenileme: 'yillik',
      dosyaIzinli: true,
      sira: 100,
      gerekli: true,
      durum: 'teslim_edildi',
      yenilenmeli: false, // bu eğitim yılı için GEÇERLİ.
      // SQL invariant: eksik = gerekli AND (durum not in (...) OR yenilenmeli)
      //              = true AND (false OR false) = false.
      eksik: false,
      geciken: false,
      sonTarih: '2026-01-01',
      teslimTarihi: '2025-09-01',
      notMetni: null,
      dosyaVar: true,
    };
    mockedFetchDocumentCompliance.mockResolvedValue(complianceFixture([], [tamamlanmisBelge]));
    renderModal({ defaultType: 'ogrenci_kayit' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    await within(onizleme).findByText('Evrak Teslim Çizelgesi (1 / 10 Tamamlandı)');
    expect(within(onizleme).getByText('Güncel Teslim Edilmiş Belge')).toBeInTheDocument();
    expect(within(onizleme).getAllByText(/Teslim Edildi/)).toHaveLength(1);
    expect(within(onizleme).getAllByText(/Eksik Evrak/)).toHaveLength(9);
  });
});

// G22 Faz 5 (task-5-brief §4) — alıcı zinciri: yasal temsilci (birincil
// öncelikli) → birincil → '—'. aidat_makbuzu türü seçildi çünkü BelgeGovde
// bu türde veliAdi'yi TEK bir yerde (BelgeSatiri "Veli" satırı + imza bloğu)
// gösterir — ogrenci_kayit'in TÜM veliler tablosundan FARKLI, bu yüzden
// "hangi isim seçildi" ayrımı burada net görünür (diğer velinin adı HİÇ
// görünmemeli).
describe('ResmiYaziModal — alıcı zinciri (G22 Faz 5)', () => {
  it('yasal temsilci birincilden FARKLI kişi ise yasal temsilcinin adı gösterilir', async () => {
    mockedFetchChildDetail.mockResolvedValue(
      childFixture({
        guardians: [
          {
            guardianId: 'g-1',
            childGuardianId: 'cg-1',
            fullName: 'Birincil Anne',
            phone: '5551234567',
            email: 'anne@test.com',
            relation: 'anne',
            isPrimary: true,
            canPickup: true,
            isEmergencyContact: true,
            isLegalRepresentative: false,
            receivesNotifications: true,
            emergencyPriority: null,
            notes: null,
            address: null,
            courtOrder: null,
          },
          {
            guardianId: 'g-2',
            childGuardianId: 'cg-2',
            fullName: 'Yasal Vasi',
            phone: '5559876543',
            email: null,
            relation: 'vasi',
            isPrimary: false,
            canPickup: true,
            isEmergencyContact: false,
            isLegalRepresentative: true,
            receivesNotifications: true,
            emergencyPriority: null,
            notes: null,
            address: null,
            courtOrder: null,
          },
        ],
      }),
    );
    mockedFetchChildFees.mockResolvedValue(feeSummaryFixture());
    renderModal({ defaultType: 'aidat_makbuzu' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    expect((await within(onizleme).findAllByText('Yasal Vasi')).length).toBeGreaterThan(0);
    expect(within(onizleme).queryByText('Birincil Anne')).not.toBeInTheDocument();
  });

  it('yasal temsilci yoksa birincil velinin adı gösterilir', async () => {
    mockedFetchChildDetail.mockResolvedValue(
      childFixture({
        guardians: [
          {
            guardianId: 'g-1',
            childGuardianId: 'cg-1',
            fullName: 'Sadece Birincil',
            phone: '5551234567',
            email: 'anne@test.com',
            relation: 'anne',
            isPrimary: true,
            canPickup: true,
            isEmergencyContact: true,
            isLegalRepresentative: false,
            receivesNotifications: true,
            emergencyPriority: null,
            notes: null,
            address: null,
            courtOrder: null,
          },
          {
            guardianId: 'g-2',
            childGuardianId: 'cg-2',
            fullName: 'Diğer Veli',
            phone: '5559876543',
            email: null,
            relation: 'baba',
            isPrimary: false,
            canPickup: true,
            isEmergencyContact: false,
            isLegalRepresentative: false,
            receivesNotifications: true,
            emergencyPriority: null,
            notes: null,
            address: null,
            courtOrder: null,
          },
        ],
      }),
    );
    mockedFetchChildFees.mockResolvedValue(feeSummaryFixture());
    renderModal({ defaultType: 'aidat_makbuzu' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    expect((await within(onizleme).findAllByText('Sadece Birincil')).length).toBeGreaterThan(0);
    expect(within(onizleme).queryByText('Diğer Veli')).not.toBeInTheDocument();
  });

  it('hiç veli yoksa (uç durum) "—" gösterilir', async () => {
    mockedFetchChildDetail.mockResolvedValue(childFixture({ guardians: [] }));
    mockedFetchChildFees.mockResolvedValue(feeSummaryFixture());
    renderModal({ defaultType: 'aidat_makbuzu' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    expect((await within(onizleme).findAllByText('Ada Yılmaz')).length).toBeGreaterThan(0);
    expect(within(onizleme).getAllByText('—').length).toBeGreaterThan(0);
  });
});

describe('ResmiYaziModal — saglik_bilgi (gerçek-mock veri + rıza-yok "—")', () => {
  it('rıza VARSA alerji/hastalık rozetleri + diyet/ilaç/acil notları render eder', async () => {
    mockedFetchHealthSummary.mockResolvedValue({ specialCondition: null, rizaVar: true });
    renderModal({ defaultType: 'saglik_bilgi' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    expect(await within(onizleme).findByText('Süt / Laktoz')).toBeInTheDocument();
    expect(within(onizleme).getByText('Astım')).toBeInTheDocument();
    expect(within(onizleme).getByText('Glutensiz beslenme')).toBeInTheDocument();
    expect(within(onizleme).getByText('Ventolin gerekirse')).toBeInTheDocument();
    expect(within(onizleme).getByText('Acilde 112 aranır')).toBeInTheDocument();
    expect(within(onizleme).queryByText(OFFICIAL_LETTER_METIN.saglikBilgi.rizaYokUyari)).not.toBeInTheDocument();
  });

  it('rıza YOKSA alanlar "—" gösterir (brief AYNEN — gerçek veri basılmaz)', async () => {
    mockedFetchHealthSummary.mockResolvedValue({ specialCondition: null, rizaVar: false });
    renderModal({ defaultType: 'saglik_bilgi' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    expect(await within(onizleme).findByText(OFFICIAL_LETTER_METIN.saglikBilgi.rizaYokUyari)).toBeInTheDocument();
    // Gerçek alerji/hastalık/not verisi EKRANDA (ve basılıda) GÖRÜNMEZ.
    expect(within(onizleme).queryByText('Süt / Laktoz')).not.toBeInTheDocument();
    expect(within(onizleme).queryByText('Glutensiz beslenme')).not.toBeInTheDocument();
    expect(within(onizleme).queryByText('Ventolin gerekirse')).not.toBeInTheDocument();
    expect(within(onizleme).queryByText('Acilde 112 aranır')).not.toBeInTheDocument();
    // "—" en az 4 kez (alerji/hastalık/diyet/ilaç/acil alanlarının hepsi).
    expect(within(onizleme).getAllByText('—').length).toBeGreaterThanOrEqual(4);
  });
});

// Y6-7 kartı K-Y6-20 envanter 6, G8 — masaüstünde disk şifrelemesi açık değilken "Sağlık Bilgi Formu" türü
// seçilemez; bu türe açılırsa önizleme "kilitli" durumunu gösterir ve sağlık sorgusu atılmaz. Öbür üç tür çalışır.
describe('ResmiYaziModal — sağlık kilidi (Y6-7)', () => {
  function sahteKopru(ilk: DiskSifrelemeDurumu) {
    let durum = ilk;
    window.ilkadim = {
      diskSifreleme: vi.fn(async () => durum),
      diskSifrelemeYenile: vi.fn(async () => durum),
    } as unknown as IlkadimKoprusu;
    return { degistir: (yeni: DiskSifrelemeDurumu) => (durum = yeni) };
  }
  const M = OFFICIAL_LETTER_METIN.modal;
  const turDugmesi = (t: keyof typeof M.tur) =>
    within(screen.getByRole('group', { name: M.turBaslik })).getByRole('button', { name: new RegExp(M.tur[t].etiket) });

  afterEach(() => {
    delete window.ilkadim;
  });

  it('envanter 6: kilitliyken sağlık formu seçilemez; öbür üç tür seçilir ve önizlenir', async () => {
    sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    const user = userEvent.setup();
    renderModal();
    const onizleme = await screen.findByTestId('belge-onizleme');
    await waitFor(() => expect(turDugmesi('saglik_bilgi')).toBeDisabled());
    expect(screen.getByText(MASAUSTU_METIN.diskSifreleme.secenekKilitli)).toBeInTheDocument();
    for (const t of ['ogrenci_kayit', 'aidat_makbuzu', 'kvkk_acik_riza'] as const) {
      expect(turDugmesi(t)).toBeEnabled();
    }
    await user.click(turDugmesi('kvkk_acik_riza'));
    expect(turDugmesi('kvkk_acik_riza')).toHaveAttribute('aria-pressed', 'true');
    await user.click(turDugmesi('ogrenci_kayit'));
    expect((await within(onizleme).findAllByText('Ayşe Yılmaz')).length).toBeGreaterThan(0);
    expect(mockedFetchHealthProfile).not.toHaveBeenCalled();
    expect(mockedFetchHealthSummary).not.toHaveBeenCalled();
  });

  it('envanter 6: sağlık formu türüyle açılırsa önizleme kilitli, sağlık sorgusu yok, yazdırma kapalı', async () => {
    sahteKopru({ durum: 'kilitli', neden: 'okunamadi' });
    renderModal({ defaultType: 'saglik_bilgi' });
    const onizleme = await screen.findByTestId('belge-onizleme');
    expect(await within(onizleme).findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    expect(within(onizleme).queryByText('Süt / Laktoz')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: new RegExp(M.yazdirButon) })).toBeDisabled();
    expect(screen.queryByTestId('belge-yazdirma')).not.toBeInTheDocument();
    expect(mockedFetchHealthProfile).not.toHaveBeenCalled();
    expect(mockedFetchHealthSummary).not.toHaveBeenCalled();
  });

  it('kilit kalkınca sağlık formu önizlemesi gelir', async () => {
    const kopru = sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    renderModal({ defaultType: 'saglik_bilgi' });
    const onizleme = await screen.findByTestId('belge-onizleme');
    expect(await within(onizleme).findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    kopru.degistir({ durum: 'acik' });
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(await within(onizleme).findByText('Süt / Laktoz')).toBeInTheDocument();
    expect(turDugmesi('saglik_bilgi')).toBeEnabled();
  });
});

describe('ResmiYaziModal — aidat_makbuzu (gerçek-mock veri + tutar-yazıyla)', () => {
  it('son ödeme kaydından bilgi gridi + tutar tablosu + tutarYaziyla render eder', async () => {
    mockedFetchChildFees.mockResolvedValue(
      feeSummaryFixture({
        recentPayments: [
          {
            id: 'pay-1',
            amount: 1500,
            paidAt: '2026-08-01',
            method: 'transfer',
            invoiceDueDate: '2026-08-01',
            receivedByName: null,
          },
        ],
      }),
    );
    renderModal({ defaultType: 'aidat_makbuzu' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    expect(await within(onizleme).findByText('Banka Havalesi / EFT')).toBeInTheDocument();
    expect(within(onizleme).getAllByText(/1\.500,00/).length).toBeGreaterThan(0);
    expect(within(onizleme).getByText(/Bin Beş Yüz Türk Lirası/)).toBeInTheDocument();
    expect(within(onizleme).queryByText(OFFICIAL_LETTER_METIN.aidatMakbuzu.odemeYokUyari)).not.toBeInTheDocument();
  });

  it('hiç ödeme yoksa dürüst uyarı gösterir, tutar sıfır kabul edilir (kaynağın rastgele varsayılanı YOK)', async () => {
    mockedFetchChildFees.mockResolvedValue(feeSummaryFixture({ recentPayments: [] }));
    renderModal({ defaultType: 'aidat_makbuzu' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    expect(await within(onizleme).findByText(OFFICIAL_LETTER_METIN.aidatMakbuzu.odemeYokUyari)).toBeInTheDocument();
    expect(within(onizleme).getByText('Sıfır Türk Lirası')).toBeInTheDocument();
  });
});

describe('ResmiYaziModal — kvkk_acik_riza (T4, ıslak imzalı form — 13 unsur)', () => {
  it('yazdırma başlığı sözleşmesi: DOC_TYPE_BASLIK ayrı bir h1, Konu ayrı bir satır', async () => {
    renderModal({ defaultType: 'kvkk_acik_riza' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    expect(
      await within(onizleme).findByRole('heading', { name: 'KİŞİSEL VERİLERİN İŞLENMESİNE İLİŞKİN AÇIK RIZA FORMU' }),
    ).toBeInTheDocument();
    expect(
      within(onizleme).getByText('Kişisel Verilerin İşlenmesine İlişkin Açık Rıza Formu'),
    ).toBeInTheDocument();
  });

  it('13 unsurun tamamı render edilir: ayrı aydınlatma-okudum teyidi, iki veri kategorisi, onay/onay-vermiyorum çiftleri, geri alma hakkı, gizlilik notu', async () => {
    renderModal({ defaultType: 'kvkk_acik_riza' });
    const M = OFFICIAL_LETTER_METIN.kvkkAcikRiza;

    const onizleme = await screen.findByTestId('belge-onizleme');
    // ① ayrı başlık + ② yalnız "okudum/bilgilendirildim" (rıza DEĞİL).
    expect(await within(onizleme).findByText(M.aydinlatmaTeyit)).toBeInTheDocument();
    expect(within(onizleme).queryByText(/kabul ediyorum/i)).not.toBeInTheDocument();
    // ③④ her kategori AYRI kalem + kendi amacı.
    for (const kategori of M.kategoriler) {
      expect(within(onizleme).getByText(kategori.baslik)).toBeInTheDocument();
      expect(within(onizleme).getByText(kategori.amac)).toBeInTheDocument();
    }
    // ⑥⑦ "Onay veriyorum/vermiyorum" simetrik, kategori sayısı kadar tekrarlı.
    expect(within(onizleme).getAllByText(M.onayVeriyorum)).toHaveLength(M.kategoriler.length);
    expect(within(onizleme).getAllByText(M.onayVermiyorum)).toHaveLength(M.kategoriler.length);
    expect(within(onizleme).getByText(M.rizaVermemeNotu)).toBeInTheDocument();
    // ⑪ kimlik alanları (öğrenci adı + veli sıfatı + TCKN blank).
    expect(within(onizleme).getByText(M.veliSifatiEtiket)).toBeInTheDocument();
    expect(within(onizleme).getByText(M.tcknEtiket)).toBeInTheDocument();
    // ⑫ geri alma hakkı — "gayri kabili rücu" YASAKLI ifadesi YOK.
    expect(within(onizleme).getByText(M.geriAlmaMetni)).toBeInTheDocument();
    expect(within(onizleme).queryByText(/gayri kabili rücu/i)).not.toBeInTheDocument();
    // ⑬ gizlilik dereceli belge notu.
    expect(within(onizleme).getByText(M.gizlilikNotu)).toBeInTheDocument();
  });

  it('önceden işaretli hiçbir checkbox/onay YOK — form yalnız statik metin+☐ karakteri basar (input/checkbox rolü sıfır)', async () => {
    renderModal({ defaultType: 'kvkk_acik_riza' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    await within(onizleme).findByText(OFFICIAL_LETTER_METIN.kvkkAcikRiza.aydinlatmaTeyit);
    expect(within(onizleme).queryAllByRole('checkbox')).toHaveLength(0);
    expect(within(onizleme).queryAllByRole('textbox')).toHaveLength(0);
  });
});

describe('ResmiYaziModal — Yazdır/Kopyala gerçek eylemlerdir', () => {
  it('"Yazdır / PDF" window.print çağırır + log_type=resmi_yazi action=yazdirildi', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderModal({ defaultType: 'ogrenci_kayit' });

    await screen.findByTestId('belge-onizleme');
    await user.click(screen.getByRole('button', { name: OFFICIAL_LETTER_METIN.modal.yazdirButon }));

    expect(printSpy).toHaveBeenCalled();
    await waitFor(() =>
      expect(mockedLogCommunication).toHaveBeenCalledWith(
        'org-1',
        'resmi_yazi',
        'yazdirildi',
        expect.any(String),
        expect.any(String),
        1,
      ),
    );
    // Yazdırma kopyası da (print-only sibling) aynı anda DOM'dadır.
    expect(screen.getByTestId('belge-yazdirma')).toBeInTheDocument();
  });

  it('"Kopyala" panoya gövde metnini kopyalar + action=kopyalandi loglar', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    renderModal();

    await screen.findByTestId('belge-onizleme');
    await user.type(screen.getByLabelText(OFFICIAL_LETTER_METIN.modal.govdeEtiket), 'Kopyalanacak metin.');

    await user.click(screen.getByRole('button', { name: OFFICIAL_LETTER_METIN.modal.kopyalaButon }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Kopyalanacak metin.');
    await screen.findByText(OFFICIAL_LETTER_METIN.modal.kopyalandiBanner);
    await waitFor(() =>
      expect(mockedLogCommunication).toHaveBeenCalledWith(
        'org-1',
        'resmi_yazi',
        'kopyalandi',
        expect.any(String),
        expect.any(String),
        1,
      ),
    );
  });

  it('log_communication HATA verirse Yazdır akışını BLOKLAMAZ (window.print yine çalışır + uyarı toast)', async () => {
    mockedLogCommunication.mockRejectedValue(new Error('yetkisiz'));
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderModal();

    await screen.findByTestId('belge-onizleme');
    await user.click(screen.getByRole('button', { name: OFFICIAL_LETTER_METIN.modal.yazdirButon }));

    expect(printSpy).toHaveBeenCalled();
    await screen.findByText(OFFICIAL_LETTER_METIN.modal.logHata);
  });
});

// Y5-6 (K-Y5-3 (a), K-Y5-18 (a)) — imza bloğundaki yetkili adı hesabın
// profilinden DEĞİL: Aidat Makbuzu'nda son ödemenin "Tahsil eden" adı, öbür üç
// türde okulun "Okul müdürü" adı. Ad boşsa ad SATIRI çizilmez; başlık ve
// "Yetkili İmza" durur. Önizleme ekran kopyasında ölçülür (dosya başı yorumu).
function yetkiliBlogu(onizleme: HTMLElement): HTMLElement {
  const alt = within(onizleme).getByText(OFFICIAL_LETTER_METIN.belge.yetkiliImzaAlt);
  const blok = alt.parentElement;
  if (!blok) throw new Error('yetkili imza bloğu bulunamadı');
  return blok;
}

// Y7-5 kartı P2-4 — yetkili adı boşken ad satırının yerinde aynı sınıflarla boş, `aria-hidden` bir satır durur:
// veli ve yetkili sütunlarının satır sayısı eşit kalır (imzalar aynı hizada). Görünen metin değişmez.
function gorunenMetin(blok: HTMLElement): string {
  return Array.from(blok.children)
    .filter((c) => c.getAttribute('aria-hidden') !== 'true')
    .map((c) => c.textContent ?? '')
    .join('');
}

function bosAdSatiriVar(blok: HTMLElement) {
  const veliBlogu = blok.previousElementSibling as HTMLElement;
  expect(blok.children).toHaveLength(veliBlogu.children.length);
  const gizli = blok.querySelectorAll('p[aria-hidden="true"]');
  expect(gizli).toHaveLength(1);
  expect(gizli[0]!.textContent!.trim()).toBe('');
  expect(gizli[0]!.className).toBe(veliBlogu.children[2]!.className);
}

describe('ResmiYaziModal — yetkili imza adı (Y5-6)', () => {
  it('müdür adı doluyken Öğrenci Kayıt Formu imza bloğunda ad görünür; boş satır yok, iki sütun eşit', async () => {
    renderModal({ defaultType: 'ogrenci_kayit' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    await within(onizleme).findAllByText('Ada Yılmaz');
    const blok = yetkiliBlogu(onizleme);
    expect(within(blok).getByText(MUDUR_ADI)).toBeInTheDocument();
    expect(within(blok).getByText(DOC_TYPE_YETKILI_ROLU.ogrenci_kayit)).toBeInTheDocument();
    expect(blok.querySelectorAll('[aria-hidden="true"]')).toHaveLength(0);
    expect(blok.children).toHaveLength((blok.previousElementSibling as HTMLElement).children.length);
  });

  it('müdür adı boşken ad yazılmaz, yerinde boş satır durur; "—" ve "undefined" yazılmaz; başlık ve "Yetkili İmza" durur', async () => {
    mockedFetchOrganization.mockResolvedValue(okulFixture({ principalName: null }));
    renderModal({ defaultType: 'ogrenci_kayit' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    await within(onizleme).findAllByText('Ada Yılmaz');
    const blok = yetkiliBlogu(onizleme);
    expect(gorunenMetin(blok)).toBe(`${DOC_TYPE_YETKILI_ROLU.ogrenci_kayit}${OFFICIAL_LETTER_METIN.belge.yetkiliImzaAlt}`);
    expect(blok.textContent).not.toContain('—');
    expect(blok.textContent).not.toContain('undefined');
    bosAdSatiriVar(blok);
  });

  it('müdür adı yalnız boşluksa da ad yazılmaz, yerinde boş satır durur', async () => {
    mockedFetchOrganization.mockResolvedValue(okulFixture({ principalName: '   ' }));
    renderModal({ defaultType: 'kvkk_acik_riza' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    await within(onizleme).findAllByText(/Ada Yılmaz/);
    bosAdSatiriVar(yetkiliBlogu(onizleme));
  });

  it('Aidat Makbuzu son ödemenin receivedByName değerini basar (müdür adını değil)', async () => {
    mockedFetchChildFees.mockResolvedValue(
      feeSummaryFixture({
        recentPayments: [
          {
            id: 'pay-1',
            amount: 1500,
            paidAt: '2026-08-01',
            method: 'transfer',
            invoiceDueDate: '2026-08-01',
            receivedByName: 'Kasa Görevlisi',
          },
        ],
      }),
    );
    renderModal({ defaultType: 'aidat_makbuzu' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    await within(onizleme).findByText('Banka Havalesi / EFT');
    const blok = yetkiliBlogu(onizleme);
    expect(within(blok).getByText('Kasa Görevlisi')).toBeInTheDocument();
    expect(within(onizleme).queryByText(MUDUR_ADI)).not.toBeInTheDocument();
  });

  it('Aidat Makbuzu\'nda tahsil eden boşken ad yazılmaz (boş satır durur) ve müdür adı onun yerine YAZILMAZ', async () => {
    mockedFetchChildFees.mockResolvedValue(
      feeSummaryFixture({
        recentPayments: [
          {
            id: 'pay-1',
            amount: 1500,
            paidAt: '2026-08-01',
            method: 'transfer',
            invoiceDueDate: '2026-08-01',
            receivedByName: null,
          },
        ],
      }),
    );
    renderModal({ defaultType: 'aidat_makbuzu' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    await within(onizleme).findByText('Banka Havalesi / EFT');
    const blok = yetkiliBlogu(onizleme);
    bosAdSatiriVar(blok);
    expect(gorunenMetin(blok)).toBe(`${DOC_TYPE_YETKILI_ROLU.aidat_makbuzu}${OFFICIAL_LETTER_METIN.belge.yetkiliImzaAlt}`);
    expect(within(onizleme).queryByText(MUDUR_ADI)).not.toBeInTheDocument();
  });

  it.each(['ogrenci_kayit', 'saglik_bilgi', 'aidat_makbuzu', 'kvkk_acik_riza'] as const)(
    'oturumdaki hesabın adı %s türünde görünmez (ad alanları boşken de)',
    async (tur) => {
      mockedFetchOrganization.mockResolvedValue(okulFixture({ principalName: null }));
      renderModal({ defaultType: tur });

      const onizleme = await screen.findByTestId('belge-onizleme');
      await within(onizleme).findByText(OFFICIAL_LETTER_METIN.belge.yetkiliImzaAlt);
      expect(within(onizleme).queryByText(new RegExp(HESAP_ADI))).not.toBeInTheDocument();
      expect(screen.queryByText(new RegExp(HESAP_ADI))).not.toBeInTheDocument();
    },
  );

  it('okul bilgisi sorgusu hata verirse pencere hata durumunu gösterir; "Tekrar dene" sorguyu yeniden çalıştırır', async () => {
    mockedFetchOrganization.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderModal({ defaultType: 'ogrenci_kayit' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    const tekrar = await within(onizleme).findByRole(
      'button',
      { name: OFFICIAL_LETTER_METIN.modal.tekrarDene },
      { timeout: 3000 },
    );
    expect(within(onizleme).getByText(OFFICIAL_LETTER_METIN.modal.hataBaslik)).toBeInTheDocument();
    const oncekiCagri = mockedFetchOrganization.mock.calls.length;
    mockedFetchOrganization.mockResolvedValue(okulFixture());
    await user.click(tekrar);
    await waitFor(() => expect(mockedFetchOrganization.mock.calls.length).toBeGreaterThan(oncekiCagri));
    expect(await within(onizleme).findByText(MUDUR_ADI)).toBeInTheDocument();
  });

  it('okul bilgisi yüklenirken önizleme iskelet gösterir (belge çizilmez)', async () => {
    mockedFetchOrganization.mockReturnValue(new Promise(() => {}));
    renderModal({ defaultType: 'ogrenci_kayit' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    await waitFor(() => expect(mockedFetchChildDetail).toHaveBeenCalled());
    // Çocuk ve belge sorguları çözülse de okul bilgisi beklenirken imza bloğu çizilmez.
    await new Promise((r) => setTimeout(r, 50));
    expect(within(onizleme).queryByText(OFFICIAL_LETTER_METIN.belge.yetkiliImzaAlt)).not.toBeInTheDocument();
    expect(mockedFetchOrganization).toHaveBeenCalledWith('org-1');
  });
});

// G20 Faz 6 (ön adım) — resmi-yazi-modal.tsx artık belge-govde.tsx'in
// kampusEtiketi prop'unu besliyor (5C'de eklenmiş ama besleyeni yoktu).
// Önizleme İKİ KEZ render edildiğinden (dosya başı yorumu) assert HER ZAMAN
// `within('belge-onizleme')` ile yapılır — aksi halde "birden fazla eleman"
// hatası alınır.
describe('ResmiYaziModal — kampüs üst bilgisi (G20 Faz 6)', () => {
  it('2+ kampüs + "Tüm kampüsler" seçiliyken önizlemede kampüs etiketi görünür', async () => {
    mockedUseLocations.mockReturnValue(
      locationValue({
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
          {
            id: 'loc-2',
            organizationId: 'org-1',
            name: 'Bahçelievler',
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
        activeLocationId: 'all',
        canSelectAll: true,
      }),
    );
    renderModal({ defaultType: 'ogrenci_kayit' });

    const onizleme = await screen.findByTestId('belge-onizleme');
    expect(await within(onizleme).findByText('Tüm kampüsler')).toBeInTheDocument();
  });
});
