// apps/web/src/lib/csv.ts — G109 T2: Excel'de açılan CSV üretimi + indirme.
//
// Kurallar (spec D4/D5): UTF-8 BOM (Excel Türkçe karakteri doğru okusun) · ayraç `;`
// (Türkçe yerel ayarlı Excel virgülü ondalık sayar) · satır sonu CRLF, son satırdan sonra
// da · yalnız sütun başlığı + veri (rapor başlık satırları CSV'ye YAZILMAZ) · RFC 4180
// tırnaklama (`;` `"` CR LF içeren alan tırnaklanır, `"` ikilenir) · formül enjeksiyonu:
// `= + - @ sekme CR` ile başlayan METİN `'` öneki alır (sayı almaz) · tarih gg.aa.yyyy
// (İstanbul günü) · sayı ondalık virgülle, binlik ayraçsız (Excel sayı olarak okusun) ·
// para kolonu (`tip: 'para'`, K-G109-7) her zaman iki ondalıklı, ondalık virgüllü ve binlik
// ayraçsız yazılır (1234,50; tam sayı da 7,00 olur); `tip: 'sayi'` değeri olduğu gibi yazar.
//
// disa-aktarim.ts'i İTHAL ETMEZ: tarih biçimi bu dosyanın kendi `tarihMetni` işlevindedir.
import { istanbulBugun } from '@shared/date-utils';
import type { ExcelKolon } from './excel';
import { blobIndir } from './indir';

export const CSV_AYRAC = ';';
// Görünmez karakter kaynağa literal yazılmaz: BOM (U+FEFF) kod noktasından üretilir.
const BOM = String.fromCharCode(0xfeff);
const SATIR_SONU = '\r\n';
const ENJEKSIYON_ONEKI = /^[=+\-@\t\r]/;
const TIRNAK_GEREKTIREN = /[";\r\n]/;

export type CsvDeger = string | number | Date | null | undefined;

// İstanbul takvim günü: `istanbulBugun(d)` günün UTC gece yarısını verir, UTC bileşenleri
// o günü taşır (yerel getter'lar makinenin saat dilimine göre kayardı).
function tarihMetni(tarih: Date): string {
  const gun = istanbulBugun(tarih);
  const gg = String(gun.getUTCDate()).padStart(2, '0');
  const aa = String(gun.getUTCMonth() + 1).padStart(2, '0');
  return `${gg}.${aa}.${gun.getUTCFullYear()}`;
}

export function csvHucre(deger: CsvDeger, tip?: ExcelKolon<unknown>['tip']): string {
  if (deger === null || deger === undefined) return '';
  if (deger instanceof Date) return tarihMetni(deger);
  if (typeof deger === 'number') {
    return tip === 'para' ? deger.toFixed(2).replace('.', ',') : String(deger).replace('.', ',');
  }
  let metin = ENJEKSIYON_ONEKI.test(deger) ? `'${deger}` : deger;
  if (TIRNAK_GEREKTIREN.test(metin)) metin = `"${metin.replace(/"/g, '""')}"`;
  return metin;
}

export function csvMetniOlustur<T>(kolonlar: ExcelKolon<T>[], satirlar: T[]): string {
  const cikti = [kolonlar.map((k) => csvHucre(k.baslik)).join(CSV_AYRAC)];
  for (const satir of satirlar) cikti.push(kolonlar.map((k) => csvHucre(k.deger(satir), k.tip)).join(CSV_AYRAC));
  return BOM + cikti.join(SATIR_SONU) + SATIR_SONU;
}

export interface CsvIndirOpts<T> {
  dosyaAdiGovdesi: string; // "aidat-listesi" → aidat-listesi_2026-10-14.csv
  kolonlar: ExcelKolon<T>[];
  satirlar: T[];
}

export function csvIndir<T>(opts: CsvIndirOpts<T>): void {
  const blob = new Blob([csvMetniOlustur(opts.kolonlar, opts.satirlar)], { type: 'text/csv;charset=utf-8' });
  // İndirme günü İstanbul takvimi (workbookIndir ile aynı kalıp): UTC bileşenleri o günü taşır.
  const tarih = istanbulBugun().toISOString().split('T')[0];
  blobIndir(blob, `${opts.dosyaAdiGovdesi}_${tarih}.csv`);
}
