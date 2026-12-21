// features/academic-year/tipler.ts — G67-C Görev 1 (Sonnet-A). Opus'un görev
// bölme adımında ÖNCEDEN yazdığı, Sonnet-A ve Sonnet-B'nin ORTAK tip kaynağı
// (plan "Dalga C" bölümü, görev kartı arayüzler maddesi 1 — İÇERİK AYNEN,
// yalnız bu açıklama yorumu eklendi; features/distribution/tipler.ts kalıbı
// BİREBİR). Sonnet-A'nın sihirbaz adım bileşenleri (`components/plan-adimi.tsx`,
// `karar-adimi.tsx`, `karar-satiri.tsx`, `onizleme-adimi.tsx`,
// `devir-sonuc-adimi.tsx`) ve Sonnet-B'nin hook + kabuk + rota dosyaları bu
// adlara `import type` ile bağlanır — tek satırı bile DEĞİŞTİRİLMEZ.
import type { PlanSinifi, DevirKarari, DevirOzeti, DevirSonucu, DevirKarariSatiri } from '@shared/yil-devri';
import type { DagitimKurallar, YerlesemeSebebi } from '@shared/class-distribution';
import type { RolloverChild, RolloverClass, ApplyRolloverResult } from './api';

export type DevirAdim = 1 | 2 | 3 | 4;

export interface PlanSatiri extends PlanSinifi {
  kaynakAd: string | null;
}

export type PlanHatalari = Record<string, string[]>;

export interface KararGorunumu {
  cocuk: RolloverChild;
  yas: number;
  karar: DevirKarari;
  classKey: string | null;
  kardes: boolean;
  izinli: boolean;
}

export interface PlanSinifOzeti {
  sinif: PlanSatiri;
  satirlar: KararGorunumu[];
  ozet: { sayi: number; kiz: number; erkek: number; ozelEgitim: number };
}

// G67-D1 (Sonnet-B; B3) — `sonuc` artık `ApplyRolloverResult`e ek olarak
// `fromYear`/`toYear` taşır: `uygula()` bu ikisini apply ÇAĞRISINDAN ÖNCE
// roster'dan yakalar, `academicYearKeys.all` invalidasyonunun tetiklediği
// roster refetch'i sonuç ekranının metnini EZEMESİN diye (use-devir.ts).
export interface DevirDurumu {
  adim: DevirAdim;
  plan: PlanSatiri[];
  kurallar: DagitimKurallar;
  seedHex: string | null;
  oneri: DevirSonucu | null;
  kararlar: Record<string, DevirKarariSatiri>;
  taslakId: string | null;
  kirli: boolean;
  sonuc: (ApplyRolloverResult & { fromYear: string; toYear: string }) | null;
}

export type KararKilidi = (childId: string, karar: DevirKarari, classKey: string | null) => YerlesemeSebebi | null;

export interface PlanAdimiProps {
  plan: PlanSatiri[];
  hatalar: PlanHatalari;
  kampusler: { id: string; ad: string }[];
  toYear: string;
  onEkle: () => void;
  onSil: (key: string) => void;
  onGuncelle: (key: string, yama: Partial<PlanSatiri>) => void;
  onIleri: () => void;
  ileriKilitli: boolean;
}

export interface KararAdimiProps {
  plan: PlanSatiri[];
  kurallar: DagitimKurallar;
  onKurallar: (yama: Partial<DagitimKurallar>) => void;
  sinifOzetleri: PlanSinifOzeti[];
  mezunlar: KararGorunumu[];
  ayrilanlar: KararGorunumu[];
  sinifsizlar: KararGorunumu[];
  oneriVar: boolean;
  uretiliyor: boolean;
  kaydediliyor: boolean;
  kirli: boolean;
  kararKilidi: KararKilidi;
  onOneriUret: () => void;
  onYenidenUret: () => void;
  onKarar: (childId: string, karar: DevirKarari, classKey: string | null) => void;
  onTaslakKaydet: () => void;
  onPlanaDon: () => void;
  onIleri: () => void;
}

export interface KararSatiriProps {
  gorunum: KararGorunumu;
  plan: PlanSatiri[];
  kararKilidi: KararKilidi;
  onKarar: KararAdimiProps['onKarar'];
}

// G88-D (Sonnet-B) — mezun/ayrılış kararlı çocuklardan açık faturası
// OLANLARIN özeti (use-devir.ts `acikBorc` türetimi). `OnizlemeAdimiProps`e
// İSTEĞE BAĞLI eklendi: kapsam dışı `routes/dev/showcase/yil-devri-
// section.tsx` bu prop'u VERMEZ, zorunlu olsaydı `tsc`yi kırardı (G80 dersi).
export interface AcikBorcOzeti {
  cocukSayisi: number;
  toplam: number;
  satirlar: { childId: string; ad: string; tutar: number }[];
}

export interface OnizlemeAdimiProps {
  ozet: DevirOzeti;
  yeniSinif: number;
  fromYear: string;
  toYear: string;
  uyarilar: string[];
  uygulaniyor: boolean;
  acikBorc?: AcikBorcOzeti;
  onGeri: () => void;
  onUygula: () => void;
}

// G67-D1 (Sonnet-B; B3) — `toYear` PROP'U KALDIRILDI: bileşen artık
// `sonuc.toYear`i okur (DevirDurumu.sonuc ile AYNI genişletilmiş tip).
//
// G86-B (Sonnet-B; C8) — `onKuraGit?` İSTEĞE BAĞLI EKLENDİ: kabuk
// (devir-sihirbazi.tsx) bu prop'u koşulsuz verir (Y5-5b); bileşen düğmeyi YALNIZ prop varsa render eder
// (K7 — kura dönemi PARAMETRE OLARAK GEÇİLMEZ, `/lottery/draw` kendi içinde
// `defaultApplicationPeriod` ile türetir).
export interface DevirSonucAdimiProps {
  sonuc: ApplyRolloverResult & { fromYear: string; toYear: string };
  onSiniflaraGit: () => void;
  onDagitimaGit: () => void;
  onListeyeDon: () => void;
  onYeniDevir: () => void;
  onKuraGit?: () => void;
}

// distribution/tipler.ts kalıbı — Sonnet-B'nin hook/kabuk dosyaları
// `@shared/yil-devri` / `@shared/class-distribution`'a ayrıca import satırı
// yazmadan bu modülden alabilsin diye TÜR olarak yeniden dışa aktarılır
// (görev kartı arayüzler maddesi 1 — sözleşmenin İZİN VERDİĞİ ek satır).
// `RolloverClass` bu dosyadaki hiçbir arayüzde KULLANILMIYOR ama sözleşme
// yukarıdaki import satırında AYNEN veriliyor (Sonnet-A'nın değiştiremeyeceği
// blok) — `noUnusedLocals` hatasını (kendi dosyasından kaynaklanan hata,
// giderilmesi ZORUNLU) burada yeniden dışa aktararak gideriyoruz; bu satır
// dışında sözleşmenin tek bir tip/alan adı DEĞİŞMEDİ.
export type {
  PlanSinifi,
  DevirKarari,
  DevirOzeti,
  DevirSonucu,
  DevirKarariSatiri,
  DagitimKurallar,
  YerlesemeSebebi,
  RolloverClass,
};
