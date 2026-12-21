// Açılış ilerlemesi (Y6-5 kartı A3, G10): göç koşucusunun ilerleme olayından ekrandaki yüzde.
//
// Değerler ölçüme dayanır (kart K2, K3): yeni kurulumda süre ≈ %81 migration'larda geçer. Olaylar adımın BAŞINDA
// düştüğü için her adımın değeri o adıma girildiği andaki konumdur. Sonuç yalnız artar (önceki değerden küçük
// dönmez) ve en çok 97'dir; 100'ü arka uç hazır olunca ana süreç verir. Saf; içe aktarmak yan etki üretmez.
import type { GocOlayi } from './goc.ts';

const GOC_BASI = 25;
const GOC_ARALIGI = 70;

function adimDegeri(olay: GocOlayi): number {
  switch (olay.adim) {
    case 'kume':
      return 5;
    case 'sunucu':
      return 20;
    case 'taklit':
      return 22;
    case 'goc':
      if (olay.toplam <= 0) return GOC_BASI + GOC_ARALIGI;
      return GOC_BASI + Math.round((GOC_ARALIGI * Math.min(olay.tamamlanan, olay.toplam)) / olay.toplam);
    case 'tohum':
      return 95;
    case 'bitti':
      return 97;
  }
}

export function ilerlemeYuzdesi(onceki: number, olay: GocOlayi): number {
  return Math.max(onceki, adimDegeri(olay));
}
