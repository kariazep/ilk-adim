# G93-F — Veli ve öğretmen yüzeyi: kompakt veli bannerı + alt sayfa başlıkları, veli alt gezinme çubuğu, öğretmen sohbeti mobilde tek panel, form-önce sayfalar (liste önce, form `Sheet`), ay filtresi — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet`, tek koşu (iki Sonnet). Sonnet `npm run build` KOŞMAZ; `npx tsc --noEmit` + hedefli `npx vitest run`; e2e (`veli-portal.spec`, `iletisim.spec`, `operasyon.spec`) Fable kapısında. Commit Fable'ındır.

**Hedef:** Velinin telefonda ilk ekranı içerikle başlasın (banner ≤ 120 px), 12 alt sayfa arasında alt gezinme çubuğuyla gezsin (karar D3), her alt sayfanın kendi `h1`'i olsun (menü = H1); öğretmen sohbeti mobilde liste↔sohbet tek panel; Personel/Servis/İzinler/Gelir-Gider sayfalarında liste/özet önce, form `Sheet`'te; aidat ay filtresi `Select`.

**Spec:** `docs/superpowers/specs/2026-09-24-g93-arayuz-cila-programi-design.md` §1.1 R7, R10, R11; §1.5 M1 (sohbet); §3 Dalga F; §9.4 md.11 (veli h1 istisnası kalkar).

**Mimari:** `VeliPortalLayout` banner'ı iki modda: `bugun` (mevcut tam banner, `h1` = karşılama) · `alt` (kompakt şerit: eyebrow yok, `Öğrenci` seçici çipi sağda, sol tarafta sayfanın `h1`'i — metin `PARENT_PORTAL_METIN.altSayfa[slug].baslik`, nav etiketiyle BİREBİR aynı). Alt gezinme `components/layout/alt-gezinme.tsx`: `position: sticky bottom-0` (`fixed` değil — `PageContainer` altına yer bırakmak için `pb-20 md:pb-6` yerine `sticky` + `main` sonunda), yalnız `organization.role === 'parent'` ve `< md` (`useKartGorunumu('md')` kancası, Dalga C). Sohbet: `mesajlar-sekmesi.tsx` `< lg`'de `seciliThread` yokken liste, varken sohbet + "Konuşmalara dön" düğmesi (`useKartGorunumu('lg')`). Form-önce sayfalar: form bileşeni `Sheet` içinde (`side="right"`, mobilde `w-full sm:w-96`), tetik `PageHeader actions` primary "Personel Ekle"/"Güzergah Ekle"/"İzin Talebi"/"Gelir/Gider Ekle"; kaydedince Sheet kapanır + mevcut toast.

**Tech:** React 19, Radix Sheet, Tailwind v4, Vitest, Playwright.

> **Durum 2026-09-25:** koşu `wf_513e63aa-a75` üç turda `yukseltildi` — tek yüksek bulgu: formlar Sheet'e taşınınca boş-durum düğmeleri (`finance/components/gelir-listesi.tsx:87`, `gider-listesi.tsx:96`, `finans-grafikler.tsx:214/257` `scrollIntoView` ile artık DOM'da olmayan form kartını arıyor; `staff-members/components/personel-listesi.tsx:218` `window.scrollTo`) ölü kaldı; bu dosyalar plan dosya listesinde yoktu (plan hatası: liste bileşenleri form kartına DOM ile bağlıydı). **Fable kararı:** onaylı F kapsamının regresyon düzeltmesi sayıldı (aynı feature, kullanıcı 'ara onaysız' kararı); F yeşil iş olarak commit'lendi, **KOŞU F-2** dosya listesini genişletir: liste/grafik bileşenleri route'tan `onEkle` callback'i alır (Sheet açar), `components/layout/hizli-eylemler-katalog.ts` 'Personel Ekle' hızlı eylemi `/staff?ekle=1` ile Sheet'i açar (aynı kalıp Güzergah/İzin/Gelir-Gider hızlı eylemleri varsa). Not: C-2 devri metnindeki 'kalem düzenleme diyaloğu' HEAD'de yoktu (salt-okunur `InvoiceKalemler`); Sonnet gerçek davranışı taşıdı.

**Devir (E, 2026-09-25):** (1) `/branches` sayfa açıklaması — veri yüklü `PageContainer` `features/distribution/components/dagitim-sihirbazi.tsx` içinde ve `description` prop'u yok → bileşene `aciklama?: string` prop'u ya da doğrudan `DISTRIBUTION_METIN.aciklama` bağlanır (`routes/branches.tsx` değişmez); (2) `announcements/components/yazdir-onizleme.tsx` duyuru yazdırmasında tarih iki kez (antet 'Tarih:' + korunan belgeNo/belgeTarihi satırı) → belgeNo satırı yalnız numarayı taşır; (4) `/lottery/results` `ui:tara` 1280'de `pageDesc` boş (kura yokken boş durum `PageContainer`'ı `description` almıyor) → boş durum dalına da `LOTTERY_METIN.sonuclar.aciklama` (gerçek anahtar dosyadan) bağlanır; (3) `routes/fees/index.tsx` filtre şeridi düz Ctrl+P'de etiketleriyle basılıyor (Durum/Sınıf/Ay) → `data-print-hidden` (Sonnet-B'nin ay filtresi işiyle aynı dosya).

**Devir (C-2, 2026-09-24):** `routes/children/detail.tsx` aidat sekmesi fatura tablosu (kalem düzenleme diyaloğuyla) → `VeriTablosu` + kart (`*-kart.test.tsx`); Opus F bölümlemesinde uygun Sonnet'e atar.

## Küresel Kısıtlar

- design-guard; metin yalnız `messages.ts`; yeni bağımlılık YOK; `app.css` DEĞİŞMEZ.
- Rota/URL değişmez; `VELI_ALT_ROTALAR` tek kaynak (`rotalar.ts`) — alt gezinme sırası ORADAN türetilir (yeni `ALT_GEZINME_SLUGLARI: readonly VeliAltRotaSlug[]` sabiti `rotalar.ts`'e eklenir: `['gunluk-akis','mesajlar','odemeler']` + Bugün + Menü).
- Formların şeması/mutasyonları/`data-testid`'leri DEĞİŞMEZ; yalnız yerleşim (Sheet) — mevcut form testleri `Sheet` açıldıktan sonra aynı iddiaları kullanır.
- `h1-parite-guard`: veli alt sayfaları `PageContainer title` KULLANMAZ (layout kabuğu); `h1` banner bileşeninde üretilir → bekçi istisna listesinde `portal/parent/bugun.tsx` var; alt sayfa dosyaları ham `<h1>` taşımaz (h1 `portal-banner.tsx`'te) — bekçi yeşil kalır.
- Commit'leri Fable atar.

## İnceleme Odağı

1. **Tek `h1`:** alt sayfada banner `h1` = sayfa adı, karşılama `h1` YOK (aynı anda iki h1 yok) → `veli-portal-layout.test.tsx` her alt rota için `getAllByRole('heading',{level:1})` uzunluğu 1 ve metni nav etiketi.
2. **Çok çocuklu velide seçici kompakt modda da çalışır:** seçim değişince `SeciliCocukProvider` günceller → test.
3. **Alt gezinme aktif durumu:** `aria-current="page"`; `?`/hash farkı olmadan `pathname` eşleşmesi; "Menü" düğmesi Topbar Sheet'ini açar (ortak `useSidebar`? hayır — mobil Sheet state Topbar'da; alt gezinme "Menü" düğmesi `Topbar`'daki Sheet'i açamaz) → **karar:** "Menü" düğmesi kendi `Sheet`'ini açar ve içinde `Sidebar` render eder (Topbar ile aynı kalıp, `onNavigate` kapatır) → test: tıkla → `dialog` içinde nav öğeleri.
4. **Sohbet geri düğmesi yalnız `< lg`:** masaüstünde iki sütun aynen; `useKartGorunumu('lg')` false → geri düğmesi yok → test (matchMedia yok = masaüstü).
5. **Sheet içinde form gönderimi sonrası kapanma ve odak:** kaydet → Sheet kapanır, odak tetik düğmesine döner (Radix varsayılanı) → test: `onSuccess` sonrası `queryByRole('dialog')` null.

---

## Bölümleme (Opus için öneri)

| Sahip | Başlık | Dosyalar |
|---|---|---|
| **Sonnet-A** | Veli portalı (banner + alt sayfa h1 + alt gezinme) + öğretmen sohbeti | `apps/web/src/routes/portal/parent/layout.tsx`, `apps/web/src/features/parent-portal/components/portal-banner.tsx`, `apps/web/src/features/parent-portal/components/cocuk-secici.tsx`, `apps/web/src/features/parent-portal/rotalar.ts`, `apps/web/src/features/parent-portal/messages.ts` (`altSayfa.*.baslik`, `altGezinme.*`), `apps/web/src/components/layout/alt-gezinme.tsx` (yeni), `apps/web/src/components/layout/app-shell.tsx` (alt gezinme yuvası), `apps/web/src/components/layout/messages.ts` (`altGezinme.menu`), `apps/web/src/features/teacher-portal/components/mesajlar-sekmesi.tsx`, `apps/web/src/features/teacher-portal/messages.ts` (`konusmalaraDon`), testler: `tests/routes/veli-portal-layout.test.tsx` (yeni/mevcut), `tests/components/alt-gezinme.test.tsx` (yeni), `tests/routes/teacher-portal.test.tsx`, `tests/ui/layout.test.tsx` (AppShell yuvası), `tests/nav-items-ozet.test.ts` (etiket = h1), teknik-mimari §9.4 md.11 |
| **Sonnet-B** | Form-önce sayfalar + ay filtresi | `apps/web/src/routes/staff/index.tsx`, `apps/web/src/routes/transport/index.tsx`, `apps/web/src/routes/leave/index.tsx`, `apps/web/src/routes/finance/analytics.tsx`, `apps/web/src/features/staff-members/messages.ts`, `apps/web/src/features/transport/messages.ts`, `apps/web/src/features/leave/messages.ts`, `apps/web/src/features/finance/messages.ts` (Sheet başlık/tetik metinleri), `apps/web/src/routes/fees/index.tsx` (ay `Select`), `apps/web/src/features/fees/messages.ts` (ay etiketleri), testler: `tests/routes/staff.test.tsx`, `tests/routes/transport*.test.tsx`, `tests/routes/leave.test.tsx`, `tests/routes/finance-analytics.test.tsx`, `tests/routes/fees.test.tsx` (var olanlar) |

Kesişim yok. `useKartGorunumu` (Dalga C) her iki Sonnet'in tükettiği hazır kanca.

## Görev A1: Kompakt banner + alt sayfa `h1` (Sonnet-A)

**Arayüz:** `PortalBanner` yeni prop `mod: 'bugun' | 'alt'` + `sayfaBasligi?: string` (alt modda zorunlu). `PARENT_PORTAL_METIN.altSayfa: Record<VeliAltRotaSlug, { baslik: string }>` — değerler `NAV_METIN.oge.*` ile birebir: gunluk-akis "Günlük Akış" · mesajlar "Mesajlar" · duyurular "Duyurular" · devamsizlik "Devamsızlık & Mazeret" · odemeler "Ödemeler" · gelisim "Gelişim Raporları" · saglik "Sağlık" · evraklar "Belgelerim" · onaylar "Onaylar" · servis "Servis" · galeri "Galeri". (`nav-items-ozet.test.ts` bu eşitliği pinler.)

- [ ] **Test (kırmızı)** `tests/routes/veli-portal-layout.test.tsx`: `/portal/parent` → `h1` = karşılama, banner eyebrow var; `/portal/parent/odemeler` → tek `h1` "Ödemeler", karşılama metni YOK, eyebrow YOK, seçici (2+ çocuk) var; seçici değişince `SeciliCocuk` güncellenir.
- [ ] **Uygula:** `layout.tsx` `useLocation` ile slug çözer (`VELI_ALT_ROTALAR` içinde mi), `PortalBanner mod=…`. `portal-banner.tsx` alt modda: `<div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-natural-surface-raised border border-natural-border-subtle p-4">` sol `<h1 className="text-title font-bold text-natural-text-strong">{sayfaBasligi}</h1>` sağ `CocukSecici` (kompakt: etiket `sr-only`, `SelectTrigger` `w-full sm:w-56`, uppercase/tracking sınıfları KALKAR — §9.4 md.14). Bugün modu: eyebrow `uppercase tracking-widest` → `text-caption font-semibold text-natural-on-accent/80` (büyük harf kalkar; md.14).
- [ ] teknik-mimari §9.4 md.11 veli istisnası paragrafı: "REVİZYON 2026-09-24 (G93-F): yalnız `/portal/parent` (Bugün) karşılama h1 taşır; alt sayfalar kendi adını h1 yapar — menü = H1 kuralı veliye de uygulanır."
- [ ] `npx vitest run tests/routes/veli-portal-layout.test.tsx tests/routes/veli-portal*.test.tsx tests/h1-parite-guard.test.ts tests/nav-items-ozet.test.ts` yeşil.

## Görev A2: Alt gezinme çubuğu (Sonnet-A)

**Arayüz:** `components/layout/alt-gezinme.tsx` — `AltGezinme()` (prop yok): `useOrganization().organization?.role === 'parent'` ve `useKartGorunumu('md')` değilse `null`. Öğeler: Bugün (`/portal/parent`, `Users`), `ALT_GEZINME_SLUGLARI` (`rotalar.ts`: `['gunluk-akis','mesajlar','odemeler']` → etiket/ikon `nav-items.ts`'teki veli öğelerinden — `navAgaciSec('parent', can)` portal öğelerini kullan, `to` eşleşmesiyle; ikon kopyalanmaz), Menü (`Menu` ikonu, Sheet açar, içinde `<Sidebar onNavigate={kapat} />`). Yapı: `<nav aria-label={LAYOUT_METIN.altGezinme.aria} className="sticky bottom-0 z-40 grid grid-cols-5 border-t border-natural-border-subtle bg-natural-surface-raised pb-[env(safe-area-inset-bottom)]">` — **DİKKAT design-guard:** `[env(...)]` `\[[0-9]+px\]` ile eşleşmez (px yok) → izinli; her öğe `<Link>` `flex min-h-touch flex-col items-center justify-center gap-0.5 text-caption font-semibold` aktif `text-natural-accent` + `aria-current="page"`, pasif `text-natural-text-secondary`; ikon `size-5`. Mesajlar öğesine `SidebarBadge` (mevcut `unread` sorgusu: `features/messages/unread` — Sidebar'daki aynı `useQuery`; kopya değil, `Sidebar`'daki hesap `hooks/use-okunmamis-rozet.ts`'e çıkarılıp iki yerde tüketilir → **Sonnet-A** bu kancayı da yazar: `apps/web/src/hooks/use-okunmamis-rozet.ts` (dosya listesine eklenir), `sidebar.tsx` onu tüketir).
- [ ] **Test (kırmızı)** `tests/components/alt-gezinme.test.tsx`: parent + matchMedia(true) mock → 5 öğe, `Ödemeler` `/portal/parent/odemeler`'de `aria-current="page"`; teacher → null; matchMedia false → null; "Menü" tıkla → `dialog` içinde `nav[aria-label="Ana menü"]`.
- [ ] **Uygula** + `app-shell.tsx`: `<main …><Outlet/></main>` sonrası `<AltGezinme />` (`div.flex.min-w-0.flex-1.flex-col` içinde, main'in kardeşi). `layout/messages.ts` `altGezinme: { aria: 'Alt gezinme', menu: 'Menü' }`.
- [ ] `PageContainer` alt boşluğu: veli+mobilde çubuk içeriği örtmesin → `sticky` olduğu için akışta yer kaplar; ek `pb` GEREKMEZ (test: `sticky` sınıfı).
- [ ] `npx vitest run tests/components/alt-gezinme.test.tsx tests/ui/layout.test.tsx tests/ui/sidebar.test.tsx` yeşil.

## Görev A3: Öğretmen sohbeti mobilde tek panel (Sonnet-A)

- [ ] `mesajlar-sekmesi.tsx:149-190`: `const darMi = useKartGorunumu('lg')`; `darMi && seciliThread` → yalnız sohbet + üstte `Button variant="ghost"` "Konuşmalara dön" (`TEACHER_PORTAL_METIN.sohbet.konusmalaraDon`, ikon `ArrowLeft`) → `setSeciliThread(null)`; `darMi && !seciliThread` → yalnız liste (boş durum "Başlamak için bir konuşma seçin." Dalga D metni); `!darMi` → mevcut iki sütun.
- [ ] Test `teacher-portal.test.tsx`: matchMedia yok → iki sütun aynen (mevcut testler); yeni test dosyası `tests/routes/teacher-portal-dar.test.tsx` (kanca `true` mock): liste görünür, konuşma tıkla → sohbet + "Konuşmalara dön" → tıkla → liste.
- [ ] `npx vitest run tests/routes/teacher-portal*.test.tsx` yeşil.

## Görev B1: Form-önce sayfalar → liste önce, form `Sheet` (Sonnet-B)

Kalıp (dört sayfada aynı): `PageHeader actions` primary düğme ("Personel Ekle" / "Güzergah Ekle" / "İzin Talebi Oluştur" / Gelir-Gider'de iki düğme "Gelir Ekle" · "Gider Ekle") → `Sheet` (`side="right"`, `SheetContent className="w-full overflow-y-auto sm:w-96"` — `SheetContent` `w-80` sabit; `className` ile `w-full sm:w-96` ezilir, `tailwind-merge` çalışır) içinde mevcut form bileşeni (prop'ları aynen) + `SheetHeader/SheetTitle` (sözlük: mevcut form kart başlıkları "Personel Ekle", "Güzergah Ekle", "İzin Talebi Oluştur", "Yeni Gelir Kaydı Ekle"/"Yeni Okul Gideri Tanımla"). Form `onSuccess` → Sheet kapanır (form bileşenlerine `onBasari?: () => void` prop'u eklenir; mutasyon `onSuccess` içinde çağrılır — form dosyaları Sonnet-B'nin listesine eklenir: `features/staff-members/components/personel-formu?.tsx` (adı Sonnet bulur), `features/transport/components/guzergah-formu.tsx`, `features/leave/components/izin-formu.tsx`, `features/finance/components/{gelir-formu,gider-formu}.tsx`).
- [ ] Test: her route testinde "tetik düğmesi → dialog içinde form alanları" + "başarılı kayıt → dialog kapanır" (mevcut form testleri `within(dialog)` ile aynı iddialar).
- [ ] Masaüstünde de Sheet (tek davranış; iki yerleşim tutulmaz) — spec R7 "formlar Sheet içinde".
- [ ] `npx vitest run tests/routes/staff.test.tsx tests/routes/transport*.test.tsx tests/routes/leave.test.tsx tests/routes/finance-analytics.test.tsx tests/features/staff-members tests/features/transport tests/features/leave tests/features/finance` yeşil; `tsc` 0.

## Görev B2: Aidat ay filtresi `Select` (Sonnet-B)

- [ ] `fees/index.tsx:328` `<Input type="month">` → `Select` (`Tüm aylar` + cari eğitim yılının 12 ayı `Eyl 2026 … Ağu 2027`, değer `YYYY-MM`; üretim `features/fees/messages.ts`'te `ayEtiketi(yyyyMm)` yardımcı — `Intl.DateTimeFormat('tr-TR',{month:'short',year:'numeric'})`; eğitim yılı `organization_settings` cari yıl (`useOrganization` içinde varsa) yoksa `egitim_yili` kuralı Ağustos (hafıza G80: `egitim_yili` Ağustos)). `InvoiceFilters.month` sözleşmesi aynı (`YYYY-MM | null`).
- [ ] Test `fees.test.tsx`: ay seçimi `month` filtresini `'2026-10'` yapar; "Tüm aylar" → null.

## Kabul Ölçütleri

1. Veli alt sayfalarında tek `h1` = nav etiketi (11 rota testi), Bugün'de karşılama; banner alt modda ≤ 120 px (Fable ölçer); eyebrow'da `uppercase`/`tracking-widest` yok (grep `portal-banner.tsx`, `cocuk-secici.tsx` → 0).
2. `AltGezinme`: 4 test yeşil; yalnız parent + `< md`; `sticky bottom-0`; `aria-current`; Menü Sheet'i Sidebar'ı açar; `use-okunmamis-rozet` kancası Sidebar ve AltGezinme'de tek kaynak (grep `fetchUnreadSummary` yalnız kancada).
3. Öğretmen sohbeti: dar testte liste↔sohbet geçişi; masaüstü testleri değişmeden yeşil.
4. Dört sayfada form `Sheet`'te; sayfa gövdesinde form kartı yok (grep: `PersonelEkle`/`GuzergahFormu`/`IzinFormu`/`GelirFormu`/`GiderFormu` yalnız `SheetContent` içinde); testler yeşil.
5. Ay filtresi `Select`; `type="month"` `fees/index.tsx`'te yok.
6. `tsc` 0; tam `vitest` yeşil; `h1-parite`, `nav-items-ozet`, design-guard yeşil; `app.css` diff yok.
7. **Fable kapısı:** build/lint/vitest; e2e `veli-portal.spec`, `iletisim.spec`, `operasyon.spec`, `muhasebe.spec` (`db reset → test db → e2e`); `ui:tara --rol=veli,ogretmen,yonetici --w=375,768`: veli alt sayfalarında ilk 400 px'te içerik (`scrollHeight`/görüntü), alt gezinme görünür (375) ve yok (768); Personel/Servis/İzinler/Gelir-Gider 375'te ilk ekranda liste.
