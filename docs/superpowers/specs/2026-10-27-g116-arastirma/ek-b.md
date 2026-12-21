# G116 — Ek tur B: Opus'un doğrulayamadığı yedi soru (Sonnet-B araştırma notları)

Tarih: 2026-10-27 (UTC 13:2x) · HEAD `114e2efa` (dal `dev`) · Yazan: Sonnet-B (araştırma ek turu)
Kapsam: YALNIZ araştırma. Kurulum, build, test, depo dosyası değişikliği YAPILMADI. Depo salt-okunur okundu (`cat`/`grep`/`node -p` ile paket sürümü okuma, `npm ls` salt-okunur), `npm view`, `gh api` (yalnız GET) + `gh run view --log`, `curl` (raw.githubusercontent / unpkg), WebFetch/WebSearch kullanıldı. Canlı Supabase projesine / MCP bağlayıcılarına DOKUNULMADI (kapsam dışı).
Çalıştırılan tek kod: scratchpad'e yazılmış, yalnız test/kaynak dosyalarının METNİNİ okuyan `.cjs` betikleri (hiçbir paket kodu, test ya da build çalışmadı).
Ham dosyalar: `C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/acfe6497-e824-4e86-821d-92fbd5047bfa/scratchpad/g116-arastirma/ek-b-ham/` (jsdom/user-event sürüm notları, jsdom 30.0.0 ↔ 30.1.3 kaynak kopyaları, Vitest 5.0.5 kaynakları, deploy günlükleri `deploylogs/`, `clearmocks-tara*.cjs` + çıktıları, `clearmocks-61-dosya.txt`, `lucide/`, `radix/`, `supabase-cli/`, `edge-runtime/`).

Düzeltme (görev metni): odak/overlay testi `apps/web/tests/ui/overlay.test.tsx` (36 `it`); `tests/components/overlay.test.tsx` diye bir dosya YOK.

## 0. Özet tablo

| # | Soru | Yanıt (tek cümle) | Kesinlik |
|---|---|---|---|
| 1 | RHF 7.92.0 ne zaman? | Resmî tarih YOK; düzeltme master'da, 7.92.0 npm'de yok (E404). Kadansa göre en olası pencere 2026-10-30 … 11-08 (en olası 11-05 … 11-08). | olasi |
| 2 | jsdom 30.1.x odak + user-event 14.6.x, overlay ve 44 `toHaveFocus`? | Gözlemlenebilir fark beklenmiyor; jsdom odak modeli baştan yazıldı (6 somut fark), bunların hiçbiri repo testlerinde bir iddiayı kıracak biçimde kullanılmıyor; kesinleştirme K4 çift koşusunda. | olasi |
| 3 | Vitest 5 `clearMocks:true` bir testi kırar mı? | Kırması beklenmiyor: kırılgan kalıp (beforeAll/modül-üstü/setup geçmişi) repoda yok; 0 "yalnız-iddia" test; kesinleştirme `vitest run --clearMocks` (4.1.10'da mevcut). | olasi |
| 4 | React 19.3 paralel transition'lar soğuk açılış kaplaması sayısını değiştirir mi? | Beklenmiyor: değişiklik yalnız FARKLI state kuyruklarındaki transition'ları bağımsızlaştırır; uygulamada tek transition kaynağı RR'ın tek `useState` kuyruğu. | olasi |
| 5 | Radix Dialog 1.3.1 tek kopyada `body` pointer-events'i her durumda geri alır mı? | Standart akışlarda evet (kod + Radix testleri); "her durumda" diye kanıtlayan kaynak yok; bilinen sızıntı nedeni modül kopyası çoğalması. | olasi |
| 6 | Canlı Edge Function'lar hangi supabase-js ile paketli? | 26/26 büyük olasılıkla 2.118.0 (deploy günlüğü + eszip + npm zaman çizelgesi zinciri); canlı artefakt okunmadı. | olasi |
| 7 | lucide 1.62.0 `exports` → Vitest node projesinde CJS giriş test davranışını değiştirir mi? | Hayır: Vitest `module` koşulunu bilerek kapatıyor; 1.27.0 bugün de CJS `main`'e, 1.62.0 `exports.node` ile AYNI dosyaya çözülür (CJS→CJS). | kesin (yalnız çözümleme kapsamında) |

---

## 1. React Hook Form 7.92.0 (#13944 düzeltmesi) ne zaman yayımlanacak?

**Yanıt.** Henüz yayımlanmadı ve duyurulmuş tarih yok.

Doğrulanan olgular:
- `npm view react-hook-form dist-tags` → `latest: 7.91.0` (`time['7.91.0']` = 2026-10-23T21:37:28Z). `npm view react-hook-form@7.92.0` → `E404 No match found for version 7.92.0`.
- master `package.json` `"version": "7.91.0"`; master `CHANGELOG.md` tepesi `## [7.91.0] - 2026-10-24` ("Unreleased" bölümü yok).
- Düzeltme: PR #13945 "fix #13944 useFormState / Controller deep-clone the entire form state on every mount and unmount" — `merged_at 2026-10-25T06:34:46Z`, merge commit `360dbd74244f4d449013f8f44efaaf92f8c55bbb`, birleştiren bakımcı `bluebill1049`; #13944 aynı dakikada kapandı (`state_reason: completed`, milestone yok, etiket yok).
- `v7.91.0...master` karşılaştırması: 6 commit önde (CHANGELOG commit'i + #13945, #13946 `fix(setValues)`, #13948 `#13844 formState value flip`, #13949 `fast-uri` bump, #13950 `fix(setValue)` checkbox). Son commit `a8e11030` 2026-10-27T06:52:03Z.
- Yayın süreci elle: `.github/workflows` yalnız `api-extrator.yml`, `automation.yml` (E2E), `build-test.yml`, `codeql-analysis.yml`, `compressed-size.yml`, `lock-issue.yml`; yayın workflow'u YOK. `package.json` `scripts.prepublishOnly`: `pnpm install && pnpm lint:fix && pnpm type && pnpm test && pnpm build` (yayın bakımcının makinesinden).
- 23 Ekim'den bu yana issue/PR yorumlarında yayın zamanına dair hiçbir bakımcı ifadesi yok (`gh api repos/.../issues/comments?since=2026-10-23T22:00:00Z` → 7 yorum, hiçbiri yayın tarihi içermiyor).

**Kadans (resmî değil, geçmiş veriden olasılık).** `npm view react-hook-form time` 7.x yayınları, 29 aralık: medyan 8,2 gün, p90 16,2 gün, en uzun 37,9 gün. Son 6 aralık: 13,9 / 8,2 / 12,8 / 14,1 / 15,5 / 12,4 gün (6'nın 5'i 12–16 gün). Yayınlar Cuma akşamı–Cumartesi sabahı (UTC) yoğun (7.91.0: Cuma 21:37Z). Bugün (2026-10-27 13:30Z) 7.91.0'dan 3,66 gün geçti.

| Koşullu dağılım (> 3,66 gün geçti) | 30 Ekim'e kadar | 1 Kasım'a kadar | 8 Kasım'a kadar |
|---|---|---|---|
| son 20 aralık | %16 | %58 | %100 |
| son 10 aralık | %0 | %40 | %100 |
| son 6 aralık | %0 | %17 | %100 |

Beklenen pencere 2026-10-30 … 11-08; yakın dönem örüntüsü iki haftalık (11-04 … 11-08), eski örüntü haftalık (10-30 … 11-01).

**Repo etkisi (Opus'un planına girdi).** #13944'ün kapsamı yalnız elle yazılmış 4 `Controller` değil: `apps/web/src/components/ui/form-field.tsx` `FormField` sarmalayıcısı RHF `Controller` kullanıyor; `<FormField` 328 kullanım / 58 dosya (en yoğun: `lottery-form-dialog.tsx` 24, `sofor-form-dialog.tsx` 20, lottery `sihirbaz-adimlari.tsx` 19). `useController` ve `useFormState` doğrudan kullanılmıyor. Regresyon maliyeti form durumunun boyutu × Controller sayısıyla büyür (issue ölçümü: 500 Controller, 300×30 form: 72 → 650 ms); 24 alana kadar mutlak maliyet küçük, ama tam vitest süresi kapısı (K7: taban ± %10) bunu zaten yakalar.

**Kesinlik: olasi.** Gerekçe: tarih için birincil kaynak yok; yukarıdaki pencere geçmiş kadanstan türetilmiş olasılıktır, söz değildir. 7.92.0 çıkana dek `npm view react-hook-form dist-tags.latest` ile yeniden bakılır.

Kaynaklar:
- https://github.com/react-hook-form/react-hook-form/pull/13945 — "fix #13944 useFormState / Controller deep-clone the entire form state on every mount and unmount" (merged 2026-10-25T06:34:46Z)
- https://github.com/react-hook-form/react-hook-form/issues/13944 (closed, completed)
- https://registry.npmjs.org/react-hook-form (dist-tags.latest 7.91.0)
- https://raw.githubusercontent.com/react-hook-form/react-hook-form/master/package.json — `"version": "7.91.0"`, `"prepublishOnly": "pnpm install && pnpm lint:fix && pnpm type && pnpm test && pnpm build"`
- https://raw.githubusercontent.com/react-hook-form/react-hook-form/master/CHANGELOG.md — `## [7.91.0] - 2026-10-24`
- https://github.com/react-hook-form/react-hook-form/compare/v7.91.0...master

---

## 2. jsdom 30.1.x odak düzeltmeleri ve user-event 14.6.x, overlay ve 44 `toHaveFocus` testini değiştiriyor mu?

**Yanıt.** Büyük olasılıkla değiştirmiyor; ama jsdom 30.0.0 → 30.1.3 arasında odak modeli HTML spesifikasyonundaki "focusing steps" ile baştan yazıldı (`helpers/focusing.js` 104 → 313 satır), bu yüzden K4'te çift koşu şart. Bütün kanıt statik (kaynak okuma + test okuma); hiçbir test çalıştırılmadı.

### 2.1 jsdom'da gerçekten değişen davranışlar (birincil kaynak: sürüm notları + kaynak karşılaştırması)

| Sürüm | Not (aynen) | Etki |
|---|---|---|
| 30.1.0 | "Fixed `:focus` matching in shadow trees." · "Fixed focus state after removing a focused element or its ancestor, including inside shadow trees." | Kaldırma sonrası odak durumu yeniden yazıldı |
| 30.1.1 | "Fixed spurious window `blur` and `focusout` events and incorrect `event.relatedTarget` values when focusing an element after removing the previously focused element, which regressed in v30.1.0." · "Fixed focus targets removed or disabled by `blur` listeners becoming active…" · "Fixed `element.focus()` incorrectly focusing disabled form controls and `<input type="hidden">` elements with `tabindex=""`." | 30.1.0 regresyonu düzeldi |
| 30.1.2 | "Fixed `element.focus()` incorrectly focusing elements hidden by 'display', including through shadow hosts and slots…" · "Fixed computed styles for `:focus`, `:focus-visible`, `:focus-within`…" | `display:none` atası olan öğe odaklanmaz |
| 30.1.3 | "Fixed slowdowns when focusing elements and running interaction tests, which regressed in v30.1.2." | 30.1.2'de odak yavaşlığı |

Kaynak karşılaştırması (`ek-b-ham/jsdom-30.0.0/*` ↔ `jsdom-30.1.3/*`):
1. `isFocusableAreaElement` artık TÜM düz-ağaç atalarının `getComputedStylePropertyValue(current, "display") === "none"` olup olmadığına bakar (30.0.0'da hiç görünürlük denetimi yoktu).
2. Form denetimleri (`input/select/textarea/button`) `tabindex` ne olursa olsun yalnız `!isDisabled` ise odaklanır; `input type=hidden` odaklanmaz (30.0.0'da `tabindex` özniteliği önce bakıldığı için disabled + tabindex odaklanıyordu).
3. `focusUpdateSteps`: eski odağın `_lastFocusedElement` temizliği blur'dan ÖNCE (30.0.0'da da öyleydi); YENİ: blur dinleyicisi odağı başka yere taşırsa dış `focus()` çağrısı iptal olur ("A focus change from a blur listener takes precedence"; kod: `if (getCurrentFocusTarget(topDocument) !== focusDuringBlur) return;`). 30.0.0'da dış çağrı yine de odağı kendi hedefine alırdı.
4. Odaklı öğe (ya da atası) kaldırılınca `Node-impl._removingSteps`: `_lastFocusedElement = ownerDocument` ("viewport"). `document.activeElement` yine `body`; AMA `document.hasFocus()` doğru kalır, blur/change olayı atılmaz (30.0.0: `_detach` içinde `_lastFocusedElement = null`, `hasFocus()` false olurdu).
5. `relatedTarget` odak zincirinden hesaplanır (öğe→öğe: aynı sonuç; body→öğe: `null`).
6. Her `focus()` çağrısı atalar için `getComputedStyle` okur (30.1.2'de yavaşlık, 30.1.3'te giderildi) → hedef 30.1.3 olmalı; 30.1.0 ve 30.1.2 ASLA.

Bilinen jsdom konuları: #4347 "30.1.0 regression: removing the focused element makes the next focus() fire a window-targeted blur (breaks Radix Select close-on-blur in tests)" (kapandı 2026-09-21, 30.1.1'de); #4342 "a userEvent interaction in one test breaks the first click of the next test (menus opened on pointerdown no longer open)" (30.1.0; `domenic` "third-party library" diye araştırmadan kapattı — kök neden #4347 ile aynı olabilir, 30.1.1 sonrası doğrulanmadı); #4420 `:focus` kuralı olan stil yeniden okununca bayat değer (main'de #4417 ile düzeldi, 30.1.3'te YOK; repo testlerinde app.css yüklenmediği için etkisiz).

### 2.2 Repo'da bu farkların dokunduğu yerler

- Testler uygulama CSS'ini yüklemiyor: `app.css` / `print.css` yalnız `src/main.tsx`'te içe aktarılıyor; `tests/setup.ts` CSS içe aktarmıyor (yalnız `toast.tsx` `sonner/dist/styles.css`). Yani jsdom'da `display:none` yalnız UA stili (`[hidden]` vb.) ya da satır içi stilden doğar. Kaynakta `hidden={!acik}` kullanan yalnız üç bileşen var: `ui/acilir-satir.tsx`, `ui/katlanir-bolum.tsx`, `settings/components/evrak-katalog-listesi.tsx`.
- Sayım: `toHaveFocus` 44 iddia (19 dosya; 6'sı `not.toHaveFocus`: app-shell 1, page-container 3, overlay 2) — H1 odağı (app-shell 2 + page-container 10), form alanı odağı (login/register/admin-login/invite/password-reset/dogrulama/form-controls/label/help/fiyat-merdiveni/settings-subscription…), overlay/menü kapanış odağı (overlay 9, disa-aktar-menusu 1, kabuk-bildirim 1); ayrıca `document.activeElement` 14 satır, `.focus()` 15, `user.tab()`/`{Tab}` 11, `fireEvent.blur` 1. Hepsi okundu: hiçbiri gizli kapta odak beklemiyor, `focus()` çağrılan öğeler görünür (H1 `tabIndex=-1`, tab düğmeleri, giriş alanları).
- `components/ui/dialog.tsx` (K-G113-20 yaması): açılışta `document.activeElement` kaydeder; kapanışta `document.activeElement && !== document.body` ise dönmez. Kaldırma sonrası `activeElement` iki sürümde de `body` → yama aynı davranır. `sheet.tsx` aynı kalıp. `disa-aktar-menusu.tsx` yorumu "jsdom 30.0.0'da `document.body` olarak ölçüldü" — 30.1.3 kaynağı da `body` verir.
- Radix FocusScope + jsdom yeniden-girişlilik: iki sürümde de odak kapsam dışına kaçırılamaz (30.0.0'da dış çağrı sonunda `focusin` işleyicisi geri çekerdi, 30.1.3'te dış çağrı iptal) — sonuç aynı, sıra farklı.
- `settings-shell.test.tsx` iki `document.activeElement` iddiası (`#ayar-x`, `#ayar-ic`): uygulama kodu (`features/settings/components/settings-shell.tsx` hash efekti) hedef katlı bir bölümün içindeyse bölümü ÖNCE açar ve odağı sonraki 200 ms tike bırakır (kod yorumu: "200 ms sonra `hidden` kalkmış olur"; `hidden` öğeye odak/kaydırma etkisiz) — yani 30.1.2+ `display:none` kuralı bu akışı bozmaz, gerçek tarayıcı davranışıyla zaten uyumlu (kod ve test okundu).
- Gizli kapta odak varsayan test aranırsa K4'te ilk bakılacak yerler: `settings-shell`, `settings-evrak` (4 `user.tab()` + blur→commit akışı), `children-detail` ve `group2` sekme testleri.

### 2.3 user-event 14.6.1 → 14.6.8 (kurulu 14.6.1; hedef `^14.6.8`)

Sürüm notları (GitHub releases) + `compare/v14.6.1...v14.6.8` (27 commit). DİKKAT: 14.6.1 (2025-01-21) sonrası ilk yayın 14.6.2/14.6.3 (2026-08-03, notları boş: "manually release a patch version (#1321)") — yani 14.6.3 Şubat 2025'te birleşen düzeltmeleri de ilk kez yayımlar:
- Şubat 2025 commit'leri (14.6.3 ile yayımlandı): #1163 "treat `summary` as focusable" (`FOCUSABLE_SELECTOR`'a `details > summary`), #1235 "recognize focused shadow root hosts" (`getActiveElement` shadow/iframe), #1254 "replace selection at `maxlength`", #1262 "use `0.5` as default value for `PointerEvent.pressure`" (düğme basılıyken), #1265 "allow reassignment of `HTMLElement.prototype.focus` and `.blur`" (`patchFocus` getter-only → yazılabilir veri özelliği), #1176 "prevent TypeError when `globalThis.window` is undefined".
- 2026 yayınları: 14.6.4 "keyboard event repeat property (#1312)"; 14.6.5 **"tab retargeting if focus moved during keydown (#1296)"**; 14.6.6 "default pointer event pointerType to empty string instead of the string 'undefined' (#1325)"; 14.6.7 "normalize DataTransfer format aliases (#1326)" + "Add iframe support for user.keyboard typing (#1275)"; 14.6.8 "treat programmatic null input values as empty string (#1329)".
- 14.6.5: Tab hedefi artık keydown'daki `target` değil `getActiveElementOrBody()`. Yalnız keydown dinleyicisi `preventDefault` ETMEDEN odağı taşırsa fark yaratır; repo'da Tab keydown'da odak taşıyan dinleyici yok (Radix FocusScope `loop` sınırda `preventDefault` eder → user-event davranışı hiç çalışmaz).
- `details > summary` (#1163): repo'da 3 `<details>` kullanımı (`kura-durumu-seridi`, `gelisim-karti`, `kvkk-talep-gecmisi`); bunları `user.tab()` / `user.click` ile gezen odak testi bulunmadı.
- `patchFocus` (#1265): `vi.spyOn(el,'focus')` / `HTMLElement.prototype.focus` yamalayan test yok.
- `PointerEvent.pressure` (#1262) ve `pointerType` (#1325): uygulama kodunda (`src`) `.pressure` / `pointerType` kullanımı yok (grep). Radix iç işleyicileri `pointerType`'a bakar; user-event'in işaretçi nesneleri (`system/pointer`) `pointerType`'ı zaten `mouse`/`touch`/`pen` olarak taşır, #1325 yalnız hiç verilmeyen durumda `"undefined"` dizesi yerine `""` üretir. Radix'in `pressure` kullanımı aranmadı.

**Kesinlik: olasi.** Neden "kesin" değil: odak davranışı jsdom + Radix + user-event birleşimidir, ancak çalıştırılarak kesinleşir. K4 kapısı (öneri): `tests/ui/overlay.test.tsx` + 19 `toHaveFocus` dosyası + `settings-shell/settings-evrak/children-detail/group2/page-container/app-shell` jsdom 30.0.x (Vitest 4.1.12) ve jsdom 30.1.3 (Vitest 5.0.5) ile ayrı ayrı koşulsun; kırmızı çıkarsa 30.1.0 → 30.1.3 arası bisect; süre tabanı ± %10 (30.1.2 yavaşlığı için).

Kaynaklar:
- https://github.com/jsdom/jsdom/releases/tag/v30.1.0 · /v30.1.1 · /v30.1.2 · /v30.1.3
- https://github.com/jsdom/jsdom/blob/v30.1.3/lib/jsdom/living/helpers/focusing.js ↔ https://github.com/jsdom/jsdom/blob/v30.0.0/lib/jsdom/living/helpers/focusing.js
- https://github.com/jsdom/jsdom/blob/v30.1.3/lib/jsdom/living/nodes/Node-impl.js (`_removingSteps`: "Removal does not run unfocusing steps or fire blur/change events.")
- https://github.com/jsdom/jsdom/issues/4347 · /4342 · /4420
- https://github.com/testing-library/user-event/releases/tag/v14.6.5 · commit 43efda7f998c3e519cb1c5ced2795a459c0f0f65 · https://github.com/testing-library/user-event/compare/v14.6.1...v14.6.8

---

## 3. Vitest 5'in `clearMocks:true` varsayılanı herhangi bir testi kırıyor mu?

**Yanıt.** Kırması beklenmiyor.

Birincil kaynak:
- Vitest 5.0.5 göç kılavuzu: "`clearMocks` now defaults to `true`: Vitest calls `vi.clearAllMocks()` before every test, clearing the recorded history of every mock while leaving implementations intact." ve "Tests that record calls outside of the test body (for example in a setup file, at the top level of a module, or in a `beforeAll` hook) are the most affected, because that history is cleared before the test that asserts on it runs."
- `docs/config/clearmocks.md`: "Default: true … This will clear mock history without affecting mock implementations." `docs/api/mock.md` `mockClear`: "This method does not reset implementations."
- Kaynak: `packages/vitest/src/runtime/runners/test.ts` `onBeforeTryTask` → `clearModuleMocks(config)` → `if (clearMocks) vi.clearAllMocks()`; `packages/vitest/src/runtime/runner/run.ts`'te `onBeforeTryTask` çağrısı `beforeEach` kancalarından ÖNCE. Yani `beforeEach` içinde kaydedilen çağrılar korunur.

Repo ölçümleri (`ek-b-ham/clearmocks-tara*.cjs`):
- `vite.config.ts` içinde `clearMocks/mockReset/restoreMocks/unstubGlobals/sequence.concurrent` yok; `tests/setup.ts` mock kurmaz (yalnız `ResizeObserver` polyfill'i + `window.scrollTo`); `it.concurrent` kullanımı yok.
- `beforeAll` yalnız 2 dosyada (`evrak-excel-kolonlari.test.ts`, `drivers-excel-tarih.test.ts`) ve ikisi de yalnız `process.env.TZ` ayarlar — mock geçmişi yok.
- `src/` içinde içe aktarma anında mock'lanabilir yan etki yapan modül yok (üst düzey çağrı yalnız `src/main.tsx`: `z.config(tr())`, `createRoot(...).render(...)`; testler `main.tsx`'i içe aktarmaz).
- 527 dosyanın 326'sı mock kullanır: 265'i test başına geçmiş temizler (`clearAllMocks/resetAllMocks/mockClear/mockReset`), 9'u yalnız `restoreAllMocks` (Vitest 5.0.5 `docs/api/vi.md`: "unlike `mock.mockRestore`, `vi.restoreAllMocks` will not clear mock history or reset the mock implementation" → geçmişi temizlemez), 52'si hiçbirini yapmaz → geçmiş temizlemeyen 61 dosya (liste: `ek-b-ham/clearmocks-61-dosya.txt`; tek tek `.mockRestore()` çağıranlar da bu listede olabilir — liste bilerek geniş).
- Kapsam-tabanlı tarama (5 916 `it/test` bloğu, 326 dosya): 753 test geçmiş-temizleyen kanca kapsamı dışında; bunların içinde paylaşılan (test gövdesi dışında tanımlı) mock'a pozitif çağrı iddiası taşıyan yalnız 9 dosya / 11 test — hepsi elle okundu: her biri iddiayı kendi tetikledi (kisi-listesi `7c`, veli-listesi `5c`, veli-detay-sheet "Göster", child-form 2 test, kurtarma-kodlari "Kopyala", use-kart-gorunumu 2 test, group2 `scrollIntoView`, sidebar `mockClear()` sonrası, kabuk-bildirim `mock.calls.length` taban-bağıl).
- "Yalnız-iddia" taraması (9 199 `it/test` bloğu, 1 315'inde paylaşılan mock'a pozitif çağrı iddiası): gövdesinden `expect/waitFor/vi.*/mock*` çıkarıldığında HİÇBİR çağrı ifadesi kalmayan test = 0. Yani geçmişi gövde dışından alan test bulunmadı.

**Kesinlik: olasi.** Neden "kesin" değil: çalıştırılmadı; statik tarama "bir önceki testin çağrısına dayanan" gizli bağımlılığı tam dışlayamaz (iddia başka bir testin ürettiği çağrıya dayanıp aynı gövdede başka çağrılar da yapan test). Kesin yol (ucuz, bu tur dışı): Vitest 4.1.10 kuruluyken `cd apps/web && npx vitest run --clearMocks` (CLI bayrağı kurulu sürümde var: `cac` seçeneği `clearMocks`; varsayılan `false`). Önce 61 dosyalık liste (`npx vitest run --clearMocks $(cat …/clearmocks-61-dosya.txt)`), sonra tam suite. K4 Vitest 5 geçişi bu denemeden bağımsızdır; v4'te kırmızı çıkarsa v5'te de çıkar.

Kaynaklar:
- https://github.com/vitest-dev/vitest/blob/v5.0.5/docs/guide/migration/index.md (vitest.dev/guide/migration, "`clearMocks` is Enabled by Default")
- https://github.com/vitest-dev/vitest/blob/v5.0.5/docs/config/clearmocks.md · /docs/api/mock.md · /docs/api/vi.md
- https://github.com/vitest-dev/vitest/blob/v5.0.5/packages/vitest/src/runtime/runners/test.ts · /packages/vitest/src/runtime/runner/run.ts

---

## 4. React 19.3 paralel transition'lar soğuk açılışta yükleme kaplamasının (role=status 1 kez) sayısını değiştiriyor mu?

**Yanıt.** Beklenmiyor.

Ne değişti (birincil kaynak):
- React CHANGELOG 19.3.0 (2026-09-09): "Transitions now render independently instead of being entangled into a single render, so a slow transition no longer holds up unrelated ones (@acdlite #37290)".
- PR #37290 "[flags] Enable enableParallelTransitions" (2026-08-14; #35709'u geri alır, bayrağı OSS varsayılanında açar); PR #35392 (bayrağı ekleyen) açıklaması: "Currently we over-entangle transition lanes… In this experiment, they will complete independently (if they don't depend on each other)… We still want to entangle for updates that happen on the same queue."; kod: `getHighestPriorityLanes` içinde `if (enableParallelTransitions) return getHighestPriorityLane(lanes);` (eskiden `lanes & TransitionUpdateLanes`: bekleyen TÜM transition şeritleri tek geçişte işlenirdi). Testleri: "when multiple transitions update different queues, they entangle" (bayraksız) ↔ bağımsız (bayraklı); "…but suspend the same boundary, they do entangle". Bayrak 2026-10-07'de temizlendi (#37771 "landed everywhere").
- 19.3.1 (2026-10-14) yalnız RSC taşıma protokolü ("Improve transport protocol (#37845)").

Uygulamada:
- `apps/web/src` içinde `startTransition`, `useTransition`, `useDeferredValue`, `flushSync`, `useOptimistic`, `useActionState`, `use()`, `useSuspenseQuery` YOK (grep). Suspense kaynağı yalnız `tembelLazy` (React.lazy sarmalayıcısı).
- Transition üreten tek kaynak React Router: RR 8.3.0 `RouterProvider` `useTransitions` verilmediğinde router durum güncellemelerini `React.startTransition(() => { …; setStateImpl(newState) })` içinde yapar (`node_modules/react-router/dist/development/lib/components.js`; RR CHANGELOG: "Router state updates remain wrapped in `React.startTransition` (as they are without the flag)"; `setOptimisticState` yalnız `useTransitions === true` iken). Tüm router güncellemeleri TEK `useState` kuyruğuna gider → 19.3'te de birlikte işlenir (aynı kuyruk entangle kalır). `useTransitions`/`flushSync` ayarı repo'da yok.
- Üretim yönlendiricisinde `loader`/`lazy` yok (rota-düzeyi `lazy:` yalnız `import.meta.env.DEV` `/dev/showcase`) → ilk render senkron ve transition DEĞİL; ilk Suspense geri dönüşü (fallback) normal hatta gösterilir.
- Kaplama sayacı (`components/layout/yukleme-kapisi.tsx`): `useKapiYukleniyor` / `KapiYukleniyorTetik` `useLayoutEffect` içinde `setSayac` çağırır (senkron hat; transition şeridi değil); "azaltma ve artırma AYNI işlemde birleşir". `<Navigate>` yönlendirmeleri router `startTransition`'ı üzerinden gider.
- 19.3'ün diğer ilgili kalemleri etkilemez: "Fix context propagation into Suspense fallbacks (#36160)" (bağlam değeri `useMemo` ile sabit), "Resolve the `.default` export of a `React.lazy` as the canonical value (#34906)" / "Always instrument the lazy initializer thenable (#35521)" (K12'de `tests/lib` tembel-yukle testleri koşulur).

**Kesinlik: olasi.** Gerekçe: mekanizma ve repo kullanımı kaynak okumayla tutarlı ama ölçülmedi (gerçek tarayıcıda soğuk açılış sayımı yapılmadı). Önerilen kapı (K12): `tur-1e.mjs --adim=A` eşdeğeri soğuk açılış ölçümü (kurucu / öğretmen / veli tam sayfa kaplaması 1 / 1 / 1; +400 ms REST gecikmesiyle de), jsdom: `yukleme-kapisi.test.tsx`, `guards.test.tsx`, `mfa-gate.test.tsx`, `giris-sonrasi-kapi.test.tsx`, `app-shell`, `page-container`. RR 8.5.0 ("Fix router state recovery when updates occur before `RouterProvider` subscribes") ile 19.3.1 birlikte ölçülmeli (ikisi aynı K12 koşusunda).

Kaynaklar:
- https://raw.githubusercontent.com/facebook/react/main/CHANGELOG.md (19.3.0 "Notable changes")
- https://github.com/react/react/pull/37290 · /pull/35392 · /pull/37771 (`gh api repos/react/react/pulls/…`)
- https://github.com/remix-run/react-router (8.3.0 `components.js` `RouterProvider`; CHANGELOG satırı "Router state updates remain wrapped in `React.startTransition`")

---

## 5. Radix Dialog 1.3.1 tek kopyada diyalog kapandıktan sonra `body` pointer-events değerini her durumda geri alıyor mu?

**Yanıt.** Standart akışlarda evet; "her durumda" garantisi veren bir kaynak yok. Bilinen sızıntı nedeni modül kopyası çoğalması.

Kod incelemesi (`unpkg.com/@radix-ui/react-dismissable-layer@1.2.1/dist/index.mjs`; Dialog 1.3.1 bu sürümü TAM sabitler, `focus-scope` 1.3.1 ile). 1.1.19 (kurulu) ↔ 1.2.1 farkı yalnız dışa aktarma biçimi (`Root`/`Branch` takma adları) — davranış aynı:
```js
React.useEffect(() => {
  if (!node) return;
  if (disableOutsidePointerEvents) {
    if (context.layersWithOutsidePointerEventsDisabled.size === 0) {
      originalBodyPointerEvents = ownerDocument.body.style.pointerEvents;
      ownerDocument.body.style.pointerEvents = "none";
    }
    context.layersWithOutsidePointerEventsDisabled.add(node);
  }
  context.layers.add(node);
  dispatchUpdate();
  return () => {
    if (disableOutsidePointerEvents) {
      context.layersWithOutsidePointerEventsDisabled.delete(node);
      if (context.layersWithOutsidePointerEventsDisabled.size === 0) {
        ownerDocument.body.style.pointerEvents = originalBodyPointerEvents;
      }
    }
  };
}, [node, ownerDocument, disableOutsidePointerEvents, context]);
```
(ikinci bir efekt unmount'ta düğümü `layers` ve `layersWithOutsidePointerEventsDisabled` kümelerinden siler). Dialog 1.3.1 `DialogContentModal`: `disableOutsidePointerEvents: context.open` → `open=false` olduğu anda (çıkış animasyonu sürerken bile) efekt temizliği çalışır, küme boşalınca `body` eski değere döner; unmount'ta da döner. Kırılma koşulları: (a) `disableOutsidePointerEvents`'ı değiştiren başka kod; (b) farklı modül kopyaları — her kopyanın kendi `Set`'i ve `originalBodyPointerEvents`'ı var; kopyalar ters sırada kapanırsa `body` `none` kalır (Radix #4189 yorum tablosu: "DismissableLayer 1.1.20 + 1.1.19 → pointer interaction rejected"; "one 1.1.20 → opens, edits, closes and reopens").

Upstream doğrulamalar:
- Radix kendi testleri (`packages/react/dialog/src/dialog.test.tsx`, main): "given a modal Dialog … it('should restore `body` pointer-events after closing')" ve "given two overlapping modal Dialogs (forceMount) … it('should restore `body` pointer-events after both close')" (yorum: #3645 sızıntı senaryosu).
- Açık issue: "body pointer-events kalıyor" türünde AÇIK kayıt bulunamadı (`state:open` + "pointer-events" aramasının 11 sonucundan konuyla ilgili olanlar yalnız #4219 pencere-popup'ta kapanmama, #1266 çıkış animasyonu sırasında olaylar, #4115 Toast; gerisi Slider/Select/Plotly vb.). Kapalı kayıtlar: #3645, #3445, #1241, #837, #3317, #3648.
- #4189 (2026-10-09, kapandı 2026-10-11): "react-dialog@1.2.0 also leaks pointer-events on body" iddiası TEK kopyada; yorumcu `tevinch`: "I have not reproduced the separate after-close body-style leak with Dialog 1.2.0 alone. Two sibling dialogs each opened, accepted input, submitted it, closed and reopened over three cycles, with and without StrictMode. Controlled close and unmount also restored the pre-existing body style."; bakımcı `chaance`: "This is actually the source of your bug. This is why I recommend using the `radix-ui` package rather than installing individual packages… If you update your dependencies and still have an issue, open a new one".
- Hedef grubun hepsi aynı iç paketleri TAM sabitler (`npm view`): react-dialog 1.3.1, react-popover 1.3.1, react-menu 2.2.1 / react-dropdown-menu 2.2.1, react-select 2.4.1, react-tooltip 1.4.1 → `react-dismissable-layer 1.2.1`, `react-focus-scope 1.3.1`. Kurulu ağaç bugün tek kopya (`npm ls`: dismissable-layer 1.1.19, focus-scope 1.1.16, hepsi deduped) → atomik yükseltmeden sonra yine tek kopya olur; kısmi yükseltme çift kopya üretir (K8 "atomik" gerekçesinin bağımsız doğrulaması).
- Repo: `src/` içinde `pointerEvents`/`body.style` kodu yok; `tests/` içinde `body.style.pointerEvents` iddiası yok (bugün hiçbir test bu davranışı korumuyor).

Ayrı ama ilgili bulgu: Radix #4093 (kapandı 2026-10-14) "Dialog content not clickable for the first frame after open in production builds since 1.1.19" — kök neden #3987 (`disableOutsidePointerEvents` `context.open`'a bağlandı); 1.3.1'de de VAR ve kurulu 1.1.23 de etkilidir. Düzeltme commit'i `d715acbf2` ("dismissable-layer: Fix content unclickable for first frame (#4105)") 2026-10-14T17:36Z'de main'e girdi; `react-dismissable-layer` dist-tag'leri: latest 1.2.1, next `1.2.2-rc.1791984254107` (2026-10-14T13:26Z, düzeltmeden ÖNCE) → yayımlanmış hiçbir sürümde yok. Playwright e2e'yi etkilemez (eylemlilik beklemesi), jsdom'da `act` efektleri boyamadan önce boşalttığı için görünmez.

**Kesinlik: olasi.** Önerilen K8 kapısı (yeni test; bugün yok): Esc / Kapat düğmesi / dış tık / kontrollü `open=false` / unmount / DropdownMenu öğesinden Dialog açma / içinde Select-Popover (DatePicker) bulunan Dialog / çift diyalog sonrasında `document.body.style.pointerEvents === ''` + `npm ls @radix-ui/react-dismissable-layer @radix-ui/react-focus-scope --all` tek kopya.

Kaynaklar:
- https://unpkg.com/@radix-ui/react-dismissable-layer@1.2.1/dist/index.mjs
- https://github.com/radix-ui/primitives/blob/main/packages/react/dialog/src/dialog.test.tsx
- https://github.com/radix-ui/primitives/issues/4189 (yorumlar) · /issues/4093 · /pull/4105 · commit d715acbf2
- https://registry.npmjs.org/@radix-ui/react-dialog/1.3.1 (dependencies)

---

## 6. Canlıdaki Edge Function'lar fiilen hangi supabase-js sürümüyle paketli?

**Yanıt.** Büyük olasılıkla 26 fonksiyonun hepsi `@supabase/supabase-js` **2.118.0** ile paketli. Canlı artefakt (eszip) okunmadı; yanıt aşağıdaki zincirden çıkarımdır, ama bugünkü "yalnız çıkarım"dan belirgin biçimde güçlü: bir DEĞİŞMEDİ/DEĞİŞTİ ölçümü var.

Zincir:
1. Tüm EF'ler `import … from 'npm:@supabase/supabase-js@2'` (32 yer); `supabase/functions` altında `deno.json`, `deno.lock`, `import_map*.json`, `package.json` YOK (başka dış bağımlılık: `npm:pdf-lib@^1.17.1`, `npm:@pdf-lib/fontkit@^1.1.1`, `npm:exceljs@4.4.0`).
2. Dağıtım `.github/workflows/saas-deploy.yml`: `npx -y $SUPABASE_CLI functions deploy` (`supabase@2.116.0`, bayrak yok). Günlükte "Bundling Function: …" + `edge-runtime:v1.74.3` imajı çekilir (digest `sha256:c52405002a890ca9fcf77978671c57f3a988e03174afb277f84ac65bc917013c`, 6 koşunun hepsinde aynı) → Docker paketleyici (`bundleFunctionWithDocker`); "Docker is not running" uyarısı altı koşunun hiçbirinde yok.
3. edge-runtime v1.74.3 eszip oluşturucusu npm paketlerini ve çözüm anlık görüntüsünü eszip'e gömer (`crates/deno_facade/eszip/mod.rs`: `build_npm_vfs(...)`, `eszip.add_npm_snapshot(snapshot)`) → çözülen sürüm paketin baytlarını belirler. Gömülü Deno crate sürümleri (`deno_core 0.324.0`, `deno_npm =0.26.0`, `deno_resolver 0.14.0`) Deno 2.9'daki varsayılan 24 saatlik asgari yaş filtresinden öncesine aittir (çıkarım: crate sürüm numaraları; çözüm kuralı kaynak koddan doğrudan okunmadı); `2.118.0` zaten 12 gün önce yayımlandığından filtre olsa da sonuç değişmez.
4. CLI 2.116.0 paketin `ezbr_sha256` özetini (SHA-256 of `EZBR` + brotli(eszip)) uzaktakiyle karşılaştırır: `current?.ezbr_sha256 === bundled.metadata.sha256 && verify_jwt eşit` → "No change found in Function: X", aksi hâlde "Deploying Function: X (script size: …)".
5. npm: `@supabase/supabase-js` 2.118.0 `2026-10-15T12:57:17Z`; sonrasında kararlı 2.x yok (yalnız `2.119.0-canary.0…3`; `canary.3` 2026-10-27T06:14Z = paketlemeden SONRA). `next` etiketi `3.0.0-next.29` (v3 yolda; `@2` güvenli).
6. Deploy koşuları (`gh run view --log`, `ek-b-ham/deploylogs/`):

| Koşu | UTC | Runner | EF kaynak değişimi (önceki dağıtılan→bu) | Deploying | No change |
|---|---|---|---|---|---|
| 38457336853 | 10-13 19:45 | ubuntu-24.04 (img 20261002.596) | — | 26 | 0 |
| 38584550302 | 10-14 14:53 | ubuntu-24.04 (20261012.601) | 0 dosya | 0 | 26 |
| 38766943498 | 10-15 16:11 | ubuntu-24.04 | 3 dosya (yalnız help-center) | **26** | 0 |
| 39160551385 | 10-18 19:49 | ubuntu-24.04 | 0 dosya | 0 | 26 |
| 39317010449 | 10-19 20:09 | **ubuntu-26.04** | 1 dosya (help-center) | **26** | 0 |
| 40458547777 | 10-27 06:00 | ubuntu-26.04 (20261021.618) | 4 dosya (help-center ×3, trial-emails) | **2** (help-center, trial-emails) | **24** |

   - 10-15: kaynağı değişmeyen 25 fonksiyon da (yalnız help-center'ın kaynağı değişmişti) yeniden dağıtıldı ve betik boyutları ≈ +3 kB oldu (accept-invite 776 → 779 kB, health 779 → 782, manage-fees 775 → 778, manage-child 786 → 788). Bu, supabase-js 2.118.0'ın 12:57Z'de çıkmasından 3 saat 14 dk sonraki ilk deploy'dur → paketleyici `@2`'yi dağıtım anındaki en yeni 2.x'e çözüyor.
   - 10-19: yine 26/26 (boyut ≈ −8 kB: accept-invite 770 kB, platform-admin 5.4 → 5.2 MB); bu kez supabase-js bağımlılık kümesinde (kapanışında) kararlı yayın yok (`tslib 2.8.1`, `@supabase/phoenix 0.4.5`, alt paketler tam sabit, `iceberg-js ^0.8.1` 0.8.1'de kalır; 2.118.x sonrası kararlı sürüm da yok) — tek dış değişken runner imajının ubuntu-24.04 → 26.04 olması (Docker 29 / dosya sistemi sırası): yani paket yalnız sürüme değil ortama da duyarlı; kesin neden doğrulanmadı.
   - 10-27: 24 fonksiyon "No change found" → bugünkü paketleme (06:02Z, taze Docker `DENO_DIR` hacmi, `2.118.0` en yüksek eşleşen) baytça uzaktakiyle aynı; yalnız kaynağı değişen help-center ve trial-emails yeniden dağıtıldı (`git diff --name-only 65d34387 bf2d759f -- supabase/functions` ile birebir örtüşür).

   Sonuç: 24 fonksiyonun canlı paketi bugünkü çözümle (2.118.0) özdeş; 2 fonksiyon bugün 2.118.0 ile dağıtıldı.

**Kalan belirsizlik.** (a) Canlı eszip'in içindeki npm anlık görüntüsü okunmadı; (b) 10-19 değişiminin tek nedeni belirsiz (runner imajı en güçlü aday; kaynak kod ve dış bağımlılık değişmedi); (c) 26 fonksiyonun hepsi `supabase-js`'i doğrudan içe aktarır (`index.ts` taraması: 26/26), dolayısıyla 10-15'te 26/26'nın birlikte değişmesi supabase-js çözümüyle tutarlıdır.

**Kesin doğrulama (kullanıcı adımı: prod erişimi gerektirir, bu turda yapılmadı).** Supabase "Logs field reference": API Gateway günlüğü `x-client-info` başlığını tutar (şema yolu `metadata.request.headers.x_client_info`, ClickHouse alanı `log_attributes['request.headers.x_client_info']`; "Other headers still reach the application and client but are omitted from these logs."). supabase-js 2.118.0 Deno'da şu başlığı gönderir: `supabase-js/2.118.0; runtime=deno; runtime-version=<deno>` (dist/index.mjs: ``"X-Client-Info": `supabase-js/${version}; ${_runtimeMeta.join("; ")}` ``). Dashboard → Logs → API Edge Logs'ta `x_client_info` değeri `runtime=deno` içeren satırlar sürümü açıkça gösterir (belgede örnek sorgu YOK; sözdizimi denenmedi). Alternatif: `functions download` kaynak verir, npm anlık görüntüsü vermez.

**Plan notu (K13).** EF'leri `npm:@supabase/supabase-js@2.118.0`'a sabitlemek bugünkü paketlenen sürümle aynıdır ama eszip içindeki özgün belirleyici metin değiştiği için ilk dağıtımda 26/26 "Deploying" görülür (beklenen). Sabitleme yalnız `supabase-js`'i sabitler; alt paketler zaten tam sabit, tek yüzer üçüncü taraf `iceberg-js ^0.8.1` (0.8.1'de donmuş), `pdf-lib`/`exceljs` ağaçları ise yüzer kalır. Yerel yığın (`supabase start`, CI e2e) fonksiyonları PAKETLEMEZ; çalışma anında `supabase_edge_runtime_*` Docker hacmindeki Deno önbelleğinden çözer — canlıdan farklı sürüm kullanabilir (yerel kontrol: `docker exec supabase_edge_runtime_anaokulu ls /root/.cache/deno/npm/registry.npmjs.org/@supabase/supabase-js`).

**Kesinlik: olasi.**

Kaynaklar:
- https://github.com/kariazep/Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi/actions/runs/40458547777 (günlük: "No change found in Function: accept-invite" … "Deploying Function: help-center (script size: 852 kB)", "Deploying Function: trial-emails (script size: 805 kB)"); /runs/38766943498 · /39317010449 · /38584550302 · /39160551385 · /38457336853
- https://github.com/supabase/cli/blob/v2.116.0/apps/cli/src/shared/functions/deploy.ts (`ezbr_sha256` karşılaştırması, "No change found in Function")
- https://github.com/supabase/edge-runtime/blob/v1.74.3/crates/deno_facade/eszip/mod.rs (`add_npm_snapshot`, `build_npm_vfs`)
- https://registry.npmjs.org/@supabase/supabase-js (time['2.118.0'] = 2026-10-15T12:57:17.683Z)
- https://unpkg.com/@supabase/supabase-js@2.118.0/dist/index.mjs (X-Client-Info)
- https://supabase.com/docs/guides/observability/log-field-reference ("x_client_info", "Captured HTTP headers")

---

## 7. lucide 1.62.0 `exports` haritası Vitest node projesinde CJS girişine çözülürken test davranışını değiştiriyor mu?

**Yanıt.** Hayır — çözümleme sonucu DEĞİŞMİYOR: bugün de CJS, sonra da CJS, aynı dosya.

Kanıt:
- lucide-react 1.62.0 `package.json`: `main: dist/cjs/lucide-react.js`, `module: dist/esm/lucide-react.mjs`, `exports["."]` = `{ types, module → ./dist/esm/lucide-react.mjs, node → ./dist/cjs/lucide-react.js, import → ./dist/esm/lucide-react.mjs, require → ./dist/cjs/lucide-react.js, default → ./dist/cjs/lucide-react.js }`. Kurulu 1.27.0'da `exports` YOK; yalnız `main` (CJS) ve `module` (ESM).
- Vitest, çözümlemeyi bilerek CJS'e çeker: `getDefaultResolveOptions()` (hem kurulu 4.1.10 `dist/chunks/cli-api.BK8pd4xc.js` hem 5.0.5 `packages/vitest/src/node/plugins/utils.ts`):
  ```ts
  // by default Vite resolves `module` field, which is not always a native ESM module
  // setting this option can bypass that and fallback to cjs version
  mainFields: [],
  // same for `module` condition and Vite 5 doesn't even allow excluding it,
  // but now it's possible since Vite 6.
  conditions: getDefaultServerConditions(),   // vite.defaultServerConditions.filter(c => c !== 'module')
  ```
  Bu seçenekler `ssr`, `__vitest__` ortamlarına ve üst düzey `resolve`'a (jsdom/client) uygulanır (`plugins/config.ts` 5.0.5; 4.1.10'da `resolve: {...resolveOptions}` + `environments.ssr`). Kurulu Vite 8.1.5 `DEFAULT_SERVER_CONDITIONS = ['module','node','development|production']` → Vitest'te `['node','development|production']`.
- Sonuç: 1.27.0 → `mainFields: []` ⇒ `main` ⇒ `dist/cjs/lucide-react.js`. 1.62.0 → `exports` anahtar sırası `types, module, node, import…`; `module` koşul kümesinde yok, ilk eşleşen `node` ⇒ `./dist/cjs/lucide-react.js`. İKİ PROJE (node + jsdom) için aynı. Dış kaynak (`node_modules`) CJS `.js` olduğundan Vitest'te harici (externalized) yüklenir; `exports.X = X;` biçimi her iki sürümde var (1.27.0: 6 014, 1.62.0: 6 521 adlı dışa aktarım) → Node CJS-ESM adlı dışa aktarım tespiti ve Vitest `interopDefault` aynı çalışır.
- Üretim paketi (Vite client, `module` koşulu açık) hem 1.27.0 (`module` alanı) hem 1.62.0 (`exports.module`) için ESM `.mjs`'ye çözülür.
- Node projesinde lucide'e ulaşan test: yalnız 9 (232 test dosyasından): `hizli-eylemler-katalog`, `komut-kutusu-mantik`, `sekme-katalogu`, `nav-items-ozet`, `yardim-icerik`, `evrak-riza-kapisi`, `evrak-excel-kolonlari`, `drivers-excel-tarih`, `sosyal-giris-isareti` (jsdom docblock'lu). İddiaları yalnız `expect(hedef.icon).toBeDefined()` ve `new Set(icons).size === 5` düzeyinde.
- `lucide-react/` alt yol içe aktarımı, `vi.mock('lucide-react')`, paket dosya yolu okuyan test/betik: YOK. Alt yol `exports`'ı (`./icons/*`, `./dist/*`, `./dynamic*`) yine de var.
- Çözümlemeden bağımsız K10 notu: svg sınıfı `lucide lucide-<ad>` (+ alias sınıfları) hâlâ; testlerin kullandığı altı simge (`triangle-alert`, `circle-alert`, `circle`, `check`, `check-check`, `rotate-ccw` — `documents.test.tsx`, `group2.test.tsx`) 1.62.0 CJS kaynağında aynı adlarla (`name: "triangle-alert"` vb.). İç `defaultAttributes` anahtarları kebab-case (`"stroke-width"`) — DOM'da `stroke-width` özniteliği; testlerde `stroke-width`/`absoluteStrokeWidth` iddiası yok.

**Kesinlik: kesin** (yalnız ÇÖZÜMLEME kapsamında; paket içeriği/çizim farkları K10'un ayrı konusu). Neden kesin: iki sürümün çözümleme algoritması birincil kaynaktan (Vitest `utils.ts`/kurulu dist, Vite koşul listesi, lucide `package.json`) deterministik biçimde okundu; test bu yolun sonucuna dayanmıyor.

Kaynaklar:
- https://unpkg.com/lucide-react@1.62.0/package.json (`exports["."]`)
- https://github.com/vitest-dev/vitest/blob/v5.0.5/packages/vitest/src/node/plugins/utils.ts (`getDefaultResolveOptions`) · /plugins/config.ts
- kurulu `apps/web/node_modules/vitest/dist/chunks/cli-api.BK8pd4xc.js` (`function getDefaultResolveOptions`) · kurulu `vite/dist/node/chunks/node.js` (`DEFAULT_SERVER_CONDITIONS`)

---

## 8. Kapsam dışı bulgular (Fable/Opus'a)

1. `FormField` → RHF `Controller` (328 kullanım / 58 dosya): #13944 etkisi yalnız 4 `Controller` değil (bkz. §1).
2. Vitest 5.0.5 paketi `@vitest/runner`, `@vitest/expect`, `@vitest/spy`, `@vitest/snapshot`, `@vitest/utils`, `vite-node`'u artık BAĞIMLILIK olarak çekmez (içine alındı); `dependencies` yalnız `chai, obug, std-env, tinyexec, picomatch, tinybench, tinyglobby, @types/chai, expect-type, magic-string, @vitest/mocker 5.0.5, es-module-lexer, why-is-node-running`; `vite` ve `jsdom` (`"*"`) eş-bağımlılık. K4'te `npm ls` beklentileri ve kilit farkı buna göre yazılmalı.
3. Radix #4093 (prod build'de diyalog içeriği ilk karede `pointer-events:none`) 1.3.1'de de var; düzeltme yayımlanmadı (§5).
4. Deno ≥ 2.9: `docs.deno.com/runtime/fundamentals/node/`: "Since Deno 2.9 a 24-hour minimum is applied by default even when nothing is set" / "freshly published versions are skipped automatically" (`min-release-age`). CI `deno check` (Deno 2.9.6) için `npm:@supabase/supabase-js@2` yeni sürümü 24 saat geç görür (Opus'un "her yeni 2.x'te kırılabilir" notunu yumuşatır); EF paketleyicisinin (edge-runtime v1.74.3) gömülü crate sürümleri bu filtreden öncesine ait olduğundan UYGULAMADIĞI düşünülür (çıkarım; kaynak doğrudan okunmadı).
5. jsdom #4428 (AÇIK, 2026-10-27): sahte zamanlayıcı `setInterval`'ı ilk `requestAnimationFrame` isteği sırasında değiştirirse jsdom rAF döngüsü kalıcı durur; `Window.js` rAF kodu 30.0.0 ile 30.1.3'te AYNI (yeni regresyon değil) — sahte zamanlayıcı + rAF kullanan testlerde olası gizli bağımlılık.
6. EF paketi ortam duyarlı: runner imajı ubuntu-24.04 → 26.04 olunca 26/26 eszip özeti değişti (§6). K13'te CLI/edge-runtime imajı (v1.74.3 → v1.77.8) değişince de 26/26 yeniden dağıtım beklenir; kabul ölçütüne "Deploying 26 / No change 0" yazılması önerilir.
7. Çalışma ağacında bu turdan bağımsız izlenmeyen dosyalar var: `docs/superpowers/plans/2026-10-27-g116-bagimlilik-yukseltme.md`, `docs/superpowers/specs/2026-10-27-g116-arastirma/`, `…-g116-bagimlilik-yukseltme-design.md` (başka adımlar yazdı; bu tur depoya yazmadı).

## 9. Yeniden ölçme / kapı özeti (plan girdisi)

| Soru | Yeniden ölçme | Kim/ne zaman |
|---|---|---|
| 1 | `npm view react-hook-form dist-tags.latest` ≥ 7.92.0 | K7 öncesi |
| 2 | Odak dosyaları (overlay + 19 dosya + settings-shell/evrak/children-detail/group2/page-container/app-shell) jsdom 30.0.x ve 30.1.3 ile ayrı koşu, süre ± %10 | K4 |
| 3 | `cd apps/web && npx vitest run --clearMocks` (Vitest 4.1.10); önce `ek-b-ham/clearmocks-61-dosya.txt` | K4 öncesi |
| 4 | Soğuk açılış kaplaması 1/1/1 (+400 ms REST gecikmesi) + yukleme-kapisi/guards/mfa-gate/giris-sonrasi-kapi testleri | K12 |
| 5 | Kapanış yolları için `body.style.pointerEvents === ''` testi + `npm ls` tek kopya (dismissable-layer, focus-scope) | K8 |
| 6 | Logs Explorer `x_client_info` (`supabase-js/<sürüm>; runtime=deno`) — kullanıcı adımı | kullanıcı/Fable, prod erişimiyle |
| 7 | K10'da yalnız simge çizimi/sınıf kontrolü; çözümleme kapısına gerek yok | K10 |
