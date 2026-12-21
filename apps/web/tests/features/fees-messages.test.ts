import { describe, it, expect } from 'vitest';
import {
  FEES_METIN,
  mapBelgeError,
  mapFeeError,
  ayEtiketi,
  egitimYiliAylari,
} from '../../src/features/fees/messages';

// Y4-4 — Ödeme Belgeleri penceresinin ekleme hatası ve kartın birebir metinleri.
describe('features/fees/messages — mapBelgeError', () => {
  it('gecersiz_durum → iptal edilmiş aidat metni (kartın metni birebir)', () => {
    expect(mapBelgeError(new Error('gecersiz_durum'))).toBe('İptal edilmiş aidata belge eklenemez.');
  });

  it('öbür kodlar mapFeeError sözlüğüne düşer', () => {
    expect(mapBelgeError(new Error('yetkisiz'))).toBe(FEES_METIN.hatalar.yetkisiz);
    expect(mapBelgeError(new Error('gecersiz_girdi'))).toBe(FEES_METIN.hatalar.gecersiz_girdi);
    expect(mapBelgeError(new Error('Failed to fetch'))).toBe(FEES_METIN.hatalar.baglanti);
    expect(mapBelgeError('duz-string')).toBe(FEES_METIN.hatalar.bilinmeyen);
  });

  it('kartın "Metinler" paragrafı birebir', () => {
    const b = FEES_METIN.belgeler;
    expect(b.eylem).toBe('Belge ekle');
    expect(b.eylemAria('Ada Yıldız')).toBe('Ada Yıldız için belge ekle');
    expect(b.baslik).toBe('Ödeme Belgeleri');
    expect(b.bos).toBe('Bu aidata henüz belge eklenmedi.');
    expect(b.goruntule).toBe('Görüntüle');
    expect(b.kaldir).toBe('Kaldır');
    expect(b.eklendi).toBe('Belge eklendi.');
    expect(b.kaldirildi).toBe('Belge kaldırıldı.');
    expect(b.turHatasi).toBe('Yalnız PDF, JPG, PNG ya da WebP dosyası eklenebilir.');
    expect(b.boyutHatasi).toBe('Dosya en fazla 10 MB olabilir.');
  });
});

// G89-A — save_fee_adjustment/delete_fee_adjustment/update_invoice_items'in
// yeni hata kodları (manage-fees ERROR_STATUS, spec K1/K4).
describe('features/fees/messages — mapFeeError (G89-A yeni kodlar)', () => {
  it('tutar_negatif kodunu Türkçe mesaja çevirir', () => {
    expect(mapFeeError(new Error('tutar_negatif'))).toBe(FEES_METIN.hatalar.tutar_negatif);
  });

  it('duzenlenemez kodunu Türkçe mesaja çevirir', () => {
    expect(mapFeeError(new Error('duzenlenemez'))).toBe(FEES_METIN.hatalar.duzenlenemez);
  });

  it('bulunamadi kodunu Türkçe mesaja çevirir', () => {
    expect(mapFeeError(new Error('bulunamadi'))).toBe(FEES_METIN.hatalar.bulunamadi);
  });

  // Sıralama bekçisi: 'plan_bulunamadi'/'fatura_bulunamadi' HÂLÂ kendi
  // mesajlarını döner — genel 'bulunamadi' kontrolüne YANLIŞLIKLA düşmez
  // (messages.ts'teki "SIRALAMA BİLİNÇLİDİR" yorumu AYNEN).
  it('plan_bulunamadi/fatura_bulunamadi genel bulunamadi mesajına DÜŞMEZ (sıralama bekçisi)', () => {
    expect(mapFeeError(new Error('plan_bulunamadi'))).toBe(FEES_METIN.hatalar.plan_bulunamadi);
    expect(mapFeeError(new Error('fatura_bulunamadi'))).toBe(FEES_METIN.hatalar.fatura_bulunamadi);
  });
});

// G93-F/B2 — ay filtresi Select'inin yardımcıları: `ayEtiketi` (etiket
// üretimi) + `egitimYiliAylari` (Eylül–Ağustos 12 ay listesi).
describe('features/fees/messages — ayEtiketi', () => {
  it("'2026-10' → 'Eki 2026' (Intl tr-TR kısa ay + yıl)", () => {
    expect(ayEtiketi('2026-10')).toBe('Eki 2026');
  });

  it("'2026-09' → 'Eyl 2026' (eğitim yılının ilk ayı)", () => {
    expect(ayEtiketi('2026-09')).toBe('Eyl 2026');
  });

  it("'2027-08' → 'Ağu 2027' (eğitim yılının son ayı, yıl geçişi doğru)", () => {
    expect(ayEtiketi('2027-08')).toBe('Ağu 2027');
  });

  it('yerel takvim günü kullanır — TZ kaymasıyla bir önceki/sonraki aya DÜŞMEZ', () => {
    // Ayın 1'i UTC gece yarısı yerine yerel `new Date(yil, ay-1, 1)` ile
    // kurulur; `new Date(isoString)` kullansaydı negatif UTC ofsetli
    // saat dilimlerinde bir önceki aya kayardı (dosya başı yorumu AYNEN).
    expect(ayEtiketi('2027-01')).toBe('Oca 2027');
  });
});

describe('features/fees/messages — egitimYiliAylari', () => {
  it("'2026-2027' → Eylül 2026'dan Ağustos 2027'ye 12 ay, sırayla", () => {
    expect(egitimYiliAylari('2026-2027')).toEqual([
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
      '2027-03',
      '2027-04',
      '2027-05',
      '2027-06',
      '2027-07',
      '2027-08',
    ]);
  });

  it('her zaman tam 12 ay döner', () => {
    expect(egitimYiliAylari('2030-2031')).toHaveLength(12);
  });
});
