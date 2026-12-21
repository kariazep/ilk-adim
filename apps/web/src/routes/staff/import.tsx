import { useOrganization } from '../../hooks/use-organization';
import { IceAktarSihirbazi } from '../../features/staff-members/import/components/ice-aktar-sihirbazi';

// routes/staff/import.tsx — G85-B (Dalga B, görev kartı adım 9). Excel/
// CSV'den personel toplu içe aktarma sayfası; yükleniyor/hata durumları
// IceAktarSihirbazi'nin İÇİNDE, önizleme sorgusuna göre ele alınır.
//
// Hook KOŞULSUZ, en üstte çağrılır (react-hooks/rules-of-hooks) — erken
// dönüş (`!organization`) hook çağrısından SONRA.
export default function StaffImportPage() {
  const { organization } = useOrganization();

  if (!organization) return null;

  return <IceAktarSihirbazi organizationId={organization.organizationId} />;
}
