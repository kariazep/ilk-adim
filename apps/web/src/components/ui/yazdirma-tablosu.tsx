// apps/web/src/components/ui/yazdirma-tablosu.tsx — G109 T4. Ortak dışa aktarma
// menüsünün "PDF raporu" çıktısının tablo gövdesi: antet (YazdirmaAnteti) + isteğe
// bağlı özet listesi + ExcelKolon tanımlarından türetilen tablo + altbilgi
// (YazdirmaAltBilgi). Excel ve CSV ile AYNI kolon tanımını kullanır — üç çıktı tek
// kaynaktan. Saf sunum bileşeni: veri çekmez, state taşımaz; `features/` İTHAL
// ETMEZ (§9.4 md.3 yön bekçisi).
//
// `data-print-area` TAŞIMAZ: yazdırma alanı sarmalayıcısını disa-aktar-menusu.tsx
// yalnız yazdırma anında body'ye portal eder; bu bileşen ekranda da (showcase
// önizlemesi) olduğu gibi gösterilebilsin diye işareti kendisi vermez.
//
// Hücre biçimi: Date → gg.aa.yyyy (İstanbul günü) · number → `tip: 'sayi'` kolonunda
// tr-TR sayı biçimi (binlik ayraçlı, en çok iki ondalık), `tip: 'para'` kolonunda
// `parayiBicimle` (her zaman iki ondalık + ₺, ör. 1.250,50 ₺; K-G109-7), diğer
// kolonlarda düz String (ör. yıl 2026 olarak basılır) · null ya da boş dize →
// `UI_METIN.disaAktar.bosDeger`. 'sayi' ve 'para' kolonları başlıkta ve hücrede sağa
// hizalıdır (rakamlar alt alta okunsun diye hücrede ayrıca `tabular-nums`).
// `antet` ile `altbilgi` AYNI günü basar: tarih verilmezse BİR KEZ (İstanbul günü)
// üretilir ve ikisine de geçirilir — antetin kendi yerel saatli varsayılanı
// altbilgiyle ayrışmasın.
import { Fragment } from 'react';
import { YazdirmaAltBilgi, YazdirmaAnteti } from './yazdirma-anteti';
import { UI_METIN } from './messages';
import { cn } from '../../lib/cn';
import {
  bugunGgAaYyyy,
  parayiBicimle,
  sayiyiBicimle,
  tarihiBicimle,
  type DisaAktarimOzetSatiri,
} from '../../lib/disa-aktarim';
import type { ExcelKolon } from '../../lib/excel';

export interface YazdirmaTablosuProps<T> {
  okulAdi: string;
  logoUrl?: string | null;
  belgeAdi: string;
  kampusEtiketi?: string;
  filtreOzeti: string | null;
  kolonlar: ExcelKolon<T>[];
  satirlar: T[];
  ozet?: DisaAktarimOzetSatiri[];
  tarih?: string;
  className?: string;
}

function hucreMetni(deger: string | number | Date | null, tip: ExcelKolon<unknown>['tip']): string {
  if (deger === null || deger === '') return UI_METIN.disaAktar.bosDeger;
  if (deger instanceof Date) return tarihiBicimle(deger);
  if (typeof deger === 'number') {
    return tip === 'para' ? parayiBicimle(deger) : tip === 'sayi' ? sayiyiBicimle(deger) : String(deger);
  }
  return deger;
}

export function YazdirmaTablosu<T>({
  okulAdi,
  logoUrl,
  belgeAdi,
  kampusEtiketi,
  filtreOzeti,
  kolonlar,
  satirlar,
  ozet,
  tarih,
  className,
}: YazdirmaTablosuProps<T>) {
  const gun = tarih ?? bugunGgAaYyyy();
  return (
    <div className={cn('flex flex-col gap-4 p-8', className)}>
      <YazdirmaAnteti
        okulAdi={okulAdi}
        logoUrl={logoUrl}
        belgeAdi={belgeAdi}
        kampusEtiketi={kampusEtiketi}
        tarih={gun}
        filtreOzeti={filtreOzeti}
      />
      {ozet && ozet.length > 0 ? (
        <dl className="mb-4 grid grid-cols-2 gap-x-6 gap-y-1 text-body">
          {ozet.map((satir) => (
            <Fragment key={satir.etiket}>
              <dt className="text-natural-text-muted">{satir.etiket}</dt>
              <dd className="font-semibold text-natural-text">{satir.deger}</dd>
            </Fragment>
          ))}
        </dl>
      ) : null}
      <table aria-label={belgeAdi} className="w-full border-collapse text-left text-body">
        <thead>
          <tr>
            {kolonlar.map((kolon, i) => (
              <th
                key={`${i}-${kolon.baslik}`}
                scope="col"
                className={cn(
                  'border-b border-natural-border p-2',
                  (kolon.tip === 'sayi' || kolon.tip === 'para') && 'text-right',
                )}
              >
                {kolon.baslik}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {satirlar.length === 0 ? (
            <tr>
              <td colSpan={kolonlar.length} className="p-2 text-natural-text-muted">
                {UI_METIN.disaAktar.kayitYok}
              </td>
            </tr>
          ) : (
            satirlar.map((satir, i) => (
              <tr key={i} className="border-b border-natural-border">
                {kolonlar.map((kolon, j) => (
                  <td
                    key={j}
                    className={cn('p-2', (kolon.tip === 'sayi' || kolon.tip === 'para') && 'text-right tabular-nums')}
                  >
                    {hucreMetni(kolon.deger(satir), kolon.tip)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
      <YazdirmaAltBilgi
        tarih={gun}
        sayfaNotu={UI_METIN.disaAktar.toplamKayit(satirlar.length)}
      />
    </div>
  );
}
