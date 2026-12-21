import { z } from 'zod';

// G114 T1 (C01 / E3 / E4) — Türkçe sayı/para girişinin TEK ayrıştırıcısı.
//
// NEDEN: formlar sayısal alanı HAM METİN olarak şemaya geçirir
// (`field.onChange(e.target.value as unknown as number)`). Şemalardaki eski coerce
// kalıbı bunu düz `Number(metin)` ile okuyordu: Türkçe binlik noktası `'5.000'`
// SESSİZCE 5 oluyordu (geri alınamaz yanlış tahsilat), Türkçe ondalık virgülü
// `'1250,50'` ise NaN → İngilizce "Invalid input: expected number" hatası veriyordu.
// Ayrıştırma tek yerde, şemada yapılır; form bileşenlerine dokunulmaz.
//
// Kural sırası BAĞLAYICIDIR (`tests/shared/sayi.test.ts` tabloyu birebir pinler).
// Türkçe yazım ESASTIR (G114-A2): virgül HER ZAMAN ondalık ayracıdır; nokta YALNIZ üç
// haneli gruplarda binliktir ve ilk grup 0 ile başlamaz. En-US yazımı ('1,250.50')
// desteklenmez: '1,250' eski sürümde sessizce 1250 okunurdu, artık 1,25 okunur; karışık
// yazım ve birden çok virgül kullanıcıya görünen hatayla reddedilir.
//   1. sayı → aynen.
//   2. metin olmayan değer (null, undefined, …) → aynen.
//   3. kırpılmış metin boşsa → undefined (gerekli alan hatası).
//   4. birden çok virgül → aynen, REDDEDİLİR: '1,2,3' (virgül tek ondalık ayracıdır).
//   5. Türkçe binlik deseni (`TR_BINLIK`) → noktalar atılır, virgül ondalığa döner:
//      '5.000' → 5000 · '5.000,50' → 5000.5 · '1.250,50' → 1250.5.
//   6. binlik deseni değil ama virgül var → virgül ondalıktır: '1250,50' → 1250.5 ·
//      '0,500' → 0.5 · '1,250' → 1.25 · '12,5' → 12.5. Virgülün yanında nokta da varsa
//      karışık yazımdır → aynen, REDDEDİLİR: '1,250.50'.
//   7. virgül yok, noktadan sonra 4+ hane (binlik grubu üç hanedir): '5.0000' → belirsiz,
//      aynen, REDDEDİLİR.
//   8. virgül yok, binlik deseni de değil → metin olduğu gibi okunur, nokta ondalıktır:
//      '5' → 5 · '1250.50' → 1250.5. İlk grubu 0 ile başlayan '0.500' ile '00.500' binlik
//      SAYILMAZ, 0,5 okunur (binlik ilk grubu 1-9 ile başlar).
//   9. dizge katı bir sayı biçiminde değilse ('abc', '1.2.3', '1e3', '0x10', 'Infinity') → aynen.
//  10. `Number()` sonucu sonlu değilse → aynen.
// Çevrilemeyen değer OLDUĞU GİBİ döner; `z.number()` onu çağıranın `error`
// mesajıyla reddeder (sessiz yanlış okuma yerine kullanıcıya görünen red).

/** Para alanı (tutar, ücret, aidat) için ortak hata mesajı. */
export const TUTAR_HATA = 'Geçerli bir tutar girin (örn. 1.250,50)';
/** Ondalık kabul eden sayı alanı için ortak hata mesajı (bugün yalnız `@shared/fees` `feeAdjustmentSchema.deger`). */
export const SAYI_HATA = 'Geçerli bir sayı girin (örn. 1.250,50)';
/** Tam sayı alanı (kapasite, eşik gün sayısı, kontenjan, yedek sayısı, acil durum sırası) için ortak hata mesajı. */
export const TAM_SAYI_HATA = 'Geçerli bir tam sayı girin (örn. 1.250)';

// Türkçe: nokta binlik, virgül ondalık — '5.000' · '1.250,50'. İlk grup 1-9 ile başlar:
// '0.500' ve '00.500' binlik DEĞİLDİR (0,5 olarak okunur).
const TR_BINLIK = /^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/;
// Binlik deseni olmayan, noktadan sonra 4+ haneli dizge — '5.0000' belirsizdir.
const BELIRSIZ_NOKTALI = /^-?\d+\.\d{4,}$/;
// Number()'ın gizli dönüşümlerini ('0x10', '1e3', 'Infinity', ...) kapatan katı sayı biçimi.
const KATI_SAYI = /^-?(\d+\.?\d*|\.\d+)$/;

/**
 * Türkçe yazımlı sayı girdisini sayıya çevirir; çeviremediğini OLDUĞU GİBİ döndürür
 * (`z.number()` reddeder). Tam kural tablosu dosya başlığındadır.
 */
export function trSayiAyristir(girdi: unknown): unknown {
  if (typeof girdi === 'number') return girdi;
  if (typeof girdi !== 'string') return girdi;
  const metin = girdi.trim();
  if (metin === '') return undefined;
  // Birden çok virgül ('1,2,3') hiçbir yazımda geçerli değildir: virgül tek ondalık ayracıdır.
  if (metin.split(',').length - 1 > 1) return girdi;

  let normal: string;
  if (TR_BINLIK.test(metin)) {
    normal = metin.replace(/\./g, '').replace(',', '.');
  } else if (metin.includes(',')) {
    // Virgül ondalıktır; yanında nokta da varsa karışık yazımdır ('1,250.50') → reddedilir.
    if (metin.includes('.')) return girdi;
    normal = metin.replace(',', '.');
  } else if (BELIRSIZ_NOKTALI.test(metin)) {
    return girdi;
  } else {
    normal = metin;
  }

  if (!KATI_SAYI.test(normal)) return girdi;
  const sayi = Number(normal);
  return Number.isFinite(sayi) ? sayi : girdi;
}

/**
 * Şema fabrikası: ham girdiyi `trSayiAyristir` ile sayıya çevirip verilen `z.number(…)`
 * kurallarından geçirir. Çağıran sayı kurallarını (ve `error` mesajını) VERİR:
 *
 *   amount: trSayi(z.number({ error: TUTAR_HATA }).positive('Tutar sıfırdan büyük olmalı'))
 *
 * `.optional()` / `.nullable().default(null)` DÖNEN pipe'a uygulanır (trSayi çağrısının dışına).
 * Dikkat: optional alanda boş metin ('') reddedilir — `ZodOptional` undefined denetimini
 * ön-işlemden ÖNCE yapar, '' ise ön-işlemde undefined'a çevrilip `z.number()`a düşer;
 * isteğe bağlı sayı alanlı formlar boş girdiyi zaten undefined'a çevirir.
 */
export function trSayi<T extends z.ZodNumber>(sema: T) {
  return z.preprocess(trSayiAyristir, sema);
}
