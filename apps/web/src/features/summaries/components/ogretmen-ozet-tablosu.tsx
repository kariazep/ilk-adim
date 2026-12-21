import { Card, CardHeader, CardTitle } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import type { SinifSatiri } from '../hesaplar';
import { SUMMARIES_METIN } from '../messages';

// features/summaries/components/ogretmen-ozet-tablosu.tsx — G30 Faz 6:
// /ozet/ogretmen'in "Sınıf Durumu" ana tablosu. G93-C-2'den beri gövde
// `VeriTablosu`ya (components/ui/veri-tablosu.tsx) taşındı — Card/CardHeader
// dışı DEĞİŞMEDİ, yeni bir Table sarmalayıcı İCAT EDİLMEDİ.
export interface OgretmenOzetTablosuProps {
  satirlar: SinifSatiri[];
}

export function OgretmenOzetTablosu({ satirlar }: OgretmenOzetTablosuProps) {
  const K = SUMMARIES_METIN.ogretmen.tablo;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display font-bold">{K.baslik}</CardTitle>
      </CardHeader>
      <VeriTablosu
        etiket={K.baslik}
        kolonlar={[
          K.kolonlar.ogretmen,
          K.kolonlar.sinif,
          { anahtar: 'geldi', icerik: K.kolonlar.geldi, hizala: 'sag' },
          { anahtar: 'izinli', icerik: K.kolonlar.izinli, hizala: 'sag' },
          { anahtar: 'yok', icerik: K.kolonlar.yok, hizala: 'sag' },
          K.kolonlar.gunlukRapor,
        ]}
        kartlar={satirlar.map((satir) => (
          <VeriKarti
            key={satir.classId}
            data-testid="ozet-sinif-satiri"
            baslik={satir.className}
            rozet={
              <Badge tone={satir.raporYazildiMi ? 'success' : 'neutral'}>
                {satir.raporYazildiMi ? K.raporYazildi : K.raporYazilmadi}
              </Badge>
            }
            alanlar={[
              { etiket: K.kolonlar.ogretmen, deger: satir.ogretmenAdi || K.ogretmenYok },
              { etiket: K.kolonlar.geldi, deger: <span className="tabular-nums">{satir.gelenSayisi}</span> },
              { etiket: K.kolonlar.izinli, deger: <span className="tabular-nums">{satir.izinliSayisi}</span> },
              { etiket: K.kolonlar.yok, deger: <span className="tabular-nums">{satir.yokSayisi}</span> },
            ]}
          />
        ))}
      >
        {satirlar.map((satir) => (
          <tr key={satir.classId} data-testid="ozet-sinif-satiri" className="border-b border-natural-border-subtle last:border-b-0">
            <td className="px-4 py-3 text-body text-natural-text">{satir.ogretmenAdi || K.ogretmenYok}</td>
            <td className="px-4 py-3 text-body text-natural-text">{satir.className}</td>
            <td className="px-4 py-3 text-right text-body text-natural-text tabular-nums">{satir.gelenSayisi}</td>
            <td className="px-4 py-3 text-right text-body text-natural-text tabular-nums">{satir.izinliSayisi}</td>
            <td className="px-4 py-3 text-right text-body text-natural-text tabular-nums">{satir.yokSayisi}</td>
            <td className="px-4 py-3">
              <Badge tone={satir.raporYazildiMi ? 'success' : 'neutral'}>
                {satir.raporYazildiMi ? K.raporYazildi : K.raporYazilmadi}
              </Badge>
            </td>
          </tr>
        ))}
      </VeriTablosu>
    </Card>
  );
}
