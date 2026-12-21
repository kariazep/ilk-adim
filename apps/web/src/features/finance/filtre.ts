import { turkishSearchVariants } from '@shared/turkish-search';

// features/finance/filtre.ts — G99 Koşu C (C5): Gelir ve Gider defterlerinin
// SAF süzgeç modülü. React ve veri tabanı istemcisi importu YOKTUR; tek dış
// içe aktarma Türkçe i/İ/ı/I arama varyantlarıdır (@shared/turkish-search).
// Defter süzgeci kayıtları İSTEMCİDE daraltır (dönem sunucuda süzülür, kalem /
// grup / arama burada): rota süzgeç durumunu tutar ve listelere verir, Excel
// defteri (Koşu D) aynı süzgeçle aynı kümeyi dışa aktarır.
//
// '' = tümü: üç alan da boş dize olduğunda hiçbir satır elenmez.
export interface DefterFiltresi {
  grup: string;
  kalem: string;
  arama: string;
}

export const BOS_FILTRE: DefterFiltresi = { grup: '', kalem: '', arama: '' };

// Giriş dizisi DEĞİŞTİRİLMEZ (yeni dizi döner) ve sıra korunur. Alanlar VE ile
// çalışır:
//  - grup: satırın `category` (grup) alanıyla TAM eşleşme;
//  - kalem: satırın `kalem` alanıyla TAM eşleşme (kalemsiz eski satır elenir);
//  - arama: kırpılmış terimin Türkçe varyantlarından biri, küçük harfe
//    (`toLocaleLowerCase('tr')`) indirgenmiş açıklama, karşı taraf ya da belge
//    numarasında geçiyorsa (duyuruAramaEslesir İLE AYNI kalıp: ASCII 'ilac'
//    aranırken 'İlaç' kaydı, 'ISITMA' aranırken 'Isıtma' kaydı bulunur).
export function defterFiltrele<
  T extends { category: string; kalem?: string; description: string; counterparty?: string; documentNo?: string },
>(rows: readonly T[], filtre: DefterFiltresi): T[] {
  const terim = filtre.arama.trim();
  const varyantlar = terim === '' ? [] : turkishSearchVariants(terim).map((varyant) => varyant.toLocaleLowerCase('tr'));

  return rows.filter((row) => {
    if (filtre.grup !== '' && row.category !== filtre.grup) return false;
    if (filtre.kalem !== '' && row.kalem !== filtre.kalem) return false;
    if (varyantlar.length > 0) {
      const hedefler = [row.description, row.counterparty ?? '', row.documentNo ?? ''].map((metin) =>
        metin.toLocaleLowerCase('tr'),
      );
      const eslesti = hedefler.some((hedef) => varyantlar.some((varyant) => hedef.includes(varyant)));
      if (!eslesti) return false;
    }
    return true;
  });
}

// Süzülen kümenin tutar toplamı. Kayan nokta artığı kuruşa yuvarlanır
// (0,1 + 0,2 = 0,30000000000000004 → 0,3); tutarlar numeric(12,2) olduğundan
// kuruş altı değer taşımaz.
export function toplamTutar(rows: readonly { amount: number }[]): number {
  const toplam = rows.reduce((acc, row) => acc + row.amount, 0);
  return Math.round(toplam * 100) / 100;
}
