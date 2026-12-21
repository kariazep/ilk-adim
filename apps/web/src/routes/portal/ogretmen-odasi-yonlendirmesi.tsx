// routes/portal/ogretmen-odasi-yonlendirmesi.tsx — Y4-6 (F2). Öğretmen Odası sayfası kalktı; eski
// `/portal/teacher?sekme=…` adresleri (yer imleri, paylaşılmış bağlantılar) yeni adrese
// `<Navigate replace />` ile yönlenir (docs/route-redirects.md). Tabloda olmayan ya da boş `sekme`
// değeri Genel Durum'a (`/`) düşer. Eager import edilir — yalnız react-router'a bağlıdır
// (settings/eski-rota-yonlendirmesi.tsx ile aynı kalıp).
import { Navigate, useSearchParams } from 'react-router';

export const OGRETMEN_ODASI_YONLENDIRMELERI: Readonly<Record<string, string>> = {
  'gunluk-akis': '/daily-flow',
  galeri: '/gallery',
  ilac: '/health?sekme=ilac',
  yoklama: '/attendance',
};

export const OGRETMEN_ODASI_VARSAYILAN_HEDEF = '/';

export function ogretmenOdasiHedefi(sekme: string | null): string {
  if (sekme !== null && Object.hasOwn(OGRETMEN_ODASI_YONLENDIRMELERI, sekme)) {
    return OGRETMEN_ODASI_YONLENDIRMELERI[sekme];
  }
  return OGRETMEN_ODASI_VARSAYILAN_HEDEF;
}

export function OgretmenOdasiYonlendirmesi() {
  const [searchParams] = useSearchParams();
  return <Navigate to={ogretmenOdasiHedefi(searchParams.get('sekme'))} replace />;
}
