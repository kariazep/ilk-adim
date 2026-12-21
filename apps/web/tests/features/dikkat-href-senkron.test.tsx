// apps/web/tests/features/dikkat-href-senkron.test.tsx
// G30 Faz 3 inceleme KÜÇÜK-1 — dikkat-gerektirenler.tsx (bu bileşen dosyası
// donmuş DEĞİL; KURUCU_SATIRLARI export edilir) ile topbar
// bildirim zilinin (components/layout/notification-bell.tsx) ORTAK anahtarlardaki
// derin-bağlantı hedeflerinin SENKRON kaldığını doğrular.
//
// Zilin satır kataloğu (satirTanimlariniOlustur) G113 T10'dan beri
// features/notifications/satir-katalogu.ts'te DIŞA AKTARILAN saf bir modüldür;
// her satır bir `tur` taşır ('eylem' | 'suregelen') ve notification-bell.tsx
// kataloğu aynı adla yeniden dışa aktarır. D17: zil YALNIZ `eylem` satırlarını
// çizer ve sayar; süregelen anahtarlar (geciken fatura, bayat rıza, eksik evrak)
// zilde YOKTUR, pano kartında kalır. Bu yüzden
// her pano satırının zil tarafındaki ölçümü satırın TÜRÜNE göre ikiye ayrılır; tür
// elle yazılmış bir tabloya DEĞİL, kataloğun KENDİSİNE sorulur:
//  - eylem: notification-bell'in GERÇEK davranışı bir router üzerinden ölçülür
//    (tests/ui/kabuk-bildirim.test.tsx'in kurRouterla kalıbı BİREBİR AYNI): veri
//    gelene dek beklenir, menü açılır, satıra TIKLANIR, ulaşılan rota panonun
//    href'iyle karşılaştırılır;
//  - suregelen: panonun href'i katalogdaki href ile BİREBİR (query string dahil)
//    karşılaştırılır ve satırın etiketinin zil menüsünde ÇİZİLMEDİĞİ, veri
//    geldikten SONRA ölçülür (veri gelmeden ölçülen yokluk sahte yeşil olurdu:
//    yüklenirken menü iskelettir).
// Burada hard-coded bir "beklenen" href haritası YAZILMAZ; katalog ya da pano
// ileride değişirse (biri güncellenip diğeri unutulursa) bu test KIRILIR.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, MemoryRouter } from 'react-router';
import { NotificationBell } from '../../src/components/layout/notification-bell';
import { LAYOUT_METIN } from '../../src/components/layout/messages';
import { DikkatGerektirenler, KURUCU_SATIRLARI } from '../../src/features/dashboard/components/dikkat-gerektirenler';
import type { DikkatSatiriTanimi } from '../../src/features/dashboard/components/dikkat-gerektirenler';
import type { PendingCounts } from '../../src/features/notifications/api';
import { satirTanimlariniOlustur } from '../../src/features/notifications/satir-katalogu';
import type { BildirimSatiriTanimi } from '../../src/features/notifications/satir-katalogu';
import { useOrganization } from '../../src/hooks/use-organization';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import { useLocations } from '../../src/hooks/use-locations';
import type { LocationContextValue } from '../../src/hooks/use-locations';
import { createQueryClient } from '../../src/lib/query';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../../src/features/notifications/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/notifications/api')>();
  return { ...actual, fetchPendingCounts: vi.fn() };
});

import { fetchPendingCounts } from '../../src/features/notifications/api';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchPendingCounts = vi.mocked(fetchPendingCounts);

function uyelik(role: Membership['role']): Membership {
  return { organizationId: 'org-1', role, organization: { id: 'org-1', name: 'Test Okulu', logoUrl: null } };
}

function orgValue(role: Membership['role']): OrganizationContextValue {
  const uye = uyelik(role);
  return { status: 'ready', memberships: [uye], organization: uye, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

function locationValue(): LocationContextValue {
  return {
    status: 'ready',
    locations: [],
    activeLocationId: 'all',
    canSelectAll: false,
    setActiveLocation: vi.fn(),
    refetch: vi.fn(),
  };
}

// Tüm anahtarları 1'e sabitleyen bir PendingCounts — DikkatGerektirenler'in HER
// satırını (sıfır-filtresi yüzünden gizlenmeden) ve zilin bu anahtarlardaki
// `eylem` satırlarını gösterir. Süregelen anahtarlar 1 olsa da zilde çizilmez ve
// rozete girmez (D17): süregelen koldaki yokluk ölçümü bu yüzden anlamlıdır.
const TUM_ANAHTARLAR_BIR: PendingCounts = {
  mazeret: 1,
  izin: 1,
  uyari: 1,
  geciken_fatura: 1,
  bayat_riza: 1,
  // G45 Faz 3 Görev 1 — eksik_evrak alanının PendingCounts'a AİT olduğunu
  // KIRMIZI/YEŞİL çevrimle kanıtlar (excess-property check: tip fikstürü
  // kabul etmezse `tsc --noEmit` burada kırmızı düşer).
  eksik_evrak: 1,
  // Y4-2 (kart F3) — owner/admin dalının yeni EYLEM anahtarı: panodaki satır zilde tıklanarak ölçülür.
  gorusme_takip: 1,
};

// Ölçülen rol (Y4-9b: pano ve zil yalnız yönetimde); Membership['role'] olarak geçer. Y5-5 — zil kataloğu rol sormaz.
type SatirRolu = 'owner';

/** Zil kataloğundaki (satirTanimlariniOlustur) satır: tür, etiket ve hedef zilin KENDİ kaynağından gelir. */
function zilKatalogSatiri(role: SatirRolu, anahtar: DikkatSatiriTanimi['anahtar']): BildirimSatiriTanimi {
  const satir = satirTanimlariniOlustur().find((t) => t.anahtar === anahtar);
  // Panodaki bir anahtarın zil kataloğunda karşılığı yoksa iki bileşen sapmış demektir: sessizce geçme.
  if (!satir) throw new Error(`zil kataloğunda ${role} için "${anahtar}" satırı yok`);
  return satir;
}

/**
 * notification-bell'i bir router içinde kurar, VERİ GELENE dek bekler ve menüyü açar. Veri gelince zil
 * adı sayıyı taşır ("Bildirimler, {n} bekleyen"); n, katalogdaki `eylem` satırlarının
 * fikstürdeki toplamıdır (D17: süregelen anahtarlar rozete girmez; fikstürde her sayaç 1). Tetik adı
 * yalınken (veriden ÖNCE) bulunsaydı menü iskelet olurdu: satır iddiaları zamanlama şansına kalır,
 * yokluk iddiaları da sahte yeşil verirdi.
 */
async function bellMenusunuAc(role: SatirRolu) {
  mockedUseOrganization.mockReturnValue(orgValue(role));
  mockedFetchPendingCounts.mockResolvedValue(TUM_ANAHTARLAR_BIR);
  const beklenenToplam = satirTanimlariniOlustur()
    .filter((t) => t.tur === 'eylem')
    .reduce((toplam, t) => toplam + (TUM_ANAHTARLAR_BIR[t.anahtar] ?? 0), 0);
  // 0 olsaydı zil adı veriden önce de sonra da yalın kalırdı: bekleme hiçbir şeyi ölçmezdi.
  expect(beklenenToplam).toBeGreaterThan(0);
  const user = userEvent.setup();
  const router = createMemoryRouter(
    [
      { path: '/', element: <NotificationBell /> },
      // Panodaki HER hedef için bir rota: hangi satırın tıklanabildiğini (`eylem`) katalog belirler;
      // bugün süregelen olanlar (fees, KVKK, documents) tıklanmaz, ama tür değişirse tıklama yine
      // tanımlı bir rotaya iner.
      { path: '/attendance', element: <div>attendance</div> },
      { path: '/attendance/alerts', element: <div>attendance-alerts</div> },
      { path: '/leave', element: <div>leave</div> },
      { path: '/fees', element: <div>fees</div> },
      { path: '/settings/kayit/kvkk', element: <div>settings-privacy</div> },
      // G45 Faz 3 Görev 6 (E27) — eksik_evrak'ın hedefi. `/documents` route
      // string'i routes/router.tsx'teki GERÇEK `path: '/documents'` İLE AYNI.
      { path: '/documents', element: <div>documents</div> },
    ],
    { initialEntries: ['/'] },
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  await user.click(await screen.findByRole('button', { name: LAYOUT_METIN.bildirim.zilAriaSayili(beklenenToplam) }));
  const menu = await screen.findByRole('menu');
  return { router, user, menu };
}

/** notification-bell'i açar, `etiket` satırına tıklar, gerçekleşen rotayı döner. */
async function bellHedefiOlc(role: SatirRolu, etiket: string): Promise<string> {
  const { router, user, menu } = await bellMenusunuAc(role);
  await user.click(within(menu).getByText(etiket));
  // G45 Faz 3 Görev 6 (E27) — eskiden yalnız `pathname` karşılaştırılıyordu;
  // eksik_evrak'ın hedefi `/documents?durum=eksik` bir query string TAŞIR
  // (features/documents/filtreler.ts:filtreleriYaz sözleşmesi) — yalnız
  // pathname derin bağlantıyı SESSİZCE düşürürdü (ampirik kanıt: bu satır
  // eklenmeden ÖNCE bu test KIRMIZI düşüyordu, '/documents' ≠
  // '/documents?durum=eksik'). `location.search` `?` işaretini KENDİ İÇİNDE
  // taşır (react-router sözleşmesi) — ayrıca eklenmez. D17'den beri eksik_evrak
  // süregelendir ve tıklanmaz: o hedefin TAM dizesi (query dahil) süregelen
  // kolda katalogla karşılaştırılır.
  const yol = router.state.location.pathname + router.state.location.search;
  cleanup();
  return yol;
}

/**
 * Bir pano satırını zil tarafıyla karşılaştırır. Zil tarafındaki ölçümü satırın kataloğdaki TÜRÜ belirler
 * (D17): `eylem` satırında zilin gerçek tıklama-navigasyonu, `suregelen` satırında katalog hedefi ve
 * menüde YOKLUK.
 */
async function panoSatiriniZilleKarsilastir(role: SatirRolu, satir: DikkatSatiriTanimi): Promise<void> {
  // DikkatGerektirenler tarafı — Link doğrudan gerçek href taşır.
  render(
    <MemoryRouter>
      <DikkatGerektirenler veri={TUM_ANAHTARLAR_BIR} />
    </MemoryRouter>,
  );
  const dikkatLinki = screen.getByRole('link', { name: new RegExp(satir.etiket) });
  expect(dikkatLinki).toHaveAttribute('href', satir.href);
  cleanup();

  const katalogSatiri = zilKatalogSatiri(role, satir.anahtar);
  // Etiket eşliği: zil satırı eskiden panonun etiketiyle bulunurdu, etiketler ayrışırsa test o zaman da
  // kırılırdı; süregelen kolda zil satırı çizmediği için bu eşlik burada AÇIKÇA sınanır.
  expect(katalogSatiri.etiket).toBe(satir.etiket);

  if (katalogSatiri.tur === 'eylem') {
    // notification-bell tarafı — GERÇEK tıklama sonrası ulaşılan rota.
    const bellYolu = await bellHedefiOlc(role, satir.etiket);
    expect(bellYolu).toBe(satir.href);
    return;
  }

  // suregelen (D17): zil satırı çizmez. Hedef senkronu zilin kendi kaynağı olan katalogla BİREBİR (query
  // string dahil: '/documents?durum=eksik'); yokluk ölçümü menü açılıp veri geldikten SONRA yapılır.
  expect(katalogSatiri.href).toBe(satir.href);
  const { menu } = await bellMenusunuAc(role);
  // Veri geldi: menü iskelet değil, eylem satırlarını taşır (yoksa aşağıdaki yokluk iddiası boş geçerdi).
  expect(within(menu).getAllByRole('menuitem').length).toBeGreaterThan(0);
  expect(within(menu).queryByText(katalogSatiri.etiket)).not.toBeInTheDocument();
}

beforeEach(() => {
  mockedUseLocations.mockReturnValue(locationValue());
});

describe('Dikkat Gerektirenler ↔ Bildirim zili — href senkronu (KÜÇÜK-1)', () => {
  it.each(KURUCU_SATIRLARI)('owner: "%s" satırı iki bileşende de AYNI hedefe gider ($anahtar)', async (satir) => {
    await panoSatiriniZilleKarsilastir('owner', satir);
  });
});
