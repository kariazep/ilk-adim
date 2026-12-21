import { useContext } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOrganization } from './use-organization';
import { LocationContext } from './use-locations';
import { fetchPendingCounts, notificationKeys, type PendingCounts } from '../features/notifications/api';

// hooks/use-bekleyen-sayaclar.ts — G113 Dalga 1 · T7 (K-G113-11). Menü öğelerinin rozet sayaçlarının
// (Yoklama ← mazeret + uyarı; Aidatlar rozeti Y4-4'te kalktı) TEK okuması: `get_pending_counts`
// RPC'sinin ham sayaç nesnesi. Topbar bildirim zili (components/layout/notification-bell.tsx) AYNI sorguyu
// kullanır — `notificationKeys.pending` anahtarı, `enabled` koşulu ve 60 sn yenileme birebir aynıdır, bu yüzden
// TanStack Query iki tüketici için TEK ağ isteği yapar.
//
// Yaprak modül ilkesi: ithalat YALNIZ `features/notifications/api` (tek RPC çağrısı) — Sidebar AppShell'in
// doğrudan parçasıdır, buraya ağır bir komşu modül çekmek giriş yükünü büyütürdü. Süregelen sayaçlar
// (eksik evrak, geciken fatura, bayat rıza) menüye girmez; zil ve pano gösterir.
//
// Aktif konum `useLocations()` ile DEĞİL `useContext(LocationContext)` ile okunur: `useLocations` sağlayıcı
// yoksa hata fırlatır ve Sidebar bazı testlerde (ör. tests/ui/sidebar.test.tsx) LocationProvider ya da
// mock olmadan render edilir; bağlam null-güvenlidir. Üretimde AppShell her zaman sağlayıcı altındadır. Bağlam
// yoksa ya da 'all' ise konum `null` (okul geneli) olur — RPC'nin `p_location` sözleşmesi.
export function useBekleyenSayaclar(): PendingCounts | undefined {
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;
  const aktifKonum = useContext(LocationContext)?.activeLocationId ?? 'all';
  const locationId = aktifKonum === 'all' ? null : aktifKonum;

  const query = useQuery({
    queryKey: notificationKeys.pending(orgId ?? 'yok', locationId),
    queryFn: () => fetchPendingCounts(orgId as string, locationId),
    enabled: Boolean(orgId),
    refetchInterval: 60_000,
  });

  return query.data;
}
