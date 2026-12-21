// apps/web/tests/routes/calendar.test.tsx
// /calendar (Aşama 16 Dalga 2 Görev 11) — CalendarPanel klonu (4ff0a4c):
// 5'li istatistik şeridi + arama + tip sekmesi filtresi + sol 2/3 etkinlik
// kartları (düzenle/sil, MEB pili) + sağ 1/3 MEB paneli (14 kayıt — Görev 10
// düzeltmesi, "13" DEĞİL) + etkinlik modalı (zod) + "Günün Hatırlatıcısı".
// classes-list.test.tsx (durumlar, yalnız useOrganization mock'lanır) +
// children-form.test.tsx (DatePicker seçim kalıbı) kalıplarının BİRLEŞİMİ.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { MEB_TAKVIMI_2026_2027 } from '@shared/meb-calendar';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import type { EventRow } from '../../src/features/calendar/api';

// children-form.test.tsx'teki AYNI dosya-yerel polyfill kalıbı — jsdom Radix
// Select/DatePicker'ın pointer-capture/scrollIntoView'ını sağlamıyor (tür
// seçici + takvim popover'ı).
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
vi.mock('../../src/features/calendar/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/calendar/api')>();
  return {
    ...actual,
    useEtkinlikler: vi.fn(),
    olustur: vi.fn(),
    guncelle: vi.fn(),
    sil: vi.fn(),
    aktarMeb: vi.fn(),
  };
});
// G109 — "Dışa aktar" menüsünün indirme ve yazdırma uçları taklit edilir (jsdom'da Blob indirme
// ve window.print yok); menü ve tanım gerçektir.
vi.mock('../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/lib/excel')>()),
  xlsxIndir: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
vi.mock('../../src/lib/print', () => ({ belgeAdiylaYazdir: vi.fn() }));

import { useOrganization } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import { useEtkinlikler, olustur, guncelle, sil, aktarMeb, eventKeys } from '../../src/features/calendar/api';
import { CALENDAR_METIN, EVENT_TYPE_LABELS } from '../../src/features/calendar/messages';
import { xlsxIndir } from '../../src/lib/excel';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { UI_METIN } from '../../src/components/ui/messages';
import CalendarPage from '../../src/routes/calendar';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseEtkinlikler = vi.mocked(useEtkinlikler);
const mockedOlustur = vi.mocked(olustur);
const mockedGuncelle = vi.mocked(guncelle);
const mockedSil = vi.mocked(sil);
const mockedAktarMeb = vi.mocked(aktarMeb);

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

function etkinlik(overrides: Partial<EventRow> = {}): EventRow {
  return {
    id: 'ev-1',
    title: 'Ekim Veli Toplantısı',
    eventDate: '2026-10-05',
    type: 'veli_toplantisi',
    description: 'Ekim ayı bilgilendirme toplantısı',
    location: 'Çok Amaçlı Salon',
    source: 'school',
    mebKey: null,
    createdAt: '2026-08-01T10:00:00.000Z',
    ...overrides,
  };
}

function etkinliklerMockla(events: EventRow[], status: 'loading' | 'ready' | 'error' = 'ready', refetch = vi.fn()) {
  mockedUseEtkinlikler.mockReturnValue({ events, status, refetch });
}

// Stat komponenti (components/ui/stat.tsx) label+value'yu AYNI CardContent
// div'i altında iki kardeş <p> olarak render eder. `data-testid="takvim-
// istatistik"` İLE daraltılır — etiket metni (ör. "Veli Toplantısı") tip
// accent-pill'inde de AYNEN geçtiğinden (etkinlik kartı/MEB paneli),
// daraltılmadan `getByText` birden çok eşleşme bulur.
function statDegeri(etiket: string): string | null {
  const grid = screen.getByTestId('takvim-istatistik');
  const etiketEl = within(grid).getByText(etiket);
  return etiketEl.nextElementSibling?.textContent ?? null;
}

function renderPage(queryClient = createQueryClient(), giris = '/calendar') {
  const router = createMemoryRouter([{ path: '/calendar', element: <CalendarPage /> }], {
    initialEntries: [giris],
  });
  return { ...render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  ), router };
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
  window.sessionStorage.clear();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  etkinliklerMockla([]);
  // G72-A hijyen — bugünün GERÇEK tarihi ile fikstürün varsayılan eventDate'i
  // ('2026-10-05', aşağıdaki etkinlik()) arasındaki mesafe takvimin 14 günlük
  // "Yaklaşan"/"Günün Hatırlatıcısı" penceresine düşebiliyor (kalan gün sayısı
  // takvim ilerledikçe değişir); modal İLK render'da OTOMATİK açılıyor ve
  // Radix Dialog geri kalan DOM'a aria-hidden uyguladığından getByRole/
  // getAllByRole erişilebilirlik ağacında hiçbir şey bulamıyordu (KÖK NEDEN).
  // Dosyanın KENDİ kalıbı (önceden 4 ayrı it() bloğunda tekrarlanan
  // `vi.setSystemTime(new Date(2026, 6, 15))`) BURAYA taşındı — TÜM 26
  // senaryo artık 15 Temmuz 2026'da koşar, varsayılan 2026-10-05 pencere
  // DIŞINDA kalır. `vi.useFakeTimers()` GEREKMEDİ — `setSystemTime` tek
  // başına yeterli (afterEach'teki `vi.useRealTimers()` zaten vardı).
  vi.setSystemTime(new Date(2026, 6, 15));
});

afterEach(() => {
  // attendance-history.test.tsx'teki AYNI gerekçe — `vi.setSystemTime`'ın
  // sahtelediği `Date`'in sonraki testlere SIZMAMASI için.
  vi.useRealTimers();
});

describe('CalendarPage — durumlar', () => {
  it('yüklenirken iskelet gösterir', () => {
    etkinliklerMockla([], 'loading');
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata durumunda mesaj + "Tekrar dene" gösterir; tıklayınca refetch çağrılır', async () => {
    const refetch = vi.fn();
    etkinliklerMockla([], 'error', refetch);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: CALENDAR_METIN.hata.tekrarDene }));
    expect(refetch).toHaveBeenCalled();
  });

  it('boş listede "Henüz etkinlik yok" + "Etkinlik Ekle" eylemi gösterir, üst "Yeni Etkinlik" GİZLİ', async () => {
    renderPage();
    expect(await screen.findByText(CALENDAR_METIN.bos.baslik)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: CALENDAR_METIN.bos.eylem })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: CALENDAR_METIN.sayfa.yeniEtkinlik })).not.toBeInTheDocument();
  });
});

describe('CalendarPage — istatistik şeridi', () => {
  it('5 metriği doğru sayar (toplam/yaklaşan/veli toplantısı/kayıt yenileme/okul etkinliği)', async () => {
    vi.setSystemTime(new Date(2026, 6, 15)); // 15 Temmuz 2026
    etkinliklerMockla([
      etkinlik({ id: 'e1', type: 'veli_toplantisi', eventDate: '2026-07-20' }),
      etkinlik({ id: 'e2', type: 'veli_toplantisi', eventDate: '2026-06-01' }), // geçmiş — yaklaşan DEĞİL
      etkinlik({ id: 'e3', type: 'kayit_yenileme', eventDate: '2026-08-01' }),
      etkinlik({ id: 'e4', type: 'okul_etkinligi', eventDate: '2026-09-01' }),
      etkinlik({ id: 'e5', type: 'resmi_tatil', eventDate: '2026-10-29' }),
    ]);
    renderPage();

    await screen.findByText(CALENDAR_METIN.sayfa.baslik);
    expect(statDegeri(CALENDAR_METIN.istatistik.toplam)).toBe('5');
    expect(statDegeri(CALENDAR_METIN.istatistik.yaklasan)).toBe('4');
    expect(statDegeri(CALENDAR_METIN.istatistik.veliToplantisi)).toBe('2');
    expect(statDegeri(CALENDAR_METIN.istatistik.kayitYenileme)).toBe('1');
    expect(statDegeri(CALENDAR_METIN.istatistik.okulEtkinligi)).toBe('1');
  });
});

describe('CalendarPage — filtre/arama', () => {
  it('tip sekmesi filtreler', async () => {
    etkinliklerMockla([
      etkinlik({ id: 'e1', title: 'Toplantı A', type: 'veli_toplantisi' }),
      etkinlik({ id: 'e2', title: 'Tatil B', type: 'resmi_tatil' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Toplantı A');
    expect(screen.getByText('Tatil B')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: EVENT_TYPE_LABELS.resmi_tatil }));
    expect(screen.queryByText('Toplantı A')).not.toBeInTheDocument();
    expect(screen.getByText('Tatil B')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: CALENDAR_METIN.sekmeler.tumu }));
    expect(screen.getByText('Toplantı A')).toBeInTheDocument();
  });

  // G98 A4 — tip sekmeleri filtre olarak kullanılır (TabsContent YOK); Radix
  // tetikleyicinin `aria-controls`'u daha önce var olmayan bir kimliğe
  // işaret ediyordu. Artık her sekme, süzülen etkinlik listesini taşıyan TEK
  // `tabpanel` kapsayıcısına bağlı. Kimlik `useId` ile üretildiğinden (CSS
  // seçicisinde geçersiz karakterler içerebilir) yalnız `document.getElementById`
  // kullanılır.
  it('her tip sekmesinin aria-controls değeri tek bir tabpanel\'e çözülür; süzülen kartlar onun içindedir (G98 A4)', async () => {
    etkinliklerMockla([
      etkinlik({ id: 'e1', title: 'Toplantı A', type: 'veli_toplantisi' }),
      etkinlik({ id: 'e2', title: 'Tatil B', type: 'resmi_tatil' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Toplantı A');

    const sekmeler = within(screen.getByRole('tablist')).getAllByRole('tab');
    const paneller = sekmeler.map((sekme) => {
      const panel = document.getElementById(sekme.getAttribute('aria-controls') ?? '');
      expect(panel).not.toBeNull();
      expect(panel).toHaveAttribute('role', 'tabpanel');
      return panel as HTMLElement;
    });
    const panel = paneller[0];
    for (const p of paneller) expect(p.id).toBe(panel.id);

    expect(within(panel).getAllByTestId('etkinlik-karti')).toHaveLength(2);

    await user.click(screen.getByRole('tab', { name: EVENT_TYPE_LABELS.resmi_tatil }));

    expect(within(panel).getByText('Tatil B')).toBeInTheDocument();
    expect(within(panel).queryByText('Toplantı A')).not.toBeInTheDocument();
    expect(within(panel).getAllByTestId('etkinlik-karti')).toHaveLength(1);
  });

  it('arama filtreler (başlık üzerinden, büyük/küçük harf duyarsız)', async () => {
    etkinliklerMockla([
      etkinlik({ id: 'e1', title: 'Kermes Günü' }),
      etkinlik({ id: 'e2', title: 'Bahar Şenliği' }),
    ]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Kermes Günü');
    await user.type(screen.getByLabelText(CALENDAR_METIN.arama.etiket, { exact: false }), 'bahar');

    expect(screen.queryByText('Kermes Günü')).not.toBeInTheDocument();
    expect(screen.getByText('Bahar Şenliği')).toBeInTheDocument();
  });

  it('arama sonucu boşsa "Sonuç bulunamadı" gösterir (Henüz etkinlik yok DEĞİL)', async () => {
    etkinliklerMockla([etkinlik({ id: 'e1', title: 'Kermes Günü' })]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Kermes Günü');
    await user.type(screen.getByLabelText(CALENDAR_METIN.arama.etiket, { exact: false }), 'yok-boyle-bir-sey');

    expect(await screen.findByText(CALENDAR_METIN.bos.aramaBaslik)).toBeInTheDocument();
    expect(screen.queryByText(CALENDAR_METIN.bos.baslik)).not.toBeInTheDocument();
  });
});

describe('CalendarPage — etkinlik kartı', () => {
  it('source=school kartında Düzenle+Sil gösterir', async () => {
    etkinliklerMockla([etkinlik({ id: 'ev-1', source: 'school' })]);
    renderPage();

    const kart = (await screen.findAllByTestId('etkinlik-karti'))[0];
    expect(within(kart).getByRole('button', { name: CALENDAR_METIN.kart.duzenle })).toBeInTheDocument();
    expect(within(kart).getByRole('button', { name: CALENDAR_METIN.kart.sil })).toBeInTheDocument();
    expect(within(kart).queryByText(CALENDAR_METIN.kart.mebRozeti)).not.toBeInTheDocument();
  });

  it('source=meb kartında "MEB" pili gösterir, Düzenle YOK — Sil hâlâ VAR', async () => {
    etkinliklerMockla([
      etkinlik({
        id: 'ev-meb',
        source: 'meb',
        mebKey: MEB_TAKVIMI_2026_2027[0].key,
        title: MEB_TAKVIMI_2026_2027[0].title,
      }),
    ]);
    renderPage();

    const kart = (await screen.findAllByTestId('etkinlik-karti'))[0];
    expect(within(kart).getByText(CALENDAR_METIN.kart.mebRozeti)).toBeInTheDocument();
    expect(within(kart).queryByRole('button', { name: CALENDAR_METIN.kart.duzenle })).not.toBeInTheDocument();
    expect(within(kart).getByRole('button', { name: CALENDAR_METIN.kart.sil })).toBeInTheDocument();
  });

  it('konum boşsa "Konum belirtilmedi" gösterir', async () => {
    etkinliklerMockla([etkinlik({ id: 'ev-1', location: null })]);
    renderPage();

    const kart = (await screen.findAllByTestId('etkinlik-karti'))[0];
    expect(within(kart).getByText(CALENDAR_METIN.kart.konumYok)).toBeInTheDocument();
  });
});

describe('CalendarPage — MEB paneli', () => {
  it('MEB_TAKVIMI_2026_2027 TAMAMINI listeler — 14 kayıt (Görev 10 düzeltmesi, "13" DEĞİL)', async () => {
    renderPage();
    const mebPaneli = await screen.findByTestId('meb-paneli');
    // Kayıt sayısının GERÇEKTEN 14 olduğu (meb-calendar.test.ts'in kendi
    // sorumluluğu) BURADA TEKRAR doğrulanmaz — düzeltme turu 1 (Minor): bu
    // test yalnız RENDER'ı (DOM'daki <li> sayısını) sınar.
    expect(within(mebPaneli).getAllByRole('listitem')).toHaveLength(14);
  });

  // G33 P-4 md.1b — meb.hepsiAktarildi bağlandı: 14 kaydın TAMAMI aktarılmışken bilgi satırı görünür.
  it('MEB kayıtlarının TAMAMI aktarılmışsa "hepsi aktarıldı" bilgi satırını gösterir', async () => {
    etkinliklerMockla(
      MEB_TAKVIMI_2026_2027.map((kayit, index) =>
        etkinlik({ id: `imp-${index}`, source: 'meb', mebKey: kayit.key, title: kayit.title }),
      ),
    );
    renderPage();

    const mebPaneli = await screen.findByTestId('meb-paneli');
    expect(within(mebPaneli).getByText(CALENDAR_METIN.meb.hepsiAktarildi)).toBeInTheDocument();
  });

  it('aktarılmış kayıt "Takvimde" rozeti gösterir, Aktar butonu YOK', async () => {
    etkinliklerMockla([etkinlik({ id: 'imp-1', source: 'meb', mebKey: MEB_TAKVIMI_2026_2027[0].key })]);
    renderPage();

    const mebPaneli = await screen.findByTestId('meb-paneli');
    const satir = within(mebPaneli).getByText(MEB_TAKVIMI_2026_2027[0].title).closest('li') as HTMLElement;
    expect(within(satir).getByText(CALENDAR_METIN.meb.aktarilan)).toBeInTheDocument();
    expect(within(satir).queryByRole('button', { name: CALENDAR_METIN.meb.aktar })).not.toBeInTheDocument();
  });

  it('tekli "Aktar" butonu aktarMeb\'i ilgili MEB kaydıyla çağırır', async () => {
    mockedAktarMeb.mockResolvedValue('new-id');
    const user = userEvent.setup();
    renderPage();

    const mebPaneli = await screen.findByTestId('meb-paneli');
    const hedef = MEB_TAKVIMI_2026_2027[2];
    const satir = within(mebPaneli).getByText(hedef.title).closest('li') as HTMLElement;
    await user.click(within(satir).getByRole('button', { name: CALENDAR_METIN.meb.aktar }));

    await waitFor(() => expect(mockedAktarMeb).toHaveBeenCalledWith('org-1', hedef));
  });

  it('"Tümünü Aktar" 14 kaydın TAMAMINI SIRAYLA aktarMeb ile çağırır', async () => {
    mockedAktarMeb.mockResolvedValue('new-id');
    const user = userEvent.setup();
    renderPage();

    const mebPaneli = await screen.findByTestId('meb-paneli');
    await user.click(within(mebPaneli).getByRole('button', { name: CALENDAR_METIN.meb.tumunuAktar }));

    await waitFor(() => expect(mockedAktarMeb).toHaveBeenCalledTimes(MEB_TAKVIMI_2026_2027.length));
    expect(mockedAktarMeb.mock.calls.map((call) => call[1])).toEqual(MEB_TAKVIMI_2026_2027);
  });

  it('"Tümünü Aktar" zaten aktarılmış kayıtları TEKRAR aktarMeb ile çağırmaz', async () => {
    mockedAktarMeb.mockResolvedValue('new-id');
    etkinliklerMockla([etkinlik({ id: 'imp-1', source: 'meb', mebKey: MEB_TAKVIMI_2026_2027[0].key })]);
    const user = userEvent.setup();
    renderPage();

    const mebPaneli = await screen.findByTestId('meb-paneli');
    await user.click(within(mebPaneli).getByRole('button', { name: CALENDAR_METIN.meb.tumunuAktar }));

    await waitFor(() => expect(mockedAktarMeb).toHaveBeenCalledTimes(MEB_TAKVIMI_2026_2027.length - 1));
    expect(mockedAktarMeb.mock.calls.some((call) => (call[1] as { key: string }).key === MEB_TAKVIMI_2026_2027[0].key)).toBe(
      false,
    );
  });

  // Düzeltme turu 1 (Important) — meb-paneli.tsx'teki bug: `invalidate()`
  // ÖNCEDEN yalnız döngü hatasız biterse çağrılıyordu; 2. kayıtta reddedilirse
  // 1. kaydın gerçek insert'i React Query önbelleğinde YANSIMAZDI (30sn
  // staleTime boyunca "Aktar" olarak bayat kalırdı). `invalidate()` artık
  // `finally`de — bu test regresyona karşı.
  it('kısmi başarısızlıkta (2. kayıtta reddedilir) invalidate YİNE çağrılır + hata toast\'ı gösterilir', async () => {
    mockedAktarMeb
      .mockResolvedValueOnce('new-id-1')
      .mockRejectedValueOnce(new Error('yetkisiz'))
      .mockResolvedValue('new-id');
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    const mebPaneli = await screen.findByTestId('meb-paneli');
    await user.click(within(mebPaneli).getByRole('button', { name: CALENDAR_METIN.meb.tumunuAktar }));

    // `for...of` + `await` sıralı döngü 2. çağrıda REDDEDİLİNCE durur —
    // kalan 12 kayıt hiç denenmez.
    await waitFor(() => expect(mockedAktarMeb).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: eventKeys.list('org-1') }));
    expect(await screen.findByText(CALENDAR_METIN.hatalar.yetkisiz)).toBeInTheDocument();
  });
});

describe('CalendarPage — etkinlik modalı (zod)', () => {
  // G18 Görev 6 (S16) — üst başlıktaki "Yeni Etkinlik" artık yalnız
  // events.length > 0 iken render edilir (çift buton kaldırıldı); bu blokta
  // `beforeEach`'in varsayılan listesi BOŞ olduğundan modalı açan buton
  // EmptyState'in "Etkinlik Ekle"si (`CALENDAR_METIN.bos.eylem`) — İKİSİ DE
  // AYNI `etkinlikEkle` handler'ına bağlı, modal davranışı değişmez.
  it('boş başlık/tarihle submit → Türkçe doğrulama hataları gösterir, olustur ÇAĞRILMAZ', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: CALENDAR_METIN.bos.eylem }));
    await user.click(screen.getByRole('button', { name: CALENDAR_METIN.form.kaydet }));

    expect(await screen.findByText('Başlık gerekli')).toBeInTheDocument();
    expect(screen.getByText('Tarih gerekli')).toBeInTheDocument();
    expect(mockedOlustur).not.toHaveBeenCalled();
  });

  it('120 karakterden uzun başlık → uzunluk hatası gösterir', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: CALENDAR_METIN.bos.eylem }));
    await user.type(
      screen.getByLabelText(CALENDAR_METIN.form.alanlar.title.etiket, { exact: false }),
      'a'.repeat(121),
    );
    await user.click(screen.getByRole('button', { name: CALENDAR_METIN.form.kaydet }));

    expect(await screen.findByText('Başlık en fazla 120 karakter olabilir')).toBeInTheDocument();
    expect(mockedOlustur).not.toHaveBeenCalled();
  });

  it('geçerli submit → olustur doğru argümanlarla çağrılır + events invalidate + başarı toast', async () => {
    vi.setSystemTime(new Date(2026, 6, 15)); // 15 Temmuz 2026 Çarşamba
    mockedOlustur.mockResolvedValue('new-id');
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage(queryClient);

    await user.click(await screen.findByRole('button', { name: CALENDAR_METIN.bos.eylem }));
    await user.type(screen.getByLabelText(CALENDAR_METIN.form.alanlar.title.etiket, { exact: false }), 'Kermes Günü');

    const tarihTetik = screen.getByLabelText(CALENDAR_METIN.form.alanlar.eventDate.etiket, { exact: false });
    await user.click(tarihTetik);
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: '20 Temmuz 2026 Pazartesi' }));
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: CALENDAR_METIN.form.kaydet }));

    await waitFor(() =>
      expect(mockedOlustur).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ title: 'Kermes Günü', eventDate: '2026-07-20', type: 'okul_etkinligi' }),
      ),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: eventKeys.list('org-1') });
    await screen.findByText(CALENDAR_METIN.form.basariliOlustur);
  });

  it('mevcut etkinlik düzenlenince mevcut değerlerle açılır ve guncelle doğru argümanlarla çağrılır', async () => {
    etkinliklerMockla([etkinlik({ id: 'ev-1', title: 'Eski Başlık' })]);
    mockedGuncelle.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const kart = (await screen.findAllByTestId('etkinlik-karti'))[0];
    await user.click(within(kart).getByRole('button', { name: CALENDAR_METIN.kart.duzenle }));

    const baslikInput = screen.getByLabelText(CALENDAR_METIN.form.alanlar.title.etiket, {
      exact: false,
    }) as HTMLInputElement;
    expect(baslikInput.value).toBe('Eski Başlık');

    await user.clear(baslikInput);
    await user.type(baslikInput, 'Yeni Başlık');
    await user.click(screen.getByRole('button', { name: CALENDAR_METIN.form.kaydet }));

    await waitFor(() =>
      expect(mockedGuncelle).toHaveBeenCalledWith('org-1', 'ev-1', expect.objectContaining({ title: 'Yeni Başlık' })),
    );
    await screen.findByText(CALENDAR_METIN.form.basariliGuncelle);
  });
});

describe('CalendarPage — silme', () => {
  it('Sil onaylanınca sil çağrılır + başarı toast', async () => {
    etkinliklerMockla([etkinlik({ id: 'ev-1' })]);
    mockedSil.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const kart = (await screen.findAllByTestId('etkinlik-karti'))[0];
    await user.click(within(kart).getByRole('button', { name: CALENDAR_METIN.kart.sil }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: CALENDAR_METIN.sil.onayla }));

    await waitFor(() => expect(mockedSil).toHaveBeenCalledWith('org-1', 'ev-1'));
    await screen.findByText(CALENDAR_METIN.sil.basarili);
  });
});

describe('CalendarPage — Günün Hatırlatıcısı', () => {
  it('14 gün içinde etkinlik varsa İLK açılışta otomatik açılır; sessionStorage sonrası tekrar açılmaz', async () => {
    vi.setSystemTime(new Date(2026, 6, 15)); // 15 Temmuz 2026
    etkinliklerMockla([etkinlik({ id: 'e-yakin', eventDate: '2026-07-20', title: 'Yakın Etkinlik' })]);
    const { unmount } = renderPage();

    expect(await screen.findByText(CALENDAR_METIN.hatirlatici.baslik)).toBeInTheDocument();
    expect(within(screen.getByRole('dialog')).getByText('Yakın Etkinlik')).toBeInTheDocument();
    expect(window.sessionStorage.getItem('takvim-hatirlatici-2026-07-15')).toBe('1');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: CALENDAR_METIN.hatirlatici.tamam }));
    await waitFor(() => expect(screen.queryByText(CALENDAR_METIN.hatirlatici.baslik)).not.toBeInTheDocument());

    unmount();
    renderPage();
    await screen.findByText(CALENDAR_METIN.sayfa.baslik);
    expect(screen.queryByText(CALENDAR_METIN.hatirlatici.baslik)).not.toBeInTheDocument();
  });

  it('14 gün içinde etkinlik yoksa modal açılmaz + hatırlatıcı butonu gösterilmez', async () => {
    vi.setSystemTime(new Date(2026, 6, 15));
    etkinliklerMockla([etkinlik({ id: 'e-uzak', eventDate: '2026-09-01' })]);
    renderPage();

    await screen.findByText(CALENDAR_METIN.sayfa.baslik);
    expect(screen.queryByText(CALENDAR_METIN.hatirlatici.baslik)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: new RegExp(CALENDAR_METIN.hatirlatici.butonEtiketi) }),
    ).not.toBeInTheDocument();
  });
});

// G109 T13 — başlıktaki "Dışa aktar" menüsü (Excel / CSV / PDF raporu). Menünün kendi davranışı tests/ui/disa-aktar-menusu.test.tsx'te, tanımın
// ayrıntıları tests/features/calendar-disa-aktarim.test.ts'te ölçülür; burada rotanın menüyü doğru
// tanım ve yerleşimle bağladığı sınanır. Fikstürün varsayılan tarihi 14 günlük hatırlatıcı
// penceresinin DIŞINDA kalır (otomatik açılan pencere sayfayı erişilebilirlik ağacından gizlerdi).
describe('CalendarPage — Dışa aktar menüsü (G109)', () => {
  it('tetik etkin ve "Yeni Etkinlik" düğmesinden ÖNCE gelir, Excel öğesi xlsxIndir\'i "etkinlik-listesi" dosya adı gövdesi ve ekrandaki etkinliklerle çağırır', async () => {
    etkinliklerMockla([etkinlik()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findAllByTestId('etkinlik-karti');
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    const ekle = screen.getByRole('button', { name: CALENDAR_METIN.sayfa.yeniEtkinlik });
    expect(tetik).toBeEnabled();
    expect(tetik.compareDocumentPosition(ekle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(tetik);
    await user.click(await screen.findByRole('menuitem', { name: UI_METIN.disaAktar.excel }));

    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    expect(xlsxIndir).toHaveBeenCalledWith(expect.objectContaining({ dosyaAdiGovdesi: 'etkinlik-listesi' }));
    expect(vi.mocked(xlsxIndir).mock.calls[0][0].satirlar).toEqual([etkinlik()]);
  });

  it('arama eşleşmesi yokken tetik pasiftir ve nedeni title olarak taşır', async () => {
    etkinliklerMockla([etkinlik()]);
    const user = userEvent.setup();
    renderPage();

    await screen.findAllByTestId('etkinlik-karti');
    await user.type(screen.getByLabelText(CALENDAR_METIN.arama.etiket, { exact: false }), 'zzz');

    await screen.findByText(CALENDAR_METIN.bos.aramaBaslik);
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeDisabled();
    expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.bos);
  });
});

// G111 — "Yeni" hızlı eylem menüsünün Etkinlik Ekle öğesi `/calendar?ekle=1` adresine gider
// (components/layout/hizli-eylemler-katalog.ts). Okuyucu routes/staff/index.tsx G93-F-2 `?ekle=1`
// kalıbıyla AYNI: etkinlik formunu kendiliğinden açar ve parametreyi replace ile siler. Ek olarak o ziyarette
// "Günün Hatırlatıcısı" açılmaz (iki pencere üst üste binmesin) ve sessionStorage anahtarı
// yazılmaz. Radix Dialog açıkken dış DOM aria-hidden olduğundan form başlığı dialog içinde aranır.
describe('CalendarPage — ?ekle=1 derin bağlantısı (G111)', () => {
  it('owner: /calendar?ekle=1 etkinlik formunu açar VE parametre replace ile silinir', async () => {
    const { router } = renderPage(undefined, '/calendar?ekle=1');

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(CALENDAR_METIN.form.baslikYeni)).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('owner: 14 gün içinde etkinlik varken ?ekle=1 yalnız etkinlik formunu açar; hatırlatıcı çıkmaz, sessionStorage anahtarı yazılmaz', async () => {
    etkinliklerMockla([etkinlik({ eventDate: '2026-07-20' })]); // beforeEach saati 15 Temmuz 2026
    const { router } = renderPage(undefined, '/calendar?ekle=1');

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(CALENDAR_METIN.form.baslikYeni)).toBeInTheDocument();
    expect(screen.queryByText(CALENDAR_METIN.hatirlatici.baslik)).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem('takvim-hatirlatici-2026-07-15')).toBeNull();
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  // D8 kenar durumu — sayfa zaten açıkken (veri yükleniyor) `?ekle=1` gelir; ilk render hesabı bunu
  // göremez, okuyucu efekti ref'i işaretlemelidir. Yükleme dalında etkinlik formu çizilmez
  // (`EtkinlikModal` yalnız hazır dalda), form veri gelince görünür; hatırlatıcı yine açılmaz ve
  // sessionStorage anahtarı yazılmaz. Aynı bileşen örneği korunur: RTL `rerender` aynı router için
  // sayfayı yeniden çizmez, `unmount` + yeni render ise ref'i sıfırlar (test bir şey ölçmezdi).
  it('sayfa açıkken veri yükleniyorken ?ekle=1 ile gelinirse hatırlatıcı yine açılmaz (D8 kenar durumu)', async () => {
    etkinliklerMockla([], 'loading');
    const { router } = renderPage();
    await screen.findByText(CALENDAR_METIN.sayfa.baslik);

    await act(async () => {
      await router.navigate('/calendar?ekle=1');
    });
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Veri gelir; sayfanın yeniden çizilmesi için aynı adrese `replace` ile gezinilir.
    etkinliklerMockla([etkinlik({ eventDate: '2026-07-20' })], 'ready'); // beforeEach saati 15 Temmuz 2026
    await act(async () => {
      await router.navigate('/calendar', { replace: true });
    });

    await screen.findByTestId('takvim-istatistik');
    expect(screen.queryByText(CALENDAR_METIN.hatirlatici.baslik)).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem('takvim-hatirlatici-2026-07-15')).toBeNull();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(CALENDAR_METIN.form.baslikYeni)).toBeInTheDocument();
  });
});
