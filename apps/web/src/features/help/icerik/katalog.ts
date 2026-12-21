import type { YardimKonu } from './tipler';
import { KONULAR_YONETICI } from './konular-yonetici';
import { SIK_SORULANLAR } from './sss';

export { SIK_SORULANLAR };

// Tek katalog: kurucu ve yöneticinin konuları (veli kataloğu Y4-9a'da, öğretmen ve muhasebe katalogları
// Y4-9b'de kalktı — uygulamaya yalnız yönetim girer).
export const TUM_KONULAR: readonly YardimKonu[] = KONULAR_YONETICI;

export interface KonuGrubu {
  baslik: string;
  konular: YardimKonu[];
}

// Grup sırası dosyadaki ilk görülme sırasıdır.
export function konuGruplari(): KonuGrubu[] {
  const gruplar: KonuGrubu[] = [];
  const dizin = new Map<string, KonuGrubu>();
  for (const konu of TUM_KONULAR) {
    let grup = dizin.get(konu.grup);
    if (!grup) {
      grup = { baslik: konu.grup, konular: [] };
      dizin.set(konu.grup, grup);
      gruplar.push(grup);
    }
    grup.konular.push(konu);
  }
  return gruplar;
}
