import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { Clock3, Send, AlertTriangle } from 'lucide-react';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Button } from '../../components/ui/button';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { SekmeCubugu, sekmePanelOzellikleri, type SekmeTanimi } from '../../components/ui/sekme-cubugu';
import { attendanceAlertKeys, fetchAttendanceAlertDetaylari } from '../../features/attendance-alerts/api';
import { ATTENDANCE_ALERT_METIN } from '../../features/attendance-alerts/messages';
import {
  UyariListesi,
  ALERT_SEKME_DURUMLARI,
  type AlertSekmeId,
} from '../../features/attendance-alerts/components/uyari-listesi';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';

// routes/attendance/alerts.tsx — G24 Faz 5 (Görev 5): `/attendance/alerts`,
// yönetici onay kuyruğu ekranı. Üç sekme
// (Bekleyen/Gönderilen/Hatalı & İptal), `?sekme=` adresleme —
// announcements/index.tsx + Y4-6'da kaldırılan eski Öğretmen Odası sayfası kalıbı AYNEN: ayrı
// bir useState+senkron useEffect YOK, `sekme` doğrudan `useSearchParams`'tan
// TÜRETİLİR; geçersiz/eksik değer sessizce 'bekleyen'e düşer, sekme
// geçişleri `replace: true` ile tarayıcı geçmişini şişirmez.
//
// Kampüs filtresi (§3.3) — `attendance_alerts` tablosunun KENDİSİNDE
// `location_id` kolonu YOK (yalnız kuralın location_id'si, embed'de
// `kuralLocationId`) — bu yüzden bir sunucu-taraflı `.eq()` DEĞİL,
// İSTEMCİ-taraflı bir GÖRÜNTÜLEME süzgecidir: `kuralLocationId===null`
// (kural tüm kampüslere uygulanır) HER ZAMAN görünür kalır, aksi halde
// seçili kampüsle eşleşmesi gerekir. Tek kampüslü okulda `activeLocationId`
// HER ZAMAN o kampüsün id'sidir (use-locations.tsx `activeLocationId` useMemo'su) — süzgeç fiilen
// no-op'tur; kampüs SEÇİCİSİ zaten global bir bileşendir (topbar), bu ekran
// KENDİ seçicisini KURMAZ.
const SEKMELER: SekmeTanimi<AlertSekmeId>[] = [
  { id: 'bekleyen', etiket: ATTENDANCE_ALERT_METIN.uyariEkrani.sekmeler.bekleyen, icon: Clock3 },
  { id: 'gonderilen', etiket: ATTENDANCE_ALERT_METIN.uyariEkrani.sekmeler.gonderilen, icon: Send },
  { id: 'hatali', etiket: ATTENDANCE_ALERT_METIN.uyariEkrani.sekmeler.hatali, icon: AlertTriangle },
];
const SEKME_KIMLIKLERI: readonly string[] = SEKMELER.map((s) => s.id);

export default function AttendanceAlertsPage() {
  const { organization } = useOrganization();
  const { activeLocationId } = useLocations();
  const [searchParams, setSearchParams] = useSearchParams();

  const orgId = organization?.organizationId;

  const sekmeParam = searchParams.get('sekme');
  const sekme: AlertSekmeId = sekmeParam && SEKME_KIMLIKLERI.includes(sekmeParam) ? (sekmeParam as AlertSekmeId) : 'bekleyen';

  const durumlar = ALERT_SEKME_DURUMLARI[sekme];
  const query = useQuery({
    queryKey: attendanceAlertKeys.detay(orgId ?? 'yok', durumlar),
    queryFn: () => fetchAttendanceAlertDetaylari(orgId as string, durumlar),
    enabled: Boolean(orgId),
  });

  const rows = useMemo(() => {
    const tumu = query.data ?? [];
    if (activeLocationId === 'all') return tumu;
    return tumu.filter((row) => row.kuralLocationId === null || row.kuralLocationId === activeLocationId);
  }, [query.data, activeLocationId]);

  const K = ATTENDANCE_ALERT_METIN.uyariEkrani;

  // G113 T8 — grup sayfası: H1 grup adıdır ("Yoklama"), rota sekme satırı hemen altında. Aşağıdaki
  // durum süzgeci `SekmeCubugu` (Bekleyen/Gönderilen/Hatalı & İptal) ÜÇÜNCÜ düzey olarak aynen kalır.
  const grupEtiketi = SEKME_GRUPLARI.yoklama.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('yoklama')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  function sekmeSec(next: AlertSekmeId) {
    setSearchParams({ sekme: next }, { replace: true });
  }

  return (
    <PageContainer title={grupEtiketi} description={K.aciklama} sekmeler={grupSekmeSatiri}>
      <SekmeCubugu sekmeler={SEKMELER} aktif={sekme} onSecim={sekmeSec} ariaLabel={K.baslik} panelIdOneki="uyari" />

      <div className="pt-2" {...sekmePanelOzellikleri('uyari', sekme)}>
        {query.isPending ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : query.isError ? (
          <EmptyState
            title={K.hata.baslik}
            description={K.hata.aciklama}
            action={<Button onClick={() => void query.refetch()}>{K.hata.tekrarDene}</Button>}
          />
        ) : (
          <UyariListesi orgId={orgId as string} sekme={sekme} rows={rows} />
        )}
      </div>
    </PageContainer>
  );
}
