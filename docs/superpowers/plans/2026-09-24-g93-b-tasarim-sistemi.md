# G93-B — Tasarım sistemi: sekme erişilebilirliği + taşma göstergesi, `Button` dokunmatik boyutu + `dangerSecondary`, `CardTitle` h2, tabular rakam geçişi, eylem hiyerarşisi tüketicileri — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet` (CLAUDE.md Orkestrasyon). İki ayrı koşu: **B-1** (atomlar + testler + showcase + doküman) ve **B-2** (tüketiciler). B-2, B-1 commit'lenmeden başlamaz. Adımlar `- [ ]` ile izlenir. Sonnet `npm run build` KOŞMAZ; `npx tsc --noEmit` + hedefli `npx vitest run <dosya>`; commit Fable'ındır.

**Hedef:** Üç sekme dilini kurala bağlayıp sekme çubuklarını erişilebilir (rol/`aria-controls`/klavye) ve taşmada görünür (kenar solması + aktif sekmeyi görünür alana kaydırma) yapmak; `size="sm"` düğmeleri dokunmatikte 44 px'e çıkarmak; yıkıcı eylem hiyerarşisini (`dangerSecondary`) kurmak ve satır-düzeyi tüketicilere uygulamak; Onayla/Reddet çiftlerini doğru ağırlığa getirmek; başlık hiyerarşisinde `CardTitle`'ı `h2` yapmak; büyük sayı/para/sayaçlarda mono yerine tabular rakama geçmek (karar D2).

**Spec:** `docs/superpowers/specs/2026-09-24-g93-arayuz-cila-programi-design.md` — §1.2 B1–B3, §1.3 S1–S3, §1.4 T1 (D2), §3 Dalga B.

**Mimari:** Yalnız `components/ui` atomları + tüketici sınıf/prop değişimi. Yeni token yok; `app.css`'e dokunulmaz (Tailwind'in yerleşik `tabular-nums`, `pointer-coarse:`, `snap-x` utility'leri). Sekme taşma göstergesi: sarmalayıcıda kaydırma durumuna göre `data-tasma="sol|sag|iki|yok"` özniteliği + iki mutlak konumlu gradyan katmanı (`from-natural-surface to-transparent`, `pointer-events-none`).

**Tech:** React 19, Tailwind v4.3 (`pointer-coarse:` varyantı `node_modules/tailwindcss/dist/lib.js`'te doğrulandı), Radix Tabs, Vitest + Testing Library + user-event.

## Küresel Kısıtlar

- Ham hex, `[NNpx]`, `dark:`, ham renk ailesi, `bg-white`, `font-black/extrabold`, `tracking-wide(r)`, `caption`+`font-bold` YASAK (design-guard).
- Ekranda görünen metin yalnız `messages.ts`; yeni npm bağımlılığı YOK; `app.css` DEĞİŞMEZ (`tabular-mono` utility'si kalır — kod/takip no/hash için).
- Badge 5 tone sabit; kategori/kimlik etiketi semantic tone almaz.
- `Button` mevcut 4 varyant + 3 boyut sözleşmesi korunur (yalnız EKLEME).
- Testler: silinen test yok; başlık seviyesi düzeltmesi (`level: 3` → `level: 2`) yalnız `CardTitle` tüketen yerlerde.
- Commit'leri Fable atar.

## İnceleme Odağı

1. **Klavye ile sekme gezinmesi:** `SekmeCubugu`'nda ArrowRight/ArrowLeft/Home/End odağı taşır ve sekmeyi seçer; Tab tuşu çubuktan çıkar (roving tabindex). → B-1 A1 user-event testi.
2. **Aktif sekme taşan alanda başlarken:** sayfa `?sekme=analitik` ile açılınca 5. sekme görünür alana kaydırılır. → B-1 A1 `scrollIntoView` çağrı testi (jsdom'da `Element.prototype.scrollIntoView` mock).
3. **Dokunmatik olmayan masaüstünde `sm` düğme 32 px kalır** (tablo satırları sıkışmaz). → B-1 B1 sınıf testi (`h-8` + `pointer-coarse:h-11` ikisi de var).
4. **`dangerSecondary` koyu temada okunur:** kırmızı metin/kenarlık kart zemininde ≥ 4.5 / ≥ 3. → B-1 B2 `kontrast.test.ts` satırı.
5. **Onayla artık primary iken satırda iki primary doğmaz:** aynı satırda başka primary yok (yalnız Onayla). → B-2 B kanıtı: dokunulan 6 dosyada satır başına `variant` içermeyen `Button` sayısı = 1 (grep + Opus okuması).

---

# KOŞU B-1 — Atomlar, testler, showcase, doküman

## Bölümleme (Opus için öneri)

| Sahip | Başlık | Dosyalar |
|---|---|---|
| **Sonnet-A** | Sekme atomları + CardTitle + showcase Grup 2 + doküman | `apps/web/src/components/ui/sekme-cubugu.tsx`, `apps/web/src/components/ui/tabs.tsx`, `apps/web/src/features/settings/components/sayfa-seridi.tsx`, `apps/web/src/features/teacher-portal/components/sekme-cubugu.tsx`, `apps/web/src/features/transport/components/servis-sekme-cubugu.tsx`, `apps/web/src/features/announcements/components/sekme-cubugu.tsx`, `apps/web/src/components/ui/card.tsx`, `apps/web/src/components/layout/theme-toggle.tsx` (A dalgası kalıntısı: `:20` `md:min-h-0` → `lg:min-h-0`; Sidebar içinde render edildiğinden tablet Sheet'inde 44 px korunmalı — Opus G93-A kapsam dışı notu), `apps/web/tests/ui/theme-toggle.test.tsx` (sınıf beklentisi varsa), `apps/web/src/components/layout/topbar.tsx` (G93-A Opus orta bulgusu: profil `DropdownMenuTrigger` düğmesine `aria-label={displayName}` — 640 px altında ad gizlenince erişilebilir ad baş harflere düşüyordu; `:66-74` yorumlarındaki eski "768px" eşik ifadeleri `lg`/1024 olarak güncellenir), `apps/web/src/components/layout/hizli-eylemler-katalog.ts` (yalnız `:5` yorumundaki "+ Yeni" → "Yeni"), `apps/web/tests/ui/layout.test.tsx` (profil düğmesi erişilebilir adı testi: `getByRole('button', { name: displayName })` 640 altı simülasyonu gerekmez — `aria-label` varlığı), `apps/web/tests/ui/group2.test.tsx`, `apps/web/tests/ui/card.test.tsx`, `apps/web/tests/features/academic-year/karar-adimi.test.tsx`, `apps/web/tests/routes/admin-audit.test.tsx`, `apps/web/tests/routes/admin-system.test.tsx`, `apps/web/tests/routes/lottery-application-sihirbaz.test.tsx`, `apps/web/tests/ui/katlanir-bolum.test.tsx`, `apps/web/src/routes/dev/showcase/group2-section.tsx`, `teknik-mimari.md` |
| **Sonnet-B** | Button (`sm` coarse + `dangerSecondary`) + tabular geçişi + showcase Button | `apps/web/src/components/ui/button.tsx`, `apps/web/tests/ui/button.test.tsx`, `apps/web/tests/kontrast.test.ts`, `apps/web/src/routes/dev/showcase/button-section.tsx`, **tabular geçişi dosyaları** (aşağıda B3 listesi: `src/routes/fees/index.tsx`, `src/routes/fees/plans.tsx`, `src/routes/admin/{plans,index,sessions}.tsx`, `src/features/fees/components/{generate-invoices-dialog,dekont-kuyrugu,invoice-items-dialog}.tsx`, `src/features/summaries/components/{ogretmen-ozet-tablosu,veli-ozet-etkilesim,veli-ozet-dekontlar}.tsx`, `src/features/support-session/components/{platform-destek-karti,gecmis-oturumlar-karti}.tsx`, `src/features/platform-admin/components/{oran-siniri-karti,limitli-sayi-karti,hacim-karti,egilim-serisi-karti}.tsx`, `src/features/parent-portal/components/{devamsizlik-karti,dekont-yukle,bugun-ozeti,galeri-karti}.tsx`, `src/features/health/components/saglik-istatistik.tsx`, `src/features/dashboard/components/{yoklama-eylem-karti,servis-seridi,muhasebeci-bloklari,gunun-akisi,finans-bloklari}.tsx`, `src/features/documents/components/evrak-ozet.tsx`, `src/components/layout/notification-bell.tsx`, `src/features/finance/components/{gelir-listesi,gider-listesi}.tsx`, `src/features/teacher-portal/components/{sohbet-akisi,ilac-sekmesi}.tsx`, `src/features/staff-members/components/bugun-izinli-karti.tsx`, `src/routes/messages/index.tsx`) |

Kesişim yok. B-2 dosyaları bu koşuda DOKUNULMAZ.

## Görev A1: `SekmeCubugu` — rol/`aria-controls`, roving tabindex, klavye, aktif sekmeyi görünür kılma, taşma göstergesi (Sonnet-A)

**Dosyalar:** Değiştir `apps/web/src/components/ui/sekme-cubugu.tsx` (tamamı); Test `apps/web/tests/ui/group2.test.tsx` (SekmeCubugu describe'ı — yoksa oluştur).

**Arayüzler (Üretilen — B-2 ve sarmalayıcılar tüketir):**
```ts
export interface SekmeCubuguProps<T extends string> {
  sekmeler: SekmeTanimi<T>[];
  aktif: T;
  onSecim: (id: T) => void;
  ariaLabel: string;
  /** Sekme/panel id öneki; varsayılan 'sekme'. Tab id: `${oneki}-tab-${id}`, panel id: `${oneki}-panel-${id}`. */
  panelIdOneki?: string;
}
export function sekmeTabId(oneki: string, id: string): string;     // `${oneki}-tab-${id}`
export function sekmePanelId(oneki: string, id: string): string;   // `${oneki}-panel-${id}`
/** Tüketicinin panel sarmalayıcısına yayacağı öznitelikler. */
export function sekmePanelOzellikleri(oneki: string, id: string): { role: 'tabpanel'; id: string; 'aria-labelledby': string; tabIndex: 0 };
/** Saf: kaydırma durumundan gösterge yönü. */
export function tasmaYonu(scrollLeft: number, scrollWidth: number, clientWidth: number): 'yok' | 'sol' | 'sag' | 'iki';
```

- [ ] **Adım 1: Testler (kırmızı)** — `tests/ui/group2.test.tsx`'e ekle:

```tsx
import userEvent from '@testing-library/user-event';
import { SekmeCubugu, tasmaYonu, sekmePanelOzellikleri } from '../../src/components/ui/sekme-cubugu';
import { Megaphone } from 'lucide-react';

const SEKMELER = ['a', 'b', 'c'].map((id) => ({ id, etiket: id.toUpperCase(), icon: Megaphone }));

describe('SekmeCubugu — G93-B a11y + taşma', () => {
  beforeEach(() => { Element.prototype.scrollIntoView = vi.fn(); });

  it('tab id / aria-controls / roving tabindex: yalnız aktif sekme tabIndex=0', () => {
    render(<SekmeCubugu sekmeler={SEKMELER} aktif="b" onSecim={() => {}} ariaLabel="Test" panelIdOneki="t" />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.id)).toEqual(['t-tab-a', 't-tab-b', 't-tab-c']);
    expect(tabs.map((t) => t.getAttribute('aria-controls'))).toEqual(['t-panel-a', 't-panel-b', 't-panel-c']);
    expect(tabs.map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
  });

  it('ArrowRight/ArrowLeft/Home/End odağı taşır ve seçer', async () => {
    const onSecim = vi.fn();
    render(<SekmeCubugu sekmeler={SEKMELER} aktif="a" onSecim={onSecim} ariaLabel="Test" />);
    const [a, b, c] = screen.getAllByRole('tab');
    a.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(b); expect(onSecim).toHaveBeenLastCalledWith('b');
    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(c); expect(onSecim).toHaveBeenLastCalledWith('c');
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(a);
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(c); // sarmal
  });

  it('aktif sekme mount/değişimde scrollIntoView ile görünür kılınır', () => {
    render(<SekmeCubugu sekmeler={SEKMELER} aktif="c" onSecim={() => {}} ariaLabel="Test" />);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ inline: 'nearest', block: 'nearest' });
  });

  it('tasmaYonu saf fonksiyonu', () => {
    expect(tasmaYonu(0, 300, 300)).toBe('yok');
    expect(tasmaYonu(0, 600, 300)).toBe('sag');
    expect(tasmaYonu(300, 600, 300)).toBe('sol');
    expect(tasmaYonu(100, 600, 300)).toBe('iki');
  });

  it('sekmePanelOzellikleri tabpanel sözleşmesi', () => {
    expect(sekmePanelOzellikleri('t', 'a')).toEqual({ role: 'tabpanel', id: 't-panel-a', 'aria-labelledby': 't-tab-a', tabIndex: 0 });
  });
});
```

- [ ] **Adım 2: Kırmızı doğrula** — `npx vitest run tests/ui/group2.test.tsx -t "G93-B"`.

- [ ] **Adım 3: Uygula** — `sekme-cubugu.tsx`:

```tsx
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface SekmeTanimi<T extends string> { id: T; etiket: string; icon: LucideIcon; }
export interface SekmeCubuguProps<T extends string> { sekmeler: SekmeTanimi<T>[]; aktif: T; onSecim: (id: T) => void; ariaLabel: string; panelIdOneki?: string; }

export const sekmeTabId = (oneki: string, id: string) => `${oneki}-tab-${id}`;
export const sekmePanelId = (oneki: string, id: string) => `${oneki}-panel-${id}`;
export function sekmePanelOzellikleri(oneki: string, id: string) {
  return { role: 'tabpanel' as const, id: sekmePanelId(oneki, id), 'aria-labelledby': sekmeTabId(oneki, id), tabIndex: 0 as const };
}
export function tasmaYonu(scrollLeft: number, scrollWidth: number, clientWidth: number): 'yok' | 'sol' | 'sag' | 'iki' {
  const sag = scrollLeft + clientWidth < scrollWidth - 1;
  const sol = scrollLeft > 1;
  return sol && sag ? 'iki' : sol ? 'sol' : sag ? 'sag' : 'yok';
}

const ODAK = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent';

export function SekmeCubugu<T extends string>({ sekmeler, aktif, onSecim, ariaLabel, panelIdOneki = 'sekme' }: SekmeCubuguProps<T>) {
  const listeRef = useRef<HTMLDivElement>(null);
  const [tasma, setTasma] = useState<ReturnType<typeof tasmaYonu>>('yok');

  useEffect(() => {
    const el = listeRef.current; if (!el) return;
    const olc = () => setTasma(tasmaYonu(el.scrollLeft, el.scrollWidth, el.clientWidth));
    olc();
    el.addEventListener('scroll', olc, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(olc) : null;
    ro?.observe(el);
    return () => { el.removeEventListener('scroll', olc); ro?.disconnect(); };
  }, [sekmeler.length]);

  useEffect(() => {
    const el = listeRef.current?.querySelector<HTMLElement>(`[id="${sekmeTabId(panelIdOneki, aktif)}"]`);
    el?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
  }, [aktif, panelIdOneki]);

  function klavye(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const son = sekmeler.length - 1;
    let hedef: number | null = null;
    if (e.key === 'ArrowRight') hedef = index === son ? 0 : index + 1;
    else if (e.key === 'ArrowLeft') hedef = index === 0 ? son : index - 1;
    else if (e.key === 'Home') hedef = 0;
    else if (e.key === 'End') hedef = son;
    if (hedef === null) return;
    e.preventDefault();
    const s = sekmeler[hedef];
    onSecim(s.id);
    listeRef.current?.querySelector<HTMLButtonElement>(`[id="${sekmeTabId(panelIdOneki, s.id)}"]`)?.focus();
  }

  return (
    <div className="relative" data-tasma={tasma}>
      <div ref={listeRef} role="tablist" aria-label={ariaLabel}
        className="flex snap-x snap-proximity gap-2 overflow-x-auto border-b border-natural-border-subtle pb-1 [scrollbar-width:thin]">
        {sekmeler.map((sekme, index) => {
          const seciliMi = sekme.id === aktif;
          return (
            <button key={sekme.id} type="button" role="tab" id={sekmeTabId(panelIdOneki, sekme.id)}
              aria-selected={seciliMi} aria-controls={sekmePanelId(panelIdOneki, sekme.id)} tabIndex={seciliMi ? 0 : -1}
              onClick={() => onSecim(sekme.id)} onKeyDown={(e) => klavye(e, index)}
              className={cn('flex shrink-0 snap-start items-center gap-2 rounded-t-2xl px-5 py-2.5 text-caption font-semibold transition-colors', ODAK,
                seciliMi ? 'bg-natural-sage text-natural-surface-raised shadow-xs' : 'text-natural-accent hover:bg-natural-cream hover:text-natural-text')}>
              <sekme.icon size={14} aria-hidden />
              {sekme.etiket}
            </button>
          );
        })}
      </div>
      {/* Kenar solması — yalnız taşma varken; dekoratif */}
      <div aria-hidden className={cn('pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-natural-surface to-transparent', (tasma === 'sol' || tasma === 'iki') ? 'block' : 'hidden')} />
      <div aria-hidden className={cn('pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-natural-surface to-transparent', (tasma === 'sag' || tasma === 'iki') ? 'block' : 'hidden')} />
    </div>
  );
}
```

Not: `[scrollbar-width:thin]` rastgele **px** değildir (design-guard `\[[0-9]+px\]`'e takılmaz); istenmiyorsa atla. Sınıf dizileri (`rounded-t-2xl px-5 py-2.5 …`) BİREBİR korunur (kontrast/tema testleri).

- [ ] **Adım 4: Sarmalayıcılar** — üç sarmalayıcı (`teacher-portal`, `transport`, `announcements` `sekme-cubugu.tsx`) `panelIdOneki` prop'unu alıp `OrtakSekmeCubugu`'ya geçirir; varsayılanları sırasıyla `'ogretmen'`, `'servis'`, `'duyuru'`. Dışa `sekmePanelOzellikleri` yeniden dışa aktarılır (B-2 tüketicileri kullanacak).

- [ ] **Adım 5: Yeşil doğrula** — `npx vitest run tests/ui/group2.test.tsx tests/routes/teacher-portal.test.tsx tests/routes/announcements-index.test.tsx tests/routes/transport-soforler.test.tsx tests/routes/guardians.test.tsx tests/routes/attendance-alerts.test.tsx tests/features/kayit-formu-modal.test.tsx` → yeşil (tüketiciler henüz `tabpanel` vermiyor; `aria-controls` hedefi B-2'de gelir — bu koşuda kırmızı test YOK). `npx tsc --noEmit` 0.

## Görev A2: `TabsList` ve `SayfaSeridi` — taşma + aktifi görünür kılma (Sonnet-A)

**Dosyalar:** `apps/web/src/components/ui/tabs.tsx:13-17`, `apps/web/src/features/settings/components/sayfa-seridi.tsx`.

- [ ] **Adım 1:** `TabsList` sınıfına `max-w-full overflow-x-auto snap-x snap-proximity` ekle (mevcut `inline-flex … rounded-lg bg-natural-cream p-1` korunur); `TabsTrigger`'a `snap-start shrink-0`. Radix roving focus zaten var.
- [ ] **Adım 2:** `SayfaSeridi`: `NavLink`'e `ref` yerine `useEffect` ile `nav.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' })` (bağımlılık: `location.pathname`); öğelere `snap-start shrink-0`, nav'a `snap-x snap-proximity`.
- [ ] **Adım 3:** `npx vitest run tests/ui/group2.test.tsx tests/features/settings-shell.test.tsx tests/routes/children-detail.test.tsx` yeşil.

## Görev A3: `CardTitle` — `as` prop, varsayılan `h2` (Sonnet-A)

**Dosyalar:** `apps/web/src/components/ui/card.tsx:35-40`; testler: `tests/ui/card.test.tsx` + `level: 3` bekleyen 5 dosya (yalnız `CardTitle` içeriğini eşleyenler `level: 2`'ye; `KatlanirBolum`/literal `<h3>` eşleyenler DEĞİŞMEZ).

**Arayüz:** `CardTitle` props: `React.HTMLAttributes<HTMLHeadingElement> & { as?: 'h2' | 'h3' | 'h4' }`, varsayılan `'h2'`.

- [ ] **Adım 1: Test (kırmızı)** — `tests/ui/card.test.tsx`: `render(<CardTitle>Başlık</CardTitle>)` → `getByRole('heading', { level: 2 })`; `as="h3"` → level 3.
- [ ] **Adım 2: Uygula** — `const Etiket = as ?? 'h2'; <Etiket ref={ref} className={cn('text-subtitle font-semibold text-natural-text', className)} {...props} />` (forwardRef tipini `HTMLHeadingElement` tut).
- [ ] **Adım 3:** `npx vitest run tests/ui/card.test.tsx` yeşil; sonra `npx vitest run tests/features/academic-year/karar-adimi.test.tsx tests/routes/admin-audit.test.tsx tests/routes/admin-system.test.tsx tests/routes/lottery-application-sihirbaz.test.tsx tests/ui/katlanir-bolum.test.tsx` — kırmızıya düşen `level: 3` eşleşmeleri, eşleşen başlık `CardTitle` ise `level: 2`'ye çevrilir; değilse dokunulmaz. Sonra tam `npx vitest run tests/routes tests/features tests/ui` (CardTitle 82 tüketici) — kırmızı kalan her test `level: 2` ile düzeltilir; düzeltilen dosya listesi raporda.

## Görev A4: Showcase Grup 2 + doküman (Sonnet-A)

- [ ] **Adım 1:** `group2-section.tsx` `SekmeCubugu` örneğine 8 sekmeli taşma demosu (dar `max-w-sm` sarmalayıcı) + `sekmePanelOzellikleri` ile panel; `CardTitle as` örneği (h2/h3).
- [ ] **Adım 2:** `teknik-mimari.md` §9.4 sonuna md.13 ve md.14:
  - **13. Sekme dili (G93-B, 2026-09-24):** sayfa-düzeyi sekme = `SekmeCubugu` (dolu hap; `role=tablist`, `aria-controls`, roving tabindex, ok tuşları, taşmada kenar solması + aktif sekme görünür) · kart-içi bölümleme = Radix `Tabs` (segment) · rota alt-gezinmesi = `SayfaSeridi` (alt çizgi, `NavLink`). Tüketici panel sarmalayıcısına `sekmePanelOzellikleri(oneki, id)` yayar.
  - **14. Alt etiketlerde BÜYÜK HARF / `tracking-widest` kullanılmaz (G93-B):** Stat/kart alt etiketleri cümle düzeni `text-caption text-natural-text-muted`; istisna yazdırma antetleri ve sidebar kategori başlıkları. Mevcut kullanımlar dokunulan dalgada temizlenir (C/E/F).
  - §9.3 `Button` satırı: `primary/secondary/ghost/danger/dangerSecondary`; `sm` dokunmatikte 44 px (`pointer-coarse:h-11`). §9.2 Tipografi satırı: "para/sayaç/sayı `tabular-nums` (sans); `tabular-mono` yalnız kod/takip no/hash".
- [ ] **Adım 3:** `npx vitest run tests/ui/showcase.test.tsx tests/token-showcase-paritesi.test.ts tests/design-guard.test.ts` yeşil.

## Görev B1: `Button` — `sm` dokunmatik 44 px + `dangerSecondary` (Sonnet-B)

**Dosyalar:** `apps/web/src/components/ui/button.tsx:17-35`; `tests/ui/button.test.tsx`; `tests/kontrast.test.ts`; `routes/dev/showcase/button-section.tsx`.

**Arayüz:** `variant: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSecondary'`.

- [ ] **Adım 1: Testler (kırmızı)** — `button.test.tsx`:
```tsx
it('G93-B — dangerSecondary: dolgusuz kırmızı kenarlık/metin; danger ile farklı sınıf', () => {
  render(<><Button variant="danger">A</Button><Button variant="dangerSecondary">B</Button></>);
  const b = screen.getByRole('button', { name: 'B' });
  expect(b.className).toContain('text-semantic-danger');
  expect(b.className).toContain('border-semantic-danger/40');
  expect(b.className).not.toContain('bg-semantic-danger-solid');
  expect(b.className).not.toBe(screen.getByRole('button', { name: 'A' }).className);
});
it('G93-B — sm dokunmatikte 44px: h-8 ve pointer-coarse:h-11 birlikte', () => {
  render(<Button size="sm">S</Button>);
  const s = screen.getByRole('button', { name: 'S' });
  expect(s.className).toMatch(/\bh-8\b/);
  expect(s.className).toMatch(/\bpointer-coarse:h-11\b/);
  expect(s.className).toMatch(/\bpointer-coarse:px-4\b/);
});
```
`kontrast.test.ts`'e (dosyanın kendi `oran(hexA, hexB)` yardımcısıyla) iki satır: açık `semantic-danger` / `natural-surface-raised` ≥ 4.5; koyu `semantic-danger` / koyu `natural-surface-raised` ≥ 4.5 (değerler `app.css`'ten okunur, hex literal YOK).

- [ ] **Adım 2: Uygula** — `button.tsx` cva: `dangerSecondary: 'border border-semantic-danger/40 bg-natural-surface-raised text-semantic-danger hover:bg-semantic-danger-bg'`; `sm: 'h-8 px-3 text-caption pointer-coarse:h-11 pointer-coarse:px-4'`. Dosya başı kontrast yorumuna bir satır (dangerSecondary: metin danger / raised).
- [ ] **Adım 3:** `button-section.tsx`: varyant dizisine `dangerSecondary` ekle (3 boyut × 5 varyant ızgarası); "Yıkıcı eylem hiyerarşisi" örnek satırı: satırda `dangerSecondary` "Sil" → `ConfirmDialog` içinde `danger` onay.
- [ ] **Adım 4:** `npx vitest run tests/ui/button.test.tsx tests/kontrast.test.ts tests/ui/overlay.test.tsx tests/ui/showcase.test.tsx tests/design-guard.test.ts` yeşil; `npx tsc --noEmit` 0.

## Görev B2b: Stat ızgaraları 375'te tek sütun (Sonnet-B — G93-A kapı bulgusu)

Muhasebe panosunda `Tahsilat Özeti` 4'lü Stat ızgarası 375'te `grid-cols-2` ile kart genişliğini ~155 px'e düşürüyor; `₺11.150,50` `break-words` ile rakam ortasından kırılıyor (`muhasebe/index-375.jpeg`). **Kural:** para/uzun değer taşıyan Stat ızgaraları `grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4`; yalnız kısa sayaç (≤ 3 hane) taşıyanlar `grid-cols-2`de kalabilir.
- [ ] `features/dashboard/components/muhasebeci-bloklari.tsx` (Tahsilat Özeti ızgarası) → `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`; `features/documents/components/evrak-ozet.tsx` `:220` (`grid-cols-1 … md:grid-cols-4` zaten tek sütun — dokunma), `features/health/components/saglik-istatistik.tsx` (3'lü Stat ızgarası kontrol; para yok → dokunma), `features/finance/components/finans-istatistik.tsx` (4 para Stat'ı: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`).
- [ ] Test: `tests/routes/dashboard.test.tsx` accounting describe'ında ızgara sınıfı iddiası (`grid-cols-1` + `sm:grid-cols-2`); `tests/features/finance/*` varsa aynı.
- [ ] Kanıt (Fable kapısı): `ui:tara --rol=muhasebe --w=375` görüntüsünde Stat değerleri tek satır, kart içinde.

## Görev B3: Tabular rakam geçişi — `tabular-mono` → `tabular-nums` (Sonnet-B)

**Kural (D2):** para, sayaç, yüzde, tarih/saat, adet → `tabular-nums` (sans, mevcut yazı ailesi); **mono kalır:** kod/takip numarası/hash/erişim kodu (`kura.tsx`, `kura-takip.tsx`, `kura-public/*`, `mfa/*` kodları, `on-kayit` kodu, `settings/kayit/on-kayit.tsx` kodu). `font-mono` sınıfı da aynı kurala tabidir (finans listeleri tutar, sohbet/mesaj saati, galeri zamanı, ilaç saati, izinli kartı tarihi → `tabular-nums`; sidebar/admin-shell marka alt satırı ve giriş sayfası marka satırı **kalır** — §9.2 marka kararı).

- [ ] **Adım 1:** Bölümleme listesindeki dosyalarda `tabular-mono` → `tabular-nums` (35 dosya, `stat.tsx` A'da yapıldı), `font-mono` → `tabular-nums` (yalnız kural kapsamındakiler: `gelir-listesi`, `gider-listesi`, `sohbet-akisi`, `ilac-sekmesi`, `bugun-izinli-karti`, `galeri-karti`, `routes/messages/index.tsx`, `routes/fees/index.tsx`, `routes/fees/plans.tsx`). Yorum satırlarındaki "tabular-mono" sözcükleri güncellenir.
- [ ] **Adım 2: Kanıt** — `grep -rl "tabular-mono" apps/web/src --include=*.tsx` → yalnız `routes/kura.tsx`, `routes/kura-takip.tsx`, `features/kura-public/components/{sahne,taahhut-karti,sonuc-listesi,aday-listesi}.tsx` (≤ 6 dosya); `grep -rn "font-mono" apps/web/src --include=*.tsx | grep -v "kura\|mfa\|on-kayit\|sidebar\|admin-shell\|login\|belge-govde\|tebligat\|hatirlatma\|aday-karti\|lottery"` → 0.
- [ ] **Adım 3:** `npx vitest run tests/tokens.test.ts tests/routes/dashboard.test.tsx tests/routes/fees.test.tsx tests/features/dashboard tests/routes/admin-index.test.tsx` (varsa; olmayanı atla, raporda yaz) yeşil; `npx tsc --noEmit` 0.

## Kabul Ölçütleri — B-1

1. `SekmeCubugu`: 5 yeni test yeşil; `role="tab"` öğelerinde `id` + `aria-controls` + roving `tabIndex`; `scrollIntoView` etkisi; `data-tasma` özniteliği; sınıf dizileri (hap görünümü) değişmedi.
2. `TabsList` `overflow-x-auto snap-x`, `SayfaSeridi` aktifi kaydırır; ilgili testler yeşil.
3. `CardTitle` varsayılan `h2`, `as` prop; `tests/ui/card.test.tsx` yeşil; tam `npx vitest run tests/ui tests/routes tests/features tests/components` yeşil (düzeltilen `level:` testleri raporda listelenir).
4. `Button` `dangerSecondary` + `sm` `pointer-coarse:h-11 pointer-coarse:px-4`; button/kontrast/overlay/showcase testleri yeşil.
5. `tabular-mono` kalan dosya ≤ 6 (kura/kamu kodları); kural dışı `font-mono` 0 (grep kanıtı).
6. `teknik-mimari.md`: §9.4 md.13 + md.14, §9.3 Button satırı, §9.2 tipografi satırı (`grep -c "G93-B" teknik-mimari.md` ≥ 4).
7. design-guard, token-showcase paritesi, h1-parite, `tsc` 0; `app.css` diff YOK; yeni bağımlılık YOK.
8. `grep -n "md:min-h-0" apps/web/src/components/layout/theme-toggle.tsx` → 0 (A dalgası kalıntısı kapandı).

---

# KOŞU B-2 — Tüketiciler (B-1 commit'inden sonra)

## Bölümleme (Opus için öneri)

| Sahip | Başlık | Dosyalar |
|---|---|---|
| **Sonnet-A** | Sekme panelleri (`tabpanel` bağı) | `apps/web/src/routes/announcements/index.tsx`, `apps/web/src/routes/portal/teacher.tsx`, `apps/web/src/routes/transport/index.tsx`, `apps/web/src/routes/guardians.tsx`, `apps/web/src/routes/attendance/alerts.tsx`, `apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx`, testleri: `tests/routes/{announcements-index,teacher-portal,transport-soforler,guardians,attendance-alerts}.test.tsx`, `tests/features/kayit-formu-modal.test.tsx` |
| **Sonnet-B** | Eylem hiyerarşisi: `danger` → `dangerSecondary`, Onayla → primary | `apps/web/src/features/attendance/components/bekleyen-mazeretler.tsx`, `apps/web/src/features/leave/components/izin-listesi.tsx`, `apps/web/src/features/fees/components/dekont-kuyrugu.tsx`, `apps/web/src/features/lottery/components/on-kayit-kuyrugu.tsx`, `apps/web/src/features/guardians/components/{kisi-listesi,veli-detay-sheet}.tsx`, `apps/web/src/features/children/components/kisiler-bolumu.tsx`, `apps/web/src/features/transport/components/guzergah-listesi.tsx`, `apps/web/src/features/lottery/components/aile-grubu-dialog.tsx`, `apps/web/src/features/mfa/components/guvenlik-bolumu.tsx`, `apps/web/src/features/support-session/components/platform-destek-karti.tsx`, `apps/web/src/routes/admin/{announcements,sessions}.tsx`, `apps/web/src/routes/children/detail.tsx`, `apps/web/src/routes/classes/detail.tsx`, `apps/web/src/routes/lottery/draw.tsx`, `apps/web/src/routes/settings/kayit/kvkk.tsx`, `apps/web/src/routes/settings/kayit/on-kayit.tsx`, ilgili testler (`tests/features/**`, `tests/routes/**` — yalnız bu bileşenleri eşleyenler) |

## Görev C1: Sekme panelleri (Sonnet-A)

- [ ] Her tüketicide `SekmeCubugu`'nun hemen altındaki içerik sarmalayıcısına `{...sekmePanelOzellikleri(oneki, aktif)}` yay (`announcements`: `'duyuru'`, `portal/teacher`: `'ogretmen'`, `transport`: `'servis'`, `guardians`: `'veliler'`, `attendance/alerts`: `'uyari'`, `kayit-formu-modal`: `'kayit-formu'`); sarmalayıcı yoksa `<div className="pt-2" …>` ekle (announcements'ta koşullu render'ları tek `div` içine al).
- [ ] Her ilgili teste bir doğrulama: `expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', screen.getByRole('tab', { selected: true }).id)`.
- [ ] `npx vitest run` (6 test dosyası) yeşil; `npx tsc --noEmit` 0.

## Görev C0: B-1 denetim devirleri (Sonnet-B — `button.tsx`, `tests/kontrast.test.ts`)

- [ ] `dangerSecondary` kenarlık kontrastı (WCAG 1.4.11 ≥ 3:1): `border-semantic-danger/40` yarı saydam kenarlığın açık temada beyaz kart üstündeki kompoziti ölçülür (`kontrast.test.ts`'in mevcut alfa-kompozit yardımcısıyla — G28 danger `/10` emsali); < 3 ise varyant kenarlığı **tam** `border-semantic-danger` olur (metin rengiyle aynı; hover `bg-semantic-danger-bg` kalır). Test: açık ve koyu temada kenarlık/kart ≥ 3.
- [ ] `tests/kontrast.test.ts`: G93-B `describe`'ı, G42 yorum bloğunun ÜSTÜNE değil dosya SONUNA taşınır (G42 yorumu kendi `describe`'ıyla bitişik kalır).
- [ ] `button.test.tsx` dangerSecondary sınıf iddiası kenarlık kararına göre güncellenir.

## Görev C2: Eylem hiyerarşisi (Sonnet-B)

**Kural:** `variant="danger"` (dolu kırmızı) YALNIZ yıkıcı mutasyonu **gerçekten çalıştıran** düğmede kalır (ConfirmDialog onayı; dialog altbilgisindeki onay). Yalnız bir onay diyaloğu **açan** ya da liste/kart satırındaki yıkıcı düğme → `variant="dangerSecondary"`. Onayla/kabul düğmesi (`secondary`/`ghost` olanlar) → `variant` kaldırılır (primary); aynı satırda ikinci primary olamaz.

- [ ] **Adım 1:** Sınıflandır ve uygula — `dangerSecondary`'ye geçenler: `bekleyen-mazeretler.tsx:188`, `izin-listesi.tsx:161`, `dekont-kuyrugu.tsx:185`, `on-kayit-kuyrugu.tsx:227`, `kisiler-bolumu.tsx:214, :251`, `guzergah-listesi.tsx:205`, `aile-grubu-dialog.tsx:266`, `guvenlik-bolumu.tsx:221`, `platform-destek-karti.tsx:190`, `veli-detay-sheet.tsx:311`, `admin/announcements.tsx:102`, `admin/sessions.tsx:224`, `children/detail.tsx:453`, `classes/detail.tsx:197`, `lottery/draw.tsx:501`, `kvkk.tsx:558, :702`, `on-kayit.tsx:298` (yeni kod üretimi onay diyaloğu açıyorsa; doğrudan mutasyonsa `danger` kalır — dosyayı oku). **Kalanlar (`danger`):** `bekleyen-mazeretler.tsx:231`, `izin-listesi.tsx:207`, `dekont-kuyrugu.tsx:305`, `on-kayit-kuyrugu.tsx:369`, `kisiler-bolumu.tsx:357`, `kvkk.tsx:688`, `guvenlik-bolumu.tsx:258`, tüm `*-dialog.tsx` onayları, `results.tsx:1061`. Her satır için raporda "hangi kural" yazılır.
- [ ] **Adım 2:** Onayla → primary: `izin-listesi.tsx` (~:149), `bekleyen-mazeretler.tsx`, `dekont-kuyrugu.tsx` (~:175), `on-kayit-kuyrugu.tsx` (~:218 "Kabul et"), `kisi-listesi.tsx`, `kisiler-bolumu.tsx` (talep onayı) — `variant="secondary"`/`"ghost"` kaldırılır.
- [ ] **Adım 3:** İlgili testler (`npx vitest run tests/features/leave tests/features/attendance tests/features/fees tests/features/lottery tests/features/guardians tests/features/children tests/routes/children-detail.test.tsx tests/routes/classes-detail.test.tsx tests/routes/lottery-draw.test.tsx tests/routes/settings-kvkk.test.tsx tests/routes/admin-announcements.test.tsx tests/routes/admin-sessions.test.tsx` — var olanlar) yeşil; `npx tsc --noEmit` 0.

## Kabul Ölçütleri — B-2

1. 6 tüketicide `role="tabpanel"` + `aria-labelledby` = seçili sekmenin `id`'si (test kanıtı 6 dosya).
2. `grep -rn 'variant="danger"' apps/web/src --include=*.tsx` çıktısındaki her satır ya bir `Dialog`/`ConfirmDialog`/dialog altbilgisinde ya da mutasyonu doğrudan çağıran düğmede (Opus her satırı okur; ihlal = bulgu).
3. Listelenen 6 dosyada Onayla/Kabul düğmesi primary; aynı satırda ikinci primary yok.
4. Tüm ilgili vitest dosyaları yeşil; `tsc` 0; design-guard yeşil.
5. e2e (Fable kapısı, commit öncesi): `iletisim.spec`, `operasyon.spec`, `veliler.spec`, `muhasebe.spec` yeşil (`db reset → test db → e2e` sırası).

**Fable kapısı (her koşu sonrası):** `npm run build`, `npm run lint`, tam `npx vitest run`, `npm run ui:tara -- --w=375,768` → 375'te kritik (< 32 px) hedef sayısı 129 → ≤ 20 (dokunmatik emülasyonu `hasTouch` ile `pointer-coarse` etkin — betikte `hasTouch: w < 1024`; Chromium `pointer: coarse`'u `isMobile`/`hasTouch` ile bildirir, doğrulanır), 375'te Duyurular/Öğretmen Odası sekme çubuğunda `data-tasma` ≠ `yok`.
