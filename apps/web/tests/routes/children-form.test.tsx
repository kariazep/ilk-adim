// apps/web/tests/routes/children-form.test.tsx
// /children/new + /children/:childId/edit (Aşama 8 Görev 7) — GuardiansForm +
// KVKK foto bölümü child-form.tsx İÇİNE gömülü olarak buradan dolaylı test
// edilir (ayrı guardians-form.test.tsx/photo-section.test.tsx YOK — brief'in
// tek test dosyası kararı). api katmanı children-list.test.tsx/classes-
// detail.test.tsx kalıbıyla (importOriginal) kısmen mock'lanır:
// fetchChildDetail/upsertChild sahtelenir (upsertChild'ın camelCase→
// snake_case dönüşümü zaten tests/features/children-api.test.ts'te (G4)
// birebir doğrulandı — burada YALNIZ route'un doğru UpsertChildPayload'ı
// kurup çağırdığı test edilir), childrenKeys/mapChildError GERÇEK kalır.
//
// DatePicker (create submit + hata testleri) — create modunda
// birthDate BOŞ başlar (route defaultValues), takvim değer verilmeden
// açılınca gerçek sistem saatinin ayına açılır (react-day-picker
// varsayılanı) — bu YÜRÜTME GÜNÜNE göre değişken olur ve testi kırılgan
// kılardı. `vi.setSystemTime` (fake timers AÇILMADAN — yalnız `Date.*`/
// `new Date()` sahtelenir, userEvent'in kendi zamanlayıcıları GERÇEK kalır,
// tests/ui/date-picker.test.tsx'teki AYNI sabit tarih: 15 Temmuz 2026) ile
// takvimin Temmuz 2026'yı göstermesi sağlanır, sonra 20 Temmuz seçilir.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { ClassSummary } from '../../src/features/classes/api';
import type { ChildDetail } from '../../src/features/children/api';
import type { ConsentRow } from '../../src/features/privacy/api';

// G22 Faz 5 — guardians-form.tsx'in relation Select'i (vasi fieldset
// testleri) jsdom'da pointer-capture/scrollIntoView polyfilleri gerektiriyor
// (children-list.test.tsx/transport.test.tsx İLE AYNI dosya-yerel kalıp —
// bu dosyada ÖNCEDEN hiçbir Select etkileşimi YOKTU).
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

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/children/api')>();
  return {
    ...actual,
    fetchChildDetail: vi.fn(),
    upsertChild: vi.fn(),
    // İnceleme düzeltmesi (Important) — "Kaldır" testi PhotoSection'ın
    // removeMutation'ını GERÇEKTEN tetikliyor; setChildPhoto/getChildPhotoUrl
    // mock'lanmazsa gerçek supabase istemcisi (ağ çağrısı) devreye girerdi.
    setChildPhoto: vi.fn(),
    getChildPhotoUrl: vi.fn(),
  };
});
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return {
    ...actual,
    fetchClasses: vi.fn(),
  };
});
// G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — child-form.tsx artık
// (özel eğitim switch'i için) `fetchChildConsents`'i DOĞRUDAN çağırıyor
// (HealthCard/HealthConsentCheckbox'ın AYNI privacy/api.ts çağrısı, health-
// card.tsx'in kendi self-contained kalıbı) — bu dosya ÖNCEDEN privacy/api'yi
// hiç mock'lamıyordu (o modül yalnız HealthCard/HealthConsentCheckbox'ın
// İÇİNDE tüketiliyordu); mock'lanmazsa gerçek supabase istemcisi tetiklenirdi
// (tests/features/child-form.test.tsx İLE AYNI mock kalıbı).
vi.mock('../../src/features/privacy/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/privacy/api')>();
  return {
    ...actual,
    fetchChildConsents: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { fetchChildDetail, upsertChild, setChildPhoto, getChildPhotoUrl, childrenKeys } from '../../src/features/children/api';
import { fetchClasses } from '../../src/features/classes/api';
import { fetchChildConsents } from '../../src/features/privacy/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { CHILDREN_METIN, mapChildError } from '../../src/features/children/messages';
import ChildFormPage from '../../src/routes/children/form';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchChildDetail = vi.mocked(fetchChildDetail);
const mockedUpsertChild = vi.mocked(upsertChild);
const mockedSetChildPhoto = vi.mocked(setChildPhoto);
const mockedGetChildPhotoUrl = vi.mocked(getChildPhotoUrl);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedFetchChildConsents = vi.mocked(fetchChildConsents);

const SABIT_TARIH = new Date(2026, 6, 15); // date-picker.test.tsx İLE AYNI: 15 Temmuz 2026 Çarşamba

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

function sinif(overrides: Partial<ClassSummary> = {}): ClassSummary {
  return {
    id: 'class-1',
    name: 'Kelebekler',
    ageGroup: '3-4 yaş',
    capacity: 15,
    academicYear: '2026-2027',
    shift: 'sabah',
    colorIndex: 1,
    childCount: 10,
    teachers: [],
    ...overrides,
  };
}

function childDetail(overrides: Partial<ChildDetail> = {}): ChildDetail {
  return {
    id: 'existing-1',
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
    guardians: [
      {
        // childFormSchema.guardianId `.uuid()` — 'g-1' gibi kısa bir kimlik
        // görünmez şekilde reddedilirdi (alan hiçbir FormField'da GÖSTERİLMEZ,
        // bu yüzden hata aria-invalid'e YANSIMAZ — submit sessizce engellenir,
        // bu bulguyla düzeltildi). Gerçekçi bir UUID kullanılmalı.
        guardianId: 'a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d',
        // G22 Faz 5 — child_guardians satır id'si (guardian_id'DEN FARKLI);
        // bu ekranın odağı DEĞİL, fixture tip uyumu için.
        childGuardianId: 'cg-1',
        fullName: 'Ayşe Aydın',
        phone: '05551234567',
        email: null,
        relation: 'anne',
        isPrimary: true,
        canPickup: true,
        isEmergencyContact: true,
        // G22 Faz 4 — ChildGuardianDetail'in YENİ alanları; bu ekranın odağı
        // DEĞİL, fixture tip uyumu için (routes/children/form.tsx'in prefill
        // haritalaması artık bu iki alanı da AKTARIYOR — bkz. o dosyadaki G22
        // yorumu).
        isLegalRepresentative: true,
        receivesNotifications: true,
        emergencyPriority: null,
        notes: null,
        // G22 Faz 5 — address (yalnız-yazma alanının okuma tarafı).
        address: null,
        courtOrder: null,
      },
    ],
    ...overrides,
  };
}

// G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — özel eğitim switch'inin
// rıza fikstürü (tests/features/child-form.test.tsx'in AYNI kalıbı).
function consentRow(overrides: Partial<ConsentRow> = {}): ConsentRow {
  return {
    id: 'consent-1',
    consentType: 'health_data',
    granted: true,
    textVersion: 'v0-taslak',
    channel: 'panel',
    grantedAt: '2026-08-01T10:00:00.000Z',
    revokedAt: null,
    ...overrides,
  };
}

function renderPage(initialPath: string, queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/children/new', element: <ChildFormPage /> },
      { path: '/children/:childId/edit', element: <ChildFormPage /> },
      { path: '/children/:childId', element: <p>Çocuk Detayı Sayfası</p> },
    ],
    { initialEntries: [initialPath] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

// FormField Label'ları RHF `name` yolunu paylaşmaz (ör. "Ad" kısa etiketi
// "Ad Soyad" veli etiketinin İÇİNDE substring olarak geçer) — getByLabelText
// `{exact:false}` bu yüzden "Ad"/"Soyad" için BELİRSİZ (birden fazla eşleşme).
// Input'un RHF `name` özniteliği (`{...field}` yayılımından gelir) BENZERSİZ
// olduğundan alan doğrudan bununla bulunur (Select/DatePicker'da name YOK —
// onlar zaten çakışmayan etiketler, getByLabelText'te kalır).
function alanGetir(isim: string): HTMLElement {
  const el = document.querySelector(`[name="${isim}"]`);
  if (!el) throw new Error(`"${isim}" adlı alan bulunamadı`);
  return el as HTMLElement;
}

// Test 1/6'nın ortak akışı: temel alanlar + tek veli satırı + takvimden tarih.
async function gecerliFormuDoldur(user: ReturnType<typeof userEvent.setup>) {
  await user.type(alanGetir('firstName'), 'Ali');
  await user.type(alanGetir('lastName'), 'Yılmaz');

  // SABIT_TARIH (15 Temmuz 2026) — takvim "bugün"ün bulunduğu ayı (Temmuz
  // 2026) açar; seçilen gün SABIT_TARIH'TEN ÖNCE olmalı (childFormSchema'nın
  // isFutureDate kontrolü de AYNI sahte `Date`'i okur — 20'si SEÇİLİRSE
  // "gelecekte" sayılıp submit REDDEDİLİRDİ, bu bulguyla düzeltildi).
  const tarihTetik = screen.getByLabelText(CHILDREN_METIN.form.alanlar.birthDate.etiket, { exact: false });
  await user.click(tarihTetik);
  await screen.findByRole('grid');
  await user.click(screen.getByRole('button', { name: '6 Temmuz 2026 Pazartesi' }));
  await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

  await user.type(alanGetir('guardians.0.fullName'), 'Ayşe Yılmaz');
  await user.type(alanGetir('guardians.0.phone'), '05551234567');

  // G22 Faz 5 — guardians-form.tsx'in Faz 4 aynasını söktüğü değişikliğin
  // AYNI ürün sonucu (task-5-report.md'de ayrıca not düşüldü): tek-satırlık
  // create akışında "Yasal Temsilci" kutusu ARTIK varsayılan işaretli
  // GELMİYOR (false, schema'nın KENDİ .default(false)'i) — geçerli bir
  // submit için kullanıcı bunu BİLEREK işaretlemeli, aksi halde childFormSchema
  // superRefine'ın "en az bir yasal temsilci" hatası submit'i engeller.
  await user.click(
    screen.getByRole('checkbox', { name: CHILDREN_METIN.veliler.alanlar.isLegalRepresentative.etiket }),
  );
}

beforeEach(() => {
  // classes-list.test.tsx'teki AYNI gerekçe — kalıcı mock implementasyonlarının
  // testler-arası sızıntısına karşı.
  vi.resetAllMocks();
});

afterEach(() => {
  // create-submit/hata testlerinin `vi.setSystemTime` ile sahtelediği
  // `Date`'i sonraki testlere SIZDIRMAMAK için.
  vi.useRealTimers();
});

describe('ChildFormPage — oluştur', () => {
  it('geçerli submit: upsertChild doğru UpsertChildPayload ile çağrılır (guardians dahil) + list invalidate (SPY) + detaya navigasyon', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedUpsertChild.mockResolvedValue('child-99');
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage('/children/new', queryClient);

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    vi.setSystemTime(SABIT_TARIH);
    await gecerliFormuDoldur(user);
    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.form.kaydet }));

    await waitFor(() => expect(mockedUpsertChild).toHaveBeenCalledTimes(1));
    expect(mockedUpsertChild).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-1',
        childId: undefined,
        firstName: 'Ali',
        lastName: 'Yılmaz',
        birthDate: '2026-07-06',
        status: 'active',
        guardians: [
          expect.objectContaining({
            fullName: 'Ayşe Yılmaz',
            phone: '05551234567',
            relation: 'anne',
            isPrimary: true,
            canPickup: false,
            isEmergencyContact: false,
          }),
        ],
      }),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'children', 'list'] });
    await screen.findByText('Çocuk Detayı Sayfası');
  });

  it('gecersiz_durum hatası → Türkçe toast gösterir, navigasyon OLMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedUpsertChild.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    renderPage('/children/new');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    vi.setSystemTime(SABIT_TARIH);
    await gecerliFormuDoldur(user);
    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.form.kaydet }));

    await screen.findByText(mapChildError(new Error('gecersiz_durum')));
    expect(screen.queryByText('Çocuk Detayı Sayfası')).not.toBeInTheDocument();
  });
});

describe('ChildFormPage — düzenle', () => {
  it('mevcut değerler forma gelir + submit upsertChild\'ı childId\'li çağırır + detail+list invalidate (SPY)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([sinif()]);
    mockedFetchChildDetail.mockResolvedValue(childDetail());
    mockedUpsertChild.mockResolvedValue('existing-1');
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage('/children/existing-1/edit', queryClient);

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    expect(alanGetir('firstName')).toHaveValue('Zeynep');
    expect(alanGetir('lastName')).toHaveValue('Aydın');
    expect(alanGetir('guardians.0.fullName')).toHaveValue('Ayşe Aydın');
    expect(mockedFetchChildDetail).toHaveBeenCalledWith('org-1', 'existing-1');

    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.form.kaydet }));

    await waitFor(() => expect(mockedUpsertChild).toHaveBeenCalledTimes(1));
    expect(mockedUpsertChild).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-1', childId: 'existing-1', firstName: 'Zeynep' }),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: childrenKeys.detail('org-1', 'existing-1') });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['org', 'org-1', 'children', 'list'] });
    await screen.findByText('Çocuk Detayı Sayfası');
  });
});

describe('ChildFormPage — veliler (GuardiansForm)', () => {
  it('primary radio davranışı: "Veli Ekle" sonrası 2. satır işaretlenince 1. satır false olur', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage('/children/new');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    const baslangic = screen.getAllByRole('radio', { name: CHILDREN_METIN.veliler.birincil });
    expect(baslangic).toHaveLength(1);
    expect(baslangic[0]).toHaveAttribute('data-state', 'checked');

    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.veliler.veliEkle }));
    const ikiSatir = screen.getAllByRole('radio', { name: CHILDREN_METIN.veliler.birincil });
    expect(ikiSatir).toHaveLength(2);
    expect(ikiSatir[0]).toHaveAttribute('data-state', 'checked');
    expect(ikiSatir[1]).toHaveAttribute('data-state', 'unchecked');

    await user.click(ikiSatir[1]);

    await waitFor(() =>
      expect(screen.getAllByRole('radio', { name: CHILDREN_METIN.veliler.birincil })[1]).toHaveAttribute(
        'data-state',
        'checked',
      ),
    );
    expect(screen.getAllByRole('radio', { name: CHILDREN_METIN.veliler.birincil })[0]).toHaveAttribute(
      'data-state',
      'unchecked',
    );
  });

  it('"Kaldır" tıklanan satır diziden düşer, diğer satır KORUNUR', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage('/children/new');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.veliler.veliEkle }));

    const isimAlanlari = screen.getAllByLabelText(CHILDREN_METIN.veliler.alanlar.fullName.etiket, {
      exact: false,
    });
    expect(isimAlanlari).toHaveLength(2);
    await user.type(isimAlanlari[1], 'İkinci Veli');

    const kaldirButonlari = screen.getAllByRole('button', { name: CHILDREN_METIN.veliler.veliKaldir });
    expect(kaldirButonlari).toHaveLength(2);
    await user.click(kaldirButonlari[0]);

    const kalan = screen.getAllByLabelText(CHILDREN_METIN.veliler.alanlar.fullName.etiket, { exact: false });
    expect(kalan).toHaveLength(1);
    expect(kalan[0]).toHaveValue('İkinci Veli');
  });

  // G22 Faz 5 fix turu 1 (Opus incelemesi MINOR 6, regresyon kilidi #1) —
  // task-5-brief §0-a bulgu 2'nin (classes-step.tsx'in "boş → undefined"
  // tuzak-önlemi) UI seviyesinde doğrulanması: alan doldurulup SONRA
  // TEMİZLENİRSE ham '' değeri RHF state'inde KALMAZ (undefined'a çevrilir)
  // — aksi halde ZodOptional ham '' değerini geçirmez: trSayi ön-işlemi onu
  // undefined'a çevirir, pipe içindeki z.number()'a düşer ve TAM_SAYI_HATA
  // ("Geçerli bir tam sayı girin") submit'i YANLIŞLIKLA ve SESSİZCE engellerdi
  // (alan opsiyonel olduğu için kullanıcı hiçbir zaman doldurmayı DÜŞÜNMEZDİ).
  it('emergencyPriority doldurulup TEMİZLENİRSE (\'\'→undefined) submit ENGELLENMEZ; "pozitif olmalı" hatası ÇIKMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedUpsertChild.mockResolvedValue('child-99');
    const user = userEvent.setup();
    renderPage('/children/new');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    vi.setSystemTime(SABIT_TARIH);
    await gecerliFormuDoldur(user);

    const acilSiraAlani = alanGetir('guardians.0.emergencyPriority');
    await user.type(acilSiraAlani, '3');
    await user.clear(acilSiraAlani);

    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.form.kaydet }));

    await waitFor(() => expect(mockedUpsertChild).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Acil durum sırası pozitif olmalı')).not.toBeInTheDocument();
    expect(screen.queryByText('Acil durum sırası tam sayı olmalı')).not.toBeInTheDocument();
    const gonderilenGuardian = mockedUpsertChild.mock.calls[0]?.[0]?.guardians[0];
    expect(gonderilenGuardian.emergencyPriority).toBeUndefined();
  });
});

// G22 Faz 5 (task-5-brief §0-a bulgu 1 — BLOKLAYICI) — Faz 4 sonrası "Vasi"
// seçili satır SESSİZCE gönderilemiyordu (zod mahkeme-üçlüsü hataları render
// yüzeyi olmayan path'lere düşüyordu). Bu describe o dalı kapatır: mahkeme
// fieldset'i + alan hatalarının satırda GERÇEKTEN görünmesi + doldurunca
// submit'in çalışması.
async function relationSec(user: ReturnType<typeof userEvent.setup>, tetik: HTMLElement, etiket: string) {
  await user.click(tetik);
  const listbox = await screen.findByRole('listbox');
  await user.click(within(listbox).getByRole('option', { name: etiket }));
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
}

describe('ChildFormPage — vasi mahkeme fieldset (G22 Faz 5)', () => {
  it('relation="vasi" seçilince mahkeme fieldset\'i görünür; başka bir yakınlıkta görünmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage('/children/new');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    expect(
      screen.queryByLabelText(CHILDREN_METIN.veliler.alanlar.courtDecisionNo.etiket, { exact: false }),
    ).not.toBeInTheDocument();

    const relationTetik = screen.getByLabelText(CHILDREN_METIN.veliler.alanlar.relation.etiket, { exact: false });
    await relationSec(user, relationTetik, CHILDREN_METIN.yakinlik.vasi);

    expect(
      screen.getByLabelText(CHILDREN_METIN.veliler.alanlar.courtDecisionDate.etiket, { exact: false }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(CHILDREN_METIN.veliler.alanlar.courtDecisionNo.etiket, { exact: false }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(CHILDREN_METIN.veliler.alanlar.courtName.etiket, { exact: false }),
    ).toBeInTheDocument();

    await relationSec(user, relationTetik, CHILDREN_METIN.yakinlik.anne);
    expect(
      screen.queryByLabelText(CHILDREN_METIN.veliler.alanlar.courtName.etiket, { exact: false }),
    ).not.toBeInTheDocument();
  });

  it('vasi seçili + mahkeme üçlüsü boş → alan hataları SATIRDA GÖRÜNÜR (submit engellenir); doldurunca submit çalışır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedUpsertChild.mockResolvedValue('child-vasi-1');
    // Başarı sonrası VasiBelgeAdimiDialog KENDİ fetchChildDetail'ini atar —
    // belge ZATEN yüklüymüş gibi kurulur ki dialog hemen kendiliğinden
    // kapanıp navigasyon yapsın (bu testin odağı doğrulama, belge adımı DEĞİL
    // — o ayrı bir describe'ın işi).
    mockedFetchChildDetail.mockResolvedValue(
      childDetail({
        id: 'child-vasi-1',
        guardians: [
          {
            guardianId: 'g-vasi',
            childGuardianId: 'cg-vasi',
            fullName: 'Vasi Kişi',
            phone: '05551112233',
            email: null,
            relation: 'vasi',
            isPrimary: true,
            canPickup: true,
            isEmergencyContact: false,
            isLegalRepresentative: true,
            receivesNotifications: true,
            emergencyPriority: null,
            notes: null,
            address: null,
            courtOrder: {
              courtDecisionDate: '2026-01-15',
              courtDecisionNo: '2026/45',
              courtName: 'Ankara 2. Aile Mahkemesi',
              documentPath: 'org-1/child-guardians/cg-1/mahkeme-karari/x.pdf',
            },
          },
        ],
      }),
    );
    const user = userEvent.setup();
    renderPage('/children/new');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    vi.setSystemTime(SABIT_TARIH);
    await user.type(alanGetir('firstName'), 'Ali');
    await user.type(alanGetir('lastName'), 'Yılmaz');
    const tarihTetik = screen.getByLabelText(CHILDREN_METIN.form.alanlar.birthDate.etiket, { exact: false });
    await user.click(tarihTetik);
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '6 Temmuz 2026 Pazartesi' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    await user.type(alanGetir('guardians.0.fullName'), 'Vasi Kişi');
    await user.type(alanGetir('guardians.0.phone'), '05551112233');
    await user.click(
      screen.getByRole('checkbox', { name: CHILDREN_METIN.veliler.alanlar.isLegalRepresentative.etiket }),
    );
    const relationTetik = screen.getByLabelText(CHILDREN_METIN.veliler.alanlar.relation.etiket, { exact: false });
    await relationSec(user, relationTetik, CHILDREN_METIN.yakinlik.vasi);

    // Mahkeme üçlüsü BOŞ bırakılır — submit dener.
    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.form.kaydet }));

    // BLOKLAYICI bulgunun kapanışı: alan hataları GERÇEKTEN görünür (Faz 4
    // ÖNCESİ bu hatalar hiçbir FormField'a bağlı olmadığından RENDER
    // YÜZEYİ YOKTU — kullanıcı ölü bir Kaydet görüyordu).
    expect(await screen.findByText('Vasi için mahkeme kararı tarihi gerekli')).toBeInTheDocument();
    expect(screen.getByText('Vasi için mahkeme karar no gerekli')).toBeInTheDocument();
    expect(screen.getByText('Vasi için mahkeme adı gerekli')).toBeInTheDocument();
    expect(mockedUpsertChild).not.toHaveBeenCalled();

    // Üçlü doldurulur.
    const courtDateTetik = screen.getByLabelText(CHILDREN_METIN.veliler.alanlar.courtDecisionDate.etiket, {
      exact: false,
    });
    await user.click(courtDateTetik);
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '6 Temmuz 2026 Pazartesi' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());
    await user.type(alanGetir('guardians.0.courtDecisionNo'), '2026/45');
    await user.type(alanGetir('guardians.0.courtName'), 'Ankara 2. Aile Mahkemesi');

    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.form.kaydet }));

    await waitFor(() => expect(mockedUpsertChild).toHaveBeenCalledTimes(1));
    expect(mockedUpsertChild).toHaveBeenCalledWith(
      expect.objectContaining({
        guardians: [
          expect.objectContaining({
            relation: 'vasi',
            courtDecisionDate: '2026-07-06',
            courtDecisionNo: '2026/45',
            courtName: 'Ankara 2. Aile Mahkemesi',
          }),
        ],
      }),
    );
  });

  // Dar varyant (task-5-brief §0-a bulgu 1 AYNEN): birincil (ve TEK yasal
  // temsilci) satır silinince kalan satır ne PRIMARY ne YASAL TEMSİLCİ'dir.
  // Radyo ile birincil DÜZELTİLEBİLİR (o ayrı bir superRefine dalı) ama bu
  // TEK BAŞINA yasal-temsilci hatasını ÇÖZMEZ — form değeri TEK kaynak
  // olduğundan (Faz 4 aynası SÖKÜLDÜ) yalnız "Yasal Temsilci" kutusu
  // işaretlenince kendiliğinden çözülür.
  it('birincil+yasal-temsilci satır silinip radyo düzeltilince BİLE yasal-temsilci hatası kalır; checkbox işaretlenince çözülür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedUpsertChild.mockResolvedValue('child-99');
    const user = userEvent.setup();
    renderPage('/children/new');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    vi.setSystemTime(SABIT_TARIH);
    await gecerliFormuDoldur(user);

    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.veliler.veliEkle }));
    await user.type(alanGetir('guardians.1.fullName'), 'İkinci Veli');
    await user.type(alanGetir('guardians.1.phone'), '05557778899');

    // 0. satırı (birincil + tek yasal temsilci) kaldır.
    await user.click(screen.getAllByRole('button', { name: CHILDREN_METIN.veliler.veliKaldir })[0]);

    // Radyoyu kalan (tek) satıra çevirerek "tam 1 birincil" hatasını düzelt.
    await user.click(screen.getByRole('radio', { name: CHILDREN_METIN.veliler.birincil }));
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: CHILDREN_METIN.veliler.birincil })).toHaveAttribute(
        'data-state',
        'checked',
      ),
    );

    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.form.kaydet }));

    expect(await screen.findByText('En az bir veli yasal temsilci olarak işaretlenmeli')).toBeInTheDocument();
    expect(mockedUpsertChild).not.toHaveBeenCalled();

    // Checkbox işaretlenince kendiliğinden çözülür.
    await user.click(
      screen.getByRole('checkbox', { name: CHILDREN_METIN.veliler.alanlar.isLegalRepresentative.etiket }),
    );
    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.form.kaydet }));

    await waitFor(() => expect(mockedUpsertChild).toHaveBeenCalledTimes(1));
  }, 15_000);
});

describe('ChildFormPage — KVKK foto bölümü', () => {
  it('photoConsent=false: Fotoğraf Yükle butonu disabled + KVKK metni görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildDetail.mockResolvedValue(childDetail({ photoConsent: false, photoUrl: null }));
    renderPage('/children/existing-1/edit');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    expect(screen.getByRole('button', { name: CHILDREN_METIN.foto.yukle })).toBeDisabled();
    expect(screen.getByText(CHILDREN_METIN.foto.kvkkMetni)).toBeInTheDocument();
  });

  // İnceleme düzeltmesi (Important, düzeltme turu) — KVKK onayı yalnız
  // EKLEMEYİ/kullanmayı kısıtlar, SİLMEYİ değil: consent geri alındığında
  // eski `photo_url` DB'de kalıcılaşabileceğinden (upsert bu alana dokunmuyor)
  // "Kaldır" HER ZAMAN erişilebilir olmalı (foto varsa) — consent'e bakılmaksızın.
  it('photoConsent=false + mevcut foto: "Fotoğrafı Kaldır" YİNE GÖRÜNÜR, tıklanınca setChildPhoto(childId, null) çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildDetail.mockResolvedValue(
      childDetail({ photoConsent: false, photoUrl: 'org-1/existing-1/foto.jpg' }),
    );
    mockedGetChildPhotoUrl.mockResolvedValue(null);
    mockedSetChildPhoto.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage('/children/existing-1/edit');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    const kaldirButonu = screen.getByRole('button', { name: CHILDREN_METIN.foto.kaldir });
    // Yükleme YİNE disabled (consent yok) — yalnız kaldırma serbest.
    expect(screen.getByRole('button', { name: CHILDREN_METIN.foto.yukle })).toBeDisabled();

    await user.click(kaldirButonu);

    await waitFor(() => expect(mockedSetChildPhoto).toHaveBeenCalledWith('existing-1', null));
    await screen.findByText(CHILDREN_METIN.foto.basariliKaldirma);
  });
});

// G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — özel eğitim switch'i.
// Yalnız DÜZENLEME modunda anlamlı: yeni bir çocuğun consents.subject_id'si
// henüz VAR OLAMAZ (child-form.tsx'in `enabled: Boolean(orgId) && Boolean(
// childId)` gerekçesi), bu yüzden hiçbir test 'create' rotasını kullanmıyor.
describe('ChildFormPage — özel eğitim işareti (K-G45-13)', () => {
  it('rıza VARKEN switch etkin ve işaretlenebiliyor', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildDetail.mockResolvedValue(childDetail({ specialEducation: false }));
    mockedFetchChildConsents.mockResolvedValue([consentRow()]);
    const user = userEvent.setup();
    renderPage('/children/existing-1/edit');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    const anahtar = await screen.findByRole('switch', { name: CHILDREN_METIN.form.ozelEgitimEtiket });
    // Düzeltme turu 2 Minor #6 (kontrolör bulgusu) — `findByRole` sağlık
    // rızası sorgusu HENÜZ ÇÖZÜLMEDEN de anahtarı BULABİLİR (element DOM'da
    // var, sadece disabled — ilk render `consentsQuery.isPending`İKEN
    // `ozelEgitimRizaVar=false` döner). `waitFor` OLMADAN hemen ardından
    // gelen `not.toBeDisabled()`, sorgu henüz çözülmemişse YANLIŞ-KIRMIZI
    // verebilirdi (flaky) — `waitFor` sorgu çözülüp switch etkinleşene kadar
    // yeniden dener.
    await waitFor(() => expect(anahtar).not.toBeDisabled());
    expect(anahtar).toHaveAttribute('data-state', 'unchecked');

    await user.click(anahtar);

    expect(anahtar).toHaveAttribute('data-state', 'checked');
  });

  it('rıza YOKKEN switch disabled ve açıklama görünüyor', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildDetail.mockResolvedValue(childDetail({ specialEducation: false }));
    mockedFetchChildConsents.mockResolvedValue([]);
    renderPage('/children/existing-1/edit');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    const anahtar = await screen.findByRole('switch', { name: CHILDREN_METIN.form.ozelEgitimEtiket });
    expect(anahtar).toBeDisabled();
    expect(screen.getByText(CHILDREN_METIN.form.ozelEgitimRizaGerekli)).toBeInTheDocument();
  });

  it('işaretlenip kaydedilince upsertChild payload\'ında special_education: true (specialEducation) gider', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildDetail.mockResolvedValue(childDetail({ specialEducation: false }));
    mockedFetchChildConsents.mockResolvedValue([consentRow()]);
    mockedUpsertChild.mockResolvedValue('existing-1');
    const user = userEvent.setup();
    renderPage('/children/existing-1/edit');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    const anahtar = await screen.findByRole('switch', { name: CHILDREN_METIN.form.ozelEgitimEtiket });
    await user.click(anahtar);

    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.form.kaydet }));

    await waitFor(() => expect(mockedUpsertChild).toHaveBeenCalledTimes(1));
    expect(mockedUpsertChild).toHaveBeenCalledWith(expect.objectContaining({ specialEducation: true }));
  });

  // C1 KAPISI (bu görevin en önemli assert'i) — düzenleme modunda ZATEN
  // işaretli (specialEducation:true) bir çocuk, switch'e HİÇ DOKUNMADAN
  // kaydedilince bayrak KORUNUR. Rıza BİLEREK YOK bırakıldı: bu test,
  // korumanın rızaya değil `detail.specialEducation`'ın defaultValues'a
  // doğru yüklenmesine bağlı olduğunu kanıtlar (mutasyon kanıtı 1 — brief
  // AYNEN — bu assert'i KIRMIZI düşürür).
  it('düzenleme modunda işaretli bir çocuk switch\'e dokunmadan kaydedilince işaret KORUNUR (C1 kapısı)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildDetail.mockResolvedValue(childDetail({ specialEducation: true }));
    mockedFetchChildConsents.mockResolvedValue([]);
    mockedUpsertChild.mockResolvedValue('existing-1');
    const user = userEvent.setup();
    renderPage('/children/existing-1/edit');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    const anahtar = await screen.findByRole('switch', { name: CHILDREN_METIN.form.ozelEgitimEtiket });
    expect(anahtar).toHaveAttribute('data-state', 'checked');

    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.form.kaydet }));

    await waitFor(() => expect(mockedUpsertChild).toHaveBeenCalledTimes(1));
    expect(mockedUpsertChild).toHaveBeenCalledWith(expect.objectContaining({ specialEducation: true }));
  });

  // Savunma-derinliği kanıtı (brief taşımıyor ama migration'ın kendi
  // "false yazmak ... kapıdan MUAF, geri alma her zaman serbest" ilkesinin
  // istemci aynası): rıza YOKKEN switch `!ozelEgitimRizaVar && !field.value`
  // ile disable edilir — mevcut değer ZATEN true İSE bu koşul false'a düşer,
  // kapatma (revoke) HİÇBİR ZAMAN kilitlenmez. Sunucunun `false yazmak kapıdan
  // MUAF` kuralıyla client tarafında SESSİZCE ÇELİŞMEMESİ için gerekli — aksi
  // halde rızası geri çekilmiş bir ailenin işareti ASLA kapatılamazdı.
  it('rıza YOKKEN, mevcut TRUE bayrağı YİNE KAPATILABİLİR (geri alma her zaman serbest)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([]);
    mockedFetchChildDetail.mockResolvedValue(childDetail({ specialEducation: true }));
    mockedFetchChildConsents.mockResolvedValue([]);
    mockedUpsertChild.mockResolvedValue('existing-1');
    const user = userEvent.setup();
    renderPage('/children/existing-1/edit');

    await screen.findByRole('button', { name: CHILDREN_METIN.form.kaydet });
    const anahtar = await screen.findByRole('switch', { name: CHILDREN_METIN.form.ozelEgitimEtiket });
    expect(anahtar).not.toBeDisabled();

    await user.click(anahtar);
    expect(anahtar).toHaveAttribute('data-state', 'unchecked');

    await user.click(screen.getByRole('button', { name: CHILDREN_METIN.form.kaydet }));

    await waitFor(() => expect(mockedUpsertChild).toHaveBeenCalledTimes(1));
    expect(mockedUpsertChild).toHaveBeenCalledWith(expect.objectContaining({ specialEducation: false }));
  });
});
