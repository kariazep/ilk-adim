// apps/web/tests/routes/announcements-new.test.tsx
// /announcements/new (Aşama 10 Görev 9) — duyuru oluşturma formu. Form
// (classesQuery children/form.tsx'teki AYNI gerekçeyle BLOKLAMAZ — sınıf
// seçenekleri boş gelirse checkbox listesi boş açılır).
// api katmanı children-form.test.tsx kalıbıyla (importOriginal) kısmen
// mock'lanır: createAnnouncement sahtelenir, announcementKeys/mapAnnouncementError
// GERÇEK kalır; @shared/announcements'ın announcementSchema/AUDIENCES GERÇEK
// (zod hata mesajı "En az bir sınıf seç" testte doğrudan render'dan okunur).
//
// Radix Select (hedef kitle) etkileşimi — classes-detail.test.tsx/
// children-list.test.tsx'teki AYNI dosya-yerel jsdom pointer-capture/
// scrollIntoView polyfilleri.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { ClassSummary } from '../../src/features/classes/api';
import { HAZIR_SABLONLAR } from '@shared/announcement-templates';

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
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/announcements/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/announcements/api')>();
  return {
    ...actual,
    createAnnouncement: vi.fn(),
    // Şablon uçları (Görev 13) — "olustur" sekmesi SablonKutuphanesi'ni
    // mount eder, o da fetchAnnouncementTemplates'i GERÇEK çağırır (aksi
    // halde gerçek supabase istemcisine ağ isteği atılırdı). announcements
    // listesi sorgusu (fetchAnnouncements) BİLEREK mock'lanmadı — merged
    // bileşen bunu yalnız Pano/İncele sekmelerinde `enabled` yapar, bu dosya
    // hiçbir testte o sekmelere geçmediğinden zaten hiç ÇAĞRILMAZ.
    fetchAnnouncementTemplates: vi.fn(),
    createAnnouncementTemplate: vi.fn(),
    deleteAnnouncementTemplate: vi.fn(),
  };
});
vi.mock('../../src/features/classes/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/classes/api')>();
  return {
    ...actual,
    fetchClasses: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import {
  announcementKeys,
  createAnnouncement,
  fetchAnnouncementTemplates,
  createAnnouncementTemplate,
  deleteAnnouncementTemplate,
  templateKeys,
  type AnnouncementTemplateRow,
} from '../../src/features/announcements/api';
import { fetchClasses } from '../../src/features/classes/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { ANNOUNCEMENTS_METIN } from '../../src/features/announcements/messages';
import AnnouncementFormPage from '../../src/routes/announcements/new';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedCreateAnnouncement = vi.mocked(createAnnouncement);
const mockedFetchClasses = vi.mocked(fetchClasses);
const mockedFetchAnnouncementTemplates = vi.mocked(fetchAnnouncementTemplates);
const mockedCreateAnnouncementTemplate = vi.mocked(createAnnouncementTemplate);
const mockedDeleteAnnouncementTemplate = vi.mocked(deleteAnnouncementTemplate);

function sablon(overrides: Partial<AnnouncementTemplateRow> = {}): AnnouncementTemplateRow {
  return {
    id: 'sablon-1',
    name: 'Aidat Şablonum',
    category: 'Mali İşler',
    title: 'Aidat Hatırlatması',
    body: 'Bu ayın aidatını unutma.',
    ...overrides,
  };
}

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

// classIds şeması `z.array(z.string().uuid())` (@shared/announcements) —
// classes-list.test.tsx/classes-detail.test.tsx'teki 'class-1' gibi kısa
// yer tutucu id'ler BURADA GEÇERSİZ (zod "Invalid uuid" ile submit'i
// sessizce engeller); gerçek UUID biçimli sabit id'ler kullanılır.
const CLASS_ID_1 = '11111111-1111-4111-8111-111111111111';
const CLASS_ID_2 = '22222222-2222-4222-8222-222222222222';

function sinif(overrides: Partial<ClassSummary> = {}): ClassSummary {
  return {
    id: CLASS_ID_1,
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

function renderPage(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <AnnouncementFormPage /> },
      { path: '/announcements', element: <p>Duyurular Sayfası</p> },
    ],
    { initialEntries: ['/'] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

// G20 Faz 5A — bu ekran kolon YOK (yalnız filtre), tek kampüslü kalıp diğer
// route testleriyle AYNI.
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
  mockedFetchClasses.mockResolvedValue([sinif()]);
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchAnnouncementTemplates.mockResolvedValue([]);
});

describe('AnnouncementFormPage — classIds FormField id sözleşmesi (A10 devri)', () => {
  it('"Sınıflar" grup Label\'ının htmlFor\'u gerçek bir elemente işaret eder (form-field.tsx sözleşmesi)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderPage();

    const hedefTrigger = await screen.findByRole('combobox', {
      name: new RegExp(ANNOUNCEMENTS_METIN.form.alanlar.audience.etiket),
    });
    await user.click(hedefTrigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ANNOUNCEMENTS_METIN.hedef.classes }));

    // screen.getByText KULLANILMAZ — "Sınıflar" metni hem classIds grup
    // Label'ında hem de az önce seçilen Select tetikleyicisinin gösterdiği
    // değerde (aynı metin: hedef.classes) belirir, ByText belirsiz olurdu.
    // Bu yüzden brief AYNEN: doğrudan document.querySelectorAll('label') +
    // getElementById.
    const classIdsLabel = Array.from(document.querySelectorAll('label')).find((el) =>
      el.textContent?.includes(ANNOUNCEMENTS_METIN.form.alanlar.classIds.etiket),
    );
    expect(classIdsLabel).toBeDefined();

    const forId = classIdsLabel?.getAttribute('for');
    expect(forId).toBeTruthy();
    expect(document.getElementById(forId as string)).not.toBeNull();
  });
});

describe('AnnouncementFormPage — hedef=classes doğrulaması', () => {
  it('hedef "Sınıflar" seçilip hiç sınıf işaretlenmeden gönderilirse "En az bir sınıf seç" hatası ekranda; createAnnouncement ÇAĞRILMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false }), 'Veli Toplantısı');
    await user.type(
      screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.body.etiket, { exact: false }),
      "Cuma günü saat 17:00'de veli toplantımız var.",
    );

    // @testing-library/dom 10.x'te ByRole `name` eşleşmesi (role.js)
    // yalnız `matches()` kullanır — `exact` seçeneği hiç okunmaz (yalnız
    // ByLabelText'te çalışır); "required" yıldızı label metnine
    // "(zorunlu)" ekler (form-field.tsx), bu yüzden TAM string yerine
    // RegExp (fuzzyMatches/matchRegExp — alt-dize) kullanılır.
    const hedefTrigger = await screen.findByRole('combobox', {
      name: new RegExp(ANNOUNCEMENTS_METIN.form.alanlar.audience.etiket),
    });
    await user.click(hedefTrigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ANNOUNCEMENTS_METIN.hedef.classes }));

    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.form.kaydet }));

    expect(await screen.findByText('En az bir sınıf seç')).toBeInTheDocument();
    expect(mockedCreateAnnouncement).not.toHaveBeenCalled();
  });
});

// G9 (4-durum taraması, SMALL bulgu — task-9 kontrolör agent'ı) —
// classesQuery bilerek KENDİ durumunu BLOKLAMIYOR ama ÖNCEDEN hata durumunda
// hiçbir görsel işaret yoktu (boş liste, zod'un "seçenek yok" ile "hata
// oldu"yu ayırt edemezdin). Form yine de gönderilebilir kalmalı (audience
// "Herkes" hâlâ mümkün) — inline hata metni EKLENDİ, tam sayfa hata YOK.
describe('AnnouncementFormPage — sınıf listesi hata durumu', () => {
  it('hedef "Sınıflar" seçiliyken classesQuery hata verirse inline hata metni gösterir; form BLOKLANMAZ', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const hedefTrigger = await screen.findByRole('combobox', {
      name: new RegExp(ANNOUNCEMENTS_METIN.form.alanlar.audience.etiket),
    });
    await user.click(hedefTrigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ANNOUNCEMENTS_METIN.hedef.classes }));

    expect(
      await screen.findByText(ANNOUNCEMENTS_METIN.form.siniflarHata, {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.form.kaydet })).toBeEnabled();
  });

  it('classesQuery hata sonrası "Tekrar dene" tıklanınca refetch edilir ve başarı ile checkbox listesi görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    // İlk fetch tam KALICI reddedilir — createQueryClient'ın retry:1'i (bkz.
    // lib/query.ts) tek OTOMATİK yeniden deneme yapar; bu yüzden `Once`
    // DEĞİL kalıcı reject (aksi halde otomatik retry sessizce başarıya
    // döner, "Tekrar dene" butonunun MANUEL refetch'ini hiç sınamamış oluruz).
    mockedFetchClasses.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderPage();

    const hedefTrigger = await screen.findByRole('combobox', {
      name: new RegExp(ANNOUNCEMENTS_METIN.form.alanlar.audience.etiket),
    });
    await user.click(hedefTrigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ANNOUNCEMENTS_METIN.hedef.classes }));
    await screen.findByText(ANNOUNCEMENTS_METIN.form.siniflarHata, {}, { timeout: 3000 });

    mockedFetchClasses.mockResolvedValue([sinif()]);
    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.form.siniflarTekrarDene }));

    expect(await screen.findByRole('checkbox', { name: 'Kelebekler' })).toBeInTheDocument();
  });
});

describe('AnnouncementFormPage — oluşturma', () => {
  it('hedef "Herkes" (varsayılan) ile gönderilince createAnnouncement doğru payload ile çağrılır + listeye dönülür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedCreateAnnouncement.mockResolvedValue('new-id');
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await user.type(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false }), 'Veli Toplantısı');
    await user.type(
      screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.body.etiket, { exact: false }),
      "Cuma günü saat 17:00'de veli toplantımız var.",
    );
    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.form.kaydet }));

    await waitFor(() =>
      expect(mockedCreateAnnouncement).toHaveBeenCalledWith('org-1', {
        title: 'Veli Toplantısı',
        body: "Cuma günü saat 17:00'de veli toplantımız var.",
        audience: 'all',
        classIds: [],
      }),
    );
    // İnceleme düzeltmesi (Important) — announcements-index.test.tsx'teki AYNI
    // kalıp: ham dizi literali DEĞİL, announcementKeys.list üreticisi (anahtar
    // şekli değişirse test SESSİZCE yanlışı doğrulamasın diye).
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: announcementKeys.list('org-1') });
    await screen.findByText('Duyurular Sayfası');
  });

  it('hedef "Sınıflar" + bir sınıf işaretlenip gönderilince createAnnouncement classIds ile çağrılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchClasses.mockResolvedValue([
      sinif({ id: CLASS_ID_1, name: 'Kelebekler' }),
      sinif({ id: CLASS_ID_2, name: 'Arılar' }),
    ]);
    mockedCreateAnnouncement.mockResolvedValue('new-id');
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false }), 'Gezi Duyurusu');
    await user.type(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.body.etiket, { exact: false }), 'Yarın gezimiz var.');

    // @testing-library/dom 10.x'te ByRole `name` eşleşmesi (role.js)
    // yalnız `matches()` kullanır — `exact` seçeneği hiç okunmaz (yalnız
    // ByLabelText'te çalışır); "required" yıldızı label metnine
    // "(zorunlu)" ekler (form-field.tsx), bu yüzden TAM string yerine
    // RegExp (fuzzyMatches/matchRegExp — alt-dize) kullanılır.
    const hedefTrigger = await screen.findByRole('combobox', {
      name: new RegExp(ANNOUNCEMENTS_METIN.form.alanlar.audience.etiket),
    });
    await user.click(hedefTrigger);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: ANNOUNCEMENTS_METIN.hedef.classes }));

    const kelebeklerCheckbox = await screen.findByRole('checkbox', { name: 'Kelebekler' });
    await user.click(kelebeklerCheckbox);

    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.form.kaydet }));

    await waitFor(() =>
      expect(mockedCreateAnnouncement).toHaveBeenCalledWith('org-1', {
        title: 'Gezi Duyurusu',
        body: 'Yarın gezimiz var.',
        audience: 'classes',
        classIds: [CLASS_ID_1],
      }),
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════
// Görev 13 — Şablon Kütüphanesi (HAZIR_SABLONLAR, statik) + Kayıtlı
// Şablonlarım (announcement_templates, DB) — features/announcements/
// components/sablon-kutuphanesi.tsx. İKİ AYRI KAYNAK (Görev 12 dosya başı
// yorumu): birinci blok salt-okunur/statik, ikinci blok org-içi CRUD.
// ═══════════════════════════════════════════════════════════════════════

const ILK_HAZIR_SABLON = HAZIR_SABLONLAR[0];

describe('AnnouncementFormPage — Şablon Kütüphanesi (Görev 13)', () => {
  it('kategori sekmeleri + hazır şablon kartlarını render eder; boş forma tıklanınca doğrudan uygular', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText(ANNOUNCEMENTS_METIN.sablon.kutuphaneBaslik)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: ANNOUNCEMENTS_METIN.sablon.kategoriTumu })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Mali İşler' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: new RegExp(ILK_HAZIR_SABLON.baslik) }));

    expect(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false })).toHaveValue(
      ILK_HAZIR_SABLON.baslik,
    );
    expect(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.body.etiket, { exact: false })).toHaveValue(
      ILK_HAZIR_SABLON.icerik,
    );
  });

  // G98 A4 — kategori filtresi (Radix Tabs, TabsContent YOK) tetikleyicileri
  // daha önce var olmayan bir id'ye `aria-controls` veriyordu; artık hepsi
  // süzülen şablon kartlarını taşıyan gerçek bir tabpanel'e bağlanır.
  // `screen.getByRole('tabpanel')` BİLEREK kullanılmaz: Oluştur sekmesinde dış
  // duyuru paneli + bu iç kategori paneli AYNI anda iki tabpanel'dir; panel
  // `aria-controls` üzerinden `document.getElementById` ile çözülür (useId
  // değeri CSS-özel karakter taşıyabilir — `querySelector('#…')` güvenilmez).
  it('G98 A4 — kategori sekmelerinin aria-controls\'u, hazır şablon kartlarını taşıyan tabpanel\'e çözülür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();
    await screen.findByText(ANNOUNCEMENTS_METIN.sablon.kutuphaneBaslik);

    const tumu = screen.getByRole('tab', { name: ANNOUNCEMENTS_METIN.sablon.kategoriTumu });
    const panel = document.getElementById(tumu.getAttribute('aria-controls') ?? '');
    expect(panel).not.toBeNull();
    expect(panel).toHaveAttribute('role', 'tabpanel');
    expect(
      within(panel as HTMLElement).getByRole('button', { name: new RegExp(ILK_HAZIR_SABLON.baslik) }),
    ).toBeInTheDocument();
    // Tüm kategori tetikleyicileri AYNI panele bağlanır.
    expect(screen.getByRole('tab', { name: 'Mali İşler' })).toHaveAttribute(
      'aria-controls',
      tumu.getAttribute('aria-controls'),
    );
  });

  // G33 P-4 md.1e — sablon.yerTutucuIpucu bağlandı.
  it('yer tutucu ipucunu gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();

    expect(await screen.findByText(ANNOUNCEMENTS_METIN.sablon.yerTutucuIpucu)).toBeInTheDocument();
  });

  it('kategori sekmesi seçilince yalnız o kategorinin kartları görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderPage();
    await screen.findByText(ANNOUNCEMENTS_METIN.sablon.kutuphaneBaslik);

    await user.click(screen.getByRole('tab', { name: 'Mali İşler' }));

    expect(screen.getByText('Aylık Aidat ve Eğitim Ücreti Ödeme Hatırlatması')).toBeInTheDocument();
    expect(screen.queryByText(ILK_HAZIR_SABLON.baslik)).not.toBeInTheDocument();
  });

  it('form dolu iken bir şablona tıklanınca üzerine-yazma onayı istenir; onaylanmadan form değişmez', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false }), 'Elle yazdığım başlık');

    await user.click(screen.getByRole('button', { name: new RegExp(ILK_HAZIR_SABLON.baslik) }));

    expect(await screen.findByText(ANNOUNCEMENTS_METIN.sablon.uzerineYazDialog.baslik)).toBeInTheDocument();
    expect(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false })).toHaveValue(
      'Elle yazdığım başlık',
    );

    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.sablon.uzerineYazDialog.onayla }));

    expect(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false })).toHaveValue(
      ILK_HAZIR_SABLON.baslik,
    );
  });
});

describe('AnnouncementFormPage — Kayıtlı Şablonlarım (Görev 13)', () => {
  it('hiç kayıtlı şablon yoksa boş durum metni gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncementTemplates.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(ANNOUNCEMENTS_METIN.sablon.bosKayitli)).toBeInTheDocument();
  });

  it('"Kullan" forma başlık/içeriği doldurur (form boşken doğrudan)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncementTemplates.mockResolvedValue([sablon()]);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: ANNOUNCEMENTS_METIN.sablon.uygulaBtn }));

    expect(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false })).toHaveValue(
      'Aidat Hatırlatması',
    );
  });

  it('"Sil" onaylanınca deleteAnnouncementTemplate çağrılır + liste invalidate edilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchAnnouncementTemplates.mockResolvedValue([sablon({ id: 't-1' })]);
    mockedDeleteAnnouncementTemplate.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await screen.findByText('Aidat Şablonum');
    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.sablon.silBtn }));
    await user.click(await screen.findByRole('button', { name: ANNOUNCEMENTS_METIN.sablon.silDialog.onayla }));

    await waitFor(() => expect(mockedDeleteAnnouncementTemplate).toHaveBeenCalledWith('org-1', 't-1'));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: templateKeys.list('org-1') });
    expect(await screen.findByText(ANNOUNCEMENTS_METIN.sablon.basarili.silindi)).toBeInTheDocument();
  });
});

describe('AnnouncementFormPage — Şablon olarak kaydet (Görev 13)', () => {
  it('form boşken devre dışıdır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    renderPage();
    await screen.findByText(ANNOUNCEMENTS_METIN.sablon.kayitliBaslik);

    expect(screen.getByRole('button', { name: new RegExp(ANNOUNCEMENTS_METIN.sablon.kaydetBtn) })).toBeDisabled();
  });

  it('doldurulmuş formu isim+kategori diyaloğuyla kaydeder (createAnnouncementTemplate doğru payload ile)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedCreateAnnouncementTemplate.mockResolvedValue('yeni-sablon-id');
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false }), 'Aidat Hatırlatması');
    await user.type(
      screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.body.etiket, { exact: false }),
      'Bu ayın aidatını unutma.',
    );

    await user.click(screen.getByRole('button', { name: new RegExp(ANNOUNCEMENTS_METIN.sablon.kaydetBtn) }));
    await user.type(
      await screen.findByLabelText(ANNOUNCEMENTS_METIN.sablon.kaydetDialog.adEtiket, { exact: false }),
      'Aidat Şablonum',
    );
    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.sablon.kaydetDialog.kaydetBtn }));

    await waitFor(() =>
      expect(mockedCreateAnnouncementTemplate).toHaveBeenCalledWith('org-1', {
        name: 'Aidat Şablonum',
        category: ILK_HAZIR_SABLON.kategori,
        title: 'Aidat Hatırlatması',
        body: 'Bu ayın aidatını unutma.',
      }),
    );
    expect(await screen.findByText(ANNOUNCEMENTS_METIN.sablon.basarili.kaydedildi)).toBeInTheDocument();
  });

  it('aynı isimde şablon zaten varsa (23505) sözlük mesajını gösterir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedCreateAnnouncementTemplate.mockRejectedValue(new Error('sablon_adi_kullanimda'));
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.title.etiket, { exact: false }), 'Aidat Hatırlatması');
    await user.type(
      screen.getByLabelText(ANNOUNCEMENTS_METIN.form.alanlar.body.etiket, { exact: false }),
      'Bu ayın aidatını unutma.',
    );
    await user.click(screen.getByRole('button', { name: new RegExp(ANNOUNCEMENTS_METIN.sablon.kaydetBtn) }));
    await user.type(
      await screen.findByLabelText(ANNOUNCEMENTS_METIN.sablon.kaydetDialog.adEtiket, { exact: false }),
      'Aidat Şablonum',
    );
    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.sablon.kaydetDialog.kaydetBtn }));

    expect(await screen.findByText(ANNOUNCEMENTS_METIN.sablon.hatalar.ad_kullanimda)).toBeInTheDocument();
  });
});
