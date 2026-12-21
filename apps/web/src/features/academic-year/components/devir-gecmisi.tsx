import { Card } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Skeleton } from '../../../components/ui/skeleton';
import type { RolloverSummary } from '../api';
import { ACADEMIC_YEAR_METIN } from '../messages';

// features/academic-year/components/devir-gecmisi.tsx — G67-C Görev 2
// (Sonnet-B; plan "Dalga C", spec §4). Son 10 devir kaydını listeler
// (`fetchRollovers` zaten `.limit(10)` ile sınırlı gelir — burada ayrıca
// kırpma YOK). Üç durum: yükleniyor (iskelet), boş, dolu liste.
function tarihGoster(iso: string): string {
  return new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function DevirGecmisi({ kayitlar, yukleniyor }: { kayitlar: RolloverSummary[]; yukleniyor: boolean }) {
  const M = ACADEMIC_YEAR_METIN.gecmis;

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-subtitle font-semibold text-natural-text">{M.baslik}</h2>
      {yukleniyor ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : kayitlar.length === 0 ? (
        <p className="text-body text-natural-text-secondary">{M.bos}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {kayitlar.map((k) => (
            <Card key={k.id} className="flex flex-row flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex flex-col gap-1">
                <span className="text-body font-semibold text-natural-text">{M.satir(k.fromYear, k.toYear)}</span>
                <span className="text-caption text-natural-text-muted">
                  {tarihGoster(k.appliedAt ?? k.updatedAt)}
                  {k.ozet ? ` — ${M.ozet(k.ozet)}` : ''}
                </span>
              </div>
              <Badge tone={k.status === 'applied' ? 'success' : 'neutral'}>
                {k.status === 'applied' ? M.durum.applied : M.durum.draft}
              </Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
