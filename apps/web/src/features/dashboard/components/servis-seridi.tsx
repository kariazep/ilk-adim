import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { EmptyState } from '../../../components/ui/empty-state';
import type { ServiceRouteRow } from '../../transport/api';
import { DASHBOARD_METIN } from '../messages';

// features/dashboard/components/servis-seridi.tsx — G30 Faz 3 (§2,
// Yönetici): rota YOKSA EmptyState (kart AYNEN "gizleme değil") — sorgu
// henüz ÇÖZÜLMEDİYSE (`rotalar === undefined`) blok sessizce hiç render
// edilmez (dashboard.tsx'in mevcut ikincil-blok kalıbı: diğer rol panosu
// sorgularıyla AYNI "henüz yükleniyor" ilkesi).
export interface ServisSeridiProps {
  rotalar: ServiceRouteRow[] | undefined;
  sayilar: Map<string, number> | undefined;
}

export function ServisSeridi({ rotalar, sayilar }: ServisSeridiProps) {
  const K = DASHBOARD_METIN.yonetici.servis;
  if (!rotalar) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{K.baslik}</CardTitle>
      </CardHeader>
      <CardContent>
        {rotalar.length === 0 ? (
          <EmptyState title={K.bos.baslik} description={K.bos.aciklama} />
        ) : (
          <ul className="flex flex-wrap gap-2">
            {rotalar.map((rota) => (
              <li key={rota.id} className="rounded-xl border border-natural-border-subtle px-3 py-2">
                <p className="text-body font-semibold text-natural-text">{rota.name}</p>
                <p className="tabular-nums text-caption text-natural-text-muted">
                  {K.ogrenciSayisi(sayilar?.get(rota.id) ?? 0)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
