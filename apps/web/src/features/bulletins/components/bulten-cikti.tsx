import { useEffect, useState } from 'react';
import { Copy, Printer } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { YazdirmaAnteti } from '../../../components/ui/yazdirma-anteti';
import { useOrganization } from '../../../hooks/use-organization';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { panoyaKopyala } from '../../../lib/clipboard';
import { bultenCiktiBolumleri, bultenDuzMetni, gorunurBolumler } from '../icerik';
import { BULTEN_METIN, formatBultenTarihi } from '../messages';
import type { BulletinRow, BulletinSettingsRow } from '../api';

// features/bulletins/components/bulten-cikti.tsx — Y4-5b (F1, F3, F8). Kayıtlı bültenin
// (taslak ya da hazır) yazdırılabilir / kopyalanabilir çıktısı. Çıktıda okul anteti, başlık,
// sınıf, tarih ve ayarlarda AÇIK bölümler bulunur; öğrenciye özel notlar ve fotoğraflar bu
// bileşene hiç verilmez (sınıf çıktısı başkasının eline geçebilir).
//
// Yazdırma alanı G19 kalıbını izler (saglik-istatistik.tsx'teki `listeYazdir` effect'i): alan
// yalnız "Yazdır / PDF"e basılınca DOM'a girer, effect `window.print()`i çağırır ve state'i
// hemen sıfırlar — aynı sayfadaki başka bir yazdırma bu çıktıyı kağıda taşımaz. Koyu temada
// beyaz zemin / koyu yazı print.css'in `[data-print-area]` kuralından gelir.
export interface BultenCiktiProps {
  bulten: BulletinRow;
  sinifAdi: string;
  ayar: BulletinSettingsRow;
}

export function BultenCikti({ bulten, sinifAdi, ayar }: BultenCiktiProps) {
  const { organization } = useOrganization();
  const [yazdiriliyor, setYazdiriliyor] = useState(false);

  const gorunur = gorunurBolumler(ayar);

  useEffect(() => {
    if (yazdiriliyor) {
      belgeAdiylaYazdir(BULTEN_METIN.cikti.belgeAdi);
      setYazdiriliyor(false);
    }
  }, [yazdiriliyor]);

  function kopyala() {
    const metin = bultenDuzMetni({
      baslik: bulten.title,
      sinifAdi,
      tarih: bulten.bulletinDate,
      icerik: bulten.content,
      gorunur,
    });
    void panoyaKopyala(metin, BULTEN_METIN.cikti.kopyalandi, BULTEN_METIN.cikti.kopyalanamadi);
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={kopyala}>
          <Copy size={14} aria-hidden /> {BULTEN_METIN.cikti.kopyalaButonu}
        </Button>
        <Button type="button" size="sm" onClick={() => setYazdiriliyor(true)}>
          <Printer size={14} aria-hidden /> {BULTEN_METIN.cikti.yazdirButonu}
        </Button>
      </div>

      {yazdiriliyor ? (
        <div className="hidden print:block" data-print-area>
          <div className="flex flex-col gap-5 p-10" data-print-yazi="serif">
            <YazdirmaAnteti
              okulAdi={organization?.organization.name ?? ''}
              logoUrl={organization?.organization.logoUrl ?? null}
              belgeAdi={BULTEN_METIN.cikti.belgeAdi}
              tarih={formatBultenTarihi(bulten.bulletinDate)}
            />
            <div className="flex flex-col gap-1">
              <h1 className="text-subtitle font-bold">{bulten.title}</h1>
              <p className="text-caption">{BULTEN_METIN.cikti.etiketliSatir(BULTEN_METIN.form.sinifEtiketi, sinifAdi)}</p>
            </div>
            {bultenCiktiBolumleri(bulten.content, gorunur).map((bolum) => (
              <section key={bolum.anahtar} className="flex flex-col gap-1">
                <h2 className="text-body font-semibold">{bolum.baslik}</h2>
                {bolum.satirlar.map((satir) => (
                  <p key={satir} className="whitespace-pre-wrap text-body leading-relaxed">
                    {satir}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
