import { describe, expect, it } from 'vitest';
import css from '../src/styles/app.css?raw';

// G30 Faz 1 — senkron kapısı (appshell-lazy-guard.test.ts'in import.meta.glob
// kalıbı): public/theme-init.js ve index.html kök dizinde, src/ DIŞINDA —
// app.css'in düz `?raw` import'u yerine glob ile bulunur. Amaç: bu üç
// kaynaktaki AÇIK sidebar hex'inin her committe senkron kalmasını KOD
// SEVİYESİNDE kilitlemek (G28'de bir kez sessizce kaçmıştı — Faz 0 kapsam
// dışı bulgusu, artık otomatik kapı).
const THEME_INIT_SOURCE = import.meta.glob('../public/theme-init.js', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const INDEX_HTML_SOURCE = import.meta.glob('../index.html', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const colorTokenNames = [
  'natural-sage',
  'natural-sage-light',
  'natural-sage-warm-hover',
  'natural-sage-deep',
  'natural-accent',
  'natural-cream',
  'natural-surface',
  'natural-surface-raised',
  'natural-beige',
  'natural-border',
  'natural-border-subtle',
  'natural-border-strong',
  'natural-text',
  'natural-text-strong',
  'natural-text-secondary',
  'natural-text-muted',
  'natural-on-accent',
  'semantic-success',
  'semantic-success-bg',
  'semantic-danger',
  'semantic-warning',
  'semantic-warning-bg',
  // G41 Görev 18 — warning ailesinin eksik kenarlık token'ı (aday-karti.tsx/
  // sinif-talebi-dialog.tsx Görev 14'ten beri bu sınıf adını YAZIYORDU, token
  // TANIMSIZDI).
  'semantic-warning-border',
  'semantic-info',
  'semantic-info-bg',
  'semantic-info-text',
  'semantic-info-border',
  'semantic-neutral',
  'semantic-neutral-bg',
  'accent-purple',
  'accent-purple-bg',
  'accent-orange',
  'accent-orange-bg',
  'accent-pink',
  'accent-pink-bg',
  // Aşama 16 Dalga 2 Görev 11 — /calendar tip etiketleri (accent-pill).
  'accent-sky',
  'accent-sky-bg',
  'accent-amber',
  'accent-amber-bg',
  'class-1',
  'class-2',
  'class-3',
  'class-4',
  'class-5',
  'class-6',
  // G28 Adım 1 — Patika ailesi (adım-durum) + Yoklama dolu-blok ailesi
  // (DB enum present|absent|late|excused ile aynı ad tabanı). Bu adımda
  // hiçbir bileşene uygulanmaz, zemin token'ları olarak eklendi.
  'path-done',
  'path-next',
  'path-info',
  'path-idle',
  'attendance-present',
  'attendance-absent',
  'attendance-late',
  'attendance-excused',
  // G30 Faz 0 — v2 yarı-saydam zeminler + hero gradyan (10). Bu adımda
  // hiçbir bileşende KULLANILMAZ — Patika/Yoklama ailelerinin AYNI kalıbı.
  'natural-accent-bg',
  'natural-gold-bg',
  'class-1-bg',
  'class-2-bg',
  'class-3-bg',
  'class-4-bg',
  'class-5-bg',
  'class-6-bg',
  'hero-grad-1',
  'hero-grad-2',
];

describe('app.css @theme token seti (teknik-mimari.md §9.2)', () => {
  it.each(colorTokenNames)('--color-%s tanımlı', (name) => {
    expect(css).toContain('--color-' + name);
  });

  it.each(['caption', 'body', 'subtitle', 'title', 'display'])(
    '--text-%s tanımlı',
    (name) => {
      expect(css).toContain('--text-' + name);
    }
  );

  it.each(['md', 'lg', 'xl'])('--radius-%s tanımlı', (name) => {
    expect(css).toContain('--radius-' + name);
  });

  it.each(['card', 'popover'])('--shadow-%s tanımlı', (name) => {
    expect(css).toContain('--shadow-' + name);
  });

  // G42 (K-G42-1, kullanıcı kararı 2026-08-31) — bu testin ÖNCEKİ PREMİSİ
  // (§19 "KLON": canlı İlkadım'ın AA-altı #059669'una BİLİNÇLİ geri dönüş)
  // artık geçerli değil: K-G42-1 marka birebirliğini değil erişilebilirliği
  // önceledi — #059669 (açık zeminde 3.56:1, AA-altı) yerine #047857 (AYNI
  // zümrüt ailesi; surface 5.2:1 / raised 5.5:1). Test SİLİNMEDİ, YÖN
  // DEĞİŞTİRDİ — artık eski AA-altı değere geri kaymayı yakalar. Oran kapısı
  // apps/web/tests/kontrast.test.ts "G42 — natural-accent metin kontrast kapısı".
  it('G42: natural-accent AA için #047857\'ye koyulaştı (K-G42-1 — §19 KLON kararı erişilebilirlik lehine BİLİNÇLİ geri alındı)', () => {
    const acik = css.slice(0, css.indexOf('.dark {'));
    expect(acik).toContain('--color-natural-accent: #047857');
    expect(acik).not.toContain('--color-natural-accent: #059669');
  });

  // G30 Faz 0 — REVİZYON: bu testin ÖNCEKİ PREMİSİ (G28 "Kompozisyon yönü B
  // Patika" — çam/süt/kum/bal) kullanıcı kararı K1'le (docs/plans/
  // 30-tema-v2.md) BİLİNÇLİ TERK EDİLDİ; açık palet artık
  // docs/arsiv/design-handoff-tema-v2/TOKENS.css'in v2 paleti (PROTOTİP BİRE-BİR).
  // Test SİLİNMEDİ, kalıcı çapa olarak kaldı — artık G30 v2 paleti çapası.
  // sage-light + beige DEĞİŞMEDİ (KLON kararları korunuyor), o yüzden
  // değerleri AYNEN kaldı.
  it('G30: açık palet TOKENS.css v2 tabanına geçti — natural-sage-light/beige KLON değerinde AYNEN kaldı', () => {
    const acik = css.slice(0, css.indexOf('.dark {'));
    expect(acik).toMatch(/--color-natural-surface:\s*#F4FAF6/i);
    expect(acik).toMatch(/--color-natural-sage-light:\s*#46C97D/i);
    expect(acik).toMatch(/--color-natural-text-strong:\s*#16241C/i);
    expect(acik).toMatch(/--color-natural-beige:\s*#FFFFFF/i);
    expect(acik).toMatch(/--color-natural-border-subtle:\s*#DCEAE0/i);
  });

  // G30 Faz 0 (K1) — ek çapa satırları: cream ve border'ın yeni v2 değerleri.
  it('G30: natural-cream #FAF8F5, natural-border #DCEAE0 (v2)', () => {
    const acik = css.slice(0, css.indexOf('.dark {'));
    expect(acik).toMatch(/--color-natural-cream:\s*#FAF8F5/i);
    expect(acik).toMatch(/--color-natural-border:\s*#DCEAE0/i);
  });

  // G30 Faz 1 (K1-istisna b, kullanıcı kararı 2026-08-19) — açık
  // semantic-warning v2 değerine (#E65100, 3.46:1 AA-altı) KAYMADI; G17 T32
  // değeri #BF360C KORUNUR. Çapa: bu istisnanın sessizce v2'ye kaymasına
  // karşı korkuluk.
  it('G30 Faz 1: K1-istisna (b) — açık semantic-warning #BF360C korunur (v2 #E65100 UYGULANMAZ)', () => {
    const acik = css.slice(0, css.indexOf('.dark {'));
    expect(acik).toMatch(/--color-semantic-warning:\s*#BF360C/i);
    expect(acik).not.toMatch(/--color-semantic-warning:\s*#E65100/i);
  });
});

describe('Aşama 16 Dalga 0 — İlkadım kimlik token’ları', () => {
  it('çift-font: display ve mono tanımlı', () => {
    expect(css).toMatch(/--font-display:\s*"Nunito Variable"/);
    expect(css).toMatch(/--font-mono:\s*"JetBrains Mono Variable"/);
  });

  // G30 Faz 0 (K1) — G28'in "bal" (#E3A72F) TERK EDİLDİ; açık gold artık
  // TOKENS.css v2 değeri #DF9A28 (G28-ÖNCESİ değere tesadüfen özdeş). koyu
  // #F0B553 DEĞİŞMEDİ (kontrast.test.ts ölçtü, bozulmuyor).
  it('gold rengi tanımlı (açık ve koyu karşılığı Görev 2’de)', () => {
    expect(css).toMatch(/--color-natural-gold:\s*#DF9A28/i);
  });

  it('yastık köşeler: 16px ve 24px', () => {
    expect(css).toMatch(/--radius-2xl:\s*16px/);
    expect(css).toMatch(/--radius-3xl:\s*24px/);
  });

  it('hover-büyüyen gölge ve dokunmatik hedef tokenı', () => {
    expect(css).toMatch(/--shadow-card-hover:/);
    expect(css).toMatch(/--spacing-touch:\s*44px/);
  });

  it('hareket dili: fadeIn/fadeInUp keyframe’leri ve hover-lift', () => {
    expect(css).toMatch(/@keyframes fadeIn\b/);
    expect(css).toMatch(/@keyframes fadeInUp\b/);
    expect(css).toMatch(/hover-lift[\s\S]{0,400}&:hover\s*\{[^}]*translateY\(-2px\)/);
  });
});

// G41 Görev 18 (§9) — tören hareket dili: motion token'ları + sahne
// tipografisi + dört keyframe/utility.
describe('G41 Görev 18 — tören sahnesi motion token’ları ve keyframe’leri', () => {
  it('--ease-toren ve süre üçlüsü (kısa/orta/uzun) tanımlı', () => {
    expect(css).toMatch(/--ease-toren:\s*cubic-bezier\(0\.22,\s*1,\s*0\.36,\s*1\)/);
    expect(css).toMatch(/--duration-kisa:\s*200ms/);
    expect(css).toMatch(/--duration-orta:\s*450ms/);
    expect(css).toMatch(/--duration-uzun:\s*700ms/);
  });

  it('--text-sahne-48/64 tanımlı (yalnız kura töreni Sahne sayfası)', () => {
    expect(css).toMatch(/--text-sahne-48:\s*48px/);
    expect(css).toMatch(/--text-sahne-64:\s*64px/);
  });

  it.each(['bilet-cek', 'kart-ac', 'muhur-bas', 'akis'])('@keyframes %s ve karşılık gelen @utility animate-%s tanımlı', (ad) => {
    expect(css).toMatch(new RegExp(`@keyframes ${ad}\\b`));
    expect(css).toMatch(new RegExp(`@utility animate-${ad}\\b`));
  });

  it('bilet-cek/kart-ac/muhur-bas --ease-toren kullanır (yeni ayrı bir eğri İCAT edilmedi)', () => {
    expect(css).toMatch(/animate-bilet-cek\s*\{\s*animation:\s*bilet-cek\s+var\(--duration-orta\)\s+var\(--ease-toren\)/);
    expect(css).toMatch(/animate-kart-ac\s*\{\s*animation:\s*kart-ac\s+var\(--duration-uzun\)\s+var\(--ease-toren\)/);
    expect(css).toMatch(/animate-muhur-bas\s*\{\s*animation:\s*muhur-bas\s+var\(--duration-uzun\)\s+var\(--ease-toren\)/);
  });
});

// G30 Faz 0 — global taban (docs/arsiv/design-handoff-tema-v2/TOKENS.css'in <style>
// yorum bloğundan birebir). --spacing-lightbox/tabular-mono testlerinin AYNI
// "varlık" kalıbı — yalnız kuralın VAR olduğunu doğrular, görsel doğrulama
// /dev/showcase turunun işi.
describe('G30 — global taban', () => {
  it('@keyframes nabiz ve @utility animate-nabiz (1.6s) tanımlı', () => {
    expect(css).toMatch(/@keyframes nabiz\b/);
    expect(css).toMatch(/@utility animate-nabiz\s*\{[^}]*1\.6s/);
  });

  it('::selection accent %22 color-mix ile tanımlı', () => {
    expect(css).toMatch(/::selection\s*\{[^}]*color-mix\(in srgb, var\(--color-natural-accent\) 22%/);
  });

  // G30 Faz 4d (D2) — çift odak halkası düzeltmesi: box-shadow satırı
  // BİLEREK kaldırıldı (input.tsx/textarea.tsx'in KENDİ focus-visible:
  // outline'ıyla çakışıyordu); border-color KORUNDU. Eski assert bu
  // kaldırılan satırı POZİTİF olarak arıyordu — artık davranışın kendisi
  // değişti, test yeni davranışı kilitliyor (zayıflatma DEĞİL, düzeltme).
  it('odak halkası: input/select/textarea:focus border-color tanımlı, box-shadow YOK (D2)', () => {
    const eslesme = css.match(/input:focus, select:focus, textarea:focus\s*\{([^}]*)\}/);
    expect(eslesme).not.toBeNull();
    const govde = eslesme![1];
    expect(govde).toMatch(/border-color:\s*var\(--color-natural-accent\)/);
    expect(govde).not.toMatch(/box-shadow/);
  });

  it('kaydırma çubuğu 9px + thumb natural-border tanımlı', () => {
    expect(css).toMatch(/::-webkit-scrollbar\s*\{\s*width:\s*9px;\s*height:\s*9px;\s*\}/);
    expect(css).toMatch(/::-webkit-scrollbar-thumb\s*\{[^}]*var\(--color-natural-border\)/);
  });

  it('sayı input okları gizli: appearance: textfield tanımlı', () => {
    expect(css).toMatch(/input\[type='number'\]\s*\{\s*appearance:\s*textfield;\s*\}/);
  });

  // G113 C05 (K-G113-9, P16 D1) — placeholder beyaz kartta natural-text-muted
  // + opacity .9 ile 4.34:1 (AA-altı) idi; natural-text-secondary + opacity 1
  // ile 8.04:1. Bu test eski değere geri kaymayı yakalar; ORAN kapısı
  // kontrast.test.ts "G113 §3.2".
  it('G113 C05 — ::placeholder natural-text-secondary + opacity: 1', () => {
    const eslesme = css.match(/::placeholder\s*\{([^}]*)\}/);
    expect(eslesme).not.toBeNull();
    const govde = eslesme![1];
    expect(govde).toMatch(/color:\s*var\(--color-natural-text-secondary\)/);
    expect(govde).toMatch(/opacity:\s*1;/);
    expect(govde).not.toMatch(/natural-text-muted/);
    expect(govde).not.toMatch(/opacity:\s*0\.9/);
  });
});

// G30 Faz 0 — v2 yeni token'ları: 10 yarı-saydam zemin + hero gradyan,
// açık VE koyu dilim ayrı ayrı (dilimleme ZORUNLU — G28 Adım 1.5 emsali,
// aksi hâlde .dark değerleri yanlışlıkla açık dilimle eşleşebilir).
describe('G30 — v2 yeni token’ları', () => {
  it('açık: natural-accent-bg/natural-gold-bg/hero-grad-1/2/class-1-bg tanımlı', () => {
    const acik = css.slice(0, css.indexOf('.dark {'));
    // G42 (K-G42-1) — natural-accent #047857'ye koyulaşınca bg alfa-zemini
    // de izledi: eski rgb(5 150 105 / .10) → rgb(4 120 87 / .10).
    expect(acik).toMatch(/--color-natural-accent-bg:\s*rgb\(4 120 87 \/ 0\.10\)/i);
    expect(acik).toMatch(/--color-natural-gold-bg:\s*rgb\(223 154 40 \/ 0\.17\)/i);
    expect(acik).toMatch(/--color-hero-grad-1:\s*rgb\(18 161 80 \/ 0\.28\)/i);
    expect(acik).toMatch(/--color-hero-grad-2:\s*rgb\(223 154 40 \/ 0\.16\)/i);
    expect(acik).toMatch(/--color-class-1-bg:\s*rgb\(15 118 110 \/ 0\.11\)/i);
  });

  it('koyu: natural-accent-bg/natural-gold-bg/hero-grad-1/2/class-1-bg tanımlı', () => {
    const dark = css.slice(css.indexOf('.dark {'));
    expect(dark).toMatch(/--color-natural-accent-bg:\s*rgb\(16 185 129 \/ 0\.14\)/i);
    expect(dark).toMatch(/--color-natural-gold-bg:\s*rgb\(240 181 83 \/ 0\.19\)/i);
    expect(dark).toMatch(/--color-hero-grad-1:\s*rgb\(52 211 153 \/ 0\.34\)/i);
    expect(dark).toMatch(/--color-hero-grad-2:\s*rgb\(240 181 83 \/ 0\.24\)/i);
    expect(dark).toMatch(/--color-class-1-bg:\s*rgb\(45 212 191 \/ 0\.14\)/i);
  });
});

describe('Aşama 16 Dalga 1 Görev 6 — veli portalı banner token’ı', () => {
  it('--color-natural-on-accent açık+koyu AYNI değer (#FFFFFF) — .dark bloğunda AYRICA tanımlanmaz', () => {
    expect(css).toMatch(/--color-natural-on-accent:\s*#FFFFFF/i);
    const dark = css.slice(css.indexOf('.dark {'));
    expect(dark).not.toMatch(/--color-natural-on-accent:/i);
  });
});

describe('koyu tema', () => {
  // G30 Faz 0 (K1) — koyu YÜZEY/AYRAÇ değerleri
  // docs/arsiv/design-handoff-tema-v2/TOKENS.css v2'ye geçti (G17'nin "İlkadım
  // klonundan bilinçli ayrışma" merdiveni BU KARARLA sona erdi — border artık
  // 3:1 arayüz eşiğini KARŞILAMIYOR, kontrast.test.ts'te AA-altı listesine
  // işlendi).
  // Yeni merdiven: raised #16211B · cream #1B2721 · border-subtle #1E2A24 ·
  // border #22302A (kartla 1.20:1). Metin/marka token'ları DEĞİŞMEDİ.
  it('.dark bloğu koyu paleti tanımlar (G30 v2 yüzey revizyonuyla)', () => {
    expect(css).toMatch(/\.dark\s*\{/);
    expect(css).toMatch(/--color-natural-surface:\s*#0E1512/i);
    expect(css).toMatch(/--color-natural-surface-raised:\s*#16211B/i);
    expect(css).toMatch(/--color-natural-text:\s*#C6D2CA/i);
    expect(css).toMatch(/--color-natural-sage:\s*#34D399/i);
    expect(css).toMatch(/--color-natural-border:\s*#22302A/i);
    expect(css).toMatch(/--color-natural-gold:\s*#F0B553/i);
  });

  // Düzeltme turu 1, IMPORTANT bulgu: .dark bloğu 11 token override ediyor ama
  // yukarıdaki test yalnız 6'sını doğruluyordu — kalan 5'i (cream/text-secondary/
  // text-muted/accent/border-subtle) sessizce yanlış veya eksik kalabilirdi.
  it('.dark bloğu kalan 5 token’ı da (cream/text-secondary/text-muted/accent/border-subtle) tanımlar', () => {
    expect(css).toMatch(/--color-natural-cream:\s*#1B2721/i);
    expect(css).toMatch(/--color-natural-text-secondary:\s*#B3C2B8/i);
    expect(css).toMatch(/--color-natural-text-muted:\s*#8AA090/i);
    expect(css).toMatch(/--color-natural-accent:\s*#10B981/i);
    expect(css).toMatch(/--color-natural-border-subtle:\s*#1E2A24/i);
  });

  it('KLON: koyu blok yeni token’ların koyu karşılıklarını tanımlar', () => {
    const dark = css.slice(css.indexOf('.dark {'));
    expect(dark).toMatch(/--color-natural-sage-light:\s*#6EE7B7/i);
    expect(dark).toMatch(/--color-natural-text-strong:\s*#E9F1EB/i);
    // beige raised'ı izler (İlkadım'da --theme-card-bg alias'ıydı).
    // G30 Faz 0 (K1) — raised #16211B'ye geçince beige de birlikte taşındı.
    expect(dark).toMatch(/--color-natural-beige:\s*#16211B/i);
  });

  // G17 — hover/overlay/danger-bg token'ları ve success/class koyu çiftleri
  // kontrast.test.ts'te ORANLA doğrulanır; burada yalnız varlık kaydı.
  it('G17 token eklentileri tanımlı (hover/overlay/danger-bg/danger-solid)', () => {
    expect(css).toMatch(/--color-natural-hover:/);
    expect(css).toMatch(/--color-natural-overlay:/);
    expect(css).toMatch(/--color-semantic-danger-bg:/);
    expect(css).toMatch(/--color-semantic-danger-solid:/);
    const dark = css.slice(css.indexOf('.dark {'));
    expect(dark).toMatch(/--color-natural-hover:/);
    // overlay ve danger-solid tema-bağımsız — .dark bloğunda override
    // EDİLMEZ (on-accent kalıbı).
    expect(dark).not.toMatch(/--color-natural-overlay:/);
    expect(dark).not.toMatch(/--color-semantic-danger-solid:/);
  });

  it('KLON: başlıklar text-strong rengini alır (İlkadım dark-text — "soluk" düzeltmesi)', () => {
    expect(css).toMatch(/h1, h2, h3, h4, h5, h6 \{[^}]*color: var\(--color-natural-text-strong\)/);
  });

  // G101 (kullanıcı talebi 2026-10-02) — düğme/araç çubuğu kenarlığı token'ı iki
  // temada AYRI değer taşır; dilimleme ZORUNLU (aksi hâlde .dark değeri açık
  // dilimle eşleşebilir). Kontrast ORANI: kontrast.test.ts "G101".
  it('G101 — natural-border-strong: açık #748B7D / koyu #68786C (düğme/araç çubuğu kenarlığı)', () => {
    const acik = css.slice(0, css.indexOf('.dark {'));
    expect(acik).toMatch(/--color-natural-border-strong:\s*#748B7D/i);
    const dark = css.slice(css.indexOf('.dark {'));
    expect(dark).toMatch(/--color-natural-border-strong:\s*#68786C/i);
  });
});

describe('Aşama 16 Dalga 0.5 (ek, Görev 8) — sidebar açık tema (REVİZYON G30 Faz 1)', () => {
  // G30 Faz 1 (K1-istisna a, kullanıcı kararı 2026-08-19) — v2'nin parlak
  // marka yeşili (#12A150) sidebar-foreground'la yalnız 3.37:1 veriyordu
  // (AA-ALTI, metin taşıyan nav etiketleri için yetersiz); K1'e istisna
  // verildi: #0F8743 (v2 hue'su ×0.84 kanal ölçeklemesiyle korunarak
  // koyulaştırıldı — G28 Adım 2'nin ×0.42 emsaliyle AYNI yöntem), beyazla
  // 4.60:1 — AA. sidebar-item-active DEĞİŞMEDİ: #586B4D — G28'in "beyaz %20
  // alfa-karışımı" türev kuralı K1 ile TERK EDİLDİ (v2 bağımsız bir zeytin
  // tonu tanımlar, türev kanıtı artık kontrast.test.ts'te değer-çapasına
  // dönüştü).
  // REVİZYON G30 Faz 2 (§3) — "alt yüzeyler TOKEN DEĞİL, foreground-opacity
  // ile yazılır" ilkesi HOVER için bilinçli terk edildi: `sidebar-hover`
  // YENİ bir token (açık #0E7A3C = #0F8743 ×0.90 kanal ölçeklemesi, koyu
  // #16211B = v2 --sbhov birebir) — gerekçe app.css'in KENDİ yorumunda
  // (--color-sidebar-hover tanımının üstünde). Bu, aynı dosyadaki
  // "SİLİNEN 4 token" (sidebar-muted/sidebar-item/sidebar-item-hover/
  // sidebar-hairline) bekçisiyle ÇELİŞMEZ — o dörtlü G28'in "opaklık
  // KULLAN, token AÇMA" kararının SİLİNEN düz-renk YÜZEY token'larıydı;
  // `sidebar-hover` adı `sidebar-item-hover`'dan (yasak dörtlünün biri)
  // BİLEREK FARKLI seçildi (item-bazlı DEĞİL, tüm hover durumları için TEK
  // paylaşılan zemin) — o testin regex'i (`--color-sidebar-item-hover:`)
  // `--color-sidebar-hover:`i yakalamaz, ikisi karışmaz.
  const acikDeger: Record<string, string> = {
    sidebar: '#0F8743',
    'sidebar-foreground': '#FFFFFF',
    'sidebar-item-active': '#586B4D',
    'sidebar-hover': '#0E7A3C',
  };
  const koyuDeger: Record<string, string> = {
    sidebar: '#020617',
    'sidebar-foreground': '#E9F1EB',
    'sidebar-item-active': '#033130',
    'sidebar-hover': '#16211B',
  };

  it.each(Object.entries(acikDeger))('@theme --color-%s açık değeri tanımlı', (name, hex) => {
    const acik = css.slice(0, css.indexOf('.dark {'));
    const re = new RegExp(`--color-${name}:\\s*${hex}`, 'i');
    expect(acik).toMatch(re);
  });

  it.each(Object.entries(koyuDeger))('.dark --color-%s koyu değeri tanımlı', (name, hex) => {
    const dark = css.slice(css.indexOf('.dark {'));
    const re = new RegExp(`--color-${name}:\\s*${hex}`, 'i');
    expect(dark).toMatch(re);
  });

  it('SİLİNEN 4 token (sidebar-muted/sidebar-item/sidebar-item-hover/sidebar-hairline) app.css’te ARTIK GEÇMEZ', () => {
    expect(css).not.toMatch(/--color-sidebar-muted:/);
    expect(css).not.toMatch(/--color-sidebar-item:/);
    expect(css).not.toMatch(/--color-sidebar-item-hover:/);
    expect(css).not.toMatch(/--color-sidebar-hairline:/);
  });

  it('--spacing-badge: 18px tanımlı (rozet ölçüsü — ARBITRARY_PX yerine token)', () => {
    expect(css).toMatch(/--spacing-badge:\s*18px/);
  });
});

describe('Aşama 16 Dalga 2 Görev 9 (düzeltme turu 1) — galeri lightbox token\'ı', () => {
  it('--spacing-lightbox: 65vh tanımlı (lightbox medya yüksekliği — max-h-[65vh] yerine token)', () => {
    expect(css).toMatch(/--spacing-lightbox:\s*65vh/);
  });
});

// G28 Adım 1 (Opus kapanış turu Ö4) — Tailwind v4 utility'yi KULLANILMADAN
// üretmez; bu test sessiz silinmeye karşı çapa (--spacing-lightbox testinin
// AYNI "varlık" kalıbı).
describe('G28 Adım 1 — tabular-mono utility', () => {
  it('@utility tabular-mono tanımlı ve font-variant-numeric: tabular-nums içeriyor', () => {
    expect(css).toMatch(/@utility tabular-mono\s*\{[^}]*font-variant-numeric:\s*tabular-nums/);
  });
});

// G28 Adım 2 Cephe 1, iş 7 — devir borcu: Adım 1.5'in asıl kazanımı TONDU
// (yeşilimsiden sıcağa), ama kontrast oranı hue-kör olduğu için kontrast.
// test.ts bunu koruyamıyordu. --spacing-lightbox testinin AYNI "varlık"
// kalıbıyla @theme diliminde (yalnız AÇIK blok — .dark cream/hover DEĞİŞMEDİ,
// dilimleme ZORUNLU, aksi hâlde .dark değerleri yanlışlıkla eşleşebilir) hex
// çapası eklendi. Mevcut .dark cream/hover iddiaları ('.dark bloğu kalan 5 token…' ve 'G17 token eklentileri tanımlı …' testleri)
// DEĞİŞTİRİLMEDİ.
// G30 Faz 0 (K1) — G28 Adım 1.5'in sıcak kum tonları (#F7F2E8/#F3EDE0) K1
// ile TERK EDİLDİ; çapa artık TOKENS.css v2 değerlerini kilitler.
describe('G30 Faz 0 — cream/hover ton çapası (açık tema)', () => {
  it('açık: natural-cream #FAF8F5, natural-hover #E8F2EB tanımlı', () => {
    const acik = css.slice(0, css.indexOf('.dark {'));
    expect(acik).toMatch(/--color-natural-cream:\s*#FAF8F5/i);
    expect(acik).toMatch(/--color-natural-hover:\s*#E8F2EB/i);
  });
});

// G30 Faz 0 (K1) — gölge tonu G28'in çam türevi mürekkebinden (rgb(13 38 26))
// K1 gereği v2'nin rgb(22 36 28) mürekkebine GERİ döndü (terk edilen eski
// text-strong #16241C mürekkebiyle BİREBİR AYNI hex — tesadüf değil). Üç
// --shadow-* bildirimini AYRI AYRI eşleştiren + negatif kontrolü virgüllü
// formu da yakalayan EK-3 kalıbı KORUNDU, yalnız YÖN TERSİNE ÇEVRİLDİ.
// Negatif kontrol YALNIZ bildirim satırlarına (--shadow-<ad>: ile başlayan)
// uygulanır — açıklayıcı yorumlardaki tarihsel anmalar İSTİSNA tutulur.
describe('G30 Faz 0 — gölge tonu v2 mürekkebine geri döndü', () => {
  const bildirimSatirlari = css.split('\n').filter((satir) => /--shadow-(card|popover|card-hover):/.test(satir));

  it.each(['card', 'popover', 'card-hover'] as const)(
    '--shadow-%s açık tema bildirimi v2 mürekkebi rgb(22 36 28) içerir',
    (ad) => {
      const acik = css.slice(0, css.indexOf('.dark {'));
      const kalip = new RegExp(`--shadow-${ad}:[^;]*rgb\\(22 36 28`);
      expect(acik).toMatch(kalip);
    },
  );

  it('gölge BİLDİRİM satırlarının hiçbiri eski çam türevi mürekkebi rgb(13, 38, 26)’yı (boşluklu VEYA virgüllü) içermez', () => {
    const eskiMurekkep = /rgb\(13,?\s*38,?\s*26/;
    for (const satir of bildirimSatirlari) {
      expect(satir).not.toMatch(eskiMurekkep);
    }
  });

  it('koyu gölgeler saf siyah rgb(0 0 0) olarak KORUNDU', () => {
    const dark = css.slice(css.indexOf('.dark {'));
    expect(dark).toContain('rgb(0 0 0');
  });
});

// G30 Faz 1 — theme-init.js/index.html senkron kapısı (K1-istisna a devri).
// G28'de --color-sidebar çama geçerken bu iki dosyanın elle güncellenmesi
// UNUTULMUŞTU (Faz 0 kapsam dışı bulgusu — o defa v2'nin değeri tesadüfen
// eski hex'le örtüştüğü için kaçak fark edilmedi). Artık üçü de KOD
// SEVİYESİNDE aynı açık sidebar hex'ini taşıdığı doğrulanmadan yeşil olamaz.
describe('G30 Faz 1 — theme-init.js/index.html açık sidebar hex senkronu', () => {
  const themeInitKaynaklari = Object.values(THEME_INIT_SOURCE);
  const indexHtmlKaynaklari = Object.values(INDEX_HTML_SOURCE);

  it('theme-init.js ve index.html kaynakları gerçekten bulunuyor', () => {
    expect(themeInitKaynaklari.length).toBe(1);
    expect(indexHtmlKaynaklari.length).toBe(1);
  });

  it('app.css açık --color-sidebar, theme-init.js ve index.html theme-color ile AYNI hex', () => {
    const acikCss = css.slice(0, css.indexOf('.dark {'));
    const cssMatch = /--color-sidebar:\s*(#[0-9a-fA-F]{6})/.exec(acikCss);
    expect(cssMatch, 'app.css içinde açık --color-sidebar bulunamadı').toBeTruthy();
    const cssHex = cssMatch![1].toLowerCase();

    const themeInit = themeInitKaynaklari[0] ?? '';
    const themeInitMatch = /koyu\s*\?\s*'#020617'\s*:\s*'(#[0-9a-fA-F]{6})'/.exec(themeInit);
    expect(themeInitMatch, 'theme-init.js içinde açık theme-color hex bulunamadı').toBeTruthy();
    expect(themeInitMatch![1].toLowerCase()).toBe(cssHex);

    const indexHtml = indexHtmlKaynaklari[0] ?? '';
    const indexHtmlMatch = /<meta name="theme-color" content="(#[0-9a-fA-F]{6})"/.exec(indexHtml);
    expect(indexHtmlMatch, 'index.html içinde theme-color meta bulunamadı').toBeTruthy();
    expect(indexHtmlMatch![1].toLowerCase()).toBe(cssHex);
  });

  it('K1-istisna (a) sabitlendi: üçü de #0f8743', () => {
    const acikCss = css.slice(0, css.indexOf('.dark {'));
    expect(acikCss).toMatch(/--color-sidebar:\s*#0F8743/i);
    expect(themeInitKaynaklari[0]).toContain("'#0F8743'");
    expect(indexHtmlKaynaklari[0]).toContain('content="#0F8743"');
  });
});

// G113 §3.2 (K-G113-1 C + K-G113-2 AA zorunlu, kullanıcı kararı 2026-10-19) — dört AÇIK değer AA'ya
// koyulaştırıldı; koyu değerler DEĞİŞMEDİ. Dilimleme ZORUNLU (aksi hâlde koyu
// değerler açık dilimle eşleşebilir). ORAN kapısı: kontrast.test.ts
// "G113 §3.2"; bu describe değerlerin KAYMAMASINI ve yeni ölçü token'larının
// varlığını kilitler.
describe('G113 §3.2 — açık token değerleri ve yeni ölçü token’ları', () => {
  const acik = css.slice(0, css.indexOf('.dark {'));
  const koyu = css.slice(css.indexOf('.dark {'));

  it('açık: natural-sage #0F8743, semantic-danger ve -solid #C62828, class-2 #92400E', () => {
    expect(acik).toContain('--color-natural-sage: #0F8743');
    expect(acik).toContain('--color-semantic-danger: #C62828');
    expect(acik).toContain('--color-semantic-danger-solid: #C62828');
    expect(acik).toContain('--color-class-2: #92400E');
  });

  it('açık: eski değerlere kayma yok (sage, danger, danger-solid, class-2)', () => {
    expect(acik).not.toMatch(/--color-natural-sage:\s*#12A150/i);
    expect(acik).not.toMatch(/--color-semantic-danger:\s*#D32F2F/i);
    expect(acik).not.toMatch(/--color-semantic-danger-solid:\s*#D32F2F/i);
    expect(acik).not.toMatch(/--color-class-2:\s*#B45309/i);
  });

  it('koyu: natural-sage #34D399, semantic-danger #EF9A9A, class-2 #FCA95C AYNEN', () => {
    expect(koyu).toContain('--color-natural-sage: #34D399');
    expect(koyu).toContain('--color-semantic-danger: #EF9A9A');
    expect(koyu).toContain('--color-class-2: #FCA95C');
  });

  it('yeni ölçü token’ları: --spacing-icerik 1320px, --spacing-satir 44px, --spacing-diyalog-azami', () => {
    expect(css).toMatch(/--spacing-icerik:\s*1320px/);
    expect(css).toMatch(/--spacing-satir:\s*44px/);
    expect(css).toMatch(/--spacing-diyalog-azami:\s*calc\(100dvh - 2rem\)/);
  });

  it('K-G113-10 — --text-dokunmatik 16px ve satır yüksekliği 1.5', () => {
    expect(css).toMatch(/--text-dokunmatik:\s*16px/);
    expect(css).toMatch(/--text-dokunmatik--line-height:\s*1\.5/);
  });

  // D28 (§12 S14) — design-guard zorlu renk kipini ölçemez; bloğun varlığı ve
  // dört seçici statik kilitlenir. Blok katmansızdır ve koyu bloktan SONRA gelir
  // (katmansız CSS tüm katmanları yener).
  it('D28 — forced-colors bloğu koyu bloktan SONRA gelir; dört seçici + rozet kenarlığı taşır', () => {
    const baslangic = css.indexOf('@media (forced-colors: active)');
    expect(baslangic).toBeGreaterThan(-1);
    expect(baslangic).toBeGreaterThan(css.indexOf('.dark {'));
    const blok = css.slice(baslangic);
    for (const secici of [
      '[role="tab"][aria-selected="true"]',
      '[role="radio"][data-state="checked"]',
      '[aria-current="page"]',
      '[role="switch"][data-state="checked"]',
    ]) {
      expect(blok).toContain(secici);
    }
    expect(blok).toMatch(/outline:\s*2px solid CanvasText/);
    expect(blok).toMatch(/outline-offset:\s*2px/);
    expect(blok).toMatch(/\.rozet-kenarlik\s*\{[^}]*border:\s*1px solid CanvasText/);
  });

  it('D28 — zorlu renk kipinde sistem renkleri korunur: renk ayarı kapatan bildirim YOK', () => {
    expect(css).not.toContain('forced-color-adjust');
  });
});

// G113 EK7 — yedek yazı tipi: Inter Variable yüklenene dek Arial, Inter'in
// metrikleriyle ölçeklenir; yazı tipi değişiminde satır kayması (CLS) azalır.
// Değerler yaygın yayımlanan Inter → Arial metrikleridir, ölçüm kapısı DEĞİL —
// bu describe yalnız bloğun ve yığındaki yerinin KAYMAMASINI kilitler.
describe('G113 EK7 — yedek yazı tipi', () => {
  it('Inter Yedek: yerel Arial metrik geçersiz kılmalarıyla tanımlı, --font-sans yığınında Inter Variable ardından gelir', () => {
    const baslangic = css.indexOf('@font-face');
    expect(baslangic).toBeGreaterThan(-1);
    // Blok üst düzeydedir: açık token bloğundan ÖNCE gelir, onun içine girmez.
    expect(baslangic).toBeLessThan(css.indexOf('@theme'));
    const blok = css.slice(baslangic, css.indexOf('}', baslangic));
    expect(blok).toContain("font-family: 'Inter Yedek'");
    expect(blok).toContain("src: local('Arial')");
    expect(blok).toContain('size-adjust: 107%');
    expect(blok).toContain('ascent-override: 90%');
    expect(blok).toContain('descent-override: 22%');
    expect(blok).toContain('line-gap-override: 0%');
    expect(css).toContain('--font-sans: "Inter Variable", "Inter Yedek", ui-sans-serif, system-ui, sans-serif;');
  });
});
