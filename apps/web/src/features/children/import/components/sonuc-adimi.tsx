import { Link } from 'react-router';
import { Card, CardContent } from '../../../../components/ui/card';
import { Button } from '../../../../components/ui/button';
import { UyariKutusu } from '../../../../components/ui/uyari-kutusu';
import { CHILDREN_METIN } from '../../messages';
import type { ImportYazmaSonucu, PartiSonucu } from '../tipler';

// features/children/import/components/sonuc-adimi.tsx — G64 Dalga C Görev C5
// (Sonnet-B) + G85-A (T1 güncellenen sayısı, T3 çok partili sonuç tablosu).
// Sihirbazın 3. (son) adımı: yazma sonucu özeti + "Listeye dön" / "Yeni
// dosya yükle" (sihirbazı 1. adıma sıfırlar) eylemleri. `partiler` OPSİYONEL
// (varsayılan `[]`): tek parti (ya da hiç parti bilgisi yok) İSE bugünkü tek
// paragraf özeti gösterilir; birden çok parti İSE semantik bir tabloya (parti
// no + satır aralığı + sonuç/hata) + (bir parti hata verdiyse) uyarı kutusuna
// geçilir.
export function SonucAdimi({
  sonuc,
  partiler = [],
  sifirla,
}: {
  sonuc: ImportYazmaSonucu;
  partiler?: PartiSonucu[];
  sifirla: () => void;
}) {
  const M = CHILDREN_METIN.iceAktar;
  const cokPartili = partiler.length > 1;
  const hataliPartiVar = partiler.some((parti) => parti.durum === 'hata');

  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-4 pt-6">
        <h2 className="text-subtitle font-semibold text-natural-text">{M.sonuc.baslik}</h2>
        <p className="text-body text-natural-text-secondary">
          {/* G85-A DÜZELTME TURU 1 (Opus bulgusu, yuksek) — Sonnet-A'nın
              RPC'si yazma yanıtında `guncellenen`ı HER ZAMAN döndürür
              (güncelleme yokken 0) ve çok-parti dalı da her zaman doldurur;
              `!== undefined` bu yüzden HER içe aktarımda doğru olup
              M.sonuc.ozet fiilen ölü koddu. Koşul artık DAVRANIŞA bağlı:
              yalnız GERÇEKTEN bir satır güncellendiyse (>0) özel metin
              gösterilir — checkbox işaretlenmemiş/güncellenen 0 iken (iki
              e2e senaryosu da bu durumda) düz M.sonuc.ozet kullanılır. */}
          {(sonuc.guncellenen ?? 0) > 0
            ? M.sonuc.ozetGuncelle(sonuc.eklenen, sonuc.guncellenen ?? 0, sonuc.atlanan)
            : M.sonuc.ozet(sonuc.eklenen, sonuc.atlanan)}
        </p>
        {/* G88-B (K3/K4) — fatura/servis sayıları YALNIZ sıfırdan büyükken
            gösterilir (mevcut özet paragrafının hemen altında). */}
        {(sonuc.fatura_uretilen ?? 0) > 0 ? (
          <p className="text-body text-natural-text-secondary">{M.sonuc.faturaUretilen(sonuc.fatura_uretilen ?? 0)}</p>
        ) : null}
        {(sonuc.servis_atanan ?? 0) > 0 ? (
          <p className="text-body text-natural-text-secondary">{M.sonuc.servisAtanan(sonuc.servis_atanan ?? 0)}</p>
        ) : null}
        {cokPartili ? (
          <div className="flex w-full flex-col gap-3">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">{M.parti.baslik}</caption>
                <thead>
                  <tr className="border-b border-natural-border-subtle bg-natural-cream text-caption font-semibold text-natural-text-muted">
                    <th scope="col" className="px-4 py-2 font-semibold">
                      {M.parti.baslik}
                    </th>
                    <th scope="col" className="px-4 py-2 font-semibold">
                      {M.yukle.kolonlar.satir}
                    </th>
                    <th scope="col" className="px-4 py-2 font-semibold">
                      {M.yukle.kolonlar.durum}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {partiler.map((parti) => (
                    <tr key={parti.no} className="border-b border-natural-border-subtle last:border-b-0">
                      <td className="px-4 py-2 text-body text-natural-text">{parti.no}</td>
                      <td className="px-4 py-2 text-body text-natural-text">
                        {M.parti.aralik(parti.baslangic, parti.bitis)}
                      </td>
                      <td className="px-4 py-2 text-body text-natural-text">
                        {parti.durum === 'hata' ? M.parti.hata(parti.kod ?? 'bilinmeyen') : M.parti.durum[parti.durum]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hataliPartiVar ? <UyariKutusu tone="warning">{M.parti.kalanYuklenmedi}</UyariKutusu> : null}
          </div>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/children">{M.sonuc.listeyeDon}</Link>
          </Button>
          <Button variant="secondary" onClick={sifirla}>
            {M.yukle.yeniDosya}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
