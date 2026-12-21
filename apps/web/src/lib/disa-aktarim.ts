// apps/web/src/lib/disa-aktarim.ts — G109 T3: ortak "Dışa aktar" menüsünün tanım sözleşmesi + saf yardımcılar.
//
// Tek tanım → üç çıktı (Excel / CSV / PDF raporu): ekran `DisaAktarimTanimi`yi bir kez
// kurar, menü (components/ui/disa-aktar-menusu.tsx) üç çıktıyı bu tanımdan türetir.
// Bu dosya saf TS'tir (React/DOM yok); csv.ts'i ithal ETMEZ — tarih biçimi burada da
// kendi `tarihiBicimle` işlevindedir.
import { istanbulBugun } from '@shared/date-utils';
import type { ExcelKolon } from './excel';

// Sunucu tarafı sayfalama ile okunan satırların üst sınırı (bellek + dosya boyutu).
export const DISA_AKTARIM_SATIR_TAVANI = 10_000;

// PDF raporunda tablonun üstünde gösterilen etiket/değer çifti (ör. "Toplam tutar" → "1.250,50 ₺").
export interface DisaAktarimOzetSatiri {
  etiket: string;
  deger: string;
}

export interface DisaAktarimSonucu<T> {
  satirlar: T[];
  kirpildi?: boolean; // true → tavana ulaşıldı, fazlası alınmadı
}

export interface DisaAktarimTanimi<T> {
  dosyaAdiGovdesi: string; // "aidat-listesi" → aidat-listesi_2026-10-14.xlsx / .csv
  belgeAdi: string; // rapor başlığı: PDF anteti, Excel başlık satırı + sayfa adı, yazdırma belge adı
  okulAdi: string;
  logoUrl?: string | null;
  kampusEtiketi?: string;
  filtreOzeti: string | null; // null → "Filtre uygulanmadı"
  kolonlar: ExcelKolon<T>[];
  satirlariGetir: () => Promise<DisaAktarimSonucu<T>>;
  ozetOlustur?: (satirlar: T[]) => DisaAktarimOzetSatiri[]; // PDF raporunun özet bloğu
  excelIndir?: () => Promise<void>; // ekranın kendi Excel üreticisi varsa menü onu çağırır (satirlariGetir çalışmaz)
  oncesi?: () => Promise<void>; // üretimden önce (ör. dışa aktarma kaydı); fırlatırsa üretim başlamaz
  hataMetni?: (hata: unknown) => string; // varsayılan hata iletisinin yerine
}

// İmleç (cursor) zincirini sırayla okur ve satırları birleştirir. Küme tavanı AŞIYORSA ya da
// tam tavanda kaynak hâlâ sürüyorsa (imleç dolu ve sayfa boş değil) fazlasını keser ve
// `kirpildi: true` döner; küme tam tavan kadarsa ve kaynak bittiyse hiçbir satır atılmadığı
// için `kirpildi: false` döner (yanlış "ilk N kayıt" uyarısı çıkmaz). Boş sayfa zinciri bitirir:
// boş sayfa + dolu imleç dönen bir kaynakta sonsuz döngü olmaz.
export async function tumSayfalariOku<T, C>(
  sayfaGetir: (imlec: C | null) => Promise<{ rows: T[]; nextCursor: C | null }>,
  tavan = DISA_AKTARIM_SATIR_TAVANI,
): Promise<DisaAktarimSonucu<T>> {
  const satirlar: T[] = [];
  let imlec: C | null = null;
  for (;;) {
    const sayfa = await sayfaGetir(imlec);
    satirlar.push(...sayfa.rows);
    const bitti = sayfa.nextCursor === null || sayfa.rows.length === 0;
    if (satirlar.length > tavan || (satirlar.length === tavan && !bitti)) {
      return { satirlar: satirlar.slice(0, tavan), kirpildi: true };
    }
    if (bitti) return { satirlar, kirpildi: false };
    imlec = sayfa.nextCursor;
  }
}

// Excel sayfa adı: exceljs `addWorksheet` şu adları HATA fırlatarak reddeder — boş ad,
// `* ? : / \ [ ]` karakterleri, baş ya da son karakteri tek tırnak olan ad; 31 karakterden
// uzun ad ise (uyarıyla) kırpılır. Burada hepsi önceden temizlenir: yasak karakterler
// boşluğa döner, boşluklar teklenir, 31 karaktere kırpılır, baş/son tek tırnak ile boşluk
// atılır (tırnağı atınca açığa çıkan boşluk ya da kırpmanın bıraktığı tırnak dahil).
export function sayfaAdiTemizle(ad: string): string {
  const temiz = ad
    .replace(/[[\]:*?/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 31)
    .replace(/^['\s]+|['\s]+$/g, '');
  return temiz || 'Rapor';
}

// Dosya adı parçası: Türkçe küçük harfe çevrilir (İ → i, I → ı), ı → i, birleşik
// işaretler (ç ğ ö ü ş â î û ve i + U+0307) NFD ile ayrılıp silinir, harf/rakam dışı
// her dizi tek '-' olur, baş/son '-' atılır, en çok 40 karakter (kırpmanın bıraktığı
// sondaki '-' da atılır).
export function dosyaAdiSlug(ad: string): string {
  return ad
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}

export function sayiyiBicimle(n: number): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
}

export function parayiBicimle(n: number): string {
  return `${n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`;
}

// İstanbul takvim günü: `istanbulBugun(d)` günün UTC gece yarısını verir, UTC bileşenleri
// o günü taşır (yerel getter'lar makinenin saat dilimine göre kayardı).
export function tarihiBicimle(d: Date): string {
  const gun = istanbulBugun(d);
  const gg = String(gun.getUTCDate()).padStart(2, '0');
  const aa = String(gun.getUTCMonth() + 1).padStart(2, '0');
  return `${gg}.${aa}.${gun.getUTCFullYear()}`;
}

export function bugunGgAaYyyy(): string {
  return tarihiBicimle(new Date());
}
