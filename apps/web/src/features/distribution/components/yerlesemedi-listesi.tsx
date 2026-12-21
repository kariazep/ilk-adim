import type { ReactElement } from 'react';
import { tasimaUygunMu } from '@shared/class-distribution';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { DISTRIBUTION_METIN } from '../messages';
import type { YerlesemediSatiri, TasimaHedefi, YerlesemeSebebi } from '../tipler';

// features/distribution/components/yerlesemedi-listesi.tsx — G66 Dalga C
// Görev C (Sonnet-A; spec §1 K2, §4). Öneri motorunun (`dagitimOner`)
// yerleştiremediği öğrencileri sebebiyle listeler; her satırda AYNI
// `tasimaUygunMu` kilidiyle elle yerleştirme `Select`'i (F6). Bu çocuklar
// zaten sınıfsız olduğundan "sınıfsız" seçeneği YOK — yalnız `hedefler`.
// SAF bileşen; `satirlar` boşken HİÇBİR ŞEY render etmez (çağıran koşullu
// göstermek zorunda kalmaz).
export interface YerlesemediListesiProps {
  satirlar: YerlesemediSatiri[];
  hedefler: TasimaHedefi[];
  referans: string;
  onTasi: (childId: string, classId: string | null) => void;
}

// sinif-karti.tsx#tasimaEngelMetni İLE AYNI gövde/gerekçe (küçük yardımcı,
// çapraz dosya bağımlılığı KURULMAZ — messages.ts yorumu AYNEN).
function tasimaEngelMetni(sebep: YerlesemeSebebi): string {
  switch (sebep) {
    case 'kapasite':
      return DISTRIBUTION_METIN.tasimaEngeli.kapasite;
    case 'yas_grubu':
      return DISTRIBUTION_METIN.tasimaEngeli.yas_grubu;
    default:
      return '';
  }
}

export function YerlesemediListesi({ satirlar, hedefler, referans, onTasi }: YerlesemediListesiProps): ReactElement | null {
  const M = DISTRIBUTION_METIN;
  if (satirlar.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-subtitle font-semibold text-natural-text">{M.yerlesemedi.baslik}</h3>
      <div className="overflow-x-auto relative">
        <ul className="flex flex-col divide-y divide-natural-border-subtle rounded-2xl border border-natural-border-subtle bg-natural-surface-raised">
          {satirlar.map((satir) => {
            const uygunHedefVar = hedefler.some(
              (hedef) => tasimaUygunMu(satir.cocuk, hedef.sinif, hedef.sayi, referans) === null,
            );
            return (
              <li key={satir.cocuk.childId} className="flex flex-wrap items-center gap-3 p-3">
                <div className="flex min-w-0 flex-col">
                  <span
                    className="text-body font-semibold text-natural-text"
                    aria-label={`${M.satir.adSoyad}: ${satir.cocuk.ad} ${satir.cocuk.soyad}`}
                  >
                    {satir.cocuk.ad} {satir.cocuk.soyad}
                  </span>
                  <div className="flex flex-wrap gap-x-2 text-caption text-natural-text-muted">
                    <span>
                      {M.satir.yas}: {satir.yas}
                    </span>
                    <span>{M.yerlesemedi[satir.sebep]}</span>
                  </div>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <Select
                    disabled={!uygunHedefVar}
                    onValueChange={(deger) => onTasi(satir.cocuk.childId, deger)}
                  >
                    <SelectTrigger aria-label={M.satir.tasiSeciciEtiket} className="w-44 shrink-0">
                      <SelectValue placeholder={M.yerlesemedi.secPlaceholder} />
                    </SelectTrigger>
                    <SelectContent>
                      {hedefler.map((hedef) => {
                        const engel = tasimaUygunMu(satir.cocuk, hedef.sinif, hedef.sayi, referans);
                        return (
                          <SelectItem key={hedef.sinif.classId} value={hedef.sinif.classId} disabled={engel !== null}>
                            {engel !== null ? `${hedef.sinif.ad} — ${tasimaEngelMetni(engel)}` : hedef.sinif.ad}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  {!uygunHedefVar ? (
                    <span className="text-caption text-natural-text-muted">{M.yerlesemedi.uygunSinifYok}</span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
