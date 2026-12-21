// routes/settings/grup-yonlendirmesi.tsx — G55 Dalga 1 (plan D-2). Grup kökü
// (/settings/okul gibi) sayfa değildir; o grubun katalogdaki ilk sayfasına
// yönlendirir.
import { Navigate } from 'react-router';
import { grupIlkRotasi, type GrupSlug } from '../../features/settings/ayar-rotalari';

export function GrupYonlendirmesi({ grup }: { grup: GrupSlug }) {
  return <Navigate to={grupIlkRotasi(grup)} replace />;
}
