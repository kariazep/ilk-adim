// apps/web/src/lib/grafik-renk.ts — G87 Dalga B Sonnet-A (spec §0 K10, plan
// "Dalga B — Sonnet-A"). `features/finance/components/finans-grafikler.tsx`
// (o tarihte satır 44-66) taşınan `temaRengi`/renk-okuma yardımcıları TEK KAYNAK
// olarak buraya alındı — iki tüketici: `finans-grafikler.tsx` (kendi
// `gelir`/`gider`/`bar`/`izgara`/`eksenMetni` eşlemesini bu modülün
// `grafikTemelRenkleri()` çıktısından kurar) ve `features/analytics/
// components/grafikler.tsx` (recharts'ın İKİNCİ ve SON izinli dosyası).
// Davranış AYNEN korunur.
//
// RENK KALIBI (finans-grafikler.tsx'in TAŞINMADAN ÖNCEKİ dosya başı yorumu
// AYNEN) — SVG sunum öznitelikleri (stroke/fill/tick.fill) Tailwind
// className KABUL ETMEZ; app.css @theme token'ları bu yüzden ÇALIŞMA ANINDA
// `getComputedStyle` ile okunur. jsdom'da (@theme derlenmiş CSS'i test
// ortamına yüklenmediğinden) `getPropertyValue` boş döner — YEDEK
// 'currentColor' (geçerli bir CSS anahtar sözcüğü, HEX DEĞİL, design-guard'ı
// ihlal ETMEZ); testler yalnız bileşenlerin ÇÖKMEDEN render olduğunu
// doğrular, piksel rengini DEĞİL.
export function temaRengi(cssDegiskeni: string): string {
  if (typeof window === 'undefined') return 'currentColor';
  const deger = getComputedStyle(document.documentElement).getPropertyValue(cssDegiskeni).trim();
  return deger || 'currentColor';
}

// Recharts tüketicilerinin PAYLAŞTIĞI temel renk seti. `finans-grafikler.tsx`
// kendi `GrafikRenkleri` (gelir/gider/bar/izgara/eksenMetni) eşlemesini
// BUNUN üzerine kurar (gelir=basari, gider=tehlike — davranış AYNEN);
// `features/analytics/components/grafikler.tsx` `basari`/`tehlike`/`uyari`/
// `vurgu`yu DOĞRUDAN kullanır (katılım/devamsızlık/duyuru serileri).
export interface GrafikTemelRenkleri {
  bar: string;
  izgara: string;
  eksenMetni: string;
  basari: string;
  tehlike: string;
  uyari: string;
  vurgu: string;
}

export function grafikTemelRenkleri(): GrafikTemelRenkleri {
  return {
    // Marka yeşili (natural-sage) — finans BarChart'ının tek-renk çubuğu
    // (finans-grafikler.tsx eski yorumu AYNEN taşındı: kaynağın "sage" adlı
    // eski tokenıyla AYNI isim/anlam, hex DEĞİŞTİ).
    bar: temaRengi('--color-natural-sage'),
    izgara: temaRengi('--color-natural-border'),
    eksenMetni: temaRengi('--color-natural-text-muted'),
    basari: temaRengi('--color-semantic-success'),
    tehlike: temaRengi('--color-semantic-danger'),
    uyari: temaRengi('--color-semantic-warning'),
    // vurgu — `--color-natural-accent` (app.css @theme'de tanımlı), natural-
    // sage'DEN AYRI, DOĞRULANMIŞ bir token: sage'in yanında görsel olarak
    // ayrışan İKİNCİ bir vurgu rengi gerektiren çok-serili grafiklerde
    // (ör. duyuru hedef kitlesi kırılımı) kullanılır.
    vurgu: temaRengi('--color-natural-accent'),
  };
}
