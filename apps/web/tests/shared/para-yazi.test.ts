// apps/web/tests/shared/para-yazi.test.ts
// Dalga 4 (operasyon) Görev 14 — @shared/para-yazi (`tutarYaziyla`) birim
// testi (D3 kalıcı kuralı: @shared modülünü tanıtan görev BİRİM TESTİNİ de
// yazar). Kaynak: 4ff0a4c OfficialDocumentPrintModal.tsx:247-291 (eski uygulama, silindi)
// (`amountToTurkishWords`) — port + SAPMALAR (Eksen→Seksen yazım hatası
// düzeltmesi, milyon desteği, kuruş desteği, 0→'Sıfır Türk Lirası') o
// dosyanın başlık yorumunda AYNEN gerekçelendirildi. Brief AYNEN "sınırlar:
// 0/kuruş/binler/milyon".
import { describe, it, expect } from 'vitest';
import { tutarYaziyla } from '@shared/para-yazi';

describe('@shared/para-yazi — tutarYaziyla', () => {
  it('0 → "Sıfır Türk Lirası" (kaynağın boş-string dönüşünden SAPMA — dürüst metin)', () => {
    expect(tutarYaziyla(0)).toBe('Sıfır Türk Lirası');
  });

  it('negatif/sonlu-olmayan girdi savunmacı biçimde 0 sayılır', () => {
    expect(tutarYaziyla(-50)).toBe('Sıfır Türk Lirası');
    expect(tutarYaziyla(NaN)).toBe('Sıfır Türk Lirası');
  });

  it('tam TL — kaynağın 1500 örneğiyle BİREBİR ("Bin Beş Yüz Türk Lirası")', () => {
    expect(tutarYaziyla(1500)).toBe('Bin Beş Yüz Türk Lirası');
  });

  it('yalnız kuruş (tl=0) — yalnız kuruş kısmı yazılır, "Sıfır Türk Lirası" öneki EKLENMEZ', () => {
    expect(tutarYaziyla(0.5)).toBe('Elli Kuruş');
  });

  it('TL + kuruş birlikte', () => {
    expect(tutarYaziyla(1500.75)).toBe('Bin Beş Yüz Türk Lirası Yetmiş Beş Kuruş');
  });

  it('kayan-nokta tozu 2 haneye yuvarlanır (0.1+0.2=0.30000000000000004 → "Otuz Kuruş")', () => {
    expect(tutarYaziyla(0.1 + 0.2)).toBe('Otuz Kuruş');
  });

  it('binler — "Bin" özel-durumu ("Bir Bin" DEĞİL, kaynak AYNEN)', () => {
    expect(tutarYaziyla(1000)).toBe('Bin Türk Lirası');
  });

  it('binler — iki haneli bin grubu ("İki Bin")', () => {
    expect(tutarYaziyla(2000)).toBe('İki Bin Türk Lirası');
  });

  it('milyon — kaynağın DESTEKLEMEDİĞİ ölçek (SAPMA 2, brief AYNEN ister)', () => {
    expect(tutarYaziyla(1_000_000)).toBe('Bir Milyon Türk Lirası');
  });

  it('milyon + bin grubu birlikte', () => {
    expect(tutarYaziyla(2_500_000)).toBe('İki Milyon Beş Yüz Bin Türk Lirası');
  });

  it('80 (seksen) — kaynağın "Eksen" yazım hatası düzeltildi (SAPMA 1)', () => {
    expect(tutarYaziyla(80)).toBe('Seksen Türk Lirası');
  });

  it('yüzler basamağı ("Yüz" — "Bir Yüz" DEĞİL)', () => {
    expect(tutarYaziyla(100)).toBe('Yüz Türk Lirası');
  });

  it('üç haneli karma değer (753 → "Yedi Yüz Elli Üç")', () => {
    expect(tutarYaziyla(753)).toBe('Yedi Yüz Elli Üç Türk Lirası');
  });
});
