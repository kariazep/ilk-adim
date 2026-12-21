import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatTutar } from '@shared/fees';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { VeriTablosu, VeriKarti } from '../../components/ui/veri-tablosu';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { feeKeys, fetchFeePlans, type FeePlanRow } from '../../features/fees/api';
import { FEES_METIN } from '../../features/fees/messages';
import { FeePlanDialog } from '../../features/fees/components/fee-plan-dialog';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari } from '../../features/locations/filter';

// routes/fees/plans.tsx — Görev 8: /fees/plans. Durumlar (§10.3): yükleniyor /
// hata / içerik. Aktif/Pasif Badge DURUMDUR
// (kategori/kimlik DEĞİL) — aktif=success, pasif=neutral (Global Kısıtlar
// AYNEN).
//
// "Yeni Plan" (başlık) VE boş-durum "Plan Ekle" VE satır "Düzenle" ÜÇÜ DE
// AYNI FeePlanDialog örneğine bağlanır — `dialogTarget` union'ı (`'new'` |
// FeePlanRow | null) hangi modda açılacağını taşır. Dialog `key` prop'uyla
// hedefe göre remount edilir (bkz. fee-plan-dialog.tsx dosya başı yorumu) —
// classes/detail.tsx'teki tek-kayıt senaryosundan FARKLI: burada AYNI
// dialog örneği listedeki FARKLI planlar arasında yeniden kullanılıyor.
export default function FeePlansPage() {
  const { organization } = useOrganization();
  const { activeLocationId } = useLocations();
  const [dialogTarget, setDialogTarget] = useState<FeePlanRow | 'new' | null>(null);

  const orgId = organization?.organizationId;

  const plansQuery = useQuery({
    queryKey: feeKeys.plans(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchFeePlans(orgId as string, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });

  // G113 T8 — grup sayfası: H1 grup adıdır ("Aidatlar"), sekme satırı hemen altında; "Planlar"
  // sekmesi bu sayfadır. Satır kancalardan SONRA, ilk erken dönüşten ÖNCE bir kez kurulur; her dal
  // satırı alır. Eski sayfa başlığı anahtarı (`planlar.baslik`) mesaj
  // dosyasında kalır; tablo etiketi (`VeriTablosu etiket`) hâlâ onu kullanır.
  const grupEtiketi = SEKME_GRUPLARI.aidatlar.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('aidatlar')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  if (plansQuery.isPending) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (plansQuery.isError) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={FEES_METIN.hata.baslik}
          description={FEES_METIN.hata.aciklama}
          action={<Button onClick={() => void plansQuery.refetch()}>{FEES_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  const plans = plansQuery.data;
  const { kolonlar, durum, form } = FEES_METIN.planlar;

  const dialogDefaultValues =
    dialogTarget && dialogTarget !== 'new'
      ? {
          name: dialogTarget.name,
          amount: dialogTarget.amount,
          period: dialogTarget.period,
          academicYear: dialogTarget.academicYear,
          isActive: dialogTarget.isActive,
        }
      : undefined;

  return (
    <PageContainer
      title={grupEtiketi}
      description={FEES_METIN.planlar.aciklama}
      sekmeler={grupSekmeSatiri}
      actions={<Button onClick={() => setDialogTarget('new')}>{FEES_METIN.planlar.yeniPlan}</Button>}
    >
      {plans.length === 0 ? (
        <EmptyState
          title={FEES_METIN.planlar.bos.baslik}
          description={FEES_METIN.planlar.bos.aciklama}
          action={<Button onClick={() => setDialogTarget('new')}>{FEES_METIN.planlar.bos.eylem}</Button>}
        />
      ) : (
        <VeriTablosu
          etiket={FEES_METIN.planlar.baslik}
          kolonlar={[
            kolonlar.ad,
            { anahtar: 'tutar', icerik: kolonlar.tutar, hizala: 'sag' },
            kolonlar.donem,
            kolonlar.egitimYili,
            kolonlar.durum,
            kolonlar.islemler,
          ]}
          kartlar={plans.map((plan) => (
            <VeriKarti
              key={plan.id}
              baslik={plan.name}
              rozet={<Badge tone={plan.isActive ? 'success' : 'neutral'}>{plan.isActive ? durum.aktif : durum.pasif}</Badge>}
              alanlar={[
                { etiket: kolonlar.tutar, deger: <span className="tabular-nums">{formatTutar(plan.amount)}</span> },
                { etiket: kolonlar.donem, deger: form.donemSecenekleri[plan.period] },
                { etiket: kolonlar.egitimYili, deger: plan.academicYear ?? '—' },
              ]}
              islemler={
                <Button variant="ghost" size="md" onClick={() => setDialogTarget(plan)}>
                  {FEES_METIN.planlar.duzenle}
                </Button>
              }
            />
          ))}
        >
          {plans.map((plan) => (
            <tr key={plan.id} className="border-b border-natural-border-subtle last:border-b-0">
              <td className="px-4 py-3 text-body text-natural-text">{plan.name}</td>
              {/* madde 3 — text-right tabular-nums (mono aile DEĞİL — G93-B, D2). */}
              <td className="px-4 py-3 text-right text-body text-natural-text tabular-nums">
                {formatTutar(plan.amount)}
              </td>
              <td className="px-4 py-3 text-body text-natural-text">{form.donemSecenekleri[plan.period]}</td>
              <td className="px-4 py-3 text-body text-natural-text">{plan.academicYear ?? '—'}</td>
              <td className="px-4 py-3">
                <Badge tone={plan.isActive ? 'success' : 'neutral'}>
                  {plan.isActive ? durum.aktif : durum.pasif}
                </Badge>
              </td>
              <td className="px-4 py-3">
                {/* madde 5 — satır eylemi sm→md. */}
                <Button variant="ghost" size="md" onClick={() => setDialogTarget(plan)}>
                  {FEES_METIN.planlar.duzenle}
                </Button>
              </td>
            </tr>
          ))}
        </VeriTablosu>
      )}

      {orgId ? (
        <FeePlanDialog
          key={dialogTarget === 'new' ? 'new' : (dialogTarget?.id ?? 'closed')}
          open={dialogTarget !== null}
          onOpenChange={(open) => {
            if (!open) setDialogTarget(null);
          }}
          orgId={orgId}
          feePlanId={dialogTarget && dialogTarget !== 'new' ? dialogTarget.id : undefined}
          defaultValues={dialogDefaultValues}
        />
      ) : null}
    </PageContainer>
  );
}
