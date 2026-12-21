// routes/settings/eski-rota-yonlendirmesi.tsx — G55 Dalga 1 (KARAR-023, spec R2).
// router.tsx'in ayar-rotalari.ts `eskiRotaYonlendirmeleri()` listesinden ÜRETTİĞİ
// kalıcı yönlendirme öğesi. `generatePath` ':id' gibi alt-rota parametrelerini
// hedefe taşır; search + hash KORUNUR (D-5: arama sonuçları ve yer imleri
// `#ayar-*` çıpası taşır). Eager import edilir — yalnız react-router'a bağlıdır,
// giriş paketine ek yük yok.
import { Navigate, generatePath, useLocation, useParams } from 'react-router';

export function EskiRotaYonlendirmesi({ hedef }: { hedef: string }) {
  const params = useParams();
  const { search, hash } = useLocation();
  const pathname = generatePath(hedef, params as Record<string, string>);
  return <Navigate to={{ pathname, search, hash }} replace />;
}
