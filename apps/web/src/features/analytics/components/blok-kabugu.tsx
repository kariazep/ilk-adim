import { useId, type ReactNode } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { ExcelAktarDugmesi, type ExcelSayfa } from './excel-aktar-dugmesi';
import { ANALYTICS_METIN } from '../messages';

// features/analytics/components/blok-kabugu.tsx — G87 Dalga B Sonnet-A
// (plan "Arayüzler", spec §0 K14). `/reports/analytics`in dört bloğunun
// (yoklama/öğrenci/iletişim/kartlar) ORTAK kabuğu — başlık + açıklama +
// (yalnız `hazir`de) Excel düğmesi + CLAUDE.md'nin 4 durumu (yükleniyor/boş/
// hata/yetkisiz — yetkisiz SAYFA düzeyinde ayrıca ele alınır, bu kabuk yalnız
// blok-içi üç durumu (yukleniyor/bos/hata) + hazır içeriği kapsar).
export interface BlokKabuguProps {
  baslik: string;
  aciklama?: string;
  durum: 'yukleniyor' | 'bos' | 'hata' | 'hazir';
  hataMetni?: string;
  onTekrar?: () => void;
  excel?: { dosyaAdiGovdesi: string; sayfalar: ExcelSayfa[] };
  children: ReactNode;
}

export function BlokKabugu({ baslik, aciklama, durum, hataMetni, onTekrar, excel, children }: BlokKabuguProps) {
  // `baslik` metinden ID türetmek yerine `useId()` — Türkçe karakter/boşluk
  // kaçışı ya da iki bloğun AYNI başlığı taşıması (çakışma) hiç DOĞMAZ.
  const baslikId = useId();

  return (
    <section aria-labelledby={baslikId}>
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle id={baslikId} className="font-display font-bold">
              {baslik}
            </CardTitle>
            {aciklama ? <p className="text-caption text-natural-text-secondary">{aciklama}</p> : null}
          </div>
          {durum === 'hazir' && excel ? (
            <ExcelAktarDugmesi dosyaAdiGovdesi={excel.dosyaAdiGovdesi} sayfalar={excel.sayfalar} />
          ) : null}
        </CardHeader>
        <CardContent>
          {durum === 'yukleniyor' ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-48 w-full" />
            </div>
          ) : durum === 'bos' ? (
            <EmptyState title={ANALYTICS_METIN.durum.bos} description={ANALYTICS_METIN.durum.bosAciklama} />
          ) : durum === 'hata' ? (
            <EmptyState
              title={hataMetni ?? ANALYTICS_METIN.durum.hata}
              description={ANALYTICS_METIN.durum.hataAciklama}
              action={onTekrar ? <Button onClick={onTekrar}>{ANALYTICS_METIN.durum.tekrarDene}</Button> : null}
            />
          ) : (
            children
          )}
        </CardContent>
      </Card>
    </section>
  );
}
