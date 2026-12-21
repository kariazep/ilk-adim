import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { reminderKeys, fetchOverdueReminders } from '../../features/reminders/api';
import { REMINDERS_METIN } from '../../features/reminders/messages';
import { HatirlatmaListesi } from '../../features/reminders/components/hatirlatma-listesi';
import { HatirlatmaTaslak } from '../../features/reminders/components/hatirlatma-taslak';
import { GecmisTablosu } from '../../features/reminders/components/gecmis-tablosu';
import { communicationKeys, fetchCommunicationLogs } from '../../features/communication/api';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari, kampusCiktiEtiketi } from '../../features/locations/filter';

// routes/reminders/manual.tsx — Aşama 16 Dalga 4 (operasyon) Görev 13:
// /reminders/manual (Manuel Hatırlatma). AidatReminderAssistant klonu
// (4ff0a4c `:34-177`, eski uygulama, silindi) — akış: gecikmiş liste + elle
// yazılan hatırlatma metni + Kopyala/Yazdır GERÇEK (gönderim kanalı satırı
// Y3-5b'de kalktı, §19) + G11'in communication_logs günlüğünü TÜKETEN Geçmiş tablosu.
//
// Durumlar (§10.3): yükleniyor (İKİ sorgu — gecikmiş liste +
// iletişim günlüğü — TAMAMI çözülene kadar tek iskelet) / hata (ikisinden
// biri hata verirse, ikisi de yeniden denenir) / içerik. "Boş" (hiç gecikmiş
// ödeme yok) SAYFA düzeyinde bir dala AÇILMAZ — leave/index.tsx:IzinListesi
// kalıbıyla AYNI ilke: HatirlatmaListesi/GecmisTablosu KENDİ boş durumlarını
// taşır (Geçmiş tablosu, gecikmiş liste boşalsa bile ayrı bir değer taşımaya
// devam eder).
export default function RemindersManualPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  const orgId = organization?.organizationId;
  const orgAdi = organization?.organization.name ?? '';

  const overdueQuery = useQuery({
    queryKey: reminderKeys.overdue(orgId ?? 'yok'),
    queryFn: () => fetchOverdueReminders(orgId as string),
    enabled: Boolean(orgId),
  });

  const logsQuery = useQuery({
    queryKey: communicationKeys.list(orgId ?? 'yok', 'hatirlatma', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchCommunicationLogs(orgId as string, 50, 'hatirlatma', kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });

  // G113 T8 — grup sayfası: H1 grup adıdır ("Aidatlar"), sekme satırı hemen altında; "Hatırlatmalar"
  // sekmesi bu sayfadır. Satır kancalardan SONRA, ilk erken dönüşten ÖNCE bir kez kurulur. Eski sayfa
  // başlığı anahtarı (`sayfa.baslik`) mesaj dosyasında kalır.
  const grupEtiketi = SEKME_GRUPLARI.aidatlar.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('aidatlar')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  if (overdueQuery.isPending || logsQuery.isPending) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-96 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (overdueQuery.isError || logsQuery.isError) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={REMINDERS_METIN.hata.baslik}
          description={REMINDERS_METIN.hata.aciklama}
          action={
            <Button
              onClick={() => {
                void overdueQuery.refetch();
                void logsQuery.refetch();
              }}
            >
              {REMINDERS_METIN.hata.tekrarDene}
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const rows = overdueQuery.data;
  const logs = logsQuery.data;
  const selectedRow = rows.find((row) => row.childId === selectedChildId) ?? null;

  return (
    <PageContainer title={grupEtiketi} description={REMINDERS_METIN.sayfa.aciklama} sekmeler={grupSekmeSatiri}>
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <HatirlatmaListesi
              rows={rows}
              selectedChildId={selectedChildId}
              onSelect={(row) => setSelectedChildId(row.childId)}
            />
          </div>
          <div className="lg:col-span-7">
            <HatirlatmaTaslak
              orgId={orgId as string}
              orgAdi={orgAdi}
              row={selectedRow}
              kampusEtiketi={kampusCiktiEtiketi(locations, activeLocationId)}
            />
          </div>
        </div>
        <GecmisTablosu logs={logs} />
      </div>
    </PageContainer>
  );
}
