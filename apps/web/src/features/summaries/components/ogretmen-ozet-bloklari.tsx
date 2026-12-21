import { Link } from 'react-router';
import { Stat } from '../../../components/ui/stat';
import { Card, CardContent } from '../../../components/ui/card';
import type { SinifTeacherLink } from '../hesaplar';
import { SUMMARIES_METIN } from '../messages';

// features/summaries/components/ogretmen-ozet-bloklari.tsx — G30 Faz 6:
// /ozet/ogretmen'in dört Stat kartı + (varsa) izinli-öğretmen uyarı satırı.
// Hesaplar (oran/kadro) ÇAĞIRANDA (route) yapılır — bu bileşen SAF SUNUM,
// hiçbir hook/sorgu çalıştırmaz (kart §7 "hesaplar bileşenden AYRI").
export interface OgretmenOzetBloklariProps {
  gorevdeSayisi: number;
  izinliSayisi: number;
  raporOrani: number | null;
  katilimYuzdesi: number | null;
  bekleyenMazeretSayisi: number;
  uyariSiniflari: SinifTeacherLink[];
}

export function OgretmenOzetBloklari({
  gorevdeSayisi,
  izinliSayisi,
  raporOrani,
  katilimYuzdesi,
  bekleyenMazeretSayisi,
  uyariSiniflari,
}: OgretmenOzetBloklariProps) {
  const K = SUMMARIES_METIN.ogretmen;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={K.kadro.baslik} value={K.kadro.ozet(gorevdeSayisi, izinliSayisi)} />
        <Stat
          label={K.raporOrani.baslik}
          value={raporOrani === null ? '—' : `%${raporOrani}`}
          hint={raporOrani === null ? K.raporOrani.hesaplanamadi : undefined}
        />
        <Stat
          label={K.katilim.baslik}
          value={katilimYuzdesi === null ? '—' : `%${katilimYuzdesi}`}
          hint={katilimYuzdesi === null ? K.katilim.hesaplanamadi : undefined}
        />
        <Stat
          label={K.mazeret.baslik}
          value={bekleyenMazeretSayisi}
          action={
            <Link to="/attendance" className="text-caption font-semibold text-natural-accent hover:underline">
              {K.mazeret.link}
            </Link>
          }
        />
      </div>
      {uyariSiniflari.length > 0 ? (
        <Card className="border-semantic-warning/40 bg-semantic-warning/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
            <p className="text-body text-natural-text">
              {K.uyari.metin(uyariSiniflari.map((s) => s.className).join(', '))}
            </p>
            <Link to="/leave" className="shrink-0 text-caption font-semibold text-natural-accent hover:underline">
              {K.uyari.link}
            </Link>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
