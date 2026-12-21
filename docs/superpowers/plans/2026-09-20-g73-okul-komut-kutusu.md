# G73 — Okul Tarafı Komut Kutusu (⌘K / Ctrl+K) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` iş akışıyla dalga dalga koşulur (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz.
> Her Workflow çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Bağımsız iş (G71/G72'ye dosya bağı yok); sırada G72'den sonra.

**Hedef:** okul kabuğuna (AppShell) ⌘K/Ctrl+K komut kutusu — rolün nav sayfaları + öğrenci/veli/personel araması (mevcut PostgREST API'leri,
izin kapıları), sonuç seçince ilgili karta gider; paketsiz, `React.lazy`, ↑/↓ + Enter.
**Spec:** `docs/superpowers/specs/2026-09-20-g73-okul-komut-kutusu-design.md` (§0 keşif, K0-K6, §2 sözleşmeler, §3 test, §5 kapsam dışı).

## Küresel kısıtlar

- Migration/RPC/RLS YOK. Yeni npm paketi YOK (`cmdk` EKLENMEZ — Kilit karar 9). UI metni yalnız `components/layout/messages.ts`
  (`LAYOUT_METIN.arama.*`). Ham `<button>`/`<input>` YOK — `components/ui/{dialog,input,button,skeleton}`. `dark:`/hex/rastgele ölçü YASAK.
  `kontrast`/`design-guard`/`appshell-lazy-guard`/`h1-parite-guard` bekçileri yeşil. Giriş paketi bütçesi: komut kutusu YALNIZ lazy chunk'ta
  (`check:bundle` Fable kapısında).
- Emsal: `features/platform-admin/components/okul-arama-dialog.tsx` (Dialog + Input + 300 ms debounce + `toLocaleLowerCase('tr')`); AdminShell
  `keydown` (`admin-shell.tsx:207-218`). Nav ağacı `navAgaciSec(rol, can)` + `tumOgeleriDuzlestir` (`components/layout/nav-aktiflik.ts:73-95`).
  API: `fetchChildrenPage(orgId, {search, classId: null, status: null}, null)` (`features/children/api.ts:268`), `fetchGuardiansPage(orgId,
  {search, portalDurumu: null, classId: null, cokCocuk: false}, null)` (`features/guardians/api.ts:313`), `fetchStaffMembers(orgId)` +
  `filterStaffRows(rows, search)` (`features/staff-members/api.ts:97,150`); anahtarlar `childrenKeys`/`guardianKeys`/`staffKeys` (ilgili dosyalar
  okunur, liste ekranının kullandığı anahtar biçimi AYNEN). İzinler `usePermission().can('child.create')` / `can('staff.manage')`; rol
  `useOrganization().organization?.role`.
- Testler: vitest hedefli; `tsc --noEmit`; Sonnet'ler build koşmaz, commit atmaz. Opus kapısı: sahiplik, `tsc`, vitest + bekçiler.

---

## Dalga A — Bileşen + mantık · hedef ekran eklemeleri + kabuk bağlama (1 koşu · `G73-A`)

> **A KAPANDI 2026-09-21** — `wf_bf2502ca` (7 ajan, ≈ 1,20 M, 41 dk, kabul tur 1: Opus yüksek bulguları — komut kutusu veli sorgusu `useImlecliListe` ile AYNI queryKey'de FARKLI veri şekli yazıyordu (ayrı anahtar); `?veli=`/`vurguluId` yalnız mount'ta okunuyordu (efekt bağımlılığı)). Commit `35200d38`. Bundle 241,64 KB (+0,21), `komut-kutusu` chunk 2,10 KB gzip. Plan taslağındaki adlar gerçek repo adlarıyla düzeltildi (`organizationId` camelCase, `CHILDREN_METIN.durum`, `personelRolEtiket`).

**Arayüz (A-A ↔ A-B, ÖNCEDEN sabit):**

| Öğe | Sözleşme |
|---|---|
| `components/layout/komut-kutusu-mantik.ts` | `export interface KomutSatiri { id: string; bolum: 'sayfa' \| 'ogrenci' \| 'veli' \| 'personel'; etiket: string; altEtiket?: string; hedef: string }` · `export function sayfalariSuz(ogeler: NavItem[], sorgu: string): NavItem[]` (boş sorgu → tümü; `label.toLocaleLowerCase('tr').includes(sorgu.toLocaleLowerCase('tr'))`) · `export function bolumleriBirlestir(p: { sayfalar: NavItem[]; ogrenciler: ChildRow[]; veliler: GuardianRow[]; personel: StaffMemberRow[] }): KomutSatiri[]` (her bölüm ≤ 5; sıra sayfa → öğrenci → veli → personel; hedefler `to` / `/children/${id}` / `/guardians?veli=${id}` / `/staff?personel=${id}`; alt etiketler: öğrenci `childStatusLabel(status)` [`features/children/messages.ts`], veli `${cocuklar.length} çocuk`, personel `staffRoleLabel(role)` [`features/staff-members/messages.ts`] — gerçek label map adları dosyadan okunur) · `export function sonrakiIndex(i: number, uzunluk: number, yon: 1 \| -1): number` (sarmalı) · `export const BOLUM_TAVANI = 5` · `export const ARAMA_GECIKME_MS = 300` · `export const EN_KISA_SORGU = 2` |
| `components/layout/komut-kutusu.tsx` | `export function KomutKutusu({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }): JSX.Element` (default export da verilir: `export default KomutKutusu` — `React.lazy` için) |
| `components/layout/topbar.tsx` | `TopbarProps` +`onAramaAc?: () => void` — verilirse [Sabah/Öğle] ile `QuickActions` ARASINA `Button variant="ghost" size="md" aria-label={LAYOUT_METIN.arama.dugmeAria}` (`Search` ikonu + `hidden md:inline` `<kbd>` `LAYOUT_METIN.arama.kisayol`) |
| `components/layout/app-shell.tsx` | `aramaAcik` state + keydown + `<Suspense fallback={null}>{aramaAcik ? <KomutKutusuLazy open onOpenChange={setAramaAcik} /> : null}</Suspense>`; `const KomutKutusuLazy = lazy(() => import('./komut-kutusu'))` modül düzeyinde |
| `features/guardians/use-veliler.ts` | mount'ta `searchParams.get('veli')` doluysa `setSeciliVeliId(v)` + `setSearchParams(prev => { prev.delete('veli'); return prev }, { replace: true })` (bir kez, `useEffect([])`) |
| `routes/staff/index.tsx` + `personel-listesi.tsx` | `PersonelListesiProps` +`vurguluId?: string`; satır (`li[data-staff-id]`, `:189`) `vurguluId === row.id` → `ring-2 ring-natural-accent` + `aria-current="true"` + mount'ta `scrollIntoView({ block: 'center' })`; 3 s sonra vurgu düşer (`useEffect` + `setTimeout`, temizlenir). `index.tsx` `useSearchParams().get('personel') ?? undefined` prop'a geçer |
| `components/layout/messages.ts` | `LAYOUT_METIN.arama = { dugmeAria: 'Ara (Ctrl+K)', kisayol: 'Ctrl K', yerTutucu: 'Sayfa, öğrenci, veli ya da personel ara…', bolumSayfalar: 'Sayfalar', bolumOgrenciler: 'Öğrenciler', bolumVeliler: 'Veliler', bolumPersonel: 'Personel', yukleniyor: 'Aranıyor…', bosSonuc: 'Sonuç bulunamadı.', bolumHata: 'Bu bölüm yüklenemedi.', baslik: 'Hızlı arama', aciklama: 'Yazmaya başla; ok tuşlarıyla gez, Enter ile aç.' }` |

**Sonnet-A — mantık + bileşen + testler.** Dosyalar: `apps/web/src/components/layout/komut-kutusu-mantik.ts` (YENİ), `apps/web/src/components/
layout/komut-kutusu.tsx` (YENİ), `apps/web/src/components/layout/messages.ts` (yalnız `arama` bloğu EKLEME), `apps/web/tests/components/
komut-kutusu-mantik.test.ts` (YENİ), `apps/web/tests/components/komut-kutusu.test.tsx` (YENİ).

1. `komut-kutusu-mantik.ts` arayüz; saf (React import yok). Test: `sayfalariSuz` Türkçe 'İ' ('İzinler' ↔ 'izin'), boş sorgu tümü; `bolumleriBirlestir`
   tavan 5/bölüm, sıra, hedef biçimleri, alt etiketler; `sonrakiIndex(0, 3, -1) = 2`, `(2, 3, 1) = 0`, `(0, 0, 1) = 0`.
2. `komut-kutusu.tsx`: `useOrganization()` (`organization?.organization_id`, `organization?.role`), `usePermission().can`, `useNavigate()`.
   `agac = navAgaciSec(rol, can)`; `sayfalar = sayfalariSuz(tumOgeleriDuzlestir(agac), sorgu)`. `sorgu` state + `gecikmeliSorgu` (300 ms `useEffect`
   + `setTimeout`; emsal). `veriArar = gecikmeliSorgu.trim().length >= EN_KISA_SORGU && !!orgId`. Üç `useQuery`: öğrenci `enabled: veriArar && rol
   !== 'parent'`, `queryKey: childrenKeys.list?(…)` (liste ekranının anahtar biçimi — `features/children/api.ts:35` okunur; filtre nesnesi
   `{search: gecikmeliSorgu, classId: null, status: null}` + cursor null), veli `enabled: veriArar && can('child.create')`, personel `enabled:
   veriArar && can('staff.manage')` (`fetchStaffMembers(orgId)` tam liste → `filterStaffRows(rows, gecikmeliSorgu)`); hepsi `placeholderData:
   keepPreviousData`. `satirlar = bolumleriBirlestir({...})` (sorgu boşken yalnız sayfalar; veri bölümleri `[]`). Roving index: `aktif` state,
   sorgu değişince 0; `onKeyDown` Input'ta: `ArrowDown/ArrowUp` → `sonrakiIndex`, `Enter` → `sec(satirlar[aktif])`, `Escape` Radix'e bırakılır.
   `sec(s)`: `onOpenChange(false); navigate(s.hedef)`. Render: `Dialog open onOpenChange` → `DialogContent` (`sm:max-w-lg`, `p-0`); görsel-gizli
   `DialogTitle` (`M.baslik`) + `DialogDescription` (`M.aciklama`, `sr-only`); `Input` (`autoFocus`, `role="combobox"`, `aria-expanded`,
   `aria-controls="komut-kutusu-liste"`, `aria-activedescendant={satirlar[aktif] ? `kk-${satirlar[aktif].id}` : undefined}`, `aria-autocomplete="list"`,
   `placeholder={M.yerTutucu}`); `ul id="komut-kutusu-liste" role="listbox" className="max-h-80 overflow-y-auto"` — bölüm başlıkları `li
   role="presentation" className="px-3 pt-2 text-caption text-natural-text-muted"`, satırlar `li role="option" id="kk-<id>" aria-selected`
   içinde `Button variant="ghost" className="w-full justify-start"` (`etiket` + `altEtiket` `text-caption`), aktif satır `bg-natural-cream`;
   yükleniyor bölüm: 2 `Skeleton h-8`; hata bölüm: `p.text-caption.text-semantic-danger` `M.bolumHata`; hiç satır yok ve sorgu dolu →
   `p` `M.bosSonuc`. Mobil: `DialogContent` zaten tam genişlik (mevcut ui/dialog).
3. `komut-kutusu.test.tsx` (`tests/features/okul-arama-dialog.test.tsx` iskeleti + `app-shell.test.tsx` hook mock'ları `useOrganization`/
   `usePermission`; api mock'ları `fetchChildrenPage`/`fetchGuardiansPage`/`fetchStaffMembers` `vi.fn()`; `vi.useFakeTimers` + `advanceTimersByTime(300)`):
   (1) boş sorgu → owner ağacının sayfaları (`getAllByRole('option').length > 5`), hiçbir API çağrısı yok; (2) 'ay' → 300 ms sonra üç API çağrısı,
   6 çocuk döndüğünde 5 listelenir; (3) `role 'teacher'` → yalnız `fetchChildrenPage`; (4) `role 'parent'` → API yok, sayfalar var; (5) tıklama ve
   Enter → `navigate` (mock `useNavigate`) hedefi + `onOpenChange(false)`; (6) ↓ ×6 → `aria-activedescendant` ikinci bölüme geçer; (7) veli API
   reddi → `M.bolumHata` görünür, öğrenci satırları listelenir; (8) hedef biçimleri `/children/c1`, `/guardians?veli=g1`, `/staff?personel=s1`.

Kabul (A-A): `npx vitest run tests/components/komut-kutusu-mantik.test.ts tests/components/komut-kutusu.test.tsx tests/design-guard.test.ts
tests/kontrast.test.ts` yeşil; `tsc` temiz; `git diff --name-only` yalnız 5 dosya; `grep -c "cmdk" apps/web/package.json` = 0.

**Sonnet-B — kabuk bağlama + hedef ekran eklemeleri + testler.** Dosyalar: `apps/web/src/components/layout/app-shell.tsx`, `apps/web/src/
components/layout/topbar.tsx`, `apps/web/src/features/guardians/use-veliler.ts`, `apps/web/src/routes/staff/index.tsx`, `apps/web/src/features/
staff-members/components/personel-listesi.tsx`, `apps/web/tests/components/app-shell.test.tsx` (EKLEME), `apps/web/tests/features/use-veliler-url.
test.tsx` (YENİ), `apps/web/tests/features/personel-listesi-vurgu.test.tsx` (YENİ).

1. `app-shell.tsx`: `useState`/`useEffect`/`lazy`/`Suspense` import; keydown (`admin-shell.tsx:207-218` birebir; `e.key.toLowerCase() === 'k'`);
   `<Topbar gizli degistir onAramaAc={() => setAramaAcik(true)} />`; `Suspense` bloğu `<Toaster />` öncesi. `appshell-lazy-guard` AppShell'in
   router'daki lazy'liğini ölçer — dokunulmaz.
2. `topbar.tsx`: prop + düğme (arayüz); `Search` lucide import; `kbd` sınıfları `rounded border border-natural-border-subtle px-1 text-caption`.
3. `use-veliler.ts`: arayüz maddesi (tek `useEffect`, bağımlılık `[]` + eslint `exhaustive-deps` yorumu YOK — `searchParams`'ı `useRef` ile ilk değerden
   oku ya da `useState(() => searchParams.get('veli'))` başlangıcı kullan; lint temiz).
4. `personel-listesi.tsx` + `routes/staff/index.tsx`: arayüz maddesi; mevcut prop'lar değişmez.
5. Testler: `app-shell.test.tsx` +2 (`vi.mock('../../src/components/layout/komut-kutusu', () => ({ default: () => <div data-testid="kk" /> }))`;
   `fireEvent.keyDown(window, { key: 'k', ctrlKey: true })` → `kk` görünür; Topbar düğmesi `getByRole('button', { name: LAYOUT_METIN.arama.dugmeAria })`
   → `kk`); `use-veliler-url.test.tsx` (`MemoryRouter initialEntries ['/guardians?veli=g1']` + hook `renderHook` — `seciliVeliId === 'g1'` ve URL'de
   `veli` yok); `personel-listesi-vurgu.test.tsx` (`vurguluId` satırı `aria-current="true"`, `scrollIntoView` mock çağrıldı; 3 s sonra kalkar —
   fake timers).

Kabul (A-B): `npx vitest run tests/components/app-shell.test.tsx tests/features/use-veliler-url.test.tsx tests/features/personel-listesi-vurgu.test.tsx
tests/appshell-lazy-guard.test.ts tests/design-guard.test.ts` yeşil; `npm run lint` yerine `npx eslint <5 kaynak dosya>` temiz; `tsc` temiz;
`git diff --name-only` yalnız 8 dosya.

**Opus kapısı (A):** iki Sonnet'in vitest dosyaları + bekçiler; `tsc`; `npx eslint` 6 kaynak dosya; sahiplik 13 dosya. Fable: build + `check:bundle`
(giriş paketi artışı ≤ 1 KB gzip — düğme + keydown) + lint + commit `feat(g73): Dalga A …`.

---

## Dalga B — e2e (1 Sonnet · `G73-B`) + Fable görsel turu

> **B KAPANDI 2026-09-21** — `wf_77977d4a` (3 ajan, ≈ 0,43 M, 17 dk, kabul tur 0). Commit `fece1500`. e2e 3/3 (~12 s; kurucu 3 hedef + boş sorgu/Escape + öğretmen izin kapısı). Sonnet keşfi: `BOLUM_TAVANI` boş sorguda sayfaları da 5'e kesiyordu (spec K2 sapması) → D-1. **Görsel tur** (demo-mudur seed hesabı; `.playwright-mcp/g73-kk-*.png` 6 görüntü, 1280 açık + 375 koyu, taşma yok): Ctrl+K, ↑/↓ + Enter, üç hedef uçtan uca; kusurlar V-1 kapat düğmesi girdiyle çakışıyor, V-2 375 kenar boşluğu, V-3 aktif satır soluk → **D-1** `wf_0fffdd20` (4 ajan, ≈ 0,45 M, 16 dk, tur 0) commit `e77ccd79`.

**Sonnet-A:** `apps/web/e2e/komut-kutusu.spec.ts` (YENİ): `yeniOkulKur` + `cocukEkle` ('Ayşe Deneme') + `personelEkle` (öğretmen; `davetTokenGetir`
+ kabul akışı `davet-giris.spec.ts` kalıbı) → kurucu `uiGirisYap` → `/` → `page.keyboard.press('Control+K')` → `getByRole('combobox')` → 'ayşe' →
`getByRole('option', { name: /Ayşe Deneme/ })` tıkla → `waitForURL('**/children/**')`; tekrar Ctrl+K → veli adı → `/guardians?veli=` ve Sheet
başlığı görünür; personel adı → `/staff?personel=` + `[aria-current="true"]`; öğretmen girişi → Ctrl+K → başka sınıf çocuğu adı → `M.bosSonuc`.
Kabul: 3 ardışık koşu yeşil; `git diff --name-only` 1 dosya (+ `kurulum.ts` yalnız gerekiyorsa EKLEME).
**Fable görsel tur:** açık/koyu, 1280/375; kusurlar `G73-D1`.

## Dalga C — Fable belge kapanışı

> **C KAPANDI 2026-09-21** — rapor 74, teknik-mimari §11.1 notu + §19, yol haritası 8.7, hafıza. Kapanış kapısı rapor 74 §4.

`docs/audit/74-okul-komut-kutusu.md`; `teknik-mimari.md` §10.1 AppShell notu + §11.1 (okul ⌘K) + §19; yol haritası 8.7 (CommandK KAPANDI, QR
kiosk v1.1); hafıza. Commit `docs(g73): …`.

## Öz-inceleme

- Spec kapsamı: K0 → A-A-2 + A-B-1 · K1 → A-A-2 (enabled kapıları) · K2 → A-A-2 · K3 → A-A-1 + A-B-3/4 · K4 → A-A-2 · K5 → A-A-2 · K6 → A-A messages ·
  §3 → testler + B · docs → C. Boşluk yok.
- Tip tutarlılığı: `KomutSatiri`/`bolumleriBirlestir`/`sayfalariSuz`/`sonrakiIndex`/`onAramaAc`/`vurguluId`/`LAYOUT_METIN.arama.*` aynı.
- Dosya çakışması: `messages.ts` (layout) yalnız A-A; `topbar/app-shell/use-veliler/staff` yalnız A-B; A-A bileşeni A-B'nin `lazy(() =>
  import('./komut-kutusu'))` yolunu VARSAYAR (dosya yolu sabit).
