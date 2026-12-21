# G116 · F grubu — UI katmanı bağımlılık yükseltmesi: ÖN ARAŞTIRMA NOTLARI

- Tarih: 2026-10-27 · Hazırlayan: Sonnet-B (yalnız araştırma; depo SALT-OKUNUR, hiçbir şey kurulmadı/çalıştırılmadı)
- Depo: E:/Proje/Kayıt (HEAD 114e2efa, `git status --porcelain` boş) · paket kökü: E:/Proje/Kayıt/apps/web
- Kapsam (mevcut → hedef): 13 Radix paketi, lucide-react 1.27.0→1.62.0, react-day-picker 10.0.1→10.0.2, sonner 2.0.7→2.0.8, tailwind-merge 3.6.0→3.7.0, @tanstack/react-query 5.101.4→5.105.0
- Bu dosya ayrıntıdır; dönüş değeri şemalı özettir.

## 0. Tek bakışta sonuç

| Paket | Mevcut → hedef | Hedefin yayın tarihi | Risk | Not |
|---|---|---|---|---|
| 13 × @radix-ui/react-* | tablo §2.1 | tümü 2026-10-12 (15 gün önce); hepsi `latest` dist-tag | ORTA | TEK commit'te birlikte (kısmi yükseltme = çift focus-scope kopyası → vitest/jsdom askıda kalır, upstream #4189). Tabs'ta yeni upstream gerileme #4224. Odak iadesi yamamız (K-G113-20) kaynak karşılaştırmasında etkilenmiyor. Radix başlangıç yükünde YOK → check:bundle etkilenmez |
| lucide-react | 1.27.0 → 1.62.0 | 2026-10-27 (BUGÜN) | DÜŞÜK-ORTA | 125/125 ad hâlâ export; 0 export kaldırıldı; 10 ikonun çizimi değişti (7 takvim, CheckCircle2, IdCard, Smile); sınıf adı sözleşmesi korunur; 1.62.0 yeni `exports` haritası getirir (1.61.0'da yok, ikonlar birebir aynı) |
| react-day-picker | 10.0.1 → 10.0.2 | 2026-09-30 | DÜŞÜK | tr etiketleri değişmedi; yalnız date-fns alt yol içe aktarımı + odak düzeltmesi |
| sonner | 2.0.7 → 2.0.8 | 2026-08-09 | ORTA (test altyapısı) | `subscribe` artık etkin toast'ları yeniden oynatır → 130 test dosyası gerçek `<Toaster/>` kullanıyor; CSS'te küçük görsel farklar |
| tailwind-merge | 3.6.0 → 3.7.0 | 2026-09-12 | DÜŞÜK | yalnız hata düzeltmeleri; depoda etkilenen sınıf yok |
| @tanstack/react-query | 5.101.4 → 5.105.0 | 2026-10-26 | DÜŞÜK | 5.105.0 kodu 5.104.5 ile BİREBİR (yalnız yorum farkı); `fetchQuery` deprecate (2 src kullanımı); bundle küçülür |

Öneri: `ayri-kosu` (tek bir UI-katmanı koşusu, içinde sırayla ayrı commit'ler). Sıra: (1) react-day-picker + tailwind-merge + react-query (düşük risk), (2) Radix ×13 atomik, (3) sonner (+ tests/setup.ts sızıntı önlemi), (4) lucide-react (görsel onay + ui:tara).
npm advisory (toplu uç nokta, 2026-10-27): bu paketlerin mevcut ve hedef sürümleri için bilinen güvenlik tavsiyesi YOK (yanıt `{}`).

## 1. Yöntem (ne yapıldı / yapılmadı)

- Okunan: package.json, dialog.tsx, sheet.tsx, select.tsx, dropdown-menu.tsx, date-picker.tsx, tests/ui/overlay.test.tsx (NOT: dosya `tests/ui/overlay.test.tsx`, görevde `tests/components/...` yazıyordu; 36 `it`), tests/setup.ts, vite.config.ts, tsconfig.json, eslint.config.js, src/lib/cn.ts, src/lib/query.ts, ui sarmalayıcıları.
- Registry (yalnız okuma): `npm view`, registry.npmjs.org tarball'ları (curl ile ayrı boş dizinlere indirildi, `tar -xzf`; hiçbir paket kodu ÇALIŞTIRILMADI, yalnız metin okundu/diff'lendi), GitHub REST (releases/issues, salt okuma), raw.githubusercontent.com CHANGELOG dosyaları, lucide.dev/radix-ui.com belge sayfaları.
- Karşılaştırma dayanağı: kurulu sürüm (apps/web/node_modules) ↔ hedef tarball içeriği (diff). Bu, sürüm notlarından bağımsız "kod gerçeği"dir.
- Araç/ara çıktı dosyaları (scratchpad): g116-arastirma/lucide-tara.cjs (içe aktarma tarayıcısı), lucide-karsilastir.cjs (export listesi), lucide-geometri.cjs (SVG verisi), lucide-boyut.cjs + lucide-baslangic-parca2.cjs (boyut), lucide-adlar.json, lucide-geometri-sonuc.txt, web/* (release JSON'ları, CHANGELOG'lar), pkgs/* (tarball açımları).
- YAPILMADI: npm install/ci/update, build, vitest, tsc, e2e, supabase. Bu yüzden "çalışma zamanı" iddiaları kaynak okumasına dayanır ve aşağıda "kapı" olarak işaretlenmiştir.

## 2. Radix primitives (13 paket)

### 2.1 Sürümler (registry `time`, dist-tag)

Hedeflerin HEPSİ `latest` dist-tag'inde; yayın: minor'lar 2026-10-12 ~00:48 UTC, ".1" yamaları 2026-10-12 ~21:03 UTC (aynı gün tip-gerileme düzeltmesi). `next` kanalında 1.x.2-rc.* ön sürümleri var (kararsız, kullanılmaz). Mevcut sürümler 2026-07-24'te yayımlanmıştı; ara minor (dialog 1.2.0 vb.) 2026-10-05.

| Paket | Mevcut → hedef | Aradaki minor'lar |
|---|---|---|
| react-avatar | 1.2.6 → 1.3.1 | 1.2.7, 1.3.0 |
| react-checkbox | 1.3.11 → 1.4.1 | 1.3.12, 1.4.0 |
| react-dialog | 1.1.23 → 1.3.1 | 1.2.0 (2026-10-05), 1.3.0 |
| react-dropdown-menu | 2.1.24 → 2.2.1 | 2.1.25, 2.2.0 |
| react-label | 2.1.15 → 2.1.17 | 2.1.16 |
| react-popover | 1.1.23 → 1.3.1 | 1.2.0, 1.3.0 |
| react-radio-group | 1.4.7 → 1.5.1 | 1.4.8, 1.5.0 |
| react-select | 2.3.7 → 2.4.1 | 2.3.8, 2.4.0 |
| react-separator | 1.1.15 → 1.2.0 | 1.1.16 |
| react-slot | 1.3.3 → 1.5.0 | 1.4.0 |
| react-switch | 1.3.7 → 1.4.1 | 1.3.8, 1.4.0 |
| react-tabs | 1.1.21 → 1.2.1 | 1.1.22, 1.2.0 |
| react-tooltip | 1.2.16 → 1.4.1 | 1.3.0, 1.4.0 |

Birincil kaynaklar: her paketin CHANGELOG.md'si — https://github.com/radix-ui/primitives/blob/main/packages/react/PAKET/CHANGELOG.md (ham: https://raw.githubusercontent.com/radix-ui/primitives/main/packages/react/PAKET/CHANGELOG.md; PAKET = dialog, select, tabs, ...) ve registry JSON'u (ör. https://registry.npmjs.org/@radix-ui/react-dialog/1.3.1). Radix deposunda GitHub "Releases" kaydı YOK (API boş liste döner); radix-ui.com/primitives/docs/overview/releases sayfası 2026-07-20 girişlerinde bitiyor, ekim sürümlerini (1.2.0/1.3.x) HENÜZ içermiyor → kanıt olarak CHANGELOG.md + tarball kaynağı kullanıldı.

### 2.2 İç bağımlılık kümesi ve "atomik yükseltme" zorunluluğu

Her Radix paketi iç paketleri TAM sürümle (^ yok) sabitler. 13 hedefin hepsi aynı iç kümeye işaret ediyor (`npm view <paket>@<sürüm> dependencies` ile doğrulandı):

focus-scope 1.1.16→1.3.1 · dismissable-layer 1.1.19→1.2.1 · focus-guards 1.1.6→1.2.0 · portal 1.1.17→1.2.0 · presence 1.1.10→1.1.11 · react-primitive 2.1.10→2.2.0 · @radix-ui/primitive 1.1.7→1.2.0 · context 1.2.2→1.3.0 · slot 1.3.3→1.5.0 · popper 1.3.7→1.4.0 · menu 2.1.24→2.2.1 · roving-focus 1.1.19→1.2.1 · collection 1.1.15→1.2.0 · direction 1.1.4→1.2.0 · use-controllable-state 1.2.6→1.3.0 · use-callback-ref 1.1.4→1.1.5 · use-size 1.1.4→1.1.5 · visually-hidden 1.2.11→1.2.13 · arrow →1.1.17. Değişmeyenler: compose-refs 1.1.5, id 1.1.4, use-layout-effect 1.1.4, use-is-hydrated 0.1.3, number 1.1.3, react-remove-scroll ^2.7.2, aria-hidden ^1.2.4. `react-use-previous` Select'ten kalkıyor (lockfile'dan budanır). `react-tooltip` YENİ olarak react-focus-scope'a bağımlı; `react-popover` react-use-layout-effect'e.

Bugün `npm ls ... --all` (salt okuma): bu iç paketlerin hepsi TEK kopya ("deduped").

Neden atomik: focus-scope (modül düzeyi `focusScopesStack`) ve dismissable-layer (modül düzeyi context) durum tutar. Upstream issue #4189 (kapalı): "If more than one copy of react-focus-scope is installed, focus management enters unbounded recursion — RangeError: Maximum call stack size exceeded — and a vitest/jsdom suite hangs forever rather than failing." Kısmi yükseltmede (ör. yalnız react-dialog) iki kopya kalır. Maintainer yorumu: "This is why I recommend using the `radix-ui` package rather than installing individual packages." (https://github.com/radix-ui/primitives/issues/4189). Bizim durum: 13 paketin hepsi birlikte yükseltilirse tek kopya garanti; biri geride kalırsa ÇİFT kopya. → Tek commit + `npm ls` doğrulaması + (öneri) tek-kopya bekçi testi. `radix-ui` şemsiye paketine (v1.8.1) geçiş yeni bağımlılık kuralı gereği KULLANICI KARARIDIR; burada yalnız not.

Peer: tümü react ^16.8||...||^19.0||^19.0.0-rc, react-dom aynı, @types/react * → React 19.2.8 ile uyumlu (`npm view peerDependencies`). Hiçbirinde `deprecated` işareti yok.

### 2.3 Paket paket değişiklikler (CHANGELOG alıntıları + kod diff'i)

**Dialog 1.2.0 / 1.3.0 / 1.3.1** — https://github.com/radix-ui/primitives/blob/main/packages/react/dialog/CHANGELOG.md
- 1.2.0: "Added support for multiple `aria-describedby` attributes." ve "Fixed nested, portalled layers being unusable inside a modal layer. A non-modal popover rendered inside a modal Dialog previously broke some user interactions because the modal layer's trapped `FocusScope` reclaimed focus, and its `RemoveScroll` only allowed scrolling within the modal content."
- 1.3.0: "Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag."
- 1.3.1: "Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's."
- Kod (kurulu 1.1.23 ↔ 1.3.1 dist/index.mjs diff): (a) `useFocusScopeBranchRegistry()` + `FocusScopeBranchProvider` + `branches: context.branchNodes` — iç içe katman düğümleri FocusScope'a "dal" olarak bildirilir; (b) `DialogOverlayImpl` RemoveScroll `shards` = [contentRef, ...dal düğümleri]; (c) `aria-describedby` artık ayrıştırılıp `concatAriaDescribedby(tüketici, descriptionId)` ile BİRLEŞTİRİLİR (eskiden `{...contentProps}` yayılımı Radix değerini EZİYORDU); açıklama yoksa tüketici değeri aynen geçer; (d) `children` açıkça DismissableLayer'a verilir. DialogContentModal'ın `onCloseAutoFocus` bileşimi (`composeEventHandlers(props.onCloseAutoFocus, e => { e.preventDefault(); context.triggerRef.current?.focus(); })`) DEĞİŞMEDİ.
- d.ts: tüm opsiyoneller `| undefined`; `onOpenChange?: { bivarianceHack(open: boolean): void }['bivarianceHack'] | undefined` (bivaryans korunur).

**FocusScope 1.2.0 / 1.3.0 / 1.3.1** (iç paket; odak iadesi yamamız için kritik) — https://github.com/radix-ui/primitives/blob/main/packages/react/focus-scope/CHANGELOG.md
- 1.3.0: "Fixed `FocusScope` throwing a `TypeError` in test environments after teardown." (kod: kapanışta `ownerDocument` ve `CustomEvent` temizleme anında yakalanır; `setTimeout(0)` içinde `ownerDocument.body` kullanılır).
- 1.2.0: "Added `FocusScopeBranchProviderProps` export" + iç içe katman düzeltmesi (`isTargetInScope`: hedef kapsayıcıda VEYA kayıtlı dal düğümlerinden birinde ise odak geri alınmaz).
- DEĞİŞMEYEN (diff'te yok): bağlama etkisi `useEffect` içinde `previouslyFocusedElement = document.activeElement`; odak zaten içerikteyse `onMountAutoFocus` HİÇ gönderilmez; kapanışta `setTimeout(0)` içinde iptal edilebilir `focusScope.autoFocusOnUnmount` CustomEvent'i (`cancelable: true`); `defaultPrevented` değilse `focus(previouslyFocusedElement ?? body)`.

**Popover 1.2.0 / 1.3.0 / 1.3.1** — https://github.com/radix-ui/primitives/blob/main/packages/react/popover/CHANGELOG.md
- 1.2.0: "Added `Popover.Title` and `Popover.Description` parts that provide accessible names and descriptions for popover content." + iç içe katman düzeltmesi; 1.3.0: "Fixed `aria-controls` being set on `Popover.Trigger` while the popover is closed." (kurulu 1.1.23'te de `aria-controls: context.open ? contentId : undefined` zaten var → pratikte fark yok).
- Kod: modal olmayan popover içeriği `useFocusScopeBranch(contentNode)` ile üst Dialog'a dal olarak kaydolur; modal popover RemoveScroll shards kullanır.

**Tooltip 1.3.0 / 1.4.0 / 1.4.1** — https://github.com/radix-ui/primitives/blob/main/packages/react/tooltip/CHANGELOG.md
- 1.3.0: "Added support for multiple `aria-describedby` attributes." — kod: `TooltipTrigger` tüketici `aria-describedby` değeri ile `contentId`'yi birleştirir (eskiden tüketici değeri Radix'inkini eziyordu).
- 1.4.0: "Fixed a bug where tabbing away from a focusable tooltip trigger nested in a modal popover moved focus to the popover's root instead of the next element in the popover." → yeni bağımlılık react-focus-scope (`useFocusScopeBranch(contentNode)`).

**Select 2.3.8 / 2.4.0 / 2.4.1** — https://github.com/radix-ui/primitives/blob/main/packages/react/select/CHANGELOG.md
- 2.3.8: "Fixed a bug where internal event handlers were still called on disabled `Select.Item` elements."
- 2.4.0: "Fixed bugs in form-nested control components where a user-driven change was treated as programmatic in some cases, preventing bubbled event handlers from being called." · "Fixed content alignment when all items are disabled." · "Fixed a bug where updating a `Select` value programmatically while inside a `<form>` would dispatch a `click` event from the hidden bubble select that propagated to ancestor `onClick` handlers." · "Fixed a bug resulting from incorrect tree-shaking in SWC-minified code."
- Kod diff'i (163 satır): gizli native select'in `change` olayı artık `userSelection` durumuna göre `bubbles` ayarlar; `SelectItem` `disabled` iken `onClick/onPointerUp` içinde erken çıkar.
- **G66 dersi (boş dize)**: `shouldShowPlaceholder(value) { return value === "" || value === undefined }` ve `hasEmptyValueOption` mantığı iki sürümde BİREBİR aynı (diff'te yok) → sentinel gereksinimi ve src/features/academic-year/components/karar-satiri.tsx deseni etkilenmez. (Kurulu 2.3.7'de de, hedefte de "must have a value prop that is not an empty string" fırlatan bir koruma YOK; boş değer = placeholder gösterimi.)
- CSS değişkenleri aynı: `--radix-select-content-available-width/height`, `--radix-select-trigger-width` hâlâ `--radix-popper-*` değerlerinden türetiliyor (tests/features/finance-kalem-secici.test.tsx ve tests/design-guard.test.ts bu adlara bağlı).

**Slot 1.4.0 / 1.5.0** — https://github.com/radix-ui/primitives/blob/main/packages/react/slot/CHANGELOG.md
- 1.4.0: "Added support for multiple `aria-describedby` attributes." + RSC uyumu; 1.5.0: "Fixed `Slot` throwing when an `asChild` child is a lazy reference whose resolved value is itself a lazy reference." + exactOptionalPropertyTypes.
- Kod diff'i: `mergeProps` içinde `propName === "aria-describedby"` dalı eklendi: slot ve çocuk değerleri boşlukla ayrılmış kimlik kümesi olarak BİRLEŞTİRİLİR (eskiden çocuğun değeri slot'unkini eziyordu). ref birleştirme (compose-refs 1.1.5 değişmedi) AYNI.

**Tabs 1.1.22 / 1.2.0 / 1.2.1** — https://github.com/radix-ui/primitives/blob/main/packages/react/tabs/CHANGELOG.md
- 1.1.22: "Fixed a bug where a focused element inside `Tabs.Content` did not fire a blur event before the tab switched. `Tabs.Trigger` now moves focus before the tab's state change." (kod: `onMouseDown` içinde `event.currentTarget.focus()` eklendi).
- YENİ upstream gerileme #4224 (AÇIK, 2026-10-18): "After a mouse click, Tab re-entry stops on Tabs.List instead of the active tab (since 1.1.22)". Fare tıklamasından sonra Shift+Tab ile çıkıp Tab ile dönünce odak `[role=tablist]` kökünde kalır (outline yok → görünmez odak), bir Tab daha gerekir; yalnız klavye kullanımı etkilenmez. Ayrıca kontrollü Tabs'ta tıklamada `onValueChange` İKİ kez çağrılabilir. https://github.com/radix-ui/primitives/issues/4224.
- Depoda 13 dosya Tabs kullanıyor; `onValueChange` işleyicilerinin hepsi `useState` setter'ı ya da `setSearchParams(..., { replace: true })` (idempotent) → çift çağrı zararsız; kalan etki: karma (fare+klavye) kullanıcıda odak erişilebilirliği.

**DropdownMenu 2.1.25 / 2.2.0 / 2.2.1 (+ react-menu)** — https://github.com/radix-ui/primitives/blob/main/packages/react/menu/CHANGELOG.md
- menu 2.1.25: iç içe katman düzeltmesi (modal Dialog içindeki menü); 2.2.0: "Fixed a bug resulting from incorrect tree-shaking in SWC-minified code." (biz Rolldown/Vite 8 kullanıyoruz, SWC değil → etkisiz). Kod: menü içeriği dal olarak kaydolur (`useFocusScopeBranch`), modalken RemoveScroll shards. `onCloseAutoFocus` semantiği aynı (src/components/ui/disa-aktar-menusu.tsx özel kancası etkilenmez).

**Checkbox 1.4.0 · Switch 1.4.0 · RadioGroup 1.5.0** — CHANGELOG'larda aynı madde: "Fixed bugs in form-nested control components where a user-driven change was treated as programmatic in some cases, preventing bubbled event handlers from being called." Kod: gizli BubbleInput'un `click` gönderimi `userClick`/`pendingUserClickRef` ile yeniden yazıldı. Yalnız bir `<form>` içindeki kontrolleri ilgilendirir (gizli input yalnız `closest('form')` varken). Depoda `<form onChange|onClick|onInput=...>` YOK (grep 0); tests/setup.ts ResizeObserver polyfill'i boş → `use-size 1.1.5`in rAF sarmalaması testlerde etkisiz.

**Avatar 1.3.x · Label 2.1.16-17 · Separator 1.1.16/1.2.0** — yalnız tip genişletmesi + react-primitive 2.2.0 bağımlılığı; kod değişikliği yok.

**Yardımcı paketler (kod diff'i)**: use-callback-ref 1.1.5 "Fixed timing bugs in `useCallbackRef`." (callback ref'i `useInsertionEffect` ile günceller → eskiden `useEffect` sonrası bayat kapanış penceresi kapanır); use-size 1.1.5 ResizeObserver → `requestAnimationFrame`; presence 1.1.11 "Internal refactoring only; no behavioral or API changes."; dismissable-layer 1.2.0/1.2.1, portal 1.2.0, react-primitive 2.2.0, context 1.3.0, direction 1.2.0, focus-guards 1.2.0: yalnız tip (exactOptionalPropertyTypes) ve dışa aktarma biçimi; collection 1.2.0: "**Breaking:** Renamed `unstable_CollectionProps` to `unstable_CollectionSlotProps` and `unstable_CollectionItemMap` to `unstable_CollectionDict`." (yalnız `unstable_` API'si; doğrudan kullanmıyoruz) + "Fixed collections keeping a stale item order when React moved items in the DOM without remounting them."

### 2.4 Depodaki kullanım (bizi etkiler mi)

- Doğrudan `@radix-ui/*` içe aktarımı YALNIZ `src/components/ui/*` içinde: avatar.tsx, button.tsx (Slot), checkbox.tsx, date-picker.tsx (Popover), dialog.tsx + sheet.tsx (Dialog), dropdown-menu.tsx, label.tsx, radio-group.tsx + attendance-toggle.tsx (RadioGroup), select.tsx, separator.tsx, switch.tsx, tabs.tsx, tooltip.tsx.
- Tüketici dosya sayıları (src): ui/dialog 69 (68 `<DialogContent>`), ui/sheet 15, ui/select 96, ui/dropdown-menu 10, ui/tooltip 4 (+ icon-button 4), ui/checkbox 31, ui/switch 12, ui/radio-group 12, ui/tabs 13, ui/avatar 12, ui/label 104, ui/separator 3, ui/date-picker 33, ui/button 301 (`asChild` içeren 70 dosya), ui/confirm-dialog 53, ui/disa-aktar-menusu 13, ui/toast 179.
- `aria-describedby={undefined}` kaçamağı: yalnız src/components/ui/arac-cubugu.tsx (`SuzgecPaneli` → `<SheetContent size="md" aria-describedby={undefined}>`; içerikte SheetDescription YOK → yeni birleştirme mantığında da çıktı `undefined`, davranış aynı). src/components/layout/admin-shell.tsx bu kaçamağı bilinçli KULLANMIYOR (yorumda geçer).
- Not: arac-cubugu.tsx yorumundaki "Radix'in eksik açıklama uyarısı" bayat — uyarı 1.1.17'de (kurulu sürümde) zaten kaldırılmıştı ("Removed dev-only warnings for dialogs when title and/or description is not rendered."). tests/components/admin-shell.test.tsx konsol-uyarı bekçisi bu yüzden yeşil kalır.

### 2.5 Odak iadesi yaması (K-G113-20) ve tests/ui/overlay.test.tsx (36 `it`) ile etkileşim

Yama bileşenleri (src/components/ui/dialog.tsx ve sheet.tsx; simge adlarıyla): `odakliOge`, `AcanOgeKaydedici` (içeriğin İLK çocuğu; `useLayoutEffect` ile açan öğeyi kaydeder), `DialogContent`/`SheetContent` içinde `onOpenAutoFocus` (kaydı tazeler + tüketici kancasını çağırır) ve `onCloseAutoFocus` (önce tüketici kancası; `olay.defaultPrevented`, açan öğe DOM'da değil/body, odak başka öğedeyse çıkar; aksi halde `olay.preventDefault()` + `acan.focus({ preventScroll: true })`).

Kaynak karşılaştırması (kanıt) — yama bu dört Radix davranışına dayanır ve hedefte HEPSİ aynı:
1. Radix modal içerik `onCloseAutoFocus` = `composeEventHandlers(props.onCloseAutoFocus, e => { e.preventDefault(); triggerRef.current?.focus() })` → tüketici kancası ÖNCE, `defaultPrevented` ise Radix'in kendi işleyicisi atlanır. Hedefte aynı satırlar.
2. FocusScope bağlanma etkisi: odak içerikte DEĞİLSE `onMountAutoFocus` gönderilir (→ `onOpenAutoFocus`); odak içerideyse (autoFocus alanı) hiç gönderilmez — yamadaki `AcanOgeKaydedici`'nin varlık nedeni; hedefte aynı.
3. Kapanış odağı `setTimeout(0)` içinde, iptal edilebilir CustomEvent ile → testlerdeki `waitFor(() => expect(acan).toHaveFocus())` kalıbı geçerli kalır; hedefte `setTimeout(..., 0)` korunmuş.
4. StrictMode: yama `kaydedildi` ref'iyle tek kayıt yapar; Radix tarafında StrictMode ile ilgili değişiklik yok.

overlay.test.tsx madde madde: (a) `siniflar()` sınıf-dizesi iddiaları (≈20 `it`) yalnız bizim cva/sınıf çıktımıza bağlı → Radix sürümünden bağımsız; (b) `aria-labelledby/aria-describedby` bağlantı testi: DialogDescription VAR → describedby = descriptionId (birleştirme yalnız tüketici değeri verilirse fark yaratır) → geçer; (c) overlay tıklama testi `.fixed.inset-0.z-50` seçicisi bizim sınıf imzamız → geçer; (d) altSayfa sızıntı bekçisi `console.error` taraması: yeni Radix `DialogContentImpl` `aria-describedby`/`children`'ı ayrıştırıyor, `altSayfa` zaten wrapper'da ayrıştırılıyor → geçer; (e) 6 odak dönüşü testi (durumla açılan Dialog/Sheet, tüketici preventDefault, DialogTrigger regresyonu, StrictMode+autoFocus, H1 odak çalma koruması) yukarıdaki dört maddeye bağlı → beklenen: geçer (KESİN değil — çalıştırılmadı; kapı).
Ek olumlu: FocusScope 1.3.0 "teardown sonrası TypeError" düzeltmesi jsdom'da kapanış zamanlayıcısı kaynaklı olası kırılganlığı azaltır.

### 2.6 Upstream açık sorunlar (hedef sürümlerde geçerli olanlar) — 2026-10-27 GitHub taraması

| Issue | Konu | Hedefe özgü mü? |
|---|---|---|
| #4224 (açık) Tabs | fare tıklaması sonrası Tab girişi Tabs.List'te takılır | EVET — tabs 1.1.22 ile gelir (kurulu 1.1.21'de yok); kod kanıtı: `event.currentTarget.focus()` yalnız hedefte |
| #4249 (açık) DismissableLayer | Select/DropdownMenu fareyle açılıp kapanınca Dialog ilk dış tıklamayı yok sayar | HAYIR — `shouldHandlePointerDownOutside` hem kurulu dismissable-layer 1.1.19'da hem 1.2.1'de var (aynı kod) |
| #4253 (açık) DismissableLayer | Escape, katman kaydından önceki son render nedeniyle yok sayılabilir | HAYIR — issue 1.1.11 ve 1.2.1'i birlikte anıyor |
| #4250 (açık) Select | anahtarla açılışta `hideOthers` odak tetikteyken çalışır → Chrome "Blocked aria-hidden" uyarısı | HAYIR — issue 2.3.7 ve 2.4.1'de aynı sıra |
| #4254, #4226 (açık) FocusScope | yeniden-giriş koruması yok; Suspense gizle/göster açık Dialog'u yığından düşürür | HAYIR (mantık değişmedi) |
| #4246 (açık) Popover | çıkış animasyonu sırasında yeniden açılınca odak tetiğe dönmez | HAYIR/N-A — DatePicker animasyon kullanmıyor |
| #4207 (kapalı) Dialog | iOS Safari'de overlay dokunuşu kapatmayabilir (ertelenmiş pointerdown-outside) | HAYIR — `deferPointerDownOutside` kurulu sürümde de var |
| #4197 (kapalı) | "Handlers with a narrower parameter type no longer type-check" | 1.3.1 ile düzeltildi (hedef zaten .1) |
| #4189 (kapalı) | çift focus-scope kopyası → jsdom askıda | atomik yükseltmeyle önlenir |

Kaynak: https://github.com/radix-ui/primitives/issues/NUMARA (REST: api.github.com/repos/radix-ui/primitives/issues/NUMARA).

### 2.7 Bundle
Başlangıç yükünde Radix YOK: dist/assets/index-*.js dahil tüm başlangıç parçalarında "radix" dizesi 0 (bugünkü build, dist/index.html 2026-10-27 08:03); focus-scope/popper yalnız tembel parçalarda (date-picker, dropdown-menu, select, destek-oturumu-seridi, dist-q7Il8aAO, es2015). 22 paketin ESM dist/index.mjs toplamı (küçültmesiz) 269 165 → 286 023 bayt (+16 858; paket başına gzip toplamı 62 318 → 66 134, +3 816) — yalnız tembel parçalara yansır; `check:bundle` (BUDGET_BYTES 260 KB, başlangıç yükü) etkilenmez.

### 2.8 Göç adımları (Radix, TEK commit)
1. apps/web/package.json'da 13 aralığı hedef alt sınıra çek (ör. avatar `^1.3.1`, checkbox `^1.4.1`, dialog `^1.3.1`, dropdown-menu `^2.2.1`, label `^2.1.17`, popover `^1.3.1`, radio-group `^1.5.1`, select `^2.4.1`, separator `^1.2.0`, slot `^1.5.0`, switch `^1.4.1`, tabs `^1.2.1`, tooltip `^1.4.1`); `npm install` (yalnız uygulama aşamasında; yeni bağımlılık eklenmiyor) → package-lock.json.
2. `npm ls @radix-ui/react-focus-scope @radix-ui/react-dismissable-layer @radix-ui/react-presence @radix-ui/react-portal @radix-ui/react-primitive @radix-ui/react-context @radix-ui/primitive @radix-ui/react-roving-focus @radix-ui/react-collection @radix-ui/react-popper @radix-ui/react-slot --all` → her biri TEK sürüm ("deduped"); `react-use-previous` kalkmış olmalı.
3. `npm run typecheck`, `npm run lint`.
4. Hedefli vitest: tests/ui/overlay.test.tsx, tests/ui/date-picker.test.tsx, tests/ui/form-controls.test.tsx, tests/ui/domain.test.tsx, tests/ui/group4b.test.tsx, tests/ui/g113-duzen.test.tsx, tests/components/komut-kutusu.test.tsx, tests/components/admin-shell.test.tsx, tests/features/finance-kalem-secici.test.tsx, tests/features/child-form.test.tsx, tests/routes/children-form.test.tsx, tests/design-guard.test.ts.
5. Tam vitest (527 dosya / 10 273 test), sonra build + check:bundle + check:headers.
6. e2e (74 test / 36 spec); öncelik: komut-kutusu, diyalog-boyut, kura-kabul, ogrenci-ice-aktar, saglik-kayit (diyalog içi DatePicker), yeni-menusu, gelir-gider, veliler.
7. ui:tara (98 sayfa × 4 genişlik × 2 tema) + elle klavye turu: Tabs (fare→Shift+Tab→Tab, #4224), diyalog içi DatePicker/Select/Dropdown aç-kapat + Esc + dış tıklama.
8. (Öneri, yeni test dosyası) tek-kopya bekçisi: node_modules ağacında `@radix-ui/react-focus-scope` ve `react-dismissable-layer` için tek fiziksel kopya iddiası (upstream raporlayıcı da CI kapısı kurmuş).

## 3. lucide-react 1.27.0 → 1.62.0 (35 minor)

### 3.1 Yöntem (toplu)
35 ara sürümü tek tek okumak yerine: (1) registry tarball'ı (https://registry.npmjs.org/lucide-react/-/lucide-react-1.62.0.tgz) ayrı boş dizine indirildi; (2) `dist/lucide-react.d.ts` sonundaki `export { ... }` bloğu ayrıştırılarak "dışa aktarılan ad → kanonik ikon" eşlemesi çıkarıldı (kurulu 1.27.0 için aynısı); (3) `dist/esm/lucide-react.mjs` ile `icons/*.mjs` içindeki SVG düğüm verisi (key ve boşluklar atılarak) iki sürüm arasında metin düzeyinde karşılaştırıldı; (4) GitHub release notları (API, 1.28.0…1.62.0 = 35 kayıt) anahtar sözcüklerle tarandı. Hiçbir paket kodu çalıştırılmadı.

### 3.2 Depodaki kullanım (çok satırlı importlar DAHİL — scratchpad/g116-arastirma/lucide-tara.cjs)
- 185 dosya `lucide-react` içe aktarıyor (181 src + 4 tests; görevdeki 184 değeri bir test dosyası kadar eksik). 125 farklı DEĞER adı + tip `LucideIcon`. Namespace (`* as`), default, derin (`lucide-react/...`), dinamik `import()` ve `vi.mock('lucide-react')` SIFIR.
- Görev listesinde olmayıp bulunan 12 ek ad: Activity, CalendarPlus, HeartPulse, Image, LayoutDashboard, LifeBuoy, MessagesSquare, Newspaper, Package, ReceiptText, RotateCcw, ScrollText.
- Tam liste (125): Activity AlertCircle AlertTriangle Archive ArrowDown ArrowLeft ArrowLeftRight ArrowRight ArrowUp ArrowUpDown BarChart3 Bell BookOpen Bookmark Bus CalendarClock CalendarDays CalendarOff CalendarPlus CalendarRange CalendarX CalendarX2 Camera Check CheckCheck CheckCircle2 ChevronDown ChevronLeft ChevronRight ChevronUp Circle CircleHelp ClipboardCheck ClipboardList Clock3 Coins Copy Crown Download Edit2 Edit3 Eye EyeOff FileCheck FileCheck2 FileDown FilePlus FileSignature FileSpreadsheet FileText Film FlaskConical GraduationCap Hammer HandCoins Heart HeartPulse History IdCard Image Images Inbox Info LayoutDashboard LifeBuoy Loader2 Lock Mail MailCheck MapPin Megaphone Menu MessageCircle MessageCircleQuestion MessagesSquare Minus Moon MoreHorizontal MoreVertical Newspaper NotebookPen NotebookText Package Paperclip PenLine Pencil Phone Pill Plus Printer Receipt ReceiptText RefreshCw RotateCcw Save School ScrollText Search SearchX Send Settings Sheet ShieldAlert ShieldCheck ShieldQuestion Shuffle Smartphone Smile Sparkles Sun Trash2 TrendingDown TrendingUp Upload User UserCog UserMinus UserPlus UserRound Users Utensils Video Wallet X XCircle  (+ tip LucideIcon)
- Ayrıntı: scratchpad/g116-arastirma/lucide-adlar.json (ad → kullanan dosyalar).

### 3.3 Export doğrulaması (sonuç)
- 125/125 ad ve `LucideIcon` tipi 1.62.0'da export ediliyor (`MISSING in NEW: []`). Kaynak: 1.62.0 tarball dist/lucide-react.d.ts `export { ... }` ve `export type { IconNode, LucideIcon, LucideIconData, LucideIconNode, LucideProps, SVGAttributes }`.
- Toplam export sayısı 6 014 → 6 521; 1.27.0'da olup 1.62.0'da olmayan export: 0; yeni: 507. Yani bu aralıkta ad kaldırımı YOK.
- Deprecated işaretli ikonlar (1.62.0 d.ts `@deprecated`): yalnız BadgeSwissFranc, ReceiptSwissFranc, SwissFranc ("Removed because the depicted concept became obsolete and no longer had relevant use cases.", 1.42.0 PR #4799) — kullanmıyoruz.

### 3.4 Alias (eski ad) durumu
Depodaki 18 ad aslında alias (1.62.0'da hâlâ çalışır): AlertCircle→CircleAlert · AlertTriangle→TriangleAlert · BarChart3→ChartColumn · CheckCircle2→CircleCheck · CircleHelp→CircleQuestionMark · Edit2→Pen · Edit3→PenLine · FileCheck2→FileCheckCorner · FileSignature→FilePenLine · History→RotateCcwClock · Loader2→LoaderCircle · MessageCircleQuestion→MessageCircleQuestionMark · MoreHorizontal→Ellipsis · MoreVertical→EllipsisVertical · ShieldQuestion→ShieldQuestionMark · Smile→FaceSlightlySmiling · Trash2→Trash · XCircle→CircleX.
Bu aralıkta kanonik adı DEĞİŞEN yalnız iki ad: Smile (smile → face-slightly-smiling; 1.30.0 "chore(icons): refine & rename various emoji icons", PR #4606 — https://github.com/lucide-icons/lucide/releases/tag/1.30.0) ve Trash2 (trash-2 → trash; 1.41.0 "fix(icons): removed `trash` icon in favour of `trash-2`", PR #3141 — https://github.com/lucide-icons/lucide/releases/tag/1.41.0; `Trash` artık eski trash-2 çizimi, `Trash2` çizimi BİREBİR aynı kaldı). Alias kaldırma takvimi: lucide.dev/guide/version-1 ve lucide.dev/guide/react/advanced/aliased-names sayfalarında alias kaldırma politikası ya da hedef majör SÖZ EDİLMİYOR → "doğrulanamadı"; fiilî veri: 1.27→1.62 arasında 0 export kaldırıldı. Alias adlarını kanonikle değiştirmek bu iş için GEREKSİZ (ayrı, isteğe bağlı temizlik).

### 3.5 Görünümü değişen ikonlar (tasarım etkisi) — 125 ikonun 10'u
SVG düğüm verisi 1.27.0 ↔ 1.62.0 metin karşılaştırması (115'i birebir aynı; NotebookPen yalnız boşluk farkı, yol verisi aynı):

| İkon | Kullanan dosyalar (src, simge/dosya adı) | Değişiklik | Sürüm notu (birincil) |
|---|---|---|---|
| CalendarClock | features/leave/components/izin-listesi.tsx; features/staff-members/components/bugun-izinli-karti.tsx | gövde/halkalar 1 birim yukarı-içeri (`M16 2v4`→`M16 2v3`, `M3 10h5`→`M3 9h5.859`) | 1.28.0 (2026-07-30) "feat(icons): improve calendar icons centre of gravity" PR #4614 |
| CalendarDays | layout/nav-items.ts; ui/date-picker.tsx; parent-portal/etkinlikler-karti.tsx; parent-portal/mazeret-karti.tsx | rect y 4→3, ayırıcı `M3 10h18`→`M3 9h18`, noktalar 1 birim yukarı | aynı (1.28.0) |
| CalendarOff | layout/nav-items.ts; attendance/bekleyen-mazeretler.tsx | yollar yeniden çizildi | aynı |
| CalendarPlus | layout/hizli-eylemler-katalog.ts (+ tests/components/hizli-eylemler-katalog.test.ts) | gövde/artı konumu | aynı |
| CalendarRange | parent-portal/yoklama-seridi.tsx | rect y 4→3, çizgiler | aynı |
| CalendarX | routes/subscription-expired.tsx | rect y 4→3, çapraz | aynı |
| CalendarX2 | parent-portal/devamsizlik-karti.tsx; routes/portal/parent/bugun.tsx | gövde/çapraz konumu | aynı |
| CheckCircle2 (=CircleCheck) | 11 dosya: layout/nav-items.ts, calendar/meb-paneli.tsx, dashboard/kura-hazirlik-checklist.tsx, documents/evrak-matrisi.tsx, health/saglik-duzenle-modal.tsx, parent-portal/bugun-ozeti.tsx, reminders/hatirlatma-listesi.tsx, teacher-portal/gelisim-sekmesi.tsx, ilac-sekmesi.tsx, medya-yukleme-karti.tsx, routes/on-kayit/form.tsx | onay işareti `m9 12 2 2 4-4` → `m16 9-5.5 5.5L8 12` (daha uzun kanca) | 1.36.0 (2026-08-29) "fix(icons): unify check, cross and plus sizes across icons" PR #3875 |
| IdCard | parent-portal/bilgilerim-karti.tsx; routes/lottery/applications.tsx | kişi simgesi daire r 2→3 (cy 11→12), omuz yolu | 1.43.0 (2026-09-08) "fix(icons): changed `id-card` icon" PR #4820 |
| Smile | parent-portal/karne-karti.tsx | gözler nokta yerine kısa dikey çizgi (`M9 10V9`, `M15 10V9`), ağız yayı `M16.472 15a6 6 0 01-8.943 0` | 1.30.0 PR #4606 |

Bu ikonların hiçbiri BUGÜNKÜ başlangıç yükü parçasında değil (yalnız tembel parçalarda). Görsel inceleme (ui:tara + elle) ve kullanıcı tasarım onayı gerekir. Release URL kalıbı: https://github.com/lucide-icons/lucide/releases/tag/1.28.0 · /1.30.0 · /1.36.0 · /1.41.0 · /1.43.0 · /1.53.0 · /1.62.0.

### 3.6 DOM sınıf adı sözleşmesi (testler buna bağlı)
- Testler SVG sınıfına bakıyor: tests/routes/documents.test.tsx (`lucide-triangle-alert`, `lucide-circle`, `lucide-check`, `lucide-check-check`, `lucide-rotate-ccw`) ve tests/ui/group2.test.tsx (`lucide-circle-alert`, `lucide-triangle-alert`).
- 1.27.0: `lucide lucide-<kanonik>`; 1.62.0 (`buildLucideIconNode`): `lucide lucide-<name> lucide-<alias...>` — yani ek alias sınıfları gelir, eski sınıf KAYBOLMAZ. 125 ikonun hepsi için "eski sınıf yeni listede var" doğrulandı (`SINIF ADI KAYBI: []`). Örnekler: AlertTriangle → `lucide lucide-triangle-alert lucide-alert-triangle`; AlertCircle → `... lucide-circle-alert lucide-alert-circle`; Check/CheckCheck/Circle/RotateCcw değişmedi. `not.toContain('lucide-circle')` iddiası (TriangleAlert) hâlâ doğru. Smile → `lucide-face-slightly-smiling lucide-smile`; Trash2 → `lucide-trash lucide-trash-2`.
- Anlık görüntü (snapshot) testi YOK (`*.snap`, `toMatchSnapshot` 0). `aria-hidden="true"` varsayılanı iki sürümde aynı.

### 3.7 Paket yapısı: exports haritası (1.62.0'a özgü)
- 1.62.0 package.json'a `exports` ekler: `.` (types, module, node, import, require, default), `./icons`, `./icons/*`, `./types`, `./dynamic`, `./dynamic.mjs`, `./dynamic.js`, `./dynamicIconImports(.mjs)`, `./dist/esm/icons/*.mjs`, `./dist/*`, `./src/*`, `./package.json`. 1.61.0 ve kurulu 1.27.0'da `exports` YOK. Sürüm notu 1.62.0 (2026-10-27): "feat(lucide-react): add package exports for per-icon imports without changing how Node resolves the package" PR #4822.
- Bizde derin içe aktarma yok; tsconfig `moduleResolution: "bundler"` ve `types` koşulu ilk sırada → tsc sorunsuz beklenir. Çözümleme: `exports["."]` koşul sırası types → module → node → import → require → default; Vite 8 (istemci/SSR) `module` koşulunu önce görür → dist/esm/lucide-react.mjs (kurulu 1.27.0'da `module` alanı da AYNI dosyayı gösterir); yerel Node `node` koşuluyla dist/cjs/lucide-react.js'e düşer (1.27.0'da `main` aynı dosya) — her iki yolda 1.27.0 ile AYNI dosya türü; CJS çıktısı `exports.X = ...` biçimini koruyor (1.27.0: 6 014 satır, 1.62.0: 6 521 satır) → adlandırılmış export tespiti etkilenmez. (Çalıştırılarak DOĞRULANMADI → kapı: build + vitest.)
- Peer: react ^16.5.1||^17||^18||^19 + `@types/react: "*"` opsiyonel (1.49.0 "declare `@types/react` as an optional peer dependency", PR #4892).

### 3.8 API/tip değişiklikleri
`LucideProps.absoluteStrokeWidth` @deprecated → `nonScalingStroke` (1.53.0 "rename absolute stroke width to non-scaling stroke", PR #4956); `IconNode` @deprecated → `LucideIconNode`; `createLucideIcon(iconDataOrName, iconNode?, aliases?)` yeni nesne biçimi (eski imza korunur); `LucideIcon` tipi aynı. Depo yalnız `size` (597 yerde) ve `strokeWidth` (5 yerde) geçiyor; `absoluteStrokeWidth`, `nonScalingStroke`, `IconNode`, `createLucideIcon`, `LucideProvider` kullanılmıyor → etkilenmez.

### 3.9 Boyut
- 125 ikonun TÜM modülleri + çalışma zamanı, küçültmesiz gzip: 11 048 → 12 625 B (+1 577 B; ham üst sınır).
- Bugünkü dist (08:03) başlangıç yükünde yalnız lucide ÇALIŞMA ZAMANI (dist-Dxt3Fg23.js sonunda Icon/createLucideIcon) ve 11 ikon tanımı (index-*.js) var; kalan ikonlar tembel parçalarda. Çalışma zamanı farkı +1 056 B (Icon + buildLucideIconNode + toLucideIconData), 11 ikon +63 B → başlangıç yükü tahmini +0,7…1,1 KB gzip (küçültme sonrası; ÖLÇÜLMEDİ). d.ts 2,27 → 2,32 MB, node_modules/lucide-react 36 → 45 MB (zararsız).

### 3.10 1.62.0 mı 1.61.0 mı
- 1.62.0 BUGÜN (2026-10-27 06:07 UTC) yayımlandı; yeniliği: `exports` haritası + `hockey-stick` ikonu + build-icons Windows yolu düzeltmesi. 1.61.0 (2026-10-21, 6 gün önce) ile karşılaştırma: 125 ikonun çizimi BİREBİR aynı (`geometri DEĞİŞEN 0`); fark yalnız `exports`.
- "En güncel" için 1.62.0; "kararlı" (≥ 1 haftalık) için 1.61.0 daha temkinli. Teknik uyumluluk iki sürüm için de aynı görünüyor; 1.62.0 seçilirse ek kapı: build + tam vitest (exports çözümlemesi). Karar: Fable/kullanıcı.

### 3.11 Göç adımları
1. package.json `"lucide-react": "^1.62.0"` (ya da `^1.61.0`), `npm install` → lockfile.
2. `npm run typecheck`; hedefli vitest: tests/routes/documents.test.tsx, tests/ui/group2.test.tsx, tests/ui/g113-duzen.test.tsx, tests/ui/katlanir-bolum.test.tsx, tests/components/hizli-eylemler-katalog.test.ts, tests/components/komut-kutusu-mantik.test.ts.
3. `npm run build` + `npm run check:bundle`; tam vitest; ui:tara.
4. 10 ikon için görsel inceleme (özellikle Smile, CheckCircle2, takvim ailesi) ve kullanıcı onayı.
5. Alias → kanonik ad temizliği BU commit'te YAPILMAZ.

## 4. react-day-picker 10.0.1 → 10.0.2 (2026-09-30)

- Birincil kaynak: https://github.com/gpbl/react-day-picker/releases/tag/v10.0.2 — üç madde: "fix: preserve focus when controlled month changes replace the focused day." (#3010); "fix: import date-fns functions and DayPicker locales from their subpaths" (#3020); "fix: avoid loading all date-fns locales when importing a locale subpath." (#3007).
- Tarball diff'i (kurulu 10.0.1 ↔ 10.0.2): package.json'da yalnız `version` farkı (bağımlılıklar `@date-fns/tz ^1.4.1`, `date-fns ^4.1.0`; peer react >=16.8.0, @types/react opsiyonel; engines node >=18; aynı `exports`). ESM'de değişen DOSYALAR: classes/DateLib.js + noonDateLib.js (date-fns işlevleri alt yoldan: `date-fns/addDays` vb.), useFocus.js (yeni `useEffect`: odaklanan gün artık görünmüyorsa `setFocused(focusTarget)`), 95 yerel dil dosyası (yalnız `date-fns/locale` → `date-fns/locale/<kod>` içe aktarımı), types/props.d.ts (yalnız yorum).
- **tr yerel dili**: dist/esm/locale/tr.js'de TEK fark `import { tr as dateFnsTr } from "date-fns/locale/tr"`; etiketler (`Bugün, …`, `…, seçili`, `Ayı seçin`, `Sonraki aya git`…) BİREBİR aynı → e2e (kura-kabul, ogrenci-ice-aktar, saglik-kayit) ve tests/ui/date-picker.test.tsx etiket beklentileri korunur. `react-day-picker/locale` barrel'ı (`export { tr } from "./locale/tr.js"`) aynı. date-fns 4.4.0 `./locale/tr`, `./addDays`… alt yollarını export ediyor (kurulu exports haritası kontrol edildi).
- useFocus değişikliği: yalnız `focusedDay` doluyken ve ekranda artık görünmüyorsa tetiklenir; bizim DatePicker kontrollü `month` KULLANMIYOR (`defaultMonth` + `captionLayout="dropdown"` + `autoFocus`); ay/yıl `<select>`'ine geçişte gün düğmesi blur olduğundan `focusedDay` boşalır → yeni etki pratikte devreye girmez (kapı: tests/ui/date-picker.test.tsx 35 `it` + e2e).
- v10.0.0 kırıcı kaldırmalar (initialFocus, fromMonth/fromYear/toMonth/toYear, formatMonthCaption, labelDay… ) zaten geçilmiş: src/components/ui/date-picker.tsx `autoFocus`, `startMonth`, `endMonth`, `captionLayout`, `classNames` kullanıyor.
- Bundle: kurulu dist'te tr dışı date-fns yerel dilleri YOK (date-picker parçası tembel; Kiril/Arapça dizeler yalnız exceljs'te) → tree-shaking zaten çalışıyor, bu düzeltme bizde bundle'ı değiştirmez.
- Göç: `"react-day-picker": "^10.0.2"`; hedefli vitest (date-picker, lottery-application-sihirbaz, children-form, on-kayit-form…); e2e DatePicker akışları.

## 5. sonner 2.0.7 → 2.0.8 (2026-08-09; 2.0.7'den 12 ay sonra ilk sürüm)

- Birincil kaynak: https://github.com/emilkowalski/sonner/releases/tag/v2.0.8 — "Added support for custom aria labels (#704)", "Fixed handling when `hotkey` is an empty array (#703)", "keep the toaster as top layer when react-aria modal is open (#699)", "add missing safari prefix (#710)", "Fix event listener removal in hooks.tsx (#711)", "Fix dismiss for custom toast (#717)", "Use variables in close button colors instead of hardcoded values (#726)", "Fix a batch of reported issues (#777)".
- Tarball diff'i (dist/index.mjs 65 887 → 69 795 B ham; styles.css 17 464 → 17 681 B; index.d.ts):
  1. **`Observer.subscribe` artık etkin toast'ları yeniden oynatır**: yeni `this.getActiveToasts().forEach(toast => subscriber(toast))` (yorum: "A toast can be created before the `Toaster` had a chance to subscribe ... Replay whatever is still active so it doesn't get lost."). 2.0.7'de `subscribe` yalnız aboneyi ekliyordu. `Toaster` içindeki abonelik efekti `[toasts]` bağımlılığından `[]`'e indi (yeniden abonelik/oynatma önlenir). Etkin = `dismissedToasts` içinde olmayan; zamanlayıcıyla kapanan/kullanıcının kapattığı toast `removeToast` → `ToastState.dismiss(id)` ile işaretlenir (bu davranış kurulu sürümde de aynı). Dolayısıyla: Toaster, toast zaman aşımına uğramadan UNMOUNT edilirse toast "etkin" kalır ve sonraki bir Toaster mount'unda YENİDEN gösterilir.
  2. `dismiss(id)` artık `pendingDismissals` (rAF) izler; `create` bekleyen kapatmayı iptal eder (StrictMode çift efekt düzeltmesi); `dismiss()` (kimliksiz) yalnız etkin toast'ları kapatır; geçmiş (`getHistory`) 100 ile sınırlanır; `type: undefined` ile tür sıfırlama; `classNames.default` anahtarı.
  3. ToasterProps: yeni `customAriaLabel?: string` (eklemeli); ikonlara `aria-hidden="true"`; `hotkey` boş dizi koruması; `data-react-aria-top-layer` niteliği; kaydırma yönü sönümlemesi.
  4. CSS (styles.css, tam diff): `[data-content]` kutusuna `flex: 1; min-width: 0;` (başlık/açıklama kalan alanı doldurur — eylem düğmeli toast'ta düzen kayabilir); kapatma düğmesi `color: var(--gray12)` → `var(--normal-text)`, `border: 1px solid var(--gray4)` → `var(--normal-border)`; `[data-swiped='true']` için `-webkit-user-select: none`. `richColors` kapalı ve kendi `classNames`'imiz `!important` ile baskın; görsel fark küçük ama ui:tara toast içermez → elle bakış.
- **Bizi etkiler mi (evet — test altyapısı)**: src/components/ui/toast.tsx tek tüketici (`Toaster`, `toast`). Gerçek `<Toaster/>`/kabuk (AppShell, AdminShell, AuthLayout…) render eden `.test.tsx` dosyası 150 (130'u doğrudan `<Toaster`); bunların ~96'sında ≥2 `it` + toast benzeri metin iddiası var (sezgisel üst sınır). sonner durumu modül düzeyi tekil (Observer); Vitest modül kaydı dosya başına olduğundan AYNI dosyadaki ardışık testlerde, önceki testin zaman aşımına uğramamış toast'ı sonraki testin yeni Toaster'ına OYNATILIR → aynı metinli toast için `findByText`/`getByText` "birden çok öğe", `queryByText(...) null` iddiaları ise yanlış kırmızı verebilir. Üretimde karşılığı: layout değişiminde (AuthLayout → AppShell → onboarding; her birinin kendi Toaster'ı var) 4 sn dolmamış bir toast yeni Toaster'da yeniden belirir.
- Önerilen önlem (karar Opus kartında): (A) tests/setup.ts'e `afterEach(() => { toast.dismiss(); })` (sonner'dan doğrudan; yalnız jsdom projesi) ya da (B) `Toaster` sarmalayıcısında `useEffect(() => () => { sonnerToast.dismiss(); }, [])` — hem test hem üretimde 2.0.7 semantiğini (toast ömrü = Toaster ömrü) geri getirir. tests/components/toast-tekil.test.ts `vi.mock('sonner')` ile node projesinde çalışır, etkilenmez. Kapı: tam vitest (150 dosya), tests/ui/group4b.test.tsx, tests/ui/layout.test.tsx (tek mount iddiası), tests/ui/auth-layout.test.tsx.
- e2e: e2e/gelir-gider.spec.ts ve e2e/giris-google.spec.ts `[data-sonner-toaster]` seçicisini kullanıyor (2.0.8'de aynı). Yorum bayatlığı: gelir-gider.spec.ts "sonner 2.0.7" anıyor (yalnız yorum).
- peer: react/react-dom ^18||^19||^19.0.0-rc, @types/react opsiyonel → React 19.2.8 uyumlu.
- Bundle: sonner başlangıç yükünde (index-*.js; CSS de JS içine `__insertCSS` ile gömülü). index.mjs ham +3 908 B, gzip(küçültmesiz) 13 416 → 14 603 (+1 187) → başlangıç yükü tahmini +0,6…1,0 KB gzip.
- Göç: `"sonner": "^2.0.8"`; test kirlenmesi önlemi (yukarıda); tam vitest.

## 6. tailwind-merge 3.6.0 → 3.7.0 (2026-09-12)

- Birincil kaynak: https://github.com/dcastil/tailwind-merge/releases/tag/tailwind-merge%403.7.0 — Yeni: `fromTheme` getter'ları `themeKey` özelliği sunar; sürüm etiketleri paket adını içerir. Düzeltmeler: "Fix arbitrary values using `color()` or `light-dark()` being classified as lengths instead of colors" (#712), "Fix bare `bg-conic` not merging" (#708), "Fix `columns-auto` not conflicting with other `columns` classes" (#707), "Fix container sizes like `inline-2xl` not merging" (#706), "Fix `max-h-none` missing in max-h class group" (#704), "Fix axis shorthands like `px` not overriding logical sides like `ps`" (#705), "Fix `leading-none` being removed when the leading theme scale is overridden" (#689), "Fix deprecated `shadow-inner` being classified as shadow color instead of shadow" (#703). Tailwind v4.3 desteği ZATEN 3.6.0'daydı ("Add support for Tailwind CSS v4.3", #677); 3.7.0 yeni Tailwind sürümü eklemez.
- Tarball diff'i (dist/bundle-mjs.mjs, types.d.ts): yukarıdaki maddelerin birebir karşılığı (`columns` + 'auto', `max-h` + 'none', `leading` + 'none', `conic` + '', `shadow` + 'inner', `inline` ailesine `themeContainer`, `px: ['ps','pe','pr','pl']`, `inset-x/y`, `border-w-*`, `scroll-*` mantıksal yanlar). Ham +518 B, gzip(küçültmesiz) +63 B.
- **cn() davranışı**: src/lib/cn.ts `extendTailwindMerge({ extend: { classGroups: { 'font-size': ['text-caption','text-body','text-subtitle','text-title','text-display','text-dokunmatik'] } } })` — API ve tipler değişmedi (types.d.ts diff'inde `extend`/`classGroups` yok). Depoda etkilenen sınıfların hiçbiri YOK: ps-/pe-/ms-/me- 0, `max-h-none`, `columns-auto`, `inline-*`, `bg-conic`, `shadow-inner`, `leading-none` 0 (grep, src). Özel `max-h-diyalog-azami`/`text-dokunmatik` token'ları davranışı: `max-h` grubuna yalnız 'none' eklendi; bilinmeyen özel jetonlar önceden olduğu gibi grup dışında kalır. tests/cn.test.ts üç iddiası etkilenmez (beklenen; çalıştırılmadı).
- Göç: `"tailwind-merge": "^3.7.0"`; kapı: tests/cn.test.ts, tests/design-guard.test.ts, tam vitest (sınıf birleştirme bütün bileşenlerde dolaylı).

## 7. @tanstack/react-query 5.101.4 → 5.105.0 (5.105.0: 2026-10-26)

- Birincil kaynaklar: https://github.com/TanStack/query/blob/main/packages/query-core/CHANGELOG.md ve .../packages/react-query/CHANGELOG.md (5.102.0–5.105.0 aralığı satır satır okundu); sürüm etiketi örneği https://github.com/TanStack/query/releases/tag/%40tanstack%2Freact-query%405.104.0 (GitHub API'den çekilen son 200 release kaydı 2026-09-26'a / 5.103.3'e kadar geri gidiyor; 5.102.x–5.103.2 için paket CHANGELOG.md dosyaları kullanıldı).
- 5.102.0 (2026-08-22, minor): "add query and infiniteQuery methods, deprecate old imperative methods" (#10658); react-query: `usePrefetchQuery`/`usePrefetchInfiniteQuery` artık `queryClient.query/infiniteQuery` kullanır (#10668); "Remove experimental render-time prefetching and the `promise` property from query results." (#11221); "remove unused experimental_beforeQuery and experimental_afterQuery hooks" (#11233); "fix: make mutation variables optional when `undefined extends TVariables`" (#8737); "Default `TData` of `UseInfiniteQueryOptions` and `UseSuspenseInfiniteQueryOptions` to `InfiniteData<TQueryFnData>`" (#11147); "revert: remove NoInfer from useQuery return types" (#11245); "fix: resetQueries now preserves the queries matched before query.reset() changes their state." (#11211); "Reattach `MutationObserver` to its current mutation when a listener subscribes again" (#11172); select/placeholderData düzeltmeleri (#11161, #11011).
- 5.103.0 (2026-09-16, minor): "Prevent longer partial query-key filters with trailing undefined values from matching shorter query keys." (#11502); `FocusManager/OnlineManager/TimeoutManager` tipleri export; 5.103.2: "Ignore removal requests for query instances that are no longer stored in the cache."
- 5.104.0 (2026-09-26, minor): "Build projects with Vite 8" (#11650) — yalnız derleme çıktısı (JSDoc yorumları dist'e girer; ham boyut şişer ama yorumsuz boyut küçülür). 5.104.2: "start queued scoped mutations when the window is not focused"; 5.104.3: setQueryData updater tip daraltması; 5.104.4: "Clear the mutation cache before notifying subscribers so `useMutationState` and `useIsMutating` update correctly after `queryClient.clear()`", "Preserve a stored `null` first page parameter when refetching an infinite query", "Allow queries with falsy errors to retry on mount when `throwOnError` returns false", `@types/react` opsiyonel peer; 5.104.5: Suspense optimistik fetch, `useMutationState/useIsMutating` filtre değişiminde yeniden hesap.
- 5.105.0: query-core "No changes in this release."; react-query yalnız bağımlılık. Tarball diff'i 5.104.5 ↔ 5.105.0: JS çıktısı AYNI (yalnız `query.ts`te oxlint yorum satırı + JSDoc; HydrationBoundary kaynağında yorum) → 5.105.0, 5.104.5 (8 günlük) ile işlevsel olarak özdeş.
- Varsayılanlar DEĞİŞMEDİ (kaynak): `gcTime` 5 dk (`5 * 60 * 1e3` ↔ `3e5`), sunucuda Infinity; `staleTime` varsayılanı 0; retryDelay `Math.min(1e3 * 2 ** failureCount, 3e4)`. Depodaki src/lib/query.ts (`retry: 1`, `staleTime: 30_000`, `refetchOnWindowFocus: false`) etkilenmez.
- **Deprecation (5.102.0+, d.ts `@deprecated`, "This method will be removed in the next major version.")**: `fetchQuery`, `prefetchQuery`, `ensureQueryData`, `fetchInfiniteQuery`, `prefetchInfiniteQuery`, `ensureInfiniteQueryData` (+ `FetchQueryOptions`, `EnsureQueryDataOptions`, `FetchInfiniteQueryOptions`, `EnsureInfiniteQueryDataOptions` tipleri). Depoda: `queryClient.fetchQuery` — src/features/fees/api.ts, src/features/reminders/api.ts (+ tests/features/legal-api.test.ts, tests/routes/guards.test.tsx). Çalışma zamanı etkisi YOK; ESLint kuralı (`no-deprecated`) etkin değil → lint kırmızı olmaz. `queryClient.query({ ...options })` göçü ayrı iş.
- Kullanılmayanlar (grep): `experimental_*` 0, query sonucu `.promise` 0, `usePrefetch*` 0, `useSuspense*` 0, `hydrate/dehydrate` 0, `streamedQuery` 0.
- Depo içe aktarımları (14 ad, 443 dosya): QueryClientProvider, useQuery, useQueryClient, useMutation, QueryClient, keepPreviousData, UseQueryResult, useInfiniteQuery, QueryKey, MutationCache, QueryClientContext, UseMutationResult, queryOptions, useQueries — hepsi 5.105.0 d.ts'te export (kontrol edildi). `useInfiniteQuery` 5 yerde (TData varsayılanı değişimi → tsc kapısı).
- Sorgu anahtarı süzgeci riski (#11502): 49 anahtar fabrikası tarandı; SONU `undefined` olabilen fabrika yok (tek opsiyonel parametre `platform-admin/api/keys.ts` `auditActors(dahil?)` → `dahil ?? null`); invalidate/remove/reset çağrılarında (≈218 basit biçim) filtreler fabrika çıktısı ya da sabit sonlu dizi → risk çok düşük.
- Açık regresyon taraması (GitHub arama, 2026-08-20 sonrası "regression"): react-query'ye özgü AÇIK kayıt yok (açıklar svelte/solid); kapalılar: #11307 `hydrate()` undefined (kullanmıyoruz), #11327/#11304 falsy error (5.104.4 / 5.102.6 ile düzeldi).
- Bundle: query-core build/modern yorumsuz ham 97 937 → 85 268 B, gzip(küçültmesiz) 19 052 → 17 459 (−1 593 B) → başlangıç yükünde hafif KÜÇÜLME beklenir (ölçülmedi).
- peer: react ^18||^19, @types/react opsiyonel.
- Göç: `"@tanstack/react-query": "^5.105.0"` (query-core 5.105.0 otomatik); tsc (özellikle useInfiniteQuery/useMutation tipleri), tam vitest, `fetchQuery` deprecation notu.

## 8. Kapılar (hangi test neyi ölçer) ve önerilen sıra

| Kapı | Paket(ler) | Ölçtüğü / beklenti |
|---|---|---|
| `npm run typecheck` (tsc, strict) | hepsi | Radix d.ts (`| undefined`, bivarianceHack), lucide d.ts, TanStack tipleri (`useInfiniteQuery` TData, mutation variables), sonner `ToasterProps` |
| `npm run lint` (eslint 0) | hepsi | `no-deprecated` etkin değil → deprecation kırmızı vermez |
| tests/ui/overlay.test.tsx (36 `it`) | Radix dialog/focus-scope + wrapper yama | sınıf sözleşmesi, aria bağları, Esc/X/overlay kapatma, 6 odak dönüşü testi (K-G113-20), altSayfa sızıntı bekçisi |
| tests/ui/date-picker.test.tsx (35 `it`), tests/routes/children-form.test.tsx, lottery-application-sihirbaz, on-kayit-form | popover + react-day-picker | tr etiketleri, odak, takvim akışı |
| tests/ui/form-controls.test.tsx, tests/ui/domain.test.tsx (AttendanceToggle) | checkbox/switch/radio/select | form-nested olay mantığı, radiogroup rolleri |
| tests/components/komut-kutusu.test.tsx, komut-kutusu-mantik.test.ts, admin-shell.test.tsx | dialog/sheet | Ctrl+K diyalog odağı, "Missing Description" konsol bekçisi |
| tests/features/finance-kalem-secici.test.tsx, tests/design-guard.test.ts | select | `--radix-select-*` CSS değişken adları |
| tests/routes/documents.test.tsx, tests/ui/group2.test.tsx | lucide | `lucide-*` sınıf adları (§3.6: korunur) |
| tests/ui/group4b.test.tsx, tests/ui/layout.test.tsx, tests/ui/auth-layout.test.tsx, tests/components/toast-tekil.test.ts + 150 Toaster/kabuk render eden dosya | sonner | toast sınıfları, tek mount, sızıntı (§5) |
| tests/cn.test.ts | tailwind-merge | font-size grubu genişletmesi |
| tests/tokens.test.ts, tests/kontrast.test.ts | — | app.css token'ları; bu paketlerden ETKİLENMEZ |
| Tam vitest (527 dosya / 10 273 test) | hepsi | asıl genel kapı; Radix çift-kopya hatası burada "askıda kalma" olarak görünür |
| `npm run build` + `check:bundle` (260 KB, bugünkü ölçüm 252,11 KB) | lucide, sonner, TanStack, tailwind-merge | Radix başlangıç yükünde YOK; tahmini net +0,3…+1,1 KB (lucide +0,7…1,1; sonner +0,6…1,0; tailwind-merge ~0,06; TanStack −1,0…−1,6; hepsi küçültmesiz gzip farkından tahmin, ÖLÇÜLMEDİ); bütçe boşluğu 7,89 KB |
| `check:headers` | — | etkilenmez |
| `ui:tara` (98 sayfa × 4 genişlik × 2 tema) | lucide (10 ikon), Radix | taşma 0 beklenir; ikon görünümleri elle onay |
| e2e (74 test / 36 spec) | Radix, sonner, rdp, lucide | öncelik: komut-kutusu, diyalog-boyut, kura-kabul, ogrenci-ice-aktar, saglik-kayit, yeni-menusu, gelir-gider, veliler, giris-google |
| pgTAP (149 / 7 197) | — | frontend paketleri; ETKİLENMEZ |

Önerilen sıra (her biri ayrı `chore` commit'i, kendi kapılarıyla; push yok):
1. react-day-picker 10.0.2 + tailwind-merge 3.7.0 + @tanstack/react-query 5.105.0 (düşük risk; yalnız package.json + lockfile).
2. Radix ×13 TEK commit (§2.8) — atomik; `npm ls` tek-kopya doğrulaması zorunlu.
3. sonner 2.0.8 + toast sızıntı önlemi (tests/setup.ts ya da src/components/ui/toast.tsx) — Opus kartına dosya listesi olarak yazılmalı.
4. lucide-react (1.62.0 ya da 1.61.0) — görsel onay (10 ikon) sonrası.

## 9. Risk özeti

Genel risk: ORTA (engelleyici uyumsuzluk bulunmadı; riskler ölçülebilir ve sınırlı).
- Radix kısmi yükseltme → çift focus-scope → jsdom askıda (upstream #4189): atomik commit ile önlenir.
- sonner 2.0.8 etkin-toast oynatması → 150 dosyalık Toaster/kabuk testlerinde kirlenme olasılığı: tek satırlık önlem var; tam vitest ile ölçülmeli.
- Tabs #4224: karma (fare+klavye) kullanımda odak erişilebilirliği gerilemesi (13 dosya); upstream açık.
- lucide: 10 ikonun çizimi değişir (özellikle Smile, CheckCircle2, takvim ailesi) — tasarım onayı; 1.62.0 bugünkü sürüm + yeni exports haritası.
- Doğrulanmayan: hiçbir build/vitest/tsc/e2e koşulmadı; "geçer" ifadeleri kaynak diff'ine dayalı beklentidir.

## 10. Açık sorular / karar gerektirenler

1. lucide-react: 1.62.0 (bugün yayımlandı, `exports` haritası yeni) mı, 1.61.0 (6 gün, ikonlar birebir aynı) mı? (kullanıcı/Fable)
2. Tabs #4224 gerilemesi kabul edilebilir mi? (Tabs'ı eski sürümde bırakmak çift roving-focus/presence kopyası doğurur → önerilmez; upstream düzeltmesi beklenebilir.)
3. Radix için tekil paketler yerine `radix-ui` şemsiye paketine geçiş (maintainer önerisi; yeni bağımlılık kuralı → kullanıcı kararı; 13 sarmalayıcıda içe aktarma yolu değişir).
4. sonner sızıntı önlemi: (A) tests/setup.ts `afterEach(() => toast.dismiss())` mi, (B) `Toaster` sarmalayıcısında unmount'ta `dismiss()` mi? (B) üretimde de 2.0.7 semantiğini korur.
5. 10 ikonun yeni çizimleri için tasarım onayı.
6. Bayat yorumlar (arac-cubugu.tsx "Radix uyarısı", e2e/gelir-gider.spec.ts "sonner 2.0.7") bu işte mi, ayrı işte mi düzeltilir? (kapsam kuralı: ayrı)
7. Ayrı işler: `fetchQuery` → `queryClient.query` göçü; legacy ikon alias adlarını kanonik adlara taşıma (18 ad); Radix tek-kopya bekçi testi.
8. check:bundle ölçümü bütçeyi aşarsa BUDGET_BYTES kararı (kullanıcı).
9. Doğrulanamadı: lucide alias kaldırma takvimi (resmî belgede yok); `exports` haritasının Vite 8/Vitest altındaki çalışma zamanı çözümlemesi (statik analizle uyumlu görünüyor, koşulmadı).

## 11. Kaynaklar (birincil)

Radix: https://github.com/radix-ui/primitives/blob/main/packages/react/{dialog,focus-scope,popover,tooltip,select,slot,tabs,menu,dropdown-menu,checkbox,switch,radio-group,avatar,label,separator,popper,collection,presence,dismissable-layer,use-callback-ref,use-size}/CHANGELOG.md · https://github.com/radix-ui/primitives/blob/main/packages/core/primitive/CHANGELOG.md · issue'lar: https://github.com/radix-ui/primitives/issues/4189 , /4224 , /4249 , /4253 , /4250 , /4254 , /4226 , /4246 , /4207 , /4197 · https://www.radix-ui.com/primitives/docs/overview/releases · registry: https://registry.npmjs.org/@radix-ui/react-dialog/1.3.1 (ve diğerleri), tarball https://registry.npmjs.org/@radix-ui/react-dialog/-/react-dialog-1.3.1.tgz
lucide: https://github.com/lucide-icons/lucide/releases/tag/1.28.0 · /1.30.0 · /1.36.0 · /1.41.0 · /1.42.0 · /1.43.0 · /1.49.0 · /1.53.0 · /1.62.0 · https://lucide.dev/guide/version-1 · https://lucide.dev/guide/react/advanced/aliased-names · https://registry.npmjs.org/lucide-react/-/lucide-react-1.62.0.tgz · https://registry.npmjs.org/lucide-react/-/lucide-react-1.61.0.tgz
react-day-picker: https://github.com/gpbl/react-day-picker/releases/tag/v10.0.2 · https://github.com/gpbl/react-day-picker/releases/tag/v10.0.0 · https://registry.npmjs.org/react-day-picker/-/react-day-picker-10.0.2.tgz
sonner: https://github.com/emilkowalski/sonner/releases/tag/v2.0.8 · https://registry.npmjs.org/sonner/-/sonner-2.0.8.tgz
tailwind-merge: https://github.com/dcastil/tailwind-merge/releases/tag/tailwind-merge%403.7.0 · https://github.com/dcastil/tailwind-merge/releases/tag/v3.6.0 · https://registry.npmjs.org/tailwind-merge/-/tailwind-merge-3.7.0.tgz
TanStack Query: https://github.com/TanStack/query/blob/main/packages/query-core/CHANGELOG.md · https://github.com/TanStack/query/blob/main/packages/react-query/CHANGELOG.md · https://registry.npmjs.org/@tanstack/react-query/-/react-query-5.105.0.tgz · https://registry.npmjs.org/@tanstack/query-core/-/query-core-5.105.0.tgz
npm advisory (toplu, salt okuma): https://registry.npmjs.org/-/npm/v1/security/advisories/bulk (21 paket × mevcut/hedef sürümler → `{}`)

## 12. Ek: doğrulanamayan / sınırlar
- Çalıştırılmadı: build, vitest, tsc, eslint, e2e, ui:tara, check:bundle — tüm "beklenen geçer" ifadeleri kaynak (diff/CHANGELOG) okumasına dayanır.
- Bundle tahminleri küçültmesiz gzip farkından türetildi (başlangıç parçası içeriği bugünkü dist/ taramasıyla belirlendi); gerçek değer `npm run build && npm run check:bundle` ile ölçülmeli.
- radix-ui.com sürüm notları sayfası ekim sürümlerini içermiyor; Radix için kanıt CHANGELOG.md + tarball kodu.
- lucide'in alias/deprecation yaşam döngüsü belgelenmemiş (version-1 ve aliased-names sayfalarında yok).
