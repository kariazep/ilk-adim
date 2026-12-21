import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '../../components/ui/sheet';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { leaveKeys, fetchStaffLeaves } from '../../features/leave/api';
import { LEAVE_METIN } from '../../features/leave/messages';
import { izinTanimiOlustur } from '../../features/leave/disa-aktarim';
import { IzinFormu } from '../../features/leave/components/izin-formu';
import { IzinListesi } from '../../features/leave/components/izin-listesi';
import { staffKeys, fetchStaffMembers } from '../../features/staff-members/api';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusAnahtari, kampusFiltresi, kampusCiktiEtiketi } from '../../features/locations/filter';

// routes/leave/index.tsx — Aşama 16 Dalga 4 (operasyon) Görev 5: /leave (İzin
// Yönetimi). LeaveSection klonu (4ff0a4c) — G4'ün staff_leaves durum-
// makinesini (create_staff_leave/resolve_staff_leave) TÜKETİR, G3'ün
// fetchStaffMembers'ından (features/staff-members/api.ts, features/staff/*
// DEĞİL) personel roster'ını KURAR (form Select'i için).
//
// Üç durum (§10.3): yükleniyor (İKİ sorgu — personel roster'ı + izin dökümü —
// TAMAMI çözülene kadar tek iskelet) / hata (ikisinden biri hata verirse,
// ikisi de yeniden denenir) / içerik (İzinFormu + İzinListesi). Uygulamaya
// yalnız kurucu girer (Y5); Onayla/Reddet ve form'un "herkes adına talep"
// Select'i koşulsuz görünür.
//
// Kampüs davranışı (G58 D3/D5) — personel sorgusu SEÇİLİ KAMPÜSE göre
// SUNUCUDA süzülür (`fetchStaffMembers`'ın 2. argümanı); izin listesi
// (`staff_leaves`'te `location_id` YOK) org geneli çekilir ve bu personel
// kümesine göre İSTEMCİDE daraltılır (`kampusStaffIds`/`leavesKampus`).
export default function LeavePage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  // G93-F/B1 — form-önce sayfa: "İzin Talebi Oluştur" formu artık sayfa
  // gövdesinde değil, PageHeader'ın primary düğmesiyle açılan bir `Sheet`'te;
  // tetik KOŞULSUZ görünür.
  const [formAcik, setFormAcik] = useState(false);

  const orgId = organization?.organizationId;
  const kampus = kampusAnahtari(activeLocationId);
  const filtre = kampusFiltresi(activeLocationId);

  const staffQuery = useQuery({
    queryKey: staffKeys.list(orgId ?? 'yok', kampus),
    queryFn: () => fetchStaffMembers(orgId as string, filtre),
    enabled: Boolean(orgId),
  });

  const leaveQuery = useQuery({
    queryKey: leaveKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchStaffLeaves(orgId as string),
    enabled: Boolean(orgId),
  });

  // G113 T8 — grup sayfası: H1 grup adıdır ("Personel"), sekme satırı hemen altında; "İzinler"
  // sekmesi bu sayfadır. Satır kancalardan SONRA, ilk erken dönüşten ÖNCE bir kez kurulur. Eski
  // sayfa başlığı anahtarı (`sayfa.baslik`) mesaj dosyasında kalır.
  const grupEtiketi = SEKME_GRUPLARI.personel.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('personel')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  if (staffQuery.isPending || leaveQuery.isPending) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        {/* G93-F/B1 — form-önce: iskelet artık listeyi taklit eder, form
            Sheet'te olduğundan ikinci form-boyu kutu YOK. */}
        <div className="flex flex-col gap-4">
          <Skeleton className="h-64 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (staffQuery.isError || leaveQuery.isError) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={LEAVE_METIN.hata.baslik}
          description={LEAVE_METIN.hata.aciklama}
          action={
            <Button
              onClick={() => {
                void staffQuery.refetch();
                void leaveQuery.refetch();
              }}
            >
              {LEAVE_METIN.hata.tekrarDene}
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const staffRows = staffQuery.data;
  const leaves = leaveQuery.data;

  // Kampüs seçiliyken izin dökümü yalnız seçili kampüsün personeline
  // daraltılır — bkz. dosya başı yorumu.
  const kampusStaffIds = new Set(staffRows.map((r) => r.id));
  const leavesKampus = filtre ? leaves.filter((l) => kampusStaffIds.has(l.staffId)) : leaves;

  // G109 T12 — Excel / CSV / PDF tanımı DÜZ nesnedir (useMemo yok: hook'lar erken dönüşlerden önce
  // çağrılır, tanım yalnız hazır dalda kurulur; menü tanımı tıklama anında okur). Satırlar ekranla
  // AYNI kümedir (`leavesKampus`); kampüs etiketi seçili kampüsü yazar.
  const disaAktarimTanimi = izinTanimiOlustur({
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    kampusEtiketi: kampusCiktiEtiketi(locations, activeLocationId),
    leaves: leavesKampus,
  });

  return (
    <PageContainer
      title={grupEtiketi}
      description={LEAVE_METIN.sayfa.aciklama}
      sekmeler={grupSekmeSatiri}
      actions={
        <>
          {/* G109 T12 — "Dışa aktar" menüsü. Sıra: Dışa aktar · İzin Talebi Oluştur (menü,
              primary eylemin hemen solunda). */}
          <DisaAktarMenusu
            tanim={disaAktarimTanimi}
            disabled={leaveQuery.isPending || leavesKampus.length === 0}
            disabledNedeni={leaveQuery.isPending ? UI_METIN.disaAktar.yukleniyor : UI_METIN.disaAktar.bos}
          />
          <Button onClick={() => setFormAcik(true)}>{LEAVE_METIN.form.baslik}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <IzinListesi orgId={orgId as string} leaves={leavesKampus} />
      </div>
      <Sheet open={formAcik} onOpenChange={setFormAcik}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:w-96">
          <SheetHeader>
            <SheetTitle>{LEAVE_METIN.form.baslik}</SheetTitle>
          </SheetHeader>
          <IzinFormu
            orgId={orgId as string}
            staffRows={staffRows}
            leaves={leavesKampus}
            onBasari={() => setFormAcik(false)}
          />
        </SheetContent>
      </Sheet>
    </PageContainer>
  );
}
