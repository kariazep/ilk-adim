# G112 — G111 Açık Kalemleri Uygulama Planı

> **For agentic workers:** Bu plan `fable-opus-sonnet` iş akışıyla (CLAUDE.md "Orkestrasyon") koşulur; SDD
> skill'inin kendi ajan dağıtımı KULLANILMAZ. Adımlar `- [ ]` ile izlenir.

**Goal:** G111 kapanış raporunun (`docs/audit/111-yeni-menusu.md` §7) kullanıcıya bırakılan dört kaleminin kodla
çözülmesi: "Yeni" tetiğinin erişilebilir adı görünen metinle aynı ("Yeni"), veli "Bugün" sayfasına mazeret formunu
doğrudan açan kart, kurucu/yönetici panosuna eğitim yılı devri hatırlatması, `saglik-kayit` e2e süzgecinin seed
verisinden ayrışması.

**Architecture:** Dört bağımsız küçük değişiklik, tek koşu, dört görev kartı. Erişilebilir ad: sözlükten `aria`
anahtarı kalkar, tetik `aria-label` olarak `baslik`ı ("Yeni") taşır (640 px altında metin gizlendiği için öznitelik
KALIR). Veli kartı: Bugün sayfasında `Card` + `Button asChild > Link` → `/portal/parent/devamsizlik?ekle=1`;
devamsızlık rotası parametreyi G93-F-2 / G111 kalıbıyla okur (ilk render'da türetilen `baslangictaAcik` prop'u,
efekt parametreyi `replace` ile siler), `DevamsizlikKarti` diyaloğu bu prop'la açık başlatır. Pano: `useCariYil`
zaten pano'da; `kaynak === 'ayar'` ve `yil < defaultAcademicYear(new Date())` ise `DikkatGerektirenler`e
`yilDevriGerekli` prop'u ile metin rozetli bir satır eklenir (bağlantı `/settings/okul/egitim-yili`). e2e: üç
süzgece açıklama metni eklenir; `yeni-menusu.spec.ts`e veli testi eklenir.

**Tech Stack:** React 19 + react-router (`useSearchParams`), Radix (`DropdownMenu`, `Dialog`, `Slot`), TanStack
Query, vitest + RTL (`createMemoryRouter`), Playwright e2e, `@shared/onboarding` `defaultAcademicYear`.

**Spec:** Ayrı tasarım belgesi yok (küçük değişiklik boyu — brainstorming "small change"); kararlar §0'da birebir,
tasarım §1a'da (D1–D7). G111 bağlamı: `docs/superpowers/specs/2026-10-17-g111-yeni-menusu-design.md`,
`docs/audit/111-yeni-menusu.md`.

## 0. Onay kaydı (AskUserQuestion, birebir)

| # | Soru | Yanıt |
|---|---|---|
| K-G112-1 | "Yeni" düğmesinin ekran okuyucu adı | **Yalnız "Yeni"** (ek ad kaldırılır; ekran okuyucu "Yeni, menü" der) |
| K-G112-2 | Veli "Bugün" sayfasına mazeret kısayolu | **Evet, formu doğrudan açan kart (Recommended)** |
| K-G112-3 | Pakette kapalı özelliğin kısayolu | **Olduğu gibi kalsın (Recommended)** — iş yok |
| K-G112-4 | Eğitim yılı ayarı bayatlayınca | **Panoya hatırlatma (Recommended)** |
| K-G112-5 | saglik-kayit × seed tarih çakışması | **Testin süzgecine açıklama metni (Recommended)** |
| K-G112-6 | Kalemler çözülüp kapılar yeşil olunca | **dev'e push + yayın PR'ı (Recommended)** |
| K-G112-7 | Bu planın onayı | **Onayla, Koşu A'yı başlat (Recommended)** (2026-10-17) |

## 1. Küresel kısıtlar (her görev kartına aynen)

- Depo dosyaları YALNIZ Edit ile (önce Read); satır sonları korunur — §2.3 tablosu (`w/crlf` dosyalar CRLF kalır,
  `w/lf` dosyalar LF kalır). Scratchpad serbest.
- Arayüz metni koda gömülmez: her yeni metin ilgili `messages.ts` sözlüğünde. Ham hex / rastgele ölçü / `dark:` yok;
  yalnız `components/ui/` bileşenleri; Badge 5 tone (yeni satır `warning`).
- Yoruma satır numarası yazılmaz (G107): atıf simge adıyla (`export function X`, `it('…')`, anahtar adı).
- Sonnet `npm run build` ve e2e KOŞMAZ (bu koşuda T6 e2e testi karşı taraf kartına bağımlı — Fable kapısı);
  yalnız hedefli `vitest run <dosya>` ve `tsc --noEmit`. Commit atmaz. Yeni bağımlılık yok.
- `ATTENDANCE_ALERT_METIN`, `ABSENCE_METIN`, `hizli-eylemler-katalog.ts`, `mazeret-dialog.tsx`, `supabase/`
  (seed dahil) DEĞİŞMEZ.
- Atanmamış dosyaya dokunulmaz; ihtiyaç `engeller`e yazılır (devir kuralı CLAUDE.md'de).

## 1a. Tasarım kararları

- **D1 — Erişilebilir ad "Yeni":** `LAYOUT_METIN.hizliEylem.aria` anahtarı SİLİNİR; tetik
  `aria-label={LAYOUT_METIN.hizliEylem.baslik}` taşır. Gerekçe: `<span className="hidden sm:inline">` 640 px altında
  metni gizler; öznitelik olmadan ad boş kalırdı. Radix menü adı (`aria-labelledby`) tetikten türediği için menü de
  "Yeni" olur. Testlerde ad `LAYOUT_METIN.hizliEylem.baslik` ile ya da düz 'Yeni' ile (RTL tam eşleşme; Playwright'ta
  `exact: true`). `aidat-kalemler.spec.ts` yorumu: "Hızlı ekle" ile `name: 'Ekle'` alt-dize çakışması artık yok,
  `exact` yine kalır (gelecek düğmelere karşı).
- **D2 — Veli Bugün kartı:** `bugun.tsx`'te `<BugunOzeti />`'nin hemen altına `Card` (`data-testid="bugun-mazeret-karti"`,
  `rounded-3xl border-natural-border p-5 sm:p-6` — komşu kartlarla aynı): sol `CalendarX2` simgesi (lucide; yan
  menüdeki devamsızlık kartıyla aynı) + başlık + açıklama, sağda `Button asChild` içinde `Link`
  (`to={`${veliAltRotaYolu('devamsizlik')}?ekle=1`}`). Metinler `PARENT_PORTAL_METIN.bugun.mazeret`:
  `baslik: 'Çocuğunuz gelemeyecek mi?'`, `aciklama: 'Hastalık ya da başka bir nedenle okula gelemeyecekse mazeretini
  buradan bildirin; talebinizin durumunu Devamsızlık & Mazeret sayfasında izlersiniz.'`, `dugme: 'Mazeret Bildir'`
  (devamsızlık sayfasındaki düğmeyle AYNI söz — testte `ATTENDANCE_ALERT_METIN.veliKarti.mazeretButonu` eşitliği).
  Dar ekranda satır sarar (`flex flex-wrap items-center justify-between gap-3`).
- **D3 — `?ekle=1` okuyucusu (veli devamsızlık rotası):** `devamsizlik.tsx`'te `useSearchParams`; render'da
  `const ekleIleGelindi = searchParams.get('ekle') === '1'` → `<DevamsizlikKarti baslangictaAcik={ekleIleGelindi} … />`;
  efekt: parametre varsa `setSearchParams(prev => { prev.delete('ekle'); return prev; }, { replace: true })`
  (staff G93-F-2 kalıbı; yetki kapısı gerekmez — rota zaten veli). `DevamsizlikKarti`: yeni isteğe bağlı prop
  `baslangictaAcik?: boolean` → `useState(baslangictaAcik ?? false)`. Rota ve kart aynı render'da mount olur
  (layout `Outlet`i çocuk yüklendikten sonra çizer; `seciliCocuk` koşulsuz kullanılıyor), parametre silindikten sonraki
  render `useState` başlangıcını etkilemez. Sayfa açıkken yeniden `?ekle=1` gelmesi mümkün değil (bu rotaya giden tek
  kısayol Bugün sayfasında) — T8/takvim kenar durumu burada yok. Ref kullanılmaz (`react-hooks/refs` render okuması).
- **D4 — Pano hatırlatması:** `dashboard.tsx`'te mevcut `const cariYil = useCariYil(orgId)` yanına
  `const yilDevriGerekli = isOwnerOrAdmin && can('org.settings') && cariYil.kaynak === 'ayar' && cariYil.yil <
  defaultAcademicYear(new Date());` (`'YYYY-YYYY'` dizeleri sözlük sırasıyla karşılaştırılabilir — yorumda belirtilir;
  `kaynak === 'turetilmis'` iken satır yok: ayar satırı yoksa türetilen yıl zaten günceldir). `DikkatGerektirenler`e
  `yilDevriGerekli` prop'u geçilir. Bileşen: `yilDevriGerekli?: boolean`; satır tipi `rozet: number | string`; sabit satır
  `{ anahtar: 'yil_devri', etiket: DASHBOARD_METIN.dikkat.yilDevri.etiket, href: sayfaRotasi('okul/egitim-yili').rota,
  rozet: DASHBOARD_METIN.dikkat.yilDevri.rozet }` sayaç satırlarının SONUNA eklenir; `rol === 'teacher'` ise yok sayılır;
  kart yalnız hiç satır yoksa gizlenir (`!veri && !yilDevriGerekli` → null). Metin: `dikkat.yilDevri = { etiket:
  'Eğitim yılını devredin', rozet: 'Bekliyor' }`. Rozet `Badge tone="warning"` (mevcut satırlarla aynı).
- **D5 — saglik-kayit süzgeci:** `const MAZERET_ACIKLAMA = 'E2E: doktor kontrolü, iki gün okula gelemeyecek.'` (doldurma
  satırı da bu sabiti kullanır); üç `.filter({ hasText: araligiEtiketi })` zinciri `.filter({ hasText: MAZERET_ACIKLAMA })`
  ile devam eder (veli kartı satırı ×2, öğretmen paneli satırı ×1 — panel satırı `notice.description`ı çizer). Yorum
  (satır numarasız): `supabase/seed.sql` `absence_notices` Elif satırı reset gününe göre +2/+3, fikstür koşu gününe
  göre +1/+2; reset'ten bir gün sonra aynı aralığa düşer, açıklama metni ayırır.
- **D6 — Veli e2e testi (`yeni-menusu.spec.ts` test 3):** `uiGirisYap(page, 'demo-veli@ornek.local', 'DemoOkul2026!')`
  (seed hesabı; yalnız OKUR, yazmaz) → `/portal/parent` → `page.getByTestId('bugun-mazeret-karti').getByRole('link',
  { name: 'Mazeret Bildir', exact: true })` tıklanır → `expect(page.getByRole('dialog', { name: 'Mazeret Bildir' })).toBeVisible()`
  → `new URL(page.url())`: pathname `/portal/parent/devamsizlik`, `searchParams.has('ekle') === false`. Diyalog
  kapatılır (Escape), hiçbir form gönderilmez.
- **D7 — Belgeler:** teknik-mimari §9.4 md.15 (G101/G111 paragrafı) sonuna tek cümle: tetiğin erişilebilir adı
  görünen metinle aynı ("Yeni", `aria-label={LAYOUT_METIN.hizliEylem.baslik}`; 640 px altında metin gizli, ad kalır —
  K-G112-1, WCAG 2.5.3). §19'a G112 satırı (tarih 2026-10-17; K-G112-1…6; dört kalem; `wf_` kimliği ve commit Fable
  kapanışta ekler). Paket kapısı kararı (K-G112-3: olduğu gibi) satırda not edilir.

## 1b. Review Focus

1. **640 px altında ad boş kalmasın:** öznitelik silinirse simge-tek düğme adsız kalır → T1 testi `toHaveAttribute('aria-label', 'Yeni')`.
2. **Öğretmende hatırlatma satırı yok; sayaçlar sıfırken yalnız hatırlatma satırı kartı açar** → T3 testleri 2 ve 3.
3. **Güncel ayar (= türetilen yıl) ve `turetilmis` kaynak → satır yok** → T3 testi 2 + T3 varsayılan mock'u.
4. **`?ekle=1` parametresi silinir ve diyalog açık gelir; parametresiz ziyarette diyalog kapalı** → T2 testleri.
5. **"Yeni" adının tam eşleşmesi:** RTL `name: 'Yeni'` tam dize; Playwright `exact: true`; veli kabuğunda "Yeni" düğmesi
   yok (`kabuk-bildirim` parent testi `queryByRole` → null) → T1.

## 2. Ölçümler (2026-10-17, HEAD `4464dab8`, çalışma ağacı temiz)

### 2.1 Test sayıları (vitest JSON — it.each dahil gerçek vaka)

| Dosya | vitest | it-satırı | Hedef |
|---|---|---|---|
| `tests/ui/kabuk-bildirim.test.tsx` | 15 | 15 | 16 (+1 aria-label) |
| `tests/ui/layout.test.tsx` | 72 | 72 | 72 |
| `tests/ui/topbar-yardim.test.tsx` | 9 | 9 | 9 |
| `tests/routes/parent-portal.test.tsx` | 160 | 151 | 163 (+3) |
| `tests/routes/parent-portal-devamsizlik.test.tsx` | 8 | 8 | 9 (+1) |
| `tests/routes/dashboard.test.tsx` | 68 | 68 | 71 (+3) |
| Toplam (6 dosya) | 332 | — | 340 |

e2e: `yeni-menusu.spec.ts` `^test(` 2 → 3; `saglik-kayit.spec.ts` 1 → 1. Tam vitest tabanı (G111 kapanışı): 516 dosya /
9 606 → beklenen 516 / 9 614. Tam e2e 35 spec / 66 test → 35 / 67.

### 2.2 Grep tabanları (Git Bash, `grep -cF` / `grep -rE … | wc -l`)

| Ölçüt | Taban | Hedef |
|---|---|---|
| `hizliEylem\.aria` — src + tests + e2e (`grep -rE … \| wc -l`) | 6 | 0 |
| `Hızlı ekle` — src + tests + e2e | 7 | 0 |
| `aria-label={LAYOUT_METIN.hizliEylem.baslik}` — `quick-actions.tsx` | 0 | 1 |
| `hizliEylem\.aria\|Hızlı ekle` — `e2e/aidat-kalemler.spec.ts` | 3 | 0 |
| `^test(` — `e2e/yeni-menusu.spec.ts` | 2 | 3 |
| `demo-veli` — `e2e/yeni-menusu.spec.ts` | 0 | ≥ 1 |
| `hasText: MAZERET_ACIKLAMA` — `e2e/saglik-kayit.spec.ts` | 0 | 3 |
| `hasText: araligiEtiketi` — `e2e/saglik-kayit.spec.ts` | 3 | 3 |
| `bugun-mazeret-karti` — `routes/portal/parent/bugun.tsx` | 0 | 1 |
| `useSearchParams` / `prev.delete('ekle')` / `replace: true` — `routes/portal/parent/devamsizlik.tsx` | 0 / 0 / 0 | ≥ 1 / 1 / 1 |
| `baslangictaAcik` — `devamsizlik-karti.tsx` / `devamsizlik.tsx` | 0 / 0 | ≥ 2 / ≥ 1 |
| `bugun-mazeret-karti` / `ekle=1` — `tests/routes/parent-portal.test.tsx` | 0 / 0 | ≥ 1 / ≥ 1 |
| `yilDevriGerekli` / `defaultAcademicYear` — `routes/dashboard.tsx` | 0 / 0 | ≥ 2 / ≥ 2 |
| `yilDevri` / `egitim-yili` — `dikkat-gerektirenler.tsx` | 0 / 0 | ≥ 2 / 1 |
| `yilDevri` — `features/dashboard/messages.ts` | 0 | 1 |
| `use-cari-yil` — `tests/routes/dashboard.test.tsx` | 0 | ≥ 1 |
| `G112` / `K-G112-1` — `teknik-mimari.md` | 0 / 0 | ≥ 2 / ≥ 2 |

### 2.3 Satır sonları (`git ls-files --eol`, çalışma kopyası)

`w/crlf`: `src/components/layout/messages.ts`, `src/components/layout/quick-actions.tsx`,
`src/features/dashboard/components/dikkat-gerektirenler.tsx`, `src/features/dashboard/messages.ts`,
`src/features/parent-portal/messages.ts`, `src/routes/dashboard.tsx`, `src/routes/portal/parent/bugun.tsx`,
`src/routes/portal/parent/devamsizlik.tsx`, `tests/routes/dashboard.test.tsx`,
`tests/routes/parent-portal-devamsizlik.test.tsx`, `tests/routes/parent-portal.test.tsx`,
`tests/ui/kabuk-bildirim.test.tsx`, `tests/ui/layout.test.tsx`.
`w/lf`: `e2e/aidat-kalemler.spec.ts`, `e2e/saglik-kayit.spec.ts`, `e2e/yeni-menusu.spec.ts`,
`src/features/parent-portal/components/devamsizlik-karti.tsx`, `tests/ui/topbar-yardim.test.tsx`, `teknik-mimari.md`.

### 2.4 Kod gerçekleri (kartlar bunlara dayanır)

- `quick-actions.tsx`: `<Button … aria-label={LAYOUT_METIN.hizliEylem.aria} …><Plus aria-hidden /><span
  className="hidden sm:inline">{LAYOUT_METIN.hizliEylem.baslik}</span></Button>`; sözlük `hizliEylem: { aria: 'Hızlı
  ekle', baslik: 'Yeni', … }`. Kullanıcılar: `tests/ui/kabuk-bildirim.test.tsx` 4 düz 'Hızlı ekle' (`findByRole` ×3,
  `queryByRole` ×1), `tests/ui/layout.test.tsx` `name: LAYOUT_METIN.hizliEylem.aria` (G93-A testi),
  `tests/ui/topbar-yardim.test.tsx` aynı, `e2e/yeni-menusu.spec.ts` ×2 (`exact: true`), `e2e/aidat-kalemler.spec.ts`
  yalnız yorum (3 geçiş). `tests/ui/layout.test.tsx`'teki `getByRole('button', { name: 'Yeni' })` PageContainer testi
  kabuksuz render — çakışmaz. Katalog bekçisi `aria`ya bakmaz.
- `bugun.tsx`: `Card` ve `veliAltRotaYolu` zaten ithal; lucide ithali `NotebookPen, Megaphone` (+ `CalendarX2`);
  `Button` ithal DEĞİL (`components/ui/button` `asChild` destekler — `Slot`). `veliAltRotaYolu('devamsizlik')` →
  `/portal/parent/devamsizlik` (`VELI_ALT_ROTALAR` 'devamsizlik' içerir).
- `devamsizlik.tsx`: 17 satır; `useOutletContext` ile `seciliCocuk`; `DevamsizlikKarti cocuk={…}` + `YoklamaSeridi` +
  `MazeretKarti`. `devamsizlik-karti.tsx`: `useState(false)` → `MazeretDialog open={dialogAcik} onOpenChange={…}`;
  diyalog başlığı `PARENT_PORTAL_METIN.mazeret.baslik` = 'Mazeret Bildir' (`DialogTitle` → `getByRole('dialog', {
  name: 'Mazeret Bildir' })`).
- `tests/routes/parent-portal.test.tsx`: `VELI_ROTA_AGACI` gerçek çocuk ağacı (`devamsizlik` dahil),
  `renderRouterAt(queryClient, initialPath)` `createMemoryRouter` + `RouterProvider`; `renderPage(qc, initialPath)`
  sarmalar; `beforeEach` `useOrganization`/`useProfile`/iletişim/karne/duyuru mock'ları. Router nesnesi dönüşte yoksa
  yardımcı `{ ...result, router }` döndürecek biçimde genişletilir (T2 sahibi).
- `dashboard.tsx`: `useCariYil` zaten ithal ve çağrılı (`const cariYil = useCariYil(orgId)`; `donem` için);
  `usePermission().can`, `isOwnerOrAdmin` tanımlı; `defaultAcademicYear` ithal DEĞİL (`@shared/onboarding`);
  `<DikkatGerektirenler rol veri />` tek yerde. `useCariYil`: veri varsa `{ yil, kaynak: 'ayar', isPending: false }`,
  yoksa `{ yil: defaultAcademicYear(new Date()), kaynak: 'turetilmis', isPending }`. `defaultAcademicYear(today)`:
  ay ≥ Ağustos → `YYYY-YYYY+1`, değilse `YYYY-1-YYYY`. `'org.settings'` rolleri `['owner', 'admin']`.
  `sayfaRotasi('okul/egitim-yili').rota` = `/settings/okul/egitim-yili` (`ayar-rotalari.ts`, izin `org.settings`).
- `dikkat-gerektirenler.tsx`: `KURUCU_SATIRLARI` / `OGRETMEN_SATIRLARI` (`anahtar: keyof PendingCounts`, `etiket`,
  `href`); `veri` yoksa null; `sayi > 0` süzgeci; boşsa null; `Badge tone="warning">{sayi}`; `sayfaRotasi` zaten ithal.
- `tests/routes/dashboard.test.tsx`: `use-organization`, `use-profile`, dashboard/announcements/fees/subscription/
  notifications (`fetchPendingCounts` + `pendingCounts(overrides)` yardımcısı)/lottery/transport/finance api mock'ları;
  `academic-year` MOCKSUZ (gerçek hook sorgusu → veri yok → `turetilmis`). T3 `use-cari-yil` modülünü mock'lar;
  `beforeEach` varsayılanı `{ yil: defaultAcademicYear(new Date()), kaynak: 'turetilmis', isPending: false }` (mevcut 68
  testin gördüğü değerle aynı yıl).
- `e2e/saglik-kayit.spec.ts`: açıklama `mazeretDialog.getByLabel('Açıklama').fill('E2E: doktor kontrolü, iki gün okula
  gelemeyecek.')`; süzgeçler `mazeretKarti.getByTestId('mazeret-talep-satiri').filter({ hasText: araligiEtiketi })`,
  `bekleyenPanel.getByTestId('mazeret-panel-satiri').filter({ hasText: araligiEtiketi })`, sonda
  `parentPage.getByTestId('mazeret-talep-satiri').filter({ hasText: araligiEtiketi })`. Panel satırı
  (`bekleyen-mazeretler.tsx`) `notice.description`ı `<p>` ile çizer.
- `e2e/yeni-menusu.spec.ts`: `uiGirisYap` ithal (4 geçiş), `LAYOUT_METIN` ithal (`hizliEylem.aria` locator ×2);
  `yeniOkulKur` fikstürü. Seed veli: `demo-veli@ornek.local` / `DemoOkul2026!` (saglik-kayit ile aynı sabitler; spec
  kendi sabitlerini tanımlar).

## 3. Koşu A — dört kart, tek koşu (commit `feat(g112)`)

### T1 — Erişilebilir ad "Yeni" + e2e süzgeci + veli e2e testi (Sonnet-A)

**Files (Modify):** `apps/web/src/components/layout/messages.ts`, `apps/web/src/components/layout/quick-actions.tsx`,
`apps/web/tests/ui/kabuk-bildirim.test.tsx`, `apps/web/tests/ui/layout.test.tsx`, `apps/web/tests/ui/topbar-yardim.test.tsx`,
`apps/web/e2e/yeni-menusu.spec.ts`, `apps/web/e2e/aidat-kalemler.spec.ts`, `apps/web/e2e/saglik-kayit.spec.ts`.

**Interfaces:** Tüketir (T2'nin sözleşmesi, kod yazılmadan karta yazıldı): `data-testid="bugun-mazeret-karti"` içinde
`link` adı 'Mazeret Bildir' (exact), hedef `/portal/parent/devamsizlik?ekle=1`; açılan diyalog adı 'Mazeret Bildir';
parametre silinir. Üretir: `LAYOUT_METIN.hizliEylem` = `{ baslik: 'Yeni', … }` (`aria` yok).

- [ ] 1. `kabuk-bildirim.test.tsx`: 4 'Hızlı ekle' → 'Yeni'; mevcut tetik testine ek olarak YENİ `it('tetik erişilebilir
  adı ve aria-label "Yeni" (640 px altında metin gizli, ad kalır — K-G112-1)')`:
  `expect(tetik).toHaveAttribute('aria-label', LAYOUT_METIN.hizliEylem.baslik)`. `layout.test.tsx` ve
  `topbar-yardim.test.tsx`: `name: LAYOUT_METIN.hizliEylem.aria` → `.baslik`.
- [ ] 2. Koş: `npx vitest run tests/ui/kabuk-bildirim.test.tsx` → yeni test ve ad değişen testler KIRMIZI (ad hâlâ 'Hızlı
  ekle'); `tsc --noEmit` henüz yeşil olabilir (anahtar duruyor). Kanıt: komut + özet.
- [ ] 3. `messages.ts`: `hizliEylem.aria` anahtarı silinir, üstündeki yorum K-G112-1 gerekçesiyle güncellenir (satır
  numarasız). `quick-actions.tsx`: `aria-label={LAYOUT_METIN.hizliEylem.baslik}`; yorum: metin 640 px altında gizli,
  öznitelik bu yüzden kalır.
- [ ] 4. Koş: `npx vitest run tests/ui/kabuk-bildirim.test.tsx tests/ui/layout.test.tsx tests/ui/topbar-yardim.test.tsx`
  → 16 / 72 / 9 yeşil; `npx tsc --noEmit -p .` → 0 (başka `.aria` kullanıcısı kalmadığının kanıtı).
- [ ] 5. `e2e/yeni-menusu.spec.ts`: iki locator `LAYOUT_METIN.hizliEylem.baslik` (`exact: true` kalır); dosya başı
  yorumuna veli testi eklenir; YENİ `test('veli: Bugün "Mazeret Bildir" kartı mazeret formunu açar, adres ?ekle taşımaz')`
  D6 adımlarıyla (sabitler spec içinde; `page.getByText` çıplak KULLANILMAZ; feature sözlüğü ithal edilmez — düz dizeler).
- [ ] 6. `e2e/aidat-kalemler.spec.ts`: üç geçişli yorum D1'e göre yeniden yazılır (`hizliEylem.aria` ve "Hızlı ekle"
  geçmez; `exact` kararı kalır).
- [ ] 7. `e2e/saglik-kayit.spec.ts`: D5 (`MAZERET_ACIKLAMA` sabiti, doldurma + 3 süzgeç, yorum).
- [ ] 8. Ölçüm: §2.2'deki T1 satırları (6→0, 7→0, 0→1, 3→0, 2→3, 0→≥1, 0→3, 3→3); `npx tsc --noEmit -p .` 0;
  satır sonları (`git ls-files --eol` 8 dosya değişmedi); `node .claude/araclar/satir-atif-tara.js --ozet` ve
  `--basliklar --ozet` 0. e2e KOŞULMAZ (T2'ye bağımlı; Fable kapısı).

**Kabul:** adım 4 ve 8 sayıları; `git diff --name-only` yalnız 8 dosya; yeni test adları Türkçe, satır numarasız;
`aidat-kalemler.spec.ts` yalnız yorum değişikliği (diff'te kod satırı yok).

**Yasaklar:** `hizli-eylemler-katalog.ts`, `komut-kutusu*.ts*`, seed, T2/T3 dosyaları; e2e koşusu; build.

### T2 — Veli Bugün kartı + `?ekle=1` okuyucusu (Sonnet-B)

**Files (Modify):** `apps/web/src/routes/portal/parent/bugun.tsx`, `apps/web/src/routes/portal/parent/devamsizlik.tsx`,
`apps/web/src/features/parent-portal/components/devamsizlik-karti.tsx`, `apps/web/src/features/parent-portal/messages.ts`,
`apps/web/tests/routes/parent-portal.test.tsx`, `apps/web/tests/routes/parent-portal-devamsizlik.test.tsx`.

**Interfaces:** Üretir (T1 e2e testi bunlara dayanır — birebir): `data-testid="bugun-mazeret-karti"`; kart içindeki
`Link` erişilebilir adı tam olarak 'Mazeret Bildir'; `href` `/portal/parent/devamsizlik?ekle=1`; devamsızlık rotası
`?ekle=1` ile açılınca `MazeretDialog` açık (diyalog adı 'Mazeret Bildir'), parametre `replace` ile silinmiş.
`DevamsizlikKartiProps.baslangictaAcik?: boolean`.

- [ ] 1. `tests/routes/parent-portal.test.tsx` — 3 yeni test (uygun describe bloğunda, `renderPage` yerel kalıbıyla):
  (a) `it('Bugün: "Mazeret Bildir" kartı devamsızlık sayfasına ?ekle=1 ile bağlanır')` — `getByTestId('bugun-mazeret-karti')`
  içinde `getByRole('link', { name: 'Mazeret Bildir' })` `href` === '/portal/parent/devamsizlik?ekle=1'; sözlük eşitliği
  `PARENT_PORTAL_METIN.bugun.mazeret.dugme === ATTENDANCE_ALERT_METIN.veliKarti.mazeretButonu`.
  (b) `it('Devamsızlık: ?ekle=1 ile açılınca mazeret diyaloğu açık gelir ve parametre silinir')` — `initialPath`
  '/portal/parent/devamsizlik?ekle=1' → `await screen.findByRole('dialog', { name: 'Mazeret Bildir' })`;
  `router.state.location.search === ''` ve pathname '/portal/parent/devamsizlik' (gerekirse `renderRouterAt`
  `router`ı da döndürür).
  (c) `it('Devamsızlık: parametresiz ziyarette diyalog kapalı')` — `queryByRole('dialog')` null.
  `tests/routes/parent-portal-devamsizlik.test.tsx` — 1 yeni test: `baslangictaAcik` ile render → diyalog açık.
- [ ] 2. Koş: iki dosya → yeni 4 test KIRMIZI (kart yok / prop yok). Kanıt.
- [ ] 3. `messages.ts`: `bugun.mazeret` (D2 metinleri). `bugun.tsx`: kart (D2; `Button` ithali eklenir; `CalendarX2`).
  `devamsizlik-karti.tsx`: prop + `useState(baslangictaAcik ?? false)` + kısa yorum. `devamsizlik.tsx`: D3 okuyucusu.
- [ ] 4. Koş: `npx vitest run tests/routes/parent-portal.test.tsx tests/routes/parent-portal-devamsizlik.test.tsx` →
  163 / 9 yeşil; `npx tsc --noEmit -p .` 0.
- [ ] 5. Ölçüm: §2.2 T2 satırları; satır sonları (`devamsizlik-karti.tsx` LF, diğerleri CRLF); G107 araçları 0;
  `npx eslint` 4 kaynak dosya 0 (`react-hooks/refs` dahil).

**Kabul:** 163 / 9; tsc 0; eslint 0; grep hedefleri; `git diff --name-only` yalnız 6 dosya; kartta ham metin yok.

**Yasaklar:** `mazeret-dialog.tsx`, `ATTENDANCE_ALERT_METIN`, `ABSENCE_METIN`, e2e, T1/T3 dosyaları.

### T3 — Pano eğitim yılı devri hatırlatması (Sonnet-B)

**Files (Modify):** `apps/web/src/routes/dashboard.tsx`, `apps/web/src/features/dashboard/components/dikkat-gerektirenler.tsx`,
`apps/web/src/features/dashboard/messages.ts`, `apps/web/tests/routes/dashboard.test.tsx`.

**Interfaces:** Üretir: `DikkatGerektirenlerProps.yilDevriGerekli?: boolean`; `DASHBOARD_METIN.dikkat.yilDevri`
`{ etiket, rozet }`; satır bağlantısı `/settings/okul/egitim-yili`.

- [ ] 1. `dashboard.test.tsx`: `vi.mock('../../src/features/academic-year/use-cari-yil', () => ({ useCariYil: vi.fn() }))`
  + `beforeEach` varsayılanı (§2.4). 3 yeni test: (a) owner + `pendingCounts()` (hepsi 0) + `{ yil: '2020-2021', kaynak:
  'ayar', isPending: false }` → "Dikkat Gerektirenler" kartı görünür, `getByRole('link', { name: /Eğitim yılını devredin/ })`
  `href` '/settings/okul/egitim-yili', rozet 'Bekliyor'; (b) owner + `{ yil: defaultAcademicYear(new Date()), kaynak:
  'ayar' }` + sayaçlar 0 → kart yok (`queryByText('Dikkat Gerektirenler')` null); (c) teacher + bayat ayar →
  `queryByRole('link', { name: /Eğitim yılını devredin/ })` null. Mevcut 68 test varsayılan mock ile yeşil kalır.
- [ ] 2. Koş: `npx vitest run tests/routes/dashboard.test.tsx` → 3 yeni KIRMIZI, 68 yeşil. Kanıt.
- [ ] 3. `messages.ts` `dikkat.yilDevri`; `dikkat-gerektirenler.tsx` D4 (prop, satır tipi `rozet: number | string`,
  sabit satır, `teacher` yok sayar, gizleme koşulu); `dashboard.tsx` `defaultAcademicYear` ithali (`@shared/onboarding`),
  `yilDevriGerekli`, prop geçişi; yorumlar satır numarasız.
- [ ] 4. Koş: `npx vitest run tests/routes/dashboard.test.tsx` → 71 yeşil; `npx tsc --noEmit -p .` 0.
- [ ] 5. Ölçüm: §2.2 T3 satırları; CRLF korundu (4 dosya); G107 araçları 0; `npx eslint` 3 kaynak dosya 0.

**Kabul:** 71; tsc 0; eslint 0; grep hedefleri; `git diff --name-only` yalnız 4 dosya.

**Yasaklar:** `use-cari-yil.ts`, `academic-year/*`, `notifications/api.ts` (`PendingCounts` tipi değişmez), T1/T2 dosyaları.

### T4 — teknik-mimari §9.4 md.15 cümlesi + §19 G112 satırı (Sonnet-A)

**Files (Modify):** `teknik-mimari.md` (yalnız §9.4 md.15 paragrafı ve §19 tablosunun sonu).

- [ ] 1. D7 cümlesi md.15 paragrafının sonuna; §19 tablosunun SON satırının altına G112 satırı (biçim: komşu satırlar;
  3 hücre: tarih | karar | gerekçe; K-G112-1…6 birebir, paket kapısı "olduğu gibi" notu, `wf_`/commit Fable ekler).
- [ ] 2. Ölçüm: `grep -c "K-G112-1"` ≥ 2, `grep -c "G112"` ≥ 2; `node .claude/araclar/satir-atif-tara.js --belgeler --ozet`
  `isaretsiz` 0 / `dosya` 0; LF korundu; satır numarası yok.

**Kabul:** 2 hunk (md.15, §19); G107 belge modu 0.

## 4. Opus kapısı (Koşu A)

- `git diff --name-only` sahiplik: T1 8, T2 6, T3 4, T4 1 dosya; kesişim yok.
- `npx tsc --noEmit -p apps/web` 0; `npx vitest run` 6 hedef dosya → 340 (16/72/9/163/9/71); kırmızı-önce kanıtları
  yalıtılmış kopyada bağımsız yeniden üretilir (Sonnet raporuna güvenilmez).
- §2.2'nin tüm satırları denetçi tarafından yeniden ölçülür; §2.3 satır sonları `git ls-files --eol` ile.
- `npx eslint` değişen 7 kaynak dosyası 0; G107 araçları üç modda 0.
- T1 e2e testi T2 sözleşmesine birebir mi (testid, ad, pathname, parametre)? Uyuşmazlık bulgudur (sahip T1).
- Diyalog "açık gelir" kanıtı gerçek render (RTL) ile; `baslangictaAcik` yalnız `useState` başlangıcı (efekt yok).
- Pano satırı `teacher`da yok; `turetilmis`te yok; `'2020-2021' < defaultAcademicYear(new Date())` koşulu.

## 5. Kapanış (Fable)

- tsc 0 · `npm run lint` 0 · hedefli vitest 340 · tam vitest (beklenen 516 / 9 614 — ölçülür) · `VITE_GOOGLE_GIRIS=1 npm
  run build` 0 + `check:bundle` ≤ 260 (taban 249,49) · AYNI GÜN `npx -y supabase@2.116.0 db reset` → tam e2e (35 spec /
  67 test; `saglik-kayit` reset'ten bir gün sonra da yeşil olmalı — gerekirse ertesi gün bir kez daha koşulur) ·
  görsel kontrol (Playwright MCP): veli Bugün kartı 320/1280 × açık/koyu, kart → diyalog; pano satırı: yerel DB'de
  demo okulun `organization_settings.current_academic_year` geçici `2025-2026` yapılır (docker `psql`), kurucuyla pano,
  satır + bağlantı, ardından değer geri alınır; "Yeni" tetiği ekran okuyucu adı (a11y ağacı `button "Yeni"`).
- Commit `feat(g112)`. Rapor `docs/audit/112-g111-acik-kalemleri.md`; §19 `wf_` + commit; hafıza (`g111-yeni-menusu`
  kapanış notu, `g112-acik-kalemler`, `e2e-tum-spec-kapisi` seed notu "çözüldü"); plan §6 koşu kaydı.
- K-G112-6: `dev`'e push → dev→main PR (gövde Türkçe; `🤖 Generated with Claude Code`) → CI yeşil → merge (merge commit)
  → deploy → kimliksiz canlı duman (sürüm metni, giriş sayfası, `/hukuki/*`) → rapor §7; kimlikli duman 🔒 kullanıcı.

## 6. Koşu kayıtları

### Koşu A — `wf_a1232290-b29` (2026-10-17) — KABUL, tur 0, devir 0

- 4 ajan ≈ 1,46 M token, 79 dk, 423 araç çağrısı. Bölme: A = T1 + T4 (9 dosya), B = T2 + T3 (10 dosya); kesişim yok;
  çapraz sözleşme (veli e2e testi ↔ kart) iki kartın `arayuzler` alanında aynı metinle. Betik bulgusu 0.
- Bölme notu düzeltmeleri (plan metni): eslint hedefi 7 → 9 kaynak dosya; kırmızı-önce T1 6 / 91, T2 3 kırmızı
  (parametresiz-ziyaret negatifi yeşil), T3 1 kırmızı (güncel ayar ve öğretmen negatifleri yeşil); `devamsizlik.tsx`
  17 → 21 satır; `renderRouterAt` zaten `router` döndürüyor; `eslint.config.js`te `react-hooks/refs` kuralı yok.
- Fable bulguları (4, düşük): Sonnet kanıt biçimi (hafıza `kart-yazim-olcumleri` 36); G107 aracının tırnaklı `:NN` kör
  noktası + `layout.test.tsx` bayat atıf; `bugun-ozeti.tsx` yorumu ("AYNI ilke" atfı artık tam doğru değil — kapsam
  boşluğu) → G112-B önerisi (rapor §5.1; kullanıcı onayı bekler).
- Fable kapıları (2026-10-18): tsc 0 · lint 0 · hedefli vitest 340 (16 / 72 / 9 / 163 / 9 / 71) · tam vitest 516 dosya /
  9 614 (beklentiyle birebir) · `VITE_GOOGLE_GIRIS=1` build 0, paket 249,49 KB · G107 üç mod 0 · satır sonları 13 CRLF +
  6 LF · `git diff --check` temiz · `saglik-kayit` reset'siz çakışma kanıtı 1/1 (dünkü seed 19.10–20.10 = bugünkü
  fikstür 19.10–20.10) · aynı gün `db reset` → tam e2e 35 spec / 67 test yeşil (6,4 dk) · görsel (Playwright MCP):
  veli Bugün kartı 1280 açık + 320 açık/koyu taşmasız, bağlantı → `/portal/parent/devamsizlik` "Mazeret Bildir" diyaloğu
  açık, adres sorgusuz; pano: demo okula geçici `organization_settings` `2025-2026` satırı → "Eğitim yılını devredin /
  Bekliyor" → `/settings/okul/egitim-yili`, satır silinince kayboldu; tetik `aria-label="Yeni"`, "Hızlı ekle" yok.
  Commit `0ddf7f4e`.
- Ortam notu: yeni günde Docker Desktop kapalıydı → başlatıldı, `supabase stop` + `start` (veri hacmi korundu — çakışma
  kanıtının ön koşulu).

## 7. Koşu B — G112-B: G107 aracı v8.4 paritesi, üç bayat atıf, `bugun-ozeti.tsx` yorumu (commit `test(g112)`)

**Onay:** K-G112-9 — kullanıcı 2026-10-18, birebir "Evet, planla ve koştur (Recommended)". Kaynak: Koşu A Fable bulguları 2–4
(rapor `docs/audit/112-g111-acik-kalemleri.md` §5.1).

**Fable adımı (yapıldı, `32c00bc8`):** `.claude/araclar/satir-atif-tara.js` v8.4 — `DOSYASIZ` deseninin ön ek grubu
`(?:~:|\(:|`:)` → `(?:~:|\(:|`:|":|':)` (tırnak önünde kimlik karakteri yoksa; `"toplam":8823` gibi JSON anahtarları kapanış
tırnağı kimlik karakterinden sonra geldiği için eşleşmez). Ölçüm: kod modu toplam 300 → 303, işaretsiz 0 → 3
(`tests/ui/layout.test.tsx` `":1173`, `tests/routes/dashboard.test.tsx` `":898`, `tests/routes/settings-subscription.test.tsx`
`":471-495`); başlık modu 7 / 0; belge modu 8823 → 8840, işaretsiz 0 (17 ek atıf tarihli belgelerde).

### T5 — bekçi paritesi + üç bayat atıf + `bugun-ozeti.tsx` yorumu (Opus böler; kesişim yok)

**Files (Modify):** `apps/web/tests/satir-atif-bekcisi.test.ts` (LF), `apps/web/tests/ui/layout.test.tsx` (CRLF),
`apps/web/tests/routes/dashboard.test.tsx` (CRLF), `apps/web/tests/routes/settings-subscription.test.tsx` (LF),
`apps/web/src/features/parent-portal/components/bugun-ozeti.tsx` (LF).

- [ ] 1. `satir-atif-bekcisi.test.ts`: `const DOSYASIZ = …` literali aracın yeni satırıyla KARAKTER KARAKTER aynı (parite
  komutu: `diff <(grep -F 'const DOSYASIZ = ' .claude/araclar/satir-atif-tara.js) <(grep -F 'const DOSYASIZ = '
  apps/web/tests/satir-atif-bekcisi.test.ts)` boş); dosya başı "on iki desen" notuna v8.4 tırnaklı biçim cümlesi; `say()`
  öz-testlerinin yanına (mevcut `expect(say(YORUM + 'bkz. `:149 civarı`')).toBe(1)` kalıbı) İKİ yeni `it`: (a) tırnaklı biçim
  sayılır — `":149 civarı"` ve `':149'` → 1'er; (b) JSON anahtarı sayılmaz — `{"toplam":8823}` → 0. 114 → 116.
- [ ] 2. KIRMIZI kanıtı: literal güncel, yorumlar henüz eski → `npx vitest run tests/satir-atif-bekcisi.test.ts` ESIK testi
  kırmızı (isaretsiz 3: layout / dashboard / settings-subscription satırları çıktıda), yeni öz-testler yeşil. Komut + çıktı.
- [ ] 3. Üç yorum G107 kuralıyla simge adına çevrilir (satır numarası KALMAZ): `layout.test.tsx` "Yukarıdaki ":1173 sayaçlar…"
  testi" → `it('sayaçlar useShiftCounts verisiyle "Sabah: 2" / "Öğle: 1" render edilir')` başlığıyla atıf; `dashboard.test.tsx`
  "":898"teki" → atıf yapılan testin `it('…')` başlığı (Sonnet dosyadan bulur); `settings-subscription.test.tsx` "Eski
  ":471-495" iddiası" → ilgili `it('…')`/`describe('…')` başlığı; başlık yoksa tarihsel işaret (`o tarihte`) ile bırakılır.
  Yalnız yorum satırları değişir (diff'te kod satırı yok).
- [ ] 4. `bugun-ozeti.tsx`: iki yorum (dosya başı "dikkat-gerektirenler.tsx'in KENDİSİ (0 satır gizli, hepsi 0 → şerit HİÇ…"
  ve `BugunOzeti` JSDoc'u "(dikkat-gerektirenler.tsx'in AYNI ilkesi)") → BugunOzeti hepsi 0 iken gizlenir; `DikkatGerektirenler`
  G112'den beri `yilDevriGerekli` ile yalnız hatırlatma satırını da çizer — "aynı ilke" yalnız SAYAÇ satırları için (simge adıyla
  `yilDevriGerekli`). Yalnız yorum.
- [ ] 5. YEŞİL: `npx vitest run tests/satir-atif-bekcisi.test.ts tests/ui/layout.test.tsx tests/routes/dashboard.test.tsx
  tests/routes/settings-subscription.test.tsx` → 116 / 72 / 71 / 62; `node .claude/araclar/satir-atif-tara.js --ozet`,
  `--basliklar --ozet`, `--belgeler --ozet` → isaretsiz 0 / dosya 0 (araç KOŞULUR, DEĞİŞTİRİLMEZ); `npx tsc --noEmit -p .` 0;
  `npx eslint` 5 dosya 0 (`no-useless-escape` disable yorumu kalır).
- [ ] 6. Ölçüm: `grep -cF '":1173' tests/ui/layout.test.tsx` 1 → 0; `grep -cF '":898' tests/routes/dashboard.test.tsx` 1 → 0;
  `grep -cF '":471-495' tests/routes/settings-subscription.test.tsx` 1 → 0; `grep -cF '|":|' tests/satir-atif-bekcisi.test.ts`
  0 → 1; `grep -cF 'AYNI ilke' src/features/parent-portal/components/bugun-ozeti.tsx` 1 → 0; `grep -cF 'yilDevriGerekli'
  bugun-ozeti.tsx` 0 → ≥ 1; satır sonları yukarıdaki gibi; `git diff --name-only` yalnız 5 dosya.

**Yasaklar:** `.claude/` altı (araç Fable'ındır; koşulur, düzenlenmez); ürün davranışı değişmez (`bugun-ozeti.tsx` yalnız
yorum); `ESIK`/`ESIK_BASLIK`/`ESIK_BELGE` 0 kalır; satır numaralı atıf yazılmaz; kapsam dışı dosya yok; build/e2e koşulmaz.

### Koşu B — `wf_007ef126-d77` (2026-10-18, G112-B) — KABUL, tur 0, devir 0

- Tek kart (Sonnet-A, 5 dosya; Opus: kırmızı-önce sırası ikinci yazara bölünmez), 3 ajan ≈ 632 k token, 42 dk, 173 araç.
- Bölme notu: belge modu toplamı 8840 → 8852 (plan §7 commit'i tarihli atıf ekledi; işaretsiz 0 ölçütü etkilenmez); atıf
  hedefleri git ile doğrulandı (`":898` → `it('sorgu hatasında mesaj + "Tekrar dene" gösterir')` f7eaddf7'de; `":471-495` →
  G103-B öncesi `it('pending talep varsa "Abonelik talebi oluştur" butonu disabled …')` e9feed21^'de; `":1173` → aynı dosyada
  `it('sayaçlar useShiftCounts verisiyle "Sabah: 2" / "Öğle: 1" render edilir')`); "başlık yoksa `o tarihte`" seçeneği
  numarayı bırakacağı için kullanılmadı.
- Fable bulgusu (1, düşük): Sonnet kanıt biçimi (yer tutucu komut, komut dışı özet) — Koşu A ile aynı sınıf; betik talimatı
  önerisi (ayrı iş).
- Fable kapıları: 5 dosya sahiplik birebir · parite AYNI · araç üç mod işaretsiz 0 (kod 303 → 300, başlık 7, belge 8852) ·
  grep hedefleri (0 / 0 / 0 / 1 / 0 / 2) · satır sonları (bekçi LF, layout CRLF, dashboard CRLF, settings-subscription LF,
  bugun-ozeti LF) · `diff --check` temiz · dört dosyada yalnız yorum satırı · tsc 0 · vitest 321 (116 / 72 / 71 / 62) ·
  eslint 5 dosya 0. Commit `d6e47f54`. Tam vitest yinelenmedi (değişiklik yorum + bekçi; bekçi tüm depoyu kendi testinde tarar).
