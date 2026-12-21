// apps/web/src/routes/dev/showcase/tokens-section.tsx
// Token dökümü — teknik-mimari.md §9.2 / §9.5. Hex DEĞERLERİ burada yalnızca
// METİN olarak listelenir (design-guard ALLOWLIST istisnası — bkz.
// tests/design-guard.test.ts); className içinde HİÇBİR YERDE ham hex
// kullanılmaz — renk kutuları yalnızca token sınıflarıyla (ör. bg-natural-sage)
// çizilir, dinamik bg-[...] YOK.
import { cn } from '../../../lib/cn';

export interface TokenEntry {
  name: string;
  hex: string;
  contrast?: string;
  swatchClassName: string;
}

/* Marka (7) */
export const BRAND_TOKENS: TokenEntry[] = [
  {
    name: 'natural-sage',
    hex: '#0F8743',
    contrast: 'G113 D1 — beyaz 4.60 · nane 4.35 (nane üstünde metin natural-accent)',
    swatchClassName: 'bg-natural-sage',
  },
  {
    name: 'natural-sage-warm-hover',
    hex: '#687A5D',
    swatchClassName: 'bg-natural-sage-warm-hover',
  },
  { name: 'natural-sage-deep', hex: '#4A5A3F', swatchClassName: 'bg-natural-sage-deep' },
  {
    name: 'natural-sage-light',
    hex: '#46C97D',
    contrast: 'İlkadım açık-yeşil vurgu',
    swatchClassName: 'bg-natural-sage-light',
  },
  {
    name: 'natural-accent',
    hex: '#047857',
    contrast: 'AA (surface 5.18:1 / beyaz 5.48:1) — G42 K-G42-1 koyulaştırması',
    swatchClassName: 'bg-natural-accent',
  },
  {
    name: 'natural-cream',
    hex: '#FAF8F5',
    contrast: 'G30 Faz 0 (K1, prototip bire-bir) — eski #F7F2E8\'den v2 süt-beyaza; surface ile 1.00',
    swatchClassName: 'bg-natural-cream',
  },
  {
    name: 'natural-gold',
    hex: '#DF9A28',
    contrast:
      'İlkadım imza rengi — uyarı/vurgu değil, marka altı. G30 Faz 0 (K1): v2 değeri, text-strong ile 6.75:1 (arayüz eşiği, METİN DEĞİL)',
    swatchClassName: 'bg-natural-gold',
  },
];

/* Yüzey / metin (13) — hover + overlay G17 T11/T19 eklentileri; natural-on-accent
   G28 kapanış turu Ö3/Ö6'da kataloğa eklendi; natural-border-strong G101'de eklendi */
export const SURFACE_TEXT_TOKENS: TokenEntry[] = [
  {
    name: 'natural-surface',
    hex: '#F4FAF6',
    contrast: 'G30 Faz 0 (K1) — v2 nane yeşili (eski G28 süt #FBF9F4\'ten); text-strong 15.23:1',
    swatchClassName: 'bg-natural-surface',
  },
  { name: 'natural-surface-raised', hex: '#FFFFFF', swatchClassName: 'bg-natural-surface-raised' },
  {
    name: 'natural-hover',
    hex: '#E8F2EB',
    contrast:
      'hover/vurgu zemini (G17 T11) — G30 Faz 0 (K1): TÜRETİLDİ, v2 surface↔border kanal ortalaması (eski #F3EDE0\'dan); surface ile 1.08',
    swatchClassName: 'bg-natural-hover',
  },
  {
    name: 'natural-overlay',
    hex: '#0A0F0C',
    contrast: 'karartma katmanı (G17 T19) — tema-bağımsız, .dark override YOK',
    swatchClassName: 'bg-natural-overlay',
  },
  {
    name: 'natural-on-accent',
    hex: '#FFFFFF',
    contrast:
      'dolu renkli zemin üstü beyaz metin (tehlike düğmesi, yoklama seçimi) — tema-bağımsız, .dark override YOK (Dalga 1 Görev 6). G28 kapanış turu Ö3/Ö6: önceden app.css\'te tanımlıydı ama showcase\'te listelenmiyordu',
    swatchClassName: 'bg-natural-on-accent',
  },
  {
    name: 'natural-beige',
    hex: '#FFFFFF',
    contrast: "MEB rozeti zemini — İlkadım --theme-card-bg alias'ı",
    swatchClassName: 'bg-natural-beige',
  },
  {
    name: 'natural-border',
    hex: '#DCEAE0',
    contrast: 'G30 Faz 0 (K1) — v2 değeri (eski G28 kum #E7DFCF\'ten); beyaz kartta 1.32',
    swatchClassName: 'bg-natural-border',
  },
  {
    name: 'natural-border-subtle',
    hex: '#DCEAE0',
    contrast: 'G30 Faz 0 (K1) — v2\'de border İLE ÖZDEŞ (eski kum-türevi #EFE7DA\'dan); G28\'in ayrı merdiven basamağı bilinçli KAPANDI',
    swatchClassName: 'bg-natural-border-subtle',
  },
  {
    name: 'natural-border-strong',
    hex: '#748B7D',
    contrast:
      'G101 — düğme/araç çubuğu kenarlığı (Button secondary, SelectTrigger strong); natural-text-muted #5D6F64 ×1.25 (ton korunur); beyaz kart 3.66:1 · surface 3.46:1 · hover 3.20:1 (WCAG 1.4.11 ≥ 3:1)',
    swatchClassName: 'bg-natural-border-strong',
  },
  { name: 'natural-text', hex: '#45534B', swatchClassName: 'bg-natural-text' },
  {
    name: 'natural-text-strong',
    hex: '#16241C',
    contrast:
      'Başlıklar (h1-h6) burayı kullanır — G30 Faz 0 (K1): v2 değeri (eski G28 çam #1E5B3F\'den), surface zemininde 15.23:1',
    swatchClassName: 'bg-natural-text-strong',
  },
  { name: 'natural-text-secondary', hex: '#44544A', swatchClassName: 'bg-natural-text-secondary' },
  { name: 'natural-text-muted', hex: '#5D6F64', swatchClassName: 'bg-natural-text-muted' },
];

/* Durum — semantic (14) — danger-bg G17 T22 eklentisi; warning-border G41
   Görev 18 kontrolör eki */
export const SEMANTIC_TOKENS: TokenEntry[] = [
  { name: 'semantic-success', hex: '#1E4620', swatchClassName: 'bg-semantic-success' },
  { name: 'semantic-success-bg', hex: '#E8F5E9', swatchClassName: 'bg-semantic-success-bg' },
  {
    name: 'semantic-danger',
    hex: '#C62828',
    contrast: 'G113 D1 — beyaz 5.62 · danger-bg 4.92 (AA)',
    swatchClassName: 'bg-semantic-danger',
  },
  {
    name: 'semantic-danger-bg',
    hex: '#FDECEA',
    contrast: 'danger ile 4.92:1 — AA (G113 D1; K1 gevşetmesi kalktı)',
    swatchClassName: 'bg-semantic-danger-bg',
  },
  {
    name: 'semantic-danger-solid',
    hex: '#C62828',
    contrast: 'DOLU zemin (danger butonu/nav sayacı) — on-accent ile 5.62:1, iki temada sabit (G17 T27/T28; G113 D1)',
    swatchClassName: 'bg-semantic-danger-solid',
  },
  {
    name: 'semantic-warning',
    hex: '#BF360C',
    contrast: 'G30 Faz 1 (K1-istisna b) — v2 #E65100 (3.46, AA-altı) UYGULANMAZ; G17 T32 değeri KORUNUR — warning-bg 5.11:1 · beyaz 5.60:1 (AA)',
    swatchClassName: 'bg-semantic-warning',
  },
  { name: 'semantic-warning-bg', hex: '#FFF3E0', swatchClassName: 'bg-semantic-warning-bg' },
  {
    name: 'semantic-warning-border',
    hex: '#E64A19',
    contrast: 'G41 Görev 18 (kontrolör eki) — warning-bg ile 3.57:1 / beyaz kartta 3.92:1 (arayüz eşiği ≥3:1)',
    swatchClassName: 'bg-semantic-warning-border',
  },
  { name: 'semantic-info', hex: '#1976D2', swatchClassName: 'bg-semantic-info' },
  { name: 'semantic-info-bg', hex: '#E3F2FD', swatchClassName: 'bg-semantic-info-bg' },
  { name: 'semantic-info-text', hex: '#1565C0', swatchClassName: 'bg-semantic-info-text' },
  { name: 'semantic-info-border', hex: '#90CAF9', swatchClassName: 'bg-semantic-info-border' },
  { name: 'semantic-neutral', hex: '#4B5563', swatchClassName: 'bg-semantic-neutral' },
  { name: 'semantic-neutral-bg', hex: '#F3F4F6', swatchClassName: 'bg-semantic-neutral-bg' },
];

/* Kategori — accent (12; 6 aile × metin/zemin); kimlik/kategori etiketleri,
   DURUM İÇİN DEĞİL. sky/amber — Aşama 16 Dalga 2 Görev 11 (/calendar tip
   etiketleri). accent-blue — G03 Faz 2 Görev 8 (o günkü rol rozeti Y4-9c'de kalktı); G28
   Adım 1 kapanış turu Ö3/Ö6'da kataloğa eklendi (önceden app.css'te
   tanımlıydı ama showcase'te listelenmiyordu). */
export const ACCENT_TOKENS: TokenEntry[] = [
  { name: 'accent-purple', hex: '#7e22ce', swatchClassName: 'bg-accent-purple' },
  { name: 'accent-purple-bg', hex: '#f3e8ff', swatchClassName: 'bg-accent-purple-bg' },
  { name: 'accent-orange', hex: '#c2410c', swatchClassName: 'bg-accent-orange' },
  { name: 'accent-orange-bg', hex: '#ffedd5', swatchClassName: 'bg-accent-orange-bg' },
  { name: 'accent-pink', hex: '#be185d', swatchClassName: 'bg-accent-pink' },
  { name: 'accent-pink-bg', hex: '#fce7f3', swatchClassName: 'bg-accent-pink-bg' },
  { name: 'accent-sky', hex: '#0369a1', swatchClassName: 'bg-accent-sky' },
  { name: 'accent-sky-bg', hex: '#e0f2fe', swatchClassName: 'bg-accent-sky-bg' },
  { name: 'accent-amber', hex: '#b45309', swatchClassName: 'bg-accent-amber' },
  { name: 'accent-amber-bg', hex: '#fef3c7', swatchClassName: 'bg-accent-amber-bg' },
  {
    name: 'accent-blue',
    hex: '#1d4ed8',
    contrast: 'Kategori etiketleri (ör. gelir-gider, hatırlatmalar) — accent-sky İLE AYNI Tailwind 700/100 kalıbı',
    swatchClassName: 'bg-accent-blue',
  },
  { name: 'accent-blue-bg', hex: '#dbeafe', swatchClassName: 'bg-accent-blue-bg' },
];

/* Sınıf — class (6); YALNIZ ClassBadge */
export const CLASS_TOKENS: TokenEntry[] = [
  { name: 'class-1', hex: '#0F766E', contrast: 'beyaz 5.47:1', swatchClassName: 'bg-class-1' },
  { name: 'class-2', hex: '#92400E', contrast: 'beyaz 7.09:1 · %10 zeminde 6.08:1 — G113 D1: G17 T33 değerine dönüldü (AA)', swatchClassName: 'bg-class-2' },
  { name: 'class-3', hex: '#1D4ED8', contrast: 'beyaz 6.70:1', swatchClassName: 'bg-class-3' },
  { name: 'class-4', hex: '#A21CAF', contrast: 'beyaz 6.32:1', swatchClassName: 'bg-class-4' },
  { name: 'class-5', hex: '#BE123C', contrast: 'beyaz 6.29:1', swatchClassName: 'bg-class-5' },
  { name: 'class-6', hex: '#6D28D9', contrast: 'beyaz 7.10:1', swatchClassName: 'bg-class-6' },
];

/* Menü — sidebar (4); teknik-mimari.md §9.7. G30 Faz 1 (K1-istisna a) — açık
 * zemin v2'nin #12A150'si DEĞİL, hue'su ×0.84 kanal ölçeklemesiyle korunarak
 * koyulaştırılan #0F8743 (AA sağlamak için K1'e istisna); koyu temada
 * slate-950 DEĞİŞMEDİ. Alt yüzeyler (pasif/ayraç) TOKEN DEĞİL
 * foreground-opacity (`sidebar-foreground/N`) ile yazılır, showcase'te
 * ayrıca listelenmez (bkz. sidebar.tsx/theme-toggle.tsx); hover G30 Faz 2
 * (§3) ile SOLID bir token oldu (aşağıda). G113 S5: metin taşıyan alt
 * yüzeyler (tema düğmesi, profil kartı, giriş kartı) ARTIK saydam değil —
 * zemin sidebar-item-active (aşağıda); aynı satırda metin rengi + aynı
 * token'ın saydam zemini design-guard'da yasaktır. */
export const SIDEBAR_TOKENS: TokenEntry[] = [
  {
    name: 'sidebar',
    hex: '#0F8743',
    contrast:
      'G30 Faz 1 (K1-istisna a) — v2 #12A150 hue\'su (H146.0/S80) korunarak ×0.84 kanal ölçeklemesiyle koyulaştırıldı; sidebar-foreground ile 4.60:1 (AA — eski v2 değeri 3.37:1 idi)',
    swatchClassName: 'bg-sidebar',
  },
  { name: 'sidebar-foreground', hex: '#FFFFFF', swatchClassName: 'bg-sidebar-foreground' },
  {
    name: 'sidebar-hover',
    hex: '#0E7A3C',
    contrast: 'G30 Faz 2 (§3) — sidebar × 0.90 kanal ölçeklemesi; beyaz etiketle 5.43:1 (AA)',
    swatchClassName: 'bg-sidebar-hover',
  },
  {
    name: 'sidebar-item-active',
    hex: '#586B4D',
    contrast:
      'G30 Faz 0 (K1) — v2 değeri, bağımsız zeytin tonu (G28\'in %20-alfa-karışım TÜREV kuralı terk edildi; eski #4B7C65); beyaz etiketle 5.79:1',
    swatchClassName: 'bg-sidebar-item-active',
  },
];

/* Patika — adım durumu (4), G28 Adım 1. Kompozisyon yönü B "Patika"nın imza
 * öğesi (adım-patikası) için zemin token'ları — bu adımda hiçbir bileşende
 * KULLANILMAZ. path-done/path-next/path-idle mevcut token'larla (sage-light/
 * gold/border) AYNI hex — bilinçli rol takma-adı; path-info tek gerçekten
 * YENİ renk. */
export const PATH_TOKENS: TokenEntry[] = [
  {
    name: 'path-done',
    hex: '#46C97D',
    contrast: 'natural-sage-light İLE AYNI hex (rol takma-adı) — tamamlanan adım',
    swatchClassName: 'bg-path-done',
  },
  {
    name: 'path-next',
    hex: '#DF9A28',
    contrast: 'natural-gold İLE AYNI hex (rol takma-adı) — sıradaki adım. G30 Faz 0 (K1): v2 gold değerini izler',
    swatchClassName: 'bg-path-next',
  },
  {
    name: 'path-info',
    hex: '#5B9BD0',
    contrast: 'ailenin TEK gerçekten yeni rengi — bilgi/veli iletişim yüzeyi',
    swatchClassName: 'bg-path-info',
  },
  {
    name: 'path-idle',
    hex: '#DCEAE0',
    contrast: 'natural-border İLE AYNI hex (rol takma-adı) — pasif adım, AA kapısı YOK (metin değil). G30 Faz 0 (K1): v2 border değerini izler',
    swatchClassName: 'bg-path-idle',
  },
];

/* Yoklama — dolu-blok (4), G28 Adım 1. Kompozisyon yönü C "Avuç"nın
 * dolu-blok durum seçicisi için zemin token'ları — DB enum
 * present|absent|late|excused ile birebir ad (attendance-toggle.tsx'teki `AttendanceStatus`);
 * bu adımda hiçbir bileşende KULLANILMAZ. .dark karşılığı BİLİNÇLİ YOK
 * (natural-on-accent/danger-solid kalıbı — dolu blok + beyaz etiket iki
 * temada da doygun kalmalı). */
export const ATTENDANCE_TOKENS: TokenEntry[] = [
  {
    name: 'attendance-present',
    hex: '#15803D',
    contrast: 'rapor #1B9E4B\'den türetildi (beyazla yalnız 3.48:1 idi) — beyaz etiketle 5.02:1',
    swatchClassName: 'bg-attendance-present',
  },
  {
    name: 'attendance-absent',
    hex: '#C0392B',
    contrast: 'rapor değeriyle AYNEN — beyaz etiketle 5.44:1',
    swatchClassName: 'bg-attendance-absent',
  },
  {
    name: 'attendance-late',
    hex: '#A16207',
    contrast: 'rapor #D98E04\'ten türetildi (beyazla yalnız 2.68:1 idi) — beyaz etiketle 4.92:1',
    swatchClassName: 'bg-attendance-late',
  },
  {
    name: 'attendance-excused',
    hex: '#2E6FBF',
    contrast: 'rapor değeriyle AYNEN — beyaz etiketle 5.07:1',
    swatchClassName: 'bg-attendance-excused',
  },
];

/* v2 yarı-saydam zeminler + hero gradyan (10), G30 Faz 0. TOKENS.css'in
 * --accentbg/--goldbg/--c1bg..--c4bg/--heroGrad1/2 birebir çevirisi;
 * c5bg/c6bg TÜRETİLDİ (v2'de yok). Kutular yarı saydam olduğu için sayfa
 * zeminini gösterir (arkalarında natural-surface-raised var — swatch'ın
 * kendi kenarlığı ayrımı sağlar). Bu adımda hiçbir bileşende KULLANILMAZ
 * (Patika/Yoklama ailelerinin AYNI "yalnız zemin" kalıbı). */
const V2_TRANSPARENT_TOKENS: TokenEntry[] = [
  { name: 'natural-accent-bg', hex: 'rgb(4 120 87 / 0.10)', swatchClassName: 'bg-natural-accent-bg' },
  { name: 'natural-gold-bg', hex: 'rgb(223 154 40 / 0.17)', swatchClassName: 'bg-natural-gold-bg' },
  { name: 'class-1-bg', hex: 'rgb(15 118 110 / 0.11)', swatchClassName: 'bg-class-1-bg' },
  { name: 'class-2-bg', hex: 'rgb(180 83 9 / 0.11)', swatchClassName: 'bg-class-2-bg' },
  { name: 'class-3-bg', hex: 'rgb(29 78 216 / 0.09)', swatchClassName: 'bg-class-3-bg' },
  { name: 'class-4-bg', hex: 'rgb(162 28 175 / 0.09)', swatchClassName: 'bg-class-4-bg' },
  {
    name: 'class-5-bg',
    hex: 'rgb(190 18 60 / 0.11)',
    contrast: 'TÜRETİLDİ — v2\'de yok, sıcak hue → c1/c2\'nin %11\'i',
    swatchClassName: 'bg-class-5-bg',
  },
  {
    name: 'class-6-bg',
    hex: 'rgb(109 40 217 / 0.09)',
    contrast: 'TÜRETİLDİ — v2\'de yok, soğuk hue → c3/c4\'ün %9\'u',
    swatchClassName: 'bg-class-6-bg',
  },
  { name: 'hero-grad-1', hex: 'rgb(18 161 80 / 0.28)', swatchClassName: 'bg-hero-grad-1' },
  { name: 'hero-grad-2', hex: 'rgb(223 154 40 / 0.16)', swatchClassName: 'bg-hero-grad-2' },
];

/* Logo — marka görseli (5); G13 (kullanıcının kendi tasarımı, 2026-08-10
 * dosyaları). Güneş/yapraklar iki temada SABİT; gövde (logo-stem) koyu
 * temada açık tona döner (.dark override — app.css). G28 kapanış turu
 * Ö3/Ö6'da kataloğa eklendi (önceden app.css'te tanımlıydı ama showcase'te
 * hiç listelenmiyordu). */
export const LOGO_TOKENS: TokenEntry[] = [
  { name: 'logo-sun', hex: '#D8992E', swatchClassName: 'bg-logo-sun' },
  { name: 'logo-leaf', hex: '#1EA24E', swatchClassName: 'bg-logo-leaf' },
  { name: 'logo-leaf-light', hex: '#77C495', swatchClassName: 'bg-logo-leaf-light' },
  {
    name: 'logo-stem',
    hex: '#4A5A3F',
    contrast: 'koyu temada #C6D2CA\'ya döner (.dark override, açık tona — G30 Faz 0 K1: eski #C8D3C5\'ten v2 değerine)',
    swatchClassName: 'bg-logo-stem',
  },
  {
    name: 'logo-disc',
    hex: '#0E3D2B',
    contrast: 'koyu sürüm daire zemini (favicon/uygulama simgesi)',
    swatchClassName: 'bg-logo-disc',
  },
];

/* Koyu tema override'ları — `.dark` bloğunun değiştirdiği TAM renk kümesi
 * (natural-* + sidebar-* + G17'de eklenen hover/semantic-success ailesi/
 * danger-bg/class-1..6; gölge token override'ları renk olmadığından burada
 * listelenmez). Geri kalan token'lar iki temada ortak.
 * Swatch className'leri AYNI token sınıflarını kullanır (ör. bg-natural-
 * surface) — sayfanın üstündeki ThemeToggle ile koyu temaya geçilince
 * bu kutular da burada yazılı hex'e döner (canlı doğrulama). Kontrast
 * sütunu hesaplanan WCAG kanıtıdır (G17 değerleri: docs/audit/16 sonrası
 * G17 faz raporu). */
export const DARK_OVERRIDE_TOKENS: TokenEntry[] = [
  { name: 'natural-surface', hex: '#0E1512', swatchClassName: 'bg-natural-surface' },
  {
    name: 'natural-surface-raised',
    hex: '#16211B',
    contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #1D2822\'den); surface ile 1.12:1',
    swatchClassName: 'bg-natural-surface-raised',
  },
  { name: 'natural-cream', hex: '#1B2721', contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #2A362E\'den)', swatchClassName: 'bg-natural-cream' },
  {
    name: 'natural-hover',
    hex: '#1F2C26',
    contrast: 'hover/vurgu zemini (G17 T10/T11) — G30 Faz 0 (K1): TÜRETİLDİ, v2 cream↔border kanal ortalaması (eski #33413A\'dan); raised ile 1.14:1',
    swatchClassName: 'bg-natural-hover',
  },
  {
    name: 'natural-text',
    hex: '#C6D2CA',
    contrast: 'surface 11.87:1 · surface-raised 10.63:1 (AA)',
    swatchClassName: 'bg-natural-text',
  },
  { name: 'natural-text-secondary', hex: '#B3C2B8', swatchClassName: 'bg-natural-text-secondary' },
  {
    name: 'natural-text-muted',
    hex: '#8AA090',
    contrast: 'surface 6.62:1 (AA)',
    swatchClassName: 'bg-natural-text-muted',
  },
  {
    name: 'natural-border',
    hex: '#22302A',
    contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #5E7467\'den); surface-raised ile YALNIZ 1.20:1 — AA-ALTI (G17 T12\'nin 3.02:1/3:1 arayüz eşiği BİLİNÇLİ geri alındı)',
    swatchClassName: 'bg-natural-border',
  },
  { name: 'natural-border-subtle', hex: '#1E2A24', contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #44554B\'den)', swatchClassName: 'bg-natural-border-subtle' },
  {
    name: 'natural-border-strong',
    hex: '#68786C',
    contrast:
      'G101 — koyu natural-text-muted #8AA090 ×0.75; surface-raised 3.54:1 · surface 3.96:1 · hover 3.11:1 · cream 3.31:1 (WCAG 1.4.11 ≥ 3:1)',
    swatchClassName: 'bg-natural-border-strong',
  },
  {
    name: 'semantic-success',
    hex: '#81C995',
    contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #4ADE80\'den); surface-raised 8.46:1 · success-bg (yarı saydam) 7.24:1 (AA)',
    swatchClassName: 'bg-semantic-success',
  },
  {
    name: 'semantic-success-bg',
    hex: 'rgb(30 70 32 / 0.40)',
    contrast: 'G30 Faz 0 (K1) — v2\'de yarı saydam (eski düz #052E16\'dan); kart zemini üstünde ölçülür',
    swatchClassName: 'bg-semantic-success-bg',
  },
  {
    name: 'semantic-danger',
    hex: '#EF9A9A',
    contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #F87171\'den); kart 7.70:1 · rozet /10 kompoziti 6.45:1 (AA)',
    swatchClassName: 'bg-semantic-danger',
  },
  {
    name: 'semantic-danger-bg',
    hex: 'rgb(211 47 47 / 0.16)',
    contrast: 'G30 Faz 0 (K1) — v2\'de yarı saydam (eski düz #2C0A0A\'dan); danger ile (kart zemini üstünde) 6.95:1 (AA)',
    swatchClassName: 'bg-semantic-danger-bg',
  },
  {
    name: 'semantic-warning',
    hex: '#FFB74D',
    contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #FB923C\'den); kart 9.57:1 · warning-bg (yarı saydam) 8.13:1 (AA)',
    swatchClassName: 'bg-semantic-warning',
  },
  {
    name: 'semantic-warning-bg',
    hex: 'rgb(230 81 0 / 0.16)',
    contrast: 'G30 Faz 0 (K1) — v2\'de yarı saydam (eski düz #451A03\'ten)',
    swatchClassName: 'bg-semantic-warning-bg',
  },
  {
    name: 'semantic-warning-border',
    hex: '#F4511E',
    contrast: 'G41 Görev 18 — Deep Orange 600, surface-raised ile 4.77:1 (AA) · warning-bg (yarı saydam) ile 4.05:1',
    swatchClassName: 'bg-semantic-warning-border',
  },
  {
    name: 'semantic-info',
    hex: '#64B5F6',
    contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #60A5FA\'dan); kart 7.48:1 (AA)',
    swatchClassName: 'bg-semantic-info',
  },
  {
    name: 'semantic-info-bg',
    hex: 'rgb(25 118 210 / 0.16)',
    contrast: 'G30 Faz 0 (K1) — v2\'de yarı saydam (eski düz #172554\'ten); info-text ile (kart zemini üstünde) 7.77:1 (AA)',
    swatchClassName: 'bg-semantic-info-bg',
  },
  {
    name: 'semantic-info-text',
    hex: '#93C5FD',
    contrast: 'info-bg (yarı saydam) 7.77:1 (AA — G17 T35)',
    swatchClassName: 'bg-semantic-info-text',
  },
  { name: 'semantic-info-border', hex: '#1D4ED8', swatchClassName: 'bg-semantic-info-border' },
  {
    name: 'semantic-neutral',
    hex: '#D1D5DB',
    contrast: 'neutral-bg 9.96:1 (AA — G17 T35)',
    swatchClassName: 'bg-semantic-neutral',
  },
  { name: 'semantic-neutral-bg', hex: '#1F2937', swatchClassName: 'bg-semantic-neutral-bg' },
  { name: 'class-1', hex: '#2DD4BF', contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #5EEAD4\'ten); %10 kompozit 7.29:1', swatchClassName: 'bg-class-1' },
  { name: 'class-2', hex: '#FCA95C', contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #FCD34D\'den); %10 kompozit 7.12:1', swatchClassName: 'bg-class-2' },
  { name: 'class-3', hex: '#93C5FD', contrast: '%10 kompozit 7.48:1', swatchClassName: 'bg-class-3' },
  { name: 'class-4', hex: '#E879F9', contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #F0ABFC\'den); %10 kompozit 5.77:1', swatchClassName: 'bg-class-4' },
  { name: 'class-5', hex: '#FDA4AF', contrast: '%10 kompozit 7.23:1', swatchClassName: 'bg-class-5' },
  { name: 'class-6', hex: '#C4B5FD', contrast: '%10 kompozit 7.31:1', swatchClassName: 'bg-class-6' },
  {
    name: 'natural-sage',
    hex: '#34D399',
    contrast: 'surface 9.63:1 (AA)',
    swatchClassName: 'bg-natural-sage',
  },
  { name: 'natural-accent', hex: '#10B981', swatchClassName: 'bg-natural-accent' },
  { name: 'natural-gold', hex: '#F0B553', swatchClassName: 'bg-natural-gold' },
  {
    name: 'natural-sage-light',
    hex: '#6EE7B7',
    swatchClassName: 'bg-natural-sage-light',
  },
  {
    name: 'natural-text-strong',
    hex: '#E9F1EB',
    contrast: 'surface 16.08:1 (AA) — başlıklar (h1-h6)',
    swatchClassName: 'bg-natural-text-strong',
  },
  {
    name: 'natural-beige',
    hex: '#16211B',
    contrast: "MEB rozeti zemini — İlkadım --theme-card-bg alias'ı (raised'ı izler — G30 Faz 0 K1: eski #1D2822'den)",
    swatchClassName: 'bg-natural-beige',
  },
  { name: 'sidebar', hex: '#020617', swatchClassName: 'bg-sidebar' },
  {
    name: 'sidebar-foreground',
    hex: '#E9F1EB',
    contrast: 'sidebar 17.53:1 (AA)',
    swatchClassName: 'bg-sidebar-foreground',
  },
  {
    name: 'sidebar-hover',
    hex: '#16211B',
    contrast: 'G30 Faz 2 (§3) — TOKENS.css `.t-koyu --sbhov` ile BİREBİR; sidebar ile ayrımı 1.22 (kayıt amaçlı, AA kapısı yok)',
    swatchClassName: 'bg-sidebar-hover',
  },
  {
    name: 'logo-stem',
    hex: '#C6D2CA',
    contrast: 'G30 Faz 0 (K1) — v2 değeri (eski #C8D3C5\'ten); açık temanın #4A5A3F gövdesi koyu temada açık tona döner',
    swatchClassName: 'bg-logo-stem',
  },
  {
    name: 'sidebar-item-active',
    hex: '#033130',
    contrast: 'canlı emerald-600/30 ⊕ slate-950 kompoziti (app.css yorumu)',
    swatchClassName: 'bg-sidebar-item-active',
  },
  {
    name: 'accent-purple',
    hex: '#d8b4fe',
    contrast: 'v1.1 G12 — koyu çift, metin Tailwind-300 / zemin Tailwind-950 (AA — kontrast.test.ts)',
    swatchClassName: 'bg-accent-purple',
  },
  { name: 'accent-purple-bg', hex: '#3b0764', swatchClassName: 'bg-accent-purple-bg' },
  { name: 'accent-orange', hex: '#fdba74', swatchClassName: 'bg-accent-orange' },
  { name: 'accent-orange-bg', hex: '#431407', swatchClassName: 'bg-accent-orange-bg' },
  { name: 'accent-pink', hex: '#f9a8d4', swatchClassName: 'bg-accent-pink' },
  { name: 'accent-pink-bg', hex: '#500724', swatchClassName: 'bg-accent-pink-bg' },
  { name: 'accent-sky', hex: '#7dd3fc', swatchClassName: 'bg-accent-sky' },
  { name: 'accent-sky-bg', hex: '#082f49', swatchClassName: 'bg-accent-sky-bg' },
  { name: 'accent-amber', hex: '#fcd34d', swatchClassName: 'bg-accent-amber' },
  { name: 'accent-amber-bg', hex: '#451a03', swatchClassName: 'bg-accent-amber-bg' },
  { name: 'accent-blue', hex: '#93c5fd', swatchClassName: 'bg-accent-blue' },
  { name: 'accent-blue-bg', hex: '#172554', swatchClassName: 'bg-accent-blue-bg' },
  {
    name: 'path-done',
    hex: '#6EE7B7',
    contrast: 'sage-light koyu kardeşiyle hizalı — kartta 10.87:1 (AA)',
    swatchClassName: 'bg-path-done',
  },
  {
    name: 'path-next',
    hex: '#F0B553',
    contrast: 'gold koyu kardeşiyle hizalı — kartta 9.03:1 (AA)',
    swatchClassName: 'bg-path-next',
  },
  {
    name: 'path-info',
    hex: '#8FC1E6',
    contrast: 'kartta 8.63:1 (AA)',
    swatchClassName: 'bg-path-info',
  },
  {
    name: 'path-idle',
    hex: '#22302A',
    contrast: 'PASİF RAY, metin değil — natural-border İLE AYNI hex (rol takma-adı); kartta 1.20:1 (AA kapısı yok — G30 Faz 0 K1: eski #524B40\'tan)',
    swatchClassName: 'bg-path-idle',
  },
  // G30 Faz 0 (K1) — v2 yarı-saydam zeminler + hero gradyan (10, koyu).
  // Açık tablonun AYNI "hiçbir bileşende KULLANILMAZ" kalıbı.
  { name: 'natural-accent-bg', hex: 'rgb(16 185 129 / 0.14)', swatchClassName: 'bg-natural-accent-bg' },
  { name: 'natural-gold-bg', hex: 'rgb(240 181 83 / 0.19)', swatchClassName: 'bg-natural-gold-bg' },
  { name: 'class-1-bg', hex: 'rgb(45 212 191 / 0.14)', swatchClassName: 'bg-class-1-bg' },
  { name: 'class-2-bg', hex: 'rgb(252 169 92 / 0.14)', swatchClassName: 'bg-class-2-bg' },
  {
    name: 'class-3-bg',
    hex: 'rgb(93 140 255 / 0.15)',
    contrast: 'v2 AYNEN — metin class-3 (#93C5FD) ile kanalları uyuşmuyor, BİLİNÇLİ bire-bir',
    swatchClassName: 'bg-class-3-bg',
  },
  { name: 'class-4-bg', hex: 'rgb(232 121 249 / 0.14)', swatchClassName: 'bg-class-4-bg' },
  {
    name: 'class-5-bg',
    hex: 'rgb(253 164 175 / 0.14)',
    contrast: 'TÜRETİLDİ — v2\'de yok',
    swatchClassName: 'bg-class-5-bg',
  },
  {
    name: 'class-6-bg',
    hex: 'rgb(196 181 253 / 0.14)',
    contrast: 'TÜRETİLDİ — v2\'de yok',
    swatchClassName: 'bg-class-6-bg',
  },
  { name: 'hero-grad-1', hex: 'rgb(52 211 153 / 0.34)', swatchClassName: 'bg-hero-grad-1' },
  { name: 'hero-grad-2', hex: 'rgb(240 181 83 / 0.24)', swatchClassName: 'bg-hero-grad-2' },
];

function TokenTable({ title, tokens }: { title: string; tokens: TokenEntry[] }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <table className="mt-3 w-full border-collapse text-body">
        <thead>
          <tr className="border-b border-natural-border-subtle text-left text-natural-text-muted">
            <th className="py-2 pr-3 font-semibold" scope="col">
              Renk
            </th>
            <th className="py-2 pr-3 font-semibold" scope="col">
              Ad
            </th>
            <th className="py-2 pr-3 font-semibold" scope="col">
              Hex
            </th>
            <th className="py-2 font-semibold" scope="col">
              Ölçülen kontrast
            </th>
          </tr>
        </thead>
        <tbody>
          {tokens.map((token) => (
            <tr key={token.name} className="border-b border-natural-border-subtle last:border-0">
              <td className="py-2 pr-3">
                <span
                  aria-hidden
                  className={cn(
                    'block h-8 w-8 rounded-md border border-natural-border-subtle',
                    token.swatchClassName,
                  )}
                />
              </td>
              <td className="py-2 pr-3 font-semibold text-natural-text">{token.name}</td>
              <td className="py-2 pr-3 text-natural-text-secondary">{token.hex}</td>
              <td className="py-2 text-natural-text-secondary">{token.contrast ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const TYPE_SCALE = [
  { token: 'text-caption', className: 'text-caption' },
  { token: 'text-body', className: 'text-body' },
  { token: 'text-subtitle', className: 'text-subtitle' },
  { token: 'text-title', className: 'text-title' },
  { token: 'text-display', className: 'text-display' },
] as const;

const SAMPLE_SENTENCE = 'Hızlı kahverengi tilki tembel köpeğin üzerinden atlar.';

function TypographyScale() {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">Tipografi ölçeği</h3>
      <ul className="mt-3 space-y-4">
        {TYPE_SCALE.map((scale) => (
          <li
            key={scale.token}
            className="rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4"
          >
            <p className="text-caption text-natural-text-muted">{scale.token}</p>
            <p className={cn('text-natural-text', scale.className)}>{SAMPLE_SENTENCE}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

const RADIUS_TOKENS = [
  { name: 'radius-md', className: 'rounded-md', note: '6px' },
  { name: 'radius-lg', className: 'rounded-lg', note: '8px — §9.1 varsayılan' },
  { name: 'radius-xl', className: 'rounded-xl', note: '12px' },
  { name: 'radius-2xl', className: 'rounded-2xl', note: '16px — yastık kart (Dalga 0 G1)' },
  { name: 'radius-3xl', className: 'rounded-3xl', note: '24px — yastık kart tavanı (Dalga 0 G1)' },
] as const;

function RadiusScale() {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">Köşe (radius)</h3>
      <ul className="mt-3 flex flex-wrap gap-6">
        {RADIUS_TOKENS.map((radius) => (
          <li key={radius.name} className="flex flex-col items-center gap-2">
            <span
              aria-hidden
              className={cn(
                'h-16 w-16 border border-natural-border bg-natural-cream',
                radius.className,
              )}
            />
            <span className="text-caption text-natural-text-secondary">
              {radius.name} · {radius.note}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ShadowScale() {
  return (
    <div>
      <h3 className="text-body font-semibold text-natural-text">Gölge</h3>
      <p className="mt-1 text-caption text-natural-text-muted">
        §9.1: gölge az, ayrım çoğunlukla çizgiyle sağlanır.
      </p>
      <ul className="mt-3 flex flex-wrap gap-8">
        <li className="flex flex-col items-center gap-3">
          <span aria-hidden className="h-16 w-16 rounded-lg bg-natural-surface-raised shadow-card" />
          <span className="text-caption text-natural-text-secondary">shadow-card</span>
        </li>
        <li className="flex flex-col items-center gap-3">
          <span
            aria-hidden
            className="h-16 w-16 rounded-lg bg-natural-surface-raised shadow-popover"
          />
          <span className="text-caption text-natural-text-secondary">shadow-popover</span>
        </li>
        <li className="flex flex-col items-center gap-3">
          <span
            aria-hidden
            className="h-16 w-16 rounded-lg bg-natural-surface-raised shadow-card-hover"
          />
          <span className="text-caption text-natural-text-secondary">
            shadow-card-hover · fare ile bekletince `hover-lift` bunu üretir
          </span>
        </li>
      </ul>
    </div>
  );
}

export default function TokensSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        app.css <code>@theme</code>'de tanımlı 79 renk token'ı (G28 Adım 1'de +8: Patika +
        Yoklama aileleri; kapanış turunda katalog +8: accent-blue(-bg) + natural-on-accent +
        5 logo-*; G30 Faz 0'da +10: v2 yarı-saydam zeminler + hero gradyan — PROTOTİP
        BİRE-BİR, docs/plans/30-tema-v2.md K1; G101'de +1: natural-border-strong düğme/araç
        çubuğu kenarlığı), 5 tipografi ölçeği, radius ve gölge
        değerleri (teknik-mimari.md §9.2). Primary buton kontrast istisnası showcase'in
        Button bölümünde ayrıca belgelenir.
      </p>
      <div className="mt-6">
        <TokenTable title="Marka (7)" tokens={BRAND_TOKENS} />
        <TokenTable title="Yüzey / metin (13)" tokens={SURFACE_TEXT_TOKENS} />
        <TokenTable title="Durum — semantic (14)" tokens={SEMANTIC_TOKENS} />
        <TokenTable title="Kategori — accent (12)" tokens={ACCENT_TOKENS} />
        <TokenTable title="Sınıf — class (6)" tokens={CLASS_TOKENS} />
        <TokenTable title="Menü — sidebar, açık tema (4)" tokens={SIDEBAR_TOKENS} />
        <TokenTable title="Logo — marka görseli (5)" tokens={LOGO_TOKENS} />
        <p className="mb-3 text-caption text-natural-text-muted">
          G28 Adım 1 (YENİ) — Patika ve Yoklama aileleri bu adımda yalnız zemin olarak eklendi,
          hiçbir bileşende KULLANILMAZ (Adım 2+ işi). Patika'nın döşenmesi natural-sage-light/
          natural-gold/natural-border ile AYNI hex (rol takma-adı); Yoklama'nın ad tabanı DB
          enum'unu (present/absent/late/excused) birebir izler.
        </p>
        <TokenTable title="Patika — adım durumu (4)" tokens={PATH_TOKENS} />
        <TokenTable title="Yoklama — dolu-blok (4)" tokens={ATTENDANCE_TOKENS} />
        <p className="mb-3 text-caption text-natural-text-muted">
          G30 Faz 0 (YENİ) — v2 yarı-saydam zeminler + hero gradyan bu adımda yalnız zemin
          olarak eklendi, hiçbir bileşende KULLANILMAZ (Faz 1+ işi — Patika/Yoklama
          ailelerinin AYNI kalıbı). Kutular yarı saydam olduğu için altlarındaki sayfa
          zeminini gösterir; c5-bg/c6-bg TÜRETİLDİ (v2'de karşılığı yok).
        </p>
        <TokenTable title="v2 yarı-saydam zeminler + hero gradyan (10)" tokens={V2_TRANSPARENT_TOKENS} />
        <p className="mb-3 text-caption text-natural-text-muted">
          Aşağıdaki 66 token, yukarıdaki 79'un <code>.dark</code> bloğunda değişen alt kümesi
          (temel: docs/arsiv/design-handoff-tema-v2/TOKENS.css v2 paleti — G30 Faz 0, K1, PROTOTİP
          BİRE-BİR; yüzey/ayraç/success/warning/info/danger/class çiftleri v2 değerlerine
          nokta-güncellendi — bazı G17 kazanımları BİLİNÇLİ geri alındı, docs/audit/
          30-tema-v2.md AA-altı listesi). Yoklama ailesinin koyu karşılığı BİLİNÇLİ YOK (dolu
          blok + beyaz etiket iki temada da doygun kalmalı) — bu yüzden burada listelenmez.
          Sayfa başındaki tema düğmesiyle koyu temaya geçip bu satırların rengini gerçek zamanlı
          doğrulayın. Kontrast sütunu hesaplanan WCAG kanıtıdır (metin ≥4.5:1, arayüz sınırı ≥3:1).
        </p>
        <TokenTable title="Koyu tema override'ları (66)" tokens={DARK_OVERRIDE_TOKENS} />
        <TypographyScale />
        <RadiusScale />
        <ShadowScale />
      </div>
    </div>
  );
}
