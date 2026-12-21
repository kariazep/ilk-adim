// Açılış hatası nedeni kuralı (Y8-1 kartı A1, AH-1): arka uç açılamayınca kapı sayfasındaki hata ekranına giden
// neden. `SirHatasi` → `sirlar` · `VeriKokuKullanimdaHatasi` → `veri-koku-kullanimda` · başka her şey → `veritabani`.
import { describe, expect, it } from 'vitest';
import { acilisHataNedeni } from '../src/ana/kurallar/acilis-hatasi.ts';
import { GocHatasi } from '../src/cekirdek/goc.ts';
import { SirHatasi } from '../src/cekirdek/sirlar.ts';
import { KumeSurumuHatasi } from '../src/cekirdek/surec/kume-surumu.ts';
import { SurecHatasi, VeriKokuKullanimdaHatasi } from '../src/cekirdek/surec/ortak.ts';
import { GocYedegiHatasi } from '../src/cekirdek/yedek/yonetici.ts';

describe('acilisHataNedeni', () => {
  it('AH-1 — SirHatasi (her tür) → sirlar', () => {
    for (const tur of ['depo-yok', 'eksik', 'cozulemedi', 'kalici-degil'] as const) {
      expect(acilisHataNedeni(new SirHatasi(tur))).toBe('sirlar');
    }
  });

  it('AH-1 — VeriKokuKullanimdaHatasi → veri-koku-kullanimda', () => {
    expect(acilisHataNedeni(new VeriKokuKullanimdaHatasi('C:\\ornek-kok'))).toBe('veri-koku-kullanimda');
  });

  it('AH-1 — SurecHatasi, GocHatasi, düz Error, dize ve boş değer → veritabani', () => {
    expect(acilisHataNedeni(new SurecHatasi('postgres', 'başlamadı', { cikisKodu: 1 }))).toBe('veritabani');
    expect(acilisHataNedeni(new GocHatasi('düştü', 'ornek.sql'))).toBe('veritabani');
    expect(acilisHataNedeni(new Error('beklenmeyen'))).toBe('veritabani');
    expect(acilisHataNedeni('dize hata')).toBe('veritabani');
    expect(acilisHataNedeni(undefined)).toBe('veritabani');
    expect(acilisHataNedeni(null)).toBe('veritabani');
  });

  it('AH-1 — yalnız adı benzeyen düz Error sınıf yerine geçmez → veritabani', () => {
    const sahte = new Error('sahte');
    sahte.name = 'SirHatasi';
    expect(acilisHataNedeni(sahte)).toBe('veritabani');
    const sahteGoc = new Error('sahte');
    sahteGoc.name = 'GocYedegiHatasi';
    expect(acilisHataNedeni(sahteGoc)).toBe('veritabani');
  });

  it('AH-2 (Y8-3 kartı G9) — GocYedegiHatasi (her tür) → yedek', () => {
    for (const tur of ['parola-yok', 'mesgul', 'hedef-yok', 'yer-yok', 'dokum', 'dogrulama', 'bilinmeyen'] as const) {
      expect(acilisHataNedeni(new GocYedegiHatasi(tur))).toBe('yedek');
    }
  });

  it('GN-29 (Y8-5 kartı G12) — KumeSurumuHatasi (sürüm okunsun okunmasın) → kume-surumu', () => {
    expect(acilisHataNedeni(new KumeSurumuHatasi(16))).toBe('kume-surumu');
    expect(acilisHataNedeni(new KumeSurumuHatasi(null))).toBe('kume-surumu');
  });

  it('GN-29 — yalnız adı benzeyen düz Error kume-surumu sayılmaz → veritabani', () => {
    const sahte = new Error('sahte');
    sahte.name = 'KumeSurumuHatasi';
    expect(acilisHataNedeni(sahte)).toBe('veritabani');
  });
});
