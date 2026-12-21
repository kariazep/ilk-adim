// supabase/functions/manage-attendance-alerts/render-sablon.ts
// G24 Faz 3 Görev 3b — devamsızlık uyarı şablonunun (resmî yazı)
// deterministik belirteç doldurma modülü. EF-yerel: Deno bare-specifier
// sınırı nedeniyle `packages/shared`dan DOĞRUDAN import EDİLEMEZ
// (Deno
// edge-runtime paylaşılan bir 'zod'/npm bağımlılığı olmayan salt-TS modülü
// çözemez). Bu yüzden içerik `packages/shared/src/attendance-alerts.ts`
// içindeki BİREBİR aynasıyla ELLE tutarlı kalır.
//
// ⚠ ÜÇLÜ ELLE SENKRON — belirteç listesi (SABLON_DEGISKENLERI) ve doldurma
// mantığı (renderSablon) AŞAĞIDAKİ ÜÇ ADRESTE birebir aynı kalmalıdır:
//   1) BU DOSYA (EF-yerel — resmî yazı PDF gövdesi burada üretilir)
//   2) packages/shared/src/attendance-alerts.ts (istemci önizlemesi/ayar ekranı)
//   3) supabase/migrations/20261112185000_y3_sms.sql — `save_alert_template`
//      RPC'sinin `v_allowed` ataması (tek satır)
// Senkronu apps/web/tests/shared/attendance-alerts.test.ts'in kör-tarama
// sigortalı bekçi testi korur — üç adresten biri kayarsa test KIRMIZI olur
// (glob boş dönerse veya blok yakalanamazsa da test FAIL — yol kayması
// sessizce "temiz" YALANINI söylemez, audit-actions.test.ts doktrini AYNEN).
//
// AI YOK, çalışma-anı serbest metin üretimi YOK (kart YAPMA-3) — yalnız sabit
// şablon metni + deterministik `split`/`join` doldurma. Bilinmeyen belirteç
// reddi bu modülün işi DEĞİLDİR — o kapı `save_alert_template` RPC'sinde
// (kayıt anında) uygulanır; burası yalnız RENDER aşamasıdır.

export const SABLON_DEGISKENLERI = {
  resmi_yazi: [
    '[Öğrenci Adı]',
    '[Gün Sayısı]',
    '[Okul Adı]',
    '[Sınıf]',
    '[Veli Adı]',
    '[Devamsızlık Tarihleri]',
    '[Tarih]',
    '[Kampüs Adı]',
    '[Müdür Adı]',
  ],
} as const;

// Bilinen TÜM belirteçler — tek şablonun (resmî yazı) dokuz belirteci;
// doldurma yalnız bu listedekileri değiştirir.
const BILINEN_BELIRTECLER: readonly string[] = [...SABLON_DEGISKENLERI.resmi_yazi];

// renderSablon — regex-kaçış tuzağı OLMADAN (String.replace'in `$&`/`$1` özel
// örüntülerine DUYARLI OLMAYAN) deterministik `split`/`join` doldurma.
// Yalnız BILINEN_BELIRTECLER'deki belirteçler değiştirilir; `degerler`'de
// karşılığı yoksa boş string yazılır (anahtar-yok ≠ hata — sessizce boş
// geçilir). Bilinmeyen bir belirteç (kayıt anında zaten reddedilmiş olması
// gerekir, ama bu fonksiyon SAVUNMACI: doğrulama yapmaz) OLDUĞU GİBİ kalır.
export function renderSablon(icerik: string, degerler: Record<string, string>): string {
  let sonuc = icerik;
  for (const belirtec of BILINEN_BELIRTECLER) {
    sonuc = sonuc.split(belirtec).join(degerler[belirtec] ?? '');
  }
  return sonuc;
}
