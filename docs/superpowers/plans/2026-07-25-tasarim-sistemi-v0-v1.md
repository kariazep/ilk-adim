# Tasarım Sistemi V0+V1 Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Onaylı tasarım sistemi spec'inin (docs/superpowers/specs/2026-07-25-tasarim-sistemi-design.md) V0 altyapısını (token'lar + Badge + design-guard + STYLE_GUIDE) kurmak ve V1 yüzeyini (veli + giriş) yeni sisteme göçürmek.

**Architecture:** Tailwind v4 `@theme` token katmanı genişler (5 tipografi boyutu + 5 yeni renk rolü); rozet görünümü tek `Badge` bileşeninde toplanır; `design-guard` testi göç-biten dosyalarda mikro-fontu ve bilinen-ihlalci ham renk sınıflarını kalıcı yasaklar. Göç dosya dosya mekanik dönüşümdür (eşleme tabloları bu planda).

**Tech Stack:** React 19 + TS, Tailwind v4 (`@theme`), vitest (node+jsdom), @testing-library/react (mevcut — a11y testleri kullanıyor), axe-core, lucide-react.

## Global Constraints

- Dal: `claude/preschool-security-audit-oo0pkj`; push serbest, merge yok. Commit'ler Türkçe + `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- **12px sert taban:** hiçbir yazı 12px altına inemez (rozet dahil). Gövde 15px (html taban zaten 15px — `index.css:92`, FAZ43).
- **Ölçek (onaylı Kompakt):** caption 12 / body 15 / subtitle 18 / title 24 / display 30. Ağırlık: 400/600 (+700 yalnız title/display).
- **Rozet:** yalnız `Badge` bileşeni; uppercase+tracking+mikro-font üçlüsü Badge dışında yasak. Bölüm başlığı ihtiyacı: `text-caption font-semibold text-natural-text-secondary` (normal harf).
- **Renk eşleme (tek yönlü):** slate/gray/stone metin → okunur ikincil içerik `text-natural-text-secondary`, sönük yardımcı `text-natural-text-muted` · zemin/çerçeve → `bg-natural-surface[-raised]` / `border-natural-border-subtle` · sky → `semantic-info-*` (MEVCUT aile) · indigo/purple → `natural-sage*` (primary) ailesi · emerald/rose/amber → `semantic-success/danger/warning` (mevcut). `dark:` renk çiftleri token'a devrolur ve SİLİNİR.
- **SPEC SAPMASI (belgeli):** Spec §5.2 "AA'yı axe kırar" der; mevcut axe düzeneği jsdom'da `color-contrast`'ı bilinçli kapatır (`test/a11y-preauth.ui.test.tsx:19-20` — jsdom'da anlamsız). Kontrast güvencesi bu planda İKİ mekanizmayla sağlanır: (1) rol token'larının değerleri AA-ölçülü seçilir (Görev 1 adımında hesap zorunlu), (2) design-guard göç-biten dosyalarda bilinen-ihlalci sınıfları (`text-slate-400`, `text-gray-400`, `text-stone-400`) yasaklar. Axe yapı/rol/etiket denetimini sürdürür.
- i18n metinlerine DOKUNULMAZ (yalnız stil). KRT-7 ve mevcut davranış sözleşmeleri korunur.
- Kapı (her görevde): `npm run lint && npm run test:unit && npm run test:ui && npm run build`; Görev 7'de + bundle bütçesi (`node scripts/check-bundle-budget.mjs`) — entry gzip artışı ≤1 kB (referans: 169.0 kB).

---

### Görev 1: Tipografi boyut token'ları + rol renk token'ları (V0)

**Files:**
- Modify: `src/index.css` (@theme bloğu :17-86; --theme-* değişken bölümleri — light `:root` ve `.dark` blokları; "SYSTEM-WIDE TYPOGRAPHY CONTROLS" yorumu :88+)

**Interfaces:**
- Produces (Tailwind sınıfları — sonraki TÜM görevler bunları kullanır): `text-caption` (12px/1.4) · `text-body` (15px/1.5) · `text-subtitle` (18px/1.4) · `text-title` (24px/1.3) · `text-display` (30px/1.2); renk: `text-natural-text-secondary`, `bg-natural-surface`, `bg-natural-surface-raised`, `border-natural-border-subtle`, `text-semantic-warning-strong` (+bg/border varyantları Tailwind v4 otomatik).

- [ ] **Step 1: Tipografi token'ları** — `src/index.css` @theme bloğuna (`--animate-fade-in-up` satırından sonra) ekle:

```css
  /* DALGA-T — Anlamsal tipografi ölçeği (Kompakt: 12/15/18/24/30; spec §2).
     Ham text-[Npx] YENİ kodda yasak; design-guard testi göç biten dosyalarda
     zorlar. subtitle+ boyutları @layer overrides'daki display-font eşlemesine
     ek olarak Nunito alır (aşağıdaki [class*=...] genişletmesi). */
  --text-caption: 12px;
  --text-caption--line-height: 1.4;
  --text-body: 15px;
  --text-body--line-height: 1.5;
  --text-subtitle: 18px;
  --text-subtitle--line-height: 1.4;
  --text-title: 24px;
  --text-title--line-height: 1.3;
  --text-display: 30px;
  --text-display--line-height: 1.2;
```

- [ ] **Step 2: Display-font eşlemesini genişlet** — `@layer overrides` içindeki başlık font ailesi seçicisine (`index.css:109-113`) yeni sınıfları ekle: `[class*="text-subtitle"], [class*="text-title"], [class*="text-display"]` (mevcut seçici listesinin sonuna virgülle).

- [ ] **Step 3: Rol renk değişkenleri** — index.css'te `--theme-text-muted`'ın TANIMLANDIĞI light (`:root`/tema bloğu) ve `.dark` bölümlerini bul (grep `--theme-text-muted:`); her iki bölüme 5 yeni değişken ekle. Değerleri yazmadan ÖNCE kontrastı hesapla ve yorumda göster (komut: `node -e` WCAG relative-luminance — H2 dalgasındaki wave-h2-report.md'de hazır snippet var, aynen kullan):

```css
  /* DALGA-T rol token'ları (spec §3). Kontrastlar hesaplı (yorumda), AA hedefli. */
  --theme-text-secondary: #44544A;      /* vs --theme-bg beyazımsı zemin: ≥7:1 hedef, hesapla-doğrula */
  --theme-surface: #F6F3ED;             /* kart-altı zemin */
  --theme-surface-raised: #FFFFFF;      /* yükseltilmiş kart */
  --theme-border-subtle: #E9E4DC;
  --theme-warning-strong: #92400E;      /* amber-800 eşdeğeri; beyazda ≥4.5 doğrula */
```

  `.dark` bölümüne koyu karşılıkları (aynı adlar; secondary açık-yeşilimsi gri ≥7:1 koyu zeminde; surface koyu yüzeyler; hesapla-doğrula). Sonra @theme bloğuna Tailwind eşlemeleri:

```css
  --color-natural-text-secondary: var(--theme-text-secondary);
  --color-natural-surface: var(--theme-surface);
  --color-natural-surface-raised: var(--theme-surface-raised);
  --color-natural-border-subtle: var(--theme-border-subtle);
  --color-semantic-warning-strong: var(--theme-warning-strong);
```

  NOT: `info` rolü İÇİN YENİ TOKEN YOK — mevcut `semantic-info-*` ailesi (index.css:80-84) kullanılır; spec'in "6 rol" listesindeki info bu mevcut aileye bağlanmıştır.

- [ ] **Step 4: Tipografi-kontrol yorumunu hizala** — `index.css:88` "SYSTEM-WIDE TYPOGRAPHY CONTROLS" bloğunun başına tek yorum satırı: yeni ölçeğin kaynağının @theme token'ları olduğu, 12px-altının design-guard ile yasaklandığı.

- [ ] **Step 5: Kapı + commit**

```bash
npm run lint && npm run build
git add src/index.css
git commit -m "feat(tasarim): tipografi ölçeği ve rol renk token'ları (Dalga T V0)"
```

(Görsel doğrulama: `npm run dev` ile bir ekranda `text-title`/`text-caption` sınıflarını elle deneme İSTEĞE BAĞLI — token üretimi build'de kanıtlanır.)

---

### Görev 2: Badge bileşeni + attendanceBadge token bağlama (V0)

**Files:**
- Create: `src/components/ui/Badge.tsx`
- Modify: `src/utils/attendanceBadge.ts` (cls değerleri token sınıflarına)
- Test: `test/badge.ui.test.tsx` (yeni, RTL), `test/attendanceBadge.unit.test.ts` (beklentiler güncellenir)

**Interfaces:**
- Produces: `Badge` — `{ tone: 'success'|'info'|'warning'|'danger'|'neutral'; icon?: LucideIcon; dense?: boolean; className?: string; children: ReactNode }`. `BADGE_TONE_CLASSES: Record<BadgeTone, { pill: string; dot: string }>` export'u (attendanceBadge bağlar).
- Consumes: Görev 1 token sınıfları; mevcut `semantic-*` aileleri.

- [ ] **Step 1: Başarısız RTL testi** — `test/badge.ui.test.tsx`:

```tsx
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Check } from 'lucide-react';
import Badge from '../src/components/ui/Badge';

describe('Badge', () => {
  it('pill modunda metni ve ton sınıfını basar; uppercase KULLANMAZ', () => {
    render(<Badge tone="success" icon={Check}>Geldi</Badge>);
    const el = screen.getByText('Geldi');
    const badge = el.closest('span[data-badge]')!;
    expect(badge.className).toContain('text-caption');
    expect(badge.className).not.toMatch(/uppercase|tracking-wider/);
    expect(badge.className).toContain('semantic-success');
  });

  it('dense modunda pill yerine nokta basar', () => {
    render(<Badge tone="danger" dense>Devamsız</Badge>);
    const badge = screen.getByText('Devamsız').closest('span[data-badge]')!;
    expect(badge.querySelector('[data-badge-dot]')).not.toBeNull();
    expect(badge.className).not.toContain('rounded-full border');
  });

  it('ikon dekoratiftir (aria-hidden)', () => {
    render(<Badge tone="info" icon={Check}>Geç geldi</Badge>);
    const svg = screen.getByText('Geç geldi').closest('span[data-badge]')!.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
  });
});
```

- [ ] **Step 2: FAIL doğrula** — `npm run test:ui -- badge` → "Cannot find module".

- [ ] **Step 3: Badge'i yaz** — `src/components/ui/Badge.tsx`:

```tsx
// src/components/ui/Badge.tsx
//
// DALGA-T — Projenin tek rozet bileşeni (spec §4, görselde onaylı "yumuşak
// dolgu"). Rozet görünümü YALNIZ burada yaşar: 12px (text-caption) / 600 /
// normal harf; uppercase+tracking-wider Badge dışında da içinde de YASAK.
// dense: pill yerine nokta+metin (yoğun tablo hücreleri).

import React from 'react';
import type { LucideIcon } from 'lucide-react';

export type BadgeTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

/** attendanceBadge.ts ve diğer eşleme katmanları bu sözlüğe bağlanır. */
export const BADGE_TONE_CLASSES: Record<BadgeTone, { pill: string; dot: string }> = {
  success: { pill: 'bg-semantic-success-bg text-semantic-success border-semantic-success/25', dot: 'bg-semantic-success' },
  info:    { pill: 'bg-semantic-info-bg text-semantic-info-text border-semantic-info-border', dot: 'bg-semantic-info-strong' },
  warning: { pill: 'bg-semantic-warning-bg text-semantic-warning border-semantic-warning/25', dot: 'bg-semantic-warning' },
  danger:  { pill: 'bg-semantic-danger/10 text-semantic-danger border-semantic-danger/25', dot: 'bg-semantic-danger' },
  neutral: { pill: 'bg-semantic-neutral-bg text-semantic-neutral border-natural-border-subtle', dot: 'bg-semantic-neutral' },
};

interface BadgeProps {
  tone: BadgeTone;
  icon?: LucideIcon;
  dense?: boolean;
  className?: string;
  children: React.ReactNode;
}

export default function Badge({ tone, icon: Icon, dense = false, className = '', children }: BadgeProps) {
  const t = BADGE_TONE_CLASSES[tone];
  if (dense) {
    return (
      <span data-badge className={`inline-flex items-center gap-1.5 text-caption font-semibold text-natural-text ${className}`}>
        <span data-badge-dot aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${t.dot}`} />
        {children}
      </span>
    );
  }
  return (
    <span data-badge className={`inline-flex items-center gap-1 text-caption font-semibold rounded-full border px-2.5 py-0.5 ${t.pill} ${className}`}>
      {Icon ? <Icon size={12} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}
```

  (Ton sınıflarındaki semantic-* adlarını `src/index.css:72-85`'teki GERÇEK token adlarıyla doğrula — ör. `semantic-info-text`/`semantic-info-border` mevcut; uymayan varsa gerçek ada çevir ve testte de aynı adı bekle.)

- [ ] **Step 4: PASS doğrula** — `npm run test:ui -- badge`.

- [ ] **Step 5: attendanceBadge'i bağla** — `src/utils/attendanceBadge.ts`: `cls` alanının değerlerini Badge ton sınıflarıyla hizala — dönüş tipine `tone: 'success'|'info'|'warning'|'danger'` alanı EKLE ('Burada'→success, 'Geç'→info, 'İzinli'→warning, 'Yok'→danger); `cls` GEÇİŞ DÖNEMİ için kalır (mevcut tüketiciler bozulmaz) ama değerleri token ailesine çevrilir (ham `emerald-500/10` yerine `semantic-success-bg` vb.). `test/attendanceBadge.unit.test.ts` beklentilerini yeni değerlere güncelle + `tone` alanı assert'leri ekle ('Geç'≠'İzinli' regresyon testi `tone` üzerinden de: info≠warning).

- [ ] **Step 6: Kapı + commit** — `npm run lint && npm run test:unit && npm run test:ui && npm run build`; `git add src/components/ui/ src/utils/attendanceBadge.ts test/badge.ui.test.tsx test/attendanceBadge.unit.test.ts && git commit -m "feat(tasarim): Badge bileşeni (yumuşak dolgu + dense) ve attendanceBadge ton bağlaması"`.

---

### Görev 3: design-guard testi + STYLE_GUIDE (V0)

**Files:**
- Create: `test/design-guard.ui.test.ts`, `docs/arsiv/eski-uygulama/STYLE_GUIDE.md`

**Interfaces:**
- Produces: `MIGRATED_FILES: string[]` listesi (test dosyasının başında; sonraki görevler dosya ekler). Yasak desenler: `/text-\[(8|9|10|11)px\]/` ve `/text-(slate|gray|stone)-400(?![0-9])/`.

- [ ] **Step 1: Testi yaz (kendi kendini kanıtlayan)** — `test/design-guard.ui.test.ts`:

```ts
// test/design-guard.ui.test.ts
//
// DALGA-T güvenlik ağı (spec §5): göçü BİTEN dosyalarda 12px-altı arbitrary
// font ve bilinen-ihlalci ham metin renkleri YASAK. Liste her göç dalgasında
// genişler; V3 sonunda tüm src/ kapsanır. Liste dışı dosyalar bilgi amaçlı
// sayılır (kırmaz) — çıktıdaki sayaç, kalan borcu izlemek içindir.
import { describe, it, expect } from 'vitest';

const ALL_SOURCES = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Göçü tamamlanan dosyalar — her dalga kapanışında genişletilir. */
const MIGRATED_FILES: string[] = [
  '/src/components/ui/Badge.tsx',
  '/src/utils/attendanceBadge.ts',
];

const MICRO_FONT = /text-\[(?:8|9|10|11)px\]/;
const BANNED_TEXT_COLORS = /text-(?:slate|gray|stone)-400(?![0-9])/;

describe('design-guard (Dalga T)', () => {
  it('göç-biten dosyalarda 12px-altı font yok', () => {
    const violations = MIGRATED_FILES.flatMap((f) =>
      ALL_SOURCES[f] === undefined ? [`${f}: DOSYA BULUNAMADI (listeyi güncelle)`] :
      MICRO_FONT.test(ALL_SOURCES[f]) ? [`${f}: mikro-font`] : []
    );
    expect(violations).toEqual([]);
  });

  it('göç-biten dosyalarda yasak ham metin rengi yok', () => {
    const violations = MIGRATED_FILES.filter((f) => ALL_SOURCES[f] && BANNED_TEXT_COLORS.test(ALL_SOURCES[f]));
    expect(violations).toEqual([]);
  });

  it('bilgi: kalan borç sayacı (kırmaz)', () => {
    const debt = Object.entries(ALL_SOURCES).filter(([f, src]) => !MIGRATED_FILES.includes(f) && MICRO_FONT.test(src)).length;
    // eslint-disable-next-line no-console
    console.info(`[design-guard] mikro-font borcu olan dosya sayısı: ${debt}`);
    expect(debt).toBeGreaterThanOrEqual(0);
  });

  it('guard mekanizması gerçekten yakalar (öz-test)', () => {
    expect(MICRO_FONT.test('className="text-[9px] uppercase"')).toBe(true);
    expect(MICRO_FONT.test('className="text-[12px]"')).toBe(false);
    expect(BANNED_TEXT_COLORS.test('text-slate-400')).toBe(true);
    expect(BANNED_TEXT_COLORS.test('text-slate-4000')).toBe(false);
  });
});
```

- [ ] **Step 2: Koş** — `npm run test:ui -- design-guard`. Beklenen: PASS (Badge/attendanceBadge zaten temiz; öz-test mekanizmayı kanıtlar). Badge dosyalarından biri ihlalliyse önce onu düzelt (bu, testin işe yaradığının canlı kanıtıdır — raporla).

- [ ] **Step 3: STYLE_GUIDE.md** — `docs/arsiv/eski-uygulama/STYLE_GUIDE.md` (tek sayfa):

```markdown
# Stil Kılavuzu (Dalga T) — Tek Sayfa

**Spec:** docs/superpowers/specs/2026-07-25-tasarim-sistemi-design.md

## Tipografi (Kompakt ölçek)
| Sınıf | Boyut | Kullanım |
|---|---|---|
| text-caption | 12px | etiket, yardımcı, rozet, tablo meta |
| text-body | 15px | gövde (varsayılan) |
| text-subtitle | 18px | kart/bölüm başlığı (Nunito 600) |
| text-title | 24px | sayfa başlığı (Nunito 700) |
| text-display | 30px | vurgu sayı/karşılama (Nunito 700) |

Ağırlık: 400/600 (+700 yalnız title/display). **`text-[Npx]` yazma** — design-guard kırar.
`font-mono` yalnız sayı/kimlik-no/kod.

## Renk rolleri
Okunur ikincil metin → `text-natural-text-secondary` · sönük yardımcı/meta → `text-natural-text-muted`
Zemin → `bg-natural-surface` / `bg-natural-surface-raised` · ince çerçeve → `border-natural-border-subtle`
Durum → `semantic-success / info / warning / danger` aileleri · **slate/gray/stone/sky/indigo/purple ham kullanımı yeni kodda yasak.**
`dark:` renk çifti YAZMA — token koyu temayı kendisi yönetir.

## Rozet
Yalnız `<Badge tone icon? dense?>` (src/components/ui/Badge.tsx). uppercase + tracking-wider + mikro-font üçlüsü HER YERDE yasak.
Bölüm başlığı: `text-caption font-semibold text-natural-text-secondary` (normal harf).

## Dokunma
Kiosk yüzeyinde etkileşimli öğe ≥44px; başka yüzeyde WCAG 24px yeterli.
```

- [ ] **Step 4: Kapı + commit** — `npm run lint && npm run test:ui && npm run test:unit && npm run build`; `git add test/design-guard.ui.test.ts docs/arsiv/eski-uygulama/STYLE_GUIDE.md && git commit -m "feat(tasarim): design-guard güvenlik ağı testi + STYLE_GUIDE (V0 kapanış)"`.

---

### Görev 4: V1 göçü — AuthGate + SchoolOnboarding

**Files:**
- Modify: `src/components/AuthGate.tsx`, `src/components/SchoolOnboarding.tsx`
- Modify: `test/design-guard.ui.test.ts` (MIGRATED_FILES'a 2 dosya)

**Interfaces:**
- Consumes: Görev 1 token sınıfları, Görev 2 Badge, Görev 3 guard listesi. Axe kapsamı ZATEN VAR (`test/a11y-preauth.ui.test.tsx` her ikisini de tarar) — yeni axe işi yok.

- [ ] **Step 1: Envanter** — `grep -n "text-\[\(8\|9\|10\|11\)px\]\|uppercase\|tracking-wider\|text-slate-\|text-gray-\|text-stone-\|indigo\|purple\|sky-" src/components/AuthGate.tsx src/components/SchoolOnboarding.tsx` → sayıları rapora yaz (dönüşüm sonrası sıfırlanacak taban).

- [ ] **Step 2: Mekanik dönüşüm** — Global Constraints'teki eşleme tablosuna göre, şu üç temsili kalıpla (dosyadaki TÜM benzerlerine uygula):

```
ÖNCE: <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">GİRİŞ BİLGİLERİ</p>
SONRA: <p className="text-caption font-semibold text-natural-text-secondary">Giriş bilgileri</p>
       (metnin i18n ANAHTARI değişmez; uppercase kalktığı için Türkçe başlık düzeltmesi
        GÖRSEL değil — CSS uppercase'i kalkınca i18n metni zaten normal harfli)

ÖNCE: <span className="text-[9px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-600 border border-indigo-200 rounded px-2 py-0.5">BETA</span>
SONRA: <Badge tone="neutral">Beta</Badge>   (gerçek durum bilgisiyse; salt süsse SİL)

ÖNCE: <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
SONRA: <div className="bg-natural-surface-raised border border-natural-border-subtle">
```

  Kurallar: (a) i18n metnine dokunma; (b) 12px-altı HER kullanım text-caption'a (veya bağlam gövdeyse text-body) çıkar; (c) rozet-görünümlü her şey Badge'e veya caption-başlık desenine; (d) `dark:` renk çifti token'a devrederken SİL; (e) dekoratif ikon renklerine (slate-300 vb. süs) dokunma — yalnız METİN ve ZEMİN/ÇERÇEVE.

- [ ] **Step 3: Görsel doğrulama** — `npm run dev` ile iki ekranı açık+koyu temada gözle kontrol (giriş formu, kayıt sekmesi, onboarding sihirbaz adımları); bozulan hizalama/taşma varsa düzelt. Ekran görüntüsü alma Görev 7'de.

- [ ] **Step 4: Guard listesine ekle** — `MIGRATED_FILES`'a `'/src/components/AuthGate.tsx', '/src/components/SchoolOnboarding.tsx'`; `npm run test:ui -- design-guard` → PASS (ihlal kaldıysa test seni yakalar — düzelt).

- [ ] **Step 5: Kapı + commit** — tam kapı; `git commit -m "feat(tasarim): V1 göçü — AuthGate + SchoolOnboarding yeni ölçek/rollere taşındı"`.

---

### Görev 5: V1 göçü — PublicRegistrationForm

**Files:**
- Modify: `src/components/PublicRegistrationForm.tsx` (1.150 satır)
- Modify: `test/design-guard.ui.test.ts` (+1 dosya)

**Interfaces:** Görev 4 ile aynı kurallar/kalıplar (Step 2 tablosu BURADA DA geçerli — tekrarı: 12px-altı→caption/body; rozet→Badge/caption-başlık; slate-zemin→surface rolleri; dark: çifti sil; i18n dokunma; dekoratif ikon dokunma). Ek not: FAZ-V stepper token'ları (`natural-step-*`) ZATEN tokenli — onlara dokunma; axe kapsamı preauth testinde mevcut.

- [ ] **Step 1: Envanter** (Görev 4 Step 1 komutunun bu dosya için hali) → taban sayıları.
- [ ] **Step 2: Mekanik dönüşüm** (Görev 4 Step 2 kuralları A-E).
- [ ] **Step 3: Görsel doğrulama** — public form `?public_token` akışıyla açık temada (form sabit-açık zeminli — spec FAZ-V notu; koyu-mod pası bilinçli kapsam dışı).
- [ ] **Step 4: Guard listesi + PASS.**
- [ ] **Step 5: Kapı + commit** — `git commit -m "feat(tasarim): V1 göçü — PublicRegistrationForm"`.

---

### Görev 6: V1 göçü — ParentPortalPanel + Parent* kartları

**Files:**
- Modify: `src/components/ParentPortalPanel.tsx` + `src/components/attendance/ParentAbsenceNoticeCard.tsx`, `ParentAttendanceHistoryCard.tsx` + `src/components/kvkk/ParentDataRightsCard.tsx` + `src/components/aidat/ParentReceiptsCard.tsx` + `src/components/development/ParentDevelopmentCard.tsx` + ParentPortalPanel'in render ettiği diğer Parent* kartları (grep `Parent.*Card` importları — tam listeyi envanterde çıkar)
- Modify: `test/design-guard.ui.test.ts` (+tüm bu dosyalar)

**Interfaces:**
- Consumes: Badge (Görev 2) — bu görevde İLK gerçek durum-rozeti göçleri: `ParentAttendanceHistoryCard` yerel rozet span'ları → `<Badge tone={getAttendanceBadgeConfig(status).tone} dense>` (üst sayaç rozetleri pill, gün listesinde dense); `ParentAbsenceNoticeCard` Beklemede/Görüldü rozetleri → `<Badge tone="warning">Beklemede</Badge>` / `<Badge tone="success">Görüldü</Badge>` (mevcut i18n etiketleriyle).

- [ ] **Step 1: Envanter** — Parent* dosya listesi + mikro-font/ham-renk sayıları (ParentPortalPanel 44 mikro-font — denetim).
- [ ] **Step 2: Mekanik dönüşüm** (Görev 4 Step 2 kuralları A-E) + rozet göçleri (Interfaces'teki iki kart). `role="status"`/aria-label'lar Badge dışında, çağıran satırda KORUNUR (mevcut a11y sözleşmesi).
- [ ] **Step 3: Görsel doğrulama** — veli portalı tüm kartlar açık+koyu; karne görünümü (DailyReportCard V2'de — bu görevde ParentPortal İÇİNDEN görünen haliyle bozulmadığını sadece kontrol et, DOKUNMA).
- [ ] **Step 4: Axe kapsam kontrolü + attendanceBadge tüketici testi** — Önce `grep -n "ParentPortalPanel" test/a11y-*.ui.test.tsx`: veli portalı HİÇBİR axe testinde yoksa `test/a11y-views.ui.test.tsx`'e, o dosyanın mevcut mount desenini (sağlayıcılar + fixture) birebir izleyen bir `ParentPortalPanel` vakası ekle (`color-contrast` kapalı — mevcut yaklaşım; yapı/rol/etiket denetimi). Sonra `npm run test:unit -- attendanceBadge attendance` + `npm run test:ui`.
- [ ] **Step 5: Guard listesi + PASS; kapı + commit** — `git commit -m "feat(tasarim): V1 göçü — veli portalı ve Parent kartları; ilk Badge tüketicileri"`.

---

### Görev 7: V1 kapanışı — ekran görüntüleri, tam kapı, kayıt

**Files:**
- Create: `test/e2e/design-screenshots.spec.ts` (yalnız screenshot üretir; CI assert'i yok)
- Modify: `docs/arsiv/eski-uygulama/STYLE_GUIDE.md` (V1 kapsandı notu), `.superpowers/sdd/progress.md` (yerel SDD defteri — repoya dahil değildir) (kontrolör)

- [ ] **Step 1: Screenshot spec'i** — mevcut bir e2e spec'in (ör. `test/e2e/checkin.spec.ts`) login/seed desenini birebir kopyalayarak: giriş ekranı, veli portalı (seed veli), public form sayfalarının tam-sayfa görüntülerini `.superpowers/screens/v1-after/` klasörüne yaz (`page.screenshot({ fullPage: true, path: ... })`). Çalıştır: `npx playwright test test/e2e/design-screenshots.spec.ts`. (Önce-görüntüsü yoksa: `git stash` ile V1 öncesine dönmeden, PR diff'i + gözle koyu/açık doğrulama yeterli — screenshot'lar İNCELEME EKİ, kapı değil.)
- [ ] **Step 2: Tam kapı** — `npm run lint && npm run test:unit && npm run test:ui && npm run build && node scripts/check-bundle-budget.mjs` → entry gzip ≤170 kB (referans 169.0 + ≤1kB). `npx playwright test` (tam e2e — V1 yüzeyleri login akışlarını etkiler).
- [ ] **Step 3: STYLE_GUIDE'a "Kapsam: V0+V1 tamam (tarih), V2/V3 planları bekliyor" satırı; commit + design-guard borç sayacının ÖNCE/SONRA değerini rapora yaz** — `git commit -m "feat(tasarim): V1 kapanışı — ekran görüntüleri, kapı, kılavuz güncellemesi"`.

---

## Görev Bağımlılıkları

```
1 ─► 2 ─► 3 ─► 4 ─► 5 ─► 6 ─► 7   (tam sıralı; 4-5-6 aynı guard test dosyasına dokunduğundan paralelleştirme YOK)
```
