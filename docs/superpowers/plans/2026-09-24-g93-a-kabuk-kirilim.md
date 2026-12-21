# G93-A — Kabuk ve kırılım noktaları: sidebar eşiği `lg`, topbar düzeltmeleri, Stat taşması, gelir-gider grafiği, `ui-tarama` betiği — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet` (CLAUDE.md Orkestrasyon). Brainstorming sınıfı: **mimari** (spec var). Opus görevi iki Sonnet'e böler; önerilen bölümleme aşağıda (§Bölümleme). Adımlar `- [ ]` ile izlenir. Sonnet `npm run build` KOŞMAZ; yalnız `npx tsc --noEmit` + hedefli `npx vitest run <dosya>`; commit Fable'ındır.

**Hedef:** Tablet (768–1023 px) yerleşimini mobil kabuğa (hamburger + Sheet) almak, topbar'daki kırılmaları ve "+ + Yeni" hatasını gidermek, Stat büyük sayısını Nunito'ya taşıyıp taşmayı bitirmek, Genel Durum gelir-gider mini grafiğinin boş çizilme hatasını düzeltmek ve sonraki dalgaların kabul kapısı olacak `ui-tarama` betiğini depoya almak.

**Spec:** `docs/superpowers/specs/2026-09-24-g93-arayuz-cila-programi-design.md` — §1.1 R1, R3, R4, R6; §1.4 T1 (karar D2); §3 Dalga A kabul ölçütleri.

**Mimari:** Kalıcı sidebar `md`→`lg` (Tailwind sınıf değişimi; `useSidebar`/`inert` mantığı aynı). Topbar'da yalnız sınıf ve metin düzeltmeleri. `Stat` değeri `font-display tabular-nums` + duyarlı boyut. Mini grafik ay sarmalayıcısına `h-full`, tümü sıfırken boş metin. `apps/web/scripts/ui-tarama.mjs` Playwright ile rol × rota × genişlik ölçümü ve tam-sayfa görüntü üretir (`npm run ui:tara`).

**Tech:** React 19, Tailwind v4.3 (token'lar `app.css`), Radix Sheet, Vitest + Testing Library, Playwright (`@playwright/test` devDependency, tarayıcılar kurulu), Node 24.

## Küresel Kısıtlar

- Ham hex, `[NNpx]`, `dark:`, ham Tailwind renk ailesi, `bg-white`, `font-black/extrabold`, `tracking-wide(r)` YASAK (`tests/design-guard.test.ts`). `caption` + `font-bold` birlikte YASAK.
- Ekranda görünen metin yalnız `messages.ts` üzerinden; koda gömülü Türkçe yok.
- Yeni npm bağımlılığı YOK. `app.css` token/utility eklenmez (bu dalgada gerek yok).
- Boşluk sözleşmesi: bölüm-arası `gap-6`, kart içi `gap-4`, satır içi `gap-2`/`gap-3`; `space-y-*` yeni kodda kullanılmaz.
- Sidebar kimliği (§9.7), renk token'ları, rota/URL'ler DEĞİŞMEZ. Masaüstü (≥ 1024) görünümü birebir korunur.
- Testlerde `md:` → `lg:` düzeltmesi dışında mevcut sözleşmeler korunur; silinen test YOK.
- Commit'leri Fable atar; tipler `feat|fix|test|docs|refactor|chore`.

## İnceleme Odağı

1. **1023 vs 1024 px sınırı:** 1023'te `aside` gizli + hamburger görünür; 1024'te `aside` görünür + hamburger gizli. → A1 test: sınıf dizisinde `lg:block`/`lg:hidden` var, `md:block`/`md:hidden` YOK; Fable Playwright'ta 1023/1024 ölçer.
2. **Kayıtlı "gizli" tercihi lg'de:** `localStorage` "true" ile `aside` `lg:w-0` + `inert`; tablet Sheet bu tercihten etkilenmez (Sheet ayrı state). → A1 mevcut inert testleri `lg:` ile korunur.
3. **Tablet Sheet'inde dokunma yüksekliği:** Sidebar öğeleri 768–1023'te `min-h-touch` kalmalı → `md:min-h-0` → `lg:min-h-0` (4 yer); A1 test: `sidebar.tsx` kaynağında `md:min-h-0` 0 kez.
4. **Uzun metin değerli Stat** ("1 görevde · 0 izinli", `-₺6.150,50`): sarar, kartı taşmaz → A3 test: değer sınıfı `min-w-0` + `break-words` içerir; Fable 375'te muhasebe panosunu ölçer.
5. **Yalnız-gider ayı / tümü sıfır:** gelir 0 iken çubuk `height: 0%` ama sarmalayıcı `h-full`; tüm aylar sıfırsa grafik yerine boş metin. → A4 birim testi iki durumu da pinler.

---

## Bölümleme (Opus için öneri — dosya ayrıklığı)

| Sahip | Başlık | Dosyalar |
|---|---|---|
| **Sonnet-A** | Kabuk: sidebar eşiği + topbar + doküman | `apps/web/src/components/layout/app-shell.tsx`, `topbar.tsx`, `sidebar.tsx`, `quick-actions.tsx`, `messages.ts`, `apps/web/tests/ui/layout.test.tsx`, `teknik-mimari.md` (§10.6 tablosu + §9.2 tipografi satırına tek cümle) |
| **Sonnet-B** | Stat + mini grafik + tarama betiği | `apps/web/src/components/ui/stat.tsx`, `apps/web/tests/ui/group3a.test.tsx`, `apps/web/src/features/dashboard/components/finans-bloklari.tsx`, `apps/web/src/features/dashboard/messages.ts`, `apps/web/tests/features/dashboard/finans-bloklari.test.tsx` (yeni), `apps/web/scripts/ui-tarama.mjs` (yeni), `apps/web/package.json` (yalnız `scripts.ui:tara`) |

Arayüz kesişimi yok (A ↔ B birbirinden hiçbir şey tüketmez). `teknik-mimari.md` yalnız A'da.

---

## Görev A1: Kalıcı sidebar eşiği `md` → `lg` (Sonnet-A)

**Dosyalar:**
- Değiştir: `apps/web/src/components/layout/app-shell.tsx:122-123`
- Değiştir: `apps/web/src/components/layout/topbar.tsx:167` (hamburger), `:213` (masaüstü menü düğmesi)
- Değiştir: `apps/web/src/components/layout/sidebar.tsx:95, :98, :213, :477` (`md:min-h-0` → `lg:min-h-0`)
- Test: `apps/web/tests/ui/layout.test.tsx:911, :940-953, :981`

**Arayüzler:** Üretilen: yok. Tüketilen: yok.

- [ ] **Adım 1: Testleri önce güncelle (kırmızı)** — `layout.test.tsx`'te `md:inline-flex` → `lg:inline-flex` (:911), `md:w-64`/`md:w-0` → `lg:w-64`/`lg:w-0` (:940-953, :981). Aynı describe'a yeni test ekle:

```tsx
it('G93-A — kalıcı sidebar eşiği lg: aside lg:block taşır, md:block TAŞIMAZ; hamburger lg:hidden, masaüstü düğmesi hidden lg:inline-flex', () => {
  const { container } = renderAppShell(); // dosyadaki mevcut yardımcı; adı farklıysa onu kullan
  const aside = container.querySelector('aside')!;
  expect(aside.className).toMatch(/\blg:block\b/);
  expect(aside.className).not.toMatch(/\bmd:block\b/);
  expect(aside.className).not.toMatch(/\bmd:w-64\b/);
  const hamburger = screen.getByRole('button', { name: LAYOUT_METIN.menu.ac });
  expect(hamburger.className).toMatch(/\blg:hidden\b/);
  expect(hamburger.className).not.toMatch(/\bmd:hidden\b/);
});
```

(Not: `menu.ac` etiketi iki düğmede olabilir — masaüstü düğmesi `gizli` iken de "Menüyü aç" der. Varsayılan durumda masaüstü düğmesi "Menüyü kapat" olduğundan `getByRole` tekil eşleşir; tekil değilse `getAllByRole(...).find(el => el.className.includes('lg:hidden'))` kullan.)

- [ ] **Adım 2: Kırmızı doğrula** — `cd apps/web && npx vitest run tests/ui/layout.test.tsx` → yeni test + `lg:` beklentili 3 test KIRMIZI.

- [ ] **Adım 3: Uygula**

`app-shell.tsx:122-123`:
```tsx
'hidden shrink-0 overflow-hidden transition-all duration-300 ease-in-out lg:block',
gizli ? 'lg:w-0' : 'lg:w-64',
```
Dosya başı yorumundaki (`:72`, `:79`, `:111`) `md:` sözcüklerini `lg:` yap (yorum; anlam korunur: "lg altında Sheet devralır").

`topbar.tsx:167`: `className="lg:hidden"` · `:213`: `className="hidden lg:inline-flex"` · `:75-76` ve `:206` yorumlarını `lg:` ile güncelle.

`sidebar.tsx`: dört `md:min-h-0` → `lg:min-h-0` (`:95`, `:98`, `:213`, `:477`); `:92` yorumu güncelle.

- [ ] **Adım 4: Yeşil doğrula** — `npx vitest run tests/ui/layout.test.tsx tests/ui/sidebar.test.tsx tests/components/app-shell.test.tsx` → hepsi yeşil. `npx tsc --noEmit` → 0.

- [ ] **Adım 5: Kaynak bekçisi** — `grep -n "md:min-h-0" apps/web/src/components/layout/sidebar.tsx` → 0 satır; `grep -n "md:block\|md:w-64\|md:w-0" apps/web/src/components/layout/app-shell.tsx` → yalnız yorum satırları ya da 0.

---

## Görev A2: Topbar düzeltmeleri — "Yeni" etiketi, kırılmayan düğmeler, sayaç görünürlüğü (Sonnet-A)

**Dosyalar:**
- Değiştir: `apps/web/src/components/layout/messages.ts:85` (`baslik: '+ Yeni'` → `'Yeni'`)
- Değiştir: `apps/web/src/components/layout/quick-actions.tsx:26-30`
- Değiştir: `apps/web/src/components/layout/topbar.tsx:158, :217-227, :244-252, :258-265`
- Test: `apps/web/tests/ui/layout.test.tsx` (Topbar describe, `:1142-1175` civarı)

**Arayüzler:** yok.

- [ ] **Adım 1: Testler (kırmızı)** — Topbar describe'ına ekle:

```tsx
it('G93-A — hızlı eylem düğmesi etiketi "Yeni" (çift artı yok) ve satır kırmaz', () => {
  renderTopbar(); // dosyadaki mevcut yardımcı
  const dugme = screen.getByRole('button', { name: LAYOUT_METIN.hizliEylem.aria });
  expect(dugme.textContent).not.toContain('+');
  expect(dugme.className).toMatch(/\bwhitespace-nowrap\b/);
});

it('G93-A — accounting rolünde Sabah/Öğle sayaçları render EDİLMEZ (veri olsa bile)', () => {
  renderTopbar({ role: 'accounting', sayaclar: { sabah: 2, ogle: 1 } }); // mevcut mock kalıbı: useOrganization + useShiftCounts
  expect(screen.queryByText(LAYOUT_METIN.sayac.sabah)).toBeNull();
});

it('G93-A — kısayol rozeti lg altında gizli (hidden lg:inline)', () => {
  renderTopbar();
  const kbd = screen.getByText(LAYOUT_METIN.arama.kisayol);
  expect(kbd.className).toMatch(/\bhidden\b/);
  expect(kbd.className).toMatch(/\blg:inline\b/);
  expect(kbd.className).not.toMatch(/\bmd:inline\b/);
});
```

Mevcut `'sayaçlar useShiftCounts verisiyle "Sabah: 2" / "Öğle: 1" render edilir'` (:1149) testi owner/admin rolüyle koşuyorsa aynen kalır; rolsüz koşuyorsa `role: 'owner'` ver.

- [ ] **Adım 2: Kırmızı doğrula** — `npx vitest run tests/ui/layout.test.tsx -t "G93-A"` → 3 test kırmızı.

- [ ] **Adım 3: Uygula**

`messages.ts:85`: `baslik: 'Yeni',` (aria `'Hızlı ekle'` aynen).

`quick-actions.tsx:26`: `<Button variant="secondary" size="md" aria-label={LAYOUT_METIN.hizliEylem.aria} className="gap-1.5 whitespace-nowrap">` — `Plus` ikonu kalır, etiket `hidden sm:inline` kalır.

`topbar.tsx`:
- `:158` kök: `'flex h-16 items-center justify-between gap-3 border-b … px-4'` (çocuklar arasına `gap-3`).
- `:165` sol blok: `<div className="flex min-w-0 items-center gap-3">`.
- `:217` okul adı: `hidden truncate … sm:inline` → `hidden min-w-0 truncate … sm:inline` (aynen + `min-w-0`).
- `:224` nav başlığı: `hidden min-w-0 items-center gap-2 truncate … lg:flex` (`sm:flex` → `lg:flex`; tablet'te yalnız okul adı kalır, başlık PageHeader'da zaten var).
- `:244` sayaç bloğu: `hidden items-center gap-4 … lg:flex` (`sm:flex` → `lg:flex`) ve koşul `sayaclar && sayacGorunur` — `const sayacGorunur = organization?.role === 'owner' || organization?.role === 'admin' || organization?.role === 'teacher';` (accounting/parent görmez). `:247`/`:251` `font-mono font-semibold` → `font-semibold tabular-nums` (D2: sayaçta mono yok).
- `:258` arama düğmesi: `className="shrink-0"`; `:262` kbd: `hidden … lg:inline` (`md:inline` → `lg:inline`), `whitespace-nowrap`.
- Sağ blok (`:242`): `<div className="flex shrink-0 items-center gap-2 sm:gap-4">`.
- Profil düğmesi (`:280` civarı) `<span className="hidden text-body text-natural-text sm:inline">{displayName}</span>` — 375'te ad gizlenir (avatar kalır), iki satıra kırılma biter.

- [ ] **Adım 4: Yeşil doğrula** — `npx vitest run tests/ui/layout.test.tsx tests/ui/kabuk-bildirim.test.tsx tests/components/hizli-eylemler-katalog.test.ts` → yeşil; `npx tsc --noEmit` → 0.

- [ ] **Adım 5: Grep kanıtı** — `grep -rn "'+ Yeni'" apps/web/src` → 0; `grep -n "font-mono" apps/web/src/components/layout/topbar.tsx` → 0.

---

## Görev A3: Stat değeri — Nunito + tabular rakam + taşmaz (Sonnet-B)

**Dosyalar:**
- Değiştir: `apps/web/src/components/ui/stat.tsx:36`
- Test: `apps/web/tests/ui/group3a.test.tsx:54-90` (Stat describe)

**Arayüzler:** `Stat` prop sözleşmesi DEĞİŞMEZ (`label/value/hint/tone/action`). `StatDelta` etkilenmez.

- [ ] **Adım 1: Test (kırmızı)** — Stat describe'ına ekle:

```tsx
it('G93-A — değer Nunito (font-display) + tabular-nums; mono DEĞİL; sarar ve taşmaz', () => {
  render(<Stat label="Toplam gider" value="-₺11.150,50" />);
  const value = screen.getByText('-₺11.150,50');
  expect(value.className).toMatch(/\bfont-display\b/);
  expect(value.className).toMatch(/\btabular-nums\b/);
  expect(value.className).not.toMatch(/\btabular-mono\b/);
  expect(value.className).toMatch(/\bmin-w-0\b/);
  expect(value.className).toMatch(/\bbreak-words\b/);
  expect(value.className).toMatch(/\btext-title\b/);
  expect(value.className).toMatch(/\bsm:text-display\b/);
});
```

Mevcut `expect(value.className).toContain('text-display')` (:59) `sm:text-display` ile hâlâ geçer — dokunma.

- [ ] **Adım 2: Kırmızı doğrula** — `npx vitest run tests/ui/group3a.test.tsx -t "G93-A"` → kırmızı.

- [ ] **Adım 3: Uygula** — `stat.tsx:36`:

```tsx
<p className={cn('mt-1 min-w-0 break-words font-display text-title font-bold tabular-nums sm:text-display', TONE_CLASSES[tone])}>{value}</p>
```

Dosya başı yorumundaki "tabular-mono İLK gerçek kullanımı" notunu güncelle: "G93-A (karar D2): değer Nunito + tabular-nums; mono yalnız kod/takip no/hash".

- [ ] **Adım 4: Yeşil doğrula** — `npx vitest run tests/ui/group3a.test.tsx tests/components/stat-delta.test.tsx tests/routes/dashboard.test.tsx` → yeşil; `npx tsc --noEmit` → 0.

---

## Görev A4: Gelir-gider mini grafiği — yükseklik hatası + tümü sıfırken boş metin (Sonnet-B)

**Dosyalar:**
- Değiştir: `apps/web/src/features/dashboard/components/finans-bloklari.tsx:20-32`
- Değiştir: `apps/web/src/features/dashboard/messages.ts:178-182` (`kurucu.finans.bos` anahtarı)
- Oluştur: `apps/web/tests/features/dashboard/finans-bloklari.test.tsx`

**Arayüzler:** `GelirGiderMiniGrafik({ ozet })` imzası aynı. Yeni i18n anahtarı: `DASHBOARD_METIN.kurucu.finans.bos: 'Son 12 ayda gelir ya da gider kaydı yok.'`

- [ ] **Adım 1: Test (kırmızı)** — yeni dosya:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GelirGiderMiniGrafik } from '../../../src/features/dashboard/components/finans-bloklari';
import { DASHBOARD_METIN } from '../../../src/features/dashboard/messages';

const ay = (ay: string, gelir: number, gider: number) => ({ ay, gelir, gider });

describe('GelirGiderMiniGrafik — G93-A', () => {
  it('ay sarmalayıcısı h-full taşır ve veri olan ayın çubuğu yüzde yükseklik alır', () => {
    render(<GelirGiderMiniGrafik ozet={{ aylik: [ay('2026-08', 0, 0), ay('2026-09', 5000, 0)] } as never} />);
    const sarmalayicilar = screen.getAllByTitle(/2026/);
    for (const el of sarmalayicilar) expect(el.className).toMatch(/\bh-full\b/);
    const gelirCubugu = screen.getByTitle(new RegExp(`^${DASHBOARD_METIN.kurucu.finans.gelir} \\(.*2026\\): `));
    expect(gelirCubugu.getAttribute('style')).toContain('height: 100%');
  });

  it('tüm aylar sıfırsa çubuk yerine boş metin gösterir', () => {
    render(<GelirGiderMiniGrafik ozet={{ aylik: [ay('2026-08', 0, 0), ay('2026-09', 0, 0)] } as never} />);
    expect(screen.getByText(DASHBOARD_METIN.kurucu.finans.bos)).toBeInTheDocument();
    expect(screen.queryAllByTitle(/2026/)).toHaveLength(0);
  });
});
```

(`FinanceSummary` tipinin diğer alanları için `as never`; `ayEtiketi` gerçek etiket üretir — `title` eşleşmesi regex ile.)

- [ ] **Adım 2: Kırmızı doğrula** — `npx vitest run tests/features/dashboard/finans-bloklari.test.tsx` → kırmızı (h-full yok, `bos` yok).

- [ ] **Adım 3: Uygula**

`messages.ts:178-182`:
```ts
finans: {
  baslik: 'Gelir-Gider (Son 12 Ay)',
  gelir: 'Gelir',
  gider: 'Gider',
  bos: 'Son 12 ayda gelir ya da gider kaydı yok.',
},
```

`finans-bloklari.tsx:20-32`: `const hepsiSifir = ozet.aylik.every((a) => a.gelir === 0 && a.gider === 0);` — `CardContent` içinde `hepsiSifir ? <p className="text-body text-natural-text-secondary">{K.bos}</p> : (<div className="flex h-24 items-end gap-2"> … )`; ay sarmalayıcısı: `className="flex h-full flex-1 items-end gap-0.5"`. Gösterge (`Gelir`/`Gider` noktaları) yalnız grafik varken.

- [ ] **Adım 4: Yeşil doğrula** — `npx vitest run tests/features/dashboard/finans-bloklari.test.tsx tests/routes/dashboard.test.tsx` → yeşil; `npx tsc --noEmit` → 0.

---

## Görev A5: `ui-tarama` betiği depoya (Sonnet-B)

**Dosyalar:**
- Oluştur: `apps/web/scripts/ui-tarama.mjs`
- Değiştir: `apps/web/package.json:15` — `"check:headers"` satırından sonra `"ui:tara": "node scripts/ui-tarama.mjs"` (virgül düzeni).

**Arayüzler:** CLI: `npm run ui:tara [-- --rol=yonetici,veli --w=375,768,1280 --base=http://127.0.0.1:5173 --cikti=test-results/ui-tarama]`. Çıktı: `<cikti>/<rol>/<slug>-<w>.jpeg` + `<cikti>/metrics.json` + `<cikti>/ozet.txt`. Çıkış kodu her zaman 0 (kapı kararı Fable'ın). Dev sunucusu **Fable** koşturur (betik sunucu başlatmaz; `--base` erişilemezse anlaşılır hata + çıkış 1).

- [ ] **Adım 1: Betiği yaz** — aşağıdaki içerik birebir temel; `argv` ayrıştırma + `ozet.txt` üretimi eklenir:

```js
// apps/web/scripts/ui-tarama.mjs — G93 arayüz taraması: rol × rota × genişlik ölçümü + tam-sayfa görüntü.
// Kullanım: npm run ui:tara -- --rol=yonetici,ogretmen,muhasebe,veli,anonim --w=375,768,1280 --base=http://127.0.0.1:5173
// Çıktı: test-results/ui-tarama/<rol>/<slug>-<w>.jpeg + metrics.json + ozet.txt (gitignore: test-results/).
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const arg = (ad, varsayilan) => {
  const e = process.argv.find((x) => x.startsWith(`--${ad}=`));
  return e ? e.slice(ad.length + 3) : varsayilan;
};
const BASE = arg('base', 'http://127.0.0.1:5173');
const OUT = path.resolve(arg('cikti', 'test-results/ui-tarama'));
const ROL_SEC = arg('rol', 'yonetici,ogretmen,muhasebe,veli,anonim').split(',');
const GENISLIKLER = arg('w', '375,768,1280').split(',').map(Number);
const PASS = 'DemoOkul2026!'; // supabase/seed.sql demo hesapları
const VIEWPORTS = { 375: { w: 375, h: 812 }, 768: { w: 768, h: 1024 }, 1024: { w: 1024, h: 768 }, 1280: { w: 1280, h: 800 } };

const ROLLER = {
  yonetici: { email: 'demo-mudur@ornek.local', kart: 'Yönetici', rotalar: [
    '/', '/children', '/children/new', '/children/import', '/classes', '/attendance', '/attendance/history', '/attendance/alerts',
    '/reports/new', '/reports/analytics', '/announcements', '/announcements?sekme=olustur', '/announcements?sekme=incele',
    '/announcements?sekme=analitik', '/messages', '/calendar', '/fees', '/fees/plans', '/fees/receipts', '/finance/analytics',
    '/reminders/manual', '/staff', '/staff/import', '/leave', '/transport', '/transport?sekme=soforler', '/health', '/documents',
    '/guardians', '/branches', '/lottery/applications', '/lottery/applications/yeni', '/lottery/draw', '/lottery/results',
    '/lottery/prereg', '/assistant', '/settings/okul/bilgiler', '/settings/okul/hesaplar', '/settings/okul/kampusler',
    '/settings/okul/egitim-yili', '/settings/kayit/kvkk', '/settings/kayit/evrak', '/settings/kayit/on-kayit',
    '/settings/isleyis/gunluk-akis', '/settings/isleyis/devamsizlik', '/settings/abonelik/plan', '/settings/abonelik/destek',
    '/settings/hesabim', '/ozet/ogretmen', '/ozet/veli', '/portal/teacher', '/portal/teacher?sekme=mesajlar',
    '/portal/teacher?sekme=galeri', '/portal/teacher?sekme=ilac', '/portal/teacher?sekme=gelisim',
    '/portal/teacher?sekme=gunluk-akis', '__CHILD_DETAIL__', '__CLASS_DETAIL__' ] },
  ogretmen: { email: 'demo-ogretmen@ornek.local', kart: 'Öğretmen', rotalar: [
    '/', '/attendance', '/reports/new', '/portal/teacher', '/portal/teacher?sekme=mesajlar', '/children', '/classes', '/health',
    '/calendar', '/leave', '/documents' ] },
  muhasebe: { email: 'muhasebe-a@test.local', kart: 'Muhasebe', rotalar: [
    '/', '/children', '/fees', '/fees/plans', '/fees/receipts', '/finance/analytics', '/reminders/manual' ] },
  veli: { email: 'demo-veli@ornek.local', kart: 'Veli', rotalar: [
    '/portal/parent', '/portal/parent/gunluk-akis', '/portal/parent/mesajlar', '/portal/parent/duyurular',
    '/portal/parent/devamsizlik', '/portal/parent/odemeler', '/portal/parent/gelisim', '/portal/parent/saglik',
    '/portal/parent/evraklar', '/portal/parent/onaylar', '/portal/parent/servis', '/portal/parent/galeri', '/settings/hesabim' ] },
  anonim: { email: null, kart: null, rotalar: ['/login', '/register', '/forgot-password', '/on-kayit', '/admin/login', '/olmayan-sayfa'] },
};

const slug = (rota) => (rota.replace(/^\//, '').replace(/[\/?=&]/g, '_') || 'index').replace(/[0-9a-f-]{36}/, 'id');

// Sayfa içi ölçüm — tarayıcıda koşar.
const OLCUM = () => {
  const vw = window.innerWidth;
  const de = document.documentElement;
  const overflowEls = [];
  for (const el of document.querySelectorAll('main *, header *')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.right > vw + 2 && getComputedStyle(el).position !== 'fixed') {
      overflowEls.push(el.tagName.toLowerCase() + '.' + String(el.className || '').slice(0, 70));
      if (overflowEls.length > 6) break;
    }
  }
  const small = []; let smallCritical = 0;
  for (const el of document.querySelectorAll('button, a[href], [role=button], [role=tab], [role=menuitem], input:not([type=hidden]), select, textarea, [role=checkbox], [role=radio], [role=switch]')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (el.tagName === 'A' && getComputedStyle(el).display === 'inline') continue;
    if (r.height < 44) {
      const name = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 36);
      if (r.height < 32) smallCritical++;
      small.push(`${el.tagName.toLowerCase()} ${Math.round(r.width)}x${Math.round(r.height)} "${name}"`);
    }
  }
  const fonts = {}; const tiny = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode; if (!n.textContent.trim()) continue;
    const el = n.parentElement; if (!el) continue;
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const fs = Math.round(parseFloat(cs.fontSize)); fonts[fs] = (fonts[fs] || 0) + 1;
    if (fs < 12 && tiny.length < 8) tiny.push(n.textContent.trim().slice(0, 30));
  }
  const h1s = [...document.querySelectorAll('h1')].map((h) => h.textContent.trim().slice(0, 60));
  const headings = [...document.querySelectorAll('h1,h2,h3,h4')].map((h) => h.tagName + ':' + h.textContent.trim().replace(/\s+/g, ' ').slice(0, 50));
  const noName = [...document.querySelectorAll('button, a[href]')].filter((el) => {
    if (el.getBoundingClientRect().width === 0) return false;
    if (el.id && document.querySelector(`label[for="${el.id}"]`)) return false;
    return !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || el.textContent.trim() || el.querySelector('img[alt]:not([alt=""])') || el.querySelector('[aria-label]'));
  }).map((el) => el.outerHTML.slice(0, 80));
  const imgNoAlt = [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length;
  const pageDesc = document.querySelector('main h1 + p')?.textContent?.trim().slice(0, 160) || null;
  const uppercase = [...document.querySelectorAll('main *')].filter((el) => getComputedStyle(el).textTransform === 'uppercase' && el.children.length === 0 && el.textContent.trim()).map((el) => el.textContent.trim().slice(0, 30)).slice(0, 10);
  const asideGorunur = !!document.querySelector('aside') && getComputedStyle(document.querySelector('aside')).display !== 'none';
  return { hOverflow: de.scrollWidth > vw + 1, scrollWidth: de.scrollWidth, scrollHeight: de.scrollHeight, overflowEls, smallCount: small.length, smallCritical, small: small.slice(0, 14), fonts, tiny, h1s, headings: headings.slice(0, 45), noName: noName.slice(0, 6), imgNoAlt, pageDesc, uppercase, asideGorunur };
};

async function girisYap(browser, rol) {
  const ctx = await browser.newContext({ viewport: VIEWPORTS[1280], locale: 'tr-TR', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByRole('button', { name: new RegExp('^' + rol.kart) }).first().click();
  await page.getByRole('textbox', { name: /E-posta/ }).fill(rol.email);
  await page.getByRole('textbox', { name: /Şifre/ }).fill(PASS);
  await page.getByRole('button', { name: /Giriş Yap/ }).last().click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 });
  await page.waitForLoadState('networkidle').catch(() => {});
  const state = await ctx.storageState();
  await ctx.close();
  return state;
}

async function idBul(browser, state, listeRota, prefix) {
  const ctx = await browser.newContext({ storageState: state, viewport: VIEWPORTS[1280], locale: 'tr-TR', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}${listeRota}`);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(800);
  const href = await page.evaluate((p) => [...document.querySelectorAll(`a[href^="${p}/"]`)].map((x) => x.getAttribute('href')).find((h) => /\/[0-9a-f-]{36}/.test(h)) || null, prefix);
  await ctx.close();
  return href;
}

function ozetYaz(metrics) {
  const satirlar = [];
  for (const w of GENISLIKLER) {
    const rows = Object.entries(metrics).filter(([k, v]) => !v.hata && k.endsWith('@' + w));
    const tasma = rows.filter(([, v]) => v.hOverflow);
    const krit = rows.reduce((s, [, v]) => s + v.smallCritical, 0);
    const tiny = rows.filter(([, v]) => v.tiny.length);
    const h1 = rows.filter(([, v]) => v.h1s.length !== 1);
    satirlar.push(`@${w}: sayfa ${rows.length} | yatay taşma ${tasma.length} | <32px hedef ${krit} | <12px yazı sayfası ${tiny.length} | h1≠1 ${h1.length}`);
    for (const [k, v] of tasma) satirlar.push(`  TAŞMA ${k} sw=${v.scrollWidth} ${v.overflowEls[0] || ''}`);
    for (const [k, v] of h1) satirlar.push(`  H1 ${k} ${JSON.stringify(v.h1s)}`);
  }
  const hatalar = Object.entries(metrics).filter(([, v]) => v.hata);
  for (const [k, v] of hatalar) satirlar.push(`HATA ${k} ${v.hata}`);
  return satirlar.join('\n');
}

const metrics = {};
try { const r = await fetch(`${BASE}/login`); if (!r.ok) throw new Error(String(r.status)); }
catch (e) { console.error(`Sunucuya erişilemedi: ${BASE} (${e.message}). Önce dev sunucusunu başlat.`); process.exit(1); }
const browser = await chromium.launch();
mkdirSync(OUT, { recursive: true });
for (const rolAd of ROL_SEC) {
  const rol = ROLLER[rolAd]; if (!rol) { console.log('Bilinmeyen rol', rolAd); continue; }
  let state;
  try { state = rol.email ? await girisYap(browser, rol) : undefined; }
  catch (e) { console.error(`GİRİŞ HATASI ${rolAd}: ${e.message}`); continue; }
  let rotalar = rol.rotalar.slice();
  if (rotalar.includes('__CHILD_DETAIL__')) { const h = await idBul(browser, state, '/children', '/children'); rotalar = rotalar.map((r) => (r === '__CHILD_DETAIL__' ? h : r)).filter(Boolean); }
  if (rotalar.includes('__CLASS_DETAIL__')) { const h = await idBul(browser, state, '/classes', '/classes'); rotalar = rotalar.map((r) => (r === '__CLASS_DETAIL__' ? h : r)).filter(Boolean); }
  mkdirSync(path.join(OUT, rolAd), { recursive: true });
  for (const w of GENISLIKLER) {
    const vp = VIEWPORTS[w] || { w, h: 900 };
    const ctx = await browser.newContext({ storageState: state, viewport: { width: vp.w, height: vp.h }, locale: 'tr-TR', reducedMotion: 'reduce', isMobile: w < 500, hasTouch: w < 1024 });
    const page = await ctx.newPage();
    const consoleErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 120)); });
    for (const rota of rotalar) {
      const key = `${rolAd} ${rota} @${w}`;
      try {
        consoleErrors.length = 0;
        await page.goto(`${BASE}${rota}`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
        await page.waitForTimeout(700);
        const olcum = await page.evaluate(OLCUM);
        olcum.finalUrl = page.url().replace(BASE, '');
        olcum.consoleErrors = consoleErrors.slice(0, 3);
        metrics[key] = olcum;
        await page.screenshot({ path: path.join(OUT, rolAd, `${slug(rota)}-${w}.jpeg`), fullPage: true, type: 'jpeg', quality: 70 });
        console.log('OK', key, olcum.hOverflow ? 'TAŞMA' : '', `küçük:${olcum.smallCount}`, `h1:${olcum.h1s.length}`);
      } catch (e) {
        metrics[key] = { hata: e.message.slice(0, 200) };
        console.log('HATA', key, e.message.slice(0, 120));
      }
    }
    await ctx.close();
  }
}
await browser.close();
writeFileSync(path.join(OUT, 'metrics.json'), JSON.stringify(metrics, null, 1));
const ozet = ozetYaz(metrics);
writeFileSync(path.join(OUT, 'ozet.txt'), ozet);
console.log(ozet);
console.log('BİTTİ', Object.keys(metrics).length, 'ölçüm →', OUT);
```

- [ ] **Adım 2: Duman koşusu (kimliksiz, hızlı)** — dev sunucusu 5173'te koşarken: `cd apps/web && npm run ui:tara -- --rol=anonim --w=375` → çıktı `test-results/ui-tarama/anonim/login-375.jpeg` var, `metrics.json` ≥ 5 anahtar, `ozet.txt` `@375:` satırı var. (Sunucu yoksa çıkış 1 + anlaşılır mesaj — bunu da bir kez `--base=http://127.0.0.1:1` ile doğrula.)

- [ ] **Adım 3: Lint** — `npx eslint scripts/ui-tarama.mjs` → 0 hata (eslint yapılandırması `scripts/`'i kapsıyorsa; kapsamıyorsa "kapsam dışı" olarak raporla, dosyayı `eslint.config.js`'e EKLEME).

---

## Görev A6: Doküman — teknik-mimari §10.6 ve §9.2 (Sonnet-A)

**Dosyalar:** `teknik-mimari.md:6159-6167` (§10.6 tablo) ve `:5186` (§9.2 Tipografi satırı sonuna tek cümle).

- [ ] **Adım 1: §10.6 tablosunu güncelle**

```md
| Genişlik | Davranış |
|---|---|
| < 1024px | Sidebar gizli (hamburger → `Sheet`), tablolar kart listesine (< 768), formlar `Sheet` içinde (**REVİZYON 2026-09-24, G93-A:** kalıcı sidebar eşiği `md`→`lg`; 768–1023 tablet portresi mobil kabuğu kullanır — eski `md` eşiği içerik sütununu ~470 px'e sıkıştırıyordu, 95/95 rotada yatay taşma ölçüldü) |
| 768–1023px | **Öğretmenlerin ana cihazı.** Tam genişlik içerik + Sheet menü; yoklama ve günlük rapor kusursuz |
| ≥ 1024px | Müdürün ana cihazı; kalıcı sidebar (`lg:w-64`, gizlenince `lg:w-0` + `inert`), tablolar tam genişlik |
```

- [ ] **Adım 2: §9.2 Tipografi satırının sonuna ekle** — "**REVİZYON 2026-09-24, G93-A (kullanıcı kararı D2):** `Stat` büyük sayısı `font-display` (Nunito) + `tabular-nums`; `tabular-mono` yalnız kod/takip numarası/hash içindir — kalan 63 `tabular-mono` kullanımının sans-tabular'a taşınması Dalga B."

- [ ] **Adım 3: Doğrula** — `grep -n "G93-A" teknik-mimari.md` → 2 satır.

---

## Kabul Ölçütleri (Opus denetimi; Fable tarama kapısı)

1. `apps/web/src/components/layout/{app-shell,topbar,sidebar}.tsx` kod satırlarında (yorum dışı) `md:block|md:w-64|md:w-0|md:hidden|md:inline-flex|md:min-h-0|md:inline` → **0**; `lg:` karşılıkları var.
2. `tests/ui/layout.test.tsx` G93-A testleri (4) + mevcut aside/inert testleri yeşil; `npx vitest run tests/ui tests/components tests/routes/dashboard.test.tsx tests/features/dashboard` yeşil; `npx tsc --noEmit` 0.
3. `'+ Yeni'` dizesi `apps/web/src` altında yok; `LAYOUT_METIN.hizliEylem.baslik === 'Yeni'`; `topbar.tsx`'te `font-mono` yok; sayaç bloğu koşulu owner/admin/teacher.
4. `stat.tsx` değer sınıfı: `min-w-0 break-words font-display text-title font-bold tabular-nums sm:text-display` (tone sınıfı ayrıca); `tabular-mono` `stat.tsx`'te yok.
5. `finans-bloklari.tsx`: ay sarmalayıcısı `h-full`; `hepsiSifir` dalı `DASHBOARD_METIN.kurucu.finans.bos`; yeni test dosyası 2 test yeşil.
6. `apps/web/scripts/ui-tarama.mjs` var; `package.json` `scripts["ui:tara"] === "node scripts/ui-tarama.mjs"`; `npm run ui:tara -- --rol=anonim --w=375` → `test-results/ui-tarama/metrics.json` ≥ 5 anahtar, `ozet.txt` var (kanıt: komut + çıktı özeti).
7. `teknik-mimari.md`'de `G93-A` 2 satır (§10.6 + §9.2).
8. design-guard / token-showcase / h1-parite bekçileri yeşil (`npx vitest run tests/design-guard.test.ts tests/token-showcase-paritesi.test.ts tests/h1-parite-guard.test.ts`).

**Fable kapısı (kabul sonrası, commit öncesi):** `npm run build`, `npm run lint`, tam `npx vitest run`, `npm run ui:tara` (5 rol × 3 genişlik): 768'de yatay taşma **0/95**; 375'te muhasebe `/` Stat değerleri kart içinde; 1023/1024 sınırı Playwright ile.
