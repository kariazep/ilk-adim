import type {
  ImportAlan,
  ImportRowInput,
  ImportRpcRow,
  IceAktarHataKodu,
  ImportSatirKodu,
  ImportDenemeSonucu,
  ImportYazmaSonucu,
} from '@shared/children-import';

// features/children/import/tipler.ts — G64 Dalga C sözleşmesi (Opus). Ayrıştırma →
// doğrulama → önizleme → yazma zincirinin ortak tipleri; sablon/ayristir/dogrula
// (Sonnet-A) üretir, hook + bileşenler (Sonnet-B) tüketir. Bu dosya bölme
// adımında yazıldı; iki taraf da YALNIZ import eder, DEĞİŞTİRMEZ.
export type HucreDegeri = string | number | Date | null;
export interface HamSatir {
  index: number; // Excel satır no (1-tabanlı; başlık 1 → ilk veri satırı 2)
  hucreler: Partial<Record<ImportAlan, HucreDegeri>>;
}
export type DosyaHataKodu = 'okunamadi' | 'sutunEksik' | 'tavanSatir' | 'tavanBoyut' | 'bos';
export type AyristirmaSonucu =
  | { tur: 'ok'; satirlar: HamSatir[] }
  | { tur: 'hata'; kod: DosyaHataKodu; eksikBasliklar?: string[] };
// `alan: 'genel'` → satıra özgü olmayan hata (sunucu 'gecersiz_girdi' gibi);
// gösterimde sütun başlığı ÖNEKİ YAZILMAZ (sutunlar['genel'] YOKTUR).
export interface SatirHatasi {
  alan: ImportAlan | 'genel';
  kod: IceAktarHataKodu | ImportSatirKodu;
}
// G85-A (T1) — 'guncellenecek' eklendi: p.guncelle=true iken sunucu 'zaten_
// kayitli' bir satırı bu duruma çevirir (dogrula.ts:sunucuSonucunuBirlestir).
export type OnizlemeDurumu = 'hazir' | 'hata' | 'zaten_kayitli' | 'guncellenecek';
export interface OnizlemeSatiri {
  index: number;
  // G88-B (K1) — servis/aidatPlani OPSİYONEL (dogrula.ts ham metinleri
  // doldurur; kapsam dışı elle kurulmuş OnizlemeSatiri fikstürlerinde tsc
  // KIRILMASIN diye zorunlu alan EKLENMEDİ).
  ozet: {
    adSoyad: string;
    dogumTarihi: string;
    sinif: string;
    veli1: string;
    veli2: string;
    servis?: string;
    aidatPlani?: string;
  };
  durum: OnizlemeDurumu;
  hatalar: SatirHatasi[];
  uyari?: { kod: 'veli_adi_farkli'; mevcutAd: string };
  girdi?: ImportRowInput; // istemci doğrulaması geçtiyse
  rpc?: ImportRpcRow; // girdi varsa importRowToRpc(girdi)
  // G85-A (T3) — geçerli (rpc'li) satırın hangi PARTİYE (1-tabanlı) ait
  // olduğu; use-ice-aktar.ts:dosyaSec dosya ayrıştırıldığı anda damgalar
  // (partileriOlustur İLE AYNI 500'lük gruplama, sıra korunur). Tek partili
  // dosyalarda (satır sayısı ≤ IMPORT_SATIR_TAVAN) HER satır parti=1 alır ama
  // önizleme tablosu parti sütununu YALNIZ partiSayisi > 1 iken gösterir.
  parti?: number;
}

// G85-A (T3) — bir yazma partisinin sonucu; use-ice-aktar.ts'in hook DÖNÜŞ
// alanı `partiler: PartiSonucu[]` (IceAktarDurumu'nun İÇİNDE DEĞİL — madde
// 0/c: durum'a adım 1/2'de dolan yeni ZORUNLU alan eklenmez).
export interface PartiSonucu {
  no: number; // 1-tabanlı parti sırası
  baslangic: number; // partideki ilk satırın Excel/CSV satır numarası
  bitis: number; // partideki son satırın Excel/CSV satır numarası
  durum: 'bekliyor' | 'yazildi' | 'hata';
  eklenen?: number;
  guncellenen?: number;
  atlanan?: number;
  kod?: string; // durum 'hata' iken sunucunun/istemcinin fırlattığı hata kodu
}
export interface SinifSecenegi {
  id: string;
  ad: string;
  academicYear: string;
}
export type IceAktarAdim = 1 | 2 | 3;
export interface IceAktarDurumu {
  adim: IceAktarAdim;
  dosyaAdi?: string;
  dosyaHatasi?: { kod: DosyaHataKodu; eksikBasliklar?: string[] };
  satirlar: OnizlemeSatiri[]; // istemci + sunucu birleşik
  deneme?: ImportDenemeSonucu;
  idempotencyKey?: string;
  sonuc?: ImportYazmaSonucu;
}
export type { ImportDenemeSonucu, ImportYazmaSonucu };
