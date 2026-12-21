import { useOrganization } from '../../hooks/use-organization';
import { IceAktarSihirbazi } from '../../features/children/import/components/ice-aktar-sihirbazi';

// routes/children/import.tsx — G64 Dalga C Görev C5 (Sonnet-B). Excel'den
// öğrenci toplu içe aktarma sayfası (yükleniyor/hata durumları
// IceAktarSihirbazi'nin İÇİNDE, sınıf/deneme sorgularına göre ayrı ayrı ele
// alınır).
//
// Hook KOŞULSUZ, en üstte çağrılır (react-hooks/rules-of-hooks) — erken
// dönüş (`!organization`) hook çağrısından SONRA.
export default function ChildImportPage() {
  const { organization } = useOrganization();

  if (!organization) return null;

  return <IceAktarSihirbazi organizationId={organization.organizationId} />;
}
