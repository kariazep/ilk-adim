import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Printer } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { YazdirmaAnteti } from '../../../components/ui/yazdirma-anteti';
import { panoyaKopyala } from '../../../lib/clipboard';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { REPORTS_METIN } from '../messages';
import { raporAlanlari, raporDuzMetni, type RaporMetniArgs } from '../rapor-metni';

// features/reports/components/rapor-cikti.tsx — Y4-5b P2 (F4, F8). Günlük raporun
// "Yazdır / PDF" ve "Metni kopyala" düğmeleri. Düğmeler sayfa başlığının eylem
// yuvasına konur; yazdırma alanı ise başlığın İÇİNDE kalamaz (print.css, alan
// DOM'dayken `data-print-baslik`i gizler), bu yüzden `document.body`ye portal ile
// çizilir. Alan yalnız "Yazdır / PDF"e basılınca DOM'a girer, window.print'ten
// hemen sonra kalkar (G19 kalıbı — saglik-istatistik.tsx `listeYazdir`). Basılı
// çıktıda fotoğraf yoktur; alanlar `raporAlanlari`ndan gelir (kopya metniyle aynı).
export interface RaporCiktiProps extends RaporMetniArgs {
  okulAdi: string;
}

export function RaporCikti({ okulAdi, ...args }: RaporCiktiProps) {
  const C = REPORTS_METIN.gorutuleme.cikti;
  const [yazdir, setYazdir] = useState(false);

  useEffect(() => {
    if (yazdir) {
      belgeAdiylaYazdir(`${C.belgeAdi} — ${args.cocukAdi}`);
      setYazdir(false);
    }
  }, [yazdir, C.belgeAdi, args.cocukAdi]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" onClick={() => setYazdir(true)}>
          <Printer size={14} aria-hidden /> {C.yazdirButon}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => void panoyaKopyala(raporDuzMetni(args), C.kopyalandi, C.kopyalanamadi)}
        >
          <Copy size={14} aria-hidden /> {C.kopyalaButon}
        </Button>
      </div>
      {yazdir
        ? createPortal(
            <div className="hidden print:block" data-print-area>
              <RaporYazdirmaAlani okulAdi={okulAdi} {...args} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function RaporYazdirmaAlani({ okulAdi, cocukAdi, sinif, tarih, rapor }: RaporCiktiProps) {
  const C = REPORTS_METIN.gorutuleme.cikti;
  const ustSatirlar = [
    { etiket: C.cocuk, deger: cocukAdi },
    ...(sinif ? [{ etiket: C.sinif, deger: sinif }] : []),
  ];
  return (
    <div className="flex flex-col gap-4 p-10">
      <YazdirmaAnteti okulAdi={okulAdi} belgeAdi={C.belgeAdi} tarih={tarih} />
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-body">
        {ustSatirlar.map((s) => (
          <Satir key={s.etiket} etiket={s.etiket}>
            <span className="font-semibold">{s.deger}</span>
          </Satir>
        ))}
        {raporAlanlari(rapor).map((alan) => (
          <Satir key={alan.etiket} etiket={alan.etiket}>
            {'satirlar' in alan ? (
              <ul className="flex flex-col gap-1">
                {alan.satirlar.map((s) => (
                  <li key={s.etiket}>
                    <span className="text-natural-text-muted">{s.etiket}: </span>
                    <span>{s.deger}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="whitespace-pre-wrap">{alan.deger}</span>
            )}
          </Satir>
        ))}
      </dl>
    </div>
  );
}

function Satir({ etiket, children }: { etiket: string; children: ReactNode }) {
  return (
    <>
      <dt className="border-t border-natural-border-subtle pt-3 text-caption font-semibold text-natural-text-muted">
        {etiket}
      </dt>
      <dd className="border-t border-natural-border-subtle pt-3">{children}</dd>
    </>
  );
}
