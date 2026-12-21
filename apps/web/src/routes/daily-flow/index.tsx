import { PageContainer } from '../../components/layout/page-container';
import { GunlukAkisSekmesi } from '../../features/bulletins/components/gunluk-akis-sekmesi';
import { BULTEN_METIN } from '../../features/bulletins/messages';
import { useOrganization } from '../../hooks/use-organization';

// routes/daily-flow/index.tsx — Y4-6 (F1): /daily-flow (Günlük Akış). Öğretmen Odası'nın "Günlük
// Akış" sekmesi kendi sayfasına taşındı; gövde AYNEN `GunlukAkisSekmesi`dir.
export default function DailyFlowPage() {
  const { organization } = useOrganization();
  const metin = BULTEN_METIN.gunlukAkisSayfasi;

  return (
    <PageContainer title={metin.baslik} description={metin.aciklama}>
      <GunlukAkisSekmesi orgId={organization?.organizationId ?? ''} />
    </PageContainer>
  );
}
