// apps/web/tests/shared/sayi.test.ts
// G114 T1 — @shared/sayi: Türkçe sayı/para girişi ayrıştırıcısı (`trSayiAyristir`)
// ve şema fabrikası (`trSayi`) birim testi (D3 kalıcı kuralı: @shared modülünü
// tanıtan görev BİRİM TESTİNİ de yazar). G114-A2 (Fable kararı F1): Türkçe yazım
// ESASTIR — virgül HER ZAMAN ondalık ayracıdır, en-US binlik deseni kalktı. Nokta
// yalnız ilk grubu 0 ile BAŞLAMAYAN üç haneli gruplarda binliktir ('1.250' = 1250,
// '0.500' = 0,5). Tablo kuralı birebir pinler: '0,500' ve '1,250' eskiden sessizce
// ×1000 okunurdu, artık 0,5 ve 1,25; karışık yazım ('1,250.50') ile birden çok virgül
// ('1,2,3') REDDEDİLİR (girdi olduğu gibi döner, şema Türkçe hata verir).
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { tr } from 'zod/locales';
import { trSayiAyristir, trSayi, SAYI_HATA } from '@shared/sayi';

describe('trSayiAyristir', () => {
  // (a) Sayıya çevrilenler. Virgül HER ZAMAN ondalıktır; nokta yalnız üç haneli gruplarda
  // binliktir ve ilk grup 0 ile başlamaz — '0.500' ile '00.500' binlik DEĞİL, 0,5'tir.
  it.each([
    [5000, 5000],
    ['5.000', 5000],
    ['5.000,50', 5000.5],
    ['1.250', 1250],
    ['1.250,50', 1250.5],
    ['1250,50', 1250.5],
    ['0,500', 0.5],
    ['1,250', 1.25],
    ['12,5', 12.5],
    ['1250.50', 1250.5],
    ['0.500', 0.5],
    ['00.500', 0.5],
    [' 7 ', 7],
    ['-3', -3],
  ])('%o → %o', (girdi, beklenen) => expect(trSayiAyristir(girdi)).toBe(beklenen));

  // (b) Boş ya da metin dışı girdi.
  it.each([
    ['', undefined],
    ['   ', undefined],
    [null, null],
    [undefined, undefined],
  ])('%o → %o', (girdi, beklenen) => expect(trSayiAyristir(girdi)).toBe(beklenen));

  // (c) Çevrilemeyen ya da belirsiz girdi OLDUĞU GİBİ döner (`z.number()` onu reddeder):
  // karışık yazım '1,250.50', birden çok virgül '1,2,3', noktadan sonra 4+ hane '5.0000'.
  it.each(['abc', '5.0000', '1.2.3', '1e3', '0x10', '1,250.50', '1,2,3', 'Infinity'])(
    '%o olduğu gibi döner',
    (girdi) => expect(trSayiAyristir(girdi)).toBe(girdi),
  );
});

describe('trSayi şema fabrikası', () => {
  const sema = trSayi(z.number({ error: SAYI_HATA }).positive());

  it("'5.000' → 5000 (binlik noktası sessizce 5 okunmaz)", () => {
    const sonuc = sema.safeParse('5.000');
    expect(sonuc.success).toBe(true);
    expect(sonuc.data).toBe(5000);
  });

  it('geçersiz metin → çağıranın verdiği Türkçe mesaj', () => {
    expect(sema.safeParse('abc').error?.issues[0]?.message).toBe(SAYI_HATA);
  });

  it('boş metin → aynı mesaj (gerekli alan, z.number invalid_type)', () => {
    expect(sema.safeParse('').error?.issues[0]?.message).toBe(SAYI_HATA);
  });

  it('.optional() undefined değerini geçirir', () => {
    expect(sema.optional().safeParse(undefined).success).toBe(true);
  });

  // z.config GLOBAL durumu değiştirir — bu `it` describe'ın SONUNDA kalır (öncekiler
  // varsayılan yerel ayarla koşar); vitest dosya başına yalıtıldığından diğer dosyalar etkilenmez.
  it('zod tr yerel ayarı varsayılan mesajı Türkçeleştirir', () => {
    z.config(tr());
    expect(z.number().safeParse('x').error?.issues[0]?.message).not.toContain('Invalid input');
  });
});
