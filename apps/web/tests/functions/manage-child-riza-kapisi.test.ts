// apps/web/tests/functions/manage-child-riza-kapisi.test.ts
// G45 Faz 3 Görev 3 düzeltme turu 2 (K-G45-13, Important #2 düzeltmesi —
// kontrolör bulgusu) — manage-child EF'inin ERROR_STATUS haritasında
// `riza_yok` YOKTU: upsert_child_with_guardians'ın özel eğitim rıza kapısı
// (20260905110000_g45_ozel_egitim_riza_kapisi.sql) bu literali raise
// edince eşleşmeyen her şey 'bilinmeyen'e düşüp HAM 500 dönüyordu (istemci
// sebebi hiç öğrenemiyordu). Kalıp `evrak-riza-kapisi.test.ts`/
// `ef-cors-guard.test.ts` AYNEN: EF Deno kodu (Deno.env/Deno.serve içerir) hiç
// ÇALIŞTIRILMAZ/import EDİLMEZ (tsc'yi kırar), kaynak METİN olarak
// `import.meta.glob(..., { query: '?raw' })` ile taranır — bu, doğru
// KALIBIN varlığını sınar, çalışma zamanı davranışını DEĞİL.
import { describe, expect, it } from 'vitest';

const ALL_EF_SOURCES = import.meta.glob('../../../../supabase/functions/*/index.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Kör-tarama sigortası (evrak-riza-kapisi.test.ts İLE AYNI ilke) — yol
// kayarsa ya da dosya boşalırsa test sessizce "temiz" YALANINI söylemesin.
const girdi = Object.entries(ALL_EF_SOURCES).find(([yol]) => yol.endsWith('/functions/manage-child/index.ts'));
if (!girdi || girdi[1].length < 500) {
  throw new Error('manage-child/index.ts okunamadı ya da beklenenden kısa — yol kaymış olabilir');
}
const kaynak = girdi[1];

describe('manage-child — K-G45-13 özel eğitim rıza kapısı hata eşlemesi', () => {
  it('riza_yok hata kodu ERROR_STATUS haritasında 403 ile eşlenir (manage-child-documents/manage-media/manage-bulletin-photos İLE AYNI kanonik durum)', () => {
    expect(kaynak).toMatch(/riza_yok:\s*403/);
  });

  it('gecersiz_durum hata kodu HÂLÂ 409 ile eşlenir (bu turda ERROR_STATUS haritasına satır eklenirken mevcut eşleme BOZULMADI)', () => {
    expect(kaynak).toMatch(/gecersiz_durum:\s*409/);
  });
});
