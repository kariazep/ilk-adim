import { Card, CardContent } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { DISTRIBUTION_METIN } from '../messages';

// features/distribution/components/sonuc-adimi.tsx — G66 Dalga C (Sonnet-B;
// plan "Dalga C", spec §4 adım 3 "Sonuç"). Sihirbazın son adımı: uygulama
// sonucu özeti (`DISTRIBUTION_METIN.sonuc(yerlesen, degisen)`) + "Öğrenci
// listesine dön" (kabuk `navigate('/children')` çağırır — `sonuc-adimi.tsx`
// KENDİ yönlendirme bilmiyor, `children/import/components/sonuc-adimi.tsx`
// İLE FARKLI olarak burada `Link` DEĞİL geri çağırım kullanılır çünkü aynı
// eylem "Yeni dağıtım" gibi kabuğun durum makinesini (`sifirla`) de tetikler)
// / "Yeni dağıtım" (sihirbazı 1. adıma sıfırlar) eylemleri.
export function SonucAdimi({
  yerlesen,
  degisen,
  onListeyeDon,
  onYeniDagitim,
}: {
  yerlesen: number;
  degisen: number;
  onListeyeDon: () => void;
  onYeniDagitim: () => void;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-4 pt-6">
        <p className="text-body text-natural-text-secondary">{DISTRIBUTION_METIN.sonuc(yerlesen, degisen)}</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={onListeyeDon}>{DISTRIBUTION_METIN.dugmeler.listeyeDon}</Button>
          <Button variant="secondary" onClick={onYeniDagitim}>
            {DISTRIBUTION_METIN.dugmeler.yeniDagitim}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
