// Küme sürümü denetimi (Y8-5 kartı A2, G7, L-10). Programla gelen PostgreSQL'in ana sürümü kodda sabittir; bekçi testi
// (tests/kume-surumu.test.ts) sabiti pakete giren ikilinin sürümüyle (arac/surumler.json) karşılaştırır. Kümenin
// PG_VERSION dosyası başka bir ana sürümü gösteriyorsa (programın başka bir sürümüyle oluşturulmuş veri) PostgreSQL
// başlatılmaz: `KumeSurumuHatasi` fırlatılır ve açılış hata ekranı `kume-surumu` nedeniyle açılır. Dosya yoksa (yeni
// kurulum) denetim atlanır. `pg_upgrade` yazılmaz (K-Y8-10). Denetim yalnız okur; hiçbir dosya yazmaz.
import fs from 'node:fs';
import path from 'node:path';

export const PROGRAM_PG_ANA_SURUMU = 17;

const ANA_SURUM = /^[1-9]\d{0,3}$/;

export class KumeSurumuHatasi extends Error {
  /** Kümenin ana sürümü; dosya boş, bozuk ya da okunamıyorsa null. */
  readonly kume: number | null;
  readonly program: number;
  constructor(kume: number | null) {
    super('Veritabanı kümesi programın PostgreSQL sürümüyle oluşturulmamış');
    this.name = 'KumeSurumuHatasi';
    this.kume = kume;
    this.program = PROGRAM_PG_ANA_SURUMU;
  }
}

export function kumeSurumunuDenetle(pgVeriDizini: string): void {
  let icerik: string;
  try {
    icerik = fs.readFileSync(path.join(pgVeriDizini, 'PG_VERSION'), 'utf8');
  } catch (hata) {
    if ((hata as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw new KumeSurumuHatasi(null);
  }
  const deger = icerik.replace(/\r?\n$/, '');
  const kume = ANA_SURUM.test(deger) ? Number(deger) : null;
  if (kume !== PROGRAM_PG_ANA_SURUMU) throw new KumeSurumuHatasi(kume);
}
