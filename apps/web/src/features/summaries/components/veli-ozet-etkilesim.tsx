import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import type { IlgiGerektirenVeli } from '../hesaplar';
import { SUMMARIES_METIN } from '../messages';

// features/summaries/components/veli-ozet-etkilesim.tsx — G30 Faz 6:
// /ozet/veli'nin "İlgi Gerektiren Veliler" (K-E2 ölçütü) bloğu. Y4-5a: aynı
// dosyadaki "Veli Etkileşimi" bloğu (mesaj okuma oranı barı) okundu izleriyle
// birlikte kalktı; dosya adı kart başlığı bekçisinin kapsamı için korunur.
export interface IlgiGerektirenListesiProps {
  veliler: IlgiGerektirenVeli[];
}

export function IlgiGerektirenListesi({ veliler }: IlgiGerektirenListesiProps) {
  const K = SUMMARIES_METIN.veli.ilgiGerektiren;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display font-bold">{K.baslik}</CardTitle>
        {/* K-E2 (BAĞLAYICI) — ölçüt METİN OLARAK ekranda görünür. */}
        <p className="text-caption text-natural-text-secondary">{K.olcut}</p>
      </CardHeader>
      <CardContent>
        {veliler.length === 0 ? (
          <p className="text-caption text-natural-text-muted">{K.bos}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {veliler.map((veli) => (
              <li key={veli.guardianId} className="flex flex-wrap items-center justify-between gap-2" data-testid="ilgi-gerektiren-satiri">
                <span className="text-body text-natural-text">{veli.adSoyad}</span>
                <div className="flex flex-wrap gap-1.5">
                  {veli.sebepler.map((sebep) => (
                    <Badge key={sebep} tone="warning">
                      {K.sebep[sebep]}
                    </Badge>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
