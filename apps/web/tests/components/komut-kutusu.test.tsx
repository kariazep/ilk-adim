// apps/web/tests/components/komut-kutusu.test.tsx — G73-A/1, G86-A'da
// (görev kartı G86-A/Sonnet-B) beş ayrı feature-api mock'u TEK
// `komut-arama-api.ts` mock'una indirgendi (`fetchKomutArama`). Mock kalıbı
// tests/components/app-shell.test.tsx (hook mock ön-sözü) +
// tests/features/guardians/use-veliler.test.tsx (debounce altında fake
// timers — `waitFor`/`findBy*` KULLANILMAZ, `act` + mikro-görev akıtması).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import { turkishSearchVariants } from '@shared/turkish-search';
import {
  BOS_KOMUT_ARAMA,
  type KomutAramaOgrenci,
  type KomutAramaVeli,
  type KomutAramaPersonel,
  type KomutAramaSinif,
  type KomutAramaDuyuru,
} from '@shared/komut-arama';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
// G84-A/B — son kullanılanlar anahtarı (`son-kullanilanlar.ts`) kullanıcı+org
// bazlıdır; komut kutusu artık `useSession`den `userId` okur (announcements-
// index.test.tsx İLE AYNI hook-mock önsözü kalıbı).
vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
// G74 K1 — komut kutusu artık useLocations() okur (öğrenci/personel arama
// aktif kampüse daralır); app-shell.test.tsx İLE AYNI importOriginal kalıbı.
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
vi.mock('react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router')>();
  return { ...actual, useNavigate: vi.fn() };
});
// G86-A — beş ayrı feature-api mock'u YERİNE tek `komut-arama-api.ts` mock'u
// (`komutAramaKeys` GERÇEK kalır — yalnız `fetchKomutArama` sahtelenir).
vi.mock('../../src/components/layout/komut-arama-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/components/layout/komut-arama-api')>()),
  fetchKomutArama: vi.fn(),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { useSession } from '../../src/hooks/use-session';
import { useLocations } from '../../src/hooks/use-locations';
import { useNavigate } from 'react-router';
import { fetchKomutArama } from '../../src/components/layout/komut-arama-api';
import { KomutKutusu } from '../../src/components/layout/komut-kutusu';
import { ARAMA_GECIKME_MS } from '../../src/components/layout/komut-kutusu-mantik';
import { sonKullanilanAnahtari } from '../../src/components/layout/son-kullanilanlar';
import { LAYOUT_METIN, NAV_METIN } from '../../src/components/layout/messages';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseSession = vi.mocked(useSession);
const mockedUseLocations = vi.mocked(useLocations);
const mockedUseNavigate = vi.mocked(useNavigate);
const mockedFetchKomutArama = vi.mocked(fetchKomutArama);

const M = LAYOUT_METIN.arama;

function uyelik(role: Membership['role']): Membership {
  return { organizationId: 'org-1', role, organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null } };
}

function orgValue(role: Membership['role']): OrganizationContextValue {
  const membership = uyelik(role);
  return {
    status: 'ready',
    memberships: [membership],
    organization: membership,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  };
}

// G86-A — beş fikstür yardımcısı artık RPC satır şekillerini (snake_case,
// `@shared/komut-arama`) üretir — eskiden ChildRow/GuardianRow/StaffMemberRow/
// ClassSummary/AnnouncementRow (camelCase, ekran şekli) üretiyordu.
function childRow(overrides: Partial<KomutAramaOgrenci> = {}): KomutAramaOgrenci {
  return { id: 'c1', first_name: 'Ayşe', last_name: 'Yılmaz', status: 'active', ...overrides };
}

function guardianRow(overrides: Partial<KomutAramaVeli> = {}): KomutAramaVeli {
  return { id: 'g1', full_name: 'Elif Demir', cocuk_sayisi: 0, ...overrides };
}

// G74 K1 — 'all' varsayılan (kampüs süzgeci yok); belirli kampüs testleri
// kendi değerini geçirir.
function locationValue(activeLocationId: string = 'all'): LocationContextValue {
  return { status: 'ready', locations: [], activeLocationId, canSelectAll: false, setActiveLocation: vi.fn(), refetch: vi.fn() };
}

function staffRow(overrides: Partial<KomutAramaPersonel> = {}): KomutAramaPersonel {
  return { id: 's1', name: 'Zeynep Kaya', role: 'ogretmen', ...overrides };
}

// G84-A/B — announcements-index.test.tsx'teki AYNI sahte oturum kalıbı.
function sessionValue(userId: string): SessionContextValue {
  return {
    status: 'authenticated',
    session: { user: { id: userId } } as unknown as Session,
  };
}

function classRow(overrides: Partial<KomutAramaSinif> = {}): KomutAramaSinif {
  return { id: 'sinif-1', name: 'Kelebekler', age_group: '3-4 yaş', academic_year: '2026-2027', ...overrides };
}

function announcementRow(overrides: Partial<KomutAramaDuyuru> = {}): KomutAramaDuyuru {
  return { id: 'duyuru-1', title: 'Veli Toplantısı', published_at: '2026-07-20T10:00:00.000Z', ...overrides };
}

const navigateMock = vi.fn();
const onOpenChangeMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  // Bu dosya jsdom projesindedir — `sonKullanilanEkle`/`sonKullanilanlariOku`
  // GERÇEK `sessionStorage`'ı kullanır (mock YOK), testler arası sızıntıyı
  // önlemek için her testten önce temizlenir.
  sessionStorage.clear();
  mockedUseNavigate.mockReturnValue(navigateMock);
  mockedUseLocations.mockReturnValue(locationValue());
  mockedUseSession.mockReturnValue(sessionValue('user-1'));
  // G86-A — tek RPC'nin varsayılan yanıtı: beş anahtar HER ZAMAN var, boş.
  mockedFetchKomutArama.mockResolvedValue(BOS_KOMUT_ARAMA);
});

function renderKomutKutusu() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <KomutKutusu open onOpenChange={onOpenChangeMock} />
    </QueryClientProvider>,
  );
}

async function timeGecir() {
  act(() => {
    vi.advanceTimersByTime(ARAMA_GECIKME_MS);
  });
  // TanStack Query'nin notifyManager'ı gözlemci bildirimlerini GERÇEK
  // `setTimeout(fn, 0)` (query-core:timeoutManager.systemSetTimeoutZero) ile
  // zamanlar — yalnız mikro-görev akıtması (Promise.resolve) YETMEZ, fake
  // timer'ı da (0 ms) ilerletmek gerekir. Üç eş zamanlı sorgu için (her
  // biri kendi fetch+bildirim zincirini akıtır) yeterli tur.
  for (let i = 0; i < 10; i += 1) {
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      vi.advanceTimersByTime(0);
    });
  }
}

describe('KomutKutusu', () => {
  it('boş sorguda owner rolünün nav sayfaları listelenir; fetchKomutArama HİÇ çağrılmaz', () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderKomutKutusu();

    expect(screen.getByRole('option', { name: /Genel Durum/ })).toBeInTheDocument();
    expect(mockedFetchKomutArama).not.toHaveBeenCalled();
  });

  it("'ay' yazılıp 300 ms ilerletilince fetchKomutArama TEK kez çağrılır; 6 çocuk dönünce YALNIZ 5 satır listelenir", async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));      mockedFetchKomutArama.mockResolvedValue({
        ...BOS_KOMUT_ARAMA,
        ogrenciler: Array.from({ length: 6 }, (_, i) => childRow({ id: `c${i}`, first_name: `Çocuk${i}` })),
      });

      renderKomutKutusu();
      const input = screen.getByPlaceholderText(M.yerTutucu);
      fireEvent.change(input, { target: { value: 'ay' } });

      await timeGecir();

      expect(mockedFetchKomutArama).toHaveBeenCalledTimes(1);
      const ogrenciSatirlari = document.querySelectorAll('[id^="kk-ogrenci:"]');
      expect(ogrenciSatirlari).toHaveLength(5);
    } finally {
      vi.useRealTimers();
    }
  });

  it("satıra tıklama → navigate(hedef) + onOpenChange(false)", () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderKomutKutusu();
    fireEvent.click(screen.getByRole('button', { name: /Genel Durum/ }));

    expect(navigateMock).toHaveBeenCalledWith('/');
    expect(onOpenChangeMock).toHaveBeenCalledWith(false);
  });

  it("Enter → aktif satırın hedefine navigate + onOpenChange(false)", () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    // K1 sırasında "Hızlı eylemler" "Sayfalar"ın ÖNÜNDE olduğundan boş sorguda
    // aktif=0 ilk hızlı eylem satırıdır (yönetici dizisinin ilk öğesi (Öğrenci
    // Ekle) → `/children/new`, hizli-eylemler-katalog.ts) — bu test GERÇEK
    // render sırasını Enter ile doğrular.
    renderKomutKutusu();
    const input = screen.getByPlaceholderText(M.yerTutucu);
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(navigateMock).toHaveBeenCalledWith('/children/new');
    expect(onOpenChangeMock).toHaveBeenCalledWith(false);
  });

  it("ArrowDown aria-activedescendant'ı bölüm sınırını geçirerek ilerletir (sayfa → öğrenci)", async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));      mockedFetchKomutArama.mockResolvedValue({
        ...BOS_KOMUT_ARAMA,
        ogrenciler: [childRow({ id: 'c1' }), childRow({ id: 'c2' })],
      });

      renderKomutKutusu();
      const input = screen.getByPlaceholderText(M.yerTutucu);
      // 'takvim' — YÖNETİCİ için tek sayfa satırı "Takvim" (hızlı eylem, sekme hedefi ya da ayar sayfası
      // eşleşmesi yok). G113 T7: 'kur' sorgusu dört sayfa satırı döndürür (Kayıt ve Kura menü öğesi + Kura,
      // Sonuçlar, Şube dağıtımı sekme hedefleri; Başvurular sekmesi menü öğesiyle aynı adrestir, tekilleşir),
      // bölüm sınırı geçişini ölçmek için tek sayfa satırı veren sorgu gerekir.
      fireEvent.change(input, { target: { value: 'takvim' } });
      await timeGecir();

      expect(input).toHaveAttribute('aria-activedescendant', 'kk-sayfa:/calendar');

      // G73-D1 (V-3, Opus bulgusu): aktif satırın düğmesi eski soluk
      // `bg-natural-cream` YERİNE belirgin accent zemin/metin sınıflarını taşır.
      const aktifDugmeBaslangic = document.getElementById('kk-sayfa:/calendar')?.querySelector('button');
      expect(aktifDugmeBaslangic?.className).toContain('bg-natural-accent-bg');
      expect(aktifDugmeBaslangic?.className).not.toContain('bg-natural-cream');

      fireEvent.keyDown(input, { key: 'ArrowDown' });
      expect(input).toHaveAttribute('aria-activedescendant', 'kk-ogrenci:c1');

      fireEvent.keyDown(input, { key: 'ArrowDown' });
      expect(input).toHaveAttribute('aria-activedescendant', 'kk-ogrenci:c2');
    } finally {
      vi.useRealTimers();
    }
  });

  // G113 T7 — Sayfalar bölümü menü öğelerine sekme hedeflerini ve ayar sayfalarını da katar; aynı
  // adres iki kez listelenmez (Aidatlar · Faturalar menü öğesi Aidatlar ile aynı adrestir, atlanır).
  // Sayfa süzgeci eşzamanlıdır (gecikmeli veri sorgusundan bağımsız): sahte zamanlayıcı gerekmez.
  // Y4-8 (F11) — veli özetinin yeni adı "Veli ve aidat takibi" de "aidat" sorgusuyla eşleşir: tam 4.
  it("'aidat' sorgusu → Aidatlar + Aidatlar · Planlar + Aidatlar · Hatırlatmalar + Raporlar · Veli ve aidat takibi (tam 4)", () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderKomutKutusu();
    fireEvent.change(screen.getByPlaceholderText(M.yerTutucu), { target: { value: 'aidat' } });

    const sayfaSatirlari = Array.from(document.querySelectorAll('[id^="kk-sayfa:"]'));
    expect(sayfaSatirlari.map((li) => li.textContent)).toEqual([
      'Aidatlar',
      'Aidatlar · Planlar',
      'Aidatlar · Hatırlatmalar',
      `${NAV_METIN.oge.raporlar} · ${NAV_METIN.sekme.veliOzeti}`,
    ]);
  });

  // G113 T7 — Dialog'un sağ üst "Kapat" X'i `kapatDugmesi={false}` ile kalkar; kapatma eylemi girdi
  // satırının sağında "Aramayı kapat" düğmesidir. Girdi ile düğme AYNI dolgulu kabı paylaşır (odak
  // çizgisi kök kaydırma kabına kırpılmasın diye kap p-2 ya da p-3 taşır).
  it("kapat düğmesi Aramayı kapat girdi satırında; Kapat adlı Dialog X'i yok", () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderKomutKutusu();
    const kapat = screen.getByRole('button', { name: M.kapat });
    const girdi = screen.getByRole('combobox');

    expect(kapat.parentElement).toBe(girdi.parentElement);
    expect(girdi.parentElement?.className).toMatch(/\bp-(2|3)\b/);

    fireEvent.click(kapat);
    expect(onOpenChangeMock).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('button', { name: 'Kapat' })).toBeNull();
  });

  // G86-A (görev kartı adım 6b) — DAVRANIŞ BİLİNÇLİ DEĞİŞTİ: eskiden beş
  // BAĞIMSIZ sorgu vardı, biri (veli) reddedilse diğerleri (öğrenci) yine de
  // listeleniyordu. Artık TEK RPC olduğundan bir hata TÜM beş veri bölümünü
  // aynı anda etkiler — beşi de "Bu bölüm yüklenemedi." gösterir, hiçbiri
  // satır listelemez.
  it('RPC reddedilince M.bolumHata BEŞ veri bölümünde de görünür; öğrenci satırı HİÇ listelenmez', async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));      mockedFetchKomutArama.mockRejectedValue(new Error('boom'));

      renderKomutKutusu();
      fireEvent.change(screen.getByPlaceholderText(M.yerTutucu), { target: { value: 'ay' } });
      await timeGecir();

      expect(screen.getAllByText(M.bolumHata)).toHaveLength(5);
      expect(document.querySelectorAll('[id^="kk-ogrenci:"]')).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('hedef biçimleri: /children/<id>, /guardians?veli=<id>, /staff?personel=<id> doğrulanır', async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));      mockedFetchKomutArama.mockResolvedValue({
        ...BOS_KOMUT_ARAMA,
        ogrenciler: [childRow({ id: 'c1' })],
        veliler: [guardianRow({ id: 'g1' })],
        personel: [staffRow({ id: 's1' })],
      });

      renderKomutKutusu();
      fireEvent.change(screen.getByPlaceholderText(M.yerTutucu), { target: { value: 'ay' } });
      await timeGecir();

      fireEvent.click(document.getElementById('kk-ogrenci:c1')!.querySelector('button')!);
      expect(navigateMock).toHaveBeenCalledWith('/children/c1');

      fireEvent.click(document.getElementById('kk-veli:g1')!.querySelector('button')!);
      expect(navigateMock).toHaveBeenCalledWith('/guardians?veli=g1');

      fireEvent.click(document.getElementById('kk-personel:s1')!.querySelector('button')!);
      expect(navigateMock).toHaveBeenCalledWith('/staff?personel=s1');
    } finally {
      vi.useRealTimers();
    }
  });

  it("kampüs 'all' iken fetchKomutArama locationId=undefined ile çağrılır (G74 K1)", async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));      mockedUseLocations.mockReturnValue(locationValue('all'));

      renderKomutKutusu();
      fireEvent.change(screen.getByPlaceholderText(M.yerTutucu), { target: { value: 'ay' } });
      await timeGecir();

      expect(mockedFetchKomutArama).toHaveBeenCalledWith(
        'org-1',
        turkishSearchVariants('ay'),
        undefined,
        ['ogrenci', 'veli', 'personel', 'sinif', 'duyuru'],
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('belirli kampüs seçiliyken fetchKomutArama o kampüs id\'siyle çağrılır (G74 K1)', async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));      mockedUseLocations.mockReturnValue(locationValue('loc-2'));

      renderKomutKutusu();
      fireEvent.change(screen.getByPlaceholderText(M.yerTutucu), { target: { value: 'ay' } });
      await timeGecir();

      expect(mockedFetchKomutArama).toHaveBeenCalledWith(
        'org-1',
        turkishSearchVariants('ay'),
        'loc-2',
        ['ogrenci', 'veli', 'personel', 'sinif', 'duyuru'],
      );
    } finally {
      vi.useRealTimers();
    }
  });

  // ═══════════════════════════════════════════════════════════════════
  // G84-A/B (plan docs/superpowers/plans/2026-09-22-g84-komut-kutusu-
  // genisletme.md, Dalga A Sonnet-B adım 3) — sekiz bölüme genişleme: son
  // kullanılanlar + hızlı eylemler + sınıf/duyuru sorguları.
  // ═══════════════════════════════════════════════════════════════════

  it("boş sorguda 'Hızlı eylemler' bölümü eylemleri listeler; seçim sessionStorage'a yazar", () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderKomutKutusu();

    expect(screen.getByText(M.bolumHizliEylemler)).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Öğrenci Ekle/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Duyuru Ekle/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Personel Ekle/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Öğrenci Ekle/ }));
    expect(navigateMock).toHaveBeenCalledWith('/children/new');
    expect(onOpenChangeMock).toHaveBeenCalledWith(false);

    // sessionStorage erişimi bileşende DOĞRUDAN yapılmaz — yalnız son-
    // kullanilanlar.ts üzerinden; burada yalnız YAN ETKİSİ doğrulanır.
    const kayitliListe: unknown[] = JSON.parse(
      sessionStorage.getItem(sonKullanilanAnahtari('user-1', 'org-1')) ?? '[]',
    );
    expect(kayitliListe).toHaveLength(1);
  });

  // G111 — hızlı eylemler katalogdan gelir (hizli-eylemler-katalog.ts). Eylem satırları YALNIZ `kk-eylem:`
  // kimliğiyle seçilir — rol+ad sorgusu çift eşleşirdi ("Sayfalar" bölümünde de "Günlük Akış" sayfası var).
  it('owner boş sorguda aktif satır eylem bölümünün ilki (Öğrenci Ekle)', () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderKomutKutusu();

    const eylemSatirlari = Array.from(document.querySelectorAll('[id^="kk-eylem:"]'));
    // Son kullanılanlar boş → aktif = 0 = eylem bölümünün ilk satırı.
    expect(eylemSatirlari[0].id).toBe('kk-eylem:/children/new');
    expect(screen.getByPlaceholderText(M.yerTutucu)).toHaveAttribute('aria-activedescendant', 'kk-eylem:/children/new');
  });

  // Y4-8 (F3, F4) — komut kutusu "Yeni" menüsünün "ilk 8" kesmesini uygulamaz: kurucu 15 eylemin tamamını görür.
  it("owner boş sorguda 'Hızlı eylemler' 15 seçenek, yönetici dizisi sırasıyla (kesme yok)", () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    renderKomutKutusu();

    const H = LAYOUT_METIN.hizliEylem;
    const eylemEtiketleri = Array.from(document.querySelectorAll('[id^="kk-eylem:"]')).map((li) => li.textContent);
    expect(eylemEtiketleri).toEqual([
      H.ogrenciEkle,
      H.basvuruEkle,
      H.yoklamaAl,
      H.gunlukRaporEkle,
      H.gunlukAkis,
      H.fotografPaylas,
      H.ilacKaydi,
      H.mazeretKaydiEkle,
      H.gorusmeNotuEkle,
      H.duyuruEkle,
      H.etkinlikEkle,
      H.faturaUret,
      H.giderEkle,
      H.gelirEkle,
      H.personelEkle,
    ]);
  });

  // Y4-8 (F2, F10) — "Sayfalar": Mesajlar yok; "Ayarlar · Kampüsler" yalnız kampüs sayısı 1'den büyükken.
  it("owner 'Sayfalar': Mesajlar yok; Ayarlar · Kampüsler tek kampüste yok, iki kampüste var", () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));    const kampus = (id: string) => ({ id, name: id }) as unknown as LocationContextValue['locations'][number];
    const sayfaYollari = () => Array.from(document.querySelectorAll('[id^="kk-sayfa:"]')).map((li) => li.id);

    mockedUseLocations.mockReturnValue({ ...locationValue(), locations: [kampus('k1')] });
    const { unmount } = renderKomutKutusu();
    expect(sayfaYollari()).not.toContain('kk-sayfa:/settings/okul/kampusler');
    expect(sayfaYollari()).not.toContain('kk-sayfa:/messages');
    expect(sayfaYollari()).toContain('kk-sayfa:/settings/okul/bilgiler');
    unmount();

    mockedUseLocations.mockReturnValue({ ...locationValue(), locations: [kampus('k1'), kampus('k2')] });
    renderKomutKutusu();
    expect(sayfaYollari()).toContain('kk-sayfa:/settings/okul/kampusler');
  });

  it("boş sorguda 'Son kullanılanlar' bölümü sessionStorage'daki kaydı gösterir", () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));    sessionStorage.setItem(
      sonKullanilanAnahtari('user-1', 'org-1'),
      JSON.stringify([{ id: 'sinif:s1', bolum: 'sinif', etiket: 'Kelebekler', hedef: '/classes/s1' }]),
    );

    renderKomutKutusu();

    expect(screen.getByText(M.bolumSonKullanilanlar)).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Kelebekler/ })).toBeInTheDocument();
    expect(document.getElementById('kk-son:sinif:s1')).toBeInTheDocument();
  });

  it("'sınıf' sorgusu fetchKomutArama çağırır; seçilen satırın hedefi /classes/<id>", async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));      mockedFetchKomutArama.mockResolvedValue({
        ...BOS_KOMUT_ARAMA,
        siniflar: [classRow({ id: 'sinif-1', name: 'Kelebekler' })],
      });

      renderKomutKutusu();
      fireEvent.change(screen.getByPlaceholderText(M.yerTutucu), { target: { value: 'kelebek' } });
      await timeGecir();

      expect(mockedFetchKomutArama).toHaveBeenCalledTimes(1);
      fireEvent.click(document.getElementById('kk-sinif:sinif-1')!.querySelector('button')!);
      expect(navigateMock).toHaveBeenCalledWith('/classes/sinif-1');
    } finally {
      vi.useRealTimers();
    }
  });

  it("'duyuru' sorgusu fetchKomutArama çağırır; seçilen satırın hedefi /announcements?duyuru=<id>", async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));      mockedFetchKomutArama.mockResolvedValue({
        ...BOS_KOMUT_ARAMA,
        duyurular: [announcementRow({ id: 'duyuru-1', title: 'Veli Toplantısı' })],
      });

      renderKomutKutusu();
      fireEvent.change(screen.getByPlaceholderText(M.yerTutucu), { target: { value: 'toplantı' } });
      await timeGecir();

      expect(mockedFetchKomutArama).toHaveBeenCalledTimes(1);
      fireEvent.click(document.getElementById('kk-duyuru:duyuru-1')!.querySelector('button')!);
      expect(navigateMock).toHaveBeenCalledWith('/announcements?duyuru=duyuru-1');
    } finally {
      vi.useRealTimers();
    }
  });

  // ═══════════════════════════════════════════════════════════════════
  // G86-A (görev kartı adım 6c) — dört yeni senaryo: RPC çağrı argümanları +
  // istemci `slice` tavanının hâlâ savunma amaçlı çalıştığı.
  // ═══════════════════════════════════════════════════════════════════

  it("(a) kurucu 'ay' yazınca fetchKomutArama TAM 1 kez ve tüm bölümlerle çağrılır", async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));
      renderKomutKutusu();
      fireEvent.change(screen.getByPlaceholderText(M.yerTutucu), { target: { value: 'ay' } });
      await timeGecir();

      expect(mockedFetchKomutArama).toHaveBeenCalledTimes(1);
      expect(mockedFetchKomutArama).toHaveBeenCalledWith(
        'org-1',
        turkishSearchVariants('ay'),
        undefined,
        ['ogrenci', 'veli', 'personel', 'sinif', 'duyuru'],
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('(d) RPC 6 öğrenci döndürdüğünde listede YALNIZ 5 kk-ogrenci: satırı vardır (istemci slice tavanı)', async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));      mockedFetchKomutArama.mockResolvedValue({
        ...BOS_KOMUT_ARAMA,
        ogrenciler: Array.from({ length: 6 }, (_, i) => childRow({ id: `c${i}` })),
      });

      renderKomutKutusu();
      fireEvent.change(screen.getByPlaceholderText(M.yerTutucu), { target: { value: 'ay' } });
      await timeGecir();

      expect(document.querySelectorAll('[id^="kk-ogrenci:"]')).toHaveLength(5);
    } finally {
      vi.useRealTimers();
    }
  });
});
