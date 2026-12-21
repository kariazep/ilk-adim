// features/distribution/tipler.ts — G66 Dalga C. Opus'un görev bölme
// adımında ÖNCEDEN yazdığı, Sonnet-A ve Sonnet-B'nin ORTAK tip kaynağı
// (plan "Dalga C" bölümü, görev kartı arayüzler maddesi 1 — İÇERİK AYNEN,
// yalnız bu açıklama yorumu eklendi). Sonnet-A'nın adım 1-2 bileşenleri
// (`components/kapsam-adimi.tsx`, `sinif-karti.tsx`, `yerlesemedi-listesi.tsx`,
// `oneri-adimi.tsx`) ve Sonnet-B'nin hook + kabuk + rota dosyaları bu adlara
// `import type` ile bağlanır — tek satırı bile DEĞİŞTİRİLMEZ.
// G78 Dalga A (Sonnet-A; plan "Dalga A" Arayüz tablosu) — bu G66 yorumu artık
// yalnız TARİHSEL: `DagitimDurumu`'ya iki YENİ alan (`acilanHash`,
// `kayitliSonuctanFarkli`) EKLENDİ, mevcut alanların HİÇBİRİ değişmedi.
import type {
  DagitimCocuk,
  DagitimSinif,
  DagitimKurallar,
  DagitimModu,
  DagitimSonucu,
  YerlesemeSebebi,
} from '@shared/class-distribution';

export type DagitimAdim = 1 | 2 | 3;

export interface DagitimSecimi {
  academicYear: string;
  locationId: string | null;
  mod: DagitimModu;
  classIds: string[];
}

// sabit = havuz dışı mevcut çocuk (sinifsizlar modunda) — bkz. plan
// "Opus'un bölme adımında ÖNCEDEN yazdığı dosya" yorumu.
export interface SatirGorunumu {
  cocuk: DagitimCocuk;
  classId: string | null;
  yas: number;
  kova: string;
  kardes: boolean;
  sabit: boolean;
}

export interface SinifGorunumu {
  sinif: DagitimSinif;
  satirlar: SatirGorunumu[];
  ozet: { sayi: number; kiz: number; erkek: number; ozelEgitim: number; kovalar: Record<string, number> };
}

export interface YerlesemediSatiri {
  cocuk: DagitimCocuk;
  sebep: YerlesemeSebebi;
  yas: number;
}

export interface TasimaHedefi {
  sinif: DagitimSinif;
  sayi: number;
}

// atamalar: childId → classId (elle düzeltmeler dahil)
export interface DagitimDurumu {
  adim: DagitimAdim;
  secim: DagitimSecimi;
  kurallar: DagitimKurallar;
  seedHex: string | null;
  oneri: DagitimSonucu | null;
  atamalar: Record<string, string | null>;
  taslakId: string | null;
  taslakBaslik: string;
  kirli: boolean;
  sonuc: { yerlesen: number; degisen: number } | null;
  // G78 K3 (rapor 67 #4) — taslak açılırken KAYITLI sonucun hash'i (taslak
  // yoksa/sıfırlamada null). `oneriUret` sonrası üretilen sonucun hash'i
  // bununla karşılaştırılır → `kayitliSonuctanFarkli`.
  acilanHash: string | null;
  // G78 K3 — açılan taslağın hash'i ile SON üretilen önerinin hash'i
  // FARKLIYSA true (kadro değişmiş, ör. roster'da bir çocuğun sınıfı
  // dışarıdan değişmiş); `oneri-adimi.tsx` bunu UyariKutusu ile gösterir.
  kayitliSonuctanFarkli: boolean;
}

export type TasimaEngeli = YerlesemeSebebi | null;

export type { DagitimCocuk, DagitimSinif, DagitimKurallar, DagitimModu, DagitimSonucu, YerlesemeSebebi };
