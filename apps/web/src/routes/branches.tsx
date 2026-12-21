import { SEKME_GRUPLARI, grupSekmeleri } from '../components/layout/sekme-katalogu';
import { UI_METIN } from '../components/ui/messages';
import { SayfaSekmeleri } from '../components/ui/sayfa-sekmeleri';
import { useOrganization } from '../hooks/use-organization';
import { DagitimSihirbazi } from '../features/distribution/components/dagitim-sihirbazi';

// routes/branches.tsx — G66 Dalga C (Sonnet-B; plan "Dalga C", spec §4).
// Şube dağıtımı sihirbazı sayfası. `useOrganization` KOŞULSUZ en üstte
// (react-hooks/rules-of-hooks), erken dönüş SONRA.
//
// G113 Dalga 1 · T8 — "Kayıt ve Kura" grup sayfası: H1 grup adıdır, sekme satırı (burada kurulur,
// sihirbaza `sekmeler` olarak geçer) hemen altında; "Şube dağıtımı" sekmesi bu sayfadır.
export default function BranchesPage() {
  const { organization } = useOrganization();

  const grupEtiketi = SEKME_GRUPLARI.kayitKura.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('kayitKura')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  if (!organization) return null;

  return <DagitimSihirbazi organizationId={organization.organizationId} sekmeler={grupSekmeSatiri} />;
}
