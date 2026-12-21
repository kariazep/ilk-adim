import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { Sidebar } from '../../src/components/layout/sidebar';
import { useOrganization } from '../../src/hooks/use-organization';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import { LAYOUT_METIN } from '../../src/components/layout/messages';
import { URUN_ADI, URUN_ALT_BASLIK } from '../../src/lib/brand';
import { createQueryClient } from '../../src/lib/query';

// Sidebar'ın menü rozetleri (`useBekleyenSayaclar`) gerçek bir `useQuery` çalıştırır: bu dosyanın TÜM
// render'ları bir QueryClientProvider İÇİNDEdir (layout.test.tsx'teki `renderShell` kalıbı). Y4-9a —
// veli rozetleri (okunmamış mesaj ve bülten sorguları) kalktı. Ağ katmanı sahtelenir: "okunmamış sorgusu
// atılmaz" iddiası `supabase.rpc` çağrılarından ölçülür.
vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn(), from: vi.fn() } }));

// G113 Dalga 1 · T7 — kategori öğesi rozetleri (Yoklama, Aidatlar) artık
// `hooks/use-bekleyen-sayaclar.ts` kancasıyla `get_pending_counts` sorgusundan gelir (zil ile AYNI
// sorgu anahtarı); Sidebar render eden her test bu sorgunun gerçek ağa çıkmasını önlemek için
// layout.test.tsx'teki AYNI importOriginal kalıbıyla yalnız `fetchPendingCounts`ı sahteler.
vi.mock('../../src/features/notifications/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/notifications/api')>();
  return { ...actual, fetchPendingCounts: vi.fn() };
});

// Y5-5 — Sidebar izin sormaz: izin kancasının sahtesi kalktı.
// NOT (Aşama 16 Dalga 0 Görev 3 — sapma 1): brief'in düz {organization:{name,role}}
// mock şekli gerçek `Membership` tipiyle (organization.organization.name) uyuşmuyordu
// — Sidebar, topbar.tsx'teki KURULU kalıpla AYNI `organization?.organization.name`
// erişimini kullanıyor (gerçek hook tipiyle typecheck GEÇMESİ İÇİN zorunlu). Mock
// burada gerçek Membership şekline göre düzeltildi; `role` zaten üst seviyedeydi,
// DEĞİŞMEDİ.
// Aşama 16 Dalga 1 Görev 4 EK — `useOrganization` `vi.fn()` kalıbındadır
// (layout.test.tsx'teki `mockedUseOrganization` kalıbıyla AYNI); varsayılan
// (owner) `beforeEach`'te kurulur.
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
const mockedUseOrganization = vi.mocked(useOrganization);

const SAHIP_UYELIK: Membership = {
  organizationId: 'org-1',
  role: 'owner',
  organization: { id: 'org-1', name: 'Papatya Anaokulu', logoUrl: null },
};

// guards.test.tsx/layout.test.tsx'teki AYNI `orgValue` kalıbı — Sidebar
// yalnız `.organization` alanını okur ama gerçek hook tipiyle typecheck
// GEÇMESİ için tam `OrganizationContextValue` şekli gerekir.
function orgValue(partial: Partial<OrganizationContextValue> = {}): OrganizationContextValue {
  return {
    status: 'ready',
    memberships: [SAHIP_UYELIK],
    organization: SAHIP_UYELIK,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}
// NOT (sapma 2): footer profil kartı gerçek kullanıcı adını gösterir (İlkadım'ın
// `user.displayName` kalıbı — git 5452a44 App.tsx doğrulandı; topbar.tsx'in
// useSession/useProfile kalıbıyla AYNI). Bu iki hook brief'in "Consumes"
// listesinde YOKTU ama Membership'te kişi adı hiç taşınmıyor — mock'lar
// layout.test.tsx'teki KURULU kalıpla aynı basit stilde eklendi.
vi.mock('../../src/hooks/use-session', () => ({
  useSession: () => ({ status: 'authenticated', session: { user: { id: 'u1', email: 'ayse@okul.com' } } }),
}));
vi.mock('../../src/features/auth/hooks/use-profile', () => ({
  useProfile: () => ({ fullName: 'Ayşe Yılmaz', status: 'ready' }),
}));

import { fetchPendingCounts } from '../../src/features/notifications/api';
import { supabase } from '../../src/lib/supabase';
const mockedFetchPendingCounts = vi.mocked(fetchPendingCounts);
const mockedRpc = vi.mocked(supabase.rpc);

function kur(initialEntries: string[] = ['/']) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={initialEntries}>
        <Sidebar />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Sidebar — İlkadım dizaynı', () => {
  beforeEach(() => {
    localStorage.clear();
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedRpc.mockReset();
    mockedFetchPendingCounts.mockResolvedValue({});
  });

  // G13 — header artık okul adını DEĞİL ürün markasını taşır (kart: ana satır
  // ürün adı, alt satır alt başlık; lib/brand.ts tek kaynak). Okul adı sayfada
  // yalnız footer telif bloğunda (`telif.mudurluk`) geçer.
  it('header bloğunda ürün adı + alt başlık gösterilir', () => {
    kur();
    const urunAdi = screen.getByText(URUN_ADI);
    const headerBlok = urunAdi.closest('div');
    expect(headerBlok).not.toBeNull();
    expect(within(headerBlok!).getByText(URUN_ALT_BASLIK)).toBeInTheDocument();
  });

  // Adım 2(b) — footer'daki telif bloğu: "{okul adı} Müdürlüğü" (yarı-kalın),
  // portal adı ve "© 2026". G15 Görev 4'ten beri `telif.portal` değeri
  // header'daki `URUN_ALT_BASLIK` ile AYNI metni taşıdığından (03 rapor
  // Bulgu #4) sorgu footer bloğuna daraltılır — aksi halde iki eşleşme çıkar.
  it('footer telif bloğunda okul müdürlüğü + portal adı + yıl gösterilir', () => {
    kur();
    const mudurlukSatiri = screen.getByText(LAYOUT_METIN.telif.mudurluk('Papatya Anaokulu'));
    const footerBlok = mudurlukSatiri.closest('div');
    expect(footerBlok).not.toBeNull();
    expect(within(footerBlok!).getByText(LAYOUT_METIN.telif.yil)).toBeInTheDocument();
    expect(within(footerBlok!).getByText(LAYOUT_METIN.telif.portal)).toBeInTheDocument();
  });

  // G113 T7 (K-G113-11) — "Kayıt" ve "Okul Yönetimi" kategorileri tek "Yönetim" kategorisine birleşti.
  it('kategori başlıkları render edilir', () => {
    kur();
    expect(screen.getByRole('button', { name: /Yönetim/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /İletişim/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Kayıt/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Okul Yönetimi/ })).not.toBeInTheDocument();
  });

  // G16 — dört ayar öğesi tek "Ayarlar" öğesine indirildi (07 raporu §3); G113 T7'den beri
  // "Ayarlar" öğesi "Yönetim" kategorisinin son öğesidir (Kayıt ve Kura · Raporlar · Ayarlar).
  it('kategori tıklanınca kapanır ve öğeleri gizlenir', async () => {
    const user = userEvent.setup();
    kur();
    expect(screen.getByRole('link', { name: 'Ayarlar' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Yönetim/ }));
    expect(screen.queryByRole('link', { name: 'Ayarlar' })).not.toBeInTheDocument();
  });

  it('kapalı kategori tercihi localStorage’a yazılır', async () => {
    const user = userEvent.setup();
    kur();
    await user.click(screen.getByRole('button', { name: /Yönetim/ }));
    expect(localStorage.getItem('anaokulu_kapali_kategoriler')).toContain('yonetim');
  });

  // G15 Görev 1 — bilgi mimarisi yeniden kuruluşu (nav-items.ts rol bazlı
  // ağaçlar): yönetici (owner+admin) üst blokta yalnız Genel Durum + Yardım
  // Merkezi gösterir (G96-D2 — eski "Asistan" öğesi Yardım Merkezi'ne
  // dönüştü); Öğretmen Odası/Anasayfa artık üst blokta DEĞİL (ilki Y4-6'da,
  // veli menüsündeki ikincisi Y4-9a'da tümden kalktı).
  it('üst blokta iki portal öğesi (Genel Durum/Yardım Merkezi) render edilir', () => {
    kur();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    expect(within(nav).getByRole('link', { name: 'Genel Durum' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Yardım Merkezi' })).toBeInTheDocument();
  });

  it('5 kategori başlığı (Öğrenci Takibi/İletişim/Muhasebe/Personel & Servis/Yönetim) render edilir', () => {
    kur();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const basliklar = ['Öğrenci Takibi', 'İletişim', 'Muhasebe', 'Personel & Servis', 'Yönetim'];
    for (const baslik of basliklar) {
      expect(within(nav).getByRole('button', { name: new RegExp(baslik) })).toBeInTheDocument();
    }
    // Kategori başlık düğmeleri `aria-expanded` taşır (tema düğmesi taşımaz): tam bu beştir.
    expect(within(nav).getAllByRole('button').filter((dugme) => dugme.hasAttribute('aria-expanded'))).toHaveLength(5);
  });

  it('tema düğmesi footer’da bulunur', () => {
    kur();
    expect(screen.getByRole('button', { name: 'Temayı değiştir' })).toBeInTheDocument();
  });

  // Y4-9c (F4) — rol rozeti kalktı, yerine bir şey konmadı: adın bulunduğu blokta yalnız ad var.
  it('footer profil kartında kullanıcı adı görünür, rol rozeti çizilmez', () => {
    kur();
    const ad = screen.getByText('Ayşe Yılmaz');
    expect(ad).toBeInTheDocument();
    expect(screen.queryByText('Kurucu')).not.toBeInTheDocument();
    expect(ad.parentElement?.children).toHaveLength(1);
  });

  // G13 — okul ikonu (School) yerine marka logosu: mark varyantı erişilebilir
  // bir img'dir (role="img", aria-label=URUN_ADI). Org kendi logosunu
  // yüklediğinde eskisi gibi <img> gösterilir (o dal DEĞİŞMEDİ).
  it('organizasyon logosu yokken beyaz zeminde marka logosu gösterilir', () => {
    kur();
    expect(screen.getByRole('img', { name: URUN_ADI })).toBeInTheDocument();
  });

  // G16 (07 raporu §3) — eski dört ayar öğesi (Sistem Ayarları / Hesaplar &
  // Davetler / Abonelik / KVKK & Onaylar) menüde TEK "Ayarlar" öğesine indi
  // (nav-items.ts AYARLAR — `izin` YOK). Bu test G16'dan ÖNCE ayrı "Hesaplar
  // & Davetler" öğesinin `member.invite` kapısını (anahtar Y5-3'te silindi)
  // sınıyordu; G16'dan beri o öğe render edilmediğinden yokluk iddiası TEK
  // BAŞINA koşulsuz geçer (gerçek owner izinleriyle yokluk bekçisi
  // layout.test.tsx'teki "eski ayar öğeleri" testidir). Y5-5'ten beri menü
  // izin sormaz — bekçi tek
  // "Ayarlar" bağlantısının ve "Personel"in (/staff) görünür kaldığını kilitler.
  it('G16 — tek "Ayarlar" öğesi görünür, eski "Hesaplar & Davetler" alt öğesi ayrı öğe değildir; Personel görünür', () => {
    kur();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    expect(within(nav).queryByText('Hesaplar & Davetler')).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Ayarlar' })).toBeInTheDocument();
    expect(within(nav).getByText('Personel')).toBeInTheDocument();
  });

  // Y4-9a (F2) — veli portalı kalktı: kenar çubuğu okunmamış mesaj ve bülten sorgusu ATMAZ, hiçbir bağlantı
  // kalkan veli portalına gitmez. Y5-5 — ölçüm varsayılan kurucu kimliğiyle koşar (veli kimliği kalktı).
  it('/portal/ bağlantısı yok, okunmamış mesaj ve bülten sorgusu atılmaz', async () => {
    mockedFetchPendingCounts.mockClear();
    kur();

    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    const portalLinkleri = within(nav)
      .queryAllByRole('link')
      .filter((link) => (link.getAttribute('href') ?? '').startsWith('/portal/'));
    expect(portalLinkleri).toEqual([]);

    // Kabuğun aynı anda başlattığı tek sorgu (bekleyen sayaçlar) atıldıktan sonra rpc çağrıları ölçülür.
    await waitFor(() => expect(mockedFetchPendingCounts).toHaveBeenCalled());
    const rpcAdlari = mockedRpc.mock.calls.map(([ad]) => ad);
    expect(rpcAdlari).not.toContain('unread_summary');
    expect(rpcAdlari).not.toContain('bulletin_unread_summary');
  });

  // G23 Faz 6 — yönetici ağacında Günlük Akış öğesi (`iletisim` kategorisi).
  // Y4-6 — adres `/daily-flow` (Öğretmen Odası dağıtıldı).
  it('"Günlük Akış" öğesi render edilir', () => {
    kur();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });
    expect(within(nav).getByRole('link', { name: 'Günlük Akış' })).toHaveAttribute('href', '/daily-flow');
  });

  // G113 T7 — kategori öğesi rozetleri `get_pending_counts` sayaçlarından gelir: Yoklama ← mazeret + uyarı.
  // Y4-4: Aidatlar ← dekont rozeti dekont onay kuyruğuyla birlikte kalktı; RPC `dekont` anahtarını Y4-5'e dek
  // döndürmeye devam eder (kart F8), menü onu okumaz. Süregelen sayaçlar (eksik evrak, geciken fatura, bayat rıza)
  // menüye girmez; zil ve pano gösterir. Y3-3: Kayıt ve Kura rozeti (ön kayıt sayacı) kalktı. Rozetli
  // bağlantının erişilebilir adı rakam içerdiğinden bağlantı tam adla değil regex ile bulunur.
  // Sağlayıcısız render: kanca konumu 'tüm okul' (null) sayar.
  it('Yoklama öğesi rozeti mazeret + uyari (mock); Aidatlar ve Kayıt ve Kura rozetsiz; süregelen sayaçlar menüde yok', async () => {
    mockedFetchPendingCounts.mockClear();
    // `dekont` artık PendingCounts tipinde yok; RPC'nin bugün de döndürdüğü yanıtı taklit etmek için tip
    // daraltması yapılır (menü bu anahtarı okumamalı).
    mockedFetchPendingCounts.mockResolvedValue({
      mazeret: 2,
      uyari: 1,
      dekont: 4,
      eksik_evrak: 9,
      geciken_fatura: 8,
      bayat_riza: 7,
    } as Awaited<ReturnType<typeof fetchPendingCounts>>);
    kur();
    const nav = screen.getByRole('navigation', { name: 'Ana menü' });

    const yoklama = within(nav).getByRole('link', { name: /Yoklama/ });
    const aidatlar = within(nav).getByRole('link', { name: /Aidatlar/ });
    const kayitVeKura = within(nav).getByRole('link', { name: /Kayıt ve Kura/ });
    expect(await within(yoklama).findByText('3')).toBeInTheDocument();
    // Sayaçlar yüklendi (Yoklama rozeti göründü): Aidatlar ve Kayıt ve Kura bağlantısında rakam rozeti YOK.
    expect(within(aidatlar).queryByText(/^\d+$/)).not.toBeInTheDocument();
    expect(within(kayitVeKura).queryByText(/^\d+$/)).not.toBeInTheDocument();

    for (const sayi of ['9', '8', '7', '4']) {
      expect(within(nav).queryByText(sayi)).not.toBeInTheDocument();
    }
    expect(mockedFetchPendingCounts).toHaveBeenCalledWith('org-1', null);
  });

  // G15 Görev 3 — NavLink'in KENDİ pathname-yalnız eşleşmesi `?sekme=`/
  // `#çıpa` taşıyan öğeleri (task-1-report.md not 7/8'in bilerek bıraktığı
  // ara durum) hepsini birden "aktif" gösterirdi; `ogeAktifMi` (sidebar.tsx)
  // artık search/hash'i de karşılaştırır. `aria-current="page"` — Link'in
  // KENDİ otomatik hesabı DEĞİL (o pathname-yalnız kalırdı), bilerek override
  // edilen değer.
  // Y4-9b — öğretmen ağacı kalktı; aynı aktiflik ölçümü yönetici ağacında (varsayılan owner) koşar.
  describe('aktiflik — Galeri ve Günlük Akış (G15 Görev 3)', () => {
    // Y4-6 — Öğretmen Odası dağıtıldı: menüde Öğretmen Odası ve Mesajlar yok; Galeri ve Günlük Akış
    // kendi sayfalarıdır (`/gallery`, `/daily-flow`) ve pathname ile ayrışır.
    it('owner: /gallery iken yalnız Galeri aktif, Günlük Akış pasif; Öğretmen Odası ve Mesajlar menüde yok', () => {
      kur(['/gallery']);
      const nav = screen.getByRole('navigation', { name: 'Ana menü' });

      expect(within(nav).getByRole('link', { name: 'Galeri' })).toHaveAttribute('aria-current', 'page');
      expect(within(nav).getByRole('link', { name: 'Günlük Akış' })).not.toHaveAttribute('aria-current');
      expect(within(nav).queryByRole('link', { name: 'Öğretmen Odası' })).not.toBeInTheDocument();
      expect(within(nav).queryByRole('link', { name: 'Mesajlar' })).not.toBeInTheDocument();
    });

    it('owner: /daily-flow iken yalnız Günlük Akış aktif, Galeri pasif', () => {
      kur(['/daily-flow']);
      const nav = screen.getByRole('navigation', { name: 'Ana menü' });

      expect(within(nav).getByRole('link', { name: 'Günlük Akış' })).toHaveAttribute('aria-current', 'page');
      expect(within(nav).getByRole('link', { name: 'Galeri' })).not.toHaveAttribute('aria-current');
    });
  });

  // G113 T2 (K-G113-2, P16 KP02) — aktif öğenin zemini kenar çubuğundan yalnız renkle ayrışıyordu
  // (1,26:1); renk tek başına ayırt etmez, bu yüzden aktif öğe 3 px sol çubuk (sidebar-foreground,
  // kenar çubuğuna karşı 4,60:1) taşır. Profil kartı plakası şeffaf beyaz katman (4,23:1) yerine
  // sidebar-item-active (5,79:1). jsdom stil ölçmez: TAM sınıf token'ı. Aktiflik `aria-current`e
  // bağlanır, öğe adına değil — menü içeriği başka işte değişir.
  describe('aktif öğe sol çubuğu ve profil kartı plakası (G113 T2)', () => {
    const CUBUK_SINIFLARI = [
      'relative',
      'before:absolute',
      'before:inset-y-1',
      'before:left-0',
      'before:w-0.75',
      'before:rounded-r',
      'before:bg-sidebar-foreground',
    ];
    const siniflar = (oge: Element) => oge.className.split(/\s+/);

    function cubukDogrula(yol: string) {
      kur([yol]);
      const nav = screen.getByRole('navigation', { name: 'Ana menü' });
      const linkler = within(nav).getAllByRole('link');
      const aktifler = linkler.filter((link) => link.getAttribute('aria-current') === 'page');
      const pasifler = linkler.filter((link) => link.getAttribute('aria-current') !== 'page');
      expect(aktifler.length).toBeGreaterThanOrEqual(1);
      expect(pasifler.length).toBeGreaterThanOrEqual(1);
      for (const aktif of aktifler) {
        for (const sinif of CUBUK_SINIFLARI) expect(siniflar(aktif)).toContain(sinif);
      }
      for (const pasif of pasifler) expect(siniflar(pasif)).not.toContain('before:bg-sidebar-foreground');
    }

    it('üst blok öğesi (PortalNavItem, owner ana sayfa): aria-current bağlantısı çubuk sınıflarını taşır, pasifler taşımaz', () => {
      cubukDogrula('/');
    });

    it('kategori öğesi (KategoriNavItem, owner /children): aria-current bağlantısı çubuk sınıflarını taşır, pasifler taşımaz', () => {
      cubukDogrula('/children');
    });

    it('profil kartı bg-sidebar-item-active taşır, bg-sidebar-foreground/5 taşımaz; kenarlık aynen kalır', () => {
      kur();
      const kart = screen.getByText('Ayşe Yılmaz').closest('.rounded-xl');
      expect(kart).not.toBeNull();
      expect(siniflar(kart!)).toContain('bg-sidebar-item-active');
      expect(siniflar(kart!)).not.toContain('bg-sidebar-foreground/5');
      expect(siniflar(kart!)).toContain('border-sidebar-foreground/10');
    });
  });
});
