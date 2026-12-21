// Açılış hatası nedeni (Y8-1 kartı A1). Saf işlevdir; electron'ı ithal etmez.
//
// Arka uç açılamayınca kapı sayfasındaki hata ekranı nedeni bu kuraldan alır: güvenlik anahtarları okunamadı
// (`SirHatasi`) → `sirlar` · veri kökü başka bir örnekte (`VeriKokuKullanimdaHatasi`) → `veri-koku-kullanimda` ·
// (Y8-3 kartı G9) bekleyen migration'dan önce yedek alınamadı (`GocYedegiHatasi`) → `yedek` · (Y8-5 kartı G12) veritabanı
// kümesi programın PostgreSQL ana sürümüyle oluşturulmamış (`KumeSurumuHatasi`) → `kume-surumu` · başka her hata (süreç,
// göç, beklenmeyen değer) → `veritabani`. Karar sınıfla verilir; hatanın adı ya da iletisi okunmaz.
import type { AcilisHataNedeni } from '../../../../../packages/shared/src/masaustu-kopru.js';
import { SirHatasi } from '../../cekirdek/sirlar.ts';
import { KumeSurumuHatasi } from '../../cekirdek/surec/kume-surumu.ts';
import { VeriKokuKullanimdaHatasi } from '../../cekirdek/surec/ortak.ts';
import { GocYedegiHatasi } from '../../cekirdek/yedek/yonetici.ts';

export function acilisHataNedeni(hata: unknown): AcilisHataNedeni {
  if (hata instanceof SirHatasi) return 'sirlar';
  if (hata instanceof VeriKokuKullanimdaHatasi) return 'veri-koku-kullanimda';
  if (hata instanceof GocYedegiHatasi) return 'yedek';
  if (hata instanceof KumeSurumuHatasi) return 'kume-surumu';
  return 'veritabani';
}
