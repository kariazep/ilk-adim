import type {
  StaffImportAlan,
  StaffImportRowInput,
  StaffImportRpcRow,
  StaffImportHataKodu,
  StaffImportSatirKodu,
  StaffImportDenemeSonucu,
  StaffImportYazmaSonucu,
} from '@shared/staff-import';
import type { HucreDegeri, DosyaHataKodu } from '../../children/import/tipler';

// features/staff-members/import/tipler.ts — G85-B (Dalga B, görev kartı adım
// 1). features/children/import/tipler.ts'in personel ikizi: ayrıştırma →
// doğrulama → önizleme → yazma zincirinin ortak tipleri; sablon/ayristir/
// dogrula/use-ice-aktar/bileşenler (Sonnet-B) TÜKETİR. G64/G85-A'nın AKSİNE
// bu sihirbazda PARTİ/GÜNCELLE YOK (görev kartı KAPSAM DIŞI kararı) — bu
// yüzden PartiSonucu/SinifSecenegi gibi tipler burada BİLEREK YOK. Kampüs
// seçimi G114 Koşu D (C15 / KK17) ile eklendi; use-ice-aktar.ts'te düz bir
// durum olarak yaşar, bu dosyaya tip eklemez.
//
// `HucreDegeri`/`DosyaHataKodu` children/import/tipler'den YENİDEN
// KULLANILIR (KOPYA DEĞİL) — children/import KAPSAM DIŞI, tek satırı bile
// değişmez.
export type { HucreDegeri, DosyaHataKodu };

export interface HamSatir {
  index: number; // Excel/CSV satır no (1-tabanlı; başlık 1 → ilk veri satırı 2)
  hucreler: Partial<Record<StaffImportAlan, HucreDegeri>>;
}

export type AyristirmaSonucu =
  | { tur: 'ok'; satirlar: HamSatir[] }
  | { tur: 'hata'; kod: DosyaHataKodu; eksikBasliklar?: string[] };

// G64/G85-A'daki 'guncellenecek' BİLEREK YOK — bu sihirbazda güncelleme
// mantığı yok (görev kartı KAPSAM DIŞI).
export type OnizlemeDurumu = 'hazir' | 'hata' | 'zaten_kayitli';

// `SatirHatasi.kod` birleşimine 'dosyaIciMukerrer' EKLENDİ (dogrula.ts'in
// dosya-içi mükerrer tespiti için) — @shared/staff-import'un StaffImport
// HataKodu/StaffImportSatirKodu birleşiminde YOK, bu yüzden burada YEREL
// olarak eklenir (children/import/tipler.ts'teki AYNI kalıp).
export interface SatirHatasi {
  alan: StaffImportAlan | 'genel';
  kod: StaffImportHataKodu | StaffImportSatirKodu | 'dosyaIciMukerrer';
}

export interface OnizlemeSatiri {
  index: number;
  ozet: { adSoyad: string; rol: string; telefon: string; eposta: string; vardiya: string };
  durum: OnizlemeDurumu;
  hatalar: SatirHatasi[];
  girdi?: StaffImportRowInput; // istemci doğrulaması geçtiyse
  rpc?: StaffImportRpcRow; // girdi varsa staffImportRowToRpc(girdi)
}

export type IceAktarAdim = 1 | 2 | 3;

export interface IceAktarDurumu {
  adim: IceAktarAdim;
  dosyaAdi?: string;
  dosyaHatasi?: { kod: DosyaHataKodu; eksikBasliklar?: string[] };
  satirlar: OnizlemeSatiri[]; // istemci + sunucu birleşik
  deneme?: StaffImportDenemeSonucu;
  sonuc?: StaffImportYazmaSonucu;
}

export type { StaffImportDenemeSonucu, StaffImportYazmaSonucu };
