# Aşama 4 — Tasarım Sistemi Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** teknik-mimari.md §9'un tamamı — token'lar (AA ölçümlü), 5 grup ~29 komponent (Radix + cva + forwardRef), `/dev/showcase`, design-guard testi, AppShell/Sidebar/Topbar/PageContainer (§10.1) — §9.6 kontrol listesi kapanana dek.

**Architecture:** Görsel dil V3'ten taşınır (hex kaynağı: eski `src/index.css` `:root` bloğu — değerler bu plana AYNEN kopyalandı, eski dosyaya DOKUNULMAZ). Komponentler `apps/web/src/components/ui/` altında tek dosya, Radix primitive + cva varyant + `forwardRef` + `cn()`. Showcase her komponent göreviyle BİRLİKTE büyür (ayrı "sonra yazarız" yok). Guard 1. günden `src/**` genelinde.

**Tech Stack:** React 19 + Vite + Tailwind v4 (@theme) + Radix UI + cva + RHF/zod + TanStack Table + react-day-picker/date-fns + sonner + lucide-react + vitest/RTL.

## Global Constraints

- **Kaynak spec:** `teknik-mimari.md` §9 + §10.1 — çelişkide spec kazanır. Karar kaydı: `docs/superpowers/specs/2026-07-27-saas-pivot-design.md`.
- **ESKİ UYGULAMAYA DOKUNMA:** kök `src/`, `server.ts`, kök `package.json`, kök config'ler DEĞİŞTİRİLMEZ. Tüm iş `apps/web/` (+ gerektiğinde `packages/shared/`, `teknik-mimari.md` senkronu) içinde.
- **Push politikası:** aşama içinde YALNIZ yerel commit; push/PR yalnız kapanış görevinde (kontrolör). Dal: **`feat/asama-4`** (Görev 1'de `dev`=ab37ddd'den açılır).
- **Commit:** Türkçe, Conventional Commits + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- **TypeScript `strict: true`; `any` yasak.**
- **Ham stil yasağı (guard'lı):** ham hex, rastgele ölçü (`[347px]`), `dark:`, ham Tailwind renk ailesi (`bg-emerald-600` vb.), `bg-white`, mikro-font, `font-black/extrabold`, `tracking-wide(r)` — YASAK. Boşluk: yalnız `2,3,4,6,8,12,16` ölçeği (konvansiyon; rastgele değer zaten guard'da).
- **Komponent kuralları (§9.4 AYNEN):** tek dosya, `forwardRef`, `className` `cn()` ile; varyant cva ile; ekranda ham `<button>`/`<input>` yok; yeni varyant komponente eklenir, `className` ile ezilmez; her komponentte loading/disabled/error/empty tanımlı; her input'un label'ı, ikon-butonların `aria-label`'ı; **kategori-kimlik etiketi ASLA semantic tone almaz** (accent pill).
- **Badge TAM 5 tone** (success/warning/danger/info/neutral) — tip düzeyinde kapalı union, genişletilmez.
- **`components/ui/` hiçbir dosyası Supabase/TanStack Query/feature import etmez** (§10.1).
- **Bağımlılık onayları:** spec §2'de adlı olanlar + `@fontsource-variable/inter` (eski uygulama konvansiyonu) + `react-day-picker` (kullanıcı onayı 2026-07-28) + `clsx`/`tailwind-merge` (cva/cn kalıbının parçası) + test araçları (@testing-library/*, jsdom). BAŞKA bağımlılık EKLENMEZ — ihtiyaç çıkarsa DUR, NEEDS_CONTEXT.
- **Test ortamı:** vitest `environment: 'jsdom'` (Görev 1'de geçilir); mevcut `tests/shared-alias.test.ts` yeşil kalmalı.
- Her görev: test → `npm run typecheck && npm run lint && npm test` TÜMÜ yeşil → commit. Showcase bölümü o görevin PARÇASI.

## Kilitli tasarım kararları (plan yazımında ölçüldü — WCAG relative-luminance, node)

| Karar | Değer | Ölçüm |
|---|---|---|
| `natural-accent` AA düzeltmesi | **#047857** (eski #059669 → bir ton koyu, aynı zümrüt ailesi) | beyaz 5.48:1 · surface 4.95:1 · cream 5.17:1 (eski değer 3.77/3.40/3.55 — AA altıydı) |
| `class-1..6` | #0F766E · #B45309 · #1D4ED8 · #A21CAF · #BE123C · #6D28D9 | beyaza karşı 5.47 · 5.02 · 6.70 · 6.32 · 6.29 · 7.10; surface'a karşı tümü ≥4.53 |
| Button primary kontrast istisnası | `bg-natural-sage` + beyaz etiket = 3.37:1 | V3 marka kimliği korunur; etiket 15px/600. İstisna showcase'te ölçümüyle belgelenir; gövde metni linkleri `natural-accent` (AA) kullanır |
| Radius | md 6px · lg 8px · xl 12px | §9.1 `rounded-lg` varsayılan |
| Gölge | card: `0 1px 2px 0 rgb(22 36 28 / 0.06), 0 1px 3px 0 rgb(22 36 28 / 0.04)` · popover: `0 8px 24px -4px rgb(22 36 28 / 0.12), 0 2px 6px -2px rgb(22 36 28 / 0.06)` | §9.1 "gölge az, ayrım çizgiyle" |
| Font | Inter tek aile (`@fontsource-variable/inter`) | §9.2; Nunito/JetBrains TAŞINMAZ |
| Ad uzlaşısı | spec tablosundaki `border-subtle` → token adı **`natural-border-subtle`**; `semantic-neutral` fg (#4B5563) neutral-bg'nin eşi olarak eklenir | Görev 2'de teknik-mimari §9.2 senkron edilir |

## Dosya Yapısı (bu planın ürettiği)

```
apps/web/src/
  lib/cn.ts
  styles/app.css                       # TAM token seti (Görev 2'de bu plandan AYNEN)
  components/ui/                       # button.tsx, input.tsx, textarea.tsx, select.tsx,
                                       # checkbox.tsx, radio-group.tsx, switch.tsx, label.tsx,
                                       # form-field.tsx, card.tsx, page-header.tsx, tabs.tsx,
                                       # separator.tsx, badge.tsx, avatar.tsx, skeleton.tsx,
                                       # empty-state.tsx, stat.tsx, pagination.tsx, data-table.tsx,
                                       # dialog.tsx, sheet.tsx, confirm-dialog.tsx,
                                       # dropdown-menu.tsx, tooltip.tsx, toast.tsx (Toaster),
                                       # date-picker.tsx, class-badge.tsx, role-badge.tsx,
                                       # fee-status-badge.tsx, attendance-toggle.tsx,
                                       # mood-picker.tsx, child-card.tsx, lottery-ticket.tsx
  components/layout/                   # app-shell.tsx, sidebar.tsx, topbar.tsx, page-container.tsx
  routes/dev/showcase.tsx (+ bölüm dosyaları routes/dev/showcase/*.tsx)
  main.tsx                             # router + font import (Görev 1/4'te güncellenir)
apps/web/tests/                        # cn.test.ts, design-guard.test.ts, ui/*.test.tsx
teknik-mimari.md                       # §9.2 değer senkronu (Görev 2)
```

---

### Görev 1: Dal + bağımlılıklar + `cn()` + test ortamı

**Files:** Create `apps/web/src/lib/cn.ts`, `apps/web/tests/cn.test.ts`; Modify `apps/web/vite.config.ts`, `apps/web/src/main.tsx`, `apps/web/package.json`.

**Interfaces — Produces:** `cn(...inputs: ClassValue[]): string` (tüm komponentler kullanır); jsdom test ortamı + `@testing-library/jest-dom` matcher'ları.

- [ ] **Step 1:** `git checkout dev && git pull && git checkout -b feat/asama-4` (dev = ab37ddd olmalı; değilse DUR).
- [ ] **Step 2:** `apps/web` içinde kur (TAM liste, başka paket yok):
```bash
npm i @fontsource-variable/inter clsx tailwind-merge class-variance-authority lucide-react sonner react-hook-form zod @hookform/resolvers @tanstack/react-table react-router react-day-picker date-fns @radix-ui/react-slot @radix-ui/react-label @radix-ui/react-select @radix-ui/react-checkbox @radix-ui/react-radio-group @radix-ui/react-switch @radix-ui/react-tabs @radix-ui/react-separator @radix-ui/react-avatar @radix-ui/react-dialog @radix-ui/react-dropdown-menu @radix-ui/react-tooltip @radix-ui/react-popover
npm i -D @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```
- [ ] **Step 3:** Başarısız test yaz — `apps/web/tests/cn.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { cn } from '../src/lib/cn';

describe('cn', () => {
  it('sınıfları birleştirir ve çakışan Tailwind sınıfında sonuncuyu tutar', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4');
    expect(cn('text-body', false && 'hidden', 'font-semibold')).toBe('text-body font-semibold');
  });
});
```
- [ ] **Step 4:** Koş, FAIL gör (modül yok). — [ ] **Step 5:** `src/lib/cn.ts`:
```ts
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```
- [ ] **Step 6:** `vite.config.ts` test bloğunu güncelle: `environment: 'jsdom'`, `setupFiles: ['tests/setup.ts']`, include'a `tests/**/*.test.{ts,tsx}`. `tests/setup.ts`: `import '@testing-library/jest-dom/vitest';`
- [ ] **Step 7:** `main.tsx` başına `import '@fontsource-variable/inter';` ekle.
- [ ] **Step 8:** `npm run typecheck && npm run lint && npm test` (cn + shared-alias yeşil) → commit `feat(tasarim): Aşama 4 zemini — bağımlılıklar, cn(), jsdom test ortamı, Inter`.

### Görev 2: Token'lar — `app.css` TAM içerik + teknik-mimari §9.2 senkronu

**Files:** Modify `apps/web/src/styles/app.css` (aşağıdaki içerik AYNEN), `teknik-mimari.md` §9.2; Create `apps/web/tests/tokens.test.ts`.

**Interfaces — Produces:** Tüm token adları (tam liste aşağıda) — sonraki HER görev yalnız bunları kullanır.

- [ ] **Step 1:** Başarısız test — `tests/tokens.test.ts`: `app.css`'i `?raw` import et; şu token adlarının TÜMÜNÜN dosyada tanımlı olduğunu assert'le (dizi üzerinden `expect(css).toContain('--color-'+name)`): natural-sage, natural-sage-warm-hover, natural-sage-deep, natural-accent, natural-cream, natural-surface, natural-surface-raised, natural-border, natural-border-subtle, natural-text, natural-text-secondary, natural-text-muted, semantic-success, semantic-success-bg, semantic-danger, semantic-warning, semantic-warning-bg, semantic-info, semantic-info-bg, semantic-info-text, semantic-info-border, semantic-neutral, semantic-neutral-bg, accent-purple, accent-purple-bg, accent-orange, accent-orange-bg, accent-pink, accent-pink-bg, class-1…class-6; ayrıca `--text-caption/body/subtitle/title/display`, `--radius-md/lg/xl`, `--shadow-card`, `--shadow-popover`. Ek assert: dosyada `#059669` GEÇMEZ (AA düzeltmesi kanıtı) ve `--color-natural-accent: #047857` GEÇER.
- [ ] **Step 2:** FAIL gör. — [ ] **Step 3:** `app.css` içeriği (AYNEN — mevcut dosyanın yerine):
```css
@import "tailwindcss";

/* Aşama 4 tasarım sistemi token'ları — teknik-mimari.md §9.2.
   Hex kaynağı: eski uygulama src/index.css :root (V3; dokunulmaz).
   natural-accent AA DÜZELTMESİ: #059669 (beyaz 3.77:1) → #047857
   (beyaz 5.48:1 · surface 4.95:1 · cream 5.17:1 — WCAG AA ≥4.5 sağlanır). */
@theme {
  --font-sans: "Inter Variable", ui-sans-serif, system-ui, sans-serif;

  /* Tipografi — 12px taban, 5 ölçek; 400/600, 700 yalnız title/display */
  --text-caption: 12px;  --text-caption--line-height: 1.4;
  --text-body: 15px;     --text-body--line-height: 1.5;
  --text-subtitle: 18px; --text-subtitle--line-height: 1.4;
  --text-title: 24px;    --text-title--line-height: 1.3;
  --text-display: 30px;  --text-display--line-height: 1.2;

  /* Marka */
  --color-natural-sage: #12A150;
  --color-natural-sage-warm-hover: #687A5D;
  --color-natural-sage-deep: #4A5A3F;
  --color-natural-accent: #047857;
  --color-natural-cream: #FAF8F5;

  /* Yüzey / metin */
  --color-natural-surface: #F6F3ED;
  --color-natural-surface-raised: #FFFFFF;
  --color-natural-border: #DCEAE0;
  --color-natural-border-subtle: #E9E4DC;
  --color-natural-text: #45534B;
  --color-natural-text-secondary: #44544A;
  --color-natural-text-muted: #5D6F64;

  /* Durum (semantic) — danger'ın zemini bg-semantic-danger/10 deseniyle */
  --color-semantic-success: #1E4620;  --color-semantic-success-bg: #E8F5E9;
  --color-semantic-danger: #D32F2F;
  --color-semantic-warning: #E65100;  --color-semantic-warning-bg: #FFF3E0;
  --color-semantic-info: #1976D2;     --color-semantic-info-bg: #E3F2FD;
  --color-semantic-info-text: #1565C0; --color-semantic-info-border: #90CAF9;
  --color-semantic-neutral: #4B5563;  --color-semantic-neutral-bg: #F3F4F6;

  /* Kategori (accent) — kimlik/kategori etiketleri; DURUM İÇİN DEĞİL */
  --color-accent-purple: #7e22ce;  --color-accent-purple-bg: #f3e8ff;
  --color-accent-orange: #c2410c;  --color-accent-orange-bg: #ffedd5;
  --color-accent-pink: #be185d;    --color-accent-pink-bg: #fce7f3;

  /* Sınıf renkleri — YALNIZ ClassBadge; zemin bg-class-N/10 deseniyle */
  --color-class-1: #0F766E;
  --color-class-2: #B45309;
  --color-class-3: #1D4ED8;
  --color-class-4: #A21CAF;
  --color-class-5: #BE123C;
  --color-class-6: #6D28D9;

  /* Köşe / gölge — §9.1: köşe rounded-lg, gölge az */
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-xl: 12px;
  --shadow-card: 0 1px 2px 0 rgb(22 36 28 / 0.06), 0 1px 3px 0 rgb(22 36 28 / 0.04);
  --shadow-popover: 0 8px 24px -4px rgb(22 36 28 / 0.12), 0 2px 6px -2px rgb(22 36 28 / 0.06);
}

@layer base {
  body {
    background-color: var(--color-natural-surface);
    color: var(--color-natural-text);
    font-family: var(--font-sans);
    font-size: var(--text-body);
    line-height: var(--text-body--line-height);
    -webkit-font-smoothing: antialiased;
  }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```
- [ ] **Step 4:** teknik-mimari.md §9.2'yi senkronla (yalnız şunlar): tabloda `border-subtle` → `natural-border-subtle`; Durum satırına `semantic-neutral(-bg)`; Marka satırındaki AA notuna kesinleşen değer: "**#047857** (beyaz 5.48:1 · surface 4.95:1 · cream 5.17:1)"; Sınıf renkleri satırına 6 hex + "beyaza karşı ≥5.02:1"; Köşe/gölge satırına md 6px / lg 8px / xl 12px. BAŞKA satır değişmez.
- [ ] **Step 5:** testler + typecheck + lint yeşil; `npm run dev` ile "Merhaba" sayfası yeni zeminde açılıyor (görsel hızlı bakış). Commit `feat(tasarim): V3 token seti @theme'e taşındı (natural-accent AA #047857 ölçümlü) + spec senkronu`.

### Görev 3: design-guard testi (1. günden `src/**`)

**Files:** Create `apps/web/tests/design-guard.test.ts` (TAM içerik aşağıda).

**Interfaces — Produces:** guard kuralları — sonraki görevlerin yazacağı her dosya bunlardan geçmek zorunda.

- [ ] **Step 1:** Dosyayı AYNEN yaz:
```ts
// apps/web/tests/design-guard.test.ts
// teknik-mimari.md §9.5 — 1. günden src/** genelinde. Eski uygulamanın
// V3-sonu guard'ından uyarlandı; greenfield olduğundan başlangıç allowlist'i
// yalnız showcase token-döküm istisnasını içerir.
import { describe, it, expect } from 'vitest';

const ALL_SOURCES = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const ALL_FILES: string[] = Object.keys(ALL_SOURCES);

const RAW_HEX = /#[0-9a-fA-F]{6}\b/;
const ARBITRARY_PX = /\[[0-9]+px\]/;
const DARK_PREFIX = /(?<![a-zA-Z0-9-])dark:/;
const RAW_COLOR_FAMILY =
  /(?:text|bg|border|ring|fill|stroke)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-[0-9]/;
const BG_WHITE = /bg-white(?![a-z-])/;
const BANNED_WEIGHT = /font-(?:black|extrabold)/;
const BANNED_TRACKING = /tracking-wide(?:r)?(?![a-z-])/;
const CAPTION_BOLD_LINE = (src: string): boolean =>
  src.split('\n').some((l) => l.includes('text-caption') && l.includes('font-bold'));

/** Dosya+desen bazlı, gerekçeli istisnalar (§9.5). */
const ALLOWLIST: { file: string; rule: RegExp; allowed: RegExp; reason: string }[] = [
  {
    // Showcase token dökümü hex DEĞERLERİNİ metin olarak listeler (stil değil).
    file: '/src/routes/dev/showcase/tokens-section.tsx',
    rule: RAW_HEX,
    allowed: /#[0-9a-fA-F]{6}\b/,
    reason: 'Token tablosu hex değerlerini görüntüler; className içinde stil olarak kullanılmaz.',
  },
];

function violates(file: string, src: string, rule: RegExp): boolean {
  if (!rule.test(src)) return false;
  const entry = ALLOWLIST.find((e) => e.file === file && e.rule.source === rule.source);
  if (!entry) return true;
  const residue = src.replace(new RegExp(entry.allowed.source, 'g'), '');
  return rule.test(residue);
}

describe('design-guard (§9.5 — src/** tam tarama)', () => {
  const cases: [string, RegExp][] = [
    ['ham hex yok', RAW_HEX],
    ['rastgele px ölçüsü yok', ARBITRARY_PX],
    ['dark: yok (MVP tek tema)', DARK_PREFIX],
    ['ham Tailwind renk ailesi yok', RAW_COLOR_FAMILY],
    ['bg-white yok (natural-surface-raised kullan)', BG_WHITE],
    ['font-black/extrabold yok', BANNED_WEIGHT],
    ['tracking-wide(r) yok', BANNED_TRACKING],
  ];
  for (const [name, rule] of cases) {
    it(name, () => {
      const violations = ALL_FILES.filter((f) => violates(f, ALL_SOURCES[f], rule));
      expect(violations).toEqual([]);
    });
  }

  it('caption + font-bold birlikte yok (§9.2)', () => {
    const violations = ALL_FILES.filter((f) => CAPTION_BOLD_LINE(ALL_SOURCES[f]));
    expect(violations).toEqual([]);
  });

  it('guard mekanizması gerçekten yakalar (öz-test)', () => {
    expect(RAW_HEX.test('className="text-[#059669]"')).toBe(true);
    expect(ARBITRARY_PX.test('className="w-[347px]"')).toBe(true);
    expect(ARBITRARY_PX.test('className="w-12"')).toBe(false);
    expect(DARK_PREFIX.test('className="dark:bg-black"')).toBe(true);
    expect(DARK_PREFIX.test('const x = "isDark:"')).toBe(false);
    expect(RAW_COLOR_FAMILY.test('bg-emerald-600')).toBe(true);
    expect(RAW_COLOR_FAMILY.test('bg-natural-sage')).toBe(false);
    expect(RAW_COLOR_FAMILY.test('text-class-3')).toBe(false);
    expect(BG_WHITE.test('bg-white/80')).toBe(true);
    expect(BG_WHITE.test('bg-natural-surface-raised')).toBe(false);
    expect(BANNED_TRACKING.test('tracking-widest')).toBe(false);
    expect(CAPTION_BOLD_LINE('className="text-caption font-bold"')).toBe(true);
    expect(CAPTION_BOLD_LINE('className="text-caption font-semibold"')).toBe(false);
  });
});
```
- [ ] **Step 2:** Koş — mevcut temiz iskelet PASS etmeli (öz-test bloğu yakalama kanıtıdır; fail-first bu görevde öz-test ile sağlanır — belgeli sapma). App.tsx'te ihlal varsa (eski iskelet stili) önce onu token'a çevir.
- [ ] **Step 3:** typecheck+lint+test yeşil → commit `test(tasarim): design-guard 1. günden src/** genelinde`.

### Görev 4: Router + showcase iskeleti

**Files:** Modify `apps/web/src/main.tsx`, `apps/web/src/App.tsx`; Create `apps/web/src/routes/dev/showcase.tsx`, `apps/web/src/routes/dev/showcase/tokens-section.tsx`, `apps/web/tests/ui/showcase.test.tsx`.

**Interfaces — Produces:** `<ShowcaseSection id title>` düzeni; her sonraki görev `routes/dev/showcase/<grup>-section.tsx` dosyası ekleyip `showcase.tsx`'teki bölüm listesine kaydeder. Route: `/dev/showcase` YALNIZ `import.meta.env.DEV`'de kayıtlı.

- [ ] **Step 1:** Başarısız test: showcase render edilince `heading` "Tasarım Sistemi Showcase" ve "Token'lar" bölümü görünür (RTL, `createMemoryRouter`).
- [ ] **Step 2:** `main.tsx`: `createBrowserRouter` — `/` → `<App/>`, DEV ise `/dev/showcase` → lazy `showcase.tsx`. `showcase.tsx`: sayfa başlığı + bölüm içindekiler navı + bölümleri sıralı render. `tokens-section.tsx`: token aileleri tablosu (renk kutusu + ad + hex metni + ölçülen kontrast), tipografi ölçeği örnekleri, radius/gölge örnekleri.
- [ ] **Step 3:** Yeşil → commit `feat(tasarim): /dev/showcase iskeleti + token dökümü (yalnız DEV)`.

### Görev 5: Grup 1a — Button (kanonik kalıp) + Label

**Files:** Create `src/components/ui/button.tsx` (TAM içerik), `src/components/ui/label.tsx`, `tests/ui/button.test.tsx`, `tests/ui/label.test.tsx`, `routes/dev/showcase/button-section.tsx`.

**Interfaces — Produces:** `ButtonProps { variant?: 'primary'|'secondary'|'ghost'|'danger'; size?: 'sm'|'md'|'lg'; loading?: boolean; asChild?: boolean }` — TÜM sonraki komponentler bu cva/forwardRef kalıbını birebir izler.

- [ ] **Step 1:** Başarısız testler: 4 varyant sınıf-farkı üretir; `loading` → `disabled` + `aria-busy="true"` + spinner (`role="status"`); `ref` `<button>`'a ulaşır; `asChild` ile `<a>` render.
- [ ] **Step 2:** `button.tsx` AYNEN:
```tsx
import { forwardRef } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';

/* Kontrast notu (plan "Kilitli kararlar"): primary bg-natural-sage + beyaz
   etiket 3.37:1 — V3 marka kimliği bilinçli korunur (15px/600 etiket);
   AA-sıkı akan metin bağlantıları natural-accent kullanır. */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent ' +
    'disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-natural-sage text-natural-surface-raised hover:bg-natural-accent',
        secondary:
          'border border-natural-border bg-natural-surface-raised text-natural-text hover:bg-natural-cream',
        ghost: 'text-natural-text-secondary hover:bg-natural-cream hover:text-natural-text',
        danger: 'bg-semantic-danger text-natural-surface-raised hover:bg-semantic-danger/90',
      },
      size: {
        sm: 'h-8 px-3 text-caption',
        md: 'h-11 px-4 text-body',
        lg: 'h-12 px-6 text-body',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading = false, asChild = false, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 aria-hidden className="size-4 animate-spin" />
            <span role="status" className="sr-only">Yükleniyor</span>
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  },
);
Button.displayName = 'Button';
```
(Not: tablet dokunma alanı ≥44px → md=h-11/44px varsayılan.)
- [ ] **Step 3:** `label.tsx`: Radix Label + `text-caption font-semibold text-natural-text-secondary`; zorunlu alan yıldızı `required` prop'uyla (`aria-hidden` yıldız + metinde "(zorunlu)" sr-only).
- [ ] **Step 4:** Showcase bölümü: 4 varyant × 3 boyut matrisi + loading/disabled örnekleri + kontrast-istisna notu (ölçüm değerleriyle).
- [ ] **Step 5:** Yeşil → commit `feat(tasarim): Button (kanonik cva kalıbı) + Label`.

### Görev 6: Grup 1b — Input · Textarea · Select · Checkbox · Radio · Switch · FormField

**Files:** Create ui/{input,textarea,select,checkbox,radio-group,switch,form-field}.tsx + `tests/ui/form-controls.test.tsx` + `routes/dev/showcase/form-section.tsx`.

**Interfaces — Produces:** hepsi `error?: boolean` prop'u alır (kenarlık `border-semantic-danger` + `aria-invalid`); `FormField` RHF `Controller` sarmalayıcısı: `{ name, control, label, description?, required?, children(render) }` — Label + kontrol + `text-caption text-semantic-danger` hata satırı + `aria-describedby` bağlantısı.

Spec matrisi (her kontrol için test edilir): boş/dolu · error · disabled · klavye erişimi. Select/Checkbox/Radio/Switch ilgili Radix primitive üzerine; görsel dil: `h-11` kontrol yüksekliği, `rounded-lg`, `border-natural-border`, odakta `outline-natural-accent`. Switch açık durumda `bg-natural-sage`. TDD: önce `form-controls.test.tsx` (kontrol başına ≥2 assert: render+label bağı, error'da aria-invalid; FormField'da zod hatası → mesaj + describedby), sonra komponentler, showcase bölümü (her kontrolün 4 durumu), yeşil, commit `feat(tasarim): form kontrolleri + FormField (RHF/zod)`.

### Görev 7: Grup 2 — Card · PageHeader · Tabs · Separator · Badge · Avatar

**Files:** Create ui/{card,page-header,tabs,separator,badge,avatar}.tsx + `tests/ui/group2.test.tsx` + `routes/dev/showcase/group2-section.tsx`.

**Interfaces — Produces:**
- `Badge { tone: 'success'|'warning'|'danger'|'info'|'neutral' }` — KAPALI union; cva map: success→`bg-semantic-success-bg text-semantic-success`, warning→`bg-semantic-warning-bg text-semantic-warning`, danger→`bg-semantic-danger/10 text-semantic-danger`, info→`bg-semantic-info-bg text-semantic-info-text`, neutral→`bg-semantic-neutral-bg text-semantic-neutral`. Test: 5 tone render + TS düzeyinde 6. tone derlenmez (`@ts-expect-error` satırı).
- `Card` (+CardHeader/CardTitle/CardContent/CardFooter): `bg-natural-surface-raised border border-natural-border-subtle rounded-xl shadow-card`.
- `PageHeader { title, description?, actions? }`; `Tabs` Radix; `Separator` Radix; `Avatar { src?, alt, fallback }` (baş harf fallback, `bg-natural-cream text-natural-text-secondary`).

TDD → showcase (Badge 5 tone bir arada + "genişletilmez" notu) → commit `feat(tasarim): yapı komponentleri (Badge 5-tone kilitli)`.

### Görev 8: Grup 3a — Skeleton · EmptyState · Stat · Pagination

**Files:** Create ui/{skeleton,empty-state,stat,pagination}.tsx + testler + `routes/dev/showcase/group3-section.tsx` (ilk yarı).

**Interfaces — Produces:** `Skeleton {className}` (animate-pulse, `bg-natural-border-subtle`); `EmptyState { icon?, title, description?, action? }`; `Stat { label, value, hint?, tone? }` (dashboard kartı); `Pagination { page, pageCount, onPageChange }` (erişilebilir nav + `aria-current`, DataTable Görev 9'da tüketir).

TDD → showcase → commit `feat(tasarim): veri yardımcıları (Skeleton/EmptyState/Stat/Pagination)`.

### Görev 9: Grup 3b — DataTable (TanStack Table)

**Files:** Create `ui/data-table.tsx` + `tests/ui/data-table.test.tsx` + showcase group3 ikinci yarı.

**Interfaces — Produces:**
```ts
interface DataTableProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  loading?: boolean;            // satır iskeletleri (Skeleton)
  emptyState: React.ReactNode;  // EmptyState (zorunlu — §10.3)
  searchPlaceholder?: string;   // global filtre input'u (Input komponenti)
  pageSize?: number;            // default 10, client-side
  rowActions?: (row: TData) => React.ReactNode;
}
```
Testler: sıralama başlığa tıklayınca değişir; arama filtreler; `data=[]` → emptyState; `loading` → skeleton satırları; sayfalama Pagination ile. Showcase: Türkçe örnek veri (çocuk listesi: Ad, Sınıf (ClassBadge yerine şimdilik düz metin), Durum (Badge)). Commit `feat(tasarim): DataTable (sıralama+arama+sayfalama+boş/yükleniyor)`.

### Görev 10: Grup 4a — Dialog · Sheet · ConfirmDialog

**Files:** Create ui/{dialog,sheet,confirm-dialog}.tsx + testler + `routes/dev/showcase/overlay-section.tsx` (ilk yarı).

**Interfaces — Produces:** Radix Dialog tabanlı `Dialog` (Content `shadow-popover rounded-xl bg-natural-surface-raised`, kapatma ikon-butonu `aria-label="Kapat"`); `Sheet { side?: 'right'|'left' }` (mobil menü Görev 14'te kullanır); `ConfirmDialog { title, description, confirmLabel, tone?: 'danger'|'default', loading?, onConfirm }` — danger'da Button variant=danger.

Testler: açılır/kapanır (Esc + overlay), odak içeride, `aria-labelledby` bağlı; ConfirmDialog onConfirm çağrısı + loading'de buton kilitli. Commit `feat(tasarim): Dialog/Sheet/ConfirmDialog`.

### Görev 11: Grup 4b — DropdownMenu · Tooltip · Toast

**Files:** Create ui/{dropdown-menu,tooltip,toast}.tsx + testler + overlay-section ikinci yarı.

**Interfaces — Produces:** Radix DropdownMenu/Tooltip sarmalayıcıları (popover gölgesi/token'ları); `toast.tsx` → `<Toaster />` (sonner, position top-right, token renkleri `toastOptions.classNames` ile) + yeniden dışa aktarım `toast` (success/error/info). AppShell Görev 14'te `<Toaster/>` mount eder; showcase butonlarla tetikler. Commit `feat(tasarim): DropdownMenu/Tooltip/Toast (sonner)`.

### Görev 12: Grup 4c — DatePicker (react-day-picker, tr)

**Files:** Create `ui/date-picker.tsx` + `tests/ui/date-picker.test.tsx` + showcase bölümü.

**Interfaces — Produces:** `DatePicker { value?: Date; onChange: (d?: Date) => void; disabled?: (d: Date) => boolean; error?: boolean }` — Radix Popover + DayPicker (locale `tr` from date-fns/locale, format `dd.MM.yyyy`, hafta pazartesi başlar). Tetik: Input görünümlü buton (takvim ikonu, seçim metni; boşken "Tarih seç").

Testler: tr ay adı render; gün seçimi onChange + kapanış; disabled gün tıklanamaz. Commit `feat(tasarim): DatePicker (tr locale)`.

### Görev 13: Grup 5 — uygulamaya özel komponentler

**Files:** Create ui/{class-badge,role-badge,fee-status-badge,attendance-toggle,mood-picker,child-card,lottery-ticket}.tsx + `tests/ui/domain.test.tsx` + `routes/dev/showcase/domain-section.tsx`.

**Interfaces — Produces (eşlemeler BAĞLAYICI):**
- `ClassBadge { colorIndex: 1|2|3|4|5|6; name: string }` → `bg-class-N/10 text-class-N` pill.
- `RoleBadge { role: 'owner'|'admin'|'teacher'|'parent' }` (`@shared/roles` Role tipiyle) — KİMLİK etiketi → semantic DEĞİL: owner→accent-purple, admin→accent-orange, teacher→natural-accent (`bg-natural-accent/10 text-natural-accent`), parent→accent-pink; Türkçe etiketler: Kurucu/Yönetici/Öğretmen/Veli.
- `FeeStatusBadge { status: 'paid'|'overdue'|'pending'|'partial' }` → Badge tone: paid→success "Ödendi", overdue→danger "Gecikmiş", pending→warning "Beklemede", partial→info "Kısmi".
- `AttendanceToggle { value?: 'present'|'absent'|'late'|'excused'; onChange }` (DB değerleriyle birebir) — 4'lü segment; Türkçe: Geldi/Gelmedi/Geç/İzinli; dokunma hedefi ≥44px; seçili: present→success, absent→danger, late→warning, excused→info zeminleri.
- `MoodPicker { value?: 'happy'|'normal'|'sad'|'sick'; onChange }` — 4 emoji-buton (😊🙂😢🤒), `aria-label` Türkçe; seçili halka `outline-natural-accent`.
- `ChildCard { name, className?, classColorIndex?, photoUrl?, footer? }` — Avatar + ad + ClassBadge; Card zemininde.
- `LotteryTicket { childName, outcome: 'placed'|'waitlist', rank }` — kura sonuç kartı: placed→success vurgu "Yerleşti · Sıra N", waitlist→warning "Yedek · Sıra N".

TDD (eşleme başına assert) → showcase → commit `feat(tasarim): alan komponentleri (rol=accent kimlik, aidat=semantic durum)`.

### Görev 14: Layout — AppShell · Sidebar · Topbar · PageContainer (§10.1)

**Files:** Create `src/components/layout/{app-shell,sidebar,topbar,page-container}.tsx` + `tests/ui/layout.test.tsx`; Modify `main.tsx` (route ağacı AppShell altına).

**Interfaces — Produces:** `AppShell` (`<Outlet/>` çevresi; `<Toaster/>` mount); `Sidebar` — §5 ekran envanterinden placeholder nav (Panel, Çocuklar, Sınıflar, Yoklama, Günlük Rapor, Duyurular, Aidat, Kura, Ayarlar; lucide ikonları; `aria-current="page"`); mobilde (<768px) Sheet'e katlanır (Topbar'da menü butonu `aria-label="Menüyü aç"`); `Topbar` — okul adı placeholder'ı + kullanıcı DropdownMenu (Profil/Çıkış - işlevsiz placeholder); `PageContainer { title?, actions?, children }` — PageHeader + içerik genişlik/boşluk standardı.

Nav linkleri `#` placeholder DEĞİL — mevcut tek gerçek rota `/` + `/dev/showcase`; diğerleri `to` verilmiş ama rota tanımsız olduğundan devre-dışı görünümlü (`aria-disabled` + tooltip "Aşama 6'da"). Testler: landmark'lar (nav/main/banner), mobil menü açılışı, showcase erişimi. Commit `feat(tasarim): AppShell/Sidebar/Topbar/PageContainer`.

### Görev 15: §9.6 kapanışı — responsive kontrol + kontrolör görevleri

Bu görevi KONTROLÖR yürütür (push içerir).

- [ ] **Step 1 (uygulayıcıya devredilebilir):** 375px ve 768px genişlik kontrolü — `npm run dev` + showcase ve AppShell'de yatay taşma denetimi (document.scrollWidth vize testi: `tests/ui/responsive.test.tsx` iki genişlikte render edip `scrollWidth <= innerWidth` assert'ler — jsdom sınırları içinde düzen sınıflarının smoke kontrolü) + rapora ekran-genişliği gözlem notları.
- [ ] **Step 2:** §9.6 kontrol listesi doğrulaması (5 madde) + `npm run build` temiz.
- [ ] **Step 3:** Final tüm-dal incelemesi (SDD) → bulgular kapanınca toplu push `feat/asama-4` + `gh pr create --base dev` (gövde: görev listesi, komponent sayısı, guard kuralları, AA ölçüm tablosu, CI kota notu).
- [ ] **Step 4:** Kullanıcıya rapor: showcase gezinti talimatı (`npm run dev` → `/dev/showcase`), PR linki.

## Self-Review (yazım sonrası kontrol — tamamlandı)

1. **Spec kapsamı:** §9.2 token aileleri ✅ G2 (adlar tabloyla birebir; border-subtle uzlaşısı belgeli) · §9.3 Grup 1 ✅ G5-6 (9/9) · Grup 2 ✅ G7 (6/6) · Grup 3 ✅ G8-9 (5/5) · Grup 4 ✅ G10-12 (7/7) · Grup 5 ✅ G13 (7/7) · §9.4 kuralları Global Constraints'te · §9.5 showcase G4'ten itibaren artımlı + guard G3 ✅ · §9.6 beş madde G15 ✅ · §14 Hafta-4 AppShell/Sidebar/Topbar ✅ G14 (+PageContainer §10.1).
2. **Placeholder taraması:** temiz — tam kod verilen dosyalar (cn/app.css/guard/Button) AYNEN; kalan komponentlerde imza+varyant matrisi+test asserts+showcase maddesi tanımlı, "sonra ekleriz" içeren adım yok.
3. **Tip/isim tutarlılığı:** `cn` (G1) tüm görevlerde aynı import yolu; Badge tone union'ı G7'de tanımlı, G13 FeeStatusBadge onu tüketiyor; Pagination (G8) → DataTable (G9); Sheet (G10) → Sidebar mobil (G14); Toaster (G11) → AppShell (G14); Role tipi `@shared/roles`'tan (Aşama 0-2 G2 çıktısı); attendance/mood değerleri migration'daki check yorumlarıyla birebir.
