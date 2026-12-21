// apps/web/src/features/legal/surumler.ts — G61 Dalga B. Hukuki metin
// türleri ve sürüm sabitleri. İstemci tarafındaki TEK doğru kaynak — sürüm
// literal'i değişince metin ile birlikte YÜKSELTİLİR (eski metin git
// geçmişinde kalır, bkz. metinler.ts başlık yorumu).
//
// `HUKUKI_SURUM_DESENI` migration'daki hukuki sürüm biçim deseninin
// (`20260916100000_g61_hukuki_onay.sql` CHECK + `handle_new_user`) istemci
// aynasıdır; sunucu programlarındaki ikinci kopya Y5-7'de silindi (kullanıcısı
// kalmamıştı). Parite bekçisi: apps/web/tests/legal-sql-paritesi.test.ts
// (SQL deseniyle örnek dizisi karşılaştırması + `HUKUKI_METIN_SURUMLERI`
// değerlerinin desenden geçtiği testi).
export const HUKUKI_METIN_TURLERI = ['platform_aydinlatma', 'kullanim_kosullari'] as const;

export type HukukiMetinTuru = (typeof HUKUKI_METIN_TURLERI)[number];

export const HUKUKI_METIN_SURUMLERI: Record<HukukiMetinTuru, string> = {
  platform_aydinlatma: 'v0.3-2026-10',
  kullanim_kosullari: 'v0.3-2026-10',
};

export const HUKUKI_SURUM_DESENI = /^v\d+\.\d+-\d{4}-\d{2}$/;
