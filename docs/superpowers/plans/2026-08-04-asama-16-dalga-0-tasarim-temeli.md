# Aşama 16 Dalga 0 — İlkadım Tasarım Temeli Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Yeni ürünü (apps/web) İlkadım'ın görsel kimliğine ve menü dizaynına döndürmek — çift-font, yastık yüzeyler, canlı hareket dili, koyu tema ve koyu-zeminli iki katmanlı sidebar.

**Architecture:** Tema TOKEN TABANLI kurulur: `@theme` açık değerleri, `.dark` bloğu koyu karşılıklarını tanımlar; bileşenler `dark:` öneki YAZMAZ (design-guard yasağı KORUNUR) — token değerleri değişince ekranlar kendiliğinden koyulaşır. Sidebar'ın koyu zemini de bir tokendır (`--color-sidebar-*`), ham `slate-950` değil. Menü verisi bileşenden ayrı bir modülde (`nav-items.ts`) durur; Sidebar yalnız render eder.

**Tech Stack:** React 19 · Vite · Tailwind v4 (`@theme`) · Radix + cva · lucide-react · vitest + Testing Library · `@fontsource-variable/*` (self-host font).

## Global Constraints

- Spec bağlayıcı: `docs/superpowers/specs/2026-08-04-ilkadim-tasarim-donusu-design.md`. Referans değerlerin kaynağı: git `5452a44` (eski uygulama) — `git show 5452a44:src/index.css`, `git show 5452a44:src/App.tsx`.
- **Ham hex YASAK · rastgele px (`w-[347px]`) YASAK · ham Tailwind renk ailesi (`bg-slate-950`) YASAK · `bg-white` YASAK · `dark:` öneki YASAK** — hepsi design-guard'da kilitli, hepsi KORUNUR. Yeni renk/ölçü GEREKİYORSA `app.css` @theme'e token olarak eklenir. (İstisna: `min-h-[44px]` dokunmatik hedefi — design-guard `ARBITRARY_PX` yalnız `[NNpx]` biçimini yakalar; `min-h-[44px]` de yakalanır, bu yüzden `--spacing-touch: 44px` tokenı eklenir ve `min-h-touch` kullanılır.)
- Ekranda ham `<button>`/`<input>` YOK — yalnız `components/ui/` (Radix + cva + forwardRef). Badge 5 tone; genişletilmez.
- Metinler feature `messages.ts` dosyalarında Türkçe; layout metinleri `components/layout/messages.ts`'te toplanır.
- Yeni bağımlılık: `@fontsource-variable/nunito` + `@fontsource-variable/jetbrains-mono` (spec §0.1 onaylı — CDN YASAK, İlkadım'ın CSP dersi).
- Kapılar HER görevde: `npm run lint` · `npm run typecheck` · `npm run test` · `npm run build` · `npm run check:bundle` (≤250KB gzip) · `npm run check:headers` — hepsi `apps/web` içinde.
- Commit'ler Türkçe Conventional (`feat|fix|docs|test|refactor|chore`) + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. Push YOK (aşama kapanışında).
- Bundle marjı DAR (248.23/250 KB): yeni eager ikon/bağımlılık eklemeden önce `check:bundle` ile ölç. Fontlar JS bütçesine girmez (ayrı CSS/woff2 kaynakları).

## Dosya haritası

| Dosya | Sorumluluk |
|---|---|
| `apps/web/src/styles/app.css` | Token kaynağı: @theme (açık) + `.dark` (koyu override) + keyframes/yardımcı sınıflar |
| `apps/web/src/lib/theme.ts` | Tema okuma/yazma/uygulama saf fonksiyonları (DOM + localStorage) |
| `apps/web/src/hooks/use-theme.ts` | `useTheme()` — tema state'i + toggle |
| `apps/web/src/components/layout/nav-items.ts` | Menü VERİSİ: portal öğeleri + kategoriler + izin anahtarları |
| `apps/web/src/components/layout/sidebar.tsx` | Sidebar render (koyu zemin, header, kategoriler, footer) |
| `apps/web/src/components/layout/sidebar-badge.tsx` | Nav sayaç rozeti (Badge danger tonu, 99+) |
| `apps/web/src/components/layout/theme-toggle.tsx` | Tema düğmesi (Sun/Moon + durum rozeti) |
| `apps/web/src/components/layout/messages.ts` | Layout metinleri (TR) |
| `apps/web/src/components/layout/app-shell.tsx` | Kabuk + sidebar görünürlük state'i |
| `apps/web/src/components/layout/topbar.tsx` | Üst şerit + menü aç/kapa düğmesi |
| `apps/web/tests/design-guard.test.ts` | Kural seti (dark: yasağı KORUNUR, yeni token'lar tanınır) |
| `apps/web/tests/tokens.test.ts` | Token varlık/değer testleri (koyu tema dahil) |

---

### Görev 1: Token katmanı — çift-font, gold, yastık köşeler, hareket dili

**Files:**
- Modify: `apps/web/src/styles/app.css`
- Modify: `apps/web/package.json` (2 font paketi)
- Modify: `apps/web/src/main.tsx` (font import'ları)
- Test: `apps/web/tests/tokens.test.ts`

**Interfaces:**
- Produces: `--font-display` · `--font-mono` · `--color-natural-gold` · `--radius-2xl`/`--radius-3xl` · `--shadow-card-hover` · `--spacing-touch` · `.hover-lift` · `.animate-fadeIn` · `.animate-fade-in-up` — sonraki tüm görevler bunları kullanır.

- [ ] **Step 1: Referans değerleri git'ten doğrula**

```bash
git show 5452a44:src/index.css | grep -n "font-display\|font-mono\|theme-gold\|fadeIn\|fadeInUp\|hover-lift" | head -30
```
Beklenen: `--font-display: "Nunito Variable"…`, `--font-mono: "JetBrains Mono Variable"…`, `@keyframes fadeIn/fadeInUp`, `.hover-lift`.

- [ ] **Step 2: Font paketlerini kur**

```bash
cd apps/web && npm install @fontsource-variable/nunito @fontsource-variable/jetbrains-mono
```

- [ ] **Step 3: Testi yaz (RED)**

`apps/web/tests/tokens.test.ts` sonuna ekle:

```ts
describe('Aşama 16 Dalga 0 — İlkadım kimlik token’ları', () => {
  it('çift-font: display ve mono tanımlı', () => {
    expect(css).toMatch(/--font-display:\s*"Nunito Variable"/);
    expect(css).toMatch(/--font-mono:\s*"JetBrains Mono Variable"/);
  });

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
    expect(css).toMatch(/\.hover-lift:hover\s*\{[^}]*translateY\(-2px\)/);
  });
});
```

Not: `css` sabiti dosyanın başında zaten `app.css`'i `?raw` okur; yoksa üstteki mevcut testlerin okuma satırını AYNEN kullan.

- [ ] **Step 4: Testi koştur — düşmeli**

```bash
cd apps/web && npx vitest run tests/tokens.test.ts
```
Beklenen: FAIL — `--font-display` bulunamıyor.

- [ ] **Step 5: Token'ları ekle**

`app.css` @theme bloğuna:

```css
  --font-display: "Nunito Variable", "Nunito", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "JetBrains Mono Variable", ui-monospace, SFMono-Regular, monospace;

  /* İlkadım imza rengi (uyarı/vurgu değil — marka altını) */
  --color-natural-gold: #DF9A28;

  /* Yastık köşeler — İlkadım kart dili (12px tavanı 24px'e çıkar) */
  --radius-2xl: 16px;
  --radius-3xl: 24px;

  /* Hover'da büyüyen gölge (İlkadım: shadow-xs → hover:shadow-md) */
  --shadow-card-hover: 0 4px 12px -2px rgb(22 36 28 / 0.10), 0 2px 6px -2px rgb(22 36 28 / 0.06);

  /* Dokunmatik hedef (a11y) — rastgele px yerine token */
  --spacing-touch: 44px;
```

@theme dışına (dosya sonuna, `@media prefers-reduced-motion` bloğundan ÖNCE):

```css
@keyframes fadeIn {
  from { opacity: 0; }
  to   { opacity: 1; }
}
@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}

@utility animate-fadeIn { animation: fadeIn 0.4s ease-out both; }
@utility animate-fade-in-up { animation: fadeInUp 0.45s cubic-bezier(0.22, 1, 0.36, 1) both; }

@utility hover-lift {
  transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease-in-out;
  &:hover { transform: translateY(-2px); }
}
```

Başlıkları display fontuna bağla (@layer base içine):

```css
  h1, h2, h3, h4, h5, h6 {
    font-family: var(--font-display);
  }
```

- [ ] **Step 6: Font import'ları**

`apps/web/src/main.tsx` içindeki mevcut `@fontsource-variable/inter` satırının yanına:

```ts
import '@fontsource-variable/nunito';
import '@fontsource-variable/jetbrains-mono';
```

Mevcut Inter import'u yoksa üçünü birlikte ekle.

- [ ] **Step 7: Testler + kapılar (GREEN)**

```bash
cd apps/web && npx vitest run tests/tokens.test.ts && npm run lint && npm run typecheck && npm run test && npm run build && npm run check:bundle && npm run check:headers
```
Beklenen: hepsi PASS; `check:bundle` 250KB altında kalmalı (fontlar JS'e girmez — girerse dur ve raporla).

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/styles/app.css apps/web/src/main.tsx apps/web/package.json apps/web/package-lock.json apps/web/tests/tokens.test.ts
git commit -m "feat(tasarim): İlkadım kimlik tokenları — çift-font, gold, yastık köşeler, hareket dili

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Görev 2: Koyu tema — token override + tema düğmesi

**Files:**
- Modify: `apps/web/src/styles/app.css` (`.dark` bloğu)
- Create: `apps/web/src/lib/theme.ts`
- Create: `apps/web/src/hooks/use-theme.ts`
- Create: `apps/web/src/components/layout/theme-toggle.tsx`
- Create: `apps/web/src/components/layout/messages.ts`
- Modify: `apps/web/index.html` (FOUC önleyici satır-içi script)
- Test: `apps/web/tests/lib/theme.test.ts`, `apps/web/tests/tokens.test.ts`

**Interfaces:**
- Consumes: Görev 1 token'ları.
- Produces: `type Tema = 'acik' | 'koyu'` · `okuTema(): Tema` · `uygulaTema(t: Tema): void` · `useTheme(): { tema: Tema; degistir: () => void }` · `<ThemeToggle />`.

- [ ] **Step 1: Koyu palet testini yaz (RED)**

`apps/web/tests/tokens.test.ts` sonuna:

```ts
describe('koyu tema', () => {
  it('.dark bloğu İlkadım koyu paletini tanımlar', () => {
    expect(css).toMatch(/\.dark\s*\{/);
    expect(css).toMatch(/--color-natural-surface:\s*#0E1512/i);
    expect(css).toMatch(/--color-natural-surface-raised:\s*#16211B/i);
    expect(css).toMatch(/--color-natural-text:\s*#C6D2CA/i);
    expect(css).toMatch(/--color-natural-sage:\s*#34D399/i);
    expect(css).toMatch(/--color-natural-border:\s*#22302A/i);
    expect(css).toMatch(/--color-natural-gold:\s*#F0B553/i);
  });
});
```

- [ ] **Step 2: theme.ts testini yaz (RED)**

`apps/web/tests/lib/theme.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { okuTema, uygulaTema, TEMA_ANAHTARI } from '../../src/lib/theme';

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('kayıt yoksa açık temaya düşer', () => {
    expect(okuTema()).toBe('acik');
  });

  it('kayıtlı tercihi okur', () => {
    localStorage.setItem(TEMA_ANAHTARI, 'koyu');
    expect(okuTema()).toBe('koyu');
  });

  it('bozuk kayıt açık temaya düşer (fail-safe)', () => {
    localStorage.setItem(TEMA_ANAHTARI, 'mor');
    expect(okuTema()).toBe('acik');
  });

  it('uygulaTema koyu için dark sınıfını ekler ve kaydeder', () => {
    uygulaTema('koyu');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(TEMA_ANAHTARI)).toBe('koyu');
  });

  it('uygulaTema açık için dark sınıfını kaldırır', () => {
    uygulaTema('koyu');
    uygulaTema('acik');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(TEMA_ANAHTARI)).toBe('acik');
  });
});
```

- [ ] **Step 3: Testleri koştur — düşmeli**

```bash
cd apps/web && npx vitest run tests/lib/theme.test.ts tests/tokens.test.ts
```
Beklenen: FAIL — `src/lib/theme` bulunamıyor.

- [ ] **Step 4: `.dark` bloğunu ekle**

`app.css`'te @theme'den SONRA (değerler canlı İlkadım CSS'inden birebir):

```css
/* Koyu tema — token override. Bileşenler `dark:` öneki YAZMAZ (design-guard
   yasağı korunur); yalnız bu değerler değişir, ekranlar kendiliğinden koyulaşır.
   Kaynak: ilkadim.netlify.app canlı CSS'i (.dark bloğu), 2026-08-04. */
.dark {
  --color-natural-surface: #0E1512;
  --color-natural-surface-raised: #16211B;
  --color-natural-cream: #1B2721;
  --color-natural-text: #C6D2CA;
  --color-natural-text-secondary: #B3C2B8;
  --color-natural-text-muted: #8AA090;
  --color-natural-border: #22302A;
  --color-natural-border-subtle: #1E2A24;
  --color-natural-sage: #34D399;
  --color-natural-accent: #10B981;
  --color-natural-gold: #F0B553;
}
```

- [ ] **Step 5: `src/lib/theme.ts` yaz**

```ts
// Tema tercihi — İlkadım'ın Sun/Moon anahtarının karşılığı (§9, Aşama 16).
// Token tabanlı: `dark` sınıfı <html>'e eklenir, app.css'teki .dark bloğu
// token değerlerini değiştirir; bileşenler `dark:` öneki KULLANMAZ.
export type Tema = 'acik' | 'koyu';

export const TEMA_ANAHTARI = 'anaokulu_tema';

export function okuTema(): Tema {
  try {
    const kayit = localStorage.getItem(TEMA_ANAHTARI);
    if (kayit === 'koyu' || kayit === 'acik') return kayit;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'koyu';
    }
  } catch {
    // localStorage erişilemezse (gizli sekme kısıtı) sessizce açık temaya düş.
  }
  return 'acik';
}

export function uygulaTema(tema: Tema): void {
  document.documentElement.classList.toggle('dark', tema === 'koyu');
  try {
    localStorage.setItem(TEMA_ANAHTARI, tema);
  } catch {
    // Yazılamazsa tema yine de bu oturumda uygulanır.
  }
}
```

- [ ] **Step 6: `src/hooks/use-theme.ts` yaz**

```ts
import { useCallback, useEffect, useState } from 'react';
import { okuTema, uygulaTema, type Tema } from '../lib/theme';

export function useTheme(): { tema: Tema; degistir: () => void } {
  const [tema, setTema] = useState<Tema>(() => okuTema());

  useEffect(() => {
    uygulaTema(tema);
  }, [tema]);

  const degistir = useCallback(() => {
    setTema((onceki) => (onceki === 'koyu' ? 'acik' : 'koyu'));
  }, []);

  return { tema, degistir };
}
```

- [ ] **Step 7: FOUC önleyici**

`apps/web/index.html` içinde `<body>`'den hemen önce:

```html
    <script>
      // Tema tercihini ilk boyamadan ÖNCE uygula — aksi halde koyu tema
      // kullanıcısında bir kare beyaz parlama olur.
      try {
        var t = localStorage.getItem('anaokulu_tema');
        if (t === 'koyu' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
          document.documentElement.classList.add('dark');
        }
      } catch (e) {}
    </script>
```

- [ ] **Step 8: Layout metinleri**

`apps/web/src/components/layout/messages.ts`:

```ts
export const LAYOUT_METIN = {
  tema: {
    etiketAcik: 'Gündüz',
    etiketKoyu: 'Gece',
    dugmeAria: 'Temayı değiştir',
  },
  menu: {
    ac: 'Menüyü aç',
    kapat: 'Menüyü kapat',
    anaMenu: 'Ana menü',
  },
} as const;
```

- [ ] **Step 9: Tema düğmesi**

`apps/web/src/components/layout/theme-toggle.tsx`:

```tsx
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/use-theme';
import { LAYOUT_METIN } from './messages';
import { cn } from '../../lib/cn';

/** İlkadım footer'ındaki Sun/Moon anahtarı: solda ikon+etiket, sağda durum rozeti. */
export function ThemeToggle({ className }: { className?: string }) {
  const { tema, degistir } = useTheme();
  const koyu = tema === 'koyu';
  return (
    <button
      type="button"
      onClick={degistir}
      aria-label={LAYOUT_METIN.tema.dugmeAria}
      aria-pressed={koyu}
      className={cn(
        'flex w-full items-center justify-between rounded-2xl border border-sidebar-hairline bg-sidebar-item px-3 py-2 text-caption font-semibold text-sidebar-foreground transition-colors hover:bg-sidebar-item-hover',
        className,
      )}
    >
      <span className="flex items-center gap-2">
        {koyu ? <Moon aria-hidden className="size-4" /> : <Sun aria-hidden className="size-4" />}
        {koyu ? LAYOUT_METIN.tema.etiketKoyu : LAYOUT_METIN.tema.etiketAcik}
      </span>
    </button>
  );
}
```

Not: `sidebar-*` token'ları Görev 3'te tanımlanır — bu görevde düğme yalnız birim testinde kullanılır, sidebar'a Görev 3'te takılır.

- [ ] **Step 10: Düğme testi**

`apps/web/tests/ui/theme-toggle.test.tsx`:

```tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeToggle } from '../../src/components/layout/theme-toggle';

describe('ThemeToggle', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('tıklayınca koyu temaya geçer ve tekrar tıklayınca döner', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    const dugme = screen.getByRole('button', { name: 'Temayı değiştir' });

    await user.click(dugme);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByText('Gece')).toBeInTheDocument();

    await user.click(dugme);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(screen.getByText('Gündüz')).toBeInTheDocument();
  });
});
```

- [ ] **Step 11: Testler + kapılar (GREEN)**

```bash
cd apps/web && npm run lint && npm run typecheck && npm run test && npm run build && npm run check:bundle && npm run check:headers
```

- [ ] **Step 12: Commit**

```bash
git add apps/web/src/styles/app.css apps/web/src/lib/theme.ts apps/web/src/hooks/use-theme.ts apps/web/src/components/layout/theme-toggle.tsx apps/web/src/components/layout/messages.ts apps/web/index.html apps/web/tests
git commit -m "feat(tasarim): koyu tema — token override + tema düğmesi + FOUC önleyici

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Görev 3: Sidebar — koyu zemin, header bloğu, iki katmanlı menü, rozet, footer

**Files:**
- Modify: `apps/web/src/styles/app.css` (sidebar token'ları)
- Create: `apps/web/src/components/layout/nav-items.ts`
- Create: `apps/web/src/components/layout/sidebar-badge.tsx`
- Modify: `apps/web/src/components/layout/sidebar.tsx` (baştan yazım)
- Modify: `apps/web/src/components/layout/messages.ts`
- Test: `apps/web/tests/ui/sidebar.test.tsx`

**Interfaces:**
- Consumes: `useTheme` (Görev 2), `LAYOUT_METIN`, `usePermission().can`, `useOrganization()`.
- Produces: `PORTAL_ITEMS: NavItem[]` · `KATEGORILER: NavKategori[]` · `type NavItem = { label, to, icon, izin?, end?, rozet? }` · `type NavKategori = { id, baslik, items }` · `<SidebarBadge sayi={n} />`.

- [ ] **Step 1: Sidebar token'ları (İlkadım değerleri)**

`app.css` @theme'e:

```css
  /* Sidebar — İlkadım'ın koyu marka çapası. Açık temada sage-deep,
     koyu temada slate-950 karşılığı; ham renk ailesi YAZILMAZ (§9.5). */
  --color-sidebar: #4A5A3F;
  --color-sidebar-foreground: #FFFFFF;
  --color-sidebar-muted: #C9D2C4;
  --color-sidebar-item: #55654A;
  --color-sidebar-item-hover: #5F7053;
  --color-sidebar-item-active: #3B4A31;
  --color-sidebar-hairline: #66765B;
```

`.dark` bloğuna:

```css
  --color-sidebar: #020617;
  --color-sidebar-foreground: #E9F1EB;
  --color-sidebar-muted: #8AA090;
  --color-sidebar-item: #0F172A;
  --color-sidebar-item-hover: #16211B;
  --color-sidebar-item-active: #065F46;
  --color-sidebar-hairline: #1E293B;
```

- [ ] **Step 2: Sidebar testini yaz (RED)**

`apps/web/tests/ui/sidebar.test.tsx` — mevcut sidebar testi varsa AYNI dosyaya ekle; yoksa oluştur:

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { Sidebar } from '../../src/components/layout/sidebar';

vi.mock('../../src/hooks/use-permission', () => ({
  usePermission: () => ({ can: () => true }),
}));
vi.mock('../../src/hooks/use-organization', () => ({
  useOrganization: () => ({ organization: { organizationId: 'org-1', name: 'Papatya Anaokulu', role: 'owner' } }),
}));

function kur() {
  return render(
    <MemoryRouter>
      <Sidebar />
    </MemoryRouter>,
  );
}

describe('Sidebar — İlkadım dizaynı', () => {
  beforeEach(() => localStorage.clear());

  it('header bloğunda okul adı + portal başlığı gösterilir', () => {
    kur();
    expect(screen.getByText('Papatya Anaokulu')).toBeInTheDocument();
    expect(screen.getByText('Kayıt & Kura Sistemi')).toBeInTheDocument();
  });

  it('kategori başlıkları render edilir', () => {
    kur();
    expect(screen.getByRole('button', { name: /Okul Yönetimi/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Günlük Akış/ })).toBeInTheDocument();
  });

  it('kategori tıklanınca kapanır ve öğeleri gizlenir', async () => {
    const user = userEvent.setup();
    kur();
    expect(screen.getByRole('link', { name: 'Çocuklar' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Okul Yönetimi/ }));
    expect(screen.queryByRole('link', { name: 'Çocuklar' })).not.toBeInTheDocument();
  });

  it('kapalı kategori tercihi localStorage’a yazılır', async () => {
    const user = userEvent.setup();
    kur();
    await user.click(screen.getByRole('button', { name: /Okul Yönetimi/ }));
    expect(localStorage.getItem('anaokulu_kapali_kategoriler')).toContain('okul');
  });

  it('tema düğmesi footer’da bulunur', () => {
    kur();
    expect(screen.getByRole('button', { name: 'Temayı değiştir' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Testi koştur — düşmeli**

```bash
cd apps/web && npx vitest run tests/ui/sidebar.test.tsx
```
Beklenen: FAIL — header bloğu ve kategori düğmeleri yok.

- [ ] **Step 4: `nav-items.ts` yaz**

```ts
import {
  LayoutDashboard, Users, School, ClipboardCheck, NotebookPen, Megaphone,
  Wallet, Ticket, Shuffle, ListChecks, Settings, CreditCard, ShieldCheck,
  UserCog, type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** usePermission().can(...) anahtarı; verilmezse herkese görünür. */
  izin?: string;
  /** NavLink `end` — verilmezse tam eşleşme (true). */
  end?: boolean;
}

export interface NavKategori {
  id: string;
  baslik: string;
  items: NavItem[];
}

/** Üst blok — kategorisiz, İlkadım'ın "portal" öğeleri. */
export const PORTAL_ITEMS: NavItem[] = [
  { label: 'Panel', to: '/', icon: LayoutDashboard },
  { label: 'AI Asistan', to: '/assistant', icon: NotebookPen, izin: 'assistant.use' },
];

/** Kategoriler — İlkadım gruplama dili (spec §0.3). Modül geldikçe öğe eklenir. */
export const KATEGORILER: NavKategori[] = [
  {
    id: 'okul',
    baslik: 'Okul Yönetimi',
    items: [
      { label: 'Çocuklar', to: '/children', icon: Users, end: false },
      { label: 'Sınıflar', to: '/classes', icon: School, end: false },
      // Personel ekranı `/settings/members`'tır (ayrı bir /staff rotası YOKTUR —
      // router.tsx ile doğrulandı). İlkadım'da "Personel & Vardiya" ayrı sekmeydi;
      // menüde İlkadım dilini korumak için Okul Yönetimi altında görünür.
      { label: 'Personel', to: '/settings/members', icon: UserCog },
    ],
  },
  {
    id: 'kura',
    baslik: 'Kayıt & Kura',
    items: [
      { label: 'Başvurular', to: '/lottery/applications', icon: Ticket },
      { label: 'Çekim', to: '/lottery/draw', icon: Shuffle },
      { label: 'Sonuçlar', to: '/lottery/results', icon: ListChecks },
    ],
  },
  {
    id: 'gunluk',
    baslik: 'Günlük Akış',
    items: [
      { label: 'Yoklama', to: '/attendance', icon: ClipboardCheck, end: false },
      { label: 'Günlük Rapor', to: '/reports/new', icon: NotebookPen },
      { label: 'Duyurular', to: '/announcements', icon: Megaphone, end: false },
    ],
  },
  {
    id: 'mali',
    baslik: 'Mali İşler',
    items: [{ label: 'Aidat', to: '/fees', icon: Wallet, end: false }],
  },
  {
    id: 'sistem',
    baslik: 'Sistem',
    items: [
      { label: 'Ayarlar', to: '/settings/organization', icon: Settings, end: false },
      { label: 'Abonelik', to: '/settings/subscription', icon: CreditCard, izin: 'org.subscription' },
      { label: 'KVKK & Onaylar', to: '/settings/privacy', icon: ShieldCheck, izin: 'org.privacy' },
    ],
  },
];

/** Kura kategorisi rol kapısı — İlkadım'da olmayan, mevcut üründen KORUNAN kural. */
export const KATEGORI_IZNI: Record<string, string | undefined> = {
  kura: 'lottery.manage',
};
```

Rota listesinin kaynağı `apps/web/src/routes/router.tsx`'tir (kökte `router.tsx` YOKTUR). Yeni bir öğe eklemeden önce hedef rotanın orada tanımlı olduğunu doğrula.

- [ ] **Step 5: `sidebar-badge.tsx` yaz**

```tsx
import { cn } from '../../lib/cn';

/** İlkadım nav sayacı: 18px yuvarlak, 99 üstü "99+". Badge'in danger tonu. */
export function SidebarBadge({ sayi, className }: { sayi: number; className?: string }) {
  if (sayi <= 0) return null;
  return (
    <span
      className={cn(
        'ml-auto inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-semantic-danger px-1 text-caption font-semibold text-natural-surface-raised',
        className,
      )}
    >
      {sayi > 99 ? '99+' : sayi}
    </span>
  );
}
```

Not: `h-[18px] min-w-[18px]` design-guard'ın `ARBITRARY_PX` kuralına takılır → `app.css`'e `--spacing-badge: 18px` ekleyip `h-badge min-w-badge` kullan.

- [ ] **Step 6: `sidebar.tsx`'i baştan yaz**

Yapı (İlkadım sınıf karşılıkları token'larla):

```tsx
// Dış kapsayıcı
'flex h-full w-64 flex-col justify-between bg-sidebar text-sidebar-foreground'

// Header bloğu (p-6, alt kenarlık)
'flex items-center gap-3 border-b border-sidebar-hairline p-6'
//   logo: 'size-10 shrink-0 rounded-full bg-natural-surface-raised p-0.5'
//   h1:   'text-caption font-bold uppercase tracking-widest'  → {okulAdi}
//   p:    'mt-0.5 font-mono text-caption text-sidebar-muted'  → 'Kayıt & Kura Sistemi'

// Nav (p-4, kategoriler arası boşluk)
'flex-1 space-y-3 overflow-y-auto p-4'

// Portal öğesi
'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-caption font-bold transition-colors'
//   aktif:  'bg-sidebar-item-active shadow-card'
//   pasif:  'text-sidebar-muted hover:bg-sidebar-item-hover hover:text-sidebar-foreground'

// Kategori başlığı (button)
'flex min-h-touch w-full items-center justify-between rounded-lg px-2.5 py-1 text-caption font-semibold uppercase text-sidebar-muted transition-colors hover:text-sidebar-foreground md:min-h-0'
//   chevron: <ChevronDown className={cn('size-3 shrink-0 transition-transform duration-200', kapali && '-rotate-90')} />

// Kategori öğesi
'flex min-h-touch w-full items-center gap-2.5 rounded-lg px-3 py-2 text-caption font-semibold transition-colors md:min-h-0'
//   aktif: 'bg-sidebar-item text-sidebar-foreground shadow-card'
//   pasif: 'text-sidebar-muted hover:bg-sidebar-item-hover hover:text-sidebar-foreground'

// Footer
'space-y-3 border-t border-sidebar-hairline p-4'
//   profil kartı: 'rounded-2xl border border-sidebar-hairline bg-sidebar-item p-3'
//   <ThemeToggle />
```

Kategori durumu:

```tsx
const KAPALI_ANAHTARI = 'anaokulu_kapali_kategoriler';

const [kapaliIdler, setKapaliIdler] = useState<string[]>(() => {
  try {
    const kayit = localStorage.getItem(KAPALI_ANAHTARI);
    const cozulen: unknown = kayit ? JSON.parse(kayit) : [];
    return Array.isArray(cozulen) ? cozulen.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
});

function kategoriDegistir(id: string) {
  setKapaliIdler((onceki) => {
    const sonraki = onceki.includes(id) ? onceki.filter((x) => x !== id) : [...onceki, id];
    try {
      localStorage.setItem(KAPALI_ANAHTARI, JSON.stringify(sonraki));
    } catch {
      // Yazılamazsa yalnız bu oturumda geçerli olur.
    }
    return sonraki;
  });
}
```

Öğe filtresi: `item.izin ? can(item.izin) : true`; kategori filtresi: `KATEGORI_IZNI[k.id] ? can(KATEGORI_IZNI[k.id]!) : true`; öğesi kalmayan kategori render EDİLMEZ. `/dev/showcase` linki `import.meta.env.DEV` dalında AYNEN korunur.

- [ ] **Step 7: Testler + kapılar (GREEN)**

```bash
cd apps/web && npx vitest run tests/ui/sidebar.test.tsx && npm run lint && npm run typecheck && npm run test && npm run build && npm run check:bundle && npm run check:headers
```

Bundle: yeni ikon `UserCog` eager gelir — `check:bundle` 250KB'yi aşarsa Personel öğesini mevcut `Users` ikonuyla kur ve raporla.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src
git add apps/web/tests
git commit -m "feat(tasarim): sidebar İlkadım dizaynına döndü — koyu zemin, header, kategoriler, footer

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Görev 4: Kabuk — sidebar gizleme, topbar kontrastı, mobil davranış

**Files:**
- Modify: `apps/web/src/components/layout/app-shell.tsx`
- Modify: `apps/web/src/components/layout/topbar.tsx`
- Create: `apps/web/src/hooks/use-sidebar.ts`
- Test: `apps/web/tests/ui/app-shell.test.tsx`

**Interfaces:**
- Consumes: `Sidebar` (Görev 3), `LAYOUT_METIN`.
- Produces: `useSidebar(): { gizli: boolean; degistir: () => void }` (anahtar `anaokulu_sidebar_gizli`).

- [ ] **Step 1: Testi yaz (RED)**

`apps/web/tests/ui/app-shell.test.tsx` (mevcut dosya varsa ekle):

```tsx
it('menü düğmesi sidebar’ı gizler ve tercih kaydedilir', async () => {
  const user = userEvent.setup();
  kurKabuk();
  await user.click(screen.getByRole('button', { name: 'Menüyü kapat' }));
  expect(localStorage.getItem('anaokulu_sidebar_gizli')).toBe('true');
  expect(screen.getByRole('button', { name: 'Menüyü aç' })).toBeInTheDocument();
});
```

- [ ] **Step 2: Testi koştur — düşmeli**

```bash
cd apps/web && npx vitest run tests/ui/app-shell.test.tsx
```

- [ ] **Step 3: `use-sidebar.ts` yaz**

```ts
import { useCallback, useState } from 'react';

const ANAHTAR = 'anaokulu_sidebar_gizli';

export function useSidebar(): { gizli: boolean; degistir: () => void } {
  const [gizli, setGizli] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ANAHTAR) === 'true';
    } catch {
      return false;
    }
  });

  const degistir = useCallback(() => {
    setGizli((onceki) => {
      const sonraki = !onceki;
      try {
        localStorage.setItem(ANAHTAR, String(sonraki));
      } catch {
        // Yazılamazsa yalnız bu oturumda geçerli.
      }
      return sonraki;
    });
  }, []);

  return { gizli, degistir };
}
```

- [ ] **Step 4: AppShell'i güncelle**

Masaüstü `<aside>`'ı gizlenebilir yap (İlkadım: tam gizleme, ikon-only DEĞİL):

```tsx
<aside
  className={cn(
    'hidden shrink-0 overflow-hidden transition-all duration-300 ease-in-out md:block',
    gizli ? 'md:w-0' : 'md:w-64',
  )}
>
  <Sidebar />
</aside>
```

`useSidebar()` AppShell'de çağrılır; `gizli`/`degistir` Topbar'a prop olarak geçirilir.

- [ ] **Step 5: Topbar'ı güncelle**

Masaüstünde menü düğmesi ekle (mevcut mobil Sheet düğmesi KORUNUR):

```tsx
<Button
  variant="ghost"
  size="icon"
  onClick={degistir}
  aria-label={gizli ? LAYOUT_METIN.menu.ac : LAYOUT_METIN.menu.kapat}
  className="hidden md:inline-flex"
>
  {gizli ? <Menu aria-hidden className="size-5" /> : <ChevronLeft aria-hidden className="size-5" />}
</Button>
```

Topbar zemini `bg-natural-surface-raised` KALIR — sidebar koyu olduğundan İlkadım'ın beyaz/koyu kontrastı kendiliğinden oluşur.

- [ ] **Step 6: Testler + kapılar (GREEN)**

```bash
cd apps/web && npm run lint && npm run typecheck && npm run test && npm run build && npm run check:bundle && npm run check:headers
```

- [ ] **Step 7: Commit**

```bash
git add apps/web/src apps/web/tests
git commit -m "feat(tasarim): sidebar gizleme + topbar kontrastı (İlkadım kabuk davranışı)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Görev 5: Yüzey dili — yastık kartlar, hover-büyüyen gölge, giriş animasyonları

**Files:**
- Modify: `apps/web/src/components/ui/card.tsx`
- Modify: `apps/web/src/components/ui/button.tsx` (yalnız radius)
- Modify: `apps/web/src/components/ui/dialog.tsx`, `sheet.tsx`, `dropdown-menu.tsx`, `popover.tsx` (radius)
- Modify: `apps/web/src/components/layout/page-container.tsx` (giriş animasyonu)
- Test: `apps/web/tests/ui/card.test.tsx`

**Interfaces:**
- Consumes: Görev 1 token'ları (`rounded-2xl`, `shadow-card-hover`, `hover-lift`, `animate-fadeIn`).

- [ ] **Step 1: Kart testini yaz (RED)**

```tsx
it('kart yastık köşeli ve hover’da yükselen gölgeye sahiptir', () => {
  const { container } = render(<Card>içerik</Card>);
  const kart = container.firstElementChild!;
  expect(kart.className).toMatch(/rounded-2xl/);
  expect(kart.className).toMatch(/hover-lift/);
});
```

- [ ] **Step 2: Testi koştur — düşmeli**

```bash
cd apps/web && npx vitest run tests/ui/card.test.tsx
```

- [ ] **Step 3: Card'ı güncelle**

`card.tsx`'teki temel sınıfta `rounded-xl` → `rounded-2xl`, `shadow-card` yanına `hover-lift hover:shadow-card-hover` ekle. Diyalog/sheet/popover/dropdown yüzeylerinde `rounded-xl` → `rounded-2xl` (yalnız köşe; gölge değişmez).

- [ ] **Step 4: Sayfa girişine animasyon**

`page-container.tsx` kök elemanına `animate-fadeIn` ekle (İlkadım: her sekme girişinde fadeIn).

- [ ] **Step 5: Testler + kapılar (GREEN)**

```bash
cd apps/web && npm run lint && npm run typecheck && npm run test && npm run build && npm run check:bundle && npm run check:headers
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/src apps/web/tests
git commit -m "feat(tasarim): yastık köşeler + hover-büyüyen gölge + giriş animasyonu

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Görev 6: İki temada tarama, showcase, design-guard ve doküman

**Files:**
- Modify: `apps/web/tests/design-guard.test.ts`
- Modify: `apps/web/src/routes/dev/showcase/*` (tema düğmesi + koyu önizleme)
- Modify: `teknik-mimari.md` (§9 revizyonu, §14 v1.1, §19 karar satırları)
- Test: `apps/web/tests/design-guard.test.ts`

- [ ] **Step 1: design-guard'ı güncelle**

`dark:` yasağı **KALIR** (token tabanlı tema kullanıyoruz — bileşenlerde `dark:` yazılmamalı). Yeni kural ekle: sidebar token'ları dışında ham `slate/emerald` vb. kullanılamaz (mevcut `RAW_COLOR_FAMILY` bunu zaten yakalar). `ARBITRARY_PX` istisnası GEREKMEZ — `--spacing-touch` ve `--spacing-badge` token'ları kullanıldı; bunu doğrulayan test ekle:

```ts
it('dokunmatik hedef ve rozet ölçüleri token ile yazılır (rastgele px yok)', () => {
  const sidebar = ALL_SOURCES['/src/components/layout/sidebar.tsx'];
  expect(sidebar).not.toMatch(/\[44px\]/);
  const badge = ALL_SOURCES['/src/components/layout/sidebar-badge.tsx'];
  expect(badge).not.toMatch(/\[18px\]/);
});
```

- [ ] **Step 2: Showcase'e tema düğmesi**

`/dev/showcase` sayfasının başına `<ThemeToggle />` ekle; token dökümü bölümüne koyu tema değerlerini de listele (mevcut tablo kalıbıyla).

- [ ] **Step 3: 30 ekranı iki temada tara**

Her rota için açık+koyu temada dört durumu gözle doğrula. Kontrol listesi — yollar `apps/web/src/routes/router.tsx`'ten AYNEN alınmıştır (rapora AYNEN yazılır): `/` · `/children` · `/children/new` · `/children/:childId` · `/children/:childId/edit` · `/classes` · `/classes/:classId` · `/attendance` · `/attendance/history` · `/reports/new` · `/reports/:childId/:date` · `/announcements` · `/announcements/new` · `/fees` · `/fees/plans` · `/lottery/applications` · `/lottery/draw` · `/lottery/results` · `/assistant` · `/settings/organization` · `/settings/members` · `/settings/subscription` · `/settings/privacy` · `/onboarding` · `/no-organization` · `/subscription-expired` · `/login` · `/register` · `/forgot-password` · `/reset-password` · `/verify-email` · `/invite/:token`.

Kontrast sorunu bulunan her ekran için düzeltmeyi TOKEN seviyesinde yap (tek tek ekran yaması DEĞİL) — aynı sorun başka ekranlarda da vardır.

- [ ] **Step 4: Doküman revizyonu**

`teknik-mimari.md` §9:
- "dark: YASAK (MVP tek tema)" → "İKİ TEMA: token tabanlı (`.dark` override); bileşenlerde `dark:` öneki YASAK — token'lar değişir, ekran kendiliğinden koyulaşır. Her ekran her iki temada 4-durum taramasından geçer."
- Yeni alt bölüm "§9.7 Menü kimliği": koyu sidebar, header bloğu, iki katman, kategori davranışı, rozet, footer — İlkadım'dan gelen kural seti (bu boşluk Aşama 4'te belgesizdi, kimlik bu yüzden kaybolmuştu).
- §9.2'ye yeni token'lar (display/mono font, gold, 2xl/3xl radius, shadow-card-hover, sidebar-*, spacing-touch/badge).

§14'e v1.1 bölümü: Dalga 0-4 tablosu. §19'a karar satırları: birebir dönüş · koyu tema geri (§9 revizyonu) · 21 sekme paritesi · veli portalı · sekme-sıralama v1.1'e ertelendi (İlkadım'da erişilemezdi).

- [ ] **Step 5: Kapılar + commit**

```bash
cd apps/web && npm run lint && npm run typecheck && npm run test && npm run build && npm run check:bundle && npm run check:headers
cd ../.. && npx supabase test db
git add -A
git commit -m "docs(mimari): §9 iki tema + menü kimliği revizyonu; design-guard ve showcase güncellendi

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

## Kabul ölçütü (Dalga 0)

Ürün açık VE koyu temada İlkadım kimliğini taşır: koyu-zeminli iki katmanlı sidebar (header bloğu + kategoriler + rozet + footer tema düğmesi), çift-font başlıklar, yastık kartlar, hover'da canlanan yüzeyler, sayfa girişlerinde fadeIn. Tüm mevcut ekranlar iki temada 4-durum temiz; kapılar (lint · typecheck · test · build · bundle ≤250KB · headers · pgTAP) yeşil.
